/**
 * Indonesian number formatting, implemented by hand so renders do not depend
 * on the headless browser's ICU locale data.
 */

/** 1234567.8 -> "1.234.567,8" (decimals = fixed digits after the comma). */
export function formatID(n: number, decimals = 0): string {
  const fixed = Math.abs(n).toFixed(decimals);
  const [int, dec] = fixed.split(".");
  const withDots = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (n < 0 ? "-" : "") + withDots + (dec ? "," + dec : "");
}

const short = (v: number, decimals: number) => {
  const rounded = Number(v.toFixed(decimals));
  return formatID(rounded, Number.isInteger(rounded) ? 0 : decimals);
};

/**
 * Rupiah, compact by default:
 *   formatRupiah(20000)        -> "Rp20 rb"
 *   formatRupiah(11_940_000)   -> "Rp11,9 jt"
 *   formatRupiah(1.5e9)        -> "Rp1,5 M"
 *   formatRupiah(250000, { short: false }) -> "Rp250.000"
 */
export function formatRupiah(rp: number, opts: { short?: boolean; decimals?: number } = {}): string {
  const { short: isShort = true, decimals = 1 } = opts;
  if (!isShort) return `Rp${formatID(Math.round(rp))}`;
  const abs = Math.abs(rp);
  if (abs >= 1e12) return `Rp${short(rp / 1e12, decimals)} T`;
  if (abs >= 1e9) return `Rp${short(rp / 1e9, decimals)} M`;
  if (abs >= 1e6) return `Rp${short(rp / 1e6, decimals)} jt`;
  if (abs >= 1e3) return `Rp${short(rp / 1e3, decimals)} rb`;
  return `Rp${formatID(Math.round(rp))}`;
}

/** Storyboards often store money in "juta" units: formatJuta(0.02) -> "Rp20 rb". */
export const formatJuta = (jt: number, opts?: { short?: boolean; decimals?: number }) =>
  formatRupiah(jt * 1e6, opts);

/** 0.734 -> "73%" */
export const formatPercent = (ratio: number, decimals = 0) => `${formatID(ratio * 100, decimals)}%`;
