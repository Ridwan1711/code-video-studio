# Benchmark: hook scores of existing episodes (Dec 2026)

`python3 -I .agents/skills/hook-optimizer/scripts/hook_score.py --table <projects...>` on 11 episodes across all
series (word timings from each project's `public/audio/timeline.json`). Higher is better; 70+ publish, 55-69 fix the
top two items, below 55 rewrite the opening.

| episode | style | skor | kata pertama (dtk) | kata/3 dtk | teks pertama (frame) | unsur hook | panjang title | nilai |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- | ---: | :-: |
| budi-ep1-perkenalan-minus | stickman-story | 60.4 | 0.15 | 3 | - | - | 70 | C |
| budi-ep20-kas-tiga-jumat | stickman-story | 95.5 | 0.0 | 8 | 0 | conflict, number | 38 | A |
| fakta-mitos-ep1-hp-beras | stickman-3d | 74.0 | 0.0 | 8 | - | address, question | 54 | B |
| fakta-mitos-ep10-permen-karet-tujuh-tahun | stickman-3d | 75.0 | 0.0 | 9 | - | curiosity, number, question | 72 | B |
| mesin-ep1-generator-air | mechanism-explainer | 53.5 | 0.0 | 9 | - | address, curiosity, question | 0 | D |
| mesin-ep3-kulkas | mechanism-explainer | 50.5 | 0.0 | 8 | - | conflict, curiosity | 0 | D |
| code2video-ep1-fungsi-waktu | code-cast | 54.5 | 0.0 | 10 | - | - | 72 | D |
| code2video-ep8-masuk-ke-3d | code-cast | 67.5 | 0.0 | 7 | - | - | 61 | C |
| tips-anti-burnout | stickman-story | 80.5 | 0.0 | 8 | - | number, question | 39 | B |
| wawan-ep1-pixel | pixel-sim | 46.7 | 0.0 | 14 | - | question | 0 | D |
| plant-photosynthesis-8bit | pixel-sim | 15.5 | - | 0 | - | - | 0 | D |

## Highlights

- **Speech starts at frame 0 almost everywhere** (first word 0.0 s, 8-10 words in the first 3 s). That part of the
  hook is solved across series; do not spend effort there.
- **Best: budi-ep20 (95.5).** Number + conflict in the first sentence ("Minus empat koma enam juta!"), a `banner`
  and elements visible at frame 0, `coverFrame` set at frame 36, title 38 characters with the promise paid off in the narration.
  It is the template for the other Budi episodes.
- **Weak points are packaging and the first sentence, not speech speed**: mechanism-explainer / code-cast storyboards have
  no `elements`/`beats` the scorer can read, so headline timing earns partial credit until `publish.hookText` is set.
- **Fakta atau Mitos (74-75)** hooks are strong (question + address / number) and speech starts at 0 s. They lose points
  for no `publish.hookText` / `coverFrame` (no proof the headline is on screen by frame 15) and for the "| Eps N" tail
  eating title length (72 characters on ep10).
- **code2video-ep1 (54.5)** opens on a channel-level claim with no number, question or conflict in the first sentence
  ("Semua video di channel ini ... nggak ada satu pun yang diedit di timeline") and its 72-character title is cut in the feed.
  Fix: open on the concrete result ("Video ini 0 menit di timeline"), then explain; shorten the title.
- **budi-ep1 (60.4)** opens with "Haaaaiiii... Gueee... Budi.": a greeting, 3 words in the first 3 s, no number / question
  / conflict; its title also carries an emoji and 8 hashtags (ideal 3-6). Series intros are the weakest hooks; open on the problem.
- The 3 weakest scorers (mesin-ep1 53.5, mesin-ep3 50.5, wawan-ep1-pixel 46.7) have no `publish` block at all, so the title,
  caption and cover items earn nothing.
- `plant-photosynthesis-8bit` (15.5) is a silent pixel-sim without a timeline; the score is mostly "unknown", not "bad".

## Shorts cutter, tested

- `shorts_cut.py` on `budi-ep20-kas-tiga-jumat` (native 9:16, 73 s, `out/*_master.mp4`): 2 self-contained segments
  (0-37 s "Minus empat koma enam juta!", 46-73 s "Kas turun, utang turun, saldo diam."), mastered to -14.0 LUFS
  (ebur128), cover JPGs written. Native 9:16 sources are not burned with hook text by default.
- The 16:9 path (blurred-background fill + burned hook text over the blur band) was exercised on a synthetic 16:9
  copy of the same episode (padded, first 40 s), output 1080x1920. A real 16:9 render (the code2video episodes have none
  in this repo checkout) is still worth one manual check on the desktop. Outputs stay out of git (`/tmp/shorts-*`).
