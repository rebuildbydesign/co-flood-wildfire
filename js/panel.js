// HTML for the sidebar wildfire switches, asset popups, legend, statewide card and About box. The place popup is js/popup.js.

import { iconSvg } from './assets.js';
import { ASSET_TYPES, fireLevel, floodLevel, FLOODPLAIN_LABEL, HAZARDS, hazardWords } from './config.js';
import { count, escapeHTML as esc, money, pct, titleCase } from './format.js';
import { atLevel } from './levels.js';

// High and Medium switches. Each shows its own count (n) if given, and stays readable when off.
export const levelSwitches = (n, lv) => `<div class="lv-switches" role="group" aria-label="Wildfire levels to count">${[['hi', 'High', '70th percentile and up in Colorado'], ['mo', 'Medium', '40th to 70th percentile in Colorado']].map(([k, name, tip]) =>
  `<button class="lv-switch lv-${k}" data-level="${k}" data-tip="${tip}" aria-pressed="${lv === 'all' || lv === k}"><span class="tick" aria-hidden="true"></span>${n ? `<b>${count(n[k])}</b> ` : ''}${name}</button>`).join('')}</div>`;

function countyNames(counties) {
  if (counties.length === 1) return counties[0];
  const bare = counties.map((c) => c.replace(/ County$/, ''));
  return `${bare.slice(0, -1).join(', ')} and ${bare.at(-1)} counties`;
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
  return `<div class="asset-tip"><span class="tip-type">${iconSvg(a.a)}${ASSET_TYPES[a.a]}</span><strong>${esc(titleCase(a.n) || 'Unnamed')}</strong>${levels(a, ready)}</div>`;
}

export function finding(colorado, hz, lv) {
  const state = atLevel(colorado, lv);
  const h = { ...HAZARDS[hz], words: hazardWords(hz, lv) };
  const a = Object.values(state.assets).reduce((t, [n, flood, , fire = 0, both = 0]) => ({ n: t.n + n, flood: t.flood + flood, fire: t.fire + fire, both: t.both + both }), { n: 0, flood: 0, fire: 0, both: 0 });
  return `<div class="card-label">Statewide Findings for ${h.label}</div>
    <p><b>${count(state[hz].parcels)}</b> properties ${h.words}</p>
    ${hz === 'fire' && lv === 'all' ? `<p class="finding-split">${count(state.split.hi)} High, ${count(state.split.mo)} Medium</p>` : ''}
    <p><b>${count(Math.round(state[hz].residents / 1000) * 1000)}</b> est. residents living there</p>
    <p><b>${money(state[hz].value)}</b> total value of these properties</p>
    <p><b>${money(state[hz].tax)}</b> est. property tax they pay a year</p>
    ${hz === 'flood' || state.asset_fire ? `<p><b>${count(a[hz])}</b> of ${count(a.n)} public assets</p>` : ''}`;
}

export function legend(hz, assetsOn, riskOnly, ready, lv, counts) {
  const words = hazardWords(ready ? hz : 'flood', lv); // at high flood risk
  const on = (k, html) => (lv === 'all' || lv === k ? html : '');
  const h = HAZARDS[hz];
  const li = (cls, text, style = '') => `<li><span class="${cls}"${style && ` style="${style}"`}></span>${text}</li>`;
  const risk = { flood: li('sw sw-parcel', 'Property at high flood risk') + li('sw sw-floodplain', '100-year floodplain'),
    fire: on('hi', li('sw sw-hi', 'High (70th percentile and up)')) + on('mo', li('sw sw-mo', 'Medium (40th to 70th percentile)')),
    both: li('sw sw-both', `Property ${hazardWords('both', lv)}`) }[hz];
  return `<div class="legend-title">${h.label}</div>
    <ul class="legend-list">${risk}
      ${hz === 'fire' ? '' : li('sw sw-dots', 'No flood map available')}</ul>
    ${hz === 'fire' ? '<p class="legend-note">Large parcels look bigger than their share of properties.</p>' : ''}
    ${assetsOn ? `<div class="legend-title legend-sub">Public Assets${ready ? '' : ' (Flood Only for Now)'}</div><ul class="legend-list">
      ${counts ? li('dot dot-count', riskOnly ? `Number ${words} in each county` : 'Number in each county')
    : li('dot dot-asset', words.replace(/^at (.)/, (_, x) => x.toUpperCase())) + (riskOnly ? '' : li('dot dot-n', `Not ${words}${ready && hz === 'fire' ? '' : ', or no flood map'}`))}</ul>` : ''}`;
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
  return `<h2>About the Data</h2>
    <h3>High Flood Risk</h3>
    <p>A property is at high flood risk when half or more of its land is in the ${FLOODPLAIN_LABEL}. This measures land, not buildings.</p>
    <h3>Elevated Wildfire Risk</h3>
    <p>A property is at elevated wildfire risk when half or more of its land is at or above Colorado’s 40th percentile on the Forest Service’s Risk to Homes map. High means half or more is at the 70th percentile or higher. Medium is the rest. Levels are ranked within Colorado, so a place can have a different level on the Forest Service website.</p>
    <h3>Extreme Weather</h3>
    <p>Extreme Weather numbers are for places, not counts of properties at risk, and public assets are not shown. Days 90°F or Hotter covers counties, municipalities and districts; Days Above 32°F and Severe Drought are by county.</p>
    <h3>Days 90°F or Hotter</h3>
    <p>Days with a high of 90°F or hotter, 2006 to 2025, from the PRISM 4 km temperature grid (via NOAA ACIS), averaged where people live. Daytime highs only; the grid misses block-by-block heat.</p>
    <h3>Days Above 32°F</h3>
    <p>Days from November to April when the average temperature (the middle of the high and low) was above 32°F, from the same NOAA grid, in snowpack areas: land 9,000 ft and higher. Each county’s number is the average over its snowpack areas. Counties with no land 9,000 ft or higher have no number. In counties with a ski area, the popup also shows Leisure and Hospitality jobs (U.S. Bureau of Labor Statistics) and April 1, 2026 snowpack at the nearest SNOTEL station (USDA NRCS).</p>
    <h3>Weeks in Severe Drought</h3>
    <p>Weeks a year when severe drought or worse (D2 to D4) covered half or more of the county, from the U.S. Drought Monitor, 2006 to 2025. The popup also shows crop insurance payouts for drought, for pasture, rangeland and forage, and for failure of irrigation supply (USDA Risk Management Agency), not adjusted for inflation. Pasture, rangeland and forage payouts are rainfall index insurance, and far more of it was bought after 2015, so their rise is mostly more coverage.</p>
    <h3>Public Assets</h3>
    <p>An asset counts as at high flood risk when the 100-year floodplain is within 100 ft of it, and at elevated wildfire risk when land at Colorado’s 40th percentile or higher is within 100 ft of it (High: the 70th or higher). Parks and Superfund sites count if any part touches it.</p>
    <h3>Legislative Districts</h3>
    <p>District totals add up every property inside the State House, State Senate or Congressional district. Where a district takes in a county with a data gap, its popup says so.</p>
    <h3>Ranks</h3>
    <p>Ranks compare places of the same kind that have data, by the number of properties at risk. Municipalities are ranked among incorporated ones only.</p>
    <h3>Estimated Residents</h3>
    <p>Each census block’s population is spread across its properties.</p>
    <h3>Floodplain Maps</h3>
    <p>Most counties use FEMA’s flood map. Where FEMA has no final map, ${from('state')} use newer Colorado state flood studies, and ${from('prelim')} uses FEMA’s draft map (2021).</p>
    <h3>Sources</h3>
    <ul>
      <li>FEMA National Flood Hazard Layer, 100-year floodplain</li>
      <li>Colorado state flood studies (CWCB) and a FEMA draft map, for 7 counties with no final FEMA map</li>
      <li>USDA Forest Service, Wildfire Risk to Communities: Risk to Homes (2024)</li>
      <li>PRISM daily high temperature (PRISM Climate Group, Oregon State University), via NOAA ACIS (2006 to 2025), for days 90°F or hotter</li>
      <li>PRISM daily average temperature (PRISM Climate Group, Oregon State University), via NOAA ACIS (November 2005 to April 2025), for days above 32°F</li>
      <li>U.S. Drought Monitor (National Drought Mitigation Center, USDA, NOAA), county statistics, 2006 to 2025</li>
      <li>USDA Risk Management Agency, Cause of Loss files, crop years 2006 to 2025</li>
      <li>U.S. Bureau of Labor Statistics, Quarterly Census of Employment and Wages (QCEW)</li>
      <li>USDA NRCS SNOTEL, snow water equivalent, April 1, 2026</li>
      <li>Ski areas: OpenSkiMap, © OpenStreetMap contributors (ODbL)</li>
      <li>State of Colorado public parcels and county assessor values</li>
      <li>Data Source: <a href="https://www.regrid.com" target="_blank" rel="noopener">Regrid</a> (property lines and values for some counties)</li>
      <li>Landstats parcel data (county assessor values, 2025 and 2026)</li>
      <li>US Census 2020 blocks, for estimated residents</li>
      <li>State of Colorado county and municipal boundaries</li>
      <li>Colorado State House, State Senate and Congressional district boundaries</li>
      <li>Public assets: federal, state and Trust for Public Land datasets</li>
    </ul>
    <h3>Gaps</h3>
    <p>11 counties have no flood map available, and in Garfield County FEMA’s map covers only the area around Silt. Gaps are shown as patterns, never as zero risk.</p>
    <p>${places.STATE.fire.no_value.length ? `Dollar totals leave out counties with no value data. For flood, that is ${places.STATE.flood.no_value.length ? countyNames(places.STATE.flood.no_value) : 'none'}. For wildfire, it is ${countyNames(places.STATE.fire.no_value)}.` : 'Every county has property values. Value years differ by county, mostly 2023 to 2026.'}${(() => { const most = Object.values(places).filter((p) => p.level === 'county' && p.most_values_missing).map((p) => p.name); return most.length ? ` Most values are also missing in ${countyNames(most)}.` : ''; })()}</p>`;
}
