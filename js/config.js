// Settings for the whole tool: map, colours, breaks, labels.

export const MAPBOX_TOKEN = 'pk.eyJ1IjoiajAwYnkiLCJhIjoiY2x1bHUzbXZnMGhuczJxcG83YXY4czJ3ayJ9.S5PZpU9VDwLMjoX_0x5FDQ';
export const BASEMAP = 'mapbox://styles/mapbox/dark-v11';
export const CO_BOUNDS = [[-109.06, 36.99], [-102.04, 41.0]];

export const VIEWS = {
  county: { label: 'County', file: 'data/county.geojson', pick: 'Select a County' },
  town: { label: 'Municipality', file: 'data/town.geojson', pick: 'Select a Municipality' },
};

export const COLORS = {
  flood: '#3a7fc3', floodLite: '#a5d5f1',
  hatchBg: '#26292b', hatchLine: '#6d7275',
  fire: '#f27407', fireLite: '#ffa45c', both: '#8b5cf6', bothLite: '#c9b6ff',
  assetNo: '#5f6468', outline: '#ffffff', selected: '#ffffff',
};

// One wildfire threshold: medium or higher (Colorado 40th percentile and up) on half or more of the land.
export const FIRE_WORDS = { one: 'at High Wildfire Risk', low: 'at high wildfire risk', title: 'Property at High Wildfire Risk' };

export const HAZARDS = {
  flood: { label: 'Current Flood Risk', css: 'hz-flood', gap: 'gap', words: 'at high flood risk' },
  fire: { label: 'Current Wildfire Risk', css: 'hz-fire', gap: 'fg', words: FIRE_WORDS.low },
  both: { label: 'Current Flood x Wildfire Risk', css: 'hz-both', gap: 'bg', words: 'at high risk of both' },
};

// parcels: from here each property is its own shape and can be clicked; before it, tiles are merged and simplified.
export const ZOOM = { parcels: 11, assetShapes: 9, gapsFade: [9, 12] };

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

// Asset codes: y = flood, w = wildfire, b = both, n = neither, m = no flood map and not in wildfire land.
// Until the wildfire results for public assets are in (ready = false), n and m speak only about flood.
export const assetStatus = (code, ready) => ({
  b: 'High flood and wildfire risk',
  y: 'High flood risk',
  w: 'High wildfire risk',
  n: ready ? 'Not at high risk of either' : 'Not at high flood risk',
  m: ready ? 'Not at high wildfire risk. No flood map available here.' : 'No flood map available here',
})[code];

export const FLOODPLAIN_LABEL = '100-year floodplain (FEMA’s current maps, downloaded Nov 2026, or a newer state study or FEMA draft map in 7 counties with no final FEMA map)';

