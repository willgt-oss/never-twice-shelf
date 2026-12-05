// Runs the acceptance check of every requirement in SPEC.md against the reference implementation,
// and proves that SPEC.md, ac.feature and these checks name exactly the same requirements.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLatestGuard } from '../reference/src/latestGuard.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

/** The reference's check for each requirement: the same expectation as the scenario in ac.feature. */
export const CHECKS = {
  'SRG-001'() {
    const guard = createLatestGuard();
    assert.deepEqual(Object.keys(guard), ['next']);
    const check = guard.next();
    assert.equal(typeof check, 'function');
    assert.equal(typeof check(), 'boolean');
  },
  'SRG-002'() {
    const guard = createLatestGuard();
    const check = guard.next();
    for (let i = 0; i < 10; i++) assert.equal(check(), true);
  },
  'SRG-003'() {
    const guard = createLatestGuard();
    const checks = [];
    for (let i = 0; i < 1000; i++) checks.push(guard.next());
    const asked = checks.map((c) => c());
    assert.equal(asked.filter(Boolean).length, 1);
    assert.equal(asked[999], true);
    for (let i = 0; i < 5; i++) assert.equal(checks[0](), false);
  },
  async 'SRG-004'() {
    for (const outcome of ['value', 'error']) {
      const guard = createLatestGuard();
      let shown = null;
      let staleSeen = null;
      let settle;
      const readA = new Promise((resolve, reject) => (settle = outcome === 'value' ? resolve : reject));
      const isLatestA = guard.next();
      const a = readA.then(
        (v) => { if (isLatestA()) shown = v; },
        () => { staleSeen = !isLatestA(); },
      );
      const isLatestB = guard.next();
      const valueB = await Promise.resolve('B');
      if (isLatestB()) shown = valueB;
      settle(outcome === 'value' ? 'A' : new Error('boom'));
      await a;
      assert.equal(shown, 'B');
      assert.equal(isLatestA(), false);
      if (outcome === 'error') assert.equal(staleSeen, true);
    }
  },
  async 'SRG-005'() {
    const guard = createLatestGuard();
    let shown = null;
    let finish;
    const slow = new Promise((resolve) => (finish = resolve));
    const isLatest = guard.next();
    const call = slow.then((v) => { if (isLatest()) shown = v; });
    guard.next(); // no work started: the user cleared the field
    finish('late');
    await call;
    assert.equal(shown, null);
  },
  'SRG-006'() {
    const g1 = createLatestGuard();
    const g2 = createLatestGuard();
    const one = g1.next();
    g2.next();
    g2.next();
    assert.equal(one(), true);
  },
  'SRG-007'() {
    const pkg = JSON.parse(read('reference/package.json'));
    assert.equal(pkg.dependencies, undefined);
    assert.equal(pkg.type, 'module');
    const types = read('reference/src/latestGuard.d.ts');
    for (const name of ['createLatestGuard', 'LatestGuard', 'IsLatest']) assert.ok(types.includes(name), `typings declare ${name}`);
  },
};

const specIds = [...read('SPEC.md').matchAll(/^\|\s*(SRG-\d+)\s*\|/gm)].map((m) => m[1]);
const featureTags = [...read('ac.feature').matchAll(/^\s*@(SRG-\d+)\s*$/gm)].map((m) => m[1]);
const scenarios = (read('ac.feature').match(/^\s*Scenario:/gm) || []).length;

describe('stale-result-guard: SPEC.md, ac.feature and the reference agree', () => {
  it('spec package: every requirement of SPEC.md has exactly one scenario in ac.feature, and no scenario is untagged', () => {
    assert.ok(specIds.length >= 1);
    assert.equal(new Set(specIds).size, specIds.length, 'requirement ids in SPEC.md are unique');
    assert.deepEqual([...featureTags].sort(), [...specIds].sort());
    assert.equal(scenarios, specIds.length);
  });

  it('spec package: every requirement has exactly one check here and the reference passes it (listed below)', () => {
    assert.deepEqual(Object.keys(CHECKS).sort(), [...specIds].sort());
  });
});

describe('stale-result-guard: the reference passes the acceptance check of each requirement', () => {
  for (const id of specIds) {
    it(`${id} (spec package)`, async () => {
      await CHECKS[id]();
    });
  }
});
