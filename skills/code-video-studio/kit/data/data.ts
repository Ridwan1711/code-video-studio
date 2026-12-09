/**
 * data.json contract for the data-explainer skill. Every number in a data video comes from here,
 * with its source name + URL + date. `scripts/validate_data.py` enforces the same rules.
 */
export interface DataSource {
  name: string;
  url: string;
  /** YYYY-MM-DD: when the source published / last updated the figure. */
  date: string;
  /** Optional license / terms note (maps, open data). */
  license?: string;
}

export interface Dataset {
  label: string;
  unit: string;
  sources: DataSource[];
  /** Series keyed by period ("2020") or table keyed by id/province code ("ID-JK"). */
  values: Record<string, number>;
  /** True when the numbers are an estimate / projection. Needs `estimateNote`. */
  estimate?: boolean;
  estimateNote?: string;
  /** Free text: legal basis, what is included / left out. */
  note?: string;
  /** Second, independent source for the same numbers (checked within `tolerance`). */
  crossCheck?: { source: DataSource; values: Record<string, number>; tolerance?: number };
}

export interface DataFile {
  title: string;
  /** The date the video states its numbers are "per" (never leave a data video undated). */
  asOf: string;
  datasets: Record<string, Dataset>;
}

/** Unique sources used by the given datasets (all of them when `ids` is omitted), in order. */
export function sourcesOf(data: DataFile, ids?: string[]): DataSource[] {
  const out: DataSource[] = [];
  const seen = new Set<string>();
  for (const id of ids ?? Object.keys(data.datasets)) {
    const ds = data.datasets[id];
    if (!ds) continue;
    for (const s of [...ds.sources, ...(ds.crossCheck ? [ds.crossCheck.source] : [])]) {
      if (seen.has(s.url)) continue;
      seen.add(s.url);
      out.push(s);
    }
  }
  return out;
}

/** [key, value] pairs of a dataset, optionally only some keys, in `keys` order. */
export function entriesOf(ds: Dataset, keys?: string[]): Array<[string, number]> {
  if (keys) return keys.filter((k) => k in ds.values).map((k) => [k, ds.values[k]]);
  return Object.entries(ds.values);
}
