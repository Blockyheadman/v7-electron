import { type OptionValues, program } from 'commander';
import { spawn } from 'child_process';
import process from 'process';
import path from 'path';
import { resolve } from 'path';
import * as fs from 'fs';
import { once } from 'events';
import { type PackageJSONDependencyList, type Maybe, type PackageJSON } from './types.ts';
import * as readline from 'readline/promises';

// this should NOT be manually updated
let debugPrint = false;

function printDebug(message?: any, ...optionalParams: any[]) {
    if (debugPrint) console.debug(message, ...optionalParams);
}

async function runGitClone() {
    const git = spawn('git', ['clone', 'https://github.com/Izk-ArcOS/v7.git', './tmp']);

    git.stdout.on('data', (data) => {
        console.log(`git:`, data.toString());
    });

    git.stderr.on('data', (data) => {
        console.error(`git:`, data.toString());
    });

    git.on('error', (err) => {
        console.error("Failed to start 'git'. Is it installed?");
        console.error(err);
        process.exit(1);
    });

    const [code] = await once(git, 'close');

    if (code === 128) {
        console.log("'tmp' directory already exists. Removing and rerunning 'git clone'.");

        fs.rmSync(tmpPath, { recursive: true });
        await runGitClone();
    }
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
    rootPkgJSON: PackageJSON,
    rootDependencyList: PackageJSONDependencyList,
    tmpDependencyList: PackageJSONDependencyList,
    pkgName: string,
    tmpPkgIsNewer: boolean,
    options: OptionValues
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
            : options.declineDepsUpgrade || options.declineDepsDowngrade
              ? 'n'
              : await rl.question(
                    `Would you like to ${tmpPkgIsNewer ? 'upgrade' : 'downgrade'} the local package? ([y]es/[n]o): `
                );
    rl.close();

    if (response.toLowerCase() === 'y' || response.toLowerCase() === 'yes') {
        console.log(
            `${tmpPkgIsNewer ? 'upgrading' : 'downgrading'} package '${pkgName}' from version '${rootDependencyList.list[pkgName]}'`
        );

        // make a copy of `rootPkgJSON` to modify
        const rootPkgJSONCopy = structuredClone(rootPkgJSON);

        rootPkgJSONCopy[rootDependencyList.type][pkgName] = tmpDependencyList.list[pkgName];

        //TODO: update package here

        console.log(
            `updated '${pkgName}' from version '${rootDependencyList.list[pkgName]}' to '${rootPkgJSONCopy[rootDependencyList.type][pkgName]}'`
        );
    } else {
        console.log(
            `keeping package '${pkgName}' at version '${rootDependencyList.list[pkgName]}'`
        );
    }
}

async function handlePackageDependencies(
    rootPkgJSON: PackageJSON,
    tmpDependencyList: PackageJSONDependencyList,
    rootDependencyList: PackageJSONDependencyList,
    options: OptionValues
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
                        rootPkgJSON,
                        rootDependencyList,
                        tmpDependencyList,
                        pkgName,
                        tmpPkgIsNewer,
                        options
                    );
                } else {
                    await handlePackageUpdate(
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
        }
    }
}

async function updatePackageJSON(options: OptionValues) {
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

    await handlePackageDependencies(rootPkgJSON, tmpDependencies, rootDependencies, options);
    await handlePackageDependencies(rootPkgJSON, tmpDependencies, rootDevDependencies, options);
    await handlePackageDependencies(rootPkgJSON, tmpDevDependencies, rootDependencies, options);
    await handlePackageDependencies(rootPkgJSON, tmpDevDependencies, rootDevDependencies, options);
}

if (process.cwd() !== resolve(import.meta.dirname, '..')) {
    console.error(`This tool shouldn't be run outside the root directory.
    Try running this with your package manager`);
    process.exit();
}

const options = program
    .name('yarn update-arcos')
    .description('Updates ArcOS for electron.')
    .option(
        '--au, --accept-deps-upgrade',
        'Accepts dependency upgrade confirmation when conflicts occur.',
        false
    )
    .option(
        '--ad, --accept-deps-downgrade',
        'Accepts dependency downgrade confirmation when conflicts occur.',
        false
    )
    .option(
        '--du, --decline-deps-upgrade',
        'Declines dependency upgrade confirmation when conflicts occur.',
        false
    )
    .option(
        '--dd, --decline-deps-downgrade',
        'Declines dependency downgrade confirmation when conflicts occur.',
        false
    )
    .option('-d, --debug', 'Enables debug printing.', false)
    .parse()
    .opts();

if (options.debug) debugPrint = true;

const tmpPath = resolve(process.cwd(), 'tmp');

await runGitClone();

const rendererPath = resolve(process.cwd(), 'src/renderer');

const rendererSrcPath = resolve(rendererPath, 'src');
const rendererPublicPath = resolve(rendererPath, 'public');
const rendererIndexhtmlPath = resolve(rendererPath, 'index.html');

conditionalFSRemove(rendererSrcPath);
conditionalFSRemove(rendererPublicPath);
conditionalFSRemove(rendererIndexhtmlPath);

FSCopy(resolve(tmpPath, 'src'), rendererSrcPath);
FSCopy(resolve(tmpPath, 'public'), rendererPublicPath);
FSCopy(resolve(tmpPath, 'index.html'), rendererIndexhtmlPath);

if (!fs.existsSync(resolve(process.cwd(), '.env'))) {
    FSCopy(resolve(tmpPath, '.env'), resolve(process.cwd(), '.env'));
}

await updatePackageJSON(options);

conditionalFSRemove(tmpPath);

process.exit(0);
