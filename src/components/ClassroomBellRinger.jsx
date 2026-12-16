import { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Check,
  Eye,
  Globe2,
  MapPin,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Share2,
  Shuffle,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import whyHereData from "../data/why-here.json";
import connectionsData from "../data/connections.json";
import worldQuizData from "../data/world-quiz.json";
import footstepsData from "../data/footsteps365.json";
import bordersData from "../data/bordersOddities.json";
import "./ClassroomBellRinger.css";

const LETTERS = ["A", "B", "C", "D"];

const WEEKLY_ROUTINE = [
  { weekday: 1, short: "Mon", topic: "whyhere", label: "Why Cities Exist" },
  { weekday: 2, short: "Tue", topic: "footsteps", label: "365 Footsteps Mystery" },
  { weekday: 3, short: "Wed", topic: "borders", label: "Borders & Oddities" },
  { weekday: 4, short: "Thu", topic: "urban", label: "How Cities Work" },
  { weekday: 5, short: "Fri", topic: "all", label: "Full Mix Challenge" },
];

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

function deterministicChoices(fig, allFigures) {
  const sameCat = allFigures.filter(
    (f) => f.slug !== fig.slug && f.category === fig.category
  );
  const pool = sameCat.length >= 6 ? sameCat : allFigures.filter((f) => f.slug !== fig.slug);
  const seed = fig.dayOfYear * 31 + fig.name.length * 7;
  const picked = [];
  let cursor = seed % pool.length;
  const used = new Set([fig.slug]);
  let attempts = 0;
  while (picked.length < 3 && attempts < pool.length * 2) {
    const cand = pool[cursor % pool.length];
    const confusable = [fig.name, ...picked].some((existing) => isConfusableName(existing, cand.name));
    if (!used.has(cand.slug) && !confusable) {
      used.add(cand.slug);
      picked.push(cand.name);
    }
    cursor += 13;
    attempts++;
  }
  const insertAt = seed % 4;
  const options = [...picked];
  options.splice(insertAt, 0, fig.name);
  return { options, correctIndex: insertAt };
}

function formatCoord(lat, lng) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(1)}°${ns}, ${Math.abs(lng).toFixed(1)}°${ew}`;
}

function buildDeck() {
  const deck = [];

  whyHereData.forEach((item) => {
    const opts = Array.isArray(item.options) ? item.options : [];
    if (!opts.length) return;
    deck.push({
      uid: `why-${item.id}`,
      topic: "whyhere",
      topicLabel: "Why Was This City Built Here?",
      location: `${item.name}, ${item.country}`,
      eyebrow: item.theme || "Urban Geography",
      standards: ["Grades 6–12", "C3 D2.Geo.7 · Site & Situation", "APHG Unit 6"],
      headline: item.title || `Why ${item.name}?`,
      question: item.question || `Why did ${item.name} grow in this exact location?`,
      clue: item.deck || "",
      options: opts,
      correctIndex: Number(item.correct) || 0,
      image: item.image ? `/images/connections/${item.image}.jpg` : "",
      steps: (item.steps || []).map((s, i) => ({
        title: typeof s === "string" ? `Geographic Factor ${i + 1}` : s.title || s.label || `Step ${i + 1}`,
        text: typeof s === "string" ? s : s.text || s.body || s.detail || "",
      })),
      takeaway: item.takeaway || "",
      discussion: `Pair-Share (1 min): If ${item.name}'s key geographic advantage disappeared today, how would the city have to adapt?`,
      exploreHref: `/explore/why-here/${item.id}/`,
    });
  });

  footstepsData.forEach((fig) => {
    const { options, correctIndex } = deterministicChoices(fig, footstepsData);
    deck.push({
      uid: `footstep-${fig.slug}`,
      topic: "footsteps",
      topicLabel: "365 Footsteps · Who Walked This Map?",
      location: `${fig.region} · ${fig.era}`,
      eyebrow: `${fig.category} · ${fig.dateLabel}`,
      standards: ["Grades 6–12", "C3 D2.Geo.5 · Historical Geography", "World History & Spatial Movement"],
      headline: `${fig.name} (${fig.lifespan}) — ${fig.tagline}`,
      question: "Who walked these 4 historic coordinates across the globe?",
      clue: `Clue 1: ${fig.clues?.[0] || fig.hook}  ·  Clue 2: ${fig.clues?.[1] || ""}`,
      options,
      correctIndex,
      image: fig.image || "",
      hideImageUntilReveal: true,
      footstepStops: fig.stops || [],
      footstepSlug: fig.slug,
      footstepName: fig.name,
      footstepHook: fig.hook || "",
      steps: (fig.stops || []).map((st) => ({
        title: `${st.place} (${st.year})`,
        text: st.story || st.role,
      })),
      takeaway: fig.geographicImpact || fig.hook || "",
      discussion: `Pair-Share (1 min): How did physical geography (oceans, climate, borders, or terrain) shape ${fig.name}'s journey across these 4 stops?`,
      exploreHref: `/explore/footsteps/${fig.slug}/`,
    });
  });


  bordersData.forEach((b) => {
    const qz = b.classroomQuiz;
    if (!qz || !Array.isArray(qz.options) || !qz.options.length) return;
    deck.push({
      uid: `border-${b.slug}`,
      topic: "borders",
      topicLabel: "Borders & Geographic Oddities",
      location: `${b.countries.join(" / ")} · ${b.region}`,
      eyebrow: `${b.category} · ${b.weirdFact}`,
      standards: ["Grades 6–12", "C3 D2.Geo.3 · Political Geography & Borders", "APHG Unit 4"],
      headline: `${b.title} — ${b.weirdFact}`,
      question: qz.question,
      clue: b.hook,
      options: qz.options,
      correctIndex: Number(qz.correctIndex) || 0,
      image: b.image || "",
      steps: (b.whyItExists || []).map((st) => ({
        title: st.title,
        text: st.text,
      })),
      takeaway: qz.takeaway || b.travelerNote,
      discussion: qz.discussion || `Pair-Share (1 min): Why do unusual borders like ${b.title} survive for centuries instead of being redrawn?`,
      exploreHref: `/explore/borders/${b.slug}/`,
    });
  });

  connectionsData.forEach((item) => {
    const opts = Array.isArray(item.options) ? item.options : [];
    if (!opts.length) return;
    const fromImg = item.from?.image ? `/images/connections/${item.from.image}.jpg` : "";
    deck.push({
      uid: `conn-${item.id}`,
      topic: "connections",
      topicLabel: "Hidden Planet Connection",
      location: [item.from?.name, item.to?.name].filter(Boolean).join(" → ") || "Earth Systems",
      eyebrow: item.category || "Earth Systems",
      standards: ["Grades 6–12", "C3 D2.Geo.4 · Human-Environment Systems", "APHG Unit 1"],
      headline: item.title || "Hidden Planet Connection",
      question: item.question || item.title,
      clue: item.teaser || "",
      options: opts,
      correctIndex: Number(item.correct) || 0,
      image: fromImg,
      steps: (item.steps || []).map((s, i) => ({
        title: typeof s === "string" ? `Link ${i + 1}` : s.title || s.label || `Step ${i + 1}`,
        text: typeof s === "string" ? s : s.text || s.body || s.detail || "",
      })),
      takeaway: item.takeaway || item.reveal || "",
      discussion: "Pair-Share (1 min): What is another example where a change in one part of the planet affects life thousands of miles away?",
      exploreHref: `/explore/connections/${item.id}/`,
    });
  });

  worldQuizData.forEach((item, idx) => {
    const opts = Array.isArray(item.choices) ? item.choices : [];
    if (!opts.length) return;
    deck.push({
      uid: `city-${idx + 1}`,
      topic: "urban",
      topicLabel: "How Cities Work",
      location: item.city || "World City",
      eyebrow: item.name || "Urban Design",
      standards: ["Grades 6–12", "C3 D2.Geo.6 · Urban Design", "APHG Unit 6"],
      headline: `${item.city}: ${item.name}`,
      question: item.question,
      clue: item.clue || "",
      options: opts,
      correctIndex: Number(item.correct) || 0,
      image: item.image || "",
      steps: [
        {
          title: "Design Logic",
          text: item.explanation || "",
        },
      ],
      takeaway: `${item.name} solves a real physical geography challenge in ${item.city}.`,
      discussion: `Pair-Share (1 min): Could a design like ${item.name} solve a real problem in your own town or city? Why or why not?`,
      exploreHref: "/?view=worldquiz",
    });
  });

  return deck;
}

export default function ClassroomBellRinger({ onHome, onFootsteps, onTeachers, onEarthTwins, onWhereInWorld }) {
  const allDeck = useMemo(() => buildDeck(), []);
  const params = new URLSearchParams(window.location.search);
  const todayWeekday = new Date().getDay();
  const defaultRoutineTopic =
    WEEKLY_ROUTINE.find((r) => r.weekday === todayWeekday)?.topic || "all";
  const initialTopic = ["all", "whyhere", "footsteps", "borders", "connections", "urban"].includes(
    params.get("topic")
  )
    ? params.get("topic")
    : defaultRoutineTopic;

  const [topic, setTopic] = useState(initialTopic);
  const filteredDeck = useMemo(
    () => (topic === "all" ? allDeck : allDeck.filter((d) => d.topic === topic)),
    [allDeck, topic]
  );

  const dayOfYear = Math.max(
    1,
    Math.min(
      365,
      Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000)
    )
  );

  const initialIdx = (() => {
    const qIdx = Number(params.get("idx"));
    if (Number.isInteger(qIdx) && qIdx >= 0 && qIdx < filteredDeck.length) return qIdx;
    if (initialTopic === "footsteps") {
      const todayPos = filteredDeck.findIndex((d) => d.uid === `footstep-${footstepsData.find((f) => f.dayOfYear === dayOfYear)?.slug}`);
      if (todayPos >= 0) return todayPos;
    }
    return dayOfYear % Math.max(1, filteredDeck.length);
  })();

  const [index, setIndex] = useState(initialIdx);
  const [revealed, setRevealed] = useState(false);
  const [votes, setVotes] = useState([0, 0, 0, 0]);
  const [durationSec, setDurationSec] = useState(300);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);
  const [sharedPrompt, setSharedPrompt] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [imgOk, setImgOk] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  const playDeskBell = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [880, 1318.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.04);
        gain.gain.setValueAtTime(0.14, now + idx * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9 + idx * 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.04);
        osc.stop(now + 1.1);
      });
    } catch {
      // ignore audio restrictions
    }
  };

  const item = filteredDeck[index % Math.max(1, filteredDeck.length)];

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          if (soundOn) playDeskBell();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, soundOn]);

  const switchItem = (nextIdx) => {
    setIndex((nextIdx + filteredDeck.length) % filteredDeck.length);
    setRevealed(false);
    setVotes([0, 0, 0, 0]);
    setImgOk(true);
  };

  const switchTopic = (nextTopic) => {
    setTopic(nextTopic);
    const nextList = nextTopic === "all" ? allDeck : allDeck.filter((d) => d.topic === nextTopic);
    if (nextTopic === "footsteps") {
      const todaySlug = footstepsData.find((f) => f.dayOfYear === dayOfYear)?.slug;
      const todayPos = nextList.findIndex((d) => d.uid === `footstep-${todaySlug}`);
      setIndex(todayPos >= 0 ? todayPos : dayOfYear % Math.max(1, nextList.length));
    } else {
      setIndex(dayOfYear % Math.max(1, nextList.length));
    }
    setRevealed(false);
    setVotes([0, 0, 0, 0]);
    setImgOk(true);
  };

  const setTimerPreset = (sec) => {
    setRunning(false);
    setDurationSec(sec);
    setSecondsLeft(sec);
  };

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        setFocusMode(false);
      }
      return;
    }
    if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen();
        return;
      } catch {
        // Fallback for Android TWA / iOS Safari
      }
    }
    setFocusMode((prev) => !prev);
  };

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const addVote = (optIdx) => {
    setVotes((prev) => prev.map((v, i) => (i === optIdx ? v + 1 : v)));
  };

  const totalVotes = votes.reduce((a, b) => a + b, 0);

  const shareWarmup = async () => {
    const shareUrl = `https://www.geonautsguide.com/?view=classroom&topic=${encodeURIComponent(topic)}&idx=${index % filteredDeck.length}`;
    const text = `5-Minute Geography Bell-Ringer (${item.location}): ${item.question}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${item.topicLabel} — Geonauts Guide`, text, url: shareUrl });
        setSharedPrompt(true);
        setTimeout(() => setSharedPrompt(false), 2400);
        return;
      } catch {
        // user canceled or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setSharedPrompt(true);
      setTimeout(() => setSharedPrompt(false), 2400);
    } catch {
      // clipboard unavailable
    }
  };

  if (!item) return null;

  const isFootstepMystery = item.topic === "footsteps";
  const showVisualPanel = isFootstepMystery || (Boolean(item.image) && imgOk);

  return (
    <div className={`cbr-shell ${focusMode || isFullscreen ? "cbr-focus-mode" : ""}`}>
      {/* Interactive Screen / Smartboard UI */}
      <div className="cbr-screen-only">
        <header className="cbr-header">
          <div className="cbr-header-inner">
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <button
                onClick={onHome}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 14px",
                  borderRadius: "10px",
                  border: "1px solid #CFC7B7",
                  background: "#FFFFFF",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                <ArrowLeft size={16} /> Geonauts Guide
              </button>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, fontSize: "16px" }}>
                <Compass size={20} color="#2D5A3D" />
                <span>5-Minute Classroom Bell-Ringer</span>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              {/* Built-in Classroom Countdown Timer */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  background: "#FFFFFF",
                  border: "1px solid #CFC7B7",
                  borderRadius: "12px",
                  padding: "6px 12px",
                }}
              >
                <Clock size={18} color={secondsLeft <= 30 ? "#B43B27" : "#2D5A3D"} />
                <span
                  style={{
                    fontVariantNumeric: "tabular-nums",
                    fontSize: "21px",
                    fontWeight: 700,
                    minWidth: "56px",
                    color: secondsLeft <= 30 ? "#B43B27" : "#1B1E1A",
                  }}
                >
                  {formatTime(secondsLeft)}
                </span>
                <button
                  onClick={() => setRunning((r) => !r)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "7px 12px",
                    borderRadius: "8px",
                    background: "#2D5A3D",
                    color: "#FFFFFF",
                    fontWeight: 600,
                    fontSize: "13px",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  {running ? <Pause size={14} /> : <Play size={14} />}
                  {running ? "Pause" : "Start"}
                </button>
                <button
                  onClick={() => setTimerPreset(durationSec)}
                  title="Reset timer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "7px 9px",
                    borderRadius: "8px",
                    background: "#EFECE3",
                    border: "1px solid #DCD5C7",
                    cursor: "pointer",
                  }}
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  onClick={() => setTimerPreset(durationSec === 300 ? 180 : durationSec === 180 ? 60 : 300)}
                  title="Cycle timer duration (1:00 / 3:00 / 5:00)"
                  className="cbr-touch-btn"
                  style={{
                    padding: "6px 9px",
                    borderRadius: "8px",
                    background: "transparent",
                    border: "1px solid #DCD5C7",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#53594F",
                    cursor: "pointer",
                  }}
                >
                  {durationSec === 300 ? "3:00" : durationSec === 180 ? "1:00" : "5:00"}
                </button>
                <button
                  onClick={() => setSoundOn((s) => !s)}
                  title={soundOn ? "Mute desk bell chime" : "Enable desk bell chime"}
                  aria-label={soundOn ? "Mute desk bell chime" : "Enable desk bell chime"}
                  className="cbr-touch-btn"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "7px 8px",
                    borderRadius: "8px",
                    background: "transparent",
                    border: "1px solid #DCD5C7",
                    color: soundOn ? "#2D5A3D" : "#7A8177",
                    cursor: "pointer",
                  }}
                >
                  {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
                </button>
              </div>

              <button
                onClick={shareWarmup}
                title="Share Bell-Ringer to Classroom, WhatsApp, or Messages"
                className="cbr-touch-btn"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 13px",
                  borderRadius: "10px",
                  border: "1px solid #2D5A3D",
                  background: "#2D5A3D",
                  color: "#FFFFFF",
                  fontWeight: 600,
                  fontSize: "13px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {sharedPrompt ? <Check size={15} /> : <Share2 size={15} />}
                {sharedPrompt ? "Shared" : "Share"}
              </button>

              <button
                onClick={() => window.print()}
                title="Print 1-page Student Warm-Up & Exit Ticket"
                className="cbr-touch-btn cbr-desktop-only"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 13px",
                  borderRadius: "10px",
                  border: "1px solid #CFC7B7",
                  background: "#FFFFFF",
                  fontWeight: 600,
                  fontSize: "13px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <Printer size={15} /> Print Exit Ticket
              </button>

              <button
                onClick={toggleFullscreen}
                title="Toggle Smartboard Projector Mode"
                className="cbr-touch-btn"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 12px",
                  borderRadius: "10px",
                  border: "1px solid #CFC7B7",
                  background: "#FFFFFF",
                  fontWeight: 600,
                  fontSize: "13px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {isFullscreen || focusMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                {isFullscreen || focusMode ? "Exit" : "Projector"}
              </button>
            </div>
          </div>
        </header>

        <main style={{ maxWidth: "1240px", margin: "0 auto", padding: "20px 20px 56px" }}>
          {/* Compact Top Action Bar (extra routine/topic controls tucked inside Settings) */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              marginBottom: showSettings ? "12px" : "18px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                aria-expanded={showSettings}
                onClick={() => setShowSettings((prev) => !prev)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  padding: "9px 14px",
                  borderRadius: "10px",
                  border: showSettings ? "1px solid #2D5A3D" : "1px solid #D3CCBE",
                  background: showSettings ? "#2D5A3D" : "#FFFFFF",
                  color: showSettings ? "#FFFFFF" : "#1B1E1A",
                  fontWeight: 600,
                  fontSize: "13.5px",
                  cursor: "pointer",
                }}
              >
                <SlidersHorizontal size={15} />
                Settings &amp; Topics
              </button>
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#53594F",
                  padding: "4px 8px",
                }}
              >
                {{
                  all: `All Mysteries (${allDeck.length})`,
                  whyhere: "Why Cities Exist",
                  footsteps: "365 Footsteps (3D)",
                  borders: "Borders & Oddities",
                  connections: "Planet Connections",
                  urban: "How Cities Work",
                }[topic] || "All Mysteries"}
              </span>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              <button
                onClick={() => switchItem(Math.floor(Math.random() * filteredDeck.length))}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 14px",
                  borderRadius: "10px",
                  border: "1px solid #D3CCBE",
                  background: "#FFFFFF",
                  fontWeight: 600,
                  fontSize: "13.5px",
                  cursor: "pointer",
                }}
              >
                <Shuffle size={15} /> Random
              </button>
              <button
                onClick={() => switchItem(index + 1)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "10px",
                  border: "1px solid #1B1E1A",
                  background: "#1B1E1A",
                  color: "#FFFFFF",
                  fontWeight: 600,
                  fontSize: "13.5px",
                  cursor: "pointer",
                }}
              >
                Next Period Mystery <ArrowRight size={15} />
              </button>
            </div>
          </div>

          {showSettings && (
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid #D9D2C4",
                borderRadius: "16px",
                padding: "16px 18px",
                marginBottom: "18px",
                display: "grid",
                gap: "14px",
              }}
            >
              {/* Mon-Fri Teacher Weekly Routine */}
              <div className="cbr-routine-bar" role="navigation" aria-label="Weekly Teacher Routine" style={{ marginBottom: 0 }}>
                <span className="cbr-routine-label">
                  <Calendar size={13} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
                  Weekly Routine:
                </span>
                {WEEKLY_ROUTINE.map((day) => (
                  <button
                    key={day.short}
                    onClick={() => switchTopic(day.topic)}
                    className={`cbr-day-btn ${topic === day.topic ? "is-active" : ""} ${
                      todayWeekday === day.weekday ? "is-today" : ""
                    }`}
                  >
                    <strong>{day.short}</strong> · {day.label}
                  </button>
                ))}
              </div>

              {/* Topic Filters */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {[
                  ["all", `All Mysteries (${allDeck.length})`],
                  ["whyhere", "Why Cities Exist"],
                  ["footsteps", "365 Footsteps (3D)"],
                  ["borders", "Borders & Oddities"],
                  ["connections", "Planet Connections"],
                  ["urban", "How Cities Work"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => switchTopic(id)}
                    style={{
                      padding: "8px 13px",
                      borderRadius: "10px",
                      border: topic === id ? "1px solid #2D5A3D" : "1px solid #D3CCBE",
                      background: topic === id ? "#2D5A3D" : "#FFFFFF",
                      color: topic === id ? "#FFFFFF" : "#3E443B",
                      fontWeight: 600,
                      fontSize: "13px",
                      cursor: "pointer",
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Extra Classroom Links */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", paddingTop: "4px", borderTop: "1px solid #EFECE3" }}>
                {onTeachers && (
                  <button type="button" onClick={onTeachers} className="cbr-day-btn">
                    Standards &amp; School Kit
                  </button>
                )}
                {onEarthTwins && (
                  <button type="button" onClick={() => onEarthTwins("")} className="cbr-day-btn cbr-twins-pill">
                    <Globe2 size={14} /> Hometown Earth Twins
                  </button>
                )}
                {onWhereInWorld && (
                  <button type="button" onClick={() => onWhereInWorld()} className="cbr-day-btn cbr-twins-pill">
                    <Eye size={14} /> Today’s Photo Mystery
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Main Smartboard Card */}
          <section
            style={{
              background: "#FFFFFF",
              border: "1px solid #D9D2C4",
              borderRadius: "22px",
              overflow: "hidden",
              boxShadow: "0 6px 28px rgba(27, 30, 26, 0.05)",
            }}
          >
            <div className={`cbr-main-grid ${showVisualPanel ? "" : "no-media"}`}>
              {/* Left Visual / Mystery Coordinates Panel */}
              {isFootstepMystery && !revealed ? (
                <div className="cbr-mystery-map-panel">
                  <div>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "7px",
                        fontSize: "12px",
                        fontWeight: 800,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "#c8e64a",
                        marginBottom: "10px",
                      }}
                    >
                      <Globe2 size={15} /> Mystery Trail Coordinates · {item.eyebrow}
                    </div>
                    <h2
                      style={{
                        fontFamily: "'Georgia', serif",
                        fontSize: "24px",
                        margin: "0 0 16px",
                        color: "#ffffff",
                        lineHeight: 1.25,
                      }}
                    >
                      Trace the 4 stops to identify this historical figure:
                    </h2>
                    <ol className="cbr-stop-list">
                      {item.footstepStops.map((st) => (
                        <li key={st.order} className="cbr-stop-row">
                          <span className="cbr-stop-num">{st.order}</span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: "15.5px", color: "#ffffff" }}>
                              {st.place}{" "}
                              <span style={{ color: "#c8e64a", fontWeight: 600 }}>({st.year})</span>
                            </div>
                            <div style={{ fontSize: "12.5px", color: "rgba(244,247,242,0.78)", marginTop: "2px" }}>
                              <MapPin size={11} style={{ verticalAlign: "-1px", marginRight: "4px" }} />
                              {formatCoord(st.lat, st.lng)} · {st.role}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div style={{ fontSize: "13px", color: "rgba(244,247,242,0.75)", borderTop: "1px solid rgba(255,255,255,0.14)", paddingTop: "12px" }}>
                    Portrait &amp; 3D Globe Trail unlock when you click <strong>Reveal Answer</strong>.
                  </div>
                </div>
              ) : (
                item.image &&
                imgOk && (
                  <div style={{ position: "relative", minHeight: "360px", background: "#1B1E1A" }}>
                    <img
                      src={item.image}
                      alt={item.footstepName || item.location}
                      onError={() => setImgOk(false)}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        left: "18px",
                        bottom: "18px",
                        background: "rgba(20, 24, 20, 0.84)",
                        color: "#FFFFFF",
                        padding: "8px 14px",
                        borderRadius: "10px",
                        fontSize: "13.5px",
                        fontWeight: 700,
                        letterSpacing: "0.02em",
                      }}
                    >
                      {isFootstepMystery ? `${item.footstepName} · ${item.location}` : `${item.eyebrow} · ${item.location}`}
                    </div>
                  </div>
                )
              )}

              {/* Right Question & Voting Panel */}
              <div style={{ padding: "28px 32px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "18px" }}>
                <div>
                  <div className="cbr-standards-strip">
                    {(item.standards || []).map((std) => (
                      <span key={std} className="cbr-std-badge">
                        <BookOpen size={11} /> {std}
                      </span>
                    ))}
                  </div>

                  <div style={{ fontSize: "13px", fontWeight: 700, color: "#2D5A3D", marginBottom: "8px" }}>
                    {item.topicLabel} · {item.location} · Prompt {(index % filteredDeck.length) + 1} of {filteredDeck.length}
                  </div>
                  <h1
                    style={{
                      fontFamily: "'Georgia', serif",
                      fontSize: "clamp(1.7rem, 2.7vw, 2.45rem)",
                      lineHeight: 1.18,
                      margin: "0 0 12px",
                      color: "#1B1E1A",
                    }}
                  >
                    {item.question}
                  </h1>
                  {item.clue && (
                    <p style={{ fontSize: "16.5px", color: "#4D544A", margin: "0 0 20px", lineHeight: 1.55 }}>
                      {item.clue}
                    </p>
                  )}

                  {/* Oversized Class Voting Options */}
                  <div style={{ display: "grid", gap: "11px" }}>
                    {item.options.map((opt, idx) => {
                      const isCorrect = revealed && idx === item.correctIndex;
                      const isDimmed = revealed && idx !== item.correctIndex;
                      return (
                        <button
                          key={idx}
                          onClick={() => addVote(idx)}
                          style={{
                            textAlign: "left",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "14px",
                            padding: "15px 18px",
                            borderRadius: "14px",
                            border: isCorrect ? "2px solid #2D5A3D" : "1px solid #D9D2C4",
                            background: isCorrect ? "#E8F4EC" : "#FAF8F3",
                            opacity: isDimmed ? 0.55 : 1,
                            cursor: "pointer",
                            transition: "all 150ms ease",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                            <span
                              style={{
                                width: "34px",
                                height: "34px",
                                borderRadius: "9px",
                                background: isCorrect ? "#2D5A3D" : "#E7E1D4",
                                color: isCorrect ? "#FFFFFF" : "#1B1E1A",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 700,
                                fontSize: "15px",
                                flexShrink: 0,
                              }}
                            >
                              {isCorrect ? <CheckCircle2 size={18} /> : LETTERS[idx]}
                            </span>
                            <span style={{ fontSize: "18px", fontWeight: 600, color: "#1B1E1A", lineHeight: 1.35 }}>
                              {opt}
                            </span>
                          </div>
                          <span
                            style={{
                              fontVariantNumeric: "tabular-nums",
                              fontSize: "13px",
                              fontWeight: 700,
                              color: "#53594F",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {votes[idx] > 0 ? `${votes[idx]} vote${votes[idx] === 1 ? "" : "s"}` : "+ Tally"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", paddingTop: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13.5px", color: "#53594F" }}>
                    <Users size={16} /> Click any option to tally class votes ({totalVotes} total)
                  </span>
                  <button
                    onClick={() => setRevealed((r) => !r)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "13px 22px",
                      borderRadius: "12px",
                      background: revealed ? "#EAE5DA" : "#2D5A3D",
                      color: revealed ? "#1B1E1A" : "#FFFFFF",
                      border: "none",
                      fontWeight: 700,
                      fontSize: "15.5px",
                      cursor: "pointer",
                    }}
                  >
                    <Eye size={18} />
                    {revealed ? "Hide Answer" : "Reveal Answer & Reasoning"}
                  </button>
                </div>
              </div>
            </div>

            {/* Step 2 & 3: Revealed Geographic Reasoning + 1-Min Discussion */}
            {revealed && (
              <div style={{ borderTop: "1px solid #DCD5C7", background: "#FAF8F3", padding: "28px 34px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "8px" }}>
                  <div style={{ fontSize: "13px", fontWeight: 700, color: "#2D5A3D" }}>
                    STEP 2 · GEOGRAPHIC REASONING
                  </div>
                  {isFootstepMystery && item.footstepSlug && (
                    <button
                      onClick={() =>
                        onFootsteps
                          ? onFootsteps(item.footstepSlug)
                          : (window.location.href = `/?view=footsteps&figure=${encodeURIComponent(item.footstepSlug)}`)
                      }
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "7px",
                        padding: "9px 16px",
                        borderRadius: "10px",
                        background: "#102418",
                        color: "#c8e64a",
                        border: "none",
                        fontWeight: 700,
                        fontSize: "13.5px",
                        cursor: "pointer",
                      }}
                    >
                      <Globe2 size={16} /> Launch Interactive 3D Globe Trail →
                    </button>
                  )}
                </div>

                <h2 style={{ fontFamily: "'Georgia', serif", fontSize: "24px", margin: "0 0 10px" }}>
                  {item.headline}
                </h2>
                {item.footstepHook && (
                  <p style={{ fontSize: "16px", color: "#3d453b", margin: "0 0 16px", lineHeight: 1.5 }}>
                    {item.footstepHook}
                  </p>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px", marginBottom: "20px" }}>
                  {item.steps.map((st, i) => (
                    <div
                      key={i}
                      style={{
                        background: "#FFFFFF",
                        border: "1px solid #DCD5C7",
                        borderRadius: "14px",
                        padding: "16px 18px",
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: "15px", marginBottom: "6px", color: "#2D5A3D" }}>
                        {i + 1}. {st.title}
                      </div>
                      <div style={{ fontSize: "15px", lineHeight: 1.55, color: "#2B3029" }}>{st.text}</div>
                    </div>
                  ))}
                </div>

                {item.takeaway && (
                  <div
                    style={{
                      fontFamily: "'Georgia', serif",
                      fontStyle: "italic",
                      fontSize: "18.5px",
                      padding: "16px 20px",
                      borderRadius: "14px",
                      background: "#E8F4EC",
                      border: "1px solid #C3DACB",
                      marginBottom: "18px",
                    }}
                  >
                    Key Geographic Impact: {item.takeaway}
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    background: "#FFFFFF",
                    border: "1px solid #DCD5C7",
                    borderRadius: "14px",
                    padding: "16px 20px",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#53594F", marginBottom: "4px" }}>
                      STEP 3 · 1-MINUTE CLASS DISCUSSION
                    </div>
                    <div style={{ fontSize: "16.5px", fontWeight: 600, color: "#1B1E1A" }}>{item.discussion}</div>
                  </div>
                  <a
                    href={item.exploreHref}
                    style={{
                      fontSize: "13.5px",
                      fontWeight: 700,
                      color: "#2D5A3D",
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Read full study guide →
                  </a>
                </div>
              </div>
            )}
          </section>
        </main>
      </div>

      {/* Printable 1-Page Student Warm-Up & Exit Ticket Sheet (No Spoilers!) */}
      <article className="cbr-print-sheet" aria-hidden="true">
        <div className="cbr-print-header">
          <div>
            <div style={{ fontSize: "11px", fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>
              GEONAUTS GUIDE · 5-MINUTE GEOGRAPHY BELL-RINGER
            </div>
            <div style={{ fontSize: "18px", fontWeight: 700, marginTop: "3px" }}>
              {item.topicLabel} — {item.location}
            </div>
          </div>
          <div style={{ fontSize: "11px", textAlign: "right" }}>
            {(item.standards || []).join(" · ")}
            <br />
            geonautsguide.com/?view=classroom
          </div>
        </div>

        <div className="cbr-print-lines">
          <div className="cbr-print-line">Student Name:</div>
          <div className="cbr-print-line">Date:</div>
          <div className="cbr-print-line">Period / Class:</div>
        </div>

        <div className="cbr-print-box">
          <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", marginBottom: "6px", fontFamily: "sans-serif" }}>
            Part 1 · Bell-Ringer Mystery Question
          </div>
          <h2 style={{ fontSize: "19px", margin: "0 0 8px" }}>{item.question}</h2>
          {item.clue && <p style={{ fontSize: "13.5px", margin: "0 0 12px", lineHeight: 1.45 }}>{item.clue}</p>}

          {isFootstepMystery && item.footstepStops?.length > 0 && (
            <ol style={{ margin: "0 0 12px", paddingLeft: "20px", fontSize: "13px", lineHeight: 1.55 }}>
              {item.footstepStops.map((st) => (
                <li key={st.order}>
                  <strong>{st.place}</strong> ({st.year}) — {formatCoord(st.lat, st.lng)} · {st.role}
                </li>
              ))}
            </ol>
          )}

          <div style={{ display: "grid", gap: "7px", fontSize: "14px", fontFamily: "sans-serif" }}>
            {item.options.map((opt, idx) => (
              <div key={idx}>
                ☐ <strong>{LETTERS[idx]}.</strong> {opt}
              </div>
            ))}
          </div>
        </div>

        <div className="cbr-print-box">
          <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", marginBottom: "6px", fontFamily: "sans-serif" }}>
            Part 2 · Geographic Evidence (Why did you choose that answer?)
          </div>
          <div className="cbr-print-write-line" />
          <div className="cbr-print-write-line" />
          <div className="cbr-print-write-line" />
        </div>

        <div className="cbr-print-box">
          <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", marginBottom: "6px", fontFamily: "sans-serif" }}>
            Part 3 · Exit Ticket / Pair-Share Reflection
          </div>
          <p style={{ fontSize: "13.5px", margin: "0 0 10px", fontWeight: 600 }}>{item.discussion}</p>
          <div className="cbr-print-write-line" />
          <div className="cbr-print-write-line" />
          <div className="cbr-print-write-line" />
        </div>
      </article>
    </div>
  );
}
