// Tests of the starter shelf index (format version 2) and of the starter list.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { build } = require('../tools/build-index.js');
const shelf = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const index = JSON.parse(fs.readFileSync(path.join(shelf, 'index.json'), 'utf8'));

const PACKAGE_FIELDS = ['id', 'name', 'what', 'version', 'capabilities', 'licence', 'author', 'maintainer', 'tested', 'reference', 'checks', 'files'];

describe('shelf index, format version 2', () => {
  it('index v2: index.json is format version 2 with a packages list', () => {
    assert.equal(index.version, 2);
    assert.ok(Array.isArray(index.packages));
    assert.equal(index.modules, undefined);
  });

  it('index v2: each package lists every field the spec names, and each file has a sha256 and a size', () => {
    for (const p of index.packages) {
      for (const f of PACKAGE_FIELDS) assert.ok(p[f] !== undefined, `${p.id} lacks ${f}`);
      assert.ok(Array.isArray(p.capabilities) && p.capabilities.length >= 1);
      assert.equal(typeof p.reference, 'boolean');
      assert.ok(Number.isInteger(p.checks) && p.checks >= 1);
      assert.ok(p.files.length >= 1);
      for (const f of p.files) {
        assert.match(f.sha256, /^[0-9a-f]{64}$/);
        assert.ok(Number.isInteger(f.size) && f.size >= 0);
        const bytes = fs.readFileSync(path.join(shelf, p.id, f.path));
        assert.equal(bytes.length, f.size, f.path);
        assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), f.sha256, f.path);
      }
    }
  });

  it('index v2: the index row of a package equals its shelf-entry.json', () => {
    for (const p of index.packages) {
      assert.deepEqual(JSON.parse(fs.readFileSync(path.join(shelf, p.id, 'shelf-entry.json'), 'utf8')), p);
    }
  });

  it('index v2: the index is current: rebuilding changes nothing and every package validates', () => {
    const r = build(true);
    assert.equal(r.stale, false);
    assert.equal(r.invalid, false);
  });
});

describe('the starter shelf lists one package', () => {
  it('starter list: the index lists exactly one package: stale-result-guard', () => {
    assert.deepEqual(index.packages.map((p) => p.id), ['stale-result-guard']);
  });

  it('starter list: shelf/ holds exactly one package folder', () => {
    const dirs = fs.readdirSync(shelf, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(shelf, e.name, 'shelf-entry.json')));
    assert.deepEqual(dirs.map((e) => e.name), ['stale-result-guard']);
  });

  it('starter list: no file or file name under shelf/ names the removed browser audio package', () => {
    const re = new RegExp('voice' + '[ _-]?client|browser-' + 'voice', 'i');
    const hits = [];
    (function walk(dir) {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (re.test(e.name)) hits.push(p);
        if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (re.test(fs.readFileSync(p, 'utf8'))) hits.push(p);
      }
    }(shelf));
    assert.deepEqual(hits, []);
  });
});
