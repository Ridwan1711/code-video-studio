#!/usr/bin/env python3
"""
Publish a rendered video to every connected Postiz channel in one go
(YouTube + TikTok), through the Postiz Public API.

  # list the channels Postiz knows about
  python .agents/skills/code-video-studio/scripts/publish_postiz.py --list

  # post the latest render of a project to all YouTube + TikTok channels now
  python .agents/skills/code-video-studio/scripts/publish_postiz.py --project projects/<slug> --when now

  # schedule (local time, Asia/Jakarta by default), or only save a draft in Postiz
  ... --when "2026-12-06 19:00"
  ... --when draft

Config: environment variables, or the repo-root .env (never committed). Variables already set in
the environment win over .env.
  POSTIZ_API_URL=https://<postiz-host>/api  (same variable the official `postiz` CLI skill uses)
  POSTIZ_URL=https://<postiz-host>          (older name, no trailing /api; used if POSTIZ_API_URL is unset)
  POSTIZ_API_KEY=<Settings -> Public API in Postiz>
  POSTIZ_CHANNELS=MemRush,Budi Si Stickman  (optional default channel names; empty = all YouTube + TikTok)

Channels, first match wins: --channels, storyboard `publish.channels`, POSTIZ_CHANNELS, then every
YouTube + TikTok channel. Several series share one Postiz, so set channels per series.

Text comes from storyboard.json: `title`, plus an optional `publish` block:
  "publish": {
    "title": "YouTube title (max 100)",          # default: storyboard title
    "caption": "Description / TikTok caption",   # default: title
    "hashtags": ["budi", "stickman", "shorts"],  # appended to caption, also YouTube tags
    "youtubePrivacy": "public",                  # public | unlisted | private
    "tiktokMode": "upload",                      # upload (inbox draft) | direct
    "channels": ["MemRush", "Budi Si Stickman"], # Postiz channel names or ids (see --list)
    "coverFrame": 54,                            # first frame of the video = this frame (kit StoryVideo)
    "youtubeThumbnail": true                     # upload out/cover.jpg as the YouTube thumbnail (opt-in)
  }
CLI flags override the storyboard.

TikTok notes: an unaudited TikTok app (our Sandbox) can only DIRECT_POST as SELF_ONLY
to a private account. The default `upload` mode sends the video to the TikTok app
inbox instead; the owner finishes and publishes it there within 24 hours.
"""

import argparse
import json
import mimetypes
import os
import sys
import uuid
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

VIDEO_PROVIDERS = ("youtube", "tiktok", "tiktok-business")
DEFAULT_TZ_OFFSET = 7  # Asia/Jakarta (WIB)


def load_dotenv(paths) -> None:
    """Load KEY=VALUE files without overwriting variables that already exist."""
    for p in paths:
        if not p.is_file():
            continue
        for line in p.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k, v = k.strip(), v.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v


def postiz_api_url() -> str:
    """Postiz API root (".../api"): POSTIZ_API_URL as in the postiz CLI, else POSTIZ_URL + /api."""
    api = os.environ.get("POSTIZ_API_URL", "").strip().rstrip("/")
    if api:
        return api
    url = os.environ.get("POSTIZ_URL", "").strip().rstrip("/")
    return url + "/api" if url else ""


class Postiz:
    def __init__(self, api_url: str, key: str):
        self.base = api_url.rstrip("/") + "/public/v1"
        self.key = key

    def _req(self, method, path, data=None, headers=None, timeout=120):
        h = {"Authorization": self.key, "accept": "application/json", "user-agent": "studio-publisher/1.0"}
        h.update(headers or {})
        req = urllib.request.Request(self.base + path, data=data, method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = r.read().decode("utf-8")
                return json.loads(body) if body.strip() else None
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", "replace")[:800]
            hint = ""
            if e.code == 401:
                hint = " (cek POSTIZ_API_KEY)"
            elif e.code == 429:
                hint = " (rate limit Public API: tunggu sebentar)"
            elif e.code == 499:
                hint = " (upload dipotong Traefik: naikkan readTimeout websecure di traefik.yml Dokploy)"
            sys.exit(f"[postiz] {method} {path} -> HTTP {e.code}{hint}: {detail}")
        except (urllib.error.URLError, ConnectionError) as e:
            why = getattr(e, "reason", e)
            hint = ""
            if data is not None and len(data) > 5_000_000:
                hint = " (upload besar putus: kemungkinan readTimeout Traefik 60 dtk, naikkan di traefik.yml Dokploy)"
            sys.exit(f"[postiz] koneksi ke {self.base} putus: {why}{hint}")

    def get(self, path):
        return self._req("GET", path)

    def post_json(self, path, body):
        return self._req("POST", path, json.dumps(body).encode("utf-8"), {"content-type": "application/json"})

    def upload(self, file: Path):
        boundary = "----studio" + uuid.uuid4().hex
        ctype = mimetypes.guess_type(file.name)[0] or "application/octet-stream"
        head = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="{file.name}"\r\n'
            f"Content-Type: {ctype}\r\n\r\n"
        ).encode("utf-8")
        tail = f"\r\n--{boundary}--\r\n".encode("utf-8")
        data = head + file.read_bytes() + tail
        return self._req("POST", "/upload", data, {"content-type": f"multipart/form-data; boundary={boundary}"}, timeout=600)


def pick_video(project: Path) -> Path:
    out = project / "out"
    master = out / f"{project.name}_master.mp4"
    if master.is_file():
        return master
    vids = [p for p in out.glob("*.mp4") if not p.name.startswith("preview")]
    if not vids:
        sys.exit(f"[postiz] tidak ada video di {out}. Render dulu.")
    return max(vids, key=lambda p: p.stat().st_mtime)


def parse_when(when: str, tz_offset: float):
    """Return (postiz type, ISO UTC date)."""
    now = datetime.now(timezone.utc)
    w = when.strip().lower()
    if w == "now":
        return "now", now.strftime("%Y-%m-%dT%H:%M:%S.000Z")
    if w == "draft":
        return "draft", now.strftime("%Y-%m-%dT%H:%M:%S.000Z")
    try:
        local = datetime.strptime(when.strip(), "%Y-%m-%d %H:%M")
    except ValueError:
        sys.exit('[postiz] --when harus "now", "draft", atau "YYYY-MM-DD HH:MM" (waktu lokal)')
    utc = local.replace(tzinfo=timezone(timedelta(hours=tz_offset))).astimezone(timezone.utc)
    if utc <= now:
        sys.exit(f"[postiz] jadwal {when} sudah lewat")
    return "schedule", utc.strftime("%Y-%m-%dT%H:%M:%S.000Z")


def choose_channels(all_ch, wanted: str):
    active = [c for c in all_ch if not c.get("disabled") and c.get("identifier") in VIDEO_PROVIDERS]
    if not wanted:
        return active
    names = [w.strip().lower() for w in wanted.split(",") if w.strip()]
    picked, missing = [], []
    for n in names:
        hit = [c for c in active if c["id"].lower() == n or (c.get("name") or "").lower() == n]
        (picked.extend(hit) if hit else missing.append(n))
    if missing:
        sys.exit(f"[postiz] channel tidak ketemu: {', '.join(missing)}. Cek pakai --list")
    return picked


def html_paragraphs(text: str) -> str:
    esc = lambda s: s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return "".join(f"<p>{esc(line)}</p>" for line in text.splitlines()) or "<p></p>"


def build_settings(ch, title, caption, tags, yt_privacy, tiktok_mode, thumb=None):
    ident = ch["identifier"]
    if ident == "youtube":
        extra = {"thumbnail": {"id": thumb["id"], "path": thumb["path"]}} if thumb else {}
        return {
            **extra,
            "__type": "youtube",
            "title": title[:100],
            "type": yt_privacy,
            "selfDeclaredMadeForKids": "no",
            "tags": [{"value": t, "label": t} for t in tags],
        }
    # tiktok / tiktok-business: the DTO requires every field, even in UPLOAD mode
    first_line = (caption.splitlines() or [title])[0]
    return {
        "__type": ident,
        "title": first_line[:90],
        "privacy_level": "SELF_ONLY" if tiktok_mode == "direct" else "PUBLIC_TO_EVERYONE",
        "duet": False,
        "stitch": False,
        "comment": True,
        "autoAddMusic": "no",
        "brand_content_toggle": False,
        "brand_organic_toggle": False,
        "content_posting_method": "DIRECT_POST" if tiktok_mode == "direct" else "UPLOAD",
    }


def main() -> None:
    # Windows consoles default to cp1252, which can't print the emoji in titles/captions
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="Publish a rendered video to Postiz (YouTube + TikTok) in one go")
    ap.add_argument("--list", action="store_true", help="list Postiz channels and exit")
    ap.add_argument("--project", help="projects/<slug> (video = out/<slug>_master.mp4 or the newest out/*.mp4)")
    ap.add_argument("--video", help="explicit video file (overrides the project pick)")
    ap.add_argument("--when", help='"now", "draft", or local time "YYYY-MM-DD HH:MM"')
    ap.add_argument("--title", help="YouTube title (max 100)")
    ap.add_argument("--caption", help="description / TikTok caption")
    ap.add_argument("--hashtags", help="comma-separated, without #")
    ap.add_argument("--channels", help="comma-separated channel names or ids (default: POSTIZ_CHANNELS or all)")
    ap.add_argument("--youtube-privacy", choices=["public", "unlisted", "private"])
    ap.add_argument("--tiktok-mode", choices=["upload", "direct"], help="upload = TikTok inbox draft (default)")
    ap.add_argument("--tz", type=float, default=DEFAULT_TZ_OFFSET, help="UTC offset for --when (default 7 = WIB)")
    ap.add_argument("--dry-run", action="store_true", help="show the post without uploading or posting")
    ap.add_argument("--yt-thumbnail", action="store_true", help="upload the cover as the YouTube thumbnail")
    ap.add_argument("--cover", help="cover image (default: out/cover.jpg of the project)")
    ap.add_argument("--result-file", help="write the created post ids (JSON) here, for follow-up tooling")
    a = ap.parse_args()

    here = Path.cwd()
    proj = Path(a.project).resolve() if a.project else None
    load_dotenv([p / ".env" for p in ([proj, proj.parent, proj.parent.parent] if proj else [])] + [here / ".env"])
    api_url, key = postiz_api_url(), os.environ.get("POSTIZ_API_KEY")
    if not api_url or not key:
        sys.exit("[postiz] POSTIZ_API_URL (atau POSTIZ_URL) / POSTIZ_API_KEY belum ada. Set di environment "
                 "atau .env root repo (API key: Postiz -> Settings -> Public API).")
    pz = Postiz(api_url, key)

    channels = pz.get("/integrations") or []
    if a.list:
        for c in channels:
            flag = " (disabled)" if c.get("disabled") else ""
            print(f"{c['identifier']:<16} {c.get('name')!s:<28} {c['id']}{flag}")
        return

    if not (proj or a.video):
        sys.exit("[postiz] butuh --project atau --video")
    if not a.when:
        sys.exit('[postiz] wajib pilih --when: "now", "draft", atau "YYYY-MM-DD HH:MM"')

    sb = {}
    if proj and (proj / "storyboard.json").is_file():
        sb = json.loads((proj / "storyboard.json").read_text(encoding="utf-8"))
    pub = sb.get("publish") or {}
    video = Path(a.video).resolve() if a.video else pick_video(proj)
    if not video.is_file():
        sys.exit(f"[postiz] video tidak ada: {video}")

    title = (a.title or pub.get("title") or sb.get("title") or video.stem).strip()
    caption = (a.caption or pub.get("caption") or title).strip()
    raw_tags = a.hashtags.split(",") if a.hashtags else pub.get("hashtags", [])
    tags = [t.strip().lstrip("#") for t in raw_tags if t.strip()]
    if tags:
        caption = caption + "\n\n" + " ".join("#" + t for t in tags)
    yt_privacy = a.youtube_privacy or pub.get("youtubePrivacy", "public")
    tiktok_mode = a.tiktok_mode or pub.get("tiktokMode", "upload")
    ptype, date = parse_when(a.when, a.tz)
    sb_channels = pub.get("channels") or ""
    if isinstance(sb_channels, list):
        sb_channels = ",".join(str(c) for c in sb_channels)
    targets = choose_channels(channels, a.channels or sb_channels or os.environ.get("POSTIZ_CHANNELS", ""))
    if not targets:
        sys.exit("[postiz] tidak ada channel YouTube/TikTok aktif. Cek pakai --list")

    # YouTube custom thumbnail (opt-in: the channel must be verified for custom thumbnails, max 2 MB)
    thumb_file = None
    if (a.yt_thumbnail or pub.get("youtubeThumbnail")) and any(c["identifier"] == "youtube" for c in targets):
        cands = [Path(a.cover)] if a.cover else ([proj / "out" / "cover.jpg", proj / "out" / "cover.png"] if proj else [])
        thumb_file = next((p for p in cands if p.is_file() and p.stat().st_size <= 2_000_000), None)
        if not thumb_file:
            print("[postiz] peringatan: youtubeThumbnail aktif tapi out/cover.jpg (<= 2 MB) tidak ada, lanjut tanpa thumbnail")

    size_mb = video.stat().st_size / 1e6
    print(f"[postiz] video   : {video.name} ({size_mb:.1f} MB)")
    print(f"[postiz] judul   : {title}")
    print(f"[postiz] caption : {caption.splitlines()[0][:80]}{' ...' if len(caption) > 80 else ''}")
    print(f"[postiz] kapan   : {a.when} ({ptype}, {date} UTC)")
    for c in targets:
        extra = f"privacy={yt_privacy}" if c["identifier"] == "youtube" else f"mode={tiktok_mode}"
        print(f"[postiz] channel : {c['identifier']:<8} {c.get('name')}  [{extra}]")
    if thumb_file:
        print(f"[postiz] thumbnail: {thumb_file.name} ({thumb_file.stat().st_size / 1e3:.0f} KB, YouTube)")
    if a.dry_run:
        print("[postiz] dry-run: tidak ada yang di-upload / diposting")
        return

    media = pz.upload(video)
    if not media or not media.get("path"):
        sys.exit(f"[postiz] upload gagal: {media}")
    print(f"[postiz] upload OK -> {media['path']}")
    thumb = None
    if thumb_file:
        thumb = pz.upload(thumb_file)
        print(f"[postiz] thumbnail -> {thumb.get('path') if thumb else 'gagal, lanjut tanpa thumbnail'}")
        thumb = thumb if thumb and thumb.get("path") else None

    content = html_paragraphs(caption)
    body = {
        "type": ptype,
        "date": date,
        "shortLink": False,
        "tags": [],
        "posts": [
            {
                "integration": {"id": c["id"]},
                "value": [{"content": content, "image": [{"id": media["id"], "path": media["path"]}]}],
                "settings": build_settings(c, title, caption, tags, yt_privacy, tiktok_mode, thumb),
            }
            for c in targets
        ],
    }
    res = pz.post_json("/posts", body)
    # Postiz gives every channel its own post (and group); res = [{postId, integration}]
    made = len(res) if isinstance(res, list) else 0
    print(f"[postiz] {ptype} OK: {made}/{len(targets)} channel")
    if a.result_file:
        by_id = {c["id"]: c for c in targets}
        posts = [
            {"postId": r.get("postId"), "integrationId": r.get("integration"),
             "name": by_id.get(r.get("integration"), {}).get("name"),
             "identifier": by_id.get(r.get("integration"), {}).get("identifier")}
            for r in (res if isinstance(res, list) else [])
        ]
        Path(a.result_file).write_text(json.dumps(
            {"type": ptype, "date": date, "title": title, "media": media["path"], "posts": posts},
            ensure_ascii=False, indent=2), encoding="utf-8")
    web = api_url[: -len("/api")] if api_url.endswith("/api") else api_url
    print(f"[postiz] cek di kalender: {web}/launches")


if __name__ == "__main__":
    main()
