#!/usr/bin/env node
/**
 * Geonauts Guide 60-Second Explainer Video Studio (0$ extra cost)
 *
 * Uses your Google AI Pro Flow (Veo) clips + MusicFX/Lyria music + local FFmpeg & Pillow
 * to turn any Geonauts story (borders, connections, whyhere) into:
 *   - vertical-9x16.mp4   (YouTube Shorts, TikTok, Instagram Reels, Facebook Reels)
 *   - landscape-16x9.mp4  (YouTube, Classroom SmartBoard, /explore/ embeds)
 *
 * Usage:
 *   node scripts/make-explainer.mjs list [borders|connections|whyhere]
 *   node scripts/make-explainer.mjs plan <borders|connections|whyhere> <slug>
 *   node scripts/make-explainer.mjs render <borders|connections|whyhere> <slug>
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "src", "data");
const PUBLIC_DIR = path.join(ROOT, "public");
const OUT_ROOT = path.join(ROOT, "explainers");
const SITE = "https://www.geonautsguide.com";

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8"));
}

function loadStory(series, slug) {
  if (series === "borders") {
    const list = readJson("bordersOddities.json");
    const item = list.find((x) => x.slug === slug);
    if (!item) return null;
    const steps = (item.whyItExists || []).slice(0, 3);
    return {
      series: "borders",
      slug: item.slug,
      eyebrow: `WEIRD BORDERS · ${item.countries.join(" / ")}`,
      title: item.title,
      hook: `${item.weirdFact}. ${item.hook}`,
      coords: `${Math.abs(item.lat).toFixed(2)}°${item.lat >= 0 ? "N" : "S"}, ${Math.abs(item.lng).toFixed(2)}°${item.lng >= 0 ? "E" : "W"}`,
      exploreUrl: `${SITE}/explore/borders/${item.slug}/`,
      appUrl: `${SITE}/?view=borders&oddity=${encodeURIComponent(item.slug)}`,
      image: item.image ? path.join(PUBLIC_DIR, item.image.replace(/^\//, "")) : "",
      publicThumb: item.image || "/icon-512.png",
      ctaView: "borders",
      ctaParam: item.slug,
      scenes: [
        {
          role: "hook",
          heading: item.title.split(":")[0],
          caption: item.weirdFact,
          narration: `${item.title.split(":")[0]}. ${item.weirdFact}. ${item.hook}`,
          flowPrompt: `Cinematic aerial drone establishing shot over ${item.title} (${item.countries.join(" and ")}), golden hour sunlight, crisp documentary geography cinematography, smooth slow push-in, photorealistic, no text overlays, 4k.`,
        },
        {
          role: "beat1",
          heading: steps[0]?.title || "How it started",
          caption: (steps[0]?.text || item.subtitle).slice(0, 118),
          narration: `${steps[0]?.title || "Here is how it happened"}. ${steps[0]?.text || item.subtitle}`,
          flowPrompt: `Atmospheric documentary close-up showing historic street-level boundary markers, old European/local architecture and everyday life in ${item.countries.join(" / ")}, natural daylight, cinematic shallow depth of field, no text.`,
        },
        {
          role: "beat2",
          heading: steps[1]?.title || "Why it still exists",
          caption: (steps[1]?.text || item.travelerNote).slice(0, 118),
          narration: `${steps[1]?.title || "And even today"}. ${steps[1]?.text || ""} ${item.travelerNote}`,
          flowPrompt: `Sweeping high-altitude cinematic shot pulling back from ${item.title} toward the horizon showing the surrounding landscape of ${item.region}, warm documentary color grade, subtle clouds, no text.`,
        },
      ],
      musicPrompt: `Warm curious documentary underscore inspired by Vox and BBC Earth, gentle plucked marimba and soft strings, steady inquisitive pulse, 108 BPM, no vocals, 60 seconds, clean loopable ending.`,
    };
  }

  if (series === "connections") {
    const list = readJson("connections.json");
    const item = list.find((x) => x.id === slug);
    if (!item) return null;
    const steps = (item.steps || []).slice(0, 3);
    const imgFile = item.from?.image ? path.join(PUBLIC_DIR, "images", "connections", `${item.from.image}.jpg`) : "";
    return {
      series: "connections",
      slug: item.id,
      eyebrow: `PLANET CONNECTIONS · ${item.from.name} ↔ ${item.to.name}`,
      title: item.title,
      hook: item.teaser,
      coords: `${item.from.name} → ${item.to.name}`,
      exploreUrl: `${SITE}/explore/connections/${item.id}/`,
      appUrl: `${SITE}/?view=connections`,
      image: imgFile,
      publicThumb: item.from?.image ? `/images/connections/${item.from.image}.jpg` : "/icon-512.png",
      ctaView: "connections",
      ctaParam: "",
      scenes: [
        {
          role: "hook",
          heading: `${item.from.name} ↔ ${item.to.name}`,
          caption: item.title,
          narration: `${item.title} ${item.teaser}`,
          flowPrompt: `Cinematic aerial nature documentary shot of ${item.from.name} (${item.from.detail}), dramatic natural light, sweeping atmospheric motion, photorealistic National Geographic style, no text.`,
        },
        {
          role: "beat1",
          heading: steps[0]?.label || "The Hidden Thread",
          caption: (steps[0]?.text || item.reveal).slice(0, 118),
          narration: `${steps[0]?.text || item.reveal} ${steps[1]?.text || ""}`,
          flowPrompt: `Cinematic satellite-to-ocean aerial transition showing wind currents, clouds, and Earth curvature sweeping across continents from ${item.from.name} toward ${item.to.name}, photorealistic, no text.`,
        },
        {
          role: "beat2",
          heading: item.to.name,
          caption: (item.takeaway || steps[2]?.text || "").slice(0, 118),
          narration: `${steps[2]?.text || ""} ${item.takeaway}`,
          flowPrompt: `Lush cinematic drone shot arriving over ${item.to.name} (${item.to.detail}), rich sunlight and living landscape, documentary film look, slow pull-back reveal, no text.`,
        },
      ],
      musicPrompt: `Wondrous Earth-science documentary soundtrack, soft pulsing synth pad, light acoustic piano and subtle percussion, builds gently into an awe-inspiring finale, 100 BPM, instrumental, no vocals.`,
    };
  }

  if (series === "whyhere") {
    const list = readJson("why-here.json");
    const item = list.find((x) => x.id === slug);
    if (!item) return null;
    const steps = (item.steps || []).slice(0, 3);
    const imgFile = item.image ? path.join(PUBLIC_DIR, "images", "connections", `${item.image}.jpg`) : "";
    return {
      series: "whyhere",
      slug: item.id,
      eyebrow: `WHY HERE? · ${item.name}, ${item.country}`,
      title: `Why Was ${item.name} Built Here?`,
      hook: item.deck,
      coords: `${item.name}, ${item.country}`,
      exploreUrl: `${SITE}/explore/why-here/${item.id}/`,
      appUrl: `${SITE}/?view=whyhere&city=${encodeURIComponent(item.id)}`,
      image: imgFile,
      publicThumb: item.image ? `/images/connections/${item.image}.jpg` : "/icon-512.png",
      ctaView: "whyhere",
      ctaParam: item.id,
      scenes: [
        {
          role: "hook",
          heading: `Why ${item.name}?`,
          caption: item.title,
          narration: `Why was ${item.name} built in this exact spot? ${item.deck}`,
          flowPrompt: `Sweeping golden-hour aerial establishing shot of ${item.name}, ${item.country}, highlighting the natural geography—waterways, hills, harbor, or terrain—that shaped the city, documentary film style, no text.`,
        },
        {
          role: "beat1",
          heading: steps[0]?.title || "Geographic Advantage",
          caption: (steps[0]?.text || "").slice(0, 118),
          narration: `${steps[0]?.title || ""}. ${steps[0]?.text || ""} ${steps[1]?.text || ""}`,
          flowPrompt: `Cinematic low-altitude tracking shot following the river, harbor, or historic trade corridor of ${item.name}, ${item.country}, lively atmosphere, natural daylight, photorealistic, no text.`,
        },
        {
          role: "beat2",
          heading: "The Takeaway",
          caption: (item.takeaway || "").slice(0, 118),
          narration: `${item.takeaway}`,
          flowPrompt: `Wide cinematic sunset panorama pulling back over the modern skyline of ${item.name}, ${item.country} meeting its surrounding natural landscape, crisp documentary aesthetic, no text.`,
        },
      ],
      musicPrompt: `Curious urban-history documentary music, subtle pizzicato strings, warm Rhodes electric piano, light brushed drums, uplifting intellectual tone, 106 BPM, instrumental only.`,
    };
  }

  return null;
}

function listStories(series) {
  const groups = series ? [series] : ["borders", "connections", "whyhere"];
  for (const g of groups) {
    if (g === "borders") {
      const items = readJson("bordersOddities.json");
      console.log(`\n[borders] (${items.length} stories) — sample slugs:`);
      items.slice(0, 10).forEach((x) => console.log(`  borders ${x.slug}  —  ${x.title}`));
    } else if (g === "connections") {
      const items = readJson("connections.json");
      console.log(`\n[connections] (${items.length} stories) — sample slugs:`);
      items.slice(0, 10).forEach((x) => console.log(`  connections ${x.id}  —  ${x.from.name} ↔ ${x.to.name}`));
    } else if (g === "whyhere") {
      const items = readJson("why-here.json");
      console.log(`\n[whyhere] (${items.length} stories) — sample slugs:`);
      items.slice(0, 10).forEach((x) => console.log(`  whyhere ${x.id}  —  ${x.name}, ${x.country}`));
    }
  }
}

function planExplainer(series, slug) {
  const story = loadStory(series, slug);
  if (!story) {
    console.error(`Story not found: ${series} / ${slug}`);
    process.exit(1);
  }
  const workDir = path.join(OUT_ROOT, `${series}-${slug}`);
  const clipsDir = path.join(workDir, "clips");
  fs.mkdirSync(clipsDir, { recursive: true });

  const ctaNarration = "Spin this exact spot on our free 3D Earth at GeonautsGuide.com.";
  const scenes = story.scenes.map((s, idx) => ({
    index: idx + 1,
    eyebrow: story.eyebrow,
    heading: s.heading,
    caption: s.caption,
    narration: idx === story.scenes.length - 1 ? `${s.narration} ${ctaNarration}` : s.narration,
    cta: idx === story.scenes.length - 1 ? "Explore free 3D Globe → GeonautsGuide.com" : story.coords,
    flowPrompt: s.flowPrompt,
  }));

  const storyboard = {
    series: story.series,
    slug: story.slug,
    title: story.title,
    eyebrow: story.eyebrow,
    exploreUrl: story.exploreUrl,
    appUrl: story.appUrl,
    fallbackImage: story.image,
    publicThumb: story.publicThumb,
    ctaView: story.ctaView,
    ctaParam: story.ctaParam,
    ctaLine: "Explore free 3D Globe → GeonautsGuide.com",
    musicPrompt: story.musicPrompt,
    scenes,
  };
  fs.writeFileSync(path.join(workDir, "storyboard.json"), JSON.stringify(storyboard, null, 2));

  const fullScript = scenes.map((s) => `[Scene ${s.index}] ${s.narration}`).join("\n\n");
  const jsonEntry = JSON.stringify(
    {
      id: `${series}-${slug}`,
      series,
      slug,
      title: story.title,
      eyebrow: story.eyebrow,
      durationSec: 55,
      youtubeId: "PASTE_YOUTUBE_VIDEO_ID_HERE",
      thumbnail: story.publicThumb,
      description: story.hook.slice(0, 155),
      uploadDate: new Date().toISOString().slice(0, 10),
      ctaView: story.ctaView,
      ctaParam: story.ctaParam,
    },
    null,
    2
  );

  const brief = `# Geonauts 60-Second Explainer Brief: ${story.title}

- **Series / Slug:** \`${series}\` / \`${slug}\`
- **Deep Link (SEO page):** ${story.exploreUrl}
- **Interactive 3D App Link:** ${story.appUrl}

---

## Step 1 — Generate 3 Clips in Google Flow (Veo) (~30 Pro Credits)
Open **Google Flow** (included with your Google AI Pro plan), generate 1 clip per scene (6–8s each, Veo 3.1 Lite), and save them into:
\`${clipsDir}/\` as **\`1.mp4\`**, **\`2.mp4\`**, and **\`3.mp4\`**.

${scenes.map((s) => `### Clip ${s.index} (\`clips/${s.index}.mp4\`)\n> ${s.flowPrompt}\n`).join("\n")}

---

## Step 2 — Optional Custom Royalty-Free Music (Google Labs MusicFX / Lyria — Free)
Generate a 60-second underscore track and save it as \`${workDir}/music.mp3\` (if skipped, the renderer automatically uses \`public/audio/guide-background.mp3\`):
> ${story.musicPrompt}

---

## Step 3 — Narration Script (~45–55 seconds)
*(Optional: save your own recording or AI voiceover as \`${workDir}/voiceover.mp3\`; otherwise \`render\` generates it automatically!)*

${fullScript}

---

## Step 4 — Render Hybrid Flow + 30fps Motion Graphics MP4s Locally ($0)
\`\`\`bash
npm run motion ${series} ${slug} vertical
npm run motion ${series} ${slug} landscape
\`\`\`
Automatically blends any Google Flow Veo clips in \`clips/\` + your MusicFX \`music.mp3\` underneath the 30fps animated maps, diagrams, HUD, and word-by-word captions!
Outputs:
- \`${workDir}/motion-vertical-9x16.mp4\` → Upload to **YouTube Shorts, TikTok, Instagram Reels, Facebook Reels**
- \`${workDir}/motion-landscape-16x9.mp4\` → Upload to **YouTube (16:9)** / Classroom SmartBoard

---

## Step 5 — Copy-Paste Social Captions & Links

### YouTube Shorts / YouTube Description
\`\`\`
${story.title} 🌍

${story.hook}

Spin this exact location on our free interactive 3D Earth (no login, no ads):
👉 ${story.exploreUrl}

#geography #worldmaps #history #geonautsguide #shorts
\`\`\`
**YouTube Pinned Comment:**
\`Want to spin this on the 3D Earth yourself? Free, no login: ${story.exploreUrl} 🌍\`

### Facebook Reels
- **Caption:** \`${story.title} 🌍 Would you have guessed how this happened? (Link to the free 3D Earth map in the first comment!)\`
- **First Comment (clickable!):** \`Explore it free on our interactive 3D globe: ${story.exploreUrl}\`

### Instagram Reels
- **Caption:** \`${story.title} 🌍 Comment "GLOBE" and I'll send you the free interactive 3D map link! #geography #maps #travel #geonautsguide\`

### TikTok
- **Caption:** \`${story.title} 🌍 Try the free 3D globe at GeonautsGuide.com #geography #maps #learnonTikTok #geonautsguide\`

---

## Step 6 — Embed on GeonautsGuide.com + Unlock Google VideoObject SEO
Paste this object into \`src/data/explainerVideos.json\` (replace \`youtubeId\`), commit & push:
\`\`\`json
${jsonEntry}
\`\`\`
`;

  fs.writeFileSync(path.join(workDir, "brief.md"), brief);
  console.log(`\n✅ Created explainer brief & storyboard in:\n   ${workDir}/brief.md`);
  console.log(`\nNext:\n  1. Copy the 3 Veo prompts from brief.md into Google Flow and save clips as clips/1.mp4, clips/2.mp4, clips/3.mp4`);
  console.log(`  2. Run: node scripts/make-explainer.mjs render ${series} ${slug}`);
}

function probeDuration(filePath) {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
    { encoding: "utf8" }
  ).trim();
  const sec = Number(out);
  return Number.isFinite(sec) && sec > 0 ? sec : 10;
}

function hasBinary(name) {
  try {
    execFileSync("which", [name], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function synthesizeSceneAudio(text, outMp3) {
  if (hasBinary("edge-tts")) {
    execFileSync("edge-tts", ["--voice", "en-US-AndrewNeural", "--rate=-3%", "--text", text, "--write-media", outMp3], {
      stdio: "inherit",
    });
    return;
  }

  // Try Geonauts Guide's own neural TTS endpoint for studio-quality documentary voice
  const speechEndpoint = process.env.GEONAUTS_SPEECH_URL || `${SITE}/api/speech`;
  try {
    const res = await fetch(speechEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice: "en-US-AndrewMultilingualNeural", rate: 0.98 }),
      signal: AbortSignal.timeout(45000),
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 2048) {
        fs.writeFileSync(outMp3, buf);
        return;
      }
    }
  } catch {
    // Fall back to local macOS voice
  }

  const tmpAiff = outMp3.replace(/\.mp3$/, ".aiff");
  execFileSync("say", ["-v", "Samantha", "-r", "178", "--data-format=LEI16@22050", "-o", tmpAiff, text]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", tmpAiff, "-codec:a", "libmp3lame", "-q:a", "3", outMp3]);
  fs.unlinkSync(tmpAiff);
}

function renderVariant(workDir, sb, sceneDurations, voiceFile, musicFile, variant) {
  const isVertical = variant === "vertical";
  const w = isVertical ? 1080 : 1920;
  const h = isVertical ? 1920 : 1080;
  const outFile = path.join(workDir, isVertical ? "vertical-9x16.mp4" : "landscape-16x9.mp4");
  const clipsDir = path.join(workDir, "clips");
  const overlaysDir = path.join(workDir, "overlays");
  const tmpSegments = [];

  for (let i = 0; i < sb.scenes.length; i++) {
    const dur = Math.max(4, sceneDurations[i] || 12);
    const clipPath = path.join(clipsDir, `${i + 1}.mp4`);
    const overlayPath = path.join(overlaysDir, `${variant}_scene_${i + 1}.png`);
    const segPath = path.join(workDir, `_tmp_${variant}_${i + 1}.mp4`);
    tmpSegments.push(segPath);

    if (fs.existsSync(clipPath)) {
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-loglevel",
          "error",
          "-stream_loop",
          "-1",
          "-i",
          clipPath,
          "-i",
          overlayPath,
          "-t",
          dur.toFixed(2),
          "-filter_complex",
          `[0:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,fps=30[bg];[bg][1:v]overlay=0:0:format=auto,format=yuv420p[v]`,
          "-map",
          "[v]",
          "-an",
          "-c:v",
          "libx264",
          "-preset",
          "medium",
          "-crf",
          "20",
          segPath,
        ],
        { stdio: "inherit" }
      );
    } else if (sb.fallbackImage && fs.existsSync(sb.fallbackImage)) {
      const frames = Math.ceil(dur * 30);
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-loglevel",
          "error",
          "-loop",
          "1",
          "-i",
          sb.fallbackImage,
          "-i",
          overlayPath,
          "-t",
          dur.toFixed(2),
          "-filter_complex",
          `[0:v]scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase,crop=${w * 2}:${h * 2},zoompan=z='min(zoom+0.0007,1.18)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=30,setsar=1[bg];[bg][1:v]overlay=0:0:format=auto,format=yuv420p[v]`,
          "-map",
          "[v]",
          "-an",
          "-c:v",
          "libx264",
          "-preset",
          "medium",
          "-crf",
          "20",
          segPath,
        ],
        { stdio: "inherit" }
      );
    } else {
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-loglevel",
          "error",
          "-f",
          "lavfi",
          "-i",
          `color=c=#11221B:s=${w}x${h}:r=30:d=${dur.toFixed(2)}`,
          "-i",
          overlayPath,
          "-filter_complex",
          `[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v]`,
          "-map",
          "[v]",
          "-an",
          "-c:v",
          "libx264",
          "-preset",
          "medium",
          "-crf",
          "20",
          segPath,
        ],
        { stdio: "inherit" }
      );
    }
  }

  const concatList = path.join(workDir, `_concat_${variant}.txt`);
  fs.writeFileSync(concatList, tmpSegments.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n"));

  const totalDur = sceneDurations.reduce((a, b) => a + b, 0);
  const args = [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    concatList,
    "-i",
    voiceFile,
  ];
  if (musicFile && fs.existsSync(musicFile)) {
    args.push(
      "-stream_loop",
      "-1",
      "-i",
      musicFile,
      "-filter_complex",
      `[1:a]aresample=44100,volume=1.0[vo];[2:a]aresample=44100,volume=0.14,afade=t=in:st=0:d=1.2,afade=t=out:st=${Math.max(0, totalDur - 1.8).toFixed(2)}:d=1.8[mu];[vo][mu]amix=inputs=2:duration=first:dropout_transition=2[a]`,
      "-map",
      "0:v",
      "-map",
      "[a]"
    );
  } else {
    args.push("-map", "0:v", "-map", "1:a");
  }
  args.push("-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", outFile);
  execFileSync("ffmpeg", args, { stdio: "inherit" });

  fs.unlinkSync(concatList);
  tmpSegments.forEach((p) => fs.existsSync(p) && fs.unlinkSync(p));
  return outFile;
}

async function renderExplainer(series, slug) {
  const workDir = path.join(OUT_ROOT, `${series}-${slug}`);
  const sbPath = path.join(workDir, "storyboard.json");
  if (!fs.existsSync(sbPath)) {
    planExplainer(series, slug);
  }
  const sb = JSON.parse(fs.readFileSync(sbPath, "utf8"));

  // 1. Render crisp RGBA caption & brand overlays via Pillow
  execFileSync("python3", [path.join(__dirname, "render-captions.py"), sbPath], { stdio: "inherit" });

  // 2. Prepare narration audio (use custom voiceover.mp3 if user provided one, else per-scene TTS)
  const customVoice = path.join(workDir, "voiceover.mp3");
  let voiceFile = customVoice;
  let sceneDurations = [];

  if (fs.existsSync(customVoice)) {
    const total = probeDuration(customVoice);
    const weights = sb.scenes.map((s) => Math.max(20, s.narration.length));
    const sum = weights.reduce((a, b) => a + b, 0);
    sceneDurations = weights.map((w) => (total * w) / sum);
  } else {
    const audioDir = path.join(workDir, "audio");
    fs.mkdirSync(audioDir, { recursive: true });
    const parts = [];
    for (let i = 0; i < sb.scenes.length; i++) {
      const partPath = path.join(audioDir, `scene_${i + 1}.mp3`);
      await synthesizeSceneAudio(sb.scenes[i].narration, partPath);
      sceneDurations.push(probeDuration(partPath) + 0.35);
      parts.push(partPath);
    }
    const audioConcat = path.join(audioDir, "list.txt");
    fs.writeFileSync(audioConcat, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n"));
    voiceFile = path.join(audioDir, "combined_voiceover.mp3");
    execFileSync("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      audioConcat,
      "-c:a",
      "libmp3lame",
      "-q:a",
      "3",
      voiceFile,
    ]);
  }

  const customMusic = path.join(workDir, "music.mp3");
  const defaultMusic = path.join(PUBLIC_DIR, "audio", "guide-background.mp3");
  const musicFile = fs.existsSync(customMusic) ? customMusic : fs.existsSync(defaultMusic) ? defaultMusic : "";

  const verticalOut = renderVariant(workDir, sb, sceneDurations, voiceFile, musicFile, "vertical");
  const landscapeOut = renderVariant(workDir, sb, sceneDurations, voiceFile, musicFile, "landscape");

  console.log(`\n🎬 Rendered both explainer formats:`);
  console.log(`   9:16 Vertical (YT Shorts / TikTok / IG / FB): ${verticalOut}`);
  console.log(`   16:9 Landscape (YouTube / SmartBoard):        ${landscapeOut}`);
}

const [, , cmd, series, slug] = process.argv;
if (cmd === "list") {
  listStories(series);
} else if (cmd === "plan" && series && slug) {
  planExplainer(series, slug);
} else if (cmd === "render" && series && slug) {
  await renderExplainer(series, slug);
} else {
  console.log(`Geonauts Guide 60-Second Explainer Studio

Commands:
  node scripts/make-explainer.mjs list [borders|connections|whyhere]
  node scripts/make-explainer.mjs plan <borders|connections|whyhere> <slug>
  node scripts/make-explainer.mjs render <borders|connections|whyhere> <slug>

Example:
  node scripts/make-explainer.mjs plan borders baarle-nassau-baarle-hertog
  node scripts/make-explainer.mjs render borders baarle-nassau-baarle-hertog
`);
}
