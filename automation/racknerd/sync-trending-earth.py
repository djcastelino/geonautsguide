#!/usr/bin/env python3
"""
After YouTube returns the real youtubeId for a Trending Earth Short, commit BOTH:
  1. src/data/trendingEarth.json (builds /explore/trending/<slug>/ NewsArticle + VideoObject SEO page)
  2. src/data/explainerVideos.json (adds to homepage "60-Second Earth" + ?view=watch)
via GitHub Contents API (auto-triggering Vercel deploy), and log to trending-earth-history.json.
"""
import base64
import datetime
import json
import os
import re
import sys
import urllib.error
import urllib.request

REPO = "djcastelino/geonautsguide"
GIT_CONFIG = "/data/automation-hub/geonautsguide-prod/.git/config"
HISTORY_FILE = "/data/automation-hub/shared-tools/trending-earth-history.json"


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
            "User-Agent": "geonautsguide-trending-publisher",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def upsert_github_json_array(token, repo_path, new_entry, dedupe_key, commit_msg):
    current = gh_request("GET", f"contents/{repo_path}?ref=main", token)
    existing = json.loads(base64.b64decode(current["content"]).decode("utf-8"))
    updated = [new_entry] + [x for x in existing if x.get(dedupe_key) != new_entry.get(dedupe_key)]
    new_b64 = base64.b64encode((json.dumps(updated, indent=2) + "\n").encode("utf-8")).decode("utf-8")
    res = gh_request(
        "PUT",
        f"contents/{repo_path}",
        token,
        {"message": commit_msg, "content": new_b64, "sha": current["sha"], "branch": "main"},
    )
    return res.get("commit", {}).get("sha", "")[:8]


def main():
    if len(sys.argv) < 3:
        print(json.dumps({"status": "error", "error": "Usage: sync-trending-earth.py <trending-meta.json> <youtubeId>"}))
        sys.exit(1)

    meta_path, youtube_id = sys.argv[1], sys.argv[2].strip()
    if not youtube_id or len(youtube_id) < 6:
        print(json.dumps({"status": "error", "error": f"Invalid youtubeId: {youtube_id}"}))
        sys.exit(1)

    meta = json.load(open(meta_path, "r", encoding="utf-8"))
    yt_thumb = f"https://i.ytimg.com/vi/{youtube_id}/hqdefault.jpg"
    today = datetime.date.today().isoformat()

    t_entry = dict(meta["trendingEntry"])
    t_entry["youtubeId"] = youtube_id
    t_entry["date"] = today
    if not t_entry.get("thumbnail"):
        t_entry["thumbnail"] = yt_thumb

    e_entry = dict(meta["explainerEntry"])
    e_entry["youtubeId"] = youtube_id
    e_entry["uploadDate"] = today
    if not e_entry.get("thumbnail"):
        e_entry["thumbnail"] = yt_thumb

    token = read_github_token()
    if not token:
        print(json.dumps({"status": "error", "error": "Missing GitHub token"}))
        sys.exit(1)

    sha1 = upsert_github_json_array(
        token,
        "src/data/trendingEarth.json",
        t_entry,
        "slug",
        f"Trending Earth SEO page: {t_entry['title']} ({youtube_id})",
    )
    sha2 = upsert_github_json_array(
        token,
        "src/data/explainerVideos.json",
        e_entry,
        "id",
        f"Add Trending Earth Short to 60-Second Earth: {e_entry['title']} ({youtube_id})",
    )

    history = []
    if os.path.isfile(HISTORY_FILE):
        try:
            history = json.load(open(HISTORY_FILE, "r", encoding="utf-8"))
        except Exception:
            history = []
    history.append({"date": today, "slug": t_entry["slug"], "place": t_entry.get("place", ""), "youtubeId": youtube_id})
    with open(HISTORY_FILE, "w", encoding="utf-8") as f:
        json.dump(history[-120:], f, indent=2)

    print(json.dumps({
        "status": "synced",
        "slug": t_entry["slug"],
        "youtubeId": youtube_id,
        "trendingUrl": f"https://www.geonautsguide.com/explore/trending/{t_entry['slug']}/",
        "commits": [sha1, sha2],
    }))


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as e:
        print(json.dumps({"status": "error", "httpCode": e.code, "body": e.read().decode("utf-8", errors="ignore")[:400]}))
        sys.exit(1)
    except Exception as e:
        print(json.dumps({"status": "error", "error": str(e)}))
        sys.exit(1)
