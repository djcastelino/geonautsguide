#!/usr/bin/env python3
"""
Pick the next queued Geonauts 60-Second Earth Short for n8n publishing.
Stages video.mp4 into /data/automation-hub/public-media/reels/geonauts-60sec/
so reels-media-server serves it over HTTPS for Instagram/Facebook/TikTok APIs,
and writes /tmp/geonauts-60sec-payload.json.
"""
import json
import os
import shutil
import sys

QUEUE_DIR = "/data/automation-hub/geonauts-60sec-queue"
PUBLIC_SUBDIR = "geonauts-60sec"
PUBLIC_DIR = f"/data/automation-hub/public-media/reels/{PUBLIC_SUBDIR}"
PUBLIC_BASE_URL = f"https://reels.192-227-172-231.sslip.io/{PUBLIC_SUBDIR}"
PAYLOAD_PATH = "/tmp/geonauts-60sec-payload.json"


def main():
    if not os.path.isdir(QUEUE_DIR):
        print(json.dumps({"empty": True}))
        return

    candidates = []
    for name in sorted(os.listdir(QUEUE_DIR)):
        folder = os.path.join(QUEUE_DIR, name)
        if not os.path.isdir(folder):
            continue
        vid = os.path.join(folder, "video.mp4")
        meta = os.path.join(folder, "metadata.json")
        if os.path.isfile(vid) and os.path.isfile(meta):
            candidates.append((name, folder, vid, meta))

    if not candidates:
        print(json.dumps({"empty": True}))
        return

    item_id, folder, vid_src, meta_path = candidates[0]
    with open(meta_path, "r", encoding="utf-8") as f:
        meta = json.load(f)

    os.makedirs(PUBLIC_DIR, exist_ok=True)
    pub_filename = f"{item_id}.mp4"
    pub_path = os.path.join(PUBLIC_DIR, pub_filename)
    shutil.copy2(vid_src, pub_path)
    os.chmod(pub_path, 0o644)

    video_url = f"{PUBLIC_BASE_URL}/{pub_filename}"
    yt = meta.get("youtube", {})
    fb = meta.get("facebook", {})
    ig = meta.get("instagram", {})
    tk = meta.get("tiktok", {})

    meta_caption = ig.get("caption") or fb.get("caption") or yt.get("description") or item_id
    payload = {
        "id": item_id,
        "title": yt.get("title", item_id),
        "caption": meta_caption,
        "tiktokCaption": tk.get("caption") or meta_caption,
        "videoLocalFile": pub_path,
        "videoUrlHttps": video_url,
    }
    with open(PAYLOAD_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)

    out = {
        "empty": False,
        "id": item_id,
        "title": meta.get("siteEntryTemplate", {}).get("title", item_id),
        "durationSec": meta.get("durationSec", 45),
        "exploreUrl": meta.get("exploreUrl", "https://www.geonautsguide.com"),
        "queueFolder": folder,
        "metadataPath": meta_path,
        "videoLocalFile": pub_path,
        "videoUrlHttps": video_url,
        "youtubeTitle": yt.get("title", item_id)[:100],
        "youtubeDescription": yt.get("description", meta_caption),
        "youtubeTags": ",".join(yt.get("tags", ["geography", "shorts", "geonautsguide"])),
        "caption": meta_caption,
        "pinnedComment": yt.get("pinnedComment", ""),
    }
    print(json.dumps(out))


if __name__ == "__main__":
    main()
