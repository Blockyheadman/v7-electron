# v7-electron

Sacruda as an electron app.

## NOTE:

**BE SURE TO READ ALL PRE-INSTALL AND INSTALL INSTRUCTIONS WHEN ATTEMPTING
TO RUN/BUILD**

If you're unable to build, you likely missed a step. If it continues to fail
even after completing the steps correctly, then you can create an issue.

## KNOWN ISSUES

As of `v7-electron` version `1.0.0` or `update-arcos` version `1.0.0`:

There is a problem with Sacruda `svelte-splitpanes` dependency where it tries to
reference a vite module alias that doesn't exist.

Sacruda uses an older version of the package that doesn't use the aforementioned
module alias. Currently, the fix is to remove the `^` in the version of that
package and it should run afterwards.

## Project Setup

### Pre-Install

Copy the `base.package.json` file and rename it to `package.json`

```bash
$ cp base.package.json package.json
```

Then, due to an electron update, run the `install-electron` script to download
the electron binaries.

```bash
$ yarn install-electron
```

### Install

Install the base dependencies first, then run the helper tool
`update-arcos` to grab the needed dependencies for ArcOS in electron.

It will take you through whether you want to upgrade or downgrade dependencies.
It's recommended you downgrade **AND** upgrade the packages to match the
incoming versions. This can be done automatically with the
`--accept-deps-upgrade`and `--accept-deps-downgrade` flags, or`--au` and `--ad`
for short.

```bash
$ yarn
$ yarn update-arcos
```

### Updating

Depending on how you're updating, it's as simple as running:

```bash
$ yarn update-arcos
```

But in some cases, you might run into package version conflicts:

```log
conflict found for package 'pkgName'.
local version:    pkgName@^1.2.3
incoming version: pkgName@^2.3.4
Would you like to upgrade the local package? ([y]es/[n]o):
```

These can be handled manually, like through the example above,
or they can be automatically handled with a few different commandline
options with their explanations below:

```
--au, --accept-deps-upgrade:
Accepts dependency upgrade confirmation when conflicts occur.

--du, --decline-deps-upgrade:
Declines dependency upgrade confirmation when conflicts occur.

--ad, --accept-deps-downgrade:
Accepts dependency downgrade confirmation when conflicts occur.

--dd, --decline-deps-downgrade:
Declines dependency downgrade confirmation when conflicts occur.
```

### Development

```bash
$ yarn dev
```

### Build

```bash
# For windows
$ yarn build:win

# For macOS
$ yarn build:mac

# For Linux
$ yarn build:linux
```
