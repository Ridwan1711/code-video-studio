# Sourcing Indonesian numbers

## Where to look (in this order)
1. **Official**: BPS (bps.go.id, Statistik Indonesia, tabel dinamis), Kemnaker (UMP/UMK, Permenaker), Kemenkeu (APBN,
   nota keuangan), Bank Indonesia (kurs, inflasi, suku bunga), Kemendagri (populasi), data.go.id.
   They often block automated fetches (the example sandbox got 403 from bps.go.id); open them in a browser, copy the figure,
   write the URL you used.
2. **Data desks that cite officials**: Databoks (Katadata), GoodStats, CNN Indonesia, Detik Finance, Bisnis, Kontan. Use
   the page that prints the table and the date; they are fine as a source when a second one agrees.
3. **Never**: AI summaries, screenshots without a link, a number you "remember".

## Cross-check recipe
Two independent pages for the same dataset (different publishers). Put the newer / final one in `sources`+`values`, the other in
`crossCheck`. `validate_data.py` compares shared keys (default tolerance 0.5%). A mismatch is a finding, not noise.

## What the cross-check caught in `data-ep1-ump-2025`
- Databoks (12 Des 2024) printed the same number for Kepulauan Riau and Bangka Belitung (Rp3.623.654); Detik and CNN both give
  Bangka Belitung Rp3.876.600. A 6% difference: Databoks dropped. Without a second source it would be on screen.
- Papua Barat: CNN 12 Des (not yet final) Rp3.613.545, Detik 6 Jan final Rp3.615.000. Final wins; the difference is
  inside tolerance, noted in `note`.
- Sumatera Utara: Detik 2.992.599 vs CNN 2.992.559 (typo in one). The video only shows it inside a map/bucket, never as an exact figure.
- The source dated after `asOf` was rejected by the validator: `asOf` must be the date of the newest source.

## Stating it on screen
`SourceCard` lists name, short URL and date. The footnote says the date of the data and the key caveat
("UMP = batas bawah, bukan rata-rata gaji"). Put the full URLs in the post description / pinned comment.
