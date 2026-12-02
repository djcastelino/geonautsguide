// Curated offline global & US cities dataset for "Your Hometown's Earth Twins"
// Compact, zero-latency in Android Play Store TWA & offline PWA mode.
// Format: [name, region/country, continent, lat, lng, climate, koppen, note]
export const RAW_CITIES = [
  // North America — Major US & Canada
  ["New York City", "USA", "North America", 40.7128, -74.006, "Humid Subtropical", "Cfa", "Tidal harbor at the mouth of the Hudson River"],
  ["Los Angeles", "USA", "North America", 34.0522, -118.2437, "Mediterranean", "Csb", "Coastal basin ringed by the San Gabriel Mountains"],
  ["Chicago", "USA", "North America", 41.8781, -87.6298, "Humid Continental", "Dfa", "Portage linking the Great Lakes to the Mississippi watershed"],
  ["Houston", "USA", "North America", 29.7604, -95.3698, "Humid Subtropical", "Cfa", "Gulf coastal plain connected by Buffalo Bayou ship channel"],
  ["Phoenix", "USA", "North America", 33.4484, -112.074, "Hot Desert", "BWh", "Sonoran Desert valley fed by ancient Salt River canals"],
  ["Philadelphia", "USA", "North America", 39.9526, -75.1652, "Humid Subtropical", "Cfa", "Fall-line port between the Delaware and Schuylkill rivers"],
  ["San Antonio", "USA", "North America", 29.4241, -98.4936, "Humid Subtropical", "Cfa", "Spring-fed oasis along the Balcones Escarpment"],
  ["San Diego", "USA", "North America", 32.7157, -117.1611, "Semi-Arid Coastal", "BSk", "Deep natural bay sheltered by Point Loma"],
  ["Dallas", "USA", "North America", 32.7767, -96.797, "Humid Subtropical", "Cfa", "Blackland Prairie crossroads at the Trinity River ford"],
  ["Austin", "USA", "North America", 30.2672, -97.7431, "Humid Subtropical", "Cfa", "Where Texas Hill Country limestone meets the Colorado River"],
  ["Seattle", "USA", "North America", 47.6062, -122.3321, "Oceanic / Marine", "Csb", "Glacier-carved Puget Sound fjord shadowed by Mount Rainier"],
  ["San Francisco", "USA", "North America", 37.7749, -122.4194, "Mediterranean", "Csb", "Peninsula guarding the Golden Gate tidal strait"],
  ["Denver", "USA", "North America", 39.7392, -104.9903, "Semi-Arid Steppe", "BSk", "Mile-high plains gateway below the Rocky Mountain Front Range"],
  ["Boston", "USA", "North America", 42.3601, -71.0589, "Humid Continental", "Dfa", "Glaciated peninsula enclosing Massachusetts Bay"],
  ["Washington, D.C.", "USA", "North America", 38.9072, -77.0369, "Humid Subtropical", "Cfa", "Fall-line capital at the tidal head of the Potomac River"],
  ["Miami", "USA", "North America", 25.7617, -80.1918, "Tropical Monsoon", "Am", "Limestone ridge between Biscayne Bay and the Everglades"],
  ["Atlanta", "USA", "North America", 33.749, -84.388, "Humid Subtropical", "Cfa", "Piedmont rail terminus perched on the Eastern Continental Divide"],
  ["Minneapolis", "USA", "North America", 44.9778, -93.265, "Humid Continental", "Dfa", "Built around St. Anthony Falls, the Mississippi's only major waterfall"],
  ["Detroit", "USA", "North America", 42.3314, -83.0458, "Humid Continental", "Dfa", "Strategic strait linking Lake Huron to Lake Erie"],
  ["Portland", "USA", "North America", 45.5152, -122.6784, "Oceanic / Marine", "Csb", "Willamette-Columbia river confluence framed by Cascade volcanoes"],
  ["Las Vegas", "USA", "North America", 36.1699, -115.1398, "Hot Desert", "BWh", "Mojave Desert artesian spring basin"],
  ["Reno", "USA", "North America", 39.5296, -119.8138, "Cold Semi-Arid", "BSk", "High desert basin sitting farther west than Los Angeles"],
  ["Salt Lake City", "USA", "North America", 40.7608, -111.891, "Cold Semi-Arid", "BSk", "Wasatch Range bench overlooking remnants of ancient Lake Bonneville"],
  ["New Orleans", "USA", "North America", 29.9511, -90.0715, "Humid Subtropical", "Cfa", "Crescent bend natural levee commanding the Mississippi Delta"],
  ["Nashville", "USA", "North America", 36.1627, -86.7816, "Humid Subtropical", "Cfa", "Limestone Cumberland River basin along historic Natchez Trace"],
  ["Charlotte", "USA", "North America", 35.2271, -80.8431, "Humid Subtropical", "Cfa", "Carolina Piedmont trade crossroads on the Great Wagon Road"],
  ["Raleigh", "USA", "North America", 35.7796, -78.6382, "Humid Subtropical", "Cfa", "Piedmont ridge planned between coastal plain and Blue Ridge"],
  ["Orlando", "USA", "North America", 28.5383, -81.3792, "Humid Subtropical", "Cfa", "Central Florida karst lake plain"],
  ["Tampa", "USA", "North America", 27.9506, -82.4572, "Humid Subtropical", "Cfa", "Broad Gulf estuary sheltered by Pinellas Peninsula"],
  ["Pittsburgh", "USA", "North America", 40.4406, -79.9959, "Humid Continental", "Dfa", "Golden Triangle where Allegheny and Monongahela form the Ohio"],
  ["Cleveland", "USA", "North America", 41.4993, -81.6944, "Humid Continental", "Dfa", "Cuyahoga River mouth linking Lake Erie iron and coal"],
  ["Columbus", "USA", "North America", 39.9612, -82.9988, "Humid Continental", "Dfa", "Central Ohio plain at the Scioto-Olentangy confluence"],
  ["Indianapolis", "USA", "North America", 39.7684, -86.1581, "Humid Continental", "Dfa", "Planned crossroads along the historic National Road"],
  ["Kansas City", "USA", "North America", 39.0997, -94.5786, "Humid Subtropical", "Cfa", "Big bend of the Missouri River launching the Santa Fe and Oregon trails"],
  ["St. Louis", "USA", "North America", 38.627, -90.1994, "Humid Subtropical", "Cfa", "Gateway bluff just south of the Missouri-Mississippi confluence"],
  ["Baltimore", "USA", "North America", 39.2904, -76.6122, "Humid Subtropical", "Cfa", "Inland Chesapeake tidewater harbor closest to the Midwest"],
  ["Richmond", "USA", "North America", 37.5407, -77.436, "Humid Subtropical", "Cfa", "James River fall line where ocean ships met rapids"],
  ["Charleston", "USA", "North America", 32.7765, -79.9311, "Humid Subtropical", "Cfa", "Lowcountry peninsula where the Ashley and Cooper rivers meet"],
  ["Savannah", "USA", "North America", 32.0809, -81.0912, "Humid Subtropical", "Cfa", "High sandy bluff overlooking the Savannah River estuary"],
  ["Honolulu", "USA", "North America", 21.3069, -157.8583, "Tropical Savanna", "Aw", "Volcanic Pacific harbor on Oahu's leeward shore"],
  ["Anchorage", "USA", "North America", 61.2181, -149.9003, "Subarctic", "Dsc", "Cook Inlet glacial plain beneath the Chugach Mountains"],
  ["Albuquerque", "USA", "North America", 35.0844, -106.6504, "Cold Semi-Arid", "BSk", "High-altitude Rio Grande rift valley below the Sandia Mountains"],
  ["Tucson", "USA", "North America", 32.2226, -110.9747, "Hot Desert", "BWh", "Sky-island desert basin surrounded by five mountain ranges"],
  ["Sacramento", "USA", "North America", 38.5816, -121.4944, "Mediterranean", "Csa", "Central Valley confluence of the Sacramento and American rivers"],
  ["San Jose", "USA", "North America", 37.3382, -121.8863, "Mediterranean", "Csb", "Santa Clara Valley tucked behind the Santa Cruz Mountains"],
  ["Buffalo", "USA", "North America", 42.8864, -78.8784, "Humid Continental", "Dfb", "Erie Canal terminus beside Niagara Falls"],
  ["Portland, ME", "USA", "North America", 43.6591, -70.2568, "Humid Continental", "Dfb", "Granite Casco Bay harbor — closest US region to Africa"],
  ["Toronto", "Canada", "North America", 43.6532, -79.3832, "Humid Continental", "Dfb", "Protected Lake Ontario harbor sheltered by Toronto Islands"],
  ["Montreal", "Canada", "North America", 45.5017, -73.5673, "Humid Continental", "Dfb", "St. Lawrence River island port at the same latitude as Venice"],
  ["Vancouver", "Canada", "North America", 49.2827, -123.1207, "Oceanic / Marine", "Cfb", "Deep ice-free Pacific fjord port beneath the Coast Mountains"],
  ["Calgary", "Canada", "North America", 51.0447, -114.0719, "Humid Continental", "Dfb", "Bow River foothills warmed by winter Chinook winds"],
  ["Ottawa", "Canada", "North America", 45.4215, -75.6972, "Humid Continental", "Dfb", "Timber-river capital where the Rideau Canal joins the Ottawa"],
  ["Halifax", "Canada", "North America", 44.6488, -63.5752, "Humid Continental", "Dfb", "One of the world's deepest ice-free Atlantic harbors"],
  ["Mexico City", "Mexico", "North America", 19.4326, -99.1332, "Subtropical Highland", "Cwb", "2,240m volcanic valley once holding Aztec Lake Texcoco"],
  ["Guadalajara", "Mexico", "North America", 20.6597, -103.3496, "Subtropical Highland", "Cwa", "Atemajac Valley plateau in western Mexico"],
  ["Monterrey", "Mexico", "North America", 25.6866, -100.3161, "Hot Semi-Arid", "BSh", "Industrial mountain pass framed by Cerro de la Silla"],
  ["Havana", "Cuba", "North America", 23.1136, -82.3666, "Tropical Savanna", "Aw", "Bottle-necked Caribbean harbor guarding the Florida Straits"],
  ["San Juan", "Puerto Rico", "North America", 18.4655, -66.1057, "Tropical Monsoon", "Am", "Walled Atlantic islet commanding Caribbean trade winds"],
  ["Panama City", "Panama", "North America", 8.9824, -79.5199, "Tropical Savanna", "Aw", "Pacific canal terminus sitting east of its Atlantic entrance"],
  ["San José", "Costa Rica", "North America", 9.9281, -84.0907, "Tropical Savanna", "Aw", "Central Valley plateau ringed by active volcanoes"],

  // South America
  ["São Paulo", "Brazil", "South America", -23.5505, -46.6333, "Humid Subtropical", "Cfa", "High plateau perched right on the Tropic of Capricorn"],
  ["Rio de Janeiro", "Brazil", "South America", -22.9068, -43.1729, "Tropical Savanna", "Aw", "Granite monoliths framing Guanabara Bay"],
  ["Brasília", "Brazil", "South America", -15.7975, -47.8919, "Tropical Savanna", "Aw", "Planned modernist capital on the Central Highlands"],
  ["Buenos Aires", "Argentina", "South America", -34.6037, -58.3816, "Humid Subtropical", "Cfa", "Broad Río de la Plata estuary — near-antipode of Shanghai"],
  ["Mendoza", "Argentina", "South America", -32.8895, -68.8458, "Cold Desert", "BWk", "Andean rain-shadow oasis irrigated by snowmelt canals"],
  ["Ushuaia", "Argentina", "South America", -54.8019, -68.303, "Tundra / Subpolar", "ET", "Southernmost city on Earth along the Beagle Channel"],
  ["Santiago", "Chile", "South America", -33.4489, -70.6693, "Mediterranean", "Csb", "Central Valley framed by the snowcapped Andes"],
  ["Valparaíso", "Chile", "South America", -33.0472, -71.6127, "Mediterranean", "Csb", "Amphitheater Pacific port cooled by the Humboldt Current"],
  ["Punta Arenas", "Chile", "South America", -53.1638, -70.9171, "Subpolar Oceanic", "Cfc", "Wind-swept gateway overlooking the Strait of Magellan"],
  ["Lima", "Peru", "South America", -12.0464, -77.0428, "Hot Desert", "BWh", "Virtually rainless coastal desert cooled by Pacific upwelling"],
  ["Cusco", "Peru", "South America", -13.5319, -71.9675, "Subtropical Highland", "Cwb", "3,400m Andean valley that anchored the Inca Empire"],
  ["Bogotá", "Colombia", "South America", 4.711, -74.0721, "Subtropical Highland", "Cfb", "Perpetual spring on a 2,640m equatorial Andean plateau"],
  ["Medellín", "Colombia", "South America", 6.2476, -75.5658, "Tropical Rainforest", "Af", "Aburrá mountain valley known for year-round mild temperatures"],
  ["Quito", "Ecuador", "South America", -0.1807, -78.4678, "Subtropical Highland", "Cfb", "2,850m Andean capital just 25 km south of the Equator"],
  ["Montevideo", "Uruguay", "South America", -34.9011, -56.1645, "Humid Subtropical", "Cfa", "Atlantic headland watching the mouth of the Río de la Plata"],
  ["La Paz", "Bolivia", "South America", -16.4897, -68.1193, "Subtropical Highland", "Cwb", "World's highest seat of government carved into an Andean canyon"],
  ["Caracas", "Venezuela", "South America", 10.4806, -66.9036, "Tropical Savanna", "Aw", "Narrow mountain valley separated from the Caribbean by El Ávila"],
  ["Manaus", "Brazil", "South America", -3.119, -60.0217, "Tropical Monsoon", "Am", "Deep Amazon port at the Meeting of Waters (Rio Negro & Solimões)"],
  ["Recife", "Brazil", "South America", -8.0476, -34.877, "Tropical Monsoon", "Am", "Reef-sheltered easternmost bulge of South America"],

  // Europe
  ["London", "United Kingdom", "Europe", 51.5072, -0.1276, "Oceanic / Marine", "Cfb", "Tidal Thames crossing on the Prime Meridian (0° longitude)"],
  ["Edinburgh", "United Kingdom", "Europe", 55.9533, -3.1883, "Oceanic / Marine", "Cfb", "Extinct volcanic crags warmed by North Atlantic Drift"],
  ["Dublin", "Ireland", "Europe", 53.3498, -6.2603, "Oceanic / Marine", "Cfb", "River Liffey bay sheltered by the Wicklow Mountains"],
  ["Paris", "France", "Europe", 48.8566, 2.3522, "Oceanic / Marine", "Cfb", "Île de la Cité ford across the fertile Seine Basin"],
  ["Marseille", "France", "Europe", 43.2965, 5.3698, "Mediterranean", "Csa", "Limestone calanque port founded by Greek sailors in 600 BCE"],
  ["Madrid", "Spain", "Europe", 40.4168, -3.7038, "Mediterranean", "Csa", "Europe's highest major capital — rare land antipode of New Zealand"],
  ["Barcelona", "Spain", "Europe", 41.3874, 2.1686, "Mediterranean", "Csa", "Coastal plain squeezed between Collserola Ridge and the sea"],
  ["Seville", "Spain", "Europe", 37.3891, -5.9845, "Mediterranean", "Csa", "Inland Guadalquivir port that financed the Age of Sail"],
  ["Lisbon", "Portugal", "Europe", 38.7223, -9.1393, "Mediterranean", "Csa", "Seven hills overlooking Europe's westernmost major estuary"],
  ["Rome", "Italy", "Europe", 41.9028, 12.4964, "Mediterranean", "Csa", "Tiber River island crossing at the exact same latitude as Chicago"],
  ["Venice", "Italy", "Europe", 45.4408, 12.3155, "Humid Subtropical", "Cfa", "Adriatic lagoon islands sharing Montreal's 45.5° N parallel"],
  ["Milan", "Italy", "Europe", 45.4642, 9.19, "Humid Subtropical", "Cfa", "Po Valley hub guarding the Alpine passes into northern Europe"],
  ["Naples", "Italy", "Europe", 40.8518, 14.2681, "Mediterranean", "Csa", "Volcanic bay beneath Mount Vesuvius on New York's parallel"],
  ["Berlin", "Germany", "Europe", 52.52, 13.405, "Oceanic / Marine", "Cfb", "Glacial Spree valley across the North European Plain"],
  ["Munich", "Germany", "Europe", 48.1351, 11.582, "Oceanic / Marine", "Cfb", "Isar River salt-route crossing north of the Bavarian Alps"],
  ["Amsterdam", "Netherlands", "Europe", 52.3676, 4.9041, "Oceanic / Marine", "Cfb", "Low-lying canal city engineered below mean sea level"],
  ["Brussels", "Belgium", "Europe", 50.8503, 4.3517, "Oceanic / Marine", "Cfb", "Senne Valley crossroads between Romance and Germanic Europe"],
  ["Zurich", "Switzerland", "Europe", 47.3769, 8.5417, "Oceanic / Marine", "Cfb", "Glacial Lake Zurich outlet guarding Alpine trade routes"],
  ["Vienna", "Austria", "Europe", 48.2082, 16.3738, "Oceanic / Marine", "Cfb", "Danube gateway where the Alps meet the Pannonian Basin"],
  ["Prague", "Czechia", "Europe", 50.0755, 14.4378, "Oceanic / Marine", "Cfb", "Vltava River meander ringed by Bohemian hills"],
  ["Warsaw", "Poland", "Europe", 52.2297, 21.0122, "Humid Continental", "Dfb", "Vistula escarpment on the open North European Plain"],
  ["Budapest", "Hungary", "Europe", 47.4979, 19.0402, "Humid Continental", "Dfb", "Thermal-spring limestone hills facing the Great Hungarian Plain"],
  ["Athens", "Greece", "Europe", 37.9838, 23.7275, "Mediterranean", "Csa", "Attica plain anchored by the limestone Acropolis"],
  ["Istanbul", "Turkey", "Europe", 41.0082, 28.9784, "Mediterranean", "Csa", "Bosphorus Strait straddling Europe and Asia"],
  ["Stockholm", "Sweden", "Europe", 59.3293, 18.0686, "Humid Continental", "Dfb", "14 Baltic archipelago islands locking Lake Mälaren"],
  ["Oslo", "Norway", "Europe", 59.9139, 10.7522, "Humid Continental", "Dfb", "Sheltered fjord head warmed far beyond its 60° N latitude"],
  ["Copenhagen", "Denmark", "Europe", 55.6761, 12.5683, "Oceanic / Marine", "Cfb", "Øresund Strait tollkeeper between the Baltic and North Sea"],
  ["Helsinki", "Finland", "Europe", 60.1699, 24.9384, "Humid Continental", "Dfb", "Granite Gulf of Finland peninsula with white summer nights"],
  ["Reykjavík", "Iceland", "Europe", 64.1466, -21.9426, "Subpolar Oceanic", "Cfc", "Geothermal capital right atop the Mid-Atlantic Ridge"],
  ["Moscow", "Russia", "Europe", 55.7558, 37.6173, "Humid Continental", "Dfb", "Forest-river portage linking the Volga, Don, and Baltic basins"],
  ["Kyiv", "Ukraine", "Europe", 50.4501, 30.5234, "Humid Continental", "Dfb", "High western bluffs commanding the Dnieper River"],
  ["Bucharest", "Romania", "Europe", 44.4268, 26.1025, "Humid Continental", "Dfa", "Wallachian Plain capital between the Carpathians and Danube"],

  // Asia
  ["Tokyo", "Japan", "Asia", 35.6762, 139.6503, "Humid Subtropical", "Cfa", "Kanto Plain megacity at the triple junction of 3 tectonic plates"],
  ["Kyoto", "Japan", "Asia", 35.0116, 135.7681, "Humid Subtropical", "Cfa", "Mountain-ringed basin chosen by classical geomancy"],
  ["Sapporo", "Japan", "Asia", 43.0618, 141.3545, "Humid Continental", "Dfa", "Snowiest major city on Earth despite sitting at Rome/Toronto's latitude"],
  ["Seoul", "South Korea", "Asia", 37.5665, 126.978, "Humid Continental", "Dwa", "Han River valley ringed by granite peaks"],
  ["Beijing", "China", "Asia", 39.9042, 116.4074, "Humid Continental", "Dwa", "North China Plain anchor guarding the Great Wall mountain passes"],
  ["Shanghai", "China", "Asia", 31.2304, 121.4737, "Humid Subtropical", "Cfa", "Yangtze Delta superport — near-antipode of Buenos Aires"],
  ["Hong Kong", "China", "Asia", 22.3193, 114.1694, "Humid Subtropical", "Cwa", "Deep volcanic Victoria Harbour on the South China Sea"],
  ["Taipei", "Taiwan", "Asia", 25.033, 121.5654, "Humid Subtropical", "Cfa", "Subtropical basin ringed by Tatun volcanic peaks"],
  ["Singapore", "Singapore", "Asia", 1.3521, 103.8198, "Tropical Rainforest", "Af", "Equatorial island chokepoint of the Strait of Malacca"],
  ["Bangkok", "Thailand", "Asia", 13.7563, 100.5018, "Tropical Savanna", "Aw", "Low alluvial Chao Phraya Delta just above sea level"],
  ["Hanoi", "Vietnam", "Asia", 21.0278, 105.8342, "Humid Subtropical", "Cwa", "Red River Delta capital shaped by monsoon seasons"],
  ["Ho Chi Minh City", "Vietnam", "Asia", 10.8231, 106.6297, "Tropical Savanna", "Aw", "Saigon River gateway north of the Mekong Delta"],
  ["Manila", "Philippines", "Asia", 14.5995, 120.9842, "Tropical Monsoon", "Am", "Sheltered volcanic bay launching the historic Pacific Galleon trade"],
  ["Jakarta", "Indonesia", "Asia", -6.2088, 106.8456, "Tropical Monsoon", "Am", "Java Sea delta port along the Sunda volcanic arc"],
  ["Kuala Lumpur", "Malaysia", "Asia", 3.139, 101.6869, "Tropical Rainforest", "Af", "Klang Valley tin-mining confluence framed by limestone hills"],
  ["Mumbai", "India", "Asia", 19.076, 72.8777, "Tropical Savanna", "Aw", "Seven Arabian Sea islands stitched into India's premier natural harbor"],
  ["New Delhi", "India", "Asia", 28.6139, 77.209, "Hot Semi-Arid", "BSh", "Yamuna corridor linking the Indus and Ganges river plains"],
  ["Bengaluru", "India", "Asia", 12.9716, 77.5946, "Tropical Savanna", "Aw", "920m Deccan granite plateau giving mild nights in tropical India"],
  ["Chennai", "India", "Asia", 13.0827, 80.2707, "Tropical Savanna", "Aw", "Coromandel Coast port cooled by Bay of Bengal breezes"],
  ["Kochi", "India", "Asia", 9.9312, 76.2673, "Tropical Monsoon", "Am", "Malabar Coast lagoon at the center of the ancient spice monsoon network"],
  ["Mangaluru", "India", "Asia", 12.9141, 74.856, "Tropical Monsoon", "Am", "Arabian Sea port between the Netravati and Gurupura rivers"],
  ["Hyderabad", "India", "Asia", 17.385, 78.4867, "Hot Semi-Arid", "BSh", "Deccan boulder plateau famous for historic diamond trade"],
  ["Kolkata", "India", "Asia", 22.5726, 88.3639, "Tropical Savanna", "Aw", "Hooghly River tidal port on the vast Ganges-Brahmaputra Delta"],
  ["Kathmandu", "Nepal", "Asia", 27.7172, 85.324, "Subtropical Highland", "Cwa", "Ancient Himalayan lakebed valley at 1,400m elevation"],
  ["Colombo", "Sri Lanka", "Asia", 6.9271, 79.8612, "Tropical Rainforest", "Af", "Indian Ocean maritime crossroads at the tip of South Asia"],
  ["Karachi", "Pakistan", "Asia", 24.8607, 67.0011, "Hot Desert", "BWh", "Natural Arabian Sea harbor just west of the Indus Delta"],
  ["Dhaka", "Bangladesh", "Asia", 23.8103, 90.4125, "Tropical Savanna", "Aw", "Buriganga River metropolis in Earth's largest river delta"],
  ["Dubai", "UAE", "Asia", 25.2048, 55.2708, "Hot Desert", "BWh", "Persian Gulf creek port linking Europe, Asia, and East Africa"],
  ["Riyadh", "Saudi Arabia", "Asia", 24.7136, 46.6753, "Hot Desert", "BWh", "Wadi Hanifah desert oasis on the Najd limestone plateau"],
  ["Jerusalem", "Israel", "Asia", 31.7683, 35.2137, "Mediterranean", "Csa", "Judean Mountain watershed ridge between Mediterranean and Dead Sea"],
  ["Amman", "Jordan", "Asia", 31.9454, 35.9284, "Cold Semi-Arid", "BSk", "Seven limestone hills along the ancient King's Highway"],
  ["Tehran", "Iran", "Asia", 35.6892, 51.389, "Cold Semi-Arid", "BSk", "High alluvial fans beneath the snowcapped Alborz Mountains"],
  ["Tashkent", "Uzbekistan", "Asia", 41.2995, 69.2401, "Mediterranean", "Csa", "Chirchiq River Silk Road oasis west of the Tian Shan"],
  ["Almaty", "Kazakhstan", "Asia", 43.222, 76.8512, "Humid Continental", "Dfa", "Apple-origin foothills beneath towering Trans-Ili Alatau peaks"],
  ["Ulaanbaatar", "Mongolia", "Asia", 47.8864, 106.9057, "Subarctic", "Dwc", "World's coldest national capital on the Tuul River steppe"],

  // Africa
  ["Cairo", "Egypt", "Africa", 30.0444, 31.2357, "Hot Desert", "BWh", "Apex where the Nile splits into its fertile Mediterranean delta"],
  ["Casablanca", "Morocco", "Africa", 33.5731, -7.5898, "Mediterranean", "Csa", "Atlantic coastal port cooled by the Canary Current"],
  ["Marrakech", "Morocco", "Africa", 31.6295, -7.9811, "Hot Semi-Arid", "BSh", "Caravan oasis beneath the snowcapped High Atlas Mountains"],
  ["Tunis", "Tunisia", "Africa", 36.8065, 10.1815, "Mediterranean", "Csa", "Beside ancient Carthage at the Mediterranean's narrowest waist"],
  ["Algiers", "Algeria", "Africa", 36.7538, 3.0588, "Mediterranean", "Csa", "Terraced white amphitheater facing the western Mediterranean"],
  ["Lagos", "Nigeria", "Africa", 6.5244, 3.3792, "Tropical Savanna", "Aw", "Barrier-island lagoon harbor on the Gulf of Guinea"],
  ["Accra", "Ghana", "Africa", 5.6037, -0.187, "Hot Semi-Arid", "BSh", "Atlantic coast sitting virtually on the Prime Meridian (0° W)"],
  ["Dakar", "Senegal", "Africa", 14.7167, -17.4677, "Hot Semi-Arid", "BSh", "Cap-Vert peninsula — westernmost point of mainland Africa"],
  ["Nairobi", "Kenya", "Africa", -1.2921, 36.8219, "Subtropical Highland", "Cfb", "1,795m highland rail hub just south of the Equator"],
  ["Addis Ababa", "Ethiopia", "Africa", 9.032, 38.7469, "Subtropical Highland", "Cwb", "2,355m plateau capital overlooking the East African Rift"],
  ["Dar es Salaam", "Tanzania", "Africa", -6.7924, 39.2083, "Tropical Savanna", "Aw", "Swahili Coast natural coral-reef harbor on the Indian Ocean"],
  ["Johannesburg", "South Africa", "Africa", -26.2041, 28.0473, "Subtropical Highland", "Cwb", "1,753m Highveld gold-reef ridge — world's largest city off a major river"],
  ["Cape Town", "South Africa", "Africa", -33.9249, 18.4241, "Mediterranean", "Csb", "Table Mountain amphitheater near the meeting of two oceans"],
  ["Durban", "South Africa", "Africa", -29.8587, 31.0218, "Humid Subtropical", "Cfa", "Subtropical Indian Ocean port warmed by the Agulhas Current"],
  ["Windhoek", "Namibia", "Africa", -22.5609, 17.0658, "Hot Semi-Arid", "BSh", "1,655m highland valley between the Namib and Kalahari deserts"],
  ["Antananarivo", "Madagascar", "Africa", -18.8792, 47.5079, "Subtropical Highland", "Cwb", "Granite hilltop capital of the island continent's highlands"],

  // Oceania
  ["Sydney", "Australia", "Oceania", -33.8688, 151.2093, "Humid Subtropical", "Cfa", "Drowned sandstone valley forming Earth's largest natural harbor"],
  ["Melbourne", "Australia", "Oceania", -37.8136, 144.9631, "Oceanic / Marine", "Cfb", "Port Phillip Bay metropolis famous for four seasons in one day"],
  ["Brisbane", "Australia", "Oceania", -27.4705, 153.026, "Humid Subtropical", "Cfa", "Winding coastal river plain framed by Moreton Bay"],
  ["Perth", "Australia", "Oceania", -31.9523, 115.8613, "Mediterranean", "Csa", "Swan River oasis — one of Earth's most isolated major cities"],
  ["Adelaide", "Australia", "Oceania", -34.9285, 138.6007, "Mediterranean", "Csb", "Parkland grid between the Mount Lofty Ranges and Gulf St Vincent"],
  ["Hobart", "Australia", "Oceania", -42.8821, 147.3272, "Oceanic / Marine", "Cfb", "Deep Derwent estuary beneath Mount Wellington in Tasmania"],
  ["Darwin", "Australia", "Oceania", -12.4634, 130.8456, "Tropical Savanna", "Aw", "Timor Sea monsoon harbor closer to Jakarta than Sydney"],
  ["Auckland", "New Zealand", "Oceania", -36.8509, 174.7645, "Oceanic / Marine", "Cfb", "Narrow volcanic isthmus touching both the Pacific and Tasman Sea"],
  ["Wellington", "New Zealand", "Oceania", -41.2865, 174.7762, "Oceanic / Marine", "Cfb", "World's southernmost national capital swept by Cook Strait winds"],
  ["Christchurch", "New Zealand", "Oceania", -43.532, 172.6306, "Oceanic / Marine", "Cfb", "Canterbury Plains gateway east of the Southern Alps"],
  ["Suva", "Fiji", "Oceania", -18.1416, 178.4419, "Tropical Rainforest", "Af", "South Pacific harbor just west of the International Date Line"]
];

export const WORLD_CITIES = RAW_CITIES.map(([name, country, continent, lat, lng, climate, koppen, note]) => ({
  id: `${name}-${country}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  country,
  continent,
  lat,
  lng,
  climate,
  koppen,
  note,
}));

export const TECTONIC_FEATURES = [
  { name: "San Andreas Transform Fault", type: "Pacific / North American Plate", lat: 35.8, lng: -120.4, detail: "Right-lateral strike-slip boundary sliding coastal California northwest at ~3.5 cm/year." },
  { name: "Cascadia Subduction Zone", type: "Juan de Fuca / North American Plate", lat: 46.2, lng: -124.8, detail: "Oceanic crust diving beneath the Pacific Northwest, fueling the Cascade volcanic arc." },
  { name: "Appalachian Ancient Suture", type: "Paleozoic Pangaea Collision Belt", lat: 37.5, lng: -80.2, detail: "Eroded roots of a Himalayan-scale range raised when Africa collided with North America 300M years ago." },
  { name: "New Madrid Seismic Zone", type: "Mid-Continent Ancient Rift", lat: 36.5, lng: -89.6, detail: "A 600-million-year-old failed continental rift buried beneath the Mississippi Valley." },
  { name: "Caribbean–North American Trench", type: "Puerto Rico Trench / Cayman Trough", lat: 19.7, lng: -67.5, detail: "Deepest point in the Atlantic Ocean (8,376 m), carving the Greater Antilles island arc." },
  { name: "Middle America Trench", type: "Cocos / North American Plate", lat: 16.5, lng: -99.8, detail: "Subduction trench powering Mexico's Trans-Mexican Volcanic Belt." },
  { name: "Peru–Chile Andean Trench", type: "Nazca / South American Plate", lat: -22.5, lng: -71.2, detail: "Rapid oceanic subduction uplifting the longest continental mountain range on Earth." },
  { name: "Mid-Atlantic Ridge", type: "Eurasian / North American Divergent Rift", lat: 64.0, lng: -20.5, detail: "Seafloor spreading ridge pulling Europe and North America apart by ~2.5 cm/year." },
  { name: "Alpine–Mediterranean Collision Zone", type: "African / Eurasian Plate", lat: 41.5, lng: 14.5, detail: "Northward push of Africa crumpling the Alps and powering Etna and Vesuvius." },
  { name: "North Anatolian Fault", type: "Anatolian / Eurasian Plate", lat: 40.8, lng: 31.2, detail: "Fast-moving transform fault squeezing Turkey westward between Arabia and Eurasia." },
  { name: "Dead Sea Transform Rift", type: "Arabian / African Plate", lat: 31.5, lng: 35.5, detail: "Pull-apart rift creating the lowest exposed land surface on Earth (−430 m)." },
  { name: "East African Rift Valley", type: "Nubian / Somali Plate", lat: -1.5, lng: 36.3, detail: "Active continental breakup slowly splitting eastern Africa toward a future ocean basin." },
  { name: "Himalayan Main Frontal Thrust", type: "Indian / Eurasian Plate", lat: 28.2, lng: 84.8, detail: "Ongoing continental collision still pushing Mount Everest upward by ~4 mm/year." },
  { name: "Japan Triple Junction", type: "Pacific / Philippine / Eurasian Plates", lat: 35.3, lng: 141.5, detail: "Three tectonic plates converging along the Japan Trench and Mount Fuji arc." },
  { name: "Sunda–Java Subduction Arc", type: "Indo-Australian / Eurasian Plate", lat: -7.8, lng: 108.5, detail: "Explosive volcanic arc stretching from Sumatra through Java to Bali." },
  { name: "Philippine Trench & Ring of Fire", type: "Philippine Sea / Sunda Plate", lat: 13.5, lng: 125.0, detail: "One of Earth's deepest ocean trenches (>10,000 m) along the western Pacific rim." },
  { name: "Alpine Fault (New Zealand)", type: "Pacific / Australian Plate", lat: -42.6, lng: 171.6, detail: "Dramatic oblique boundary thrusting up New Zealand's Southern Alps." },
  { name: "Hawaiian Mantle Plume Hotspot", type: "Mid-Plate Volcanic Chain", lat: 19.4, lng: -155.3, detail: "Deep stationary magma plume burning an island chain across the moving Pacific Plate." }
];

export const HISTORIC_CORRIDORS = [
  { name: "Atlantic Trade Winds & Gulf Stream", era: "15th–19th c.", lat: 34.0, lng: -72.0, detail: "Clockwise ocean gyre and prevailing winds that shaped trans-Atlantic voyages." },
  { name: "Great Lakes–St. Lawrence Fur Corridor", era: "17th–19th c.", lat: 44.5, lng: -81.0, detail: "Glacial waterway network linking the Atlantic interior deep into North America." },
  { name: "Oregon & Santa Fe Overland Trails", era: "1820s–1860s", lat: 40.5, lng: -102.0, detail: "Plains and river-valley migration corridors following bison paths across the Rockies." },
  { name: "El Camino Real de Tierra Adentro", era: "1598–1882", lat: 26.0, lng: -104.0, detail: "2,560 km royal silver and trade road stretching from Mexico City to Santa Fe." },
  { name: "Inca Qhapaq Ñan (Andean Road)", era: "1400s–1530s", lat: -15.5, lng: -71.5, detail: "30,000 km stone highway stitching together coastal deserts and 4,500m Andean passes." },
  { name: "Roman Via Appia & Mediterranean Sea Lanes", era: "312 BCE–500 CE", lat: 40.8, lng: 13.8, detail: "Stone highway and maritime trunk connecting Rome to Greece, Egypt, and Iberia." },
  { name: "Amber Road (Baltic to Adriatic)", era: "Bronze Age–Roman", lat: 49.5, lng: 16.5, detail: "Trans-European river corridor carrying Baltic amber southward to the Mediterranean." },
  { name: "Hanseatic North & Baltic Sea League", era: "13th–17th c.", lat: 55.0, lng: 11.0, detail: "Maritime merchant network uniting northern European port cities from London to Novgorod." },
  { name: "Trans-Saharan Gold & Salt Caravans", era: "8th–16th c.", lat: 24.0, lng: -2.0, detail: "Oasis chains linking West African empires like Mali to Mediterranean ports." },
  { name: "The Silk Road (Samarkand–Chang'an)", era: "130 BCE–1453 CE", lat: 40.5, lng: 74.0, detail: "Overland oasis network carrying silk, paper, astronomy, and ideas across Eurasia." },
  { name: "Indian Ocean Monsoon Spice Network", era: "1st c. BCE–17th c.", lat: 11.5, lng: 74.0, detail: "Reversing seasonal winds enabling reliable two-way voyages between East Africa, Malabar, and Southeast Asia." },
  { name: "Incense & Red Sea Spice Route", era: "7th c. BCE–6th c. CE", lat: 24.5, lng: 39.5, detail: "Caravan trail carrying frankincense and myrrh from southern Arabia through Petra to Gaza." },
  { name: "Grand Canal & Yangtze Corridor", era: "605 CE–Present", lat: 32.5, lng: 119.5, detail: "World's longest artificial waterway linking China's southern rice bowls with Beijing." },
  { name: "Manila–Acapulco Pacific Galleon Route", era: "1565–1815", lat: 19.0, lng: 145.0, detail: "First sustained trans-Pacific trade loop connecting Asian porcelain and silk with American silver." },
  { name: "Roaring Forties Southern Ocean Track", era: "17th–19th c.", lat: -38.0, lng: 110.0, detail: "Fierce westerly wind belt used by clipper ships racing from Cape Town to Australia." }
];

// Rare known land-antipode bounding boxes (approx) for crisp storytelling
const LAND_ANTIPODE_ZONES = [
  { name: "New Zealand (North / South Island)", latMin: -47.0, latMax: -34.2, lngMin: 166.4, lngMax: 178.6 },
  { name: "Argentina & Southern Cone", latMin: -54.5, latMax: -22.0, lngMin: -73.0, lngMax: -53.5 },
  { name: "Chile & Andean Spine", latMin: -55.0, latMax: -18.0, lngMin: -75.5, lngMax: -67.0 },
  { name: "Eastern China", latMin: 21.0, latMax: 42.0, lngMin: 103.0, lngMax: 122.5 },
  { name: "Southeast Asia (Cambodia / Vietnam / Thailand)", latMin: 8.5, latMax: 21.0, lngMin: 98.0, lngMax: 109.5 },
  { name: "Indonesia / Borneo / Java", latMin: -8.8, latMax: 6.8, lngMin: 95.0, lngMax: 119.5 },
  { name: "Spain & Portugal (Iberia)", latMin: 36.0, latMax: 43.8, lngMin: -9.5, lngMax: 3.3 },
  { name: "Mongolia & Southern Siberia", latMin: 42.0, latMax: 56.0, lngMin: 88.0, lngMax: 120.0 },
  { name: "Peru / Bolivia / Ecuador", latMin: -18.5, latMax: 1.5, lngMin: -81.3, lngMax: -60.0 },
  { name: "Colombia & Venezuela", latMin: 0.0, latMax: 11.5, lngMin: -78.0, lngMax: -61.0 },
  { name: "Taiwan & Philippines", latMin: 5.5, latMax: 25.4, lngMin: 119.5, lngMax: 126.5 },
  { name: "Southern Africa (Botswana / South Africa)", latMin: -34.5, latMax: -18.0, lngMin: 15.0, lngMax: 33.0 },
  { name: "Greenland / Arctic Canada", latMin: 60.0, latMax: 82.0, lngMin: -85.0, lngMax: -20.0 },
  { name: "Antarctica", latMin: -90.0, latMax: -66.0, lngMin: -180.0, lngMax: 180.0 },
];

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatCoordPair(lat, lng) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lng).toFixed(2)}° ${ew}`;
}

export function formatLat(lat) {
  return `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"}`;
}

export function classifyOceanBasin(lat, lng) {
  if (lat < -60) return "Southern Ocean";
  if (lat > 66) return "Arctic Ocean";
  if (lng >= 20 && lng <= 115 && lat <= 30) return "Indian Ocean";
  if (lng > -70 && lng < 20) return lat >= 0 ? "North Atlantic Ocean" : "South Atlantic Ocean";
  return lat >= 0 ? "North Pacific Ocean" : "South Pacific Ocean";
}

export function getSeasonLabel(lat, date = new Date()) {
  const m = date.getMonth(); // 0-11
  if (Math.abs(lat) < 12) return "Equatorial Tropics (Wet / Dry Season)";
  const north = lat >= 0;
  if (m === 11 || m <= 1) return north ? "Winter" : "Summer";
  if (m >= 2 && m <= 4) return north ? "Spring" : "Autumn";
  if (m >= 5 && m <= 7) return north ? "Summer" : "Winter";
  return north ? "Autumn" : "Spring";
}

export function estimateDaylightHours(lat, date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const doy = Math.floor((date - start) / 86400000);
  const decl = 23.44 * Math.sin(((2 * Math.PI) / 365) * (doy - 81));
  const latR = (lat * Math.PI) / 180;
  const declR = (decl * Math.PI) / 180;
  const cosH = -Math.tan(latR) * Math.tan(declR);
  if (cosH <= -1) return 24;
  if (cosH >= 1) return 0;
  return (2 * Math.acos(cosH) * 180) / (Math.PI * 15);
}

export function inferContinent(lat, lng) {
  if (lat > 12 && lng < -30) return "North America";
  if (lat <= 12 && lng < -30) return "South America";
  if (lat > 35 && lng >= -15 && lng <= 45) return "Europe";
  if (lat <= 35 && lng >= -20 && lng <= 52) return "Africa";
  if (lat < -10 && lng > 105) return "Oceania";
  return "Asia";
}

export function computeEarthTwins(inputCity) {
  const lat = Number(inputCity.lat);
  const lng = Number(inputCity.lng);
  const continent = inputCity.continent || inferContinent(lat, lng);

  // 1. Exact Antipode
  const antiLat = -lat;
  const antiLng = lng > 0 ? lng - 180 : lng + 180;

  let nearestAntiCity = WORLD_CITIES[0];
  let nearestAntiDist = Infinity;
  for (const c of WORLD_CITIES) {
    const d = haversineKm(antiLat, antiLng, c.lat, c.lng);
    if (d < nearestAntiDist) {
      nearestAntiDist = d;
      nearestAntiCity = c;
    }
  }

  const landMatch = LAND_ANTIPODE_ZONES.find(
    (z) =>
      antiLat >= z.latMin &&
      antiLat <= z.latMax &&
      antiLng >= z.lngMin &&
      antiLng <= z.lngMax
  );
  // Only declare "Rare Land Antipode" if within 450 km of a known land city OR squarely inside a continental zone
  const isRareLand = Boolean(landMatch && nearestAntiDist < 950);
  const antipodeSurface = isRareLand
    ? `Rare Land Antipode · ${landMatch.name}`
    : `${classifyOceanBasin(antiLat, antiLng)} (Open Water)`;

  // 2. Same-Latitude Twins across OTHER continents
  const latCandidates = WORLD_CITIES.filter(
    (c) =>
      c.name.toLowerCase() !== inputCity.name.toLowerCase() &&
      c.continent !== continent &&
      Math.sign(c.lat || 1) === Math.sign(lat || 1)
  )
    .map((c) => ({
      ...c,
      latDiff: Math.abs(c.lat - lat),
      distKm: Math.round(haversineKm(lat, lng, c.lat, c.lng)),
    }))
    .sort((a, b) => a.latDiff - b.latDiff);

  // Pick up to 3 distinct continents if possible
  const sameLatTwins = [];
  const usedContinents = new Set();
  for (const c of latCandidates) {
    if (sameLatTwins.length >= 3) break;
    if (!usedContinents.has(c.continent) || sameLatTwins.length >= 2) {
      sameLatTwins.push(c);
      usedContinents.add(c.continent);
    }
  }

  // 3. Opposite-Hemisphere Climate & Season Twin
  const oppSign = lat >= 0 ? -1 : 1;
  const oppCandidates = WORLD_CITIES.filter((c) => (oppSign < 0 ? c.lat < -5 : c.lat > 5))
    .map((c) => {
      const mirrorLatDiff = Math.abs(Math.abs(c.lat) - Math.abs(lat));
      const sameKoppen = inputCity.koppen && c.koppen === inputCity.koppen ? -4.5 : 0;
      const sameBroad =
        inputCity.koppen && c.koppen && c.koppen[0] === inputCity.koppen[0] ? -2.0 : 0;
      return {
        ...c,
        mirrorLatDiff,
        score: mirrorLatDiff + sameKoppen + sameBroad,
        distKm: Math.round(haversineKm(lat, lng, c.lat, c.lng)),
      };
    })
    .sort((a, b) => a.score - b.score);
  const oppositeTwin = oppCandidates[0];

  // 4. Nearest Tectonic Plate Boundary & Historic Corridor
  const nearestTectonic = [...TECTONIC_FEATURES]
    .map((t) => ({ ...t, distKm: Math.round(haversineKm(lat, lng, t.lat, t.lng)) }))
    .sort((a, b) => a.distKm - b.distKm)[0];

  const nearestCorridor = [...HISTORIC_CORRIDORS]
    .map((h) => ({ ...h, distKm: Math.round(haversineKm(lat, lng, h.lat, h.lng)) }))
    .sort((a, b) => a.distKm - b.distKm)[0];

  const now = new Date();
  const homeSeason = getSeasonLabel(lat, now);
  const oppSeason = getSeasonLabel(oppositeTwin.lat, now);
  const homeDaylight = estimateDaylightHours(lat, now);
  const oppDaylight = estimateDaylightHours(oppositeTwin.lat, now);

  return {
    home: { ...inputCity, lat, lng, continent, season: homeSeason, daylightHrs: homeDaylight },
    antipode: {
      lat: antiLat,
      lng: antiLng,
      isRareLand,
      surface: antipodeSurface,
      nearestCity: nearestAntiCity,
      nearestDistKm: Math.round(nearestAntiDist),
    },
    sameLatTwins,
    oppositeTwin: {
      ...oppositeTwin,
      season: oppSeason,
      daylightHrs: oppDaylight,
    },
    nearestTectonic,
    nearestCorridor,
  };
}
