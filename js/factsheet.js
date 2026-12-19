// One fact sheet for any place: county, municipality, State House, State Senate or Congressional district.
// Same numbers as the map popup (data/places.json). Prints to one Letter page.

import { ASSET_TYPES, CHAMBER, DISTRICT_VIEWS, REP_CHECK, MAPBOX_TOKEN, SEAT, VIEWS } from './config.js';
import { count, escapeHTML as esc, money, pct } from './format.js';
import { linkName, resolve } from './slugs.js';
const rep = (s) => (REP_CHECK ? `<span class="tbc">${esc(s)}</span>` : esc(s)); // current members, highlighted until the Jan 2027 check

const $ = (s) => document.querySelector(s);
const get = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.json(); });
const KIND = { county: 'County', town: 'Municipality', ...CHAMBER };
const GAP_WORDS = { no_parcels: 'no property data', no_fema: 'no flood map', partial_fema: 'flood map covers only part',
  no_values: 'no property values', most_values_missing: 'most property values missing' };
let ROWS = 5; // tables drop to 4 rows only when a sheet will not fit (see show)
const KINDS = { county: 'counties', town: 'municipalities', house: 'State House districts', senate: 'State Senate districts', congress: 'Congressional districts' };
const nth = (n) => `${n}${[, 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1) && n % 10] || 'th'}`;
const RK = { ...KINDS, house: 'districts', senate: 'districts', congress: 'districts' };
// "1st of 52 counties with flood maps". Ranks count properties at risk (1 = most); flood and both leave out places without a full flood map.
const rankLine = (p, h, d) => (p.rank?.[h] && d.parcels > 0
  ? `<p class="rk">Rank: <b>${nth(p.rank[h][0])}</b> of ${p.rank[h][1]}${h === 'fire' ? ` ${RK[p.level]}` : ' with flood maps'}</p>` : '<p class="rk">&nbsp;</p>');

// Residents: nearest 100 under 10,000, else nearest 1,000.
const about = (n) => count(Math.round(n / (n < 10000 ? 100 : 1000)) * (n < 10000 ? 100 : 1000));

// ---------- place map: a street map zoomed to the place, outlined, with a small Colorado inset ----------

const W = 300, H = 220; // CSS px; the image is fetched at 2x for print
const rings = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
// Web Mercator in 512 px tiles, the same maths the Mapbox Static Images API uses.
const merc = ([lon, lat]) => { const s = Math.sin((lat * Math.PI) / 180); return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };

function placeMap(shape, counties) {
  const k = 0.82 / Math.max(...[0, 1].map((i) => { const v = rings(shape.geometry).flatMap((poly) => poly[0]).map((c) => merc(c)[i]); return (Math.max(...v) - Math.min(...v)) * 512 / (i ? H : W); }));
  const big = Math.log2(k) <= 6.6; // near-statewide: the map already shows all of Colorado
  return `<div><figure class="placemap">
    <div id="pm-gl" class="pm-gl" role="img" aria-label="Map of properties at risk in this place"></div>
    ${big ? '' : inset(shape, counties)}
    <figcaption>© Mapbox © OpenStreetMap</figcaption>
  </figure>
  <p class="pm-key"><i class="sw sw-hi"></i>Wildfire High <i class="sw sw-mo"></i>Wildfire Medium <i class="sw sw-fl"></i>Flood <i class="sw sw-bo"></i>Both</p></div>`;
}

// Properties at risk inside the place, from the same tiles as the online map. Flood and both draw on top: they are rarer.
// Resolves once every tile has drawn, so print and PDF never catch a half-drawn map.
function drawMap(shape) {
  mapboxgl.accessToken = MAPBOX_TOKEN;
  const tiles = (n) => [`${new URL('tiles/', location.href).href}${n}/{z}/{x}/{y}.pbf`]; // URL() would escape the {z} braces
  const holes = rings(shape.geometry).map((poly) => poly[0]);
  const veil = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]], ...holes] } };
  const box = holes.flat(), xs = box.map((c) => c[0]), ys = box.map((c) => c[1]);
  const map = new mapboxgl.Map({ container: 'pm-gl', style: 'mapbox://styles/mapbox/light-v11', interactive: false, attributionControl: false,
    preserveDrawingBuffer: true, bounds: [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], fitBoundsOptions: { padding: 18 } });
  // Small shapes vanish at district scale, so each gets a thin outline in its own colour, like the online map.
  const thin = ['interpolate', ['linear'], ['zoom'], 6, 1.4, 11, 0.6, 13, 0];
  return new Promise((resolve) => map.on('load', () => {
    map.addSource('fire', { type: 'vector', tiles: tiles('fire'), minzoom: 4, maxzoom: 13 });
    map.addSource('parcels', { type: 'vector', tiles: tiles('parcels'), minzoom: 4, maxzoom: 13 });
    const firstLabel = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    const add = (id, src, color, filter) => {
      map.addLayer({ id, type: 'fill', source: src, 'source-layer': src, ...(filter && { filter }), paint: { 'fill-color': color, 'fill-opacity': 0.85 } }, firstLabel);
      map.addLayer({ id: `${id}-line`, type: 'line', source: src, 'source-layer': src, ...(filter && { filter }), paint: { 'line-color': color, 'line-width': thin } }, firstLabel);
    };
    add('fire-mo', 'fire', '#f27407', ['==', ['get', 'l'], 1]);
    add('fire-hi', 'fire', '#e02b20', ['==', ['get', 'l'], 2]);
    add('flood', 'parcels', '#3a7fc3'); // darker than the online map's: light blue fades on white paper
    add('both', 'fire', '#8b5cf6', ['==', ['get', 'b'], 1]);
    map.addSource('veil', { type: 'geojson', data: veil });
    map.addLayer({ id: 'veil', type: 'fill', source: 'veil', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.6 } });
    map.addSource('place', { type: 'geojson', data: shape });
    map.addLayer({ id: 'place', type: 'line', source: 'place', paint: { 'line-color': '#1a1a1a', 'line-width': 2 } });
    map.once('idle', resolve);
  }));
}

// Colorado's counties with the place filled in; tiny places get a ring so they can be found.
function inset(shape, counties) {
  const w = 84, h = 62, [a0, b0, a1, b1] = [-109.06, 36.99, -102.04, 41.0], c = Math.cos((39 * Math.PI) / 180), s = Math.min(w / ((a1 - a0) * c), h / (b1 - b0));
  const pt = ([x, y]) => `${((x - a0) * c * s).toFixed(1)},${((b1 - y) * s).toFixed(1)}`;
  const path = (g) => rings(g).map((poly) => poly.map((r) => `M${r.map(pt).join('L')}Z`).join('')).join('');
  const box = rings(shape.geometry).flatMap((poly) => poly[0]);
  const bx = box.map((q) => q[0]), by = box.map((q) => q[1]);
  const small = (Math.max(...bx) - Math.min(...bx)) * c * s < 6;
  const [rx, ry] = pt([(Math.min(...bx) + Math.max(...bx)) / 2, (Math.min(...by) + Math.max(...by)) / 2]).split(',');
  return `<svg class="pm-inset" viewBox="-2 -2 ${w + 4} ${h + 4}" aria-label="Where it is in Colorado" role="img">
    <path d="${counties.features.map((f) => path(f.geometry)).join('')}" class="loc-county"/>
    <path d="${path(shape.geometry)}" class="loc-place"/>${small ? `<circle cx="${rx}" cy="${ry}" r="6" class="loc-ring"/>` : ''}</svg>`;
}

// ---------- blocks ----------

// Who lives here, as it is today. The hazard boxes below carry the at-risk numbers.
function headline(p) {
  if (p.no_parcels) return `<p class="headline">${esc(p.name)} has no property data from the state yet, so its properties at risk cannot be counted.</p>`;
  return `<p class="headline">${esc(p.name)} is home to about <b>${about(p.residents)}</b> people on <b>${count(p.parcels)}</b> properties.</p>`;
}

function hazardBlock(p, state, key) {
  const title = { flood: 'High Flood Risk', fire: 'Elevated Wildfire Risk', both: 'Flood + Wildfire Risk' }[key];
  const gap = p.no_parcels ? 'No property data from the state' : key !== 'fire' && p.no_fema ? 'No flood map available' : '';
  if (gap) return `<section class="hz hz-${key}"><h3>${title}</h3><p class="hz-gap">${gap}</p></section>`;
  const d = p[key], noValue = d.value == null || p.no_values;
  const split = key === 'fire' && d.hi ? `<p class="split2"><span><i class="sw sw-hi"></i>${count(d.hi.parcels)} High</span><span><i class="sw sw-mo"></i>${count(d.parcels - d.hi.parcels)} Medium</span></p>` : '';
  return `<section class="hz hz-${key}"><h3>${title}</h3>
    <div class="hz-top"><p class="big">${count(d.parcels)}</p>${split}</div><p class="big-label">properties${d.share == null ? '' : `, ${pct(d.share)} of all here`}</p>
    <p class="vs">Statewide: ${pct(state[key].share)} of all properties</p>
    ${rankLine(p, key, d)}
    <dl>
      <dt>Est. residents</dt><dd>${count(d.residents)}</dd>
      <dt>Property value</dt><dd>${noValue ? 'No data' : money(d.value)}</dd>
      <dt>Est. property tax a year</dt><dd>${noValue ? 'No data' : money(d.tax)}</dd>
    </dl></section>`;
}

// ---------- Section 2: Extreme Weather (county numbers for 32°F and drought; heat for every place) ----------
const r1 = (v) => (Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
const sgn = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
const short = (n) => n.replace(/ County$/, '');

const fmtN = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10); // shown values
function bars(vals, cls) {
  const mx = Math.max(...vals, 1), n = vals.length, H = 24, top = vals.indexOf(Math.max(...vals));
  return `<div class="wx-chart"><svg class="wx-bars ${cls}" viewBox="0 0 ${n * 5} ${H + 1}" preserveAspectRatio="none" role="img" aria-label="Each year, 2006 to 2025">${vals
    .map((v, i) => `<rect x="${i * 5}" y="${H - (v / mx) * H}" width="4" height="${(v / mx) * H}"/>`).join('')}<line x1="0" x2="${n * 5}" y1="${H + 0.5}" y2="${H + 0.5}" class="base"/></svg>
    <p class="wx-axis">high ${fmtN(vals[top])}</p></div>`;
}

// One card shape for every measure and place: title, scope line, big number + 20 bars, two rows, statewide average, rank.
function wxCard(m) {
  return `<section class="wx ${m.cls}"><h3>${m.title}</h3><p class="wx-tag">${m.tag}</p>
    <div class="wx-top"><p class="big">${m.bigText ?? fmtN(m.big)}<span class="big-label">${m.unit}</span></p>${m.vals ? bars(m.vals, m.cls) : '<div class="wx-chart"></div>'}</div>
    <dl>${m.rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}
      <dt>Statewide average</dt><dd>${fmtN(m.avg)}</dd>
      <dt>Rank in Colorado</dt><dd>${m.rank ? `${nth(m.rank)} of ${m.of}` : '–'}</dd></dl></section>`;
}
const decades = (e, l) => { const a = fmtN(e), b = fmtN(l), ch = Math.round((b - a) * 10) / 10;
  return [['2006 to 2015', a], ['2016 to 2025', `${b} <span class="wx-ch">(${ch > 0 ? '+' : ch < 0 ? '−' : ''}${Math.abs(ch)})</span>`]]; };
const wxGap = (cls, title, tag, line) => `<section class="wx ${cls}"><h3>${title}</h3><p class="wx-tag">${tag}</p><p class="hz-gap">${line}</p></section>`;

const T = { heat: 'Days 90°F or Hotter', snow: 'Days Above 32°F', drought: 'Weeks in Severe Drought' };

function weatherSection(id, p, places, heat, w) {
  const h = heat[id], district = DISTRICT_VIEWS.includes(p.level);
  const heatTag = h?.src === 'area' ? `Land-area average: ${p.no_parcels ? 'no property data' : 'no residents'}` : 'Averaged where people live';
  const heatCard = h ? wxCard({ cls: 'wx-heat', title: T.heat, tag: heatTag, big: h.d, unit: 'days a year', vals: h.y,
    rows: decades(h.e, h.l), avg: heat.STATE.d, rank: h.rank?.[0], of: h.rank?.[1] }) : wxGap('wx-heat', T.heat, 'Averaged where people live', 'No number here');
  const countyIds = p.level === 'county' ? [id] : p.level === 'town' ? p.county_ids : Object.keys(p.by_county || {});
  const one = (k) => {
    const cls = `wx-${k}`, key = k === 'snow' ? 'above32' : 'drought', st = w.state[key], of = k === 'snow' ? st.counties : 64;
    const unit = k === 'snow' ? 'days a snow season' : 'weeks a year', where = k === 'snow' ? 'Nov to Apr, land 9,000 ft and higher' : 'Half or more of the county';
    if (countyIds.length > 1) { // district over several counties: the range across them
      const rows = countyIds.map((c) => ({ name: places[c].name.replace(/ County$/, ''), v: w.counties[c]?.[key]?.d })).filter((x) => x.v != null).sort((a, b) => b.v - a.v);
      if (!rows.length) return wxGap(cls, T[k], `By county · ${where}`, 'No county in this district has land 9,000 ft or higher');
      const hi = rows[0], lo = rows.at(-1);
      return wxCard({ cls, title: T[k], tag: `Range across ${rows.length} of ${countyIds.length} counties`, bigText: `${fmtN(lo.v)}–${fmtN(hi.v)}`, unit, vals: null,
        rows: [['Highest', `${esc(hi.name)} ${fmtN(hi.v)}`], ['Lowest', `${esc(lo.name)} ${fmtN(lo.v)}`]], avg: st.d, rank: null });
    }
    const cid = countyIds[0], d = w.counties[cid]?.[key], cname = esc(places[cid].name);
    const tag = p.level === 'county' ? where : `${cname} number`;
    if (!d) return wxGap(cls, T[k], tag, `No land 9,000 ft or higher in ${cname}`);
    return wxCard({ cls, title: T[k], tag, big: d.d, unit, vals: k === 'snow' ? d.days_by_year : d.weeks_by_year,
      rows: decades(d.e, d.l), avg: st.d, rank: d.rank, of });
  };
  return `<section class="part part-2">
    <h2 class="part-h"><span class="part-n">2</span>Extreme Weather <span class="part-sub">2006 to 2025 averages for the place · not counted by property</span></h2>
    <div class="wx-row">${heatCard}${one('snow')}${one('drought')}</div></section>`;
}

function assetTable(p) {
  const rows = Object.entries(p.assets).map(([t, [n, flood, noMap, fire = 0, both = 0]]) => ({ name: ASSET_TYPES[t], n, flood, noMap, fire, both }))
    .filter((r) => r.n);
  if (!rows.length) return '<section class="block"><h3>Public Assets at Risk</h3><p class="fine">No public assets in our list here.</p></section>';
  const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
  const top = rows.filter((r) => r.flood + r.fire).sort((a, b) => b.flood + b.fire - a.flood - a.fire).slice(0, ROWS);
  const fl = (v) => (p.no_fema ? '–' : count(v));
  return `<section class="block"><h3>Public Assets at Risk</h3>
    <table><thead><tr class="grp"><th></th><th></th><th colspan="3">At risk</th></tr><tr><th>Type</th><th>All</th><th class="c-flood">Flood</th><th class="c-fire">Wildfire</th><th class="c-both">Both</th></tr></thead>
    <tbody>${top.map((r) => `<tr><td>${r.name}</td><td>${count(r.n)}</td><td>${fl(r.flood)}</td><td>${count(r.fire)}</td><td>${fl(r.both)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>All ${rows.length} types</td><td>${count(sum('n'))}</td><td>${fl(sum('flood'))}</td><td>${count(sum('fire'))}</td><td>${fl(sum('both'))}</td></tr></tfoot></table></section>`;
}

// District: its counties. County: its municipalities. Both only count the part inside.
function breakdown(p, places) {
  const district = DISTRICT_VIEWS.includes(p.level);
  const src = district ? p.by_county : p.level === 'county' ? p.by_town : null;
  if (!src || p.no_parcels) return '';
  const rows = Object.entries(src).map(([id, [flood, fire, both]]) => ({ name: places[id].name, flood, fire, both, n: p.county_parcels?.[id] }))
    .sort((a, b) => (b.flood ?? 0) + (b.fire ?? 0) - (a.flood ?? 0) - (a.fire ?? 0) || a.name.localeCompare(b.name));
  const shown = rows.slice(0, ROWS);
  return `<section class="block"><h3>${district ? 'Counties in This District' : 'Municipalities in This County'}</h3>
    <table><thead><tr><th>${district ? 'County (part in district)' : 'Municipality'}</th><th class="c-flood">Flood</th><th class="c-fire">Wildfire</th><th class="c-both">Both</th></tr></thead>
    <tbody>${shown.map((r) => `<tr><td>${esc(r.name)}</td><td>${count(r.flood)}</td><td>${count(r.fire)}</td><td>${count(r.both)}</td></tr>`).join('')}</tbody></table>
    ${rows.length > ROWS ? `<p class="fine">Plus ${rows.length - ROWS} more with fewer properties at risk. All of them are on the map.</p>` : ''}</section>`;
}

function repsLines(p, places) {
  if (!p.districts) return '';
  const say = (ids) => (ids.length === 1 ? `District ${places[ids[0]].num}${places[ids[0]].rep ? `, ${rep(places[ids[0]].rep)}` : ''}`
    : `Districts ${ids.map((id) => places[id].num).join(', ')}`);
  return `<dl class="reps-h">${DISTRICT_VIEWS.map((v) => `<dt>${VIEWS[v].label}</dt><dd>${say(p.districts[v] || [])}</dd>`).join('')}</dl>`;
}

// Grouped by gap type, so a district with many gap counties still fits on the page.
function gaps(p) {
  const bare = (c) => c.replace(/ County$/, '');
  const items = p.gaps?.length
    ? Object.keys(GAP_WORDS).map((k) => [k, p.gaps.filter((g) => g.kind === k).map((g) => bare(g.county))]).filter(([, cs]) => cs.length)
      .map(([k, cs]) => `${GAP_WORDS[k][0].toUpperCase() + GAP_WORDS[k].slice(1)} in ${cs.join(', ')} ${cs.length > 1 ? 'counties' : 'County'}`)
    : Object.keys(GAP_WORDS).filter((k) => p[k]).map((k) => GAP_WORDS[k][0].toUpperCase() + GAP_WORDS[k].slice(1));
  if (!items.length) return '';
  return `<section class="gaps"><b>Data gaps.</b> ${items.join('. ')}. Numbers here are too low where data is missing; they are never counted as zero risk.</section>`;
}

// Too long for one Letter page (e.g. review boxes + hot days row): tighten step by step, only as far as needed.
// Goal: all text on the page with at least 10px to spare (the bottom padding may shrink).
const overPage = (el) => el.scrollHeight - parseFloat(getComputedStyle(el).paddingBottom) + 10 > 11 * 96;
function fitPage(el) {
  el.classList.remove('fit1', 'fit2', 'fit3');
  const over = () => el.scrollHeight - parseFloat(getComputedStyle(el).paddingBottom) + 10 > 11 * 96;
  for (const k of ['fit1', 'fit2', 'fit3']) {
    if (!over()) break;
    el.classList.add(k);
  }
}

function sheet(id, p, places, shapes, heat, weather) {
  const district = DISTRICT_VIEWS.includes(p.level);
  const shape = shapes[p.level].features.find((f) => f.properties.PLACE_ID === id);
  const where = p.level === 'town' ? p.counties.join(', ') : district ? (Object.keys(p.by_county).length === 1 ? places[Object.keys(p.by_county)[0]].name : `${Object.keys(p.by_county).length} counties`) : '';
  return `
  <header class="top">
    <img src="img/RBD-logo.png" alt="Rebuild by Design" width="54" height="53">
    <div><p class="eyebrow">Colorado Uncovered: Fire, Flood and Extreme Weather Map</p><p class="draft">Fact Sheet · December 2026</p></div>
  </header>
  <div class="title-row">
    <div class="title">
      <p class="kind">${p.level === 'town' && p.name.startsWith('Unincorporated ') ? 'Unincorporated Area' : KIND[p.level]}</p>
      <h1${p.name.length > 22 ? ' class="long"' : ''}>${esc(p.name)}</h1>
      ${district ? `<p class="seat">${SEAT[p.level]}: ${p.rep ? rep(p.rep) : '<span class="tbc">name from the Jan 2027 roster</span>'}</p>` : ''}
      ${where ? `<p class="ctx">${where}</p>` : ''}
      ${district ? '' : repsLines(p, places)}
      ${headline(p)}
    </div>
    ${placeMap(shape, shapes.county)}
  </div>
  <section class="part part-1">
  <h2 class="part-h"><span class="part-n">1</span>Properties and Public Assets at Risk <span class="part-sub">counted property by property</span></h2>
  <div class="hz-row">${['flood', 'fire', 'both'].map((k) => hazardBlock(p, places.STATE, k)).join('')}</div>
  <div class="two-col${p.level === 'town' ? ' one' : ''}">
    ${assetTable(p)}
    ${p.level === 'town' ? '' : breakdown(p, places)}
  </div>
  ${gaps(p)}
  </section>
  ${weatherSection(id, p, places, heat, weather)}
  <footer class="foot">
    <p><b>How we count.</b> <b>1</b> High flood risk: half or more of a property’s land is in FEMA’s 100-year floodplain. Elevated wildfire risk: half or more of its land is at Colorado’s 40th percentile or higher on the USDA Forest Service Risk to Homes map. Public assets, including parks and Superfund sites, are at risk when the asset or the 100 ft around it touches the floodplain or an elevated wildfire area. Flood + Wildfire properties are also counted in the flood and wildfire boxes. A property is one land parcel. <b>2</b> shows 20-year averages for the place from NOAA and the U.S. Drought Monitor, not property counts. Residents and tax are estimates. Rank 1 = most, among places of the same kind with data.</p>
    <p class="src">Data Source: <a href="https://www.regrid.com" target="_blank" rel="noopener">Regrid</a>. <b>Full data sources and methodology: rebuildbydesign.org/colorado</b> · Rebuild by Design, December 2026.</p>
  </footer>`;
}

async function init() {
  document.body.classList.add('db'); // design B (Judy 18 Dec): dark section bands, no row rules
  await window.gateOpen; // same password page as the map
  const views = ['county', 'town', ...DISTRICT_VIEWS];
  const [places, heat, weather, ...geo] = await Promise.all([get('data/places.json'), get('data/heat.json'), get('data/weather.json'), ...views.map((v) => get(VIEWS[v].file))]);
  const shapes = Object.fromEntries(views.map((v, i) => [v, geo[i]]));
  const opts = views.map((v) => `<optgroup label="${VIEWS[v].label}">${shapes[v].features.map((f) => f.properties)
    .sort((a, b) => (a.NUM ? a.NUM - b.NUM : a.NAME.localeCompare(b.NAME)))
    .map((f) => `<option value="${linkName(f.PLACE_ID, places[f.PLACE_ID])}">${esc(places[f.PLACE_ID].name)}</option>`).join('')}</optgroup>`).join('');
  $('#jump').innerHTML = opts;
  const show = () => {
    const id = location.hash.length > 1 ? resolve(location.hash, places) : 'HOUSE-49';
    const p = places[id];
    if (!p || p.level === 'state') { $('#sheet').innerHTML = '<p>Place not found.</p>'; return; }
    $('#jump').value = linkName(id, p);
    $('#back').href = `index.html#${linkName(id, p)}`;
    document.title = `${p.name}: Colorado Uncovered Fact Sheet`;
    delete document.body.dataset.ready;
    ROWS = 5;
    $('#sheet').innerHTML = sheet(id, p, places, shapes, heat, weather);
    fitPage($('#sheet'));
    if (overPage($('#sheet'))) { ROWS = 4; $('#sheet').innerHTML = sheet(id, p, places, shapes, heat, weather); fitPage($('#sheet')); }
    const shape = shapes[p.level].features.find((f) => f.properties.PLACE_ID === id);
    drawMap(shape).then(() => { document.body.dataset.ready = '1'; });
  };
  $('#jump').addEventListener('change', (e) => { location.hash = e.target.value; });
  $('#print').addEventListener('click', () => print());
  addEventListener('hashchange', show);
  show();
}

init().catch((e) => { console.error(e); $('#sheet').innerHTML = '<p>The fact sheet could not load.</p>'; });
