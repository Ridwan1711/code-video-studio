#!/usr/bin/env python3
"""
slop_check.py - deterministic "does this feel AI-generated?" linter for a storyboard.json.

  python3 slop_check.py projects/<slug>                  # folder or storyboard.json path
  python3 slop_check.py projects/a projects/b --json     # several at once, machine readable
  python3 slop_check.py projects/<slug> --max-score 45   # exit 1 when the slop score is above 45

Scans scene `narration`, `lines[].text`, `publish.title` / `publish.caption` / `publish.hashtags`
and the motion data (`beats`, `elements[].enter`). Python 3 standard library only, no network,
same input = same output (no randomness, no clock).

Score: 0 = reads human, 100 = pure template. Rough bands:
  0-24 human | 25-44 fine, a few tells | 45-64 robotic, rewrite the flagged parts | 65+ slop

Exit codes: 0 ok, 1 score above --max-score, 2 input error.
Rules and the rewrite procedure: .agents/skills/anti-slop/references/indonesian-voice.md
"""

from __future__ import annotations

import argparse
import json
import re
import statistics
import sys
from collections import Counter
from pathlib import Path

# --------------------------------------------------------------------------------------
# Phrase tables: (regex, points per hit, tag, why / what to do instead)
# Keep in sync with references/indonesian-voice.md (the doc explains each family).
# --------------------------------------------------------------------------------------

ID_PHRASES = [
    # stock openers and "article" transitions
    (r"\bmari kita (selami|menyelami|jelajahi|eksplorasi|kupas|bahas|mulai|lihat)\b", 5, "opener", "Langsung ke isinya. Mulai dari benda atau kejadian, bukan pengumuman."),
    (r"\b(yuk|ayo) (kita )?(selami|kupas tuntas|simak|bahas tuntas)\b", 5, "opener", "Jangan umumkan apa yang akan dibahas, bahas saja."),
    (r"\bkupas tuntas\b", 4, "opener", "Klise judul artikel. Sebut hal konkretnya."),
    (r"\b(menyelami|selami)\b", 4, "opener", "Metafora 'menyelam' ala terjemahan 'dive into'."),
    (r"\bdi (era|zaman|dunia) (digital|modern|sekarang|yang (serba|semakin))\b", 6, "opener", "Pembuka esai. Ganti dengan kejadian nyata hari ini."),
    (r"\bseiring (dengan )?(berkembangnya|perkembangan|berjalannya waktu|kemajuan)\b", 5, "opener", "Kalimat pengantar yang tidak menyampaikan apa-apa."),
    (r"\bdalam (dunia|era|zaman) (yang )?(serba|semakin|modern|digital)\b", 5, "opener", "Pembuka esai."),
    (r"\b(tidak|tak) (dapat|bisa) (di)?pungkiri\b", 5, "filler", "Tulisan formal. Katakan saja hal yang tak bisa dipungkiri itu."),
    (r"\b(perlu|penting) (di)?(ketahui|ingat|dicatat|diperhatikan) (bahwa)?\b", 4, "filler", "Kalau penting, katakan isinya langsung."),
    (r"\bsebelum kita (mulai|lanjut|masuk)\b", 3, "opener", "Pengantar yang menunda isi."),
    (r"\b(tanpa )?basa-basi lagi\b", 4, "calque", "Calque 'without further ado'."),
    (r"\bhalo (guys|teman-teman|sobat|semuanya)[, ]*(selamat datang|kembali)", 4, "opener", "Salam standar. Masuk ke hook."),
    (r"\bselamat datang (di|kembali)\b", 4, "opener", "Salam standar. Masuk ke hook."),
    (r"\b(di )?video (kali )?ini (kita|aku|saya|gue) (akan|bakal|mau) (bahas|membahas|belajar)\b", 5, "opener", "Daftar isi lisan. Tunjukkan, jangan umumkan."),
    (r"\bhari ini (kita|aku|saya) (akan|bakal) (bahas|membahas|belajar)\b", 4, "opener", "Daftar isi lisan."),
    # abstract hype / consultant vocabulary
    (r"\bsangat (penting|krusial|vital) (untuk|bagi|buat)\b", 5, "abstract", "Buktikan pentingnya dengan contoh atau angka, jangan klaim."),
    (r"\b(menjadi|jadi|merupakan) kunci( utama| sukses| keberhasilan)?\b", 4, "abstract", "'Kunci' sering jadi pengganti penjelasan. Sebut apa yang sebenarnya bekerja."),
    (r"\bkunci (utama|sukses|keberhasilan)\b", 4, "abstract", "Klise artikel motivasi."),
    (r"\b(memegang|memainkan|berperan|mengambil) peran(an)? (penting|kunci|besar|vital|sentral)\b", 5, "abstract", "Calque 'play a key role'. Katakan apa yang dikerjakannya."),
    (r"\b(hal|aspek) (yang )?(sangat |paling )?(penting|krusial|fundamental)\b", 3, "abstract", "Abstrak. Sebut hal itu."),
    (r"\b(revolusioner|transformatif|holistik|komprehensif|inovatif|futuristik|paradigma)\b", 4, "abstract", "Kata brosur. Pakai kata orang ngobrol."),
    (r"\b(game[- ]?changer|mengubah permainan)\b", 5, "calque", "Calque 'game changer'."),
    (r"\b(potensi|kemungkinan|peluang) (tanpa|tak) (batas|terbatas)\b|\btak terbatas\b", 5, "abstract", "Hype kosong."),
    (r"\b(memaksimalkan|mengoptimalkan|optimalkan|maksimalkan) (potensi|kinerja|hasil)\b", 5, "abstract", "Bahasa slide konsultan."),
    (r"\b(efektif dan efisien|secara efektif|secara signifikan|secara menyeluruh|secara keseluruhan)\b", 4, "abstract", "Adverbia formal pengisi."),
    (r"\b(solusi (terbaik|inovatif|ampuh|tepat)|cara (ampuh|jitu|terbaik) untuk)\b", 4, "abstract", "Bahasa iklan."),
    (r"\b(ekosistem|sinergi|pemberdayaan|transformasi digital)\b", 4, "abstract", "Kosakata presentasi, bukan obrolan."),
    (r"\b(luar biasa|menakjubkan|mencengangkan|mind[- ]?blowing|menggemparkan)\b", 3, "hype", "Superlatif tanpa bukti. Tunjukkan angkanya."),
    (r"\b(kamu|anda|kalian) pasti (tidak|nggak|gak|ga) (menyangka|nyangka|percaya)\b", 5, "hype", "Pancingan murahan."),
    (r"\bsiapa (yang )?(menyangka|sangka)\b", 4, "hype", "Pancingan murahan."),
    (r"\bjawabannya (mungkin )?(akan )?(mengejutkan|bikin kaget|bikin kamu)\b", 5, "hype", "Pancingan murahan."),
    (r"\b(membuka|buka) (pintu|jalan|mata) (menuju|ke|bagi)\b", 4, "abstract", "Metafora kosong."),
    (r"\b(sebuah|suatu) (perjalanan|petualangan)\b", 4, "abstract", "'Journey' versi terjemahan."),
    (r"\blebih dari (sekadar|sekedar|hanya)\b", 4, "abstract", "Pola 'more than just'. Katakan apa dia sebenarnya."),
    (r"\b(bukan|tidak) (hanya|sekadar|sekedar) [^.!?]{1,45}\b(tetapi|tapi|melainkan) (juga )?", 4, "abstract", "Pola 'bukan hanya X tetapi juga Y' tanda khas teks AI."),
    # English calques and translated idioms
    (r"\b(di|pada) akhir (hari|harinya)\b", 5, "calque", "Calque 'at the end of the day'. Pakai 'ujung-ujungnya' atau 'jadinya'."),
    (r"\b(membawa|bawa)[^.!?]{0,25} ke (level|tingkat) (berikutnya|selanjutnya|lain)\b", 5, "calque", "Calque 'take it to the next level'."),
    (r"\bberpikir di luar kotak\b", 5, "calque", "Calque 'think outside the box'."),
    (r"\b(membuat|bikin) perbedaan\b", 4, "calque", "Calque 'make a difference'."),
    (r"\bmengambil (napas|nafas) dalam[- ]dalam\b", 4, "calque", "Calque 'take a deep breath'."),
    (r"\bkamu (tidak|bukan) sendirian\b", 4, "calque", "Calque 'you're not alone'."),
    (r"\b(pastikan|pastiin) (untuk|buat) (kamu )?\b", 3, "calque", "Calque 'make sure to'. Cukup 'pastiin ...'."),
    (r"\b(jangan lupa untuk|ingatlah untuk)\b", 3, "calque", "Calque 'don't forget to'."),
    (r"\bdengan (cara|demikian) (ini|itu)\b", 2, "filler", "Pengisi formal."),
    (r"\b(menjadi|jadi) (sangat|semakin) (populer|penting|relevan)\b", 4, "abstract", "Klaim umum tanpa isi."),
    (r"\bbukan rahasia lagi\b", 3, "calque", "Calque 'it's no secret'."),
    (r"\b(dalam|di) (hal|bidang) (ini|tersebut)\b", 2, "filler", "Kantoran. Sebut hal/bidangnya."),
    (r"\b(menghadapi|hadapi) tantangan\b", 3, "abstract", "Tantangan apa? Sebut."),
    # written register that sounds read-out loud (spoken Indonesian says "bisa", "kalau", "jadi")
    (r"\b(apabila|adapun|terdapat|bagaimanapun juga|oleh karena itu|namun demikian|dengan demikian|selain daripada itu)\b", 2, "register", "Bahasa tulis. Lisan: 'kalau', 'ada', 'makanya', 'tapi', 'jadi'."),
    (r"\b(kamu|anda|kalian) dapat\b", 3, "register", "Lisan: 'kamu bisa'."),
    (r"\b(merupakan|adalah) sebuah\b", 3, "register", "Lisan: 'itu', 'ini'. Buang 'sebuah'."),
    # conclusions and outros
    (r"\b(kesimpulannya|sebagai kesimpulan|pada akhirnya|intinya adalah)\b", 3, "conclusion", "Kesimpulan formal. Tutup dengan satu gambar atau satu angka."),
    (r"\b(semoga|harapannya) (video|konten) (ini )?(bermanfaat|membantu)\b", 5, "outro", "Penutup generik."),
    (r"\b(terima kasih (telah|sudah) menonton|sampai jumpa di video (berikutnya|selanjutnya))\b", 4, "outro", "Penutup generik."),
    (r"\b(jangan lupa|yuk) (untuk )?(like|subscribe|follow|share|komen)[^.!?]*(subscribe|share|komen|like)\b", 5, "outro", "CTA generik. Ajak dengan satu pertanyaan spesifik tentang isi."),
    (r"\b(tonton|simak) (sampai|hingga) (habis|akhir|tuntas)\b", 4, "outro", "Permohonan retensi, bukan konten."),
    (r"\bstay tuned\b", 4, "outro", "Inggris tanpa alasan."),
]

# only checked on units that are not the very first sentence (that has its own hook rule)
ID_HOOK_PATTERNS = [
    (r"^(tahukah|pernahkah|tau (gak|nggak|ga)|tahu (gak|nggak|ga|nggak sih)|sudah tahu belum)\b", "'Tahukah kamu' sebagai tongkat. Mulai dari kejadiannya."),
    (r"^(pernah|pernahkah) (kamu )?(nggak|gak|tidak|ga)? ?(kepikiran|kepikir|bertanya|membayangkan|penasaran)\b", "'Pernah nggak kepikiran' hook generik."),
    (r"^(bayangkan|bayangin|coba bayangkan|coba bayangin)\b", "'Bayangkan' hook generik. Taruh penonton di adegan yang spesifik."),
    (r"^(siapa (yang )?(menyangka|sangka)|ternyata)\b", "Hook pancingan. Sebut dulu apa yang terjadi."),
    (r"^(halo|hai|hi|hello|selamat (datang|pagi|siang|sore|malam))\b", "Salam sebagai hook. Tiga detik pertama mahal."),
    (r"^(hari ini|kali ini|di video (kali )?ini|dalam video (kali )?ini) (kita|aku|saya|gue)\b", "Daftar isi sebagai hook."),
    (r"^(apa jadinya|apakah (kamu|anda) (tahu|pernah)|apa yang terjadi (jika|kalau))\b", "Pertanyaan generik sebagai hook."),
    (r"^(di|pada) (era|zaman|dunia)\b", "Pembuka esai sebagai hook."),
    (r"^(mari|yuk|ayo) (kita |simak)", "Ajakan sebagai hook."),
]

EN_PHRASES = [
    (r"\b(let'?s|let us) (dive|delve|explore|unpack|jump) (in|into|right in|deeper)\b", 5, "opener", "Stock opener. Start from the thing itself."),
    (r"\b(delve|delving|tapestry|testament to|realm of|landscape of|navigate the)\b", 5, "abstract", "Classic LLM vocabulary."),
    (r"\bin today'?s (fast[- ]paced|digital|modern) (world|age|era)\b", 6, "opener", "Essay opener."),
    (r"\b(unlock|unleash) (the )?(secrets?|power|potential)\b", 5, "hype", "Brochure hype."),
    (r"\b(game[- ]?chang(er|ing)|revolutionary|cutting[- ]edge|seamless(ly)?|robust|holistic)\b", 4, "abstract", "Brochure word."),
    (r"\b(it'?s|it is) (important|worth) (to )?(note|noting|remember)\b", 4, "filler", "If it matters, say it."),
    (r"\bbuckle up\b", 4, "opener", "Stock opener."),
    (r"\bwithout further ado\b", 4, "calque", "Stock phrase."),
    (r"\b(whether you'?re|look no further)\b", 4, "opener", "Ad copy."),
    (r"\bnot (just|only) [^.!?]{1,45}\bbut (also )?", 4, "abstract", "'Not just X but Y' is an LLM tic."),
    (r"\bat the end of the day\b", 4, "calque", "Stock phrase."),
    (r"\b(don'?t forget to|make sure to) (like|subscribe|follow)\b", 5, "outro", "Generic CTA."),
    (r"\bhope (this|you) (video )?(helps|enjoyed|found)\b", 4, "outro", "Generic outro."),
]
EN_HOOK_PATTERNS = [
    (r"^(did you know|have you ever (wondered|thought)|ever wondered|what if i told you)\b", "Generic hook. Start with the strange thing itself."),
    (r"^(imagine|picture this)\b", "'Imagine' hook is generic; put the viewer in a specific scene."),
    (r"^(hey|hi|hello|welcome)( guys| everyone| friends| to)?\b", "Greeting as hook."),
    (r"^(today|in this video),? (we|i)('ll| will| are going to)?\b", "Table of contents as hook."),
]

# crutch words: fine once, a tic when they carry the script. (regex, max per 100 words, tag, why)
ID_CRUTCHES = [
    (r"\bternyata\b", 1.2, "Ternyata dipakai sebagai pemantik terus-menerus; sisakan untuk satu kejutan."),
    (r"\brahasia(nya)?\b", 1.0, "Terlalu banyak 'rahasia'. Sebut apa yang disembunyikan."),
    (r"\b(hal ini|hal tersebut|hal itu)\b", 1.2, "'Hal ini/itu' abstrak. Ulangi kata bendanya."),
    (r"\b(tersebut)\b", 1.2, "'Tersebut' terdengar seperti surat dinas."),
    (r"\b(bayangkan|bayangin)\b", 0.8, "Terlalu sering menyuruh membayangkan."),
    (r"\b(sehingga)\b", 1.5, "'Sehingga' beruntun terdengar seperti makalah. Pecah jadi kalimat pendek."),
    (r"\b(sangat)\b", 2.0, "'Sangat' menggantikan detail."),
    (r"\b(sebenarnya|sebenernya)\b", 1.5, "'Sebenarnya' dipakai sebagai pengisi."),
]
EN_CRUTCHES = [
    (r"\b(actually|really|literally|incredibly|amazing|powerful)\b", 2.5, "Intensifier crutch."),
    (r"\b(secret|secrets)\b", 1.2, "'Secret' used as a lure again and again."),
]

GENERIC_HASHTAGS = {"fyp", "foryou", "foryoupage", "viral", "trending", "xyzbca", "fypシ", "fypage", "explore", "viralvideo", "fypp", "masukberanda", "berandatiktok"}

EMOJI_RE = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\U0001F000-\U0001F2FF\u2B50\u2B06\u2705\u274C]")
SENT_SPLIT = re.compile(r"(?<=[.!?…])\s+(?=[\"“'(\[]?[A-Z0-9\u00C0-\u024F])")
WORD_RE = re.compile(r"[\w'’-]+", re.UNICODE)
ID_STOP = {"yang", "dan", "di", "ini", "itu", "gue", "lo", "kamu", "gak", "nggak", "bisa", "juga", "buat", "sama", "kita", "udah", "aku", "ada", "dengan", "untuk", "dari", "jadi", "tapi", "kalau", "apa"}
EN_STOP = {"the", "and", "of", "to", "is", "in", "that", "it", "you", "for", "are", "with", "this", "your", "they", "have", "we"}

CATEGORY_CAPS = {
    "phrases": 42,
    "crutch": 10,
    "rhythm": 20,
    "openers": 12,
    "triplets": 6,
    "punct": 12,
    "hook": 10,
    "beats": 8,
    "enter": 10,
    "delivery": 5,
    "packaging": 8,
}


# --------------------------------------------------------------------------------------
# Extraction
# --------------------------------------------------------------------------------------

class Unit:
    """One piece of text with a human-readable location."""

    def __init__(self, where: str, text: str, kind: str, scene: int | None = None):
        self.where = where
        self.text = text.strip()
        self.kind = kind  # narration | line | title | caption
        self.scene = scene


def load_storyboard(arg: str) -> tuple[dict, str]:
    p = Path(arg)
    if p.is_dir():
        p = p / "storyboard.json"
    if not p.is_file():
        raise FileNotFoundError(f"storyboard not found: {p}")
    try:
        return json.loads(p.read_text(encoding="utf-8")), str(p)
    except json.JSONDecodeError as e:
        raise ValueError(f"{p}: invalid JSON ({e})") from e


def extract_units(sb: dict) -> list[Unit]:
    units: list[Unit] = []
    for i, sc in enumerate(sb.get("scenes") or []):
        sid = sc.get("id") or f"scene_{i + 1:02d}"
        if isinstance(sc.get("narration"), str) and sc["narration"].strip():
            units.append(Unit(f"{sid}.narration", sc["narration"], "narration", i))
        for j, ln in enumerate(sc.get("lines") or []):
            if isinstance(ln, dict) and isinstance(ln.get("text"), str) and ln["text"].strip():
                units.append(Unit(f"{sid}.lines[{j}]({ln.get('speaker', '?')})", ln["text"], "line", i))
    pub = sb.get("publish") or {}
    if isinstance(pub.get("title"), str) and pub["title"].strip():
        units.append(Unit("publish.title", pub["title"], "title"))
    if isinstance(pub.get("caption"), str) and pub["caption"].strip():
        units.append(Unit("publish.caption", pub["caption"], "caption"))
    return units


def split_sentences(text: str) -> list[str]:
    out = []
    for chunk in re.split(r"\n+", text):
        chunk = chunk.strip()
        if not chunk:
            continue
        out.extend(s.strip() for s in SENT_SPLIT.split(chunk) if s.strip())
    return out


def words(s: str) -> list[str]:
    return WORD_RE.findall(s)


def detect_lang(texts: list[str]) -> str:
    c = Counter(w.lower() for t in texts for w in words(t))
    idc = sum(c[w] for w in ID_STOP)
    enc = sum(c[w] for w in EN_STOP)
    return "en" if enc > idc * 1.3 else "id"


def snippet(text: str, start: int, end: int, pad: int = 28) -> str:
    a, b = max(0, start - pad), min(len(text), end + pad)
    s = text[a:b].replace("\n", " ")
    return ("..." if a else "") + s + ("..." if b < len(text) else "")


# --------------------------------------------------------------------------------------
# Checks. Each returns findings: dict(category, rule, severity(points), where, detail, fix)
# --------------------------------------------------------------------------------------

def finding(category: str, rule: str, points: float, where: str, detail: str, fix: str = "") -> dict:
    return {"category": category, "rule": rule, "points": round(points, 1), "where": where, "detail": detail, "fix": fix}


def check_phrases(units: list[Unit], lang: str, hook_span: tuple[str, int, int] | None) -> list[dict]:
    table = EN_PHRASES if lang == "en" else ID_PHRASES
    found = []
    for u in units:
        for rx, pts, tag, fix in table:
            for m in re.finditer(rx, u.text, re.IGNORECASE):
                if hook_span and hook_span[0] == u.where and m.start() < hook_span[2]:
                    continue  # the hook sentence is judged by check_hook only
                found.append(finding("phrases", f"banned-phrase/{tag}", pts, u.where,
                                     f'"{m.group(0).strip()}" in: {snippet(u.text, m.start(), m.end())}', fix))
    # the same phrase repeated is worse: bump only once per extra repeat
    return found


def check_crutches(units: list[Unit], lang: str) -> list[dict]:
    spoken = [u for u in units if u.kind in ("narration", "line")]
    total = sum(len(words(u.text)) for u in spoken)
    if total < 80:
        return []
    out = []
    for rx, limit, why in (EN_CRUTCHES if lang == "en" else ID_CRUTCHES):
        n = sum(len(re.findall(rx, u.text, re.IGNORECASE)) for u in spoken)
        rate = n * 100.0 / total
        if n >= 3 and rate > limit:
            pts = min(5.0, 1.5 + (rate - limit) * 1.5)
            out.append(finding("crutch", "crutch-word", pts, "all narration",
                               f"{n} hits of /{rx.strip(chr(92) + 'b')}/ = {rate:.1f} per 100 words (limit {limit})", why))
    return out


def check_rhythm(sb: dict, units: list[Unit]) -> tuple[list[dict], dict]:
    spoken = [u for u in units if u.kind in ("narration", "line")]
    per_unit: list[tuple[Unit, list[int]]] = []
    seq: list[int] = []
    for u in spoken:
        lens = [len(words(s)) for s in split_sentences(u.text)]
        lens = [n for n in lens if n > 0]
        per_unit.append((u, lens))
        seq.extend(lens)
    stats = {"sentences": len(seq)}
    out: list[dict] = []
    if len(seq) < 6:
        return out, stats
    mean = statistics.fmean(seq)
    sd = statistics.pstdev(seq)
    cv = sd / mean if mean else 0
    stats.update({"sentence_len_mean": round(mean, 1), "sentence_len_cv": round(cv, 2), "shortest": min(seq), "longest": max(seq)})
    if cv < 0.45:
        pts = min(12.0, 4 + (0.45 - cv) * 30)
        out.append(finding("rhythm", "low-length-variance", pts, "all narration",
                           f"sentence length mean {mean:.1f} words, spread (CV) {cv:.2f}; spoken human scripts usually sit at 0.5 or higher",
                           "Mix: one 2-4 word punch, a 15+ word run-on, then a medium one. Break the uniform ones."))
    short = sum(1 for n in seq if n <= 4)
    if short == 0 and len(seq) >= 8:
        out.append(finding("rhythm", "no-short-sentences", 3, "all narration",
                           "not one sentence of 4 words or fewer", "Add at least one punch line: 'Gak.' 'Salah.' 'Tiga ratus ribu.'"))
    if max(seq) < 11 and len(seq) >= 8:
        out.append(finding("rhythm", "no-long-sentences", 2, "all narration",
                           f"longest sentence is {max(seq)} words; everything is clipped", "Let one thought run on with commas, like people do when they get excited."))
    # runs of similar length inside one unit (4 in a row within +-2 words)
    for u, lens in per_unit:
        run = 1
        for k in range(1, len(lens)):
            run = run + 1 if abs(lens[k] - lens[k - 1]) <= 1 else 1
            if run == 4:
                out.append(finding("rhythm", "metronome-run", 3, u.where,
                                   f"4+ sentences in a row of nearly equal length ({lens[max(0, k - 3):k + 1]})", "Merge two, shorten one, or add a one-word reaction."))
                break
    return out, stats


def sentence_openers(units: list[Unit]) -> list[tuple[Unit, list[str]]]:
    res = []
    for u in units:
        if u.kind not in ("narration", "line"):
            continue
        ops = []
        for s in split_sentences(u.text):
            ws = words(s)
            if ws:
                ops.append(ws[0].lower())
        res.append((u, ops))
    return res


def check_openers(units: list[Unit]) -> list[dict]:
    out = []
    allops: list[str] = []
    for u, ops in sentence_openers(units):
        allops.extend(ops)
        run, prev = 0, None
        for o in ops:
            run = run + 1 if o == prev else 1
            prev = o
            if run == 3:
                out.append(finding("openers", "repeated-opener-run", 4, u.where, f'3 sentences in a row start with "{o}"',
                                   "Change the subject or merge the sentences."))
                break
    if len(allops) >= 10:
        c = Counter(allops)
        for word, n in c.most_common(3):
            share = n / len(allops)
            if n >= 4 and share >= 0.2 and word not in {"yang"}:
                out.append(finding("openers", "dominant-opener", min(6, 2 + share * 12), "all narration",
                                   f'{n} of {len(allops)} sentences ({share:.0%}) start with "{word}"', "Start some sentences with the object, a number, or a verb."))
    # ordinal ladder: Pertama, Kedua, Ketiga in 3+ units
    lad = [u.where for u, ops in sentence_openers(units) if any(o in ("pertama", "kedua", "ketiga", "keempat", "first", "second", "third") for o in ops)]
    if len(lad) >= 3:
        out.append(finding("openers", "ordinal-ladder", 2, lad[0], f"Pertama/Kedua/Ketiga ladder across {len(lad)} units",
                           "Fine for a recipe, a tic as a default structure. Let one step arrive as a question or a surprise."))
    return out


TRIPLET_RE = re.compile(r"[^,.!?;:]{2,40},\s*[^,.!?;:]{2,40},?\s*(?:dan|serta|sama|atau|and|or)\s+[^,.!?;:]{2,40}", re.IGNORECASE)


def check_triplets(units: list[Unit]) -> list[dict]:
    spoken = [u for u in units if u.kind in ("narration", "line")]
    sents = [s for u in spoken for s in split_sentences(u.text)]
    if len(sents) < 10:
        return []
    hits = [s for s in sents if TRIPLET_RE.search(s)]
    ratio = len(hits) / len(sents)
    out = []
    if len(hits) >= 3 and ratio >= 0.25:
        out.append(finding("triplets", "rule-of-three-tic", min(6, 2 + ratio * 10), "all narration",
                           f"{len(hits)} of {len(sents)} sentences are 'A, B, dan C' lists ({ratio:.0%}). e.g. {hits[0][:70]}",
                           "Use two items, or four with one funny, or a single concrete one."))
    return out


def check_punct(units: list[Unit], sb: dict) -> list[dict]:
    out = []
    spoken = [u for u in units if u.kind in ("narration", "line")]
    sents = [s for u in spoken for s in split_sentences(u.text)]
    if len(sents) >= 6:
        ex = sum(1 for s in sents if s.rstrip().endswith("!"))
        ratio = ex / len(sents)
        if ratio > 0.45:
            out.append(finding("punct", "exclamation-density", min(6, 2 + (ratio - 0.45) * 14), "all narration",
                               f"{ex} of {len(sents)} sentences end with '!' ({ratio:.0%})", "Keep '!' for two or three real peaks. Energy comes from short words and a pause, not punctuation."))
        multi = sum(len(re.findall(r"(!{2,}|\?!|!\?)", u.text)) for u in spoken)
        if multi >= 2:
            out.append(finding("punct", "stacked-punctuation", 2, "all narration", f"{multi} uses of '!!' / '?!'", "One mark is enough."))
    dash = sum(u.text.count("\u2014") for u in units)
    if dash >= 2:
        out.append(finding("punct", "em-dash", min(4, dash), "all text", f"{dash} em dashes (\u2014); the classic LLM tell", "Use a comma, a full stop or '...'. Never read an em dash out loud."))
    for u in spoken:
        em = EMOJI_RE.findall(u.text)
        if em:
            out.append(finding("punct", "emoji-in-speech", 3, u.where, f"emoji inside spoken text: {''.join(em[:4])}", "TTS cannot say an emoji. Put the joke in the words."))
            break
    for u in units:
        if u.kind == "title":
            em = EMOJI_RE.findall(u.text)
            caps = [w for w in words(u.text) if len(w) >= 4 and w.isupper() and not any(ch.isdigit() for ch in w)]
            if len(em) > 2:
                out.append(finding("punct", "emoji-title", 2, u.where, f"{len(em)} emoji in the title", "At most one emoji in a title."))
            if u.text.count("!") > 1:
                out.append(finding("punct", "title-exclamation", 2, u.where, "more than one '!' in the title", "One is plenty."))
            if len(caps) > 3:
                out.append(finding("punct", "title-caps", 2, u.where, f"{len(caps)} ALL-CAPS words in the title", "Shout one word, not the whole title."))
        if u.kind == "caption":
            em = EMOJI_RE.findall(u.text)
            tags = re.findall(r"#\w+", u.text)
            if len(em) > 6:
                out.append(finding("punct", "emoji-density", min(5, 1 + (len(em) - 6)), u.where, f"{len(em)} emoji in the caption", "Three, one per line of the sign-off, is the series standard."))
            if len(tags) > 5:
                out.append(finding("punct", "hashtag-density", min(5, len(tags) - 5), u.where, f"{len(tags)} hashtags inside the caption text", "Put 3-6 hashtags in publish.hashtags, not in the body."))
    return out


def check_hook(sb: dict, units: list[Unit], lang: str) -> tuple[list[dict], tuple[str, int, int] | None]:
    first = next((u for u in units if u.kind in ("narration", "line")), None)
    if not first:
        return [], None
    sents = split_sentences(first.text)
    if not sents:
        return [], None
    hook = sents[0]
    span = (first.where, 0, len(hook))
    out = []
    pats = EN_HOOK_PATTERNS if lang == "en" else ID_HOOK_PATTERNS
    for rx, why in pats:
        if re.search(rx, hook.strip(), re.IGNORECASE):
            out.append(finding("hook", "generic-hook", 7, first.where, f'hook starts like a template: "{hook[:80]}"', why))
            break
    n = len(words(hook))
    if n > 22:
        out.append(finding("hook", "long-hook", 3, first.where, f"first sentence is {n} words; the hook must land in about 2 seconds (under ~18 words)", "Cut to one concrete image or one number."))
    pub = sb.get("publish") or {}
    cap = (pub.get("caption") or "").strip()
    if cap:
        l1 = cap.splitlines()[0]
        for rx, why in pats:
            if re.search(rx, re.sub(r"^[^\w]+", "", l1), re.IGNORECASE):
                out.append(finding("hook", "generic-caption-hook", 3, "publish.caption", f'caption starts like a template: "{l1[:80]}"', why))
                break
    return out, span


def event_positions(sc: dict) -> list[float] | None:
    beats = [b for b in (sc.get("beats") or []) if isinstance(b, dict)]
    if len(beats) < 4:
        return None
    text = sc.get("narration") or " ".join(l.get("text", "") for l in sc.get("lines") or [] if isinstance(l, dict))
    low = text.lower()
    pos = []
    for b in beats:
        if isinstance(b.get("at"), (int, float)):
            pos.append(float(b["at"]))
        elif isinstance(b.get("on"), str) and b["on"].strip():
            k = low.find(b["on"].lower().strip())
            if k >= 0:
                pos.append(k / max(1, len(low)) * 1000.0)
    return sorted(pos) if len(pos) >= 4 else None


def check_beats(sb: dict) -> list[dict]:
    out = []
    scenes = sb.get("scenes") or []
    uniform = []
    counts = []
    for i, sc in enumerate(scenes):
        sid = sc.get("id") or f"scene_{i + 1:02d}"
        beats = [b for b in (sc.get("beats") or []) if isinstance(b, dict)]
        if beats:
            counts.append(len(beats))
        pos = event_positions(sc)
        if pos:
            gaps = [b - a for a, b in zip(pos, pos[1:])]
            m = statistics.fmean(gaps)
            if m > 0:
                cv = statistics.pstdev(gaps) / m
                if cv < 0.22:
                    uniform.append((sid, cv))
        offs = [b.get("offset") for b in beats if "after" in b]
        if len(offs) >= 4 and len(set(offs)) == 1 and offs[0] not in (None, 0):
            uniform.append((sid, 0.0))
    if uniform:
        out.append(finding("beats", "uniform-beat-spacing", min(6, 2.5 * len(uniform)), uniform[0][0],
                           f"beats are evenly spaced in {len(uniform)} scene(s) (e.g. {uniform[0][0]}, gap spread {uniform[0][1]:.2f}); real talk clusters and breathes",
                           "Anchor beats to the words that matter (`on`), let two land close together and leave one long gap."))
    if len(counts) >= 5 and len(set(counts)) == 1 and counts[0] >= 3:
        out.append(finding("beats", "same-beat-count", 3, "all scenes", f"every scene has exactly {counts[0]} beats", "Some scenes want one big beat, some want six small ones."))
    return out


def collect_enters(sb: dict) -> list[str]:
    ents: list[str] = []
    for sc in sb.get("scenes") or []:
        for el in sc.get("elements") or []:
            if isinstance(el, dict) and el.get("type") not in ("Actor", "Burst", "Place", None):
                ents.append(str(el.get("enter") or "default"))
        for b in sc.get("beats") or []:
            if isinstance(b, dict) and (b.get("show") or b.get("enter")):
                ents.append(str(b.get("enter") or "default"))
    return ents


def check_enters(sb: dict) -> tuple[list[dict], dict]:
    ents = collect_enters(sb)
    stats = {"enter_count": len(ents), "enter_distinct": len(set(ents))}
    out = []
    if len(ents) >= 6:
        top, n = Counter(ents).most_common(1)[0]
        share = n / len(ents)
        stats["enter_top"] = f"{top} {share:.0%}"
        if share >= 0.75 or (len(set(ents)) <= 2 and len(ents) >= 8):
            out.append(finding("enter", "same-enter-animation", min(10, 4 + (share - 0.75) * 24), "all scenes",
                               f'{n} of {len(ents)} entrances use "{top}" ({share:.0%}); every prop arrives the same way = template feel',
                               "Vary by meaning: stamp for verdicts, drop for jokes, rise for gentle reveals, slide for comparisons, none for background."))
    return out, stats


def check_delivery(sb: dict, units: list[Unit]) -> list[dict]:
    spoken = [u for u in units if u.kind in ("narration", "line")]
    n = sum(len(u.text) for u in spoken)
    if n < 600:
        return []
    has_ell = any("..." in u.text or "\u2026" in u.text for u in spoken)
    has_pause = any(isinstance(l, dict) and l.get("pauseBefore") for sc in sb.get("scenes") or [] for l in sc.get("lines") or [])
    has_pad = bool(sb.get("paddingFrames")) or any(sc.get("pauseBefore") for sc in sb.get("scenes") or [])
    if not (has_ell or has_pause or has_pad):
        return [finding("delivery", "flat-delivery", 4, "all narration",
                        "no '...', no pauseBefore, no paddingFrames anywhere: the TTS will read it as one steady stream",
                        "See voice-delivery.md: add a '...' before the punchline and pauseBefore on the line after a reveal.")]
    return []


def check_packaging(sb: dict) -> list[dict]:
    pub = sb.get("publish") or {}
    tags = [str(t).lstrip("#").lower() for t in (pub.get("hashtags") or [])]
    out = []
    gen = [t for t in tags if t in GENERIC_HASHTAGS]
    if len(gen) >= 2:
        out.append(finding("packaging", "generic-hashtags", 3, "publish.hashtags", f"generic reach-bait tags: {', '.join(gen)}", "Use tags that name the topic and the series."))
    if len(tags) > 8:
        out.append(finding("packaging", "too-many-hashtags", 3, "publish.hashtags", f"{len(tags)} hashtags", "Three to six."))
    title = (pub.get("title") or "")
    if re.search(r"(?i)\b(wajib (nonton|tahu)|jangan (sampai )?(kelewatan|skip)|bikin (kamu )?(kaget|melongo|merinding)|you won'?t believe|will blow your mind)\b", title):
        out.append(finding("packaging", "clickbait-title", 4, "publish.title", f'clickbait formula in title: "{title[:70]}"', "Name the specific surprise."))
    return out


# --------------------------------------------------------------------------------------

def label(score: int) -> str:
    return "human" if score < 25 else "fine" if score < 45 else "robotic" if score < 65 else "slop"


def analyze(sb: dict) -> dict:
    units = extract_units(sb)
    spoken_text = [u.text for u in units if u.kind in ("narration", "line")]
    lang = detect_lang(spoken_text or [u.text for u in units])
    findings: list[dict] = []
    stats: dict = {"language": lang, "units": len(units), "scenes": len(sb.get("scenes") or [])}

    hook_findings, hook_span = check_hook(sb, units, lang)
    findings += hook_findings
    findings += check_phrases(units, lang, hook_span)
    findings += check_crutches(units, lang)
    rf, rs = check_rhythm(sb, units)
    findings += rf
    stats.update(rs)
    findings += check_openers(units)
    findings += check_triplets(units)
    findings += check_punct(units, sb)
    findings += check_beats(sb)
    ef, es = check_enters(sb)
    findings += ef
    stats.update(es)
    findings += check_delivery(sb, units)
    findings += check_packaging(sb)

    by_cat: dict[str, float] = {}
    for f in findings:
        by_cat[f["category"]] = by_cat.get(f["category"], 0) + f["points"]
    capped = {c: min(v, CATEGORY_CAPS.get(c, 10)) for c, v in by_cat.items()}
    score = int(round(min(100, sum(capped.values()))))
    findings.sort(key=lambda f: (-f["points"], f["where"]))
    return {"score": score, "label": label(score), "categories": {c: round(v, 1) for c, v in sorted(capped.items())},
            "stats": stats, "findings": findings}


def print_report(path: str, res: dict, limit: int) -> None:
    print(f"\n{path}")
    print(f"  slop score {res['score']}/100  ({res['label']})   lang={res['stats']['language']}  scenes={res['stats']['scenes']}  sentences={res['stats'].get('sentences', 0)}")
    st = res["stats"]
    bits = []
    if "sentence_len_cv" in st:
        bits.append(f"sentence length mean {st['sentence_len_mean']} CV {st['sentence_len_cv']} ({st['shortest']}-{st['longest']} words)")
    if st.get("enter_count"):
        bits.append(f"entrances {st['enter_count']} / {st['enter_distinct']} kinds" + (f", top {st['enter_top']}" if "enter_top" in st else ""))
    if bits:
        print("  " + "; ".join(bits))
    if res["categories"]:
        print("  points: " + ", ".join(f"{c} {v:g}" for c, v in res["categories"].items()))
    if not res["findings"]:
        print("  no findings")
    for f in res["findings"][:limit]:
        print(f"  [{f['points']:>4}] {f['rule']:<24} {f['where']}")
        print(f"         {f['detail']}")
        if f["fix"]:
            print(f"         -> {f['fix']}")
    if len(res["findings"]) > limit:
        print(f"  ... {len(res['findings']) - limit} more (use --all or --json)")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Slop score (0-100) for a storyboard.json: banned phrases, rhythm, hooks, motion template feel.")
    ap.add_argument("paths", nargs="+", help="project folder(s) or storyboard.json file(s)")
    ap.add_argument("--json", action="store_true", help="print JSON instead of text")
    ap.add_argument("--max-score", type=int, default=None, help="exit 1 if any score is above this (0-100)")
    ap.add_argument("--all", action="store_true", help="print every finding (default: top 12)")
    args = ap.parse_args(argv)

    results = []
    for p in args.paths:
        try:
            sb, path = load_storyboard(p)
        except (FileNotFoundError, ValueError) as e:
            print(f"slop_check: {e}", file=sys.stderr)
            return 2
        res = analyze(sb)
        res["path"] = path
        results.append(res)

    if args.json:
        print(json.dumps(results[0] if len(results) == 1 else results, ensure_ascii=False, indent=2))
    else:
        for r in results:
            print_report(r["path"], r, 10**6 if args.all else 12)
        if len(results) > 1:
            print("\nsummary")
            for r in results:
                print(f"  {r['score']:>3}  {r['label']:<8} {r['path']}")
    if args.max_score is not None and any(r["score"] > args.max_score for r in results):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
