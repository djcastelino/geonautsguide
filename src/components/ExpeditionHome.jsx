import GeonautsFieldLab from "./GeonautsFieldLab";
import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Compass, Globe2, Headphones, Map, Menu, Orbit, Plane, Search, Smartphone } from 'lucide-react';
import LandmarkImage from './LandmarkImage';
import { HomeExplainerStrip } from './ExplainerShorts';
import { GOOGLE_PLAY_URL } from '../constants/links';
import { trackUmami } from '../utils/analytics';
import './ExpeditionHome.css';

const OrbitFlyover = lazy(() => import('./OrbitFlyover'));

const startingPlaces = ['machu-picchu', 'petra', 'taj-mahal', 'dolomites', 'colosseum', 'trolltunga'];
const homeImage = place => startingPlaces.includes(place.id) ? { ...place, imageUrl: `/images/home/${place.id}.webp` } : place;
const collections = ['All discoveries', 'Ancient worlds', 'Wild places', 'Human wonders'];

export default function ExpeditionHome({ landmarks, featured, onExplore, onChallenge,
  onClassroom, onTeachers, onEarthTwins, onLandmarkSelect, isLoading, onConnections, onThroughTime, onFootsteps, onWhereInWorld, onDailyChase, onWatch, onNavigate, onOpenMenu }) {
  const todayDoy = Math.max(1, Math.min(365, Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000)));
  const [todayFigure, setTodayFigure] = useState(null);
  const [todayPhoto, setTodayPhoto] = useState(null);
  useEffect(() => {
    let active = true;
    fetch('/data/where-in-world-365.json').then(r => r.json()).then(list => {
      if (!active || !Array.isArray(list)) return;
      setTodayPhoto(list.find(p => p.dayOfYear === todayDoy) || list[0] || null);
    }).catch(() => {});
    return () => { active = false; };
  }, [todayDoy]);
  useEffect(() => {
    let active = true;
    import('../data/footsteps365.json').then(mod => {
      if (!active) return;
      const list = mod.default || [];
      setTodayFigure(list.find(f => f.dayOfYear === todayDoy) || list[0] || null);
    }).catch(() => {});
    return () => { active = false; };
  }, [todayDoy]);
  const [collection, setCollection] = useState('All discoveries');
  const [query, setQuery] = useState('');
  const [flyoverTarget, setFlyoverTarget] = useState(null);
  const countries = new Set(landmarks.map(place => place.country)).size;
  const hero = landmarks.find(place => place.id === 'dolomites') || featured;
  const places = query.trim() ? landmarks : startingPlaces.map(id => landmarks.find(place => place.id === id)).filter(Boolean);
  const filtered = places.filter(place => {
    const matchesQuery = `${place.name} ${place.city} ${place.country}`.toLowerCase().includes(query.trim().toLowerCase());
    const matchesCollection = collection === 'All discoveries' ||
      (collection === 'Wild places' ? place.type === 'Natural' :
        collection === 'Ancient worlds' ? ['Ancient Wonder', 'Archaeological Site', 'Historic Site'].includes(place.category) : place.type !== 'Natural');
    return matchesQuery && matchesCollection;
  }).slice(0, 6);

  const browse = () => document.getElementById('discoveries')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });

  return (
    <div className="expedition-home">
      <section className="expedition-hero" aria-labelledby="expedition-title">
        <img className="expedition-landscape" src="/images/home/dolomites.webp" alt="Sunlight across the jagged peaks and green valleys of the Dolomites" fetchPriority="high" />
        <div className="expedition-shade" />
        <header className="expedition-nav">
          <a className="expedition-brand" href="#" aria-label="Geonauts Guide home"><Compass size={32} strokeWidth={1.25} /><span>GEONAUTS<span className="brand-guide">GUIDE</span></span></a>
          <nav className="expedition-nav-links" aria-label="Main navigation">
            <button onClick={onWhereInWorld}>365 Photos</button>
            <button onClick={() => onNavigate?.('sky')}>Live Sky</button>
            <button onClick={() => onNavigate?.('voyages')}>Audio Voyages</button>
            <button onClick={() => onNavigate?.('meridian')}>Meridian</button>
            <button onClick={() => (onDailyChase ? onDailyChase() : onNavigate?.('chase'))}>Daily Chase</button>
            <button onClick={browse}>Discover</button>
            <button onClick={() => onFootsteps?.('')}>365 Footsteps</button>
            <button onClick={onClassroom}>Classroom</button>
            <button type="button" onClick={() => onOpenMenu?.()}>All Guides</button>
          </nav>
          <a className="expedition-nav-plan" href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}><Smartphone size={15} /> Get Android App <ArrowUpRight size={15} /></a>
          <div className="expedition-mobile-actions">
            <button
              type="button"
              className="expedition-mobile-menu-btn"
              onClick={() => onOpenMenu?.()}
              aria-label="Open all guides menu"
            >
              <Menu size={22} />
            </button>
          </div>
        </header>
        <div className="expedition-hero-content">
          <p className="expedition-eyebrow"><span className="expedition-dot" /> FOR THE ENDLESSLY CURIOUS</p>
          <h1 id="expedition-title">The world has<br />a story.<br /><em>Go hear it.</em></h1>
          <p className="expedition-intro">Beyond the familiar. Beneath the surface.<br />Play today’s real-world photo mystery or explore extraordinary places through audio stories.</p>
          <div className="expedition-hero-actions">
            <button className="expedition-button expedition-button-lime" onClick={onWhereInWorld}><Globe2 size={19} /> Play Today’s Photo Challenge <ArrowUpRight size={19} /></button>
            <button className="expedition-footsteps-ghost" onClick={() => (onDailyChase ? onDailyChase() : onNavigate?.('chase'))}><Plane size={17} /> Play The Daily Chase</button>
          </div>
        </div>
        <div className="expedition-coordinate"><span className="coordinate-cross">+</span><span>{hero.coordinates.lat.toFixed(2)}° N<br />{hero.coordinates.lng.toFixed(2)}° E</span></div>
        <div className="expedition-hero-bottom">
          <button className="expedition-scroll" onClick={browse}><span className="expedition-scroll-circle"><ArrowDown size={18} /></span> A WORLD WORTH EXPLORING</button>
          <button className="expedition-location" onClick={() => onLandmarkSelect(hero)} disabled={isLoading}><span>IN THE FRAME</span>Dolomites, Italy <ArrowUpRight size={16} /></button>
        </div>
        <span className="expedition-edge-note" aria-hidden="true">TAKE THE SCENIC ROUTE.</span>
      </section>

      <div className="expedition-values" aria-label="Explore with Geonauts Guide">
        <span><Globe2 size={18} /> {landmarks.length} places. Countless perspectives.</span>
        <span><Headphones size={18} /> Stories you can listen to.</span>
        <span><Map size={18} /> A journey that’s yours.</span>
      </div>

      {todayPhoto && (
      <section className="expedition-footsteps-banner" aria-labelledby="witw-home-title">
        <div className="expedition-footsteps-media">
          <img
            src={todayPhoto.image}
            alt="Real-world photo mystery challenge"
            style={{
              transform: 'scale(1.85)',
              transformOrigin: `${todayPhoto.focalPoint?.x ?? 50}% ${todayPhoto.focalPoint?.y ?? 52}%`,
            }}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
          <span className="expedition-footsteps-badge">TODAY’S FLAGSHIP GAME · {todayPhoto.dateLabel?.toUpperCase() || 'DAILY'}</span>
        </div>
        <div className="expedition-footsteps-copy">
          <p className="expedition-eyebrow">01 / WHERE IN THE WORLD? · DAILY PHOTO MYSTERY</p>
          <h2 id="witw-home-title">Can you spot this <em>real-world place?</em></h2>
          <p className="expedition-footsteps-hook">Zoom out across 3 visual detective clues, drop your pin on the 3D Earth, and unlock Claire &amp; Andrew’s 2-voice podcast reveal.</p>
          <p className="expedition-footsteps-stops">3-STAGE PHOTO ZOOM · 3D GLOBE PIN DROP · {todayPhoto.difficulty?.toUpperCase() || 'DAILY'} MYSTERY</p>
          <div className="expedition-footsteps-actions">
            <button className="expedition-button expedition-button-lime" onClick={onWhereInWorld}><Globe2 size={18} /> Play Today’s Photo Challenge <ArrowUpRight size={18} /></button>
            <button className="expedition-footsteps-ghost" onClick={() => (onDailyChase ? onDailyChase() : onChallenge?.())}><Plane size={16} /> Play The Daily Chase (3D Globe)</button>
          </div>
        </div>
      </section>
      )}

      <section className="expedition-daily" aria-labelledby="daily-title">
        <div className="expedition-daily-visual"><LandmarkImage landmark={featured} className="expedition-photo" /><span className="expedition-daily-stamp"><Compass size={36} strokeWidth={1} /><span>A NEW PERSPECTIVE<br />EVERY DAY</span></span></div>
        <div className="expedition-daily-copy"><p className="expedition-eyebrow">02 / TODAY’S AUDIO STORY</p><h2 id="daily-title">One place.<br />A thousand<br /><em>new details.</em></h2><div className="expedition-daily-name"><span>{featured.city}, {featured.country}</span><h3>{featured.name}</h3><p>{featured.description.replace(/[.!?]$/, '')}. Discover the history, the people, and the details you might otherwise walk past.</p></div><div className="expedition-footsteps-actions"><button className="expedition-button expedition-button-lime" onClick={() => onLandmarkSelect(featured)} disabled={isLoading}><Headphones size={18} /> Open today’s audio guide <ArrowUpRight size={18} /></button><button type="button" className="expedition-footsteps-ghost" onClick={() => { trackUmami('flyover_opened', { landmark: featured.name, source: 'home_daily' }); setFlyoverTarget(featured); }}><Orbit size={16} /> 3D Orbit Flyover</button></div><p className="expedition-fine-print">AI-powered storytelling. A little more context for your curiosity.</p></div>
      </section>

      {todayFigure && (
      <section className="expedition-footsteps-banner" aria-labelledby="footsteps-home-title">
        <div className="expedition-footsteps-media">
          <img src={todayFigure.image} alt={todayFigure.name} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <span className="expedition-footsteps-badge">3D SPINNING GLOBE · {todayFigure.dateLabel.toUpperCase()}</span>
        </div>
        <div className="expedition-footsteps-copy">
          <p className="expedition-eyebrow">365 FOOTSTEPS OF HISTORY · 3D GLOBE TRAIL</p>
          <h2 id="footsteps-home-title">Follow {todayFigure.name} <em>across a 3D Earth.</em></h2>
          <p className="expedition-footsteps-hook">“{todayFigure.hook}”</p>
          <p className="expedition-footsteps-stops">{todayFigure.stops.map(s => s.place.split(',')[0]).join('  →  ')}</p>
          <div className="expedition-footsteps-actions">
            <button className="expedition-button expedition-button-lime" onClick={() => onFootsteps?.(todayFigure.slug)}><Globe2 size={18} /> Explore 3D Globe Trail <ArrowUpRight size={18} /></button>
            <button className="expedition-footsteps-ghost" onClick={() => onFootsteps?.('')}>Browse all 365 figures</button>
          </div>
        </div>
      </section>
      )}
      <HomeExplainerStrip onNavigate={onNavigate} onWatchAll={onWatch} />
      <GeonautsFieldLab onOpenConnections={onConnections} onOpenThroughTime={onThroughTime} onOpenChallenge={onWhereInWorld} onOpenEarthTwins={() => onEarthTwins?.("")} onOpenClassroom={onClassroom} />
      <section className="expedition-discoveries expedition-section" id="discoveries" aria-labelledby="discoveries-title">
        <div className="expedition-section-top"><p className="expedition-eyebrow dark-eyebrow">03 / FOLLOW YOUR CURIOSITY</p><span className="expedition-mono">{countries} COUNTRIES · ONE SHARED WORLD</span></div>
        <div className="expedition-section-heading"><h2 id="discoveries-title">Some places stay<br />with you <em>forever.</em></h2><div><p>Ancient footsteps. Impossible landscapes.<br />Ordinary moments in extraordinary places.<br />There’s a story waiting for you.</p><button className="expedition-text-link" onClick={onExplore}>Explore all {landmarks.length} places <ArrowUpRight size={17} /></button></div></div>
        <div className="expedition-browse-controls">
          <div className="expedition-collections" role="group" aria-label="Discovery collections">{collections.map(item => <button key={item} onClick={() => setCollection(item)} aria-pressed={collection === item}>{item}</button>)}</div>
          <label className="expedition-search"><Search size={17} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Where are you curious about?" aria-label="Search landmarks, cities, or countries" type="search" /></label>
        </div>
        <div className="expedition-place-grid" aria-live="polite">
          {filtered.map((place, index) => <button className="expedition-place" key={place.id} onClick={() => onLandmarkSelect(place)} disabled={isLoading}>
            <div className="expedition-place-image"><LandmarkImage landmark={homeImage(place)} className="expedition-photo" /><span className="expedition-place-number">{String(index + 1).padStart(2, '0')} / DISCOVERY</span><span className="expedition-place-open"><ArrowUpRight size={23} /></span><span className="expedition-place-audio"><Headphones size={13} /> AUDIO STORY</span></div>
            <div className="expedition-place-caption"><div><span>{place.country} / {place.category}</span><h3>{place.name}</h3></div><ArrowUpRight size={21} /></div>
          </button>)}
        </div>
        {!filtered.length && <div className="expedition-empty"><h3>A different direction, perhaps?</h3><p>No places match this search and collection. Try another destination or choose All discoveries.</p><button className="expedition-text-link" onClick={() => { setQuery(''); setCollection('All discoveries'); }}>Reset discoveries <ArrowRight size={16} /></button></div>}
      </section>

      <section className="expedition-plan expedition-section" aria-labelledby="plan-title"><div><p className="expedition-eyebrow dark-eyebrow">04 / TAKE IT ANYWHERE</p><h2 id="plan-title">Your pocket atlas.<br /><em>Every day.</em></h2><p>Play today’s photo mystery, spin the 3D Earth, and listen to landmark audio stories on the go—free on Android or in any classroom browser.</p><div className="expedition-plan-actions"><a className="expedition-button expedition-button-dark" href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}><Smartphone size={18} /> Get it on Google Play <ArrowUpRight size={18} /></a><button className="expedition-text-link" onClick={onTeachers || onClassroom}>Free for classrooms (Grades 6–12) <ArrowUpRight size={16} /></button></div></div><div className="expedition-route-art" aria-hidden="true"><svg viewBox="0 0 480 300" fill="none"><path d="M20 240C100 240 42 70 155 90S225 285 310 175 370 45 450 55" stroke="currentColor" strokeWidth="1.5" strokeDasharray="5 7" /><circle cx="20" cy="240" r="7" fill="currentColor" /><circle cx="155" cy="90" r="9" stroke="currentColor" /><circle cx="310" cy="175" r="9" stroke="currentColor" /><circle cx="450" cy="55" r="7" fill="currentColor" /></svg><span className="route-note route-note-one">3D EARTH ATLAS</span><span className="route-note route-note-two">DAILY PHOTO MYSTERY</span><Compass className="route-compass" size={76} strokeWidth={0.7} /></div></section>
      <footer className="expedition-footer"><div className="expedition-footer-brand"><Compass size={24} strokeWidth={1.2} /> GEONAUTS GUIDE</div><p>Stay curious. Go a little further. <span className="expedition-about-links"><a href="/sky">My Sky Right Now</a><a href="/voyages">Audio Voyages</a><a href="/meridian">Meridian Journey</a><a href="/explore/where-in-the-world/">365 Where in the World?</a><a href="/?view=chase">The Daily Chase</a><a href="/explore/">World Atlas</a><a href="/explore/footsteps/">365 Footsteps</a><a href="/explore/borders/">Borders &amp; Oddities</a><a href="/explore/today/">On This Day</a><a href="/?view=twins">Hometown Earth Twins</a><a href="/explore/classroom/">Classroom Bell-Ringer</a><a href="/explore/teachers/">School Partnerships</a><a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer">Google Play App</a><a href="?view=about">About & credits</a><a href="mailto:geonautsguide@gmail.com?subject=GeonautsGuide%20feedback">Feedback</a><a href="/privacy-policy.html">Privacy policy</a></span></p><span>© {new Date().getFullYear()} GEONAUTS GUIDE</span></footer>
      {isLoading && <div className="expedition-loading" role="status"><Compass size={22} className="expedition-loading-icon" /> Finding the story behind this place…</div>}
      {flyoverTarget && (
        <Suspense fallback={null}>
          <OrbitFlyover
            lat={flyoverTarget.coordinates.lat}
            lng={flyoverTarget.coordinates.lng}
            title={flyoverTarget.name}
            subtitle={flyoverTarget.city || ''}
            country={flyoverTarget.country || ''}
            onClose={() => setFlyoverTarget(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
