# v7-electron

An Electron application with Svelte and TypeScript

## Recommended IDE Setup

- [VSCode](https://code.visualstudio.com/) + [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) + [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode) + [Svelte](https://marketplace.visualstudio.com/items?itemName=svelte.svelte-vscode)

## KNOWN ISSUES

After getting this to work, I do know about a problem with `svelte-splitpanes` where it tries to reference something that doesn't exist.
ArcOS uses an older version of the package that doesn't support the new reference so currently the fix is to remove the `^` in the
version of that package and it should run perfect afterwards

## Project Setup

### Pre-Install

```bash
$ cp base.package.json package.json
```

### Install

```bash
$ yarn
$ yarn update-arcos --dd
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
