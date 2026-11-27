import { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Check,
  Eye,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Users,
} from "lucide-react";
import whyHereData from "../data/why-here.json";
import connectionsData from "../data/connections.json";
import worldQuizData from "../data/world-quiz.json";

const LETTERS = ["A", "B", "C", "D"];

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

export default function ClassroomBellRinger({ onHome }) {
  const allDeck = useMemo(() => buildDeck(), []);
  const params = new URLSearchParams(window.location.search);
  const initialTopic = ["all", "whyhere", "connections", "urban"].includes(params.get("topic"))
    ? params.get("topic")
    : "all";

  const [topic, setTopic] = useState(initialTopic);
  const filteredDeck = useMemo(
    () => (topic === "all" ? allDeck : allDeck.filter((d) => d.topic === topic)),
    [allDeck, topic]
  );

  const dayOfYear = Math.floor(
    (new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000
  );
  const initialIdx = (() => {
    const qIdx = Number(params.get("idx"));
    if (Number.isInteger(qIdx) && qIdx >= 0 && qIdx < filteredDeck.length) return qIdx;
    return dayOfYear % Math.max(1, filteredDeck.length);
  })();

  const [index, setIndex] = useState(initialIdx);
  const [revealed, setRevealed] = useState(false);
  const [votes, setVotes] = useState([0, 0, 0, 0]);
  const [durationSec, setDurationSec] = useState(300);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgOk, setImgOk] = useState(true);

  const item = filteredDeck[index % Math.max(1, filteredDeck.length)];

  useEffect(() => {
    if (!running) return;
    if (secondsLeft <= 0) {
      setRunning(false);
      return;
    }
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [running, secondsLeft]);

  const switchItem = (nextIdx) => {
    setIndex((nextIdx + filteredDeck.length) % filteredDeck.length);
    setRevealed(false);
    setVotes([0, 0, 0, 0]);
    setImgOk(true);
  };

  const switchTopic = (nextTopic) => {
    setTopic(nextTopic);
    const nextList = nextTopic === "all" ? allDeck : allDeck.filter((d) => d.topic === nextTopic);
    setIndex(dayOfYear % Math.max(1, nextList.length));
    setRevealed(false);
    setVotes([0, 0, 0, 0]);
    setImgOk(true);
  };

  const setTimerPreset = (sec) => {
    setRunning(false);
    setDurationSec(sec);
    setSecondsLeft(sec);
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

  const copyLessonLink = async () => {
    const shareUrl = `https://www.geonautsguide.com/?view=classroom&topic=${encodeURIComponent(topic)}&idx=${index % filteredDeck.length}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  if (!item) return null;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#F5F2EA",
        color: "#1B1E1A",
        fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
      }}
    >
      {/* Top Projector Bar */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "rgba(245, 242, 234, 0.96)",
          backdropFilter: "blur(8px)",
          borderBottom: "1px solid #DCD5C7",
        }}
      >
        <div
          style={{
            maxWidth: "1280px",
            margin: "0 auto",
            padding: "12px 20px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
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
                fontSize: "22px",
                fontWeight: 700,
                minWidth: "60px",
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
              onClick={() => setTimerPreset(durationSec === 300 ? 180 : 300)}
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
              {durationSec === 300 ? "Switch 3:00" : "Switch 5:00"}
            </button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: "1220px", margin: "0 auto", padding: "24px 20px 56px" }}>
        {/* Topic Filter & Mystery Controls */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {[
              ["all", `All Mysteries (${allDeck.length})`],
              ["whyhere", "Why Cities Exist"],
              ["connections", "Planet Connections"],
              ["urban", "How Cities Work"],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => switchTopic(id)}
                style={{
                  padding: "9px 14px",
                  borderRadius: "10px",
                  border: topic === id ? "1px solid #2D5A3D" : "1px solid #D3CCBE",
                  background: topic === id ? "#2D5A3D" : "#FFFFFF",
                  color: topic === id ? "#FFFFFF" : "#3E443B",
                  fontWeight: 600,
                  fontSize: "13.5px",
                  cursor: "pointer",
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button
              onClick={copyLessonLink}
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
              {copied ? <Check size={15} color="#2D5A3D" /> : <Copy size={15} />}
              {copied ? "Lesson link copied!" : "Share lesson link"}
            </button>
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
          <div
            style={{
              display: "grid",
              gridTemplateColumns: item.image && imgOk ? "minmax(0, 1.05fr) minmax(0, 1.25fr)" : "1fr",
            }}
          >
            {item.image && imgOk && (
              <div style={{ background: "#E8E3D8", minHeight: "360px", position: "relative" }}>
                <img
                  src={item.image}
                  alt={item.location}
                  onError={() => setImgOk(false)}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", maxHeight: "560px" }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: "16px",
                    bottom: "16px",
                    background: "rgba(27, 30, 26, 0.84)",
                    color: "#FFFFFF",
                    padding: "8px 14px",
                    borderRadius: "10px",
                    fontSize: "14px",
                    fontWeight: 600,
                  }}
                >
                  {item.location}
                </div>
              </div>
            )}

            <div style={{ padding: "32px 34px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "20px" }}>
              <div>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "#2D5A3D", marginBottom: "8px" }}>
                  {item.topicLabel} · {item.location} · Prompt {(index % filteredDeck.length) + 1} of {filteredDeck.length}
                </div>
                <h1
                  style={{
                    fontFamily: "'Georgia', serif",
                    fontSize: "clamp(1.75rem, 2.8vw, 2.55rem)",
                    lineHeight: 1.18,
                    margin: "0 0 12px",
                    color: "#1B1E1A",
                  }}
                >
                  {item.question}
                </h1>
                {item.clue && (
                  <p style={{ fontSize: "17px", color: "#53594F", margin: "0 0 22px", lineHeight: 1.55 }}>
                    {item.clue}
                  </p>
                )}

                {/* Oversized Class Voting Options */}
                <div style={{ display: "grid", gap: "12px" }}>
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
                          padding: "16px 20px",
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
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#2D5A3D", marginBottom: "8px" }}>
                STEP 2 · GEOGRAPHIC REASONING
              </div>
              <h2 style={{ fontFamily: "'Georgia', serif", fontSize: "24px", margin: "0 0 16px" }}>
                {item.headline}
              </h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px", marginBottom: "20px" }}>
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
                    <div style={{ fontSize: "15.5px", lineHeight: 1.55, color: "#2B3029" }}>{st.text}</div>
                  </div>
                ))}
              </div>

              {item.takeaway && (
                <div
                  style={{
                    fontFamily: "'Georgia', serif",
                    fontStyle: "italic",
                    fontSize: "19px",
                    padding: "16px 20px",
                    borderRadius: "14px",
                    background: "#E8F4EC",
                    border: "1px solid #C3DACB",
                    marginBottom: "18px",
                  }}
                >
                  Key Takeaway: {item.takeaway}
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
                  Read full article →
                </a>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
