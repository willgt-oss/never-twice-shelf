---
id: stale-result-guard
title: Stale result guard
version: 0.1.0
licence: Apache-2.0
author: WillGT
capabilities: stale-async-result-guard
reference_implementation: reference/
---
# Stale result guard

A spec package. It says what the thing must do and how to check it. The folder `reference/` holds one working implementation you may use, adapt, or ignore and build your own from this spec.

## 1. What it does
When the same kind of async work is started twice (a search box, a file picker, a refresh button), the older call can finish last and overwrite the newer answer. The guard lets each call ask, after every wait, "am I still the latest call?" and drop its result when the answer is no.

## 2. Requirements
Each requirement has exactly one acceptance check, and `ac.feature` has exactly one scenario for each, tagged with its id.

| id | Requirement | Acceptance check |
|---|---|---|
| SRG-001 | A guard is made by one call, `createLatestGuard()`. It has one method, `next()`, which marks the start of a piece of work and returns that work's check, a function with no arguments that returns true or false | `createLatestGuard()` returns an object whose only method is `next`; `next()` returns a function; calling that function returns a boolean |
| SRG-002 | A check is true right after its `next()` and stays true, however often it is asked, while no newer `next()` has been called on the same guard. Asking changes nothing | After one `next()`, its check returns true 10 times in a row |
| SRG-003 | Once a newer `next()` is called on the same guard, every older check is false and only the newest check is true. A check that became false never becomes true again | After 1000 `next()` calls exactly one check is true, the last one; the first stays false when asked 5 more times |
| SRG-004 | When an older call finishes after a newer one, the older result is dropped and the newer result is the one shown, whether the older call finishes with a value or with an error | Call A starts, call B starts and finishes, then A finishes: only B's value was shown. The same with A failing: the failure is recognised as stale by A's check and B's value is shown |
| SRG-005 | Calling `next()` without starting any work (for example when the user clears the field) makes every call in flight stale | A call starts and waits; `next()` is called and its check is ignored; the waiting call finishes and shows nothing |
| SRG-006 | Two guards do not affect each other | `next()` on guard 2, twice, leaves guard 1's check true |
| SRG-007 | The implementation has no dependencies, is plain ES module JavaScript, and ships typings that declare `createLatestGuard`, `LatestGuard` and `IsLatest` | The reference `package.json` lists no `dependencies`; the typings file declares those three names |

## 3. Interface
In plain words:

- `createLatestGuard()` returns a guard.
- `guard.next()` is called when a piece of work starts. It returns a check.
- `check()` returns true while this work is still the latest on its guard and false once newer work has started on that guard.
- The caller asks the check after every wait and returns without using the result when it is false.

Typings (also in `reference/src/latestGuard.d.ts`):

```ts
export type IsLatest = () => boolean;
export interface LatestGuard { next(): IsLatest; }
export function createLatestGuard(): LatestGuard;
```

## 4. Not in this package
Cancelling the work itself (for example aborting a network request) is not covered. The guard only decides whether to use a result.

## 5. Using it
Read the requirements, then either copy the reference implementation or write your own and run the checks in `ac.feature` against it. The reference test runs every requirement's check: from this folder, `node --test`.
