# Code Video Studio

**Animated videos written 100% in code, by an AI agent.** No timeline, no drag and drop.
You describe the video; the agent writes the script, the voice-over, the animation (React + Remotion),
the captions, the sound, and renders an MP4.

These are the **agent skills** behind our channels: stickman stories, pixel-art science loops,
3D x-ray machine explainers, and the *Code to Video* tutorial series.

![Videos made with these skills](docs/showreel.jpg)

> 🎬 **Learn how it works:** the *Code to Video* series (10 episodes, Bahasa Indonesia) builds this
> studio step by step, from the first `useCurrentFrame()` to a video factory that renders on its own every night.

![code-cast style: editor, live preview and host cam](docs/code-cast.jpg)

---

## Skills

| Skill | What it makes | Format |
| :--- | :--- | :--- |
| [`code-video-studio`](skills/code-video-studio) | The core studio: Studio-Kit (rigged stickman with lip-sync, props, cards, HUD, camera, captions), audio-first TTS with word timestamps, procedural SFX + music, loudness mastering. Styles: **stickman story**, **pixel sim**, **low-poly diorama**, **watercolor storybook**, **code-cast** (developer tutorials) | 9:16 and 16:9 |
| [`mechanism-explainer`](skills/mechanism-explainer) | "How does X work" in x-ray slow motion: a 3D toon machine, one camera that dives inside, a slow-mo HUD, sound words, speed-ramp finale. Procedural, no 3D files | 9:16 |
| [`8bit-education`](skills/8bit-education) | Pixel-art science micro-simulations: razor-sharp integer pixel grid, chiptune music, 8-bit SFX, seamless 30 s loops | 9:16 |
| [`farmer-wawan`](skills/farmer-wawan) | A full series template: a host character (pure-SVG puppet), microscope zoom levels, kid-friendly plant science | 9:16 |

Every skill is a `SKILL.md` playbook plus the code it needs (components, scripts, references), so
an agent can follow it end to end.

## Install

With the [`skills`](https://github.com/vercel-labs/skills) CLI, inside your project:

```bash
npx skills add Ridwan1711/code-video-studio
```

Or copy the folders you want from `skills/` into your project's `.agents/skills/` (or `.claude/skills/`).
The skills' commands assume `.agents/skills/<name>/`.

**Requirements:** Node.js 18+, Python 3.10+, FFmpeg, `pip install edge-tts numpy`.
Remotion downloads its own headless Chrome on the first render.

**Voice:** edge-tts works out of the box for free. For the natural voices in our videos we use
[ElevenLabs](https://try.elevenlabs.io/jlpkxx4ijwmk)* (set `ELEVENLABS_API_KEY`, then `"ttsProvider": "elevenlabs"` in the storyboard).

<sub>* Affiliate link: signing up through it supports this project at no extra cost to you.</sub>

## Use it

Ask your agent (Claude Code, Codex, Gemini CLI, Antigravity, ...) something like:

```text
Pakai skill code-video-studio, bikin Shorts 9:16 gaya stickman-story tentang
"kenapa gaji habis sebelum tanggal 25", narasi Bahasa Indonesia, 45 detik.
```

```text
Use the mechanism-explainer skill: how does a refrigerator work, 60 seconds.
```

The agent then runs the pipeline:

1. **Storyboard** → `projects/<slug>/storyboard.json` (scenes, narration, beats on spoken phrases)
2. **Scaffold** → `node .agents/skills/code-video-studio/scripts/scaffold_project.mjs --slug <slug> --style <style>`
3. **Voice first** → `generate_tts.py` (edge-tts free by default; [ElevenLabs](https://try.elevenlabs.io/jlpkxx4ijwmk)*, OpenAI, Gemini supported) writes
   `timeline.json` with word-level timings. Voice duration drives every scene.
4. **SFX + music** → `generate_sfx.py`, `generate_bgm.py` (procedural, copyright-free, deterministic)
5. **Scenes** → composed from the Studio-Kit, every animation cued to a word: `at={cue("dua puluh juta")}`
6. **QA + render** → `check_beats.mjs`, still frames, `remotion render`, `master_audio.py` (-14 LUFS)

## Why code instead of an editor?

- **One line changes 100 videos.** A font, a color, a character outfit: edit the kit, re-render everything.
- **Deterministic.** Every frame is a pure function of the frame number. Same input, same video, any machine.
- **Agent-friendly.** Text in, video out: an AI agent can write, review and fix it.

## Repository layout

```text
skills/
  code-video-studio/     SKILL.md, kit/ (React components), scripts/ (TTS, SFX, BGM, scaffold, QA, master), references/ (style blueprints)
  mechanism-explainer/   SKILL.md, lib/ (3D x-ray stage), template/, scripts/, references/
  8bit-education/        SKILL.md, kit/, scripts/, references/
  farmer-wawan/          SKILL.md, pixel/, templates/, scripts/, references/
docs/                    images for this README
```

## Bahasa Indonesia

Kumpulan skill untuk agent AI supaya bisa bikin video animasi **full kode**: naskah, suara (TTS),
animasi React/Remotion, caption karaoke, SFX dan musik, sampai file MP4. Pasang dengan
`npx skills add Ridwan1711/code-video-studio`, lalu minta agent kamu bikin video pakai skill-nya.
Cara kerjanya dibahas lengkap di seri **Code to Video**.

## License

[MIT](LICENSE). Use it, change it, ship videos with it. A credit or a link back is appreciated.
