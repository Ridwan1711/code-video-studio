/**
 * World clock. The video has two clocks:
 *  - real time (the frame): the narrator, the camera and the captions always use it;
 *  - world time: everything in the scene (projectiles, debris, leaves, smoke) is a pure function of it.
 * Time keys change how world time advances, so "freeze", "rewind" and "slip" are free.
 */
export type TimeMode = "run" | "stop" | "rewind" | "slip";

export type TimeKey = {
  /** frame where this mode starts */
  at: number;
  mode: TimeMode;
  /** world seconds per real second (default: run 1, stop 0, rewind -1.6, slip 0.12) */
  rate?: number;
  /** frames to ease into the new rate (default 6; 0 = hard cut) */
  ease?: number;
  /** jump world time to this value at `at` (e.g. restart a take) */
  set?: number;
};

const DEFAULT_RATE: Record<TimeMode, number> = { run: 1, stop: 0, rewind: -1.6, slip: 0.12 };

export type Clock = {
  /** world seconds at frame f */
  t: (f: number) => number;
  /** mode at frame f */
  mode: (f: number) => TimeMode;
  /** current rate at frame f (after easing) */
  rate: (f: number) => number;
};

export function makeClock(keys: TimeKey[], fps = 30, start = 0): Clock {
  const ks = [...keys].sort((a, b) => a.at - b.at);
  const rateAt = (f: number) => {
    let prev = 1;
    let r = 1;
    for (let i = 0; i < ks.length; i++) {
      const k = ks[i];
      if (k.at > f) break;
      const target = k.rate ?? DEFAULT_RATE[k.mode];
      const e = k.ease ?? 6;
      const p = e <= 0 ? 1 : Math.min(1, (f - k.at) / e);
      r = prev + (target - prev) * p;
      prev = target;
    }
    return r;
  };
  // integrate once per frame (cached), so t is exact and deterministic
  const cache: number[] = [];
  const t = (f: number): number => {
    const n = Math.max(0, Math.floor(f));
    if (cache.length === 0) cache.push(start);
    for (let i = cache.length; i <= n; i++) {
      let v = cache[i - 1] + rateAt(i - 1) / fps;
      const jump = ks.find((k) => k.at === i && k.set !== undefined);
      if (jump) v = jump.set!;
      cache.push(v);
    }
    const frac = f - n;
    return cache[n] + (frac ? (rateAt(n) / fps) * frac : 0);
  };
  const mode = (f: number): TimeMode => {
    let m: TimeMode = "run";
    for (const k of ks) if (k.at <= f) m = k.mode;
    return m;
  };
  return { t, mode, rate: rateAt };
}
