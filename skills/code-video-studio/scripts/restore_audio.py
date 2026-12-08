#!/usr/bin/env python3
"""
Rebuild the generated music and SFX that git does not keep.

generate_bgm.py and generate_sfx.py are deterministic: the same seed gives the same bytes, on
Windows and on the VPS alike. So a project keeps only its manifests in git:
  public/bgm/bgm.json   (written by generate_bgm.py: style -> file + seed)
  public/sfx/sfx.json   (written by generate_sfx.py: list of generated files)
and this script writes the WAVs back. Run it after `git pull` brings in a factory episode, or on a
fresh clone, before `remotion studio` / `render`:

  python .agents/skills/code-video-studio/scripts/restore_audio.py --all
  python .agents/skills/code-video-studio/scripts/restore_audio.py --project projects/<slug>

  --check   compare the WAVs on disk with a fresh generation; change nothing (exit 1 on a mismatch)
  --freeze  write public/sfx/sfx.json for an older project from the SFX it already has, and list
            any WAV that is NOT plain generator output (custom audio: that one has to stay in git)

Custom tracks (your own music) are never touched: only files named in a manifest with a seed /
generator are rebuilt.
"""

import argparse
import filecmp
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]


def run_generator(script: str, args: list) -> None:
    r = subprocess.run([sys.executable, str(HERE / script), *args], capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f"[restore] {script} gagal:\n{r.stdout[-800:]}{r.stderr[-800:]}")


def bgm_wanted(proj: Path) -> dict:
    """{seed: {style: target path}} for generated tracks listed in bgm.json."""
    manifest = proj / "public" / "bgm" / "bgm.json"
    if not manifest.is_file():
        return {}
    out: dict = {}
    for style, info in json.loads(manifest.read_text(encoding="utf-8")).items():
        if not isinstance(info, dict) or "seed" not in info or not str(info.get("file", "")).endswith(".wav"):
            continue
        out.setdefault(int(info["seed"]), {})[style] = proj / "public" / info["file"]
    return out


def sfx_wanted(proj: Path) -> list:
    manifest = proj / "public" / "sfx" / "sfx.json"
    if not manifest.is_file():
        return []
    files = json.loads(manifest.read_text(encoding="utf-8")).get("files", [])
    return [proj / "public" / "sfx" / f for f in files]


class Generated:
    """Fresh generator output in a temp dir, made once per seed / once for all SFX."""

    def __init__(self, tmp: Path):
        self.tmp = tmp
        self.bgm: dict = {}
        self.sfx_dir = None

    def bgm_file(self, seed: int, style: str) -> Path:
        d = self.tmp / f"bgm-{seed}"
        have = self.bgm.setdefault(seed, set())
        if style not in have:
            run_generator("generate_bgm.py", ["--out-dir", str(d), "--styles", style, "--seed", str(seed)])
            have.add(style)
        return d / f"{style}.wav"

    def sfx_file(self, name: str) -> Path:
        if self.sfx_dir is None:
            self.sfx_dir = self.tmp / "sfx"
            run_generator("generate_sfx.py", ["--out-dir", str(self.sfx_dir), "--preset", "all"])
        return self.sfx_dir / name


def handle(proj: Path, gen: Generated, mode: str) -> int:
    rel = proj.relative_to(REPO) if proj.is_relative_to(REPO) else proj
    problems = 0
    restored = 0

    if mode == "freeze":
        sfx_dir = proj / "public" / "sfx"
        if sfx_dir.is_dir():
            plain, custom = [], []
            for wav in sorted(sfx_dir.glob("*.wav")):
                ref = gen.sfx_file(wav.name)
                (plain if ref.is_file() and filecmp.cmp(wav, ref, shallow=False) else custom).append(wav.name)
            if plain:
                (sfx_dir / "sfx.json").write_text(
                    json.dumps({"generator": "generate_sfx.py", "files": plain}, indent=2) + "\n", encoding="utf-8")
            for name in custom:
                print(f"[restore] {rel}: sfx/{name} bukan output generator, biarkan tetap di git")
                problems += 1
        for seed, styles in bgm_wanted(proj).items():
            for style, target in styles.items():
                if target.is_file() and not filecmp.cmp(target, gen.bgm_file(seed, style), shallow=False):
                    print(f"[restore] {rel}: {target.name} beda dari generate_bgm seed {seed}, biarkan tetap di git")
                    problems += 1
        print(f"[restore] {rel}: manifest siap" + (f", {problems} file custom" if problems else ""))
        return problems

    pairs = [(t, lambda s=seed, st=style: gen.bgm_file(s, st)) for seed, styles in bgm_wanted(proj).items()
             for style, t in styles.items()]
    pairs += [(t, lambda n=t.name: gen.sfx_file(n)) for t in sfx_wanted(proj)]
    for target, make in pairs:
        if mode == "check":
            if not target.is_file():
                print(f"[restore] {rel}: {target.relative_to(proj)} belum ada")
            elif not filecmp.cmp(target, make(), shallow=False):
                print(f"[restore] {rel}: {target.relative_to(proj)} BEDA dari generator")
                problems += 1
        elif not target.is_file():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(make(), target)
            restored += 1
    if mode == "restore" and restored:
        print(f"[restore] {rel}: {restored} file audio dibuat ulang")
    return problems


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="Rebuild generated music + SFX from bgm.json / sfx.json")
    ap.add_argument("--project", action="append", default=[], help="projects/<slug> (repeatable)")
    ap.add_argument("--all", action="store_true", help="every project in projects/")
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--check", action="store_true", help="compare only, change nothing")
    g.add_argument("--freeze", action="store_true", help="write sfx.json for older projects")
    a = ap.parse_args()

    projects = [Path(p).resolve() for p in a.project]
    if a.all:
        projects += sorted(p for p in (REPO / "projects").iterdir() if (p / "public").is_dir())
    if not projects:
        ap.error("butuh --project atau --all")
    mode = "check" if a.check else "freeze" if a.freeze else "restore"

    with tempfile.TemporaryDirectory(prefix="restore-audio-") as tmp:
        gen = Generated(Path(tmp))
        problems = sum(handle(p, gen, mode) for p in projects)
    if mode == "check":
        print(f"[restore] check: {'OK' if not problems else f'{problems} file beda'}")
    return 1 if (mode == "check" and problems) else 0


if __name__ == "__main__":
    sys.exit(main())
