import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Compass,
  Copy,
  Globe2,
  GraduationCap,
  Headphones,
  MapPin,
  Sparkles,
} from "lucide-react";
import footstepsData from "../data/footsteps365.json";
import bordersData from "../data/bordersOddities.json";
import landmarksJson from "../data/landmarks.json";
import whyHereData from "../data/why-here.json";
import "./OnThisDayGeo.css";

function getTodayDoy() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  return Math.max(1, Math.min(365, Math.floor((now - start) / 86400000)));
}

export default function OnThisDayGeo({
  onHome,
  onFootsteps,
  onBorders,
  onClassroom,
  onLandmarkSelect,
  onWhyHere,
}) {
  const todayDoy = useMemo(() => getTodayDoy(), []);
  const [doy, setDoy] = useState(todayDoy);
  const [copied, setCopied] = useState(false);

  const landmarks = landmarksJson.landmarks || [];

  const figure = useMemo(
    () => footstepsData.find((f) => f.dayOfYear === doy) || footstepsData[(doy - 1) % footstepsData.length],
    [doy]
  );

  const oddity = useMemo(
    () => bordersData[(doy - 1) % bordersData.length],
    [doy]
  );

  const landmark = useMemo(
    () => landmarks[(doy - 1) % landmarks.length],
    [doy, landmarks]
  );

  const cityOrigin = useMemo(
    () => whyHereData[(doy - 1) % whyHereData.length],
    [doy]
  );

  const stepDay = (delta) => {
    setDoy((prev) => ((prev - 1 + delta + 365) % 365) + 1);
  };

  const copyDispatch = async () => {
    const text = [
      `On This Day in Geography — ${figure.dateLabel} (GeonautsGuide.com)`,
      ``,
      `1) 365 Footsteps Trailblazer: ${figure.name} (${figure.lifespan})`,
      `   "${figure.hook}"`,
      `   Stops: ${figure.stops.map((s) => s.place).join(" → ")}`,
      `   3D Globe: https://www.geonautsguide.com/?view=footsteps&figure=${figure.slug}`,
      ``,
      `2) Border & Map Oddity: ${oddity.title} — ${oddity.weirdFact}`,
      `   ${oddity.hook}`,
      `   3D Globe: https://www.geonautsguide.com/?view=borders&oddity=${oddity.slug}`,
      ``,
      `3) 5-Minute Classroom Bell-Ringer (Zero Login): https://www.geonautsguide.com/?view=classroom`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="otd-page">
      <header className="otd-header">
        <div className="otd-header-inner">
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <button className="otd-btn" onClick={onHome}>
              <ArrowLeft size={15} /> Geonauts Guide
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "16px" }}>
              <Calendar size={18} color="#2d5a3d" />
              <span>On This Day in Geography</span>
            </div>
          </div>

          <div className="otd-date-controls">
            <button className="otd-btn" onClick={() => stepDay(-1)}>
              <ArrowLeft size={14} /> Prev Day
            </button>
            <button
              className="otd-btn"
              onClick={() => setDoy(todayDoy)}
              style={doy === todayDoy ? { background: "#e8f4ec", borderColor: "#2d5a3d", color: "#1d452c" } : undefined}
            >
              Today ({footstepsData.find((f) => f.dayOfYear === todayDoy)?.dateLabel || "Today"})
            </button>
            <button className="otd-btn" onClick={() => stepDay(1)}>
              Next Day <ArrowRight size={14} />
            </button>
            <button className="otd-btn otd-btn-dark" onClick={copyDispatch}>
              {copied ? <Check size={14} color="#c8e64a" /> : <Copy size={14} />}
              {copied ? "Dispatch copied!" : "Copy Daily Brief"}
            </button>
          </div>
        </div>
      </header>

      <main className="otd-main">
        <section className="otd-hero">
          <div>
            <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "0.09em", textTransform: "uppercase", color: "#c8e64a", marginBottom: "8px" }}>
              DAILY GEOGRAPHY DISPATCH · DAY {doy} OF 365 · {figure.dateLabel.toUpperCase()}
            </div>
            <h1 style={{ fontFamily: "'Georgia', serif", fontSize: "clamp(1.85rem, 3.2vw, 2.75rem)", margin: "0 0 8px", lineHeight: 1.12 }}>
              {figure.dateLabel} Across Planet Earth
            </h1>
            <p style={{ margin: 0, fontSize: "16px", color: "rgba(245,247,242,0.85)", maxWidth: "680px", lineHeight: 1.5 }}>
              One historical trailblazer on a 3D Earth, one real-world border oddity, one city origin story, and a ready-to-project 5-minute classroom warm-up—fresh every calendar day.
            </p>
          </div>
          <button className="otd-btn otd-btn-lime" onClick={onClassroom} style={{ padding: "12px 18px", fontSize: "14.5px" }}>
            <GraduationCap size={17} /> Launch Today’s 5-Min Bell-Ringer
          </button>
        </section>

        <div className="otd-grid">
          {/* Card 1: Today's Footstep of History */}
          <article className="otd-card">
            <div className="otd-card-media">
              <img src={figure.image} alt={figure.name} />
              <span className="otd-card-tag">365 Footsteps · {figure.category}</span>
            </div>
            <div className="otd-card-body">
              <div>
                <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#525b51", marginBottom: "4px" }}>
                  {figure.dateLabel} · {figure.lifespan} · {figure.region}
                </div>
                <h2>{figure.name}</h2>
                <p style={{ margin: "0 0 12px", fontSize: "15px", lineHeight: 1.55, color: "#323a33" }}>
                  “{figure.hook}”
                </p>
                <div className="otd-stops-inline">
                  <MapPin size={13} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
                  {figure.stops.map((s) => s.place.split(",")[0]).join("  →  ")}
                </div>
              </div>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button className="otd-btn otd-btn-dark" onClick={() => onFootsteps?.(figure.slug)}>
                  <Globe2 size={15} color="#c8e64a" /> Explore 3D Globe Trail
                </button>
                <a className="otd-btn" href={`/explore/footsteps/${figure.slug}/`} style={{ textDecoration: "none" }}>
                  Read Study Page →
                </a>
              </div>
            </div>
          </article>

          {/* Card 2: Today's Border & Geographic Oddity */}
          <article className="otd-card">
            <div className="otd-card-media">
              <img src={oddity.image} alt={oddity.title} />
              <span className="otd-card-tag">Border Oddity · {oddity.category}</span>
            </div>
            <div className="otd-card-body">
              <div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12.5px", fontWeight: 800, color: "#2d5a3d", marginBottom: "5px" }}>
                  <Sparkles size={13} /> {oddity.weirdFact}
                </div>
                <h2>{oddity.title}</h2>
                <p style={{ margin: "0 0 12px", fontSize: "15px", lineHeight: 1.55, color: "#323a33" }}>
                  {oddity.hook}
                </p>
                <div style={{ fontSize: "13.5px", color: "#445045", background: "#f5f2ea", padding: "10px 12px", borderRadius: "10px" }}>
                  <strong>Can you visit?</strong> {oddity.travelerNote}
                </div>
              </div>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button className="otd-btn otd-btn-dark" onClick={() => onBorders?.(oddity.slug)}>
                  <Globe2 size={15} color="#c8e64a" /> Spin 3D Border Globe
                </button>
                <a className="otd-btn" href={`/explore/borders/${oddity.slug}/`} style={{ textDecoration: "none" }}>
                  Read Full Story →
                </a>
              </div>
            </div>
          </article>

          {/* Card 3: Why Was This City Built Here? */}
          {cityOrigin && (
            <article className="otd-card">
              <div className="otd-card-body">
                <div>
                  <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "#2d5a3d", marginBottom: "6px" }}>
                    WHY CITIES EXIST · {cityOrigin.country}
                  </div>
                  <h2>Why Was {cityOrigin.name} Built Here?</h2>
                  <p style={{ margin: "0 0 12px", fontSize: "15px", lineHeight: 1.55, color: "#323a33" }}>
                    {cityOrigin.deck}
                  </p>
                </div>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button className="otd-btn otd-btn-dark" onClick={() => onWhyHere?.(cityOrigin.id)}>
                    <Compass size={15} color="#c8e64a" /> Uncover Geographic Logic
                  </button>
                  <a className="otd-btn" href={`/explore/why-here/${cityOrigin.id}/`} style={{ textDecoration: "none" }}>
                    Read Guide →
                  </a>
                </div>
              </div>
            </article>
          )}

          {/* Card 4: Today's Landmark Audio Guide */}
          {landmark && (
            <article className="otd-card">
              <div className="otd-card-body">
                <div>
                  <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "#2d5a3d", marginBottom: "6px" }}>
                    AUDIO LANDMARK GUIDE · {landmark.country}
                  </div>
                  <h2>{landmark.name}</h2>
                  <p style={{ margin: "0 0 12px", fontSize: "15px", lineHeight: 1.55, color: "#323a33" }}>
                    {landmark.description}
                  </p>
                </div>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button className="otd-btn otd-btn-dark" onClick={() => onLandmarkSelect?.(landmark)}>
                    <Headphones size={15} color="#c8e64a" /> Listen to Audio Story
                  </button>
                </div>
              </div>
            </article>
          )}
        </div>

        <section className="otd-classroom-strip">
          <div>
            <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "#2d5a3d", marginBottom: "4px" }}>
              FOR GEOGRAPHY &amp; SOCIAL STUDIES TEACHERS
            </div>
            <div style={{ fontFamily: "'Georgia', serif", fontSize: "21px", fontWeight: 700, marginBottom: "4px" }}>
              Project {figure.dateLabel}’s Mystery on Your Smartboard in 1 Click
            </div>
            <div style={{ fontSize: "14.5px", color: "#4d554c" }}>
              700+ zero-login bell-ringers · C3 &amp; AP Human Geography standards · Printable 1-page student exit tickets.
            </div>
          </div>
          <button className="otd-btn otd-btn-dark" onClick={onClassroom} style={{ padding: "12px 18px" }}>
            <GraduationCap size={17} color="#c8e64a" /> Open Classroom Bell-Ringer →
          </button>
        </section>
      </main>
    </div>
  );
}
