// Days Above 32°F under Extreme Weather: days above 32°F in snowpack areas, November to April, by county.
// County fill, legend, statewide card, popup (ski jobs and snowpack folded). Data: data/weather.json (above32 + snow).

import { escapeHTML as esc } from './format.js';
import { YEARS, countyLinks, districtCounties, fold, measureCard, pointer, r } from './weather.js';

export const SNOW = {
  breaks: [35, 45, 55, 65],
  ramp: ['#deebf7', '#9ecae1', '#6baed6', '#3182bd', '#08519c'],
};
const DEF = 'Days from November to April when the average temperature (the middle of the high and low) was above 32°F, in snowpack areas (land 9,000 ft and higher).';

export function addSnowLayer(map, w, counties) {
  const features = counties.features.map((f) => ({ type: 'Feature', geometry: f.geometry,
    properties: { PLACE_ID: f.properties.PLACE_ID, d: w.counties[f.properties.PLACE_ID]?.above32?.d ?? -1 } }));
  map.addSource('snow', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  const [b, c] = [SNOW.breaks, SNOW.ramp];
  map.addLayer({ id: 'snow', type: 'fill', source: 'snow', layout: { visibility: 'none' },
    paint: { 'fill-color': ['step', ['get', 'd'], c[0], b[0], c[1], b[1], c[2], b[2], c[3], b[3], c[4]], 'fill-opacity': ['case', ['<', ['get', 'd'], 0], 0, 0.8] } }, 'floodplain');
}

export function snowLegend() {
  const b = SNOW.breaks;
  const labels = [`Under ${b[0]} days`, `${b[0]} to ${b[1]}`, `${b[1]} to ${b[2]}`, `${b[2]} to ${b[3]}`, `${b[3]} or more`];
  return `<div class="legend-title">Days Above 32°F in Snowpack Areas</div>
    <ul class="legend-list">${SNOW.ramp.map((c, i) => `<li><span class="sw" style="background:${c}"></span>${labels[i]}</li>`).reverse().join('')}
      <li><span class="sw sw-none"></span>No land 9,000 ft and higher</li></ul>
    <p class="legend-note">Average a snow season, November to April, 2006 to 2025. Snowpack areas = land 9,000 ft and higher in each county.</p>`;
}

export function snowFinding(w) {
  const s = w.state.above32;
  return `<div class="card-label">Statewide Findings for Days Above 32°F</div>
    <p><b>${r(s.d)}</b> days above 32°F each snow season in snowpack areas, average county with snowpack areas</p>
    <p>${r(s.l) > r(s.e) ? 'Up' : r(s.l) < r(s.e) ? 'Down' : 'No change'} from <b>${r(s.e)}</b> (2006 to 2015) to <b>${r(s.l)}</b> (2016 to 2025)</p>
    <p class="fine">PRISM daily averages via NOAA ACIS, 2006 to 2025 snow seasons.</p>`;
}

// Ski counties: Leisure and Hospitality jobs (BLS QCEW) and April 1 snowpack (NRCS SNOTEL), folded.
const pct0 = (x) => `${r(x * 100)}%`;
const signedPct = (x) => { const v = r(x * 100); return v > 0 ? `+${v}%` : v < 0 ? `−${-v}%` : '0%'; };
function skiFold(s) {
  if (!s) return '';
  const sp = s.snowpack, qy = s.q1_year || 2026;
  const rows = [
    s.tourism_share != null && ['Leisure and Hospitality Jobs', `${pct0(s.tourism_share)} of all jobs`],
    s.tourism_change_q1 != null && [`Leisure and Hospitality Jobs, Jan-Mar ${qy}`, `${signedPct(s.tourism_change_q1)} vs ${qy - 1}`],
    sp?.pct_median != null && ['Snowpack on April 1, 2026', `${pct0(sp.pct_median)} of median`],
  ].filter(Boolean);
  const ski = s.ski_areas?.length ? `Ski areas: ${s.ski_areas.map(esc).join(', ')}. ` : '';
  return fold('ski', 'Ski Areas: Jobs and Snowpack', null, rows,
    `${ski}U.S. Bureau of Labor Statistics (QCEW)${sp ? `; USDA NRCS SNOTEL at ${esc(sp.station)}` : ''}.`);
}

const season = (i) => `${YEARS[i] - 1}-${String(YEARS[i]).slice(2)}`;

export function snowBody(p, id, places, w, climate) {
  const c = w.counties[id];
  if (p.level === 'town') {
    const ids = (p.county_ids || []).filter((x) => w.counties[x]?.above32);
    return pointer(climate, 'hz-snow', ids.length ? `Days above 32°F are by county. See ${countyLinks(ids, places, (x) => `${r(w.counties[x].above32.d)} days`)}.`
      : 'Days above 32°F are by county. This town’s county has no land 9,000 ft and higher.');
  }
  if (p.level !== 'county') return pointer(climate, 'hz-snow', 'Days above 32°F are by county. Counties in this district are listed below.');
  if (!c?.above32) return pointer(climate, 'hz-snow', 'This county has no land 9,000 ft and higher, so there is no number for days above 32°F.');
  const a = c.above32;
  return measureCard({ cls: 'hz-snow', big: a.d, words: 'days above <b>32°F</b> each snow season in snowpack areas', early: a.e, late: a.l, avg: w.state.above32.d,
    rank: a.rank, of: w.state.above32.counties, def: DEF, unit: 'days', chartTitle: 'Days Above 32°F by Snow Season', barWord: 'season', vals: a.days_by_year,
    yearLabel: season, fold: skiFold(c.snow) }, climate);
}

export function snowPlaces(p, places, w) {
  const rows = Object.keys(p.by_county || {}).filter((c) => w.counties[c]?.above32).map((c) => ({ id: c, name: places[c].name, v: w.counties[c].above32.d }));
  return districtCounties(p, places, rows, 'Snow season days above 32°F in snowpack areas, 2006 to 2025 average, for the whole county.', 'hz-snow', 'No county in this district has land 9,000 ft and higher.');
}
