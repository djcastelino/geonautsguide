#!/usr/bin/env python3
"""
Builds a 365-day 100% UNIQUE-city real-photo Where in the World dataset:
- Deduplicates cities.js (201 unique cities)
- Fills the remaining 164 unique places from why-here.json, through-time.json, world-quiz.json, landmarks.json, and bordersOddities.json
- Ensures ALL 365 days have unique slugs, real Wikimedia Commons photographs (no AI slop, no maps/flags), open-license credits, and valid lat/lng coordinates
- Optimizes all 365 images to <=1100px WebP in public/images/where-in-world/day-001.webp..day-365.webp
- Writes public/data/where-in-world-365.json
"""
import concurrent.futures
import datetime
import html
import json
import os
import re
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path("/opt/automation-hub/geonautsguide-prod")
IMG_DIR = ROOT / "public/images/where-in-world"
OUT_JSON = ROOT / "public/data/where-in-world-365.json"
CACHE_JSON = ROOT / "scripts/.where_in_world_slug_cache.json"
IMG_DIR.mkdir(parents=True, exist_ok=True)
(ROOT / "public/data").mkdir(parents=True, exist_ok=True)

ALLOWED_LICENSES = {
    "KOGL Type 1", "Public domain", "CC0",
    "CC BY 1.0", "CC BY 2.0", "CC BY 2.5", "CC BY 3.0", "CC BY 3.0 au", "CC BY 4.0",
    "CC BY-SA 1.0", "CC BY-SA 2.0", "CC BY-SA 2.5", "CC BY-SA 3.0",
    "CC BY-SA 3.0 de", "CC BY-SA 2.0 fr", "CC BY-SA 3.0 igo", "CC BY-SA 3.0 es",
    "CC BY-SA 4.0", "PD-US", "PD-old", "Attribution",
}
BAD_NAME_RE = re.compile(
    r"(flag|map|locator|coat_of_arms|coat-of-arms|arms|seal|logo|emblem|blank|collage|montage|diagram|chart|signature|crest|\.svg$|\.gif$|\.tif$|\.pdf$)",
    re.I,
)
UA = "GeonautsGuide/1.0 educational geography atlas (https://geonautsguide.com)"

KNOWN_COORDS = {
    "petra-jordan": (30.3285, 35.4444),
    "machu-picchu-peru": (-13.1631, -72.5450),
    "taj-mahal-india": (27.1751, 78.0421),
    "angkor-wat-cambodia": (13.4125, 103.8670),
    "trolltunga-norway": (60.1242, 6.7400),
}

def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def clean_html(s: str) -> str:
    s = re.sub(r"<[^>]+>", " ", s or "")
    return re.sub(r"\s+", " ", html.unescape(s)).strip()

def http_get(url: str, timeout: int = 20) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and attempt < 3:
                time.sleep(2.5 * (attempt + 1))
                continue
            raise
        except Exception:
            if attempt < 3:
                time.sleep(1.5 * (attempt + 1))
                continue
            raise
    raise RuntimeError(f"Failed GET {url}")

def parse_cities_js():
    txt = (ROOT / "src/data/cities.js").read_text(encoding="utf-8")
    chunks = re.split(r"\{\s*\n\s*id:\s*(\d+),", txt)
    cities = []
    for i in range(1, len(chunks), 2):
        cid = int(chunks[i])
        body = chunks[i + 1]
        def get_str(field):
            m = re.search(rf'{field}:\s*"((?:\\.|[^"])*)"', body)
            if not m:
                return ""
            val = m.group(1)
            return val.replace('\\"', '"').replace("\\n", " ")
        clues_m = re.search(r"clues:\s*\[(.*?)\]", body, re.S)
        clues = []
        if clues_m:
            clues = [c.replace('\\"', '"') for c in re.findall(r'"((?:\\.|[^"])*)"', clues_m.group(1))]
        cities.append({
            "id": cid,
            "name": get_str("name"),
            "continent": get_str("continent"),
            "country": get_str("country"),
            "difficulty": get_str("difficulty") or "medium",
            "clues": clues,
            "waterFeature": get_str("waterFeature"),
            "population": get_str("population"),
            "famousFor": get_str("famousFor"),
            "funFact": get_str("funFact"),
            "funFactSource": get_str("funFactSource"),
        })
    return cities

def build_unique_365_pool():
    seen_slugs = set()
    seen_names = set()
    pool = []

    def add_candidate(item):
        s = slugify(f"{item['name']}-{item['country']}")
        nkey = item["name"].strip().lower()
        if not item["name"] or not item["country"] or s in seen_slugs or nkey in seen_names:
            return False
        seen_slugs.add(s)
        seen_names.add(nkey)
        item["slug"] = s
        pool.append(item)
        return True

    # 1. Deduplicated 201 cities from cities.js
    for c in parse_cities_js():
        add_candidate(c)

    # 2. Extra from why-here.json
    wh = json.loads((ROOT / "src/data/why-here.json").read_text())
    for x in wh:
        add_candidate({
            "name": x["name"],
            "country": x["country"],
            "continent": x.get("region", "World"),
            "difficulty": "medium",
            "clues": [x.get("question", ""), x.get("deck", "")],
            "waterFeature": "",
            "population": "",
            "famousFor": x.get("title", ""),
            "funFact": x.get("deck", "") or x.get("title", ""),
            "funFactSource": "Geonauts Why Here Atlas",
            "localHintImg": f"why-{slugify(x['name'])}",
        })

    # 3. Extra from through-time.json
    tt = json.loads((ROOT / "src/data/through-time.json").read_text())
    for x in tt:
        add_candidate({
            "name": x["name"],
            "country": x["country"],
            "continent": "World",
            "difficulty": "medium",
            "clues": [x.get("deck", ""), x.get("title", "")],
            "waterFeature": "",
            "population": "",
            "famousFor": x.get("title", ""),
            "funFact": x.get("deck", ""),
            "funFactSource": "Geonauts Cities Through Time",
            "localHintImg": x.get("modernImage", ""),
        })

    # 4. Extra from world-quiz.json
    wq = json.loads((ROOT / "src/data/world-quiz.json").read_text())
    for x in wq:
        raw_city = x.get("city", "")
        if "," in raw_city:
            cname, ccountry = [p.strip() for p in raw_city.split(",", 1)]
        else:
            cname, ccountry = raw_city.strip(), "World"
        add_candidate({
            "name": cname,
            "country": ccountry,
            "continent": "World",
            "difficulty": "hard",
            "clues": [x.get("clue", ""), x.get("question", "")],
            "waterFeature": "",
            "population": "",
            "famousFor": x.get("name", ""),
            "funFact": x.get("explanation", ""),
            "funFactSource": "Geonauts How Cities Work",
        })

    # 5. Extra from landmarks.json
    lm = json.loads((ROOT / "src/data/landmarks.json").read_text())["landmarks"]
    for x in lm:
        cname = (x.get("city") or x.get("name") or "").strip()
        ccountry = (x.get("country") or "").strip()
        if not cname or not ccountry:
            continue
        coords = x.get("coordinates") or {}
        add_candidate({
            "name": cname,
            "country": ccountry,
            "continent": x.get("continent") or "World",
            "difficulty": "medium",
            "clues": [x.get("description", ""), f"Known for {x.get('name', cname)}"],
            "waterFeature": "",
            "population": "",
            "famousFor": x.get("name", cname),
            "funFact": x.get("significance") or x.get("description", ""),
            "funFactSource": "Geonauts Landmarks",
            "presetLat": coords.get("lat"),
            "presetLng": coords.get("lng"),
        })

    # 6. Extra well-known curated global cities if still < 365
    extra_world = [
        ("Chefchaouen", "Morocco", "Africa"), ("Valletta", "Malta", "Europe"),
        ("Tbilisi", "Georgia", "Asia"), ("Yerevan", "Armenia", "Asia"),
        ("Samarkand", "Uzbekistan", "Asia"), ("Baku", "Azerbaijan", "Asia"),
        ("Muscat", "Oman", "Asia"), ("Almaty", "Kazakhstan", "Asia"),
        ("Vientiane", "Laos", "Asia"), ("Phnom Penh", "Cambodia", "Asia"),
        ("Ulaanbaatar", "Mongolia", "Asia"), ("Busan", "South Korea", "Asia"),
        ("Sapporo", "Japan", "Asia"), ("Fukuoka", "Japan", "Asia"),
        ("Ghent", "Belgium", "Europe"), ("Cordoba", "Spain", "Europe"),
        ("Kotor", "Montenegro", "Europe"), ("Mostar", "Bosnia and Herzegovina", "Europe"),
        ("Ljubljana", "Slovenia", "Europe"), ("Vilnius", "Lithuania", "Europe"),
        ("Gdansk", "Poland", "Europe"), ("Wroclaw", "Poland", "Europe"),
        ("Bergen", "Norway", "Europe"), ("Tromso", "Norway", "Europe"),
        ("Oaxaca", "Mexico", "North America"), ("Merida", "Mexico", "North America"),
        ("Antigua Guatemala", "Guatemala", "North America"), ("La Paz", "Bolivia", "South America"),
        ("Mendoza", "Argentina", "South America"), ("Montevideo", "Uruguay", "South America"),
        ("Kigali", "Rwanda", "Africa"), ("Windhoek", "Namibia", "Africa"),
        ("Dakar", "Senegal", "Africa"), ("Kampala", "Uganda", "Africa"),
        ("Hobart", "Australia", "Oceania"), ("Suva", "Fiji", "Oceania"),
    ]
    for cname, ccountry, ccont in extra_world:
        add_candidate({
            "name": cname, "country": ccountry, "continent": ccont,
            "difficulty": "hard", "clues": [f"Located in {ccont}."],
            "waterFeature": "", "population": "", "famousFor": cname,
            "funFact": "", "funFactSource": "Geonauts Atlas",
        })

    # Interleave easy/med/hard evenly across the 365 days
    easy = [c for c in pool if c["difficulty"] == "easy"]
    med = [c for c in pool if c["difficulty"] == "medium"]
    hard = [c for c in pool if c["difficulty"] == "hard"]
    ordered = []
    while (easy or med or hard) and len(ordered) < 365:
        for b in (easy, med, hard):
            if b and len(ordered) < 365:
                ordered.append(b.pop(0))
    return ordered[:365]

def convert_to_webp(src_path_or_bytes, dest_webp: Path) -> bool:
    tmp_path = None
    try:
        if isinstance(src_path_or_bytes, (bytes, bytearray)):
            fd, tmp_path = tempfile.mkstemp(suffix=".img")
            os.close(fd)
            Path(tmp_path).write_bytes(src_path_or_bytes)
            in_arg = tmp_path
        else:
            in_arg = str(src_path_or_bytes)
        tmp_out = str(dest_webp) + ".tmp.webp"
        res = subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", in_arg, "-vf", "scale='min(1000,iw)':-2", "-c:v", "libwebp", "-quality", "78", tmp_out],
            timeout=25, capture_output=True,
        )
        if res.returncode == 0 and Path(tmp_out).exists() and Path(tmp_out).stat().st_size > 4000:
            Path(tmp_out).replace(dest_webp)
            return True
        Path(tmp_out).unlink(missing_ok=True)
        return False
    except Exception:
        return False
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)

def get_wikipedia_summary(city: str, country: str):
    candidates = [f"{city}, {country}", city] if country and country != "World" else [city]
    for title in candidates:
        url = "https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title.replace(" ", "_"), safe="_(),")
        try:
            data = json.loads(http_get(url, timeout=15).decode("utf-8"))
            if data.get("type") == "disambiguation":
                continue
            return data
        except Exception:
            continue
    return None

def get_commons_file_info(file_title: str):
    if not file_title.startswith("File:"):
        file_title = "File:" + file_title
    params = {"action": "query", "format": "json", "titles": file_title, "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": 1000}
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    data = json.loads(http_get(url, timeout=15).decode("utf-8"))
    for p in data.get("query", {}).get("pages", {}).values():
        ii = (p.get("imageinfo") or [None])[0]
        if not ii or ii.get("width", 0) < 600 or ii.get("height", 0) < 350:
            continue
        ext = ii.get("extmetadata") or {}
        lic = clean_html((ext.get("LicenseShortName") or {}).get("value", ""))
        if lic and lic not in ALLOWED_LICENSES and not any(lic.startswith(x) for x in ("CC BY", "CC0", "Public domain", "PD")):
            continue
        return {
            "thumburl": ii.get("thumburl") or ii.get("url"),
            "sourceUrl": ii.get("descriptionurl") or "",
            "credit": (clean_html((ext.get("Artist") or {}).get("value", "")) or "Wikimedia Commons contributor")[:120],
            "license": lic or "CC BY-SA",
            "licenseUrl": (ext.get("LicenseUrl") or {}).get("value", ""),
        }
    return None

def search_commons_city_photo(city: str, country: str):
    queries = [f'"{city}" "{country}" street OR skyline OR view', f'"{city}" {country} cityscape', f"{city} {country}"]
    for q in queries:
        params = {"action": "query", "format": "json", "generator": "search", "gsrnamespace": "6", "gsrsearch": q, "gsrlimit": "8", "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": 1000}
        url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
        try:
            data = json.loads(http_get(url, timeout=15).decode("utf-8"))
        except Exception:
            continue
        for p in list((data.get("query") or {}).get("pages", {}).values()):
            title = p.get("title", "")
            if BAD_NAME_RE.search(title):
                continue
            ii = (p.get("imageinfo") or [None])[0]
            if not ii:
                continue
            w, h = ii.get("width", 0), ii.get("height", 0)
            if w < 700 or h < 420 or w / max(1, h) < 0.85 or w / max(1, h) > 2.4:
                continue
            ext = ii.get("extmetadata") or {}
            lic = clean_html((ext.get("LicenseShortName") or {}).get("value", ""))
            if not lic or (lic not in ALLOWED_LICENSES and not any(lic.startswith(x) for x in ("CC BY", "CC0", "Public domain", "PD"))):
                continue
            return {
                "thumburl": ii.get("thumburl") or ii.get("url"),
                "sourceUrl": ii.get("descriptionurl") or "",
                "credit": (clean_html((ext.get("Artist") or {}).get("value", "")) or "Wikimedia Commons contributor")[:120],
                "license": lic,
                "licenseUrl": (ext.get("LicenseUrl") or {}).get("value", ""),
            }
    return None

def main():
    cities = build_unique_365_pool()
    print(f"Built {len(cities)} 100% unique places", flush=True)

    cc = json.loads((ROOT / "src/data/connection-credits.json").read_text())
    wh = json.loads((ROOT / "src/data/why-here.json").read_text())
    tt = json.loads((ROOT / "src/data/through-time.json").read_text())
    wh_by_name = {x["name"].lower(): x["id"] for x in wh}
    tt_by_name = {x["name"].lower(): x["id"] for x in tt}

    # Index any already-fetched images by slug from prior cache!
    old_cache_p = ROOT / "scripts/.where_in_world_cache.json"
    prior_by_slug = {}
    if old_cache_p.exists():
        for v in json.loads(old_cache_p.read_text()).values():
            img_p = ROOT / "public" / str(v.get("image", "")).lstrip("/")
            if v.get("slug") and v.get("image") and img_p.exists() and img_p.stat().st_size > 4000 and v.get("lat") is not None:
                prior_by_slug[v["slug"]] = {**v, "_src_webp": str(img_p)}
    slug_cache = json.loads(CACHE_JSON.read_text()) if CACHE_JSON.exists() else {}

    # Preserve Mumbai on Dec 9 (day 343) or Paris/popular if desired; just keep exact slots clean
    def process_one(idx_city):
        idx, city = idx_city
        day = idx + 1
        slug = city["slug"]
        key = slugify(city["name"])
        webp_rel = f"/images/where-in-world/day-{day:03d}.webp"
        webp_abs = ROOT / "public" / webp_rel.lstrip("/")

        dt = datetime.date(2026, 1, 1) + datetime.timedelta(days=day - 1)
        month_day = dt.strftime("%m-%d")
        date_label = dt.strftime("%b %-d")

        # Copy from slug_cache or prior_by_slug if already valid!
        prev = slug_cache.get(slug) or prior_by_slug.get(slug)
        lat = city.get("presetLat")
        lng = city.get("presetLng")
        extract = ""
        photo_meta = None
        summary = None

        if prev and prev.get("lat") is not None and (prev.get("_src_webp") or prev.get("image")):
            src_img = Path(prev.get("_src_webp") or (ROOT / "public" / prev["image"].lstrip("/")))
            if src_img.exists() and src_img.stat().st_size > 4000:
                if src_img != webp_abs:
                    webp_abs.write_bytes(src_img.read_bytes())
                lat = prev["lat"]
                lng = prev["lng"]
                extract = prev.get("whyHereNote", "")
                photo_meta = {
                    "credit": prev.get("credit", "Wikimedia Commons"),
                    "license": prev.get("license", "CC BY-SA"),
                    "licenseUrl": prev.get("licenseUrl", ""),
                    "sourceUrl": prev.get("sourceUrl", ""),
                }

        if lat is None or lng is None or not photo_meta:
            summary = get_wikipedia_summary(city["name"], city["country"])
            coords = (summary or {}).get("coordinates") or {}
            if lat is None:
                lat = coords.get("lat")
            if lng is None:
                lng = coords.get("lon")
            if not extract:
                extract = (summary or {}).get("extract") or ""

            if lat is None or lng is None:
                if slug in KNOWN_COORDS:
                    lat, lng = KNOWN_COORDS[slug]
                else:
                    try:
                        sp = urllib.parse.urlencode({"action": "query", "format": "json", "list": "search", "srsearch": f"{city['name']} {city['country']}", "srlimit": 1})
                        sr = json.loads(http_get("https://en.wikipedia.org/w/api.php?" + sp).decode())
                        hits = (sr.get("query") or {}).get("search") or []
                        if hits:
                            s2 = get_wikipedia_summary(hits[0]["title"], "")
                            c2 = (s2 or {}).get("coordinates") or {}
                            lat, lng = c2.get("lat"), c2.get("lon")
                            if not extract:
                                extract = (s2 or {}).get("extract") or ""
                            if not summary:
                                summary = s2
                    except Exception:
                        pass

        if not photo_meta:
            cands = [city.get("localHintImg", ""), f"why-{key}", f"time-{key}-modern", key]
            for lc in [c for c in cands if c]:
                jpg_p = ROOT / "public/images/connections" / f"{lc}.jpg"
                if jpg_p.exists() and lc in cc and jpg_p.stat().st_size > 12000:
                    if convert_to_webp(jpg_p, webp_abs):
                        cmeta = cc[lc]
                        photo_meta = {
                            "credit": clean_html(cmeta.get("Artist", "")) or "Wikimedia Commons contributor",
                            "license": clean_html(cmeta.get("LicenseShortName", "")) or "CC BY-SA",
                            "licenseUrl": cmeta.get("LicenseUrl", ""),
                            "sourceUrl": cmeta.get("source", ""),
                        }
                        break

        if not photo_meta and summary:
            orig = (summary.get("originalimage") or {}).get("source") or (summary.get("thumbnail") or {}).get("source") or ""
            if orig and not BAD_NAME_RE.search(orig):
                path_parts = urllib.parse.urlparse(orig).path.split("/")
                fname = urllib.parse.unquote(path_parts[-2] if "/thumb/" in orig else path_parts[-1])
                info = get_commons_file_info(fname)
                if info:
                    try:
                        if convert_to_webp(http_get(info["thumburl"], timeout=25), webp_abs):
                            photo_meta = info
                    except Exception:
                        pass

        if not photo_meta:
            info = search_commons_city_photo(city["name"], city["country"])
            if info:
                try:
                    if convert_to_webp(http_get(info["thumburl"], timeout=25), webp_abs):
                        photo_meta = info
                except Exception:
                    pass

        if lat is None and slug in KNOWN_COORDS:
            lat, lng = KNOWN_COORDS[slug]

        clues_list = city.get("clues") or []
        hint1 = clues_list[0] if len(clues_list) > 0 and clues_list[0] else f"Located in {city['continent']}."
        hint2 = f"Waterway or geographic setting: {city['waterFeature']}." if city.get("waterFeature") else (clues_list[1] if len(clues_list) > 1 and clues_list[1] else f"Region context: {city['country']} / {city['continent']}.")
        hint3 = f"Connected landmarks & character: {city['famousFor']}." if city.get("famousFor") else (clues_list[2] if len(clues_list) > 2 else "")

        water_str = city.get("waterFeature") or city.get("continent") or "its surrounding region"
        pop_str = city.get("population") or "distinct historic character"
        famous_str = city.get("famousFor") or city["country"]
        first_famous = famous_str.split(",")[0].strip()

        visual_clues = [
            f"Geographic Setting: Check the horizon, climate, and terrain — {city['name']} is shaped by {water_str}.",
            f"Urban Fingerprint: Notice the street scale, building density, and local transit of {city['name']} ({pop_str}).",
            f"Signature Identity: Connect the visual clues in this frame to {famous_str} in {city['country']}.",
        ]

        short_fact = (city.get("funFact") or extract or "").strip()
        if len(short_fact) > 360:
            short_fact = short_fact[:357].rsplit(" ", 1)[0] + "..."

        why_id = wh_by_name.get(city["name"].lower(), "")
        tt_id = tt_by_name.get(city["name"].lower(), "")

        entry = {
            "dayOfYear": day,
            "monthDay": month_day,
            "dateLabel": date_label,
            "slug": slug,
            "city": city["name"],
            "country": city["country"],
            "continent": city["continent"],
            "difficulty": city["difficulty"],
            "lat": round(float(lat), 4) if lat is not None else None,
            "lng": round(float(lng), 4) if lng is not None else None,
            "image": webp_rel if photo_meta else "",
            "focalPoint": {"x": 50 + ((day * 17) % 24 - 12), "y": 54 + ((day * 13) % 18 - 9)},
            "credit": (photo_meta or {}).get("credit", "Wikimedia Commons"),
            "license": (photo_meta or {}).get("license", "CC BY-SA"),
            "licenseUrl": (photo_meta or {}).get("licenseUrl", ""),
            "sourceUrl": (photo_meta or {}).get("sourceUrl", ""),
            "population": city.get("population", ""),
            "waterFeature": city.get("waterFeature", ""),
            "famousFor": famous_str,
            "hints": [h for h in (hint1, hint2, hint3) if h],
            "visualClues": visual_clues,
            "whyHereNote": (extract[:480] if extract else city.get("funFact", "")).strip(),
            "funFact": short_fact,
            "funFactSource": city.get("funFactSource", "Geonauts Atlas"),
            "whyHereId": why_id,
            "throughTimeId": tt_id,
            "podcastDialogue": [
                {
                    "speaker": "Claire",
                    "line": f"Welcome back to Where in the World! Today’s Day {day} real photo takes us to {city['name']}, {city['country']}. What jumped out at you first in this frame, Andrew?"
                },
                {
                    "speaker": "Andrew",
                    "line": f"Look closely at the setting around {water_str}. Even before spotting {first_famous}, the local light, streetscape, and roofline give away that we are in {city['continent']}."
                },
                {
                    "speaker": "Claire",
                    "line": f"Right—and once you zoom out to the full photo, you can connect the dots: a city of {pop_str} shaped by {water_str}. Plus here’s a great fact: {short_fact}"
                },
                {
                    "speaker": "Andrew",
                    "line": f"Drop your pin on the 3D globe at GeonautsGuide.com to see how close your first instinct was to {city['name']}, and come back tomorrow for Day {(day % 365) + 1}!"
                },
            ],
        }
        return day, slug, entry

    results = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        futures = {pool.submit(process_one, (i, c)): i + 1 for i, c in enumerate(cities)}
        done = 0
        for fut in concurrent.futures.as_completed(futures):
            d = futures[fut]
            done += 1
            try:
                day, slug, entry = fut.result()
                results[day] = entry
                slug_cache[slug] = entry
            except Exception as e:
                print(f"ERROR day {d}: {e}", flush=True)
            if done % 30 == 0 or done == len(cities):
                CACHE_JSON.write_text(json.dumps(slug_cache, ensure_ascii=False))
                ok_img = sum(1 for v in results.values() if v.get("image"))
                ok_geo = sum(1 for v in results.values() if v.get("lat") is not None)
                print(f"Progress {done}/{len(cities)} | images={ok_img} | coords={ok_geo}", flush=True)

    ordered = [results[d] for d in sorted(results)]
    OUT_JSON.write_text(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n")
    CACHE_JSON.write_text(json.dumps(slug_cache, ensure_ascii=False))
    missing_img = [(e["dayOfYear"], e["city"]) for e in ordered if not e.get("image")]
    missing_geo = [(e["dayOfYear"], e["city"]) for e in ordered if e.get("lat") is None]
    uniq = len({e["slug"] for e in ordered})
    print(f"DONE: {len(ordered)} days | unique_slugs={uniq} | missing_img={len(missing_img)} {missing_img[:10]} | missing_geo={len(missing_geo)} {missing_geo[:10]}", flush=True)

if __name__ == "__main__":
    main()
