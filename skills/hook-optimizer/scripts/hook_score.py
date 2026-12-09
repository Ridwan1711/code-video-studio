#!/usr/bin/env python3
"""
hook_score.py - score the first 3 seconds, title, caption and cover of a Short.

  python3 .agents/skills/hook-optimizer/scripts/hook_score.py projects/<slug>            # human report
  python3 .agents/skills/hook-optimizer/scripts/hook_score.py projects/<slug> --json     # machine report
  python3 .agents/skills/hook-optimizer/scripts/hook_score.py projects/<slug> --suggest  # 3 alternative hooks + titles
  python3 .agents/skills/hook-optimizer/scripts/hook_score.py a/ b/ c/ --table           # benchmark table (markdown)

Reads  <project>/storyboard.json  and, when present, <project>/public/audio/timeline.json
(real word timings).  Without a timeline the speech timing is *estimated* and flagged as such.
Stdlib only, no network, no paid API (the --suggest mode is rule/template based; an agent or a
human picks and edits the result).

Score = 0..100, weights in WEIGHTS.  Rules and reasoning: references/hook-patterns.md.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

FPS_DEFAULT = 30

WEIGHTS = {
    "first_word": 12,    # speech starts immediately
    "words_3s": 8,       # enough spoken words in 3 s
    "hook_content": 15,  # number / question / conflict / curiosity / direct address
    "generic_opener": 10,
    "first_text": 15,    # headline text on screen by frame 15
    "visual_change": 5,  # something moves/changes by 0.5 s
    "title": 15,
    "caption": 10,
    "hashtags": 3,
    "cover": 7,
}

# ---------------------------------------------------------------- lexicon (Indonesian)

NUM_WORDS = {
    "nol", "koma", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan",
    "sepuluh", "sebelas", "belas", "puluh", "ratus", "seratus", "ribu", "seribu", "juta",
    "miliar", "milyar", "triliun", "persen", "setengah", "separuh", "dua kali", "sepertiga",
}
CONFLICT_WORDS = {
    "stop", "jangan", "salah", "bohong", "mitos", "rugi", "minus", "bangkrut", "bahaya",
    "gagal", "ilegal", "dilarang", "tertipu", "penipuan", "hancur", "rusak", "masalah",
    "bukan", "nggak", "gak", "ga", "tidak", "tanpa", "padahal", "ternyata", "tapi", "malah",
    "kabur", "tabrakan", "nyemplung", "bocor", "mati", "gawat", "parah", "keliru", "percuma",
    "sia-sia", "utang", "hutang", "cicilan", "denda", "ganti rugi", "komplain", "nipu",
}
STRONG_CONFLICT = {
    "stop", "jangan", "salah", "bohong", "mitos", "rugi", "minus", "bangkrut", "bahaya",
    "gagal", "ilegal", "dilarang", "tertipu", "penipuan", "hancur", "keliru", "percuma",
    "padahal", "ternyata", "malah", "gawat", "parah", "utang", "hutang", "denda", "nipu",
}
CURIOSITY_WORDS = {
    "rahasia", "ternyata", "sebenarnya", "sebenernya", "kenapa", "mengapa", "bagaimana",
    "gimana", "apa", "siapa", "kok", "ada", "cuma", "hanya", "satu", "pernah",
}
CURIOSITY_STRONG = {"rahasia", "ternyata", "sebenarnya", "sebenernya", "kenapa", "mengapa",
                    "bagaimana", "gimana", "kok", "pernah"}
ADDRESS_WORDS = {"kamu", "kau", "lo", "lu", "loe", "anda", "kalian", "kita", "gue", "aku"}
ADDRESS_STRONG = {"kamu", "kau", "lo", "lu", "loe", "anda", "kalian"}

GENERIC_OPENERS = [
    r"^tahukah (kamu|anda|kalian)",
    r"^tau gak",  # "tau gak" alone is weak; only counted as generic when nothing else carries the line
    r"^halo\b", r"^hai\b", r"^hi\b", r"^hello\b", r"^assalamu", r"^selamat (pagi|siang|sore|malam|datang)",
    r"^(di )?video (kali )?ini", r"^pada video", r"^hari ini (kita|aku|saya|gue)",
    r"^kali ini (kita|aku|saya|gue)", r"^teman-teman", r"^guys", r"^sobat", r"^kembali lagi",
    r"^di channel", r"^semua video di channel", r"^selamat datang", r"^yuk (kita )?(belajar|bahas)",
    r"^pernah (gak|nggak|nggak ?) (kepikiran|kepikir)",
]
GENERIC_TITLE_PREFIX = [r"^episode\s*\d+", r"^eps?\.?\s*\d+", r"^part\s*\d+", r"^#\d+", r"^video\s*\d+"]

STOPWORDS = set("""
yang dan di ke dari ini itu untuk dengan pada adalah akan atau juga karena sebagai oleh bisa
ada tidak nggak gak ga saja aja sih kok dong deh lah kan nih tuh si sang para
kita kamu kalian aku gue lo lu dia mereka saya anda nya pun lagi udah sudah belum masih
jadi biar supaya kalau kalo jika agar sampai hingga bahkan lebih sangat banget paling
satu dua tiga apa siapa kenapa gimana bagaimana mana kapan
seri episode eps part video
""".split())

# ---------------------------------------------------------------- text helpers

_PUNCT = re.compile(r"[^\w\s'-]", re.U)


def norm(s: str) -> str:
    return _PUNCT.sub("", s.lower()).strip()


def tokens(s: str) -> list[str]:
    return [t for t in norm(s).split() if t]


def has_number(text: str) -> bool:
    if re.search(r"\d", text):
        return True
    toks = set(tokens(text))
    return bool(toks & NUM_WORDS)


def number_phrase(text: str) -> str | None:
    """First number-ish span (digits or spelled-out) with its unit, e.g. 'dua puluh juta'."""
    toks = text.split()
    start = None
    for i, raw in enumerate(toks):
        t = norm(raw)
        is_num = bool(re.search(r"\d", raw)) or t in NUM_WORDS
        if is_num and start is None:
            start = i
        elif not is_num and start is not None:
            return " ".join(toks[start:i + 1] if i < len(toks) else toks[start:]).strip(" ,.!?")
    if start is not None:
        return " ".join(toks[start:]).strip(" ,.!?")
    return None


def conflict_hits(text: str) -> list[str]:
    toks = tokens(text)
    joined = " ".join(toks)
    hits = [w for w in STRONG_CONFLICT if (" " in w and w in joined) or w in toks]
    return sorted(set(hits))


def category_hits(text: str) -> dict[str, list[str]]:
    toks = tokens(text)
    tset = set(toks)
    out: dict[str, list[str]] = {}
    if has_number(text):
        m = number_phrase(text)
        out["number"] = [m] if m else ["(angka)"]
    if "?" in text:
        out["question"] = ["?"]
    c = sorted(tset & STRONG_CONFLICT)
    if c:
        out["conflict"] = c
    cu = sorted(tset & CURIOSITY_STRONG)
    if cu:
        out["curiosity"] = cu
    ad = sorted(tset & ADDRESS_STRONG)
    if ad:
        out["address"] = ad
    return out


def is_generic_opener(text: str) -> str | None:
    n = norm(text)
    for pat in GENERIC_OPENERS:
        if re.search(pat, n):
            return pat.strip("^")
    return None


# ---------------------------------------------------------------- project loading

def find_project(arg: str) -> tuple[Path, Path]:
    p = Path(arg)
    if p.is_file():
        return p.parent, p
    return p, p / "storyboard.json"


def load_json(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


class Words:
    """Flat list of (text, start_sec, end_sec, scene_index) with global timing."""

    def __init__(self, items, estimated: bool, fps: int):
        self.items = items
        self.estimated = estimated
        self.fps = fps

    def first_start(self) -> float | None:
        return self.items[0][1] if self.items else None

    def before(self, t: float):
        return [w for w in self.items if w[1] < t]


def words_from_timeline(tl: dict) -> Words:
    fps = int(tl.get("fps") or FPS_DEFAULT)
    items = []
    for si, sc in enumerate(tl.get("scenes", [])):
        base = (sc.get("startFrame") or 0) / fps
        for w in sc.get("words", []) or []:
            s = w.get("startSec")
            e = w.get("endSec")
            if s is None and w.get("startFrame") is not None:
                s = w["startFrame"] / fps
                e = (w.get("endFrame") or w["startFrame"]) / fps
            if s is None:
                continue
            items.append((w.get("text", ""), base + float(s), base + float(e if e is not None else s), si,
                          w.get("line")))
    return Words(items, False, fps)


def words_estimated(sb: dict) -> Words:
    """No audio yet: ~2.6 words/s after the scene's first pauseBefore. Flagged as estimated."""
    fps = int(sb.get("fps") or FPS_DEFAULT)
    items = []
    t = 0.0
    for si, sc in enumerate(sb.get("scenes", [])):
        lines = sc.get("lines")
        texts = [(ln.get("text", ""), ln.get("pauseBefore", 0) or 0) for ln in lines] if lines else \
                [(sc.get("narration", "") or "", sc.get("pauseBefore", 0) or 0)]
        for li, (txt, pause) in enumerate(texts):
            t += float(pause)
            for w in txt.split():
                d = 0.32 + 0.02 * min(len(w), 8)
                items.append((w, t, t + d, si, li))
                t += d + 0.05
            t += 0.25
        if si == 0 and not items:
            pass
        t += (sc.get("paddingFrames", 24) or 0) / fps
        if t > 12:   # only the opening matters for the hook
            break
    return Words(items, True, fps)


def split_sentences(items):
    """Group Words.items into sentences. Break on . ! ? tokens, scene change and dialogue line change."""
    out, cur = [], []
    for w in items:
        if cur and (w[3] != cur[-1][3] or w[4] != cur[-1][4]):
            out.append(cur)
            cur = []
        cur.append(w)
        if re.search(r"[.!?…]+[\"')\]]*$", w[0]):
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def sentence_text(s) -> str:
    return " ".join(w[0] for w in s)


# ---------------------------------------------------------------- storyboard: on-screen text timing

TEXT_TYPES = {"TitleCard", "Sticker", "Pill", "InfoCard", "CounterText", "Signboard", "SpeechBubble",
              "Meter", "BarChart", "Caption", "Headline", "HookTitle"}


def phrase_time(words: Words, phrase: str, scene_index: int, nth: int = 1) -> float | None:
    """Global time (s) of `phrase` inside scene `scene_index` words."""
    ptoks = tokens(phrase)
    if not ptoks:
        return None
    seq = [(norm(w[0]), w[1]) for w in words.items if w[3] == scene_index]
    found = 0
    for i in range(len(seq) - len(ptoks) + 1):
        if all(seq[i + k][0] == ptoks[k] for k in range(len(ptoks))):
            found += 1
            if found == nth:
                return seq[i][1]
    return None


def scene_start_sec(words: Words, scene_index: int, sb: dict) -> float:
    for w in words.items:
        if w[3] == scene_index:
            return 0.0 if scene_index == 0 else w[1]
    return 0.0


def beat_time(beat: dict, words: Words, fps: int, scene_index: int) -> float | None:
    off = beat.get("offset")
    if beat.get("on"):
        t = phrase_time(words, beat["on"], scene_index, int(beat.get("nth") or 1))
        if t is None:
            return None
        if beat.get("edge") == "end":
            return t
        return max(0.0, t + (-2 if off is None else off) / fps)
    if beat.get("at") is not None:
        return float(beat["at"]) / fps
    return None


def onscreen_text(sb: dict, words: Words) -> dict:
    """Earliest headline-ish text and earliest visual change, from scene 0 (director mode) or explicit keys."""
    fps = int(sb.get("fps") or FPS_DEFAULT)
    pub = sb.get("publish") or {}
    scenes = sb.get("scenes") or []
    res = {"text_s": None, "text_src": None, "change_s": None, "change_src": None, "kinds": []}
    explicit = pub.get("hookText") or sb.get("hookText")
    if explicit:
        at = pub.get("hookTextAt", sb.get("hookTextAt", 0))
        res.update(text_s=float(at) / fps if float(at) > 3 else float(at), text_src="publish.hookText")
        res["text"] = explicit if isinstance(explicit, str) else str(explicit)
    if not scenes:
        return res
    sc = scenes[0]
    cands = []
    if sc.get("banner"):
        cands.append((0.0, f"banner \"{sc['banner']}\""))
    if sc.get("chapter"):
        cands.append((0.0, "chapter card"))
    beats = sc.get("beats") or []
    shown_by_beat: dict[str, float] = {}
    btimes = []
    for b in beats:
        bt = beat_time(b, words, fps, 0)
        if bt is None:
            continue
        btimes.append(bt)
        for key in ("show",):
            ids = b.get(key)
            ids = [ids] if isinstance(ids, str) else (ids or [])
            for i in ids:
                shown_by_beat.setdefault(i, bt)
    for el in sc.get("elements") or []:
        if el.get("type") in TEXT_TYPES:
            t = shown_by_beat.get(el.get("id"), 0.0)
            label = el.get("title") or el.get("text") or el.get("top") or el.get("type")
            cands.append((t, f"{el.get('type')} \"{str(label)[:30]}\""))
    # pixel-sim style callouts / badge
    for co in sc.get("callouts") or []:
        if isinstance(co, dict):
            at = co.get("at", co.get("startFrame", co.get("frame")))
            cands.append((float(at) / fps if at is not None else 0.0, "callout"))
    if cands:
        t, src = min(cands, key=lambda c: c[0])
        if res["text_s"] is None:
            res["text_s"], res["text_src"] = t, src
    if btimes:
        res["change_s"] = min(btimes)
        res["change_src"] = "first beat"
    visible0 = [e for e in (sc.get("elements") or []) if e.get("id") not in shown_by_beat]
    if visible0 and (res["change_s"] is None or res["change_s"] > 0.0):
        res["change_s"] = 0.0
        res["change_src"] = "elements enter at frame 0"
    return res


# ---------------------------------------------------------------- the score

def clip01(x: float) -> float:
    return max(0.0, min(1.0, x))


def title_core_words(text: str) -> list[str]:
    return [t for t in tokens(text) if len(t) >= 4 and t not in STOPWORDS]


def clean_topic(title: str) -> str:
    """Pull the subject out of titles like 'Fakta Atau Mitos Eps 1: HP Basah Dimasukin ke Beras?'."""
    parts = re.split(r"\s*[|—–]\s*|\s+-\s+", title)
    segs = []
    for p in parts:
        for q in p.split(":"):
            q = q.strip()
            if not q:
                continue
            if re.match(r"^(episode|eps?\.?|part|#)\s*\d*$", q, re.I):
                continue
            if re.search(r"(episode|eps?\.?|part)\s*\d+\s*$", q, re.I):
                q = re.sub(r"\s*(episode|eps?\.?|part)\s*\d+\s*$", "", q, flags=re.I).strip()
            if re.match(r"^(episode|eps?\.?|part)\s*\d+$", q, re.I):
                continue
            if re.match(r"^(fakta atau mitos|code to video)\b.*$", q, re.I) and len(parts) + title.count(":") > 1:
                # series label
                continue
            if q:
                segs.append(q)
    if not segs:
        return title.strip()
    # prefer the segment that is not a series label and is longest
    return max(segs, key=len).strip(" ?!.")


def score_project(proj: Path, sb_path: Path | None = None) -> dict:
    sb_path = sb_path or (proj / "storyboard.json")
    if not sb_path.is_file():
        raise FileNotFoundError(f"{sb_path} not found")
    sb = load_json(sb_path)
    fps = int(sb.get("fps") or FPS_DEFAULT)
    tl_path = proj / "public" / "audio" / "timeline.json"
    if tl_path.is_file():
        words = words_from_timeline(load_json(tl_path))
        timing = "timeline"
    else:
        words = words_estimated(sb)
        timing = "estimated"
    pub = sb.get("publish") or {}
    title = (pub.get("title") or "").strip()
    caption = (pub.get("caption") or "").strip()
    hashtags = pub.get("hashtags") or []
    cover = pub.get("coverFrame")
    fixes: list[dict] = []
    checks: dict[str, dict] = {}

    def add(name, got, ratio, detail, fix=None, info=None):
        pts = round(WEIGHTS[name] * clip01(ratio), 1)
        checks[name] = {"points": pts, "max": WEIGHTS[name], "detail": detail}
        if info is not None:
            checks[name]["value"] = info
        if fix and ratio < 0.999:
            fixes.append({"check": name, "fix": fix, "gain": round(WEIGHTS[name] - pts, 1)})

    # ---- speech timing
    fw = words.first_start()
    sentences = split_sentences(words.items)
    hook_sents = [s for s in sentences if s[0][1] < 3.5][:3]
    # include the sentence that spans the 3 s mark, but not a following second sentence
    cut_sents, covered = [], 0.0
    for s in sentences:
        if s[0][1] >= 3.0 and cut_sents:
            break
        cut_sents.append(s)
        if s[-1][2] >= 3.0:
            break
    hook_text = " ".join(sentence_text(s) for s in cut_sents).strip()
    spoken_3s = [w for w in words.items if w[1] < 3.0]

    if fw is None:
        add("first_word", None, 0.0, "tidak ada narasi/word timing (video tanpa suara?)",
            "tambahkan narasi di 3 detik pertama atau teks hook besar + SFX")
        add("words_3s", None, 0.0, "tidak ada kata", None)
    else:
        # <=0.35 s perfect, 1.0 s = half, >=1.8 s = 0
        r = 1.0 if fw <= 0.35 else clip01(1 - (fw - 0.35) / 1.45)
        add("first_word", fw, r, f"kata pertama di {fw:.2f} dtk" + (" (estimasi)" if words.estimated else ""),
            "geser kata pertama ke <= 0.35 dtk: hapus pauseBefore di scene_01 line 0 dan potong napas/jeda awal",
            round(fw, 2))
        n3 = len(spoken_3s)
        r = clip01(n3 / 7)    # ~7 words in 3 s is a brisk Indonesian hook
        add("words_3s", n3, r, f"{n3} kata dalam 3 dtk pertama (target >= 7)",
            "pendekkan kalimat pembuka (kata padat, tanpa basa-basi) supaya >= 7 kata masuk 3 dtk", n3)

    # ---- hook content
    cats = category_hits(hook_text)
    n = len(cats)
    strong = {k for k in cats if k in ("number", "question", "conflict")}
    r = 0.0 if n == 0 else 0.55 if n == 1 else 0.8 if n == 2 else 1.0
    if not strong and n:
        r = min(r, 0.45)
    detail = ("; ".join(f"{k}: {', '.join(v)}" for k, v in cats.items()) or "tidak ada angka/pertanyaan/konflik") \
        + f"  | hook: \"{hook_text[:110]}\""
    add("hook_content", n, r, detail,
        "tambahkan SATU unsur: angka konkret, pertanyaan dengan taruhan, atau pernyataan yang berlawanan dengan keyakinan umum (lihat hook-patterns.md)",
        sorted(cats))

    gen = is_generic_opener(hook_text)
    add("generic_opener", gen, 0.0 if gen else 1.0,
        f"pembuka generik ({gen})" if gen else "pembuka bukan basa-basi",
        "ganti pembuka generik (Tahukah kamu / Halo / Di video ini / intro channel) dengan klaim, angka, atau konflik dari tengah cerita")

    # ---- on-screen text / visual change
    osd = onscreen_text(sb, words)
    ts = osd["text_s"]
    if ts is None:
        # karaoke captions appear with the first word: partial credit only
        cap_t = fw if fw is not None else None
        add("first_text", None, 0.4 if cap_t is not None and cap_t <= 0.5 else 0.2,
            "tidak ada headline di scene_01 (storyboard.json tidak menyebut teks; hanya caption karaoke)" +
            ("" if timing == "timeline" else ""),
            "set publish.hookText (<= 28 karakter, huruf besar) dan tampilkan di frame 0-15 (TitleCard/Sticker/banner di scene_01 yang TIDAK di-show oleh beat)",
            None)
    else:
        frame = ts * fps
        r = 1.0 if frame <= 15 else clip01(1 - (frame - 15) / 45)  # 15 f perfect, 60 f = 0
        add("first_text", round(frame), r, f"teks pertama di frame {frame:.0f} ({ts:.2f} dtk) <- {osd['text_src']}",
            "munculkan headline di frame <= 15: pindahkan elemen teks keluar dari beat `show` atau beri `at` kecil",
            round(frame))
    cs = osd["change_s"]
    if cs is None:
        add("visual_change", None, 0.5, "perubahan visual awal tidak bisa dibaca dari storyboard (cek stills manual)",
            "pastikan ada gerak/cut/zoom/pop-in dalam 0.5 dtk pertama", None)
    else:
        r = 1.0 if cs <= 0.5 else clip01(1 - (cs - 0.5) / 1.5)
        add("visual_change", round(cs, 2), r, f"perubahan visual pertama di {cs:.2f} dtk ({osd['change_src']})",
            "tambah beat/camera/pop di <= 0.5 dtk (frame 15)", round(cs, 2))

    # ---- title (4 length, 5 front-loaded keyword/hook, 3 not generic/series-first, 3 payoff)
    tpts = 0.0
    tdet = []
    tfix = []
    if not title:
        tdet.append("publish.title kosong")
        tfix.append("isi publish.title (<= 70 karakter, kata kunci di depan)")
    else:
        L = len(title)
        if L <= 70:
            tpts += 4
        elif L <= 100:
            tpts += 2
            tfix.append(f"title {L} karakter terpotong di feed; ringkas jadi <= 70")
        else:
            tfix.append(f"title {L} karakter > 100 (YouTube menolak)")
        tdet.append(f"{L} karakter")
        head = title[:40]
        head_cats = category_hits(head)
        narr_all = " ".join(w[0] for w in words.items) if words.items else \
            " ".join((s.get("narration") or " ".join(l.get("text", "") for l in s.get("lines", []) or [])) for s in sb.get("scenes", []))
        hook_core = set(title_core_words(hook_text or narr_all[:200]))
        front_keys = set(title_core_words(head))
        topic_in_front = bool(front_keys & hook_core)
        if head_cats or topic_in_front:
            tpts += 5
            tdet.append("depan title kuat: " + (", ".join(head_cats) if head_cats else "topik muncul di 40 karakter pertama"))
        else:
            tfix.append("taruh kata kunci/angka/konflik di 40 karakter pertama title")
            tdet.append("40 karakter pertama title lemah")
        if any(re.search(p, title.strip(), re.I) for p in GENERIC_TITLE_PREFIX):
            tfix.append("title diawali 'Episode N'/'Eps N': pindahkan nomor ke belakang (| Eps. N)")
            tdet.append("diawali penanda episode")
        else:
            tpts += 3
        # payoff: do the title's content words occur in the full narration?
        tk = title_core_words(clean_topic(title))
        if tk and narr_all:
            ntoks = set(tokens(narr_all))
            hit = [k for k in tk if any(k[:5] == nt[:5] for nt in ntoks)]
            frac = len(hit) / len(tk)
            if frac >= 0.5:
                tpts += 3
                tdet.append(f"janji title terbayar di narasi ({len(hit)}/{len(tk)} kata kunci)")
            else:
                tfix.append("kata kunci title jarang disebut di narasi: pastikan video benar-benar membayar janji title")
                tdet.append(f"payoff lemah ({len(hit)}/{len(tk)} kata kunci ada di narasi)")
        else:
            tpts += 3
    checks["title"] = {"points": round(tpts, 1), "max": WEIGHTS["title"], "detail": "; ".join(tdet)}
    for f in tfix:
        fixes.append({"check": "title", "fix": f, "gain": 3})

    # ---- caption
    cpts = 0.0
    cdet, cfix = [], []
    if not caption:
        cdet.append("caption kosong")
        cfix.append("isi publish.caption: baris pertama = hook (<= 90 karakter), lalu CTA/pertanyaan komentar")
    else:
        first = caption.splitlines()[0].strip()
        cdet.append(f"baris 1 = {len(first)} karakter: \"{first[:60]}{'...' if len(first) > 60 else ''}\"")
        if len(first) <= 90:
            cpts += 3
        else:
            cfix.append("baris pertama caption > 90 karakter (terpotong 'selengkapnya'): pendekkan")
        fc = category_hits(first)
        if fc or re.search(r"[?!]", first):
            cpts += 3
        else:
            cfix.append("baris pertama caption datar: mulai dengan angka/pertanyaan/konflik, bukan 'Episode N ...'")
        if re.match(r"^\s*(episode|eps?\.?|part)\s*\d+", first, re.I) or re.match(r"^\s*https?://", first):
            cfix.append("baris pertama caption diawali nomor episode/link: itu bukan hook")
        else:
            cpts += 2
        if re.search(r"\?|komen|tulis|follow|tonton sampai|simpan|share|bagikan|jawab|tag ", caption, re.I):
            cpts += 2
        else:
            cfix.append("tambah satu ajakan komentar/simpan (pertanyaan, bukan 'like & subscribe')")
    checks["caption"] = {"points": round(cpts, 1), "max": WEIGHTS["caption"], "detail": "; ".join(cdet)}
    for f in cfix:
        fixes.append({"check": "caption", "fix": f, "gain": 2})

    # ---- hashtags
    hn = len(hashtags)
    if hn == 0:
        hr, hd = 0.0, "tidak ada hashtag"
    elif 3 <= hn <= 6:
        hr, hd = 1.0, f"{hn} hashtag"
    else:
        hr, hd = 0.5, f"{hn} hashtag (ideal 3-6)"
    add("hashtags", hn, hr, hd, "pakai 3-6 hashtag: 1 topik sempit, 1-2 niche, 1 luas, + 'shorts' untuk YouTube")

    # ---- cover
    if cover is None:
        add("cover", None, 0.0, "publish.coverFrame belum di-set",
            "set publish.coverFrame ke frame yang memuat headline + wajah/objek jelas (biasanya 20-60)")
    else:
        issues = []
        r = 1.0
        total = None
        if tl_path.is_file():
            total = load_json(tl_path).get("totalFrames")
        if ts is not None and cover < ts * fps + 2:
            r -= 0.4
            issues.append(f"cover (f{cover}) sebelum headline muncul (f{ts * fps:.0f})")
        if cover < 3:
            r -= 0.3
            issues.append("cover frame ~0 biasanya kosong/transisi")
        if total and cover > 0.8 * total:
            r -= 0.3
            issues.append("cover di akhir video")
        if cover > 150:
            r -= 0.15
            issues.append("cover > 5 dtk: bukan momen hook")
        add("cover", cover, r, f"coverFrame = {cover}" + (" ; " + "; ".join(issues) if issues else " (di jendela hook)"),
            "; ".join(issues) or None, cover)

    total = round(sum(c["points"] for c in checks.values()), 1)
    fixes.sort(key=lambda f: -f["gain"])
    grade = "A" if total >= 85 else "B" if total >= 70 else "C" if total >= 55 else "D"
    info = []
    if sb.get("width") and sb.get("height") and sb["width"] > sb["height"]:
        info.append("sumber 16:9: untuk Shorts potong dengan scripts/shorts_cut.py (9:16, hook teks di 2 dtk pertama)")
    if timing == "estimated":
        info.append("tanpa public/audio/timeline.json: waktu bicara DIESTIMASI (jalankan generate_tts.py untuk angka asli)")
    return {
        "project": proj.name,
        "series": sb.get("series") or sb.get("style"),
        "style": sb.get("style"),
        "size": f"{sb.get('width')}x{sb.get('height')}",
        "timing": timing,
        "score": total,
        "grade": grade,
        "hookText": hook_text,
        "title": title,
        "firstWordSec": None if fw is None else round(fw, 2),
        "words3s": len(spoken_3s),
        "checks": checks,
        "fixes": fixes,
        "notes": info,
    }


# ---------------------------------------------------------------- suggestions (rule / template based)

SHOCK_FRAMES = [
    # pattern id, label
    "pull-forward", "contrarian", "number-shock", "kamu-salah", "question-stakes", "visual-first",
]


def narration_sentences(sb: dict, words: Words | None = None) -> list[tuple[int, str]]:
    out = []
    for si, sc in enumerate(sb.get("scenes", [])):
        txts = [ln.get("text", "") for ln in sc.get("lines", []) or []] or [sc.get("narration", "") or ""]
        for t in txts:
            for s in re.split(r"(?<=[.!?])\s+", t.strip()):
                if s.strip():
                    out.append((si, s.strip()))
    return out


def sentence_strength(s: str) -> float:
    cats = category_hits(s)
    n = len(s.split())
    sc = 0.0
    sc += 2.0 if "number" in cats else 0
    sc += 1.8 if "question" in cats else 0
    sc += 1.8 if "conflict" in cats else 0
    sc += 1.0 if "curiosity" in cats else 0
    sc += 0.7 if "address" in cats else 0
    sc += 1.0 if 4 <= n <= 11 else (0.4 if n <= 15 else -1.0)
    if is_generic_opener(s):
        sc -= 3
    if re.match(r"^(jadi|nah|terus|lalu|dan|tapi|karena|makanya|itu|ini|nah|oke|ya)\b", norm(s)):
        sc -= 1.2   # depends on the previous sentence
    return sc


def short_caps(text: str, max_chars: int = 28) -> str:
    t = re.sub(r"[.,;:!]+$", "", text.strip())
    t = re.sub(r"\s+", " ", t)
    ws = t.split()
    out = []
    for w in ws:
        if len(" ".join(out + [w])) > max_chars:
            break
        out.append(w)
    return " ".join(out).upper() if out else t[:max_chars].upper()


def front_title(hook: str, topic: str, ep: str, limit: int = 68) -> str:
    base = hook.strip()
    t = f"{base} | {ep}" if ep else base
    if len(t) > limit:
        room = limit - (len(ep) + 3 if ep else 0) - 1
        cut = base[:room].rsplit(" ", 1)[0].rstrip(" ,:;")
        t = cut + "…" + (f" | {ep}" if ep else "")
    return t


def episode_tag(sb: dict) -> str:
    m = re.search(r"(?:eps?\.?|episode)\s*(\d+)", sb.get("title", ""), re.I)
    n = sb.get("episode") or (m.group(1) if m else None)
    return f"Eps. {n}" if n else ""


def suggest(proj: Path) -> dict:
    sb = load_json(proj / "storyboard.json")
    topic = clean_topic((sb.get("publish") or {}).get("title") or sb.get("title") or proj.name)
    topic_l = topic[0].lower() + topic[1:] if topic else topic
    ep = episode_tag(sb)
    sents = narration_sentences(sb)
    full = " ".join(s for _, s in sents)
    num = number_phrase(full)
    # best existing sentence outside the opener = candidate for a cold open
    ranked = sorted(((sentence_strength(s), si, s) for si, s in sents if si > 0 or len(sents) < 3),
                    key=lambda x: -x[0])
    best = ranked[0] if ranked else None

    alts = []
    if best and best[0] >= 2.5:
        line = best[2]
        alts.append({
            "pattern": "pull-forward (cold open)",
            "hookLine": line,
            "onScreenText": short_caps(line),
            "title": front_title(line.rstrip(".!"), topic, ep),
            "captionFirstLine": line[:88],
            "why": f"kalimat terkuat di narasi (scene {best[1] + 1}); taruh di depan lalu mundur ke cerita. Cek konteksnya masih paham tanpa kalimat sebelumnya.",
            "source": f"scene_{best[1] + 1:02d}",
        })
    t_up = topic_l
    imper = re.match(r"^(jangan|stop|hindari|awas)\b", norm(topic))
    if imper:
        alts.append({
            "pattern": "kamu salah selama ini (imperatif)",
            "hookLine": f"{topic}. Ini yang terjadi kalau kamu nekat.",
            "onScreenText": short_caps(topic),
            "title": front_title(f"{topic}. Ini Akibatnya", topic, ep),
            "captionFirstLine": f"{topic[0].upper() + topic[1:]}. Kamu pernah?",
            "why": "topik sudah berbentuk larangan: tampilkan larangan itu sebagai teks layar lalu tunjukkan akibatnya.",
            "needsHumanCheck": True,
        })
    else:
      alts.append({
        "pattern": "kamu salah selama ini",
        "hookLine": f"Kamu salah soal {t_up}. Dan ini bukti yang bikin kaget.",
        "onScreenText": short_caps(f"Kamu salah soal {t_up}"),
        "title": front_title(f"Kamu Salah Soal {topic}", topic, ep),
        "captionFirstLine": f"Hampir semua orang salah soal {t_up}. Kamu juga?",
        "why": "klaim yang menantang kebiasaan penonton; hanya pakai kalau isi video memang membantah kebiasaan itu.",
        "needsHumanCheck": True,
      })
    if num:
        alts.append({
            "pattern": "number shock",
            "hookLine": f"{num[0].upper() + num[1:]}. Angka ini yang mengubah semuanya.",
            "onScreenText": short_caps(num),
            "title": front_title(f"{num[0].upper() + num[1:]}: Angka di Balik {topic}", topic, ep),
            "captionFirstLine": f"{num[0].upper() + num[1:]}. Itu yang terjadi di sini. Kamu bakal ngapain?",
            "why": "angka diambil dari narasi episode ini (cek konteks/unit sebelum dipakai).",
            "needsHumanCheck": True,
        })
    else:
        alts.append({
            "pattern": "question with stakes",
            "hookLine": f"Kalau kamu salah soal {t_up}, apa yang kamu rugikan?",
            "onScreenText": short_caps(f"Salah soal {t_up}?"),
            "title": front_title(f"Salah Soal {topic}? Ini Taruhannya", topic, ep),
            "captionFirstLine": f"Salah soal {t_up}, apa taruhannya buat kamu?",
            "why": "pertanyaan yang menyebut risiko nyata; jawabannya harus datang sebelum video selesai.",
            "needsHumanCheck": True,
        })
    alts.append({
        "pattern": "contrarian claim",
        "hookLine": f"{topic[0].upper() + topic[1:]} itu bukan seperti yang kamu kira.",
        "onScreenText": short_caps(f"Bukan seperti yang kamu kira"),
        "title": front_title(f"{topic}: Bukan Seperti yang Kamu Kira", topic, ep),
        "captionFirstLine": f"{topic[0].upper() + topic[1:]}: bukan seperti yang kamu kira.",
        "why": "klaim berlawanan; harus dibayar dengan satu fakta/bukti di 10 detik pertama.",
        "needsHumanCheck": True,
    })
    alts = alts[:3] if len(alts) >= 3 else alts
    # score each alternative by the same rubric (hook content only) so the agent can rank them
    for a in alts:
        cats = category_hits(a["hookLine"])
        a["hookCategories"] = sorted(cats)
        a["titleLength"] = len(a["title"])
    return {
        "project": proj.name,
        "topic": topic,
        "note": "rule-based drafts; pick one, edit for natural spoken Indonesian, and make sure the video pays it off",
        "alternatives": alts,
    }


# ---------------------------------------------------------------- output

def print_report(r: dict) -> None:
    print(f"\n{r['project']}  [{r['style']}, {r['size']}]  skor {r['score']}/100  ({r['grade']})  timing: {r['timing']}")
    print(f"  hook: \"{r['hookText'][:120]}\"")
    for name, c in r["checks"].items():
        mark = "OK " if c["points"] >= c["max"] * 0.8 else "!! " if c["points"] < c["max"] * 0.5 else "~  "
        print(f"  {mark}{name:<15}{c['points']:>5}/{c['max']:<3} {c['detail']}")
    if r["fixes"]:
        print("  perbaikan (terbesar dulu):")
        seen = set()
        for f in r["fixes"][:6]:
            if f["fix"] in seen:
                continue
            seen.add(f["fix"])
            print(f"   - [{f['check']}] {f['fix']}")
    for n in r["notes"]:
        print(f"  note: {n}")


def table_row(r: dict) -> str:
    c = r["checks"]
    fw = r["firstWordSec"]
    first_text = c["first_text"]["detail"]
    m = re.search(r"frame (\d+)", first_text)
    ft = m.group(1) if m else "-"
    return (f"| {r['project']} | {r['style']} | {r['score']} | {fw if fw is not None else '-'} | {r['words3s']} | "
            f"{ft} | {', '.join(c['hook_content'].get('value') or []) or '-'} | {len(r['title'])} | {r['grade']} |")


def main() -> int:
    ap = argparse.ArgumentParser(description="Score the hook (first 3 s, title, caption, cover) of a Short.")
    ap.add_argument("projects", nargs="+", help="project dir(s) or storyboard.json path(s)")
    ap.add_argument("--json", action="store_true", help="print JSON")
    ap.add_argument("--suggest", action="store_true", help="write 3 alternative hooks + titles to a sidecar JSON")
    ap.add_argument("--out", default=None, help="sidecar path for --suggest (default <project>/hook_suggestions.json)")
    ap.add_argument("--table", action="store_true", help="print a markdown table (benchmark)")
    ap.add_argument("--min", type=float, default=None, help="exit 1 when any score is below this")
    a = ap.parse_args()

    results = []
    rc = 0
    for arg in a.projects:
        proj, sbp = find_project(arg)
        try:
            r = score_project(proj, sbp)
        except FileNotFoundError as e:
            print(f"[hook] {e}", file=sys.stderr)
            rc = 2
            continue
        results.append(r)
        if a.min is not None and r["score"] < a.min:
            rc = 1
        if a.suggest:
            sug = suggest(proj)
            out = Path(a.out) if a.out else proj / "hook_suggestions.json"
            sug["currentScore"] = r["score"]
            out.write_text(json.dumps(sug, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"[hook] {proj.name}: 3 alternatif -> {out}", file=sys.stderr)
    if a.table:
        print("| episode | style | skor | kata pertama (dtk) | kata/3 dtk | teks pertama (frame) | unsur hook | panjang title | nilai |")
        print("| :--- | :--- | ---: | ---: | ---: | ---: | :--- | ---: | :-: |")
        for r in results:
            print(table_row(r))
    elif a.json:
        print(json.dumps(results if len(results) != 1 else results[0], ensure_ascii=False, indent=2))
    else:
        for r in results:
            print_report(r)
    return rc


if __name__ == "__main__":
    sys.exit(main())
