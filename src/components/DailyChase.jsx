import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  Compass,
  Eye,
  Globe2,
  MapPin,
  Plane,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  UserCheck,
} from "lucide-react";
import {
  CORRECT_FLIGHT_COST,
  INTEL_COST,
  START_HOURS,
  TOTAL_HOPS,
  WRONG_FLIGHT_COST,
  compassBearing,
  computeChaseStreaks,
  generateChaseCase,
  getTodayDoy,
  haversineKm,
  readChaseProgress,
  saveChaseProgress,
} from "../data/dailyChaseEngine";
import { trackUmami } from "../utils/analytics";
import "./DailyChase.css";

function ChaseGlobe({ chaseCase, currentCity, flightLog, status }) {
  const containerRef = useRef(null);
  const globeRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const pointsData = useMemo(() => {
    const pts = [
      {
        lat: chaseCase.origin.lat,
        lng: chaseCase.origin.lng,
        color: "#38bdf8",
        label: `Heist Origin: ${chaseCase.origin.name}, ${chaseCase.origin.country}`,
        size: 0.45,
      },
    ];
    const seen = new Set([chaseCase.origin.id]);

    for (const leg of flightLog) {
      if (seen.has(leg.to.id)) continue;
      seen.add(leg.to.id);
      pts.push({
        lat: leg.to.lat,
        lng: leg.to.lng,
        color: leg.correct ? "#c8e64a" : "#f59e0b",
        label: `${leg.correct ? "Confirmed Stop" : "False Lead"}: ${leg.to.name}, ${leg.to.country}`,
        size: leg.correct ? 0.56 : 0.36,
      });
    }

    if (status === "lost" && !seen.has(chaseCase.finalHideout.id)) {
      pts.push({
        lat: chaseCase.finalHideout.lat,
        lng: chaseCase.finalHideout.lng,
        color: "#ef4444",
        label: `Hideout Escaped: ${chaseCase.finalHideout.name}, ${chaseCase.finalHideout.country}`,
        size: 0.65,
      });
    }

    return pts;
  }, [chaseCase, flightLog, status]);

  const arcsData = useMemo(() => {
    return flightLog.map((leg) => ({
      startLat: leg.from.lat,
      startLng: leg.from.lng,
      endLat: leg.to.lat,
      endLng: leg.to.lng,
      color: leg.correct ? ["#38bdf8", "#c8e64a"] : ["#f59e0b", "#ef4444"],
    }));
  }, [flightLog]);

  const ringsData = useMemo(() => {
    if (!currentCity) return [];
    return [
      {
        lat: currentCity.lat,
        lng: currentCity.lng,
        maxR: 6.5,
        propagationSpeed: 2.3,
        repeatPeriod: 1100,
      },
    ];
  }, [currentCity]);

  const initialLatLngRef = useRef({ lat: currentCity.lat, lng: currentCity.lng });

  useEffect(() => {
    if (!containerRef.current || webglFailed) return;
    let cancelled = false;
    let instance = null;
    let ro = null;

    import("globe.gl")
      .then((mod) => {
        if (cancelled || !containerRef.current) return;
        const Globe = mod.default;
        const width = containerRef.current.clientWidth || 420;
        const height = 340;

        instance = Globe()(containerRef.current)
          .width(width)
          .height(height)
          .globeImageUrl("/textures/earth-blue-marble.jpg")
          .bumpImageUrl("/textures/earth-topology.png")
          .backgroundColor("rgba(6,14,11,1)")
          .showAtmosphere(true)
          .atmosphereColor("#4fa87c")
          .atmosphereAltitude(0.14)
          .pointAltitude("size")
          .pointRadius(0.68)
          .pointColor("color")
          .pointLabel("label")
          .ringColor(() => "#c8e64a")
          .ringMaxRadius("maxR")
          .ringPropagationSpeed("propagationSpeed")
          .ringRepeatPeriod("repeatPeriod")
          .arcColor("color")
          .arcStroke(0.55)
          .arcDashLength(0.45)
          .arcDashGap(0.18)
          .arcDashAnimateTime(1350);

        const controls = instance.controls();
        controls.autoRotate = false;
        controls.enablePan = false;
        controls.minDistance = 128;
        controls.maxDistance = 420;

        instance.pointOfView(
          {
            lat: initialLatLngRef.current.lat,
            lng: initialLatLngRef.current.lng,
            altitude: 1.95,
          },
          0
        );
        globeRef.current = instance;

        if (typeof ResizeObserver !== "undefined" && containerRef.current) {
          ro = new ResizeObserver((entries) => {
            const w = entries[0]?.contentRect?.width;
            if (w && globeRef.current) globeRef.current.width(w);
          });
          ro.observe(containerRef.current);
        }
      })
      .catch(() => {
        if (!cancelled) setWebglFailed(true);
      });

    return () => {
      cancelled = true;
      ro?.disconnect();
      if (instance && typeof instance._destructor === "function") {
        instance._destructor();
      }
      globeRef.current = null;
    };
  }, [webglFailed]);

  useEffect(() => {
    if (!globeRef.current) return;
    globeRef.current.pointsData(pointsData).arcsData(arcsData).ringsData(ringsData);
  }, [pointsData, arcsData, ringsData]);

  useEffect(() => {
    if (!globeRef.current || !currentCity) return;
    globeRef.current.pointOfView({ lat: currentCity.lat, lng: currentCity.lng, altitude: 1.95 }, 900);
  }, [currentCity]);

  if (webglFailed) {
    return (
      <div className="dc-globe-box">
        <svg viewBox="-180 -90 360 180" className="dc-globe-canvas" style={{ background: "#06110d" }}>
          <rect x="-180" y="-90" width="360" height="180" fill="#071510" />
          <line x1="-180" y1="0" x2="180" y2="0" stroke="rgba(200,230,74,0.2)" strokeDasharray="3 3" />
          <line x1="0" y1="-90" x2="0" y2="90" stroke="rgba(255,255,255,0.12)" />
          {arcsData.map((a, idx) => (
            <line
              key={idx}
              x1={a.startLng}
              y1={-a.startLat}
              x2={a.endLng}
              y2={-a.endLat}
              stroke={a.color[1]}
              strokeWidth="1.6"
              strokeDasharray="3 2"
            />
          ))}
          {pointsData.map((pt, idx) => (
            <circle key={idx} cx={pt.lng} cy={-pt.lat} r="3.4" fill={pt.color} />
          ))}
        </svg>
        <div className="dc-globe-bar">
          <span>
            <MapPin size={14} /> Current Headquarters: <strong>{currentCity.name}, {currentCity.country}</strong>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="dc-globe-box">
      <div ref={containerRef} className="dc-globe-canvas" />
      <div className="dc-globe-bar">
        <span>
          <MapPin size={14} /> Current Location: <strong>{currentCity.name}, {currentCity.country}</strong>
        </span>
        <button
          type="button"
          className="dc-recenter-btn"
          onClick={() =>
            globeRef.current?.pointOfView({ lat: currentCity.lat, lng: currentCity.lng, altitude: 1.9 }, 700)
          }
        >
          <Compass size={13} /> Focus Pin
        </button>
      </div>
    </div>
  );
}

function loadInitialDailyState(caseNumber) {
  const saved = readChaseProgress()[String(caseNumber)];
  if (saved) {
    return {
      hopIdx: Math.min(TOTAL_HOPS - 1, Number(saved.hopIdx) || 0),
      hoursLeft: Number.isFinite(saved.hoursLeft) ? saved.hoursLeft : START_HOURS,
      flightLog: Array.isArray(saved.flightLog) ? saved.flightLog : [],
      eliminatedIds: Array.isArray(saved.eliminatedIds) ? saved.eliminatedIds : [],
      intelByHop: saved.intelByHop && typeof saved.intelByHop === "object" ? saved.intelByHop : {},
      status: saved.status || "playing",
    };
  }
  return {
    hopIdx: 0,
    hoursLeft: START_HOURS,
    flightLog: [],
    eliminatedIds: [],
    intelByHop: {},
    status: "playing",
  };
}

export default function DailyChase({ onNavigate }) {
  const todayDoy = useMemo(() => getTodayDoy(), []);
  const [activeDay] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    const d = Number(p.get("day"));
    return Number.isFinite(d) && d >= 1 && d <= getTodayDoy() ? Math.round(d) : getTodayDoy();
  });
  const [challengeTarget] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    const raw = p.get("beat");
    if (raw === null || raw === "") return null;
    const hrs = Number(raw);
    if (!Number.isFinite(hrs) || hrs < 0 || hrs > START_HOURS) return null;
    const dayRaw = Number(p.get("day"));
    const day = Number.isFinite(dayRaw) && dayRaw >= 1 && dayRaw <= getTodayDoy() ? Math.round(dayRaw) : null;
    return { beatHours: Math.round(hrs), day };
  });

  const [practiceSeed, setPracticeSeed] = useState(null);
  const chaseCase = useMemo(
    () => generateChaseCase({ dayOfYear: activeDay, practiceSeed }),
    [activeDay, practiceSeed]
  );

  const initialState = useMemo(() => loadInitialDailyState(activeDay), [activeDay]);
  const [hopIdx, setHopIdx] = useState(initialState.hopIdx);
  const [hoursLeft, setHoursLeft] = useState(initialState.hoursLeft);
  const [flightLog, setFlightLog] = useState(initialState.flightLog);
  const [eliminatedIds, setEliminatedIds] = useState(initialState.eliminatedIds);
  const [intelByHop, setIntelByHop] = useState(initialState.intelByHop);
  const [status, setStatus] = useState(initialState.status); // playing | won | lost
  const [feedback, setFeedback] = useState(null);
  const [copied, setCopied] = useState(false);
  const [challenged, setChallenged] = useState(false);

  useEffect(() => {
    trackUmami("daily_chase_opened", { caseNumber: chaseCase.caseNumber, practice: chaseCase.isPractice });
  }, [chaseCase.caseNumber, chaseCase.isPractice]);

  const currentHop = chaseCase.hops[Math.min(hopIdx, chaseCase.hops.length - 1)];
  const currentCity = status === "won" ? chaseCase.finalHideout : currentHop.fromCity;
  const intelUnlocked = Boolean(intelByHop[hopIdx]);

  const persistDaily = (nextState) => {
    if (chaseCase.isPractice) return;
    const all = readChaseProgress();
    all[String(chaseCase.caseNumber)] = {
      ...nextState,
      won: nextState.status === "won",
      updatedAt: new Date().toISOString(),
    };
    saveChaseProgress(all);
  };

  const handleUnlockIntel = () => {
    if (status !== "playing" || intelUnlocked || hoursLeft <= INTEL_COST) return;
    const nextHours = hoursLeft - INTEL_COST;
    const nextIntel = { ...intelByHop, [hopIdx]: true };
    setHoursLeft(nextHours);
    setIntelByHop(nextIntel);
    setFeedback({
      type: "intel",
      text: `Decoded satellite intercept (-${INTEL_COST}h). Country & coordinates unlocked below.`,
    });
    persistDaily({ hopIdx, hoursLeft: nextHours, flightLog, eliminatedIds, intelByHop: nextIntel, status });
  };

  const handleChooseFlight = (option) => {
    if (status !== "playing" || eliminatedIds.includes(option.id)) return;

    if (option.isTarget) {
      const nextHours = Math.max(0, hoursLeft - CORRECT_FLIGHT_COST);
      const leg = {
        hopNumber: currentHop.hopNumber,
        from: currentHop.fromCity,
        to: option,
        correct: true,
        distanceKm: currentHop.distanceKm,
        bearing: currentHop.bearing,
        costHours: CORRECT_FLIGHT_COST,
      };
      const nextLog = [...flightLog, leg];
      const isFinalCatch = hopIdx >= TOTAL_HOPS - 1;
      const nextStatus = isFinalCatch ? "won" : nextHours <= 0 ? "lost" : "playing";
      const nextHop = isFinalCatch ? hopIdx : Math.min(TOTAL_HOPS - 1, hopIdx + 1);

      setFlightLog(nextLog);
      setHoursLeft(nextHours);
      setEliminatedIds([]);
      setHopIdx(nextHop);
      setStatus(nextStatus);
      setFeedback(
        isFinalCatch
          ? {
              type: "win",
              text: `Touchdown in ${option.name}! ${chaseCase.suspect.codename} apprehended with ${chaseCase.relic} intact.`,
            }
          : nextStatus === "lost"
            ? {
                type: "loss",
                text: `Touchdown in ${option.name}, but the 48h pursuit clock hit 00h before the final warrant cleared!`,
              }
            : {
                type: "hit",
                text: `Hot trail! Witnesses spotted ${chaseCase.suspect.codename} boarding a new departure from ${option.name}.`,
              }
      );

      persistDaily({
        hopIdx: nextHop,
        hoursLeft: nextHours,
        flightLog: nextLog,
        eliminatedIds: [],
        intelByHop,
        status: nextStatus,
      });

      if (nextStatus === "won" || nextStatus === "lost") {
        trackUmami("daily_chase_completed", {
          caseNumber: chaseCase.caseNumber,
          won: nextStatus === "won",
          hoursLeft: nextHours,
          flights: nextLog.length,
          practice: chaseCase.isPractice,
        });
      }
    } else {
      const nextHours = Math.max(0, hoursLeft - WRONG_FLIGHT_COST);
      const kmToTarget = haversineKm(option.lat, option.lng, currentHop.targetCity.lat, currentHop.targetCity.lng);
      const dirToTarget = compassBearing(option.lat, option.lng, currentHop.targetCity.lat, currentHop.targetCity.lng);
      const leg = {
        hopNumber: currentHop.hopNumber,
        from: currentHop.fromCity,
        to: option,
        correct: false,
        distanceKm: currentHop.distanceKm,
        bearing: dirToTarget,
        costHours: WRONG_FLIGHT_COST,
      };
      const nextLog = [...flightLog, leg];
      const nextEliminated = [...eliminatedIds, option.id];
      const nextStatus = nextHours <= 0 ? "lost" : "playing";

      setFlightLog(nextLog);
      setHoursLeft(nextHours);
      setEliminatedIds(nextEliminated);
      setStatus(nextStatus);
      setFeedback({
        type: nextStatus === "lost" ? "loss" : "miss",
        text:
          nextStatus === "lost"
            ? `Dead end in ${option.name} (-${WRONG_FLIGHT_COST}h) — time ran out! Suspect slipped away to ${chaseCase.finalHideout.name}.`
            : `False lead in ${option.name} (-${WRONG_FLIGHT_COST}h)! Local air control says their real destination is ${kmToTarget.toLocaleString()} km ${dirToTarget}.`,
      });

      persistDaily({
        hopIdx,
        hoursLeft: nextHours,
        flightLog: nextLog,
        eliminatedIds: nextEliminated,
        intelByHop,
        status: nextStatus,
      });

      if (nextStatus === "lost") {
        trackUmami("daily_chase_completed", {
          caseNumber: chaseCase.caseNumber,
          won: false,
          hoursLeft: 0,
          flights: nextLog.length,
          practice: chaseCase.isPractice,
        });
      }
    }
  };

  const streakStats = useMemo(
    () => computeChaseStreaks(todayDoy, !chaseCase.isPractice && status === "won"),
    [todayDoy, chaseCase.isPractice, status]
  );

  const shareData = useMemo(() => {
    const emojiTrack = flightLog.map((l) => (l.correct ? "🟩" : "🟥")).join("");
    const won = status === "won";
    const challengeUrl = `https://www.geonautsguide.com/?view=chase&day=${chaseCase.caseNumber}${won ? `&beat=${hoursLeft}` : ""}`;
    const streakText = !chaseCase.isPractice && streakStats.current > 0 ? ` · 🔥 ${streakStats.current}-day streak` : "";
    const statusLine = won
      ? `Caught in ${flightLog.length} flights · ⏱️ ${hoursLeft}h left`
      : `Suspect escaped (${flightLog.filter((l) => l.correct).length}/${TOTAL_HOPS} stops)`;

    const shareText = [
      `🕵️ Geonauts Daily Chase #${chaseCase.caseNumber} (${chaseCase.dateLabel})`,
      `✈️ ${emojiTrack || "⬜⬜⬜"}${streakText}`,
      `${statusLine}`,
      `Can you catch ${chaseCase.suspect.codename} faster? ${challengeUrl}`,
    ].join("\n");

    const challengeText = won
      ? `🕵️ I caught ${chaseCase.suspect.codename} on Daily Chase #${chaseCase.caseNumber} with ${hoursLeft}h left on the clock! Think you can beat my time? ✈️\n${challengeUrl}`
      : `✈️ Daily Chase #${chaseCase.caseNumber} got away from me — think you can track them across the 3D globe? 🌍\n${challengeUrl}`;

    return { emojiTrack, challengeUrl, shareText, challengeText };
  }, [flightLog, status, chaseCase, hoursLeft, streakStats]);

  const activeChallenge = useMemo(() => {
    if (!challengeTarget || chaseCase.isPractice) return null;
    if (challengeTarget.day && challengeTarget.day !== chaseCase.caseNumber) return null;
    return challengeTarget;
  }, [challengeTarget, chaseCase.isPractice, chaseCase.caseNumber]);

  const challengeVerdict = useMemo(() => {
    if (!activeChallenge || status === "playing") return null;
    const friendHrs = activeChallenge.beatHours;
    if (status === "lost") {
      return {
        state: "lost",
        text: `Your friend closed the case with ${friendHrs}h left — try again tomorrow!`,
      };
    }
    if (hoursLeft > friendHrs) {
      return {
        state: "beat",
        text: `You beat your friend! ${hoursLeft}h left vs their ${friendHrs}h left.`,
      };
    }
    if (hoursLeft === friendHrs) {
      return {
        state: "tie",
        text: `Dead heat! Both investigators closed the case with ${hoursLeft}h remaining.`,
      };
    }
    return {
      state: "lost",
      text: `Caught the suspect, though your friend was faster (${friendHrs}h vs your ${hoursLeft}h left).`,
    };
  }, [activeChallenge, status, hoursLeft]);

  const shareFlightLog = async () => {
    trackUmami("daily_chase_shared", { caseNumber: chaseCase.caseNumber, won: status === "won", hoursLeft });
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Geonauts Daily Chase #${chaseCase.caseNumber}`,
          text: shareData.shareText,
        });
        setCopied(true);
        setTimeout(() => setCopied(false), 2600);
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard?.writeText(shareData.shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    } catch {
      // ignore
    }
  };

  const challengeFriend = async () => {
    trackUmami("daily_chase_challenged", { caseNumber: chaseCase.caseNumber, won: status === "won", hoursLeft });
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Beat My Time · Daily Chase #${chaseCase.caseNumber}`,
          text: shareData.challengeText,
          url: shareData.challengeUrl,
        });
        setChallenged(true);
        setTimeout(() => setChallenged(false), 2600);
        return;
      } catch {
        // fallback
      }
    }
    try {
      await navigator.clipboard?.writeText(shareData.challengeText);
      setChallenged(true);
      setTimeout(() => setChallenged(false), 2600);
    } catch {
      // ignore
    }
  };

  const launchPracticeCase = () => {
    setHopIdx(0);
    setHoursLeft(START_HOURS);
    setFlightLog([]);
    setEliminatedIds([]);
    setIntelByHop({});
    setStatus("playing");
    setFeedback(null);
    setCopied(false);
    setChallenged(false);
    setPracticeSeed(Math.floor(Date.now() % 100000000));
  };

  const returnToDailyCase = () => {
    const rest = loadInitialDailyState(activeDay);
    setHopIdx(rest.hopIdx);
    setHoursLeft(rest.hoursLeft);
    setFlightLog(rest.flightLog);
    setEliminatedIds(rest.eliminatedIds);
    setIntelByHop(rest.intelByHop);
    setStatus(rest.status);
    setFeedback(null);
    setCopied(false);
    setChallenged(false);
    setPracticeSeed(null);
  };

  return (
    <div className="dc-shell">
      <div className="dc-main">
        <div className="dc-hero-bar">
          <div>
            <p className="dc-kicker">
              <Plane size={14} />
              THE DAILY CHASE · {chaseCase.isPractice ? "PRACTICE DISPATCH" : `CASE #${chaseCase.caseNumber} · ${chaseCase.dateLabel.toUpperCase()}`}
              {!chaseCase.isPractice && streakStats.current > 0 ? ` · 🔥 ${streakStats.current} STREAK` : ""}
            </p>
            <h1 className="dc-title">
              Track the trail across a <em>3D Earth.</em>
            </h1>
          </div>

          <div className="dc-hud-pills">
            <div className={`dc-clock-pill ${hoursLeft <= 14 ? "is-urgent" : ""}`}>
              <Clock size={16} />
              <span>{hoursLeft}h / {START_HOURS}h left</span>
            </div>
            <div className="dc-hop-pill">
              Stop {Math.min(TOTAL_HOPS, hopIdx + (status === "won" ? 0 : 1))} of {TOTAL_HOPS}
            </div>
            {chaseCase.isPractice && (
              <button type="button" className="dc-practice-toggle" onClick={returnToDailyCase}>
                Back to Daily #{activeDay}
              </button>
            )}
          </div>
        </div>

        {activeChallenge && (
          <div className={`dc-challenge-banner ${challengeVerdict ? `is-${challengeVerdict.state}` : ""}`} role="status">
            <Trophy size={18} />
            <div>
              <strong>
                {challengeVerdict
                  ? challengeVerdict.text
                  : `Friend Challenge: Your friend caught ${chaseCase.suspect.codename} with ${activeChallenge.beatHours}h left on the clock.`}
              </strong>
              <span>
                {challengeVerdict
                  ? "Share your Flight Log back to settle the score!"
                  : "Can you solve all 3 hops with more time remaining?"}
              </span>
            </div>
          </div>
        )}

        <div className="dc-grid">
          <div className="dc-left-col">
            <ChaseGlobe
              chaseCase={chaseCase}
              currentCity={currentCity}
              flightLog={flightLog}
              status={status}
            />

            <div className="dc-brief-card">
              <div className="dc-brief-head">
                <ShieldAlert size={16} color="#f59e0b" />
                <span>INTERPOL DISPATCH · STOLEN RELIC</span>
              </div>
              <p>
                <strong>{chaseCase.relic}</strong> vanished from{" "}
                <strong>{chaseCase.origin.name}, {chaseCase.origin.country}</strong>. Track{" "}
                <strong>{chaseCase.suspect.codename}</strong> ({chaseCase.suspect.alias}) across 3
                international flights before your 48-hour warrant expires.
              </p>
              <span className="dc-suspect-trait">MO: {chaseCase.suspect.trait}</span>
            </div>

            {flightLog.length > 0 && (
              <div className="dc-log-card">
                <div className="dc-log-title">FLIGHT RADAR LOG</div>
                {flightLog.map((leg, i) => (
                  <div className={`dc-log-row ${leg.correct ? "is-hit" : "is-miss"}`} key={i}>
                    <span>
                      {leg.correct ? "✅" : "❌"} {leg.from.name} → {leg.to.name}
                    </span>
                    <strong>-{leg.costHours}h</strong>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="dc-right-col">
            {feedback && (
              <div className={`dc-feedback is-${feedback.type}`} role="status">
                {feedback.type === "miss" || feedback.type === "loss" ? (
                  <AlertTriangle size={17} />
                ) : (
                  <Sparkles size={17} />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {status === "playing" ? (
              <>
                <div className="dc-panel-head">
                  <div>
                    <span className="dc-hop-eyebrow">
                      LEG {currentHop.hopNumber} OF {TOTAL_HOPS} · DEPARTING {currentHop.fromCity.name.toUpperCase()}
                    </span>
                    <h2>Where did the suspect fly next?</h2>
                  </div>
                  <button
                    type="button"
                    className="dc-intel-btn"
                    onClick={handleUnlockIntel}
                    disabled={intelUnlocked || hoursLeft <= INTEL_COST}
                    title="Spend 4 hours on the clock to reveal exact coordinates and country"
                  >
                    <Eye size={15} />
                    {intelUnlocked ? "Intel Decoded" : `Unlock Intel (-${INTEL_COST}h)`}
                  </button>
                </div>

                <div className="dc-clues-stack">
                  {currentHop.clues.map((clue, idx) => (
                    <div className="dc-clue-card" key={idx}>
                      <div className="dc-clue-meta">
                        <UserCheck size={14} />
                        <strong>{clue.role}</strong>
                        <span>{clue.tag}</span>
                      </div>
                      <p>{clue.text}</p>
                    </div>
                  ))}
                  {intelUnlocked && (
                    <div className="dc-clue-card is-intel">
                      <div className="dc-clue-meta">
                        <Eye size={14} />
                        <strong>{currentHop.bonusClue.role}</strong>
                        <span>{currentHop.bonusClue.tag}</span>
                      </div>
                      <p>{currentHop.bonusClue.text}</p>
                    </div>
                  )}
                </div>

                <div className="dc-flights-box">
                  <div className="dc-flights-label">
                    <span>CHOOSE INTERCEPT FLIGHT (-{CORRECT_FLIGHT_COST}h IF RIGHT · -{WRONG_FLIGHT_COST}h IF WRONG)</span>
                  </div>
                  <div className="dc-flights-grid">
                    {currentHop.options.map((opt) => {
                      const isElim = eliminatedIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isElim}
                          className={`dc-flight-btn ${isElim ? "is-eliminated" : ""}`}
                          onClick={() => handleChooseFlight(opt)}
                        >
                          <div className="dc-flight-top">
                            <strong>{opt.name}</strong>
                            <span>{opt.country}</span>
                          </div>
                          <div className="dc-flight-sub">
                            <span>{opt.continent} · {opt.climate}</span>
                            <span className="dc-board-pill">{isElim ? "CLEARED" : "FLY ✈"}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <section className={`dc-outcome-card ${status === "won" ? "is-won" : "is-lost"}`}>
                <div className="dc-outcome-head">
                  <div>
                    <span className="dc-stamp">
                      {status === "won" ? "CASE CLOSED" : "SUSPECT ESCAPED"}
                    </span>
                    <h2>
                      {status === "won"
                        ? `${chaseCase.suspect.codename} Arrested in ${chaseCase.finalHideout.name}!`
                        : `${chaseCase.suspect.codename} Vanished in ${chaseCase.finalHideout.name}`}
                    </h2>
                  </div>
                </div>

                <p className="dc-outcome-route">
                  Full Escape Trail:{" "}
                  <strong>{chaseCase.route.map((c) => c.name).join(" → ")}</strong>
                </p>

                <div className="dc-share-box">
                  <div className="dc-share-left">
                    <span className="dc-share-emoji" aria-hidden="true">
                      ✈️ {shareData.emojiTrack || "⬜⬜⬜"}
                    </span>
                    <span className="dc-share-meta">
                      {chaseCase.isPractice ? "Practice Case" : `Case #${chaseCase.caseNumber}`} ·{" "}
                      {status === "won" ? `${hoursLeft}h remaining` : "Clock expired"}
                    </span>
                  </div>
                  {!chaseCase.isPractice && (
                    <div className="dc-streak-pills">
                      <span className="dc-streak-pill is-hot">🔥 {streakStats.current} Streak</span>
                      <span className="dc-streak-pill">🏆 Best {streakStats.best}</span>
                      <span className="dc-streak-pill">🕵️ {streakStats.totalWins} Closed</span>
                    </div>
                  )}
                </div>

                <div className="dc-outcome-actions">
                  <button type="button" className="dc-lime-btn" onClick={shareFlightLog}>
                    {copied ? <Check size={16} /> : <Share2 size={16} />}
                    {copied ? "Flight Log Copied!" : "Share Flight Log"}
                  </button>
                  <button type="button" className="dc-amber-btn" onClick={challengeFriend}>
                    {challenged ? <Check size={16} /> : <Swords size={16} />}
                    {challenged ? "Challenge Link Copied!" : "Challenge a Friend"}
                  </button>
                  <button type="button" className="dc-ghost-btn" onClick={launchPracticeCase}>
                    <RefreshCw size={15} /> Play Practice Case
                  </button>
                </div>

                <div className="dc-crosslinks">
                  <button
                    type="button"
                    className="dc-link-btn"
                    onClick={() => onNavigate?.("twins", chaseCase.finalHideout.name)}
                  >
                    <Globe2 size={15} />
                    Explore {chaseCase.finalHideout.name}’s Earth Twins
                    <ArrowUpRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="dc-link-btn"
                    onClick={() => onNavigate?.("whereintheworld")}
                  >
                    Play Today’s Photo Mystery
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
