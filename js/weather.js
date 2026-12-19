// Extreme Weather: the switch, the popup tab and the shared county card for Days Above 32°F and Severe Drought.
// Hot days keep their own card (heat.js) and get the same switch. Data: data/weather.json (build/weather/build_weather.py).

import { escapeHTML as esc } from './format.js';

export const CLIMATES = [['heat', 'Days 90°F or Hotter'], ['snow', 'Days Above 32°F'], ['drought', 'Weeks in Severe Drought']];
export const WX_SRC = 'PRISM and U.S. Drought Monitor'; // fixed source line under the Extreme Weather button, like the other hazards
export const WX_INFO = 'County and place averages, not property counts. Pick one measure to color the map.';
export const WX_TIP = {
  heat: 'Days a year with a high of 90°F or hotter, averaged where people live. PRISM via NOAA ACIS, 2006 to 2025.',
  snow: 'Days from November to April when the average temperature was above 32°F, in snowpack areas (land 9,000 ft and higher). PRISM via NOAA ACIS, 2006 to 2025.',
  drought: 'Weeks a year when severe drought or worse covered half or more of the county. U.S. Drought Monitor, 2006 to 2025.',
};
// Wildfire-level style boxes: a colour tick, the number (sidebar: Colorado; popup: none), the measure. One is on at a time.
export const weatherSwitches = (cl, nums = {}, tipAttr = 'data-tip') => `<div class="lv-switches wx-switches" role="group" aria-label="Extreme weather measure">${CLIMATES
  .map(([k, n]) => `<button class="lv-switch wx-${k}" data-climate="${k}" ${tipAttr}="${WX_TIP[k]}" aria-pressed="${cl === k}"><span class="tick" aria-hidden="true"></span>${nums[k] != null ? `<b>${nums[k]}</b> ` : ''}${n}</button>`).join('')}</div>`;
export const YEARS = Array.from({ length: 20 }, (_, i) => 2006 + i);

export const r = Math.round;
export const nth = (n) => `${n}${[, 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1) && n % 10] || 'th'}`;
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const rankHTML = (rank, of) => (rank <= 10 ? `<span class="rank-top">${nth(rank)} of ${of}</span>` : `${nth(rank)} of ${of}`);

// One-line switch across the top of the card.
export const switchBar = (climate) => `<div class="cl-bar">${weatherSwitches(climate, {}, 'title')}</div>`;

// The Extreme Weather tab in the popup's hazard row.
export function weatherTab(p, id, h, w, climate, on) {
  const c = w?.counties?.[id], county = p.level === 'county';
  const num = climate === 'snow' ? (county && c?.above32 ? `${r(c.above32.d)} days above 32°F` : 'By county')
    : climate === 'drought' ? (county && c?.drought ? `${r(c.drought.d)} drought weeks` : 'By county')
      : h ? `${r(h.d)} hot days` : '';
  if (!num) return '';
  return `<button class="hp-col hz-${climate}" data-heat="1" aria-pressed="${on}"><span class="t-name">Extreme Weather</span><span class="t-num">${num}</span></button>`;
}

// 20 bars, hover a bar for its value. Dashed line = this county's 20-year average.
function bars(m) {
  const W = 300, H = 120, pad = 18, y = m.vals, max = Math.max(10, ...y) * 1.1, bw = (W - 8) / y.length;
  const Y = (v) => H - pad - (v / max) * (H - pad - 6), avg = y.reduce((s, v) => s + v, 0) / y.length;
  const g = y.map((v, i) => {
    const x = 4 + i * bw, at = i < 3 ? ['start', x] : i > y.length - 4 ? ['end', x + bw] : ['middle', x + bw / 2];
    return `<g class="yr"><rect class="hit" x="${x}" y="0" width="${bw}" height="${H - pad}"/>
      <rect class="bar" x="${x + 1}" y="${Y(v)}" width="${bw - 2}" height="${Math.max(0, H - pad - Y(v))}" rx="1"/>
      <text class="tip" x="${at[1]}" y="${Math.max(11, Y(v) - 4)}" text-anchor="${at[0]}">${m.yearLabel(i)}: ${r(v)} ${m.unit}</text></g>`;
  }).join('');
  return `<svg class="heat-bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${m.chartTitle}, 2006 to 2025">
    ${g}<line x1="4" x2="${W - 4}" y1="${Y(avg)}" y2="${Y(avg)}" class="avg"/>
    <text x="4" y="${H - 4}">2006</text><text x="${W - 4}" y="${H - 4}" text-anchor="end">2025</text></svg>`;
}

// County card, same layout as Hot Days: 20-year average, both decades, change, Colorado average, rank, definition; bars by year; a fold.
// m: cls, big (20-year), words, early (decade 1), late (decade 2), avg, rank, of, def, unit, chartTitle, barWord, vals, yearLabel, fold
export function measureCard(m, climate) {
  const ch = r(m.late) - r(m.early);
  return `<div class="c-cols c-hz ${m.cls}">${switchBar(climate)}
    <div class="c-lcol"><div class="c-card">
      <p class="c-big">${r(m.big)}</p><p class="c-words">${m.words}, 2006 to 2025 average</p>
      <dl class="c-stats">
        <dt>2006 to 2015</dt><dd>${r(m.early)} ${m.unit}</dd>
        <dt>2016 to 2025</dt><dd>${r(m.late)} ${m.unit}</dd>
        <dt>Change</dt><dd>${signed(ch)} ${Math.abs(ch) === 1 ? m.unit.slice(0, -1) : m.unit}</dd>
        <dt>Colorado average</dt><dd>${r(m.avg)} ${m.unit}</dd>
        <dt>Rank in Colorado</dt><dd>${rankHTML(m.rank, m.of)}</dd></dl>
      <p class="c-note">${m.def}</p>
    </div></div>
    <div class="c-rcol"><section class="c-block"><h3><span>${m.chartTitle}</span></h3>
      ${bars(m)}<p class="c-note">Each bar is one ${m.barWord}. Dashed line = the 20-year average.</p></section>
      ${m.fold || ''}</div>
  </div>`;
}

// A folded table (closed by default): Crop Insurance Payouts, Ski Areas: Jobs and Snowpack.
export function fold(k, title, head, rows, note) {
  if (!rows.length) return '';
  return `<details class="c-more c-fold" data-k="${k}"><summary>${title}</summary>
    <table class="c-t">${head ? `<thead><tr><th></th>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>` : ''}
    <tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="c-note">${note}</p></details>`;
}

// Towns and districts: the switch, then one line pointing to the county numbers.
export const pointer = (climate, cls, line) => `<div class="c-hz ${cls} c-one">${switchBar(climate)}<p class="c-words c-pointer">${line}</p></div>`;

// "See Summit County (31 days)" links for a town's counties that have the measure.
export const countyLinks = (ids, places, label) => ids.map((c) => `<button class="c-link" data-goto="${c}">${esc(places[c].name)}</button> (${label(c)})`).join(', ');

// Districts: their counties with the measure (lower row).
export function districtCounties(p, places, rows, note, cls, empty) {
  if (!['house', 'senate', 'congress'].includes(p.level) || !p.by_county) return '';
  if (!rows.length) return `<section class="c-block c-places"><h3><span>Counties in This District</span></h3><p class="c-note">${empty}</p></section>`;
  rows.sort((a, b) => b.v - a.v || a.name.localeCompare(b.name));
  return `<section class="c-block c-places"><h3><span>Counties in This District</span><span class="c-right">${rows.length}</span></h3>
    <p class="c-note">${note}</p>
    <ul class="c-rows">${rows.map((x) => `<li><button data-goto="${x.id}"><span>${esc(x.name)}</span><b class="c-num ${cls}">${r(x.v)}</b><span class="c-chev" aria-hidden="true">›</span></button></li>`).join('')}</ul></section>`;
}
