#!/usr/bin/env node
'use strict';
// The package validator of the free shelf. Plain Node (14.17 and newer), no dependencies.
//   node tools/validate-package.js <package folder> [...]      exit 0 when every package is valid, 1 otherwise
// A valid package folder holds SPEC.md (with an Interface section), ac.feature, shelf-entry.json and LICENSE,
// and optionally ONE folder reference/. Its index row must be complete and true to the files.
const fs = require('fs');
const path = require('path');
const { ENTRY_FILE, listPackageFiles, describeFile, specRequirementIds, featureTags } = require('./package-files.js');

const REQUIRED = ['SPEC.md', 'ac.feature', ENTRY_FILE, 'LICENSE'];
const ONE_REFERENCE_RULE = 'one-reference rule: a package holds at most one reference implementation folder, named reference/';
const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const TESTED = ['tested', 'not tested', 'unknown'];

const isText = (v) => typeof v === 'string' && v.trim() !== '';

/** @returns {{ ok: boolean, errors: { file: string, message: string }[] }} */
function validatePackage(dir) {
  const errors = [];
  const err = (file, message) => errors.push({ file, message });
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    return { ok: false, errors: [{ file: dir, message: 'not a folder' }] };
  }

  for (const f of REQUIRED) {
    if (!fs.existsSync(path.join(dir, f))) err(f, 'required file is missing');
  }

  const refDirs = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^reference/i.test(e.name)).map((e) => e.name);
  if (refDirs.length > 1 || (refDirs.length === 1 && refDirs[0] !== 'reference')) {
    err(ONE_REFERENCE_RULE, 'found: ' + refDirs.join(', '));
  }

  const has = (f) => fs.existsSync(path.join(dir, f));
  let ids = null;
  if (has('SPEC.md')) {
    const spec = fs.readFileSync(path.join(dir, 'SPEC.md'), 'utf8');
    if (!/^#{1,6}\s*(\d+\.\s*)?Interface\b/im.test(spec)) err('SPEC.md', 'has no "Interface" section');
    ids = specRequirementIds(spec);
    if (!ids.length) err('SPEC.md', 'lists no requirement (a table row starting with an id such as SRG-001)');
    if (new Set(ids).size !== ids.length) err('SPEC.md', 'a requirement id appears twice');
  }
  if (has('ac.feature') && ids && ids.length) {
    const f = featureTags(fs.readFileSync(path.join(dir, 'ac.feature'), 'utf8'));
    for (const id of ids) {
      const n = f.tags.filter((t) => t === id).length;
      if (n !== 1) err('ac.feature', 'requirement ' + id + ' has ' + n + ' scenarios (it must have exactly one)');
    }
    for (const t of new Set(f.tags)) if (!ids.includes(t)) err('ac.feature', 'scenario tagged ' + t + ' has no requirement in SPEC.md');
    if (f.scenarios !== f.tags.length) err('ac.feature', 'a scenario has no id tag');
  }

  if (has(ENTRY_FILE)) {
    let row = null;
    try { row = JSON.parse(fs.readFileSync(path.join(dir, ENTRY_FILE), 'utf8')); } catch (e) { err(ENTRY_FILE, 'is not valid JSON'); }
    if (row) checkRow(dir, row, ids, refDirs.indexOf('reference') !== -1, err);
  }
  return { ok: errors.length === 0, errors };
}

/** The row is the package's entry in the shelf index (format version 2). */
function checkRow(dir, row, ids, hasReference, err) {
  const E = ENTRY_FILE;
  for (const k of ['id', 'name', 'what', 'version', 'licence', 'author', 'maintainer']) if (!isText(row[k])) err(E, 'field "' + k + '" is missing or empty');
  if (isText(row.id) && row.id !== path.basename(path.resolve(dir))) err(E, 'id "' + row.id + '" is not the folder name');
  if (!Array.isArray(row.capabilities) || !row.capabilities.length || !row.capabilities.every((c) => typeof c === 'string' && KEBAB.test(c))) {
    err(E, 'field "capabilities" must list at least one lower-case kebab id');
  }
  if (TESTED.indexOf(row.tested) === -1) err(E, 'field "tested" must be one of: ' + TESTED.join(', '));
  if (typeof row.reference !== 'boolean') err(E, 'field "reference" must be true or false');
  else if (row.reference !== hasReference) err(E, 'field "reference" is ' + row.reference + ' but the folder ' + (hasReference ? 'has' : 'has no') + ' reference/');
  if (!Number.isInteger(row.checks) || row.checks < 0) err(E, 'field "checks" must be a whole number');
  else if (ids && row.checks !== ids.length) err(E, 'field "checks" is ' + row.checks + ' but SPEC.md has ' + ids.length + ' requirements');
  if (hasReference && fs.existsSync(path.join(dir, 'reference/package.json'))) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'reference/package.json'), 'utf8'));
      if (pkg.version !== row.version) err(E, 'version "' + row.version + '" differs from reference/package.json "' + pkg.version + '"');
    } catch (e) { err('reference/package.json', 'is not valid JSON'); }
  }
  if (!Array.isArray(row.files) || !row.files.length) { err(E, 'field "files" must list the package files'); return; }
  const listed = new Set();
  for (const f of row.files) {
    if (!f || typeof f.path !== 'string') { err(E, 'a files entry has no path'); continue; }
    listed.add(f.path);
    if (!fs.existsSync(path.join(dir, f.path))) { err(f.path, 'is listed in ' + E + ' but missing'); continue; }
    if (!/^[0-9a-f]{64}$/.test(f.sha256 || '')) { err(f.path, 'has no valid sha256 in ' + E); continue; }
    const actual = describeFile(dir, f.path);
    if (actual.sha256 !== f.sha256) err(f.path, 'sha256 differs from ' + E);
    if (actual.size !== f.size) err(f.path, 'size differs from ' + E);
  }
  for (const rel of listPackageFiles(dir)) if (!listed.has(rel)) err(rel, 'is in the folder but not listed in ' + E);
}

module.exports = { validatePackage, REQUIRED, ONE_REFERENCE_RULE };

if (require.main === module) {
  const dirs = process.argv.slice(2);
  if (!dirs.length) { console.error('usage: node tools/validate-package.js <package folder> [...]'); process.exit(2); }
  let bad = 0;
  for (const d of dirs) {
    const r = validatePackage(path.resolve(d));
    if (r.ok) console.log('PASS  ' + d);
    else { bad += 1; console.log('FAIL  ' + d); for (const e of r.errors) console.log('      ' + e.file + ': ' + e.message); }
  }
  process.exit(bad ? 1 : 0);
}
