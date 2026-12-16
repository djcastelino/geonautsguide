import { ArrowUpRight, Compass, Menu } from "lucide-react";
import { GOOGLE_PLAY_URL } from "../constants/links";

const DESKTOP_PRIMARY_LINKS = [
  ["home", "Home"],
  ["whereintheworld", "365 Photos"],
  ["grid", "Discover"],
  ["whyhere", "Why Here?"],
  ["planner", "Planner"],
];

const PRIMARY_LINK_IDS = new Set(DESKTOP_PRIMARY_LINKS.map(([id]) => id));

export function JournalHeader({ current, onNavigate, onOpenMenu }) {
  const isOverflowView = current && !PRIMARY_LINK_IDS.has(current);

  return (
    <header className="journal-header">
      <button
        type="button"
        className="journal-brand"
        onClick={() => onNavigate("home")}
        aria-label="Geonauts Guide home"
      >
        <Compass size={30} strokeWidth={1.25} />
        <span>
          GEONAUTS<span>GUIDE</span>
        </span>
      </button>

      <nav className="journal-nav-links" aria-label="Main navigation">
        {DESKTOP_PRIMARY_LINKS.map(([id, title]) => (
          <button
            type="button"
            key={id}
            aria-current={current === id ? "page" : undefined}
            onClick={() => onNavigate(id)}
          >
            {title}
          </button>
        ))}
        <button
          type="button"
          className="journal-all-guides-btn"
          aria-current={isOverflowView ? "page" : undefined}
          onClick={() => onOpenMenu?.()}
        >
          All Guides
        </button>
      </nav>

      <span className="journal-header-note">
        STAY CURIOUS. GO FURTHER. <ArrowUpRight size={14} />
      </span>

      <div className="journal-mobile-actions">
        <button
          type="button"
          className="journal-mobile-photo-btn"
          onClick={() =>
            onNavigate(current === "whereintheworld" ? "grid" : "whereintheworld")
          }
        >
          {current === "whereintheworld" ? "Atlas" : "Today’s Photo"}
        </button>
        <button
          type="button"
          className="journal-mobile-menu-btn"
          onClick={() => onOpenMenu?.()}
          aria-label="Open all guides menu"
        >
          <Menu size={21} />
        </button>
      </div>
    </header>
  );
}

export function JournalFooter() {
  return (
    <footer className="journal-footer">
      <span>
        <Compass size={20} strokeWidth={1.2} /> GEONAUTS GUIDE
      </span>
      <p>
        A little more wonder, wherever you go.{" "}
        <span className="journal-footer-links">
          <a href="/explore/where-in-the-world/">Where in the World?</a>
          <a href="/explore/">World Atlas</a>
          <a href="/explore/footsteps/">365 Footsteps</a>
          <a href="/explore/borders/">Borders &amp; Oddities</a>
          <a href="/explore/today/">On This Day</a>
          <a href="/explore/classroom/">For Teachers</a>
          <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer">
            Google Play App
          </a>
          <a href="?view=about">About & credits</a>
          <a href="mailto:geonautsguide@gmail.com?subject=GeonautsGuide%20feedback">
            Feedback
          </a>
          <a href="/privacy-policy.html">Privacy policy</a>
        </span>
      </p>
      <small>© {new Date().getFullYear()} GEONAUTS GUIDE</small>
    </footer>
  );
}
