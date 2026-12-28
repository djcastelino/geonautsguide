import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Compass,
  Menu,
  Navigation,
  Plane,
  Radio,
  RefreshCw,
  Search,
  Share2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  DEFAULT_SKY_CITY,
  SKY_PRESET_CITIES,
  findSkyCity,
  searchSkyCities,
} from "../data/skyCities";
import landmarksData from "../data/landmarks.json";
import { trackUmami } from "../utils/analytics";
import "./MySkyRightNow.css";

const AUTO_REFRESH_SEC = 45;

const RADIUS_OPTIONS = [
  { label: "15 mi", nm: 13 },
  { label: "25 mi", nm: 22 },
  { label: "45 mi", nm: 39 },
];

const EXTRA_SEARCH_PLACES = (landmarksData?.landmarks || []).map((lm) => ({
  city: lm.city || lm.name,
  name: lm.name,
  country: lm.country || "",
  lat: lm.coordinates?.lat,
  lng: lm.coordinates?.lng,
}));

function formatRouteFallback(flight) {
  if (flight?.route?.label) return flight.route.label;
  if (flight?.routeStatus === "unverified" || flight?.isCommercial) {
    return "Route unverified";
  }
  return "Private / General Aviation";
}

function formatAltitude(ft) {
  if (typeof ft !== "number" || !Number.isFinite(ft)) return "—";
  return `${ft.toLocaleString()} ft`;
}

function formatSpeed(mph) {
  if (typeof mph !== "number" || !Number.isFinite(mph)) return "—";
  return `${mph.toLocaleString()} mph`;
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

async function generateSkyCardPng({ cityName, flight, totalOverhead, radiusMi }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");

  // Background gradient
  const grad = ctx.createRadialGradient(540, 420, 120, 540, 960, 1250);
  grad.addColorStop(0, "#1d4233");
  grad.addColorStop(0.55, "#0d1b15");
  grad.addColorStop(1, "#060c09");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);

  // Subtle decorative radar rings
  ctx.save();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.14)";
  ctx.lineWidth = 2;
  for (const r of [180, 320, 460, 620]) {
    ctx.beginPath();
    ctx.arc(540, 760, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(200, 230, 74, 0.08)";
  ctx.beginPath();
  ctx.moveTo(540, 140);
  ctx.lineTo(540, 1380);
  ctx.moveTo(40, 760);
  ctx.lineTo(1040, 760);
  ctx.stroke();
  ctx.restore();

  // Top brand pill
  drawRoundedRect(ctx, 210, 110, 660, 68, 34);
  ctx.fillStyle = "rgba(200, 230, 74, 0.14)";
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#dfeb99";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("GEONAUTSGUIDE.COM · MY SKY RIGHT NOW", 540, 153);

  // City title
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 84px Georgia, serif";
  ctx.fillText(cityName.slice(0, 22), 540, 310);

  ctx.fillStyle = "#a9bfb1";
  ctx.font = "500 32px system-ui, -apple-system, sans-serif";
  const nowStr = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  ctx.fillText(`Live overhead airspace snapshot · ${nowStr}`, 540, 370);

  // Plane icon center badge
  ctx.beginPath();
  ctx.arc(540, 560, 82, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(200, 230, 74, 0.2)";
  ctx.fill();
  ctx.strokeStyle = "#c8e64a";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#c8e64a";
  ctx.font = "700 72px system-ui, -apple-system, sans-serif";
  ctx.fillText("✈", 540, 586);

  // Main spotlight panel
  drawRoundedRect(ctx, 84, 720, 912, 710, 44);
  ctx.fillStyle = "rgba(12, 26, 21, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.45)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#c8e64a";
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.fillText("CLOSEST FLIGHT OVERHEAD RIGHT NOW", 540, 815);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 62px system-ui, -apple-system, sans-serif";
  ctx.fillText((flight.flightLabel || flight.callsign || "Live Aircraft").slice(0, 26), 540, 910);

  const routeText = flight.route?.label || formatRouteFallback(flight);
  ctx.fillStyle = "#dfeb99";
  ctx.font = "600 40px system-ui, -apple-system, sans-serif";
  ctx.fillText(routeText.slice(0, 38), 540, 990);

  if (flight.aircraftType) {
    ctx.fillStyle = "#9bb1a3";
    ctx.font = "500 30px system-ui, -apple-system, sans-serif";
    ctx.fillText(flight.aircraftType.slice(0, 36), 540, 1050);
  }

  // Stats boxes inside card
  const stats = [
    ["DISTANCE", `${flight.distanceMi} mi away`],
    ["ALTITUDE", formatAltitude(flight.altitudeFt)],
    ["SPEED", formatSpeed(flight.speedMph)],
    ["STATUS", flight.verticalStatus ? flight.verticalStatus.toUpperCase() : "CRUISING"],
  ];
  stats.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = 132 + col * 428;
    const by = 1125 + row * 138;
    drawRoundedRect(ctx, bx, by, 388, 114, 24);
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#8da698";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(label, bx + 194, by + 44);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 36px system-ui, -apple-system, sans-serif";
    ctx.fillText(val, bx + 194, by + 88);
  });

  // Bottom stat strip
  drawRoundedRect(ctx, 84, 1510, 912, 160, 32);
  ctx.fillStyle = "rgba(200, 230, 74, 0.12)";
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.3)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 46px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${totalOverhead} planes overhead within ${radiusMi} mi`, 540, 1582);
  ctx.fillStyle = "#dfeb99";
  ctx.font = "500 28px system-ui, -apple-system, sans-serif";
  ctx.fillText("100% Free · No Login · Live Radar", 540, 1632);

  // Footer
  ctx.fillStyle = "#9bb1a3";
  ctx.font = "600 30px system-ui, -apple-system, sans-serif";
  ctx.fillText("Check your sky right now → geonautsguide.com/sky", 540, 1795);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

function MiniRadar({ flights, selectedId, radiusMi, cityName, onSelect }) {
  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 148;
  const safeRadius = Math.max(5, radiusMi || 25);

  return (
    <div className="sky-card sky-radar-card">
      <div className="sky-radar-header">
        <strong>{cityName} Airspace Radar</strong>
        <span>{safeRadius} mi range</span>
      </div>
      <div className="sky-radar-wrap" role="img" aria-label={`Live overhead flight radar centered on ${cityName}`}>
        <div className="sky-radar-sweep" />
        <svg className="sky-radar-svg" viewBox={`0 0 ${size} ${size}`}>
          {/* Range rings */}
          {[0.33, 0.66, 1].map((f) => (
            <circle
              key={f}
              cx={cx}
              cy={cy}
              r={maxR * f}
              fill="none"
              stroke="rgba(200,230,74,0.18)"
              strokeDasharray={f < 1 ? "4 5" : undefined}
            />
          ))}
          {/* Crosshairs */}
          <line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="rgba(200,230,74,0.14)" />
          <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="rgba(200,230,74,0.14)" />
          {/* Cardinal labels */}
          <text x={cx} y={18} textAnchor="middle" fill="#a9bfb1" fontSize="11" fontWeight="700">N</text>
          <text x={cx} y={size - 10} textAnchor="middle" fill="#a9bfb1" fontSize="11" fontWeight="700">S</text>
          <text x={size - 12} y={cy + 4} textAnchor="middle" fill="#a9bfb1" fontSize="11" fontWeight="700">E</text>
          <text x={12} y={cy + 4} textAnchor="middle" fill="#a9bfb1" fontSize="11" fontWeight="700">W</text>
          {/* Ring distance tags */}
          <text x={cx + 6} y={cy - maxR * 0.33 + 11} fill="#6f8d7d" fontSize="9">{Math.round(safeRadius * 0.33)}m</text>
          <text x={cx + 6} y={cy - maxR * 0.66 + 11} fill="#6f8d7d" fontSize="9">{Math.round(safeRadius * 0.66)}m</text>
          {/* Center pin */}
          <circle cx={cx} cy={cy} r="5" fill="#c8e64a" />
          <circle cx={cx} cy={cy} r="10" fill="none" stroke="rgba(200,230,74,0.45)" />
          {/* Aircraft blips */}
          {flights.slice(0, 45).map((f) => {
            const norm = Math.min(0.95, f.distanceMi / safeRadius);
            const angleRad = ((f.bearingDeg - 90) * Math.PI) / 180;
            const px = cx + Math.cos(angleRad) * (maxR * norm);
            const py = cy + Math.sin(angleRad) * (maxR * norm);
            const isSelected = f.id === selectedId;
            const color = isSelected ? "#c8e64a" : f.isCommercial ? "#6ee7b7" : "#94a3b8";
            const rot = typeof f.headingDeg === "number" ? f.headingDeg : 0;
            return (
              <g
                key={f.id}
                className="sky-radar-blip"
                transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)})`}
                onClick={() => onSelect(f)}
              >
                <title>{`${f.flightLabel} · ${f.distanceMi} mi · ${formatAltitude(f.altitudeFt)}`}</title>
                {isSelected && <circle r="13" fill="rgba(200,230,74,0.2)" stroke="#c8e64a" strokeWidth="1.4" />}
                <g transform={`rotate(${rot}) scale(${isSelected ? 1.1 : 0.85})`}>
                  <path
                    d="M0 -8 L2.2 -1 L8 3 L8 5 L2 3 L1.5 7 L4 8.5 L4 10 L0 8.8 L-4 10 L-4 8.5 L-1.5 7 L-2 3 L-8 5 L-8 3 L-2.2 -1 Z"
                    fill={color}
                  />
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="sky-radar-legend">
        <span><i className="sky-legend-dot" style={{ background: "#c8e64a" }} />Spotlight</span>
        <span><i className="sky-legend-dot" style={{ background: "#6ee7b7" }} />Commercial</span>
        <span><i className="sky-legend-dot" style={{ background: "#94a3b8" }} />Private / GA</span>
      </div>
    </div>
  );
}

export default function MySkyRightNow({ initialCity = "", onHome, onOpenMenu }) {
  const [selectedCity, setSelectedCity] = useState(
    () => findSkyCity(initialCity) || DEFAULT_SKY_CITY
  );
  const [radiusNm, setRadiusNm] = useState(22); // ~25 mi
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [countdown, setCountdown] = useState(AUTO_REFRESH_SEC);
  const [geoLoading, setGeoLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [selectedFlightId, setSelectedFlightId] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState("");
  const searchBoxRef = useRef(null);
  const wasHiddenRef = useRef(false);

  const showToast = useCallback((msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2800);
  }, []);

  // Track initial view open
  useEffect(() => {
    trackUmami("sky_opened", { city: selectedCity.slug || selectedCity.name });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync URL when user switches preset city
  const selectCity = useCallback((city, source = "chip") => {
    setSelectedCity(city);
    setSelectedFlightId(null);
    setSearchOpen(false);
    setSearchQuery("");
    trackUmami("sky_city_selected", { city: city.slug || city.name, source });
    try {
      const url = new URL(window.location.href);
      if (url.pathname.startsWith("/sky")) {
        url.pathname = city.isCustom || city.isGps ? "/sky" : `/sky/${city.slug}`;
        if (city.isCustom || city.isGps) url.searchParams.delete("city");
      } else {
        url.searchParams.set("view", "sky");
        if (!city.isCustom && !city.isGps) url.searchParams.set("city", city.slug);
        else url.searchParams.delete("city");
      }
      window.history.replaceState({}, "", url);
    } catch {
      // ignore
    }
  }, []);

  // Fetch flights from cached /api/sky-flights proxy
  const fetchFlights = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const url = `/api/sky-flights?lat=${selectedCity.lat.toFixed(2)}&lon=${selectedCity.lng.toFixed(2)}&dist=${radiusNm}`;
      const res = await fetch(url);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error || `HTTP ${res.status}`);
      }
      setData(payload);
      setCountdown(AUTO_REFRESH_SEC);
    } catch (err) {
      setError(err?.message || "Live flight radar is momentarily busy. Please tap Refresh.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [selectedCity.lat, selectedCity.lng, radiusNm]);

  useEffect(() => {
    fetchFlights();
  }, [fetchFlights]);

  // 45s auto-refresh timer — pauses when tab is hidden
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchFlights({ silent: true });
          return AUTO_REFRESH_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, fetchFlights]);

  // Refresh immediately when returning to a previously hidden tab
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        wasHiddenRef.current = true;
      } else if (wasHiddenRef.current) {
        wasHiddenRef.current = false;
        if (autoRefresh) {
          setCountdown(AUTO_REFRESH_SEC);
          fetchFlights({ silent: true });
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [autoRefresh, fetchFlights]);

  // Close search dropdown on outside click
  useEffect(() => {
    const onDocClick = (ev) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(ev.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const searchResults = useMemo(
    () => searchSkyCities(searchQuery, EXTRA_SEARCH_PLACES),
    [searchQuery]
  );

  const visibleFlights = useMemo(() => {
    const list = Array.isArray(data?.flights) ? [...data.flights] : [];
    const byVerifiedThenClosest = (a, b) => {
      const aVerified = a.route?.label ? 1 : 0;
      const bVerified = b.route?.label ? 1 : 0;
      if (bVerified !== aVerified) return bVerified - aVerified;
      return a.distanceMi - b.distanceMi;
    };
    if (filter === "commercial") {
      return list.filter((f) => f.isCommercial).sort(byVerifiedThenClosest);
    }
    if (filter === "closest") {
      return list.sort((a, b) => a.distanceMi - b.distanceMi);
    }
    if (filter === "highest") {
      return list.sort((a, b) => (b.altitudeFt ?? -1) - (a.altitudeFt ?? -1));
    }
    // 'all': verified From -> To commercial flights first, closest-first within each group
    return list.sort(byVerifiedThenClosest);
  }, [data, filter]);

  const spotlightFlight = useMemo(() => {
    const all = Array.isArray(data?.flights) ? data.flights : [];
    if (!all.length) return null;
    if (selectedFlightId) {
      return all.find((f) => f.id === selectedFlightId) || all[0];
    }
    return all[0];
  }, [data, selectedFlightId]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      showToast("Location isn’t supported in this browser — pick any city below.");
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        selectCity(
          {
            slug: "my-location",
            name: "Your Location",
            region: "",
            country: "Live GPS",
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            airports: "Local overhead airspace",
            tagline: "Live aircraft currently flying directly above you (coordinates stay private).",
            isGps: true,
          },
          "gps"
        );
      },
      () => {
        setGeoLoading(false);
        showToast("Location permission declined — pick a city hub below!");
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleSelectFlight = (flight) => {
    setSelectedFlightId(flight.id);
    trackUmami("sky_flight_clicked", {
      city: selectedCity.slug || selectedCity.name,
      flight: flight.flightCode || flight.callsign,
    });
  };

  const handleShareCard = async () => {
    if (!spotlightFlight || sharing) return;
    setSharing(true);
    try {
      const blob = await generateSkyCardPng({
        cityName: selectedCity.name,
        flight: spotlightFlight,
        totalOverhead: data?.totalOverhead ?? visibleFlights.length,
        radiusMi: data?.radiusMi ?? Math.round(radiusNm * 1.15078),
      });
      if (!blob) throw new Error("Unable to render image");
      const fileName = `my-sky-${selectedCity.slug || "live"}.png`;
      const file = new File([blob], fileName, { type: "image/png" });
      trackUmami("sky_card_shared", {
        city: selectedCity.slug || selectedCity.name,
        flight: spotlightFlight.flightCode || spotlightFlight.callsign,
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `My Sky Right Now — ${selectedCity.name}`,
          text: `${spotlightFlight.flightLabel} is flying ${spotlightFlight.distanceMi} mi overhead right now! Check yours free at geonautsguide.com/sky`,
          files: [file],
        });
        showToast("My Sky card shared!");
      } else {
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = fileName;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(href), 5000);
        showToast("9:16 My Sky Card PNG downloaded!");
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        showToast("Could not export card. Please try again.");
      }
    } finally {
      setSharing(false);
    }
  };

  const radiusMi = data?.radiusMi ?? Math.round(radiusNm * 1.15078);

  return (
    <div className="sky-page">
      <div className="sky-topbar">
        <button type="button" className="sky-back-btn" onClick={() => onHome?.()}>
          <ArrowLeft size={15} /> Back to Atlas
        </button>
        <span className="sky-brand-pill">
          <span className="sky-live-dot" /> Live Radar · $0 Free
        </span>
        <button type="button" className="sky-menu-btn" onClick={() => onOpenMenu?.()} aria-label="Open all guides menu">
          <Menu size={16} /> Guides
        </button>
      </div>

      <div className="sky-container">
        <header className="sky-hero-head">
          <div>
            <p className="sky-eyebrow">My Sky Right Now · Live Overhead Flights</p>
            <h1>
              What’s flying above <em>{selectedCity.name}?</em>
            </h1>
            <p className="sky-subtitle">{selectedCity.tagline}</p>
          </div>
        </header>

        <div className="sky-controls-row">
          <button type="button" className="sky-gps-btn" onClick={handleUseLocation} disabled={geoLoading}>
            <Navigation size={15} />
            {geoLoading ? "Locating…" : "Use My Location"}
          </button>

          <div className="sky-search-wrap" ref={searchBoxRef}>
            <div className="sky-search-box">
              <Search size={15} color="#8da698" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search any city or airport (ATL, DEL, Rome…)"
                aria-label="Search city for live flights"
              />
            </div>
            {searchOpen && searchResults.length > 0 && (
              <div className="sky-search-dropdown" role="listbox">
                {searchResults.map((city) => (
                  <button
                    type="button"
                    key={`${city.slug}-${city.lat.toFixed(2)}`}
                    className="sky-search-option"
                    onClick={() => selectCity(city, "search")}
                  >
                    <span>
                      <strong>{city.name}</strong>
                      {city.country ? `, ${city.country}` : ""}
                    </span>
                    <small>{city.airports}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          <span className="sky-privacy-note">
            100% private — GPS stays in your browser &amp; is never stored.
          </span>
        </div>

        <div className="sky-chip-rail" role="group" aria-label="Preset city hubs">
          {SKY_PRESET_CITIES.map((city) => (
            <button
              type="button"
              key={city.slug}
              className={`sky-chip ${selectedCity.slug === city.slug ? "is-active" : ""}`}
              onClick={() => selectCity(city, "chip")}
            >
              {city.name}
            </button>
          ))}
        </div>

        <div className="sky-main-grid">
          {/* Spotlight Card */}
          <section className="sky-card sky-spotlight" aria-live="polite">
            {spotlightFlight ? (
              <>
                <div className="sky-spotlight-top">
                  <span className="sky-tag">
                    <Plane size={12} />
                    {spotlightFlight.id === data?.closestFlight?.id
                      ? (spotlightFlight.route?.label ? "#1 Closest Verified Flight" : "#1 Closest Overhead")
                      : "Selected Aircraft"}
                  </span>
                  <span className="sky-dist-badge">
                    {spotlightFlight.distanceMi} mi away · {spotlightFlight.bearingCompass} {spotlightFlight.bearingDeg}°
                  </span>
                </div>

                <h2>{spotlightFlight.flightLabel}</h2>

                {spotlightFlight.route?.label ? (
                  <p className="sky-route-banner">
                    {spotlightFlight.route.label} <ArrowUpRight size={16} />
                  </p>
                ) : (
                  <p className="sky-route-banner is-muted">
                    {formatRouteFallback(spotlightFlight)}
                  </p>
                )}

                <div className="sky-stats-grid">
                  <div className="sky-stat-box">
                    <span>Altitude</span>
                    <strong>{formatAltitude(spotlightFlight.altitudeFt)}</strong>
                  </div>
                  <div className="sky-stat-box">
                    <span>Ground Speed</span>
                    <strong>{formatSpeed(spotlightFlight.speedMph)}</strong>
                  </div>
                  <div className="sky-stat-box">
                    <span>Aircraft</span>
                    <strong>{spotlightFlight.aircraftCode || "Live"}</strong>
                  </div>
                  <div className="sky-stat-box">
                    <span>Status</span>
                    <strong style={{ display: "inline-flex", alignItems: "center", gap: 4, textTransform: "capitalize" }}>
                      {spotlightFlight.verticalStatus === "climbing" && <TrendingUp size={14} color="#c8e64a" />}
                      {spotlightFlight.verticalStatus === "descending" && <TrendingDown size={14} color="#f59e0b" />}
                      {spotlightFlight.verticalStatus}
                    </strong>
                  </div>
                </div>

                <div className="sky-spotlight-actions">
                  <button
                    type="button"
                    className="sky-share-btn"
                    onClick={handleShareCard}
                    disabled={sharing}
                  >
                    <Share2 size={15} />
                    {sharing ? "Creating Card…" : "Share 9:16 My Sky Card"}
                  </button>
                  <span className="sky-aircraft-meta">
                    {spotlightFlight.aircraftType}
                    {spotlightFlight.registration ? ` · ${spotlightFlight.registration}` : ""}
                  </span>
                </div>

                <div className="sky-summary-strip">
                  <span><strong>{data?.totalOverhead ?? 0}</strong> planes within {radiusMi} mi</span>
                  <span><strong>{data?.commercialCount ?? 0}</strong> commercial</span>
                  <span>Airports: <strong>{selectedCity.airports}</strong></span>
                </div>
              </>
            ) : loading ? (
              <div style={{ padding: "36px 0", textAlign: "center", color: "#a9bfb1" }}>
                <Compass size={28} className="sky-spin" style={{ marginBottom: 8 }} />
                <div>Scanning live aircraft above {selectedCity.name}…</div>
              </div>
            ) : error ? (
              <div className="sky-error-box" style={{ border: "none", padding: "18px 0" }}>
                <p>{error}</p>
                <button type="button" className="sky-share-btn" onClick={() => fetchFlights()}>
                  <RefreshCw size={14} /> Retry Radar
                </button>
              </div>
            ) : (
              <div className="sky-empty-box" style={{ border: "none", padding: "18px 0" }}>
                <p>No airborne aircraft reported inside {radiusMi} mi of {selectedCity.name} right now.</p>
                <button type="button" className="sky-pill-btn is-active" onClick={() => setRadiusNm(39)}>
                  Expand to 45 mi
                </button>
              </div>
            )}
          </section>

          {/* Live Mini-Radar */}
          <MiniRadar
            flights={data?.flights || []}
            selectedId={spotlightFlight?.id}
            radiusMi={radiusMi}
            cityName={selectedCity.name}
            onSelect={handleSelectFlight}
          />
        </div>

        {/* Controls & Flight Cards */}
        <section className="sky-list-section" aria-label="Live overhead aircraft">
          <div className="sky-toolbar">
            <div className="sky-filter-tabs" role="group" aria-label="Filter flights">
              {[
                ["all", `All (${data?.totalOverhead ?? 0})`],
                ["commercial", `Commercial (${data?.commercialCount ?? 0})`],
                ["closest", "Closest"],
                ["highest", "Highest"],
              ].map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  className={`sky-pill-btn ${filter === id ? "is-active" : ""}`}
                  onClick={() => setFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="sky-refresh-tools">
              <select
                className="sky-radius-select"
                value={radiusNm}
                onChange={(e) => setRadiusNm(Number(e.target.value))}
                aria-label="Radar radius"
              >
                {RADIUS_OPTIONS.map((opt) => (
                  <option key={opt.nm} value={opt.nm}>
                    Range: {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className={`sky-pill-btn ${autoRefresh ? "is-active" : ""}`}
                onClick={() => setAutoRefresh((v) => !v)}
              >
                <Radio size={13} />
                {autoRefresh ? `Auto (${countdown}s)` : "Auto Off"}
              </button>

              <button
                type="button"
                className="sky-pill-btn"
                onClick={() => fetchFlights()}
                disabled={loading}
              >
                <RefreshCw size={13} className={loading ? "sky-spin" : ""} /> Refresh
              </button>
            </div>
          </div>

          {error && data && (
            <div className="sky-error-box" style={{ marginBottom: 12, padding: 12 }}>
              {error}
            </div>
          )}

          {visibleFlights.length > 0 ? (
            <div className="sky-flight-grid">
              {visibleFlights.map((flight) => (
                <button
                  type="button"
                  key={flight.id}
                  className={`sky-flight-card ${spotlightFlight?.id === flight.id ? "is-selected" : ""}`}
                  onClick={() => handleSelectFlight(flight)}
                >
                  <div className="sky-flight-card-head">
                    <strong>{flight.flightLabel}</strong>
                    <span>{flight.distanceMi} mi</span>
                  </div>
                  <div className={`sky-flight-route ${flight.route?.label ? "" : "is-muted"}`}>
                    {flight.route?.label || formatRouteFallback(flight)}
                  </div>
                  <div className="sky-flight-metrics">
                    <span>Alt: {formatAltitude(flight.altitudeFt)}</span>
                    <span>Spd: {formatSpeed(flight.speedMph)}</span>
                    <span>{flight.bearingCompass} {flight.bearingDeg}°</span>
                    {flight.aircraftCode && <span>{flight.aircraftCode}</span>}
                  </div>
                </button>
              ))}
            </div>
          ) : !loading && !error ? (
            <div className="sky-empty-box">
              No flights match this filter right now. Try switching to “All” or expanding the range.
            </div>
          ) : null}
        </section>
      </div>

      {toast && <div className="sky-toast" role="status">{toast}</div>}
    </div>
  );
}
