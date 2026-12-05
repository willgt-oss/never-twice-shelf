import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createLatestGuard } from '../src/latestGuard.js';

/** The last write that passes the guard is the value shown. */
async function choose(guard, read, show) {
  const isLatest = guard.next();
  const value = await read;
  if (!isLatest()) return;
  show(value);
}

describe('createLatestGuard', () => {
  it('shows only the second call result when the first finishes last', async () => {
    const guard = createLatestGuard();
    let shown = null;
    let finishA;
    const readA = new Promise((resolve) => (finishA = resolve));
    const a = choose(guard, readA, (n) => (shown = n));
    const b = choose(guard, Promise.resolve(20), (n) => (shown = n));
    await b;
    finishA(10);
    await a;
    assert.equal(shown, 20);
  });

  it('still shows the result when nothing newer started', async () => {
    const guard = createLatestGuard();
    let shown = null;
    await choose(guard, Promise.resolve(7), (n) => (shown = n));
    assert.equal(shown, 7);
  });

  it('drops an older result when the work was cleared', async () => {
    const guard = createLatestGuard();
    let shown = null;
    let finish;
    const slow = new Promise((resolve) => (finish = resolve));
    const a = choose(guard, slow, (n) => (shown = n));
    guard.next(); // cleared
    finish(5);
    await a;
    assert.equal(shown, null);
  });

  it('drops the answer of a rejecting older call and lets the newer one show', async () => {
    const guard = createLatestGuard();
    let shown = null;
    let failA;
    const readA = new Promise((_, reject) => (failA = reject));
    const isLatestA = guard.next();
    const a = readA.then(
      (v) => isLatestA() && (shown = v),
      () => {
        // an older failure must be recognisable as stale, so the caller can ignore it
        assert.equal(isLatestA(), false);
      },
    );
    await choose(guard, Promise.resolve('new'), (v) => (shown = v));
    failA(new Error('boom'));
    await a;
    assert.equal(shown, 'new');
  });

  it('reports the latest call as latest even when its own work fails', async () => {
    const guard = createLatestGuard();
    const isLatest = guard.next();
    await Promise.reject(new Error('x')).catch(() => {});
    assert.equal(isLatest(), true);
  });

  it('two overlapping calls: only the later check stays true', () => {
    const guard = createLatestGuard();
    const first = guard.next();
    assert.equal(first(), true);
    const second = guard.next();
    assert.equal(first(), false);
    assert.equal(second(), true);
  });

  it('a stale check never becomes true again', () => {
    const guard = createLatestGuard();
    const first = guard.next();
    guard.next();
    for (let i = 0; i < 5; i++) assert.equal(first(), false);
  });

  it('abort of the latest: a new next() makes the in-flight latest stale', async () => {
    const guard = createLatestGuard();
    const latest = guard.next();
    guard.next(); // abort / supersede the latest
    assert.equal(latest(), false);
  });

  it('many calls: only the last check is true', () => {
    const guard = createLatestGuard();
    const checks = [];
    for (let i = 0; i < 1000; i++) checks.push(guard.next());
    const trues = checks.filter((c) => c()).length;
    assert.equal(trues, 1);
    assert.equal(checks[999](), true);
    assert.equal(checks[0](), false);
  });

  it('separate guards do not affect each other', () => {
    const g1 = createLatestGuard();
    const g2 = createLatestGuard();
    const a = g1.next();
    g2.next();
    g2.next();
    assert.equal(a(), true);
  });
});
