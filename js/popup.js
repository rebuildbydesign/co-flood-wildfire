// The place popup: name, hazard tabs, the picked hazard's numbers + public assets, then places and districts; all three hazards side by side folded at the bottom.
// Same for every level (county, municipality, State House, State Senate, Congress). All numbers come prebuilt in places.json.

import { ASSET_TYPES, CHAMBER, DISTRICT_VIEWS, HAZARDS, hazardWords, SEAT, VIEWS } from './config.js';
import { count, escapeHTML as esc, money, pct } from './format.js';
import { atLevel } from './levels.js';

const SHORT = { flood: 'Flood', fire: 'Wildfire', both: 'Both' };
const KINDS = { county: 'counties', town: 'municipalities', house: 'State House districts', senate: 'State Senate districts', congress: 'Congressional districts' };
const GAP_WORDS = { no_parcels: 'no property data', no_fema: 'no flood map', partial_fema: 'partial flood map', no_values: 'no property values', most_values_missing: 'most values missing' };
const TOP_ASSETS = 5;
const nth = (n) => `${n}${[, 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1) && n % 10] || 'th'}`;
const about = (n) => count(Math.round(n / (n < 10000 ? 100 : 1000)) * (n < 10000 ? 100 : 1000));
const isDistrict = (p) => DISTRICT_VIEWS.includes(p.level);
const titleWords = (s) => s.replace(/\b(?!at\b|and\b)\w/g, (c) => c.toUpperCase()); // at high flood risk -> at High Flood Risk
const chev = '<span class="c-chev" aria-hidden="true">›</span>';

// A hazard with no number here. No property data is said once, in the header.
function gapFor(p, k) {
  if (p.no_parcels) return '–';
  if (k !== 'flood' && p.not_run) return 'Not measured yet';
  if (k !== 'fire' && p.no_fema) return 'No flood map available';
  return null;
}

function head(p, id, places) {
  const kind = isDistrict(p) ? CHAMBER[p.level] : p.level === 'county' ? 'County' : p.name.startsWith('Unincorporated ') ? 'Unincorporated Area' : 'Municipality';
  const back = p.level === 'town' ? p.county_ids.map((c) => `<button class="c-back" data-goto="${c}">‹ ${esc(places[c].name)}</button>`).join('') : '';
  return `<header class="c-head">${back}
    <span class="kind">${kind}</span>
    <h2>${esc(p.name)}</h2>
    ${isDistrict(p) ? `<p class="c-seat">${SEAT[p.level]}: ${p.rep ? esc(p.rep) : '<i>name from the Jan 2027 roster</i>'}</p>` : ''}
    <p class="c-sub">${p.no_parcels ? 'No property data from the state yet' : `Home to about <b>${about(p.residents)}</b> people on <b>${count(p.parcels)}</b> properties`}</p>
    <a class="c-sheet" href="factsheet.html#${id}" target="_blank" rel="noopener">Fact Sheet ↗</a>
  </header>`;
}

// Top 10 among 20+ places of the same kind; with fewer (Congress, 8), only 1st counts.
function isTop(p, k) {
  const r = p.rank?.[k];
  return !!r && p[k].parcels > 0 && p.lv === 'all' && (r[1] >= 20 ? r[0] <= 10 : r[0] === 1);
}

// "1st/50" in the table, "1st of 50" on the card; top 10 gets the white box.
function rankText(p, k, mid = ' of ', end = '') {
  const r = p.rank?.[k];
  if (!r || !(p[k].parcels > 0) || p.lv !== 'all') return '–';
  const txt = `${nth(r[0])}${mid}${r[1]}${end}`;
  return isTop(p, k) ? `<span class="rank-top">${txt}</span>` : txt;
}

// Every number for all three hazards at once. Column headings pick the hazard for the map and the right side.
function compareTable(p, hz) {
  const keys = Object.keys(HAZARDS);
  const v = (k, f) => (gapFor(p, k) ? '–' : f(p[k], k));
  const noVal = (d) => d.value == null;
  const rank = (d, k) => rankText(p, k, `<small>/`, '</small>');
  const rows = [
    ['parcels', 'Properties', (d) => count(d.parcels)],
    ['share', 'Share of all', (d) => (d.share == null ? '–' : pct(d.share))],
    ['value', 'Property value', (d) => (noVal(d) ? '–' : money(d.value))],
    ['tax', 'Est. tax a year', (d) => (noVal(d) ? '–' : money(d.tax))],
    ['residents', 'Est. residents', (d) => count(d.residents)],
    ['rank', 'Rank in Colorado', rank],
  ];
  const notes = [...new Set(keys.map((k) => gapFor(p, k)).filter((g) => g && g !== '–'))].map((g) => `${g}, so those columns are blank.`);
  if (p.partial_fema) notes.push('FEMA’s flood map covers only the area around Silt, so flood and both counts are low.');
  if (p.most_values_missing && !p.no_values) notes.push('Most property values are missing here, so dollar totals are too low.');
  if (p.lv !== 'all' && !p.no_parcels) notes.push(`Wildfire and Both show ${p.lv === 'hi' ? 'High' : 'Medium'} wildfire risk only. Change it under Step 2. Ranks count both levels.`);
  return `<table class="hp-compare"><thead><tr><th></th>${keys.map((k) =>
    `<th><span class="hp-head ${HAZARDS[k].css}">${SHORT[k]}</span></th>`).join('')}</tr></thead>
    <tbody>${rows.map(([key, label, f]) => `<tr class="r-${key}"><th>${label}</th>${keys.map((k) =>
      `<td class="${HAZARDS[k].css}${k === hz ? ' on' : ''}" data-h="${k}" data-r="${key}">${v(k, f)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${notes.map((n) => `<p class="c-note">${n}</p>`).join('')}`;
}

// Districts whose totals leave out a county with a data gap.
function gapLine(p) {
  if (!p.gaps?.length) return '';
  const items = Object.keys(GAP_WORDS).map((k) => [k, p.gaps.filter((g) => g.kind === k).map((g) => g.county.replace(/ County$/, ''))])
    .filter(([, c]) => c.length).map(([k, c]) => `${GAP_WORDS[k]}: ${esc(c.join(', '))}`);
  return `<details class="c-gaps" data-k="gaps"><summary>Some totals are low: data gaps in ${p.gaps.length} ${p.gaps.length > 1 ? 'counties' : 'county'}</summary><p>${items.join('. ')}.</p></details>`;
}

// Public assets for one hazard, highest share at risk first. Where FEMA mapped only part of a place, flood and both count the mapped part.
function assetSection(p, hz) {
  const rows = Object.entries(p.assets).map(([t, [n, flood, noMap, fire = 0, both = 0]]) => ({ name: ASSET_TYPES[t], n: hz !== 'fire' && p.partial_fema ? n - noMap : n, hit: { flood, fire, both }[hz] }))
    .filter((r) => r.n);
  if (!rows.length) return '';
  const hit = rows.filter((r) => r.hit).sort((a, b) => b.hit / b.n - a.hit / a.n || a.name.localeCompare(b.name)); // longest bar first, ties A to Z
  const list = (rs) => `<ul class="c-bars ${HAZARDS[hz].css}">${rs.map((r) => `<li><span>${r.name}</span><span class="c-num">${count(r.hit)} of ${count(r.n)}</span><b class="c-pct">${pct(r.hit / r.n)}</b>
    <i style="--w:${(100 * r.hit) / r.n}%"></i></li>`).join('')}</ul>`;
  const total = rows.reduce((s, r) => s + r.n, 0), atRisk = rows.reduce((s, r) => s + r.hit, 0);
  const noMap = hz !== 'fire' && p.no_fema;
  return `<section class="c-block c-assets"><h3><span>Public Assets ${titleWords(hazardWords(hz, p.lv))}</span><span class="c-right">${noMap ? 'No flood map' : `<b>${count(atRisk)}</b> of ${count(total)}`}</span></h3>
    ${noMap ? '<p class="c-note">No flood map here, so flood risk is unknown.</p>' : hit.length ? list(hit.slice(0, TOP_ASSETS)) : `<p class="c-note">None ${hazardWords(hz, p.lv)}.</p>`}
    ${!noMap && hit.length > TOP_ASSETS ? `<details class="c-more" data-k="assets-more"><summary>Show ${hit.length - TOP_ASSETS} more</summary>${list(hit.slice(TOP_ASSETS))}</details>` : ''}</section>`;
}

// Municipalities in a county, or counties in a district: one number each, for the hazard picked. Counts only the part inside.
function placeSection(p, places, hz) {
  const src = isDistrict(p) ? p.by_county : p.level === 'county' ? p.by_town : null;
  if (!src) return '';
  const i = Object.keys(HAZARDS).indexOf(hz);
  const rows = Object.entries(src).map(([id, n]) => ({ id, name: places[id].name, v: n[i] }))
    .sort((a, b) => (b.v ?? -1) - (a.v ?? -1) || a.name.localeCompare(b.name));
  const title = isDistrict(p) ? 'Counties in This District' : `Municipalities in ${esc(p.name)}`;
  return `<section class="c-block c-places"><h3><span>${title}</span><span class="c-right">${rows.length}</span></h3>
    ${p.no_parcels ? '' : `<p class="c-note">Properties ${hazardWords(hz, p.lv)}${isDistrict(p) ? ', in the part inside this district' : ''}.</p>`}
    <ul class="c-rows">${rows.map((r) => `<li><button data-goto="${r.id}"><span>${esc(r.name)}</span>${p.no_parcels ? '' : `<b class="c-num ${HAZARDS[hz].css}">${count(r.v)}</b>`}${chev}</button></li>`).join('')}</ul></section>`;
}

// Districts covering this place (most properties first), and the districts of a searched address.
function districtSection(p, places, address) {
  const link = (id, text = places[id].num) => `<button class="rep-link" data-goto="${id}">${text}</button>`;
  const sep = '<span class="rep-sep">·</span>';
  const addr = address ? DISTRICT_VIEWS.filter((v) => address[v]) : [];
  if (!p.districts && !addr.length) return '';
  return `<section class="c-block c-reps"><h3><span>Who Represents This Place</span></h3>
    ${addr.length ? `<div class="c-addr"><span class="c-label">This address</span>${addr.map((v) => link(address[v], `${VIEWS[v].label} ${places[address[v]].num}`)).join(sep)}</div>` : ''}
    ${p.districts ? `<dl class="rep-list">${DISTRICT_VIEWS.map((v) => `<dt>${VIEWS[v].label}</dt><dd>${(p.districts[v] || []).map((id) => link(id)).join(sep)}</dd>`).join('')}</dl>` : ''}
  </section>`;
}

// Big tabs under the name pick the hazard for the map and everything below them (Judy's direction A, 9 Dec).
function hazardTabs(p, hz) {
  return `<div class="c-tabs" role="group" aria-label="Pick a hazard">${Object.keys(HAZARDS).map((k) => {
    const g = gapFor(p, k);
    return `<button class="hp-col ${HAZARDS[k].css}" data-pick="${k}" aria-pressed="${k === hz}"><span class="t-name">${SHORT[k]}</span><span class="t-num">${g || `${count(p[k].parcels)} properties`}</span></button>`;
  }).join('')}</div>`;
}

// The picked hazard's numbers, with the notes that apply to them.
function hazardCard(p, hz) {
  const d = p[hz], g = gapFor(p, hz), noVal = d.value == null;
  const notes = [];
  if (p.partial_fema && hz !== 'fire') notes.push('FEMA’s flood map covers only the area around Silt, so this count is low.');
  if (p.most_values_missing && !p.no_values) notes.push('Most property values are missing here, so dollar totals are too low.');
  if (p.lv !== 'all' && hz !== 'flood' && !p.no_parcels) notes.push(`Showing ${p.lv === 'hi' ? 'High' : 'Medium'} wildfire risk only. Change it under Step 2. Ranks count both levels.`);
  if (isTop(p, hz)) notes.push(`<span class="rank-top key"></span> Boxed rank = ${p.rank[hz][1] >= 20 ? 'top 10' : 'highest'} among Colorado ${KINDS[p.level]}.`);
  const big = g ? `<p class="c-gap">${g === '–' ? 'No property data' : g}</p>`
    : `<p class="c-big">${g ? '–' : count(d.parcels)}</p><p class="c-words">properties ${hazardWords(hz, p.lv)}${d.share == null || g ? '' : `, <b>${pct(d.share)}</b> of all`}</p>`;
  const rows = g ? '' : `<dl class="c-stats">
      <dt>Property value</dt><dd>${noVal ? '–' : money(d.value)}</dd>
      <dt>Est. tax a year</dt><dd>${noVal ? '–' : money(d.tax)}</dd>
      <dt>Est. residents</dt><dd>${count(d.residents)}</dd>
      <dt>Rank in Colorado</dt><dd>${rankText(p, hz)}</dd></dl>`;
  return `<div class="c-card">${big}${rows}${notes.map((n) => `<p class="c-note">${n}</p>`).join('')}</div>`;
}

export function placePanel(place, places, hz, lv, { id, address, ready }) {
  const p = atLevel(place, lv);
  const lower = [placeSection(p, places, hz), districtSection(p, places, address)].filter(Boolean);
  return `${head(p, id, places)}${hazardTabs(p, hz)}
  <div class="c-cols c-hz ${HAZARDS[hz].css}">
    <div class="c-lcol">${hazardCard(p, hz)}</div>
    <div class="c-rcol">${assetSection(p, ready ? hz : 'flood')}</div>
  </div>
  ${lower.length ? `<div class="c-lower${lower.length > 1 ? ' two' : ''}">${lower.join('')}</div>` : ''}
  ${gapLine(p) ? `<div class="c-pad">${gapLine(p)}</div>` : ''}
  <details class="c-compare" data-k="compare"><summary>Compare Flood, Wildfire and Both</summary>${compareTable(p, hz)}</details>`;
}
