import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Compass,
  Copy,
  Download,
  Globe2,
  Image as ImageIcon,
  Layers,
  LocateFixed,
  MapPin,
  Mountain,
  Search,
  Share2,
  Shuffle,
  Sun,
} from "lucide-react";
import {
  WORLD_CITIES,
  computeEarthTwins,
  formatCoordPair,
  formatLat,
  inferContinent,
} from "../data/earthTwinsData";
import { trackUmami } from "../utils/analytics";
import "./HometownEarthTwins.css";

const QUICK_PICKS = [
  "New York City",
  "Seattle",
  "Chicago",
  "Madrid",
  "Tokyo",
  "Mumbai",
  "London",
  "Sydney",
];

function kmToMi(km) {
  return Math.round(km * 0.621371);
}

function projectEq(lat, lng, w = 640, h = 320) {
  const x = ((lng + 180) / 360) * w;
  const y = ((90 - lat) / 180) * h;
  return { x, y };
}

function formatHours(hrs) {
  const h = Math.floor(hrs);
  const m = Math.round((hrs - h) * 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawFittedText(ctx, text, x, y, maxWidth, baseSize, fontFamily, weight = "700") {
  let size = baseSize;
  ctx.font = `${weight} ${size}px ${fontFamily}`;
  while (size > 24 && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = `${weight} ${size}px ${fontFamily}`;
  }
  ctx.fillText(text, x, y);
}

async function buildEarthTwinsStoryCardBlob(twins) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const sans = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const serif = '"Fraunces", "Playfair Display", Georgia, serif';
  const mono = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // Background emerald atlas gradient
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.22, 60, W * 0.5, H * 0.48, H * 0.8);
  bg.addColorStop(0, "#173d2c");
  bg.addColorStop(0.5, "#0c2017");
  bg.addColorStop(1, "#06100b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle geometric grid
  ctx.strokeStyle = "rgba(200, 230, 74, 0.05)";
  ctx.lineWidth = 1;
  for (let gx = 90; gx < W; gx += 90) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 90; gy < H; gy += 90) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Outer fine frame
  drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 42);
  ctx.strokeStyle = "rgba(200, 230, 74, 0.22)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top brand pill
  drawRoundedRect(ctx, 84, 86, 444, 58, 29);
  ctx.fillStyle = "rgba(200, 230, 74, 0.14)";
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.52)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#c8e64a";
  ctx.font = `800 22px ${mono}`;
  ctx.textBaseline = "middle";
  ctx.fillText("◎  GEONAUTSGUIDE.COM", 118, 116);

  // Coordinate badge (top right)
  const coordText = formatCoordPair(twins.home.lat, twins.home.lng);
  drawRoundedRect(ctx, W - 430, 86, 346, 58, 29);
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#d9e8dd";
  ctx.font = `700 20px ${mono}`;
  ctx.textAlign = "center";
  ctx.fillText(coordText, W - 257, 116);
  ctx.textAlign = "left";

  // Kicker + City Header
  ctx.fillStyle = "#c8e64a";
  ctx.font = `800 25px ${mono}`;
  ctx.fillText("MY HOMETOWN'S EARTH TWINS", 84, 218);

  ctx.fillStyle = "#ffffff";
  drawFittedText(ctx, twins.home.name, 84, 300, W - 168, 92, serif, "700");

  ctx.fillStyle = "#c8e64a";
  ctx.font = `italic 600 44px ${serif}`;
  ctx.fillText(`${twins.home.country}  ·  ${twins.home.climate}`, 84, 376);

  // World Geometry Map Box
  const mx = 84;
  const my = 436;
  const mw = W - 168;
  const mh = 456;
  drawRoundedRect(ctx, mx, my, mw, mh, 28);
  const mapBg = ctx.createLinearGradient(mx, my, mx, my + mh);
  mapBg.addColorStop(0, "#102c20");
  mapBg.addColorStop(1, "#081611");
  ctx.fillStyle = mapBg;
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 230, 74, 0.28)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, mx, my, mw, mh, 28);
  ctx.clip();

  // Graticule inside map
  for (let i = 1; i <= 5; i++) {
    const ly = my + (mh / 6) * i;
    ctx.beginPath();
    ctx.moveTo(mx, ly);
    ctx.lineTo(mx + mw, ly);
    ctx.strokeStyle = i === 3 ? "rgba(200, 230, 74, 0.34)" : "rgba(255, 255, 255, 0.08)";
    ctx.setLineDash(i === 3 ? [8, 8] : []);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let i = 1; i <= 7; i++) {
    const lx = mx + (mw / 8) * i;
    ctx.beginPath();
    ctx.moveTo(lx, my);
    ctx.lineTo(lx, my + mh);
    ctx.strokeStyle = i === 4 ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.07)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Stylized continents (scaled from 640x320 SVG silhouettes)
  const sx = mw / 640;
  const sy = mh / 320;
  const continentPolys = [
    [[52,48],[120,38],[184,56],[205,92],[175,118],[152,135],[164,149],[142,147],[115,122],[84,96],[58,72]],
    [[174,155],[212,162],[242,188],[228,236],[202,272],[188,266],[184,218],[168,180]],
    [[294,54],[344,44],[388,58],[374,88],[338,94],[304,90]],
    [[296,102],[352,100],[392,126],[386,166],[362,226],[338,228],[322,174],[290,144]],
    [[376,46],[486,42],[566,64],[548,108],[516,136],[478,144],[444,132],[408,120],[382,94]],
    [[510,192],[566,190],[578,228],[544,242],[506,226]],
    [[598,236],[610,248],[602,262],[592,250]],
  ];
  ctx.fillStyle = "rgba(167, 214, 180, 0.19)";
  ctx.strokeStyle = "rgba(167, 214, 180, 0.36)";
  ctx.lineWidth = 1.5;
  for (const poly of continentPolys) {
    ctx.beginPath();
    poly.forEach(([px, py], idx) => {
      const x = mx + px * sx;
      const y = my + py * sy;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const mapPt = (lat, lng) => ({
    x: mx + ((lng + 180) / 360) * mw,
    y: my + ((90 - lat) / 180) * mh,
  });

  const pHome = mapPt(twins.home.lat, twins.home.lng);
  const pAnti = mapPt(twins.antipode.lat, twins.antipode.lng);
  const pOpp = mapPt(twins.oppositeTwin.lat, twins.oppositeTwin.lng);
  const latTwin = twins.sameLatTwins[0];
  const pLat = latTwin ? mapPt(latTwin.lat, latTwin.lng) : null;

  // Same-latitude line
  ctx.beginPath();
  ctx.moveTo(mx, pHome.y);
  ctx.lineTo(mx + mw, pHome.y);
  ctx.strokeStyle = "#c8e64a";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 8]);
  ctx.stroke();

  // Opposite-hemisphere line
  ctx.beginPath();
  ctx.moveTo(mx, pOpp.y);
  ctx.lineTo(mx + mw, pOpp.y);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.stroke();

  // Antipode chord
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(pHome.x, pHome.y);
  ctx.lineTo(pAnti.x, pAnti.y);
  ctx.strokeStyle = "rgba(245, 158, 11, 0.85)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const drawDot = (pt, fill, stroke, radius = 10) => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, radius + 7, 0, Math.PI * 2);
    ctx.fillStyle = `${fill}33`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  };

  if (pLat) drawDot(pLat, "#c8e64a", "#081611", 9);
  drawDot(pOpp, "#38bdf8", "#081611", 9);
  drawDot(pAnti, "#f59e0b", "#081611", 9);
  drawDot(pHome, "#ffffff", "#c8e64a", 12);

  ctx.restore();

  // Compact map legend under map
  const legendItems = [
    { color: "#ffffff", label: twins.home.name },
    { color: "#c8e64a", label: "Same Latitude" },
    { color: "#38bdf8", label: "Opposite Season" },
    { color: "#f59e0b", label: "Antipode" },
  ];
  let lxCursor = 88;
  ctx.font = `700 21px ${sans}`;
  for (const item of legendItems) {
    ctx.beginPath();
    ctx.arc(lxCursor + 8, 926, 8, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.fillStyle = "#cfe0d3";
    ctx.fillText(item.label, lxCursor + 24, 927);
    lxCursor += ctx.measureText(item.label).width + 54;
  }

  // 3 Highlight Discovery Cards
  const cards = [
    {
      kicker: "01 · SAME-LATITUDE TWIN",
      accent: "#c8e64a",
      headline: latTwin ? `${latTwin.name}, ${latTwin.country}` : "Equatorial Band",
      sub: latTwin
        ? `${formatLat(latTwin.lat)}  ·  Shares your exact sun angle & ${formatHours(twins.home.daylightHrs)} daylight`
        : "Shares your solar latitude across the globe",
    },
    {
      kicker: "02 · OPPOSITE-SEASON TWIN",
      accent: "#38bdf8",
      headline: `${twins.oppositeTwin.name}, ${twins.oppositeTwin.country}`,
      sub: `${twins.oppositeTwin.season} today (${formatHours(twins.oppositeTwin.daylightHrs)} daylight)  ·  ${twins.oppositeTwin.distKm.toLocaleString()} km away`,
    },
    {
      kicker: "03 · OPPOSITE SIDE OF EARTH (ANTIPODE)",
      accent: "#f59e0b",
      headline: twins.antipode.surface,
      sub: `${formatCoordPair(twins.antipode.lat, twins.antipode.lng)}  ·  Straight through Earth's core`,
    },
  ];

  let cy = 980;
  const cardH = 212;
  const cardGap = 24;

  for (const c of cards) {
    drawRoundedRect(ctx, 84, cy, W - 168, cardH, 28);
    ctx.fillStyle = "rgba(255, 255, 255, 0.055)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accent bar
    drawRoundedRect(ctx, 84, cy + 28, 8, cardH - 56, 4);
    ctx.fillStyle = c.accent;
    ctx.fill();

    ctx.fillStyle = c.accent;
    ctx.font = `800 22px ${mono}`;
    ctx.fillText(c.kicker, 122, cy + 54);

    ctx.fillStyle = "#ffffff";
    drawFittedText(ctx, c.headline, 122, cy + 114, W - 240, 48, serif, "700");

    ctx.fillStyle = "#c9dbd0";
    drawFittedText(ctx, c.sub, 122, cy + 168, W - 240, 26, sans, "500");

    cy += cardH + cardGap;
  }

  // Bottom CTA Banner
  ctx.textAlign = "center";
  ctx.fillStyle = "#d6e4da";
  ctx.font = `600 32px ${sans}`;
  ctx.fillText("What's YOUR hometown's hidden Earth Twin?", W / 2, 1732);

  drawRoundedRect(ctx, 190, 1770, W - 380, 82, 41);
  ctx.fillStyle = "#c8e64a";
  ctx.fill();
  ctx.fillStyle = "#091811";
  ctx.font = `800 28px ${sans}`;
  ctx.fillText("FIND YOURS FREE · GEONAUTSGUIDE.COM", W / 2, 1812);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export PNG"));
    }, "image/png");
  });
}

export default function HometownEarthTwins({
  initialCity = "",
  onHome,
  onClassroom,
  onWhyHere,
}) {
  const defaultCity = useMemo(() => {
    if (initialCity) {
      const q = initialCity.trim().toLowerCase();
      const found = WORLD_CITIES.find(
        (c) =>
          c.name.toLowerCase() === q ||
          `${c.name}, ${c.country}`.toLowerCase() === q ||
          c.name.toLowerCase().includes(q)
      );
      if (found) return found;
    }
    return WORLD_CITIES.find((c) => c.name === "New York City") || WORLD_CITIES[0];
  }, [initialCity]);

  const [selectedCity, setSelectedCity] = useState(defaultCity);
  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [sharedOk, setSharedOk] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardSaved, setCardSaved] = useState(false);

  const twins = useMemo(() => computeEarthTwins(selectedCity), [selectedCity]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return WORLD_CITIES.slice(0, 8);
    return WORLD_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.continent.toLowerCase().includes(q)
    ).slice(0, 10);
  }, [query]);

  useEffect(() => {
    trackUmami("earth_twins_viewed", { city: selectedCity.name });
  }, [selectedCity.name]);

  const selectCity = (city) => {
    setSelectedCity(city);
    setQuery("");
    setDropdownOpen(false);
    setStatusMsg("");
    try {
      const url = `/?view=twins&city=${encodeURIComponent(city.name)}`;
      window.history.replaceState({}, "", url);
    } catch {
      // ignore history restrictions
    }
  };

  const pickRandom = () => {
    const idx = Math.floor(Math.random() * WORLD_CITIES.length);
    selectCity(WORLD_CITIES[idx]);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setStatusMsg("GPS is unavailable on this browser. Type your hometown above.");
      return;
    }
    setGeoLoading(true);
    setStatusMsg("Finding your coordinates…");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        let label = "Your Current Location";
        let country = inferContinent(lat, lng);
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10`,
            { headers: { Accept: "application/json" } }
          );
          if (r.ok) {
            const data = await r.json();
            const addr = data.address || {};
            label = addr.city || addr.town || addr.village || addr.county || label;
            country = addr.country || country;
          }
        } catch {
          // Offline fallback still computes exact Earth Twins from GPS!
        }
        selectCity({
          id: `gps-${lat}-${lng}`,
          name: label,
          country,
          continent: inferContinent(lat, lng),
          lat,
          lng,
          climate: "Local GPS Coordinates",
          koppen: "",
          note: "Calculated live from your device's exact latitude and longitude.",
        });
        setGeoLoading(false);
        trackUmami("earth_twins_gps", { city: label });
      },
      () => {
        setGeoLoading(false);
        setStatusMsg("Location permission declined. Type any hometown above instead.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  const searchWorldwide = async (e) => {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    // Check offline match first
    const exact = WORLD_CITIES.find(
      (c) =>
        c.name.toLowerCase() === q.toLowerCase() ||
        `${c.name}, ${c.country}`.toLowerCase() === q.toLowerCase()
    );
    if (exact) {
      selectCity(exact);
      return;
    }
    setLookupLoading(true);
    setStatusMsg(`Searching worldwide for "${q}"…`);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`,
        { headers: { Accept: "application/json" } }
      );
      if (!res.ok) throw new Error("lookup failed");
      const rows = await res.json();
      if (!rows.length) {
        setStatusMsg(`Couldn't find "${q}". Try adding a state or country (e.g., "Cary, NC").`);
        setLookupLoading(false);
        return;
      }
      const top = rows[0];
      const lat = Number(parseFloat(top.lat).toFixed(4));
      const lng = Number(parseFloat(top.lon).toFixed(4));
      const parts = String(top.display_name || q).split(",").map((s) => s.trim());
      const cityName = parts[0] || q;
      const countryName = parts[parts.length - 1] || inferContinent(lat, lng);
      selectCity({
        id: `custom-${cityName}-${lat}`,
        name: cityName,
        country: countryName,
        continent: inferContinent(lat, lng),
        lat,
        lng,
        climate: "Custom Hometown Lookup",
        koppen: "",
        note: `Exact coordinates resolved for ${parts.slice(0, 3).join(", ")}.`,
      });
      trackUmami("earth_twins_custom_search", { city: cityName });
    } catch {
      setStatusMsg("Offline right now — pick from the 185+ built-in cities below.");
    } finally {
      setLookupLoading(false);
    }
  };

  const shareSummary = useMemo(() => {
    const latTwin = twins.sameLatTwins[0];
    const opp = twins.oppositeTwin;
    const shareUrl = `https://geonautsguide.com/?view=twins&city=${encodeURIComponent(twins.home.name)}`;
    return [
      `My Hometown's Earth Twins — ${twins.home.name}, ${twins.home.country}`,
      `Coordinates: ${formatCoordPair(twins.home.lat, twins.home.lng)}`,
      `Opposite Side of Earth (Antipode): ${twins.antipode.surface} (${formatCoordPair(twins.antipode.lat, twins.antipode.lng)})`,
      latTwin ? `Same-Latitude Twin: ${latTwin.name}, ${latTwin.country} (${formatLat(latTwin.lat)})` : "",
      `Opposite-Season Twin: ${opp.name}, ${opp.country} (${opp.season} right now!)`,
      `Nearest Tectonic Margin: ${twins.nearestTectonic.name} (${twins.nearestTectonic.distKm.toLocaleString()} km)`,
      `Find yours: ${shareUrl}`,
    ]
      .filter(Boolean)
      .join("\n");
  }, [twins]);

  const handleNativeShare = async () => {
    const shareUrl = `https://geonautsguide.com/?view=twins&city=${encodeURIComponent(twins.home.name)}`;
    trackUmami("earth_twins_shared", { city: twins.home.name });
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${twins.home.name}'s Earth Twins — Geonauts Guide`,
          text: shareSummary,
          url: shareUrl,
        });
        setSharedOk(true);
        setTimeout(() => setSharedOk(false), 2400);
        return;
      } catch {
        // user dismissed or unsupported — fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setStatusMsg("Copy not supported here — select text directly.");
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareSummary);
      setCopied(true);
      trackUmami("earth_twins_copied", { city: twins.home.name });
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setStatusMsg("Could not copy automatically.");
    }
  };

  const handleStoryCard = async () => {
    if (cardBusy) return;
    setCardBusy(true);
    try {
      const blob = await buildEarthTwinsStoryCardBlob(twins);
      const slug = twins.home.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "hometown";
      const filename = `geonauts-earth-twins-${slug}.png`;
      trackUmami("earth_twins_story_card", { city: twins.home.name });

      // On mobile (Android TWA / iOS Safari), open native image share sheet when supported
      if (typeof File !== "undefined" && navigator.canShare) {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              title: `${twins.home.name}'s Earth Twins`,
              text: `My hometown's Earth Twins — find yours free at https://www.geonautsguide.com/?view=twins&city=${encodeURIComponent(twins.home.name)}`,
              files: [file],
            });
            setCardSaved(true);
            setTimeout(() => setCardSaved(false), 2600);
            return;
          } catch {
            // user cancelled native share — fall back to direct PNG download
          }
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setCardSaved(true);
      setTimeout(() => setCardSaved(false), 2600);
    } catch {
      setStatusMsg("Could not generate Story Card on this browser.");
    } finally {
      setCardBusy(false);
    }
  };

  // Map projection coordinates
  const homePt = projectEq(twins.home.lat, twins.home.lng);
  const antiPt = projectEq(twins.antipode.lat, twins.antipode.lng);
  const latTwinPt = twins.sameLatTwins[0]
    ? projectEq(twins.sameLatTwins[0].lat, twins.sameLatTwins[0].lng)
    : null;
  const oppPt = projectEq(twins.oppositeTwin.lat, twins.oppositeTwin.lng);

  return (
    <div className="et-page">
      <header className="et-header">
        <div className="et-header-inner">
          <button type="button" className="et-back-btn" onClick={onHome}>
            <ArrowLeft size={16} />
            <span>Geonauts Guide</span>
          </button>
          <div className="et-header-title">
            <Globe2 size={19} color="#2d5a3d" />
            <span>Hometown Earth Twins</span>
          </div>
          <div className="et-header-actions">
            <button
              type="button"
              className="et-card-btn"
              onClick={handleStoryCard}
              disabled={cardBusy}
            >
              {cardSaved ? <Check size={16} /> : <ImageIcon size={16} />}
              <span>{cardBusy ? "Creating…" : cardSaved ? "Card Ready!" : "Story Card"}</span>
            </button>
            <button type="button" className="et-share-btn" onClick={handleNativeShare}>
              {sharedOk || copied ? <Check size={16} /> : <Share2 size={16} />}
              <span>{sharedOk ? "Shared" : copied ? "Copied" : "Share"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="et-main">
        {/* Top Search & Control Strip */}
        <section className="et-hero-panel" aria-labelledby="et-title">
          <div className="et-hero-copy">
            <p className="et-kicker">Personal Geography Passport · Works Offline</p>
            <h1 id="et-title">Discover your hometown’s Earth twins.</h1>
            <p className="et-subtitle">
              Enter any city on Earth to drill straight through the planet’s core to your exact
              antipode, find who shares your exact sun angle across the ocean, and see your
              opposite-season twin today.
            </p>
          </div>

          <form className="et-search-row" onSubmit={searchWorldwide}>
            <div className="et-search-box">
              <Search size={18} className="et-search-icon" />
              <input
                type="search"
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setDropdownOpen(true);
                }}
                placeholder="Type any hometown (e.g., Seattle, Austin, Kochi, London)…"
                aria-label="Search hometown or world city"
              />
              {dropdownOpen && query.trim().length > 0 && (
                <div className="et-dropdown" role="listbox">
                  {suggestions.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      className="et-dropdown-item"
                      onClick={() => selectCity(c)}
                    >
                      <span className="et-dd-name">
                        {c.name}, {c.country}
                      </span>
                      <span className="et-dd-meta">{formatLat(c.lat)}</span>
                    </button>
                  ))}
                  <button
                    type="submit"
                    className="et-dropdown-world"
                    disabled={lookupLoading}
                  >
                    <Globe2 size={15} />
                    <span>
                      {lookupLoading
                        ? "Searching global map…"
                        : `Search anywhere on Earth for "${query.trim()}"`}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="et-action-btn"
              onClick={useMyLocation}
              disabled={geoLoading}
            >
              <LocateFixed size={17} />
              <span>{geoLoading ? "Locating…" : "Use My GPS"}</span>
            </button>

            <button type="button" className="et-action-btn secondary" onClick={pickRandom}>
              <Shuffle size={17} />
              <span>Surprise Me</span>
            </button>
          </form>

          <div className="et-quick-picks" role="group" aria-label="Popular starting cities">
            {QUICK_PICKS.map((name) => {
              const match = WORLD_CITIES.find((c) => c.name === name);
              if (!match) return null;
              const isActive = selectedCity.name === match.name;
              return (
                <button
                  type="button"
                  key={name}
                  className={`et-quick-btn ${isActive ? "is-active" : ""}`}
                  onClick={() => selectCity(match)}
                >
                  {name}
                </button>
              );
            })}
          </div>

          {statusMsg && (
            <p className="et-status" role="status">
              {statusMsg}
            </p>
          )}
        </section>

        {/* Primary Visual Anchor: Passport Header + Interactive World Geometry Diagram */}
        <section className="et-passport" aria-label="Earth Twins Summary">
          <div className="et-passport-top">
            <div>
              <p className="et-passport-meta">
                <span>{twins.home.continent}</span>
                <span aria-hidden="true">·</span>
                <span>{twins.home.climate}</span>
                <span aria-hidden="true">·</span>
                <span className="et-mono">{formatCoordPair(twins.home.lat, twins.home.lng)}</span>
              </p>
              <h2 className="et-passport-city">
                {twins.home.name}, <em>{twins.home.country}</em>
              </h2>
              {twins.home.note && <p className="et-passport-note">{twins.home.note}</p>}
            </div>

            <div className="et-passport-stats">
              <div className="et-stat">
                <span className="et-stat-label">Season Today</span>
                <strong>{twins.home.season}</strong>
              </div>
              <div className="et-stat">
                <span className="et-stat-label">Daylight Today</span>
                <strong className="et-mono">{formatHours(twins.home.daylightHrs)}</strong>
              </div>
            </div>
          </div>

          {/* Custom Inline SVG Global Geometry Map */}
          <div className="et-map-wrap">
            <svg
              viewBox="0 0 640 320"
              className="et-world-svg"
              role="img"
              aria-label={`World coordinate map comparing ${twins.home.name} with its antipode and twin cities`}
            >
              <defs>
                <linearGradient id="etOcean" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0e271d" />
                  <stop offset="100%" stopColor="#081611" />
                </linearGradient>
              </defs>
              <rect width="640" height="320" rx="14" fill="url(#etOcean)" />

              {/* Graticule grid */}
              {[60, 110, 160, 210, 260].map((y) => (
                <line
                  key={`lat-${y}`}
                  x1="0"
                  y1={y}
                  x2="640"
                  y2={y}
                  stroke={y === 160 ? "rgba(200,230,74,0.34)" : "rgba(255,255,255,0.08)"}
                  strokeDasharray={y === 160 ? "5 5" : undefined}
                />
              ))}
              {[80, 160, 240, 320, 400, 480, 560].map((x) => (
                <line
                  key={`lng-${x}`}
                  x1={x}
                  y1="0"
                  x2={x}
                  y2="320"
                  stroke={x === 320 ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.07)"}
                />
              ))}

              {/* Simplified stylized continental silhouettes */}
              <g fill="rgba(167, 214, 180, 0.16)" stroke="rgba(167, 214, 180, 0.3)" strokeWidth="0.9">
                {/* North America */}
                <path d="M52,48 L120,38 L184,56 L205,92 L175,118 L152,135 L164,149 L142,147 L115,122 L84,96 L58,72 Z" />
                {/* South America */}
                <path d="M174,155 L212,162 L242,188 L228,236 L202,272 L188,266 L184,218 L168,180 Z" />
                {/* Europe */}
                <path d="M294,54 L344,44 L388,58 L374,88 L338,94 L304,90 Z" />
                {/* Africa */}
                <path d="M296,102 L352,100 L392,126 L386,166 L362,226 L338,228 L322,174 L290,144 Z" />
                {/* Asia */}
                <path d="M376,46 L486,42 L566,64 L548,108 L516,136 L478,144 L444,132 L408,120 L382,94 Z" />
                {/* Australia */}
                <path d="M510,192 L566,190 L578,228 L544,242 L506,226 Z" />
                {/* New Zealand */}
                <path d="M598,236 L610,248 L602,262 L592,250 Z" />
              </g>

              {/* Same-latitude parallel highlight */}
              <line
                x1="0"
                y1={homePt.y}
                x2="640"
                y2={homePt.y}
                stroke="#c8e64a"
                strokeWidth="1.4"
                strokeDasharray="4 4"
                opacity="0.7"
              />

              {/* Mirror opposite-hemisphere latitude line */}
              <line
                x1="0"
                y1={oppPt.y}
                x2="640"
                y2={oppPt.y}
                stroke="#7dd3fc"
                strokeWidth="1.1"
                strokeDasharray="3 5"
                opacity="0.55"
              />

              {/* Direct antipode chord */}
              <line
                x1={homePt.x}
                y1={homePt.y}
                x2={antiPt.x}
                y2={antiPt.y}
                stroke="#f59e0b"
                strokeWidth="1.6"
                strokeDasharray="6 4"
                opacity="0.85"
              />

              {/* Latitude labels */}
              <text x="10" y="155" fill="rgba(200,230,74,0.75)" fontSize="9.5" fontFamily="monospace">
                EQUATOR 0°
              </text>
              <text x="10" y={Math.max(14, homePt.y - 5)} fill="#c8e64a" fontSize="9.5" fontFamily="monospace">
                YOUR PARALLEL {formatLat(twins.home.lat)}
              </text>

              {/* Opposite-Season Twin pin */}
              <circle cx={oppPt.x} cy={oppPt.y} r="5.5" fill="#38bdf8" stroke="#081611" strokeWidth="1.8" />
              <text
                x={oppPt.x > 520 ? oppPt.x - 10 : oppPt.x + 9}
                y={oppPt.y + 4}
                textAnchor={oppPt.x > 520 ? "end" : "start"}
                fill="#bae6fd"
                fontSize="10.5"
                fontWeight="600"
              >
                {twins.oppositeTwin.name}
              </text>

              {/* Same-Latitude Twin pin */}
              {latTwinPt && (
                <>
                  <circle cx={latTwinPt.x} cy={latTwinPt.y} r="5.5" fill="#c8e64a" stroke="#081611" strokeWidth="1.8" />
                  <text
                    x={latTwinPt.x > 520 ? latTwinPt.x - 10 : latTwinPt.x + 9}
                    y={latTwinPt.y - 7}
                    textAnchor={latTwinPt.x > 520 ? "end" : "start"}
                    fill="#e2f795"
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    {twins.sameLatTwins[0].name}
                  </text>
                </>
              )}

              {/* Antipode pin */}
              <circle cx={antiPt.x} cy={antiPt.y} r="6.5" fill="#f59e0b" stroke="#081611" strokeWidth="2" />
              <text
                x={antiPt.x > 520 ? antiPt.x - 10 : antiPt.x + 10}
                y={antiPt.y + 4}
                textAnchor={antiPt.x > 520 ? "end" : "start"}
                fill="#fde68a"
                fontSize="10.5"
                fontWeight="700"
              >
                Antipode
              </text>

              {/* Hometown pin */}
              <circle cx={homePt.x} cy={homePt.y} r="8" fill="#ffffff" stroke="#c8e64a" strokeWidth="3" />
              <text
                x={homePt.x > 500 ? homePt.x - 12 : homePt.x + 12}
                y={homePt.y - 8}
                textAnchor={homePt.x > 500 ? "end" : "start"}
                fill="#ffffff"
                fontSize="11.5"
                fontWeight="700"
              >
                {twins.home.name}
              </text>
            </svg>

            <div className="et-map-legend" aria-label="Map legend">
              <span><i className="dot home" /> Hometown</span>
              <span><i className="dot anti" /> Exact Antipode (12,742 km through core)</span>
              <span><i className="dot lat" /> Same-Latitude Twin</span>
              <span><i className="dot opp" /> Opposite-Season Twin</span>
            </div>
          </div>
        </section>

        {/* 4 Computed Earth Twin Discovery Cards */}
        <section className="et-grid" aria-label="Detailed Earth Twins">
          {/* Card 1: Exact Antipode */}
          <article className="et-card">
            <div className="et-card-kicker">
              <Compass size={16} color="#b45309" />
              <span>01 · Opposite Side of Earth (Antipode)</span>
            </div>
            <h3>{twins.antipode.surface}</h3>
            <p className="et-coord-line et-mono">
              {formatCoordPair(twins.antipode.lat, twins.antipode.lng)}
            </p>
            <p className="et-card-body">
              {twins.antipode.isRareLand
                ? `Remarkably rare! Only about 4% of Earth's surface has dry land on both ends of a core drill. Drilling 12,742 km straight down from ${twins.home.name} emerges near ${twins.antipode.nearestCity.name}, ${twins.antipode.nearestCity.country}.`
                : `Like 96% of Earth's inhabited places, drilling 12,742 km straight through the planet's center from ${twins.home.name} exits into open ocean. The closest major city to your exit point is ${twins.antipode.nearestCity.name}, ${twins.antipode.nearestCity.country}.`}
            </p>
            <div className="et-card-foot">
              <span>
                Nearest city to antipode: <strong>{twins.antipode.nearestCity.name}</strong> ·{" "}
                <span className="et-mono">
                  {twins.antipode.nearestDistKm.toLocaleString()} km ({kmToMi(twins.antipode.nearestDistKm).toLocaleString()} mi)
                </span>
              </span>
              <button
                type="button"
                className="et-inline-btn"
                onClick={() => selectCity(twins.antipode.nearestCity)}
              >
                Inspect {twins.antipode.nearestCity.name} <ArrowUpRight size={14} />
              </button>
            </div>
          </article>

          {/* Card 2: Same-Latitude Twins */}
          <article className="et-card">
            <div className="et-card-kicker">
              <Globe2 size={16} color="#2d5a3d" />
              <span>02 · Same-Latitude Twins ({formatLat(twins.home.lat)})</span>
            </div>
            <h3>Cities sharing your exact sun angle</h3>
            <p className="et-card-body">
              Every day of the year, these distant cities receive nearly identical noon sunlight and
              daylight length as {twins.home.name}—yet ocean currents and mountain walls sculpt
              dramatically different climates.
            </p>
            <div className="et-twin-list">
              {twins.sameLatTwins.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  className="et-twin-row"
                  onClick={() => selectCity(t)}
                >
                  <div>
                    <strong>
                      {t.name}, {t.country}
                    </strong>
                    <div className="et-twin-sub">
                      {t.continent} · {t.climate} · {t.distKm.toLocaleString()} km away
                    </div>
                  </div>
                  <div className="et-twin-right">
                    <span className="et-mono">{formatLat(t.lat)}</span>
                    <ArrowUpRight size={15} />
                  </div>
                </button>
              ))}
            </div>
          </article>

          {/* Card 3: Opposite-Hemisphere Season Twin */}
          <article className="et-card">
            <div className="et-card-kicker">
              <Sun size={16} color="#0284c7" />
              <span>03 · Opposite-Hemisphere Climate &amp; Season Twin</span>
            </div>
            <h3>
              {twins.oppositeTwin.name}, {twins.oppositeTwin.country}
            </h3>
            <p className="et-coord-line et-mono">
              {formatCoordPair(twins.oppositeTwin.lat, twins.oppositeTwin.lng)} ·{" "}
              {twins.oppositeTwin.climate}
            </p>
            <p className="et-card-body">
              While {twins.home.name} is in <strong>{twins.home.season}</strong> with{" "}
              <span className="et-mono">{formatHours(twins.home.daylightHrs)}</span> of daylight
              today, your mirror-latitude twin in {twins.oppositeTwin.name} is experiencing{" "}
              <strong>{twins.oppositeTwin.season}</strong> with{" "}
              <span className="et-mono">{formatHours(twins.oppositeTwin.daylightHrs)}</span> of
              sunlight. {twins.oppositeTwin.note}.
            </p>
            <div className="et-card-foot">
              <span>
                Distance across the Equator:{" "}
                <strong className="et-mono">
                  {twins.oppositeTwin.distKm.toLocaleString()} km ({kmToMi(twins.oppositeTwin.distKm).toLocaleString()} mi)
                </strong>
              </span>
              <button
                type="button"
                className="et-inline-btn"
                onClick={() => selectCity(twins.oppositeTwin)}
              >
                Flip to {twins.oppositeTwin.name} <ArrowUpRight size={14} />
              </button>
            </div>
          </article>

          {/* Card 4: Deep-Time Tectonic Plate & Ancient Trade Route */}
          <article className="et-card">
            <div className="et-card-kicker">
              <Mountain size={16} color="#2d5a3d" />
              <span>04 · Deep-Time Geology &amp; Historic Corridor</span>
            </div>
            <h3>{twins.nearestTectonic.name}</h3>
            <p className="et-coord-line">
              {twins.nearestTectonic.type} ·{" "}
              <span className="et-mono">
                {twins.nearestTectonic.distKm.toLocaleString()} km ({kmToMi(twins.nearestTectonic.distKm).toLocaleString()} mi) away
              </span>
            </p>
            <p className="et-card-body">{twins.nearestTectonic.detail}</p>

            <div className="et-divider" />

            <div className="et-subblock">
              <div className="et-sub-label">
                <Layers size={14} /> Nearest Historic Trade Corridor · {twins.nearestCorridor.era}
              </div>
              <h4>{twins.nearestCorridor.name}</h4>
              <p className="et-card-body">
                {twins.nearestCorridor.detail} (~
                <span className="et-mono">
                  {twins.nearestCorridor.distKm.toLocaleString()} km
                </span>{" "}
                from {twins.home.name}.)
              </p>
            </div>
          </article>
        </section>

        {/* Share & Classroom Call-to-Action Strip */}
        <section className="et-share-strip" aria-label="Share your Earth Twins card">
          <div>
            <h3>Share {twins.home.name}’s Earth Twins</h3>
            <p>
              Send your personal antipode and latitude twin card to friends, family, or your
              geography class—links open straight to {twins.home.name}.
            </p>
          </div>
          <div className="et-share-buttons">
            <button
              type="button"
              className="et-story-cta"
              onClick={handleStoryCard}
              disabled={cardBusy}
            >
              {cardSaved ? <Check size={17} /> : <Download size={17} />}
              <span>{cardBusy ? "Building Poster…" : cardSaved ? "Story Card Saved!" : "Download Story Card (9:16)"}</span>
            </button>
            <button type="button" className="et-primary-cta" onClick={handleNativeShare}>
              {sharedOk ? <Check size={17} /> : <Share2 size={17} />}
              <span>{sharedOk ? "Shared!" : "Share Passport"}</span>
            </button>
            <button type="button" className="et-secondary-cta" onClick={handleCopy}>
              {copied ? <Check size={17} /> : <Copy size={17} />}
              <span>{copied ? "Copied text" : "Copy Summary"}</span>
            </button>
            {onClassroom && (
              <button type="button" className="et-secondary-cta" onClick={onClassroom}>
                <MapPin size={17} />
                <span>5-Min Bell-Ringer</span>
              </button>
            )}
            {onWhyHere && (
              <button type="button" className="et-secondary-cta" onClick={() => onWhyHere(twins.home.name)}>
                <span>Why Here?</span>
                <ArrowUpRight size={16} />
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
