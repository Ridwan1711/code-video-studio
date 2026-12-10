# Si Wawan: digerakin doang vs diarahkan

Project Remotion (React + SVG). Karakter chibi original "Wawan" ngelakuin aksi yang sama
(loncat, nangkep bintang pakai jambul, mendarat, nyentil bintangnya balik) di dua panel:
atas **tanpa directed**, bawah **directed**. 1080x1920, 30fps, ~33.7 detik.

## Jalanin
```
npm install
npm run dev      # Remotion Studio, preview + scrub
npm run render   # bikin out/wawan-directed-vs-tanpa.mp4
```

Komposisi:
- `Wawan`: video utama (judul, 6 bab perbandingan, penutup)
- `WawanDirectedLoop` / `WawanTanpaDirectedLoop`: satu siklus 4 detik, layar penuh, buat ngecek loop

## Isi folder src
- `Wawan.tsx`: karakternya, digambar SVG. Semua pose lewat props (squash/stretch, tangan, mata, mulut, jambul, smear).
- `motion.ts`: inti "directing". `directed()` vs `undirected()` ngasih state tiap frame dari siklus 120 frame.
- `Panel.tsx`: panggung (langit, bukit parallax, kamera, flash, debu).
- `Main.tsx`: urutan video dan teks bab.
- `palette.ts`: palet senja vs warna default.

## Yang beda di versi directed
1. Palet: 5 warna senja, kuning cuma buat bintang biar mata langsung ke situ.
2. Antisipasi: jongkok 12 frame sebelum loncat.
3. Squash & stretch + follow-through di jambul.
4. Pose on twos (ganti tiap 2 frame) + smear frame waktu gerak cepat.
5. Satu momen kunci: puncak lompatan ditahan, flash, mata bintang.
6. Kamera dorong ke momen, getar pas mendarat, frame 120 = frame 0 jadi loop mulus.

Font: Inter Display & JetBrains Mono (SIL OFL), ada di public/fonts.

## Font
`src/fonts.ts` loads Inter Display (Black/Bold/SemiBold) and JetBrains Mono (Medium/Bold) from
`public/fonts/`. The font files are not committed here: download them from
[Inter](https://github.com/rsms/inter/releases) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono/releases)
(both SIL OFL) into `public/fonts/`. Without them the render still works and falls back to system fonts.
