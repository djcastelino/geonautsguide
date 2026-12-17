#!/usr/bin/env python3
"""
Geonauts Guide — Evergreen Pinterest Autopilot (Daily 1000x1500 Vertical JPEG Pin Factory)

Runs daily inside the RackNerd n8n-automation-hub container (uses built-in Chromium + Python 3, $0 cost).
Generates 3 magazine-grade 2:3 vertical (1000x1500) JPEG Pin posters per day:
  1. Hometown Earth Twins mind-blowing latitude pair (evergreen viral)
  2. Weird Borders oddity OR latest Trending Earth breaking map story
  3. Where in the World? daily real-world photo mystery

Writes images + rolling RSS 2.0 feed to /data/automation-hub/public-media/reels/pinterest/
Served on claimed domain via Vercel rewrite:
  Feed:   https://www.geonautsguide.com/pinterest-daily.xml
  Images: https://www.geonautsguide.com/pinterest-media/<filename>.jpg
"""
import base64
import datetime
import email.utils
import html
import json
import os
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

REPO_DIR = Path(os.environ.get("GEONAUTS_REPO", "/data/automation-hub/geonautsguide-prod"))
OUT_DIR = Path(os.environ.get("PINTEREST_OUT_DIR", "/data/automation-hub/public-media/reels/pinterest"))
STATE_FILE = Path(os.environ.get("PINTEREST_STATE_FILE", "/data/automation-hub/shared-tools/pinterest-pins-state.json"))

SITE = "https://www.geonautsguide.com"
MEDIA_BASE = f"{SITE}/pinterest-media"
FEED_URL = f"{SITE}/pinterest-daily.xml"

# High-curiosity verified latitude / Earth Twin pairs for evergreen viral Pinterest Pins
EARTH_TWIN_PAIRS = [
    {
        "slug": "rome-vs-nyc",
        "city": "New York City",
        "kicker": "MIND-BLOWING MAP FACT · EARTH TWINS",
        "headline": "Wait… Rome Is Further NORTH Than New York City?!",
        "statBig": "41.9° N vs 40.7° N",
        "leftTitle": "NEW YORK CITY",
        "leftSub": "40.71° N · Snowy Winters",
        "rightTitle": "ROME & MADRID",
        "rightSub": "41.90° N · Mediterranean Sun",
        "fact": "New York shares sunny Madrid & Naples' exact latitude — while Rome actually sits further north, aligned with Chicago!",
        "image": "/images/landmarks/colosseum.webp",
        "latA": 40.71, "lngA": -74.01, "latB": 41.90, "lngB": 12.50,
    },
    {
        "slug": "venice-vs-montreal",
        "city": "Montreal",
        "kicker": "LATITUDE SHOCK · EARTH TWINS",
        "headline": "Venice Sits at the EXACT Same Latitude as Snowy Montreal",
        "statBig": "45.4° N PARALLEL",
        "leftTitle": "MONTREAL, CANADA",
        "leftSub": "45.50° N · Deep Winter Snow",
        "rightTitle": "VENICE, ITALY",
        "rightSub": "45.44° N · Adriatic Canals",
        "fact": "Both cities get the exact same sun angle every day of the year — yet the warm Gulf Stream keeps Italy mild while Arctic air hits Canada.",
        "image": "/images/landmarks/milan_cathedral.webp",
        "latA": 45.50, "lngA": -73.57, "latB": 45.44, "lngB": 12.32,
    },
    {
        "slug": "london-vs-calgary",
        "city": "London",
        "kicker": "GLOBE MYSTERY · EARTH TWINS",
        "headline": "London Is Further NORTH Than Calgary, Canada!",
        "statBig": "51.5° N LATITUDE",
        "leftTitle": "CALGARY, CANADA",
        "leftSub": "51.04° N · Rocky Mountain Winter",
        "rightTitle": "LONDON, UK",
        "rightSub": "51.51° N · Mild Atlantic Rain",
        "fact": "London sits farther north than almost every major Canadian city — warmed by the North Atlantic Drift pumping tropical ocean heat toward Britain.",
        "image": "/images/landmarks/big_ben.webp",
        "latA": 51.04, "lngA": -114.07, "latB": 51.51, "lngB": -0.13,
    },
    {
        "slug": "paris-vs-seattle",
        "city": "Seattle",
        "kicker": "SAME LINE ON EARTH · EARTH TWINS",
        "headline": "Paris Is Further NORTH Than Seattle & Almost Matches Vancouver",
        "statBig": "48.9° N PARALLEL",
        "leftTitle": "SEATTLE & VANCOUVER",
        "leftSub": "47.6°–49.3° N · Pacific Northwest",
        "rightTitle": "PARIS, FRANCE",
        "rightSub": "48.86° N · Seine River Basin",
        "fact": "Both Paris and Seattle sit on cool west-facing ocean coasts near the 48th parallel — giving them strikingly similar daylight hours all year.",
        "image": "/images/landmarks/eiffel_tower.webp",
        "latA": 47.61, "lngA": -122.33, "latB": 48.86, "lngB": 2.35,
    },
    {
        "slug": "tokyo-vs-los-angeles",
        "city": "Tokyo",
        "kicker": "PACIFIC TWINS · EARTH TWINS",
        "headline": "Tokyo Shares the Same Latitude as Los Angeles & Las Vegas",
        "statBig": "35.7° N PARALLEL",
        "leftTitle": "LOS ANGELES & VEGAS",
        "leftSub": "34.1°–36.2° N · Dry West Coast",
        "rightTitle": "TOKYO, JAPAN",
        "rightSub": "35.68° N · Pacific Rim Megacity",
        "fact": "Look straight across the Pacific Ocean from Southern California and you hit Tokyo — same sun angle, totally different climate and monsoons.",
        "image": "/images/landmarks/golden_gate_bridge.webp",
        "latA": 34.05, "lngA": -118.24, "latB": 35.68, "lngB": 139.65,
    },
    {
        "slug": "cairo-vs-new-orleans",
        "city": "Cairo",
        "kicker": "30TH PARALLEL · EARTH TWINS",
        "headline": "The Great Pyramids Share the Exact Latitude of New Orleans",
        "statBig": "30.0° N PARALLEL",
        "leftTitle": "NEW ORLEANS, USA",
        "leftSub": "29.95° N · Lush Mississippi Delta",
        "rightTitle": "CAIRO, EGYPT",
        "rightSub": "30.04° N · Sahara Nile Delta",
        "fact": "Both megacities anchor giant river deltas at 30° North — one soaked by warm Gulf humidity, the other carved through the Sahara Desert.",
        "image": "/images/landmarks/great_pyramids_of_giza.webp",
        "latA": 29.95, "lngA": -90.07, "latB": 30.04, "lngB": 31.24,
    },
    {
        "slug": "madrid-antipode-nz",
        "city": "Madrid",
        "kicker": "DIG THROUGH EARTH · ANTIPODES",
        "headline": "Dig Straight Through Earth From Madrid & Pop Out in New Zealand",
        "statBig": "RARE LAND ANTIPODE",
        "leftTitle": "MADRID, SPAIN",
        "leftSub": "40.42° N · 3.70° W",
        "rightTitle": "WEBER, NEW ZEALAND",
        "rightSub": "40.42° S · 176.30° E",
        "fact": "Only 4% of Earth's surface has land directly opposite land! Most US cities drill straight into the Indian Ocean — Madrid hits New Zealand.",
        "image": "/images/landmarks/alhambra.webp",
        "latA": 40.42, "lngA": -3.70, "latB": -40.42, "lngB": 176.30,
    },
    {
        "slug": "chicago-vs-rome",
        "city": "Chicago",
        "kicker": "SAME LATITUDE · DIFFERENT WORLD",
        "headline": "Freezing Chicago & Sunny Rome Share the EXACT Same Latitude",
        "statBig": "41.9° N PARALLEL",
        "leftTitle": "CHICAGO, USA",
        "leftSub": "41.88° N · Lake Michigan Winds",
        "rightTitle": "ROME, ITALY",
        "rightSub": "41.90° N · Mediterranean Sea",
        "fact": "Less than 2 miles apart in latitude! Yet Mediterranean waters and the Alps shield Rome while polar air pours down across the Great Lakes.",
        "image": "/images/landmarks/colosseum.webp",
        "latA": 41.88, "lngA": -87.63, "latB": 41.90, "lngB": 12.50,
    },
    {
        "slug": "athens-vs-san-francisco",
        "city": "San Francisco",
        "kicker": "CLIMATE TWINS · EARTH TWINS",
        "headline": "San Francisco & Athens Share Both Latitude AND Climate!",
        "statBig": "37.8° N PARALLEL",
        "leftTitle": "SAN FRANCISCO, USA",
        "leftSub": "37.77° N · Golden Gate Strait",
        "rightTitle": "ATHENS, GREECE",
        "rightSub": "37.98° N · Aegean Mediterranean",
        "fact": "Both cities sit right near 38° North with dry golden summers and mild wet winters — classic Mediterranean twins half a world apart.",
        "image": "/images/landmarks/acropolis_of_athens.webp",
        "latA": 37.77, "lngA": -122.42, "latB": 37.98, "lngB": 23.73,
    },
    {
        "slug": "buenos-aires-vs-shanghai",
        "city": "Buenos Aires",
        "kicker": "OPPOSITE SIDE OF EARTH · ANTIPODES",
        "headline": "Buenos Aires & Shanghai Are Nearly Exact Opposite Sides of Earth",
        "statBig": "19,600 KM APART",
        "leftTitle": "BUENOS AIRES",
        "leftSub": "34.60° S · 58.38° W",
        "rightTitle": "SHANGHAI, CHINA",
        "rightSub": "31.23° N · 121.47° E",
        "fact": "When it's noon in summer in Buenos Aires, it's midnight in winter in Shanghai — one of the closest major-city antipode pairs on Earth.",
        "image": "/images/landmarks/christ_the_redeemer.webp",
        "latA": -34.60, "lngA": -58.38, "latB": 31.23, "lngB": 121.47,
    },
    {
        "slug": "mumbai-vs-mexico-city",
        "city": "Mumbai",
        "kicker": "19° NORTH · EARTH TWINS",
        "headline": "Sea-Level Mumbai & Mile-High Mexico City Share the Same Latitude",
        "statBig": "19.2° N PARALLEL",
        "leftTitle": "MUMBAI, INDIA",
        "leftSub": "19.08° N · Sea-Level Tropical",
        "rightTitle": "MEXICO CITY",
        "rightSub": "19.43° N · 2,240m Mountain Valley",
        "fact": "Same tropical sun angle, completely different weather — altitude gives Mexico City cool crisp nights while Mumbai stays warm by the Arabian Sea.",
        "image": "/images/landmarks/chitchen_itza.webp",
        "latA": 19.08, "lngA": 72.88, "latB": 19.43, "lngB": -99.13,
    },
    {
        "slug": "edinburgh-vs-moscow",
        "city": "Edinburgh",
        "kicker": "55.9° NORTH · EARTH TWINS",
        "headline": "Edinburgh Sits Further NORTH Than Moscow — Yet Rarely Freezes",
        "statBig": "55.9° N LATITUDE",
        "leftTitle": "EDINBURGH, UK",
        "leftSub": "55.95° N · Mild Coastal Winter",
        "rightTitle": "MOSCOW, RUSSIA",
        "leftSub2": "",
        "rightSub": "55.76° N · Deep Continental Freeze",
        "fact": "Edinburgh is actually north of Moscow — proof of how dramatically warm Atlantic ocean currents rewrite Europe's climate map.",
        "image": "/images/landmarks/edinburgh_castle.webp",
        "latA": 55.95, "lngA": -3.19, "latB": 55.76, "lngB": 37.62,
    },
]


def resolve_chromium():
    for c in [
        os.environ.get("CHROME_BIN"),
        "/usr/bin/chromium-browser",
        "/usr/bin/chromium",
        "/usr/bin/google-chrome",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ]:
        if c and os.path.exists(c):
            return c
    return "chromium-browser"


def img_to_data_uri(rel_or_abs_path: str) -> str:
    if not rel_or_abs_path:
        return ""
    if rel_or_abs_path.startswith(("http://", "https://")):
        return _fetch_url_data_uri(rel_or_abs_path)
    p = Path(rel_or_abs_path)
    if not p.is_absolute():
        p = REPO_DIR / "public" / rel_or_abs_path.lstrip("/")
    if p.exists():
        ext = p.suffix.lower()
        mime = "image/webp" if ext == ".webp" else "image/png" if ext == ".png" else "image/jpeg"
        b64 = base64.b64encode(p.read_bytes()).decode("ascii")
        return f"data:{mime};base64,{b64}"
    # Fallback: fetch directly from live production CDN (geonautsguide.com)
    return _fetch_url_data_uri(f"{SITE}/{rel_or_abs_path.lstrip('/')}")


def _fetch_url_data_uri(url: str) -> str:
    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "GeonautsGuidePinterestBot/1.0 (+https://www.geonautsguide.com)"},
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = resp.read()
            ctype = (resp.headers.get("Content-Type") or "image/jpeg").split(";")[0].strip()
            if len(data) > 2048 and ctype.startswith("image/"):
                return f"data:{ctype};base64,{base64.b64encode(data).decode('ascii')}"
    except Exception:
        return ""
    return ""


def render_html_to_jpg(html_str: str, out_jpg: Path):
    chrome = resolve_chromium()
    with tempfile.TemporaryDirectory(prefix="geonauts_pin_") as td:
        td_path = Path(td)
        html_file = td_path / "pin.html"
        png_file = td_path / "pin.png"
        html_file.write_text(html_str, encoding="utf-8")

        # Request 1000x1640 window so Chromium viewport is at least 1000x1500, then crop cleanly to exact 1000x1500
        cmd = [
            chrome,
            "--headless=new",
            "--disable-gpu",
            "--disable-dev-shm-usage",
            "--no-sandbox",
            "--hide-scrollbars",
            "--window-size=1000,1640",
            "--force-device-scale-factor=1",
            f"--screenshot={png_file}",
            f"file://{html_file}",
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=45)
        if not png_file.exists():
            raise RuntimeError("Chromium failed to render Pin PNG")

        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", str(png_file),
                "-vf", "crop=1000:1500:0:0",
                "-q:v", "3",
                str(out_jpg),
            ],
            check=True,
            timeout=30,
        )


def build_pin_html(
    kicker: str,
    headline: str,
    badge_text: str,
    hero_uri: str,
    body_text: str,
    cta_text: str,
    accent: str = "#c8e64a",
    compare: dict | None = None,
) -> str:
    esc = html.escape
    compare_html = ""
    if compare:
        compare_html = f"""
        <div class="compare-grid">
          <div class="compare-box">
            <div class="c-tag">SIDE A</div>
            <div class="c-title">{esc(compare['leftTitle'])}</div>
            <div class="c-sub">{esc(compare['leftSub'])}</div>
          </div>
          <div class="vs-pill">VS</div>
          <div class="compare-box">
            <div class="c-tag">SIDE B</div>
            <div class="c-title">{esc(compare['rightTitle'])}</div>
            <div class="c-sub">{esc(compare['rightSub'])}</div>
          </div>
        </div>
        """

    photo_block = (
        f'<div class="photo-frame"><img src="{hero_uri}" alt="" /><div class="photo-badge">{esc(badge_text)}</div></div>'
        if hero_uri
        else f'<div class="photo-frame no-img"><div class="big-stat">{esc(badge_text)}</div></div>'
    )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 1000px;
    height: 1500px;
    overflow: hidden;
    background: #081711;
    color: #f4f7f2;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  }}
  .poster {{
    position: relative;
    width: 1000px;
    height: 1500px;
    padding: 52px 54px 48px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background:
      radial-gradient(circle at 50% 14%, rgba(34, 88, 62, 0.72) 0%, rgba(11, 29, 21, 0.96) 52%, #06100c 100%);
  }}
  .poster::before {{
    content: "";
    position: absolute;
    inset: 22px;
    border-radius: 32px;
    border: 2px solid rgba(200, 230, 74, 0.22);
    pointer-events: none;
  }}
  .top-row {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }}
  .brand-pill {{
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 12px 22px;
    border-radius: 999px;
    background: rgba(200, 230, 74, 0.14);
    border: 2px solid rgba(200, 230, 74, 0.55);
    color: #c8e64a;
    font-size: 20px;
    font-weight: 800;
    letter-spacing: 0.1em;
  }}
  .series-tag {{
    color: #b7cdbe;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }}
  .header-block {{
    margin-top: 18px;
  }}
  .kicker {{
    color: {accent};
    font-size: 22px;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    margin-bottom: 14px;
  }}
  h1 {{
    font-family: Georgia, "Times New Roman", serif;
    font-size: 62px;
    line-height: 1.08;
    font-weight: 700;
    color: #ffffff;
    letter-spacing: -0.015em;
  }}
  .photo-frame {{
    position: relative;
    width: 100%;
    height: 600px;
    margin: 24px 0 22px;
    border-radius: 28px;
    overflow: hidden;
    border: 2px solid rgba(200, 230, 74, 0.34);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    background: #0d2219;
  }}
  .poster.has-compare .photo-frame {{
    height: 495px;
  }}
  .photo-frame.no-img {{
    display: flex;
    align-items: center;
    justify-content: center;
  }}
  .photo-frame img {{
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }}
  .photo-frame::after {{
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(6,16,12,0.08) 0%, rgba(6,16,12,0.0) 58%, rgba(6,16,12,0.72) 100%);
  }}
  .photo-badge {{
    position: absolute;
    left: 24px;
    bottom: 22px;
    z-index: 2;
    padding: 12px 22px;
    border-radius: 999px;
    background: rgba(8, 22, 16, 0.88);
    border: 2px solid {accent};
    color: {accent};
    font-size: 22px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }}
  .big-stat {{
    font-family: Georgia, serif;
    font-size: 78px;
    font-weight: 700;
    color: {accent};
    text-align: center;
    padding: 24px;
  }}
  .compare-grid {{
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 14px;
    margin-bottom: 18px;
  }}
  .compare-box {{
    padding: 18px 20px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.06);
    border: 1.5px solid rgba(255, 255, 255, 0.16);
  }}
  .c-tag {{
    font-size: 15px;
    font-weight: 800;
    letter-spacing: 0.12em;
    color: {accent};
    margin-bottom: 6px;
  }}
  .c-title {{
    font-size: 25px;
    font-weight: 800;
    color: #ffffff;
    margin-bottom: 4px;
  }}
  .c-sub {{
    font-size: 18px;
    color: #c7dacd;
    font-weight: 600;
  }}
  .vs-pill {{
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: {accent};
    color: #081711;
    font-size: 21px;
    font-weight: 900;
    display: flex;
    align-items: center;
    justify-content: center;
  }}
  .fact-card {{
    padding: 24px 28px;
    border-radius: 22px;
    background: rgba(255, 255, 255, 0.055);
    border-left: 6px solid {accent};
    font-size: 27px;
    line-height: 1.42;
    color: #e4efe7;
    font-weight: 500;
  }}
  .footer-cta {{
    margin-top: 22px;
    padding: 24px 32px;
    border-radius: 999px;
    background: #c8e64a;
    color: #081711;
    font-size: 26px;
    font-weight: 900;
    letter-spacing: 0.04em;
    text-align: center;
    text-transform: uppercase;
  }}
</style>
</head>
<body>
  <div class="poster {'has-compare' if compare else ''}">
    <div>
      <div class="top-row">
        <div class="brand-pill">◎ GEONAUTSGUIDE.COM</div>
        <div class="series-tag">FREE 3D WORLD ATLAS</div>
      </div>
      <div class="header-block">
        <div class="kicker">{esc(kicker)}</div>
        <h1>{esc(headline)}</h1>
      </div>
      {photo_block}
      {compare_html}
      <div class="fact-card">{esc(body_text)}</div>
    </div>
    <div class="footer-cta">{esc(cta_text)}</div>
  </div>
</body>
</html>"""


def load_json(path: Path, default):
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return default
    return default


def build_rss(entries: list[dict]) -> str:
    esc = lambda s: html.escape(str(s or ""), quote=True)
    now_rfc = email.utils.format_datetime(datetime.datetime.now(datetime.timezone.utc))
    items_xml = []
    for item in entries[:45]:
        items_xml.append(
            f"""    <item>
      <title>{esc(item['title'])}</title>
      <link>{esc(item['link'])}</link>
      <guid isPermaLink="false">{esc(item['guid'])}</guid>
      <description>{esc(item['description'])}</description>
      <pubDate>{esc(item['pubDate'])}</pubDate>
      <enclosure url="{esc(item['imageUrl'])}" type="image/jpeg" />
      <media:content url="{esc(item['imageUrl'])}" medium="image" type="image/jpeg" width="1000" height="1500" />
    </item>"""
        )

    return f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Geonauts Guide — Daily Geography Maps, Weird Borders &amp; Earth Twins</title>
    <link>{SITE}/</link>
    <atom:link href="{FEED_URL}" rel="self" type="application/rss+xml" />
    <description>Daily vertical geography infographics: mind-blowing Earth Twins, Weird Borders, Trending Earth maps, and Where in the World? real photo challenges.</description>
    <language>en-us</language>
    <lastBuildDate>{now_rfc}</lastBuildDate>
{chr(10).join(items_xml)}
  </channel>
</rss>
"""


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)

    today = datetime.datetime.now(datetime.timezone.utc)
    date_key = today.strftime("%Y-%m-%d")
    doy = today.timetuple().tm_yday

    state = load_json(STATE_FILE, {"lastDate": "", "twinIdx": 0, "borderIdx": 0, "publishedTrending": [], "items": []})
    force = "--force" in sys.argv
    if state.get("lastDate") == date_key and not force:
        print(f"Pinterest daily pins already generated for {date_key}. Use --force to regenerate.")
        return

    borders = load_json(REPO_DIR / "src/data/bordersOddities.json", [])
    witw = load_json(REPO_DIR / "public/data/where-in-world-365.json", [])
    trending = load_json(REPO_DIR / "src/data/trendingEarth.json", [])

    new_items = []
    now_dt = datetime.datetime.now(datetime.timezone.utc)

    # --- PIN 1: Evergreen Hometown Earth Twins Mind-Blower ---
    twin_idx = int(state.get("twinIdx", 0)) % len(EARTH_TWIN_PAIRS)
    twin = EARTH_TWIN_PAIRS[twin_idx]
    twin_fname = f"pin-{date_key}-twins-{twin['slug']}.jpg"
    twin_html = build_pin_html(
        kicker=twin["kicker"],
        headline=twin["headline"],
        badge_text=twin["statBig"],
        hero_uri=img_to_data_uri(twin.get("image", "")),
        body_text=twin["fact"],
        cta_text="FIND YOUR HOMETOWN'S EARTH TWIN FREE →",
        accent="#c8e64a",
        compare={
            "leftTitle": twin["leftTitle"],
            "leftSub": twin["leftSub"],
            "rightTitle": twin["rightTitle"],
            "rightSub": twin["rightSub"],
        },
    )
    render_html_to_jpg(twin_html, OUT_DIR / twin_fname)
    city_q = urllib.parse.quote_plus(twin["city"])
    new_items.append({
        "guid": f"geonauts-pin-{date_key}-twins-{twin['slug']}",
        "title": f"{twin['headline']} 🌍 Find Your City's Earth Twin",
        "link": f"{SITE}/?view=twins&city={city_q}&utm_source=pinterest&utm_medium=rss&utm_campaign=daily_twins",
        "description": f"{twin['fact']} Type any hometown free (no login) to discover your same-latitude twin, opposite-season twin, and antipode at GeonautsGuide.com! #geography #worldmaps #earthfacts #travel #geonautsguide",
        "imageUrl": f"{MEDIA_BASE}/{twin_fname}",
        "pubDate": email.utils.format_datetime(now_dt),
    })
    state["twinIdx"] = (twin_idx + 1) % len(EARTH_TWIN_PAIRS)

    # --- PIN 2: Trending Earth (if fresh unpublished story) ELSE Weird Borders Oddity ---
    published_trending = set(state.get("publishedTrending", []))
    fresh_trend = next((t for t in trending if t.get("slug") and t["slug"] not in published_trending), None)
    if fresh_trend:
        slug = fresh_trend["slug"]
        t_fname = f"pin-{date_key}-trending-{slug[:36]}.jpg"
        t_hero = img_to_data_uri(fresh_trend.get("heroImage") or fresh_trend.get("image") or fresh_trend.get("thumbnail") or "")
        if not t_hero:
            t_hero = img_to_data_uri("/images/landmarks/colosseum.webp")
        t_html = build_pin_html(
            kicker="TRENDING EARTH · GEOGRAPHY BEHIND THE NEWS",
            headline=(fresh_trend.get("title") or "Geography Behind Today's World News")[:88],
            badge_text=(fresh_trend.get("eyebrow") or fresh_trend.get("location") or fresh_trend.get("country") or "TRENDING MAP")[:44],
            hero_uri=t_hero,
            body_text=(fresh_trend.get("summary") or fresh_trend.get("deck") or fresh_trend.get("hook") or "Explore the hidden geography shaping today's headlines on a free 3D Earth.")[:220],
            cta_text="READ THE 60-SECOND MAP BREAKDOWN →",
            accent="#f59e0b",
        )
        render_html_to_jpg(t_html, OUT_DIR / t_fname)
        new_items.append({
            "guid": f"geonauts-pin-{date_key}-trending-{slug}",
            "title": f"{fresh_trend.get('title')} — Geography Explained 🌍",
            "link": f"{SITE}/explore/trending/{slug}/?utm_source=pinterest&utm_medium=rss&utm_campaign=daily_trending",
            "description": f"{fresh_trend.get('summary') or ''} Spin the live interactive map and watch the 60-second visual explainer free at GeonautsGuide.com. #worldnews #geography #maps #geopolitics #geonautsguide",
            "imageUrl": f"{MEDIA_BASE}/{t_fname}",
            "pubDate": email.utils.format_datetime(now_dt - datetime.timedelta(minutes=5)),
        })
        published_trending.add(slug)
        state["publishedTrending"] = sorted(published_trending)[-100:]
    elif borders:
        b_idx = int(state.get("borderIdx", 0)) % len(borders)
        b = borders[b_idx]
        b_slug = b["slug"]
        b_fname = f"pin-{date_key}-border-{b_slug[:36]}.jpg"
        b_html = build_pin_html(
            kicker=f"WEIRD BORDERS · {' × '.join(b.get('countries', []))}",
            headline=b.get("title", "Strangest Border on Earth")[:86],
            badge_text=b.get("weirdFact", b.get("category", "BORDER ODDITY"))[:46],
            hero_uri=img_to_data_uri(b.get("image", "")),
            body_text=(b.get("hook") or b.get("subtitle") or "")[:220],
            cta_text="SPIN ALL 40 WEIRD BORDERS ON OUR 3D EARTH →",
            accent="#c8e64a",
        )
        render_html_to_jpg(b_html, OUT_DIR / b_fname)
        new_items.append({
            "guid": f"geonauts-pin-{date_key}-border-{b_slug}",
            "title": f"{b.get('title')} — {b.get('weirdFact')} 🌍",
            "link": f"{SITE}/explore/borders/{b_slug}/?utm_source=pinterest&utm_medium=rss&utm_campaign=daily_borders",
            "description": f"{b.get('hook')} Explore all 40 real-world border oddities on our free interactive 3D Earth (no login) at GeonautsGuide.com! #weirdborders #geography #worldmaps #history #geonautsguide",
            "imageUrl": f"{MEDIA_BASE}/{b_fname}",
            "pubDate": email.utils.format_datetime(now_dt - datetime.timedelta(minutes=5)),
        })
        state["borderIdx"] = (b_idx + 1) % len(borders)

    # --- PIN 3: Where in the World? Daily Real-World Photo Mystery ---
    today_witw = next((w for w in witw if w.get("dayOfYear") == doy), witw[0] if witw else None)
    if today_witw:
        w_fname = f"pin-{date_key}-witw-day{doy}.jpg"
        clue1 = (today_witw.get("hints") or ["Study the skyline, landscape, and architecture to spot this place."])[0]
        w_html = build_pin_html(
            kicker=f"WHERE IN THE WORLD? · DAY #{doy}/365",
            headline="Can You Spot This Place From One Real Photo?",
            badge_text=f"DIFFICULTY: {today_witw.get('difficulty', 'MEDIUM').upper()} · 4 TRIES",
            hero_uri=img_to_data_uri(today_witw.get("image", "")),
            body_text=f"Clue #1: {clue1[:195]}",
            cta_text="DROP YOUR PIN ON THE 3D GLOBE FREE →",
            accent="#38bdf8",
        )
        render_html_to_jpg(w_html, OUT_DIR / w_fname)
        new_items.append({
            "guid": f"geonauts-pin-{date_key}-witw-day{doy}",
            "title": f"Where in the World? Day #{doy} — Can You Spot This City? 📸🌍",
            "link": f"{SITE}/?view=whereintheworld&day={doy}&utm_source=pinterest&utm_medium=rss&utm_campaign=daily_witw",
            "description": f"Daily geography photo mystery (Day #{doy}/365)! Clue #1: {clue1} Play free, drop your pin on a 3D Earth, and share your Wordle-style score card at GeonautsGuide.com! #geographygame #travelquiz #whereintheworld #geonautsguide",
            "imageUrl": f"{MEDIA_BASE}/{w_fname}",
            "pubDate": email.utils.format_datetime(now_dt - datetime.timedelta(minutes=10)),
        })

    # Merge into rolling RSS feed (newest first, dedup by guid, keep latest 45)
    existing = [it for it in state.get("items", []) if it.get("guid") not in {n["guid"] for n in new_items}]
    merged = (new_items + existing)[:45]

    feed_xml = build_rss(merged)
    (OUT_DIR / "feed.xml").write_text(feed_xml, encoding="utf-8")

    # Prune old images not referenced in rolling 45-pin feed
    active_files = {Path(urllib.parse.urlparse(it["imageUrl"]).path).name for it in merged}
    for p in OUT_DIR.glob("pin-*.jpg"):
        if p.name not in active_files:
            try:
                p.unlink()
            except OSError:
                pass

    state["lastDate"] = date_key
    state["items"] = merged
    STATE_FILE.write_text(json.dumps(state, indent=2), encoding="utf-8")

    print(f"✅ Generated {len(new_items)} vertical 1000x1500 Pinterest Pins for {date_key}:")
    for n in new_items:
        print(f"   - {n['title']} -> {n['imageUrl']}")
    print(f"📡 Rolling RSS feed updated ({len(merged)} items): {OUT_DIR / 'feed.xml'}")


if __name__ == "__main__":
    main()
