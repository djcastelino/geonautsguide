import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, X } from "lucide-react";
import "./OrbitFlyover.css";

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function formatCoord(lat, lng) {
  const latStr = `${Math.abs(lat).toFixed(3)}° ${lat >= 0 ? "N" : "S"}`;
  const lngStr = `${Math.abs(lng).toFixed(3)}° ${lng >= 0 ? "E" : "W"}`;
  return `${latStr} · ${lngStr}`;
}

function computeEsriTileMosaic(lat, lng, zoom = 16) {
  const safeLat = clamp(lat, -85, 85);
  const n = Math.pow(2, zoom);
  const xFloat = ((lng + 180) / 360) * n;
  const latRad = (safeLat * Math.PI) / 180;
  const yFloat =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const centerX = Math.floor(xFloat);
  const centerY = Math.floor(yFloat);
  const subX = (xFloat - centerX) * 256;
  const subY = (yFloat - centerY) * 256;

  const tiles = [];
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const tx = ((centerX + dx) % n + n) % n;
      const ty = centerY + dy;
      if (ty < 0 || ty >= n) continue;
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        url: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${tx}`,
        left: 640 + dx * 256 - subX,
        top: 640 + dy * 256 - subY,
        isCenter: Math.abs(dx) <= 1 && Math.abs(dy) <= 1,
      });
    }
  }
  return tiles;
}

export default function OrbitFlyover({
  lat,
  lng,
  title,
  subtitle = "",
  country = "",
  onClose,
  cinematicMode = false,
  aspect = "16x9",
  durationMs = 5000,
}) {
  const globeContainerRef = useRef(null);
  const globeInstanceRef = useRef(null);
  const rafRef = useRef(null);
  const startTimeRef = useRef(null);
  const pausedProgressRef = useRef(0);

  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const tiles = useMemo(() => computeEsriTileMosaic(lat, lng, 16), [lat, lng]);

  // Escape key closes interactive overlay
  useEffect(() => {
    if (cinematicMode || !onClose) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cinematicMode, onClose]);

  // Initialize deterministic state hook for headless capture
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__FLYOVER_STATE__ = { status: "loading", progress: 0, title, lat, lng };
    }
  }, [title, lat, lng]);

  // Mount globe.gl Stage 1 + preload center Esri tiles before starting clock
  useEffect(() => {
    let cancelled = false;
    let resizeObs = null;

    const preloadTiles = () =>
      Promise.race([
        Promise.allSettled(
          tiles
            .filter((t) => t.isCenter)
            .map(
              (t) =>
                new Promise((resolve) => {
                  const img = new Image();
                  img.crossOrigin = "anonymous";
                  img.onload = resolve;
                  img.onerror = resolve;
                  img.src = t.url;
                })
            )
        ),
        new Promise((resolve) => window.setTimeout(resolve, 2500)),
      ]);

    async function setup() {
      const tilePromise = preloadTiles();
      if (globeContainerRef.current) {
        try {
          const canvas = document.createElement("canvas");
          const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
          if (!gl) {
            setWebglFailed(true);
          } else {
            const mod = await import("globe.gl");
            if (cancelled || !globeContainerRef.current) return;
            const Globe = mod.default;
            const el = globeContainerRef.current;
            el.innerHTML = "";
            const rect = el.getBoundingClientRect();
            const g = Globe()(el)
              .width(Math.max(300, rect.width || 600))
              .height(Math.max(300, rect.height || 600))
              .globeImageUrl("/textures/earth-blue-marble.jpg")
              .bumpImageUrl("/textures/earth-topology.png")
              .backgroundImageUrl("/textures/night-sky.png")
              .atmosphereColor("#7bc6a4")
              .atmosphereAltitude(0.18)
              .ringsData([{ lat, lng, maxR: 4.5, propagationSpeed: 2.4, repeatPeriod: 900 }])
              .ringLat((d) => d.lat)
              .ringLng((d) => d.lng)
              .ringMaxRadius((d) => d.maxR)
              .ringPropagationSpeed((d) => d.propagationSpeed)
              .ringRepeatPeriod((d) => d.repeatPeriod)
              .ringColor(() => (t) => `rgba(200, 230, 74, ${Math.max(0, 1 - t)})`)
              .pointsData([{ lat, lng }])
              .pointLat((d) => d.lat)
              .pointLng((d) => d.lng)
              .pointColor(() => "#c8e64a")
              .pointRadius(0.45)
              .pointAltitude(0.04);

            const controls = g.controls();
            if (controls) {
              controls.enableZoom = false;
              controls.enableRotate = false;
              controls.enablePan = false;
            }
            const startLat = clamp(lat + 18, -75, 75);
            const startLng = lng - 42;
            g.pointOfView({ lat: startLat, lng: startLng, altitude: 2.65 }, 0);
            globeInstanceRef.current = g;

            resizeObs = new ResizeObserver((entries) => {
              const entry = entries[0];
              if (!entry || !globeInstanceRef.current) return;
              const { width, height } = entry.contentRect;
              if (width > 100 && height > 100) {
                globeInstanceRef.current.width(width).height(height);
              }
            });
            resizeObs.observe(el);
          }
        } catch {
          if (!cancelled) setWebglFailed(true);
        }
      }
      await tilePromise;
      if (!cancelled) {
        setReady(true);
      }
    }

    setup();
    return () => {
      cancelled = true;
      if (resizeObs) resizeObs.disconnect();
      if (globeInstanceRef.current) {
        try {
          globeInstanceRef.current._destructor?.();
        } catch {
          // ignore
        }
        globeInstanceRef.current = null;
      }
    };
  }, [lat, lng, tiles]);

  // Animation clock
  useEffect(() => {
    if (!ready || paused) return undefined;

    startTimeRef.current = performance.now() - pausedProgressRef.current * durationMs;

    const tick = (now) => {
      const elapsed = now - startTimeRef.current;
      const p = clamp(elapsed / durationMs, 0, 1);
      pausedProgressRef.current = p;
      setProgress(p);

      // Update globe camera during Stage 1 (0 -> 0.68)
      const g = globeInstanceRef.current;
      if (g) {
        const gT = easeInOutCubic(clamp(p / 0.66, 0, 1));
        const startLat = clamp(lat + 18, -75, 75);
        const startLng = lng - 42;
        const curLat = startLat + (lat - startLat) * gT;
        const curLng = startLng + (lng - startLng) * gT;
        const curAlt = 2.65 + (0.16 - 2.65) * gT;
        g.pointOfView({ lat: curLat, lng: curLng, altitude: curAlt }, 0);
      }

      if (typeof window !== "undefined") {
        window.__FLYOVER_STATE__ = {
          status: p >= 1 ? "complete" : "running",
          progress: Number(p.toFixed(4)),
          title,
          lat,
          lng,
        };
      }

      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [ready, paused, durationMs, lat, lng, title]);

  const handleReplay = () => {
    pausedProgressRef.current = 0;
    setProgress(0);
    setPaused(false);
    startTimeRef.current = performance.now();
  };

  // Blend Stage 1 (globe) into Stage 2 (Esri World Imagery satellite tilt-orbit)
  const satOpacity = webglFailed ? 1 : clamp((progress - 0.56) / 0.14, 0, 1);
  const stage2T = clamp((progress - 0.56) / 0.44, 0, 1);
  const satScale = 1.04 + 0.24 * easeInOutCubic(stage2T);
  const satRotateZ = -4 + 10 * stage2T;
  const satRotateX = 22 + 12 * Math.sin(stage2T * Math.PI * 0.65);

  const altitudeLabel = useMemo(() => {
    if (progress < 0.62) {
      const km = Math.round(12400 * Math.pow(1 - progress / 0.66, 2.2) + 8);
      return `${km.toLocaleString()} km`;
    }
    const m = Math.round(4200 * (1 - stage2T) + 420);
    return `${m.toLocaleString()} m`;
  }, [progress, stage2T]);

  const stageClass = `flyover-stage ${aspect === "9x16" ? "aspect-9x16" : ""}`;

  return (
    <div
      className={`flyover-overlay ${cinematicMode ? "is-cinematic" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`3D Orbit-to-Ground Flyover: ${title}`}
    >
      <div className={stageClass}>
        {!webglFailed && <div className="flyover-globe-layer" ref={globeContainerRef} />}

        <div
          className="flyover-sat-layer"
          style={{ opacity: satOpacity, transition: webglFailed ? "none" : "opacity 120ms linear" }}
        >
          <div className="flyover-sat-perspective">
            <div
              className="flyover-sat-mosaic"
              style={{
                transform: `rotateX(${satRotateX.toFixed(2)}deg) rotateZ(${satRotateZ.toFixed(2)}deg) scale(${satScale.toFixed(3)})`,
              }}
            >
              {tiles.map((t) => (
                <img
                  key={t.key}
                  src={t.url}
                  alt=""
                  crossOrigin="anonymous"
                  style={{ left: `${t.left}px`, top: `${t.top}px` }}
                />
              ))}
            </div>
          </div>
          <div className="flyover-sat-vignette" />
        </div>

        <div className="flyover-crosshair" aria-hidden="true" />

        <div className="flyover-hud">
          <div className="flyover-hud-top">
            <div className="flyover-telemetry">
              <strong>ALT {altitudeLabel}</strong>
              <span>{formatCoord(lat, lng)}</span>
            </div>

            {!cinematicMode && onClose && (
              <button type="button" className="flyover-close-btn" onClick={onClose} aria-label="Close flyover">
                <X size={20} />
              </button>
            )}
          </div>

          <div className="flyover-hud-bottom">
            <div className="flyover-title-card">
              <p className="flyover-eyebrow">GEONAUTS ORBIT-TO-GROUND · {progress < 0.6 ? "ORBITAL APPROACH" : "SATELLITE LOCK"}</p>
              <h2>{title}</h2>
              {(subtitle || country) && (
                <p>{[subtitle, country].filter(Boolean).join(" · ")}</p>
              )}
            </div>

            <div className="flyover-progress" aria-hidden="true">
              <span style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>

            {!cinematicMode && (
              <div className="flyover-controls">
                <div className="flyover-ctrl-group">
                  <button type="button" className="flyover-btn" onClick={() => setPaused((v) => !v)}>
                    {paused ? <Play size={14} /> : <Pause size={14} />}
                    {paused ? "Resume" : "Pause"}
                  </button>
                  <button type="button" className="flyover-btn" onClick={handleReplay}>
                    <RotateCcw size={14} /> Replay
                  </button>
                </div>
                <span className="flyover-credit">Imagery: NASA Blue Marble &amp; Esri World Imagery (free)</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
