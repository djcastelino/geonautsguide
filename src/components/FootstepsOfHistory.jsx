import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Compass,
  Eye,
  Globe2,
  Headphones,
  HelpCircle,
  MapPin,
  Pause,
  Play,
  RotateCw,
  Search,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import footstepsData from "../data/footsteps365.json";
import FootstepsGlobe from "./FootstepsGlobe";
import useStoryAudio from "../hooks/useStoryAudio";
import { trackUmami } from "../utils/analytics";
import "./FootstepsOfHistory.css";

const CATEGORIES = ["All", "Explorer", "Scientist", "Cartographer", "Trailblazer", "Builder", "Visionary"];
const REGIONS = ["All", "Africa", "Asia", "Europe", "Americas", "Oceania", "Global"];
const MONTHS = ["All", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getTodayDayOfYear() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now - start;
  const doy = Math.floor(diff / 86400000);
  return Math.max(1, Math.min(365, doy));
}

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function totalRouteKm(stops) {
  let sum = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    sum += haversineKm(stops[i], stops[i + 1]);
  }
  return Math.round(sum);
}

function formatCoord(lat, lng) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${ns} · ${Math.abs(lng).toFixed(2)}° ${ew}`;
}

function normalizePersonKey(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "")
    .replace(/(.)\1+/g, "$1");
}

function isConfusableName(a, b) {
  const ka = normalizePersonKey(a);
  const kb = normalizePersonKey(b);
  return !ka || !kb || ka === kb || ka.startsWith(kb) || kb.startsWith(ka);
}

function deterministicChoices(target, all) {
  const pool = all.filter((x) => x.slug !== target.slug);
  const sameCat = pool.filter((x) => x.category === target.category);
  const src = sameCat.length >= 6 ? sameCat : pool;
  const seed = target.dayOfYear * 37;
  const picks = [];
  const used = new Set([target.slug]);
  let cursor = seed % src.length;
  let attempts = 0;
  while (picks.length < 3 && attempts < src.length * 2) {
    const cand = src[cursor % src.length];
    const confusable = [target, ...picks].some((existing) => isConfusableName(existing.name, cand.name));
    if (!used.has(cand.slug) && !confusable) {
      used.add(cand.slug);
      picks.push(cand);
    }
    cursor += 19;
    attempts++;
  }
  const combined = [target, ...picks];
  // deterministic shuffle
  return combined.sort((a, b) => {
    const ha = (a.dayOfYear * 31 + target.dayOfYear * 13) % 997;
    const hb = (b.dayOfYear * 31 + target.dayOfYear * 13) % 997;
    return ha - hb;
  });
}

export default function FootstepsOfHistory({ onHome, initialFigureSlug = "" }) {
  const todayDoy = useMemo(() => getTodayDayOfYear(), []);

  const initialIdx = useMemo(() => {
    if (initialFigureSlug) {
      const found = footstepsData.findIndex((f) => f.slug === initialFigureSlug);
      if (found >= 0) return found;
    }
    const todayMatch = footstepsData.findIndex((f) => f.dayOfYear === todayDoy);
    return todayMatch >= 0 ? todayMatch : 0;
  }, [initialFigureSlug, todayDoy]);

  const [figIdx, setFigIdx] = useState(initialIdx);
  const [stopIdx, setStopIdx] = useState(0);
  const [mode, setMode] = useState("explore"); // "explore" | "mystery"
  const [autoTour, setAutoTour] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [regFilter, setRegFilter] = useState("All");
  const [monthFilter, setMonthFilter] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  // Mystery state
  const [cluesShown, setCluesShown] = useState(1);
  const [guessQuery, setGuessQuery] = useState("");
  const [wrongGuesses, setWrongGuesses] = useState([]);
  const [mysteryStatus, setMysteryStatus] = useState("playing"); // playing | won | revealed
  const [showChoices, setShowChoices] = useState(true);
  const [copiedShare, setCopiedShare] = useState(false);

  const audio = useStoryAudio();
  const figure = footstepsData[figIdx] || footstepsData[0];
  const activeStop = figure.stops[stopIdx] || figure.stops[0];
  const kmTotal = useMemo(() => totalRouteKm(figure.stops), [figure]);
  const choices = useMemo(() => deterministicChoices(figure, footstepsData), [figure]);

  // Sync URL ?view=footsteps&figure=slug cleanly
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("view", "footsteps");
    url.searchParams.set("figure", figure.slug);
    window.history.replaceState({}, "", url);
  }, [figure.slug]);

  // Reset stop, audio & mystery when figure changes
  const selectFigure = (nextIdx) => {
    const wrapped = ((nextIdx % footstepsData.length) + footstepsData.length) % footstepsData.length;
    setFigIdx(wrapped);
    setStopIdx(0);
    setAutoTour(false);
    setCluesShown(1);
    setGuessQuery("");
    setWrongGuesses([]);
    setMysteryStatus("playing");
    setCopiedShare(false);
    audio.reset();
    trackUmami("footsteps_figure_opened", { figure: footstepsData[wrapped].name });
  };

  // Auto-fly tour timer across the 4 stops
  useEffect(() => {
    if (!autoTour) return;
    const t = setInterval(() => {
      setStopIdx((prev) => {
        if (prev >= figure.stops.length - 1) {
          setAutoTour(false);
          return prev;
        }
        return prev + 1;
      });
    }, 3600);
    return () => clearInterval(t);
  }, [autoTour, figure.stops.length]);

  const narrationText = useMemo(() => {
    const stopLines = figure.stops
      .map((s) => `Stop ${s.order}, ${s.year} in ${s.place}. ${s.story}`)
      .join(" ");
    return `${figure.name}. ${figure.hook} ${stopLines} ${figure.geographicImpact}`;
  }, [figure]);

  const filteredAtlas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return footstepsData.filter((f) => {
      if (catFilter !== "All" && f.category !== catFilter) return false;
      if (regFilter !== "All" && f.region !== regFilter) return false;
      if (monthFilter > 0 && Number(f.monthDay.slice(0, 2)) !== monthFilter) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.tagline.toLowerCase().includes(q) ||
        f.dateLabel.toLowerCase().includes(q) ||
        f.stops.some((s) => s.place.toLowerCase().includes(q))
      );
    });
  }, [search, catFilter, regFilter, monthFilter]);

  const autocompleteMatches = useMemo(() => {
    const q = guessQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return footstepsData
      .filter((f) => f.name.toLowerCase().includes(q) && !wrongGuesses.includes(f.slug))
      .slice(0, 6);
  }, [guessQuery, wrongGuesses]);

  const submitGuess = (candidate) => {
    if (mysteryStatus !== "playing") return;
    if (candidate.slug === figure.slug) {
      setMysteryStatus("won");
      setGuessQuery("");
      trackUmami("footsteps_mystery_solved", { figure: figure.name, clues: cluesShown });
    } else {
      setWrongGuesses((prev) => (prev.includes(candidate.slug) ? prev : [...prev, candidate.slug]));
      setGuessQuery("");
      setCluesShown((c) => Math.min(4, c + 1));
      if (wrongGuesses.length + 1 >= 4) {
        setMysteryStatus("revealed");
      }
    }
  };

  const copyMysteryShare = async () => {
    const boxes = [1, 2, 3, 4]
      .map((n) => {
        if (mysteryStatus === "won") {
          return n < cluesShown ? "🟨" : n === cluesShown ? "🟩" : "⬜";
        }
        return "🟥";
      })
      .join("");
    const line =
      mysteryStatus === "won"
        ? `Solved in ${cluesShown}/4 clues`
        : `Revealed after 4 clues`;
    const text =
      `🧭 Geonauts Footsteps Mystery · Day #${figure.dayOfYear} (${figure.dateLabel})\n` +
      `🗺️ ${line} · ${kmTotal.toLocaleString()} km trail\n` +
      `${boxes}\n` +
      `Can you guess who walked this 3D globe?\n` +
      `https://www.geonautsguide.com/?view=footsteps&figure=${figure.slug}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2600);
    } catch {}
  };

  const copyDirectLink = async () => {
    const link = `https://www.geonautsguide.com/?view=footsteps&figure=${figure.slug}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2400);
    } catch {}
  };

  const isMysteryHidden = mode === "mystery" && mysteryStatus === "playing";

  return (
    <div className="fsh-shell">
      <header className="fsh-topbar">
        <div className="fsh-top-left">
          <button className="fsh-back-btn" onClick={onHome}>
            <ArrowLeft size={16} /> Geonauts Guide
          </button>
          <span className="fsh-brand-tag">
            <Globe2 size={15} /> 365 FOOTSTEPS OF HISTORY · 3D GLOBE
          </span>
        </div>

        <div className="fsh-mode-tabs" role="tablist" aria-label="View mode">
          <button
            role="tab"
            aria-selected={mode === "explore"}
            className={mode === "explore" ? "is-active" : ""}
            onClick={() => setMode("explore")}
          >
            <Compass size={15} /> Explore 3D Trail
          </button>
          <button
            role="tab"
            aria-selected={mode === "mystery"}
            className={mode === "mystery" ? "is-active" : ""}
            onClick={() => {
              setMode("mystery");
              audio.reset();
            }}
          >
            <HelpCircle size={15} /> Who Walked This Map?
          </button>
        </div>

        <div className="fsh-top-right">
          <button className="fsh-atlas-btn" onClick={() => setDrawerOpen(true)}>
            <Calendar size={15} /> Browse All 365
          </button>
        </div>
      </header>

      <main className="fsh-workspace">
        {/* LEFT STAGE: INTERACTIVE 3D EARTH GLOBE */}
        <section className="fsh-globe-stage" aria-label="Interactive 3D Earth Globe">
          <FootstepsGlobe
            stops={figure.stops}
            activeIdx={stopIdx}
            onSelectStop={(i) => {
              setAutoTour(false);
              setStopIdx(i);
            }}
            mysteryMode={isMysteryHidden}
            autoSpin={autoSpin}
          />

          <div className="fsh-globe-hud-top">
            <span className="fsh-coord-pill">
              <MapPin size={13} /> {formatCoord(activeStop.lat, activeStop.lng)}
            </span>
            <span className="fsh-dist-pill">
              {kmTotal.toLocaleString()} km · {figure.stops.length} stops
            </span>
          </div>

          <div className="fsh-globe-hud-bottom">
            <div className="fsh-stop-readout">
              <span className="fsh-stop-badge">
                STOP {activeStop.order} / {figure.stops.length} · {activeStop.year}
              </span>
              <strong>{activeStop.place}</strong>
              {!isMysteryHidden && <p>{activeStop.story}</p>}
            </div>

            <div className="fsh-globe-controls">
              <button
                className="fsh-ctrl-btn"
                onClick={() => {
                  setAutoTour(false);
                  setStopIdx((s) => Math.max(0, s - 1));
                }}
                disabled={stopIdx === 0}
                title="Previous stop"
              >
                <ArrowLeft size={15} />
              </button>
              <button
                className={`fsh-ctrl-btn fsh-ctrl-tour ${autoTour ? "is-active" : ""}`}
                onClick={() => {
                  if (!autoTour && stopIdx === figure.stops.length - 1) setStopIdx(0);
                  setAutoTour((v) => !v);
                }}
              >
                {autoTour ? <Pause size={14} /> : <Play size={14} />}
                {autoTour ? "Pause Fly-Through" : "Fly All 4 Stops"}
              </button>
              <button
                className="fsh-ctrl-btn"
                onClick={() => {
                  setAutoTour(false);
                  setStopIdx((s) => Math.min(figure.stops.length - 1, s + 1));
                }}
                disabled={stopIdx === figure.stops.length - 1}
                title="Next stop"
              >
                <ArrowRight size={15} />
              </button>
              <button
                className={`fsh-ctrl-btn ${autoSpin ? "is-active" : ""}`}
                onClick={() => setAutoSpin((v) => !v)}
                title="Toggle gentle globe spin"
              >
                <RotateCw size={14} />
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT PANEL: STORY OR MYSTERY GAME */}
        <aside className="fsh-panel">
          <div className="fsh-day-bar">
            <button onClick={() => selectFigure(figIdx - 1)} aria-label="Previous day">
              <ArrowLeft size={14} /> Prev
            </button>
            <div className="fsh-day-center">
              <span>{figure.dateLabel} · Day {figure.dayOfYear} of 365</span>
              {figure.dayOfYear !== todayDoy && (
                <button
                  className="fsh-today-link"
                  onClick={() => {
                    const tIdx = footstepsData.findIndex((f) => f.dayOfYear === todayDoy);
                    if (tIdx >= 0) selectFigure(tIdx);
                  }}
                >
                  Jump to Today
                </button>
              )}
            </div>
            <button onClick={() => selectFigure(figIdx + 1)} aria-label="Next day">
              Next <ArrowRight size={14} />
            </button>
          </div>

          {mode === "explore" ? (
            <div className="fsh-story-content">
              <div className="fsh-portrait-wrap">
                <img
                  src={figure.image}
                  alt={`${figure.name} — historical portrait`}
                  className="fsh-portrait"
                  loading="eager"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
                <div className="fsh-portrait-overlay">
                  <span className="fsh-tag">{figure.category}</span>
                  <span className="fsh-tag fsh-tag-soft">{figure.region}</span>
                </div>
              </div>

              <div className="fsh-heading">
                <p className="fsh-meta">{figure.era} · {figure.lifespan}</p>
                <h1>{figure.name}</h1>
                <p className="fsh-tagline">{figure.tagline}</p>
              </div>

              <blockquote className="fsh-hook">“{figure.hook}”</blockquote>

              <div className="fsh-actions-row">
                <button
                  className={`fsh-audio-btn ${audio.state === "playing" ? "is-playing" : ""}`}
                  onClick={() => audio.toggle(narrationText)}
                  disabled={audio.state === "loading"}
                >
                  {audio.state === "playing" ? <Pause size={15} /> : <Headphones size={15} />}
                  {audio.state === "loading"
                    ? "Loading Audio Guide…"
                    : audio.state === "playing"
                    ? "Pause Audio Narration"
                    : audio.state === "paused"
                    ? "Resume Narration"
                    : "Listen to 4-Stop Audio Story"}
                </button>
                <button className="fsh-share-mini" onClick={copyDirectLink} title="Copy link to this figure">
                  {copiedLink ? <Check size={15} /> : <Share2 size={15} />}
                  {copiedLink ? "Copied" : "Share"}
                </button>
              </div>
              {audio.error && <p className="fsh-audio-err">{audio.error}</p>}

              <div className="fsh-timeline">
                <h2>Geographic Footsteps (Click to Fly Globe)</h2>
                {figure.stops.map((st, idx) => (
                  <button
                    key={st.order}
                    className={`fsh-stop-card ${idx === stopIdx ? "is-active" : ""}`}
                    onClick={() => {
                      setAutoTour(false);
                      setStopIdx(idx);
                    }}
                  >
                    <span className="fsh-stop-num">{st.order}</span>
                    <div className="fsh-stop-body">
                      <div className="fsh-stop-top">
                        <strong>{st.place}</strong>
                        <span className="fsh-stop-year">{st.year} · {st.role}</span>
                      </div>
                      <p>{st.story}</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="fsh-impact-box">
                <span><Sparkles size={14} /> WHY GEOGRAPHY MATTERED</span>
                <p>{figure.geographicImpact}</p>
              </div>
            </div>
          ) : (
            <div className="fsh-mystery-content">
              <div className="fsh-mystery-head">
                <span className="fsh-tag">DAILY 3D MAP MYSTERY</span>
                <h1>Who Walked This Map?</h1>
                <p>
                  Spin the 3D globe and click the 4 dated pins ({figure.stops.map((s) => s.year).join(" → ")}).
                  Use up to 4 clues to identify this historical figure.
                </p>
              </div>

              <div className="fsh-clues-list">
                {figure.clues.slice(0, cluesShown).map((clue, i) => (
                  <div className="fsh-clue-card" key={i}>
                    <span>CLUE {i + 1}</span>
                    <p>{clue}</p>
                  </div>
                ))}
                {mysteryStatus === "playing" && cluesShown < 4 && (
                  <button
                    className="fsh-reveal-clue-btn"
                    onClick={() => setCluesShown((c) => Math.min(4, c + 1))}
                  >
                    <Eye size={14} /> Reveal Clue {cluesShown + 1} of 4
                  </button>
                )}
              </div>

              {mysteryStatus === "playing" ? (
                <div className="fsh-guess-zone">
                  <div className="fsh-guess-mode-bar">
                    <span>Choose or search your answer:</span>
                    <button onClick={() => setShowChoices((v) => !v)}>
                      {showChoices ? "Switch to Type-to-Search" : "Show 4 Choices"}
                    </button>
                  </div>

                  {showChoices ? (
                    <div className="fsh-choices-grid">
                      {choices.map((cand) => {
                        const isWrong = wrongGuesses.includes(cand.slug);
                        return (
                          <button
                            key={cand.slug}
                            className={`fsh-choice-btn ${isWrong ? "is-wrong" : ""}`}
                            disabled={isWrong}
                            onClick={() => submitGuess(cand)}
                          >
                            <strong>{cand.name}</strong>
                            <span>{cand.era} · {cand.lifespan}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="fsh-search-guess">
                      <label className="fsh-input-wrap">
                        <Search size={15} />
                        <input
                          type="text"
                          value={guessQuery}
                          onChange={(e) => setGuessQuery(e.target.value)}
                          placeholder="Type a historical figure's name…"
                        />
                      </label>
                      {autocompleteMatches.length > 0 && (
                        <div className="fsh-ac-list">
                          {autocompleteMatches.map((cand) => (
                            <button key={cand.slug} onClick={() => submitGuess(cand)}>
                              <strong>{cand.name}</strong>
                              <span>{cand.category} · {cand.lifespan}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {wrongGuesses.length > 0 && (
                    <p className="fsh-wrong-note">
                      Not quite ({wrongGuesses.length}/4 tries used) — another clue has been unlocked!
                    </p>
                  )}

                  <button
                    className="fsh-giveup-btn"
                    onClick={() => setMysteryStatus("revealed")}
                  >
                    Give up & reveal answer
                  </button>
                </div>
              ) : (
                <div className={`fsh-result-card ${mysteryStatus === "won" ? "is-won" : ""}`}>
                  <div className="fsh-result-banner">
                    {mysteryStatus === "won"
                      ? `Expedition Solved in ${cluesShown}/4 Clues!`
                      : `Trail Revealed — ${figure.name}`}
                  </div>
                  <div className="fsh-result-figure">
                    <img
                      src={figure.image}
                      alt={figure.name}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                    <div>
                      <h3>{figure.name}</h3>
                      <span>{figure.era} · {figure.lifespan}</span>
                      <p>{figure.tagline}</p>
                    </div>
                  </div>
                  <div className="fsh-result-actions">
                    <button className="fsh-share-grid-btn" onClick={copyMysteryShare}>
                      {copiedShare ? <Check size={15} /> : <Share2 size={15} />}
                      {copiedShare ? "Score Grid Copied!" : "Copy Spoiler-Free Share Grid"}
                    </button>
                    <button className="fsh-open-story-btn" onClick={() => setMode("explore")}>
                      Read Full 4-Stop Story <ArrowRight size={14} />
                    </button>
                    <button className="fsh-next-mystery-btn" onClick={() => selectFigure(figIdx + 1)}>
                      Try Next Day’s Map →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </main>

      {/* 365 CALENDAR & ATLAS DRAWER */}
      {drawerOpen && (
        <div className="fsh-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <div className="fsh-drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Browse all 365 historical figures">
            <div className="fsh-drawer-head">
              <div>
                <h2>365 Footsteps Calendar & Atlas</h2>
                <p>Showing {filteredAtlas.length} of {footstepsData.length} historical figures across all continents</p>
              </div>
              <button className="fsh-drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Close atlas">
                <X size={20} />
              </button>
            </div>

            <div className="fsh-drawer-filters">
              <label className="fsh-input-wrap">
                <Search size={15} />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by person, city, country, or date (e.g. Darwin, Timbuktu, May 29)…"
                />
              </label>

              <div className="fsh-filter-row">
                {CATEGORIES.map((c) => (
                  <button key={c} className={catFilter === c ? "is-active" : ""} onClick={() => setCatFilter(c)}>
                    {c}
                  </button>
                ))}
              </div>

              <div className="fsh-filter-row">
                {REGIONS.map((r) => (
                  <button key={r} className={regFilter === r ? "is-active" : ""} onClick={() => setRegFilter(r)}>
                    {r}
                  </button>
                ))}
              </div>

              <div className="fsh-filter-row fsh-months-row">
                {MONTHS.map((m, idx) => (
                  <button key={m} className={monthFilter === idx ? "is-active" : ""} onClick={() => setMonthFilter(idx)}>
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="fsh-atlas-grid">
              {filteredAtlas.map((f) => {
                const realIdx = footstepsData.findIndex((x) => x.slug === f.slug);
                return (
                  <button
                    key={f.slug}
                    className={`fsh-atlas-card ${f.slug === figure.slug ? "is-current" : ""}`}
                    onClick={() => {
                      selectFigure(realIdx);
                      setDrawerOpen(false);
                    }}
                  >
                    <div className="fsh-atlas-thumb">
                      <img
                        src={f.image}
                        alt={f.name}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                      <span className="fsh-atlas-date">{f.dateLabel}</span>
                    </div>
                    <div className="fsh-atlas-meta">
                      <span>{f.category} · {f.region}</span>
                      <strong>{f.name}</strong>
                      <p>{f.tagline}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
