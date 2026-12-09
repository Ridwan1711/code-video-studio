---
name: data-explainer
description: >-
  Make data videos about Indonesian public numbers (UMP, inflasi, harga, populasi, APBN) with sourced,
  animated charts: a hook with one surprising number, 3-4 data beats (line chart, comparison bars,
  donut, stat card, Indonesia province map), "jadi artinya buat kamu", and a source card. Every number
  comes from a validated data.json with source name + URL + date. Use for any "berapa / kenapa
  bedanya / naik berapa" explainer where the numbers carry the story. Remotion kit module kit/data.
---

# Data explainer (sourced numbers, animated charts)

Worked example: `projects/data-ep1-ump-2025` ("UMP 2025: kenapa gaji minimum Jakarta 2,5x Jawa Tengah?", 66 s,
1080x1920). Demo still: `docs/showcase/data-explainer.png` (composition `DataScene` in `projects/_kit-showcase`).

## The one rule: never invent a number
Every figure on screen is read from `data.json`. Derived figures (ratio, % change, bucket counts) are computed in code
from those values, never typed. A data video without sources is an opinion video.

```json
{ "title": "...", "asOf": "2025-01-31",
  "datasets": { "ump2025": {
    "label": "UMP 2025, per bulan", "unit": "Rp/bulan",
    "sources": [{ "name": "Detik Finance", "url": "https://...", "date": "2025-01-06" }],
    "values": { "ID-JK": 5396761, "ID-JT": 2169349 },
    "note": "legal basis, what is left out",
    "crossCheck": { "source": { "name": "CNN Indonesia", "url": "https://...", "date": "2024-12-12" },
                    "values": { "ID-JK": 5396760 }, "tolerance": 0.001 } } } }
```
Province keys are ISO 3166-2 (`ID-JK`, `ID-JT`...). Estimates need `"estimate": true` + `estimateNote` and must be said as
estimates in the narration.

## Workflow
```bash
# 1. collect: two independent sources per dataset (news/portal + official: BPS, Kemnaker, Kemenkeu, BI).
#    Official sites often block bots; a reputable outlet quoting the regulation plus a second outlet is fine,
#    but record exactly what each printed. Where they disagree, use the newer / final one and say so in `note`.
# 2. validate (fails the build on a missing source, bad date, non-number, or a cross-check that disagrees)
python3 -I .agents/skills/data-explainer/scripts/validate_data.py projects/<slug>/data.json
# 3. scaffold + storyboard (hook, beats, kamu, sumber), then the lint gate
node .agents/skills/code-video-studio/scripts/scaffold_project.mjs --slug data-epN-<topic>
python3 -I .agents/skills/anti-slop/scripts/slop_check.py projects/<slug>
# 4. scenes in src/scenes/*.tsx read data.json (see UmpScenes.tsx). Preview before the voice exists:
python3 .agents/skills/data-explainer/scripts/estimate_timeline.py projects/<slug>   # placeholder timings, no audio
# 5. real voice (ElevenLabs, see code-video-studio `references/tts-providers.md`) overwrites the placeholder timeline, then render + master
python3 .agents/skills/code-video-studio/scripts/generate_tts.py --storyboard projects/<slug>/storyboard.json --out-dir projects/<slug>/public/audio
```

## Format (55-75 s, 9:16)
1. **Hook (0-7 s)**: ONE surprising number or ratio, shown big (StatCard / counting Rupiah) on the word that says it,
   then the question. "Jakarta Rp5,4 juta, Jawa Tengah Rp2,2 juta. 2,5 kali lipat. Kenapa?"
2. **3-4 data beats**, one chart each, one claim per chart, the chart appears on the word that names it:
   map (where) -> bars (who is top/bottom) -> line (over time) -> donut (share). Highlight ONE thing per chart.
3. **"Jadi artinya buat kamu..."**: the takeaway in plain words, one action (kinetic text works well).
4. **Source card (last scene, required)**: every source name, link, date, plus "Data per <tanggal>".
Narration reads numbers the way people say them ("Rp5,4 juta", "6,5 persen"), never a table.

## Chart rules (honesty)
- **Bars start at zero** (`ComparisonBars` always does). Share `max` and `labelW` between charts you compare.
- Lines may zoom the axis, but straight segments only (no smoothing: it invents data between points).
- One accent color on the thing the sentence is about, everything else muted. Max 5 donut slices; group the rest.
- Map: one single-hue ramp, grey = no data. Say so when provinces are missing.
- Date everything. Rupiah in Indonesian separators (`Rp5.396.761`, `Rp5,4 jt`), never `5,396,761`.
- Label estimates, projections and rounding. Keep "rata-rata" (average) and "median" apart; say which.

## Kit (`kit/data`, appended export in `kit/index.ts`, all in AutoScene's ELEMENTS too)
| Component | Use | Key props |
| --- | --- | --- |
| `StatCard` | one big number + change arrow | `value format label change upIsGood` |
| `RupiahText` | counting Rupiah text | `value format("short"/"full") fontSize` |
| `LineChart` | drawn-on line, moving head dot, callouts | `labels series marks area zero yFormat` |
| `ComparisonBars` | horizontal bars from zero | `items sort highlight max labelW format` |
| `PieDonut` | donut / pie, legend | `slices center centerSub legendFormat` |
| `IndonesiaMap` | province choropleth | `values{ISO} highlight labels domain legendLabel` |
| `SourceCard` | end card with sources | `sources footnote` |
Helpers: `DATA_THEMES` ("paper", "night"), `niceTicks`, `compactID`, `sourcesOf(data)`, `dateID`. All take `PlaceProps`
(`at`, `beat`, `enter`...), origin = center of the chart, and are deterministic (no `Math.random`).

### Map data and its limits
`kit/data/indonesiaGeo.ts` is generated by `scripts/build_geo.py` from **Natural Earth 1:10m admin-1 v5.1.1, public
domain** (no attribution required, noted on-screen anyway). It has **33 provinces** (borders before Kaltara 2012 and the
2022 Papua split). `GEO_ALIAS` draws Kalimantan Utara, Papua Tengah/Pegunungan/Selatan and Papua Barat Daya inside their
parent shape; a parent's own value wins. Say this in the video or footnote when it matters (the example does).
For a newer geometry, rerun `build_geo.py` with another public-domain / ODbL-with-attribution source and record the licence.

## Files
- `scripts/validate_data.py` (gate), `scripts/estimate_timeline.py` (placeholder timeline), `scripts/build_geo.py`
- `references/sourcing.md`: where to find Indonesian numbers, how to cross-check, what the example's cross-check caught
