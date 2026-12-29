#!/usr/bin/env node
/**
 * Geonauts Guide — Staggered YouTube Shorts Uploader (Tue & Fri 11:00 AM EST / 16:00 UTC)
 *
 * Uses YouTube Data API v3 resumable uploads with `privacyStatus: "private"` and native
 * `publishAt` scheduled publishing (1 Short every 3–4 days).
 *
 * Usage:
 *   node scripts/shorts/upload-promo-youtube.mjs --dry-run
 *   node scripts/shorts/upload-promo-youtube.mjs --export-racknerd-queue
 *   YOUTUBE_CLIENT_ID=... YOUTUBE_CLIENT_SECRET=... YOUTUBE_REFRESH_TOKEN=... node scripts/shorts/upload-promo-youtube.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");
const DIST_DIR = path.join(ROOT, "dist-promo-shorts");
const MANIFEST_PATH = path.join(DIST_DIR, "manifest.json");
const RESULTS_PATH = path.join(DIST_DIR, "upload-results.json");
const QUEUE_DIR = path.join(ROOT, "explainers", "publish-queue");

const DRY_RUN = process.argv.includes("--dry-run");
const FORCE = process.argv.includes("--force");
const EXPORT_QUEUE = process.argv.includes("--export-racknerd-queue");

async function getAccessToken() {
  if (process.env.YOUTUBE_ACCESS_TOKEN) {
    return process.env.YOUTUBE_ACCESS_TOKEN.trim();
  }
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
  const refreshToken = process.env.YOUTUBE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Missing YouTube OAuth credentials. Set YOUTUBE_ACCESS_TOKEN or (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN)."
    );
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) {
    throw new Error(`OAuth token refresh failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  if (!data.access_token) throw new Error("No access_token returned from Google OAuth");
  return data.access_token;
}

async function uploadResumable(item, accessToken) {
  const fileBuf = fs.readFileSync(item.filePath);
  const metadata = {
    snippet: {
      title: item.title.slice(0, 100),
      description: item.description,
      tags: item.tags || [],
      categoryId: "27", // Education
      defaultLanguage: "en",
    },
    status: {
      privacyStatus: "private",
      publishAt: item.publishAt,
      selfDeclaredMadeForKids: false,
    },
  };

  const initRes = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(fileBuf.length),
        "X-Upload-Content-Type": "video/mp4",
      },
      body: JSON.stringify(metadata),
    }
  );
  if (!initRes.ok) {
    throw new Error(`YouTube resumable init failed (${initRes.status}): ${await initRes.text()}`);
  }
  const uploadUrl = initRes.headers.get("location");
  if (!uploadUrl) throw new Error("No Location header returned for YouTube resumable upload");

  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(fileBuf.length),
    },
    body: fileBuf,
  });
  if (!putRes.ok) {
    throw new Error(`YouTube video PUT failed (${putRes.status}): ${await putRes.text()}`);
  }
  return putRes.json();
}

function validateCadence(items) {
  const diffs = [];
  for (let i = 1; i < items.length; i++) {
    const prev = new Date(items[i - 1].publishAt).getTime();
    const cur = new Date(items[i].publishAt).getTime();
    const gapDays = Math.round((cur - prev) / 86400000);
    diffs.push(gapDays);
  }
  for (const item of items) {
    const d = new Date(item.publishAt);
    const day = d.getUTCDay(); // 2 = Tue, 5 = Fri
    if (day !== 2 && day !== 5) {
      throw new Error(`Schedule check failed: ${item.filename} is on UTC day ${day} (expected Tue=2 or Fri=5)`);
    }
    if (d.getUTCHours() !== 16) {
      throw new Error(`Schedule check failed: ${item.filename} is at ${d.getUTCHours()}:00Z (expected 16:00Z / 11:00 AM EST)`);
    }
  }
  return diffs;
}

function exportToRacknerdQueue(items) {
  fs.mkdirSync(QUEUE_DIR, { recursive: true });
  for (const item of items) {
    const dest = path.join(QUEUE_DIR, `promo-${item.id}`);
    fs.mkdirSync(dest, { recursive: true });
    fs.copyFileSync(item.filePath, path.join(dest, "video.mp4"));
    fs.writeFileSync(
      path.join(dest, "metadata.json"),
      JSON.stringify(
        {
          id: `promo-${item.id}`,
          durationSec: Math.round(item.durationSec),
          videoFilename: "video.mp4",
          targetUrl: item.targetUrl,
          publishAt: item.publishAt,
          youtube: {
            title: item.title,
            description: item.description,
            tags: item.tags,
            categoryId: "27",
            privacyStatus: "private",
            publishAt: item.publishAt,
            selfDeclaredMadeForKids: false,
            pinnedComment: item.pinnedComment,
          },
          pinterest: item.pinterest,
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
  }
  console.log(`Exported ${items.length} scheduled promo packages -> ${QUEUE_DIR}`);
}

async function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`Manifest not found at ${MANIFEST_PATH}. Run: npm run shorts:promo`);
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const items = manifest.items || [];
  if (!items.length) throw new Error("Manifest has zero items.");

  for (const item of items) {
    if (!fs.existsSync(item.filePath)) {
      throw new Error(`Missing rendered MP4: ${item.filePath}`);
    }
  }

  const gaps = validateCadence(items);
  console.log("=== STAGGERED PROMO SHORTS SCHEDULE (Tue & Fri · 11:00 AM EST / 16:00 UTC) ===");
  for (const item of items) {
    const mb = (item.sizeBytes / (1024 * 1024)).toFixed(2);
    console.log(
      `\n[Slot ${item.slot}] ${item.filename} (${mb} MB · ${item.durationSec}s · ${item.resolution} ${item.codecs})\n` +
      `  publishAt (UTC): ${item.publishAt}\n` +
      `  publishAt (EST): ${item.publishAtEst}\n` +
      `  Title:           ${item.title}\n` +
      `  Link / Pinned:   ${item.pinnedComment}\n` +
      `  Hashtags:        ${item.hashtags}\n` +
      `  Pinterest Pin:   ${item.pinterest?.link}`
    );
  }
  console.log(`\nCadence gaps (days between uploads): ${gaps.join("d, ")}d ✅`);

  if (EXPORT_QUEUE) {
    exportToRacknerdQueue(items);
  }

  if (DRY_RUN) {
    console.log("\nDRY RUN complete — no videos uploaded.");
    return;
  }

  const results = fs.existsSync(RESULTS_PATH)
    ? JSON.parse(fs.readFileSync(RESULTS_PATH, "utf8"))
    : {};
  const accessToken = await getAccessToken();

  for (const item of items) {
    if (results[item.id]?.videoId && !FORCE) {
      console.log(`Skipping Slot ${item.slot} (${item.id}) — already uploaded as ${results[item.id].videoId}`);
      continue;
    }
    console.log(`Uploading Slot ${item.slot}: ${item.filename} (scheduled ${item.publishAt})...`);
    const uploaded = await uploadResumable(item, accessToken);
    results[item.id] = {
      videoId: uploaded.id,
      youtubeUrl: `https://youtube.com/shorts/${uploaded.id}`,
      publishAt: item.publishAt,
      pinnedComment: item.pinnedComment,
      uploadedAt: new Date().toISOString(),
    };
    fs.writeFileSync(RESULTS_PATH, JSON.stringify(results, null, 2) + "\n", "utf8");
    console.log(`  ✅ Scheduled! https://youtube.com/shorts/${uploaded.id} -> goes public ${item.publishAtEst}`);
  }
}

main().catch((err) => {
  console.error("UPLOAD_PROMO_FAILED:", err.message || err);
  process.exit(1);
});
