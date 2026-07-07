export type Maybe<T> = T | null;

export type PackageJSONDependencies = Record<string, string>;

export type PackageJSONDependencyListType = 'dependencies' | 'devDependencies';

export type PackageJSONDependencyList = {
    list: PackageJSONDependencies;
    type: PackageJSONDependencyListType;
};

export type PackageJSON = {
    name: string;
    version: string;
    dependencies: PackageJSONDependencies;
    devDependencies: PackageJSONDependencies;
};

export type BuildOpts = {
    packageManager?: string;
    acceptDepsUpgrade: boolean;
    declineDepsUpgrade: boolean;
    acceptDepsDowngrade: boolean;
    declineDepsDowngrade: boolean;
    branchSelector: boolean;
    useMainBranch: boolean;
    useBetaBranch: boolean;
    source?: string;
    debug: boolean;
};
