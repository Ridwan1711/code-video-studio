#!/usr/bin/env python3
"""Kid-safety + originality gate for a kids-story project. Exit 1 on any ERROR.

  python kids_check.py projects/<slug> [--kind dongeng|song]
Reads storyboard.json (and melody.json for songs). Checks:
  ERROR  madeForKids / original flags + originalNote present
  ERROR  hard-blocked words (violence, insults, adult, substances, scary creatures) in narration / lyrics
  ERROR  text resembles a well-known existing children's song (we ship ORIGINAL lyrics + melodies only)
  ERROR  duration outside the format (dongeng 60-120 s, song 45-90 s)
  ERROR  dongeng without a short "moral" sentence
  ERROR  melody notes outside A3..G5 or a line whose beats do not sum to a whole number of bars
  warn   sentences over 14 words (age 3-8), calls to action aimed at kids (subscribe / follow / klik link), brand names
"""
import argparse, json, re, sys
from pathlib import Path

HARD = ["bunuh", "membunuh", "mati", "darah", "berdarah", "hantu", "setan", "iblis", "kuntilanak", "pocong", "pukul", "memukul",
        "tampar", "tendang", "benci", "bodoh", "tolol", "goblok", "bego", "jelek sekali", "senjata", "pistol", "pisau", "perang",
        "narkoba", "rokok", "judi", "alkohol", "bir", "mabuk", "seks", "telanjang", "bunuh diri", "kutuk", "neraka", "sialan", "bangsat", "anjing"]
KNOWN = ["balonku ada lima", "naik naik ke puncak gunung", "cublak cublak suweng", "bintang kecil", "pelangi pelangi", "kupu kupu yang lucu",
         "topi saya bundar", "cicak di dinding", "burung kakatua", "twinkle twinkle", "baby shark", "satu satu aku sayang ibu",
         "ampar ampar pisang", "lihat kebunku", "potong bebek angsa", "a b c d", "kring kring ada sepeda", "libur telah tiba",
         "bangun tidur ku terus mandi", "heli kopter", "tik tik tik bunyi hujan", "burung hantu", "naik kereta api", "pok ame ame",
         "si kancil", "timun mas", "malin kundang", "bawang merah bawang putih", "frozen", "let it go", "upin ipin", "pororo"]
CTA = re.compile(r"\b(subscribe|follow|like|klik|link di|beli|donasi|download)\b", re.I)
BRANDS = re.compile(r"\b(disney|netflix|tiktok|youtube|shopee|tokopedia|gojek|mcd|kfc|coca|pepsi|lego)\b", re.I)
LO, HI = 57, 79  # A3 .. G5 (MIDI)
NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(p):
    m = re.fullmatch(r"([A-G])([#b]?)(\d)", p)
    n = NOTE[m.group(1)] + (1 if m.group(2) == "#" else -1 if m.group(2) == "b" else 0)
    return 12 * (int(m.group(3)) + 1) + n


def norm(t):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", t.lower())).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--kind", choices=["dongeng", "song"])
    a = ap.parse_args()
    root = Path(a.project)
    sb = json.loads((root / "storyboard.json").read_text(encoding="utf-8"))
    kind = a.kind or sb.get("kind", "dongeng")
    errs, warns = [], []
    if not sb.get("madeForKids"):
        errs.append("storyboard.madeForKids must be true (and the YouTube audience set to 'made for kids' on upload)")
    if not sb.get("original") or not sb.get("originalNote"):
        errs.append("storyboard.original + originalNote required: original story/lyrics/melody only")
    texts = [s.get("narration", "") for s in sb.get("scenes", [])]
    mel = root / "melody.json"
    spec = json.loads(mel.read_text(encoding="utf-8")) if mel.exists() else None
    if spec:
        lyr = []
        for ln in spec["lines"]:
            lyr.append("".join(n[2] for n in ln["notes"] if len(n) > 2 and n[0] != "R").strip())
        texts += lyr
    blob = norm(" ".join(texts + [sb.get("title", "")]))
    for w in HARD:
        if re.search(rf"\b{re.escape(w)}\b", blob):
            errs.append(f"blocked word '{w}' (not for ages 3-8)")
    for k in KNOWN:
        if norm(k) in blob:
            errs.append(f"resembles an existing title/lyric ('{k}'): write something original")
    for t in (texts if kind == "dongeng" else []):
        for s in re.split(r"(?<=[.!?])\s+", t):
            if len(s.split()) > 14:
                warns.append(f"long sentence ({len(s.split())} words): {s[:60]}...")
    if CTA.search(blob):
        warns.append("call to action in a kids video (subscribe / follow / link): not allowed to target kids; keep it out of the video")
    if BRANDS.search(blob):
        warns.append("brand name in a kids video: avoid")
    tl = root / "public/audio/timeline.json"
    dur = json.loads(tl.read_text(encoding="utf-8")).get("totalDurationSec") if tl.exists() else None
    rng = (60, 120) if kind == "dongeng" else (45, 90)
    if dur is None:
        errs.append("no public/audio/timeline.json")
    elif not rng[0] <= dur <= rng[1]:
        errs.append(f"{kind} is {dur:.0f}s, must be {rng[0]}-{rng[1]}s")
    if kind == "dongeng" and len(sb.get("moral", "").split()) < 3:
        errs.append("dongeng needs storyboard.moral (one short sentence in kid words)")
    if spec:
        for i, ln in enumerate(spec["lines"], 1):
            beats = sum(float(n[1]) for n in ln["notes"])
            if abs(beats % 4) > 1e-6:
                errs.append(f"melody line {i}: {beats:g} beats is not a whole number of 4/4 bars")
            for n in ln["notes"]:
                if n[0] != "R" and not LO <= midi(n[0]) <= HI:
                    errs.append(f"melody line {i}: {n[0]} outside child range A3..G5")
    for w in warns:
        print("warn:", w)
    for e in errs:
        print("ERROR:", e)
    if errs:
        print(f"FAIL: {len(errs)} error(s)")
        sys.exit(1)
    print(f"OK: {kind}, {dur:.0f}s, original, kid-safe wordlist clean")


if __name__ == "__main__":
    main()
