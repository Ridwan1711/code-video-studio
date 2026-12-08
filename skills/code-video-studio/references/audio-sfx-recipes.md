# Procedural SFX & Audio Mixing Recipes

Great full-code videos feel alive because of **micro sound design** synchronized to visual events.

---

## 1. Zero-Dependency Procedural SFX (`scripts/generate_sfx.py`)

Run `generate_sfx.py` to synthesize clean 44.1kHz mono `.wav` effects with zero copyright issues:

```powershell
python .agents/skills/code-video-studio/scripts/generate_sfx.py `
  --out-dir "projects/<slug>/public/sfx" `
  --preset all
```

### Generated Sound Library

| File | Sound Character | Best Used For |
| :--- | :--- | :--- |
| `pop.wav` | Snappy pitch-rising sine bubble | Props spawning, speech bubbles, pills, karaoke emphasis |
| `whoosh.wav` | Filtered noise sweep | Whip-pans, hex wipes, camera zooms |
| `ding.wav` | Bright harmonic bell chime | Checkmarks, savings milestones, fact banners |
| `tick.wav` | Crisp short percussive click | Clocks, calendars, live counter ticks |
| `blip_8bit.wav` | Retro square-wave blip | `pixel-sim` callout labels, particles spawning |
| `alert_8bit.wav` | Dual-tone retro warning chirp | `pixel-sim` target reticle, nerve block, pathogen alert |
| `heal_chime.wav` | Ascending 8-bit major arpeggio | `pixel-sim` green checkmark, healed state |
| `thud.wav` | Soft low-end impact | Heavy prop landing, dramatic reveal |
| `kaching.wav` | Cash register "ch" + two bells | Money appears, saldo goes up (autoSfx) |
| `boing.wav` | Cartoon spring | Hops, bounces, silly reactions (autoSfx on `hop`) |
| `rimshot.wav` | Ba-dum-tss | Right after a punchline |
| `sad_trombone.wav` | Wah wah wah waaah | Failure / "plot twist: utang" moments |
| `scratch.wav` | Record scratch | Plot twist, stop-everything beats (pair with `"music": "none"`) |
| `slide_up.wav` | Slide whistle up | Something rising, a sneaky idea |
| `stamp.wav` | Rubber stamp thump | Stickers / APPROVED stamps (autoSfx) |
| `swish.wav` | Short whoosh | Quick slides, chapter cards |
| `drumroll.wav` | Snare roll + crash | Big reveal (start it ~1.3 s before the reveal) |

---

## 2. Remotion Audio Mixing Levels

Keep mixes clean and broadcast-safe (target `-14 LUFS` integrated loudness):

- **TTS Voiceover**: `volume={1.0}` (dry, clear, centered)
- **SFX Cues**: `volume={0.35}` to `0.55` (punchy, never overpowering speech)
- **Background Music (BGM)**:
  - Under narration: `volume={0.12}` to `0.16`
  - During silent title/chapter cards: swell smoothly to `0.28` using `interpolate()`
  - Fade out over the final `30 frames` (`1 second`) before video end.

### Example Remotion Volume Ducking

```tsx
<Audio
  src={staticFile('audio/bgm.mp3')}
  loop
  volume={(f) => {
    const fadeOut = interpolate(f, [totalFrames - 30, totalFrames], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    return 0.14 * fadeOut;
  }}
/>
```

---

## 3. Optional FFmpeg Post-Processing (Loudness Normalization)

After Remotion renders `out/<slug>.mp4`, optionally normalize loudness for TikTok/Reels/YouTube Shorts:

```powershell
ffmpeg -i "out/<slug>.mp4" -c:v copy -af "loudnorm=I=-14:TP=-1.5:LRA=11" "out/<slug>_master.mp4"
```

---

## 4. Music Bed (`scripts/generate_bgm.py` + `MusicBed`)

- `generate_bgm.py` writes seamless 16-bar loops (`upbeat`, `lofi`, `tense`, `chiptune`) to `public/bgm/` plus
  `bgm.json` (bpm, key, loop length). The reverb/delay tail is wrapped onto the start, so the loop point has no gap.
- Storyboard root `"music": { "default": "upbeat", "base": 0.24, "duck": 0.1, "fade": 20 }`. Scenes choose a track
  by `mood` or `"music": "<style>" | "none"`. Switching scenes crossfades over `fade` frames, and `"none"` cuts fast.
- Ducking is automatic from the word timings: `duck` volume under speech, `base` in pauses, 10-frame ramps.
- Using your own tracks: `"tracks": { "upbeat": "bgm/song.mp3" }` (WAV or OGG loop cleaner than MP3).

## 5. Loudness Chain

1. `generate_tts.py` levels every scene (and every dialogue line before joining) to **-18 LUFS**
   (`--voice-lufs`, `--no-level`), so speakers and scenes sound equally loud.
2. SFX are peak-limited to -1 dBFS at generation. Music is mixed under the voice by `MusicBed`.
3. After rendering, `master_audio.py` does two-pass EBU R128 normalization to **-14 LUFS, -1.5 dBTP** (linear gain,
   no pumping) and copies the video stream. Example: the demo went from -18.6 to -14.0 LUFS.
