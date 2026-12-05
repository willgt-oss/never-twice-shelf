# stale-result-guard

A spec package for the free shelf.

When you start the same kind of async work twice (a search box, a file picker, a refresh button),
the older call can finish last and overwrite the newer answer. This package describes a tiny check:
after each `await`, ask "am I still the latest call?" and drop the result if not.

## What is in this folder

| File | What it is |
|---|---|
| `SPEC.md` | The requirements, one acceptance check each, and the interface |
| `ac.feature` | One scenario per requirement, tagged with its id |
| `shelf-entry.json` | This package's row in the shelf index |
| `reference/` | One working implementation: 15 lines, no dependencies, plain ES module JavaScript with typings |
| `LICENSE`, `NOTICE` | Apache-2.0 |

## Using the reference implementation

```js
import { createLatestGuard } from './reference/src/latestGuard.js';

const guard = createLatestGuard();

async function search(query, show) {
  const isLatest = guard.next();          // mark the start of this call
  const results = await fetchResults(query);
  if (!isLatest()) return;                // a newer search started: drop this answer
  show(results);
}
```

Calling `guard.next()` without awaiting anything (for example when the user clears the field)
also makes every in-flight call stale.

## Test

From this folder (Node 18 or newer to run the tests; the code itself needs nothing newer than Node 14.17):

```
node --test
```

## Licence

Apache-2.0. See LICENSE and NOTICE.
