import { type OptionValues, program } from 'commander';
import { spawn, type SpawnOptionsWithoutStdio, spawnSync } from 'child_process';
import process from 'process';
import path from 'path';
import { resolve } from 'path';
import * as fs from 'fs';
import { once } from 'events';
import {
    type PackageJSONDependencyList,
    type Maybe,
    type PackageJSON,
    type BuildOpts
} from './types.ts';
import * as readline from 'readline/promises';
import { select } from '@inquirer/prompts';

// this should NOT be manually updated
let printDebugMsgs = false;

function printDebug(message?: any, ...optionalParams: any[]) {
    if (printDebugMsgs) {
        if (!message) console.debug();
        else console.debug(message, ...optionalParams);
    }
}

function getPackageManager() {
    if (fs.existsSync(resolve(process.cwd(), 'package-lock.json'))) return 'npm';
    if (fs.existsSync(resolve(process.cwd(), 'pnpm-lock.yaml'))) return 'pnpm';
    if (fs.existsSync(resolve(process.cwd(), 'yarn.lock'))) return 'yarn';
    if (fs.existsSync(resolve(process.cwd(), 'bun.lock'))) return 'bun';
    return 'unknown';
}

async function runCommand(
    command: string,
    args: string[] | undefined,
    commandOpts: SpawnOptionsWithoutStdio | undefined,
    onError: (err: Error) => void
) {
    const cmd = spawn(command, args, commandOpts);

    cmd.stdout.on('data', (data) => {
        process.stdout.write(data);
    });

    cmd.stderr.on('data', (data) => {
        process.stderr.write(data);
    });

    cmd.on('error', onError);

    const [code] = await once(cmd, 'close');
    return code;
}

async function selectBranch(options: BuildOpts) {
    if (!options.branchSelector && !options.useMainBranch && !options.useBetaBranch) return;

    const gitBranchListRemote = spawnSync('git', ['branch', '-qlr'], {
        cwd: tmpPath.toString()
    });

    const gitBranchHeadName = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
        cwd: tmpPath.toString()
    })
        .stdout.toString()
        .trim();

    const remoteBranches = gitBranchListRemote.stdout
        .toString()
        .replaceAll('  ', '')
        .replace(/\n$/, '')
        .replaceAll('origin/', '')
        .split('\n')
        .slice(1);

    const answer = options.useMainBranch
        ? 'main'
        : options.useBetaBranch
          ? 'beta'
          : await select({
                message: 'Select the branch to copy:',
                choices: remoteBranches.map((branch) => ({
                    name: branch,
                    value: branch,
                    description: `v7 remote branch: '${branch}'`
                })),
                default: gitBranchHeadName
            });

    await runCommand(
        'git',
        ['switch', answer],
        {
            cwd: tmpPath.toString()
        },
        (err) => {
            console.error("Couldn't switch git branch.");
            console.error(err);
            process.exit(-1);
        }
    );
}

async function setupTmpRepo(tmpPath: fs.PathLike) {
    if (getPackageManager() !== 'yarn') {
        console.error(`Failed to install packages for tmp source. Removing source folder.
            Is yarn installed?`);
        conditionalFSRemove(tmpPath);
        process.exit(-1);
    }

    printDebug('\nINSTALLING DEPS FOR TMP SOURCE\n-----');
    await runCommand('yarn', ['install'], { cwd: tmpPath.toString() }, (err) => {
        console.error('Failed to install packages for tmp source. Removing source folder.');
        console.error(err);
        conditionalFSRemove(tmpPath);
        process.exit(-1);
    });
    printDebug('-----');

    printDebug('\nBUILDING TMP SOURCE\n-----');
    await runCommand('yarn', ['build', '--', '-b', '-c'], { cwd: tmpPath.toString() }, (err) => {
        console.error('Failed to build source project. Removing source folder.');
        console.error(err);
        conditionalFSRemove(tmpPath);
        process.exit(-1);
    });
    printDebug('-----');
}

async function runGitClone(options: BuildOpts, tmpPath: fs.PathLike) {
    const code = await runCommand(
        'git',
        ['clone', 'https://github.com/Izk-ArcOS/v7.git', './tmp'],
        undefined,
        (err) => {
            console.error("Failed to start 'git'. Is it installed?");
            console.error(err);
            process.exit(-1);
        }
    );

    if (code === 128) {
        console.log("'tmp' directory already exists. Removing and rerunning 'git clone'.");

        fs.rmSync(tmpPath, { recursive: true });
        await runGitClone(options, tmpPath);
    }

    await selectBranch(options);

    await setupTmpRepo(tmpPath);
}

function conditionalFSRemove(source: fs.PathLike) {
    if (fs.existsSync(source)) {
        const fileStat = fs.statSync(source);

        console.log(`Removing './${path.relative(process.cwd(), source.toString())}'..`);
        fs.rmSync(source, fileStat.isDirectory() ? { recursive: true } : {});
    }
}

function FSCopy(source: fs.PathLike, destination: fs.PathLike) {
    if (fs.existsSync(source)) {
        const sourceFileStat = fs.statSync(source);

        // it's ugly i know 😭
        console.log(
            'Copying',
            `'./${path.relative(process.cwd(), source.toString())}'`,
            '->',
            `'./${path.relative(process.cwd(), destination.toString())}'..`
        );
        fs.cpSync(
            source.toString(),
            destination.toString(),
            sourceFileStat.isDirectory() ? { recursive: true } : {}
        );
    }
}

async function handlePackageUpdate(
    rootPkgPath: string,
    rootPkgJSON: PackageJSON,
    rootDependencyList: PackageJSONDependencyList,
    tmpDependencyList: PackageJSONDependencyList,
    pkgName: string,
    tmpPkgIsNewer: boolean,
    options: BuildOpts
) {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    // it's so ugly 😭
    const response =
        (tmpPkgIsNewer && options.acceptDepsUpgrade) ||
        (!tmpPkgIsNewer && options.acceptDepsDowngrade)
            ? 'y'
            : (tmpPkgIsNewer && options.declineDepsUpgrade) ||
                (!tmpPkgIsNewer && options.declineDepsDowngrade)
              ? 'n'
              : await rl.question(
                    `\nWould you like to ${tmpPkgIsNewer ? 'upgrade' : 'downgrade'} the local package? ([y]es/[n]o): `
                );
    rl.close();
    console.log();

    if (response.toLowerCase() === 'y' || response.toLowerCase() === 'yes') {
        printDebug(
            `${tmpPkgIsNewer ? 'upgrading' : 'downgrading'} package '${pkgName}' from version '${rootDependencyList.list[pkgName]}'`
        );

        const oldVersion = rootDependencyList.list[pkgName];

        // make a copy of `rootPkgJSON` to modify
        rootPkgJSON[rootDependencyList.type][pkgName] = tmpDependencyList.list[pkgName];
        fs.writeFileSync(rootPkgPath, JSON.stringify(rootPkgJSON, null, 4));

        console.log(
            `Successfully ${tmpPkgIsNewer ? 'upgraded' : 'downgraded'} '${pkgName}' version from '${oldVersion}' to '${rootDependencyList.list[pkgName]}'`
        );
    } else {
        console.log(
            `Keeping package '${pkgName}' at version '${rootDependencyList.list[pkgName]}'`
        );
    }
}

async function handlePackageDependencies(
    rootPkgPath: string,
    rootPkgJSON: PackageJSON,
    tmpDependencyList: PackageJSONDependencyList,
    rootDependencyList: PackageJSONDependencyList,
    options: BuildOpts
) {
    for (const pkgName in tmpDependencyList.list) {
        if (rootDependencyList.list[pkgName]) {
            const tmpPkgVerNum = tmpDependencyList.list[pkgName]
                .slice(tmpDependencyList.list[pkgName].match(/[0-9]/)?.index)
                .split('.');
            const rootPkgVerNum = rootDependencyList.list[pkgName]
                .slice(rootDependencyList.list[pkgName].match(/[0-9]/)?.index)
                .split('.');

            let tmpPkgIsNewer: Maybe<boolean> = null;
            tmpPkgVerNum.forEach((val, idx, arr) => {
                if (idx > rootPkgVerNum.length - 1 || tmpPkgIsNewer !== null) return;

                if (val > rootPkgVerNum[idx]) {
                    printDebug(pkgName);
                    printDebug('incoming version is newer.\n');
                    tmpPkgIsNewer = true;
                } else if (val < rootPkgVerNum[idx]) {
                    printDebug(pkgName);
                    printDebug('local version is newer.\n');
                    tmpPkgIsNewer = false;
                } else {
                    printDebug(pkgName);
                    printDebug('both versions are the same. skipping.\n');
                }
            });

            if (tmpPkgIsNewer !== null) {
                console.log(`conflict found for package '${pkgName}'.`);
                console.log(`local version:   `, rootDependencyList.list[pkgName]);
                console.log(`incoming version:`, tmpDependencyList.list[pkgName]);

                if (tmpPkgIsNewer) {
                    await handlePackageUpdate(
                        rootPkgPath,
                        rootPkgJSON,
                        rootDependencyList,
                        tmpDependencyList,
                        pkgName,
                        tmpPkgIsNewer,
                        options
                    );
                } else {
                    await handlePackageUpdate(
                        rootPkgPath,
                        rootPkgJSON,
                        rootDependencyList,
                        tmpDependencyList,
                        pkgName,
                        tmpPkgIsNewer,
                        options
                    );
                }
                console.log();
            }
        } else {
            // if the dependency doesn't have a conflicting dependency
            if (rootDependencyList.type === tmpDependencyList.type) {
                if (rootPkgJSON.dependencies[pkgName] || rootPkgJSON.devDependencies[pkgName])
                    continue;

                console.log(
                    `Adding package '${pkgName}' from incoming to local '${tmpDependencyList.type}'\n`
                );

                rootPkgJSON[rootDependencyList.type][pkgName] = tmpDependencyList.list[pkgName];
                fs.writeFileSync(rootPkgPath, JSON.stringify(rootPkgJSON, null, 4));
            }
        }
    }
}

async function updatePackageJSON(options: BuildOpts) {
    if (options.declineDepsUpgrade && options.declineDepsDowngrade) return;

    const tmpPkgPath = resolve(tmpPath, 'package.json');
    const rootPkgPath = resolve(process.cwd(), 'package.json');

    console.log("Updating dependencies in 'package.json'..\n");

    const tmpPkgJSON: PackageJSON = JSON.parse(fs.readFileSync(tmpPkgPath).toString());
    const rootPkgJSON: PackageJSON = JSON.parse(fs.readFileSync(rootPkgPath).toString());

    const tmpDependencies: PackageJSONDependencyList = {
        list: tmpPkgJSON.dependencies,
        type: 'dependencies'
    };
    const tmpDevDependencies: PackageJSONDependencyList = {
        list: tmpPkgJSON.devDependencies,
        type: 'devDependencies'
    };
    const rootDependencies: PackageJSONDependencyList = {
        list: rootPkgJSON.dependencies,
        type: 'dependencies'
    };
    const rootDevDependencies: PackageJSONDependencyList = {
        list: rootPkgJSON.devDependencies,
        type: 'devDependencies'
    };

    await handlePackageDependencies(
        rootPkgPath,
        rootPkgJSON,
        tmpDependencies,
        rootDependencies,
        options
    );
    await handlePackageDependencies(
        rootPkgPath,
        rootPkgJSON,
        tmpDependencies,
        rootDevDependencies,
        options
    );
    await handlePackageDependencies(
        rootPkgPath,
        rootPkgJSON,
        tmpDevDependencies,
        rootDependencies,
        options
    );
    await handlePackageDependencies(
        rootPkgPath,
        rootPkgJSON,
        tmpDevDependencies,
        rootDevDependencies,
        options
    );

    console.log('Installing packages..\n');
    await runCommand(
        options.packageManager ?? getPackageManager(),
        ['install'],
        undefined,
        (err) => {
            console.error('Uh oh!\n-----');
            console.error(err);
            console.error(`\nThe package manager you tried to use couldn't update or install any packages.
Is it a compatible JavaScript package manager?\n`);
            process.exit(-1);
        }
    );
}

if (!fs.existsSync(resolve(process.cwd(), 'package.json'))) {
    console.error(
        `\nThis tool shouldn't be run outside the root directory.
Try running this with your package manager.\n`
    );
    process.exit(-1);
}

const options = program
    .name('yarn update-arcos')
    .description("Updates ArcOS and it's dependencies for v7-Electron.")
    .option('-p, --package-manager <package-manager>', 'Sets the package manager to use.')
    .option(
        '--au, --accept-deps-upgrade',
        'Accepts dependency upgrade confirmation when conflicts occur.',
        false
    )
    .option(
        '--du, --decline-deps-upgrade',
        'Declines dependency upgrade confirmation when conflicts occur.',
        false
    )
    .option(
        '--ad, --accept-deps-downgrade',
        'Accepts dependency downgrade confirmation when conflicts occur.',
        false
    )
    .option(
        '--dd, --decline-deps-downgrade',
        'Declines dependency downgrade confirmation when conflicts occur.',
        false
    )
    .option('-b, --branch-selector', 'Shows the branch selector when updating.', false)
    .option(
        '--main, --use-main-branch',
        "Uses the main branch instead of the default 'development' branch.",
        false
    )
    .option(
        '--beta, --use-beta-branch',
        "Uses the beta branch instead of the default 'development' branch.",
        false
    )
    .option(
        '-s, --source <arcos-source-dir>',
        'Optionally grab ArcOS source from a local folder instead of cloning it.'
    )
    .option('-d, --debug', 'Enables debug printing.', false)
    .version('1.1.0', '-v, --ver', 'Outputs the current version.')
    .parse()
    .opts() as BuildOpts;

if (getPackageManager() === 'unknown' && !options.packageManager) {
    console.error(
        `\nThe package manager you're using is either not supported by this checker or the project is not set-up yet.
You can specify your package manager with '-p' or '--package-manager' and then the package manager name as it is used in the terminal.
Ex: 'packagemanager run update-arcos -p packagemanager'\n`
    );
    process.exit(-1);
}

if (options.acceptDepsUpgrade && options.declineDepsUpgrade) {
    console.error('\nYou cannot both accept and decline dependency upgrades.\n');
    process.exit(-1);
}

if (options.acceptDepsDowngrade && options.declineDepsDowngrade) {
    console.error('\nYou cannot both accept and decline dependency downgrades.\n');
    process.exit(-1);
}

if (options.useMainBranch && options.useBetaBranch) {
    console.error('\nYou cannot pick multiple branches to clone.\n');
    process.exit(-1);
}

printDebugMsgs = options.debug;

const tmpPath = resolve(process.cwd(), 'tmp');

if (!options.source) {
    await runGitClone(options, tmpPath);
} else {
    if (!fs.existsSync(resolve(options.source, 'package.json'))) {
        console.error(`Couldn't find a package.json file.
Are you pointing to an ArcOS source directory?`);
        process.exit(-1);
    }

    conditionalFSRemove(tmpPath);
    FSCopy(options.source, tmpPath);

    await setupTmpRepo(tmpPath);
}

const rendererPath = resolve(process.cwd(), 'src/renderer');

const rendererSrcPath = resolve(rendererPath, 'src');
const rendererPublicPath = resolve(rendererPath, 'public');
const rendererIndexhtmlPath = resolve(rendererPath, 'index.html');
const rendererPackageJSONPath = resolve(rendererPath, 'package.json');

conditionalFSRemove(resolve(rendererPath, 'node_modules'));
conditionalFSRemove(rendererSrcPath);
conditionalFSRemove(rendererPublicPath);
conditionalFSRemove(rendererIndexhtmlPath);
conditionalFSRemove(rendererPackageJSONPath);

FSCopy(resolve(tmpPath, 'src'), rendererSrcPath);
FSCopy(resolve(tmpPath, 'public'), rendererPublicPath);
FSCopy(resolve(tmpPath, 'index.html'), rendererIndexhtmlPath);
FSCopy(resolve(tmpPath, 'package.json'), rendererPackageJSONPath);

if (!fs.existsSync(resolve(process.cwd(), '.env'))) {
    FSCopy(resolve(tmpPath, '.env.example'), resolve(process.cwd(), '.env'));
}

await updatePackageJSON(options);

conditionalFSRemove(tmpPath);

process.exit(0);
