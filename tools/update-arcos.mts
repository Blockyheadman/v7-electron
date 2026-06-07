import { program } from 'commander';
import { spawn } from 'child_process';
import process from 'process';
import path from 'path';
import { resolve } from 'path';
import * as fs from 'fs';
import { once } from 'events';
import {
    type PackageJSONDependencyList,
    type Maybe,
    type PackageJSON
    // type PackageJSONDependencies
} from './types.ts';
import * as readline from 'readline/promises';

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

async function handlePackageDependencies(
    // tmpDependencyList: PackageJSONDependencies,
    // rootDependencyList: PackageJSONDependencies,
    tmpDependencyList: PackageJSONDependencyList,
    rootDependencyList: PackageJSONDependencyList,
    skipDepsConfirmation: boolean
) {
    for (const pkgName in tmpDependencyList.list) {
        // check against packages in local json file.
        // if it conflicts, check version number
        //   if version number in tmp is newer, replace it in local
        //   otherwise, ignore it
        // check if it exists in the other dependencies section
        // if it conflicts, redo the steps as before

        if (rootDependencyList.list[pkgName]) {
            console.log(`conflict found for package '${pkgName}'.`);

            const tmpPkgVerNum = tmpDependencyList.list[pkgName]
                .slice(tmpDependencyList.list[pkgName].match(/[0-9]/)?.index)
                .split('.');
            const rootPkgVerNum = rootDependencyList.list[pkgName]
                .slice(rootDependencyList.list[pkgName].match(/[0-9]/)?.index)
                .split('.');
            console.log(`tmp dependency:\t\t`, tmpPkgVerNum);
            console.log(`local dependency:\t`, rootPkgVerNum);

            let tmpPkgIsNewer: Maybe<boolean> = null;
            tmpPkgVerNum.forEach((val, idx, arr) => {
                if (idx > rootPkgVerNum.length - 1 || tmpPkgIsNewer !== null) return;

                if (val > rootPkgVerNum[idx]) {
                    console.log('tmp version is newer.');
                    tmpPkgIsNewer = true;
                } else if (val < rootPkgVerNum[idx]) {
                    console.log('local version is newer.');
                    tmpPkgIsNewer = false;
                }
            });

            if (tmpPkgIsNewer !== null && tmpPkgIsNewer) {
                const rl = readline.createInterface({
                    input: process.stdin,
                    output: process.stdout
                });

                const response = skipDepsConfirmation
                    ? 'y'
                    : await rl.question(
                          'Would you like to upgrade the local package? ([y]es/[n]o): '
                      );
                rl.close();

                if (response.toLowerCase() === 'y' || response.toLowerCase() === 'yes') {
                    // handle that shit here
                    console.log('updating local dependency');

                    // hold on i'm starting a git repo

                    // fs.write
                }
            }
            console.log();
        }
    }
}

async function updatePackageJSON(skipDepsConfirmation: boolean) {
    const tmpPkgPath = resolve(tmpPath, 'package.json');
    const rootPkgPath = resolve(process.cwd(), 'package.json');

    console.log("Updating dependencies in 'package.json'..");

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

    await handlePackageDependencies(tmpDependencies, rootDependencies, skipDepsConfirmation);
    await handlePackageDependencies(tmpDependencies, rootDevDependencies, skipDepsConfirmation);
    await handlePackageDependencies(tmpDevDependencies, rootDependencies, skipDepsConfirmation);
    await handlePackageDependencies(tmpDevDependencies, rootDevDependencies, skipDepsConfirmation);
}

if (process.cwd() !== resolve(import.meta.dirname, '..')) {
    console.error(`This tool shouldn't be run outside the root directory.
    Try running this with your package manager`);
    process.exit();
}

const options = program
    .name('yarn update-arcos')
    .description('Updates ArcOS for electron.')
    .option('-s, --skip-deps-confirm', 'Skips dependency confirmation when conflicts occur.', false)
    .parse()
    .opts();

const tmpPath = resolve(process.cwd(), 'tmp');

// await runGitClone();

const rendererPath = resolve(process.cwd(), 'src/renderer');

const rendererSrcPath = resolve(rendererPath, 'src');
const rendererPublicPath = resolve(rendererPath, 'public');
const rendererIndexhtmlPath = resolve(rendererPath, 'index.html');

// conditionalFSRemove(rendererSrcPath);
// conditionalFSRemove(rendererPublicPath);
// conditionalFSRemove(rendererIndexhtmlPath);

// FSCopy(resolve(tmpPath, 'src'), rendererSrcPath);
// FSCopy(resolve(tmpPath, 'public'), rendererPublicPath);
// FSCopy(resolve(tmpPath, 'index.html'), rendererIndexhtmlPath);

// if (!fs.existsSync(resolve(process.cwd(), '.env'))) {
//     FSCopy(resolve(tmpPath, '.env'), resolve(process.cwd(), '.env'));
// }

await updatePackageJSON(options.skipDepsConfirm);

// conditionalFSRemove(tmpPath);

process.exit(0);
