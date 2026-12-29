# Automated 9:16 Promo Shorts & Pinterest Video Pins

Generates 4 vertical (`1080×1920`, `30fps`, H.264 + AAC, bold burned-in captions) live demo Shorts directly from `https://www.geonautsguide.com`, plus a staggered **Tuesday & Friday at 11:00 AM EST (`16:00 UTC`)** upload schedule for both YouTube Shorts and Pinterest Video Pins.

## 1. Generate all 4 MP4s locally
Uses local Google Chrome (headless CDP at `360×640 @ 3x DPR` = native `1080×1920`), free neural voiceover via `/api/speech`, Python Pillow caption overlays, and `ffmpeg`:

```bash
npm run shorts:promo
```

Single slot regeneration:
```bash
node scripts/shorts/generate-promo-shorts.mjs --only 1
```

Outputs (gitignored) to `dist-promo-shorts/`:
- `01-meridian-peru-nyc.mp4` — Slot 1 (Next Tue 11:00 AM EST)
- `02-sky-live-flights.mp4` — Slot 2 (Next Fri 11:00 AM EST)
- `03-voyages-map-audiobooks.mp4` — Slot 3 (Following Tue 11:00 AM EST)
- `04-daily-3d-mystery.mp4` — Slot 4 (Following Fri 11:00 AM EST)
- `manifest.json` — titles, descriptions, hashtags, target URLs, pinned comments, and `publishAt` ISO timestamps.

## 2. Preview Staggered Upload Schedule (`--dry-run`)
```bash
npm run shorts:upload -- --dry-run
```

## 3. Schedule-Upload to YouTube Data API v3
Each video uploads with `privacyStatus: "private"`, `selfDeclaredMadeForKids: false`, and YouTube's native `publishAt` timestamp so **only 1 Short publishes every 3–4 days (Tue & Fri 11:00 AM EST)**.

```bash
YOUTUBE_CLIENT_ID="..." \
YOUTUBE_CLIENT_SECRET="..." \
YOUTUBE_REFRESH_TOKEN="..." \
npm run shorts:upload
```

(Alternatively set `YOUTUBE_ACCESS_TOKEN` directly.) Uploaded IDs are saved in `dist-promo-shorts/upload-results.json` so re-runs skip already-scheduled slots.

> **Pinned Comment:** Once each Short goes public (or via your existing RackNerd n8n `Auto-Comment Link on YouTube` node), post the `pinnedComment` printed in `manifest.json`.

## 4. Reuse the Same 4 MP4s as Pinterest Video Pins
1. In Pinterest Business → **Create Pin** (or schedule via Pinterest Business Hub / RackNerd queue using `--export-racknerd-queue`):
2. Upload each MP4 from `dist-promo-shorts/` on the **exact same Tuesday & Friday 11:00 AM EST cadence** from `manifest.json` (`pinterest.title`, `pinterest.description`, `pinterest.link`).
3. To package them for RackNerd/n8n:
   ```bash
   node scripts/shorts/upload-promo-youtube.mjs --dry-run --export-racknerd-queue
   ```
   This copies each MP4 + `metadata.json` into `explainers/publish-queue/promo-0*/`.
