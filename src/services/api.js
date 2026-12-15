import { apiUrl } from './backend';
// PathFinder API Services

export const fetchWikipediaSummary = async (query) => {
  try {
    // Initialize pageTitle with the original query
    let pageTitle = query;
    
    // Try exact match first
    let summaryRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query.replace(/ /g, '_'))}`
    );
    
    // If exact match fails, search with filters
    if (!summaryRes.ok) {
      const searchRes = await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*`
      );
      
      if (!searchRes.ok) {
        console.warn(`Wikipedia search failed: ${searchRes.status}`);
        return null;
      }
      
      const searchData = await searchRes.json();
      
      if (!searchData.query.search.length) return null;
      
      // Filter out disambiguation pages, court cases, and prefer actual places
      pageTitle = searchData.query.search[0].title;
      for (const result of searchData.query.search) {
        const title = result.title.toLowerCase();
        const snippet = result.snippet.toLowerCase();
        
        // Skip court cases, legal articles, disambiguation pages
        if (title.includes('vs.') || title.includes('v.') || 
            title.includes('(disambiguation)') ||
            snippet.includes('court case') || 
            snippet.includes('litigation')) {
          continue;
        }
        
        // Prefer results that mention building, monument, temple, etc.
        if (snippet.includes('building') || snippet.includes('monument') || 
            snippet.includes('temple') || snippet.includes('palace') ||
            snippet.includes('located in') || snippet.includes('situated')) {
          pageTitle = result.title;
          break;
        }
      }
      
      console.log('Wikipedia found:', pageTitle);
      summaryRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle.replace(/ /g, '_'))}`
      );
    }
    
    if (!summaryRes.ok) {
      console.warn(`Wikipedia summary failed: ${summaryRes.status} - Rate limited or not found`);
      return null;
    }
    
    const wikiData = await summaryRes.json();
    
    // Add coordinates if available from Wikipedia
    if (wikiData.coordinates) {
      wikiData.lat = wikiData.coordinates.lat;
      wikiData.lng = wikiData.coordinates.lon;
      console.log('Using Wikipedia coordinates:', wikiData.lat, wikiData.lng);
    } else {
      console.warn('No coordinates in Wikipedia data for:', pageTitle);
    }
    
    return wikiData;
  } catch (error) {
    console.error("Wikipedia fetch error:", error);
    return null;
  }
};

const narrationMemoryCache = new Map();
const NARRATION_STORAGE_PREFIX = 'geonauts_narration_v1:';

function readCachedNarration(id) {
  if (!id) return null;
  if (narrationMemoryCache.has(id)) return narrationMemoryCache.get(id);
  try {
    const raw = window.sessionStorage?.getItem(NARRATION_STORAGE_PREFIX + id);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.narration) {
      narrationMemoryCache.set(id, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage errors (private mode / quota)
  }
  return null;
}

function writeCachedNarration(id, data) {
  if (!id || !data?.narration) return;
  narrationMemoryCache.set(id, data);
  if (data.fallback) return;
  try {
    window.sessionStorage?.setItem(NARRATION_STORAGE_PREFIX + id, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

function ensureSentence(text) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

export function buildLocalFallbackNarration(landmark, wiki = null) {
  const title = landmark?.name || 'This landmark';
  const place = [landmark?.city, landmark?.country].filter(Boolean).join(', ');
  const description = (landmark?.description || '').trim();
  const significance = (landmark?.significance || '').trim();
  const year = landmark?.year || '';
  const height = landmark?.height || '';
  const didYouKnow = Array.isArray(landmark?.didYouKnow) ? landmark.didYouKnow.filter(Boolean) : [];
  const explorerNotes = landmark?.explorerNotes || null;
  const wikiExtract = (wiki?.extract || '').trim();

  const paragraphs = [];
  const intro = [];
  if (place) {
    const cleanDesc = description ? description.charAt(0).toLowerCase() + description.slice(1).replace(/[.!?]+$/, '') : '';
    intro.push(`${title} is located in ${place}${cleanDesc ? ` and is known as ${cleanDesc}` : ''}.`);
  } else if (description) {
    const cleanDesc = description.charAt(0).toLowerCase() + description.slice(1).replace(/[.!?]+$/, '');
    intro.push(`${title} is ${cleanDesc}.`);
  } else {
    intro.push(`${title} is one of the world's notable landmarks.`);
  }
  if (year && height) intro.push(`Its history traces to ${year}, with a scale of ${height}.`);
  else if (year) intro.push(`Its history traces to ${year}.`);
  else if (height) intro.push(`It reaches a scale of ${height}.`);
  if (significance) intro.push(ensureSentence(significance));
  paragraphs.push(intro.join(' '));

  if (wikiExtract && !paragraphs[0].toLowerCase().includes(wikiExtract.slice(0, 40).toLowerCase())) {
    paragraphs.push(ensureSentence(wikiExtract));
  }
  if (didYouKnow.length) {
    paragraphs.push(`A few notable details about ${title}: ${didYouKnow.slice(0, 3).map(ensureSentence).join(' ')}`);
  }
  if (explorerNotes?.bestTimeToVisit || explorerNotes?.travelTip) {
    const tips = [
      explorerNotes.bestTimeToVisit ? `If you visit ${title}, the best time to go is ${explorerNotes.bestTimeToVisit.replace(/[.!?]+$/, '')}.` : '',
      explorerNotes.travelTip ? ensureSentence(explorerNotes.travelTip) : '',
    ].filter(Boolean).join(' ');
    if (tips) paragraphs.push(tips);
  }
  return paragraphs.filter(Boolean).join('\n\n');
}

export const generateNarration = async (locationName, wikiContext, wikipediaPage, landmarkContext = null) => {
  const response = await fetch(apiUrl('/api/narration'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pathId: 'monument-app', locationId: locationName.toLowerCase().replace(/\s+/g, '-'),
      locationTitle: locationName, wikipediaPage: wikipediaPage || locationName,
      wikiContext, ...landmarkContext,
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Narration request failed (${response.status}).`);
  if (!data.narration) throw new Error('The server returned an empty narration.');
  return data;
};

export const getLandmarkNarration = async (landmark) => {
  const cacheId = landmark?.id || landmark?.name?.toLowerCase().replace(/\s+/g, '-');
  const cached = readCachedNarration(cacheId);
  if (cached) return cached;

  if (landmark?.id) {
    try {
      const response = await fetch(apiUrl(`/api/narration?id=${encodeURIComponent(landmark.id)}`));
      const data = await response.json().catch(() => ({}));
      if (response.ok && data?.narration) {
        writeCachedNarration(cacheId, data);
        return data;
      }
    } catch {
      // Fall through to local curated fallback below
    }
  }

  try {
    const wiki = await fetchWikipediaSummary(landmark.name);
    const landmarkContext = Object.fromEntries(
      ['name', 'description', 'significance', 'year', 'category', 'country', 'city', 'height']
        .map((key) => [key === 'name' ? 'landmarkName' : key, landmark[key]])
    );
    const data = await generateNarration(
      landmark.name,
      wiki?.extract || landmark.description,
      landmark.wikipediaPage || landmark.name.replace(/ /g, '_'),
      landmarkContext
    );
    writeCachedNarration(cacheId, data);
    return data;
  } catch {
    const wiki = await fetchWikipediaSummary(landmark.name).catch(() => null);
    return {
      success: true,
      locationId: cacheId,
      locationTitle: landmark.name,
      narration: buildLocalFallbackNarration(landmark, wiki),
      historicalContext: wiki,
      audioContent: null,
      fallback: true,
    };
  }
};

export const geocodeLocation = async (query) => {
  try {
    // API key loaded via .env.local
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyDLcDOKopyll9ByGplOcQ6sEUx3CYbLphU';
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${apiKey}`
    );
    const data = await res.json();
    
    console.log('Geocoding response:', data); // Debug log
    
    if (data.status === 'OK') {
      const result = data.results[0];
      return {
        lat: result.geometry.location.lat,
        lng: result.geometry.location.lng,
        name: result.formatted_address
      };
    }
    
    console.error('Geocoding failed:', data.status, data.error_message);
    return null;
  } catch (error) {
    console.error("Geocoding error:", error);
    return null;
  }
};
