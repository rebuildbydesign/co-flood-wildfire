// Hot days (90F+) layer, popup tab and statewide card. Data: data/heat.json (build/build_heat.py).

import { count, escapeHTML as esc } from './format.js';

const nth = (n) => `${n}${[, 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1) && n % 10] || 'th'}`;
const days = (d) => Math.round(d);
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

export async function addHeatLayer(map, heat) {
  map.addSource('heat', { type: 'image', url: 'img/heat.png', coordinates: heat.META.bounds });
  map.addLayer({ id: 'heat', type: 'raster', source: 'heat', layout: { visibility: 'none' },
    paint: { 'raster-opacity': 0.8, 'raster-resampling': 'nearest', 'raster-fade-duration': 0 } }, 'floodplain');
}

export function heatLegend(heat) {
  const m = heat.META, ramp = m.ramp, b = m.breaks;
  const labels = [`${b[0]} to ${b[1]} days`, `${b[1]} to ${b[2]}`, `${b[2]} to ${b[3]}`, `${b[3]} to ${b[4]}`, `${b[4]} or more`];
  return `<div class="legend-title">Hot Days a Year (90°F+)</div>
    <ul class="legend-list">${ramp.map((c, i) => `<li><span class="sw" style="background:${c}"></span>${labels[i]}</li>`).reverse().join('')}
      <li><span class="sw" style="background:none;border:1px solid #6d7275"></span>Under 1 day</li></ul>
    <p class="legend-note">Average a year, 2005 to 2024.</p>`;
}

export function heatFinding(heat) {
  const s = heat.STATE;
  return `<div class="card-label">Statewide Findings for Hot Days</div>
    <p><b>${days(s.d)}</b> days a year over 90°F, where Coloradans live</p>
    <p>Up from <b>${days(s.e)}</b> (2005 to 2014) to <b>${days(s.l)}</b> (2015 to 2024)</p>
    <p><b>${(s.res30 / 1e6).toFixed(1)} million</b> residents live where summers average 30+ hot days</p>
    <p class="fine">PRISM daily highs via NOAA, 2005 to 2024.</p>`;
}

// 20 small bars, one per year, with the 20-year average as a dashed line.
function yearBars(h, years) {
  const W = 300, H = 120, pad = 18, max = Math.max(10, ...h.y) * 1.1;
  const bw = (W - 8) / h.y.length;
  const y = (v) => H - pad - (v / max) * (H - pad - 6);
  // Each year: a full-height hover target, the bar, and a label that shows on hover (no waiting on the browser tooltip).
  const bars = h.y.map((v, i) => {
    const x = 4 + i * bw, mid = x + bw / 2, at = i < 3 ? ['start', x] : i > h.y.length - 4 ? ['end', x + bw] : ['middle', mid];
    return `<g class="yr"><rect class="hit" x="${x}" y="0" width="${bw}" height="${H - pad}"/>
      <rect class="bar" x="${x + 1}" y="${y(v)}" width="${bw - 2}" height="${H - pad - y(v)}" rx="1"/>
      <text class="tip" x="${at[1]}" y="${Math.max(11, y(v) - 4)}" text-anchor="${at[0]}">${years[i]}: ${days(v)} days</text></g>`;
  }).join('');
  return `<svg class="heat-bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="Hot days each year, 2005 to 2024">
    ${bars}<line x1="4" x2="${W - 4}" y1="${y(h.d)}" y2="${y(h.d)}" class="avg"/>
    <text x="4" y="${H - 4}">${years[0]}</text><text x="${W - 4}" y="${H - 4}" text-anchor="end">${years.at(-1)}</text></svg>`;
}

export function heatTab(h, on) {
  return `<button class="hp-col hz-heat" data-heat="1" aria-pressed="${on}"><span class="t-name">Hot Days</span><span class="t-num">${days(h.d)} a year</span></button>`;
}

export function heatCard(p, h, heat) {
  const top = h.rank && (h.rank[1] >= 20 ? h.rank[0] <= 10 : h.rank[0] === 1);
  const rank = h.rank ? `${nth(h.rank[0])} of ${h.rank[1]}` : '';  // statewide has no rank
  const change = days(h.l) - days(h.e);
  return `<div class="c-cols c-hz hz-heat">
    <div class="c-lcol"><div class="c-card">
      <p class="c-big">${days(h.d)}</p><p class="c-words">days a year with a high of <b>90°F or more</b>, 2005 to 2024 average</p>
      <dl class="c-stats">
        <dt>2005 to 2014</dt><dd>${days(h.e)} days</dd>
        <dt>2015 to 2024</dt><dd>${days(h.l)} days</dd>
        <dt>Change</dt><dd>${signed(change)} days</dd>
        ${rank ? `<dt>Rank in Colorado</dt><dd>${top ? `<span class="rank-top">${rank}</span>` : rank}</dd>` : ''}</dl>
      ${h.src === 'area' ? `<p class="c-note">${p.no_parcels ? 'No property data here' : 'No residents here'}, so this is the average over the land, not where people live.</p>` : '<p class="c-note">Averaged where people live.</p>'}
    </div></div>
    <div class="c-rcol"><section class="c-block"><h3><span>Hot Days by Year</span><span class="c-right">${heat.META.years[0]} to ${heat.META.years.at(-1)}</span></h3>
      ${yearBars(h, heat.META.years)}
      <p class="c-note">Each bar is one summer. Dashed line = the 20-year average. Summers swing from year to year, so compare decades, not single years.</p></section></div>
  </div>`;
}

// Municipalities in a county, or counties in a district, with their own hot days.
export function heatPlaces(p, places, heat) {
  const src = p.level === 'county' ? p.by_town : ['house', 'senate', 'congress'].includes(p.level) ? p.by_county : null;
  if (!src) return '';
  const rows = Object.keys(src).filter((id) => heat[id]).map((id) => ({ id, name: places[id].name, v: heat[id].d }))
    .sort((a, b) => b.v - a.v || a.name.localeCompare(b.name));
  const title = p.level === 'county' ? `Municipalities in ${esc(p.name)}` : 'Counties in This District';
  return `<section class="c-block c-places"><h3><span>${title}</span><span class="c-right">${rows.length}</span></h3>
    <p class="c-note">Hot days a year${p.level === 'county' ? '' : ', for the whole county'}.</p>
    <ul class="c-rows">${rows.map((r) => `<li><button data-goto="${r.id}"><span>${esc(r.name)}</span><b class="c-num hz-heat">${days(r.v)}</b><span class="c-chev" aria-hidden="true">›</span></button></li>`).join('')}</ul></section>`;
}
