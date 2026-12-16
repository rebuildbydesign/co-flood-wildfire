// One fact sheet for any place: county, municipality, State House, State Senate or Congressional district.
// Same numbers as the map popup (data/places.json). Prints to one Letter page.

import { ASSET_TYPES, CHAMBER, DISTRICT_VIEWS, MAPBOX_TOKEN, SEAT, VIEWS } from './config.js';
import { count, escapeHTML as esc, money, pct } from './format.js';

const $ = (s) => document.querySelector(s);
const get = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.json(); });
const KIND = { county: 'County', town: 'Municipality', ...CHAMBER };
const GAP_WORDS = { no_parcels: 'no property data', no_fema: 'no flood map', partial_fema: 'flood map covers only part',
  no_values: 'no property values', most_values_missing: 'most property values missing' };
const ROWS = 5;
const KINDS = { county: 'counties', town: 'municipalities', house: 'State House districts', senate: 'State Senate districts', congress: 'Congressional districts' };
const nth = (n) => `${n}${[, 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1) && n % 10] || 'th'}`;
// "3rd of 65 State House districts". No rank for zero: a tie at the bottom says nothing.
const rankLine = (p, h, d) => (p.rank?.[h] && d.parcels > 0
  ? ` · <b>${nth(p.rank[h][0])}</b> of ${p.rank[h][1]} ${KINDS[p.level]}` : '');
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
  const split = key === 'fire' && d.hi ? `<p class="split"><i class="sw sw-hi"></i>${count(d.hi.parcels)} High <i class="sw sw-mo"></i>${count(d.parcels - d.hi.parcels)} Medium</p>` : '';
  return `<section class="hz hz-${key}"><h3>${title}</h3>
    <p class="big">${count(d.parcels)}</p><p class="big-label">properties${d.share == null ? '' : `, ${pct(d.share)} of all here`}</p>
    <p class="vs">Colorado: ${pct(state[key].share)}${rankLine(p, key, d)}</p>
    ${split}
    <dl>
      <dt>Est. residents</dt><dd>${count(d.residents)}</dd>
      <dt>Property value</dt><dd>${noValue ? 'No data' : money(d.value)}</dd>
      <dt>Est. property tax a year</dt><dd>${noValue ? 'No data' : money(d.tax)}</dd>
    </dl></section>`;
}

// Hot days: one slim row under the three hazard boxes, so the page still prints on one sheet.
function heatStrip(p, h, state) {
  if (!h) return '';
  const r = Math.round, years = 20, mx = Math.max(...h.y, 1);
  const bars = h.y.map((v, i) => `<rect x="${i * 5}" y="${22 - (v / mx) * 22}" width="4" height="${(v / mx) * 22}"/>`).join('');
  const change = r(h.l) - r(h.e);
  return `<section class="heat-strip">
    <h3>Hot Days <span>90°F or more</span></h3>
    <p class="hs-big"><b>${r(h.d)}</b> days a year</p>
    <p class="hs-dec"><span class="ln">2005 to 2014: <b>${r(h.e)}</b></span><span class="ln">2015 to 2024: <b>${r(h.l)}</b> (${change > 0 ? '+' : ''}${change})</span></p>
    <p class="hs-vs"><span class="ln">Colorado: ${r(state.d)}${h.rank ? ` · <b>${nth(h.rank[0])}</b> of ${h.rank[1]} ${KINDS[p.level]}` : ''}</span>${h.src === 'area' ? `<span class="ln">Land-area average: ${p.no_parcels ? 'no property data' : 'no residents'}</span>` : ''}</p>
    <svg class="hs-bars" viewBox="0 0 ${years * 5} 22" role="img" aria-label="Hot days each year, 2005 to 2024">${bars}</svg>
  </section>`;
}

function assetTable(p) {
  const rows = Object.entries(p.assets).map(([t, [n, flood, noMap, fire = 0, both = 0]]) => ({ name: ASSET_TYPES[t], n, flood, noMap, fire, both }))
    .filter((r) => r.n);
  if (!rows.length) return '<section class="block"><h3>Public Assets at Risk</h3><p class="fine">No public assets in our list here.</p></section>';
  const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
  const top = rows.filter((r) => r.flood + r.fire).sort((a, b) => b.flood + b.fire - a.flood - a.fire).slice(0, 5);
  const fl = (v) => (p.no_fema ? '–' : count(v));
  return `<section class="block"><h3>Public Assets at Risk</h3>
    <table><thead><tr><th>Type</th><th>Total</th><th class="c-flood">Flood</th><th class="c-fire">Wildfire</th><th class="c-both">Both</th></tr></thead>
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

function districtsBlock(p, places) {
  if (!p.districts) return '';
  const say = (ids) => (ids.length === 1 ? `District ${places[ids[0]].num}${places[ids[0]].rep ? `, ${esc(places[ids[0]].rep)}` : ''}`
    : `Districts ${ids.map((id) => places[id].num).join(', ')}`);
  return `<section class="block"><h3>Who Represents ${p.level === 'county' ? 'This County' : 'This Place'}${DISTRICT_VIEWS.some((v) => p.districts[v]?.length > 1) ? ' <span class="h3-note">most properties first</span>' : ''}</h3>
    <div class="reps3">${DISTRICT_VIEWS.map((v) => `<div><p class="rep-kind">${VIEWS[v].label}</p><p>${say(p.districts[v] || [])}</p></div>`).join('')}</div>
  </section>`;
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

// Shown while partners review (hidden with ?final). Starter ideas only, written to be edited.
const FINAL = new URLSearchParams(location.search).has('final');
function review(p) {
  if (FINAL) return '';
  return `<div class="review">
    <section class="idea-box"><p class="idea-tag">Draft for review · starter ideas, not positions</p>
      <h3>What the State Can Do</h3>
      <ul>
        <li>Fund projects that lower flood and wildfire risk before the next disaster, for example through a state resilience fund or bond.</li>
        <li>Help places with missing flood maps or property data close those gaps, so every community can be counted.</li>
        <li>Protect the public facilities listed here, like schools, fire stations and water plants, as they are repaired or rebuilt.</li>
      </ul></section>
    <section class="idea-box"><p class="idea-tag">Draft for review · tell us what to add</p>
      <h3>What Else Should This Page Show?</h3>
      <ul>
        <li>Federal disaster money already spent here (FEMA)</li>
        <li>Share of homes in FEMA’s floodplain with flood insurance (FEMA, by county)</li>
        <li>Past fires and floods that hit this ${KINDS[p.level].replace(/ies$/, 'y').replace(/s$/, '')}</li>
      </ul></section>
  </div>`;
}

// Too long for one Letter page (e.g. review boxes + hot days row): tighten step by step, only as far as needed.
// Goal: all text on the page with at least 10px to spare (the bottom padding may shrink).
function fitPage(el) {
  el.classList.remove('fit1', 'fit2', 'fit3');
  const over = () => el.scrollHeight - parseFloat(getComputedStyle(el).paddingBottom) + 10 > 11 * 96;
  for (const k of ['fit1', 'fit2', 'fit3']) {
    if (!over()) break;
    el.classList.add(k);
  }
}

function sheet(id, p, places, shapes, heat) {
  const district = DISTRICT_VIEWS.includes(p.level);
  const shape = shapes[p.level].features.find((f) => f.properties.PLACE_ID === id);
  const where = p.level === 'town' ? p.counties.join(', ') : district ? (Object.keys(p.by_county).length === 1 ? places[Object.keys(p.by_county)[0]].name : `${Object.keys(p.by_county).length} counties`) : '';
  return `
  <header class="top">
    <img src="img/RBD-logo.png" alt="Rebuild by Design" width="54" height="53">
    <div><p class="eyebrow">Colorado Wildfire + Flood Risk</p><p class="draft">Fact Sheet · Draft for review, numbers will change</p></div>
  </header>
  <div class="title-row">
    <div class="title">
      <p class="kind">${p.level === 'town' && p.name.startsWith('Unincorporated ') ? 'Unincorporated Area' : KIND[p.level]}</p>
      <h1${p.name.length > 22 ? ' class="long"' : ''}>${esc(p.name)}</h1>
      ${district ? `<p class="seat">${SEAT[p.level]}: ${p.rep ? esc(p.rep) : '<span class="tbc">name from the Jan 2027 roster</span>'}</p>` : ''}
      ${where ? `<p class="ctx">${where}</p>` : ''}
      ${headline(p)}
    </div>
    ${placeMap(shape, shapes.county)}
  </div>
  <div class="hz-row">${['flood', 'fire', 'both'].map((k) => hazardBlock(p, places.STATE, k)).join('')}</div>
  ${heatStrip(p, heat[id], heat.STATE)}
  <div class="two-col">
    ${assetTable(p)}
    ${district ? breakdown(p, places) : p.level === 'county' ? breakdown(p, places) : districtsBlock(p, places)}
  </div>
  ${p.level === 'county' ? `<div class="full">${districtsBlock(p, places)}</div>` : ''}
  ${gaps(p)}
  ${review(p)}
  <footer class="foot">
    <p><b>How we count.</b> High flood risk: half or more of a property’s land is in the 100-year floodplain. Elevated wildfire risk: half or more is at Colorado’s 40th percentile or higher on the Forest Service’s Risk to Homes map (High = 70th and up).
    Hot days: days with a high of 90°F or more, 2005 to 2024, from a 4 km temperature grid, averaged where people live. Residents and tax are estimates. Ranks compare places of the same kind with data. Full method on the map.</p>
    <p class="src">Sources: FEMA NFHL; CWCB; USDA Forest Service Wildfire Risk to Communities (2024); Colorado parcels and assessor values; Data Source: <a href="https://www.regrid.com" target="_blank" rel="noopener">Regrid</a>; US Census 2020; NOAA PRISM (hot days).
    Full map: rebuildbydesign.github.io/co-flood-wildfire · Rebuild by Design, December 2026 draft.</p>
  </footer>`;
}

async function init() {
  await window.gateOpen; // same password page as the map
  const views = ['county', 'town', ...DISTRICT_VIEWS];
  const [places, heat, ...geo] = await Promise.all([get('data/places.json'), get('data/heat.json'), ...views.map((v) => get(VIEWS[v].file))]);
  const shapes = Object.fromEntries(views.map((v, i) => [v, geo[i]]));
  const opts = views.map((v) => `<optgroup label="${VIEWS[v].label}">${shapes[v].features.map((f) => f.properties)
    .sort((a, b) => (a.NUM ? a.NUM - b.NUM : a.NAME.localeCompare(b.NAME)))
    .map((f) => `<option value="${f.PLACE_ID}">${esc(places[f.PLACE_ID].name)}</option>`).join('')}</optgroup>`).join('');
  $('#jump').innerHTML = opts;
  const show = () => {
    const id = decodeURIComponent(location.hash.slice(1)) || 'HOUSE-49';
    const p = places[id];
    if (!p || p.level === 'state') { $('#sheet').innerHTML = '<p>Place not found.</p>'; return; }
    $('#jump').value = id;
    $('#back').href = `index.html#${id}`;
    document.title = `${p.name}: Colorado Wildfire + Flood Fact Sheet (Draft)`;
    delete document.body.dataset.ready;
    $('#sheet').innerHTML = sheet(id, p, places, shapes, heat);
    fitPage($('#sheet'));
    const shape = shapes[p.level].features.find((f) => f.properties.PLACE_ID === id);
    drawMap(shape).then(() => { document.body.dataset.ready = '1'; });
  };
  $('#jump').addEventListener('change', (e) => { location.hash = e.target.value; });
  $('#print').addEventListener('click', () => print());
  addEventListener('hashchange', show);
  show();
}

init().catch((e) => { console.error(e); $('#sheet').innerHTML = '<p>The fact sheet could not load.</p>'; });
