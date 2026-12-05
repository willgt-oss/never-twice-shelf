/**
 * Stale-result guard for overlapping async work. Call `next()` when work starts; it returns a
 * check that is true only while no newer `next()` has been called. After an await, drop the
 * result when the check is false.
 */
export function createLatestGuard() {
  let current = 0;
  return {
    next() {
      current += 1;
      const mine = current;
      return () => mine === current;
    },
  };
}
