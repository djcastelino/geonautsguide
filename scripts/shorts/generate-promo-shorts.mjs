#!/usr/bin/env node
/**
 * Geonauts Guide — Automated 9:16 Promo Shorts & Pinterest Video Pin Generator
 *
 * Captures live mobile (1080x1920) demos of www.geonautsguide.com using headless Chrome (CDP),
 * generates free neural narration via /api/speech (en-US-AndrewMultilingualNeural), renders
 * bold burned-in captions via Python Pillow, and assembles 30fps H.264/AAC MP4s via FFmpeg.
 *
 * Usage:
 *   node scripts/shorts/generate-promo-shorts.mjs
 *   node scripts/shorts/generate-promo-shorts.mjs --only 1
 *   node scripts/shorts/generate-promo-shorts.mjs --base-url https://www.geonautsguide.com
 *   node scripts/shorts/generate-promo-shorts.mjs --start-tuesday 2027-01-05
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");
const OUT_DIR = path.join(ROOT, "dist-promo-shorts");
const PUBLIC_MUSIC = path.join(ROOT, "public", "audio", "guide-background.mp3");
const CAPTION_SCRIPT = path.join(__dirname, "render-promo-captions.py");

function getArg(flag, fallback = "") {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return fallback;
}

const BASE_URL = (getArg("--base-url", "https://www.geonautsguide.com") || "https://www.geonautsguide.com").replace(/\/+$/, "");
const ONLY_SLOT = getArg("--only", "");
const START_TUESDAY = getArg("--start-tuesday", "");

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

function nextTuesday11AmEstUtc(overrideDateStr = "") {
  if (overrideDateStr && /^\d{4}-\d{2}-\d{2}$/.test(overrideDateStr)) {
    return new Date(`${overrideDateStr}T16:00:00.000Z`);
  }
  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 16, 0, 0, 0));
  // UTC day 2 = Tuesday
  let delta = (2 - base.getUTCDay() + 7) % 7;
  if (delta === 0 && base <= now) delta = 7;
  base.setUTCDate(base.getUTCDate() + delta);
  return base;
}

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function formatEstLabel(isoStr) {
  return new Date(isoStr).toLocaleString("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

const VIDEOS = [
  {
    slot: 1,
    offsetDays: 0, // Next Tue 11:00 AM EST
    id: "01-meridian-peru-nyc",
    filename: "01-meridian-peru-nyc.mp4",
    urlPill: "geonautsguide.com/meridian",
    title: "Wait… Peru Is Directly South of New York?! 🤯🗺️",
    voiceover:
      "Most people think South America sits straight underneath the U.S.—until you drop a straight line due south from New York City. Watch this on GeonautsGuide.com/meridian. Drop a pole-to-pole line through New York, and you land straight in South America—right near Peru! It even shows land versus ocean and today's daylight from Arctic to Antarctica. Try your own hometown and comment what's straight south of you.",
    pinnedComment: "Drop a Pole-to-Pole line through YOUR city (free) → https://www.geonautsguide.com/meridian",
    targetUrl: "https://www.geonautsguide.com/meridian",
    hashtags: "#geography #maps #mapfacts #didyouknow #travel",
    tags: ["geography", "maps", "mapfacts", "didyouknow", "travel", "meridian", "new york", "peru", "shorts"],
    speechRate: 1.06,
  },
  {
    slot: 2,
    offsetDays: 3, // Next Fri 11:00 AM EST
    id: "02-sky-live-flights",
    filename: "02-sky-live-flights.mp4",
    urlPill: "geonautsguide.com/sky",
    title: "See Every Plane Flying Over Your Roof Right Now (Free, Zero Ads) ✈️",
    voiceover:
      "Tired of flight radar apps hitting you with ads and paywalls just to see what plane just flew over your house? Open GeonautsGuide.com/sky. Tap your city—or use private browser GPS—and instantly see the closest plane overhead right now, where it's flying from and to, exact altitude, and speed. Powered by open community ADS-B, completely free, zero login.",
    pinnedComment: "Check live flights overhead right now (free, zero login) → https://www.geonautsguide.com/sky",
    targetUrl: "https://www.geonautsguide.com/sky",
    hashtags: "#aviation #flightradar #planespotting #coolwebsites #travel",
    tags: ["aviation", "flightradar", "planespotting", "coolwebsites", "travel", "adsb", "shorts"],
    speechRate: 1.06,
  },
  {
    slot: 3,
    offsetDays: 7, // Following Tue 11:00 AM EST
    id: "03-voyages-map-audiobooks",
    filename: "03-voyages-map-audiobooks.mp4",
    urlPill: "geonautsguide.com/voyages",
    title: "Even $15/mo Audible Doesn’t Do This With Audiobooks 🗺️🎧",
    voiceover:
      "Even $15-a-month audiobook apps don't do this. On GeonautsGuide.com/voyages, you can listen to classic expedition audiobooks like Around the World in Eighty Days and Darwin's Voyage of the Beagle—and as you switch chapters, a live map literally flies you stop by stop across the planet with museum artwork, read-along text, and a sleep timer. 100% free public domain.",
    pinnedComment: "Listen to all 8 free map-synced classic voyages → https://www.geonautsguide.com/voyages",
    targetUrl: "https://www.geonautsguide.com/voyages",
    hashtags: "#audiobooks #books #geography #freeapps #julesverne",
    tags: ["audiobooks", "books", "geography", "freeapps", "julesverne", "public domain", "shorts"],
    speechRate: 1.07,
  },
  {
    slot: 4,
    offsetDays: 10, // Following Fri 11:00 AM EST
    id: "04-daily-3d-mystery",
    filename: "04-daily-3d-mystery.mp4",
    urlPill: "geonautsguide.com",
    title: "GeoGuessr Went Paid? Try This Free 3D Daily World Mystery 🌍",
    voiceover:
      "Miss playing daily geography games without getting locked behind a monthly subscription? Check out GeonautsGuide.com. Every day gives you a real-world photo mystery, 3D orbit-to-ground flyovers straight from space, 126 narrated landmarks, and live sky radar—all completely free in your browser with no signup. See if you can beat today's mystery.",
    pinnedComment: "Play today's free 3D geography mystery → https://www.geonautsguide.com/",
    targetUrl: "https://www.geonautsguide.com/",
    hashtags: "#geoguessr #geography #trivia #3dglobe #freegames",
    tags: ["geoguessr", "geography", "trivia", "3dglobe", "freegames", "shorts"],
    speechRate: 1.05,
    captionBottomOffset: 470,
  },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function probeMedia(filePath) {
  const out = execFileSync(
    "ffprobe",
    [
      "-v", "error",
      "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,r_frame_rate",
      "-of", "json",
      filePath,
    ],
    { encoding: "utf8" }
  );
  return JSON.parse(out);
}

function probeDuration(filePath) {
  const info = probeMedia(filePath);
  const dur = Number(info?.format?.duration);
  return Number.isFinite(dur) && dur > 0 ? dur : 0;
}

async function generateVoiceover(text, outMp3, rate = 1.06) {
  if (fs.existsSync(outMp3) && fs.statSync(outMp3).size > 8192) {
    return probeDuration(outMp3);
  }
  const speechUrl = `${BASE_URL}/api/speech`;
  try {
    const res = await fetch(speechUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://www.geonautsguide.com",
        Referer: "https://www.geonautsguide.com/",
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
      body: JSON.stringify({ text, voice: "en-US-AndrewMultilingualNeural", rate }),
      signal: AbortSignal.timeout(45000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 4096) throw new Error("Audio response too small");
    fs.writeFileSync(outMp3, buf);
    return probeDuration(outMp3);
  } catch (err) {
    console.warn(`   /api/speech unavailable (${err.message}), falling back to macOS say...`);
    const aiff = outMp3.replace(/\.mp3$/i, ".aiff");
    execFileSync("say", ["-r", "195", "-o", aiff, text]);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", aiff, "-c:a", "libmp3lame", "-b:a", "192k", outMp3]);
    fs.rmSync(aiff, { force: true });
    return probeDuration(outMp3);
  }
}

const STOP_WORDS = new Set(["the", "and", "for", "with", "that", "this", "from", "you", "your", "are", "but", "into", "just", "all", "its", "even", "can", "who", "out"]);

function buildCaptionChunks(text, totalDuration) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const chunks = [];
  for (let i = 0; i < words.length; i += 4) {
    const slice = words.slice(i, i + 4);
    const chunkText = slice.join(" ");
    const candidates = slice
      .map((w) => w.replace(/[^A-Za-z0-9$-]/g, ""))
      .filter((w) => w.length >= 4 && !STOP_WORDS.has(w.toLowerCase()));
    const highlight = candidates.sort((a, b) => b.length - a.length)[0] || slice[0];
    const weight = chunkText.length + 6;
    chunks.push({ text: chunkText, highlight, weight });
  }
  const sumW = chunks.reduce((a, c) => a + c.weight, 0) || 1;
  let cursor = 0;
  return chunks.map((c, idx) => {
    const dur = (c.weight / sumW) * totalDuration;
    const start = cursor;
    const end = idx === chunks.length - 1 ? totalDuration : cursor + dur;
    cursor = end;
    return { index: idx, text: c.text, highlight: c.highlight, start, end };
  });
}

async function connectCdp(port, retries = 40) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) {
        const ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
          ws.addEventListener("open", resolve, { once: true });
          ws.addEventListener("error", reject, { once: true });
        });
        return ws;
      }
    } catch {
      // wait for Chrome CDP
    }
    await sleep(250);
  }
  throw new Error("Could not connect to headless Chrome CDP");
}

async function createBrowserSession() {
  const debugPort = 9450 + Math.floor(Math.random() * 350);
  const chrome = spawn(
    CHROME_BIN,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--autoplay-policy=no-user-gesture-required",
      "--hide-scrollbars",
      `--remote-debugging-port=${debugPort}`,
      "--window-size=360,640",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  const ws = await connectCdp(debugPort);
  let nextId = 0;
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
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send("Page.enable");
  await send("Runtime.enable");
  // Exact 1080x1920 native capture via 360x640 mobile viewport @ 3x DPR
  await send("Emulation.setDeviceMetricsOverride", {
    width: 360,
    height: 640,
    deviceScaleFactor: 3,
    mobile: true,
  });

  const evaluate = async (expression) => {
    const res = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return res?.result?.value;
  };

  const navigate = async (url) => {
    await send("Page.navigate", { url });
    await sleep(1600);
  };

  const waitFor = async (expr, timeoutMs = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const ok = await evaluate(expr);
        if (ok) return true;
      } catch {
        // page navigating
      }
      await sleep(300);
    }
    return false;
  };

  const clickButtonText = async (patternSource) =>
    evaluate(`(() => {
      const re = new RegExp(${JSON.stringify(patternSource)}, 'i');
      const els = [...document.querySelectorAll('button, a, [role="button"]')];
      const match = els.find(el => re.test((el.innerText || el.getAttribute('aria-label') || '').trim()));
      if (match) { match.scrollIntoView({ behavior: 'instant', block: 'center' }); match.click(); return true; }
      return false;
    })()`);

  const captureFrame = async (filePath) => {
    const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 88 });
    fs.writeFileSync(filePath, Buffer.from(shot.data, "base64"));
  };

  const close = () => {
    try { ws.close(); } catch { /* ignore */ }
    try { chrome.kill("SIGKILL"); } catch { /* ignore */ }
  };

  return { send, evaluate, navigate, waitFor, clickButtonText, captureFrame, close };
}

async function captureSegment(session, frames, framesDir, seconds, fps = 8, onTick = null) {
  const count = Math.max(1, Math.round(seconds * fps));
  const stepMs = 1000 / fps;
  for (let i = 0; i < count; i++) {
    const t0 = Date.now();
    if (onTick) await onTick(i, count);
    const fname = path.join(framesDir, `f_${String(frames.length).padStart(5, "0")}.jpg`);
    await session.captureFrame(fname);
    frames.push(fname);
    const spent = Date.now() - t0;
    if (spent < stepMs) await sleep(stepMs - spent);
  }
}

async function recordDemo(slot, session, framesDir) {
  const frames = [];

  if (slot === 1) {
    // /meridian — New York -> Peru / South America
    await session.navigate(`${BASE_URL}/meridian`);
    await session.waitFor(`document.querySelector('.mer-map-canvas') && document.querySelectorAll('.mer-stop-btn').length > 4`, 16000);
    await session.clickButtonText("New York");
    await sleep(1400);
    await captureSegment(session, frames, framesDir, 4.5, 6);

    // Smooth scroll to stats/daylight curve
    await session.evaluate(`window.scrollTo({ top: 320, behavior: 'smooth' })`);
    await captureSegment(session, frames, framesDir, 3.0, 6);

    // Scroll to timeline & click a South American stop along 74°W (Peru / Colombia / Andes)
    await session.evaluate(`(() => {
      const btns = [...document.querySelectorAll('.mer-stop-btn')];
      const south = btns.find(b => /Peru|Colombia|Ecuador|Machu Picchu|Bogot|Lima|Cusco|Quito|Cali/i.test(b.innerText)) || btns.find(b => /due south/i.test(b.innerText));
      if (south) { south.scrollIntoView({ behavior: 'instant', block: 'center' }); south.click(); return true; }
      return false;
    })()`);
    await sleep(900);
    await captureSegment(session, frames, framesDir, 3.5, 6);

    // Scroll back up to show the Leaflet map flown south to Peru/South America
    await session.evaluate(`(() => {
      const m = document.querySelector('.mer-map-canvas');
      if (m) m.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await sleep(1200);
    await captureSegment(session, frames, framesDir, 4.5, 6);

    // Brief flash of Share Meridian Card button
    await session.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
    await captureSegment(session, frames, framesDir, 2.5, 6);
  } else if (slot === 2) {
    // /sky — Live Flights Overhead
    await session.navigate(`${BASE_URL}/sky`);
    await session.waitFor(`document.querySelector('.sky-spotlight h2') && document.querySelectorAll('.sky-flight-card').length > 0`, 16000);
    await session.clickButtonText("^New York$");
    await sleep(1800);
    await captureSegment(session, frames, framesDir, 5.0, 6);

    // Scroll to live radar sweep & click a plane blip
    await session.evaluate(`(() => {
      const r = document.querySelector('.sky-radar-card');
      if (r) r.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await captureSegment(session, frames, framesDir, 4.0, 6);

    await session.evaluate(`(() => {
      const blips = [...document.querySelectorAll('.sky-radar-blip')];
      if (blips[1]) blips[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    })()`);
    await sleep(400);
    await captureSegment(session, frames, framesDir, 2.5, 6);

    // Back to spotlight showing selected plane + Share 9:16 My Sky Card button
    await session.evaluate(`window.scrollTo({ top: 240, behavior: 'instant' })`);
    await captureSegment(session, frames, framesDir, 4.5, 6);
  } else if (slot === 3) {
    // /voyages — Map-Synced Classic Audiobooks
    await session.navigate(`${BASE_URL}/voyages`);
    await session.waitFor(`document.querySelectorAll('.voy-shelf-card').length >= 4`, 16000);
    await sleep(1200);
    await captureSegment(session, frames, framesDir, 3.5, 6);

    // Open Around the World in Eighty Days
    await session.clickButtonText("Around the World in Eighty Days");
    await session.waitFor(`document.querySelector('.voy-map-canvas') && document.querySelectorAll('.voy-ch-item').length >= 10`, 16000);
    await sleep(1800);
    await captureSegment(session, frames, framesDir, 3.5, 6);

    // Click Chapter 7 (Suez Canal) so map flies from London to Suez
    await session.evaluate(`(() => {
      const chs = [...document.querySelectorAll('.voy-ch-item')];
      const suez = chs.find(c => /Suez/i.test(c.innerText)) || chs[6];
      if (suez) suez.click();
    })()`);
    await session.evaluate(`window.scrollTo({ top: 140, behavior: 'instant' })`);
    await sleep(1200);
    await captureSegment(session, frames, framesDir, 4.0, 6);

    // Click Play button
    await session.clickButtonText("Play narration");
    await sleep(300);

    // Switch to Bombay chapter so map flies to India
    await session.evaluate(`(() => {
      const chs = [...document.querySelectorAll('.voy-ch-item')];
      const bombay = chs.find(c => /Bombay/i.test(c.innerText)) || chs[10];
      if (bombay) bombay.click();
    })()`);
    await sleep(1400);
    await captureSegment(session, frames, framesDir, 4.0, 6);

    // Scroll to Read-Along panel
    await session.evaluate(`(() => {
      const r = document.querySelector('.voy-reader-card');
      if (r) r.scrollIntoView({ behavior: 'instant', block: 'start' });
    })()`);
    await sleep(700);
    await captureSegment(session, frames, framesDir, 3.0, 6);
  } else if (slot === 4) {
    // Part A: Cinematic 5-second 9:16 Colosseum Orbit-to-Ground Flyover
    await session.navigate(`${BASE_URL}/?flyover=colosseum&aspect=9x16&clean=1`);
    await session.waitFor(`window.__FLYOVER_STATE__ && window.__FLYOVER_STATE__.status !== 'loading'`, 14000);
    await captureSegment(session, frames, framesDir, 6.2, 8);

    // Part B: Cut into free daily Where in the World? photo mystery
    await session.navigate(`${BASE_URL}/?view=whereintheworld`);
    await session.waitFor(`document.querySelector('.witw-photo-wrap, .witw-panel, main')`, 14000);
    await sleep(1500);
    await captureSegment(session, frames, framesDir, 5.5, 6);

    // Scroll to clues & globe toggle
    await session.evaluate(`window.scrollTo({ top: 420, behavior: 'smooth' })`);
    await captureSegment(session, frames, framesDir, 3.5, 6);

    await session.clickButtonText("Drop 3D Globe Pin");
    await sleep(1800);
    await captureSegment(session, frames, framesDir, 4.0, 6);
  }

  return frames;
}

function assembleMp4({ frames, framesDir, voiceFile, voiceDuration, captionDir, chunks, outMp4 }) {
  const totalDuration = Math.min(29.5, Math.max(21.0, voiceDuration + 0.6));
  const perFrameDur = totalDuration / Math.max(1, frames.length);

  // Build FFmpeg concat list mapping captured frames smoothly over exact voice duration
  const concatListPath = path.join(framesDir, "frames.txt");
  const listLines = [];
  for (const fp of frames) {
    listLines.push(`file '${fp.replace(/'/g, "'\\''")}'`);
    listLines.push(`duration ${perFrameDur.toFixed(5)}`);
  }
  if (frames.length) {
    listLines.push(`file '${frames[frames.length - 1].replace(/'/g, "'\\''")}'`);
  }
  fs.writeFileSync(concatListPath, listLines.join("\n") + "\n", "utf8");

  const ffArgs = ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", concatListPath, "-i", voiceFile];
  let musicIdx = -1;
  if (fs.existsSync(PUBLIC_MUSIC)) {
    musicIdx = 2;
    ffArgs.push("-stream_loop", "-1", "-i", PUBLIC_MUSIC);
  }
  const capStartIdx = musicIdx === 2 ? 3 : 2;
  for (const ch of chunks) {
    ffArgs.push("-i", path.join(captionDir, `cap_${String(ch.index).padStart(3, "0")}.png`));
  }

  const graph = [];
  // Normalize base video to 1080x1920 30fps
  graph.push(`[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,format=rgba[base0]`);
  let prev = "base0";
  for (let i = 0; i < chunks.length; i++) {
    const ch = chunks[i];
    const outLabel = i === chunks.length - 1 ? "vraw" : `v${i + 1}`;
    const start = Math.max(0, ch.start).toFixed(3);
    const end = (ch.end + (i === chunks.length - 1 ? 1.0 : 0.0)).toFixed(3);
    graph.push(`[${prev}][${capStartIdx + i}:v]overlay=0:0:enable='between(t,${start},${end})'[${outLabel}]`);
    prev = outLabel;
  }
  graph.push(`[vraw]format=yuv420p[vout]`);

  let audioMap = "1:a";
  if (musicIdx === 2) {
    graph.push(
      `[1:a]aresample=44100,volume=1.0[vo];` +
      `[2:a]aresample=44100,volume=0.10,afade=t=in:st=0:d=0.8,afade=t=out:st=${Math.max(0, totalDuration - 1.5).toFixed(2)}:d=1.5[mu];` +
      `[vo][mu]amix=inputs=2:duration=first:dropout_transition=2[aout]`
    );
    audioMap = "[aout]";
  }

  ffArgs.push(
    "-filter_complex", graph.join(";"),
    "-map", "[vout]",
    "-map", audioMap,
    "-t", totalDuration.toFixed(2),
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-preset", "medium",
    "-crf", "20",
    "-r", "30",
    "-c:a", "aac",
    "-b:a", "192k",
    "-movflags", "+faststart",
    outMp4
  );

  execFileSync("ffmpeg", ffArgs, { stdio: "inherit" });
  return totalDuration;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const slot1Date = nextTuesday11AmEstUtc(START_TUESDAY);
  const manifestPath = path.join(OUT_DIR, "manifest.json");
  const existingManifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
    : { items: [] };
  const manifestById = new Map((existingManifest.items || []).map((i) => [i.id, i]));

  const targets = ONLY_SLOT
    ? VIDEOS.filter((v) => String(v.slot) === String(ONLY_SLOT))
    : VIDEOS;

  if (!targets.length) {
    throw new Error(`No video matched --only ${ONLY_SLOT}`);
  }

  for (const v of targets) {
    console.log(`\n🎬 Slot ${v.slot}: ${v.title}`);
    const workDir = path.join(OUT_DIR, `_work_${v.id}`);
    const framesDir = path.join(workDir, "frames");
    const capDir = path.join(workDir, "captions");
    fs.rmSync(workDir, { recursive: true, force: true });
    fs.mkdirSync(framesDir, { recursive: true });
    fs.mkdirSync(capDir, { recursive: true });

    const voiceFile = path.join(workDir, "voice.mp3");
    console.log("   1) Generating neural voiceover...");
    const voiceDur = await generateVoiceover(v.voiceover, voiceFile, v.speechRate);
    console.log(`      Voiceover duration: ${voiceDur.toFixed(2)}s`);

    const chunks = buildCaptionChunks(v.voiceover, voiceDur);
    const capSpecPath = path.join(workDir, "captions.json");
    fs.writeFileSync(
      capSpecPath,
      JSON.stringify(
        {
          width: 1080,
          height: 1920,
          urlPill: v.urlPill,
          captionBottomOffset: v.captionBottomOffset || 300,
          outDir: capDir,
          chunks,
        },
        null,
        2
      )
    );
    console.log("   2) Rendering bold burned-in caption overlays...");
    execFileSync("python3", [CAPTION_SCRIPT, capSpecPath], { stdio: "inherit" });

    console.log(`   3) Capturing live 1080x1920 demo from ${BASE_URL}...`);
    const session = await createBrowserSession();
    let frames = [];
    try {
      frames = await recordDemo(v.slot, session, framesDir);
    } finally {
      session.close();
    }
    console.log(`      Captured ${frames.length} frames.`);

    const outMp4 = path.join(OUT_DIR, v.filename);
    console.log("   4) Assembling 30fps H.264/AAC MP4 with FFmpeg...");
    const finalDur = assembleMp4({
      frames,
      framesDir,
      voiceFile,
      voiceDuration: voiceDur,
      captionDir: capDir,
      chunks,
      outMp4,
    });

    // Probe output
    const probe = probeMedia(outMp4);
    const vStream = probe.streams.find((s) => s.codec_type === "video");
    const aStream = probe.streams.find((s) => s.codec_type === "audio");
    const sizeMb = (fs.statSync(outMp4).size / (1024 * 1024)).toFixed(2);
    console.log(
      `   ✅ ${v.filename}: ${vStream?.width}x${vStream?.height} ${vStream?.r_frame_rate} ${vStream?.codec_name}/${aStream?.codec_name} | ${Number(probe.format.duration).toFixed(2)}s | ${sizeMb} MB`
    );

    const publishAt = addDays(slot1Date, v.offsetDays).toISOString();
    manifestById.set(v.id, {
      slot: v.slot,
      id: v.id,
      filename: v.filename,
      filePath: outMp4,
      durationSec: Number(Number(probe.format.duration || finalDur).toFixed(2)),
      sizeBytes: fs.statSync(outMp4).size,
      resolution: `${vStream?.width}x${vStream?.height}`,
      fps: vStream?.r_frame_rate,
      codecs: `${vStream?.codec_name}/${aStream?.codec_name}`,
      title: v.title,
      description: `${v.pinnedComment}\n\n${v.hashtags} #shorts`,
      pinnedComment: v.pinnedComment,
      targetUrl: v.targetUrl,
      hashtags: v.hashtags,
      tags: v.tags,
      publishAt,
      publishAtEst: formatEstLabel(publishAt),
      pinterest: {
        title: v.title,
        description: `${v.voiceover}\n\n${v.hashtags}`,
        link: v.targetUrl,
        scheduledFor: publishAt,
      },
    });

    // Clean up intermediate working directory to keep disk tidy
    fs.rmSync(workDir, { recursive: true, force: true });
  }

  const sortedItems = [...manifestById.values()].sort((a, b) => a.slot - b.slot);
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), baseUrl: BASE_URL, cadence: "Tue & Fri 11:00 AM EST (16:00 UTC)", items: sortedItems }, null, 2) + "\n",
    "utf8"
  );
  console.log(`\n📦 Saved manifest -> ${manifestPath}`);
}

main().catch((err) => {
  console.error("PROMO_SHORTS_FAILED:", err);
  process.exit(1);
});
