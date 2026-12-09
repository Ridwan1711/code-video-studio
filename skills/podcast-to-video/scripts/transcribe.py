#!/usr/bin/env python3
"""Audio -> transcript.json with word timestamps. Local, free, no credits.

  python transcribe.py recording.mp3 --out transcript.json [--model small] [--lang id]

Uses faster-whisper (CTranslate2, CPU is fine): `pip install faster-whisper`. The model downloads once from Hugging Face on
first use (small ~460 MB, medium ~1.4 GB; "small" or "medium" are good for Indonesian). Offline? Put a converted model folder
at --model /path/to/model. No GPU: for a 1 h episode use --model small (about real time on 4 cores) or run it on the Colab GPU
(see .agents/skills/colab-operator). Output:
  { "language": "id", "words": [ { "text": "halo", "start": 0.42, "end": 0.71 }, ... ], "segments": [ { "start", "end", "text" } ] }
NOT run in the cloud sandbox (Hugging Face is blocked there): the rest of the pipeline was tested with
demo_mix_from_timeline.py, which supplies a transcript of the same shape.
"""
import argparse, json, sys
from pathlib import Path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio")
    ap.add_argument("--out", required=True)
    ap.add_argument("--model", default="small")
    ap.add_argument("--lang", default="id")
    ap.add_argument("--device", default="auto")
    ap.add_argument("--compute", default="int8", help="int8 (CPU) / float16 (GPU)")
    a = ap.parse_args()
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit("faster-whisper is not installed: pip install faster-whisper (see SKILL.md)")
    model = WhisperModel(a.model, device=a.device, compute_type=a.compute)
    segs, info = model.transcribe(a.audio, language=a.lang, word_timestamps=True, vad_filter=True, vad_parameters={"min_silence_duration_ms": 300}, condition_on_previous_text=False)
    words, segments = [], []
    for s in segs:
        segments.append({"start": round(s.start, 3), "end": round(s.end, 3), "text": s.text.strip()})
        for w in s.words or []:
            t = w.word.strip()
            if t:
                words.append({"text": t, "start": round(w.start, 3), "end": round(w.end, 3)})
    Path(a.out).write_text(json.dumps({"language": info.language, "duration": round(info.duration, 2), "words": words, "segments": segments}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(words)} words, {info.duration:.0f}s -> {a.out}")


if __name__ == "__main__":
    main()
