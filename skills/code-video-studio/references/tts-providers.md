# Model-Agnostic TTS Providers Guide

`code-video-studio` decouples **narration generation** from **video rendering** via a single contract file: `public/audio/timeline.json`.

This means you can swap **any TTS model**—free local neural voices, cloud APIs, voice-cloning models, or even human recordings—without changing a single line of Remotion animation code.

---

## Supported Providers in `scripts/generate_tts.py`

| Provider Flag (`--provider`) | Model / Engine | Word Timestamps | Env Variable / Requirement |
| :--- | :--- | :--- | :--- |
| `edge` *(default)* | Microsoft Edge Neural TTS (`edge-tts`) | **Native exact word-boundary events** | Free, no API key (`pip install edge-tts`) |
| `openai` | OpenAI `gpt-4o-mini-tts` / `tts-1-hd` | Whisper alignment or proportional fallback | `OPENAI_API_KEY` |
| `elevenlabs` | ElevenLabs `/with-timestamps` API | **Native character→word timestamps** | `ELEVENLABS_API_KEY` |
| `gemini` | Google Gemini 2.5 TTS (`gemini-2.5-flash-preview-tts`) | Proportional / Whisper alignment | `GEMINI_API_KEY` |
| `custom` | **Any external audio** (Kokoro, Chatterbox, Piper, Bark, F5-TTS, human mic) | Reads existing `scene_XX.mp3`/`.wav` + aligns transcript | Audio files placed in `--out-dir` |

---

## Recommended Voices (Quick Picks)

### Edge-TTS (`--provider edge`)
- **Indonesian (Male, warm storytelling)**: `id-ID-ArdiNeural`
- **Indonesian (Female, clear explainer)**: `id-ID-GadisNeural`
- **English US (Male, engaging)**: `en-US-AndrewMultilingualNeural` or `en-US-ChristopherNeural`
- **English US (Female, friendly)**: `en-US-AvaMultilingualNeural` or `en-US-JennyNeural`

List all available Edge voices:
```powershell
edge-tts --list-voices | Select-String "id-ID|en-US"
```

### OpenAI (`--provider openai`)
- Voices: `alloy`, `ash`, `coral`, `echo`, `fable`, `nova`, `onyx`, `sage`, `shimmer`
- Pass `--voice onyx` (or `--voice coral`) and optional `--rate "+0%"`.

### ElevenLabs (`--provider elevenlabs`)
- Pass `--voice "<voice_id>"` (defaults to Rachel `21m00Tcm4TlvDq8ikWAM` if omitted).
- Uses `/v1/text-to-speech/{voice_id}/with-timestamps` for exact karaoke sync.
- **Pin one key:** `"ttsKeyEnv": "ELEVENLAB_API_KEY_3"` in the storyboard (or env `TTS_KEY_ENV`) uses only that
  key, with no failover to the pool. The key needs the `text_to_speech` permission in ElevenLabs.
- **Key pool per series:** set `"ttsKeyGroup": "S1"` in the storyboard (or env `TTS_KEY_GROUP`).
  The keys `ELEVENLAB_API_KEY_S1_1`, `_S1_2`, ... are tried in order, then the plain `ELEVENLAB_API_KEY`.
  A key that hits `quota_exceeded`, `invalid_api_key`, `voice_not_found` or `payment_required` hands over to
  the next one for the rest of the run. Logs show only the slot name. Every account in a pool must have the
  series voice in its library. An abuse flag (`detected_unusual_activity`) stops the run instead of switching.

### Local / Custom TTS (`--provider custom`)
1. Generate `scene_01.wav` (or `.mp3`), `scene_02.wav`, ... using any local model (Kokoro-82M, Chatterbox, Piper, CosyVoice, Fish Speech, etc.) or human recording.
2. Run:
   ```powershell
   python .agents/skills/code-video-studio/scripts/generate_tts.py `
     --storyboard "projects/<slug>/storyboard.json" `
     --provider custom `
     --out-dir "projects/<slug>/public/audio" `
     --fps 30
   ```
3. The script measures exact audio duration via `ffprobe` and builds `timeline.json` with word timestamps (using `faster-whisper` / `whisper` if installed, or weighted syllable-proportional timing as a zero-dependency fallback).

---

## The `timeline.json` Contract

Every Remotion project reads `public/audio/timeline.json`:

```json
{
  "fps": 30,
  "totalDurationSec": 34.8,
  "totalFrames": 1044,
  "scenes": [
    {
      "id": "scene_01",
      "audioFile": "audio/scene_01.mp3",
      "narration": "Makin rapi kamu menata kasur tiap pagi...",
      "durationSec": 4.2,
      "paddingFrames": 6,
      "startFrame": 0,
      "durationFrames": 132,
      "words": [
        { "text": "Makin", "startSec": 0.05, "endSec": 0.34, "startFrame": 2, "endFrame": 10 },
        { "text": "rapi", "startSec": 0.35, "endSec": 0.68, "startFrame": 11, "endFrame": 20 }
      ]
    }
  ]
}
```

- **Silent / Music-Only Scenes** (e.g., `pixel-sim` without voiceover): set `"narration": ""` and `"durationSec": 5.0` in `storyboard.json`. `generate_tts.py` will skip TTS synthesis and allocate exact frame slots automatically.

---

## Dialogue (multiple voices in one scene)

Use `lines` instead of `narration` and map speakers to voices at the storyboard root:

```json
"voices": { "narrator": "id-ID-GadisNeural", "budi": "id-ID-ArdiNeural", "banker": "ms-MY-OsmanNeural" },
"speakerStyles": { "budi": "Bacakan dengan semangat dan sedikit sombong:" },
"scenes": [
  { "id": "scene_01", "lines": [
    { "speaker": "narrator", "text": "Hari ketujuh, Budi datang ke bank." },
    { "speaker": "budi", "text": "Permisi Pak, saya mau pinjam lima ratus juta." }
  ] }
]
```

- Every line is synthesized with its speaker's voice (`line.voice` overrides) and the lines are joined into one
  scene file with `--line-gap-frames` (default 6) of silence between them.
- `timeline.json` gets `lines: [{ speaker, text, startFrame, endFrame }]` and every word gets `speaker` and `line`.
- Works with every provider except `custom`. Gemini: `speakerStyles` / `line.stylePrompt` set the delivery per speaker.
  Requests are spaced by `--delay`.
- Edge-tts Indonesian voices: `id-ID-ArdiNeural` (male) and `id-ID-GadisNeural` (female). For a third distinct voice,
  Malay voices (`ms-MY-OsmanNeural`, `ms-MY-YasminNeural`) sound close.

## Timing analysis (automatic)

`generate_tts.py` ends by running `analyze_audio.py`:
- `envelope`: per-frame loudness 0-100, which drives the characters' lip-sync.
- Word re-timing for estimated timings (`gemini`, `openai`, `custom`): words are redistributed over the real
  speech segments (pauses), breaking at punctuation and weighted by syllables. Measured against edge-tts native
  timestamps: mean error 2.3 frames, max 7 (proportional estimate: 9–18 mean, up to 47).
- `wordTiming` on each scene: `native` | `estimated` | `aligned`. The first run keeps `timeline.raw.json` as a backup.
- Write numbers in narration as words ("dua puluh juta") so beats and captions match what is spoken.
