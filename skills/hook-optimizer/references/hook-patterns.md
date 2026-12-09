# Hook patterns for Indonesian Shorts

A hook = what the viewer hears + reads + sees in the first 3 seconds. All three must say "stay".

## 1. Patterns that work
| Pattern | Shape | Example (original) | Pay-off needed |
| :--- | :--- | :--- | :--- |
| Open loop | start mid-story, withhold the result | "Dia nolak uang dua juta. Alasannya bikin semua orang diam." | the reason, before the end |
| Contrarian claim | deny a common belief | "Nasi sama sekali nggak bikin ngantuk." | one proof within 10 s |
| Number shock | one concrete, surprising number first | "Rp47.000. Itu semua uang yang tersisa." | what the number means |
| "Kamu salah selama ini" | address the viewer's habit | "Kamu nyuci beras tiga kali? Itu buang vitamin." | the correct way |
| Visual-first | something odd happens before any explanation; text names it | HP jatuh ke mangkuk air, splash, headline "JANGAN KE BERAS" | the explanation |
| Question with stakes | question where a wrong answer costs | "Kalau cicilan telat sehari, dendanya berapa?" | the answer, by the middle |

Combine two: number + conflict ("Minus dua puluh juta, tapi dia nolak tawaran") is the strongest in our data.

## 2. Avoid
- Generic openers: "Tahukah kamu", "Halo guys", "Selamat datang", "Di video ini kita akan", channel intros, "Hari ini kita bahas".
- Clickbait the video does not pay off (the viewer leaves, completion tanks, the algorithm learns it). If the title says
  "rahasia", the secret must appear. The scorer flags title keywords that never occur in the narration.
- Starting with context ("Jadi, ceritanya..."), a logo, a fade from black, a title card with no motion, or a long breath before the first word.
- All-caps shouting for a whole sentence; more than 6 words of headline.
- Translated-English phrasing ("Anda tidak akan percaya..."). Write it the way a person talks.

## 3. First 3 seconds (hard rules)
1. Speech starts at <= 0.35 s (no `pauseBefore` on scene_01 line 0, trim leading silence).
2. A visual change by 0.5 s (frame 15): pop-in, cut, zoom, motion. Not a static frame.
3. Headline text on screen by frame 15 (large, 3-6 words, safe zone: below the platform top bar, above the caption, x margins 90 px).
4. >= 7 spoken words in 3 s; short words, no throat-clearing.
5. No logo/intro/outro bumper; the handle may sit in the HUD, small.
6. One idea. Second idea arrives after second 3.
7. Loop-friendly end: last line leads back to the first (helps rewatch).

## 4. Title, caption, hashtags per platform
| | TikTok | Instagram Reels | YouTube Shorts |
| :--- | :--- | :--- | :--- |
| Title | none; the on-screen headline + caption carry it | none | 40-70 chars, keyword/number first, <= 100 hard limit, series tag last (`| Eps. 10`) |
| Caption first line | <= 90 chars, the hook in words; the feed shows ~2 lines | first ~125 chars are visible; hook first, no link | description: line 1 = hook, then context, link last |
| Caption body | one question to trigger comments | one question + "simpan buat nanti" | context + chapters if > 60 s |
| Hashtags | 3-5: 1 broad, 2 niche, 1 series | 3-5 (more does not help) | 3-6, one is `#shorts`; first 3 show above the title |
| Length | > 60 s counts for Creator Rewards (qa.py warns when shorter) | up to 90 s | up to 60 s (3 min allowed, but Shorts feed favours <= 60) |
| Audio | -14 LUFS (`master_audio.py`) | same | same |

Rules for all: no ALL CAPS captions, max 2 emoji, front-load the keyword, ask a question the viewer can answer in 3 words,
never "like & subscribe" as the only CTA.

## 5. Cover frame
- Pick a frame with the headline visible AND a face or a clear object (usually frame 20-60), never frame 0 (empty/transition).
- Text readable at thumbnail size (about 120 px tall on a 1080x1920 canvas), centered between 15% and 70% of the height
  (profile grids crop 3:4 from the centre).
- High contrast, one focal point, no caption karaoke words in the way.
- `publish.coverFrame` must be >= the frame where the headline appears; the scorer checks this.
- Test: shrink the cover to 120 px wide. If you cannot read it, enlarge the text.

## 6. Cutting Shorts from a long episode
Pick segments that start on a sentence with its own hook (number/question/conflict), never on "Jadi/Nah/Itu", end on a
finished thought, 28-48 s, and re-hook: burn a 3-6 word headline for the first 2 s. 16:9 sources: blurred-background
fill keeps whole code/slides readable; centre crop only when the action is in the middle.
