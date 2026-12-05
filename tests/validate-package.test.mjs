// Tests of the package validator (tools/validate-package.js) on fixture packages.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { validatePackage, ONE_REFERENCE_RULE } = require('../tools/validate-package.js');
const here = path.dirname(fileURLToPath(import.meta.url));
const real = path.join(here, '..', 'stale-result-guard');

let tmp;
let n = 0;
before(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-fixture-')); });
after(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

/** A fresh copy of the real package under its own folder name (the id must equal the folder name). */
function fixture(mutate) {
  const dir = path.join(tmp, 'case' + (n += 1), 'stale-result-guard');
  fs.cpSync(real, dir, { recursive: true });
  if (mutate) mutate(dir);
  return dir;
}
const names = (r) => r.errors.map((e) => e.file);

describe('the package validator', () => {
  it('package validator: a fixture with all required files passes', () => {
    const r = validatePackage(fixture());
    assert.deepEqual(r.errors, []);
    assert.equal(r.ok, true);
  });

  for (const file of ['SPEC.md', 'ac.feature', 'shelf-entry.json', 'LICENSE']) {
    it(`package validator: a fixture missing ${file} fails and names ${file}`, () => {
      const r = validatePackage(fixture((d) => fs.rmSync(path.join(d, file))));
      assert.equal(r.ok, false);
      assert.ok(names(r).includes(file), names(r).join(', '));
    });
  }

  it('package validator: a fixture with two reference folders fails and names the one-reference rule', () => {
    const r = validatePackage(fixture((d) => fs.cpSync(path.join(d, 'reference'), path.join(d, 'reference-2'), { recursive: true })));
    assert.equal(r.ok, false);
    assert.ok(names(r).includes(ONE_REFERENCE_RULE), names(r).join(', '));
  });

  it('package validator: a package without any reference folder is valid when its row says so', () => {
    const r = validatePackage(fixture((d) => {
      fs.rmSync(path.join(d, 'reference'), { recursive: true });
      fs.rmSync(path.join(d, 'checks'), { recursive: true });
      const row = JSON.parse(fs.readFileSync(path.join(d, 'shelf-entry.json'), 'utf8'));
      row.reference = false;
      row.files = row.files.filter((f) => !f.path.startsWith('reference/') && !f.path.startsWith('checks/'));
      fs.writeFileSync(path.join(d, 'shelf-entry.json'), JSON.stringify(row));
    }));
    assert.deepEqual(r.errors, []);
  });

  it('package validator: SPEC.md without an Interface section fails and names SPEC.md', () => {
    const r = validatePackage(fixture((d) => {
      const p = path.join(d, 'SPEC.md');
      fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/^## 3\. Interface$/m, '## 3. Shape'));
    }));
    assert.ok(names(r).includes('SPEC.md'));
  });
});

describe('the validator checks the package against its own files', () => {
  it('spec package: the real stale-result-guard package passes the validator', () => {
    const r = validatePackage(real);
    assert.deepEqual(r.errors, []);
  });

  it('spec package: a requirement without a scenario fails and names ac.feature', () => {
    const r = validatePackage(fixture((d) => {
      const p = path.join(d, 'ac.feature');
      fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('@SRG-003', '@SRG-099'));
    }));
    assert.ok(names(r).includes('ac.feature'));
  });

  it('spec package: a changed file whose hash is not updated fails and names the file', () => {
    const r = validatePackage(fixture((d) => fs.appendFileSync(path.join(d, 'reference/src/latestGuard.js'), '\n// edited\n')));
    assert.ok(names(r).includes('reference/src/latestGuard.js'));
  });

  it('spec package: the package carries the capability stale-async-result-guard', () => {
    const row = JSON.parse(fs.readFileSync(path.join(real, 'shelf-entry.json'), 'utf8'));
    assert.deepEqual(row.capabilities, ['stale-async-result-guard']);
  });

  it('spec package: code and test moved under reference/ and the old places are gone', () => {
    for (const f of ['reference/src/latestGuard.js', 'reference/src/latestGuard.d.ts', 'reference/tests/latestGuard.test.js']) assert.ok(fs.existsSync(path.join(real, f)), f);
    for (const f of ['src', 'tests']) assert.equal(fs.existsSync(path.join(real, f)), false, f);
  });
});
