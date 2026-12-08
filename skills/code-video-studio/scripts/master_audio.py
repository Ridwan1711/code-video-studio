#!/usr/bin/env python3
"""
Broadcast-loudness mastering for rendered videos (two-pass EBU R128 loudnorm).

  python .agents/skills/code-video-studio/scripts/master_audio.py --in projects/<slug>/out/<slug>.mp4
  (writes <slug>_master.mp4 next to it; video stream is copied, not re-encoded)

Defaults target YouTube / Shorts / Reels / TikTok: -14 LUFS integrated,
-1.5 dBTP true peak, LRA 11. Pass 1 measures, pass 2 applies a linear gain
(no pumping) using the measured values.
"""

import argparse
import json
import re
import subprocess
from pathlib import Path


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def measure(path: Path, lufs: float, tp: float, lra: float) -> dict:
    r = run(
        [
            "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
            "-af", f"loudnorm=I={lufs}:TP={tp}:LRA={lra}:print_format=json",
            "-f", "null", "-",
        ]
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr, re.S)
    if not m:
        raise RuntimeError(f"loudnorm measurement failed:\n{r.stderr[-800:]}")
    return json.loads(m.group(0))


def integrated(path: Path) -> str:
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"])
    i = [l for l in r.stderr.splitlines() if l.strip().startswith("I:")]
    p = [l for l in r.stderr.splitlines() if l.strip().startswith("Peak:")]
    return f"{i[-1].split()[1] if i else '?'} LUFS, true peak {p[-1].split()[1] if p else '?'} dBFS"


def main() -> None:
    ap = argparse.ArgumentParser(description="Two-pass loudness mastering (-14 LUFS by default)")
    ap.add_argument("--in", dest="inp", required=True)
    ap.add_argument("--out", default=None)
    ap.add_argument("--lufs", type=float, default=-14.0)
    ap.add_argument("--tp", type=float, default=-1.5)
    ap.add_argument("--lra", type=float, default=11.0)
    a = ap.parse_args()
    src = Path(a.inp)
    dst = Path(a.out) if a.out else src.with_name(f"{src.stem}_master{src.suffix}")
    print(f"[master] before: {integrated(src)}")
    m = measure(src, a.lufs, a.tp, a.lra)
    af = (
        f"loudnorm=I={a.lufs}:TP={a.tp}:LRA={a.lra}"
        f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
        f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true"
    )
    r = run(
        [
            "ffmpeg", "-y", "-hide_banner", "-v", "error", "-i", str(src),
            "-c:v", "copy", "-af", af, "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
            "-movflags", "+faststart", str(dst),
        ]
    )
    if r.returncode != 0:
        raise RuntimeError(r.stderr[-800:])
    print(f"[master] after:  {integrated(dst)}")
    print(f"[master] -> {dst}")


if __name__ == "__main__":
    main()
