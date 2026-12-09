#!/usr/bin/env python3
"""Re-pose a character from any pose into a clean A-pose or T-pose (front view, optional back view).

  python repose.py char.png --out-dir out --name fox --pose a --heads 3 --back "backpack, fox tail"
  python repose.py char.png --out-dir out --name fox --finish        # after the user saved web results
  python repose.py char.png --out-dir out --name fox --backend comfyui --workflow qwen_edit_api.json

PAID API KEY: the automatic step uses fal.ai and needs FAL_KEY (paid per image). Without FAL_KEY the
default backend is `web`: free, done by the user in a chat app (ChatGPT, Gemini, Qwen Chat, ...) with a
ready-to-paste prompt, then `--finish` picks the results up. Nothing is uploaded and nothing is paid.

Pipeline
  1. pose_guide.py draws a mannequin in the target pose with the character's proportions (--heads).
  2. An image-edit model gets [character, mannequin] and the prompt "make the character in image 1 do the
     pose of the mannequin in image 2", keeping identity, outfit and style, on a plain white background.
     Default model: Qwen-Image-Edit-2511 + the AnyPose LoRA (both Apache-2.0).
  3. Back view (--back): [front result, back mannequin, original] -> "turn around, same pose", so the
     back keeps the same proportions and canvas position as the front (front and back rigs line up).
  4. remove_bg.py cuts every result out: <name>_<pose>_<view>_nobg.png (+ _preview.png). Feed those to
     auto_rig.py (parts.json from the pose) and split_parts.py (vector parts + rig.json).

Backends (default `auto`: fal when FAL_KEY is set, else web)
  web      FREE. Writes <name>_<pose>_WEB_PROMPT.md: which files to upload, the prompt to paste into a
           chat app with image generation (free daily quota), and where to save the result. The agent
           hands it to the user, waits, then runs --finish.
  fal      PAID API KEY. fal.ai queue API, model fal-ai/qwen-image-edit-2511/lora. Needs FAL_KEY. Paid per megapixel
           (about $0.035/MP at the time of writing, so ~$0.04 per 1024x1024 view): tell the user first.
  comfyui  your own ComfyUI (local GPU). Export your Qwen-Image-Edit workflow with "Save (API)" and put
           the placeholders "{{IMAGE_1}}", "{{IMAGE_2}}", "{{IMAGE_3}}" (LoadImage "image" inputs),
           "{{PROMPT}}" (prompt text) and "{{SEED}}" in it. The first SaveImage output is taken.
  manual   same as web (kept as an alias).
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import random
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pose_guide import draw_mannequin, parse_size  # noqa: E402
from remove_bg import checkerboard_preview, load_bgra, parse_crop, remove_bg  # noqa: E402

FAL_MODEL = "fal-ai/qwen-image-edit-2511/lora"
ANYPOSE = [  # Apache-2.0, https://huggingface.co/lilylilith/AnyPose (base + helper, 0.7 each per the card)
    {"path": "https://huggingface.co/lilylilith/AnyPose/resolve/main/2511-AnyPose-base-000006250.safetensors", "scale": 0.7},
    {"path": "https://huggingface.co/lilylilith/AnyPose/resolve/main/2511-AnyPose-helper-00006000.safetensors", "scale": 0.7},
]

POSE_TEXT = {
    "t": "a symmetrical T-pose: both arms stretched straight out to the sides at shoulder height, horizontal, "
    "palms facing down, fingers together; legs straight, feet a little apart, toes forward",
    "a": "a symmetrical A-pose: both arms straight, angled about 45 degrees down and away from the body so there "
    "is a clear gap between the arms and the torso, palms facing the thighs, fingers together; legs straight, "
    "feet a little apart, toes forward",
}
KEEP = (
    "Keep the character's exact identity: face, eyes, hairstyle, head-to-body proportions, outfit, colours, "
    "accessories, line art and drawing style. Do not add, remove or redesign anything. Hands empty (put held "
    "items away). Full body from the top of the head to the feet, centred, same size as the mannequin. "
    "Plain flat pure white background, no shadow, no floor, no text."
)


def prompts(pose: str, back: str | None, style: str | None, extra: str | None) -> dict:
    st = f" Art style: {style}." if style else ""
    ex = f" {extra}" if extra else ""
    front = (
        f"Make the character in image 1 do the exact same pose as the mannequin in image 2: {POSE_TEXT[pose]}. "
        f"Facing the camera, front view, neutral friendly expression. {KEEP}{st}{ex}"
    )
    out = {"front": front}
    if back is not None:
        details = f" Show the details on the back clearly: {back}." if back else ""
        out["back"] = (
            "Turn the character in image 1 around so we see them from directly behind, in the exact same pose as "
            f"the mannequin in image 2 (seen from the back): {POSE_TEXT[pose]}. Same size, proportions and position "
            f"on the canvas as image 1. Image 3 shows the original character: use it for the back of the hair, the "
            f"clothes and the accessories.{details} No face visible. {KEEP.replace('face, eyes, ', '')}{st}{ex}"
        )
    return out


# ---------------------------------------------------------------- helpers

def fit_on_canvas(bgra: np.ndarray, size: tuple[int, int], fill: int = 255) -> np.ndarray:
    """Letterbox the source into the guide's canvas on white, so both input images share one size."""
    w, h = size
    sh, sw = bgra.shape[:2]
    k = min(w * 0.9 / sw, h * 0.9 / sh)
    img = cv2.resize(bgra, (max(1, int(sw * k)), max(1, int(sh * k))), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LANCZOS4)
    canvas = np.full((h, w, 3), fill, np.uint8)
    y, x = (h - img.shape[0]) // 2, (w - img.shape[1]) // 2
    a = img[..., 3:4].astype(np.float32) / 255.0 if img.shape[2] == 4 else 1.0
    roi = canvas[y : y + img.shape[0], x : x + img.shape[1]].astype(np.float32)
    canvas[y : y + img.shape[0], x : x + img.shape[1]] = (img[..., :3] * a + roi * (1 - a)).astype(np.uint8)
    return canvas


def png_bytes(img: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", img)
    if not ok:
        raise SystemExit("could not encode PNG")
    return buf.tobytes()


def data_uri(img: np.ndarray) -> str:
    return "data:image/png;base64," + base64.b64encode(png_bytes(img)).decode()


def http_json(url: str, payload: dict | None = None, headers: dict | None = None, method: str | None = None, timeout: int = 120) -> dict:
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, method=method or ("POST" if data else "GET"))
    req.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        raise SystemExit(f"HTTP {e.code} from {url}: {e.read().decode(errors='replace')[:600]}")


def fetch_image(url: str) -> np.ndarray:
    if url.startswith("data:"):
        raw = base64.b64decode(url.split(",", 1)[1])
    else:
        with urllib.request.urlopen(url, timeout=120) as r:
            raw = r.read()
    img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise SystemExit(f"result is not an image: {url[:80]}")
    return img


# ---------------------------------------------------------------- backends

def run_fal(images: list[np.ndarray], prompt: str, size: tuple[int, int], seed: int, loras: list[dict], steps: int) -> np.ndarray:
    key = os.environ.get("FAL_KEY")
    if not key:
        raise SystemExit("FAL_KEY is not set (https://fal.ai/dashboard/keys), or use --backend comfyui / manual")
    hdr = {"Authorization": f"Key {key}"}
    payload = {
        "prompt": prompt,
        "image_urls": [data_uri(i) for i in images],
        "image_size": {"width": size[0], "height": size[1]},
        "num_inference_steps": steps,
        "seed": seed,
        "output_format": "png",
        "num_images": 1,
        "loras": loras,
    }
    sub = http_json(f"https://queue.fal.run/{FAL_MODEL}", payload, hdr)
    status_url = sub.get("status_url") or f"https://queue.fal.run/{FAL_MODEL}/requests/{sub['request_id']}/status"
    resp_url = sub.get("response_url") or f"https://queue.fal.run/{FAL_MODEL}/requests/{sub['request_id']}"
    t0 = time.time()
    while True:
        st = http_json(status_url, headers=hdr)
        if st.get("status") == "COMPLETED":
            break
        if time.time() - t0 > 600:
            raise SystemExit(f"fal request timed out: {sub.get('request_id')}")
        time.sleep(2)
    res = http_json(resp_url, headers=hdr)
    return fetch_image(res["images"][0]["url"])


def _comfy_upload(base: str, img: np.ndarray, name: str) -> str:
    boundary = uuid.uuid4().hex
    body = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{name}\"\r\n"
        "Content-Type: image/png\r\n\r\n"
    ).encode() + png_bytes(img) + f"\r\n--{boundary}\r\nContent-Disposition: form-data; name=\"overwrite\"\r\n\r\ntrue\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request(f"{base}/upload/image", data=body, method="POST")
    req.add_header("Content-Type", f"multipart/form-data; boundary={boundary}")
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())["name"]


def run_comfy(images: list[np.ndarray], prompt: str, seed: int, workflow: Path, base: str) -> np.ndarray:
    names = [_comfy_upload(base, img, f"repose_{uuid.uuid4().hex[:8]}_{i + 1}.png") for i, img in enumerate(images)]
    wf = json.loads(workflow.read_text(encoding="utf-8"))
    subs = {f"{{{{IMAGE_{i + 1}}}}}": n for i, n in enumerate(names)}
    subs["{{PROMPT}}"] = prompt
    used_images = 0
    for node in wf.values():
        for k, v in list(node.get("inputs", {}).items()):
            if v == "{{SEED}}":
                node["inputs"][k] = seed
            elif isinstance(v, str) and v in subs:
                node["inputs"][k] = subs[v]
                used_images += v.startswith("{{IMAGE_")
            elif isinstance(v, str) and "{{PROMPT}}" in v:
                node["inputs"][k] = v.replace("{{PROMPT}}", prompt)
    if used_images < len(images):
        print(f"warning: workflow has {used_images} {{{{IMAGE_n}}}} placeholders for {len(images)} images", file=sys.stderr)
    pid = http_json(f"{base}/prompt", {"prompt": wf, "client_id": uuid.uuid4().hex})["prompt_id"]
    t0 = time.time()
    while True:
        hist = http_json(f"{base}/history/{pid}")
        if pid in hist:
            for out in hist[pid].get("outputs", {}).values():
                for im in out.get("images", []):
                    if im.get("type") == "output":
                        q = urllib.parse.urlencode({"filename": im["filename"], "subfolder": im.get("subfolder", ""), "type": "output"})
                        return fetch_image(f"{base}/view?{q}")
            raise SystemExit(f"ComfyUI finished without an output image: {json.dumps(hist[pid].get('status'))[:400]}")
        if time.time() - t0 > 1800:
            raise SystemExit(f"ComfyUI prompt timed out: {pid}")
        time.sleep(2)


# ---------------------------------------------------------------- main

def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("image", help="the character in any pose (PNG/JPG; a cut-out works best)")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--name", help="output base name (default: image file name)")
    ap.add_argument("--pose", choices=["a", "t"], default="a", help="a = A-pose (default, fewer shoulder artefacts), t = T-pose")
    ap.add_argument("--heads", type=float, default=3.0, help="character height in head heights (chibi 2-3, adult 7-8)")
    ap.add_argument("--back", nargs="?", const="", help="also make a back view; optional text naming back details (\"backpack, tail\")")
    ap.add_argument("--style", help="short art-style note added to the prompt (\"flat cel-shaded chibi, thick brown outline\")")
    ap.add_argument("--extra", help="extra prompt text, e.g. what hidden parts look like (\"white sneakers\")")
    ap.add_argument("--size", default="1024x1024", help="output WxH")
    ap.add_argument("--backend", choices=["auto", "web", "fal", "comfyui", "manual"], default="auto",
                    help="auto = fal if FAL_KEY is set (PAID), else web (FREE, the user generates in a chat app)")
    ap.add_argument("--finish", action="store_true", help="cut out the results the user saved (<name>_<pose>_front.png / _back.png)")
    ap.add_argument("--workflow", help="ComfyUI API-format workflow JSON with placeholders (see top)")
    ap.add_argument("--comfy-url", default="http://127.0.0.1:8188")
    ap.add_argument("--no-lora", action="store_true", help="fal: plain Qwen-Image-Edit-2511, no AnyPose LoRA")
    ap.add_argument("--steps", type=int, default=28)
    ap.add_argument("--seed", type=int, help="fixed seed (default random, printed)")
    ap.add_argument("--crop", help="x,y,w,h of the character in the source (one cell of a sheet)")
    ap.add_argument("--bg", choices=["auto", "ai", "none"], default="auto", help="background removal for the results")
    a = ap.parse_args()

    src_path = Path(a.image)
    name = a.name or src_path.stem
    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    size = parse_size(a.size)
    seed = a.seed if a.seed is not None else random.randint(0, 2**31 - 1)

    src = load_bgra(src_path, parse_crop(a.crop))
    if a.bg != "none" and (src[..., 3] < 250).mean() < 0.01:  # opaque: cut it out first so the model sees only the character
        src, _ = remove_bg(src, a.bg)
    char = fit_on_canvas(src, size)
    cv2.imwrite(str(out / f"{name}_input.png"), char)

    views = ["front"] + (["back"] if a.back is not None else [])
    guides, metas = {}, {}
    for v in views:
        g, meta = draw_mannequin(a.pose, a.heads, size, v)
        guides[v], metas[v] = g, meta
        cv2.imwrite(str(out / f"guide_{a.pose}_{v}.png"), g)
        (out / f"guide_{a.pose}_{v}.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    texts = prompts(a.pose, a.back, a.style, a.extra)
    (out / f"{name}_{a.pose}_prompts.json").write_text(json.dumps({"seed": seed, "inputs": {
        "front": [f"{name}_input.png", f"guide_{a.pose}_front.png"],
        "back": [f"{name}_{a.pose}_front.png", f"guide_{a.pose}_back.png", f"{name}_input.png"],
    }, **texts}, indent=2), encoding="utf-8")

    backend = a.backend
    if backend == "auto":
        backend = "fal" if os.environ.get("FAL_KEY") else "web"
    if backend == "manual":
        backend = "web"

    if a.finish:
        results = {}
        for v in views:
            f = next((out / f"{name}_{a.pose}_{v}{ext}" for ext in (".png", ".jpg", ".jpeg", ".webp") if (out / f"{name}_{a.pose}_{v}{ext}").exists()), None)
            if f is None:
                raise SystemExit(f"missing {name}_{a.pose}_{v}.png in {out}: save the chat app's result there first")
            results[v] = cv2.imread(str(f), cv2.IMREAD_COLOR)
        write_results(results, out, name, a, {"backend": "web (finish)", "pose": a.pose, "heads": a.heads, "views": {}})
        return
    if backend == "web":
        how = web_instructions(name, a.pose, out, texts, a.back is not None)
        (out / f"{name}_{a.pose}_WEB_PROMPT.md").write_text(how, encoding="utf-8")
        print(json.dumps({"backend": "web", "paid": False, "out_dir": str(out), "instructions": f"{name}_{a.pose}_WEB_PROMPT.md",
                          "note": "FAL_KEY not set: free mode. Give the user the instructions file (upload list + prompt), "
                                  f"wait until they saved {name}_{a.pose}_front.png" + (" and _back.png" if a.back is not None else "")
                                  + " in the out dir, then rerun with --finish."}))
        return
    if a.backend == "comfyui" and not a.workflow:
        raise SystemExit("--backend comfyui needs --workflow <api.json>")

    def edit(images, prompt, loras):
        if backend == "fal":
            return run_fal(images, prompt, size, seed, loras, a.steps)
        return run_comfy(images, prompt, seed, Path(a.workflow), a.comfy_url.rstrip("/"))

    report = {"backend": backend, "paid": backend == "fal", "pose": a.pose, "heads": a.heads, "seed": seed, "views": {}}
    t0 = time.time()
    front = edit([char, guides["front"]], texts["front"], [] if a.no_lora else ANYPOSE)
    results = {"front": front}
    if "back" in views:
        # the back is a turn-around of the new front, not a pose transfer: plain edit, no AnyPose
        results["back"] = edit([front, guides["back"], char], texts["back"], [])
    report["seconds"] = round(time.time() - t0, 1)
    write_results(results, out, name, a, report)


def write_results(results: dict, out: Path, name: str, a, report: dict) -> None:
    for v, img in results.items():
        base = f"{name}_{a.pose}_{v}"
        if not (out / f"{base}.png").exists() or report.get("backend") != "web (finish)":
            cv2.imwrite(str(out / f"{base}.png"), img)
        cut, info = remove_bg(cv2.cvtColor(img, cv2.COLOR_BGR2BGRA), a.bg)
        cv2.imwrite(str(out / f"{base}_nobg.png"), cut)
        cv2.imwrite(str(out / f"{base}_preview.png"), checkerboard_preview(cut))
        report["views"][v] = {"image": f"{base}.png", "cutout": f"{base}_nobg.png", "guide": f"guide_{a.pose}_{v}.json", "background": info}
    (out / f"{name}_{a.pose}_repose.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report))


WEB_PREFIX = (
    "Create one new image (square, 1:1). {images} The gray mannequin is ONLY a pose reference: do not draw "
    "the mannequin, its gray colour, its outline or its face marks. "
)


def web_instructions(name: str, pose: str, out: Path, texts: dict, back: bool) -> str:
    pose_name = "A-pose" if pose == "a" else "T-pose"
    front_imgs = "Image 1 is my character. Image 2 is a gray mannequin showing the target pose."
    p_front = WEB_PREFIX.format(images=front_imgs) + texts["front"]
    md = [
        f"# Re-pose `{name}` to an {pose_name} (free, in a chat app)",
        "",
        "No FAL_KEY is set, so this step runs for free in a chat app that generates images from uploaded pictures:",
        "ChatGPT (chatgpt.com), Gemini (gemini.google.com), Qwen Chat (chat.qwen.ai) or another one. Free plans have",
        "a daily image limit. Only upload characters you own or may use.",
        "",
        f"Files are in `{out}`.",
        "",
        "## 1. Front view",
        "",
        f"1. Open a new chat and upload, in this order: `{name}_input.png` (image 1), `guide_{pose}_front.png` (image 2).",
        "2. Paste this prompt:",
        "",
        "```text",
        p_front,
        "```",
        "",
        "3. Check it: same face, hair, outfit, colours and accessories as the original, arms clearly apart from the body,",
        "   full body on a white background. If not, ask the chat to fix the detail (“keep the original shoes”) or regenerate.",
        f"4. Download the image and save it as `{out / f'{name}_{pose}_front.png'}`.",
    ]
    if back:
        back_imgs = ("Image 1 is the front view of my character. Image 2 is a gray mannequin seen from the back "
                     "showing the target pose. Image 3 is the original character.")
        p_back = WEB_PREFIX.format(images=back_imgs) + texts["back"]
        md += [
            "",
            "## 2. Back view",
            "",
            f"1. In a new chat, upload: `{name}_{pose}_front.png` (the image you just saved), `guide_{pose}_back.png`, `{name}_input.png`.",
            "2. Paste this prompt:",
            "",
            "```text",
            p_back,
            "```",
            "",
            f"3. Check the back details (backpack, tail, hair), then save it as `{out / f'{name}_{pose}_back.png'}`.",
        ]
    md += [
        "",
        f"## {'3' if back else '2'}. Tell the agent you are done",
        "",
        "The agent then runs `repose.py ... --finish` (cut-out) and `auto_rig.py` (rig).",
        "",
    ]
    return "\n".join(md)

if __name__ == "__main__":
    sys.exit(main())
