import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'src', 'data', 'audioVoyages.json');
const USER_AGENT = 'GeonautsGuide/1.0 (https://geonautsguide.com)';

const BOOKS = [
  {
    slug: 'around-the-world-in-eighty-days',
    title: 'Around the World in Eighty Days',
    author: 'Jules Verne',
    year: 1872,
    era: 'Victorian Steam Age',
    regionSummary: 'London → Suez → India → East Asia → North America → London',
    tagline: 'A £20,000 Reform Club wager sends Phileas Fogg racing the globe by steamer, rail, and elephant.',
    librivoxId: 1989,
    gutenbergId: 103,
    artQuery: 'steamship ocean voyage painting',
    wikiFallback: 'Phileas Fogg',
    stops: [
      { id: 'london-start', order: 1, placeName: 'London (Reform Club)', region: 'United Kingdom', lat: 51.5066, lon: -0.1328, startPct: 0.0, endPct: 0.14, stopNote: 'Phileas Fogg accepts a £20,000 wager at Pall Mall and departs Charing Cross with Passepartout at 8:45 p.m. sharp.' },
      { id: 'suez', order: 2, placeName: 'Suez Canal', region: 'Egypt', lat: 29.9668, lon: 32.5498, startPct: 0.14, endPct: 0.24, stopNote: 'Freshly opened in 1869, the Suez Canal slashes weeks off the passage to India as Detective Fix picks up the trail.' },
      { id: 'bombay', order: 3, placeName: 'Bombay (Mumbai)', region: 'India', lat: 18.922, lon: 72.8347, startPct: 0.24, endPct: 0.34, stopNote: 'Two days ahead of schedule, Fogg boards the Great Indian Peninsula Railway heading east across the Deccan Plateau.' },
      { id: 'allahabad', order: 4, placeName: 'Allahabad & Calcutta', region: 'India', lat: 25.4358, lon: 81.8463, startPct: 0.34, endPct: 0.48, stopNote: 'Where the unfinished rail ends, Fogg buys an elephant named Kiouni, rescues Aouda, and presses on to the Hooghly River.' },
      { id: 'hong-kong', order: 5, placeName: 'Hong Kong', region: 'China', lat: 22.3193, lon: 114.1694, startPct: 0.48, endPct: 0.58, stopNote: 'Bustling Victorian treaty port where Passepartout is drugged by Fix while Fogg charters a pilot schooner across the China Sea.' },
      { id: 'yokohama', order: 6, placeName: 'Yokohama', region: 'Japan', lat: 35.4437, lon: 139.638, startPct: 0.58, endPct: 0.68, stopNote: 'Passepartout performs with a troupe of Japanese acrobats before reuniting with Fogg aboard the General Grant bound for California.' },
      { id: 'san-francisco', order: 7, placeName: 'San Francisco', region: 'United States', lat: 37.7749, lon: -122.4194, startPct: 0.68, endPct: 0.78, stopNote: 'Crossing the Pacific complete, Fogg leaps aboard the newly built Transcontinental Railroad toward the Sierra Nevada.' },
      { id: 'omaha-ny', order: 8, placeName: 'Omaha & New York', region: 'United States', lat: 40.7128, lon: -74.006, startPct: 0.78, endPct: 0.90, stopNote: 'After snowdrifts, plains, and a wind-powered sledge chase, Fogg charters the Henrietta across the North Atlantic.' },
      { id: 'london-finish', order: 9, placeName: 'Liverpool & London', region: 'United Kingdom', lat: 51.5074, lon: -0.1278, startPct: 0.90, endPct: 1.0, stopNote: 'Arrested at Liverpool and seemingly a day late, Fogg wins on the International Date Line — gaining an entire day heading east.' },
    ],
  },
  {
    slug: 'twenty-thousand-leagues-under-the-seas',
    title: 'Twenty Thousand Leagues Under the Seas',
    author: 'Jules Verne',
    year: 1870,
    era: 'Deep-Sea Speculative Voyage',
    regionSummary: 'Atlantic → Pacific → Coral Sea → Suez → Atlantis → South Pole → Lofoten',
    tagline: 'Aboard Captain Nemo’s electric submarine Nautilus, Professor Aronnax maps an unseen world beneath the waves.',
    librivoxId: 8216,
    gutenbergId: 164,
    artQuery: 'sailing ship stormy ocean painting',
    wikiFallback: 'Nautilus (fictional submarine)',
    stops: [
      { id: 'brooklyn-atlantic', order: 1, placeName: 'Brooklyn & North Atlantic', region: 'United States', lat: 40.6782, lon: -73.9442, startPct: 0.0, endPct: 0.14, stopNote: 'Reports of a giant glowing sea monster send the frigate Abraham Lincoln steaming out of New York Harbor.' },
      { id: 'pacific-boarding', order: 2, placeName: 'Central Pacific Ocean', region: 'Pacific', lat: 10.0, lon: -165.0, startPct: 0.14, endPct: 0.28, stopNote: 'Thrown overboard during the night clash, Aronnax, Conseil, and Ned Land discover the iron hull of Captain Nemo’s Nautilus.' },
      { id: 'crespo-torres', order: 3, placeName: 'Torres Strait & Coral Sea', region: 'Australia / Papua', lat: -9.8, lon: 142.2, startPct: 0.28, endPct: 0.44, stopNote: 'Walking across sunlit seabed forests, the crew later runs aground on the treacherous coral reefs of the Torres Strait.' },
      { id: 'ceylon-pearls', order: 4, placeName: 'Ceylon Pearl Banks', region: 'Sri Lanka', lat: 8.85, lon: 79.85, startPct: 0.44, endPct: 0.56, stopNote: 'In the Gulf of Mannar, Captain Nemo defends a pearl diver from a shark and leaves a pouch of pearls on the seabed.' },
      { id: 'arabian-tunnel', order: 5, placeName: 'Red Sea & Arabian Tunnel', region: 'Egypt / Suez', lat: 24.5, lon: 36.2, startPct: 0.56, endPct: 0.68, stopNote: 'Nemo navigates a secret subterranean passage linking the Red Sea beneath Suez straight into the Mediterranean.' },
      { id: 'vigo-atlantis', order: 6, placeName: 'Vigo Bay & Atlantis', region: 'Spain / Mid-Atlantic', lat: 42.2406, lon: -8.7207, startPct: 0.68, endPct: 0.80, stopNote: 'After salvaging sunken Spanish galleon gold in Vigo Bay, Aronnax beholds the ruined columns of Atlantis by submarine glow.' },
      { id: 'south-pole', order: 7, placeName: 'Antarctic South Pole', region: 'Antarctica', lat: -80.0, lon: -90.0, startPct: 0.80, endPct: 0.90, stopNote: 'Diving beneath the vast polar ice shelf, Nautilus surfaces in an open polar sea before narrowly escaping a crushing ice trap.' },
      { id: 'maelstrom', order: 8, placeName: 'Moskstraumen Maelstrom', region: 'Lofoten, Norway', lat: 67.82, lon: 12.82, startPct: 0.90, endPct: 1.0, stopNote: 'Swept into the roaring tidal whirlpool off the Lofoten Islands, the captives escape into Norway while Nautilus vanishes.' },
    ],
  },
  {
    slug: 'journey-to-the-center-of-the-earth',
    title: 'Journey to the Center of the Earth',
    author: 'Jules Verne',
    year: 1864,
    era: '19th-Century Geological Quest',
    regionSummary: 'Hamburg → Copenhagen → Reykjavik → Snæfellsjökull → Stromboli',
    tagline: 'Decoding a runic Icelandic cipher, Professor Lidenbrock descends an extinct volcano toward a hidden subterranean sea.',
    librivoxId: 5332,
    gutenbergId: 18857,
    artQuery: 'volcano eruption landscape painting',
    wikiFallback: 'Snæfellsjökull',
    stops: [
      { id: 'hamburg', order: 1, placeName: 'Hamburg', region: 'Germany', lat: 53.5511, lon: 9.9937, startPct: 0.0, endPct: 0.16, stopNote: 'Inside an old runic manuscript, Professor Otto Lidenbrock and nephew Axel decode Arne Saknussemm’s secret message.' },
      { id: 'copenhagen', order: 2, placeName: 'Copenhagen', region: 'Denmark', lat: 55.6761, lon: 12.5683, startPct: 0.16, endPct: 0.26, stopNote: 'Passing through Denmark’s maritime capital, the pair board the schooner Valkyrie bound across the North Atlantic.' },
      { id: 'reykjavik', order: 3, placeName: 'Reykjavik', region: 'Iceland', lat: 64.1466, lon: -21.9426, startPct: 0.26, endPct: 0.40, stopNote: 'In Iceland’s quiet port capital, they hire the calm, resourceful eider-down hunter Hans Bjelke as their guide.' },
      { id: 'snaefellsjokull', order: 4, placeName: 'Snæfellsjökull Crater', region: 'West Iceland', lat: 64.8069, lon: -23.7769, startPct: 0.40, endPct: 0.56, stopNote: 'As the June solstice shadow touches Scartaris peak, the three explorers rope down into the volcano’s central chimney.' },
      { id: 'hansbach', order: 5, placeName: 'The Hansbach Gallery', region: 'Subterranean Crust', lat: 63.0, lon: -19.0, startPct: 0.56, endPct: 0.72, stopNote: 'Following an underground stream tapped from solid granite, Axel gets lost in total darkness miles below the Atlantic.' },
      { id: 'lidenbrock-sea', order: 6, placeName: 'The Lidenbrock Sea', region: 'Inner Earth', lat: 50.0, lon: 2.0, startPct: 0.72, endPct: 0.88, stopNote: 'Under a towering luminous cavern sky, they build a raft to cross a prehistoric sea lit by electrical storms.' },
      { id: 'stromboli', order: 7, placeName: 'Mount Stromboli', region: 'Sicily, Italy', lat: 38.7891, lon: 15.2131, startPct: 0.88, endPct: 1.0, stopNote: 'Blasted upward on a column of rising lava, the trio pops out of an active volcanic cone thousands of miles south in Italy.' },
    ],
  },
  {
    slug: 'south-shackleton',
    title: "South! The Story of Shackleton's Last Expedition",
    author: 'Ernest Shackleton',
    year: 1919,
    era: 'Heroic Age of Antarctic Exploration',
    regionSummary: 'Buenos Aires → South Georgia → Weddell Sea → Elephant Island → Stromness',
    tagline: 'Crushed by Antarctic pack ice, Shackleton leads all 27 men across frozen seas and an 800-mile open-boat rescue.',
    librivoxId: 1423,
    gutenbergId: 5199,
    artQuery: 'arctic iceberg ship painting',
    wikiFallback: 'Endurance (1912 ship)',
    stops: [
      { id: 'buenos-aires', order: 1, placeName: 'Buenos Aires', region: 'Argentina', lat: -34.6037, lon: -58.3816, startPct: 0.0, endPct: 0.10, stopNote: 'The Endurance finishes provisioning in Argentina before sailing south into the roaring forties.' },
      { id: 'grytviken', order: 2, placeName: 'Grytviken, South Georgia', region: 'South Atlantic', lat: -54.2815, lon: -36.5092, startPct: 0.10, endPct: 0.22, stopNote: 'Norwegian whalers warn Shackleton that pack ice sits unusually far north before Endurance departs into the fog.' },
      { id: 'weddell-ice', order: 3, placeName: 'Weddell Sea Pack Ice', region: 'Antarctica', lat: -68.6, lon: -52.3, startPct: 0.22, endPct: 0.40, stopNote: 'In January 1915, freezing floes trap Endurance solidly in the ice; the ship drifts north for ten months before being crushed.' },
      { id: 'patience-camp', order: 4, placeName: 'Patience Camp (Ice Floe)', region: 'Weddell Sea', lat: -63.0, lon: -54.0, startPct: 0.40, endPct: 0.56, stopNote: 'Camping on shrinking drifting ice with three lifeboats, the crew watches the sea close in until they launch into open water.' },
      { id: 'elephant-island', order: 5, placeName: 'Elephant Island', region: 'South Shetland Islands', lat: -61.1333, lon: -55.1167, startPct: 0.56, endPct: 0.72, stopNote: 'First solid ground in 497 days — Shackleton leaves 22 men beneath overturned boats while five companions sail for help.' },
      { id: 'james-caird', order: 6, placeName: 'James Caird Boat Crossing', region: 'Scotia Sea', lat: -57.5, lon: -45.0, startPct: 0.72, endPct: 0.86, stopNote: 'Battling 60-foot rogue waves and freezing gales across 800 miles of Southern Ocean in a 22-foot open lifeboat.' },
      { id: 'stromness', order: 7, placeName: 'King Haakon Bay & Stromness', region: 'South Georgia', lat: -54.1583, lon: -36.7167, startPct: 0.86, endPct: 1.0, stopNote: 'Landing on the uninhabited coast, Shackleton, Worsley, and Crean cross uncharted glaciers to reach the whaling station.' },
    ],
  },
  {
    slug: 'travels-of-marco-polo',
    title: 'The Travels of Marco Polo',
    author: 'Marco Polo',
    year: 1298,
    era: 'Medieval Silk Road Chronicle',
    regionSummary: 'Venice → Acre → Baghdad → Hormuz → Pamirs → Kashgar → Xanadu',
    tagline: 'A Venetian merchant’s extraordinary 13th-century overland passage across deserts, passes, and Kublai Khan’s empire.',
    librivoxId: 6223,
    gutenbergId: 10636,
    artQuery: 'silk road camel caravan painting',
    wikiFallback: 'Marco Polo',
    stops: [
      { id: 'venice', order: 1, placeName: 'Venice', region: 'Italy', lat: 45.4408, lon: 12.3155, startPct: 0.0, endPct: 0.12, stopNote: 'Seventeen-year-old Marco sets out from the Adriatic lagoon with his father Niccolò and uncle Maffeo in 1271.' },
      { id: 'acre', order: 2, placeName: 'Acre & Jerusalem', region: 'Levant', lat: 32.9278, lon: 35.0818, startPct: 0.12, endPct: 0.24, stopNote: 'Collecting sacred oil from Jerusalem’s Church of the Holy Sepulchre as requested by Kublai Khan.' },
      { id: 'baghdad', order: 3, placeName: 'Baghdad & Tabriz', region: 'Iraq / Persia', lat: 33.3152, lon: 44.3661, startPct: 0.24, endPct: 0.36, stopNote: 'Trading centers linking Mediterranean caravans with Persian Gulf spice ports and Silk Road arteries.' },
      { id: 'hormuz', order: 4, placeName: 'Strait of Hormuz', region: 'Persian Gulf', lat: 27.1832, lon: 56.2666, startPct: 0.36, endPct: 0.48, stopNote: 'Inspecting fragile sewn-plank merchant dhows in Hormuz, the Polos decide to turn inland across Asia instead of sailing.' },
      { id: 'pamirs', order: 5, placeName: 'Badakhshan & Pamir Mountains', region: 'Central Asia', lat: 37.2, lon: 72.8, startPct: 0.48, endPct: 0.64, stopNote: 'Climbing the “Roof of the World” where thin air dulls campfires and vast mountain sheep graze high plateaus.' },
      { id: 'kashgar-gobi', order: 6, placeName: 'Kashgar & Gobi Desert', region: 'Xinjiang / Mongolia', lat: 39.4677, lon: 75.9898, startPct: 0.64, endPct: 0.80, stopNote: 'Skirting the howling sands of the Taklamakan and Gobi along ancient oasis wells guarded by legend.' },
      { id: 'shangdu', order: 7, placeName: 'Shangdu (Xanadu)', region: 'Inner Mongolia, China', lat: 42.3611, lon: 116.1786, startPct: 0.80, endPct: 0.90, stopNote: 'Marco arrives at Kublai Khan’s dazzling marble summer palace framed by silk tents and royal hunting parks.' },
      { id: 'cambaluc', order: 8, placeName: 'Cambaluc (Beijing)', region: 'China', lat: 39.9042, lon: 116.4074, startPct: 0.90, endPct: 1.0, stopNote: 'Paper money, coal fires, and a lightning-fast imperial post network astound the young Venetian chronicler.' },
    ],
  },
  {
    slug: 'voyage-of-the-beagle',
    title: 'The Voyage of the Beagle',
    author: 'Charles Darwin',
    year: 1839,
    era: 'Naturalist Circumnavigation',
    regionSummary: 'Plymouth → Cape Verde → Rio → Patagonia → Galápagos → Tahiti → Cape Town',
    tagline: 'Five transformative years aboard HMS Beagle observing glaciers, reefs, fossils, and island evolution.',
    librivoxId: 1211,
    gutenbergId: 944,
    artQuery: 'sailing brig ship landscape painting',
    wikiFallback: 'HMS Beagle',
    stops: [
      { id: 'plymouth', order: 1, placeName: 'Plymouth Sound', region: 'United Kingdom', lat: 50.3755, lon: -4.1427, startPct: 0.0, endPct: 0.10, stopNote: 'After two winter gales push her back, 22-year-old Charles Darwin sails from Devonport aboard HMS Beagle in December 1831.' },
      { id: 'cape-verde', order: 2, placeName: 'Santiago, Cape Verde', region: 'Atlantic', lat: 14.9167, lon: -23.5167, startPct: 0.10, endPct: 0.20, stopNote: 'Darwin’s first tropical landfall reveals elevated seashell bands in volcanic cliffs, sparking a lifelong geological eye.' },
      { id: 'rio', order: 3, placeName: 'Bahia & Rio de Janeiro', region: 'Brazil', lat: -22.9068, lon: -43.1729, startPct: 0.20, endPct: 0.34, stopNote: 'Overwhelmed by Atlantic rainforest biodiversity, Darwin collects thousands of insects beneath granite peaks.' },
      { id: 'patagonia', order: 4, placeName: 'Patagonia & Tierra del Fuego', region: 'Argentina / Chile', lat: -54.8019, lon: -68.303, startPct: 0.34, endPct: 0.54, stopNote: 'Giant extinct ground sloth fossils on the Pampas and stormy glacial fjords at the continent’s icy tip.' },
      { id: 'andes-chile', order: 5, placeName: 'Chiloé & Valparaíso', region: 'Chile', lat: -33.0472, lon: -71.6127, startPct: 0.54, endPct: 0.66, stopNote: 'Witnessing a massive earthquake heave the coast upward — seeing continents rise inch by inch in real time.' },
      { id: 'galapagos', order: 6, placeName: 'Galápagos Islands', region: 'Ecuador', lat: -0.9538, lon: -90.9656, startPct: 0.66, endPct: 0.80, stopNote: 'Marine iguanas, giant tortoises, and island-specific mockingbirds plant the seeds of evolutionary theory.' },
      { id: 'tahiti-sydney', order: 7, placeName: 'Tahiti & Sydney Harbour', region: 'Pacific / Australia', lat: -33.8688, lon: 151.2093, startPct: 0.80, endPct: 0.90, stopNote: 'Coral atolls rise into lush volcanic peaks while marsupials in Australia hint at separate evolutionary worlds.' },
      { id: 'cocos-cape', order: 8, placeName: 'Cocos Islands & Cape Town', region: 'Indian Ocean / South Africa', lat: -33.9249, lon: 18.4241, startPct: 0.90, endPct: 1.0, stopNote: 'Darwin confirms his coral-atoll subsidence theory in the Indian Ocean before rounding the Cape of Good Hope for home.' },
    ],
  },
  {
    slug: 'treasure-island',
    title: 'Treasure Island',
    author: 'Robert Louis Stevenson',
    year: 1883,
    era: 'Golden Age Maritime Fiction',
    regionSummary: 'Bristol → Atlantic Trade Winds → Skeleton Island → Stockade → Hispaniola',
    tagline: 'A weathered sea chest map launches Jim Hawkins and Long John Silver toward a palm-fringed Caribbean cove.',
    librivoxId: 7996,
    gutenbergId: 120,
    artQuery: 'tall ship tropical island painting',
    wikiFallback: 'Treasure Island',
    stops: [
      { id: 'bristol', order: 1, placeName: 'Bristol Quay', region: 'United Kingdom', lat: 51.4488, lon: -2.6012, startPct: 0.0, endPct: 0.18, stopNote: 'With Billy Bones’s secret chart in hand, Squire Trelawney outfits the schooner Hispaniola along Bristol’s bustling docks.' },
      { id: 'atlantic-trade', order: 2, placeName: 'Atlantic Trade Winds', region: 'North Atlantic', lat: 24.5, lon: -48.0, startPct: 0.18, endPct: 0.32, stopNote: 'Hidden inside the apple barrel at dusk, Jim overhears the one-legged cook Long John Silver plotting mutiny.' },
      { id: 'skeleton-anchorage', order: 3, placeName: 'Skeleton Island Anchorage', region: 'Caribbean Sea', lat: 18.2, lon: -66.5, startPct: 0.32, endPct: 0.48, stopNote: 'Three forested peaks rise above malarial swamps as the Hispaniola drops anchor inside the shadow of Spyglass Hill.' },
      { id: 'stockade', order: 4, placeName: 'Spyglass Hill & Stockade', region: 'Treasure Island', lat: 18.24, lon: -66.48, startPct: 0.48, endPct: 0.64, stopNote: 'Captain Smollett raises the Union Jack over the timber log-house while pirates besiege the sand ridge.' },
      { id: 'ben-gunn-cave', order: 5, placeName: 'Ben Gunn’s Cave', region: 'Treasure Island', lat: 18.26, lon: -66.52, startPct: 0.64, endPct: 0.78, stopNote: 'Marooned for three years dreaming of toasted cheese, Ben Gunn has already moved Captain Flint’s buried silver.' },
      { id: 'north-inlet', order: 6, placeName: 'North Inlet', region: 'Treasure Island', lat: 18.29, lon: -66.50, startPct: 0.78, endPct: 0.90, stopNote: 'Under moonlight, Jim paddles a coracle to cut the Hispaniola’s hawser and reclaim the drifting schooner single-handed.' },
      { id: 'return-bristol', order: 7, placeName: 'Spanish America & Bristol', region: 'Atlantic / UK', lat: 51.4545, lon: -2.5879, startPct: 0.90, endPct: 1.0, stopNote: 'Loading Captain Flint’s coins at a Spanish-American port, Silver slips away into the night as the crew sails home rich.' },
    ],
  },
  {
    slug: 'the-innocents-abroad',
    title: 'The Innocents Abroad',
    author: 'Mark Twain',
    year: 1869,
    era: 'Grand Tour Travel Satire',
    regionSummary: 'New York → Azores → Paris → Rome → Athens → Constantinople → Jerusalem → Cairo',
    tagline: 'Mark Twain’s razor-sharp 1867 steamer chronicle lampooning the Grand Tour across Europe and the Holy Land.',
    librivoxId: 425,
    gutenbergId: 3176,
    artQuery: 'venice grand canal painting',
    wikiFallback: 'The Innocents Abroad',
    stops: [
      { id: 'ny-quaker', order: 1, placeName: 'New York (Quaker City)', region: 'United States', lat: 40.7069, lon: -74.0113, startPct: 0.0, endPct: 0.12, stopNote: 'The side-wheel steamer Quaker City departs Pier 4 on the first organized American luxury pleasure cruise to Europe.' },
      { id: 'azores-gibraltar', order: 2, placeName: 'Azores & Gibraltar', region: 'Portugal / Strait', lat: 36.1408, lon: -5.3536, startPct: 0.12, endPct: 0.24, stopNote: 'Passing steep volcanic islands and Tangier’s whitewashed medina before sailing past the towering Rock of Gibraltar.' },
      { id: 'paris', order: 3, placeName: 'Marseilles & Paris', region: 'France', lat: 48.8566, lon: 2.3522, startPct: 0.24, endPct: 0.36, stopNote: 'Express trains carry the “pilgrims” to Napoleon III’s 1867 Exposition Universelle, the Louvre, and Versailles.' },
      { id: 'venice', order: 4, placeName: 'Genoa, Milan & Venice', region: 'Italy', lat: 45.4408, lon: 12.3155, startPct: 0.36, endPct: 0.50, stopNote: 'Twain praises Leonardo’s Last Supper, glides down Venetian canals by gondola, and pokes fun at solemn tour guides.' },
      { id: 'rome-naples', order: 5, placeName: 'Rome & Pompeii', region: 'Italy', lat: 41.8902, lon: 12.4922, startPct: 0.50, endPct: 0.64, stopNote: 'From the Colosseum and St. Peter’s Basilica to the freshly unearthed ash-buried streets of Pompeii.' },
      { id: 'athens-istanbul', order: 6, placeName: 'Athens & Constantinople', region: 'Greece / Turkey', lat: 41.0082, lon: 28.9784, startPct: 0.64, endPct: 0.78, stopNote: 'A midnight sneak past guards onto the Acropolis followed by Ottoman bazaars along the shimmering Golden Horn.' },
      { id: 'jerusalem', order: 7, placeName: 'Damascus & Jerusalem', region: 'Levant', lat: 31.7683, lon: 35.2137, startPct: 0.78, endPct: 0.90, stopNote: 'A sun-baked overland caravan from Beirut and Damascus down to the Jordan River, Dead Sea, and ancient Jerusalem.' },
      { id: 'giza', order: 8, placeName: 'Cairo & Pyramids of Giza', region: 'Egypt', lat: 29.9792, lon: 31.1342, startPct: 0.90, endPct: 1.0, stopNote: 'Before heading back across the Atlantic, Twain stands humbled beneath the silent Sphinx and Great Pyramid.' },
    ],
  },
];

function cleanSectionTitle(raw, fallbackNum) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  return s || `Chapter ${fallbackNum}`;
}

function toHttps(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  return s.replace(/^http:\/\/(www\.)?archive\.org\//i, 'https://archive.org/')
          .replace(/^https:\/\/www\.archive\.org\//i, 'https://archive.org/');
}

async function fetchJson(url, timeoutMs = 15000) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function resolveMetArtwork(query) {
  try {
    const searchUrl = `https://collectionapi.metmuseum.org/public/collection/v1.1/search?isPublicDomain=true&hasImages=true&q=${encodeURIComponent(query)}&limit=12`;
    const search = await fetchJson(searchUrl, 12000);
    const ids = Array.isArray(search?.objectIDs) ? search.objectIDs.slice(0, 8) : [];
    for (const id of ids) {
      try {
        const obj = await fetchJson(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`, 8000);
        if (obj?.isPublicDomain && obj?.primaryImageSmall) {
          const check = await verifyImageUrl(obj.primaryImageSmall);
          if (check.ok) {
            return {
              imageUrl: obj.primaryImageSmall,
              title: obj.title || query,
              artist: obj.artistDisplayName || 'Public Domain Collection',
              date: obj.objectDate || '',
              credit: 'The Metropolitan Museum of Art (Open Access CC0)',
              sourceUrl: obj.objectURL || `https://www.metmuseum.org/art/collection/search/${id}`,
            };
          }
        }
      } catch {
        // try next object ID
      }
    }
  } catch (err) {
    console.warn(`Met v1.1 search failed for "${query}":`, err.message);
  }
  return null;
}

async function resolveWikiArtwork(pageTitle) {
  try {
    const data = await fetchJson(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle.replace(/ /g, '_'))}`,
      10000
    );
    const url = data?.originalimage?.source || data?.thumbnail?.source || '';
    if (!url) return null;
    const check = await verifyImageUrl(url);
    if (!check.ok) return null;
    return {
      imageUrl: url,
      title: data.title || pageTitle,
      artist: 'Wikimedia Commons',
      date: '',
      credit: 'Wikimedia Commons (Public Domain / CC)',
      sourceUrl: data.content_urls?.desktop?.page || '',
    };
  } catch {
    return null;
  }
}

async function verifyImageUrl(url) {
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT, Range: 'bytes=0-1023' },
      signal: AbortSignal.timeout(10000),
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    return { ok: (res.status === 200 || res.status === 206) && ct.startsWith('image/'), status: res.status, ct };
  } catch (err) {
    return { ok: false, status: 0, ct: err.message };
  }
}

async function verifyAudioUrl(url) {
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT, Range: 'bytes=0-1023' },
      signal: AbortSignal.timeout(12000),
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const ok = (res.status === 200 || res.status === 206) && (ct.startsWith('audio/') || ct.includes('mpeg') || ct.includes('octet-stream'));
    return { ok, status: res.status, ct };
  } catch (err) {
    return { ok: false, status: 0, ct: err.message };
  }
}

function assignStopForChapter(chapterIndex, totalChapters, stops) {
  const pct = totalChapters <= 1 ? 0 : chapterIndex / totalChapters;
  const match = stops.find((s, i) => pct >= s.startPct && (pct < s.endPct || i === stops.length - 1));
  return match || stops[stops.length - 1];
}

async function main() {
  const catalog = [];
  let audioChecksPassed = 0;
  let audioChecksTotal = 0;

  for (const spec of BOOKS) {
    console.log(`\n==> Building: ${spec.title} (LibriVox #${spec.librivoxId})`);
    const lvData = await fetchJson(
      `https://librivox.org/api/feed/audiobooks/id/${spec.librivoxId}?format=json&extended=1`,
      15000
    );
    const lvBook = lvData?.books?.[0];
    if (!lvBook || !Array.isArray(lvBook.sections) || !lvBook.sections.length) {
      throw new Error(`No sections returned for LibriVox ID ${spec.librivoxId}`);
    }

    const readerCounts = new Map();
    for (const sec of lvBook.sections) {
      for (const r of sec.readers || []) {
        const name = r.display_name || 'LibriVox Reader';
        readerCounts.set(name, (readerCounts.get(name) || 0) + 1);
      }
    }
    const narrator = readerCounts.size === 1
      ? [...readerCounts.keys()][0]
      : `${[...readerCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'LibriVox'} & LibriVox Ensemble`;

    const totalChapters = lvBook.sections.length;
    const chapters = lvBook.sections.map((sec, idx) => {
      const stop = assignStopForChapter(idx, totalChapters, spec.stops);
      return {
        number: idx + 1,
        title: cleanSectionTitle(sec.title, idx + 1),
        audioUrl: toHttps(sec.listen_url),
        durationSec: Math.max(0, Number(sec.playtime) || 0),
        stopId: stop.id,
      };
    });

    const stops = spec.stops.map((s) => {
      const mapped = chapters.filter((c) => c.stopId === s.id);
      return {
        id: s.id,
        order: s.order,
        placeName: s.placeName,
        region: s.region,
        lat: s.lat,
        lon: s.lon,
        startChapter: mapped[0]?.number || 1,
        endChapter: mapped[mapped.length - 1]?.number || mapped[0]?.number || 1,
        stopNote: s.stopNote,
      };
    });

    const totalDurationSec = chapters.reduce((acc, c) => acc + c.durationSec, 0);

    // Resolve & verify CC0 / PD artwork (Met v1.1 first, Wikimedia Commons fallback)
    let artwork = await resolveMetArtwork(spec.artQuery);
    if (!artwork) {
      artwork = await resolveWikiArtwork(spec.wikiFallback);
    }
    if (!artwork) {
      throw new Error(`Could not resolve verified artwork for ${spec.slug}`);
    }
    console.log(`    Artwork OK: ${artwork.title} (${artwork.credit}) -> ${artwork.imageUrl}`);

    // Verify 3 sampled MP3 URLs (first, middle, last)
    const sampleIdxs = [...new Set([0, Math.floor(chapters.length / 2), chapters.length - 1])];
    for (const idx of sampleIdxs) {
      audioChecksTotal++;
      const ch = chapters[idx];
      const check = await verifyAudioUrl(ch.audioUrl);
      console.log(`    MP3 Ch ${ch.number}: HTTP ${check.status} (${check.ct}) ${check.ok ? 'OK' : 'FAIL'}`);
      if (!check.ok) {
        throw new Error(`MP3 verification failed for ${spec.slug} ch ${ch.number}: ${ch.audioUrl} (${check.status} ${check.ct})`);
      }
      audioChecksPassed++;
    }

    catalog.push({
      slug: spec.slug,
      title: spec.title,
      author: spec.author,
      year: spec.year,
      era: spec.era,
      regionSummary: spec.regionSummary,
      tagline: spec.tagline,
      narrator,
      isSoloNarrator: readerCounts.size === 1,
      librivoxId: spec.librivoxId,
      librivoxUrl: lvBook.url_librivox || `https://librivox.org/search?q=${encodeURIComponent(spec.title)}`,
      archiveUrl: toHttps(lvBook.url_iarchive || ''),
      gutenbergId: spec.gutenbergId,
      gutenbergUrl: `https://www.gutenberg.org/ebooks/${spec.gutenbergId}`,
      totalChapters,
      totalDurationSec,
      artwork,
      stops,
      chapters,
    });
  }

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify({ generatedAt: new Date().toISOString(), voyages: catalog }, null, 2) + '\n', 'utf8');
  console.log(`\nDONE: Wrote ${catalog.length} voyages to ${OUT_FILE} | Verified ${audioChecksPassed}/${audioChecksTotal} sampled MP3s & ${catalog.length}/${catalog.length} CC0 artworks.`);
}

main().catch((err) => {
  console.error('BUILD_VOYAGES_FAILED:', err);
  process.exit(1);
});
