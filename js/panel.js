// HTML for the sidebar wildfire switches, asset popups, legend and statewide card. Methodology: js/methodology.js. The place popup is js/popup.js.

import { iconSvg } from './assets.js';
import { ASSET_TYPES, fireLevel, floodLevel, HAZARDS, hazardWords } from './config.js';
import { count, escapeHTML as esc, money, pct, titleCase } from './format.js';
import { atLevel } from './levels.js';

// High and Medium switches. Each shows its own count (n) if given, and stays readable when off.
export const levelSwitches = (n, lv) => `<div class="lv-switches" role="group" aria-label="Wildfire levels to count">${[['hi', 'High', '70th percentile and up in Colorado'], ['mo', 'Medium', '40th to 70th percentile in Colorado']].map(([k, name, tip]) =>
  `<button class="lv-switch lv-${k}" data-level="${k}" data-tip="${tip}" aria-pressed="${lv === 'all' || lv === k}"><span class="tick" aria-hidden="true"></span>${n ? `<b>${count(n[k])}</b> ` : ''}${name}</button>`).join('')}</div>`;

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
