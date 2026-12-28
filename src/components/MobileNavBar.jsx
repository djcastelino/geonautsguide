import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Building2,
  Calendar,
  Camera,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Footprints,
  Globe2,
  GraduationCap,
  HelpCircle,
  Home,
  Info,
  Landmark,
  MapPin,
  Menu,
  Network,
  Plane,
  Route,
  Smartphone,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { GOOGLE_PLAY_URL } from "../constants/links";
import "./MobileNavBar.css";

const EDITORIAL_SERIES = [
  {
    id: "connections",
    label: "01 · Hidden Planet Connections",
    subtitle: "How geography links distant places",
    icon: Network,
  },
  {
    id: "whyhere",
    label: "02 · Why Was This Built Here?",
    subtitle: "Rivers, trade & mountain passes",
    icon: HelpCircle,
  },
  {
    id: "throughtime",
    label: "03 · Cities Through Time",
    subtitle: "Archive vs. present-day skylines",
    icon: Clock,
  },
  {
    id: "journey",
    label: "04 · Follow the Journey",
    subtitle: "Historic trade & migration routes",
    icon: Compass,
  },
  {
    id: "worldquiz",
    label: "05 · How Cities Work",
    subtitle: "Ports, bridges & urban design",
    icon: Building2,
  },
];

const SERIES_IDS = new Set(EDITORIAL_SERIES.map((item) => item.id));

const DRAWER_SECTIONS = [
  {
    title: "Today",
    items: [
      {
        id: "whereintheworld",
        label: "Where in the World?",
        subtitle: "Flagship 365 photo & 3D pin mystery",
        icon: Camera,
      },
      {
        id: "chase",
        label: "The Daily Chase",
        subtitle: "2-min 3D globe detective pursuit",
        icon: Plane,
      },
      {
        id: "today",
        label: "On This Day in Geography",
        subtitle: "Daily dispatch & world milestones",
        icon: Calendar,
      },
      {
        id: "footsteps",
        label: "365 Footsteps of History",
        subtitle: "Daily 3D globe trail & mystery mode",
        icon: Footprints,
      },
      {
        id: "cityguess",
        label: "Daily City Guess",
        subtitle: "Bonus 6-clue geography puzzle",
        icon: MapPin,
      },
    ],
  },
  {
    title: "Atlas",
    hasSeries: true,
    items: [
      {
        id: "grid",
        label: "Discover Landmarks",
        subtitle: "126 audio guides & field notes",
        icon: Landmark,
      },
      {
        id: "borders",
        label: "Borders & Oddities",
        subtitle: "40 enclaves, tri-points & map quirks",
        icon: Sparkles,
      },
    ],
  },
  {
    title: "Lab",
    items: [
      {
        id: "voyages",
        label: "Audio Voyages",
        subtitle: "8 map-synced public-domain audiobooks",
        icon: BookOpen,
      },
      {
        id: "meridian",
        label: "Meridian Journey",
        subtitle: "North-to-South line through any city",
        icon: Compass,
      },
      {
        id: "sky",
        label: "My Sky Right Now",
        subtitle: "Live flights overhead near any city",
        icon: Plane,
      },
      {
        id: "twins",
        label: "Hometown Earth Twins",
        subtitle: "Your antipode, latitude & climate twins",
        icon: Users,
      },
      {
        id: "planner",
        label: "Travel Planner",
        subtitle: "Custom itineraries & local stops",
        icon: Route,
      },
    ],
  },
  {
    title: "Schools",
    items: [
      {
        id: "classroom",
        label: "Classroom Bell-Ringer",
        subtitle: "5-minute projector warmups (Grades 6–12)",
        icon: GraduationCap,
      },
      {
        id: "teachers",
        label: "Teacher Partner Kit",
        subtitle: "Standards alignment & school guides",
        icon: GraduationCap,
      },
    ],
  },
];

const ATLAS_VIEWS = new Set([
  "grid",
  "detail",
  "borders",
  "whyhere",
  "throughtime",
  "connections",
  "worldquiz",
  "journey",
  "footsteps",
  "today",
]);

const PHOTO_VIEWS = new Set(["whereintheworld", "cityguess"]);

export default function MobileNavBar({
  current,
  drawerOpen,
  onOpenDrawer,
  onCloseDrawer,
  onNavigate,
}) {
  const closeButtonRef = useRef(null);
  const [seriesOpen, setSeriesOpen] = useState(false);
  const showSeries = seriesOpen || SERIES_IDS.has(current);

  useEffect(() => {
    if (!drawerOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onCloseDrawer();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen, onCloseDrawer]);

  const handleSelect = (id) => {
    onCloseDrawer();
    onNavigate(id);
  };

  const isHomeActive = !drawerOpen && current === "home";
  const isPhotoActive = !drawerOpen && PHOTO_VIEWS.has(current);
  const isAtlasActive = !drawerOpen && ATLAS_VIEWS.has(current);
  const isMenuActive =
    drawerOpen || (!isHomeActive && !isPhotoActive && !isAtlasActive);

  return (
    <>
      {drawerOpen && (
        <div
          className="gn-drawer-backdrop"
          onClick={onCloseDrawer}
          role="presentation"
        >
          <aside
            className="gn-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Geonauts Guide navigation menu"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="gn-drawer-head">
              <button
                type="button"
                className="gn-drawer-brand"
                onClick={() => handleSelect("home")}
              >
                <Compass size={26} strokeWidth={1.35} />
                <span>
                  GEONAUTS
                  <span className="gn-drawer-brand-sub">GUIDE</span>
                </span>
              </button>
              <button
                ref={closeButtonRef}
                type="button"
                className="gn-drawer-close"
                onClick={onCloseDrawer}
                aria-label="Close navigation menu"
              >
                <X size={20} />
              </button>
            </div>

            <div className="gn-drawer-scroll">
              <button
                type="button"
                className={`gn-drawer-home-row${
                  current === "home" ? " is-active" : ""
                }`}
                aria-current={current === "home" ? "page" : undefined}
                onClick={() => handleSelect("home")}
              >
                <span className="gn-drawer-icon">
                  <Home size={18} />
                </span>
                <span className="gn-drawer-copy">
                  <span className="gn-drawer-title">Expedition Home</span>
                  <span className="gn-drawer-subtitle">
                    Daily dispatch &amp; featured destinations
                  </span>
                </span>
                <ChevronRight size={16} className="gn-drawer-arrow" />
              </button>

              {DRAWER_SECTIONS.map((section) => (
                <section key={section.title} className="gn-drawer-group">
                  <p className="gn-drawer-group-label">{section.title}</p>
                  <div className="gn-drawer-list">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        current === item.id ||
                        (item.id === "grid" && current === "detail");
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`gn-drawer-item${
                            isActive ? " is-active" : ""
                          }`}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => handleSelect(item.id)}
                        >
                          <span className="gn-drawer-icon">
                            <Icon size={18} />
                          </span>
                          <span className="gn-drawer-copy">
                            <span className="gn-drawer-title">{item.label}</span>
                            <span className="gn-drawer-subtitle">
                              {item.subtitle}
                            </span>
                          </span>
                          <ChevronRight size={16} className="gn-drawer-arrow" />
                        </button>
                      );
                    })}

                    {section.hasSeries && (
                      <>
                        <button
                          type="button"
                          className={`gn-drawer-item gn-drawer-series-toggle${
                            SERIES_IDS.has(current) ? " is-active" : ""
                          }`}
                          aria-expanded={showSeries}
                          onClick={() => setSeriesOpen((prev) => !prev)}
                        >
                          <span className="gn-drawer-icon">
                            <BookOpen size={18} />
                          </span>
                          <span className="gn-drawer-copy">
                            <span className="gn-drawer-title">
                              Editorial Series (01–05)
                            </span>
                            <span className="gn-drawer-subtitle">
                              500 visual geography &amp; history stories
                            </span>
                          </span>
                          <ChevronDown
                            size={16}
                            className={`gn-drawer-arrow gn-drawer-chevron${
                              showSeries ? " is-open" : ""
                            }`}
                          />
                        </button>

                        {showSeries && (
                          <div className="gn-drawer-sublist">
                            {EDITORIAL_SERIES.map((series) => {
                              const SeriesIcon = series.icon;
                              const isActive = current === series.id;
                              return (
                                <button
                                  key={series.id}
                                  type="button"
                                  className={`gn-drawer-item gn-drawer-subitem${
                                    isActive ? " is-active" : ""
                                  }`}
                                  aria-current={isActive ? "page" : undefined}
                                  onClick={() => handleSelect(series.id)}
                                >
                                  <span className="gn-drawer-icon">
                                    <SeriesIcon size={16} />
                                  </span>
                                  <span className="gn-drawer-copy">
                                    <span className="gn-drawer-title">
                                      {series.label}
                                    </span>
                                    <span className="gn-drawer-subtitle">
                                      {series.subtitle}
                                    </span>
                                  </span>
                                  <ChevronRight
                                    size={15}
                                    className="gn-drawer-arrow"
                                  />
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </section>
              ))}

              <div className="gn-drawer-footer">
                <a
                  href={GOOGLE_PLAY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gn-drawer-item gn-drawer-play"
                  onClick={onCloseDrawer}
                >
                  <span className="gn-drawer-icon">
                    <Smartphone size={18} />
                  </span>
                  <span className="gn-drawer-copy">
                    <span className="gn-drawer-title">Get on Google Play</span>
                    <span className="gn-drawer-subtitle">
                      Free Android app · Offline-ready
                    </span>
                  </span>
                  <ChevronRight size={16} className="gn-drawer-arrow" />
                </a>

                <div className="gn-drawer-meta-links">
                  <button
                    type="button"
                    className={current === "about" ? "is-active" : ""}
                    onClick={() => handleSelect("about")}
                  >
                    <Info size={13} /> About &amp; Credits
                  </button>
                  <a href="/explore/">Full World Atlas</a>
                  <a href="/privacy-policy.html">Privacy</a>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      <nav
        className="gn-mobile-bar"
        aria-label="Primary mobile navigation"
      >
        <button
          type="button"
          className={`gn-mobile-tab${isHomeActive ? " is-active" : ""}`}
          aria-current={isHomeActive ? "page" : undefined}
          onClick={() => handleSelect("home")}
        >
          <Compass size={20} strokeWidth={1.75} />
          <span>Home</span>
        </button>

        <button
          type="button"
          className={`gn-mobile-tab${isPhotoActive ? " is-active" : ""}`}
          aria-current={isPhotoActive ? "page" : undefined}
          onClick={() => handleSelect("whereintheworld")}
        >
          <Camera size={20} strokeWidth={1.75} />
          <span>Photo Game</span>
        </button>

        <button
          type="button"
          className={`gn-mobile-tab${isAtlasActive ? " is-active" : ""}`}
          aria-current={isAtlasActive ? "page" : undefined}
          onClick={() => handleSelect("grid")}
        >
          <Globe2 size={20} strokeWidth={1.75} />
          <span>Discover</span>
        </button>

        <button
          type="button"
          className={`gn-mobile-tab${isMenuActive ? " is-active" : ""}`}
          aria-expanded={drawerOpen}
          aria-label={drawerOpen ? "Close menu" : "Open all guides menu"}
          onClick={() => (drawerOpen ? onCloseDrawer() : onOpenDrawer())}
        >
          {drawerOpen ? (
            <X size={20} strokeWidth={1.9} />
          ) : (
            <Menu size={20} strokeWidth={1.75} />
          )}
          <span>Menu</span>
        </button>
      </nav>
    </>
  );
}
