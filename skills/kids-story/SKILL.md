---
name: kids-story
description: >-
  Make Indonesian children's videos for ages 3-8: a dongeng (60-120 s, one clear feeling, one gentle moral) or a
  sing-along (45-90 s, bouncing-ball lyrics). Original stories, lyrics and melodies only. Includes kid-safe rules and
  the YouTube "made for kids" notes, a melody-spec to backing track + syllable timings script, a chanted-vocal fitter,
  a kid-safety/originality gate, and the Remotion kit module kit/kids (friendly critters, soft backdrop, moral card).
---

# Kids story (dongeng + sing-along, ages 3-8)

Worked examples (both 1080x1920, all numbers/feel checked by `kids_check.py`):
- `projects/kids-ep1-kiki-dan-menara-pasir`: dongeng, 75 s, moral "Minta maaf itu berani, dan bikin hati jadi ringan."
- `projects/kids-song1-cuci-tangan`: sing-along, 78 s, original lyrics + melody in `melody.json`.
Demo still: `docs/showcase/kids-story.png` (composition `KidsScene` in `projects/_kit-showcase`).
Safety and format details: [references/kid-safety.md](./references/kid-safety.md).

## Hard rules
1. **Original only**: story, lyrics and melody are written for the video. No existing nursery songs (even "traditional" ones with
   a known tune), no folk-tale retellings, no licensed characters. `kids_check.py` blocks known titles.
2. **Kid-safe**: no violence, scary creatures, insults, substances, romance, or brand names. Sad is allowed if it resolves
   gently (Tuti is sad, Kiki says sorry). No jump scares, no loud stingers, no flashing (everything eases, nothing blinks).
3. **Made for kids**: set the YouTube audience to "made for kids" on upload. That turns off comments, notifications, cards/end
   screens, watermarks and personalized ads. So the video carries **no call to action** (no "subscribe", no links) and never asks
   kids to do anything online. Put the parent-facing info in the description.
4. **Sound**: narration warm and slow (a warm female ElevenLabs voice, `eleven_v4`), music under -20 dB
   against the voice, final master -14 LUFS (`master_audio.py`). Never edge-tts.
5. **Words**: sentences of 4-10 words, concrete nouns, repetition is good, one idea per scene. Real spoken Indonesian (run anti-slop).

## Dongeng format (60-120 s)
Scenes: 1 setting + wish, 2 trouble arrives, 3 it goes wrong (soft), 4 the feeling (a quiet beat, sound drops), 5 the brave small
step, 6 together fix, 7 warm ending + moral card. 6-8 scenes, 130-210 characters each. Cast: Kiki (bunny), Tuti (turtle),
Dudu (duck), Mimi (cat); change colors/names freely. The narrator speaks all lines (mouths follow the words).

## Sing-along format (45-90 s)
Verse / chorus / verse / chorus, 4 lines each, one line = 2 bars (8 beats) at 90-110 bpm, melody inside C4..D5 (sung by small
voices), chorus higher and repetitive, the last note of each section lands on C. Lyrics are the teaching content (hand washing,
brushing teeth, counting, feelings).

## Workflow
```bash
node .agents/skills/code-video-studio/scripts/scaffold_project.mjs --slug kids-epN-<slug> --style stickman-story
# dongeng: write storyboard.json (kind:"dongeng", moral, madeForKids:true, original:true, originalNote) + scenes in src/scenes
python3 -I .agents/skills/anti-slop/scripts/slop_check.py projects/<slug>
python3 .agents/skills/data-explainer/scripts/estimate_timeline.py projects/<slug>        # placeholder timings (no TTS yet)
python3 .agents/skills/code-video-studio/scripts/generate_tts.py --storyboard projects/<slug>/storyboard.json --out-dir projects/<slug>/public/audio   # real voice
# song: melody.json (see scripts/melody_to_wav.py header) -> backing + guide melody + syllable timings + timeline
python3 .agents/skills/kids-story/scripts/melody_to_wav.py projects/<slug>/melody.json --out-dir projects/<slug>/public/audio --timeline projects/<slug>/public/audio/timeline.json
# gate before render
python3 .agents/skills/kids-story/scripts/kids_check.py projects/<slug>
```

### Vocals for the song (no credits spent in the sandbox)
`song.mp3` is backing + a soft bell **guide melody**, so kids can follow the tune without a singer. For sung vocals, generate ONE
TTS clip per lyric line (ElevenLabs, chanted rhythmically: short phrases, `...` between them, no long vowels), save them as
`clips/line_01.mp3 ... line_16.mp3`, then
`python3 .agents/skills/kids-story/scripts/fit_vocal.py --timings .../timings.json --clips clips --song .../song.mp3 --out .../song_vocal.mp3`.
It time-stretches each clip into its line window (pitch kept) and mixes. Lines needing x<0.75 or x>1.4 are flagged: edit the
lyric or the pace, do not force it. Use `--guide-gain 0.3` in `melody_to_wav.py` when the vocal is in.

## Kit (`kit/kids`, appended export in `kit/index.ts`, also in AutoScene ELEMENTS)
| Component | Use | Key props |
| --- | --- | --- |
| `Critter` (`KidCritter` in storyboard JSON) | bunny / turtle / duck / cat, mouth follows words | `kind color mood(happy/sad/surprised/sleepy) pose(idle/hop/dance/wave/walk) talking flip label` |
| `KidsBackdrop` | soft day / evening / night scenery | `time floor flowers` |
| `BouncingBallLyrics` | ball hops over syllables, line fills as sung | `lines y fontSize next` |
| `MoralCard` | "pesan hari ini" end card | `text title w fontSize` |
Helpers: `syllabify("bermain") -> ["ber","main"]`, `linesFromSyllables`, `KIDS` palette. Origin of a Critter = feet center (about 280 px at scale 1).
Keep text 60 px or more, captions on (kids read along), motion slow, one thing moving at a time.
