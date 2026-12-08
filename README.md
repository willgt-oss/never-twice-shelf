# The free shelf

The free shelf is a set of spec packages that anyone can get and build from. A spec package says what a piece of software must do and how to check it, so your AI can build your own version, or reuse the reference implementation if the package has one. Everything on the shelf is free under Apache-2.0.

One starter package is here today: `stale-result-guard`. More come from developers.

## Where it lives and how the plugin reads it

This is the repository `willgt-oss/never-twice-shelf`. It holds `index.json` at the repository root and one folder per package next to it (`<id>/`). The NeverTwice plugin reads this index by default, from:

```
https://raw.githubusercontent.com/willgt-oss/never-twice-shelf/main/index.json
```

`/never-twice:refresh` reads that one file (only when you type it); `/never-twice:get <id>` then fetches the files the index lists for one package, from `<id>/` next to `index.json`. To read another shelf, pass its index address to `/never-twice:refresh`: a URL, or the path of an `index.json` file (not a folder). A shelf at a different address must keep the same layout: `index.json` with the package folders beside it.

## How a package is laid out

Each package is a folder `<id>/` at the repository root:

| File or folder | What it is |
|---|---|
| `SPEC.md` | The requirements, one acceptance check each, and an Interface section |
| `ac.feature` | One scenario per requirement, tagged with its id |
| `shelf-entry.json` | The package's row in the index |
| `LICENSE` | Apache-2.0 |
| `reference/` | Optional: ONE reference implementation, with its own tests |

A package folder missing a required file, or with a second reference folder, is not valid. Check one with:

```
node tools/validate-package.js stale-result-guard
```

## The index

`index.json` lists every package (format version 2). For each package it has: `id`, `name`, `what` (what it does), `version`, `capabilities`, `licence`, `author`, `maintainer`, `tested`, `reference` (whether a reference implementation exists), `checks` (the number of acceptance checks) and `files`, each file with its `path`, `sha256` and `size`. The shelf entry file lists every file of the package except itself.

After you change a package, rebuild the index and check it:

```
node tools/build-index.js
node tools/build-index.js --check
```

The tools are plain Node, with no dependencies, and run on Node 22 or newer. The tests need Node 22 or newer: run `node --test` in this folder.

## Licence and contributions

This repository is licensed under Apache-2.0 (the `LICENSE` and `NOTICE` files at its root), and every package is Apache-2.0 too.

This repository is published from a private source, and pull requests are not merged for now. To propose a package, open an issue at <https://github.com/willgt-oss/never-twice-shelf/issues> and describe it (attach or link the folder that `/never-twice:prepare` built). A person reviews it. If it is accepted, WillGT adds the package folder `<id>/` to the source, runs `node tools/validate-package.js <id>` and `node tools/build-index.js` (which updates `index.json`), credits the author by name if the author agrees, and publishes it in the next release.

Code or text that you provide is used under the Developer Certificate of Origin 1.1 and Apache-2.0: say in the issue that you license it under Apache-2.0 and add a line `Signed-off-by: Your Name <your email>` under the text you provide. WillGT then includes it in a commit that WillGT signs off. WillGT maintains the starter package.
