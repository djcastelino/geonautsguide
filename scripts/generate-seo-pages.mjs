import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SKY_PRESET_CITIES } from "../src/data/skyCities.js";
import {
  MERIDIAN_SEO_CITIES,
  filterMeridianStops,
  formatLatitude,
  formatLongitude,
  formatRelativeDistance,
  getLandOceanStats,
} from "../src/utils/meridianMath.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "src", "data");
const PUBLIC_DIR = path.join(ROOT, "public");
const DIST_DIR = path.join(ROOT, "dist");
const SITE = "https://www.geonautsguide.com";
const TODAY = new Date().toISOString().slice(0, 10);

function readJson(filename) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, filename), "utf8"));
}

function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escXml(str = "") {
  return esc(str);
}

function slugify(str = "") {
  return String(str)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "item";
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeHtml(outDir, relUrlPath, html) {
  const cleanRel = relUrlPath.replace(/^\/+|\/+$/g, "");
  const targetDir = cleanRel ? path.join(outDir, cleanRel) : outDir;
  ensureDir(targetDir);
  fs.writeFileSync(path.join(targetDir, "index.html"), html, "utf8");
}

function localImgExists(relPath) {
  if (!relPath || !relPath.startsWith("/")) return false;
  return fs.existsSync(path.join(PUBLIC_DIR, relPath.replace(/^\/+/, "")));
}

function resolveConnectionImg(key) {
  if (!key) return "";
  if (key.startsWith("/")) return localImgExists(key) ? key : "";
  for (const ext of [".jpg", ".jpeg", ".png", ".webp"]) {
    const candidate = `/images/connections/${key}${ext}`;
    if (localImgExists(candidate)) return candidate;
  }
  return "";
}

function resolveLandmarkImg(lm) {
  if (lm.imageUrl && lm.imageUrl.startsWith("/")) {
    if (localImgExists(lm.imageUrl)) return lm.imageUrl;
  }
  const snake = String(lm.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  for (const ext of [".webp", ".jpg", ".jpeg", ".png"]) {
    const candidate = `/images/landmarks/${snake}${ext}`;
    if (localImgExists(candidate)) return candidate;
  }
  if (lm.imageUrl && /^https?:\/\//i.test(lm.imageUrl)) return lm.imageUrl;
  return "/icon-512.png";
}

function absImg(img) {
  if (!img) return `${SITE}/icon-512.png`;
  return /^https?:\/\//i.test(img) ? img : `${SITE}${img.startsWith("/") ? img : `/${img}`}`;
}

function pageShell({
  title,
  description,
  canonicalPath,
  image,
  jsonLd,
  eyebrow,
  h1,
  lead,
  bodyHtml,
  ctaHref,
  ctaLabel,
  relatedLinks = [],
  video = null,
}) {
  const canonical = `${SITE}${canonicalPath}`;
  const ogImg = absImg(image);
  const cleanTitle = String(title || "Geonauts Guide")
    .replace(/\s*[|—-]\s*Geonauts Guide\s*$/i, "")
    .trim();
  const rawDesc = String(description || "").replace(/\s+/g, " ").trim();
  const cleanDesc =
    rawDesc.length <= 158
      ? rawDesc
      : rawDesc.slice(0, 155).replace(/\s+\S*$/, "") + "…";
  const videoJsonLd = video?.youtubeId
    ? {
        "@context": "https://schema.org",
        "@type": "VideoObject",
        name: video.title || cleanTitle,
        description: video.description || cleanDesc,
        thumbnailUrl: [absImg(video.thumbnail || image), `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`],
        uploadDate: `${video.uploadDate || TODAY}T00:00:00Z`,
        duration: `PT${Math.max(10, Math.round(Number(video.durationSec) || 55))}S`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${video.youtubeId}`,
        contentUrl: `https://www.youtube.com/watch?v=${video.youtubeId}`,
        publisher: { "@type": "Organization", name: "Geonauts Guide", url: SITE },
      }
    : null;
  const videoEmbedHtml = video?.youtubeId
    ? `<section class="article-card" aria-label="60-Second Video Explainer">
        <p class="eyebrow" style="margin-bottom:6px;">🎬 60-Second Earth · Video Explainer</p>
        <h2>Watch: ${esc(video.title || cleanTitle)}</h2>
        <div class="lite-yt" data-yt="${esc(video.youtubeId)}" style="position:relative;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#0e1e18;cursor:pointer;margin-top:12px;" role="button" tabindex="0" aria-label="Play 60-second explainer video">
          <img src="${esc(video.thumbnail || `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`)}" alt="${esc(video.title || cleanTitle)}" style="width:100%;height:100%;object-fit:cover;display:block;" loading="lazy" />
          <span style="position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%);width:64px;height:64px;border-radius:999px;background:rgba(17,34,27,0.88);border:2px solid #c8e64a;color:#c8e64a;display:grid;place-items:center;font-size:24px;">▶</span>
        </div>
      </section>`
    : "";
  const relatedHtml = relatedLinks.length
    ? `<section class="related" aria-label="Keep exploring">
        <h2>Keep Exploring</h2>
        <div class="related-grid">
          ${relatedLinks
            .map(
              (r) =>
                `<a class="related-card" href="${esc(r.href)}">
                  <span class="related-meta">${esc(r.meta)}</span>
                  <strong>${esc(r.title)}</strong>
                </a>`
            )
            .join("\n")}
        </div>
      </section>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
  <link rel="apple-touch-icon" href="/icon-192.png" />
  <meta name="theme-color" content="#0b1612" />
  <title>${esc(cleanTitle)} | Geonauts Guide</title>
  <meta name="description" content="${esc(cleanDesc)}" />
  <link rel="canonical" href="${esc(canonical)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Geonauts Guide" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:title" content="${esc(cleanTitle)}" />
  <meta property="og:description" content="${esc(cleanDesc)}" />
  <meta property="og:image" content="${esc(ogImg)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(cleanTitle)}" />
  <meta name="twitter:description" content="${esc(cleanDesc)}" />
  <meta name="twitter:image" content="${esc(ogImg)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,500;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  ${videoJsonLd ? `<script type="application/ld+json">${JSON.stringify(videoJsonLd)}</script>` : ""}
  <script defer src="/api/umami-script" data-host-url="/api/umami" data-website-id="ba735871-038d-4bd1-9e74-af1da4dfc727"></script>
  <style>
    :root {
      --bg: #F6F4EE;
      --surface: #FFFFFF;
      --sand: #EDE9DF;
      --border: #DDD7C9;
      --ink: #1B1E1A;
      --muted: #53594F;
      --accent: #2D5A3D;
      --accent-dark: #20422C;
      --accent-soft: #E9F2EC;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      line-height: 1.65;
      -webkit-font-smoothing: antialiased;
    }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgba(246, 244, 238, 0.94);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--border);
    }
    .topbar-inner {
      max-width: 1080px;
      margin: 0 auto;
      padding: 14px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
    .brand {
      font-family: 'Lora', Georgia, serif;
      font-weight: 700;
      font-size: 19px;
      color: var(--ink);
      white-space: nowrap;
    }
    .nav {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 18px;
      font-size: 14px;
      font-weight: 600;
      min-width: 0;
      flex: 1 1 auto;
      overflow-x: auto;
    }
    .nav a { color: var(--muted); white-space: nowrap; }
    .nav a:hover { color: var(--ink); text-decoration: none; }
    .cta-nav {
      background: var(--accent);
      color: #fff;
      padding: 9px 16px;
      border-radius: 10px;
      font-size: 13.5px;
      font-weight: 600;
      white-space: nowrap;
      flex-shrink: 0;
      max-width: 220px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cta-nav:hover { background: var(--accent-dark); text-decoration: none; }
    main {
      max-width: 860px;
      margin: 0 auto;
      padding: 36px 20px 64px;
    }
    .eyebrow {
      font-size: 13px;
      font-weight: 600;
      color: var(--accent);
      margin: 0 0 10px;
    }
    h1 {
      font-family: 'Lora', Georgia, serif;
      font-size: clamp(2rem, 4.2vw, 3rem);
      line-height: 1.15;
      letter-spacing: -0.02em;
      margin: 0 0 14px;
      text-wrap: balance;
    }
    .lead {
      font-size: 18px;
      color: var(--muted);
      margin: 0 0 26px;
      max-width: 65ch;
    }
    .hero-fig {
      margin: 0 0 28px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      overflow: hidden;
    }
    .hero-fig img {
      display: block;
      width: 100%;
      max-height: 460px;
      object-fit: cover;
    }
    .hero-fig figcaption {
      padding: 12px 16px;
      font-size: 13px;
      color: var(--muted);
      border-top: 1px solid var(--border);
    }
    .article-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 28px;
      margin-bottom: 24px;
    }
    .article-card h2 {
      font-family: 'Lora', Georgia, serif;
      font-size: 22px;
      margin: 0 0 12px;
    }
    .article-card p { margin: 0 0 14px; font-size: 16px; }
    .article-card p:last-child { margin-bottom: 0; }
    .meta-line {
      font-size: 13.5px;
      color: var(--muted);
      margin-bottom: 18px;
    }
    .steps {
      list-style: none;
      padding: 0;
      margin: 16px 0 0;
      display: grid;
      gap: 14px;
    }
    .steps li {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px 18px;
    }
    .steps strong { display: block; margin-bottom: 4px; color: var(--ink); }
    details.quiz-box {
      background: var(--accent-soft);
      border: 1px solid #C3DACB;
      border-radius: 14px;
      padding: 18px 20px;
      margin: 20px 0;
    }
    details.quiz-box summary {
      cursor: pointer;
      font-weight: 700;
      color: var(--accent-dark);
      font-size: 15px;
    }
    .quiz-options {
      margin: 10px 0 14px;
      padding-left: 20px;
      color: var(--ink);
    }
    .takeaway {
      font-family: 'Lora', Georgia, serif;
      font-size: 19px;
      font-style: italic;
      color: var(--ink);
      background: var(--sand);
      border-radius: 14px;
      padding: 18px 22px;
      margin-top: 18px;
    }
    .cta-box {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 24px 28px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin: 28px 0;
    }
    .cta-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: var(--accent);
      color: #fff;
      font-weight: 700;
      font-size: 15px;
      padding: 12px 20px;
      border-radius: 12px;
      white-space: nowrap;
    }
    .cta-btn:hover { background: var(--accent-dark); text-decoration: none; }
    .hero-launch {
      background: linear-gradient(135deg, #FFFFFF 0%, #EEF5F0 100%);
      border: 1px solid #C3DACB;
      border-radius: 18px;
      padding: 18px 20px;
      margin: 0 0 24px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 6px 20px rgba(27, 30, 26, 0.05);
    }
    .hero-launch-kicker {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--accent-dark);
    }
    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }
    .audio-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: var(--surface);
      color: var(--ink);
      border: 1.5px solid var(--accent);
      font-family: inherit;
      font-weight: 700;
      font-size: 14.5px;
      padding: 11px 18px;
      border-radius: 12px;
      cursor: pointer;
      white-space: nowrap;
    }
    .audio-btn:hover { background: var(--accent-soft); }
    .audio-btn.is-playing { background: var(--accent-soft); border-color: var(--accent-dark); color: var(--accent-dark); }
    .ghost-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: transparent;
      color: var(--accent-dark);
      border: 1px solid var(--border);
      font-weight: 600;
      font-size: 14px;
      padding: 11px 15px;
      border-radius: 12px;
      white-space: nowrap;
    }
    .ghost-btn:hover { border-color: var(--accent); background: var(--surface); text-decoration: none; }
    .audio-status {
      display: none;
      font-size: 13.5px;
      color: var(--accent-dark);
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid #C3DACB;
      border-radius: 10px;
      padding: 9px 12px;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .audio-status.visible { display: flex; }
    .sticky-dock {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      z-index: 30;
      background: rgba(246, 244, 238, 0.96);
      backdrop-filter: blur(10px);
      border-top: 1px solid var(--border);
      box-shadow: 0 -4px 18px rgba(27, 30, 26, 0.08);
    }
    .sticky-dock-inner {
      max-width: 980px;
      margin: 0 auto;
      padding: 10px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .sticky-dock-label {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--ink);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sticky-dock-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
      min-width: 0;
      max-width: 100%;
    }
    .sticky-dock .audio-btn { padding: 8px 12px; font-size: 13px; flex-shrink: 0; }
    .sticky-dock .cta-btn {
      padding: 9px 14px;
      font-size: 13.5px;
      max-width: 240px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .compare-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      margin: 0 0 24px;
    }
    @media (max-width: 680px) {
      .compare-grid { grid-template-columns: 1fr; }
      .nav { display: none; }
      .article-card { padding: 20px; }
      .sticky-dock-label { display: none; }
      .sticky-dock-inner { justify-content: center; }
      .hero-actions .cta-btn, .hero-actions .audio-btn { width: 100%; justify-content: center; }
    }
    .related { margin-top: 40px; }
    .related h2 {
      font-family: 'Lora', Georgia, serif;
      font-size: 22px;
      margin: 0 0 14px;
    }
    .related-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 12px;
    }
    .related-card {
      display: block;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px;
      color: var(--ink);
    }
    .related-card:hover { border-color: var(--accent); text-decoration: none; }
    .related-meta {
      display: block;
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 4px;
    }
    footer {
      max-width: 1080px;
      margin: 0 auto;
      padding: 24px 20px 88px;
      border-top: 1px solid var(--border);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      font-size: 13px;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="/">Geonauts Guide</a>
      <nav class="nav" aria-label="Explore sections">
        <a href="/explore/">Atlas Directory</a>
        <a href="/?view=cityguess">Daily City Guess</a>
        <a href="/?view=whyhere">Why Here?</a>
        <a href="/?view=classroom">Classroom Bell-Ringer</a>
      </nav>
      <a class="cta-nav" href="${esc(ctaHref || "/")}" data-umami-event="explore_launch_globe" data-umami-event-pos="topbar">${esc(ctaLabel && ctaLabel.length <= 26 ? ctaLabel : "Open in 3D Atlas")}</a>
    </div>
  </header>
  <main>
    <p class="eyebrow">${esc(eyebrow)}</p>
    <h1>${esc(h1)}</h1>
    <p class="lead">${esc(lead)}</p>
    <section class="hero-launch" aria-label="Interactive actions">
      <div class="hero-launch-kicker">Interactive 3D Earth Edition · Free · No Login</div>
      <div class="hero-actions">
        <a class="cta-btn" href="${esc(ctaHref || "/")}" data-umami-event="explore_launch_globe" data-umami-event-pos="hero" data-umami-event-page="${esc(canonicalPath)}">🌍 ${esc(ctaLabel || "Launch Interactive 3D Globe")} →</a>
        <button type="button" class="audio-btn" id="geo-listen-btn">🎧 Listen to Quick Audio</button>
        ${ctaHref === "/?view=cityguess" ? "" : `<a class="ghost-btn" href="/?view=cityguess" data-umami-event="explore_to_cityguess" data-umami-event-pos="hero">🎯 Play Daily City Guess</a>`}
      </div>
      <div class="audio-status" id="geo-audio-status" role="status" aria-live="polite">
        <span id="geo-audio-msg">Preparing audio story…</span>
        <a href="${esc(ctaHref || "/")}" style="font-weight:700;" data-umami-event="explore_launch_globe" data-umami-event-pos="after_audio">Explore on 3D Globe →</a>
      </div>
    </section>
    ${videoEmbedHtml}
    ${bodyHtml}
    <div class="cta-box">
      <div>
        <strong>Continue in the Interactive 3D Atlas</strong>
        <div style="font-size:14px;color:var(--muted);margin-top:3px;">Spin the 3D Earth, hear full landmark audio tours, and play today’s 6-clue City Guess—free, no login required.</div>
      </div>
      <a class="cta-btn" href="${esc(ctaHref || "/")}" data-umami-event="explore_launch_globe" data-umami-event-pos="bottom">${esc(ctaLabel || "Launch Interactive Guide")} →</a>
    </div>
    ${relatedHtml}
  </main>
  <div class="sticky-dock" role="region" aria-label="Quick app launch">
    <div class="sticky-dock-inner">
      <span class="sticky-dock-label">${esc(h1)}</span>
      <div class="sticky-dock-actions">
        <button type="button" class="audio-btn" id="geo-dock-audio-btn">🎧 Audio</button>
        <a class="cta-btn" href="${esc(ctaHref || "/")}" data-umami-event="explore_launch_globe" data-umami-event-pos="dock">🌍 ${esc(ctaLabel && ctaLabel.length <= 28 ? ctaLabel : "Open in 3D Atlas")} →</a>
      </div>
    </div>
  </div>
  <script>
  (function() {
    var listenBtn = document.getElementById('geo-listen-btn');
    var dockBtn = document.getElementById('geo-dock-audio-btn');
    var statusEl = document.getElementById('geo-audio-status');
    var msgEl = document.getElementById('geo-audio-msg');
    if (!listenBtn) return;
    var audio = null;
    var audioUrl = null;
    var loading = false;
    var speakingFallback = false;

    function buildSummary() {
      var h1 = (document.querySelector('main h1') || {}).textContent || '';
      var lead = (document.querySelector('main .lead') || {}).textContent || '';
      var take = (document.querySelector('.takeaway') || {}).textContent || '';
      var firstP = (document.querySelector('.article-card p') || {}).textContent || '';
      var parts = [h1, lead, take || firstP].filter(Boolean).join('. ');
      return parts.replace(/\\s+/g, ' ').trim().slice(0, 680);
    }

    function setLabels(playing, label) {
      var mainText = playing ? '⏸ Pause Audio Story' : '🎧 Listen to Quick Audio';
      var dockText = playing ? '⏸ Pause' : '🎧 Audio';
      listenBtn.textContent = label || mainText;
      if (dockBtn) dockBtn.textContent = dockText;
      listenBtn.classList.toggle('is-playing', playing);
      if (dockBtn) dockBtn.classList.toggle('is-playing', playing);
    }

    function showStatus(text) {
      if (!statusEl || !msgEl) return;
      msgEl.textContent = text;
      statusEl.classList.add('visible');
    }

    function trackPlay() {
      try {
        if (window.umami && typeof window.umami.track === 'function') {
          window.umami.track('explore_audio_played', { path: window.location.pathname });
        }
      } catch (e) {}
    }

    async function toggleAudio() {
      if (loading) return;
      if (speakingFallback && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        speakingFallback = false;
        setLabels(false);
        showStatus('Audio paused.');
        return;
      }
      if (audio) {
        if (!audio.paused) {
          audio.pause();
          setLabels(false);
          showStatus('Audio paused.');
        } else {
          audio.play();
          setLabels(true);
          showStatus('Playing quick geographic audio briefing…');
        }
        return;
      }

      loading = true;
      setLabels(false, '⏳ Loading Audio…');
      showStatus('Preparing your audio briefing…');
      trackPlay();
      var summary = buildSummary();
      var dlgEl = document.getElementById('geo-dialogue-json');
      var speechPayload = { text: summary, voice: 'en-US-AndrewNeural', rate: 1 };
      if (dlgEl) {
        try {
          var parsedDlg = JSON.parse(dlgEl.textContent || '[]');
          if (Array.isArray(parsedDlg) && parsedDlg.length) {
            speechPayload = { dialogue: parsedDlg, rate: 1 };
          }
        } catch (e) {}
      }
      try {
        var res = await fetch('/api/speech', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(speechPayload)
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var blob = await res.blob();
        audioUrl = URL.createObjectURL(blob);
        audio = new Audio(audioUrl);
        audio.onended = function() {
          setLabels(false);
          showStatus('Audio finished! Want to spin the interactive 3D globe next?');
        };
        audio.onerror = function() {
          setLabels(false);
          showStatus('Tap Open Interactive 3D Globe to hear full landmark tours.');
        };
        await audio.play();
        setLabels(true);
        showStatus('Playing quick geographic audio briefing…');
      } catch (err) {
        if ('speechSynthesis' in window) {
          var u = new SpeechSynthesisUtterance(summary);
          u.rate = 1.0;
          u.onend = function() {
            speakingFallback = false;
            setLabels(false);
            showStatus('Audio finished! Explore the full 3D globe next.');
          };
          speakingFallback = true;
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(u);
          setLabels(true);
          showStatus('Playing audio briefing…');
        } else {
          setLabels(false);
          showStatus('Open the Interactive 3D Globe to hear full audio tours.');
        }
      } finally {
        loading = false;
      }
    }

    listenBtn.addEventListener('click', toggleAudio);
    if (dockBtn) dockBtn.addEventListener('click', toggleAudio);
    document.querySelectorAll('.lite-yt[data-yt]').forEach(function(box) {
      function mount() {
        var id = box.getAttribute('data-yt');
        if (!id) return;
        var iframe = document.createElement('iframe');
        iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.allowFullscreen = true;
        iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;';
        box.innerHTML = '';
        box.appendChild(iframe);
      }
      box.addEventListener('click', mount, { once: true });
      box.addEventListener('keydown', function(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mount(); } }, { once: true });
    });
  })();
  </script>
  <footer>
    <span>© ${new Date().getFullYear()} Geonauts Guide · Interactive World Geography</span>
    <span>
      <a href="/explore/">Full Atlas</a> ·
      <a href="/explore/teachers/">Teacher &amp; School Kit</a> ·
      <a href="/explore/classroom/">Bell-Ringer</a> ·
      <a href="/?view=cityguess">Daily City Guess</a> ·
      <a href="https://play.google.com/store/apps/details?id=com.geonautsguide.twa" target="_blank" rel="noopener noreferrer">Google Play App</a> ·
      <a href="/privacy-policy.html">Privacy</a>
    </span>
  </footer>
</body>
</html>`;
}

function main() {
  const outRoot = fs.existsSync(DIST_DIR) ? DIST_DIR : PUBLIC_DIR;
  const landmarks = readJson("landmarks.json").landmarks || [];
  const whyHere = readJson("why-here.json") || [];
  const throughTime = readJson("through-time.json") || [];
  const connections = readJson("connections.json") || [];
  const journeys = readJson("journeys.json") || [];
  const footsteps = fs.existsSync(path.join(DATA_DIR, "footsteps365.json")) ? readJson("footsteps365.json") : [];
  const borders = fs.existsSync(path.join(DATA_DIR, "bordersOddities.json")) ? readJson("bordersOddities.json") : [];
  const witwFile = path.join(PUBLIC_DIR, "data", "where-in-world-365.json");
  const whereInWorld = fs.existsSync(witwFile) ? JSON.parse(fs.readFileSync(witwFile, "utf8")) : [];
  const explainerFile = path.join(DATA_DIR, "explainerVideos.json");
  const publishedVideos = (fs.existsSync(explainerFile) ? JSON.parse(fs.readFileSync(explainerFile, "utf8")) : []).filter(
    (v) => v && typeof v.youtubeId === "string" && /^[A-Za-z0-9_-]{11}$/.test(v.youtubeId.trim())
  );
  const videoMap = new Map(publishedVideos.map((v) => [`${v.series}:${v.slug}`, v]));
  const trendingFile = path.join(DATA_DIR, "trendingEarth.json");
  const trendingStories = fs.existsSync(trendingFile) ? JSON.parse(fs.readFileSync(trendingFile, "utf8")) : [];

  const sitemapUrls = [
    { loc: `${SITE}/`, priority: "1.0", changefreq: "daily" },
    { loc: `${SITE}/explore/`, priority: "0.95", changefreq: "weekly" },
    { loc: `${SITE}/explore/where-in-the-world/`, priority: "0.95", changefreq: "daily" },
    { loc: `${SITE}/explore/classroom/`, priority: "0.95", changefreq: "weekly" },
    { loc: `${SITE}/explore/teachers/`, priority: "0.95", changefreq: "weekly" },
    { loc: `${SITE}/explore/footsteps/`, priority: "0.95", changefreq: "daily" },
    { loc: `${SITE}/explore/borders/`, priority: "0.95", changefreq: "weekly" },
    { loc: `${SITE}/explore/today/`, priority: "0.95", changefreq: "daily" },
    { loc: `${SITE}/explore/landmarks/`, priority: "0.90", changefreq: "weekly" },
    { loc: `${SITE}/explore/why-here/`, priority: "0.90", changefreq: "weekly" },
    { loc: `${SITE}/explore/through-time/`, priority: "0.90", changefreq: "weekly" },
    { loc: `${SITE}/explore/connections/`, priority: "0.90", changefreq: "weekly" },
    { loc: `${SITE}/explore/journeys/`, priority: "0.90", changefreq: "weekly" },
  ];
  const pinterestItems = [];

  // 1. Landmarks (126)
  const lmLinks = landmarks.map((lm) => {
    const slug = slugify(lm.id || lm.name);
    return { lm, slug, href: `/explore/landmarks/${slug}/` };
  });
  lmLinks.forEach(({ lm, slug, href }, idx) => {
    const img = resolveLandmarkImg(lm);
    const title = `${lm.name} (${lm.country}) — Geography, History & Audio Story`;
    const desc = (lm.description || lm.significance || `Discover ${lm.name} in ${lm.country} on Geonauts Guide.`).slice(0, 158);
    const metaBits = [lm.city, lm.country, lm.category, lm.year].filter(Boolean).join(" · ");
    const related = lmLinks
      .slice(idx + 1, idx + 7)
      .concat(lmLinks.slice(0, Math.max(0, 6 - (lmLinks.length - idx - 1))))
      .slice(0, 6)
      .map((x) => ({ href: x.href, title: x.lm.name, meta: `${x.lm.country || "World"} · Landmark` }));

    const bodyHtml = `
      <figure class="hero-fig">
        <img src="${esc(img)}" alt="${esc(lm.name)} in ${esc(lm.country || "")}" loading="eager" />
        <figcaption>${esc(metaBits || lm.name)}</figcaption>
      </figure>
      <article class="article-card">
        <div class="meta-line">${esc(metaBits)}</div>
        <h2>Why ${esc(lm.name)} Matters</h2>
        <p>${esc(lm.description || "")}</p>
        ${lm.significance ? `<p>${esc(lm.significance)}</p>` : ""}
        ${lm.didYouKnow ? `<div class="takeaway">Did you know? ${esc(lm.didYouKnow)}</div>` : ""}
        ${lm.explorerNotes ? `<p style="margin-top:16px;color:var(--muted);"><strong>Explorer note:</strong> ${esc(lm.explorerNotes)}</p>` : ""}
      </article>
    `;
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "TouristAttraction",
      name: lm.name,
      description: desc,
      url: `${SITE}${href}`,
      image: absImg(img),
      address: { "@type": "PostalAddress", addressLocality: lm.city || "", addressCountry: lm.country || "" },
    };
    writeHtml(
      outRoot,
      href,
      pageShell({
        title,
        description: desc,
        canonicalPath: href,
        image: img,
        jsonLd,
        eyebrow: `World Landmark · ${lm.country || ""}`,
        h1: lm.name,
        lead: lm.description || "",
        bodyHtml,
        ctaHref: "/?view=grid",
        ctaLabel: "Listen to the Audio Story",
        relatedLinks: related,
      })
    );
    sitemapUrls.push({ loc: `${SITE}${href}`, priority: "0.8", changefreq: "monthly" });
    if (img.startsWith("/images/") && pinterestItems.length < 35) {
      pinterestItems.push({
        title: `${lm.name}, ${lm.country} — Remarkable World Geography`,
        link: `${SITE}${href}`,
        description: `${lm.description || ""} ${lm.didYouKnow || ""} Explore the interactive audio guide on Geonauts Guide.`,
        image: absImg(img),
      });
    }
  });

  // 2. Why Here? (100)
  const whLinks = whyHere.map((item) => ({
    item,
    slug: slugify(item.id || item.name),
    href: `/explore/why-here/${slugify(item.id || item.name)}/`,
  }));
  whLinks.forEach(({ item, href }, idx) => {
    const img = resolveConnectionImg(item.image) || "/icon-512.png";
    const title = `Why Was ${item.name} Built Here? (${item.country}) — ${item.title}`;
    const desc = `${item.deck || ""} Discover the geographic forces that created ${item.name}, ${item.country}.`.trim().slice(0, 158);
    const stepsHtml = Array.isArray(item.steps)
      ? `<ol class="steps">${item.steps
          .map(
            (st, i) =>
              `<li><strong>${i + 1}. ${esc(typeof st === "string" ? `Geographic Factor ${i + 1}` : st.title || st.label || `Step ${i + 1}`)}</strong><span>${esc(typeof st === "string" ? st : st.text || st.body || st.detail || "")}</span></li>`
          )
          .join("")}</ol>`
      : "";
    const opts = Array.isArray(item.options) ? item.options : [];
    const correctAnswer = opts[Number(item.correct)] || "";
    const bodyHtml = `
      ${img !== "/icon-512.png" ? `<figure class="hero-fig"><img src="${esc(img)}" alt="${esc(item.name)}, ${esc(item.country)}" /><figcaption>${esc(item.name)}, ${esc(item.country)} · ${esc(item.theme || "Geography")}</figcaption></figure>` : ""}
      <article class="article-card">
        <h2>${esc(item.question || `Why did ${item.name} grow here?`)}</h2>
        ${opts.length ? `<ol class="quiz-options">${opts.map((o) => `<li>${esc(o)}</li>`).join("")}</ol>` : ""}
        ${correctAnswer ? `<details class="quiz-box"><summary>Tap to reveal the geographic answer</summary><p style="margin-top:10px;"><strong>Answer: ${esc(correctAnswer)}</strong></p></details>` : ""}
        <h2 style="margin-top:22px;">How Geography Shaped ${esc(item.name)}</h2>
        ${stepsHtml}
        ${item.takeaway ? `<div class="takeaway">${esc(item.takeaway)}</div>` : ""}
      </article>
    `;
    const related = whLinks
      .slice(idx + 1, idx + 7)
      .concat(whLinks.slice(0, Math.max(0, 6 - (whLinks.length - idx - 1))))
      .slice(0, 6)
      .map((x) => ({ href: x.href, title: `Why ${x.item.name}? ${x.item.title}`, meta: `${x.item.country} · Why Here?` }));

    writeHtml(
      outRoot,
      href,
      pageShell({
        title,
        description: desc,
        canonicalPath: href,
        image: img,
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: title,
          description: desc,
          image: absImg(img),
          url: `${SITE}${href}`,
          publisher: { "@type": "Organization", name: "Geonauts Guide" },
        },
        eyebrow: `Why Here? · ${item.country} · ${item.theme || "Urban Geography"}`,
        h1: `Why Was ${item.name} Built Here?`,
        lead: `${item.title} ${item.deck || ""}`.trim(),
        bodyHtml,
        ctaHref: `/?view=whyhere&city=${encodeURIComponent(item.id || "")}`,
        ctaLabel: `Open ${item.name} Interactive Diagram`,
        relatedLinks: related,
        video: videoMap.get(`whyhere:${item.id}`) || null,
      })
    );
    sitemapUrls.push({ loc: `${SITE}${href}`, priority: "0.85", changefreq: "monthly" });
    if (img.startsWith("/images/") && pinterestItems.length < 70) {
      pinterestItems.push({
        title: `Why Was ${item.name} Built Here? — ${item.title}`,
        link: `${SITE}${href}`,
        description: `${item.deck || ""} ${item.takeaway || ""} Explore the interactive diagram on Geonauts Guide.`,
        image: absImg(img),
      });
    }
  });

  // 3. Through Time (100)
  const ttLinks = throughTime.map((item) => ({
    item,
    slug: slugify(item.id || item.name),
    href: `/explore/through-time/${slugify(item.id || item.name)}/`,
  }));
  ttLinks.forEach(({ item, href }, idx) => {
    const modImg = resolveConnectionImg(item.modernPath || item.modernImage) || "/icon-512.png";
    const arcImg = resolveConnectionImg(item.archivePath || item.archiveImage);
    const title = `${item.name} Through Time (${item.country}) — ${item.title}`;
    const desc = (item.deck || item.changed || `Compare historical and modern ${item.name}, ${item.country}.`).slice(0, 158);
    const erasHtml = Array.isArray(item.eras)
      ? `<ol class="steps">${item.eras
          .map(
            (e) =>
              `<li><strong>${esc(e.year || e.period || e.label || "")}${e.title ? ` — ${esc(e.title)}` : ""}</strong><span>${esc(e.text || e.summary || e.detail || "")}</span></li>`
          )
          .join("")}</ol>`
      : "";
    const mediaHtml =
      arcImg && modImg !== "/icon-512.png"
        ? `<div class="compare-grid">
             <figure class="hero-fig" style="margin:0;"><img src="${esc(arcImg)}" alt="${esc(item.archiveTitle || item.name + ' archive')}" /><figcaption>Then (${esc(item.archiveDate || "Archive")}) · ${esc(item.archiveTitle || item.name)}</figcaption></figure>
             <figure class="hero-fig" style="margin:0;"><img src="${esc(modImg)}" alt="${esc(item.modernTitle || item.name + ' today')}" /><figcaption>Now · ${esc(item.modernTitle || item.name)}</figcaption></figure>
           </div>`
        : modImg !== "/icon-512.png"
        ? `<figure class="hero-fig"><img src="${esc(modImg)}" alt="${esc(item.name)}" /><figcaption>${esc(item.modernTitle || item.name)}</figcaption></figure>`
        : "";
    const bodyHtml = `
      ${mediaHtml}
      <article class="article-card">
        <h2>What Changed &amp; What Endured</h2>
        ${item.changed ? `<p><strong>What changed:</strong> ${esc(item.changed)}</p>` : ""}
        ${item.persisted ? `<p><strong>What persisted:</strong> ${esc(item.persisted)}</p>` : ""}
        ${item.notice ? `<div class="takeaway">Look closely: ${esc(item.notice)}</div>` : ""}
        ${erasHtml ? `<h2 style="margin-top:24px;">${esc(item.name)} Across the Centuries</h2>${erasHtml}` : ""}
      </article>
    `;
    const related = ttLinks
      .slice(idx + 1, idx + 7)
      .concat(ttLinks.slice(0, Math.max(0, 6 - (ttLinks.length - idx - 1))))
      .slice(0, 6)
      .map((x) => ({ href: x.href, title: `${x.item.name} Through Time`, meta: `${x.item.country} · Then & Now` }));

    writeHtml(
      outRoot,
      href,
      pageShell({
        title,
        description: desc,
        canonicalPath: href,
        image: modImg,
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: title,
          description: desc,
          image: absImg(modImg),
          url: `${SITE}${href}`,
          publisher: { "@type": "Organization", name: "Geonauts Guide" },
        },
        eyebrow: `Through Time · ${item.country}`,
        h1: `${item.name} Through Time`,
        lead: `${item.title} ${item.deck || ""}`.trim(),
        bodyHtml,
        ctaHref: `/?view=throughtime&city=${encodeURIComponent(item.id || "")}`,
        ctaLabel: `Compare ${item.name} Then & Now`,
        relatedLinks: related,
      })
    );
    sitemapUrls.push({ loc: `${SITE}${href}`, priority: "0.85", changefreq: "monthly" });
    if (modImg.startsWith("/images/") && pinterestItems.length < 100) {
      pinterestItems.push({
        title: `${item.name} Then vs. Now — ${item.title}`,
        link: `${SITE}${href}`,
        description: `${item.deck || ""} ${item.changed || ""} Compare archival & modern photography on Geonauts Guide.`,
        image: absImg(modImg),
      });
    }
  });

  // 4. Hidden Planet Connections (100)
  const connLinks = connections.map((item) => ({
    item,
    slug: slugify(item.id || item.title),
    href: `/explore/connections/${slugify(item.id || item.title)}/`,
  }));
  connLinks.forEach(({ item, href }, idx) => {
    const img =
      resolveConnectionImg(item.from?.image) ||
      resolveConnectionImg(item.to?.image) ||
      resolveConnectionImg(item.id) ||
      "/icon-512.png";
    const title = `${item.title} — Hidden Earth Connection (${item.category || "Geography"})`;
    const desc = `${item.teaser || ""} ${item.takeaway || ""}`.trim().slice(0, 158);
    const opts = Array.isArray(item.options) ? item.options : [];
    const correctAnswer = opts[Number(item.correct)] || "";
    const stepsHtml = Array.isArray(item.steps)
      ? `<ol class="steps">${item.steps
          .map(
            (st, i) =>
              `<li><strong>${i + 1}. ${esc(typeof st === "string" ? `Link ${i + 1}` : st.title || st.label || `Step ${i + 1}`)}</strong><span>${esc(typeof st === "string" ? st : st.text || st.body || st.detail || "")}</span></li>`
          )
          .join("")}</ol>`
      : "";
    const placesLine = [item.from?.name, item.to?.name].filter(Boolean).join(" → ");
    const bodyHtml = `
      ${img !== "/icon-512.png" ? `<figure class="hero-fig"><img src="${esc(img)}" alt="${esc(item.title)}" /><figcaption>${esc(placesLine || item.title)}</figcaption></figure>` : ""}
      <article class="article-card">
        ${placesLine ? `<div class="meta-line">Connected places: ${esc(placesLine)}</div>` : ""}
        <h2>${esc(item.question || item.title)}</h2>
        ${opts.length ? `<ol class="quiz-options">${opts.map((o) => `<li>${esc(o)}</li>`).join("")}</ol>` : ""}
        ${correctAnswer ? `<details class="quiz-box"><summary>Tap to reveal the hidden connection</summary><p style="margin-top:10px;"><strong>${esc(correctAnswer)}</strong>${item.reveal ? ` — ${esc(item.reveal)}` : ""}</p></details>` : ""}
        ${stepsHtml}
        ${item.takeaway ? `<div class="takeaway">${esc(item.takeaway)}</div>` : ""}
      </article>
    `;
    const related = connLinks
      .slice(idx + 1, idx + 7)
      .concat(connLinks.slice(0, Math.max(0, 6 - (connLinks.length - idx - 1))))
      .slice(0, 6)
      .map((x) => ({ href: x.href, title: x.item.title, meta: x.item.category || "Planet Connection" }));

    writeHtml(
      outRoot,
      href,
      pageShell({
        title,
        description: desc,
        canonicalPath: href,
        image: img,
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: title,
          description: desc,
          image: absImg(img),
          url: `${SITE}${href}`,
          publisher: { "@type": "Organization", name: "Geonauts Guide" },
        },
        eyebrow: `Planet Connections · ${item.category || "Earth Systems"}`,
        h1: item.title,
        lead: item.teaser || "",
        bodyHtml,
        ctaHref: "/?view=connections",
        ctaLabel: "Explore Interactive Connections Map",
        relatedLinks: related,
        video: videoMap.get(`connections:${item.id}`) || null,
      })
    );
    sitemapUrls.push({ loc: `${SITE}${href}`, priority: "0.8", changefreq: "monthly" });
  });

  // 5. Global Journeys (100)
  const jLinks = journeys.map((item) => ({
    item,
    slug: slugify(item.id || item.name),
    href: `/explore/journeys/${slugify(item.id || item.name)}/`,
  }));
  jLinks.forEach(({ item, href }, idx) => {
    const img = resolveConnectionImg(item.stops?.[0]?.image) || resolveConnectionImg(item.id) || "/icon-512.png";
    const title = `${item.name}: ${item.title} — Global Geography Journey`;
    const desc = (item.intro || `Trace the global story of ${item.name} across continents on Geonauts Guide.`).slice(0, 158);
    const stopsHtml = Array.isArray(item.stops)
      ? `<ol class="steps">${item.stops
          .map(
            (st, i) =>
              `<li><strong>Stop ${i + 1}: ${esc(st.place || st.city || st.name || "")}${st.era ? ` (${esc(st.era)})` : ""}</strong><span>${esc(st.story || st.text || st.summary || "")}</span></li>`
          )
          .join("")}</ol>`
      : "";
    const bodyHtml = `
      ${img !== "/icon-512.png" ? `<figure class="hero-fig"><img src="${esc(img)}" alt="${esc(item.name)}" /><figcaption>${esc(item.name)} — ${esc(item.title)}</figcaption></figure>` : ""}
      <article class="article-card">
        <h2>Follow the Route Around the World</h2>
        <p>${esc(item.intro || "")}</p>
        ${stopsHtml}
      </article>
    `;
    const related = jLinks
      .slice(idx + 1, idx + 7)
      .concat(jLinks.slice(0, Math.max(0, 6 - (jLinks.length - idx - 1))))
      .slice(0, 6)
      .map((x) => ({ href: x.href, title: `${x.item.name}: ${x.item.title}`, meta: "Global Journey" }));

    writeHtml(
      outRoot,
      href,
      pageShell({
        title,
        description: desc,
        canonicalPath: href,
        image: img,
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: title,
          description: desc,
          image: absImg(img),
          url: `${SITE}${href}`,
          publisher: { "@type": "Organization", name: "Geonauts Guide" },
        },
        eyebrow: "Follow the Journey · Trade & Culture",
        h1: `${item.name}: ${item.title}`,
        lead: item.intro || "",
        bodyHtml,
        ctaHref: "/?view=journey",
        ctaLabel: "Follow Interactive Journey",
        relatedLinks: related,
      })
    );
    sitemapUrls.push({ loc: `${SITE}${href}`, priority: "0.75", changefreq: "monthly" });
  });


  // 5b. 365 Footsteps of History (/explore/footsteps/<slug>/ + hub)
  const fsLinks = footsteps.map((f) => ({ f, href: `/explore/footsteps/${f.slug}/` }));
  fsLinks.forEach(({ f, href }, idx) => {
    const img = localImgExists(f.image) ? f.image : "/icon-512.png";
    const title = `${f.name} (${f.lifespan}) — 3D Geographic Trail & History | Geonauts Guide`;
    const desc = `${f.tagline}. Follow ${f.name}'s 4 historic stops (${f.stops.map((s) => s.place).join(" → ")}) on an interactive 3D globe.`.slice(0, 158);
    const stopsHtml = `<ol class="steps">${f.stops
      .map(
        (st) =>
          `<li><strong>Stop ${st.order}: ${esc(st.place)} (${esc(st.year)} · ${esc(st.role)})</strong><span>${esc(st.story)}</span></li>`
      )
      .join("")}</ol>`;
    const bodyHtml = `
      ${img !== "/icon-512.png" ? `<figure class="hero-fig"><img src="${esc(img)}" alt="${esc(f.name)} — ${esc(f.tagline)}" loading="eager" /><figcaption>${esc(f.dateLabel)} · ${esc(f.era)} · ${esc(f.lifespan)}</figcaption></figure>` : ""}
      <article class="article-card">
        <div class="meta-line">${esc(f.dateLabel)} · Day ${f.dayOfYear} of 365 · ${esc(f.category)} · ${esc(f.region)}</div>
        <h2>How Geography Shaped ${esc(f.name)}</h2>
        <p>${esc(f.hook)}</p>
        ${stopsHtml}
        <div class="takeaway">Geographic Impact: ${esc(f.geographicImpact)}</div>
      </article>
    `;
    const related = fsLinks
      .slice(idx + 1, idx + 7)
      .concat(fsLinks.slice(0, Math.max(0, 6 - (fsLinks.length - idx - 1))))
      .slice(0, 6)
      .map((x) => ({ href: x.href, title: x.f.name, meta: `${x.f.dateLabel} · ${x.f.category}` }));
    writeHtml(
      outRoot,
      href,
      pageShell({
        title,
        description: desc,
        canonicalPath: href,
        image: img,
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Person",
          name: f.name,
          description: f.tagline,
          image: absImg(img),
          url: `${SITE}${href}`,
        },
        eyebrow: `365 Footsteps of History · ${f.dateLabel}`,
        h1: `${f.name} — Geographic Footsteps`,
        lead: f.tagline,
        bodyHtml,
        ctaHref: `/?view=footsteps&figure=${encodeURIComponent(f.slug)}`,
        ctaLabel: `Explore ${f.name} on 3D Globe`,
        relatedLinks: related,
      })
    );
    sitemapUrls.push({ loc: `${SITE}${href}`, priority: "0.80", changefreq: "monthly" });
    if (img !== "/icon-512.png" && idx < 60) {
      pinterestItems.push({
        title: `${f.name} (${f.dateLabel}) — 365 Footsteps of History`,
        link: `${SITE}${href}`,
        description: `${f.hook} Follow all 4 stops on the interactive 3D Earth globe at GeonautsGuide.com.`,
        image: absImg(img),
      });
    }
  });
  if (fsLinks.length) {
    writeHtml(
      outRoot,
      "/explore/footsteps/",
      pageShell({
        title: "365 Footsteps of History — Interactive 3D Globe Trailblazers | Geonauts Guide",
        description: "Explore 365 real historical explorers, scientists, cartographers, and trailblazers pinned across an interactive 3D Earth globe—one for every day of the year.",
        canonicalPath: "/explore/footsteps/",
        image: localImgExists(fsLinks[0].f.image) ? fsLinks[0].f.image : "/icon-512.png",
        jsonLd: { "@context": "https://schema.org", "@type": "CollectionPage", name: "365 Footsteps of History", url: `${SITE}/explore/footsteps/` },
        eyebrow: "365 Historical Figures · Jan 1 – Dec 31",
        h1: "365 Footsteps of History",
        lead: "One iconic explorer, scientist, cartographer, or world-shaper for every day of the calendar—each mapped across 4 real coordinates on an interactive 3D Earth.",
        bodyHtml: `<article class="article-card"><h2>All ${fsLinks.length} Historical Trails</h2><div class="related-grid">${fsLinks.map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.f.dateLabel)} · ${esc(x.f.category)}</span><strong>${esc(x.f.name)}</strong></a>`).join("")}</div></article>`,
        ctaHref: "/?view=footsteps",
        ctaLabel: "Launch Interactive 3D Globe",
      })
    );
  }


  // 5c. Borders & Geographic Oddities (/explore/borders/<slug>/ + hub)
  const bLinks = borders.map((b) => ({ b, href: `/explore/borders/${b.slug}/` }));
  bLinks.forEach(({ b, href }, idx) => {
    const img = localImgExists(b.image) ? b.image : "/icon-512.png";
    const title = `${b.title} — Borders & Geographic Oddities | Geonauts Guide`;
    const desc = `${b.weirdFact}. ${b.hook}`.slice(0, 158);
    const stepsHtml = `<ol class="steps">${(b.whyItExists || [])
      .map((st) => `<li><strong>${esc(st.title)}</strong><span>${esc(st.text)}</span></li>`)
      .join("")}</ol>`;
    const bodyHtml = `
      <article class="article-card">
        <img class="hero-img" src="${esc(img)}" alt="${esc(b.title)}" loading="eager" />
        <div class="meta-pills">
          <span class="pill">${esc(b.category)}</span>
          <span class="pill">${esc(b.countries.join(" · "))}</span>
          <span class="pill">${esc(b.weirdFact)}</span>
        </div>
        <p class="lead" style="margin-top:12px;">${esc(b.hook)}</p>
        <h2>Why Does This Border Oddity Exist?</h2>
        ${stepsHtml}
        <div class="takeaway"><strong>Can You Visit?</strong> ${esc(b.travelerNote)}</div>
      </article>
    `;
    const related = bLinks
      .filter((x) => x.b.slug !== b.slug)
      .slice(idx % Math.max(1, bLinks.length - 6), (idx % Math.max(1, bLinks.length - 6)) + 6)
      .map((x) => ({ href: x.href, title: x.b.title, meta: `${x.b.countries.join(" / ")} · ${x.b.weirdFact}` }));
    writeHtml(
      outRoot,
      href,
      pageShell({
        title,
        description: desc,
        canonicalPath: href,
        image: img,
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Place",
          name: b.title,
          description: desc,
          geo: { "@type": "GeoCoordinates", latitude: b.lat, longitude: b.lng },
          url: `${SITE}${href}`,
        },
        eyebrow: `Borders & Geographic Oddities · ${b.category}`,
        h1: b.title,
        lead: b.subtitle,
        bodyHtml,
        ctaHref: `/?view=borders&oddity=${encodeURIComponent(b.slug)}`,
        ctaLabel: `Explore ${b.title.split(":")[0]} on 3D Globe`,
        relatedLinks: related,
        video: videoMap.get(`borders:${b.slug}`) || null,
      })
    );
    sitemapUrls.push({ loc: `${SITE}${href}`, priority: "0.85", changefreq: "monthly" });
    if (localImgExists(b.image)) {
      pinterestItems.push({
        title: `${b.title} — ${b.weirdFact}`,
        link: `${SITE}${href}`,
        description: `${b.hook} Explore this real border oddity on a 3D Earth globe at GeonautsGuide.com.`,
        image: `${SITE}${b.image}`,
      });
    }
  });
  if (bLinks.length) {
    writeHtml(
      outRoot,
      "/explore/borders/",
      pageShell({
        title: "40 Weirdest Borders & Geographic Oddities on Earth (3D Globe) | Geonauts Guide",
        description: "Explore 40 real-world enclaves, time-zone paradoxes, split towns, unclaimed lands, and tri-points on an interactive 3D Earth globe.",
        canonicalPath: "/explore/borders/",
        image: localImgExists(bLinks[0].b.image) ? bLinks[0].b.image : "/icon-512.png",
        jsonLd: { "@context": "https://schema.org", "@type": "CollectionPage", name: "Borders & Geographic Oddities", url: `${SITE}/explore/borders/` },
        eyebrow: "Political & Physical Geography · 40 Real Map Quirks",
        h1: "Borders & Geographic Oddities",
        lead: "Enclaves inside enclaves, buildings sliced by international borders, 21-hour jumps across two miles, and lands no country claims—mapped on a 3D Earth.",
        bodyHtml: `<article class="article-card"><h2>All ${bLinks.length} Border &amp; Map Oddities</h2><div class="related-grid">${bLinks.map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.b.category)} · ${esc(x.b.weirdFact)}</span><strong>${esc(x.b.title)}</strong></a>`).join("")}</div></article>`,
        ctaHref: "/?view=borders",
        ctaLabel: "Launch 3D Borders Globe",
      })
    );
  }


  // 5e. Where in the World? 365 Daily Real Photo Detective (/explore/where-in-the-world/<slug>/ + hub)
  const whSlugSet = new Set(whLinks.map((x) => x.slug));
  const ttSlugSet = new Set(ttLinks.map((x) => x.slug));
  const witwLinks = whereInWorld.map((w) => ({ w, href: `/explore/where-in-the-world/${w.slug}/` }));
  witwLinks.forEach(({ w, href }, idx) => {
    const img = localImgExists(w.image) ? w.image : "/icon-512.png";
    const title = `Where in the World? Day ${w.dayOfYear} (${w.dateLabel}): ${w.city}, ${w.country} | Geonauts Guide`;
    const desc = `Can you identify this real-world photograph from ${w.dateLabel} (Day ${w.dayOfYear}/365)? Try progressive photo zoom, 3 visual clues, a 3D globe pin drop, and Claire & Andrew podcast.`;
    const hintsHtml = (w.hints || []).map((h, i) => `<li><strong>Clue ${i + 1}</strong><span>${esc(h)}</span></li>`).join("");
    const vcHtml = (w.visualClues || []).map((v, i) => `<li><strong>Visual Clue #${i + 1}</strong><span>${esc(v)}</span></li>`).join("");
    const turnsHtml = (w.podcastDialogue || [])
      .map((t) => `<li style="padding:6px 0;"><strong>${esc(t.speaker)}:</strong> <span>${esc(t.line)}</span></li>`)
      .join("");
    const safeDlgJson = JSON.stringify(w.podcastDialogue || []).replace(/</g, "\u003c");
    const bodyHtml = `
      <figure class="hero-fig">
        <img src="${esc(img)}" alt="Where in the World Day ${w.dayOfYear} (${esc(w.dateLabel)}) — real travel photograph in ${esc(w.city)}, ${esc(w.country)}" loading="eager" />
        <figcaption>Day ${w.dayOfYear} of 365 · ${esc(w.dateLabel)} · Difficulty: ${esc(w.difficulty || "medium")} · Photo: ${esc(w.credit || "Wikimedia Commons")} (${esc(w.license || "Open License")})</figcaption>
      </figure>
      <article class="article-card">
        <div class="meta-line">Day ${w.dayOfYear} / 365 · ${esc(w.dateLabel)} · ${esc(w.continent)} · ${esc(w.difficulty)}</div>
        <h2>Play Detective: Progressive Clues</h2>
        <p>Study the real photograph above carefully before opening the answer below. Ready to drop a pin on the 3D Earth or type your city guess? Launch the interactive zoom challenge above.</p>
        <ol class="steps">${hintsHtml}</ol>
        <details class="quiz-box">
          <summary>Try Guessing First! Tap to reveal the city &amp; visual answer</summary>
          <p style="margin-top:10px;"><strong>Answer: ${esc(w.city)}, ${esc(w.country)}</strong> (${esc(w.continent)})</p>
          <p style="margin-top:6px;"><strong>Water &amp; Setting:</strong> ${esc(w.waterFeature || "")} · <strong>Population:</strong> ${esc(w.population || "")}</p>
          <p style="margin-top:6px;"><strong>Signature Identity:</strong> ${esc(w.famousFor || "")}</p>
        </details>
      </article>
      <article class="article-card">
        <h2>3 Visual Clues Inside This Frame</h2>
        <ol class="steps">${vcHtml}</ol>
        <h2>Why ${esc(w.city)} Looks Like This</h2>
        <p>${esc(w.whyHereNote || "")}</p>
        ${w.funFact ? `<div class="takeaway"><strong>Fun Fact:</strong> ${esc(w.funFact)}</div>` : ""}
      </article>
      <article class="article-card">
        <h2>Claire &amp; Andrew · 2-Voice Visual Detective Podcast</h2>
        <p style="color:var(--muted);font-size:14px;">Press <strong>Listen to Quick Audio</strong> above (or in the bottom bar) to hear Claire &amp; Andrew host today’s breakdown.</p>
        <ul style="list-style:none;padding:0;margin:10px 0 0;">${turnsHtml}</ul>
        <script type="application/json" id="geo-dialogue-json">${safeDlgJson}</script>
        <p style="margin-top:14px;font-size:12.5px;color:var(--muted);">
          Authentic photo by ${esc(w.credit || "Wikimedia Commons")} ·
          ${w.licenseUrl ? `<a href="${esc(w.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(w.license || "License")}</a>` : esc(w.license || "Open License")}
          ${w.sourceUrl ? ` · <a href="${esc(w.sourceUrl)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons Source ↗</a>` : ""}
        </p>
      </article>
    `;
    const related = [];
    if (w.whyHereId && whSlugSet.has(slugify(w.whyHereId))) {
      related.push({ href: `/explore/why-here/${slugify(w.whyHereId)}/`, title: `Why Was ${w.city} Built Here?`, meta: `${w.country} · Interactive Site & Situation` });
    }
    if (w.throughTimeId && ttSlugSet.has(slugify(w.throughTimeId))) {
      related.push({ href: `/explore/through-time/${slugify(w.throughTimeId)}/`, title: `${w.city} Through Time`, meta: `${w.country} · Historical Transformation` });
    }
    for (let step = 1; step <= 4 && related.length < 6; step++) {
      const nextItem = witwLinks[(idx + step) % witwLinks.length];
      related.push({ href: nextItem.href, title: `Day ${nextItem.w.dayOfYear}: ${nextItem.w.city}, ${nextItem.w.country}`, meta: `${nextItem.w.dateLabel} · ${nextItem.w.difficulty}` });
    }
    related.push({ href: "/explore/where-in-the-world/", title: "365 Where in the World Archive", meta: "Browse Jan 1 – Dec 31 Photos" });
    writeHtml(
      outRoot,
      href,
      pageShell({
        title,
        description: desc.slice(0, 158),
        canonicalPath: href,
        image: img,
        jsonLd: {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Quiz",
              name: `Where in the World? Day ${w.dayOfYear} (${w.dateLabel})`,
              about: { "@type": "Place", name: `${w.city}, ${w.country}`, geo: { "@type": "GeoCoordinates", latitude: w.lat, longitude: w.lng } },
              url: `${SITE}${href}`,
            },
            (() => {
              const rawCredit = (w.credit || "Wikimedia Commons").trim();
              const licLabel = (w.license || "CC BY-SA 4.0").trim();
              const licLower = licLabel.toLowerCase();
              const fallbackLicUrl = licLower.includes("public domain")
                ? "https://creativecommons.org/publicdomain/mark/1.0/"
                : licLower.includes("cc0")
                ? "https://creativecommons.org/publicdomain/zero/1.0/"
                : licLower.includes("by-sa 3.0")
                ? "https://creativecommons.org/licenses/by-sa/3.0/"
                : licLower.includes("by 3.0")
                ? "https://creativecommons.org/licenses/by/3.0/"
                : licLower.includes("by 2.0")
                ? "https://creativecommons.org/licenses/by/2.0/"
                : "https://creativecommons.org/licenses/by-sa/4.0/";
              const resolvedLic = (w.licenseUrl || "").trim() || fallbackLicUrl;
              const srcUrl = (w.sourceUrl || "").trim();
              const acquirePage = /^https?:\/\//i.test(srcUrl) && !/\.(webp|jpe?g|png|gif)(\?|$)/i.test(srcUrl)
                ? srcUrl
                : `${SITE}${href}`;
              const isOrg = /wikimedia|geonauts|commons|nasa|archive|museum|program|wikipedia/i.test(rawCredit);
              const notice = licLower.includes("public domain")
                ? `Public domain (${rawCredit})`
                : `© ${rawCredit} (${licLabel})`;
              return {
                "@type": "ImageObject",
                contentUrl: absImg(img),
                url: absImg(img),
                creator: {
                  "@type": isOrg ? "Organization" : "Person",
                  name: rawCredit,
                },
                creditText: rawCredit,
                copyrightNotice: notice,
                license: resolvedLic,
                acquireLicensePage: acquirePage,
              };
            })(),
          ],
        },
        eyebrow: `Where in the World? · Day ${w.dayOfYear} of 365 · ${w.dateLabel}`,
        h1: `Where in the World? ${w.dateLabel} Mystery — ${w.city}, ${w.country}`,
        lead: `Real street photography visual detective challenge: zoom out across 3 clues, drop a pin within 175 km on the 3D Earth, and hear Claire & Andrew decode ${w.city}.`,
        bodyHtml,
        ctaHref: `/?view=whereintheworld&day=${w.dayOfYear}`,
        ctaLabel: `Play Day ${w.dayOfYear} Photo & 3D Globe Challenge`,
        relatedLinks: related.slice(0, 6),
      })
    );
    sitemapUrls.push({ loc: `${SITE}${href}`, priority: "0.85", changefreq: "monthly" });
  });

  if (witwLinks.length) {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const groupsHtml = monthNames
      .map((mName) => {
        const subset = witwLinks.filter((x) => (x.w.dateLabel || "").startsWith(mName));
        if (!subset.length) return "";
        return `<article class="article-card"><h2>${mName} Daily Photo Challenges (${subset.length})</h2><div class="related-grid">${subset
          .map(
            (x) =>
              `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">Day ${x.w.dayOfYear} · ${esc(x.w.dateLabel)} · ${esc(x.w.difficulty)}</span><strong>${esc(x.w.city)}, ${esc(x.w.country)}</strong></a>`
          )
          .join("")}</div></article>`;
      })
      .join("");
    writeHtml(
      outRoot,
      "/explore/where-in-the-world/",
      pageShell({
        title: "Where in the World? 365 Daily Real Photo Geography Game & Archive | Geonauts Guide",
        description: "Play a fresh real-world street photograph mystery every day of the year—progressive zoom, 3 visual detective clues, 3D Earth pin drop, and 2-voice Claire & Andrew podcasts.",
        canonicalPath: "/explore/where-in-the-world/",
        image: witwLinks.find((x) => x.w.dayOfYear === 343)?.w.image || witwLinks[0].w.image,
        jsonLd: { "@context": "https://schema.org", "@type": "CollectionPage", name: "Where in the World 365 Daily Photo Archive", url: `${SITE}/explore/where-in-the-world/` },
        eyebrow: "365 Daily Real Photos · Jan 1 – Dec 31",
        h1: "Where in the World? 365-Day Photo Archive",
        lead: "Every single day of the year unlocks an authentic open-licensed street photograph from a different world city—test your eye with 3 zoom levels, a 3D Earth pin drop, and a two-host detective podcast.",
        bodyHtml: groupsHtml,
        ctaHref: "/?view=whereintheworld",
        ctaLabel: "Play Today’s Real Photo Challenge",
      })
    );
  }

  // 5d. On This Day in Geography Hub (/explore/today/)
  writeHtml(
    outRoot,
    "/explore/today/",
    pageShell({
      title: "On This Day in Geography — Daily 3D Trailblazer, Border Oddity & Bell-Ringer | Geonauts Guide",
      description: "Explore a fresh daily geography dispatch for every date of the year: today's 365 Footsteps 3D trailblazer, weird border oddity, city origin story, and 5-minute teacher bell-ringer.",
      canonicalPath: "/explore/today/",
      image: localImgExists(bLinks[0]?.b?.image) ? bLinks[0].b.image : "/icon-512.png",
      jsonLd: { "@context": "https://schema.org", "@type": "WebPage", name: "On This Day in Geography", url: `${SITE}/explore/today/` },
      eyebrow: "Daily Geography Dispatch · 365 Calendar Days",
      h1: "On This Day in Geography",
      lead: "A fresh daily briefing pairing today's historical explorer on a 3D Earth, a real-world border oddity, a city origin essay, and a 5-minute zero-login classroom warm-up.",
      bodyHtml: `<article class="article-card"><h2>What Is Inside Today’s Dispatch?</h2><ol class="steps"><li><strong>Today’s 365 Footsteps Trailblazer</strong><span>One real historical explorer, scientist, or cartographer pinned across 4 geographic coordinates on a spinning 3D Earth.</span></li><li><strong>Today’s Border &amp; Map Oddity</strong><span>One enclave, time-zone quirk, split town, or unclaimed territory—with traveler tips and political geography takeaways.</span></li><li><strong>Today’s 5-Minute Classroom Bell-Ringer</strong><span>Ready to project on any Smartboard with built-in timer, voting, and printable exit ticket.</span></li></ol></article>`,
      ctaHref: "/?view=today",
      ctaLabel: "Open Today’s Interactive Dispatch",
      relatedLinks: [
        { href: "/explore/where-in-the-world/", title: "Where in the World? 365 Real Photos", meta: "Daily Photo + 3D Globe Challenge" },
        { href: "/explore/footsteps/", title: "365 Footsteps of History (3D Globe)", meta: "Jan 1 – Dec 31 Calendar" },
        { href: "/explore/borders/", title: "40 Borders & Geographic Oddities", meta: "Enclaves, Time Zones & Tri-Points" },
        { href: "/explore/classroom/", title: "5-Minute Classroom Bell-Ringer", meta: "700+ Prompts · Printable Exit Tickets" },
      ],
    })
  );

  // 6. Classroom Bell-Ringer SEO Landing Page (/explore/classroom/)
  writeHtml(
    outRoot,
    "/explore/classroom/",
    pageShell({
      title: "Free 5-Minute Geography Bell-Ringer for Classrooms (No Login)",
      description:
        "Project a free, zero-login 5-minute geography warm-up with built-in timer, 700+ visual & 3D globe mysteries, class voting options, and step-by-step reasoning.",
      canonicalPath: "/explore/classroom/",
      image: "/icon-512.png",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "LearningResource",
        name: "Geonauts 5-Minute Classroom Geography Bell-Ringer",
        educationalLevel: "Middle School, High School",
        isAccessibleForFree: true,
        url: `${SITE}/explore/classroom/`,
      },
      eyebrow: "For Geography & Social Studies Teachers · Free & Zero Login",
      h1: "5-Minute Classroom Geography Bell-Ringer",
      lead: "Start every class period with an intriguing real-world geography mystery—projector-sized text, built-in 5-minute countdown timer, 700+ verified prompts, C3 & AP Human Geography tags, Mon–Fri routine, and printable 1-page exit tickets, and instant answer reveal.",
      bodyHtml: `
        <article class="article-card">
          <h2>How the 5-Minute Warm-Up Works</h2>
          <ol class="steps">
            <li><strong>Minutes 1–2 · Class Vote</strong><span>Project one visual geography question (Why was London built here? How does Sahara dust feed the Amazon?) and let students vote A, B, or C by show of hands.</span></li>
            <li><strong>Minutes 3–4 · Geographic Reveal</strong><span>Click Reveal Answer to walk through 3 crisp, evidence-based geographic steps and the core takeaway.</span></li>
            <li><strong>Minute 5 · Pair-Share Prompt</strong><span>Wrap up with a 1-minute discussion prompt connecting the day's place to broader human and physical geography.</span></li>
          </ol>
          <div class="takeaway">700+ ready-to-project mysteries across Why Cities Exist, 365 Footsteps of History (3D Globe), Borders & Geographic Oddities, Hidden Earth Connections, and Urban Design—aligned to C3 Social Studies & AP Human Geography, with 1-click printable exit tickets and zero student login.</div>
        </article>
      `,
      ctaHref: "/?view=classroom",
      ctaLabel: "Launch Classroom Bell-Ringer Now",
      relatedLinks: whLinks.slice(0, 6).map((x) => ({
        href: x.href,
        title: `Why Was ${x.item.name} Built Here?`,
        meta: `${x.item.country} · Sample Bell-Ringer`,
      })),
    })
  );

  // 6b. Teacher & School Partnership Kit SEO Landing Page (/explore/teachers/)
  writeHtml(
    outRoot,
    "/explore/teachers/",
    pageShell({
      title: "Geography Teacher & School Partnership Kit — Free C3 & APHG Curriculum Tools",
      description:
        "Free, zero-login geography teaching kit for grades 6–12 & AP Human Geography: 700+ 5-minute bell-ringers, 365 3D Earth trails, C3 & APHG standards matrix, printable principal brief, and zero-PII FERPA/COPPA privacy.",
      canonicalPath: "/explore/teachers/",
      image: "/icon-512.png",
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "LearningResource",
            name: "Geonauts Guide Teacher & School Partnership Kit",
            description: "Free zero-login geography curriculum kit with 700+ 5-minute bell-ringers, 365 3D Earth historical trails, and 40 border oddities aligned to C3 Social Studies and AP Human Geography.",
            educationalLevel: "Middle School, High School, AP Human Geography",
            isAccessibleForFree: true,
            url: `${SITE}/explore/teachers/`,
            provider: { "@type": "Organization", name: "Geonauts Guide", url: SITE },
          },
          {
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: "Does Geonauts Guide require student logins or collect student data?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "No. Geonauts Guide requires zero student accounts, collects zero personally identifiable information (PII), and works immediately on school Chromebooks, SmartBoards, iPads, and Android tablets.",
                },
              },
              {
                "@type": "Question",
                name: "Which geography standards does Geonauts Guide align to?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "Modules map directly to the C3 Framework for Social Studies (D2.Geo.1 through D2.Geo.7), AP Human Geography CED Units 1, 3, 4, and 6, and NCGE National Geography Standards for grades 6–12.",
                },
              },
              {
                "@type": "Question",
                name: "How can a school or district partner with Geonauts Guide?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "Teachers, department chairs, and district curriculum directors can print the 1-page Principal Adoption Brief or email geonautsguide@gmail.com to request a free school pilot, teacher walkthrough, or custom regional geography prompts.",
                },
              },
            ],
          },
        ],
      },
      eyebrow: "For Geography Teachers, Department Chairs & Districts · Free & Zero Login",
      h1: "Geography Teacher & School Partnership Kit",
      lead: "Everything you need to adopt Geonauts Guide in your middle school, high school, or AP Human Geography classrooms—Mon–Fri 5-minute bell-ringer routine, C3 & APHG standards matrix, FERPA/COPPA zero-PII checklist, and a 1-page printable principal brief.",
      bodyHtml: `
        <article class="article-card">
          <h2>The Mon–Fri 5-Minute Classroom Routine</h2>
          <ol class="steps">
            <li><strong>Monday · Why Cities Exist (C3 D2.Geo.4 · APHG Unit 6)</strong><span>Students evaluate site and situation factors for 100 real world cities before revealing the geographic logic.</span></li>
            <li><strong>Tuesday · 365 Footsteps 3D Mystery (C3 D2.Geo.2 · APHG Unit 3)</strong><span>Follow 4 historical stops on a spinning 3D Earth to identify the explorer, scientist, or cartographer.</span></li>
            <li><strong>Wednesday · Borders &amp; Oddities (C3 D2.Geo.5 · APHG Unit 4)</strong><span>Analyze real enclaves, exclaves, and time-zone quirks like Baarle-Nassau and Point Roberts on a 3D globe.</span></li>
            <li><strong>Thursday · How Cities Work (C3 D2.Geo.6 · APHG Unit 6)</strong><span>Compare urban climate adaptations, transit systems, and human-environment design across continents.</span></li>
            <li><strong>Friday · Full Mix &amp; Printable Exit Ticket (C3 D2.Geo.1–7)</strong><span>Run a fast class vote across 700+ mysteries and print a 1-page spoiler-free student evidence worksheet.</span></li>
          </ol>
          <div class="takeaway">Zero student accounts, zero PII, zero ads, and zero paywalls—ready for Chromebooks, SmartBoards, iPads, and the <a href="https://play.google.com/store/apps/details?id=com.geonautsguide.twa" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;">Google Play Android app</a> on Day 1.</div>
        </article>
        <article class="article-card">
          <h2>School &amp; District Partnership Benefits (100% Free)</h2>
          <p>Partner schools and districts receive custom regional or state geography spotlights, a free 15-minute live teacher walkthrough, and priority curriculum topic requests. Open the interactive kit below to print the 1-page Principal Adoption Brief or generate a ready-to-send outreach email.</p>
        </article>
      `,
      ctaHref: "/?view=teachers",
      ctaLabel: "Open Interactive Teacher & School Kit",
      relatedLinks: [
        { href: "/explore/classroom/", title: "5-Minute Classroom Bell-Ringer", meta: "700+ Prompts · Built-in Timer" },
        { href: "/explore/footsteps/", title: "365 Footsteps of History (3D Globe)", meta: "C3 D2.Geo.2 · APHG Unit 3" },
        { href: "/explore/borders/", title: "40 Borders & Geographic Oddities", meta: "C3 D2.Geo.5 · APHG Unit 4" },
        { href: "/explore/today/", title: "On This Day in Geography", meta: "Daily Classroom Dispatch" },
      ],
    })
  );

  // 6c. Collection Hubs (/explore/through-time/, /explore/journeys/, /explore/landmarks/, /explore/why-here/, /explore/connections/)
  const collectionHubs = [
    {
      path: "/explore/through-time/",
      title: `Cities Through Time (${ttLinks.length} Historical & Modern Comparisons) | Geonauts Guide`,
      description: `Compare ${ttLinks.length} world cities across centuries with dated archive views, modern photography, and turning-point timelines.`,
      name: "Cities Through Time",
      eyebrow: `A Place Through Time · ${ttLinks.length} Cities`,
      h1: "Cities Through Time",
      lead: "Compare historic archive views against modern skylines and trace the turning points that reshaped the world's great cities.",
      ctaHref: "/?view=throughtime",
      ctaLabel: "Open Cities Through Time Interactive Viewer",
      heading: `All ${ttLinks.length} Cities Through Time`,
      cardsHtml: ttLinks
        .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.item.country)}</span><strong>${esc(x.item.name)} Through Time</strong></a>`)
        .join(""),
    },
    {
      path: "/explore/journeys/",
      title: `Follow the Journey (${jLinks.length} Historic & Geographic Routes) | Geonauts Guide`,
      description: `Trace ${jLinks.length} iconic trade routes, migrations, expeditions, and cultural journeys across the globe.`,
      name: "Follow the Journey",
      eyebrow: `Follow the Journey · ${jLinks.length} Global Routes`,
      h1: "Global Journeys & Historic Routes",
      lead: "Follow ancient trade corridors, rivers, migrations, and cultural routes step by step across world geography.",
      ctaHref: "/?view=journey",
      ctaLabel: "Launch Follow the Journey Explorer",
      heading: `All ${jLinks.length} Global Journeys`,
      cardsHtml: jLinks
        .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">Follow the Journey</span><strong>${esc(x.item.name)}: ${esc(x.item.title)}</strong></a>`)
        .join(""),
    },
    {
      path: "/explore/landmarks/",
      title: `World Landmarks (${lmLinks.length} Curated Places & Audio Guides) | Geonauts Guide`,
      description: `Explore ${lmLinks.length} iconic natural and human-made landmarks worldwide with historical facts, architecture notes, and audio stories.`,
      name: "World Landmarks",
      eyebrow: `The Explorer's Collection · ${lmLinks.length} Places`,
      h1: "World Landmarks & Audio Guides",
      lead: "Ancient monuments, impossible landscapes, and architectural wonders—each paired with curated facts and spoken audio narration.",
      ctaHref: "/?view=grid",
      ctaLabel: "Browse All Landmarks in the App",
      heading: `All ${lmLinks.length} World Landmarks`,
      cardsHtml: lmLinks
        .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.lm.country || "World")} · ${esc(x.lm.category || "Landmark")}</span><strong>${esc(x.lm.name)}</strong></a>`)
        .join(""),
    },
    {
      path: "/explore/why-here/",
      title: `Why Was This City Built Here? (${whLinks.length} Urban Geography Stories) | Geonauts Guide`,
      description: `Discover the rivers, mountain passes, harbors, and trade routes that explain why ${whLinks.length} famous cities exist where they do.`,
      name: "Why Was This Built Here?",
      eyebrow: `Urban & Physical Geography · ${whLinks.length} Cities`,
      h1: "Why Was This City Built Here?",
      lead: "Every great city sits on a geographic advantage—from natural harbors and river bends to mountain passes and trade crossroads.",
      ctaHref: "/?view=whyhere",
      ctaLabel: "Play Why Was This Built Here?",
      heading: `All ${whLinks.length} City Origin Stories`,
      cardsHtml: whLinks
        .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.item.country)}</span><strong>${esc(x.item.name)} — ${esc(x.item.title)}</strong></a>`)
        .join(""),
    },
    {
      path: "/explore/connections/",
      title: `Hidden Planet Connections (${connLinks.length} Cross-Continental Stories) | Geonauts Guide`,
      description: `Explore ${connLinks.length} surprising cause-and-effect connections linking distant parts of Earth through wind, oceans, geology, and history.`,
      name: "Hidden Planet Connections",
      eyebrow: `Earth Systems & History · ${connLinks.length} Connections`,
      h1: "Hidden Planet Connections",
      lead: "Sahara dust feeding the Amazon, distant earthquakes reshaping far-off coasts, and surprising threads connecting opposite sides of the planet.",
      ctaHref: "/?view=connections",
      ctaLabel: "Explore Hidden Planet Connections",
      heading: `All ${connLinks.length} Hidden Planet Connections`,
      cardsHtml: connLinks
        .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.item.category || "Earth")}</span><strong>${esc(x.item.title)}</strong></a>`)
        .join(""),
    },
  ];
  collectionHubs.forEach((hub) => {
    writeHtml(
      outRoot,
      hub.path,
      pageShell({
        title: hub.title,
        description: hub.description,
        canonicalPath: hub.path,
        image: "/icon-512.png",
        jsonLd: { "@context": "https://schema.org", "@type": "CollectionPage", name: hub.name, url: `${SITE}${hub.path}` },
        eyebrow: hub.eyebrow,
        h1: hub.h1,
        lead: hub.lead,
        bodyHtml: `<article class="article-card"><h2>${hub.heading}</h2><div class="related-grid">${hub.cardsHtml}</div></article>`,
        ctaHref: hub.ctaHref,
        ctaLabel: hub.ctaLabel,
        relatedLinks: [
          { href: "/explore/", title: "Complete World Atlas Directory", meta: "All Geography & History Stories" },
          { href: "/explore/where-in-the-world/", title: "Where in the World? 365 Real Photos", meta: "Daily Photo + 3D Globe Challenge" },
          { href: "/explore/footsteps/", title: "365 Footsteps of History", meta: "3D Spinning Globe Trails" },
          { href: "/explore/borders/", title: "Borders & Geographic Oddities", meta: "40 Real Map Quirks" },
        ],
      })
    );
  });

  if (trendingStories.length) {
    sitemapUrls.push({ loc: `${SITE}/explore/trending/`, priority: "0.95", changefreq: "daily" });
    trendingStories.forEach((story, idx) => {
      const slug = slugify(story.slug || story.title);
      const href = `/explore/trending/${slug}/`;
      const vid = videoMap.get(`trending:${slug}`) || (story.youtubeId ? {
        youtubeId: story.youtubeId,
        title: story.title,
        description: story.summary || story.whyTrending,
        durationSec: story.durationSec || 45,
        thumbnail: story.thumbnail || "/icon-512.png",
        uploadDate: story.date || TODAY,
      } : null);
      const img = story.thumbnail || (vid?.youtubeId ? `https://i.ytimg.com/vi/${vid.youtubeId}/hqdefault.jpg` : "/icon-512.png");
      const title = `${story.title} — Geography in the News`;
      const desc = (story.summary || story.whyTrending || `The geography behind ${story.title}.`).slice(0, 158);
      const factsHtml = Array.isArray(story.facts) && story.facts.length
        ? `<ol class="steps">${story.facts.map((f) => `<li><strong>${esc(f.heading || f.title || "Key Factor")}</strong><span>${esc(f.text || f)}</span></li>`).join("")}</ol>`
        : "";
      const coordsLine = Number.isFinite(Number(story.lat)) && Number.isFinite(Number(story.lng))
        ? `${Math.abs(Number(story.lat)).toFixed(2)}° ${Number(story.lat) >= 0 ? "N" : "S"} · ${Math.abs(Number(story.lng)).toFixed(2)}° ${Number(story.lng) >= 0 ? "E" : "W"}`
        : "";
      const bodyHtml = `
        <article class="article-card">
          <h2>Why It’s Trending (${esc(story.date || TODAY)})</h2>
          <p>${esc(story.whyTrending || story.summary || "")}</p>
          ${coordsLine ? `<div class="takeaway">Map Coordinates: ${esc(coordsLine)}${Array.isArray(story.countries) && story.countries.length ? ` · ${esc(story.countries.join(" × "))}` : ""}</div>` : ""}
          ${factsHtml ? `<h2 style="margin-top:24px;">The Geography Behind the Headline</h2>${factsHtml}` : ""}
          ${story.matchedUrl ? `<p style="margin-top:18px;"><strong>Go deeper:</strong> <a href="${esc(story.matchedUrl)}">Read our full interactive atlas guide →</a></p>` : ""}
        </article>
      `;
      const related = trendingStories
        .filter((_, i) => i !== idx)
        .slice(0, 4)
        .map((x) => ({ href: `/explore/trending/${slugify(x.slug || x.title)}/`, title: x.title, meta: `Trending Earth · ${x.date || TODAY}` }));
      related.push(
        { href: "/explore/videos/", title: "60-Second Earth Video Explainers", meta: "Watch All Shorts" },
        { href: "/explore/borders/", title: "Weird Borders & Map Quirks", meta: "Interactive 3D Globe" }
      );

      writeHtml(
        outRoot,
        href,
        pageShell({
          title,
          description: desc,
          canonicalPath: href,
          image: img,
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            headline: story.title,
            description: desc,
            datePublished: story.date || TODAY,
            dateModified: story.date || TODAY,
            image: img.startsWith("http") ? img : absImg(img),
            mainEntityOfPage: `${SITE}${href}`,
            author: { "@type": "Organization", name: "Geonauts Guide" },
            publisher: { "@type": "Organization", name: "Geonauts Guide", logo: { "@type": "ImageObject", url: `${SITE}/icon-512.png` } },
          },
          eyebrow: `Trending Earth · ${story.date || TODAY}${story.region ? ` · ${story.region}` : ""}`,
          h1: story.title,
          lead: story.summary || story.whyTrending || "",
          bodyHtml,
          ctaHref: story.matchedUrl || "/?view=whereintheworld",
          ctaLabel: story.matchedUrl ? "Open Full Interactive Guide" : "Explore Free 3D Earth",
          relatedLinks: related.slice(0, 6),
          video: vid,
        })
      );
      sitemapUrls.push({ loc: `${SITE}${href}`, priority: "0.92", changefreq: "daily" });
    });

    writeHtml(
      outRoot,
      "/explore/trending/",
      pageShell({
        title: "Trending Earth: The Geography Behind Today’s News",
        description: "Daily 60-second map explainers decoding the geography, history, and borders behind places and events making world headlines right now.",
        canonicalPath: "/explore/trending/",
        image: trendingStories[0].thumbnail || "/icon-512.png",
        jsonLd: { "@context": "https://schema.org", "@type": "CollectionPage", name: "Trending Earth — Geography in the News", url: `${SITE}/explore/trending/` },
        eyebrow: `Trending Earth · ${trendingStories.length} News Explainers`,
        h1: "The Geography Behind Today’s News",
        lead: "Every place in the headlines has a hidden map story. Watch our 60-second explainers and spin each location on our free 3D globe.",
        bodyHtml: `<article class="article-card"><h2>Latest Trending Map Explainers</h2><div class="related-grid">${trendingStories
          .map((s) => `<a class="related-card" href="/explore/trending/${esc(slugify(s.slug || s.title))}/"><span class="related-meta">${esc(s.date || TODAY)} · ${esc(s.region || "World News")}</span><strong>▶ ${esc(s.title)}</strong></a>`)
          .join("")}</div></article>`,
        ctaHref: "/?view=watch",
        ctaLabel: "Open 60-Second Earth Screening Room",
      })
    );
  }

  if (publishedVideos.length) {
    sitemapUrls.push({ loc: `${SITE}/explore/videos/`, priority: "0.90", changefreq: "weekly" });
    writeHtml(
      outRoot,
      "/explore/videos/",
      pageShell({
        title: "60-Second Earth: Short Geography Video Explainers",
        description: "Watch 60-second visual geography explainers on weird borders, hidden planetary connections, and historic cities—each linked to our free 3D globe.",
        canonicalPath: "/explore/videos/",
        image: publishedVideos[0].thumbnail || "/icon-512.png",
        jsonLd: { "@context": "https://schema.org", "@type": "CollectionPage", name: "60-Second Earth Video Explainers", url: `${SITE}/explore/videos/` },
        eyebrow: `60-Second Earth · ${publishedVideos.length} Visual Explainers`,
        h1: "60-Second Earth Video Explainers",
        lead: "Short documentary explainers on Earth’s strangest borders, hidden planetary threads, and historic cities—paired with interactive 3D globe views.",
        bodyHtml: `<article class="article-card"><h2>Watch All ${publishedVideos.length} Explainers</h2><div class="related-grid">${publishedVideos
          .map((v) => {
            const pathPrefix = v.series === "whyhere" ? "why-here" : v.series;
            return `<a class="related-card" href="/explore/${esc(pathPrefix)}/${esc(v.slug)}/"><span class="related-meta">${esc(v.eyebrow || v.series)} · 0:${String(v.durationSec || 55).padStart(2, "0")}</span><strong>▶ ${esc(v.title)}</strong></a>`;
          })
          .join("")}</div></article>`,
        ctaHref: "/?view=watch",
        ctaLabel: "Open 60-Second Earth Screening Room",
      })
    );
  }

  // 7. Atlas Directory Hub (/explore/)
  const hubBody = `
    <article class="article-card">
      <h2>Explore ${landmarks.length + whyHere.length + throughTime.length + connections.length + journeys.length + footsteps.length + borders.length + whereInWorld.length} Geography &amp; History Stories</h2>
      <p>Every guide below is free to read, search, and project in class—or launch the interactive audio guide, Daily City Guess, and 5-Minute Classroom Bell-Ringer.</p>
      <div class="related-grid" style="margin-top:16px;">
        <a class="related-card" href="/explore/meridian/"><span class="related-meta">NEW · Pole-to-Pole Explorer</span><strong>Your Meridian Journey →</strong></a>
        <a class="related-card" href="/explore/voyages/"><span class="related-meta">NEW · 8 Map-Synced Audiobooks</span><strong>Audio Voyages — Classic Expeditions →</strong></a>
        <a class="related-card" href="/explore/sky/"><span class="related-meta">NEW · Free Live ADS-B Radar</span><strong>My Sky Right Now — Live Flights Overhead →</strong></a>
        <a class="related-card" href="/explore/where-in-the-world/"><span class="related-meta">NEW · 365 Real Photos + 3D Pin Drop</span><strong>Where in the World? Daily Game →</strong></a>
        <a class="related-card" href="/explore/footsteps/"><span class="related-meta">3D Globe · 365 Trailblazers</span><strong>365 Footsteps of History →</strong></a>
        <a class="related-card" href="/explore/borders/"><span class="related-meta">NEW · 40 Map Quirks</span><strong>Borders &amp; Geographic Oddities →</strong></a>
        <a class="related-card" href="/?view=classroom"><span class="related-meta">700+ Prompts · Printable Exit Tickets</span><strong>5-Minute Classroom Bell-Ringer →</strong></a>
        <a class="related-card" href="/?view=cityguess"><span class="related-meta">Daily 6-Clue Game</span><strong>Play Daily City Guess →</strong></a>
        <a class="related-card" href="/?view=connections"><span class="related-meta">Interactive Map</span><strong>Hidden Planet Connections →</strong></a>
      </div>
    </article>
    <article class="article-card">
      <h2>Why Was This City Built Here? (${whLinks.length})</h2>
      <div class="related-grid">${whLinks.map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.item.country)}</span><strong>${esc(x.item.name)} — ${esc(x.item.title)}</strong></a>`).join("")}</div>
    </article>
    <article class="article-card">
      <h2>Cities Through Time (${ttLinks.length})</h2>
      <div class="related-grid">${ttLinks.map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.item.country)}</span><strong>${esc(x.item.name)} Through Time</strong></a>`).join("")}</div>
    </article>
    <article class="article-card">
      <h2>World Landmarks (${lmLinks.length})</h2>
      <div class="related-grid">${lmLinks.map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.lm.country || "World")}</span><strong>${esc(x.lm.name)}</strong></a>`).join("")}</div>
    </article>
    <article class="article-card">
      <h2>Hidden Planet Connections (${connLinks.length})</h2>
      <div class="related-grid">${connLinks.map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.item.category || "Earth")}</span><strong>${esc(x.item.title)}</strong></a>`).join("")}</div>
    </article>
    <article class="article-card">
      <h2>Global Journeys (${jLinks.length})</h2>
      <div class="related-grid">${jLinks.map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">Follow the Journey</span><strong>${esc(x.item.name)}: ${esc(x.item.title)}</strong></a>`).join("")}</div>
    </article>
  `;
  writeHtml(
    outRoot,
    "/explore/",
    pageShell({
      title: "Geonauts World Atlas — 930+ Landmarks, 365 Footsteps, Cities Through Time & Geography Stories",
      description:
        "Browse 930+ free illustrated world geography stories: landmarks, why cities were built where they are, cities through time, and hidden planet connections.",
      canonicalPath: "/explore/",
      image: "/icon-512.png",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Geonauts World Atlas Directory",
        url: `${SITE}/explore/`,
      },
      eyebrow: "Complete Geography Directory",
      h1: "The Geonauts World Atlas",
      lead: "Browse every landmark, city origin essay, historical comparison, hidden planetary connection, and global journey in one place.",
      bodyHtml: hubBody,
      ctaHref: "/?view=whereintheworld",
      ctaLabel: "Play Today’s Photo Challenge",
    })
  );

  // 7b. My Sky Right Now — Live Overhead Flights SEO Hub & City Landing Pages
  const skyCityLinks = SKY_PRESET_CITIES.map((city) => ({
    city,
    href: `/explore/sky/${city.slug}/`,
  }));
  sitemapUrls.push({ loc: `${SITE}/sky`, changefreq: "daily", priority: "0.9" });
  sitemapUrls.push({ loc: `${SITE}/explore/sky/`, changefreq: "daily", priority: "0.85" });
  for (const { city, href } of skyCityLinks) {
    sitemapUrls.push({ loc: `${SITE}${href}`, changefreq: "daily", priority: "0.8" });
    const cityBody = `
      <article class="article-card">
        <h2>Live Aircraft Flying Above ${esc(city.name)}, ${esc(city.country)}</h2>
        <p>${esc(city.tagline)}</p>
        <div class="fact-grid">
          <div class="fact-box"><span>Airports Served</span><strong>${esc(city.airports)}</strong></div>
          <div class="fact-box"><span>Coordinates</span><strong>${city.lat.toFixed(2)}° ${city.lat >= 0 ? "N" : "S"}, ${Math.abs(city.lng).toFixed(2)}° ${city.lng >= 0 ? "E" : "W"}</strong></div>
          <div class="fact-box"><span>Cost &amp; Account</span><strong>100% Free · No Login</strong></div>
        </div>
        <p style="margin-top:16px;">Launch the live overhead radar for <strong>${esc(city.name)}</strong> to see the closest commercial and private aircraft flying above you right now, complete with origin-to-destination routes (validated along the great-circle corridor), altitude, ground speed, aircraft model, and a 1-tap 9:16 share card.</p>
        <p style="margin-top:16px;"><a class="btn-primary" href="/?view=sky&amp;city=${esc(city.slug)}" style="display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:999px;background:#c8e64a;color:#0b1612;font-weight:700;text-decoration:none;">Launch Live Radar Over ${esc(city.name)} →</a></p>
      </article>
      <article class="article-card">
        <h2>Explore Other Live City Skies</h2>
        <div class="related-grid">${skyCityLinks
          .filter((x) => x.city.slug !== city.slug)
          .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.city.airports)} · ${esc(x.city.country)}</span><strong>Live Flights Over ${esc(x.city.name)} →</strong></a>`)
          .join("")}</div>
      </article>
    `;
    writeHtml(
      outRoot,
      href,
      pageShell({
        title: `Live Flights Over ${city.name} Right Now (${city.airports}) — My Sky Radar | Geonauts Guide`,
        description: `See real aircraft flying above ${city.name}, ${city.country} (${city.airports}) right now. Free live radar with routes, altitude, speed, aircraft model, and shareable 9:16 sky cards.`,
        canonicalPath: href,
        image: "/icon-512.png",
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: `My Sky Right Now — ${city.name}`,
          url: `${SITE}${href}`,
          applicationCategory: "ReferenceApplication",
          operatingSystem: "Any",
          isAccessibleForFree: true,
          areaServed: {
            "@type": "City",
            name: city.name,
            geo: {
              "@type": "GeoCoordinates",
              latitude: city.lat,
              longitude: city.lng,
            },
          },
        },
        eyebrow: `My Sky Right Now · ${city.airports}`,
        h1: `Live Flights Over ${city.name}`,
        lead: city.tagline,
        bodyHtml: cityBody,
        ctaHref: `/?view=sky&city=${city.slug}`,
        ctaLabel: `Open Live ${city.name} Radar`,
      })
    );
  }
  const skyHubBody = `
    <article class="article-card">
      <h2>Track Real Aircraft Overhead — Free, No Login, Zero Ads</h2>
      <p>Use your browser’s private GPS location (never stored) or jump straight into any of our ${skyCityLinks.length} major global aviation hubs to inspect the closest plane flying overhead right now, its verified corridor route, aircraft model, altitude, and ground speed.</p>
      <p style="margin-top:16px;"><a class="btn-primary" href="/sky" style="display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:999px;background:#c8e64a;color:#0b1612;font-weight:700;text-decoration:none;">Open Live Overhead Flight Radar →</a></p>
    </article>
    <article class="article-card">
      <h2>${skyCityLinks.length} Global City Radar Hubs</h2>
      <div class="related-grid">${skyCityLinks
        .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.city.airports)} · ${esc(x.city.country)}</span><strong>${esc(x.city.name)} Live Sky →</strong></a>`)
        .join("")}</div>
    </article>
  `;
  writeHtml(
    outRoot,
    "/explore/sky/",
    pageShell({
      title: "My Sky Right Now — Live Overhead Flight Radar for 15 World Cities | Geonauts Guide",
      description:
        "Free, zero-login live flight radar showing real aircraft flying overhead above your GPS location or 15 global hubs including New York, London, Tokyo, Atlanta, Dallas, Delhi, and Raleigh.",
      canonicalPath: "/explore/sky/",
      image: "/icon-512.png",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "My Sky Right Now — Global City Flight Radar Hubs",
        url: `${SITE}/explore/sky/`,
      },
      eyebrow: "Live Overhead Aviation Radar",
      h1: "My Sky Right Now",
      lead: "Real aircraft flying directly above your location or 15 global aviation hubs — free, private, zero login, with 1-tap 9:16 share cards.",
      bodyHtml: skyHubBody,
      ctaHref: "/sky",
      ctaLabel: "Open Live Flight Radar",
    })
  );

  // 7c. Audio Voyages — Map-Synced Public-Domain Audiobook SEO Hub & 8 Book Pages
  let voyagesCatalog = [];
  try {
    const rawVoyages = readJson("audioVoyages.json");
    voyagesCatalog = Array.isArray(rawVoyages?.voyages) ? rawVoyages.voyages : [];
  } catch {
    voyagesCatalog = [];
  }
  if (voyagesCatalog.length > 0) {
    sitemapUrls.push({ loc: `${SITE}/voyages`, changefreq: "weekly", priority: "0.9" });
    sitemapUrls.push({ loc: `${SITE}/explore/voyages/`, changefreq: "weekly", priority: "0.85" });
    const voyageLinks = voyagesCatalog.map((v) => ({
      v,
      href: `/explore/voyages/${v.slug}/`,
    }));
    const fmtHrs = (sec) => `${Math.round(((Number(sec) || 0) / 3600) * 10) / 10} hrs`;
    for (const { v, href } of voyageLinks) {
      sitemapUrls.push({ loc: `${SITE}${href}`, changefreq: "monthly", priority: "0.85" });
      const stopsRows = v.stops
        .map(
          (s) =>
            `<tr><td><strong>${s.order}</strong></td><td>${esc(s.placeName)}</td><td>${esc(s.region)}</td><td>Ch. ${s.startChapter}–${s.endChapter}</td><td>${esc(s.stopNote)}</td></tr>`
        )
        .join("");
      const bookBody = `
        <article class="article-card">
          <h2>About This Map-Synced Audiobook</h2>
          <p>${esc(v.tagline)}</p>
          <div class="fact-grid">
            <div class="fact-box"><span>Author &amp; Year</span><strong>${esc(v.author)} (${v.year})</strong></div>
            <div class="fact-box"><span>Narrator</span><strong>${esc(v.narrator)}</strong></div>
            <div class="fact-box"><span>Length</span><strong>${v.totalChapters} chapters · ${fmtHrs(v.totalDurationSec)}</strong></div>
            <div class="fact-box"><span>License</span><strong>100% Free Public Domain</strong></div>
          </div>
          <p style="margin-top:16px;"><a class="btn-primary" href="/voyages/${esc(v.slug)}" style="display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:999px;background:#c8e64a;color:#0b1612;font-weight:700;text-decoration:none;">Launch Interactive Audio Voyage →</a></p>
        </article>
        <article class="article-card">
          <h2>Mapped Route Itinerary (${v.stops.length} Stops)</h2>
          <p>As you listen on Geonauts Guide, the interactive map flies automatically between each stop along ${esc(v.author)}’s journey.</p>
          <div style="overflow-x:auto;margin-top:12px;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
              <thead><tr style="text-align:left;border-bottom:1px solid rgba(255,255,255,0.16);"><th>#</th><th>Location</th><th>Region</th><th>Chapters</th><th>Field Note</th></tr></thead>
              <tbody>${stopsRows}</tbody>
            </table>
          </div>
        </article>
        <article class="article-card">
          <h2>More Editor’s Audio Voyages</h2>
          <div class="related-grid">${voyageLinks
            .filter((x) => x.v.slug !== v.slug)
            .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.v.author)} · ${x.v.stops.length} stops</span><strong>${esc(x.v.title)} →</strong></a>`)
            .join("")}</div>
        </article>
      `;
      writeHtml(
        outRoot,
        href,
        pageShell({
          title: `${v.title} — Free Map-Synced Audiobook by ${v.author} | Geonauts Guide`,
          description: `Listen free to ${v.title} by ${v.author} (${fmtHrs(v.totalDurationSec)}, narrated by ${v.narrator}) synced across ${v.stops.length} interactive map stops with read-along text and zero login.`,
          canonicalPath: href,
          image: v.artwork?.imageUrl || "/icon-512.png",
          jsonLd: {
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Audiobook",
                name: v.title,
                author: { "@type": "Person", name: v.author },
                readBy: { "@type": "Person", name: v.narrator },
                inLanguage: "en",
                datePublished: String(v.year),
                duration: `PT${Math.max(1, Math.round(v.totalDurationSec / 60))}M`,
                isAccessibleForFree: true,
                image: v.artwork?.imageUrl || `${SITE}/icon-512.png`,
                description: v.tagline,
                url: `${SITE}/voyages/${v.slug}`,
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
                  { "@type": "ListItem", position: 2, name: "Audio Voyages", item: `${SITE}/explore/voyages/` },
                  { "@type": "ListItem", position: 3, name: v.title, item: `${SITE}${href}` },
                ],
              },
            ],
          },
          eyebrow: `Audio Voyages · ${v.era}`,
          h1: v.title,
          lead: `${v.author} (${v.year}) — ${v.regionSummary}`,
          bodyHtml: bookBody,
          ctaHref: `/voyages/${v.slug}`,
          ctaLabel: `Listen Free to ${v.title}`,
        })
      );
    }

    const voyHubBody = `
      <article class="article-card">
        <h2>Eight Iconic Expeditions, Read Aloud on the Map</h2>
        <p>Zero login, zero ads, 100% public domain. Every voyage streams verified LibriVox narration synced stop by stop across an interactive Leaflet map with Project Gutenberg read-along chapters, tap-to-define dictionary lookups, cozy Web Audio ambience, sleep timer, and shareable PNG postcards.</p>
        <p style="margin-top:16px;"><a class="btn-primary" href="/voyages" style="display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:999px;background:#c8e64a;color:#0b1612;font-weight:700;text-decoration:none;">Open Audio Voyages Room →</a></p>
      </article>
      <article class="article-card">
        <h2>Editor’s Voyages (${voyageLinks.length} Hand-Mapped Classics)</h2>
        <div class="related-grid">${voyageLinks
          .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(x.v.author)} · ${x.v.year} · ${x.v.stops.length} stops</span><strong>${esc(x.v.title)} →</strong></a>`)
          .join("")}</div>
      </article>
    `;
    writeHtml(
      outRoot,
      "/explore/voyages/",
      pageShell({
        title: "Audio Voyages — 8 Free Map-Synced Classic Expedition Audiobooks | Geonauts Guide",
        description:
          "Listen free to 8 iconic public-domain expedition audiobooks (Jules Verne, Shackleton, Marco Polo, Darwin, Stevenson, Mark Twain) synced across interactive maps with read-along text and zero login.",
        canonicalPath: "/explore/voyages/",
        image: voyagesCatalog[0]?.artwork?.imageUrl || "/icon-512.png",
        jsonLd: {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: "Geonauts Guide Audio Voyages",
              url: `${SITE}/explore/voyages/`,
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
                { "@type": "ListItem", position: 2, name: "Audio Voyages", item: `${SITE}/explore/voyages/` },
              ],
            },
          ],
        },
        eyebrow: "Public-Domain Expedition Audiobooks",
        h1: "Audio Voyages",
        lead: "Eight classic journeys hand-mapped stop by stop — with verified LibriVox narration, read-along text, tap-to-define dictionary, and cozy ambient soundscapes.",
        bodyHtml: voyHubBody,
        ctaHref: "/voyages",
        ctaLabel: "Open Audio Voyages",
      })
    );
  }

  // 7d. Your Meridian Journey — Pole-to-Pole SEO Hub & 10 Famous Starter City Meridians
  let meridianCatalog = null;
  try {
    meridianCatalog = readJson("meridianPlaces.json");
  } catch {
    meridianCatalog = null;
  }
  if (meridianCatalog && Array.isArray(meridianCatalog.places)) {
    sitemapUrls.push({ loc: `${SITE}/meridian`, changefreq: "weekly", priority: "0.9" });
    sitemapUrls.push({ loc: `${SITE}/explore/meridian/`, changefreq: "weekly", priority: "0.85" });
    const merLinks = MERIDIAN_SEO_CITIES.map((city) => ({
      city,
      href: `/explore/meridian/${city.slug}/`,
    }));

    for (const { city, href } of merLinks) {
      sitemapUrls.push({ loc: `${SITE}${href}`, changefreq: "monthly", priority: "0.85" });
      const { stops, corridorDeg } = filterMeridianStops(meridianCatalog.places, city.lon, city.lat, { maxStops: 24 });
      const { landPct, oceanPct } = getLandOceanStats(city.lon, meridianCatalog.landPctByLon);
      const lonText = formatLongitude(city.lon);
      const rows = stops
        .map(
          (s) =>
            `<tr><td><strong>${esc(formatLatitude(s.lat))}</strong></td><td>${esc(s.name)}</td><td>${esc(s.country)}</td><td>${esc(s.meta.label)}</td><td>${esc(formatRelativeDistance(s.lat, city.lat, city.name))}</td></tr>`
        )
        .join("");

      const cityBody = `
        <article class="article-card">
          <h2>What Lies Directly North &amp; South of ${esc(city.name)}?</h2>
          <p>Drop a continuous line straight from the North Pole to the South Pole through <strong>${esc(city.name)}</strong> at <strong>${esc(lonText)}</strong>. Along this meridian corridor (±${corridorDeg.toFixed(1)}°), approximately <strong>${landPct}%</strong> crosses dry land and <strong>${oceanPct}%</strong> crosses open ocean.</p>
          <div class="fact-grid">
            <div class="fact-box"><span>Exact Meridian</span><strong>${esc(lonText)}</strong></div>
            <div class="fact-box"><span>Land vs. Ocean</span><strong>${landPct}% Land · ${oceanPct}% Ocean</strong></div>
            <div class="fact-box"><span>Mapped Stops</span><strong>${stops.length} highlights shown</strong></div>
          </div>
          <p style="margin-top:16px;"><a class="btn-primary" href="/?view=meridian&amp;city=${esc(city.slug)}" style="display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:999px;background:#c8e64a;color:#0b1612;font-weight:700;text-decoration:none;">Explore ${esc(city.name)} Meridian Live →</a></p>
        </article>
        <article class="article-card">
          <h2>North-to-South Highlights Along ${esc(lonText)}</h2>
          <div style="overflow-x:auto;margin-top:12px;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
              <thead><tr style="text-align:left;border-bottom:1px solid rgba(255,255,255,0.16);"><th>Latitude</th><th>Place</th><th>Country</th><th>Type</th><th>Distance from ${esc(city.name)}</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </article>
        <article class="article-card">
          <h2>Explore Other Famous City Meridians</h2>
          <div class="related-grid">${merLinks
            .filter((x) => x.city.slug !== city.slug)
            .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(formatLongitude(x.city.lon))}</span><strong>${esc(x.city.name)} Meridian →</strong></a>`)
            .join("")}</div>
        </article>
      `;

      writeHtml(
        outRoot,
        href,
        pageShell({
          title: `${city.name} Meridian (${lonText}) — Everything Due North & South | Geonauts Guide`,
          description: `Trace the ${lonText} line from the North Pole through ${city.name} to Antarctica (${landPct}% land, ${oceanPct}% ocean). Explore cities, peaks, deserts, and landmarks directly north and south.`,
          canonicalPath: href,
          image: "/icon-512.png",
          jsonLd: {
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebApplication",
                name: `${city.name} Meridian Journey`,
                url: `${SITE}${href}`,
                applicationCategory: "EducationalApplication",
                operatingSystem: "Any",
                isAccessibleForFree: true,
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
                  { "@type": "ListItem", position: 2, name: "Meridian Journey", item: `${SITE}/explore/meridian/` },
                  { "@type": "ListItem", position: 3, name: `${city.name} (${lonText})`, item: `${SITE}${href}` },
                ],
              },
            ],
          },
          eyebrow: `Meridian Journey · ${lonText}`,
          h1: `The ${city.name} Meridian`,
          lead: `From the Arctic Circle through ${city.name} (${lonText}) to Antarctica — ${landPct}% land, ${oceanPct}% ocean.`,
          bodyHtml: cityBody,
          ctaHref: `/?view=meridian&city=${city.slug}`,
          ctaLabel: `Open Live ${city.name} Meridian Map`,
        })
      );
    }

    const merHubBody = `
      <article class="article-card">
        <h2>Drop a Pole-to-Pole Line Through Any City on Earth</h2>
        <p>Search over ${meridianCatalog.places.length.toLocaleString()} cities, capitals, mountain peaks, deserts, lakes, islands, and all 126 Geonauts Guide landmarks — or tap anywhere on the interactive map to compute instant offline Land % vs. Ocean % and Today’s Daylight Curve.</p>
        <p style="margin-top:16px;"><a class="btn-primary" href="/meridian" style="display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:999px;background:#c8e64a;color:#0b1612;font-weight:700;text-decoration:none;">Launch Meridian Journey →</a></p>
      </article>
      <article class="article-card">
        <h2>10 Famous Starter City Meridians</h2>
        <div class="related-grid">${merLinks
          .map((x) => `<a class="related-card" href="${esc(x.href)}"><span class="related-meta">${esc(formatLongitude(x.city.lon))} · ${esc(x.city.country)}</span><strong>${esc(x.city.name)} Meridian →</strong></a>`)
          .join("")}</div>
      </article>
    `;

    writeHtml(
      outRoot,
      "/explore/meridian/",
      pageShell({
        title: "Your Meridian Journey — Pole-to-Pole Line Through Any City | Geonauts Guide",
        description:
          "Drop a North Pole to South Pole meridian through London, New York, Tokyo, Mumbai, Cairo, Paris, Sydney, Chicago, Rio, Los Angeles, or any place on Earth. Free, zero login, offline-ready.",
        canonicalPath: "/explore/meridian/",
        image: "/icon-512.png",
        jsonLd: {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: "Geonauts Guide — Your Meridian Journey",
              url: `${SITE}/explore/meridian/`,
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
                { "@type": "ListItem", position: 2, name: "Meridian Journey", item: `${SITE}/explore/meridian/` },
              ],
            },
          ],
        },
        eyebrow: "Interactive Pole-to-Pole Atlas",
        h1: "Your Meridian Journey",
        lead: "What sits directly north and south of your hometown? Explore 3,300+ places, instant Land vs. Ocean %, and Today’s Daylight Curve.",
        bodyHtml: merHubBody,
        ctaHref: "/meridian",
        ctaLabel: "Open Meridian Journey",
      })
    );
  }

  // 8. Write Sitemap XML (to both dist/ and public/)
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) => `  <url>
    <loc>${escXml(u.loc)}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`;
  fs.writeFileSync(path.join(outRoot, "sitemap.xml"), sitemapXml, "utf8");
  fs.writeFileSync(path.join(PUBLIC_DIR, "sitemap.xml"), sitemapXml, "utf8");

  // 9. Write Pinterest Auto-Publish RSS Feed (dist/ and public/)
  const pubDate = new Date().toUTCString();
  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Geonauts Guide — World Geography, Landmarks &amp; Hidden Connections</title>
    <link>${SITE}/explore/</link>
    <description>Illustrated world geography stories, cities through time, why cities exist where they do, and 5-minute classroom bell-ringers.</description>
    <language>en-us</language>
    <lastBuildDate>${pubDate}</lastBuildDate>
${pinterestItems
  .map(
    (item, idx) => `    <item>
      <title>${escXml(item.title)}</title>
      <link>${escXml(item.link)}</link>
      <guid isPermaLink="true">${escXml(item.link)}</guid>
      <description>${escXml(item.description)}</description>
      <pubDate>${new Date(Date.now() - idx * 3600 * 1000).toUTCString()}</pubDate>
      <enclosure url="${escXml(item.image)}" type="${item.image.endsWith('.webp') ? 'image/webp' : 'image/jpeg'}" />
      <media:content url="${escXml(item.image)}" medium="image" />
    </item>`
  )
  .join("\n")}
  </channel>
</rss>
`;
  const withPinterestUtm = (url, campaign) => {
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}utm_source=pinterest&utm_medium=rss&utm_campaign=${encodeURIComponent(campaign)}`;
  };
  const imgMime = (url) => {
    const clean = url.split("?")[0].toLowerCase();
    if (clean.endsWith(".webp")) return "image/webp";
    if (clean.endsWith(".png")) return "image/png";
    return "image/jpeg";
  };
  const witwPins = witwLinks
    .filter((x) => localImgExists(x.w.image))
    .map((x) => ({
      title: `Where in the World? ${x.w.dateLabel} (Day ${x.w.dayOfYear}/365) — Spot This City!`,
      link: `${SITE}${x.href}`,
      description: `Can you guess this place from a real photo? Clue 1: ${((x.w.hints && x.w.hints[0]) || "").replace(/\.?$/, ".")} Zoom out across 3 clues, drop a pin on the 3D Earth, and listen to Claire & Andrew decode ${x.w.city}, ${x.w.country}.`,
      image: absImg(x.w.image),
    }));
  pinterestItems.push(...witwPins.slice(0, 20));

  const buildRss = (title, desc, items, campaign = "feed", limit = 180) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${escXml(title)}</title>
    <link>${SITE}/explore/</link>
    <description>${escXml(desc)}</description>
    <language>en-us</language>
    <lastBuildDate>${pubDate}</lastBuildDate>
${items
  .slice(0, limit)
  .map(
    (item, idx) => `    <item>
      <title>${escXml(item.title)}</title>
      <link>${escXml(withPinterestUtm(item.link, campaign))}</link>
      <guid isPermaLink="true">${escXml(item.link)}</guid>
      <description>${escXml(item.description)}</description>
      <pubDate>${new Date(Date.now() - idx * 3600 * 1000).toUTCString()}</pubDate>
      <enclosure url="${escXml(item.image)}" type="${imgMime(item.image)}" />
      <media:content url="${escXml(item.image)}" medium="image" />
    </item>`
  )
  .join("\n")}
  </channel>
</rss>`;

  const writeFeed = (fname, title, desc, items, limit = 180) => {
    const campaign = fname.replace(/^pinterest-/, "").replace(/\.xml$/, "") || "feed";
    const xml = buildRss(title, desc, items, campaign, limit);
    fs.writeFileSync(path.join(outRoot, fname), xml, "utf8");
    fs.writeFileSync(path.join(PUBLIC_DIR, fname), xml, "utf8");
  };
  writeFeed(
    "pinterest-where-in-world.xml",
    "Geonauts Guide — Where in the World? 365 Daily Real Photos",
    "365 authentic daily street photographs from 365 world cities—progressive zoom, 3D globe pin drop, and 2-voice podcast episodes.",
    witwPins,
    365
  );

  writeFeed(
    "pinterest-feed.xml",
    "Geonauts Guide — World Geography, 365 Footsteps & Weird Borders",
    "Illustrated world geography stories, 365 historical footsteps, border oddities, and 5-minute classroom bell-ringers.",
    pinterestItems
  );

  const borderPins = bLinks
    .filter((x) => localImgExists(x.b.image))
    .map((x) => ({
      title: `${x.b.title} — ${x.b.weirdFact}`,
      link: `${SITE}${x.href}`,
      description: `${x.b.hook} Explore this real border oddity on an interactive 3D Earth at GeonautsGuide.com.`,
      image: `${SITE}${x.b.image}`,
    }));
  writeFeed(
    "pinterest-borders.xml",
    "Geonauts Guide — Weird Borders & Geographic Oddities",
    "40 real enclaves, time-zone quirks, split towns, and unclaimed lands mapped on a 3D Earth.",
    borderPins
  );

  const footstepPins = fsLinks
    .filter((x) => localImgExists(x.f.image))
    .filter((_, i) => i % 2 === 0)
    .slice(0, 180)
    .map((x) => ({
      title: `${x.f.name} (${x.f.dateLabel}) — 365 Footsteps of History`,
      link: `${SITE}${x.href}`,
      description: `${x.f.hook} Trace ${x.f.name}'s 4 real-world stops across a spinning 3D Earth at GeonautsGuide.com.`,
      image: `${SITE}${x.f.image}`,
    }));
  writeFeed(
    "pinterest-footsteps.xml",
    "Geonauts Guide — 365 Footsteps of History (Explorers & Mapmakers)",
    "Historical explorers, cartographers, scientists, and world-shapers mapped across a 3D Earth.",
    footstepPins
  );

  const cityPins = pinterestItems.filter((it) => it.link.includes("/why-here/") || it.link.includes("/through-time/"));
  writeFeed(
    "pinterest-cities.xml",
    "Geonauts Guide — Why Cities Exist & Cities Through Time",
    "Illustrated geography guides explaining why iconic world cities were built where they are and how they transformed.",
    cityPins
  );

  const atlasPins = pinterestItems.filter((it) => it.link.includes("/landmarks/") || it.link.includes("/connections/"));
  writeFeed(
    "pinterest-atlas.xml",
    "Geonauts Guide — World Landmarks & Hidden Planet Connections",
    "Curated world landmarks, hidden planetary systems, and classroom geography stories.",
    atlasPins
  );

  const teacherPins = [
    ...bLinks
      .filter((x) => localImgExists(x.b.image))
      .slice(0, 20)
      .map((x) => ({
        title: `5-Minute APHG & Geography Bell-Ringer: ${x.b.title} (${x.b.weirdFact})`,
        link: `${SITE}${x.href}`,
        description: `Free zero-login middle & high school geography warm-up (C3 D2.Geo.5 · APHG Unit 4): ${x.b.hook} Project in class or print a 1-page exit ticket at GeonautsGuide.com/explore/teachers/.`,
        image: `${SITE}${x.b.image}`,
      })),
    ...whLinks
      .filter((x) => localImgExists(resolveConnectionImg(x.item.id)))
      .slice(0, 20)
      .map((x) => ({
        title: `Free Geography Lesson Starter: Why Was ${x.item.name} Built Here?`,
        link: `${SITE}${x.href}`,
        description: `Zero-prep 5-minute classroom bell-ringer (C3 D2.Geo.4 · APHG Unit 6) exploring the site, situation, and trade geography of ${x.item.name}, ${x.item.country}. Free for teachers at GeonautsGuide.com.`,
        image: `${SITE}${resolveConnectionImg(x.item.id)}`,
      })),
  ];
  writeFeed(
    "pinterest-teachers.xml",
    "Geonauts Guide — Free Geography Bell-Ringers & APHG Classroom Activities",
    "Ready-to-project 5-minute geography warm-ups, C3 & AP Human Geography prompts, 3D Earth trails, and printable exit tickets for middle & high school teachers.",
    teacherPins
  );

  console.log(`SEO_GENERATED: ${sitemapUrls.length} URLs in sitemap.xml | main=${Math.min(180, pinterestItems.length)} witw=${witwPins.length} borders=${borderPins.length} footsteps=${footstepPins.length} cities=${cityPins.length} atlas=${atlasPins.length} teachers=${teacherPins.length} -> ${outRoot}`);
}

main();
