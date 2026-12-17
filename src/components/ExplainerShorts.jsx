import { useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Compass, Film, Globe2, Menu, Play, X } from "lucide-react";
import explainerVideos from "../data/explainerVideos.json";
import "./ExplainerShorts.css";

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function getPublishedExplainers() {
  return (Array.isArray(explainerVideos) ? explainerVideos : []).filter(
    (item) => item && typeof item.youtubeId === "string" && YT_ID_RE.test(item.youtubeId.trim())
  );
}

function formatDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function ExplainerTheaterModal({ video, onClose, onNavigate }) {
  if (!video) return null;
  const embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?autoplay=1&rel=0&modestbranding=1`;

  return (
    <div className="exp-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="exp-modal"
        role="dialog"
        aria-modal="true"
        aria-label={video.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="exp-modal-head">
          <div>
            <p className="exp-eyebrow">{video.eyebrow || "60-SECOND EARTH"}</p>
            <h3>{video.title}</h3>
          </div>
          <button type="button" className="exp-modal-close" onClick={onClose} aria-label="Close video player">
            <X size={20} />
          </button>
        </div>

        <div className={`exp-embed-frame${video.aspect === "9:16" ? " is-vertical" : ""}`}>
          <iframe
            src={embedSrc}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>

        <div className="exp-modal-foot">
          {video.description && <p>{video.description}</p>}
          {video.series === "trending" && video.slug ? (
            <a
              className="exp-cta-btn"
              href={`/explore/trending/${encodeURIComponent(video.slug)}/`}
              style={{ textDecoration: "none" }}
            >
              <Globe2 size={16} /> Read Trending Map Breakdown <ArrowUpRight size={16} />
            </a>
          ) : onNavigate && video.ctaView ? (
            <button
              type="button"
              className="exp-cta-btn"
              onClick={() => {
                onClose();
                onNavigate(video.ctaView, video.ctaParam || "");
              }}
            >
              <Globe2 size={16} /> Explore on Interactive 3D Globe <ArrowUpRight size={16} />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function HomeExplainerStrip({ onNavigate, onWatchAll }) {
  const allVideos = useMemo(() => getPublishedExplainers(), []);
  const videos = useMemo(() => {
    const flagship = allVideos.filter((v) => v.series !== "trending");
    return flagship.length ? flagship : allVideos;
  }, [allVideos]);
  const [activeVideo, setActiveVideo] = useState(null);

  if (!videos.length) return null;

  return (
    <>
      <section className="exp-home-strip" aria-labelledby="exp-home-title">
        <div className="exp-home-head">
          <div>
            <p className="exp-eyebrow">
              <Film size={13} /> 60-SECOND EARTH · VISUAL EXPLAINERS
            </p>
            <h2 id="exp-home-title">
              Watch the world’s <em>strangest geography.</em>
            </h2>
          </div>
          {onWatchAll && (
            <button type="button" className="exp-ghost-btn" onClick={onWatchAll}>
              Watch all {allVideos.length} explainers <ArrowUpRight size={15} />
            </button>
          )}
        </div>

        <div className="exp-card-rail">
          {videos.slice(0, 6).map((video) => (
            <button
              key={video.id}
              type="button"
              className="exp-card"
              onClick={() => setActiveVideo(video)}
            >
              <div className="exp-card-media">
                <img
                  src={video.thumbnail || `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
                  alt={video.title}
                  loading="lazy"
                  decoding="async"
                />
                <span className="exp-play-badge" aria-hidden="true">
                  <Play size={18} fill="currentColor" />
                </span>
                {video.durationSec ? (
                  <span className="exp-duration">{formatDuration(video.durationSec)}</span>
                ) : null}
              </div>
              <div className="exp-card-body">
                <span>{video.eyebrow || video.series}</span>
                <h3>{video.title}</h3>
              </div>
            </button>
          ))}
        </div>
      </section>

      <ExplainerTheaterModal
        video={activeVideo}
        onClose={() => setActiveVideo(null)}
        onNavigate={onNavigate}
      />
    </>
  );
}

export default function ExplainerShorts({ onHome, onNavigate, onOpenMenu }) {
  const videos = useMemo(() => getPublishedExplainers(), []);
  const [filter, setFilter] = useState("all");
  const [activeVideo, setActiveVideo] = useState(null);

  const filtered = useMemo(
    () => (filter === "all" ? videos : videos.filter((v) => v.series === filter)),
    [videos, filter]
  );

  return (
    <div className="exp-page">
      <header className="exp-topbar">
        <button type="button" className="exp-brand" onClick={onHome}>
          <Compass size={26} strokeWidth={1.25} />
          <span>
            GEONAUTS<small>GUIDE</small>
          </span>
        </button>
        <div className="exp-topbar-actions">
          {onOpenMenu && (
            <button type="button" className="exp-nav-btn" onClick={onOpenMenu}>
              <Menu size={15} /> All Guides
            </button>
          )}
          <button type="button" className="exp-nav-btn" onClick={onHome}>
            <ArrowLeft size={15} /> Back to guide
          </button>
        </div>
      </header>

      <main className="exp-main">
        <p className="exp-eyebrow">
          <Film size={13} /> 60-SECOND EARTH · SCREENING ROOM
        </p>
        <h1>
          Geography stories in <em>sixty seconds.</em>
        </h1>
        <p className="exp-lead">
          Short visual explainers on weird borders, hidden planetary connections, and the rivers
          and mountains that shaped the world’s cities—each paired with an interactive 3D globe view.
        </p>

        {videos.length > 0 ? (
          <>
            <div className="exp-filters" role="group" aria-label="Filter explainer series">
              {[
                ["all", `All (${videos.length})`],
                ["trending", "Trending News"],
                ["borders", "Weird Borders"],
                ["connections", "Planet Connections"],
                ["whyhere", "Why Here?"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="exp-grid">
              {filtered.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  className="exp-card"
                  onClick={() => setActiveVideo(video)}
                >
                  <div className="exp-card-media">
                    <img
                      src={video.thumbnail || `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
                      alt={video.title}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="exp-play-badge" aria-hidden="true">
                      <Play size={18} fill="currentColor" />
                    </span>
                    {video.durationSec ? (
                      <span className="exp-duration">{formatDuration(video.durationSec)}</span>
                    ) : null}
                  </div>
                  <div className="exp-card-body">
                    <span>{video.eyebrow || video.series}</span>
                    <h3>{video.title}</h3>
                    {video.description && <p>{video.description}</p>}
                  </div>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="exp-empty">
            <h2>First episodes are being filmed.</h2>
            <p>
              While our 60-second explainers premiere, explore the interactive 3D Borders Globe or
              play today’s real-world photo mystery.
            </p>
            <div className="exp-empty-actions">
              <button
                type="button"
                className="exp-cta-btn"
                onClick={() => onNavigate?.("whereintheworld")}
              >
                <Globe2 size={16} /> Play Today’s Photo Challenge <ArrowUpRight size={16} />
              </button>
              <button
                type="button"
                className="exp-ghost-btn"
                onClick={() => onNavigate?.("borders")}
              >
                Explore 40 Border Oddities
              </button>
            </div>
          </div>
        )}
      </main>

      <ExplainerTheaterModal
        video={activeVideo}
        onClose={() => setActiveVideo(null)}
        onNavigate={onNavigate}
      />
    </div>
  );
}
