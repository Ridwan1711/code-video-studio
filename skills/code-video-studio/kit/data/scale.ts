/** Small deterministic helpers for the data charts (no randomness, no Intl). */

/** "Nice" axis: ticks that land on 1/2/5 x 10^n. */
export function niceTicks(min: number, max: number, count = 5): { ticks: number[]; min: number; max: number } {
  if (!(max > min)) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / Math.max(1, count);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step * 1e-6; v += step) ticks.push(Number(v.toFixed(10)));
  return { ticks, min: lo, max: hi };
}

export type ChartPt = [number, number];

export function polylineLength(pts: ChartPt[]): number {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

/** Point at distance `d` along the polyline (clamped). */
export function pointAlong(pts: ChartPt[], d: number): ChartPt {
  if (pts.length === 1) return pts[0];
  let left = Math.max(0, d);
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (left <= seg || i === pts.length - 1) {
      const t = seg === 0 ? 1 : Math.min(1, left / seg);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    }
    left -= seg;
  }
  return pts[pts.length - 1];
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Short axis number in Indonesian style: 1.500 / 2,5 jt / 3 M. Used when no formatter is given. */
export function compactID(n: number): string {
  const abs = Math.abs(n);
  const fix = (v: number) => {
    const r = Number(v.toFixed(1));
    return String(r).replace(".", ",");
  };
  if (abs >= 1e12) return `${fix(n / 1e12)} T`;
  if (abs >= 1e9) return `${fix(n / 1e9)} M`;
  if (abs >= 1e6) return `${fix(n / 1e6)} jt`;
  if (abs >= 1e4) return `${fix(n / 1e3)} rb`;
  return String(Number(n.toFixed(2))).replace(".", ",");
}
