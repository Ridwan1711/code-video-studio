# Voice delivery: TTS that breathes

A good script read at a steady pace still sounds like a robot. Delivery is part of the script: you control
it with punctuation, line structure and a few storyboard fields. This page lists only knobs that
`generate_tts.py` really reads (checked in `.agents/skills/code-video-studio/scripts/generate_tts.py`) or that the studio audio rules mandate.

**The audio rules win, always.** Anti-clipping rule: consecutive sentences by the *same* speaker stay in **one**
`text` utterance (commas and `...` make the pauses). A new `lines[]` entry is only for a speaker change or a
deliberate deadpan silence (`pauseBefore` 0.70-1.00). Never "add rhythm" by chopping one speaker into many short API calls.

---

## 1. Pauses, in order of preference

| Tool | Where | Effect | Use for |
| :--- | :--- | :--- | :--- |
| Comma `,` | inside `text` | short breath, pitch resets | clause boundaries, listing, the "uh" before a number |
| Full stop `.` | inside `text` | full stop, pitch falls | a flat fact, a punch |
| Ellipsis `...` | inside `text` | longer, hesitant or suspenseful gap | before a punchline or reveal: "Itu huruf E, bro... Mata lo bukan kelinci!" |
| Question `?` | inside `text` | rising pitch | real questions only |
| `pauseBefore` (seconds) | `lines[]` entry | silence inserted before that line (in the line-joined audio) | a deadpan beat: 0.70-1.00 s. Reaction after a reveal: 0.35-0.65. First line of a scene: 0.25-0.35 so the entrance finishes |
| `gapFrames` | `lines[]` entry | frames of gap before this line instead of the default | fine tuning (e.g. 3 frames for an interruption) |
| `lineGapFrames` | storyboard root | default gap between lines | rarely; keep the series default |
| `paddingFrames` | storyboard root | silence after every scene | `24` (0.8 s) so scenes do not slam together |
| `musicMute` | scene | cut BGM under a beat | `[{ "from": "<word>", "to": "<word>", "padAfter": 12 }]` on punchlines |

`pauseBefore` only exists on `lines[]` (dialogue scenes). In a single-voice `narration` scene, get the same
effect with `...`, or by splitting the scene into two scenes when the silence must be longer than a comma/ellipsis
can give (the scene's `paddingFrames` is the gap).

Rules of thumb:
- One `...` per sentence at most, and not in every scene. An ellipsis in every line is a tic of its own.
- Put the pause **before** the surprise, not after it. The viewer needs the silence to lean in.
- A silent beat of 0.7-1.0 s is for jokes and verdicts ("Jawabannya... seratus persen MITOS"), two or three
  times per episode. More and it drags.
- Never end a line with `...` and start the next line from the same speaker; merge them into one `text`.

Example (from the Fakta atau Mitos S2 style, which this repo already uses):

```json
{ "speaker": "doni", "pauseBefore": 0.25, "text": "Bro, gue udah makan wortel sekilo hari ini. Mata minus lima gue pasti langsung sembuh!" },
{ "speaker": "raka", "pauseBefore": 0.70, "text": "Oh iya? Coba baca huruf paling gede di belakang lo." },
{ "speaker": "doni", "pauseBefore": 0.75, "text": "Gampang banget! Itu... huruf... garpu?" },
{ "speaker": "raka", "pauseBefore": 1.0,  "text": "Itu huruf E, bro... Mata lo bukan kelinci!" }
```

---

## 2. Emotion per line

What the generator supports today:

1. **Words and punctuation carry most of it.** `eleven_v4` is the project default for Indonesian dialogue and
   comedic inflection ("crisp native Indonesian pronunciation ... natural comedic inflection").
   Write the emotion into the sentence: "Hah? Serius?" reads surprised; "Oh. Gitu." reads deflated.
2. **`voiceSettings`** (ElevenLabs `voice_settings`, passed through untouched) at four levels, later wins:
   `ttsVoiceSettings` (root) < `speakerVoiceSettings.<speaker>` < scene `voiceSettings` (narration scenes) < `lines[].voiceSettings`.
   Typical keys: `stability` (lower = more expressive, 0.30-0.45 for comedy, 0.55-0.70 for calm explainer),
   `style` (higher = more exaggerated), `similarity_boost`, `speed`.
   Only change values you have listened to; the API accepts the keys the model supports, and an unsupported
   key can be ignored or rejected. Test one line first.
3. **`stylePrompt` / `speakerStyles`** are used by the Gemini provider only. They have no effect on ElevenLabs.
4. **Emotion tags** such as `[laughs]` or `[whispers]`: these are an ElevenLabs v3-family feature. This repo has
   **not** verified them for `eleven_v4` (nothing in `tts-providers.md` or `generate_tts.py` handles them, and a
   tag the model does not know may be spoken aloud). Do not put tags in production text until one test line
   confirms it is performed, not read. When unsure, write the reaction as a word ("Hahaha", "Aduh").

Per-line emotion plan (write it in the storyboard notes, apply through words + `voiceSettings`):

| Beat | Words | `pauseBefore` | `voiceSettings` hint |
| :--- | :--- | :--- | :--- |
| Hook, energy | short, concrete, one "!" | 0.25 | default |
| Reveal / verdict | "Jawabannya... seratus persen MITOS!" | 0.30 before, `...` inside | `stability` 0.40 |
| Deadpan roast | flat, specific, no "!" | 0.70-1.00 | `stability` 0.60, `style` low |
| Panic / comedy | stutter by repetition ("Loh, loh, loh...") | 0.30-0.80 | `stability` 0.35 |
| Teaser / outro | warm, slower, one question | 0.30 | `stability` 0.55 |

Keep one emotional step per line. A line that goes shocked, then calm, then excited in one utterance gets flattened.

---

## 3. Fillers: sparingly

Real speech has "eh", "hmm", "nah", "terus", "jadi", "anu", "lah". Used well they make a voice feel present;
used in every sentence they are a fingerprint of a prompt that said "make it casual".

- At most **one filler per scene** (two in a banter scene), and make it earn its place: a thinking beat before a number
  ("Biayanya... hmm, tiga ratus ribu"), a self-correction ("Maksud gue, Jumat ketiga"), a reaction ("Lah?").
- Fillers belong to the speaker's voice: Doni stutters and mishears, Raka is dry and does not say "hmm".
- No filler inside a hook sentence. The first 2 seconds are for the strange fact.
- Never spell out laughter or breath as long vowel strings ("hahahahaha", "eeeee"): TTS reads them unpredictably. One "Hahaha" or "Ha." is fine.
- Numbers and names: write them as spoken ("tiga ratus ribu", "huruf E"), so the voice does not guess.

---

## 4. Checklist before generating TTS

- [ ] Same speaker's consecutive sentences are in one `text` (anti-clipping), split only for speaker change or deadpan beat.
- [ ] Line 0 of each scene has `pauseBefore` 0.25-0.35; `paddingFrames` 24 at root.
- [ ] 2-3 deliberate silences (0.70-1.00 s) at jokes or verdicts, `musicMute` on those beats.
- [ ] `...` sits before reveals, at most one per sentence, not in every scene.
- [ ] Fillers at most one per scene, no filler in the hook.
- [ ] No emoji, no em dash, no emotion tags, no stacked `!!` in spoken text (`slop_check.py` flags these).
- [ ] If you change any words, re-run `slop_check.py` and `check_beats.mjs`, then TTS.
- [ ] After TTS, listen for cut syllables at line joins (audio QA).
- [ ] No ElevenLabs key available: report it. Never fall back silently to edge-tts.
