# Code Video Studio

**Animated videos written 100% in code, by an AI agent.** No timeline, no drag and drop.
You describe the video; the agent writes the script, the voice-over, the animation (React + Remotion),
the captions, the sound, and renders an MP4.

These are the **agent skills** behind our channels: stickman stories, pixel-art science loops,
3D x-ray machine explainers, kids' stories, data explainers, podcasts, and the *Code to Video* tutorial series.

![Videos made with these skills](docs/showreel.jpg)

> 🎬 **Learn how it works:** the *Code to Video* series (10 episodes, Bahasa Indonesia) builds this
> studio step by step, from the first `useCurrentFrame()` to a video factory that renders on its own every night.

![code-cast style: editor, live preview and host cam](docs/code-cast.jpg)

---

## Skills

| Skill | What it makes | Format |
| :--- | :--- | :--- |
| [`code-video-studio`](skills/code-video-studio) | The core studio: Studio-Kit (rigged stickman with lip-sync, props, cards, HUD, camera, captions), audio-first TTS with word timestamps, procedural SFX + music, loudness mastering. Styles: **stickman story**, **pixel sim**, **low-poly diorama**, **watercolor storybook**, **code-cast** (developer tutorials), **paper cutout**, **whiteboard doodle**, **kinetic type**, **anime cel** | 9:16 and 16:9 |
| [`mechanism-explainer`](skills/mechanism-explainer) | "How does X work" in x-ray slow motion: a 3D toon machine, one camera that dives inside, a slow-mo HUD, sound words, speed-ramp finale. Procedural, no 3D files | 9:16 |
| [`motion-breakdown`](skills/motion-breakdown) | Dark editorial "directed vs described" breakdowns: one looping cartoon hero, 7 numbered craft chapters with live diagrams (keyframe scrubber, anticipation bars, 1-frame smear box, on-twos strip, loop ring), a self-drawing stat card and a typed "Comment KEYWORD" CTA. Data-driven script, procedural SVG hero | 9:16 |
| [`time-freeze-3d`](skills/time-freeze-3d) | Cel-shaded 3D diorama Shorts where a 3D stickman narrator walks through frozen time: world clock with freeze / rewind / slip, time HUD pill, one-word pop captions, grey "rehearsal" reveal, slamming count-ups, typed comment CTA. React Three Fiber, procedural | 9:16 |
| [`8bit-education`](skills/8bit-education) | Pixel-art science micro-simulations: razor-sharp integer pixel grid, chiptune music, 8-bit SFX, seamless 30 s loops | 9:16 |
| [`farmer-wawan`](skills/farmer-wawan) | A full series template: a host character (pure-SVG puppet), microscope zoom levels, kid-friendly plant science | 9:16 |
| [`image-to-code`](skills/image-to-code) | Attach an image, get code: background removed (OpenCV, no download), a clean two-layer SVG (palette fills + crisp line art, via VTracer), and an animated rig (head tilt, ear twitch, tail swing, waving arm, breathing, blink) played by a React component. **New:** re-pose any character into an A-pose or T-pose (front + back for backpacks and tails) and auto-rig it: automatic with a paid fal.ai key (Qwen-Image-Edit-2511 + AnyPose), or free via a ready-made prompt for ChatGPT / Gemini. Or have the model draw a **parts sheet** and assemble it into a seamless puppet rig | any |
| [`kids-story`](skills/kids-story) | Original kids' fairy tales and sing-along songs: cute critters, bouncing-ball lyrics, melody-to-song scripts, a kid-safety gate | 9:16 and 16:9 |
| [`data-explainer`](skills/data-explainer) | Data stories from a validated `data.json` (every number with source, URL and date): bars, lines, donuts, maps, count-ups cued to the voice | 9:16 and 16:9 |
| [`podcast-to-video`](skills/podcast-to-video) | A recorded conversation into a video: transcribe, diarize, word timeline, talking heads with auto cuts, captions, a clip finder | 9:16 |
| [`hook-optimizer`](skills/hook-optimizer) | Scores the first 3 seconds of a storyboard, suggests stronger hooks, cuts Shorts from long videos | any |
| [`anti-slop`](skills/anti-slop) | Makes scripts, voice and motion stop feeling AI-generated: a linter (0-100), a rewrite guide for natural spoken Indonesian, TTS delivery and motion humanizers | any |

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
`image-to-code` also needs `pip install opencv-python vtracer`; its automatic A/T-pose step needs a **paid** [fal.ai](https://fal.ai) key (`FAL_KEY`) or your own ComfyUI; without a key it gives you a ready-made prompt to run free in ChatGPT, Gemini or another chat app.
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
  image-to-code/         SKILL.md, scripts/ (remove_bg, vectorize, image_to_vector, split_parts, pose_guide, repose, auto_rig, assemble_parts), templates/VectorRig.tsx, references/
  kids-story/ data-explainer/ podcast-to-video/ hook-optimizer/ anti-slop/   SKILL.md, scripts/, references/
docs/                    images for this README
```

## Bahasa Indonesia

Kumpulan skill untuk agent AI supaya bisa bikin video animasi **full kode**: naskah, suara (TTS),
animasi React/Remotion, caption karaoke, SFX dan musik, sampai file MP4. Ada juga `image-to-code`:
lampirkan gambar karakter, latarnya dihapus, diubah jadi SVG vektor, lalu bisa digerakkan. Karakter dengan
pose acak bisa diubah dulu ke A-pose atau T-pose (tampak depan, plus belakang kalau ada ransel atau ekor),
lalu di-rig otomatis. Mode otomatisnya butuh API key berbayar (fal.ai); tanpa key, agent kasih prompt siap
tempel untuk dipakai gratis di ChatGPT, Gemini, atau platform lain. Pasang dengan
`npx skills add Ridwan1711/code-video-studio`, lalu minta agent kamu bikin video pakai skill-nya.
Cara kerjanya dibahas lengkap di seri **Code to Video**.

## License

[MIT](LICENSE). Use it, change it, ship videos with it. A credit or a link back is appreciated.
