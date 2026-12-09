---
name: hook-optimizer
description: >-
  Make the first 3 seconds, title, caption, hashtags and cover of every Short stronger, and cut
  9:16 Shorts out of long (16:9 or 9:16) episodes. Use BEFORE publishing any episode, when a Short
  underperforms, when writing scene_01 / publish.title / publish.caption, or when the user says
  "bikin hook lebih kuat", "potong jadi Shorts", "cover/judul/caption". Scores a storyboard + real word
  timings (hook_score.py), drafts alternative hooks (--suggest), cuts self-contained 20-60 s clips with
  burned hook text and -14 LUFS (shorts_cut.py).
---

# Hook Optimizer

The first 3 seconds decide whether a Short is watched. This skill checks them with numbers, not taste.
Reference: `references/hook-patterns.md` (patterns, rules per platform, cover rules),
`references/benchmark.md` (scores of existing episodes).

## Workflow
```bash
S=.agents/skills/hook-optimizer/scripts
# 1. score (uses public/audio/timeline.json when present, otherwise estimates and says so)
python3 $S/hook_score.py projects/<slug>              # report + concrete fixes
python3 $S/hook_score.py projects/<slug> --json       # for agents / CI
# 2. weak? get 3 draft alternatives (rule-based, no API), pick one and EDIT it into natural spoken Indonesian
python3 $S/hook_score.py projects/<slug> --suggest    # -> projects/<slug>/hook_suggestions.json
# 3. apply to storyboard.json: scene_01 narration, publish.hookText, publish.title, publish.caption, publish.coverFrame
# 4. rescore until >= 70; qa.py runs the same check before publishing
# 5. long episode -> Shorts
python3 $S/shorts_cut.py --video projects/<slug>/out/<slug>.mp4 --project projects/<slug> --out /tmp/shorts-<slug> --count 4
#    review /tmp/shorts-<slug>/segments.json (edit hookText / times), re-run with --segments to re-cut
```

## Score (0-100)
first word <= 0.35 s (12), >= 7 words in 3 s (8), hook content: number / question / conflict / curiosity /
direct address (15), no generic opener (10), headline text on screen by frame 15 (15), visual change by 0.5 s (5),
title: <= 70 chars, strong first 40 chars, no "Episode N" first, promise paid off in narration (15),
caption first line (10), 3-6 hashtags (3), coverFrame set inside the hook window and after the headline (7).
70+ = publish, 55-69 = fix the top two items, below 55 = rewrite the opening.

## Storyboard fields this skill reads (all optional)
- `publish.hookText`: 3-6 word headline, CAPS, <= 28 chars (shown frames 0-60). `publish.hookTextAt`: frame (default 0).
- `publish.title`, `publish.caption`, `publish.hashtags`, `publish.coverFrame` (existing keys).
- scene_01 `banner`, `elements` (TitleCard/Sticker/Pill...) and `beats` are read to find when text and motion appear.
  An element that no beat `show`s is visible from frame 0.
- Make scene_01 hook-first: speech starts at 0 (no `pauseBefore`), headline element visible at frame 0, a beat on the
  first or second phrase. Never open on a logo, channel intro or fade from black.

## Rules of thumb
1. Cold open: move the strongest line of the story to the front, then go back to the beginning.
2. One promise per Short; the narration must pay it off before the end (the scorer checks title keywords).
3. Series number goes at the END of the title (`... | Eps. 10`), never first.
4. Kit-rendered hook text: put a `TitleCard`/`Sticker` in scene_01 (not shown by a beat) for episodes you render; the
   `shorts_cut.py` burned text (ffmpeg drawtext, 0-2.2 s) is for 16:9 episodes (it lands on the blurred band above the picture). A native 9:16 source already has its headline and its characters sit where burned text would land, so it is NOT burned unless you pass `--hook-y` or `--hook-text`.
5. No paid API here. `--suggest` is templates + the episode's own sentences; a human/agent must pick and polish.

## Limits (honest)
Scores heuristics, not views. Word lexicon is Indonesian-only. Storyboards without `elements`/`beats` (code-cast,
mechanism-explainer) cannot prove headline timing, so they get partial credit until `publish.hookText` is set.
Segment finder needs real word timings; scene transitions that overlap can shift cuts by a few frames (listen to every cut).
