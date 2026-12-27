import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Camera,
  Check,
  Compass,
  Eye,
  Globe2,
  Headphones,
  Loader2,
  MapPin,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Swords,
  Trophy,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import land from "../data/connection-land.json";
import { createDialogueBlob } from "../services/backend";
import { trackUmami } from "../utils/analytics";
import "./WhereInTheWorld.css";

const OrbitFlyover = lazy(() => import("./OrbitFlyover"));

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

function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function findCountryName(countries, lat, lng) {
  if (!Array.isArray(countries) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return "";
  }
  for (const feat of countries) {
    const geom = feat?.geometry;
    if (!geom) continue;
    const polys =
      geom.type === "MultiPolygon" ? geom.coordinates : [geom.coordinates];
    for (const poly of polys) {
      if (poly[0] && pointInRing(lng, lat, poly[0])) {
        let inHole = false;
        for (let h = 1; h < poly.length; h++) {
          if (pointInRing(lng, lat, poly[h])) {
            inHole = true;
            break;
          }
        }
        if (!inHole) return feat.properties?.name || "";
      }
    }
  }
  return "Open Ocean";
}

function formatCoordLabel(lat, lng) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(1)}°${ns}, ${Math.abs(lng).toFixed(1)}°${ew}`;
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

function DetectivePhotoViewport({ src, alt, clueLevel, revealed, difficulty }) {
  const boxRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef(null);
  const pinchRef = useRef(null);

  const clampPan = (nx, ny, z) => {
    const el = boxRef.current;
    if (!el || z <= 1) return { x: 0, y: 0 };
    const maxX = ((z - 1) * el.clientWidth) / 2;
    const maxY = ((z - 1) * el.clientHeight) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  };

  const applyZoom = (nextZ, focalPan = pan) => {
    const z = Math.max(1, Math.min(4, Math.round(nextZ * 100) / 100));
    setZoom(z);
    setPan(z <= 1 ? { x: 0, y: 0 } : clampPan(focalPan.x * (z / Math.max(1, zoom)), focalPan.y * (z / Math.max(1, zoom)), z));
  };

  const onPointerDown = (e) => {
    if (e.pointerType === "touch") return; // handled by touch events for clean pinch support
    if (zoom <= 1) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    dragRef.current = { sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
  };

  const onPointerMove = (e) => {
    if (!dragRef.current || e.pointerType === "touch") return;
    const dx = e.clientX - dragRef.current.sx;
    const dy = e.clientY - dragRef.current.sy;
    setPan(clampPan(dragRef.current.px + dx, dragRef.current.py + dy, zoom));
  };

  const onPointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const onTouchStart = (e) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchRef.current = { dist, startZoom: zoom };
      dragRef.current = null;
      setDragging(true);
    } else if (e.touches.length === 1 && zoom > 1) {
      dragRef.current = {
        sx: e.touches[0].clientX,
        sy: e.touches[0].clientY,
        px: pan.x,
        py: pan.y,
      };
      setDragging(true);
    }
  };

  const onTouchMove = (e) => {
    if (e.touches.length === 2 && pinchRef.current) {
      e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const nextZ = Math.max(1, Math.min(4, pinchRef.current.startZoom * (dist / pinchRef.current.dist)));
      setZoom(Math.round(nextZ * 100) / 100);
      setPan((p) => (nextZ <= 1 ? { x: 0, y: 0 } : clampPan(p.x, p.y, nextZ)));
    } else if (e.touches.length === 1 && dragRef.current && zoom > 1) {
      e.preventDefault();
      const dx = e.touches[0].clientX - dragRef.current.sx;
      const dy = e.touches[0].clientY - dragRef.current.sy;
      setPan(clampPan(dragRef.current.px + dx, dragRef.current.py + dy, zoom));
    }
  };

  const onTouchEnd = () => {
    pinchRef.current = null;
    dragRef.current = null;
    setDragging(false);
  };

  const onWheel = (e) => {
    if (!e.ctrlKey && zoom === 1 && e.deltaY > 0) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    applyZoom(zoom + delta);
  };

  const handleDoubleClick = () => {
    if (zoom > 1.2) applyZoom(1);
    else applyZoom(2.5);
  };

  return (
    <>
      <div
        ref={boxRef}
        className={`witw-viewport ${zoom > 1 ? "is-zoomed" : ""} ${dragging ? "is-dragging" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onWheel={onWheel}
        onDoubleClick={handleDoubleClick}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: "center center",
            transition: dragging ? "none" : "transform 0.2s ease-out",
          }}
        />
        <span className="witw-shot-badge">
          <Eye size={13} />
          {zoom > 1.05
            ? `${zoom.toFixed(1)}× Zoom · Drag to inspect`
            : "Full Scene · Pinch or + to zoom"}
        </span>
        <span className="witw-diff-badge">{difficulty}</span>
      </div>

      <div className="witw-photo-controls">
        <div className="witw-zoom-steps">
          <button
            type="button"
            className="witw-zoom-dot"
            aria-label="Zoom out"
            onClick={() => applyZoom(zoom - 0.6)}
            disabled={zoom <= 1}
          >
            <ZoomOut size={13} />
          </button>
          {[1, 2, 3.5].map((preset) => (
            <button
              key={preset}
              type="button"
              className={`witw-zoom-dot unlocked ${Math.abs(zoom - preset) < 0.25 ? "current" : ""}`}
              onClick={() => applyZoom(preset)}
            >
              {preset === 1 ? "1× Full" : preset === 2 ? "2× Street" : "3.5× Detail"}
            </button>
          ))}
          <button
            type="button"
            className="witw-zoom-dot unlocked"
            aria-label="Zoom in"
            onClick={() => applyZoom(zoom + 0.6)}
            disabled={zoom >= 4}
          >
            <ZoomIn size={13} />
          </button>
        </div>
        <span className="witw-clue-meter">
          {revealed ? "Solved View" : `Clues ${clueLevel}/3 unlocked`}
        </span>
      </div>
    </>
  );
}

function PinDropGlobe({ target, guesses, revealed, onDropPin }) {
  const containerRef = useRef(null);
  const globeRef = useRef(null);
  const countriesRef = useRef([]);
  const onDropPinRef = useRef(onDropPin);
  const revealedRef = useRef(revealed);
  const [webglFailed, setWebglFailed] = useState(false);
  const [countries, setCountries] = useState([]);
  const [aimPin, setAimPin] = useState(null);

  useEffect(() => {
    onDropPinRef.current = onDropPin;
    revealedRef.current = revealed;
  }, [onDropPin, revealed]);

  useEffect(() => {
    let active = true;
    fetch("/data/world-countries-110m.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((geo) => {
        if (!active || !geo?.features) return;
        countriesRef.current = geo.features;
        setCountries(geo.features);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const aimCountry = aimPin?.country || "";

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
    if (aimPin && !revealed) {
      pts.push({
        lat: aimPin.lat,
        lng: aimPin.lng,
        color: "#38bdf8",
        label: `Aimed: ${aimPin.country || formatCoordLabel(aimPin.lat, aimPin.lng)}`,
        size: 0.62,
      });
    }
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
  }, [guesses, aimPin, revealed, target]);

  const ringsData = useMemo(() => {
    if (!aimPin || revealed) return [];
    return [
      {
        lat: aimPin.lat,
        lng: aimPin.lng,
        maxR: 6,
        propagationSpeed: 2.2,
        repeatPeriod: 1100,
      },
    ];
  }, [aimPin, revealed]);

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
        const height = 315;
        const handleAim = (lat, lng, explicitCountry = "") => {
          if (revealedRef.current || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
          const country =
            explicitCountry || findCountryName(countriesRef.current, lat, lng);
          if (globeRef.current) {
            globeRef.current.controls().autoRotate = false;
          }
          setAimPin({ lat, lng, country });
        };

        instance = Globe()(containerRef.current)
          .width(width)
          .height(height)
          .globeImageUrl("/textures/earth-blue-marble.jpg")
          .bumpImageUrl("/textures/earth-topology.png")
          .backgroundColor("rgba(6,14,11,1)")
          .showAtmosphere(true)
          .atmosphereColor("#4fa87c")
          .atmosphereAltitude(0.14)
          .polygonAltitude(0.004)
          .polygonCapColor(() => "rgba(255, 255, 255, 0.01)")
          .polygonSideColor(() => "rgba(0, 0, 0, 0)")
          .polygonStrokeColor(() => "rgba(214, 237, 156, 0.5)")
          .onPolygonClick((poly, _event, coords) => {
            if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
              handleAim(coords.lat, coords.lng, poly?.properties?.name || "");
            }
          })
          .pointAltitude("size")
          .pointRadius(0.65)
          .pointColor("color")
          .pointLabel("label")
          .ringColor(() => "#38bdf8")
          .ringMaxRadius("maxR")
          .ringPropagationSpeed("propagationSpeed")
          .ringRepeatPeriod("repeatPeriod")
          .arcColor("color")
          .arcDashLength(0.45)
          .arcDashGap(0.2)
          .arcDashAnimateTime(1400)
          .onGlobeClick(({ lat, lng }) => {
            handleAim(lat, lng);
          });

        const controls = instance.controls();
        controls.autoRotate = !revealedRef.current;
        controls.autoRotateSpeed = 0.35;
        controls.enablePan = false;
        controls.minDistance = 125;
        controls.maxDistance = 420;
        controls.addEventListener("start", () => {
          controls.autoRotate = false;
        });

        instance.pointOfView({ lat: 20, lng: 12, altitude: 2.1 }, 0);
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
    globeRef.current
      .polygonsData(countries)
      .polygonCapColor((poly) =>
        aimCountry && poly?.properties?.name === aimCountry
          ? "rgba(56, 189, 248, 0.24)"
          : "rgba(255, 255, 255, 0.01)"
      )
      .polygonStrokeColor((poly) =>
        aimCountry && poly?.properties?.name === aimCountry
          ? "#38bdf8"
          : "rgba(214, 237, 156, 0.5)"
      )
      .pointsData(pointsData)
      .ringsData(ringsData)
      .arcsData(arcsData);
    if (revealed && target && Number.isFinite(target.lat)) {
      globeRef.current.pointOfView({ lat: target.lat, lng: target.lng, altitude: 1.55 }, 900);
      globeRef.current.controls().autoRotate = false;
    }
  }, [countries, aimCountry, pointsData, ringsData, arcsData, revealed, target]);

  const confirmAimPin = () => {
    if (!aimPin || revealed) return;
    onDropPinRef.current?.(aimPin.lat, aimPin.lng, aimPin.country);
    setAimPin(null);
  };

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
            const country = findCountryName(countriesRef.current, lat, lng);
            setAimPin({ lat, lng, country });
          }}
        >
          <path d={landPath} fill="#1f4134" stroke="#3c6e59" strokeWidth="0.4" />
          {pointsData.map((p, i) => (
            <circle key={i} cx={p.lng} cy={-p.lat} r={p.win ? 4.2 : 3.2} fill={p.color} stroke="#0b1612" strokeWidth="0.8" />
          ))}
        </svg>
        <div className="witw-globe-confirm-bar">
          {revealed ? (
            <span className="witw-aim-status">Target pinned in lime · Within {BULLSEYE_KM} km = Win</span>
          ) : aimPin ? (
            <>
              <span className="witw-aim-status">
                Aimed: <strong>{aimPin.country || "Map"}</strong> ({formatCoordLabel(aimPin.lat, aimPin.lng)})
              </span>
              <button type="button" className="witw-confirm-pin-btn" onClick={confirmAimPin}>
                <MapPin size={14} /> Drop Pin Here
              </button>
            </>
          ) : (
            <span className="witw-aim-status">Tap map to aim a pin · Within {BULLSEYE_KM} km = Win</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="witw-globe-box">
      <div ref={containerRef} className="witw-globe-canvas" aria-label="Interactive 3D Earth pin dropper" />
      <div className="witw-globe-confirm-bar">
        {revealed ? (
          <span className="witw-aim-status">Target pinned in lime · Within {BULLSEYE_KM} km = Win</span>
        ) : aimPin ? (
          <>
            <span className="witw-aim-status">
              Aimed: <strong>{aimPin.country || "Target"}</strong> ({formatCoordLabel(aimPin.lat, aimPin.lng)})
            </span>
            <button type="button" className="witw-confirm-pin-btn" onClick={confirmAimPin}>
              <MapPin size={14} /> Drop Pin Here
            </button>
          </>
        ) : (
          <>
            <span className="witw-aim-status">Drag to spin · Tap any country to aim pin</span>
            <button
              type="button"
              className="witw-recenter-btn"
              onClick={() => {
                globeRef.current?.pointOfView({ lat: 20, lng: 12, altitude: 2.1 }, 600);
              }}
              aria-label="Reset globe view"
            >
              <RotateCcw size={13} /> Reset
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function WhereInTheWorld({ onNavigate }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const todayDoy = useMemo(() => getTodayDoy(), []);
  const [activeDay, setActiveDay] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    const d = Number(p.get("day"));
    // Prevent peeking at future days beyond today's calendar date
    return Number.isFinite(d) && d >= 1 && d <= getTodayDoy() ? d : getTodayDoy();
  });
  const [placeSlugParam] = useState(
    () => new URLSearchParams(window.location.search).get("place") || ""
  );
  const [challengeTarget] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    const beatRaw = p.get("beat");
    if (beatRaw === null || beatRaw === "") return null;
    const beatKm = Number(beatRaw);
    if (!Number.isFinite(beatKm) || beatKm < 0 || beatKm > 21000) return null;
    const triesRaw = Number(p.get("tries"));
    const tries =
      Number.isFinite(triesRaw) && triesRaw >= 1 && triesRaw <= MAX_GUESSES
        ? Math.round(triesRaw)
        : null;
    const dayRaw = Number(p.get("day"));
    const day = Number.isFinite(dayRaw) && dayRaw >= 1 && dayRaw <= getTodayDoy() ? dayRaw : null;
    return { beatKm: Math.round(beatKm), tries, day };
  });

  const [zoomStage, setZoomStage] = useState(1);
  const [inputMode, setInputMode] = useState("city");
  const [query, setQuery] = useState("");
  const [showFlyover, setShowFlyover] = useState(false);
  const [guesses, setGuesses] = useState([]);
  const [won, setWon] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [challenged, setChallenged] = useState(false);

  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState("");
  const audioRef = useRef(null);
  const blobUrlRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch("/data/where-in-world-365.json?v=20261211")
      .then((r) => r.json())
      .then((list) => {
        if (!active || !Array.isArray(list)) return;
        setItems(list);
        if (placeSlugParam) {
          const match = list.find(
            (x) => x.slug === placeSlugParam && x.dayOfYear <= todayDoy
          );
          if (match) setActiveDay(match.dayOfYear);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [placeSlugParam, todayDoy]);

  const currentItem = useMemo(() => {
    if (!items.length) return null;
    return items.find((i) => i.dayOfYear === activeDay) || items[0];
  }, [items, activeDay]);

  useEffect(() => {
    if (!currentItem) return;
    const saved = readProgress()[String(currentItem.dayOfYear)];
    if (saved) {
      setGuesses(Array.isArray(saved.guesses) ? saved.guesses : []);
      setWon(Boolean(saved.won));
      setRevealed(Boolean(saved.revealed));
      setZoomStage(saved.revealed ? 3 : Math.min(3, (saved.guesses?.length || 0) + 1));
    } else {
      setGuesses([]);
      setWon(false);
      setRevealed(false);
      setZoomStage(1);
    }
    setQuery("");
    setCopied(false);
    setAudioError("");
    if (audioRef.current) {
      audioRef.current.pause();
      setAudioPlaying(false);
    }
  }, [currentItem]);

  useEffect(() => {
    return () => {
      if (audioRef.current) audioRef.current.pause();
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !items.length) return [];
    const seen = new Set();
    const matches = [];
    for (const item of items) {
      const key = `${item.city}|${item.country}`.toLowerCase();
      if (seen.has(key)) continue;
      if (
        item.city.toLowerCase().includes(q) ||
        item.country.toLowerCase().includes(q) ||
        (item.continent || "").toLowerCase().includes(q)
      ) {
        seen.add(key);
        matches.push(item);
      }
      if (matches.length >= 6) break;
    }
    return matches;
  }, [query, items]);

  const recordGuess = (guessObj) => {
    if (!currentItem || revealed) return;
    const nextGuesses = [...guesses, guessObj];
    const solved = guessObj.win;
    const done = solved || nextGuesses.length >= MAX_GUESSES;

    setGuesses(nextGuesses);
    if (solved) setWon(true);
    if (done) setRevealed(true);
    setZoomStage((z) => (done ? 3 : Math.min(3, Math.max(z, nextGuesses.length + 1))));

    const all = readProgress();
    all[String(currentItem.dayOfYear)] = {
      guesses: nextGuesses,
      won: solved,
      revealed: done,
      updatedAt: new Date().toISOString(),
    };
    saveProgress(all);
    trackUmami("witw_guess", {
      day: currentItem.dayOfYear,
      city: currentItem.city,
      attempt: nextGuesses.length,
      won: solved,
      mode: guessObj.type,
    });
  };

  const submitCityGuess = (pickedItem) => {
    if (!currentItem || revealed) return;
    const candidate =
      pickedItem ||
      items.find((i) => i.city.toLowerCase() === query.trim().toLowerCase()) ||
      suggestions[0];
    if (!candidate) return;

    const km = haversineKm(candidate.lat, candidate.lng, currentItem.lat, currentItem.lng);
    const sameCity =
      candidate.slug === currentItem.slug ||
      candidate.city.toLowerCase() === currentItem.city.toLowerCase() ||
      km <= 60;
    const bearing = sameCity
      ? ""
      : compassBearing(candidate.lat, candidate.lng, currentItem.lat, currentItem.lng);

    recordGuess({
      type: "city",
      label: `${candidate.city}, ${candidate.country}`,
      lat: candidate.lat,
      lng: candidate.lng,
      distanceKm: sameCity ? 0 : km,
      bearing,
      win: sameCity,
    });
    setQuery("");
  };

  const handleDropPin = (lat, lng, countryHint = "") => {
    if (!currentItem || revealed) return;
    const km = haversineKm(lat, lng, currentItem.lat, currentItem.lng);
    const hit = km <= BULLSEYE_KM;
    const bearing = hit ? "" : compassBearing(lat, lng, currentItem.lat, currentItem.lng);
    const tag = countryHint && countryHint !== "Open Ocean"
      ? `${countryHint} (${formatCoordLabel(lat, lng)})`
      : `Pin (${formatCoordLabel(lat, lng)})`;
    recordGuess({
      type: "globe",
      label: tag,
      lat,
      lng,
      distanceKm: km,
      bearing,
      win: hit,
    });
  };

  const togglePodcast = async () => {
    if (!currentItem) return;
    if (audioPlaying && audioRef.current) {
      audioRef.current.pause();
      setAudioPlaying(false);
      return;
    }
    if (audioRef.current && blobUrlRef.current) {
      try {
        await audioRef.current.play();
        setAudioPlaying(true);
        return;
      } catch {
        // re-synthesize if stale
      }
    }
    const dialogue = currentItem.podcastDialogue || [];
    if (!dialogue.length) return;
    setAudioLoading(true);
    setAudioError("");
    try {
      const blob = await createDialogueBlob(dialogue);
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      const url = URL.createObjectURL(blob);
      blobUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setAudioPlaying(false);
      await audio.play();
      setAudioPlaying(true);
      trackUmami("witw_podcast_played", { day: currentItem.dayOfYear, city: currentItem.city });
    } catch (e) {
      setAudioError(e?.message || "Could not load 2-voice podcast.");
    } finally {
      setAudioLoading(false);
    }
  };

  const streakStats = useMemo(() => {
    const progress = readProgress();
    let current = 0;
    for (let d = todayDoy; d >= 1; d--) {
      if (progress[String(d)]?.won || (d === todayDoy && won)) current += 1;
      else if (d < todayDoy) break;
    }
    let best = current;
    let run = 0;
    let totalWins = 0;
    for (let d = 1; d <= 365; d++) {
      if (progress[String(d)]?.won || (d === todayDoy && won)) {
        run += 1;
        totalWins += 1;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    return { current, best, totalWins };
  }, [todayDoy, won]);
  const streakCount = streakStats.current;

  const shareSummary = useMemo(() => {
    if (!currentItem) return { grid: "", closestKm: null, text: "" };
    const filled = guesses.map((g) => (g.win ? "🟩" : g.type === "skip" ? "⬛" : g.distanceKm < 900 ? "🟨" : "🟧"));
    while (filled.length < MAX_GUESSES) filled.push("⬜");
    const grid = filled.slice(0, MAX_GUESSES).join("");
    const realGuesses = guesses.filter((g) => g.type !== "skip");
    const closestKm = realGuesses.length
      ? Math.min(...realGuesses.map((g) => (g.win ? 0 : g.distanceKm)))
      : null;
    const scoreLine = won
      ? `Solved in ${realGuesses.length}/${MAX_GUESSES}${closestKm && closestKm > 0 ? ` · ${closestKm.toLocaleString()} km` : " · Bullseye!"}`
      : `Revealed (${realGuesses.length}/${MAX_GUESSES}${closestKm !== null ? ` · closest ${closestKm.toLocaleString()} km` : ""})`;
    const streakBit = streakCount > 0 ? ` · 🔥 ${streakCount}-day streak` : "";
    const beatParam = closestKm !== null ? `&beat=${Math.round(closestKm)}` : "";
    const triesParam = won && realGuesses.length > 0 ? `&tries=${realGuesses.length}` : "";
    const challengeUrl = `https://www.geonautsguide.com/?view=whereintheworld&day=${currentItem.dayOfYear}${beatParam}${triesParam}`;
    const text = [
      `🌍 Geonauts Guide · Day #${currentItem.dayOfYear} (${currentItem.dateLabel})`,
      `📸 ${scoreLine}`,
      `${grid}${streakBit}`,
      `Can you beat my score? ${challengeUrl}`,
    ].join("\n");
    const challengeText = won
      ? `🏆 I spotted Day #${currentItem.dayOfYear} in ${realGuesses.length}/${MAX_GUESSES} tries on Geonauts Guide! Think you can beat me? 🌍\n${challengeUrl}`
      : closestKm !== null
        ? `⚔️ I got within ${closestKm.toLocaleString()} km on Day #${currentItem.dayOfYear} of Geonauts Guide — bet you can't beat me! 🌍\n${challengeUrl}`
        : `🌍 Can you spot Day #${currentItem.dayOfYear}'s mystery location on Geonauts Guide?\n${challengeUrl}`;
    return { grid, closestKm, realTries: realGuesses.length, scoreLine, challengeUrl, text, challengeText };
  }, [currentItem, guesses, won, streakCount]);

  const activeChallenge = useMemo(() => {
    if (!challengeTarget || !currentItem) return null;
    if (challengeTarget.day && challengeTarget.day !== currentItem.dayOfYear) return null;
    return challengeTarget;
  }, [challengeTarget, currentItem]);

  const challengeVerdict = useMemo(() => {
    if (!activeChallenge || !revealed) return null;
    const myKm = shareSummary.closestKm;
    const myTries = shareSummary.realTries;
    const friendKm = activeChallenge.beatKm;
    const friendTries = activeChallenge.tries;

    if (friendKm === 0) {
      if (won && friendTries && myTries > 0 && myTries < friendTries) {
        return {
          status: "beat",
          headline: `You beat your friend! (${myTries} ${myTries === 1 ? "try" : "tries"} vs ${friendTries})`,
        };
      }
      if (won && (!friendTries || myTries === friendTries)) {
        return {
          status: "tie",
          headline: `Dead heat! You matched your friend's bullseye${friendTries ? ` in ${friendTries} tries` : ""}.`,
        };
      }
      return {
        status: "lost",
        headline: `Your friend took this round with a bullseye${friendTries ? ` in ${friendTries} tries` : ""}!`,
      };
    }

    if (won || (myKm !== null && myKm < friendKm)) {
      return {
        status: "beat",
        headline: won
          ? `You beat your friend! You nailed the bullseye vs their ${friendKm.toLocaleString()} km.`
          : `You beat your friend! ${myKm.toLocaleString()} km vs their ${friendKm.toLocaleString()} km.`,
      };
    }
    if (myKm !== null && myKm === friendKm) {
      return {
        status: "tie",
        headline: `Exact tie at ${friendKm.toLocaleString()} km!`,
      };
    }
    return {
      status: "lost",
      headline:
        myKm !== null
          ? `Your friend edged you out (${friendKm.toLocaleString()} km vs your ${myKm.toLocaleString()} km).`
          : `Your friend set the bar at ${friendKm.toLocaleString()} km — rematch tomorrow!`,
    };
  }, [activeChallenge, revealed, shareSummary.closestKm, shareSummary.realTries, won]);

  const sendFriendChallenge = async () => {
    if (!currentItem || !shareSummary.challengeText) return;
    trackUmami("witw_friend_challenged", {
      day: currentItem.dayOfYear,
      won,
      closestKm: shareSummary.closestKm,
    });
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Beat My Score · Geonauts Guide Day #${currentItem.dayOfYear}`,
          text: shareSummary.challengeText,
          url: shareSummary.challengeUrl,
        });
        setChallenged(true);
        setTimeout(() => setChallenged(false), 2600);
        return;
      } catch {
        // user cancelled or unsupported — fall back to clipboard
      }
    }
    try {
      await navigator.clipboard?.writeText(shareSummary.challengeText);
      setChallenged(true);
      setTimeout(() => setChallenged(false), 2600);
    } catch {
      // ignore clipboard errors
    }
  };

  const copyShareCard = async () => {
    if (!currentItem || !shareSummary.text) return;
    trackUmami("witw_score_shared", { day: currentItem.dayOfYear, won, attempts: guesses.length, streak: streakCount });
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Geonauts Guide · Day #${currentItem.dayOfYear}`,
          text: shareSummary.text,
        });
        setCopied(true);
        setTimeout(() => setCopied(false), 2600);
        return;
      } catch {
        // user cancelled or browser blocked Web Share — fall back to clipboard copy
      }
    }
    try {
      await navigator.clipboard?.writeText(shareSummary.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    } catch {
      // ignore clipboard errors
    }
  };

  const effectiveZoom = revealed ? 3 : zoomStage;

  if (loading || !currentItem) {
    return (
      <div className="witw-shell">
        <div className="witw-main" style={{ textAlign: "center", paddingTop: 90 }}>
          <Compass size={32} color="#c8e64a" className="journal-spin" />
          <p style={{ marginTop: 12, color: "#cfe0d3" }}>Loading today’s real-world photo…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="witw-shell">
      <div className="witw-main">
        <div className="witw-hero-bar">
          <div>
            <p className="witw-kicker">
              <Camera size={14} />
              WHERE IN THE WORLD? · TODAY’S PHOTO · {currentItem.dateLabel.toUpperCase()}
              {streakCount > 0 ? ` · STREAK ${streakCount}` : ""}
            </p>
            <h1 className="witw-title">
              Spot the place from a <em>real photo.</em>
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
          </div>
        </div>

        {activeChallenge && (
          <div
            className={`witw-challenge-banner ${challengeVerdict ? `is-${challengeVerdict.status}` : ""}`}
            role="status"
          >
            <Trophy size={18} />
            <div>
              <strong>
                {challengeVerdict
                  ? challengeVerdict.headline
                  : activeChallenge.beatKm === 0
                    ? `Friend Challenge: Your friend nailed Day #${currentItem.dayOfYear}${activeChallenge.tries ? ` in ${activeChallenge.tries} ${activeChallenge.tries === 1 ? "try" : "tries"}` : ""}!`
                    : `Friend Challenge: Your friend got within ${activeChallenge.beatKm.toLocaleString()} km on Day #${currentItem.dayOfYear}.`}
              </strong>
              <span>
                {challengeVerdict
                  ? "Share your score back to settle the rematch!"
                  : "Can you beat their distance on this real-world photo?"}
              </span>
            </div>
          </div>
        )}

        <div className="witw-grid">
          <div className="witw-photo-card">
            <DetectivePhotoViewport
              key={currentItem.image}
              src={`${currentItem.image}?v=20261211`}
              alt={revealed ? `${currentItem.city}, ${currentItem.country}` : "Real travel photograph visual detective challenge"}
              clueLevel={effectiveZoom}
              revealed={revealed}
              difficulty={currentItem.difficulty}
            />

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
                <div style={{ fontSize: 12, color: "#9bb1a3", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>Attempts remaining: {MAX_GUESSES - guesses.length}</span>
                  <button
                    type="button"
                    style={{ background: "none", border: "none", color: "#9bb1a3", cursor: "pointer", textDecoration: "underline", fontSize: 12 }}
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
              <div className="witw-reveal-actions">
                <button type="button" className="witw-lime-btn" onClick={copyShareCard}>
                  {copied ? <Check size={16} /> : <Share2 size={16} />}
                  {copied ? "Score Copied!" : "Share My Score"}
                </button>
                <button type="button" className="witw-challenge-btn" onClick={sendFriendChallenge}>
                  {challenged ? <Check size={16} /> : <Swords size={16} />}
                  {challenged ? "Challenge Link Copied!" : "Challenge a Friend"}
                </button>
                <button
                  type="button"
                  className="witw-challenge-btn"
                  onClick={() => {
                    trackUmami("flyover_opened", { landmark: currentItem.city, source: "where_in_world" });
                    setShowFlyover(true);
                  }}
                >
                  <Orbit size={16} /> 3D Flyover Reveal
                </button>
              </div>
            </div>

            <div className="witw-share-card" aria-label="Shareable score card preview">
              <div className="witw-share-grid-wrap">
                <span className="witw-share-emoji" aria-hidden="true">{shareSummary.grid}</span>
                <span className="witw-share-meta">
                  Day #{currentItem.dayOfYear} · {shareSummary.scoreLine}
                </span>
              </div>
              <div className="witw-streak-pills">
                <span className="witw-streak-pill is-hot">🔥 {streakStats.current} Streak</span>
                <span className="witw-streak-pill">🏆 Best {streakStats.best}</span>
                <span className="witw-streak-pill">🌍 {streakStats.totalWins} Solved</span>
              </div>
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
              <button
                type="button"
                className="witw-ghost-btn"
                onClick={() => onNavigate?.("twins", currentItem.city)}
              >
                Find {currentItem.city}’s Earth Twin <ArrowUpRight size={15} />
              </button>
              <span className="witw-tomorrow-note">
                New real-world photo mystery unlocks tomorrow
              </span>
            </div>
          </section>
        )}
      </div>
      {showFlyover && currentItem && (
        <Suspense fallback={null}>
          <OrbitFlyover
            lat={currentItem.lat}
            lng={currentItem.lng}
            title={currentItem.city}
            subtitle={`Day #${currentItem.dayOfYear} Mystery`}
            country={currentItem.country || ""}
            onClose={() => setShowFlyover(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
