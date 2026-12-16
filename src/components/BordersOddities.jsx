import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Globe2,
  GraduationCap,
  Headphones,
  MapPin,
  Pause,
  RotateCw,
  Search,
  Shuffle,
  Sparkles,
  Volume2,
} from "lucide-react";
import bordersData from "../data/bordersOddities.json";
import useStoryAudio from "../hooks/useStoryAudio";
import { trackUmami } from "../utils/analytics";
import "./BordersOddities.css";

const CATEGORIES = [
  "All",
  "Enclaves & Exclaves",
  "Time Zone Quirks",
  "Split Towns & Buildings",
  "Shared & Unclaimed Lands",
  "Nature vs. Borders",
  "Map & Tri-Point Marvels",
];

function formatCoord(lat, lng) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lng).toFixed(2)}°${ew}`;
}

export default function BordersOddities({ initialSlug = "", onHome, onClassroom }) {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [autoSpin, setAutoSpin] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState(null);

  const initialItem = useMemo(() => {
    if (initialSlug) {
      const found = bordersData.find((x) => x.slug === initialSlug);
      if (found) return found;
    }
    const dayOfYear = Math.floor(
      (new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000
    );
    return bordersData[dayOfYear % bordersData.length];
  }, [initialSlug]);

  const [activeSlug, setActiveSlug] = useState(initialItem?.slug || bordersData[0].slug);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bordersData.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.countries.join(" ").toLowerCase().includes(q) ||
        item.weirdFact.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const active = useMemo(
    () => bordersData.find((x) => x.slug === activeSlug) || filtered[0] || bordersData[0],
    [activeSlug, filtered]
  );

  const narrationText = useMemo(() => {
    if (!active) return "";
    const steps = (active.whyItExists || []).map((s) => `${s.title}. ${s.text}`).join(" ");
    return `${active.title}. ${active.hook} ${steps} ${active.travelerNote}`;
  }, [active]);

  const audio = useStoryAudio();

  const selectOddity = (slug) => {
    setActiveSlug(slug);
    setSelectedChoice(null);
    audio.reset();
    const url = new URL(window.location.href);
    url.searchParams.set("view", "borders");
    url.searchParams.set("oddity", slug);
    window.history.replaceState({}, "", url);
    trackUmami("border_oddity_opened", { slug });
  };

  const selectOddityRef = useRef(selectOddity);
  useEffect(() => {
    selectOddityRef.current = selectOddity;
  });

  // 3D Globe Setup
  const globeEl = useRef(null);
  const globeRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    let ro = null;

    async function initGlobe() {
      if (!globeEl.current) return;
      try {
        const testCanvas = document.createElement("canvas");
        const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
        if (!gl) {
          if (mounted) setWebglFailed(true);
          return;
        }
        const mod = await import("globe.gl");
        const Globe = mod.default;
        if (!mounted || !globeEl.current) return;

        const w = globeEl.current.clientWidth || 600;
        const h = globeEl.current.clientHeight || 480;

        const g = Globe()(globeEl.current)
          .width(w)
          .height(h)
          .globeImageUrl("/textures/earth-blue-marble.jpg")
          .bumpImageUrl("/textures/earth-topology.png")
          .backgroundImageUrl("/textures/night-sky.png")
          .atmosphereColor("#82d4a5")
          .atmosphereAltitude(0.18)
          .arcColor(() => ["#c8e64a", "#ffcf56"])
          .arcDashLength(0.45)
          .arcDashGap(0.18)
          .arcDashAnimateTime(1800)
          .arcStroke(0.75)
          .ringColor(() => (t) => `rgba(255, 207, 86, ${Math.max(0, 1 - t)})`)
          .ringMaxRadius(5.5)
          .ringPropagationSpeed(2.4)
          .ringRepeatPeriod(1100);

        try {
          const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
          g.renderer()?.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        } catch {
          // ignore
        }
        const controls = g.controls();
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.minDistance = 155;
        controls.maxDistance = 420;
        controls.autoRotate = false;
        controls.autoRotateSpeed = 0.45;

        globeRef.current = g;
        setGlobeReady(true);

        ro = new ResizeObserver(() => {
          if (!globeEl.current || !globeRef.current) return;
          globeRef.current
            .width(globeEl.current.clientWidth || 600)
            .height(globeEl.current.clientHeight || 480);
        });
        ro.observe(globeEl.current);
      } catch {
        if (mounted) setWebglFailed(true);
      }
    }

    initGlobe();
    return () => {
      mounted = false;
      setGlobeReady(false);
      if (ro) ro.disconnect();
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

  useEffect(() => {
    const g = globeRef.current;
    if (!globeReady || !g || !active) return;

    const pinItems = filtered.length ? filtered : bordersData;
    g.htmlElementsData(pinItems)
      .htmlLat((d) => d.lat)
      .htmlLng((d) => d.lng)
      .htmlAltitude((d) => (d.slug === active.slug ? 0.04 : 0.015))
      .htmlElement((d) => {
        const wrap = document.createElement("div");
        const isAct = d.slug === active.slug;
        wrap.className = `bo-pin ${isAct ? "is-active" : ""}`;
        wrap.title = `${d.title} (${d.countries.join(" / ")})`;
        wrap.innerHTML = `<div class="bo-pin-dot"></div>${
          isAct ? `<div class="bo-pin-label">${d.title.split(":")[0]}</div>` : ""
        }`;
        wrap.onclick = (e) => {
          e.stopPropagation();
          selectOddityRef.current(d.slug);
        };
        return wrap;
      });

    const rings = [{ lat: active.lat, lng: active.lng }];
    const arcs = active.arcTo
      ? [
          {
            startLat: active.lat,
            startLng: active.lng,
            endLat: active.arcTo.lat,
            endLng: active.arcTo.lng,
          },
        ]
      : [];
    g.ringsData(rings);
    g.arcsData(arcs);
    g.pointOfView({ lat: active.lat, lng: active.lng, altitude: 1.45 }, 900);
  }, [globeReady, active, filtered]);

  useEffect(() => {
    const g = globeRef.current;
    if (!globeReady || !g) return;
    g.controls().autoRotate = autoSpin;
  }, [globeReady, autoSpin]);

  const activeIdx = filtered.findIndex((x) => x.slug === active.slug);
  const goOffset = (delta) => {
    if (!filtered.length) return;
    const next = filtered[(Math.max(0, activeIdx) + delta + filtered.length) % filtered.length];
    selectOddity(next.slug);
  };

  const surpriseMe = () => {
    const pool = filtered.length > 1 ? filtered.filter((x) => x.slug !== active.slug) : bordersData;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) selectOddity(pick.slug);
  };

  const quiz = active?.classroomQuiz;

  return (
    <div className="bo-page">
      <header className="bo-topbar">
        <div className="bo-topbar-inner">
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <button className="bo-btn" onClick={onHome}>
              <ArrowLeft size={15} /> Geonauts Guide
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "16px" }}>
              <Globe2 size={19} color="#c8e64a" />
              <span>Borders &amp; Geographic Oddities</span>
              <span style={{ fontSize: "12px", color: "#c8e64a", fontWeight: 700 }}>
                ({bordersData.length} Real Map Quirks)
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <button className="bo-btn" onClick={surpriseMe}>
              <Shuffle size={15} /> Surprise Me
            </button>
            <button className="bo-btn" onClick={() => goOffset(-1)} aria-label="Previous oddity">
              <ArrowLeft size={15} />
            </button>
            <button className="bo-btn" onClick={() => goOffset(1)} aria-label="Next oddity">
              Next <ArrowRight size={15} />
            </button>
            {onClassroom && (
              <button className="bo-btn bo-btn-lime" onClick={onClassroom}>
                <GraduationCap size={16} /> Project in Classroom
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="bo-controls">
        <div className="bo-cats" role="tablist" aria-label="Oddity Categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`bo-cat-btn ${category === cat ? "is-active" : ""}`}
              onClick={() => {
                setCategory(cat);
                const match = bordersData.find((d) => cat === "All" || d.category === cat);
                if (match && cat !== "All" && active.category !== cat) {
                  selectOddity(match.slug);
                }
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        <label className="bo-search">
          <Search size={15} color="#9db1a3" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search country, border, or quirk…"
            aria-label="Search borders and geographic oddities"
          />
        </label>
      </div>

      <main className="bo-workspace">
        {/* Left: Interactive 3D Spinning Globe */}
        <section className="bo-globe-card" aria-label="Interactive 3D Earth Globe">
          <div className="bo-globe-stage">
            <div className="bo-globe-overlay-top">
              <span className="bo-globe-chip">
                <MapPin size={13} color="#c8e64a" />
                {formatCoord(active.lat, active.lng)} · {active.countries.join(" / ")}
              </span>
              <button
                className="bo-globe-chip"
                style={{ cursor: "pointer" }}
                onClick={() => setAutoSpin((s) => !s)}
              >
                <RotateCw size={13} color={autoSpin ? "#c8e64a" : "#9db1a3"} />
                {autoSpin ? "Spin: ON" : "Spin: OFF"}
              </button>
            </div>

            {webglFailed ? (
              <div
                style={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "28px",
                  textAlign: "center",
                  color: "#c8d6cc",
                }}
              >
                <Compass size={42} color="#c8e64a" style={{ marginBottom: "10px" }} />
                <strong>{active.title}</strong>
                <span>{formatCoord(active.lat, active.lng)}</span>
              </div>
            ) : (
              <>
                <div ref={globeEl} style={{ width: "100%", height: "100%" }} />
                {!globeReady && (
                  <div className="bo-globe-loading" role="status" aria-live="polite">
                    <Compass size={26} className="bo-globe-loading-icon" />
                    <span>Centering 3D Earth…</span>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="bo-globe-strip" aria-label="Quick select oddity">
            {filtered.map((item) => (
              <button
                key={item.slug}
                className={`bo-mini-pill ${item.slug === active.slug ? "is-selected" : ""}`}
                onClick={() => selectOddity(item.slug)}
              >
                {item.title.split(":")[0]}
              </button>
            ))}
          </div>
        </section>

        {/* Right: Deep Editorial Story + Audio + Traveler Tip + Mini Quiz */}
        <article className="bo-detail-card">
          <div className="bo-hero-img-wrap">
            <img src={active.image} alt={active.title} />
            <div className="bo-hero-gradient" />
            <div className="bo-hero-overlay">
              <div className="bo-weird-badge">
                <Sparkles size={13} /> {active.weirdFact}
              </div>
              <h1 style={{ fontFamily: "'Georgia', serif", fontSize: "clamp(1.55rem, 2.5vw, 2.15rem)", margin: "0 0 4px", lineHeight: 1.15 }}>
                {active.title}
              </h1>
              <div style={{ fontSize: "14px", color: "rgba(255,255,255,0.88)" }}>
                {active.subtitle}
              </div>
            </div>
          </div>

          <div className="bo-detail-body">
            <div className="bo-meta-row">
              <span>
                {active.category} · {active.countries.join(" · ")} ({active.region})
              </span>
              <button
                onClick={() => audio.toggle(narrationText)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  padding: "8px 14px",
                  borderRadius: "10px",
                  background: audio.state === "playing" ? "#191e1a" : "#2d5a3d",
                  color: "#ffffff",
                  border: "none",
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                {audio.state === "playing" ? <Pause size={14} /> : audio.state === "loading" ? <Volume2 size={14} /> : <Headphones size={14} />}
                {audio.state === "loading" ? "Loading audio…" : audio.state === "playing" ? "Pause Audio Story" : "Listen to Audio Story"}
              </button>
            </div>

            <p className="bo-hook">“{active.hook}”</p>

            <div>
              <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "0.07em", textTransform: "uppercase", color: "#2d5a3d", marginBottom: "10px" }}>
                Why Does This Border Oddity Exist?
              </div>
              <div className="bo-steps">
                {(active.whyItExists || []).map((st, idx) => (
                  <div key={idx} className="bo-step-item">
                    <span className="bo-step-num">{idx + 1}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "15px", marginBottom: "3px" }}>{st.title}</div>
                      <div style={{ fontSize: "14.5px", lineHeight: 1.55, color: "#323a33" }}>{st.text}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bo-traveler-box">
              <strong>Can You Visit? (Traveler Note):</strong> {active.travelerNote}
            </div>

            {quiz && (
              <div className="bo-quiz-box">
                <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "#2d5a3d", marginBottom: "6px" }}>
                  Quick Geography Check · Grades 6–12 &amp; Curious Minds
                </div>
                <div style={{ fontWeight: 700, fontSize: "16.5px", marginBottom: "12px", lineHeight: 1.35 }}>
                  {quiz.question}
                </div>
                <div style={{ display: "grid", gap: "8px" }}>
                  {quiz.options.map((opt, idx) => {
                    let cls = "bo-quiz-opt";
                    if (selectedChoice !== null) {
                      if (idx === quiz.correctIndex) cls += " is-right";
                      else if (idx === selectedChoice) cls += " is-wrong";
                    }
                    return (
                      <button
                        key={idx}
                        className={cls}
                        onClick={() => setSelectedChoice(idx)}
                      >
                        {String.fromCharCode(65 + idx)}. {opt}
                      </button>
                    );
                  })}
                </div>
                {selectedChoice !== null && (
                  <div style={{ marginTop: "12px", fontSize: "14px", lineHeight: 1.5, color: "#244730", background: "#eef6f0", padding: "12px 14px", borderRadius: "10px" }}>
                    <strong>Key Takeaway:</strong> {quiz.takeaway}
                  </div>
                )}
              </div>
            )}
          </div>
        </article>
      </main>
    </div>
  );
}
