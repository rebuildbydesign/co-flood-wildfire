// Settings for the whole tool: map, colours, breaks, labels.

export const MAPBOX_TOKEN = 'pk.eyJ1IjoiajAwYnkiLCJhIjoiY2x1bHUzbXZnMGhuczJxcG83YXY4czJ3ayJ9.S5PZpU9VDwLMjoX_0x5FDQ';
export const BASEMAP = 'mapbox://styles/mapbox/dark-v11';
export const CO_BOUNDS = [[-109.06, 36.99], [-102.04, 41.0]];

export const VIEWS = {
  county: { label: 'County', file: 'data/county.geojson', pick: 'Select a County' },
  town: { label: 'Municipality', file: 'data/town.geojson', pick: 'Select a Municipality' },
  house: { label: 'State House', file: 'data/house.geojson', labels: 'data/house_labels.geojson', pick: 'Select a State House District' },
  senate: { label: 'State Senate', file: 'data/senate.geojson', labels: 'data/senate_labels.geojson', pick: 'Select a State Senate District' },
  congress: { label: 'Congress', file: 'data/congress.geojson', labels: 'data/congress_labels.geojson', pick: 'Select a Congressional District' },
};
export const DISTRICT_VIEWS = ['house', 'senate', 'congress'];
// Who holds each seat: current members (Dec 2026, build/inputs/reps_*.csv). REP_CHECK highlights names until the Jan 2027 rosters are checked.
export const REP_CHECK = true;
export const SEAT = { house: 'Representative', senate: 'Senator', congress: 'Representative' };
export const CHAMBER = { house: 'Colorado State House', senate: 'Colorado State Senate', congress: 'US House of Representatives' };

export const COLORS = {
  fireMo: '#f27407', fireHi: '#e02b20', // wildfire Medium and High; same as --fire-mo and --fire-hi in app.css
  flood: '#3a7fc3', floodLite: '#a5d5f1',
  hatchBg: '#26292b', hatchLine: '#6d7275',
  fire: '#f27407', fireLite: '#ffa45c', both: '#8b5cf6', bothLite: '#c9b6ff',
  asset: '#74c476', assetNo: '#8b9094', // asset: same as --accent in app.css
  outline: '#ffffff', selected: '#74c476', // selected = the green accent (--accent), Judy 9 Dec
};

// Elevated = Medium or High: Colorado's 40th percentile and up on half or more of the land. High = the 70th and up.
export const HAZARDS = {
  flood: { label: 'Flood Risk', css: 'hz-flood', gap: 'gap', words: 'at high flood risk' },
  fire: { label: 'Wildfire Risk', css: 'hz-fire', gap: 'fg', words: 'at elevated wildfire risk' },
  both: { label: 'Flood & Wildfire Risk', css: 'hz-both', gap: 'bg', words: 'at flood and wildfire risk' },
};

// parcels: from here each property is its own shape and can be clicked; before it, tiles are merged and simplified.
// Public assets: county counts, then dots from assetDots, then icons from assetIcons.
export const ZOOM = { parcels: 11, assetDots: 7.8, assetIcons: 11, gapsFade: [9, 12] };

export const ASSET_TYPES = {
  AIRPORT: 'Airports',
  BRIDGE: 'Bridges and Culverts',
  DAM: 'Dams',
  FIRE_EMS: 'Fire and EMS Stations',
  HOSPITAL: 'Hospitals',
  LIBRARY: 'Libraries',
  NURSING_ASSISTED: 'Nursing and Assisted Living',
  PARK: 'Parks and Open Space',
  POLICE: 'Police Stations',
  POWER_PLANT: 'Power Plants',
  PUBLIC_HOUSING: 'Public Housing',
  SCHOOL: 'Schools and Colleges',
  SHELTER: 'Emergency Shelters',
  SOLID_WASTE: 'Solid Waste Sites',
  SUPERFUND: 'Superfund Sites',
  TOWN_HALL_COURTHOUSE: 'Town Halls and Courthouses',
  WASTEWATER: 'Wastewater Plants',
};

// Asset codes: f: y = flood, w = wildfire, b = both, n = neither, m = no flood map. fl: the flood code alone (y, n, m). w: 2 = High, 1 = Medium, 0 = neither.
export const fireLevel = (w) => ({ 2: 'High', 1: 'Medium' })[w] ?? 'Below Medium';
export const floodLevel = (fl) => ({ y: 'High', m: 'No flood map here' })[fl] ?? 'Not high';

// Wildfire levels switched on: all, hi (High only) or mo (Medium only).
export const LEVEL_WORDS = { all: 'elevated', hi: 'high', mo: 'medium' };
export const hazardWords = (hz, lv) => (lv === 'all' || hz === 'flood' ? HAZARDS[hz].words
  : `at ${hz === 'both' ? 'flood and ' : ''}${LEVEL_WORDS[lv]} wildfire risk`);

export const FLOODPLAIN_LABEL = '100-year floodplain (FEMA’s current maps, downloaded Nov 2026, or a newer state study or FEMA draft map in 7 counties with no final FEMA map)';

