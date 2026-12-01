#!/usr/bin/env python3
"""Independently verify every clip in data/catalog.json.

Checks:
  - Schema integrity, unique IDs, valid fields, positive durations
  - YouTube clips: live oEmbed HTTP 200, embed page playable (not disabled),
    thumbnail HTTP 200, valid start/end bounds
  - Direct-audio clips: HTTPS URL, live HTTP 200/206 Range GET, audio bytes,
    and ffprobe confirmation of decodable audio + duration sanity check

Usage:
  python3 tools/verify_catalog.py [--catalog data/catalog.json] [--fast]
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) "
    "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"
)

VALID_PRACTICES = {
    "guided", "non-dual", "breath", "body-scan",
    "sleep-nsdr", "reset", "metta", "walking", "talk", "wonder",
}
VALID_GUIDANCE = {"guided", "lightly-guided", "contemplation", "talk"}


def http_get(url: str, headers: dict[str, str] | None = None, timeout: int = 12, read_bytes: int = 65536):
    req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = resp.read(read_bytes)
                return resp.status, resp.geturl(), dict(resp.headers.items()), data
        except urllib.error.HTTPError as err:
            if attempt or err.code not in (502, 503, 504):
                raise
        except (TimeoutError, ConnectionError, urllib.error.URLError):
            if attempt:
                raise
        time.sleep(1)


def ffprobe_duration(url: str, timeout: int = 15) -> float | None:
    cmd = [
        "ffprobe", "-v", "error",
        "-user_agent", UA,
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        url,
    ]
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        if res.returncode != 0:
            return None
        val = float(res.stdout.strip())
        return val if val > 0 else None
    except Exception:
        return None


def verify_youtube(clip: dict, fast: bool) -> list[str]:
    errs = []
    vid = clip.get("videoId")
    if not vid or len(vid) != 11:
        return [f"invalid videoId: {vid!r}"]

    oembed_url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json"
    try:
        status, _, _, body = http_get(oembed_url, timeout=10, read_bytes=16384)
        if status != 200:
            errs.append(f"oembed HTTP {status}")
        else:
            json.loads(body.decode("utf-8", errors="ignore"))
    except Exception as e:
        errs.append(f"oembed error: {e}")

    thumb = clip.get("thumbnail") or f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
    try:
        status, _, hdrs, data = http_get(thumb, timeout=10, read_bytes=4096)
        if status != 200 or len(data) < 500:
            errs.append(f"thumbnail bad ({status}, {len(data)}B)")
    except Exception as e:
        errs.append(f"thumbnail error: {e}")

    if not fast:
        embed_url = f"https://www.youtube-nocookie.com/embed/{vid}"
        try:
            status, _, _, body = http_get(embed_url, timeout=12, read_bytes=200000)
            html = body.decode("utf-8", errors="ignore")
            if status != 200:
                errs.append(f"embed HTTP {status}")
            elif "EMBEDDING_DISABLED" in html or '"status":"UNPLAYABLE"' in html or '"status":"ERROR"' in html:
                errs.append("embed page reports unplayable or embedding disabled")
        except Exception as e:
            errs.append(f"embed check error: {e}")

    return errs


def verify_audio(clip: dict, fast: bool) -> list[str]:
    errs = []
    url = clip.get("audioUrl") or ""
    if not url.startswith("https://"):
        return [f"audioUrl not https: {url!r}"]

    try:
        status, final_url, hdrs, data = http_get(
            url, headers={"Range": "bytes=0-65535"}, timeout=15, read_bytes=65536
        )
        if status not in (200, 206):
            errs.append(f"HTTP {status}")
        if not final_url.startswith("https://"):
            errs.append(f"redirected to non-HTTPS: {final_url}")
        ct = (hdrs.get("Content-Type") or hdrs.get("content-type") or "").lower()
        if "text/html" in ct:
            errs.append(f"returned HTML instead of audio ({ct})")
        if len(data) < 256:
            errs.append(f"tiny audio response ({len(data)} bytes)")
    except Exception as e:
        return [f"HTTP audio fetch failed: {e}"]

    if not fast and not errs:
        dur = ffprobe_duration(url, timeout=18)
        if dur is None:
            errs.append("ffprobe failed to decode audio stream")
        else:
            src_dur = clip.get("sourceDurationSec") or clip.get("durationSec") or 0
            if src_dur and abs(dur - src_dur) > max(15, src_dur * 0.12):
                errs.append(f"duration mismatch: catalog={src_dur}s vs ffprobe={dur:.1f}s")
    return errs


def verify_clip(clip: dict, fast: bool) -> tuple[str, list[str]]:
    cid = clip.get("id", "<missing-id>")
    errs = []
    for k in ("id", "title", "speaker", "speakerId", "practice", "sourceType", "sourceName", "sourceUrl", "durationSec", "description"):
        if not clip.get(k):
            errs.append(f"missing {k}")
    if clip.get("practice") not in VALID_PRACTICES:
        errs.append(f"invalid practice: {clip.get('practice')!r}")
    if clip.get("guidanceLevel") not in VALID_GUIDANCE:
        errs.append(f"invalid guidanceLevel: {clip.get('guidanceLevel')!r}")
    dur = clip.get("durationSec") or 0
    src_dur = clip.get("sourceDurationSec") or dur
    start = clip.get("startSec") or 0
    end = clip.get("endSec")
    if dur < 45:
        errs.append(f"too short ({dur}s)")
    if start < 0:
        errs.append(f"negative startSec ({start})")
    if end is not None:
        if end <= start:
            errs.append(f"endSec ({end}) <= startSec ({start})")
        if src_dur and end > src_dur + 5:
            errs.append(f"endSec ({end}) > sourceDurationSec ({src_dur})")
        if abs((end - start) - dur) > 5:
            errs.append(f"durationSec ({dur}) != endSec-startSec ({end - start})")

    if errs:
        return cid, errs

    if clip["sourceType"] == "youtube":
        errs.extend(verify_youtube(clip, fast))
    elif clip["sourceType"] == "audio":
        errs.extend(verify_audio(clip, fast))
    else:
        errs.append(f"unknown sourceType: {clip['sourceType']!r}")
    return cid, errs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--catalog", default="data/catalog.json")
    ap.add_argument("--fast", action="store_true", help="skip ffprobe and YouTube embed HTML check")
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args()

    path = Path(args.catalog)
    raw = json.loads(path.read_text())
    clips = raw["clips"] if isinstance(raw, dict) else raw

    ids = [c.get("id") for c in clips]
    dups = {i for i in ids if ids.count(i) > 1}
    if dups:
        print(f"FAIL duplicate IDs: {sorted(dups)}", file=sys.stderr)
        sys.exit(1)

    failures = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = [ex.submit(verify_clip, c, args.fast) for c in clips]
        for fut in concurrent.futures.as_completed(futs):
            cid, errs = fut.result()
            if errs:
                failures.append((cid, errs))
                print(f"FAIL {cid}: {'; '.join(errs)}")
            else:
                print(f"ok   {cid}")

    yt_n = sum(1 for c in clips if c.get("sourceType") == "youtube")
    au_n = sum(1 for c in clips if c.get("sourceType") == "audio")
    print(f"\nVerified {len(clips)} clips ({au_n} direct audio, {yt_n} YouTube): {len(clips) - len(failures)} passed, {len(failures)} failed.")
    if failures:
        sys.exit(1)


if __name__ == "__main__":
    main()
