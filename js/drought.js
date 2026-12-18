// Severe Drought under Extreme Weather: county fill, legend, statewide card, popup. Data: data/weather.json (drought + farm).

import { YEARS, countyLinks, districtCounties, fold, measureCard, pointer, r } from './weather.js';

export const DROUGHT = {
  breaks: [6, 9, 12, 15], // 20-year average: 4 to 20 weeks
  ramp: ['#f6e8c3', '#dfc27d', '#bf812d', '#8c510a', '#543005'],
};
const DEF = 'A week counts when severe drought or worse covers half or more of the county.';

export function addDroughtLayer(map, w, counties) {
  const features = counties.features.map((f) => ({ type: 'Feature', geometry: f.geometry,
    properties: { PLACE_ID: f.properties.PLACE_ID, wk: w.counties[f.properties.PLACE_ID]?.drought?.d ?? -1 } }));
  map.addSource('drought', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  const [b, c] = [DROUGHT.breaks, DROUGHT.ramp];
  map.addLayer({ id: 'drought', type: 'fill', source: 'drought', layout: { visibility: 'none' },
    paint: { 'fill-color': ['step', ['get', 'wk'], c[0], b[0], c[1], b[1], c[2], b[2], c[3], b[3], c[4]], 'fill-opacity': ['case', ['<', ['get', 'wk'], 0], 0, 0.8] } }, 'floodplain');
}

export function droughtLegend() {
  const b = DROUGHT.breaks;
  const labels = [`Under ${b[0]} weeks`, `${b[0]} to ${b[1]}`, `${b[1]} to ${b[2]}`, `${b[2]} to ${b[3]}`, `${b[3]} or more`];
  return `<div class="legend-title">Weeks a Year in Severe Drought</div>
    <ul class="legend-list">${DROUGHT.ramp.map((c, i) => `<li><span class="sw" style="background:${c}"></span>${labels[i]}</li>`).reverse().join('')}</ul>
    <p class="legend-note">Average a year, 2006 to 2025, by county.</p>`;
}

export function droughtFinding(w) {
  const s = w.state;
  return `<div class="card-label">Statewide Findings for Weeks in Severe Drought</div>
    <p><b>${r(s.drought.d)}</b> weeks a year in severe drought, average Colorado county</p>
    <p>Up from <b>${r(s.drought.e)}</b> (2006 to 2015) to <b>${r(s.drought.l)}</b> (2016 to 2025)</p>
    <p class="fine">U.S. Drought Monitor, 2006 to 2025.</p>`;
}

// $84M, $972K, $1.2B
function short$(n) {
  if (!n) return '$0';
  for (const [size, unit] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (n >= size * 0.9995) return `$${unit === 'B' ? Number((n / size).toFixed(1)) : r(n / size)}${unit}`;
  return `$${r(n)}`;
}

const FARM = [['drought', 'Drought'], ['pasture', 'Pasture, Rangeland, Forage'], ['irrigation', 'Failure of Irrigation Supply']];
const cropFold = (f) => (f ? fold('crop', 'Crop Insurance Payouts', ['2006-15', '2016-25'],
  FARM.filter(([k]) => f[`${k}_e`] || f[`${k}_l`]).map(([k, l]) => [l, short$(f[`${k}_e`]), short$(f[`${k}_l`])]),
  'USDA Risk Management Agency. Not adjusted for inflation.') : '');

export function droughtBody(p, id, places, w, climate) {
  const c = w.counties[id];
  if (p.level === 'town') {
    const ids = (p.county_ids || []).filter((x) => w.counties[x]?.drought);
    return pointer(climate, 'hz-drought', `Drought numbers are by county. See ${countyLinks(ids, places, (x) => `${r(w.counties[x].drought.d)} weeks a year`)}.`);
  }
  if (p.level !== 'county') return pointer(climate, 'hz-drought', 'Drought numbers are by county. Counties in this district are listed below.');
  if (!c?.drought) return pointer(climate, 'hz-drought', 'No drought numbers for this county.');
  const d = c.drought;
  return measureCard({ cls: 'hz-drought', big: d.d, words: 'weeks a year in <b>severe drought</b>', early: d.e, late: d.l, avg: w.state.drought.d,
    rank: d.rank, of: 64, def: DEF, unit: 'weeks', chartTitle: 'Weeks in Severe Drought by Year', barWord: 'year', vals: d.weeks_by_year,
    yearLabel: (i) => String(YEARS[i]), fold: cropFold(c.farm) }, climate);
}

export function droughtPlaces(p, places, w) {
  const rows = Object.keys(p.by_county || {}).filter((c) => w.counties[c]?.drought).map((c) => ({ id: c, name: places[c].name, v: w.counties[c].drought.d }));
  return districtCounties(p, places, rows, 'Weeks a year in severe drought, 2006 to 2025 average, for the whole county.', 'hz-drought', 'No drought numbers for this district.');
}
