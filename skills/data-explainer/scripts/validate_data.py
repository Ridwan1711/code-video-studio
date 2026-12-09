#!/usr/bin/env python3
"""Validate a data-explainer data.json. Exit 1 on any error, so it can gate a render.

Rules (the "never invent a number" rule, enforced):
  * top level: title, asOf (YYYY-MM-DD), datasets (non-empty)
  * every dataset: label, unit, sources[] (each: name, http(s) url, date YYYY-MM-DD), values{} (all finite numbers)
  * estimate:true needs estimateNote (estimates must be labelled)
  * crossCheck (second independent source): its values must agree with `values` on shared keys
    within `tolerance` (default 0.5%); at least 80% of the keys must be shared; the same URL as a
    primary source is rejected (that is not independent)
  * a source dated after asOf is rejected; a source older than --max-age-days (default 800) warns

Usage: python validate_data.py projects/<slug>/data.json [--max-age-days 800] [--quiet]
"""
import argparse, datetime as dt, json, math, re, sys
from urllib.parse import urlparse

DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def d(s):
    return dt.date.fromisoformat(s)


def check_source(src, where, errs, warns, as_of, max_age):
    if not isinstance(src, dict):
        errs.append(f"{where}: source must be an object")
        return
    for k in ("name", "url", "date"):
        if not src.get(k) or not isinstance(src.get(k), str):
            errs.append(f"{where}: source missing '{k}'")
    u = src.get("url", "")
    p = urlparse(u)
    if u and (p.scheme not in ("http", "https") or not p.netloc):
        errs.append(f"{where}: url '{u}' is not an http(s) link")
    ds = src.get("date", "")
    if ds:
        if not DATE.match(ds):
            errs.append(f"{where}: date '{ds}' must be YYYY-MM-DD")
        else:
            try:
                age = (as_of - d(ds)).days if as_of else 0
                if age < 0:
                    errs.append(f"{where}: source date {ds} is after asOf")
                elif age > max_age:
                    warns.append(f"{where}: source is {age} days older than asOf; is it still current?")
            except ValueError:
                errs.append(f"{where}: date '{ds}' is not a real date")


def numbers(vals, where, errs):
    if not isinstance(vals, dict) or not vals:
        errs.append(f"{where}: values must be a non-empty object")
        return {}
    ok = {}
    for k, v in vals.items():
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
            errs.append(f"{where}: value for '{k}' is not a finite number ({v!r})")
        else:
            ok[k] = v
    return ok


def validate(data, max_age=800):
    errs, warns = [], []
    if not isinstance(data, dict):
        return ["root must be an object"], []
    if not data.get("title"):
        errs.append("missing title")
    as_of = None
    if not DATE.match(str(data.get("asOf", ""))):
        errs.append("missing/invalid asOf (YYYY-MM-DD): a data video must be dated")
    else:
        try:
            as_of = d(data["asOf"])
        except ValueError:
            errs.append("asOf is not a real date")
    dss = data.get("datasets")
    if not isinstance(dss, dict) or not dss:
        errs.append("datasets must be a non-empty object")
        return errs, warns
    for did, ds in dss.items():
        w = f"dataset '{did}'"
        if not isinstance(ds, dict):
            errs.append(f"{w}: must be an object")
            continue
        for k in ("label", "unit"):
            if not ds.get(k):
                errs.append(f"{w}: missing '{k}'")
        srcs = ds.get("sources")
        if not isinstance(srcs, list) or not srcs:
            errs.append(f"{w}: needs at least one source (name + url + date)")
            srcs = []
        for i, s in enumerate(srcs):
            check_source(s, f"{w} sources[{i}]", errs, warns, as_of, max_age)
        vals = numbers(ds.get("values"), w, errs)
        if ds.get("estimate") and not ds.get("estimateNote"):
            errs.append(f"{w}: estimate:true needs an estimateNote (label what is estimated and how)")
        cc = ds.get("crossCheck")
        if cc is not None:
            cw = f"{w} crossCheck"
            check_source(cc.get("source"), cw, errs, warns, as_of, max_age)
            cvals = numbers(cc.get("values"), cw, errs)
            if cc.get("source", {}).get("url") in [s.get("url") for s in srcs if isinstance(s, dict)]:
                errs.append(f"{cw}: same URL as a primary source; a cross-check must be independent")
            tol = cc.get("tolerance", 0.005)
            shared = [k for k in vals if k in cvals]
            if vals and len(shared) < 0.8 * len(vals):
                errs.append(f"{cw}: only {len(shared)}/{len(vals)} keys overlap (need >= 80%)")
            for k in shared:
                a, b = vals[k], cvals[k]
                rel = abs(a - b) / max(abs(a), abs(b), 1e-9)
                if rel > tol:
                    errs.append(f"{cw}: '{k}' differs {rel*100:.2f}% ({a} vs {b}) > tolerance {tol*100:.2f}%")
    return errs, warns


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("path")
    ap.add_argument("--max-age-days", type=int, default=800)
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()
    try:
        data = json.load(open(a.path, encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        print(f"FAIL: cannot read {a.path}: {e}")
        sys.exit(1)
    errs, warns = validate(data, a.max_age_days)
    for w in warns:
        print("warn:", w)
    for e in errs:
        print("ERROR:", e)
    if errs:
        print(f"FAIL: {len(errs)} error(s)")
        sys.exit(1)
    if not a.quiet:
        n = len(data["datasets"])
        print(f"OK: {n} dataset(s), every number has a source + url + date (asOf {data['asOf']})")


if __name__ == "__main__":
    main()
