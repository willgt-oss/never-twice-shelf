'use strict';
// Shared by the package validator and the index builder. Plain Node (14.17 and newer), no dependencies.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ENTRY_FILE = 'shelf-entry.json';
const IGNORED = new Set(['.DS_Store', 'node_modules', '.git']);

/** Every file under a package folder as a sorted list of '/' paths, without the entry file (it holds the hashes, so it cannot hash itself). */
function listPackageFiles(dir) {
  const out = [];
  (function walk(rel) {
    const here = path.join(dir, rel);
    for (const e of fs.readdirSync(here, { withFileTypes: true })) {
      if (IGNORED.has(e.name)) continue;
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(r);
      else if (e.isFile() && r !== ENTRY_FILE) out.push(r);
    }
  }(''));
  return out.sort();
}

function describeFile(dir, rel) {
  const buf = fs.readFileSync(path.join(dir, rel));
  return { path: rel, sha256: crypto.createHash('sha256').update(buf).digest('hex'), size: buf.length };
}

/** Requirement ids of a SPEC.md: the first cell of each table row that starts with an id such as SRG-001. */
function specRequirementIds(specText) {
  return [...specText.matchAll(/^\|\s*([A-Z][A-Z0-9]*-\d+[a-z]?)\s*\|/gm)].map((m) => m[1]);
}

/** Tags of the scenarios of an ac.feature: { tags: [...every @id tag], scenarios: number of Scenario lines }. */
function featureTags(featureText) {
  return {
    tags: [...featureText.matchAll(/^\s*@([A-Z][A-Z0-9]*-\d+[a-z]?)\s*$/gm)].map((m) => m[1]),
    scenarios: (featureText.match(/^\s*Scenario( Outline)?:/gm) || []).length,
  };
}

module.exports = { ENTRY_FILE, listPackageFiles, describeFile, specRequirementIds, featureTags };
