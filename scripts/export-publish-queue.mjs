#!/usr/bin/env node
/**
 * Geonauts Guide — Publish Queue Exporter for RackNerd + n8n
 *
 * Packages every rendered Short in explainers/<series>-<slug>/motion-vertical-9x16.mp4
 * that is NOT yet live in src/data/explainerVideos.json into:
 *   explainers/publish-queue/<id>/
 *     ├── video.mp4
 *     └── metadata.json   (YT/FB/IG/TikTok copy + siteEntryTemplate for GitHub auto-commit)
 *
 * Usage:
 *   npm run queue
 *   node scripts/export-publish-queue.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "src", "data");
const EXPLAINERS_DIR = path.join(ROOT, "explainers");
const QUEUE_DIR = path.join(EXPLAINERS_DIR, "publish-queue");
const SITE = "https://www.geonautsguide.com";

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function probeDurationSec(filePath) {
  try {
    const out = execFileSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
      { encoding: "utf8" }
    ).trim();
    const sec = Math.round(Number(out));
    return Number.isFinite(sec) && sec > 0 ? sec : 45;
  } catch {
    return 45;
  }
}

function buildMetadata(storyboard, videoPath) {
  const id = `${storyboard.series}-${storyboard.slug}`;
  const durationSec = probeDurationSec(videoPath);
  const shortTitle = (storyboard.title || id).split(":")[0].trim();
  const hook = storyboard.scenes?.[0]?.caption || storyboard.title;
  const exploreUrl = storyboard.exploreUrl || `${SITE}/explore/${storyboard.series}/${storyboard.slug}/`;

  // Punchy <= 100 char YouTube Shorts title
  const rawYtTitle =
    storyboard.slug === "baarle-nassau-baarle-hertog"
      ? "The Town Split Into 30 Pieces of Two Countries 🌍 #shorts"
      : storyboard.slug === "diomede-islands"
        ? "2.4 Miles Apart, 21 Hours Apart: Tomorrow & Today 🌍 #shorts"
        : `${shortTitle}: ${hook}`.slice(0, 88) + " 🌍 #shorts";

  const ytDescription = [
    `${storyboard.title} 🌍`,
    "",
    hook,
    "",
    "Spin this exact location on our free interactive 3D Earth (no login, no ads):",
    `👉 ${exploreUrl}`,
    "",
    "#geography #worldmaps #history #borders #geonautsguide #shorts",
  ].join("\n");

  const today = new Date().toISOString().slice(0, 10);

  return {
    id,
    series: storyboard.series,
    slug: storyboard.slug,
    durationSec,
    videoFilename: "video.mp4",
    exploreUrl,
    appUrl: storyboard.appUrl || `${SITE}/?view=${storyboard.ctaView || storyboard.series}`,
    youtube: {
      title: rawYtTitle,
      description: ytDescription,
      tags: ["geography", "world maps", "weird borders", "history", "geonauts guide", "shorts", shortTitle.toLowerCase()],
      categoryId: "27",
      privacyStatus: "public",
      pinnedComment: `Spin this on our free interactive 3D globe (no login): ${exploreUrl} 🌍`,
    },
    facebook: {
      caption: `${storyboard.title} 🌍 Would you have guessed how this happened? (Free 3D Earth link in the first comment!)`,
      firstComment: `Explore it free on our interactive 3D globe: ${exploreUrl}`,
    },
    instagram: {
      caption: `${storyboard.title} 🌍 Explore it free on our 3D globe at GeonautsGuide.com! #geography #maps #travel #history #geonautsguide`,
    },
    tiktok: {
      caption: `${storyboard.title} 🌍 Spin the free 3D globe at GeonautsGuide.com #geography #maps #learnonTikTok #geonautsguide`,
    },
    siteEntryTemplate: {
      id,
      series: storyboard.series,
      slug: storyboard.slug,
      title: storyboard.title,
      eyebrow: storyboard.eyebrow,
      durationSec,
      youtubeId: "",
      thumbnail: storyboard.publicThumb || `/images/${storyboard.series}/${storyboard.slug}.webp`,
      description: hook,
      uploadDate: today,
      ctaView: storyboard.ctaView || storyboard.series,
      ctaParam: storyboard.ctaParam || storyboard.slug,
    },
  };
}

function main() {
  if (!fs.existsSync(EXPLAINERS_DIR)) {
    console.log("No explainers/ directory yet.");
    return;
  }

  const liveVideos = readJson(path.join(DATA_DIR, "explainerVideos.json"));
  const liveIds = new Set(liveVideos.map((v) => v.id));

  fs.mkdirSync(QUEUE_DIR, { recursive: true });

  const dirs = fs
    .readdirSync(EXPLAINERS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !["publish-queue", "ready-to-upload"].includes(d.name))
    .map((d) => d.name)
    .sort();

  let exported = 0;
  for (const dirName of dirs) {
    const dirPath = path.join(EXPLAINERS_DIR, dirName);
    const mp4Path = path.join(dirPath, "motion-vertical-9x16.mp4");
    const sbPath = path.join(dirPath, "storyboard.json");
    if (!fs.existsSync(mp4Path) || !fs.existsSync(sbPath)) continue;

    const storyboard = readJson(sbPath);
    const id = `${storyboard.series}-${storyboard.slug}`;
    if (liveIds.has(id)) {
      console.log(`⏭️  Skipping ${id} (already live in explainerVideos.json)`);
      continue;
    }

    const itemDir = path.join(QUEUE_DIR, id);
    fs.mkdirSync(itemDir, { recursive: true });
    fs.copyFileSync(mp4Path, path.join(itemDir, "video.mp4"));
    const meta = buildMetadata(storyboard, mp4Path);
    fs.writeFileSync(path.join(itemDir, "metadata.json"), JSON.stringify(meta, null, 2));
    console.log(`✅ Queued: ${id} (${meta.durationSec}s) -> ${itemDir}`);
    exported += 1;
  }

  console.log(`\n📦 Publish queue ready (${exported} Short(s)) at:\n   ${QUEUE_DIR}`);
}

main();
