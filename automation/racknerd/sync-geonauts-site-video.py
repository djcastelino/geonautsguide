#!/usr/bin/env python3
"""
After YouTube upload returns a videoId, commit the new video entry into
djcastelino/geonautsguide:src/data/explainerVideos.json via GitHub REST API
(auto-triggering Vercel deploy) and move the queue folder to archive.
"""
import base64
import datetime
import json
import os
import re
import shutil
import sys
import urllib.error
import urllib.request

REPO = "djcastelino/geonautsguide"
TARGET_PATH = "src/data/explainerVideos.json"
GIT_CONFIG = "/data/automation-hub/geonautsguide-prod/.git/config"
ARCHIVE_DIR = "/data/automation-hub/geonauts-60sec-published"


def read_github_token():
    env_tok = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if env_tok:
        return env_tok.strip()
    if os.path.isfile(GIT_CONFIG):
        text = open(GIT_CONFIG, "r", encoding="utf-8", errors="ignore").read()
        m = re.search(r"https://(?:[^:@/\s]+:)?([^@/\s]+)@github\.com/", text)
        if m:
            return m.group(1).strip()
    return ""


def gh_request(method, path, token, body=None):
    url = f"https://api.github.com/repos/{REPO}/{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "User-Agent": "geonautsguide-n8n-publisher",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main():
    if len(sys.argv) < 4:
        print(json.dumps({"status": "error", "error": "Usage: sync-geonauts-site-video.py <metadata.json> <youtubeId> <queueFolder>"}))
        sys.exit(1)

    meta_path, youtube_id, queue_folder = sys.argv[1], sys.argv[2].strip(), sys.argv[3]
    if not youtube_id or len(youtube_id) < 6:
        print(json.dumps({"status": "error", "error": f"Invalid youtubeId: {youtube_id}"}))
        sys.exit(1)

    with open(meta_path, "r", encoding="utf-8") as f:
        meta = json.load(f)

    entry = dict(meta.get("siteEntryTemplate", {}))
    entry["youtubeId"] = youtube_id
    entry["uploadDate"] = datetime.date.today().isoformat()

    token = read_github_token()
    if not token:
        print(json.dumps({"status": "error", "error": "No GitHub token found in env or git config"}))
        sys.exit(1)

    current = gh_request("GET", f"contents/{TARGET_PATH}?ref=main", token)
    existing = json.loads(base64.b64decode(current["content"]).decode("utf-8"))
    updated = [entry] + [x for x in existing if x.get("id") != entry.get("id")]
    new_b64 = base64.b64encode((json.dumps(updated, indent=2) + "\n").encode("utf-8")).decode("utf-8")

    commit_res = gh_request(
        "PUT",
        f"contents/{TARGET_PATH}",
        token,
        {
            "message": f"Publish 60-Second Earth Short: {entry.get('title', entry.get('id'))} ({youtube_id})",
            "content": new_b64,
            "sha": current["sha"],
            "branch": "main",
        },
    )

    os.makedirs(ARCHIVE_DIR, exist_ok=True)
    dest = os.path.join(ARCHIVE_DIR, os.path.basename(queue_folder.rstrip("/")))
    if os.path.isdir(queue_folder):
        if os.path.exists(dest):
            shutil.rmtree(dest)
        shutil.move(queue_folder, dest)

    print(
        json.dumps(
            {
                "status": "synced",
                "id": entry.get("id"),
                "youtubeId": youtube_id,
                "commitSha": commit_res.get("commit", {}).get("sha", "")[:8],
                "archivedTo": dest,
            }
        )
    )


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as e:
        print(json.dumps({"status": "error", "httpCode": e.code, "body": e.read().decode("utf-8", errors="ignore")[:400]}))
        sys.exit(1)
    except Exception as e:
        print(json.dumps({"status": "error", "error": str(e)}))
        sys.exit(1)
