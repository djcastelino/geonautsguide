import { useEffect, useMemo, useRef, useState } from "react";
import { Compass } from "lucide-react";
import land from "../data/connection-land.json";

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

function Fallback2DMap({ stops, activeIdx, onSelectStop, mysteryMode }) {
  const lons = stops.map((s) => s.lng);
  const crosses = Math.max(...lons) - Math.min(...lons) > 180;
  const xs = lons.map((lon) => (crosses && lon < 0 ? lon + 360 : lon));
  const ys = stops.map((s) => -s.lat);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  const width = Math.max(right - left, (bottom - top) * 1.65, 25) * 1.4;
  const height = width / 1.65;
  const viewBox = [((left + right) - width) / 2, ((top + bottom) - height) / 2, width, height];
  const pts = stops.map((s, i) => `${xs[i]},${-s.lat}`);
  const r = width / 42;
  return (
    <div className="fsh-fallback-map">
      <svg viewBox={viewBox.join(" ")} role="img" aria-label="Historical expedition route map">
        <path d={landPath} fill="#26453a" fillRule="evenodd" />
        {crosses && <path d={landPath} transform="translate(360 0)" fill="#26453a" fillRule="evenodd" />}
        <polyline points={pts.join(" ")} fill="none" stroke="#8fb99c" strokeDasharray="4 4" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        <polyline points={pts.slice(0, activeIdx + 1).join(" ")} fill="none" stroke="#dfeb99" strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
        {stops.map((s, i) => (
          <g key={s.order} onClick={() => onSelectStop(i)} style={{ cursor: "pointer" }}>
            <circle cx={xs[i]} cy={-s.lat} r={r} fill={i === activeIdx ? "#dfeb99" : "#10211c"} stroke="#dfeb99" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <text x={xs[i]} y={-s.lat} dy=".35em" textAnchor="middle" fontSize={r * 1.2} fill={i === activeIdx ? "#10211c" : "#ffffff"} fontWeight="700">{s.order}</text>
          </g>
        ))}
      </svg>
      <div className="fsh-fallback-note">
        {mysteryMode ? "2D Expedition Atlas (Mystery View)" : "2D Expedition Atlas"}
      </div>
    </div>
  );
}

export default function FootstepsGlobe({
  stops = [],
  activeIdx = 0,
  onSelectStop,
  mysteryMode = false,
  autoSpin = false,
}) {
  const containerRef = useRef(null);
  const globeRef = useRef(null);
  const onSelectStopRef = useRef(onSelectStop);
  const [webglFailed, setWebglFailed] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);

  useEffect(() => {
    onSelectStopRef.current = onSelectStop;
  }, [onSelectStop]);

  const arcsData = useMemo(() => {
    const arcs = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      const isCompleted = i < activeIdx;
      const isCurrentLeg = i === activeIdx - 1 || (activeIdx === 0 && i === 0);
      arcs.push({
        startLat: a.lat,
        startLng: a.lng,
        endLat: b.lat,
        endLng: b.lng,
        color: isCompleted
          ? ["#dfeb99", "#f59e0b"]
          : isCurrentLeg
          ? ["#dfeb99", "#34d399"]
          : ["rgba(223,235,153,0.45)", "rgba(110,231,183,0.45)"],
        stroke: isCompleted ? 0.75 : 0.45,
      });
    }
    return arcs;
  }, [stops, activeIdx]);

  const ringsData = useMemo(() => {
    const active = stops[activeIdx];
    if (!active) return [];
    return [{ lat: active.lat, lng: active.lng, maxR: 5.5, propagationSpeed: 2.2, repeatPeriod: 1100 }];
  }, [stops, activeIdx]);

  useEffect(() => {
    let cancelled = false;
    let resizeObs = null;

    async function initGlobe() {
      if (!containerRef.current) return;
      try {
        const testCanvas = document.createElement("canvas");
        const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
        if (!gl) {
          setWebglFailed(true);
          return;
        }
        const mod = await import("globe.gl");
        if (cancelled || !containerRef.current) return;
        const Globe = mod.default;

        const el = containerRef.current;
        el.innerHTML = "";
        const rect = el.getBoundingClientRect();

        const g = Globe()(el)
          .width(Math.max(300, rect.width || 600))
          .height(Math.max(360, rect.height || 520))
          .globeImageUrl("/textures/earth-blue-marble.jpg")
          .bumpImageUrl("/textures/earth-topology.png")
          .backgroundImageUrl("/textures/night-sky.png")
          .atmosphereColor("#7bc6a4")
          .atmosphereAltitude(0.18)
          .arcStartLat((d) => d.startLat)
          .arcStartLng((d) => d.startLng)
          .arcEndLat((d) => d.endLat)
          .arcEndLng((d) => d.endLng)
          .arcColor((d) => d.color)
          .arcStroke((d) => d.stroke)
          .arcDashLength(0.45)
          .arcDashGap(0.22)
          .arcDashAnimateTime(2200)
          .arcAltitudeAutoScale(0.38)
          .ringLat((d) => d.lat)
          .ringLng((d) => d.lng)
          .ringMaxRadius((d) => d.maxR)
          .ringPropagationSpeed((d) => d.propagationSpeed)
          .ringRepeatPeriod((d) => d.repeatPeriod)
          .ringColor(() => (t) => `rgba(223, 235, 153, ${Math.max(0, 1 - t)})`)
          .pointLat((d) => d.lat)
          .pointLng((d) => d.lng)
          .pointColor((d) => (d._isActive ? "#dfeb99" : "#34d399"))
          .pointRadius((d) => (d._isActive ? 0.65 : 0.42))
          .pointAltitude((d) => (d._isActive ? 0.05 : 0.02))
          .htmlLat((d) => d.lat)
          .htmlLng((d) => d.lng)
          .htmlAltitude(0.06)
          .htmlElement((d) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `fsh-globe-pin ${d._isActive ? "is-active" : ""}`;
            const label = d.place ? d.place.split(",")[0] : `Stop ${d.order}`;
            btn.innerHTML = `<span class="fsh-pin-num">${d.order}</span><span class="fsh-pin-text"><strong>${label}</strong><em>${d.year || ""}</em></span>`;
            btn.onclick = (ev) => {
              ev.stopPropagation();
              onSelectStopRef.current?.(d._idx);
            };
            return btn;
          });

        try {
          const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
          g.renderer()?.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        } catch {
          // ignore
        }
        const controls = g.controls();
        if (controls) {
          controls.enableDamping = true;
          controls.dampingFactor = 0.08;
          controls.minDistance = 140;
          controls.maxDistance = 480;
          controls.autoRotate = false;
          controls.autoRotateSpeed = 0.45;
        }

        globeRef.current = g;
        setGlobeReady(true);

        resizeObs = new ResizeObserver((entries) => {
          const entry = entries[0];
          if (!entry || !globeRef.current) return;
          const { width, height } = entry.contentRect;
          if (width > 100 && height > 100) {
            globeRef.current.width(width).height(height);
          }
        });
        resizeObs.observe(el);
      } catch {
        if (!cancelled) setWebglFailed(true);
      }
    }

    initGlobe();
    return () => {
      cancelled = true;
      setGlobeReady(false);
      if (resizeObs) resizeObs.disconnect();
      if (globeRef.current) {
        try {
          globeRef.current._destructor?.();
        } catch {
          // ignore
        }
        globeRef.current = null;
      }
    };
  }, []);

  // Update arcs, rings, pins & fly camera smoothly when globe initializes or stops/activeIdx change
  useEffect(() => {
    const g = globeRef.current;
    if (!globeReady || !g || !stops.length) return;
    const enriched = stops.map((s, idx) => ({ ...s, _idx: idx, _isActive: idx === activeIdx }));
    g.arcsData(arcsData);
    g.ringsData(ringsData);
    g.pointsData(enriched);
    g.htmlElementsData(enriched);

    const target = stops[activeIdx] || stops[0];
    if (target) {
      g.pointOfView({ lat: target.lat, lng: target.lng, altitude: 1.85 }, 900);
    }
  }, [globeReady, stops, activeIdx, arcsData, ringsData, mysteryMode]);

  useEffect(() => {
    const g = globeRef.current;
    if (!globeReady || !g) return;
    const controls = g.controls();
    if (controls) controls.autoRotate = Boolean(autoSpin);
  }, [globeReady, autoSpin]);

  if (webglFailed) {
    return (
      <Fallback2DMap
        stops={stops}
        activeIdx={activeIdx}
        onSelectStop={onSelectStop}
        mysteryMode={mysteryMode}
      />
    );
  }

  return (
    <div className="fsh-globe-canvas" aria-label="Interactive 3D Earth Globe">
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
      {!globeReady && (
        <div className="fsh-globe-loading" role="status" aria-live="polite">
          <Compass size={26} className="fsh-globe-loading-icon" />
          <span>Centering 3D Earth…</span>
        </div>
      )}
    </div>
  );
}
