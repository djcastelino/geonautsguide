import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Compass,
  Headphones,
  Layers,
  Link2,
  Menu,
  Orbit,
  Search,
  Share2,
  Sun,
  X,
} from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import meridianData from "../data/meridianPlaces.json";
import {
  LATITUDE_MARKERS,
  MERIDIAN_PRESETS,
  computeDaylightCurve,
  filterMeridianStops,
  findMeridianSeoCity,
  formatLatitude,
  formatLongitude,
  formatRelativeDistance,
  getLandOceanStats,
  normalizeLon,
  searchMeridianPlaces,
} from "../utils/meridianMath";
import { trackUmami } from "../utils/analytics";
import "./MeridianJourney.css";

const OrbitFlyover = lazy(() => import("./OrbitFlyover"));

const ESRI_IMAGERY_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ESRI_STREET_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";

const wikiSummaryCache = new Map();

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function generateMeridianCardPng({ label, lon, originLat, landPct, oceanPct, stops }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, "#17372a");
  grad.addColorStop(0.55, "#0b1612");
  grad.addColorStop(1, "#050b08");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  // Decorative vertical meridian line
  ctx.save();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.25)";
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(140, 220);
  ctx.lineTo(140, 1180);
  ctx.stroke();
  ctx.restore();

  // Brand Pill
  drawRoundedRect(ctx, 210, 74, 660, 62, 31);
  ctx.fillStyle = "rgba(200, 230, 74, 0.14)";
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#dfeb99";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("GEONAUTSGUIDE.COM · MERIDIAN JOURNEY", 540, 114);

  // Title & Longitude
  ctx.textAlign = "left";
  ctx.fillStyle = "#c8e64a";
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(formatLongitude(lon), 200, 230);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 72px Georgia, serif";
  ctx.fillText(label.slice(0, 20), 200, 310);

  // Land vs Ocean bar
  ctx.fillStyle = "#b8cbbf";
  ctx.font = "600 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(`North Pole → South Pole · ${landPct}% Land  ·  ${oceanPct}% Ocean`, 200, 372);

  drawRoundedRect(ctx, 200, 396, 760, 26, 13);
  ctx.fillStyle = "#1d4e66";
  ctx.fill();
  if (landPct > 0) {
    drawRoundedRect(ctx, 200, 396, Math.max(26, (760 * landPct) / 100), 26, 13);
    ctx.fillStyle = "#c8e64a";
    ctx.fill();
  }

  // Pick up to 5 surprising stops spread North -> South
  const sampleStops = [];
  if (stops.length <= 5) {
    sampleStops.push(...stops);
  } else {
    for (let i = 0; i < 5; i++) {
      const idx = Math.round((i * (stops.length - 1)) / 4);
      sampleStops.push(stops[idx]);
    }
  }

  sampleStops.forEach((s, i) => {
    const y = 500 + i * 138;
    // Dot on meridian spine
    ctx.beginPath();
    ctx.arc(140, y + 40, s.landmarkId ? 14 : 10, 0, Math.PI * 2);
    ctx.fillStyle = s.landmarkId ? "#c8e64a" : "#6ee7b7";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.stroke();

    drawRoundedRect(ctx, 200, y, 760, 108, 22);
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#c8e64a";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(formatLatitude(s.lat), 232, y + 38);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 32px Georgia, serif";
    ctx.fillText(s.name.slice(0, 28), 346, y + 40);

    ctx.fillStyle = "#a9bfb1";
    ctx.font = "500 23px system-ui, -apple-system, sans-serif";
    ctx.fillText(`${s.country} · ${formatRelativeDistance(s.lat, originLat, label)}`, 232, y + 82);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#9bb1a3";
  ctx.font = "600 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("Drop your own pole-to-pole line → geonautsguide.com/meridian", 540, 1268);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

function MeridianMap({ targetLon, originLat, stops, activeStop, onDropMeridian, onSelectStop }) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const layerGroupRef = useRef(null);
  const [tileMode, setTileMode] = useState("imagery");

  useEffect(() => {
    if (!mapElRef.current) return undefined;
    const map = L.map(mapElRef.current, {
      center: [Math.max(-55, Math.min(60, originLat)), targetLon],
      zoom: 2,
      minZoom: 1,
      maxZoom: 12,
      worldCopyJump: true,
    });

    const tile = L.tileLayer(ESRI_IMAGERY_URL, {
      attribution: "Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics",
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    map.on("click", (e) => {
      onDropMeridian(e.latlng.lat, normalizeLon(e.latlng.lng));
    });

    mapRef.current = map;
    tileRef.current = tile;
    layerGroupRef.current = group;

    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!tileRef.current) return;
    tileRef.current.setUrl(tileMode === "imagery" ? ESRI_IMAGERY_URL : ESRI_STREET_URL);
  }, [tileMode]);

  // Draw North->South meridian line, corridor band, and stop pins
  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    // Corridor band (±1°)
    L.polygon(
      [
        [-85, targetLon - 1.0],
        [85, targetLon - 1.0],
        [85, targetLon + 1.0],
        [-85, targetLon + 1.0],
      ],
      { color: "#c8e64a", weight: 0, fillColor: "#c8e64a", fillOpacity: 0.08, interactive: false }
    ).addTo(group);

    // Continuous North Pole -> South Pole meridian line
    L.polyline(
      [
        [-85, targetLon],
        [85, targetLon],
      ],
      { color: "#c8e64a", weight: 3, opacity: 0.92, interactive: false }
    ).addTo(group);

    // Equator reference line
    L.polyline(
      [
        [0, -180],
        [0, 180],
      ],
      { color: "#ffffff", weight: 1, opacity: 0.25, dashArray: "5 8", interactive: false }
    ).addTo(group);

    for (const stop of stops) {
      const isSelected = activeStop && activeStop.name === stop.name && activeStop.lat === stop.lat;
      const size = isSelected ? 18 : 12;
      const marker = L.marker([stop.lat, stop.lon], {
        icon: L.divIcon({
          className: "",
          html: `<div class="mer-pin ${isSelected ? "is-active" : ""}" style="background:${stop.meta.color}"></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        }),
      })
        .addTo(group)
        .on("click", (ev) => {
          L.DomEvent.stopPropagation(ev);
          onSelectStop(stop);
        });
      marker.bindTooltip(`${stop.name} (${formatLatitude(stop.lat)})`, { direction: "top", offset: [0, -8] });
    }
  }, [targetLon, stops, activeStop, onSelectStop]);

  // Smooth pan when longitude changes without overriding explicit stop zoom
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (activeStop) {
      map.flyTo([activeStop.lat, activeStop.lon], Math.max(map.getZoom(), 5), { duration: 1.0 });
    } else {
      map.flyTo([Math.max(-45, Math.min(55, originLat)), targetLon], 2, { duration: 0.9 });
    }
  }, [targetLon, originLat, activeStop]);

  return (
    <>
      <div className="mer-map-toolbar">
        <span>Tap anywhere on the map to drop a new meridian</span>
        <button
          type="button"
          className="mer-pill"
          onClick={() => setTileMode((m) => (m === "imagery" ? "street" : "imagery"))}
        >
          <Layers size={11} style={{ marginRight: 4, verticalAlign: "-1px" }} />
          {tileMode === "imagery" ? "Street Map" : "Satellite"}
        </button>
      </div>
      <div ref={mapElRef} className="mer-map-canvas" aria-label="Interactive North-to-South meridian map" />
    </>
  );
}

export default function MeridianJourney({
  initialCitySlug = "",
  initialLon = null,
  initialName = "",
  onHome,
  onOpenMenu,
  onLandmarkSelect,
}) {
  const [origin, setOrigin] = useState(() => {
    if (Number.isFinite(initialLon)) {
      return {
        slug: "",
        name: initialName || `${formatLongitude(initialLon)} Meridian`,
        lat: 20,
        lon: normalizeLon(initialLon),
      };
    }
    const preset = findMeridianSeoCity(initialCitySlug) || MERIDIAN_PRESETS[1]; // New York default
    return {
      slug: preset.slug,
      name: preset.name,
      lat: preset.lat,
      lon: preset.lon,
    };
  });

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [activeStop, setActiveStop] = useState(null);
  const [wikiSummary, setWikiSummary] = useState(null);
  const [wikiLoading, setWikiLoading] = useState(false);
  const [showFlyover, setShowFlyover] = useState(false);
  const [toast, setToast] = useState("");
  const searchRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2600);
  }, []);

  const { stops, corridorDeg, totalMatched } = useMemo(
    () => filterMeridianStops(meridianData.places, origin.lon, origin.lat),
    [origin.lon, origin.lat]
  );

  const landStats = useMemo(
    () => getLandOceanStats(origin.lon, meridianData.landPctByLon),
    [origin.lon]
  );

  const daylightCurve = useMemo(() => computeDaylightCurve(new Date()), []);

  const visibleStops = useMemo(() => {
    if (categoryFilter === "all") return stops;
    return stops.filter((s) => s.meta.group === categoryFilter);
  }, [stops, categoryFilter]);

  const searchResults = useMemo(
    () => searchMeridianPlaces(meridianData.places, query, 10),
    [query]
  );

  useEffect(() => {
    trackUmami("meridian_explored", { name: origin.name, lon: Math.round(origin.lon * 10) / 10 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onDocClick = (ev) => {
      if (searchRef.current && !searchRef.current.contains(ev.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const syncUrl = useCallback((nextOrigin) => {
    try {
      const url = new URL(window.location.href);
      if (url.pathname.startsWith("/meridian")) {
        url.pathname = nextOrigin.slug ? `/meridian/${nextOrigin.slug}` : "/meridian";
      } else {
        url.searchParams.set("view", "meridian");
      }
      if (nextOrigin.slug && !url.pathname.startsWith("/meridian/")) {
        url.searchParams.set("city", nextOrigin.slug);
        url.searchParams.delete("lon");
        url.searchParams.delete("name");
      } else if (!nextOrigin.slug) {
        url.searchParams.delete("city");
        url.searchParams.set("lon", nextOrigin.lon.toFixed(2));
        url.searchParams.set("name", nextOrigin.name);
      } else {
        url.searchParams.delete("city");
        url.searchParams.delete("lon");
        url.searchParams.delete("name");
      }
      window.history.replaceState({}, "", url);
    } catch {
      // ignore
    }
  }, []);

  const selectOrigin = useCallback((nextOrigin, source = "search") => {
    setOrigin(nextOrigin);
    setActiveStop(null);
    setWikiSummary(null);
    setSearchOpen(false);
    setQuery("");
    syncUrl(nextOrigin);
    if (source === "preset") {
      trackUmami("meridian_preset_clicked", { city: nextOrigin.slug || nextOrigin.name });
    } else {
      trackUmami("meridian_explored", { name: nextOrigin.name, lon: Math.round(nextOrigin.lon * 10) / 10, source });
    }
  }, [syncUrl]);

  const handleSelectStop = useCallback(async (stop) => {
    setActiveStop(stop);
    trackUmami("meridian_stop_clicked", { stop: stop.name, country: stop.country, isLandmark: Boolean(stop.landmarkId) });
    const slug = stop.wiki;
    if (!slug) {
      setWikiSummary(null);
      return;
    }
    if (wikiSummaryCache.has(slug)) {
      setWikiSummary(wikiSummaryCache.get(slug));
      return;
    }
    setWikiLoading(true);
    try {
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`);
      if (!res.ok) throw new Error("not found");
      const json = await res.json();
      const summary = {
        extract: json?.extract || "",
        url: json?.content_urls?.desktop?.page || "",
      };
      wikiSummaryCache.set(slug, summary);
      setWikiSummary(summary);
    } catch {
      wikiSummaryCache.set(slug, null);
      setWikiSummary(null);
    } finally {
      setWikiLoading(false);
    }
  }, []);

  const handleDownloadCard = async () => {
    try {
      const blob = await generateMeridianCardPng({
        label: origin.name,
        lon: origin.lon,
        originLat: origin.lat,
        landPct: landStats.landPct,
        oceanPct: landStats.oceanPct,
        stops: stops.length ? stops : [{ name: origin.name, country: "", lat: origin.lat, landmarkId: null }],
      });
      if (!blob) throw new Error("Canvas failed");
      const fileName = `meridian-${origin.slug || Math.round(origin.lon)}.png`;
      const file = new File([blob], fileName, { type: "image/png" });
      trackUmami("meridian_card_downloaded", { name: origin.name, lon: Math.round(origin.lon * 10) / 10 });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${origin.name} Meridian Journey (${formatLongitude(origin.lon)})`,
          text: `Follow the line straight from the North Pole to the South Pole through ${origin.name}: ${landStats.landPct}% Land, ${landStats.oceanPct}% Ocean!`,
          files: [file],
        });
        showToast("Meridian card shared!");
      } else {
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = fileName;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(href), 5000);
        showToast("My Meridian Card PNG downloaded!");
      }
    } catch (err) {
      if (err?.name !== "AbortError") showToast("Could not export card.");
    }
  };

  const handleCopyLink = async () => {
    try {
      const shareUrl = origin.slug
        ? `${window.location.origin}/?view=meridian&city=${encodeURIComponent(origin.slug)}`
        : `${window.location.origin}/?view=meridian&lon=${origin.lon.toFixed(2)}&name=${encodeURIComponent(origin.name)}`;
      await navigator.clipboard.writeText(shareUrl);
      trackUmami("meridian_link_copied", { name: origin.name });
      showToast("Share link copied!");
    } catch {
      showToast("Copy link failed — copy from address bar.");
    }
  };

  // Build timeline items with latitude zone markers interleaved
  const timelineItems = useMemo(() => {
    const items = [];
    const usedZones = new Set();
    for (const stop of visibleStops) {
      for (const z of LATITUDE_MARKERS) {
        if (!usedZones.has(z.label) && stop.lat < z.lat) {
          usedZones.add(z.label);
          items.push({ kind: "zone", key: z.label, label: z.label });
        }
      }
      items.push({ kind: "stop", key: `${stop.name}-${stop.lat}-${stop.lon}`, stop });
    }
    return items;
  }, [visibleStops]);

  return (
    <div className="mer-page">
      <div className="mer-topbar">
        <button type="button" className="mer-nav-btn" onClick={() => onHome?.()}>
          <ArrowLeft size={15} /> Back to Atlas
        </button>
        <span className="mer-brand-pill">Meridian Journey · Pole to Pole</span>
        <button type="button" className="mer-nav-btn" onClick={() => onOpenMenu?.()} aria-label="Open all guides menu">
          <Menu size={15} /> Guides
        </button>
      </div>

      <div className="mer-container">
        <header className="mer-hero">
          <div>
            <p className="mer-eyebrow">Your Meridian Journey · North Pole → South Pole</p>
            <h1>
              What lies due north &amp; south of <em>{origin.name}?</em>
            </h1>
            <p className="mer-sub">
              Drop a continuous line from the North Pole straight through any city on Earth — instant offline lookup across {meridianData.places.length.toLocaleString()} cities, capitals, peaks, deserts, and all 126 Geonauts landmarks.
            </p>
          </div>
          <div className="mer-hero-actions">
            <button type="button" className="mer-nav-btn" onClick={handleCopyLink}>
              <Link2 size={14} /> Copy Share Link
            </button>
            <button type="button" className="mer-lime-btn" onClick={handleDownloadCard}>
              <Share2 size={14} /> Share Meridian Card
            </button>
          </div>
        </header>

        <div className="mer-controls-row">
          <div className="mer-search-wrap" ref={searchRef}>
            <div className="mer-search-box">
              <Search size={15} color="#8fa89a" />
              <input
                type="search"
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search any city, peak, or landmark (instant)…"
                aria-label="Search city for meridian journey"
              />
            </div>
            {searchOpen && query.trim() && searchResults.length > 0 && (
              <div className="mer-dropdown" role="listbox">
                {searchResults.map((p) => (
                  <button
                    type="button"
                    key={`${p.n}-${p.a}-${p.o}`}
                    className="mer-dropdown-item"
                    onClick={() =>
                      selectOrigin({ slug: "", name: p.n, lat: p.a, lon: p.o }, "search")
                    }
                  >
                    <span>
                      <strong>{p.n}</strong>, {p.c}
                    </span>
                    <small>{formatLongitude(p.o)}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mer-presets" role="group" aria-label="Famous meridian presets">
            {MERIDIAN_PRESETS.map((p) => (
              <button
                type="button"
                key={p.slug}
                className={`mer-chip ${origin.slug === p.slug ? "is-active" : ""}`}
                onClick={() =>
                  selectOrigin({ slug: p.slug, name: p.name, lat: p.lat, lon: p.lon }, "preset")
                }
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stats + Today's Daylight Curve */}
        <section className="mer-stats-card" aria-label="Meridian summary statistics">
          <div className="mer-lon-badge">
            <span>Meridian</span>
            <strong>{formatLongitude(origin.lon)}</strong>
            <small style={{ color: "#9bb1a3", fontSize: 11 }}>
              {totalMatched} stops (±{corridorDeg.toFixed(1)}°)
            </small>
          </div>

          <div className="mer-land-bar-wrap">
            <span>
              <strong>{landStats.landPct}% Land</strong>
              <strong>{landStats.oceanPct}% Ocean</strong>
            </span>
            <div className="mer-land-bar" role="img" aria-label={`${landStats.landPct}% land and ${landStats.oceanPct}% ocean`}>
              <div className="mer-land-fill" style={{ width: `${landStats.landPct}%` }} />
            </div>
          </div>

          <div className="mer-daylight-strip">
            <div className="mer-daylight-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <Sun size={12} color="#c8e64a" /> Today’s Daylight Curve (Arctic → Equator → Antarctica)
            </div>
            <div className="mer-daylight-bars">
              {daylightCurve.map((pt) => (
                <div key={pt.label} className="mer-dl-col" title={`${pt.label}: ~${pt.hours}h daylight`}>
                  <span className="mer-dl-hrs">{Math.round(pt.hours)}h</span>
                  <div className="mer-dl-track">
                    <div className="mer-dl-fill" style={{ height: `${Math.round((pt.hours / 24) * 100)}%` }} />
                  </div>
                  <span>{pt.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="mer-grid">
          {/* Left: Leaflet Esri Map + Stop Detail Drawer */}
          <section className="mer-card">
            <MeridianMap
              targetLon={origin.lon}
              originLat={origin.lat}
              stops={visibleStops}
              activeStop={activeStop}
              onDropMeridian={(lat, lon) =>
                selectOrigin(
                  { slug: "", name: `${formatLongitude(lon)} Line`, lat, lon },
                  "map_tap"
                )
              }
              onSelectStop={handleSelectStop}
            />

            {activeStop && (
              <div className="mer-detail-drawer">
                <div className="mer-detail-head">
                  <div>
                    <span className={`mer-cat-tag ${activeStop.landmarkId ? "is-landmark" : ""}`}>
                      {activeStop.meta.label} · {formatLatitude(activeStop.lat)}
                    </span>
                    <h3>{activeStop.name}, {activeStop.country}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStop(null)}
                    aria-label="Close stop detail"
                    style={{ background: "none", border: "none", color: "#9bb1a3", cursor: "pointer" }}
                  >
                    <X size={16} />
                  </button>
                </div>
                <p className="mer-stop-dist">
                  {formatRelativeDistance(activeStop.lat, origin.lat, origin.name)}
                </p>
                {wikiLoading ? (
                  <p className="mer-detail-extract" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Compass size={14} className="journal-spin" /> Loading field note…
                  </p>
                ) : wikiSummary?.extract ? (
                  <p className="mer-detail-extract">{wikiSummary.extract.slice(0, 280)}{wikiSummary.extract.length > 280 ? "…" : ""}</p>
                ) : null}
                <div className="mer-detail-actions">
                  {activeStop.landmarkId && onLandmarkSelect && (
                    <button
                      type="button"
                      className="mer-lime-btn"
                      onClick={() => onLandmarkSelect(activeStop.landmarkId)}
                    >
                      <Headphones size={14} /> Open Geonauts Audio Guide
                    </button>
                  )}
                  <button
                    type="button"
                    className="mer-nav-btn"
                    onClick={() => {
                      trackUmami("flyover_opened", { landmark: activeStop.name, source: "meridian" });
                      setShowFlyover(true);
                    }}
                  >
                    <Orbit size={14} /> 3D Orbit Flyover
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Right: Vertical North -> South Timeline */}
          <section className="mer-card mer-timeline-card" aria-label="North to South meridian stops">
            <div className="mer-timeline-head">
              <strong style={{ fontSize: 13 }}>Arctic → Antarctica ({visibleStops.length})</strong>
              <div className="mer-filter-row" role="group" aria-label="Filter meridian stops">
                {[
                  ["all", "All"],
                  ["landmarks", "Landmarks"],
                  ["cities", "Cities"],
                  ["nature", "Nature"],
                ].map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    className={`mer-pill ${categoryFilter === id ? "is-active" : ""}`}
                    onClick={() => setCategoryFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mer-timeline-scroll">
              {timelineItems.map((item) =>
                item.kind === "zone" ? (
                  <div key={item.key} className="mer-zone-divider">
                    {item.label}
                  </div>
                ) : (
                  <button
                    type="button"
                    key={item.key}
                    className={`mer-stop-btn ${
                      activeStop && activeStop.name === item.stop.name && activeStop.lat === item.stop.lat
                        ? "is-active"
                        : ""
                    }`}
                    onClick={() => handleSelectStop(item.stop)}
                  >
                    <div className="mer-stop-top">
                      <strong>{item.stop.name}</strong>
                      <span className="mer-stop-lat">{formatLatitude(item.stop.lat)}</span>
                    </div>
                    <div className="mer-stop-meta">
                      <span>{item.stop.country}</span>
                      <span className={`mer-cat-tag ${item.stop.landmarkId ? "is-landmark" : ""}`}>
                        {item.stop.landmarkId ? "★ Audio Guide" : item.stop.meta.label}
                      </span>
                    </div>
                    <span className="mer-stop-dist">
                      {formatRelativeDistance(item.stop.lat, origin.lat, origin.name)}
                    </span>
                  </button>
                )
              )}
            </div>
          </section>
        </div>
      </div>

      {showFlyover && activeStop && (
        <Suspense fallback={null}>
          <OrbitFlyover
            lat={activeStop.lat}
            lng={activeStop.lon}
            title={activeStop.name}
            subtitle={formatLongitude(origin.lon)}
            country={activeStop.country}
            onClose={() => setShowFlyover(false)}
          />
        </Suspense>
      )}

      {toast && <div className="mer-toast" role="status">{toast}</div>}
    </div>
  );
}
