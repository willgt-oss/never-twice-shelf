/** Returns true only while no newer `next()` call has been made on the same guard. */
export type IsLatest = () => boolean;

export interface LatestGuard {
  /** Mark the start of a piece of async work; returns its "am I still the latest?" check. */
  next(): IsLatest;
}

export function createLatestGuard(): LatestGuard;
