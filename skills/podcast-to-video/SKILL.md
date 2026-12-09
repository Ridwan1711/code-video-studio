---
name: podcast-to-video
description: >-
  Turn a two-person conversation recording (podcast, interview, voice chat) into a vertical or landscape video: transcribe
  with word timestamps (local, free), label who speaks each word, build the Studio-Kit timeline, render two talking heads with
  auto camera cuts, lower thirds and a waveform, and find the 3-5 best Shorts clips. Also works on TTS dialogue.
  Kit module kit/podcast. Use when the input is audio of people talking and the output is a watchable video.
---

# Podcast to video

Worked example: `projects/podcast-ep1-wortel-mata-minus` (125 s, Raka host + Doni guest, 1080x1920). The audio is the real
two-voice ElevenLabs dialogue of `fakta-mitos-ep11`, joined into ONE mixed file as if it were a recording, then run through
the pipeline below. Demo still: `docs/showcase/podcast-to-video.png` (composition `PodcastScene` in `projects/_kit-showcase`).
Honest status of the example: the words come from that project's own TTS timeline (stand-in for Whisper, because the sandbox
cannot download the model); the speaker labels come from `diarize.py` and were checked against the known truth: **98.5 %** of 263 words.

## Pipeline
```bash
# 1. transcript with word timestamps (local faster-whisper, CPU ok; first run downloads the model; or use the Colab GPU)
pip install faster-whisper
python3 .agents/skills/podcast-to-video/scripts/transcribe.py episode.mp3 --out work/transcript.json --model small --lang id
# 2. who said each word (offline, numpy only; k = number of people). --turn-gap: shortest pause between speakers
python3 .agents/skills/podcast-to-video/scripts/diarize.py --audio episode.mp3 --transcript work/transcript.json --speakers 2 \
        --names raka,doni --out work/transcript_spk.json            # (+ --truth timeline.json when you have ground truth)
# 3. project: scene slices, timeline.json (speaker words, turns, envelope), storyboard.json with the PodcastAuto block
node .agents/skills/code-video-studio/scripts/scaffold_project.mjs --slug podcast-epN-<topic> --style stickman-story
python3 .agents/skills/podcast-to-video/scripts/to_timeline.py --audio episode.mp3 --transcript work/transcript_spk.json \
        --project projects/podcast-epN-<topic> --names raka=Raka:Host,doni=Doni:Tamu --title "<show / episode>"
# 4. look: set SCENES = {} and FallbackScene = AutoScene in src/scenes/index.ts (see the example), tweak looks in storyboard.json
# 5. clips for Shorts, then cut + score the hook
python3 .agents/skills/podcast-to-video/scripts/find_clips.py projects/<slug> --n 4 --json projects/<slug>/clips.json
python3 .agents/skills/hook-optimizer/scripts/hook_score.py projects/<slug>      # and shorts_cut.py to 9:16
```
Review step 2 before step 3: print the labelled words per turn and listen to the doubtful ones. A wrong speaker shows as the wrong
head moving its mouth.

## Speaker labelling: what to expect
- `light` backend (default): per-word timbre (MFCC) + pitch, k-means, one-word-flip cleanup, then "a speaker change needs a pause of
  `--turn-gap`" (default 0.5 s). Tested: 83 % per word raw, 86 % with flip cleanup, **98.5 %** with the turn gap, on two male TTS voices
  whose real turn changes had pauses of 0.57-1.2 s. Fast banter (gaps under 0.3 s), overlapping speech, two similar voices,
  or a bad mix will be worse: lower `--turn-gap`, listen, fix by hand in `transcript_spk.json`.
- `pyannote` backend: `--backend pyannote` (gated Hugging Face model, token required). Better on hard audio. Not run in the sandbox.
- Three or more speakers: `--speakers 3`; the kit lays out N heads (looks cycle through 4 presets).

## What the kit does (`kit/podcast`, AutoScene: any scene with a `"podcast"` block)
- `PodcastAuto`: set + heads + camera + lower thirds + waveform in one call. Config: `mood` (warm/night/fresh), `show` (neon sign),
  `speakers[{id,name,role,look}]`, `waveform`, `lowerThirds`, `cuts` (options or false = always wide).
- **Auto cuts** (`computeShots`, pure and deterministic): opens wide for 1.5 s, cuts to whoever starts a turn (just before the voice),
  ignores interjections under 1.2 s, never holds a shot under 1.3 s, and breaks a long monologue with a short wide reaction shot.
- `TalkingHead`: original bust, mouth follows ONLY that speaker's words (vowel + voice level from the scene envelope, so per-speaker
  mouth activity needs no extra file), nod and brows follow energy, blinks. Hair: short, bun, long, hijab, cap, bald; glasses; headphones; mic.
- `SpeakerLowerThird`: name + role on a speaker's first line and again after 8 s away. `AudioWaveform`: scrolling bars from the envelope.
- `PodcastSet` / `PodcastDesk`: wall, shelf, neon sign; desk drawn after the heads.
Captions come from `StoryVideo` (box style, 3 words); keep them: most Shorts are watched muted.

## Rules
- Get consent to publish someone's voice; credit guests (lower third + description).
- Do not clone or re-voice a real person's recording without their agreement. Edits that change meaning are not allowed.
- Remove filler and dead air in the audio edit BEFORE transcribing, so the timeline matches the final cut.
- Master final audio to -14 LUFS (`master_audio.py`).

## Files
`scripts/transcribe.py` (faster-whisper), `diarize.py`, `to_timeline.py`, `find_clips.py`, `demo_mix_from_timeline.py` (build a test
input from a TTS dialogue project), `audio_io.py` (decode, envelope, MFCC, pitch).
