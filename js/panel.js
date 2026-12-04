// HTML for the place panel, asset popups, legend, statewide card and About box.
// One panel component serves every level (state, county, town).

import { ASSET_TYPES, fireLevel, floodLevel, FLOODPLAIN_LABEL, HAZARDS, hazardWords, LEVEL_WORDS } from './config.js';
import { count, escapeHTML as esc, money, pct, titleCase } from './format.js';
import { atLevel } from './levels.js';

const WHERE_ROWS = 8;

function stat(value, label, note = '') {
  return `<div class="stat"><b>${value}</b><span>${label}</span>${note}</div>`;
}

// High and Medium switches. Each shows its own count (n) if given, and stays readable when off.
export const levelSwitches = (n, lv) => `<div class="lv-switches" role="group" aria-label="Wildfire levels to count">${[['hi', 'High'], ['mo', 'Medium']].map(([k, name]) =>
  `<button class="lv-switch lv-${k}" data-level="${k}" aria-pressed="${lv === 'all' || lv === k}"><span class="tick" aria-hidden="true"></span>${n ? `<b>${count(n[k])}</b> ` : ''}${name}</button>`).join('')}</div>`;
const split = (n, lv) => `<div class="split"><div class="split-bar">${['hi', 'mo'].map((k) =>
  `<i class="${lv === 'all' || lv === k ? `sw-${k}` : 'sw-off'}" style="width:${(100 * n[k]) / (n.hi + n.mo || 1)}%"></i>`).join('')}</div>${levelSwitches(n, lv)}</div>`;

const card = (h, body, gap) => `<div class="hz-card ${h.css}${gap ? ' is-gap' : ''}"><div class="card-label">${h.label}</div>${gap ? `<p class="gap">${gap}</p>` : body}</div>`;

function hazardCard(p, key, active) {
  const h = { ...HAZARDS[key], css: `${HAZARDS[key].css}${key === active ? ' is-active' : ''}` };
  if (p.no_parcels) return card(h, '', 'No property data from the state');
  if (key !== 'flood' && p.not_run) return card(h, '', 'Not measured yet');
  if (key !== 'fire' && p.no_fema) return card(h, '', 'No flood map available');
  const d = p[key];
  const noValue = d.value == null;
  return card(h, `<div class="stats">
      ${stat(count(d.parcels), `properties ${hazardWords(key, p.lv)}${d.share == null ? '' : ` (${pct(d.share)})`}`)}
      ${stat(noValue ? 'No value data' : money(d.value), 'total value of these properties')}
      ${stat(noValue ? 'No value data' : money(d.tax), 'est. property tax they pay a year')}
      ${stat(count(d.residents), 'est. residents living there')}
    </div>
    ${key === 'fire' && p.split.hi + p.split.mo ? split(p.split, p.lv) : ''}
    ${p.most_values_missing && !noValue ? '<p class="fine">Most property values are missing here, so these dollar totals are too low.</p>' : ''}
    ${key !== 'fire' && p.partial_fema ? '<p class="fine">FEMA’s flood map covers only the area around Silt, so this count is low.</p>' : ''}`);
}

// Where FEMA mapped only part of a place, flood and both count out of the assets inside the mapped part.
const assetRows = (p, hz) => Object.entries(p.assets).map(([type, [total, flood, noMap, fire = 0, both = 0, hi = 0]]) =>
  ({ type, name: ASSET_TYPES[type], total: hz !== 'fire' && p.partial_fema ? total - noMap : total, flood, fire, both, hi })).filter((r) => r.total);
const addUp = (rows, k) => rows.reduce((s, r) => s + r[k], 0);
const SHOWN = 6;

// Public assets for one hazard, most at risk first. Every type gets a bar and a percent.
// Until the wildfire results for public assets are in (ready = false), this stays on flood.
const ALWAYS = ['SCHOOL', 'FIRE_EMS', 'HOSPITAL']; // always in view when any are at risk
const SHORT = { flood: 'Flood', fire: 'Wildfire', both: 'Both' };
function assetSection(p, picked, ready) {
  const hz = ready ? picked : 'flood';
  const h = { ...HAZARDS[hz], words: hazardWords(hz, p.lv) };
  const all = assetRows(p, hz);
  if (!all.length) return '<div class="assets"><h3>Public Assets at Risk</h3><p class="gap">No public assets in our list here.</p></div>';
  const total = addUp(all, 'total');
  const gap = (k) => k !== 'fire' && p.no_fema;
  const tabs = `<div class="hz-tabs" role="group" aria-label="Pick a hazard">${Object.keys(HAZARDS).map((k) =>
    `<button class="${HAZARDS[k].css}" data-pick="${k}" aria-pressed="${k === hz}"${ready || k === 'flood' ? '' : ' disabled'}><b>${!ready && k !== 'flood' ? 'Soon' : gap(k) ? 'No Map' : pct(addUp(assetRows(p, k), k) / addUp(assetRows(p, k), 'total'))}</b>${SHORT[k]}</button>`).join('')}</div>`;
  const head = `<div class="assets one-hz ${h.css}"><h3>Public Assets ${cap(h.words)}</h3>${tabs}`;
  if (gap(hz)) return `${head}<p class="gap">No flood map available here, so flood risk is unknown.</p></div>`;
  const rows = all.filter((r) => r[hz] > 0).sort((a, b) => b[hz] - a[hz] || a.total - b.total);
  const none = all.filter((r) => !r[hz]);
  const li = (r) => `<li class="bar-row"><span class="bar-name">${r.name}</span><span class="bar-value">${count(r[hz])} of ${count(r.total)}</span>
    <b class="bar-pct">${pct(r[hz] / r.total)}</b><span class="bar-track">${hz === 'fire' ? `<i class="sw-hi" style="width:${(r.hi / r.total) * 100}%"></i><i class="sw-mo" style="width:${((r.fire - r.hi) / r.total) * 100}%"></i>` : `<span class="bar-fill" style="width:${(r[hz] / r.total) * 100}%"></span>`}</span></li>`;
  const pinned = rows.filter((r) => ALWAYS.includes(r.type));
  const top = new Set([...pinned, ...rows.filter((r) => !pinned.includes(r)).slice(0, SHOWN - pinned.length)]);
  const more = rows.filter((r) => !top.has(r));
  return `${head}
    <p class="a2-line"><b>${count(addUp(all, hz))}</b> of ${count(total)} public assets ${hz !== 'fire' && p.partial_fema ? 'in the part FEMA has mapped ' : ''}are ${h.words}.</p>
    ${hz === 'fire' && p.assetSplit.hi + p.assetSplit.mo ? levelSwitches(p.assetSplit, p.lv) : ''}
    <ul class="bars">${rows.filter((r) => top.has(r)).map(li).join('')}</ul>
    ${more.length || none.length ? `<details class="more"><summary>Show ${more.length + none.length} More</summary><ul class="bars">${more.map(li).join('')}</ul>
      ${none.length ? `<p class="fine">None ${h.words}: ${none.map((r) => `${r.name} (0 of ${count(r.total)})`).join(', ')}.</p>` : ''}</details>` : ''}</div>`;
}

const cap = (w) => w.replace('at high', 'at High').replace(/elevated|high(?= wildfire)|medium/, (x) => x[0].toUpperCase() + x.slice(1)).replace('at flood and', 'at Flood and').replace('flood risk', 'Flood Risk').replace('wildfire risk', 'Wildfire Risk');

// Every municipality in the county with all three counts, most at risk first for the hazard picked.
// Counts only the part of each municipality inside this county, so the list adds up to the county's cards.
function whereList(p, places, hz) {
  if (p.level !== 'county') return '';
  const keys = Object.keys(HAZARDS); // by_town holds [flood, fire, both]
  const i = keys.indexOf(hz);
  const rows = Object.entries(p.by_town).map(([id, n]) => ({ id, name: places[id].name, n }))
    .sort((a, b) => (b.n[i] ?? 0) - (a.n[i] ?? 0) || a.name.localeCompare(b.name));
  const col = (k, text) => `<span class="where-value ${HAZARDS[k].css}${k === hz ? ' is-active' : ''}">${text}</span>`;
  const say = (t) => `${t.name}. Properties: ${keys.map((k, x) => `${t.n[x] == null ? 'no number' : count(t.n[x])} ${hazardWords(k, p.lv)}`).join(', ')}`;
  const li = (t) => `<li><button class="where-row" data-goto="${t.id}" aria-label="${esc(p.no_parcels ? t.name : say(t))}">
      <span class="where-name">${esc(t.name)}</span>
      ${p.no_parcels ? '' : keys.map((k, x) => col(k, count(t.n[x]))).join('')}<span class="where-arrow" aria-hidden="true">›</span>
    </button></li>`;
  const more = rows.slice(WHERE_ROWS);
  return `<div class="where">
    <h3>Municipalities in ${esc(p.name)}</h3>
    ${p.no_parcels ? '' : `<p class="a2-line">Number of properties at risk. Select a place to see more.</p>
    <div class="where-head" aria-hidden="true"><span class="where-name"></span>${keys.map((k) => col(k, SHORT[k])).join('')}<span class="where-arrow"></span></div>`}
    <ul>${rows.slice(0, WHERE_ROWS).map(li).join('')}</ul>
    ${more.length ? `<details class="more"><summary>Show ${more.length} More</summary><ul>${more.map(li).join('')}</ul></details>` : ''}
  </div>`;
}

function countyNames(counties) {
  if (counties.length === 1) return counties[0];
  const bare = counties.map((c) => c.replace(/ County$/, ''));
  return `${bare.slice(0, -1).join(', ')} and ${bare.at(-1)} counties`;
}

function header(p) {
  const kind = { state: 'State', county: 'County', town: p.name.startsWith('Unincorporated ') ? 'Unincorporated Area' : 'Municipality' }[p.level];
  const where = p.level === 'town' ? `<p class="ctx">${esc(countyNames(p.counties))}</p>` : '';
  const props = p.no_parcels ? 'No property data from the state'
    : `<b>${count(p.parcels)}</b> properties`;
  const back = p.level === 'town'
    ? `<nav class="back-row">${p.county_ids.map((id, i) =>
      `<button class="back-btn" data-goto="${id}">‹ Back to ${esc(p.counties[i])}</button>`).join('')}</nav>` : '';
  return `${back}<header class="place-head"><span class="kind">${kind}</span><h2>${esc(p.name)}</h2>${where}<p class="ctx">${props}</p></header>`;
}

export function placePanel(place, places, hz, lv) {
  const p = atLevel(place, lv);
  return `<div class="panel-cols">
    <div class="panel-left">
      ${header(p)}
      ${Object.keys(HAZARDS).map((k) => hazardCard(p, k, hz)).join('')}
    </div>
    <div class="panel-right">
      ${assetSection(p, hz, places.STATE.asset_fire)}
      ${whereList(p, places, hz)}
    </div>
  </div>`;
}

// One line per hazard, so a place can read High for one and Medium for the other.
const levels = (a, ready) => `${ready ? `<span class="lv"><span class="sw ${a.w ? (a.w === 2 ? 'sw-hi' : 'sw-mo') : 'sw-none'}"></span>Wildfire risk: <b>${fireLevel(a.w)}</b></span>` : ''}
    <span class="lv"><span class="sw ${(a.fl ?? a.f) === 'y' ? 'sw-parcel' : 'sw-none'}"></span>Flood risk: <b>${floodLevel(a.fl ?? a.f)}</b></span>`;

export function assetPopup(f, ready) {
  const a = f.properties;
  const kind = (a.t || '').replace(/^(Bridge|Culvert) - /, '$1 condition: ');
  const place = [titleCase(a.mu), a.c && `${a.c} County`].filter(Boolean).join(', ');
  return `<div class="asset-pop">
    <span class="kind">${ASSET_TYPES[a.a] || a.a}</span>
    <strong>${esc(titleCase(a.n) || 'Unnamed')}</strong>
    ${kind ? `<span>${esc(kind)}</span>` : ''}
    ${a.ad ? `<span>${esc(titleCase(a.ad))}</span>` : ''}
    ${place ? `<span>${esc(place)}</span>` : ''}
    ${levels(a, ready)}
  </div>`;
}

export function assetTip(f, ready) {
  const a = f.properties;
  return `<div class="asset-tip"><strong>${esc(titleCase(a.n) || ASSET_TYPES[a.a])}</strong>${levels(a, ready)}</div>`;
}

export function finding(colorado, hz, lv) {
  const state = atLevel(colorado, lv);
  const h = { ...HAZARDS[hz], words: hazardWords(hz, lv) };
  const a = Object.values(state.assets).reduce((t, [n, flood, , fire = 0, both = 0]) => ({ n: t.n + n, flood: t.flood + flood, fire: t.fire + fire, both: t.both + both }), { n: 0, flood: 0, fire: 0, both: 0 });
  return `<div class="card-label">Statewide, ${h.label}</div>
    <p><b>${count(state[hz].parcels)}</b> properties ${h.words}</p>
    ${hz === 'fire' && lv === 'all' ? `<p class="finding-split">${count(state.split.hi)} High, ${count(state.split.mo)} Medium</p>` : ''}
    <p><b>${count(Math.round(state[hz].residents / 1000) * 1000)}</b> est. residents living there</p>
    <p><b>${money(state[hz].value)}</b> total value of these properties</p>
    <p><b>${money(state[hz].tax)}</b> est. property tax they pay a year</p>
    ${hz === 'flood' || state.asset_fire ? `<p><b>${count(a[hz])}</b> of ${count(a.n)} public assets</p>` : ''}
    <p class="fine">${state[hz].counties_run} of 64 counties measured so far.</p>`;
}

export function legend(hz, assetsOn, riskOnly, ready, lv) {
  const on = (k, html) => (lv === 'all' || lv === k ? html : '');
  const h = HAZARDS[hz];
  const li = (cls, text, style = '') => `<li><span class="${cls}"${style && ` style="${style}"`}></span>${text}</li>`;
  const risk = { flood: li('sw sw-parcel', 'Property at high flood risk') + li('sw sw-floodplain', '100-year floodplain'),
    fire: on('hi', li('sw sw-hi', 'High (70th percentile and up)')) + on('mo', li('sw sw-mo', 'Medium (40th to 70th percentile)')),
    both: li('sw sw-both', `Property ${hazardWords('both', lv)}`) }[hz];
  return `<div class="legend-title">${h.label}</div>
    <ul class="legend-list">${risk}
      ${li('sw sw-hatch', 'No property data from the state')}
      ${hz === 'fire' ? '' : li('sw sw-dots', 'No flood map available')}</ul>
    ${hz === 'fire' ? '<p class="legend-note">Large parcels look bigger than their share of properties.</p>' : ''}
    ${assetsOn ? `<div class="legend-title legend-sub">Public Assets${ready ? '' : ' (Flood Only for Now)'}</div><ul class="legend-list">
      ${!ready || hz === 'flood' || !riskOnly ? li('dot dot-y', 'High flood risk') : ''}
      ${ready && (hz === 'fire' || !riskOnly) ? on('hi', li('dot dot-y dot-hi', 'High wildfire risk')) + on('mo', li('dot dot-y dot-mo', 'Medium wildfire risk')) : ''}
      ${ready && hz !== 'fire' ? li('dot dot-y dot-b', `Flood and ${lv === 'all' ? '' : `${LEVEL_WORDS[lv]} `}wildfire risk`) : ''}
      ${riskOnly ? '' : li('dot dot-n', ready ? 'Not at risk' : 'Not at high flood risk') + li('dot dot-m', 'No flood map available')}</ul>` : ''}`;
}

export function firePopup(f) {
  const hi = f.properties.l === 2;
  return `<div class="asset-pop"><span class="kind">Property</span>
    <strong class="lv"><span class="sw ${hi ? 'sw-hi' : 'sw-mo'}"></span>${hi ? 'High' : 'Medium'} Wildfire Risk</strong>
    <span>Half or more of its land is ${hi ? 'at Colorado’s 70th percentile or higher' : 'at Colorado’s 40th percentile or higher, but less than half is at the 70th'}.</span>
    ${f.properties.b ? '<span class="lv"><span class="sw sw-parcel"></span>Also at high flood risk</span>' : ''}</div>`;
}

export function parcelPopup(f) {
  return `<div class="asset-pop"><span class="kind">Property at High Flood Risk</span>
    <strong>${pct(f.properties.pf)} of its land is in the floodplain</strong></div>`;
}

export function about(places) {
  const from = (src) => countyNames(Object.values(places).filter((p) => p.level === 'county' && p.flood_source === src).map((p) => p.name).sort());
  return `<h2>About This Draft</h2>
    <h3>High Flood Risk</h3>
    <p>A property is at high flood risk when half or more of its land is in the ${FLOODPLAIN_LABEL}. This measures land, not buildings.</p>
    <h3>Elevated Wildfire Risk</h3>
    <p>A property is at elevated wildfire risk when half or more of its land is at or above Colorado’s 40th percentile on the Forest Service’s Risk to Homes map. High means half or more is at the 70th percentile or higher. Medium is the rest. Levels are ranked within Colorado, so a place can have a different level on the Forest Service website.</p>
    <h3>Public Assets</h3>
    <p>An asset counts as at high flood risk when the 100-year floodplain is within 100 ft of it. Parks and Superfund sites count if any part touches it. Wildfire results for public assets are coming.</p>
    <h3>Estimated Residents</h3>
    <p>Each census block’s population is spread across its properties.</p>
    <h3>Floodplain Maps</h3>
    <p>Most counties use FEMA’s flood map. Where FEMA has no final map, ${from('state')} use newer Colorado state flood studies, and ${from('prelim')} uses FEMA’s draft map (2021).</p>
    <h3>Sources</h3>
    <ul>
      <li>FEMA National Flood Hazard Layer, 100-year floodplain</li>
      <li>Colorado state flood studies (CWCB) and a FEMA draft map, for 7 counties with no final FEMA map</li>
      <li>USDA Forest Service, Wildfire Risk to Communities: Risk to Homes (2024)</li>
      <li>State of Colorado public parcels and county assessor values</li>
      <li>US Census 2020 blocks, for estimated residents</li>
      <li>State of Colorado county and municipal boundaries</li>
      <li>Public assets: federal, state and Trust for Public Land datasets</li>
    </ul>
    <h3>Gaps</h3>
    <p>5 counties have no property data. 11 counties have no flood map available, and in Garfield County FEMA’s map covers only the area around Silt. Gaps are shown as patterns, never as zero risk.</p>
    <p>Dollar totals leave out counties with no value data. For flood, that is ${countyNames(places.STATE.flood.no_value)}. For wildfire, it is ${countyNames(places.STATE.fire.no_value)}. Most values are also missing in ${countyNames(Object.values(places).filter((p) => p.level === 'county' && p.most_values_missing).map((p) => p.name))}.</p>`;
}
