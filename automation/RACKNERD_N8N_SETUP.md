# RackNerd + n8n Auto-Publisher for Geonauts Guide Shorts

This connects your Mac (Antigravity + Google Flow AI Pro credits) to your **RackNerd n8n** server so Shorts publish automatically every day to **YouTube Shorts** (and optionally TikTok / Instagram / Facebook) **and** auto-update `www.geonautsguide.com` with **"60-Second Earth"** + Google `VideoObject` SEO.

## Step 1 — Package Ready Shorts on Your Mac
After rendering Shorts locally (`npm run motion borders <slug> vertical`), run:
```bash
npm run queue
```
This builds `explainers/publish-queue/<id>/` containing:
- `video.mp4`
- `metadata.json` (YouTube title/description/tags/pinned comment, FB/IG/TikTok captions, and the exact `explainerVideos.json` entry)

## Step 2 — Sync Queue to Your RackNerd Server
Replace `USER@YOUR_RACKNERD_IP` and `/data/geonauts-queue/` with your mounted n8n volume path:
```bash
rsync -avz explainers/publish-queue/ USER@YOUR_RACKNERD_IP:/data/geonauts-queue/
```
*(Tip: If n8n runs in Docker on RackNerd, make sure `/data/geonauts-queue` and `/data/geonauts-published` are bind-mounted into the n8n container, e.g. `-v /root/geonauts-data:/data`.)*

## Step 3 — Import Workflow Into n8n
1. Open your RackNerd n8n UI → **Workflows → Import from File** → pick `automation/n8n-geonauts-daily-publisher.json`.
2. Attach **2 credentials**:
   - **YouTube OAuth2** on `Upload to YouTube Shorts` (your Geonauts Guide YouTube channel).
   - **GitHub API (Personal Access Token)** with `contents:write` on `djcastelino/geonautsguide` for the two GitHub nodes.
3. *(Optional)* Wire your existing DivingPilgrim **Facebook / Instagram / TikTok** upload nodes in parallel right off `Load video.mp4 Binary` — `metadata.json` already includes ready-to-use `facebook.caption`, `facebook.firstComment`, `instagram.caption`, and `tiktok.caption`!
4. Click **Test Workflow** once to publish Short #1 live immediately, then toggle **Active** for daily 9 AM auto-drip!
