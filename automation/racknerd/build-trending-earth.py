#!/usr/bin/env python3
"""
Geonauts Guide — $0/day 100% Autopilot "Trending Earth" Video & SEO Engine

1. Pulls live Google Trends (US + GB) + Google News Geography/World/Science/Travel RSS.
2. Uses Gemini 2.5 Flash (existing gemini-config.json) as a strict Geography Editor
   to reject sports/gossip/stocks and pick ONLY a genuine 8+/10 geographic trend.
3. Fetches 100% FREE real HD videos / editorial photos from Wikimedia Commons (no API key).
4. Renders a 30fps Vox-style animated map + captions Short via render-motion-video.mjs.
5. Stages MP4 onto reels-media-server + outputs JSON package for n8n (YT/IG/FB/TikTok/Site).
"""
import datetime
import html
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

UA = "GeonautsGuideBot/1.0 (https://www.geonautsguide.com; contact@geonautsguide.com)"
GEMINI_CONFIG = "/data/automation-hub/shared-tools/sunday-gospel/gemini-config.json"
HISTORY_FILE = "/data/automation-hub/shared-tools/trending-earth-history.json"
REPO_DIR = "/data/automation-hub/geonautsguide-prod"
WORK_ROOT = "/data/automation-hub/geonauts-trending-work"
PUBLIC_SUBDIR = "geonauts-trending"
PUBLIC_DIR = f"/data/automation-hub/public-media/reels/{PUBLIC_SUBDIR}"
PUBLIC_BASE_URL = f"https://reels.192-227-172-231.sslip.io/{PUBLIC_SUBDIR}"
PAYLOAD_PATH = "/tmp/geonauts-trending-payload.json"

NOISE_RE = re.compile(
    r"\b(vs\.?|nfl|nba|nhl|mlb|mls|fifa|ncaa|ufc|transfer|lineups|box\s+score|playoff|"
    r"stock|shares|earnings|ipo|nasdaq|nyse|kardashian|bachelor|grammy|oscars\s+dress)\b",
    re.I,
)


def fetch_bytes(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def fetch_text(url, timeout=12):
    return fetch_bytes(url, timeout=timeout).decode("utf-8", errors="replace")


def fetch_google_trends(geo="US"):
    out = []
    try:
        xml_txt = fetch_text(f"https://trends.google.com/trending/rss?geo={geo}")
        root = ET.fromstring(xml_txt)
        ns = {"ht": "https://trends.google.com/trending/rss"}
        for item in root.findall("./channel/item")[:25]:
            title = html.unescape((item.findtext("title") or "").strip())
            traffic = (item.findtext("ht:approx_traffic", namespaces=ns) or "").strip()
            news = [
                html.unescape((nt.text or "").strip())
                for nt in item.findall(".//ht:news_item_title", namespaces=ns)
                if (nt.text or "").strip()
            ]
            ctx = " | ".join(news[:2])
            if title and not NOISE_RE.search(f"{title} {ctx}"):
                out.append({"source": f"GoogleTrends-{geo}", "title": title, "traffic": traffic, "context": ctx})
    except Exception:
        pass
    return out


def fetch_google_news(query, label, limit=14):
    out = []
    try:
        q = urllib.parse.quote_plus(query)
        xml_txt = fetch_text(f"https://news.google.com/rss/search?q={q}&hl=en-US&gl=US&ceid=US:en")
        root = ET.fromstring(xml_txt)
        for item in root.findall("./channel/item")[:limit]:
            title = html.unescape((item.findtext("title") or "").strip())
            if title and not NOISE_RE.search(title):
                out.append({"source": label, "title": title, "traffic": "", "context": ""})
    except Exception:
        pass
    return out


def load_history():
    try:
        if os.path.isfile(HISTORY_FILE):
            return json.load(open(HISTORY_FILE, "r", encoding="utf-8"))
    except Exception:
        pass
    return []


def load_existing_sitemap_paths():
    try:
        sm = fetch_text("https://www.geonautsguide.com/sitemap.xml", timeout=10)
        return re.findall(r"https://www\.geonautsguide\.com(/explore/(?:why-here|borders|through-time|landmarks|connections)/[^<]+/)", sm)
    except Exception:
        return []


def call_gemini(prompt):
    cfg = json.load(open(GEMINI_CONFIG, "r", encoding="utf-8"))
    api_key = cfg["apiKey"]
    models = [cfg.get("model", "gemini-2.5-flash"), "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"]
    seen = set()
    last_err = None
    for m in models:
        if not m or m in seen:
            continue
        seen.add(m)
        endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={api_key}"
        body = json.dumps({
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.35, "responseMimeType": "application/json"},
        }).encode("utf-8")
        req = urllib.request.Request(endpoint, data=body, headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                txt = data["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(txt)
        except Exception as e:
            last_err = e
    raise RuntimeError(f"Gemini call failed: {last_err}")


def search_wikimedia_media(queries, clips_dir):
    os.makedirs(clips_dir, exist_ok=True)
    saved = []
    seen_titles = set()
    first_thumb_url = ""

    # Pass 1: Try real free HD landscape/city photos (reliable, crisp 2K+, zero corrupt codecs)
    # and optionally short Wikimedia Commons videos (<18 MB)
    for q_idx, query in enumerate(queries[:4]):
        if len(saved) >= 3:
            break
        try:
            params = urllib.parse.urlencode({
                "action": "query",
                "format": "json",
                "generator": "search",
                "gsrnamespace": "6",
                "gsrsearch": f"{query} filetype:bitmap",
                "gsrlimit": "8",
                "prop": "imageinfo",
                "iiprop": "url|size|mime",
                "iiurlwidth": "1600",
            })
            data = json.loads(fetch_text(f"https://commons.wikimedia.org/w/api.php?{params}", timeout=15))
            pages = list((data.get("query", {}).get("pages", {}) or {}).values())
            for page in pages:
                title = page.get("title", "")
                if title in seen_titles or re.search(r"(map|flag|coat_of_arms|logo|icon|diagram|portrait|signature|stamp)", title, re.I):
                    continue
                infos = page.get("imageinfo") or []
                if not infos:
                    continue
                ii = infos[0]
                mime = ii.get("mime", "")
                w = int(ii.get("width") or 0)
                h = int(ii.get("height") or 0)
                if mime not in ("image/jpeg", "image/png") or w < 900 or h < 600:
                    continue
                dl_url = ii.get("thumburl") or ii.get("url")
                if not dl_url:
                    continue
                ext = ".png" if mime == "image/png" else ".jpg"
                out_file = os.path.join(clips_dir, f"{len(saved) + 1}_wiki{ext}")
                raw = fetch_bytes(dl_url, timeout=20)
                if len(raw) < 40000:
                    continue
                with open(out_file, "wb") as f:
                    f.write(raw)
                seen_titles.add(title)
                saved.append(out_file)
                if not first_thumb_url:
                    first_thumb_url = dl_url
                break
        except Exception:
            continue

    return saved, first_thumb_url


def slugify(s):
    s = re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")
    return s[:64] or "trending-earth"


def main():
    today_iso = datetime.date.today().isoformat()
    history = load_history()
    recent_slugs = [h.get("slug", "") for h in history[-60:]]
    recent_places = [h.get("place", "") for h in history[-30:]]

    trends = []
    trends.extend(fetch_google_trends("US"))
    trends.extend(fetch_google_trends("GB"))
    trends.extend(fetch_google_news('(volcano OR earthquake OR strait OR canal OR border OR island OR glacier OR drought) when:2d', "WorldGeoNews", 14))
    trends.extend(fetch_google_news('(UNESCO OR "ancient city" OR archaeology OR "historic city" OR "world heritage") when:3d', "HeritageNews", 12))

    if not trends:
        print(json.dumps({"skip": True, "reason": "No trend feeds returned"}))
        return

    candidates_text = "\n".join(
        f"- [{t['source']}] {t['title']}" + (f" ({t['traffic']})" if t["traffic"] else "") + (f" — {t['context']}" if t["context"] else "")
        for t in trends[:42]
    )

    prompt = f"""You are the Managing Editor of GeonautsGuide.com (a Vox / National Geographic style world geography & history platform).
Today is {today_iso}.

Here are today's live trending topics & world news headlines:
{candidates_text}

Recently covered places to AVOID repeating: {json.dumps(recent_places)}

TASK:
1. STRICTLY REJECT sports scores/transfers, celebrity gossip, stock/corporate earnings, pure partisan politics, and crime blotter items.
2. Pick the SINGLE BEST topic that has a fascinating **real-world geography, border, natural phenomenon, trade-route, or historic place** angle (a trending place, event, or historical/notable figure deeply tied to a specific place).
3. Score its geographic curiosity from 1 to 10. If NOTHING scores >= 8, return {{"skip": true, "reason": "No strong geography trend today"}}.
4. Otherwise return ONLY valid JSON matching this exact schema (keep every narration sentence crisp, engaging, Vox-style, 16-24 words per beat, ~45 seconds total):

{{
  "skip": false,
  "geographyScore": 9,
  "place": "Short Place Name (e.g. Strait of Hormuz or Mexico City)",
  "slug": "kebab-case-slug-without-date",
  "title": "Punchy Editorial Headline (max 64 chars)",
  "youtubeTitle": "Curiosity-gap YouTube Shorts Title under 82 chars 🌍 #shorts",
  "region": "Continent or Region (e.g. Middle East, Latin America, Europe)",
  "countries": ["Primary Country or Side A", "Secondary Country or Context B"],
  "lat": 19.4326,
  "lng": -99.1332,
  "whyTrending": "1-2 clear sentences explaining why this place/event is in the news right now.",
  "summary": "SEO meta description under 155 characters.",
  "youtubeHook": "1 punchy sentence for the YouTube description.",
  "wikimediaQueries": [
    "Aerial landscape photography query for this exact place",
    "Iconic landmark or street view query for this exact place",
    "Wide scenic horizon or geographic feature query for this exact place"
  ],
  "facts": [
    {{"heading": "Short Fact Title 1", "text": "2-sentence geographic explanation."}},
    {{"heading": "Short Fact Title 2", "text": "2-sentence historical or natural explanation."}},
    {{"heading": "Short Fact Title 3", "text": "2-sentence global impact explanation."}}
  ],
  "beats": [
    {{
      "kind": "map-zoom",
      "kicker": "TRENDING EARTH · IN THE NEWS",
      "bigTitle": "Short Punchy 3-5 Word Headline",
      "subTitle": "Location · Country",
      "narration": "Hook opening sentence tying today's headline directly to this exact spot on the map."
    }},
    {{
      "kind": "fact-card",
      "kicker": "THE GEOGRAPHY FACTOR",
      "bigStat": "Key Number or Year (e.g. 21 or 1914)",
      "statLabel": "SHORT 2-3 WORD UNIT",
      "cardHeading": "Crisp 8-12 word geographic insight",
      "cardTag": "REGION · KEY FEATURE",
      "narration": "Explain the core physical or political geography that makes this spot extraordinary."
    }},
    {{
      "kind": "split-divide",
      "kicker": "WHY IT MATTERS NOW",
      "bigTitle": "Short 4-5 Word Contrast",
      "leftTitle": "SIDE A (MAX 14 CHARS)",
      "leftSub": "SHORT DETAIL A",
      "rightTitle": "SIDE B (MAX 14 CHARS)",
      "rightSub": "SHORT DETAIL B",
      "centerTag": "KEY LINK (MAX 18)",
      "calloutText": "ONE-LINE TAKEAWAY IN CAPS (MAX 38 CHARS)",
      "narration": "Explain how two forces, places, or historical eras collide right here."
    }},
    {{
      "kind": "timeline-photo",
      "kicker": "THE BIGGER PICTURE",
      "bigTitle": "Short Place Name",
      "milestones": ["01 · Milestone One", "02 · Milestone Two", "03 · Today's Headline"],
      "narration": "Connect the deep history or natural science to why the world is watching today."
    }},
    {{
      "kind": "outro",
      "kicker": "TRENDING EARTH · 3D ATLAS",
      "bigTitle": "Spin It Yourself",
      "subTitle": "FREE · NO LOGIN · 3D EARTH",
      "narration": "Read the full breakdown and spin this spot on our free 3D globe at GeonautsGuide.com."
    }}
  ]
}}"""

    plan = call_gemini(prompt)
    if plan.get("skip") or int(plan.get("geographyScore", 0)) < 8:
        print(json.dumps({"skip": True, "reason": plan.get("reason", "Score below 8")}))
        return

    base_slug = slugify(plan.get("slug") or plan.get("place") or plan.get("title"))
    if base_slug in recent_slugs:
        base_slug = f"{base_slug}-{today_iso}"

    work_dir = os.path.join(WORK_ROOT, base_slug)
    clips_dir = os.path.join(work_dir, "clips")
    if os.path.isdir(work_dir):
        shutil.rmtree(work_dir)
    os.makedirs(clips_dir, exist_ok=True)

    # Fetch 100% free real high-res imagery from Wikimedia Commons
    queries = plan.get("wikimediaQueries") or [plan.get("place", ""), f"{plan.get('place', '')} landscape", plan.get("region", "")]
    saved_clips, wiki_thumb = search_wikimedia_media(queries, clips_dir)

    # Check if an existing sitemap page matches this place for internal SEO cross-linking
    matched_url = ""
    place_slug = slugify(plan.get("place", ""))
    for p in load_existing_sitemap_paths():
        if place_slug and f"/{place_slug}/" in p:
            matched_url = p
            break

    story_json_path = os.path.join(work_dir, "story.json")
    story_payload = {
        "series": "trending",
        "slug": base_slug,
        "workDir": work_dir,
        "title": plan.get("place") or plan.get("title"),
        "fullTitle": plan.get("title"),
        "eyebrow": f"TRENDING EARTH · {plan.get('region', 'WORLD NEWS').upper()}",
        "lat": float(plan.get("lat", 0)),
        "lng": float(plan.get("lng", 0)),
        "countries": plan.get("countries") or [plan.get("place", "Earth"), "World"],
        "weirdFact": plan.get("summary", ""),
        "imageDataUri": "",
        "beats": plan["beats"],
    }
    with open(story_json_path, "w", encoding="utf-8") as f:
        json.dump(story_payload, f, indent=2)

    # Render 30fps Vox motion-graphics video right inside n8n-automation-hub
    render_cmd = ["node", os.path.join(REPO_DIR, "scripts", "render-motion-video.mjs"), "custom", story_json_path, "vertical"]
    proc = subprocess.run(render_cmd, capture_output=True, text=True, timeout=420)
    if proc.returncode != 0:
        raise RuntimeError(f"Renderer failed: {proc.stderr[-600:] or proc.stdout[-600:]}")

    rendered_mp4 = os.path.join(work_dir, "motion-vertical-9x16.mp4")
    if not os.path.isfile(rendered_mp4):
        raise RuntimeError("Rendered MP4 missing")

    # Probe exact duration
    dur_out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", rendered_mp4],
        text=True,
    ).strip()
    duration_sec = max(15, int(round(float(dur_out or 45))))

    os.makedirs(PUBLIC_DIR, exist_ok=True)
    pub_filename = f"{base_slug}.mp4"
    pub_path = os.path.join(PUBLIC_DIR, pub_filename)
    shutil.copy2(rendered_mp4, pub_path)
    os.chmod(pub_path, 0o644)

    video_url = f"{PUBLIC_BASE_URL}/{pub_filename}"
    explore_url = f"https://www.geonautsguide.com/explore/trending/{base_slug}/"
    yt_title = (plan.get("youtubeTitle") or f"{plan.get('title')} 🌍 #shorts")[:98]
    yt_desc = "\n".join([
        f"{plan.get('title')} 🌍",
        "",
        plan.get("youtubeHook") or plan.get("whyTrending", ""),
        "",
        "Read the full map breakdown & spin this exact spot on our free 3D Earth:",
        f"👉 {explore_url}",
        "",
        "#geography #worldnews #maps #history #geonautsguide #shorts",
    ])
    social_caption = f"{plan.get('title')} 🌍 {plan.get('whyTrending', '')} Explore it free on our 3D globe at GeonautsGuide.com! #geography #maps #worldnews #geonautsguide"

    with open(PAYLOAD_PATH, "w", encoding="utf-8") as f:
        json.dump({
            "id": f"trending-{base_slug}",
            "title": yt_title,
            "caption": social_caption,
            "tiktokCaption": social_caption,
            "videoLocalFile": pub_path,
            "videoUrlHttps": video_url,
        }, f, indent=2)

    meta_out_path = os.path.join(work_dir, "trending-meta.json")
    trending_entry = {
        "slug": base_slug,
        "place": plan.get("place", base_slug),
        "title": plan.get("title"),
        "region": plan.get("region", "World"),
        "countries": plan.get("countries", []),
        "lat": float(plan.get("lat", 0)),
        "lng": float(plan.get("lng", 0)),
        "date": today_iso,
        "whyTrending": plan.get("whyTrending", ""),
        "summary": plan.get("summary", ""),
        "facts": plan.get("facts", []),
        "matchedUrl": matched_url,
        "durationSec": duration_sec,
        "thumbnail": wiki_thumb or "",
        "youtubeId": "",
    }
    explainer_entry = {
        "id": f"trending-{base_slug}",
        "series": "trending",
        "slug": base_slug,
        "title": plan.get("title"),
        "eyebrow": f"TRENDING EARTH · {plan.get('region', 'WORLD NEWS').upper()}",
        "durationSec": duration_sec,
        "youtubeId": "",
        "thumbnail": wiki_thumb or "",
        "description": plan.get("summary") or plan.get("whyTrending", ""),
        "uploadDate": today_iso,
        "ctaView": "watch",
        "ctaParam": base_slug,
    }
    with open(meta_out_path, "w", encoding="utf-8") as f:
        json.dump({
            "trendingEntry": trending_entry,
            "explainerEntry": explainer_entry,
            "geographyScore": plan.get("geographyScore", 8),
            "clipsCount": len(saved_clips),
        }, f, indent=2)

    print(json.dumps({
        "skip": False,
        "slug": base_slug,
        "place": plan.get("place"),
        "title": plan.get("title"),
        "geographyScore": plan.get("geographyScore", 8),
        "clipsCount": len(saved_clips),
        "durationSec": duration_sec,
        "exploreUrl": explore_url,
        "metaPath": meta_out_path,
        "videoLocalFile": pub_path,
        "videoUrlHttps": video_url,
        "youtubeTitle": yt_title,
        "youtubeDescription": yt_desc,
        "youtubeTags": f"geography,world news,maps,history,geonauts guide,shorts,{plan.get('place','').lower()}",
        "caption": social_caption,
    }))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(json.dumps({"skip": True, "error": str(e)}))
        sys.exit(1)
