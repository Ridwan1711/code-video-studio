# Stickman: described vs directed

Project Remotion (React + SVG). Stickman original ngelakuin aksi yang sama: kuda-kuda,
flying kick ke samsak, mendarat, lompat mundur balik ke kuda-kuda. Atas **described**
(prompt "stickman nendang samsak" dikerjain secara harfiah), bawah **directed**.
1080x1920, 30fps, ~33.7 detik.

## Jalanin
```
npm install
npm run dev      # Remotion Studio
npm run render   # out/stickman-directed-vs-described.mp4
```
Komposisi: `Stickman` (video utama), `StickmanDirectedLoop` / `StickmanDescribedLoop` (satu siklus 4 detik, buat cek loop).

## Isi src
- `Stickman.tsx`: rig stickman (sudut sendi -> posisi), kaki otomatis nempel tanah, ikat kepala, smear.
- `motion.ts`: inti directing. `directed()` vs `described()` per frame dari siklus 120 frame.
- `Panel.tsx`: panggung, samsak, efek benturan, kamera.
- `Main.tsx`: urutan video & teks bab. `palette.ts`: kertas+tinta+merah vs warna default.

## Yang beda di versi directed
1. Palet: kertas, tinta, satu merah cuma buat benturan (dan ikat kepala).
2. Antisipasi: jongkok + tangan ditarik ke belakang sebelum loncat.
3. Pose on twos + smear di kaki yang nendang.
4. Satu momen kunci: hit-stop 6 frame, impact frame warna kebalik 2 frame, cakram merah, "BUGH!".
5. Kamera nyodok ke benturan + getar; vignette ngarahin mata.
6. Follow-through: ikat kepala ketinggalan gerak, samsak ngayun teredam dan diem pas frame 120 = frame 0.

## Font
`src/fonts.ts` loads Inter Display (Black/Bold/SemiBold) and JetBrains Mono (Medium/Bold) from
`public/fonts/`. The font files are not committed here: download them from
[Inter](https://github.com/rsms/inter/releases) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono/releases)
(both SIL OFL) into `public/fonts/`. Without them the render still works and falls back to system fonts.
