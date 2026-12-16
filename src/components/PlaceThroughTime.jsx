import { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Compass, Headphones, Menu, Pause, Clock3 } from 'lucide-react';
import places from '../data/through-time.json';
import credits from '../data/connection-credits.json';
import { findWhyHereCity } from '../utils/whyHere';
import useStoryAudio from '../hooks/useStoryAudio';
import './PlaceThroughTime.css';
const plain = value => (value || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');

function Picture({ image, label, date, title, type, src }) {
  const credit = credits[image];
  return <figure className="tt-picture"><div className="tt-image"><img src={src} alt={`${title} · ${date}`} fetchPriority="high"/><span>{label}</span></div><figcaption><span className="tt-date">{date}</span><h3>{title}</h3>{type && <p>{type}</p>}<a href={credit.source} target="_blank" rel="noreferrer">Image record & credit <ArrowUpRight size={13}/></a></figcaption></figure>;
}

export default function PlaceThroughTime({ initialCity, onHome, onWhyHere, onOpenMenu }) {
  const [index, setIndex] = useState(() => Math.max(0, places.findIndex(p => p.id === initialCity)));
  const [era, setEra] = useState(0), [view, setView] = useState('both');
  const audio = useStoryAudio(), city = places[index], chapter = city.eras[era];
  const related = findWhyHereCity(city.id);
  const move = next => { audio.reset(); setIndex(next); setEra(0); const url = new URL(window.location.href); url.searchParams.set('view','throughtime'); url.searchParams.set('city',places[next].id); window.history.replaceState({},'',url); };
  const narration = `${city.name}. ${city.title} ${city.deck} ${city.eras.map(e => `${e[0]}. ${e[1]}. ${e[2]}`).join(' ')} What changed? ${city.changed} What persisted? ${city.persisted}`;
  return <div className="tt-page"><header className="tt-header"><button className="tt-brand" onClick={onHome}><Compass size={30} strokeWidth={1.2}/><span>GEONAUTS<small>GUIDE</small></span></button><span>DISCOVER THE CONNECTIONS.</span><div className="tt-header-actions">{onOpenMenu && <button type="button" className="tt-home" onClick={onOpenMenu}><Menu size={15}/> All Guides</button>}<button className="tt-home" onClick={onHome}><ArrowLeft size={15}/> Back to the guide</button></div></header>
    <main><section className="tt-intro"><div><p className="tt-eyebrow">03 / A PLACE THROUGH TIME</p><h1>Same place.<br/><em>A different world.</em></h1></div><div><Clock3 size={34} strokeWidth={1}/><p>Look beyond the present.<br/>Follow the turning points.<br/>Find the thread that endured.</p><span className="tt-preview">{places.length} CITIES · MANY CHAPTERS</span></div></section>
    <div className="tt-picker">
      <label htmlFor="through-time-city">Choose a city</label>
      <select id="through-time-city" value={index} onChange={event => move(Number(event.target.value))}>
        {places.map((place, position) => (
          <option key={place.id} value={position}>{place.name} · {place.country}</option>
        ))}
      </select>
      <div className="tt-picker-controls">
        <span aria-live="polite">{index + 1} / {places.length}</span>
        <button type="button" aria-label="Previous city" onClick={() => move((index - 1 + places.length) % places.length)}><ArrowLeft size={16}/></button>
        <button type="button" aria-label="Next city" onClick={() => move((index + 1) % places.length)}><ArrowRight size={16}/></button>
      </div>
    </div>
    <section className="tt-city-heading"><div><p className="tt-eyebrow">{city.name.toUpperCase()} / {city.country.toUpperCase()}</p><h2>{city.title}</h2><p>{city.deck}</p></div><button className="tt-audio" onClick={()=>audio.toggle(narration)} disabled={audio.state==='loading'}>{audio.state==='playing'?<Pause size={17}/>:<Headphones size={17}/>} {audio.state==='loading'?'Preparing audio…':audio.state==='playing'?'Pause story':audio.state==='paused'?'Resume story':'Listen to the journey'}</button></section>
    {audio.error && <p className="tt-audio-error" role="alert">{audio.error}</p>}
    <section className="tt-comparison" aria-label={`${city.name} historical and later views`}><div className="tt-compare-toolbar"><p className="tt-eyebrow">01 / TWO WINDOWS INTO A CITY</p><div role="group" aria-label="Image comparison view">{[['both','Side by side'],['archive','Archive'],['modern',city.modernDate ? 'Later view' : 'Present day']].map(([id,label])=><button key={id} aria-pressed={view===id} onClick={()=>setView(id)}>{label}</button>)}</div></div><div className={`tt-pair ${view!=='both'?'tt-single':''}`}>{view!=='modern' && <Picture image={city.archiveImage} src={city.archivePath} label="THE ARCHIVE" date={city.archiveDate} title={city.archiveTitle} type={city.archiveType}/>} {view!=='archive' && <Picture image={city.modernCredit} src={city.modernPath} label={city.modernDate ? "LATER VIEW" : "PRESENT-DAY VIEW"} date={city.modernDate || "Present-day photograph"} title={city.modernTitle}/>}</div><p className="tt-view-note">Two views of the same city, often from different viewpoints or districts. They are not aligned images of one exact scene. Archival dates refer to the image record; present-day views are not a live feed.</p><div className="tt-notice"><span>LOOK CLOSER</span><p>{city.notice}</p></div></section>
    <section className="tt-timeline"><div className="tt-section-heading"><p className="tt-eyebrow">02 / THE TURNING POINTS</p><h2>Move through<br/><em>the story.</em></h2><p>Choose an era to read its place in the longer journey. The archive image above represents only its labelled period.</p></div><div className="tt-timeline-content"><div className="tt-era-tabs" role="tablist" aria-label={`${city.name} timeline`}>{city.eras.map((e,i)=><button key={e[0]} id={`era-tab-${i}`} role="tab" aria-selected={i===era} aria-controls="era-panel" tabIndex={i===era?0:-1} onKeyDown={event=>{const direction={ArrowRight:1,ArrowLeft:-1,Home:-i,End:city.eras.length-1-i}[event.key];if(direction!==undefined){event.preventDefault();const next=(i+direction+city.eras.length)%city.eras.length;setEra(next);document.getElementById(`era-tab-${next}`)?.focus();}}} onClick={()=>setEra(i)}><span>0{i+1}</span><strong>{e[0]}</strong><small>{e[1]}</small></button>)}</div><article className="tt-era-panel" role="tabpanel" id="era-panel" aria-labelledby={`era-tab-${era}`}><span className="tt-era-number">0{era+1}</span><p className="tt-eyebrow">{chapter[0]}</p><h3>{chapter[1]}</h3><p>{chapter[2]}</p><div><button onClick={()=>setEra((era+city.eras.length-1)%city.eras.length)} aria-label="Previous era"><ArrowLeft size={18}/></button><span>{era+1} / {city.eras.length}</span><button onClick={()=>setEra((era+1)%city.eras.length)} aria-label="Next era"><ArrowRight size={18}/></button></div></article></div></section>
    <section className="tt-threads"><p className="tt-eyebrow">03 / CHANGE AND CONTINUITY</p><div><article><span>WHAT CHANGED</span><h2>A different role.<br/><em>A different rhythm.</em></h2><p>{city.changed}</p></article><article><span>WHAT PERSISTED</span><h2>A thread through<br/><em>the centuries.</em></h2><p>{city.persisted}</p></article></div></section>
    <section className="tt-evidence"><div><p className="tt-eyebrow">04 / FOLLOW THE EVIDENCE</p><h2>The past has sources.</h2><p>Short, source-linked accounts, with original archival imagery. Synthetic narration reads the written journey.</p>{city.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.name}<ArrowUpRight size={14}/></a>)}</div><details><summary>Image dates, creators & licences</summary>{[[city.archiveImage,city.archiveDate],[city.modernCredit,city.modernDate || 'Present-day view']].map(([key,date])=>{const c=credits[key];return <article key={key}><h3>{date}</h3><p>{plain(c.Artist) || 'Creator: see original record'}</p><a href={c.source} target="_blank" rel="noreferrer">Original file record<ArrowUpRight size={13}/></a><a href={c.LicenseUrl || c.source} target="_blank" rel="noreferrer">{c.LicenseShortName}<ArrowUpRight size={13}/></a><p>Resized for display. The image viewer preserves the full image within its frame.</p></article>;})}</details></section>
    <section className="tt-next"><div><p className="tt-eyebrow">KEEP THE CONNECTION GOING</p><h2>Now ask:<br/><em>why here?</em></h2></div><button onClick={()=>onWhyHere(related?.id || '')}>{related ? `Explore ${city.name}’s setting` : 'Explore more city settings'}<ArrowUpRight size={18}/></button><button onClick={()=>{move((index+1)%places.length);window.scrollTo({top:0,behavior:'instant'});}}>Another place, another time<ArrowRight size={18}/></button></section>
    </main><footer className="tt-footer"><span>GEONAUTS GUIDE</span><a href="?view=about">About & credits</a><span>ONE WORLD. MANY CHAPTERS.</span></footer></div>;
}
