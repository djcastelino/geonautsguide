import { useEffect, useRef } from "react";
import {
  Building2,
  Calendar,
  Camera,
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
  Route,
  Smartphone,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { GOOGLE_PLAY_URL } from "../constants/links";
import "./MobileNavBar.css";

const DRAWER_SECTIONS = [
  {
    title: "Daily Challenges",
    items: [
      {
        id: "whereintheworld",
        label: "Where in the World?",
        subtitle: "365 real street photo mysteries",
        icon: Camera,
      },
      {
        id: "cityguess",
        label: "Daily City Guess",
        subtitle: "6-clue global geography puzzle",
        icon: MapPin,
      },
      {
        id: "today",
        label: "On This Day in Geography",
        subtitle: "365 world milestones by date",
        icon: Calendar,
      },
      {
        id: "footsteps",
        label: "365 Footsteps of History",
        subtitle: "Interactive 3D globe expeditions",
        icon: Footprints,
      },
    ],
  },
  {
    title: "World Atlas & Stories",
    items: [
      {
        id: "grid",
        label: "Discover Landmarks",
        subtitle: "Audio stories & field guides",
        icon: Landmark,
      },
      {
        id: "borders",
        label: "Borders & Oddities",
        subtitle: "Enclaves, tri-points & treaties",
        icon: Sparkles,
      },
      {
        id: "whyhere",
        label: "Why Was This Built Here?",
        subtitle: "Rivers, trade & mountain passes",
        icon: HelpCircle,
      },
      {
        id: "throughtime",
        label: "Cities Through Time",
        subtitle: "1,000 years of urban change",
        icon: Clock,
      },
      {
        id: "connections",
        label: "Hidden Planet Connections",
        subtitle: "How geography links distant places",
        icon: Network,
      },
      {
        id: "worldquiz",
        label: "How Cities Work",
        subtitle: "Ports, bridges & urban design",
        icon: Building2,
      },
    ],
  },
  {
    title: "Plan & Classrooms",
    items: [
      {
        id: "planner",
        label: "Travel Planner",
        subtitle: "Custom routes & local stops",
        icon: Route,
      },
      {
        id: "twins",
        label: "Hometown Earth Twins",
        subtitle: "Find your climate & latitude twin",
        icon: Users,
      },
      {
        id: "classroom",
        label: "Classroom Bell-Ringer",
        subtitle: "5-minute teacher warmups",
        icon: GraduationCap,
      },
      {
        id: "teachers",
        label: "Teacher Partner Kit",
        subtitle: "School & district guides",
        icon: GraduationCap,
      },
      {
        id: "journey",
        label: "Follow the Journey",
        subtitle: "Daily field updates & dispatches",
        icon: Compass,
      },
      {
        id: "about",
        label: "About & Credits",
        subtitle: "Project notes & sources",
        icon: Info,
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
                  </div>
                </section>
              ))}

              <section className="gn-drawer-group">
                <p className="gn-drawer-group-label">Mobile App</p>
                <div className="gn-drawer-list">
                  <a
                    href={GOOGLE_PLAY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gn-drawer-item"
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
                </div>
              </section>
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
