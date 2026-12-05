#!/usr/bin/env node
'use strict';
// Builds the shelf index (format version 2) from the package folders. Plain Node (14.17 and newer), no dependencies.
//   node tools/build-index.js          rewrite each package's files list and index.json
//   node tools/build-index.js --check  change nothing; exit 1 when a package is invalid or the files are out of date
const fs = require('fs');
const path = require('path');
const { ENTRY_FILE, listPackageFiles, describeFile, specRequirementIds } = require('./package-files.js');
const { validatePackage } = require('./validate-package.js');

const SHELF = path.resolve(__dirname, '..');
const INDEX = path.join(SHELF, 'index.json');
const stringify = (o) => JSON.stringify(o, null, 2) + '\n';

function packageDirs() {
  return fs.readdirSync(SHELF, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(SHELF, e.name, ENTRY_FILE))).map((e) => e.name).sort();
}

/** The row with its derived fields (reference, checks, files) recomputed from the folder. */
function freshRow(name) {
  const dir = path.join(SHELF, name);
  const row = JSON.parse(fs.readFileSync(path.join(dir, ENTRY_FILE), 'utf8'));
  row.reference = fs.existsSync(path.join(dir, 'reference'));
  row.checks = specRequirementIds(fs.readFileSync(path.join(dir, 'SPEC.md'), 'utf8')).length;
  row.files = listPackageFiles(dir).map((rel) => describeFile(dir, rel));
  return row;
}

function build(check) {
  const rows = [];
  let stale = false;
  for (const name of packageDirs()) {
    const dir = path.join(SHELF, name);
    const row = freshRow(name);
    const text = stringify(row);
    const entryPath = path.join(dir, ENTRY_FILE);
    if (fs.readFileSync(entryPath, 'utf8') !== text) {
      stale = true;
      if (!check) fs.writeFileSync(entryPath, text);
    }
    rows.push(row);
  }
  const index = stringify({ version: 2, fetchedAt: null, source: 'shelf', packages: rows });
  if (!fs.existsSync(INDEX) || fs.readFileSync(INDEX, 'utf8') !== index) {
    stale = true;
    if (!check) fs.writeFileSync(INDEX, index);
  }
  let invalid = false;
  for (const name of packageDirs()) {
    const r = validatePackage(path.join(SHELF, name));
    if (!r.ok) { invalid = true; for (const e of r.errors) console.log(name + ' ' + e.file + ': ' + e.message); }
  }
  return { stale, invalid };
}

if (require.main === module) {
  const check = process.argv.indexOf('--check') !== -1;
  const r = build(check);
  if (check && r.stale) console.log('index.json or a shelf-entry.json is out of date: run node tools/build-index.js');
  console.log(r.invalid || (check && r.stale) ? 'FAIL' : check ? 'PASS' : 'index.json written');
  process.exit(r.invalid || (check && r.stale) ? 1 : 0);
}

module.exports = { build, freshRow, packageDirs };
