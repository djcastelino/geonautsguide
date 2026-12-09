import { ArrowUpRight, Compass } from "lucide-react";

export function JournalHeader({ current, onNavigate }) {
  return (
    <header className="journal-header">
      <button
        className="journal-brand"
        onClick={() => onNavigate("home")}
        aria-label="Geonauts Guide home"
      >
        <Compass size={31} strokeWidth={1.2} />
        <span>
          GEONAUTS<span>GUIDE</span>
        </span>
      </button>
      <nav aria-label="Main navigation">
        {[
          ["home", "Home"],
          ["grid", "Discover"],
          ["footsteps", "365 Footsteps"],
          ["borders", "Borders & Oddities"],
          ["today", "Today in Geography"],
          ["whyhere", "Why Here?"],
          ["throughtime", "Through time"],
          ["planner", "Travel planner"],
          ["whereintheworld", "Where in the World?"],
          ["cityguess", "Daily City Guess"],
          ["twins", "Earth Twins"],
          ["classroom", "Classroom"],
          ["about", "About"],
        ].map(([id, title]) => (
          <button
            key={id}
            aria-current={current === id ? "page" : undefined}
            onClick={() => onNavigate(id)}
          >
            {title}
          </button>
        ))}
      </nav>
      <span className="journal-header-note">
        STAY CURIOUS. GO FURTHER. <ArrowUpRight size={14} />
      </span>
    </header>
  );
}

export function JournalFooter() {
  return (
    <footer className="journal-footer">
      <span>
        <Compass size={20} strokeWidth={1.2} /> GEONAUTS GUIDE
      </span>
      <p>A little more wonder, wherever you go. <span className="journal-footer-links"><a href="/explore/where-in-the-world/">Where in the World?</a><a href="/explore/">World Atlas</a><a href="/explore/footsteps/">365 Footsteps</a><a href="/explore/borders/">Borders & Oddities</a><a href="/explore/today/">On This Day</a><a href="/explore/classroom/">For Teachers</a><a href="?view=about">About & credits</a><a href="mailto:geonautsguide@gmail.com?subject=GeonautsGuide%20feedback">Feedback</a><a href="/privacy-policy.html">Privacy policy</a></span></p>
      <small>© {new Date().getFullYear()} GEONAUTS GUIDE</small>
    </footer>
  );
}
