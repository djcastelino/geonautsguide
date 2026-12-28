import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Headphones,
  Layers,
  MapPin,
  Menu,
  Moon,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Share2,
  Volume2,
  X,
} from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import catalogData from "../data/audioVoyages.json";
import { createVoyageAmbience } from "../utils/voyageAmbience";
import { trackUmami } from "../utils/analytics";
import "./AudioVoyages.css";

const OrbitFlyover = lazy(() => import("./OrbitFlyover"));

const VOYAGES = Array.isArray(catalogData?.voyages) ? catalogData.voyages : [];
const PROGRESS_KEY = "geonauts_voyage_progress_v1";
const SPEEDS = [0.8, 1.0, 1.25, 1.5, 2.0];
const AMBIENCE_MODES = [
  ["off", "Off"],
  ["ocean", "Ocean Waves"],
  ["train", "Night Train"],
  ["rain", "Soft Rain"],
  ["fireplace", "Cabin Fireplace"],
];

const ESRI_IMAGERY_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ESRI_STREET_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";

const dictCache = new Map();
const chapterTextCache = new Map();

function readAllProgress() {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function saveBookProgress(slug, chapterIndex, currentTime) {
  try {
    const all = readAllProgress();
    all[slug] = {
      chapterIndex,
      currentTime: Math.max(0, Math.floor(currentTime || 0)),
      updatedAt: Date.now(),
    };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function formatHours(sec) {
  const hrs = Math.round(((Number(sec) || 0) / 3600) * 10) / 10;
  return `${hrs}h`;
}

function formatCoord(lat, lon) {
  return `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"} · ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? "E" : "W"}`;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function generateVoyagePostcard({ book, stop, chapter }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, "#193a2c");
  grad.addColorStop(0.55, "#0d1b15");
  grad.addColorStop(1, "#060c09");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  // Decorative route line
  ctx.save();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.35)";
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(120, 760);
  ctx.bezierCurveTo(360, 620, 720, 900, 960, 710);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#c8e64a";
  ctx.beginPath();
  ctx.arc(540, 755, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // Brand pill
  drawRoundedRect(ctx, 210, 84, 660, 64, 32);
  ctx.fillStyle = "rgba(200, 230, 74, 0.14)";
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#dfeb99";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("GEONAUTSGUIDE.COM · AUDIO VOYAGES", 540, 124);

  // Book title & author
  ctx.fillStyle = "#c8e64a";
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${book.author.toUpperCase()} · ${book.year}`, 540, 270);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 62px Georgia, serif";
  const words = book.title.split(" ");
  let line = "";
  let y = 360;
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > 900) {
      ctx.fillText(line, 540, y);
      line = w;
      y += 72;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, 540, y);

  // Stop spotlight box
  drawRoundedRect(ctx, 90, 860, 900, 310, 36);
  ctx.fillStyle = "rgba(11, 22, 18, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.4)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#c8e64a";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(`CURRENT STOP · ${stop.order} OF ${book.stops.length}`, 540, 930);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 52px Georgia, serif";
  ctx.fillText(stop.placeName.slice(0, 30), 540, 1005);

  ctx.fillStyle = "#dfeb99";
  ctx.font = "600 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${stop.region} · ${formatCoord(stop.lat, stop.lon)}`, 540, 1062);

  ctx.fillStyle = "#a9bfb1";
  ctx.font = "500 26px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Chapter ${chapter.number} of ${book.totalChapters} · Free Public-Domain Audio`, 540, 1122);

  ctx.fillStyle = "#9bb1a3";
  ctx.font = "600 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("Listen free with synced maps → geonautsguide.com/voyages", 540, 1265);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

function VoyageMap({ book, activeStop, onSelectStop }) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const markersRef = useRef({});
  const [tileMode, setTileMode] = useState("imagery");

  useEffect(() => {
    if (!mapElRef.current) return undefined;
    const map = L.map(mapElRef.current, {
      center: [activeStop.lat, activeStop.lon],
      zoom: 4,
      zoomControl: true,
      worldCopyJump: true,
    });

    const tile = L.tileLayer(ESRI_IMAGERY_URL, {
      attribution: "Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics",
      maxZoom: 18,
    }).addTo(map);

    const coords = book.stops.map((s) => [s.lat, s.lon]);
    L.polyline(coords, {
      color: "#c8e64a",
      weight: 3,
      opacity: 0.85,
      dashArray: "7 8",
    }).addTo(map);

    const markerMap = {};
    for (const stop of book.stops) {
      const marker = L.marker([stop.lat, stop.lon], {
        icon: L.divIcon({
          className: "",
          html: `<div class="voy-pin">${stop.order}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
      })
        .addTo(map)
        .on("click", () => onSelectStop(stop));
      marker.bindTooltip(`${stop.order}. ${stop.placeName}`, { direction: "top", offset: [0, -14] });
      markerMap[stop.id] = marker;
    }

    mapRef.current = map;
    tileRef.current = tile;
    markersRef.current = markerMap;

    const timer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      markersRef.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.slug]);

  useEffect(() => {
    if (!tileRef.current || !mapRef.current) return;
    tileRef.current.setUrl(tileMode === "imagery" ? ESRI_IMAGERY_URL : ESRI_STREET_URL);
  }, [tileMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeStop) return;
    map.flyTo([activeStop.lat, activeStop.lon], 5, { duration: 1.35 });

    for (const stop of book.stops) {
      const marker = markersRef.current[stop.id];
      if (!marker) continue;
      const cls =
        stop.id === activeStop.id
          ? "voy-pin is-active"
          : stop.order < activeStop.order
            ? "voy-pin is-visited"
            : "voy-pin";
      const size = stop.id === activeStop.id ? 32 : 26;
      marker.setIcon(
        L.divIcon({
          className: "",
          html: `<div class="${cls}">${stop.order}</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        })
      );
    }
  }, [activeStop, book.stops]);

  return (
    <>
      <div className="voy-map-toolbar">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <MapPin size={14} color="#c8e64a" />
          <strong>Stop {activeStop.order}/{book.stops.length}</strong> · {activeStop.placeName}
        </span>
        <button
          type="button"
          className="voy-pill"
          onClick={() => setTileMode((m) => (m === "imagery" ? "street" : "imagery"))}
        >
          <Layers size={11} style={{ marginRight: 4, verticalAlign: "-1px" }} />
          {tileMode === "imagery" ? "Street Map" : "Satellite"}
        </button>
      </div>
      <div ref={mapElRef} className="voy-map-canvas" aria-label="Interactive expedition route map" />
    </>
  );
}

function InteractiveParagraph({ text, onWordClick }) {
  const tokens = useMemo(() => String(text || "").split(/(\s+)/), [text]);
  return (
    <p>
      {tokens.map((tok, idx) => {
        if (!tok || /^\s+$/.test(tok)) return tok;
        const cleaned = tok.replace(/^[^A-Za-z'-]+|[^A-Za-z'-]+$/g, "");
        if (!cleaned || cleaned.length < 3) return tok;
        return (
          <span
            key={idx}
            className="voy-word"
            role="button"
            tabIndex={0}
            onClick={() => onWordClick(cleaned)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onWordClick(cleaned);
              }
            }}
          >
            {tok}
          </span>
        );
      })}
    </p>
  );
}

export default function AudioVoyages({ initialBookSlug = "", onHome, onOpenMenu }) {
  const [activeSlug, setActiveSlug] = useState(() => {
    const match = VOYAGES.find((v) => v.slug === initialBookSlug);
    return match ? match.slug : "";
  });
  const [savedProgress, setSavedProgress] = useState(() => readAllProgress());

  const activeBook = useMemo(
    () => VOYAGES.find((v) => v.slug === activeSlug) || null,
    [activeSlug]
  );

  const [chapterIdx, setChapterIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [audioError, setAudioError] = useState("");
  const [sleepOption, setSleepOption] = useState("off"); // off | 15 | 30 | 60 | chapter
  const [sleepRemainingSec, setSleepRemainingSec] = useState(null);

  const [ambienceMode, setAmbienceMode] = useState("off");
  const [ambienceVol, setAmbienceVol] = useState(0.35);

  const [readerText, setReaderText] = useState(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [fontStyle, setFontStyle] = useState("serif");
  const [fontSize, setFontSize] = useState("md");

  const [dictState, setDictState] = useState(null);
  const [showFlyover, setShowFlyover] = useState(false);
  const [toast, setToast] = useState("");

  const audioRef = useRef(null);
  const ambienceRef = useRef(null);
  const pendingResumeTimeRef = useRef(0);
  const lastStopIdRef = useRef("");

  const showToast = useCallback((msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2800);
  }, []);

  // Init & dispose ambience engine
  useEffect(() => {
    ambienceRef.current = createVoyageAmbience();
    return () => {
      ambienceRef.current?.dispose();
      ambienceRef.current = null;
    };
  }, []);

  useEffect(() => {
    trackUmami("voyage_opened", activeSlug ? { book: activeSlug } : { view: "shelf" });
  }, [activeSlug]);

  // Open a book & restore saved chapter/timestamp
  const openBook = useCallback((slug) => {
    const progress = readAllProgress()[slug];
    const targetBook = VOYAGES.find((v) => v.slug === slug);
    if (!targetBook) return;
    const idx = progress?.chapterIndex
      ? Math.min(targetBook.chapters.length - 1, Math.max(0, progress.chapterIndex))
      : 0;
    pendingResumeTimeRef.current = progress?.currentTime || 0;
    setChapterIdx(idx);
    setCurrentTime(progress?.currentTime || 0);
    setDuration(targetBook.chapters[idx]?.durationSec || 0);
    setAudioError("");
    setPlaying(false);
    setActiveSlug(slug);
    try {
      const url = new URL(window.location.href);
      if (url.pathname.startsWith("/voyages")) {
        url.pathname = `/voyages/${slug}`;
      } else {
        url.searchParams.set("view", "voyages");
        url.searchParams.set("book", slug);
      }
      window.history.replaceState({}, "", url);
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const backToShelf = useCallback(() => {
    audioRef.current?.pause();
    ambienceRef.current?.stop();
    setAmbienceMode("off");
    setPlaying(false);
    setSavedProgress(readAllProgress());
    setActiveSlug("");
    try {
      const url = new URL(window.location.href);
      if (url.pathname.startsWith("/voyages")) {
        url.pathname = "/voyages";
      } else {
        url.searchParams.set("view", "voyages");
        url.searchParams.delete("book");
      }
      window.history.replaceState({}, "", url);
    } catch {
      // ignore
    }
  }, []);

  // Restore initial progress when landing directly on /voyages/<slug>
  useEffect(() => {
    if (!activeBook) return;
    const saved = readAllProgress()[activeBook.slug];
    if (saved && saved.chapterIndex >= 0 && saved.chapterIndex < activeBook.chapters.length) {
      pendingResumeTimeRef.current = saved.currentTime || 0;
      setChapterIdx(saved.chapterIndex);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeChapter = activeBook?.chapters?.[chapterIdx] || null;
  const activeStop = useMemo(() => {
    if (!activeBook || !activeChapter) return null;
    return activeBook.stops.find((s) => s.id === activeChapter.stopId) || activeBook.stops[0];
  }, [activeBook, activeChapter]);

  // Track stop transitions
  useEffect(() => {
    if (!activeBook || !activeStop) return;
    if (lastStopIdRef.current && lastStopIdRef.current !== activeStop.id) {
      trackUmami("voyage_stop_changed", {
        book: activeBook.slug,
        stop: activeStop.placeName,
        chapter: activeChapter?.number,
      });
    }
    lastStopIdRef.current = activeStop.id;
  }, [activeBook, activeStop, activeChapter]);

  // Sync playback rate
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  // Sync ambience
  const toggleAmbience = (mode) => {
    setAmbienceMode(mode);
    ambienceRef.current?.start(mode, ambienceVol);
    trackUmami("voyage_ambience_toggled", { mode, book: activeBook?.slug || "shelf" });
  };

  useEffect(() => {
    ambienceRef.current?.setVolume(ambienceVol);
  }, [ambienceVol]);

  // Sleep timer countdown with gentle 10-second fade-out
  useEffect(() => {
    if (sleepOption === "off" || sleepOption === "chapter") {
      setSleepRemainingSec(null);
      return undefined;
    }
    const mins = Number(sleepOption);
    setSleepRemainingSec(mins * 60);
    const id = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        const next = prev - 1;
        if (next <= 10 && next > 0 && audioRef.current) {
          audioRef.current.volume = Math.max(0.05, next / 10);
          if (next === 10) ambienceRef.current?.fadeOut(10);
        }
        if (next <= 0) {
          audioRef.current?.pause();
          if (audioRef.current) audioRef.current.volume = 1;
          ambienceRef.current?.stop();
          setAmbienceMode("off");
          setPlaying(false);
          setSleepOption("off");
          showToast("Sleep timer ended — sweet dreams.");
          return null;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepOption, showToast]);

  // Fetch read-along text from cached /api/voyage-text
  useEffect(() => {
    if (!activeBook || !activeChapter) return undefined;
    const key = `${activeBook.slug}:${activeChapter.number}`;
    if (chapterTextCache.has(key)) {
      setReaderText(chapterTextCache.get(key));
      return undefined;
    }
    let cancelled = false;
    setReaderLoading(true);
    fetch(`/api/voyage-text?book=${encodeURIComponent(activeBook.slug)}&chapter=${activeChapter.number}`)
      .then((r) => r.json())
      .then((payload) => {
        if (cancelled) return;
        chapterTextCache.set(key, payload);
        setReaderText(payload);
      })
      .catch(() => {
        if (!cancelled) {
          setReaderText({
            paragraphs: [activeStop?.stopNote || activeBook.tagline],
            source: "Geonauts Guide Notes",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setReaderLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeBook, activeChapter, activeStop]);

  const handleTogglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    setAudioError("");
    if (!el.paused) {
      el.pause();
      setPlaying(false);
      return;
    }
    try {
      el.volume = 1;
      el.playbackRate = speed;
      await el.play();
      setPlaying(true);
      trackUmami("voyage_played", {
        book: activeBook?.slug,
        chapter: activeChapter?.number,
      });
    } catch {
      setAudioError("Tap Play again or check your connection to stream this chapter.");
      setPlaying(false);
    }
  };

  const selectChapter = (idx, autoPlay = false) => {
    if (!activeBook || idx < 0 || idx >= activeBook.chapters.length) return;
    pendingResumeTimeRef.current = 0;
    setChapterIdx(idx);
    setCurrentTime(0);
    setDuration(activeBook.chapters[idx].durationSec || 0);
    setAudioError("");
    saveBookProgress(activeBook.slug, idx, 0);
    if (autoPlay) {
      window.setTimeout(() => {
        audioRef.current?.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      }, 150);
    } else {
      setPlaying(false);
    }
  };

  const handleWordClick = async (word) => {
    const clean = word.toLowerCase();
    trackUmami("voyage_word_defined", { word: clean, book: activeBook?.slug || "" });
    if (dictCache.has(clean)) {
      setDictState(dictCache.get(clean));
      return;
    }
    setDictState({ word: clean, loading: true });
    try {
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`);
      if (!res.ok) throw new Error("not found");
      const json = await res.json();
      const entry = json?.[0];
      const meaning = entry?.meanings?.[0];
      const def = meaning?.definitions?.[0]?.definition || "No definition found.";
      const payload = {
        word: entry?.word || clean,
        partOfSpeech: meaning?.partOfSpeech || "",
        phonetic: entry?.phonetic || "",
        definition: def,
      };
      dictCache.set(clean, payload);
      setDictState(payload);
    } catch {
      const fallback = {
        word: clean,
        partOfSpeech: "",
        phonetic: "",
        definition: "No dictionary entry found for this word.",
      };
      dictCache.set(clean, fallback);
      setDictState(fallback);
    }
  };

  const handleSharePostcard = async () => {
    if (!activeBook || !activeStop || !activeChapter) return;
    try {
      const blob = await generateVoyagePostcard({
        book: activeBook,
        stop: activeStop,
        chapter: activeChapter,
      });
      if (!blob) throw new Error("Canvas failed");
      const fileName = `voyage-${activeBook.slug}-ch${activeChapter.number}.png`;
      const file = new File([blob], fileName, { type: "image/png" });
      trackUmami("voyage_card_shared", { book: activeBook.slug, stop: activeStop.placeName });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${activeBook.title} — ${activeStop.placeName}`,
          text: `Listening to ${activeBook.title} (Chapter ${activeChapter.number}) at ${activeStop.placeName} on Geonauts Guide!`,
          files: [file],
        });
        showToast("Voyage postcard shared!");
      } else {
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = fileName;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(href), 5000);
        showToast("Voyage Postcard PNG downloaded!");
      }
    } catch (err) {
      if (err?.name !== "AbortError") showToast("Could not export postcard.");
    }
  };

  // SHELF VIEW
  if (!activeBook) {
    return (
      <div className="voy-page">
        <div className="voy-topbar">
          <button type="button" className="voy-nav-btn" onClick={() => onHome?.()}>
            <ArrowLeft size={15} /> Back to Atlas
          </button>
          <span className="voy-brand-pill">Audio Voyages · Public Domain</span>
          <button type="button" className="voy-nav-btn" onClick={() => onOpenMenu?.()} aria-label="Open all guides menu">
            <Menu size={15} /> Guides
          </button>
        </div>

        <div className="voy-container">
          <header className="voy-hero">
            <p className="voy-eyebrow">Editor’s Voyages · Map-Synced Classics</p>
            <h1>
              Great expeditions, <em>read aloud on the map.</em>
            </h1>
            <p>
              Eight iconic public-domain journeys hand-mapped stop by stop across a live interactive atlas —
              complete with verified LibriVox narration, read-along text with tap-to-define, cozy Web Audio
              ambience, and sleep timer. 100% free, zero login, zero ads.
            </p>
          </header>

          <div className="voy-shelf-grid">
            {VOYAGES.map((book) => {
              const prog = savedProgress[book.slug];
              const resumeCh = prog && prog.chapterIndex > 0 ? prog.chapterIndex + 1 : null;
              return (
                <button
                  type="button"
                  key={book.slug}
                  className="voy-shelf-card"
                  onClick={() => openBook(book.slug)}
                >
                  <div className="voy-shelf-art">
                    <img src={book.artwork.imageUrl} alt={book.artwork.title || book.title} />
                    <span className="voy-shelf-badge">{book.year} · {book.era}</span>
                    {resumeCh && <span className="voy-shelf-resume">Resume Ch. {resumeCh}</span>}
                  </div>
                  <div className="voy-shelf-body">
                    <span className="voy-shelf-author">{book.author}</span>
                    <h2>{book.title}</h2>
                    <p>{book.tagline}</p>
                    <div className="voy-shelf-meta">
                      <span>{book.stops.length} map stops</span>
                      <span>{book.totalChapters} chapters</span>
                      <span>{formatHours(book.totalDurationSec)}</span>
                    </div>
                    <span className="voy-shelf-cta">
                      {resumeCh ? `Continue Voyage (Ch. ${resumeCh})` : "Begin Voyage"} <ArrowRight size={14} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ACTIVE VOYAGE ROOM
  return (
    <div className="voy-page">
      <div className="voy-topbar">
        <button type="button" className="voy-nav-btn" onClick={backToShelf}>
          <ArrowLeft size={15} /> All 8 Voyages
        </button>
        <span className="voy-brand-pill">Audio Voyages · {activeBook.year}</span>
        <button type="button" className="voy-nav-btn" onClick={() => onOpenMenu?.()} aria-label="Open all guides menu">
          <Menu size={15} /> Guides
        </button>
      </div>

      <div className="voy-container">
        <header className="voy-book-header">
          <div>
            <p className="voy-eyebrow">{activeBook.author} · Narrated by {activeBook.narrator}</p>
            <h1>{activeBook.title}</h1>
            <p className="voy-book-sub">{activeBook.regionSummary}</p>
          </div>
          <div className="voy-header-actions">
            <button
              type="button"
              className="voy-nav-btn"
              onClick={() => {
                trackUmami("flyover_opened", { landmark: activeStop.placeName, source: "voyage_stop" });
                setShowFlyover(true);
              }}
            >
              <Orbit size={15} /> 3D Orbit Flyover
            </button>
            <button type="button" className="voy-lime-btn" onClick={handleSharePostcard}>
              <Share2 size={15} /> Share Voyage Postcard
            </button>
          </div>
        </header>

        <div className="voy-room-grid">
          {/* Left: Synced Leaflet Map + Period Artwork + Stop Note */}
          <section className="voy-card voy-map-card">
            <VoyageMap
              book={activeBook}
              activeStop={activeStop}
              onSelectStop={(stop) => selectChapter(Math.max(0, stop.startChapter - 1), false)}
            />
            <div className="voy-stop-dispatch">
              <div className="voy-stop-thumb">
                <img src={activeBook.artwork.imageUrl} alt={activeBook.artwork.title || activeBook.title} />
              </div>
              <div>
                <span className="voy-stop-coords">{formatCoord(activeStop.lat, activeStop.lon)} · {activeStop.region}</span>
                <h3>{activeStop.placeName}</h3>
                <p>{activeStop.stopNote}</p>
              </div>
            </div>
            <div className="voy-art-credit">
              Artwork: {activeBook.artwork.title} ({activeBook.artwork.credit}) · Audio: LibriVox / Archive.org (Public Domain)
            </div>
          </section>

          {/* Right: Audio Player + Ambience + Chapter List */}
          <section className="voy-card voy-player-card">
            <div>
              <span className="voy-now-playing-label">
                <Headphones size={12} style={{ marginRight: 5, verticalAlign: "-1px" }} />
                Chapter {activeChapter.number} of {activeBook.totalChapters}
              </span>
              <h2>{activeChapter.title}</h2>
            </div>

            <audio
              ref={audioRef}
              src={activeChapter.audioUrl}
              preload="metadata"
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setDuration(dur);
                if (pendingResumeTimeRef.current > 0 && pendingResumeTimeRef.current < (dur || Infinity)) {
                  e.currentTarget.currentTime = pendingResumeTimeRef.current;
                  setCurrentTime(pendingResumeTimeRef.current);
                  pendingResumeTimeRef.current = 0;
                }
                e.currentTarget.playbackRate = speed;
              }}
              onTimeUpdate={(e) => {
                const t = e.currentTarget.currentTime;
                setCurrentTime(t);
                if (Math.floor(t) % 5 === 0) {
                  saveBookProgress(activeBook.slug, chapterIdx, t);
                }
              }}
              onPause={() => setPlaying(false)}
              onPlay={() => setPlaying(true)}
              onEnded={() => {
                if (sleepOption === "chapter") {
                  setPlaying(false);
                  setSleepOption("off");
                  ambienceRef.current?.stop();
                  setAmbienceMode("off");
                  showToast("Stopped at end of chapter.");
                  return;
                }
                if (chapterIdx + 1 < activeBook.chapters.length) {
                  selectChapter(chapterIdx + 1, true);
                } else {
                  setPlaying(false);
                  showToast("Voyage complete!");
                }
              }}
              onError={() => {
                setAudioError("Audio stream momentarily unavailable. Please try another chapter or retry.");
                setPlaying(false);
              }}
            />

            <div className="voy-scrub-wrap">
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                value={Math.min(currentTime, Math.max(1, duration))}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCurrentTime(val);
                  if (audioRef.current) audioRef.current.currentTime = val;
                }}
                aria-label="Chapter audio progress"
              />
              <div className="voy-time-row">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="voy-transport">
              <button
                type="button"
                className="voy-skip-btn"
                onClick={() => {
                  if (audioRef.current) {
                    audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 15);
                  }
                }}
                aria-label="Back 15 seconds"
              >
                <RotateCcw size={15} /> 15s
              </button>
              <button
                type="button"
                className="voy-play-btn"
                onClick={handleTogglePlay}
                aria-label={playing ? "Pause narration" : "Play narration"}
              >
                {playing ? <Pause size={24} /> : <Play size={24} style={{ marginLeft: 3 }} />}
              </button>
              <button
                type="button"
                className="voy-skip-btn"
                onClick={() => {
                  if (audioRef.current) {
                    audioRef.current.currentTime = Math.min(duration || 99999, audioRef.current.currentTime + 15);
                  }
                }}
                aria-label="Forward 15 seconds"
              >
                15s <RotateCw size={15} />
              </button>
            </div>

            {audioError && <div className="voy-audio-err">{audioError}</div>}

            <div className="voy-mini-controls">
              <div className="voy-pill-row" role="group" aria-label="Playback speed">
                {SPEEDS.map((s) => (
                  <button
                    type="button"
                    key={s}
                    className={`voy-pill ${speed === s ? "is-active" : ""}`}
                    onClick={() => setSpeed(s)}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Moon size={13} color="#c8e64a" />
                <select
                  className="voy-select"
                  value={sleepOption}
                  onChange={(e) => setSleepOption(e.target.value)}
                  aria-label="Sleep timer"
                >
                  <option value="off">Sleep: Off</option>
                  <option value="15">Sleep: 15 min</option>
                  <option value="30">Sleep: 30 min</option>
                  <option value="60">Sleep: 60 min</option>
                  <option value="chapter">End of Chapter</option>
                </select>
                {sleepRemainingSec !== null && (
                  <span className="voy-sleep-status">{formatTime(sleepRemainingSec)}</span>
                )}
              </div>
            </div>

            {/* Optional Cozy Ambience Mixer */}
            <div className="voy-ambience-box">
              <div className="voy-ambience-head">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Volume2 size={13} color="#c8e64a" /> Cozy Ambience (Optional)
                </span>
                <span>{ambienceMode === "off" ? "Off" : `${Math.round(ambienceVol * 100)}%`}</span>
              </div>
              <div className="voy-pill-row">
                {AMBIENCE_MODES.map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    className={`voy-pill ${ambienceMode === id ? "is-active" : ""}`}
                    onClick={() => toggleAmbience(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {ambienceMode !== "off" && (
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={ambienceVol}
                  onChange={(e) => setAmbienceVol(Number(e.target.value))}
                  aria-label="Ambience volume"
                  style={{ accentColor: "#c8e64a", width: "100%" }}
                />
              )}
            </div>

            {/* Chapters */}
            <div className="voy-chapters-box" role="list" aria-label="Chapters">
              {activeBook.chapters.map((ch, idx) => {
                const stop = activeBook.stops.find((s) => s.id === ch.stopId);
                return (
                  <button
                    type="button"
                    key={ch.number}
                    className={`voy-ch-item ${idx === chapterIdx ? "is-active" : ""}`}
                    onClick={() => selectChapter(idx, playing)}
                  >
                    <span className="voy-ch-title">
                      <span>{ch.number}. {ch.title}</span>
                      <small>{stop ? `Stop ${stop.order}: ${stop.placeName}` : ""}</small>
                    </span>
                    <span className="voy-ch-dur">{formatTime(ch.durationSec)}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Read-Along Text + Tap-to-Define */}
        <section className="voy-card voy-reader-card" aria-label="Read-along chapter text">
          <div className="voy-reader-head">
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <BookOpen size={17} color="#c8e64a" />
              <strong>Read Along · Tap any word for instant definition</strong>
            </div>
            <div className="voy-pill-row">
              <button
                type="button"
                className={`voy-pill ${fontStyle === "serif" ? "is-active" : ""}`}
                onClick={() => setFontStyle("serif")}
              >
                Serif
              </button>
              <button
                type="button"
                className={`voy-pill ${fontStyle === "sans" ? "is-active" : ""}`}
                onClick={() => setFontStyle("sans")}
              >
                Sans
              </button>
              {["sm", "md", "lg"].map((sz) => (
                <button
                  type="button"
                  key={sz}
                  className={`voy-pill ${fontSize === sz ? "is-active" : ""}`}
                  onClick={() => setFontSize(sz)}
                >
                  {sz.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className={`voy-reader-body is-${fontStyle} size-${fontSize}`}>
            {readerLoading ? (
              <p style={{ color: "#9bb1a3", display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Compass size={16} className="journal-spin" /> Loading chapter text…
              </p>
            ) : (
              (readerText?.paragraphs || []).map((para, i) => (
                <InteractiveParagraph key={i} text={para} onWordClick={handleWordClick} />
              ))
            )}
          </div>
        </section>
      </div>

      {/* Tap-to-Define Popover */}
      {dictState && (
        <div className="voy-dict-popover" role="dialog" aria-label={`Definition of ${dictState.word}`}>
          <div className="voy-dict-head">
            <strong>{dictState.word}</strong>
            <button
              type="button"
              onClick={() => setDictState(null)}
              aria-label="Close definition"
              style={{ background: "none", border: "none", color: "#a9bfb1", cursor: "pointer" }}
            >
              <X size={16} />
            </button>
          </div>
          {dictState.loading ? (
            <p>Looking up definition…</p>
          ) : (
            <>
              {(dictState.partOfSpeech || dictState.phonetic) && (
                <p style={{ fontSize: 11, color: "#c8e64a" }}>
                  {[dictState.partOfSpeech, dictState.phonetic].filter(Boolean).join(" · ")}
                </p>
              )}
              <p>{dictState.definition}</p>
            </>
          )}
        </div>
      )}

      {showFlyover && activeStop && (
        <Suspense fallback={null}>
          <OrbitFlyover
            lat={activeStop.lat}
            lng={activeStop.lon}
            title={activeStop.placeName}
            subtitle={activeBook.title}
            country={activeStop.region}
            onClose={() => setShowFlyover(false)}
          />
        </Suspense>
      )}

      {toast && <div className="voy-toast" role="status">{toast}</div>}
    </div>
  );
}
