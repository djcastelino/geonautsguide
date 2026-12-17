import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Compass } from "lucide-react";
import ExpeditionHome from "./components/ExpeditionHome";
import { JournalHeader, JournalFooter } from "./components/JournalShell";
import NotificationBanner from "./components/NotificationBanner";
import MobileNavBar from "./components/MobileNavBar";
import { getLandmarkNarration } from "./services/api";
import landmarksData from "./data/landmarks.json";
import { trackUmami } from "./utils/analytics";
import "./components/Journal.css";

const FootstepsOfHistory = lazy(() => import("./components/FootstepsOfHistory"));
const BordersOddities = lazy(() => import("./components/BordersOddities"));
const OnThisDayGeo = lazy(() => import("./components/OnThisDayGeo"));
const ClassroomBellRinger = lazy(() => import("./components/ClassroomBellRinger"));
const HometownEarthTwins = lazy(() => import("./components/HometownEarthTwins"));
const TeacherPartnerKit = lazy(() => import("./components/TeacherPartnerKit"));
const PlaceThroughTime = lazy(() => import("./components/PlaceThroughTime"));
const WorldQuiz = lazy(() => import("./components/WorldQuiz"));
const FollowJourney = lazy(() => import("./components/FollowJourney"));
const About = lazy(() => import("./components/About"));
const WhyHere = lazy(() => import("./components/WhyHere"));
const PlanetConnections = lazy(() => import("./components/PlanetConnections"));
const LandmarkGrid = lazy(() => import("./components/LandmarkGrid"));
const LandmarkDetail = lazy(() => import("./components/LandmarkDetail"));
const TripPlanner = lazy(() => import("./components/TripPlanner"));
const CityGuess = lazy(() => import("./components/CityGuess"));
const WhereInTheWorld = lazy(() => import("./components/WhereInTheWorld"));
const DailyChase = lazy(() => import("./components/DailyChase"));
const ExplainerShorts = lazy(() => import("./components/ExplainerShorts"));

const routeView = () => {
  const value = new URLSearchParams(window.location.search).get("view");
  return [
    "connections",
    "whyhere",
    "cityguess",
    "whereintheworld",
    "chase",
    "planner",
    "grid",
    "about",
    "throughtime",
    "journey",
    "worldquiz",
    "classroom",
    "footsteps",
    "borders",
    "today",
    "teachers",
    "twins",
    "watch",
  ].includes(value)
    ? value
    : "home";
};

function ViewFallback() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "12px",
        background: "#0b1612",
        color: "#e6efe8",
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      <Compass size={32} color="#c8e64a" className="journal-spin" />
      <span style={{ fontSize: "14px", fontWeight: 600, letterSpacing: "0.03em" }}>
        Loading Geonauts Atlas…
      </span>
    </div>
  );
}

function App() {
  const [view, setView] = useState(routeView);
  const [whyCity, setWhyCity] = useState(
    () => new URLSearchParams(window.location.search).get("city") || ""
  );
  const [footstepsFigure, setFootstepsFigure] = useState(
    () => new URLSearchParams(window.location.search).get("figure") || ""
  );
  const [borderSlug, setBorderSlug] = useState(
    () => new URLSearchParams(window.location.search).get("oddity") || ""
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedLandmark, setSelectedLandmark] = useState(null);
  const [narrationData, setNarrationData] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const generation = useRef(0);

  const dayOfYear = Math.floor(
    (new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000
  );
  const featured =
    landmarksData.landmarks[dayOfYear % landmarksData.landmarks.length];

  const onNavigate = (next, city = "") => {
    const url = new URL(window.location.href);
    if (next === "home") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    if (["whyhere", "throughtime", "twins"].includes(next) && city)
      url.searchParams.set("city", city);
    else url.searchParams.delete("city");
    if (next === "footsteps" && city) url.searchParams.set("figure", city);
    else if (next !== "footsteps") url.searchParams.delete("figure");
    if (next === "borders" && city) url.searchParams.set("oddity", city);
    else if (next !== "borders") url.searchParams.delete("oddity");
    if ((next === "whereintheworld" || next === "chase") && city) {
      if (/^\d+$/.test(String(city))) url.searchParams.set("day", String(city));
      else if (next === "whereintheworld") url.searchParams.set("place", String(city));
    } else if (next !== "whereintheworld" && next !== "chase") {
      url.searchParams.delete("day");
      url.searchParams.delete("place");
      url.searchParams.delete("beat");
      url.searchParams.delete("tries");
    }
    window.history.pushState({}, "", url);
    trackUmami("view_opened", city ? { view: next, city } : { view: next });
    setWhyCity(city);
    if (next === "footsteps") setFootstepsFigure(city);
    if (next === "borders") setBorderSlug(city);
    generation.current++;
    setView(next);
    setSelectedLandmark(null);
    setNarrationData(null);
    setError(null);
    setIsLoading(false);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  useEffect(() => {
    const restore = () => {
      generation.current++;
      setView(routeView());
      setWhyCity(new URLSearchParams(window.location.search).get("city") || "");
      setFootstepsFigure(
        new URLSearchParams(window.location.search).get("figure") || ""
      );
      setBorderSlug(
        new URLSearchParams(window.location.search).get("oddity") || ""
      );
      setSelectedLandmark(null);
      setNarrationData(null);
      setIsLoading(false);
      setError(null);
      setDrawerOpen(false);
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  const onLandmarkSelect = async (landmark) => {
    trackUmami("landmark_opened", {
      landmark: landmark.name,
      country: landmark.country || "",
    });
    const request = ++generation.current;
    setIsLoading(true);
    setError(null);
    try {
      const narration = await getLandmarkNarration(landmark);
      if (request !== generation.current) return;
      if (!narration?.narration)
        throw new Error("No narration was returned. Please try again.");
      setSelectedLandmark(landmark);
      setNarrationData(narration);
      setView("detail");
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (err) {
      if (request === generation.current)
        setError(err.message || "This guide could not load. Please try again.");
    } finally {
      if (request === generation.current) setIsLoading(false);
    }
  };

  const renderView = () => {
    if (view === "footsteps")
      return (
        <Suspense fallback={<ViewFallback />}>
          <FootstepsOfHistory
            key={footstepsFigure || "today"}
            initialFigureSlug={footstepsFigure}
            onHome={() => onNavigate("home")}
          />
        </Suspense>
      );
    if (view === "borders")
      return (
        <Suspense fallback={<ViewFallback />}>
          <BordersOddities
            key={borderSlug || "today"}
            initialSlug={borderSlug}
            onHome={() => onNavigate("home")}
            onClassroom={() => onNavigate("classroom")}
          />
        </Suspense>
      );
    if (view === "today")
      return (
        <Suspense fallback={<ViewFallback />}>
          <OnThisDayGeo
            onHome={() => onNavigate("home")}
            onFootsteps={(slug = "") => onNavigate("footsteps", slug)}
            onBorders={(slug = "") => onNavigate("borders", slug)}
            onClassroom={() => onNavigate("classroom")}
            onLandmarkSelect={onLandmarkSelect}
            onWhyHere={(city = "") => onNavigate("whyhere", city)}
          />
        </Suspense>
      );
    if (view === "teachers")
      return (
        <Suspense fallback={<ViewFallback />}>
          <TeacherPartnerKit
            onHome={() => onNavigate("home")}
            onClassroom={() => onNavigate("classroom")}
            onFootsteps={(slug = "") => onNavigate("footsteps", slug)}
            onBorders={(slug = "") => onNavigate("borders", slug)}
            onToday={() => onNavigate("today")}
            onWhyHere={(city = "") => onNavigate("whyhere", city)}
          />
        </Suspense>
      );
    if (view === "twins")
      return (
        <Suspense fallback={<ViewFallback />}>
          <HometownEarthTwins
            key={whyCity || "default"}
            initialCity={whyCity}
            onHome={() => onNavigate("home")}
            onClassroom={() => onNavigate("classroom")}
            onWhyHere={(city = "") => onNavigate("whyhere", city)}
          />
        </Suspense>
      );
    if (view === "classroom")
      return (
        <Suspense fallback={<ViewFallback />}>
          <ClassroomBellRinger
            onHome={() => onNavigate("home")}
            onFootsteps={(slug = "") => onNavigate("footsteps", slug)}
            onTeachers={() => onNavigate("teachers")}
            onEarthTwins={(city = "") => onNavigate("twins", city)}
            onWhereInWorld={() => onNavigate("whereintheworld")}
          />
        </Suspense>
      );
    if (view === "worldquiz")
      return (
        <Suspense fallback={<ViewFallback />}>
          <WorldQuiz
            onHome={() => onNavigate("home")}
            onOpenMenu={() => setDrawerOpen(true)}
          />
        </Suspense>
      );
    if (view === "journey")
      return (
        <Suspense fallback={<ViewFallback />}>
          <FollowJourney
            onHome={() => onNavigate("home")}
            onOpenMenu={() => setDrawerOpen(true)}
          />
        </Suspense>
      );
    if (view === "throughtime")
      return (
        <Suspense fallback={<ViewFallback />}>
          <PlaceThroughTime
            key={whyCity}
            initialCity={whyCity}
            onHome={() => onNavigate("home")}
            onWhyHere={(city) => onNavigate("whyhere", city)}
            onOpenMenu={() => setDrawerOpen(true)}
          />
        </Suspense>
      );
    if (view === "whyhere")
      return (
        <Suspense fallback={<ViewFallback />}>
          <WhyHere
            key={whyCity}
            initialCity={whyCity}
            onHome={() => onNavigate("home")}
            onChallenge={() => onNavigate("cityguess")}
            onWhereInWorld={() => onNavigate("whereintheworld")}
            onClassroom={() => onNavigate("classroom")}
            onOpenMenu={() => setDrawerOpen(true)}
          />
        </Suspense>
      );
    if (view === "watch")
      return (
        <Suspense fallback={<ViewFallback />}>
          <ExplainerShorts
            onHome={() => onNavigate("home")}
            onNavigate={onNavigate}
            onOpenMenu={() => setDrawerOpen(true)}
          />
        </Suspense>
      );
    if (view === "connections")
      return (
        <Suspense fallback={<ViewFallback />}>
          <PlanetConnections
            onHome={() => onNavigate("home")}
            onOpenMenu={() => setDrawerOpen(true)}
          />
        </Suspense>
      );

    return (
      <div className="journal-app">
        {view !== "home" && (
          <JournalHeader
            current={view === "detail" ? "grid" : view}
            onNavigate={onNavigate}
            onOpenMenu={() => setDrawerOpen(true)}
          />
        )}
        {error && (
          <div className="journal-error journal-global-error" role="alert">
            <span>{error}</span>
            <button onClick={() => setError(null)} aria-label="Dismiss error">
              ×
            </button>
          </div>
        )}
        <main>
          {view === "home" && (
            <ExpeditionHome
              landmarks={landmarksData.landmarks}
              featured={featured}
              onExplore={() => onNavigate("grid")}
              onConnections={() => onNavigate("connections")}
              onThroughTime={() => onNavigate("throughtime")}
              onChallenge={() => onNavigate("cityguess")}
              onWhereInWorld={() => onNavigate("whereintheworld")}
              onDailyChase={() => onNavigate("chase")}
              onClassroom={() => onNavigate("classroom")}
              onTeachers={() => onNavigate("teachers")}
              onEarthTwins={(city = "") => onNavigate("twins", city)}
              onFootsteps={(slug = "") => onNavigate("footsteps", slug)}
              onWatch={() => onNavigate("watch")}
              onNavigate={onNavigate}
              onLandmarkSelect={onLandmarkSelect}
              isLoading={isLoading}
              onOpenMenu={() => setDrawerOpen(true)}
            />
          )}
          {view !== "home" && (
            <Suspense fallback={<ViewFallback />}>
              {view === "grid" && (
                <LandmarkGrid
                  landmarks={landmarksData.landmarks}
                  onLandmarkSelect={onLandmarkSelect}
                  isLoading={isLoading}
                />
              )}
              {view === "about" && <About />}
              {view === "planner" && <TripPlanner />}
              {view === "cityguess" && (
                <CityGuess onWhyHere={(city) => onNavigate("whyhere", city)} />
              )}
              {view === "whereintheworld" && (
                <WhereInTheWorld onNavigate={onNavigate} />
              )}
              {view === "chase" && (
                <DailyChase onNavigate={onNavigate} />
              )}
              {view === "detail" && selectedLandmark && narrationData && (
                <LandmarkDetail
                  landmark={selectedLandmark}
                  narration={narrationData.narration}
                  onBack={() => onNavigate("grid")}
                  isDailyChallenge={selectedLandmark.id === featured.id}
                />
              )}
            </Suspense>
          )}
        </main>
        {view !== "home" && (
          <>
            <JournalFooter />
            <NotificationBanner />
          </>
        )}
        {isLoading && view !== "home" && (
          <div className="journal-loading-toast" role="status">
            <Compass size={20} className="journal-spin" /> Finding the story
            behind this place…
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {renderView()}
      <MobileNavBar
        current={view === "detail" ? "grid" : view}
        drawerOpen={drawerOpen}
        onOpenDrawer={() => setDrawerOpen(true)}
        onCloseDrawer={() => setDrawerOpen(false)}
        onNavigate={onNavigate}
      />
    </>
  );
}

export default App;
