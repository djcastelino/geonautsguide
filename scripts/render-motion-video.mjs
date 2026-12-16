#!/usr/bin/env node
/**
 * Geonauts Guide — True 30fps HTML5/SVG Motion-Graphics Video Renderer
 *
 * Uses headless Chrome (CDP) + real GeoJSON world map geometry + kinetic typography +
 * animated SVG diagrams + word-by-word highlighted captions + FFmpeg piping.
 * Zero extra npm dependencies required (uses Node 22+ native WebSocket + local Chrome + FFmpeg).
 *
 * Usage:
 *   node scripts/render-motion-video.mjs borders baarle-nassau-baarle-hertog [vertical|landscape]
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "src", "data");
const PUBLIC_DIR = path.join(ROOT, "public");
const OUT_ROOT = path.join(ROOT, "explainers");
const SITE = "https://www.geonautsguide.com";
function resolveChromeBin() {
  const candidates = [
    process.env.CHROME_BIN,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
    "/usr/bin/google-chrome",
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return "chromium-browser";
}
const CHROME_BIN = resolveChromeBin();

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), "utf8"));
}

function probeDuration(filePath) {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
    { encoding: "utf8" }
  ).trim();
  const sec = Number(out);
  return Number.isFinite(sec) && sec > 0 ? sec : 8;
}

async function ensureNeuralVoice(text, outMp3) {
  if (fs.existsSync(outMp3) && fs.statSync(outMp3).size > 4096) return;
  const speechEndpoint = process.env.GEONAUTS_SPEECH_URL || `${SITE}/api/speech`;
  const res = await fetch(speechEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice: "en-US-AndrewMultilingualNeural", rate: 1.02 }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw new Error(`TTS failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 2048) throw new Error("Empty TTS response");
  fs.writeFileSync(outMp3, buf);
}

function buildWorldSvgPath() {
  const land = readJson("connection-land.json");
  return land.features
    .flatMap(({ geometry }) =>
      geometry.type === "MultiPolygon" ? geometry.coordinates : [geometry.coordinates]
    )
    .flatMap((polygon) =>
      polygon.map(
        (ring) =>
          ring.map(([lon, lat], i) => `${i ? "L" : "M"}${lon.toFixed(2)},${(-lat).toFixed(2)}`).join(" ") + " Z"
      )
    )
    .join(" ");
}

function loadStoryData(series, slug) {
  if (series === "borders") {
    const item = readJson("bordersOddities.json").find((x) => x.slug === slug);
    if (!item) return null;
    const steps = item.whyItExists || [];
    const imgPath = item.image ? path.join(PUBLIC_DIR, item.image.replace(/^\//, "")) : "";
    const imgB64 = imgPath && fs.existsSync(imgPath) ? `data:image/webp;base64,${fs.readFileSync(imgPath).toString("base64")}` : "";
    const shortTitle = item.title.split(":")[0];

    // Bespoke beats for Baarle-Nassau (enclave puzzle + front-door blueprint)
    if (slug === "baarle-nassau-baarle-hertog") {
      return {
        series,
        slug,
        title: shortTitle,
        fullTitle: item.title,
        eyebrow: `${item.countries.join(" × ")} · ${item.category}`,
        lat: item.lat,
        lng: item.lng,
        countries: item.countries,
        weirdFact: item.weirdFact,
        imageDataUri: imgB64,
        beats: [
          {
            kind: "map-zoom",
            kicker: "STRANGEST BORDER ON EARTH",
            bigTitle: item.weirdFact,
            subTitle: `${item.countries.join(" & ")}`,
            narration: `Imagine walking from your kitchen into your living room — and crossing an international border. Welcome to ${shortTitle}.`,
          },
          {
            kind: "enclave-puzzle",
            kicker: "SHATTERED MAP",
            bigTitle: "30 Puzzle Pieces",
            statNum: 30,
            statLabel: "SEPARATE ENCLAVES",
            leftLabel: item.countries[0] || "Country A",
            rightLabel: item.countries[1] || "Country B",
            narration: `${item.weirdFact}. ${steps[0]?.text || item.hook}`,
          },
          {
            kind: "house-blueprint",
            kicker: "THE FRONT DOOR RULE",
            bigTitle: "Split Right Down The Floor",
            leftLabel: (item.countries[0] || "SIDE A").toUpperCase(),
            rightLabel: (item.countries[1] || "SIDE B").toUpperCase(),
            narration: `${steps[1]?.text || item.subtitle}`,
          },
          {
            kind: "timeline-photo",
            kicker: "800 YEARS OF TREATIES",
            bigTitle: shortTitle,
            milestones: ["1198 · Feudal Land Swaps", "1843 · Treaty Locked the Map", "Today · 2 Mayors, 1 Town"],
            narration: `${steps[2]?.text || item.travelerNote}`,
          },
          {
            kind: "outro",
            kicker: "INTERACTIVE 3D ATLAS",
            bigTitle: "Spin It Yourself",
            subTitle: "FREE · NO LOGIN · 3D EARTH",
            narration: "Explore all 40 weird borders on our free 3D globe at GeonautsGuide.com.",
          },
        ],
      };
    }

    // Dynamic story-driven beats for all 40 Weird Borders (Diomede Islands, Bir Tawil, Pheasant Island, etc.)
    const isDiomede = slug === "diomede-islands";
    const yearMatch = (steps[0]?.title || "").match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
    const numMatch = (item.weirdFact || "").match(/\d+(?:\.\d+)?/);
    const bigStatText = yearMatch ? yearMatch[1] : numMatch ? numMatch[0] : "01";
    const bigStatSub = yearMatch ? (steps[0]?.title || "").replace(yearMatch[1], "").trim().toUpperCase() || "ORIGIN TREATY" : item.category.toUpperCase();

    return {
      series,
      slug,
      title: shortTitle,
      fullTitle: item.title,
      eyebrow: `${item.countries.join(" × ")} · ${item.category}`,
      lat: item.lat,
      lng: item.lng,
      countries: item.countries,
      weirdFact: item.weirdFact,
      imageDataUri: imgB64,
      beats: [
        {
          kind: "map-zoom",
          kicker: item.category.toUpperCase(),
          bigTitle: shortTitle,
          subTitle: item.weirdFact,
          narration: `${shortTitle}. ${item.hook}`,
        },
        {
          kind: "fact-card",
          kicker: (steps[0]?.title || "HOW IT STARTED").toUpperCase(),
          bigStat: bigStatText,
          statLabel: bigStatSub,
          cardHeading: item.subtitle,
          cardTag: item.countries.join(" × ").toUpperCase(),
          narration: steps[0]?.text || item.subtitle,
        },
        {
          kind: "split-divide",
          kicker: (steps[1]?.title || "THE DIVIDING LINE").toUpperCase(),
          bigTitle: isDiomede ? "Two Islands. Two Days." : item.weirdFact,
          leftTitle: (item.countries[0] || "SIDE A").toUpperCase(),
          leftSub: isDiomede ? "LITTLE DIOMEDE · TODAY" : "SIDE ONE",
          rightTitle: (item.countries[1] || "SIDE B").toUpperCase(),
          rightSub: isDiomede ? "BIG DIOMEDE · TOMORROW" : "SIDE TWO",
          centerTag: isDiomede ? "DATE LINE · 2.4 MI" : (steps[1]?.title || "BORDER").toUpperCase().slice(0, 22),
          calloutText: item.weirdFact.toUpperCase(),
          narration: steps[1]?.text || item.weirdFact,
        },
        {
          kind: "timeline-photo",
          kicker: (steps[2]?.title || "WHY IT STILL EXISTS").toUpperCase(),
          bigTitle: shortTitle,
          milestones: steps.length >= 2 ? steps.slice(0, 3).map((s, idx) => `0${idx + 1} · ${s.title}`) : [item.category, item.weirdFact, item.countries.join(" & ")],
          narration: steps[2]?.text || item.travelerNote || item.hook,
        },
        {
          kind: "outro",
          kicker: "INTERACTIVE 3D ATLAS",
          bigTitle: "Spin It Yourself",
          subTitle: "FREE · NO LOGIN · 3D EARTH",
          narration: "Explore all 40 weird borders on our free 3D globe at GeonautsGuide.com.",
        },
      ],
    };
  }

  if (series === "connections") {
    const item = readJson("connections.json").find((x) => x.id === slug);
    if (!item) return null;
    const imgPath = item.from?.image ? path.join(PUBLIC_DIR, "images", "connections", `${item.from.image}.jpg`) : "";
    const imgB64 = imgPath && fs.existsSync(imgPath) ? `data:image/jpeg;base64,${fs.readFileSync(imgPath).toString("base64")}` : "";
    return {
      series,
      slug,
      title: `${item.from.name} ↔ ${item.to.name}`,
      fullTitle: item.title,
      eyebrow: `PLANET CONNECTIONS · ${item.category}`,
      lat: item.from.lat,
      lng: item.from.lng,
      lat2: item.to.lat,
      lng2: item.to.lng,
      countries: [item.from.name, item.to.name],
      weirdFact: item.title,
      imageDataUri: imgB64,
      beats: [
        {
          kind: "map-zoom",
          kicker: "HIDDEN PLANET CONNECTION",
          bigTitle: item.title,
          subTitle: `${item.from.name} → ${item.to.name}`,
          narration: `${item.title} ${item.teaser}`,
        },
        {
          kind: "enclave-puzzle",
          kicker: item.steps?.[0]?.label || "THE MECHANISM",
          bigTitle: item.from.name,
          statNum: 100,
          statLabel: "PLANET CONNECTIONS",
          leftLabel: item.from.name,
          rightLabel: item.to.name,
          narration: `${item.steps?.[0]?.text || item.reveal}`,
        },
        {
          kind: "timeline-photo",
          kicker: "CAUSE & EFFECT",
          bigTitle: item.to.name,
          milestones: (item.steps || []).slice(0, 3).map((s) => s.label),
          narration: `${item.steps?.[1]?.text || ""} ${item.takeaway}`,
        },
        {
          kind: "outro",
          kicker: "INTERACTIVE 3D ATLAS",
          bigTitle: "Follow The Thread",
          subTitle: "100 HIDDEN CONNECTIONS · FREE",
          narration: "Explore 100 hidden planet connections free at GeonautsGuide.com.",
        },
      ],
    };
  }
  return null;
}

function buildMotionHtml({ story, beatsWithTiming, worldPath, width, height, hasFlow = false }) {
  const isVertical = height > width;
  const payload = JSON.stringify({ story, beats: beatsWithTiming, width, height, isVertical, hasFlow });

  return `<!DOCTYPE html>
<html lang="en" class="${hasFlow ? "has-flow" : ""}">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${width}px;
    height: ${height}px;
    overflow: hidden;
    background: #091510;
    color: #f4f1e8;
    font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  #stage {
    position: relative;
    width: ${width}px;
    height: ${height}px;
    background: radial-gradient(circle at 50% 35%, #163226 0%, #0b1913 62%, #060e0a 100%);
    overflow: hidden;
  }
  /* Transparent cinema overlay mode when Google Flow Veo B-roll is composited underneath */
  html.has-flow, body.has-flow {
    background: transparent !important;
  }
  body.has-flow #stage {
    background: linear-gradient(180deg, rgba(6, 15, 11, 0.68) 0%, rgba(6, 15, 11, 0.24) 38%, rgba(6, 15, 11, 0.28) 66%, rgba(6, 15, 11, 0.78) 100%);
  }
  body.has-flow #grid-bg {
    opacity: 0.55;
  }
  body.has-flow #map-bg-rect {
    fill: rgba(7, 18, 13, 0.44);
  }
  body.has-flow #map-world-path {
    fill: rgba(24, 54, 41, 0.64);
    stroke: rgba(200, 230, 74, 0.62);
  }
  body.has-flow #puzzle-bg-rect,
  body.has-flow #house-bg-rect,
  body.has-flow #split-bg-rect {
    fill: rgba(10, 24, 18, 0.76);
  }
  .fact-card-box {
    width: ${isVertical ? 880 : 1060}px;
    padding: ${isVertical ? "44px 48px" : "36px 48px"};
    border-radius: 28px;
    background: rgba(16, 37, 29, 0.86);
    border: 2px solid rgba(200, 230, 74, 0.42);
    box-shadow: 0 28px 80px rgba(0, 0, 0, 0.5);
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
  }
  body.has-flow .fact-card-box {
    background: rgba(10, 24, 18, 0.76);
  }
  body.has-flow .photo-card {
    background: transparent;
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.45);
  }
  body.has-flow #tl-photo {
    display: none;
  }
  /* Subtle animated cartographic grid */
  #grid-bg {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(200, 230, 74, 0.065) 1px, transparent 1px),
      linear-gradient(90deg, rgba(200, 230, 74, 0.065) 1px, transparent 1px);
    background-size: 72px 72px;
    pointer-events: none;
  }
  /* Top story-style chapter bar */
  .chapter-bar {
    position: absolute;
    top: ${isVertical ? 44 : 20}px;
    left: ${isVertical ? 56 : 64}px;
    right: ${isVertical ? 56 : 64}px;
    display: flex;
    gap: 10px;
    z-index: 35;
  }
  .chapter-seg {
    flex: 1;
    height: 5px;
    border-radius: 999px;
    background: rgba(244, 241, 232, 0.16);
    overflow: hidden;
  }
  .chapter-seg-fill {
    height: 100%;
    width: 0%;
    background: #c8e64a;
  }
  /* Top HUD */
  .hud-top {
    position: absolute;
    top: ${isVertical ? 84 : 42}px;
    left: ${isVertical ? 56 : 64}px;
    right: ${isVertical ? 56 : 64}px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    z-index: 30;
  }
  .brand-pill {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    padding: 12px 22px;
    border-radius: 999px;
    background: rgba(11, 25, 19, 0.88);
    border: 2px solid rgba(200, 230, 74, 0.72);
    font-size: ${isVertical ? 22 : 18}px;
    font-weight: 800;
    letter-spacing: 0.12em;
    color: #c8e64a;
  }
  .coord-pill {
    padding: 11px 18px;
    border-radius: 10px;
    background: rgba(11, 25, 19, 0.82);
    border: 1px solid rgba(244, 241, 232, 0.22);
    font-family: "Menlo", "Courier New", monospace;
    font-size: ${isVertical ? 21 : 17}px;
    color: #f4f1e8;
    letter-spacing: 0.06em;
  }
  /* Scene Container */
  .scene-layer {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    opacity: 0;
    will-change: transform, opacity;
  }
  .kicker {
    font-family: "Menlo", "Courier New", monospace;
    font-size: ${isVertical ? 24 : 20}px;
    font-weight: 700;
    letter-spacing: 0.18em;
    color: #c8e64a;
    text-transform: uppercase;
    margin-bottom: 18px;
  }
  .big-title {
    font-family: Georgia, "Times New Roman", serif;
    font-size: ${isVertical ? 76 : 68}px;
    line-height: 1.05;
    text-align: center;
    max-width: ${isVertical ? 940 : 1280}px;
    color: #f6f4ec;
    text-shadow: 0 10px 36px rgba(0, 0, 0, 0.6);
  }
  .sub-badge {
    margin-top: 24px;
    padding: 12px 26px;
    border-radius: 999px;
    background: rgba(200, 230, 74, 0.16);
    border: 1.5px solid rgba(200, 230, 74, 0.65);
    color: #e6f59e;
    font-size: ${isVertical ? 26 : 22}px;
    font-weight: 700;
    letter-spacing: 0.08em;
  }
  /* Map SVG */
  #map-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  /* Enclave puzzle board */
  .puzzle-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 28px;
    margin-top: ${isVertical ? -140 : -60}px;
  }
  .stat-row {
    display: flex;
    align-items: baseline;
    gap: 18px;
  }
  .stat-big {
    font-family: Georgia, serif;
    font-size: ${isVertical ? 148 : 118}px;
    font-weight: 700;
    color: #c8e64a;
    line-height: 1;
  }
  .stat-label {
    font-family: "Menlo", monospace;
    font-size: ${isVertical ? 26 : 22}px;
    letter-spacing: 0.14em;
    color: #d7e2d9;
  }
  /* Timeline + Photo */
  .photo-card {
    width: ${isVertical ? 900 : 820}px;
    height: ${isVertical ? 540 : 440}px;
    border-radius: 26px;
    overflow: hidden;
    border: 2px solid rgba(200, 230, 74, 0.5);
    box-shadow: 0 28px 80px rgba(0, 0, 0, 0.55);
    position: relative;
    background: #10241c;
  }
  .photo-card img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    transform-origin: center center;
  }
  .timeline-list {
    display: flex;
    flex-direction: ${isVertical ? "column" : "row"};
    gap: 16px;
    margin-top: 28px;
    width: ${isVertical ? 900 : 1240}px;
    justify-content: center;
  }
  .tl-pill {
    flex: 1;
    padding: 18px 22px;
    border-radius: 16px;
    background: rgba(19, 41, 32, 0.9);
    border: 1.5px solid rgba(200, 230, 74, 0.32);
    font-size: ${isVertical ? 26 : 21}px;
    font-weight: 700;
    color: #f4f1e8;
    text-align: center;
  }
  .tl-pill.is-lit {
    background: rgba(200, 230, 74, 0.18);
    border-color: #c8e64a;
    color: #e9f7a8;
  }
  /* Word-by-word kinetic captions */
  .caption-dock {
    position: absolute;
    left: ${isVertical ? 48 : 140}px;
    right: ${isVertical ? 48 : 140}px;
    bottom: ${isVertical ? 260 : 76}px;
    z-index: 40;
    display: flex;
    justify-content: center;
  }
  .caption-pill {
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: baseline;
    max-width: 100%;
    gap: 8px 14px;
    padding: ${isVertical ? "24px 34px" : "16px 28px"};
    border-radius: 24px;
    background: rgba(8, 19, 14, 0.9);
    border: 1.5px solid rgba(200, 230, 74, 0.45);
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.55);
  }
  .cap-word {
    display: inline-block;
    font-size: ${isVertical ? 44 : 34}px;
    font-weight: 800;
    line-height: 1.22;
    color: rgba(244, 241, 232, 0.84);
  }
  .cap-word.is-active {
    color: #c8e64a;
    transform: scale(1.08);
    text-shadow: 0 0 22px rgba(200, 230, 74, 0.55);
  }
  /* Progress bar */
  .progress-track {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 10px;
    background: rgba(255, 255, 255, 0.12);
    z-index: 50;
  }
  .progress-fill {
    height: 100%;
    width: 0%;
    background: linear-gradient(90deg, #8fd472, #c8e64a);
  }
</style>
</head>
<body class="${hasFlow ? "has-flow" : ""}">
<div id="stage">
  <div id="grid-bg"></div>

  <!-- Top Chapter Progress Bar -->
  <div class="chapter-bar" id="chapter-bar"></div>

  <!-- Top HUD -->
  <div class="hud-top">
    <div class="brand-pill">◎ GEONAUTSGUIDE.COM</div>
    <div class="coord-pill" id="hud-coord">00.00° N · 00.00° E</div>
  </div>

  <!-- Beat 0: Animated Global-to-Local Map Zoom -->
  <div class="scene-layer" id="scene-map">
    <svg id="map-svg" viewBox="-180 -90 360 180" preserveAspectRatio="xMidYMid slice">
      <rect id="map-bg-rect" x="-220" y="-120" width="440" height="240" fill="#091611" />
      <g id="map-world-group">
        <path id="map-world-path" d="${worldPath}" fill="#1d3c2f" stroke="#4f8066" stroke-width="0.35" vector-effect="non-scaling-stroke" />
        <line id="map-cross-h" x1="-220" y1="0" x2="220" y2="0" stroke="rgba(200,230,74,0.22)" stroke-width="0.22" stroke-dasharray="1.5 1.5" />
        <line id="map-cross-v" x1="0" y1="-120" x2="0" y2="120" stroke="rgba(200,230,74,0.22)" stroke-width="0.22" stroke-dasharray="1.5 1.5" />
        <circle id="map-ring-1" cx="0" cy="0" r="2" fill="none" stroke="#c8e64a" stroke-width="0.35" />
        <circle id="map-ring-2" cx="0" cy="0" r="4" fill="none" stroke="#c8e64a" stroke-width="0.22" />
        <circle id="map-pin" cx="0" cy="0" r="1.2" fill="#c8e64a" />
      </g>
    </svg>
    <div id="map-title-box" style="position:relative;z-index:10;display:flex;flex-direction:column;align-items:center;margin-top:${isVertical ? -240 : -90}px;padding:0 54px;">
      <div class="kicker" id="map-kicker"></div>
      <div class="big-title" id="map-title"></div>
      <div class="sub-badge" id="map-sub"></div>
    </div>
  </div>

  <!-- Beat 1: Animated Enclave Patchwork Puzzle -->
  <div class="scene-layer" id="scene-puzzle">
    <div class="puzzle-wrap">
      <div class="kicker" id="puz-kicker"></div>
      <div class="stat-row">
        <span class="stat-big" id="puz-num">0</span>
        <span class="stat-label" id="puz-label"></span>
      </div>
      <svg id="puzzle-svg" width="${isVertical ? 880 : 940}" height="${isVertical ? 520 : 380}" viewBox="0 0 880 500">
        <rect id="puzzle-bg-rect" x="10" y="10" width="860" height="480" rx="28" fill="#10251d" stroke="rgba(200,230,74,0.35)" stroke-width="2" />
        <g id="puzzle-tiles"></g>
        <text id="puz-leg-1" x="56" y="458" fill="#c8e64a" font-size="20" font-weight="800" font-family="Menlo, monospace"></text>
        <text id="puz-leg-2" x="824" y="458" text-anchor="end" fill="#ffd166" font-size="20" font-weight="800" font-family="Menlo, monospace"></text>
      </svg>
    </div>
  </div>

  <!-- Beat 2: Animated Border-Through-The-House Blueprint -->
  <div class="scene-layer" id="scene-house">
    <div style="display:flex;flex-direction:column;align-items:center;gap:20px;margin-top:${isVertical ? -150 : -50}px;">
      <div class="kicker" id="house-kicker"></div>
      <div class="big-title" id="house-title" style="font-size:${isVertical ? 60 : 52}px;"></div>
      <svg width="${isVertical ? 880 : 960}" height="${isVertical ? 600 : 420}" viewBox="0 0 880 540">
        <rect id="house-bg-rect" x="20" y="20" width="840" height="500" rx="28" fill="#10241c" stroke="rgba(200,230,74,0.32)" stroke-width="2" />
        <!-- Country tint halves -->
        <rect id="half-left" x="20" y="20" width="420" height="500" rx="28" fill="rgba(200,230,74,0.08)" />
        <rect id="half-right" x="440" y="20" width="420" height="500" rx="28" fill="rgba(255,209,102,0.08)" />
        <!-- Overhead house blueprint -->
        <g id="house-plan" stroke="#f4f1e8" stroke-width="4" fill="rgba(16,38,29,0.85)">
          <rect x="170" y="120" width="540" height="300" rx="10" />
          <line x1="170" y1="270" x2="430" y2="270" stroke-width="2.5" stroke-dasharray="6 6" />
          <line x1="490" y1="120" x2="490" y2="420" stroke-width="2.5" stroke-dasharray="6 6" />
          <!-- Front door marker -->
          <rect id="front-door" x="310" y="408" width="76" height="22" rx="4" fill="#c8e64a" stroke="none" />
        </g>
        <text x="230" y="205" fill="#d9e5dc" font-size="24" font-weight="700">KITCHEN</text>
        <text x="535" y="205" fill="#d9e5dc" font-size="24" font-weight="700">LIVING ROOM</text>
        <text x="230" y="355" fill="#d9e5dc" font-size="24" font-weight="700">FRONT DOOR</text>
        <text x="535" y="355" fill="#d9e5dc" font-size="24" font-weight="700">BEDROOM</text>
        <!-- Animated international border slicing diagonally through the house -->
        <path id="border-line" d="M 355 30 L 535 510" stroke="#c8e64a" stroke-width="10" stroke-linecap="round" stroke-dasharray="22 18" />
        <text id="house-left-tag" x="72" y="84" fill="#c8e64a" font-size="28" font-weight="800" font-family="Menlo, monospace"></text>
        <text id="house-right-tag" x="560" y="84" fill="#ffd166" font-size="28" font-weight="800" font-family="Menlo, monospace"></text>
        <g id="door-callout" opacity="0">
          <rect x="210" y="446" width="460" height="54" rx="27" fill="#c8e64a" />
          <text x="440" y="481" text-anchor="middle" fill="#0d1f17" font-size="22" font-weight="800">FRONT DOOR DECIDES YOUR COUNTRY</text>
        </g>
      </svg>
    </div>
  </div>

  <!-- Beat: Dynamic Fact & Origin Stat Card (for general borders) -->
  <div class="scene-layer" id="scene-fact">
    <div style="display:flex;flex-direction:column;align-items:center;gap:22px;margin-top:${isVertical ? -150 : -50}px;">
      <div class="kicker" id="fact-kicker"></div>
      <div class="stat-row">
        <span class="stat-big" id="fact-stat"></span>
        <span class="stat-label" id="fact-stat-label"></span>
      </div>
      <div class="fact-card-box" id="fact-box">
        <div id="fact-heading" style="font-family:Georgia,serif;font-size:${isVertical ? 46 : 38}px;line-height:1.22;color:#f6f4ec;"></div>
        <div class="sub-badge" id="fact-tag" style="margin-top:6px;"></div>
      </div>
    </div>
  </div>

  <!-- Beat: Dynamic Split-Border Comparison Diagram -->
  <div class="scene-layer" id="scene-split">
    <div style="display:flex;flex-direction:column;align-items:center;gap:20px;margin-top:${isVertical ? -150 : -50}px;">
      <div class="kicker" id="split-kicker"></div>
      <div class="big-title" id="split-title" style="font-size:${isVertical ? 58 : 50}px;"></div>
      <svg width="${isVertical ? 880 : 960}" height="${isVertical ? 580 : 420}" viewBox="0 0 880 540">
        <rect id="split-bg-rect" x="20" y="20" width="840" height="500" rx="28" fill="#10241c" stroke="rgba(200,230,74,0.35)" stroke-width="2" />
        <rect x="44" y="54" width="356" height="350" rx="22" fill="rgba(200,230,74,0.10)" stroke="rgba(200,230,74,0.45)" stroke-width="2" />
        <rect x="480" y="54" width="356" height="350" rx="22" fill="rgba(255,209,102,0.10)" stroke="rgba(255,209,102,0.45)" stroke-width="2" />
        <circle cx="222" cy="158" r="46" fill="rgba(200,230,74,0.18)" stroke="#c8e64a" stroke-width="3" />
        <text x="222" y="170" text-anchor="middle" fill="#c8e64a" font-size="34" font-weight="800">A</text>
        <circle cx="658" cy="158" r="46" fill="rgba(255,209,102,0.18)" stroke="#ffd166" stroke-width="3" />
        <text x="658" y="170" text-anchor="middle" fill="#ffd166" font-size="34" font-weight="800">B</text>
        <text id="split-left-title" x="222" y="262" text-anchor="middle" fill="#f6f4ec" font-size="30" font-weight="800" font-family="Menlo, monospace"></text>
        <text id="split-left-sub" x="222" y="312" text-anchor="middle" fill="#c8e64a" font-size="20" font-weight="700" font-family="Menlo, monospace"></text>
        <text id="split-right-title" x="658" y="262" text-anchor="middle" fill="#f6f4ec" font-size="30" font-weight="800" font-family="Menlo, monospace"></text>
        <text id="split-right-sub" x="658" y="312" text-anchor="middle" fill="#ffd166" font-size="20" font-weight="700" font-family="Menlo, monospace"></text>
        <path id="split-divider" d="M 440 42 L 440 416" stroke="#c8e64a" stroke-width="8" stroke-linecap="round" stroke-dasharray="18 14" />
        <g id="split-center-pill">
          <rect x="295" y="135" width="290" height="46" rx="23" fill="#091611" stroke="#c8e64a" stroke-width="2.5" />
          <text id="split-center-tag" x="440" y="165" text-anchor="middle" fill="#c8e64a" font-size="18" font-weight="800" font-family="Menlo, monospace"></text>
        </g>
        <g id="split-callout" opacity="0">
          <rect x="140" y="438" width="600" height="56" rx="28" fill="#c8e64a" />
          <text id="split-callout-text" x="440" y="474" text-anchor="middle" fill="#0d1f17" font-size="22" font-weight="800"></text>
        </g>
      </svg>
    </div>
  </div>

  <!-- Beat 3: Animated Timeline + Parallax Photo -->
  <div class="scene-layer" id="scene-timeline">
    <div style="display:flex;flex-direction:column;align-items:center;margin-top:${isVertical ? -150 : -50}px;">
      <div class="kicker" id="tl-kicker"></div>
      <div class="photo-card">
        <img id="tl-photo" alt="" />
        <div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(9,22,16,0.75) 0%,transparent 45%);"></div>
        <div id="tl-photo-title" style="position:absolute;left:28px;bottom:22px;font-family:Georgia,serif;font-size:${isVertical ? 44 : 36}px;color:#fff;"></div>
      </div>
      <div class="timeline-list" id="tl-list"></div>
    </div>
  </div>

  <!-- Beat 4: Kinetic Outro -->
  <div class="scene-layer" id="scene-outro">
    <div style="display:flex;flex-direction:column;align-items:center;gap:18px;margin-top:${isVertical ? -160 : -40}px;padding:0 54px;">
      <div id="outro-compass" style="width:124px;height:124px;border-radius:999px;border:3px solid #c8e64a;display:grid;place-items:center;font-size:62px;color:#c8e64a;background:rgba(200,230,74,0.12);">◎</div>
      <div class="kicker" id="outro-kicker"></div>
      <div class="big-title" id="outro-title"></div>
      <div class="sub-badge" id="outro-sub" style="background:#c8e64a;color:#0b1a13;font-size:${isVertical ? 30 : 24}px;padding:16px 34px;">GEONAUTSGUIDE.COM</div>
    </div>
  </div>

  <!-- Word-by-word Kinetic Captions -->
  <div class="caption-dock" id="caption-dock">
    <div class="caption-pill" id="caption-pill"></div>
  </div>

  <!-- Bottom Timeline Progress Bar -->
  <div class="progress-track"><div class="progress-fill" id="progress-fill"></div></div>
</div>

<script>
const DATA = ${payload};
const totalDuration = DATA.beats[DATA.beats.length - 1].end;

// Build 30 enclave puzzle tiles deterministically
const tilesEl = document.getElementById("puzzle-tiles");
const tileRects = [];
for (let i = 0; i < 30; i++) {
  const col = i % 6;
  const row = Math.floor(i / 6);
  const isCounter = i >= 22;
  const x = 68 + col * 126 + ((i * 19) % 18);
  const y = 48 + row * 74 + ((i * 11) % 12);
  const w = isCounter ? 76 : 96;
  const h = isCounter ? 44 : 52;
  const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  rect.setAttribute("x", x);
  rect.setAttribute("y", y);
  rect.setAttribute("width", w);
  rect.setAttribute("height", h);
  rect.setAttribute("rx", "10");
  rect.setAttribute("fill", isCounter ? "#ffd166" : "#c8e64a");
  rect.setAttribute("fill-opacity", "0.85");
  rect.setAttribute("stroke", "#0b1913");
  rect.setAttribute("stroke-width", "3");
  rect.setAttribute("opacity", "0");
  tilesEl.appendChild(rect);
  tileRects.push(rect);
}

// Pre-populate static labels
const story = DATA.story;
document.getElementById("tl-photo").src = story.imageDataUri || "";
document.getElementById("tl-photo-title").textContent = story.title;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOutCubic = (x) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

// Build chapter bar segments
const chapterBar = document.getElementById("chapter-bar");
const chapterFills = DATA.beats.map(() => {
  const seg = document.createElement("div");
  seg.className = "chapter-seg";
  const fill = document.createElement("div");
  fill.className = "chapter-seg-fill";
  seg.appendChild(fill);
  chapterBar.appendChild(seg);
  return fill;
});

// Pre-chunk captions into punchy 5-word lines per beat, locked to exact speech duration
const beatWords = DATA.beats.map((b) => {
  const words = b.narration.split(/\\s+/).filter(Boolean);
  const speechEnd = b.speechEnd || b.end;
  const totalChars = words.reduce((acc, w) => acc + Math.max(2, w.length), 0) || 1;
  let charCursor = 0;
  return words.map((w) => {
    const len = Math.max(2, w.length);
    const start = b.start + (charCursor / totalChars) * (speechEnd - b.start);
    charCursor += len;
    const end = b.start + (charCursor / totalChars) * (speechEnd - b.start);
    return { word: w, start, end };
  });
});

function renderCaptions(t, beatIdx) {
  const words = beatWords[beatIdx] || [];
  if (!words.length) return;
  let active = words.findIndex((w) => t >= w.start && t < w.end);
  if (active < 0) active = t < words[0].start ? 0 : words.length - 1;
  const chunkSize = 5;
  const chunkStart = Math.floor(active / chunkSize) * chunkSize;
  const slice = words.slice(chunkStart, chunkStart + chunkSize);
  const pill = document.getElementById("caption-pill");
  pill.innerHTML = slice
    .map((item, idx) => {
      const isCurrent = chunkStart + idx === active;
      return '<span class="cap-word' + (isCurrent ? ' is-active' : '') + '">' + item.word.replace(/</g, "&lt;") + '</span>';
    })
    .join("");
}

const sceneIds = {
  "map-zoom": "scene-map",
  "enclave-puzzle": "scene-puzzle",
  "house-blueprint": "scene-house",
  "fact-card": "scene-fact",
  "split-divide": "scene-split",
  "timeline-photo": "scene-timeline",
  "outro": "scene-outro",
};

window.__seek = function(t) {
  const progress = clamp01(t / totalDuration);
  document.getElementById("progress-fill").style.width = (progress * 100).toFixed(2) + "%";
  const gx = (-t * 14) % 72;
  const gy = (-t * 8) % 72;
  document.getElementById("grid-bg").style.backgroundPosition = gx.toFixed(1) + "px " + gy.toFixed(1) + "px";

  let beatIdx = DATA.beats.findIndex((b) => t >= b.start && t < b.end);
  if (beatIdx < 0) beatIdx = DATA.beats.length - 1;
  const beat = DATA.beats[beatIdx];
  const localT = clamp01((t - beat.start) / Math.max(0.1, beat.end - beat.start));

  // Update top story-style chapter bar
  chapterFills.forEach((fill, idx) => {
    if (idx < beatIdx) fill.style.width = "100%";
    else if (idx === beatIdx) fill.style.width = (localT * 100).toFixed(1) + "%";
    else fill.style.width = "0%";
  });

  // Animate coordinate HUD
  const latNow = story.lat * easeOutCubic(Math.min(1, t / 3.2));
  const lngNow = story.lng * easeOutCubic(Math.min(1, t / 3.2));
  document.getElementById("hud-coord").textContent =
    Math.abs(latNow).toFixed(2) + "° " + (latNow >= 0 ? "N" : "S") + " · " +
    Math.abs(lngNow).toFixed(2) + "° " + (lngNow >= 0 ? "E" : "W");

  // Hide all scenes, show active with crisp fade-in/out
  for (const id of Object.values(sceneIds)) {
    document.getElementById(id).style.opacity = "0";
  }
  const activeEl = document.getElementById(sceneIds[beat.kind]);
  const fadeIn = easeOutCubic(localT / 0.12);
  const fadeOut = beatIdx < DATA.beats.length - 1 ? easeOutCubic((1 - localT) / 0.08) : 1;
  activeEl.style.opacity = String(Math.min(fadeIn, fadeOut));

  if (beat.kind === "map-zoom") {
    const z = easeInOutCubic(localT);
    const viewW = 340 - z * 285; // 340 deg -> 55 deg zoom!
    const viewH = viewW * (DATA.height / DATA.width);
    const cx = story.lng * z;
    const cy = -story.lat * z;
    document.getElementById("map-svg").setAttribute(
      "viewBox",
      (cx - viewW / 2).toFixed(2) + " " + (cy - viewH / 2).toFixed(2) + " " + viewW.toFixed(2) + " " + viewH.toFixed(2)
    );
    const pinX = story.lng.toFixed(2);
    const pinY = (-story.lat).toFixed(2);
    document.getElementById("map-cross-h").setAttribute("y1", pinY);
    document.getElementById("map-cross-h").setAttribute("y2", pinY);
    document.getElementById("map-cross-v").setAttribute("x1", pinX);
    document.getElementById("map-cross-v").setAttribute("x2", pinX);
    const pin = document.getElementById("map-pin");
    pin.setAttribute("cx", pinX);
    pin.setAttribute("cy", pinY);
    pin.setAttribute("r", (viewW * 0.014).toFixed(2));
    const pulse = (t * 1.4) % 1;
    const r1 = document.getElementById("map-ring-1");
    r1.setAttribute("cx", pinX);
    r1.setAttribute("cy", pinY);
    r1.setAttribute("r", (viewW * (0.018 + pulse * 0.085)).toFixed(2));
    r1.setAttribute("stroke-opacity", (1 - pulse).toFixed(2));
    const pulse2 = (t * 1.4 + 0.5) % 1;
    const r2 = document.getElementById("map-ring-2");
    r2.setAttribute("cx", pinX);
    r2.setAttribute("cy", pinY);
    r2.setAttribute("r", (viewW * (0.018 + pulse2 * 0.085)).toFixed(2));
    r2.setAttribute("stroke-opacity", (1 - pulse2).toFixed(2));

    document.getElementById("map-kicker").textContent = beat.kicker;
    document.getElementById("map-title").textContent = beat.bigTitle;
    document.getElementById("map-sub").textContent = beat.subTitle;
    const pop = easeOutCubic(localT * 2.4);
    document.getElementById("map-title-box").style.transform = "translateY(" + ((1 - pop) * 44).toFixed(1) + "px) scale(" + (0.94 + pop * 0.06).toFixed(3) + ")";
  } else if (beat.kind === "enclave-puzzle") {
    document.getElementById("puz-kicker").textContent = beat.kicker;
    document.getElementById("puz-label").textContent = beat.statLabel;
    document.getElementById("puz-num").textContent = String(Math.round((beat.statNum || 30) * easeOutCubic(localT * 1.6)));
    document.getElementById("puz-leg-1").textContent = "■ " + (beat.leftLabel || "A") + " (22 ENCLAVES)";
    document.getElementById("puz-leg-2").textContent = "■ " + (beat.rightLabel || "B") + " (8 COUNTER-ENCLAVES)";
    tileRects.forEach((rect, i) => {
      const reveal = easeOutCubic((localT - i * 0.018) * 5.5);
      rect.setAttribute("opacity", reveal.toFixed(2));
      rect.setAttribute("transform", "translate(0," + ((1 - reveal) * 18).toFixed(1) + ")");
    });
  } else if (beat.kind === "house-blueprint") {
    document.getElementById("house-kicker").textContent = beat.kicker;
    document.getElementById("house-title").textContent = beat.bigTitle;
    document.getElementById("house-left-tag").textContent = "← " + beat.leftLabel;
    document.getElementById("house-right-tag").textContent = beat.rightLabel + " →";
    const lineLen = 520;
    const drawP = easeOutCubic(localT * 1.9);
    const borderLine = document.getElementById("border-line");
    borderLine.setAttribute("stroke-dasharray", (lineLen * drawP).toFixed(1) + " " + lineLen);
    document.getElementById("door-callout").setAttribute("opacity", easeOutCubic((localT - 0.35) * 3.5).toFixed(2));
  } else if (beat.kind === "fact-card") {
    document.getElementById("fact-kicker").textContent = beat.kicker;
    const rawNum = Number(beat.bigStat);
    document.getElementById("fact-stat").textContent = Number.isFinite(rawNum)
      ? String(Math.round(rawNum * easeOutCubic(localT * 1.8)))
      : beat.bigStat;
    document.getElementById("fact-stat-label").textContent = beat.statLabel;
    document.getElementById("fact-heading").textContent = beat.cardHeading;
    document.getElementById("fact-tag").textContent = beat.cardTag;
    const pop = easeOutCubic(localT * 2.2);
    document.getElementById("fact-box").style.transform = "translateY(" + ((1 - pop) * 32).toFixed(1) + "px)";
  } else if (beat.kind === "split-divide") {
    document.getElementById("split-kicker").textContent = beat.kicker;
    document.getElementById("split-title").textContent = beat.bigTitle;
    document.getElementById("split-left-title").textContent = beat.leftTitle;
    document.getElementById("split-left-sub").textContent = beat.leftSub;
    document.getElementById("split-right-title").textContent = beat.rightTitle;
    document.getElementById("split-right-sub").textContent = beat.rightSub;
    document.getElementById("split-center-tag").textContent = beat.centerTag;
    document.getElementById("split-callout-text").textContent = beat.calloutText;
    const lineLen = 380;
    const drawP = easeOutCubic(localT * 1.9);
    document.getElementById("split-divider").setAttribute("stroke-dasharray", (lineLen * drawP).toFixed(1) + " " + lineLen);
    document.getElementById("split-callout").setAttribute("opacity", easeOutCubic((localT - 0.35) * 3.5).toFixed(2));
  } else if (beat.kind === "timeline-photo") {
    document.getElementById("tl-kicker").textContent = beat.kicker;
    const scale = 1.0 + localT * 0.14;
    document.getElementById("tl-photo").style.transform = "scale(" + scale.toFixed(3) + ")";
    const tlList = document.getElementById("tl-list");
    const ms = beat.milestones || [];
    const activeMs = Math.min(ms.length - 1, Math.floor(localT * ms.length));
    tlList.innerHTML = ms
      .map((m, idx) => '<div class="tl-pill' + (idx <= activeMs ? ' is-lit' : '') + '">' + m + '</div>')
      .join("");
  } else if (beat.kind === "outro") {
    document.getElementById("outro-kicker").textContent = beat.kicker;
    document.getElementById("outro-title").textContent = beat.bigTitle;
    document.getElementById("outro-compass").style.transform = "rotate(" + (localT * 180).toFixed(1) + "deg)";
  }

  renderCaptions(t, beatIdx);
};

window.__seek(0);
</script>
</body>
</html>`;
}

function findFlowClips(workDir) {
  const clipsDir = path.join(workDir, "clips");
  if (!fs.existsSync(clipsDir)) return [];
  const all = fs
    .readdirSync(clipsDir)
    .filter((f) => !f.startsWith("."))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const videos = all.filter((f) => /\.(mp4|mov|webm)$/i.test(f));
  if (videos.length) return videos.map((f) => path.join(clipsDir, f));
  // Fallback: high-res editorial photos (e.g. free Wikimedia Commons) animated with smooth 30fps Ken Burns motion
  return all.filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f)).map((f) => path.join(clipsDir, f));
}

function isImageClip(filePath) {
  return /\.(jpg|jpeg|png|webp)$/i.test(filePath);
}

function buildFlowBackdrop({ clipFiles, beatsWithTiming, totalDuration, width, height, fps, outPath }) {
  const xfade = 0.35;
  const beatClipFiles = beatsWithTiming.map((beat, idx) => {
    if (clipFiles.length >= beatsWithTiming.length) return clipFiles[idx];
    if (clipFiles.length === 3 && beatsWithTiming.length === 5) {
      const order = [0, 2, 0, 1, 2];
      return clipFiles[order[idx]];
    }
    return clipFiles[idx % clipFiles.length];
  });

  const inputs = [];
  const filterParts = [];
  const segDurs = [];
  for (let i = 0; i < beatsWithTiming.length; i++) {
    const file = beatClipFiles[i];
    const beatDur = beatsWithTiming[i].end - beatsWithTiming[i].start;
    const isLast = i === beatsWithTiming.length - 1;
    const segDur = beatDur + (isLast ? 0.1 : xfade);
    segDurs.push(segDur);

    if (isImageClip(file)) {
      inputs.push("-loop", "1", "-t", segDur.toFixed(3), "-i", file);
      const frames = Math.max(30, Math.ceil(segDur * fps));
      // Smooth cinema slow-zoom & gentle pan across high-res photo at 30fps
      const zoomDir = i % 2 === 0
        ? `z='min(1.16,1.0+0.14*on/${frames})':x='iw/2-(iw/zoom/2)+(on/${frames}-0.5)*36':y='ih/2-(ih/zoom/2)'`
        : `z='max(1.0,1.16-0.14*on/${frames})':x='iw/2-(iw/zoom/2)-(on/${frames}-0.5)*36':y='ih/2-(ih/zoom/2)'`;
      filterParts.push(
        `[${i}:v]scale=${Math.round(width * 1.25)}:${Math.round(height * 1.25)}:force_original_aspect_ratio=increase,crop=${Math.round(width * 1.25)}:${Math.round(height * 1.25)},zoompan=${zoomDir}:d=1:s=${width}x${height}:fps=${fps},setsar=1,eq=brightness=-0.05:contrast=1.06:saturation=1.06,trim=duration=${segDur.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v${i}]`
      );
    } else {
      inputs.push("-stream_loop", "-1", "-i", file);
      const srcDur = probeDuration(file) || 8;
      const ptsFactor = srcDur < segDur && segDur / srcDur <= 1.28 ? (segDur / srcDur).toFixed(4) : "1.0000";
      filterParts.push(
        `[${i}:v]setpts=${ptsFactor}*PTS,scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps},setsar=1,eq=brightness=-0.04:contrast=1.06:saturation=1.06,trim=duration=${segDur.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v${i}]`
      );
    }
  }

  let finalLabel = "[v0]";
  if (beatsWithTiming.length > 1) {
    let prev = "[v0]";
    let timelineOffset = 0;
    for (let i = 1; i < beatsWithTiming.length; i++) {
      timelineOffset += segDurs[i - 1] - xfade;
      const next = i === beatsWithTiming.length - 1 ? "[vout]" : `[x${i}]`;
      filterParts.push(`${prev}[v${i}]xfade=transition=fade:duration=${xfade}:offset=${timelineOffset.toFixed(3)}${next}`);
      prev = next;
    }
    finalLabel = "[vout]";
  }

  execFileSync("ffmpeg", [
    "-y",
    "-loglevel", "error",
    ...inputs,
    "-filter_complex", filterParts.join(";"),
    "-map", finalLabel,
    "-an",
    "-t", totalDuration.toFixed(3),
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-preset", "fast",
    "-crf", "18",
    outPath,
  ]);
}

async function connectCdp(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const pages = await res.json();
      const target = pages.find((p) => p.type === "page" && p.webSocketDebuggerUrl);
      if (target) {
        const ws = new WebSocket(target.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
          ws.addEventListener("open", resolve, { once: true });
          ws.addEventListener("error", reject, { once: true });
        });
        return ws;
      }
    } catch {
      // wait for Chrome startup
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Could not connect to headless Chrome CDP.");
}

async function main() {
  const [, , series = "borders", slug = "baarle-nassau-baarle-hertog", variant = "vertical"] = process.argv;
  let story = null;
  let workDir = "";
  if (series === "custom") {
    const storyFile = path.resolve(slug);
    story = JSON.parse(fs.readFileSync(storyFile, "utf8"));
    workDir = story.workDir ? path.resolve(story.workDir) : path.dirname(storyFile);
  } else {
    story = loadStoryData(series, slug);
    workDir = path.join(OUT_ROOT, `${series}-${slug}`);
  }
  if (!story) {
    console.error(`Story not found: ${series} / ${slug}`);
    process.exit(1);
  }

  const audioDir = path.join(workDir, "motion-audio");
  fs.mkdirSync(audioDir, { recursive: true });

  // 1. Generate neural voiceover per beat with exact 0.24s breath pad so speech & visuals stay frame-locked
  const beatsWithTiming = [];
  const audioParts = [];
  const BEAT_PAD_SEC = 0.24;
  let cursor = 0;
  for (let i = 0; i < story.beats.length; i++) {
    const beat = story.beats[i];
    const mp3 = path.join(audioDir, `beat_${i + 1}.mp3`);
    await ensureNeuralVoice(beat.narration, mp3);
    const speechDur = probeDuration(mp3);
    const pad = i < story.beats.length - 1 ? BEAT_PAD_SEC : 0.35;
    beatsWithTiming.push({
      ...beat,
      start: cursor,
      speechEnd: cursor + speechDur,
      end: cursor + speechDur + pad,
    });
    cursor += speechDur + pad;
    audioParts.push({ mp3, pad });
  }
  const totalDuration = cursor;

  const voiceFile = path.join(audioDir, "voiceover.mp3");
  const concatInputs = audioParts.flatMap(({ mp3 }) => ["-i", mp3]);
  const filterSteps = audioParts
    .map(({ pad }, idx) => `[${idx}:a]aresample=44100,apad=pad_dur=${pad.toFixed(2)}[a${idx}]`)
    .join(";");
  const concatRefs = audioParts.map((_, idx) => `[a${idx}]`).join("");
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error",
    ...concatInputs,
    "-filter_complex", `${filterSteps};${concatRefs}concat=n=${audioParts.length}:v=0:a=1[out]`,
    "-map", "[out]",
    "-c:a", "libmp3lame", "-q:a", "3", voiceFile,
  ]);

  // 2. Check for Google Flow (Veo) B-roll clips in explainers/<series>-<slug>/clips/
  const isVertical = variant !== "landscape";
  const width = isVertical ? 1080 : 1920;
  const height = isVertical ? 1920 : 1080;
  const fps = 30;

  const flowClips = findFlowClips(workDir);
  const hasFlow = flowClips.length > 0;
  let flowBackdropPath = "";
  if (hasFlow) {
    flowBackdropPath = path.join(audioDir, `flow-backdrop-${variant}.mp4`);
    console.log(`🎥 Found ${flowClips.length} Google Flow clip(s) — assembling ${width}x${height} cinema backdrop...`);
    buildFlowBackdrop({
      clipFiles: flowClips,
      beatsWithTiming,
      totalDuration,
      width,
      height,
      fps,
      outPath: flowBackdropPath,
    });
  }

  // 3. Write self-contained motion HTML (transparent alpha layer when Flow clips exist)
  const htmlPath = path.join(workDir, `motion-${variant}.html`);
  const worldPath = buildWorldSvgPath();
  fs.writeFileSync(htmlPath, buildMotionHtml({ story, beatsWithTiming, worldPath, width, height, hasFlow }));

  // 4. Launch headless Chrome + pipe 30fps frames straight into FFmpeg
  const debugPort = 9333 + Math.floor(Math.random() * 400);
  const chrome = spawn(
    CHROME_BIN,
    [
      "--headless=new",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--no-sandbox",
      `--remote-debugging-port=${debugPort}`,
      `--window-size=${width},${height}`,
      "--hide-scrollbars",
      `file://${htmlPath}`,
    ],
    { stdio: "ignore" }
  );

  const customMusic = path.join(workDir, "music.mp3");
  const defaultMusic = path.join(PUBLIC_DIR, "audio", "guide-background.mp3");
  const musicFile = fs.existsSync(customMusic) ? customMusic : fs.existsSync(defaultMusic) ? defaultMusic : "";
  const outMp4 = path.join(workDir, isVertical ? "motion-vertical-9x16.mp4" : "motion-landscape-16x9.mp4");

  const ffArgs = ["-y", "-loglevel", "error"];
  let voiceIdx = 1;
  let musicIdx = 2;

  if (hasFlow) {
    // Input 0: Flow cinema backdrop, Input 1: Transparent RGBA PNG motion graphics, Input 2: Voiceover, Input 3: Music
    ffArgs.push(
      "-i", flowBackdropPath,
      "-f", "image2pipe",
      "-vcodec", "png",
      "-r", String(fps),
      "-i", "-",
      "-i", voiceFile
    );
    voiceIdx = 2;
    musicIdx = 3;
  } else {
    // Input 0: Opaque JPEG motion graphics, Input 1: Voiceover, Input 2: Music
    ffArgs.push(
      "-f", "image2pipe",
      "-vcodec", "mjpeg",
      "-r", String(fps),
      "-i", "-",
      "-i", voiceFile
    );
  }

  const filterGraph = [];
  let videoMap = "0:v";
  if (hasFlow) {
    filterGraph.push("[0:v][1:v]overlay=0:0:shortest=1,format=yuv420p[vout]");
    videoMap = "[vout]";
  }

  let audioMap = `${voiceIdx}:a`;
  if (musicFile) {
    ffArgs.push("-stream_loop", "-1", "-i", musicFile);
    filterGraph.push(
      `[${voiceIdx}:a]aresample=44100,volume=1.0[vo];[${musicIdx}:a]aresample=44100,volume=0.13,afade=t=in:st=0:d=1.0,afade=t=out:st=${Math.max(0, totalDuration - 1.5).toFixed(2)}:d=1.5[mu];[vo][mu]amix=inputs=2:duration=first:dropout_transition=2[aout]`
    );
    audioMap = "[aout]";
  }

  if (filterGraph.length) {
    ffArgs.push("-filter_complex", filterGraph.join(";"));
  }
  ffArgs.push(
    "-map", videoMap,
    "-map", audioMap,
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-preset", "medium",
    "-crf", "19",
    "-c:a", "aac",
    "-b:a", "192k",
    "-shortest",
    "-movflags", "+faststart",
    outMp4
  );

  const ffmpeg = spawn("ffmpeg", ffArgs, { stdio: ["pipe", "inherit", "inherit"] });

  try {
    const ws = await connectCdp(debugPort);
    let msgId = 0;
    const pending = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++msgId;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    if (hasFlow) {
      await send("Emulation.setDefaultBackgroundColorOverride", {
        color: { r: 0, g: 0, b: 0, a: 0 },
      });
    }
    await send("Page.enable");
    await new Promise((r) => setTimeout(r, 400));

    const totalFrames = Math.ceil(totalDuration * fps);
    console.log(
      `Rendering ${totalFrames} ${hasFlow ? "hybrid Flow + motion" : "motion"} frames (${totalDuration.toFixed(1)}s @ ${fps}fps, ${width}x${height})...`
    );

    const shotOpts = hasFlow ? { format: "png", omitBackground: true } : { format: "jpeg", quality: 90 };
    for (let f = 0; f < totalFrames; f++) {
      const t = f / fps;
      await send("Runtime.evaluate", { expression: `window.__seek(${t.toFixed(4)})` });
      const shot = await send("Page.captureScreenshot", shotOpts);
      const buf = Buffer.from(shot.data, "base64");
      if (!ffmpeg.stdin.write(buf)) {
        await new Promise((r) => ffmpeg.stdin.once("drain", r));
      }
    }
    ws.close();
  } finally {
    ffmpeg.stdin.end();
    chrome.kill("SIGKILL");
  }

  await new Promise((resolve, reject) => {
    ffmpeg.once("exit", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
  });

  console.log(`\n🎬 Motion explainer ready: ${outMp4}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
