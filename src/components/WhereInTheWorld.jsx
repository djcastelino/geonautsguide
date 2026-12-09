import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  Compass,
  Eye,
  Globe2,
  Headphones,
  Loader2,
  MapPin,
  Pause,
  Play,
  Share2,
  Sparkles,
  ZoomOut,
} from "lucide-react";
import land from "../data/connection-land.json";
import { createDialogueBlob } from "../services/backend";
import { trackUmami } from "../utils/analytics";
import "./WhereInTheWorld.css";

const MAX_GUESSES = 4;
const BULLSEYE_KM = 175;

const landPath = land.features
  .flatMap(({ geometry }) =>
    geometry.type === "MultiPolygon" ? geometry.coordinates : [geometry.coordinates]
  )
  .flatMap((polygon) =>
    polygon.map(
      (ring) =>
        ring.map(([lon, lat], i) => `${i ? "L" : "M"}${lon},${-lat}`).join(" ") + " Z"
    )
  )
  .join(" ");

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function compassBearing(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(deg / 45) % 8];
}

function getTodayDoy() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const doy = Math.floor((now - start) / 86400000);
  return Math.max(1, Math.min(365, doy));
}

function readProgress() {
  try {
    return JSON.parse(localStorage.getItem("whereInWorld365") || "{}") || {};
  } catch {
    return {};
  }
}

function saveProgress(data) {
  try {
    localStorage.setItem("whereInWorld365", JSON.stringify(data));
  } catch {
    // ignore storage limits
  }
}

function PinDropGlobe({ target, guesses, revealed, onDropPin }) {
  const containerRef = useRef(null);
  const globeRef = useRef(null);
  const onDropPinRef = useRef(onDropPin);
  const revealedRef = useRef(revealed);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    onDropPinRef.current = onDropPin;
    revealedRef.current = revealed;
  }, [onDropPin, revealed]);

  const pointsData = useMemo(() => {
    const pts = guesses
      .filter((g) => Number.isFinite(g.lat) && Number.isFinite(g.lng))
      .map((g, i) => ({
        lat: g.lat,
        lng: g.lng,
        color: g.win ? "#34d399" : "#f59e0b",
        label: `${i + 1}. ${g.label} (${g.distanceKm} km)`,
        size: g.win ? 0.55 : 0.42,
      }));
    if (revealed && target && Number.isFinite(target.lat) && Number.isFinite(target.lng)) {
      pts.push({
        lat: target.lat,
        lng: target.lng,
        color: "#c8e64a",
        label: `Answer: ${target.city}, ${target.country}`,
        size: 0.72,
      });
    }
    return pts;
  }, [guesses, revealed, target]);

  const arcsData = useMemo(() => {
    if (!revealed || !target || !Number.isFinite(target.lat)) return [];
    const last = guesses.filter((g) => Number.isFinite(g.lat)).slice(-1)[0];
    if (!last || last.win) return [];
    return [
      {
        startLat: last.lat,
        startLng: last.lng,
        endLat: target.lat,
        endLng: target.lng,
        color: ["#f59e0b", "#c8e64a"],
      },
    ];
  }, [guesses, revealed, target]);

  useEffect(() => {
    if (!containerRef.current || webglFailed) return;
    let cancelled = false;
    let instance = null;

    import("globe.gl")
      .then((mod) => {
        if (cancelled || !containerRef.current) return;
        const Globe = mod.default;
        const width = containerRef.current.clientWidth || 380;
        const height = 300;
        instance = Globe()(containerRef.current)
          .width(width)
          .height(height)
          .globeImageUrl("/textures/earth-blue-marble.jpg")
          .bumpImageUrl("/textures/earth-topology.png")
          .backgroundColor("rgba(6,14,11,1)")
          .showAtmosphere(true)
          .atmosphereColor("#4fa87c")
          .atmosphereAltitude(0.14)
          .pointAltitude("size")
          .pointRadius(0.65)
          .pointColor("color")
          .pointLabel("label")
          .arcColor("color")
          .arcDashLength(0.45)
          .arcDashGap(0.2)
          .arcDashAnimateTime(1400)
          .onGlobeClick(({ lat, lng }) => {
            if (!revealedRef.current && Number.isFinite(lat) && Number.isFinite(lng)) {
              onDropPinRef.current?.(lat, lng);
            }
          });

        instance.controls().autoRotate = !revealedRef.current;
        instance.controls().autoRotateSpeed = 0.45;
        instance.pointOfView({ lat: 20, lng: 12, altitude: 2.15 }, 0);
        globeRef.current = instance;
      })
      .catch(() => {
        if (!cancelled) setWebglFailed(true);
      });

    return () => {
      cancelled = true;
      if (instance && typeof instance._destructor === "function") {
        instance._destructor();
      }
      globeRef.current = null;
    };
  }, [webglFailed]);

  useEffect(() => {
    if (!globeRef.current) return;
    globeRef.current.pointsData(pointsData).arcsData(arcsData);
    if (revealed && target && Number.isFinite(target.lat)) {
      globeRef.current.pointOfView({ lat: target.lat, lng: target.lng, altitude: 1.55 }, 900);
      globeRef.current.controls().autoRotate = false;
    }
  }, [pointsData, arcsData, revealed, target]);

  if (webglFailed) {
    return (
      <div className="witw-globe-box">
        <svg
          viewBox="-180 -90 360 180"
          className="witw-globe-canvas"
          style={{ background: "#06110d" }}
          onClick={(e) => {
            if (revealed) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const lng = ((e.clientX - rect.left) / rect.width) * 360 - 180;
            const lat = 90 - ((e.clientY - rect.top) / rect.height) * 180;
            onDropPin?.(lat, lng);
          }}
        >
          <path d={landPath} fill="#1f4134" stroke="#3c6e59" strokeWidth="0.4" />
          {pointsData.map((p, i) => (
            <circle key={i} cx={p.lng} cy={-p.lat} r={p.win ? 4.2 : 3.2} fill={p.color} stroke="#0b1612" strokeWidth="0.8" />
          ))}
        </svg>
        <div className="witw-globe-hint">
          <span>Click map to drop a pin</span>
          <span>Bullseye &lt; {BULLSEYE_KM} km</span>
        </div>
      </div>
    );
  }

  return (
    <div className="witw-globe-box">
      <div ref={containerRef} className="witw-globe-canvas" aria-label="Interactive 3D Earth pin dropper" />
      <div className="witw-globe-hint">
        <span>{revealed ? "Target pinned in lime" : "Click anywhere on the 3D globe to drop your pin"}</span>
        <span>Within {BULLSEYE_KM} km = Win</span>
      </div>
    </div>
  );
}

export default function WhereInTheWorld({ onNavigate }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeDay, setActiveDay] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    const d = Number(p.get("day"));
    return Number.isFinite(d) && d >= 1 && d <= 365 ? d : getTodayDoy();
  });
  const [guesses, setGuesses] = useState([]);
  const [zoomStage, setZoomStage] = useState(1); // 1 = tight, 2 = medium, 3 = full
  const [query, setQuery] = useState("");
  const [inputMode, setInputMode] = useState("city"); // 'city' | 'globe'
  const [showArchive, setShowArchive] = useState(false);
  const [copied, setCopied] = useState(false);

  // Podcast audio state
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState("");
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    fetch("/data/where-in-world-365.json")
      .then((r) => r.json())
      .then((list) => {
        if (!mounted || !Array.isArray(list)) return;
        setItems(list);
        const params = new URLSearchParams(window.location.search);
        const slug = params.get("place");
        if (slug) {
          const found = list.find((x) => x.slug === slug);
          if (found) setActiveDay(found.dayOfYear);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const currentItem = useMemo(() => {
    if (!items.length) return null;
    return items.find((x) => x.dayOfYear === activeDay) || items[0];
  }, [items, activeDay]);

  const currentDayId = currentItem?.dayOfYear ?? null;

  // Load saved state when day switches
  useEffect(() => {
    if (!currentDayId) return;
    const saved = readProgress()[String(currentDayId)];
    if (saved) {
      setGuesses(saved.guesses || []);
      setZoomStage(saved.zoomStage || 1);
    } else {
      setGuesses([]);
      setZoomStage(1);
    }
    setQuery("");
    setCopied(false);
    setAudioError("");
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setAudioPlaying(false);
  }, [currentDayId]);

  const won = guesses.some((g) => g.win);
  const lost = !won && guesses.length >= MAX_GUESSES;
  const revealed = won || lost;
  const effectiveZoom = revealed ? 3 : zoomStage;

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !items.length) return [];
    return items
      .filter((it) => `${it.city} ${it.country}`.toLowerCase().includes(q))
      .slice(0, 7);
  }, [query, items]);

  function recordGuess(nextGuess) {
    if (!currentItem || revealed) return;
    const nextGuesses = [...guesses, nextGuess];
    const nextWon = nextGuess.win;
    const nextZoom = nextWon || nextGuesses.length >= MAX_GUESSES ? 3 : Math.min(3, Math.max(zoomStage, nextGuesses.length + 1));
    setGuesses(nextGuesses);
    setZoomStage(nextZoom);
    const store = readProgress();
    store[String(currentItem.dayOfYear)] = {
      guesses: nextGuesses,
      zoomStage: nextZoom,
      won: nextWon,
    };
    saveProgress(store);
    trackUmami("where_in_world_guess", {
      day: currentItem.dayOfYear,
      won: nextWon,
      attempt: nextGuesses.length,
    });
  }

  function submitCityGuess(pickedItem) {
    if (!currentItem || revealed) return;
    const target =
      pickedItem ||
      items.find((x) => `${x.city}, ${x.country}`.toLowerCase() === query.trim().toLowerCase()) ||
      items.find((x) => x.city.toLowerCase() === query.trim().toLowerCase());
    if (!target) return;
    const isExact = target.slug === currentItem.slug;
    const dist =
      Number.isFinite(target.lat) && Number.isFinite(currentItem.lat)
        ? haversineKm(target.lat, target.lng, currentItem.lat, currentItem.lng)
        : isExact
        ? 0
        : 9999;
    const dir = isExact ? "" : compassBearing(target.lat, target.lng, currentItem.lat, currentItem.lng);
    recordGuess({
      type: "city",
      label: `${target.city}, ${target.country}`,
      lat: target.lat,
      lng: target.lng,
      distanceKm: dist,
      bearing: dir,
      win: isExact || dist <= BULLSEYE_KM,
    });
    setQuery("");
  }

  function handleDropPin(lat, lng) {
    if (!currentItem || revealed) return;
    const dist = haversineKm(lat, lng, currentItem.lat, currentItem.lng);
    const dir = compassBearing(lat, lng, currentItem.lat, currentItem.lng);
    recordGuess({
      type: "pin",
      label: `Pin (${lat.toFixed(1)}°, ${lng.toFixed(1)}°)`,
      lat,
      lng,
      distanceKm: dist,
      bearing: dir,
      win: dist <= BULLSEYE_KM,
    });
  }

  async function togglePodcast() {
    if (!currentItem?.podcastDialogue?.length) return;
    if (audioPlaying && audioRef.current) {
      audioRef.current.pause();
      setAudioPlaying(false);
      return;
    }
    if (audioRef.current && audioUrlRef.current) {
      audioRef.current.play().catch(() => {});
      setAudioPlaying(true);
      return;
    }
    setAudioLoading(true);
    setAudioError("");
    try {
      const blob = await createDialogueBlob(currentItem.podcastDialogue, 1.0);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audio.onended = () => setAudioPlaying(false);
      audio.onerror = () => {
        setAudioPlaying(false);
        setAudioError("Could not play audio on this browser.");
      };
      audioRef.current = audio;
      await audio.play();
      setAudioPlaying(true);
      trackUmami("where_in_world_podcast_played", { day: currentItem.dayOfYear });
    } catch (err) {
      setAudioError(err?.message || "Podcast voice service temporarily busy.");
    } finally {
      setAudioLoading(false);
    }
  }

  function copyShareCard() {
    if (!currentItem) return;
    const boxes = guesses.map((g) => (g.win ? "📍" : g.distanceKm < 1200 ? "🟨" : "🟦")).join("");
    const best = guesses.length ? Math.min(...guesses.map((g) => g.distanceKm)) : 0;
    const line1 = `🌍 Geonauts Where in the World · ${currentItem.dateLabel} (Day ${currentItem.dayOfYear}/365)`;
    const line2 = won ? `Solved in ${guesses.length}/${MAX_GUESSES} · Closest: ${best} km` : `Stumped (${MAX_GUESSES}/${MAX_GUESSES}) · Closest: ${best} km`;
    const shareUrl = `https://www.geonautsguide.com/?view=whereintheworld&day=${currentItem.dayOfYear}`;
    navigator.clipboard?.writeText(`${line1}\n${line2}\n${boxes}\n${shareUrl}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
    trackUmami("where_in_world_shared", { day: currentItem.dayOfYear });
  }

  if (loading || !currentItem) {
    return (
      <div className="witw-shell" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "80vh" }}>
        <div style={{ textAlign: "center" }}>
          <Compass size={32} color="#c8e64a" className="journal-spin" />
          <p style={{ marginTop: 12, color: "#cfe0d3" }}>Loading today’s real-world photo…</p>
        </div>
      </div>
    );
  }

  const scaleVal = effectiveZoom === 1 ? 2.2 : effectiveZoom === 2 ? 1.45 : 1;
  const fx = currentItem.focalPoint?.x ?? 50;
  const fy = currentItem.focalPoint?.y ?? 52;

  return (
    <div className="witw-shell">
      <div className="witw-main">
        <div className="witw-hero-bar">
          <div>
            <p className="witw-kicker">
              <Camera size={14} />
              WHERE IN THE WORLD? · DAY {currentItem.dayOfYear} OF 365 · {currentItem.dateLabel.toUpperCase()}
            </p>
            <h1 className="witw-title">
              Spot the city from a <em>real street photo.</em>
            </h1>
          </div>
          <div className="witw-top-actions">
            <button
              className={`witw-pill-btn ${inputMode === "city" ? "active" : ""}`}
              onClick={() => setInputMode("city")}
            >
              <MapPin size={14} /> Type City
            </button>
            <button
              className={`witw-pill-btn ${inputMode === "globe" ? "active" : ""}`}
              onClick={() => setInputMode("globe")}
            >
              <Globe2 size={14} /> Drop 3D Globe Pin
            </button>
            <button
              className={`witw-pill-btn ${showArchive ? "active" : ""}`}
              onClick={() => setShowArchive((s) => !s)}
            >
              <Archive size={14} /> 365 Archive
            </button>
          </div>
        </div>

        <div className="witw-grid">
          <div className="witw-photo-card">
            <div className="witw-viewport">
              <img
                src={currentItem.image}
                alt={revealed ? `${currentItem.city}, ${currentItem.country}` : "Real travel photograph visual detective challenge"}
                style={{
                  transform: `scale(${scaleVal})`,
                  transformOrigin: `${fx}% ${fy}%`,
                }}
              />
              <span className="witw-shot-badge">
                <Eye size={13} />
                {effectiveZoom === 1
                  ? "Shot 1/3 · Tight Detail"
                  : effectiveZoom === 2
                  ? "Shot 2/3 · Street Context"
                  : "Shot 3/3 · Full Photo"}
              </span>
              <span className="witw-diff-badge">{currentItem.difficulty}</span>
            </div>

            <div className="witw-photo-controls">
              <div className="witw-zoom-steps">
                {[1, 2, 3].map((lvl) => {
                  const unlocked = revealed || lvl <= effectiveZoom;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      className={`witw-zoom-dot ${unlocked ? "unlocked" : ""} ${effectiveZoom === lvl ? "current" : ""}`}
                      onClick={() => {
                        if (unlocked) setZoomStage(lvl);
                      }}
                    >
                      {lvl === 1 ? "1 · Zoomed" : lvl === 2 ? "2 · Wider" : "3 · Full"}
                    </button>
                  );
                })}
              </div>
              {!revealed && effectiveZoom < 3 && (
                <button
                  type="button"
                  className="witw-pill-btn"
                  onClick={() => setZoomStage((z) => Math.min(3, z + 1))}
                >
                  <ZoomOut size={14} /> Zoom Out for Clue
                </button>
              )}
            </div>

            {revealed && (
              <div className="witw-credit">
                Photo: {currentItem.credit} ({currentItem.license})
                {currentItem.sourceUrl && (
                  <>
                    {" · "}
                    <a href={currentItem.sourceUrl} target="_blank" rel="noopener noreferrer">
                      Wikimedia Source ↗
                    </a>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="witw-panel">
            <div className="witw-clues-list">
              {(currentItem.hints || []).slice(0, revealed ? 3 : effectiveZoom).map((hint, idx) => (
                <div className="witw-clue-item" key={idx}>
                  <strong>Clue {idx + 1}</strong>
                  {hint}
                </div>
              ))}
            </div>

            {inputMode === "globe" || revealed ? (
              <PinDropGlobe
                target={currentItem}
                guesses={guesses}
                revealed={revealed}
                onDropPin={handleDropPin}
              />
            ) : (
              <div className="witw-input-wrap">
                <form
                  className="witw-input-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitCityGuess(suggestions[0]);
                  }}
                >
                  <input
                    className="witw-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Type a city name (e.g. Mumbai, Lisbon, Cusco)…"
                    aria-label="Guess the city"
                    disabled={revealed}
                  />
                  <button
                    type="submit"
                    className="witw-submit-btn"
                    disabled={revealed || !query.trim()}
                  >
                    Guess
                  </button>
                </form>
                {suggestions.length > 0 && (
                  <div className="witw-suggestions">
                    {suggestions.map((s) => (
                      <button
                        type="button"
                        key={s.slug}
                        className="witw-suggestion"
                        onClick={() => submitCityGuess(s)}
                      >
                        <strong>{s.city}</strong>
                        <span>{s.country}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="witw-guesses">
              {guesses.map((g, i) => (
                <div className={`witw-guess-row ${g.win ? "win" : ""}`} key={i}>
                  <span>
                    {g.win ? "✅" : "📍"} {g.label}
                  </span>
                  <strong>
                    {g.win ? "Bullseye!" : `${g.distanceKm.toLocaleString()} km ${g.bearing}`}
                  </strong>
                </div>
              ))}
              {!revealed && (
                <div style={{ fontSize: 12, color: "#9bb1a3", display: "flex", justifyContent: "space-between" }}>
                  <span>Attempts remaining: {MAX_GUESSES - guesses.length}</span>
                  <button
                    type="button"
                    style={{ background: "none", border: "none", color: "#dfeb99", cursor: "pointer", padding: 0, fontSize: 12 }}
                    onClick={() => {
                      recordGuess({
                        type: "skip",
                        label: "Revealed Answer",
                        distanceKm: 0,
                        bearing: "",
                        win: false,
                      });
                      setZoomStage(3);
                    }}
                  >
                    Reveal Answer
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {revealed && (
          <section className="witw-reveal-card" aria-live="polite">
            <div className="witw-reveal-head">
              <div>
                <p className="witw-kicker">
                  <Sparkles size={14} />
                  {won ? `SOLVED IN ${guesses.length}/${MAX_GUESSES}` : "ANSWER REVEALED"} · {currentItem.continent.toUpperCase()}
                </p>
                <h2>
                  {currentItem.city}, {currentItem.country}
                </h2>
              </div>
              <button type="button" className="witw-lime-btn" onClick={copyShareCard}>
                {copied ? <Check size={16} /> : <Share2 size={16} />}
                {copied ? "Copied for Facebook / Chat!" : "Share Result Card"}
              </button>
            </div>

            <p style={{ margin: "0 0 12px", color: "#dce8df", lineHeight: 1.6 }}>
              {currentItem.whyHereNote || currentItem.funFact}
            </p>

            <div className="witw-detective-grid">
              {(currentItem.visualClues || []).map((vc, idx) => (
                <div className="witw-detective-card" key={idx}>
                  <strong style={{ display: "block", color: "#c8e64a", fontSize: 11.5, marginBottom: 4 }}>
                    VISUAL CLUE #{idx + 1}
                  </strong>
                  {vc}
                </div>
              ))}
            </div>

            <div className="witw-podcast-box">
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <div>
                  <strong style={{ color: "#dfeb99", fontSize: 13.5, display: "flex", alignItems: "center", gap: 6 }}>
                    <Headphones size={16} /> Claire &amp; Andrew · Visual Detective Podcast
                  </strong>
                  <span style={{ fontSize: 12, color: "#9bb1a3" }}>
                    Two-host breakdown of how to spot {currentItem.city} from this photo
                  </span>
                </div>
                <button type="button" className="witw-lime-btn" onClick={togglePodcast} disabled={audioLoading}>
                  {audioLoading ? (
                    <>
                      <Loader2 size={16} className="journal-spin" /> Generating…
                    </>
                  ) : audioPlaying ? (
                    <>
                      <Pause size={16} /> Pause Podcast
                    </>
                  ) : (
                    <>
                      <Play size={16} /> Play 2-Voice Podcast
                    </>
                  )}
                </button>
              </div>
              {audioError && <p style={{ color: "#fca5a5", fontSize: 12.5, marginTop: 8 }}>{audioError}</p>}
              <div className="witw-turns">
                {(currentItem.podcastDialogue || []).map((t, i) => (
                  <div className="witw-turn" key={i}>
                    <strong>{t.speaker}:</strong>
                    <span>{t.line}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="witw-action-row">
              {currentItem.whyHereId && (
                <button
                  type="button"
                  className="witw-ghost-btn"
                  onClick={() => onNavigate?.("whyhere", currentItem.whyHereId)}
                >
                  Why Was {currentItem.city} Built Here? <ArrowUpRight size={15} />
                </button>
              )}
              {currentItem.throughTimeId && (
                <button
                  type="button"
                  className="witw-ghost-btn"
                  onClick={() => onNavigate?.("throughtime", currentItem.throughTimeId)}
                >
                  See {currentItem.city} Through Time <ArrowUpRight size={15} />
                </button>
              )}
              <a
                className="witw-ghost-btn"
                href={`/explore/where-in-the-world/${currentItem.slug}/`}
              >
                Open SEO Detective Page <ArrowUpRight size={15} />
              </a>
              <button
                type="button"
                className="witw-ghost-btn"
                onClick={() => {
                  const nextD = (currentItem.dayOfYear % 365) + 1;
                  const u = new URL(window.location.href);
                  u.searchParams.set("day", String(nextD));
                  u.searchParams.delete("place");
                  window.history.replaceState({}, "", u);
                  setActiveDay(nextD);
                }}
              >
                <Calendar size={15} /> Try Next Day
              </button>
            </div>
          </section>
        )}

        {showArchive && (
          <section className="witw-archive-drawer">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontFamily: "'Lora', Georgia, serif" }}>
                365-Day Where in the World Photo Archive
              </h3>
              <span style={{ fontSize: 12, color: "#9bb1a3" }}>Pick any calendar day to play</span>
            </div>
            <div className="witw-archive-grid">
              {items.map((it) => (
                <button
                  type="button"
                  key={it.dayOfYear}
                  className={`witw-archive-tile ${it.dayOfYear === currentItem.dayOfYear ? "active" : ""}`}
                  onClick={() => {
                    const u = new URL(window.location.href);
                    u.searchParams.set("day", String(it.dayOfYear));
                    u.searchParams.delete("place");
                    window.history.replaceState({}, "", u);
                    setActiveDay(it.dayOfYear);
                    setShowArchive(false);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  <img src={it.image} alt="" loading="lazy" />
                  <div>
                    <div style={{ fontSize: 11, color: "#dfeb99", fontWeight: 700 }}>
                      Day {it.dayOfYear} · {it.dateLabel}
                    </div>
                    <div style={{ fontSize: 12.5, color: "#dce8df" }}>
                      {readProgress()[String(it.dayOfYear)]?.won ? `${it.city} ✓` : "Play Mystery"}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
