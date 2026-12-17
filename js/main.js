// Wires the sidebar, map and panel together. All numbers come prebuilt from data/.

import { ASSET_LAYERS, iconSvg, pickAsset, setAssets, typeCount } from './assets.js';
import { ASSET_TYPES, BASEMAP, CO_BOUNDS, DISTRICT_VIEWS, HAZARDS, hazardWords, MAPBOX_TOKEN, VIEWS, ZOOM } from './config.js';
import { atLevel } from './levels.js';
import { count } from './format.js';
import { bbox, containsPoint } from './geo.js';
import { addLayers, placeLayer, setSelected, showHazard, showLevels, showView } from './layers.js';
import { placePanel } from './popup.js';
import { addHeatLayer, heatFinding, heatLegend } from './heat.js';
import { WX_INFO, WX_SRC, weatherSwitches } from './weather.js';
import { addDroughtLayer, droughtFinding, droughtLegend } from './drought.js';
import { addSnowLayer, snowFinding, snowLegend } from './snow.js';
import { about, assetPopup, assetTip, finding, firePopup, legend, levelSwitches, parcelPopup } from './panel.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const ALL_ASSET_TYPES = Object.keys(ASSET_TYPES);
const isMobile = () => matchMedia('(max-width: 760px)').matches;

const state = { hazard: 'flood', level: 'all', riskOnly: true, view: 'county', selected: null, assetsOn: false, assetTypes: new Set(ALL_ASSET_TYPES) };
let heat, weather; // weather.json: Days Above 32°F, Severe Drought (no file = Days 90°F or Hotter only)
state.climate = ['snow', 'drought'].includes(new URLSearchParams(location.search).get('climate')) ? new URLSearchParams(location.search).get('climate') : 'heat';
let map, places, shapes, labels, popup, picked = null, hoverTip, placeTip, hovered = null;

async function loadData() {
  const get = (url) => fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.json();
  });
  const views = Object.keys(VIEWS), withLabels = views.filter((v) => VIEWS[v].labels);
  const [p, ...rest] = await Promise.all([get('data/places.json'), ...views.map((v) => get(VIEWS[v].file)), ...withLabels.map((v) => get(VIEWS[v].labels))]);
  return { places: p, shapes: Object.fromEntries(views.map((v, i) => [v, rest[i]])),
    labels: Object.fromEntries(withLabels.map((v, i) => [v, rest[views.length + i]])) };
}

// ---------- panel + selection ----------

function mapPadding() {
  if (isMobile()) return { top: 40, bottom: Math.round(innerHeight * 0.55), left: 30, right: 30 };
  const panel = state.selected ? $('#panel').offsetWidth || 690 : 0;
  const w = $('#map').clientWidth; // keep 160px of map free, or Mapbox can't fit the place (NaN) on ~1200px screens
  return { top: 60, bottom: 60, left: 60, right: Math.max(40, Math.min(panel + 40, w - 220)) };
}

function openPanel(id) {
  const open = $$('#panel details[data-k][open]').map((d) => d.dataset.k); // folded sections stay as they were
  $('#panel-body').innerHTML = placePanel(places[id], places, state.hazard, state.level, { id, address: state.address, ready: places.STATE.asset_fire, heat, heatOn: state.heat, weather, climate: state.climate });
  open.forEach((k) => { const d = $(`#panel details[data-k="${k}"]`); if (d) d.open = true; });
  $('#panel').hidden = false;
  $('#finding').hidden = true;
  $('#panel').scrollTop = 0;
}

function closePanel() {
  state.selected = null;
  $('#panel').hidden = true;
  $('#finding').hidden = false;
  setSelected(map, state.view, null);
  $('#place-select').value = '';
  history.replaceState(null, '', location.pathname + location.search);
}

// The part of the map the open popup leaves free, in map pixels.
function freeArea() {
  const m = $('#map').getBoundingClientRect();
  const p = $('#panel').getBoundingClientRect();
  return isMobile() ? { x0: 20, x1: m.width - 20, y0: 20, y1: p.top - m.top - 20 } : { x0: 20, x1: p.left - m.left - 20, y0: 20, y1: m.height - 20 };
}

// Keeps the zoom and slides the map until the place (or, if it is too big, the spot clicked) is clear of the popup.
function slideIntoView([sw, ne], at) {
  const a = map.project(sw), b = map.project(ne), f = freeArea();
  if (a.x >= f.x0 && b.x <= f.x1 && b.y >= f.y0 && a.y <= f.y1) return;
  const fits = b.x - a.x <= f.x1 - f.x0 && a.y - b.y <= f.y1 - f.y0;
  const c = fits ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : map.project(at);
  const half = fits ? { x: (b.x - a.x) / 2, y: (a.y - b.y) / 2 } : { x: 0, y: 0 };
  const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi));
  map.panBy([c.x - clamp(c.x, f.x0 + half.x, f.x1 - half.x), c.y - clamp(c.y, f.y0 + half.y, f.y1 - half.y)], { duration: 600 });
}

function closeControls() {
  $('#sidebar').classList.remove('open');
  $('#sidebar-toggle').setAttribute('aria-expanded', 'false');
}

function selectPlace(id, { fit = true, at, address = null } = {}) {
  const level = places[id]?.level;
  if (!level || level === 'state') return;
  state.address = address; // the districts of a searched address, shown at the top of the popup
  if (level !== state.view) setView(level, { keepPanel: true });
  state.selected = id;
  setSelected(map, state.view, id);
  $('#place-select').value = id;
  openPanel(id);
  history.replaceState(null, '', `#${id}`);
  closeControls(); // phones: show the popup, not the controls on top of it
  if (!fit) return;
  const feature = shapes[state.view].features.find((f) => f.properties.PLACE_ID === id);
  if (fit === 'slide') slideIntoView(bbox(feature.geometry), at);
  else map.fitBounds(bbox(feature.geometry), { padding: mapPadding(), maxZoom: 12, duration: 800 });
}

// ---------- sidebar ----------

function fillPlaceSelect() {
  const options = shapes[state.view].features
    .map((f) => f.properties)
    .sort((a, b) => (a.NUM && b.NUM ? a.NUM - b.NUM : a.NAME.localeCompare(b.NAME)));
  $('#place-select').innerHTML = `<option value="">${VIEWS[state.view].pick}</option>`
    + options.map((p) => `<option value="${p.PLACE_ID}">${p.NAME}</option>`).join('');
}

function setView(view, { keepPanel = false } = {}) {
  if (!keepPanel) closePanel();
  state.view = view;
  showView(map, view);
  if (state.heat) for (const v of Object.keys(VIEWS)) for (const part of ['noparcels', 'notrun', 'nofema']) map.setLayoutProperty(placeLayer(v, part), 'visibility', 'none');
  $('#view-select').value = view;
  fillPlaceSelect();
}

function fillAssetTypes() {
  if (!places.STATE.asset_fire) $('#risk-only-label').textContent = 'Only Assets at High Flood Risk';
  $('#asset-type-list').innerHTML = Object.entries(ASSET_TYPES).map(([code, label]) =>
    `<label class="check"><input type="checkbox" value="${code}" checked><span class="type-icon">${iconSvg(code)}</span>${label}<span class="check-count"></span></label>`).join('');
}

function updateAssets() {
  const s = { on: state.assetsOn, types: state.assetTypes, riskOnly: state.riskOnly, hazard: state.hazard, level: state.level, ready: places.STATE.asset_fire };
  setAssets(map, places, s);
  if (picked && !(s.on && s.types.has(picked.properties.a))) popup?.remove();
  $('#assets-toggle').setAttribute('aria-pressed', String(state.assetsOn));
  $('#assets-toggle').textContent = state.assetsOn ? 'Hide Public Assets' : 'Show Public Assets';
  $('#asset-types').hidden = !state.assetsOn;
  const types = Object.keys(ASSET_TYPES), all = { ...s, riskOnly: false }, risk = { ...s, riskOnly: true };
  const sum = (o) => types.reduce((t, k) => t + typeCount(places.STATE, k, o), 0);
  $('#assets-sum').innerHTML = `<b>${count(sum(risk))}</b> of ${count(sum(all))} ${hazardWords(s.ready ? state.hazard : 'flood', state.level)}`;
  $$('#asset-type-list input').forEach((i) => {
    i.checked = state.assetTypes.has(i.value);
    $('.check-count', i.parentElement).textContent = count(typeCount(places.STATE, i.value, s)); // what the map is showing
  });
  updateLegend();
}

function updateLegend() {
  if (state.heat) return;
  const html = legend(state.hazard, state.assetsOn, state.riskOnly, places.STATE.asset_fire, state.level, map.getZoom() < ZOOM.assetDots);
  $('#legend').innerHTML = html;
  $('#legend-controls').innerHTML = html; // phones: the legend sits in Map Controls
}

// Hot days take over the map; the risk layers, gap patterns and assets step aside.
function setHeat() {
  state.heat = true;
  for (const v of Object.keys(VIEWS)) {
    map.setFilter(placeLayer(v, 'fill'), null);
    for (const part of ['noparcels', 'notrun', 'nofema']) {
      map.setFilter(placeLayer(v, part), ['==', 'x', 'y']);
      map.setLayoutProperty(placeLayer(v, part), 'visibility', 'none'); // a filter alone sometimes leaves pattern fills painted
    }
  }
  for (const id of ['floodplain', 'parcels-far', 'parcels-far-line', 'parcels', 'parcels-line', 'fire-far', 'fire', 'fire-line', 'both-far', 'both-far-line', 'both']) map.setLayoutProperty(id, 'visibility', 'none');
  const cl = weather ? state.climate : 'heat'; // Extreme Weather: Days 90°F or Hotter | Days Above 32°F | Severe Drought
  map.setLayoutProperty('heat', 'visibility', cl === 'heat' ? 'visible' : 'none');
  for (const k of ['drought', 'snow']) map.getLayer(k) && map.setLayoutProperty(k, 'visibility', cl === k ? 'visible' : 'none');
  const btn = $('.hazard[data-hazard="heat"]'), cc = $('#climate-controls');
  btn.style.setProperty('--c', `var(--${cl})`);
  $('#climate-src').textContent = weather ? WX_SRC : 'NOAA';
  const nums = weather ? { heat: Math.round(heat.STATE.d), snow: Math.round(weather.state.above32.d_1524), drought: Math.round(weather.state.drought_wk_1524) } : {};
  cc.innerHTML = weather ? `<p class="lv-label">Extreme weather measure <button class="lv-info" data-tip="${WX_INFO}" aria-label="${WX_INFO}">i</button></p>${weatherSwitches(cl, nums)}` : '';
  cc.hidden = !weather; btn.after(cc);
  state.assetsOn = false; updateAssets();
  $$('.hazard').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hazard === 'heat')));
  $('#level-controls').hidden = true;
  $('#assets-step').hidden = true;  // asset counts are flood/wildfire only
  $('#finding').className = `finding hz-${cl}`;
  $('#finding').innerHTML = cl === 'snow' ? snowFinding(weather) : cl === 'drought' ? droughtFinding(weather) : heatFinding(heat);
  if (state.selected) { const top = $('#panel').scrollTop; openPanel(state.selected); $('#panel').scrollTop = top; }
  $('#legend').innerHTML = $('#legend-controls').innerHTML = cl === 'snow' ? snowLegend() : cl === 'drought' ? droughtLegend() : heatLegend(heat);
}

function setHazard(hazard) {
  if (hazard === 'heat') return setHeat();
  state.heat = false;
  $('#assets-step').hidden = false;
  map.getLayer('heat') && map.setLayoutProperty('heat', 'visibility', 'none');
  for (const k of ['drought', 'snow']) map.getLayer(k) && map.setLayoutProperty(k, 'visibility', 'none');
  $('#climate-controls').hidden = true;
  $('.hazard[data-hazard="heat"]').style.setProperty('--c', 'var(--heat)');
  state.hazard = hazard;
  showView(map, state.view); // brings back the gap patterns Extreme Weather hid
  showHazard(map, hazard);
  updateAssets();
  $$('.hazard').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hazard === hazard)));
  // High and Medium sit right under the wildfire button in use
  const levels = $('#level-controls');
  levels.hidden = hazard === 'flood';
  const tip = `High: 70th percentile and up in Colorado. Medium: 40th to 70th.${hazard === 'both' ? ' Flood has one level: the 100-year floodplain.' : ''}`;
  const d = places.STATE[hazard === 'both' ? 'both' : 'fire'];
  levels.innerHTML = `<p class="lv-label">Wildfire risk level <button class="lv-info" data-tip="${tip}" aria-label="${tip}">i</button></p>${levelSwitches(d.hi ? { hi: d.hi.parcels, mo: d.parcels - d.hi.parcels } : null, state.level)}`;
  const now = atLevel(places.STATE, state.level); // statewide count on each hazard button, for the levels switched on
  $$('[data-count]').forEach((s) => { s.textContent = `${count(now[s.dataset.count].parcels)} properties in Colorado`; });
  if (!levels.hidden) $(`.hazard[data-hazard="${hazard}"]`).after(levels);
  $('#finding').className = `finding ${HAZARDS[hazard].css}`;
  $('#finding').innerHTML = finding(places.STATE, hazard, state.level);
  if (state.selected) {
    const top = $('#panel').scrollTop;
    openPanel(state.selected);
    $('#panel').scrollTop = top;
  }
  updateLegend();
}

// Switches High or Medium off and on for every wildfire number and the map. Switching off the last one brings both back.
function toggleLevel(btn) {
  const k = btn.dataset.level, other = k === 'hi' ? 'mo' : 'hi';
  state.level = state.level === 'all' ? other : 'all';
  document.body.dataset.lv = state.level; // wildfire colours follow the levels on: High only = red everywhere
  const home = ['#level-controls', '.hz-card', '.assets'].find((s) => btn.closest(s));
  const open = ['.assets .more', '.where .more'].filter((s) => $(s)?.open);
  showLevels(map, state.level);
  popup?.remove();
  setHazard(state.hazard);
  open.forEach((s) => { if ($(s)) $(s).open = true; });
  $(`${home} [data-level="${k}"]`)?.focus({ preventScroll: true });
}

function bindSidebar() {
  $('#level-controls').addEventListener('click', (e) => { const b = e.target.closest('[data-level]'); if (b) toggleLevel(b); });
  $$('.hazard').forEach((b) => b.addEventListener('click', () => setHazard(b.dataset.hazard)));
  $('#risk-only').addEventListener('change', (e) => { state.riskOnly = e.target.checked; updateAssets(); });
  $('#view-select').addEventListener('change', (e) => setView(e.target.value));
  $('#place-select').addEventListener('change', (e) => (e.target.value ? selectPlace(e.target.value) : closePanel()));
  $('#assets-toggle').addEventListener('click', () => { state.assetsOn = !state.assetsOn; updateAssets(); });
  $('#asset-type-list').addEventListener('change', (e) => {
    state.assetTypes[e.target.checked ? 'add' : 'delete'](e.target.value);
    updateAssets();
  });
  $$('.asset-types-actions button').forEach((b) => b.addEventListener('click', () => {
    state.assetTypes = new Set(b.dataset.all === '1' ? ALL_ASSET_TYPES : []);
    updateAssets();
  }));
  $('#sidebar-toggle').addEventListener('click', () => {
    const open = $('#sidebar').classList.toggle('open');
    $('#sidebar-toggle').setAttribute('aria-expanded', String(open));
  });
}

// ---------- map events ----------

function showPopup(lngLat, html, offset = 0) {
  popup?.remove();
  popup = new mapboxgl.Popup({ maxWidth: '280px', offset, className: 'map-pop' }).setLngLat(lngLat).setHTML(html).addTo(map);
}

// The popup sits off the asset, never on it, and the asset keeps its ring until the popup closes.
function openAsset(f, lngLat) {
  hoverTip?.remove(); hoverTip = null;
  const html = assetPopup(f, places.STATE.asset_fire);
  if (f.geometry.type !== 'Point') return showPopup(lngLat, html); // a park or Superfund boundary
  showPopup(f.geometry.coordinates, html, 40);
  picked = f;
  pickAsset(map, f);
  popup.on('close', () => { picked = null; pickAsset(map, null); });
}

// A county's count: open the county and go close enough to see its dots, clear of the popup.
function openCount(f) {
  selectPlace(f.properties.id, { fit: false });
  const m = $('#map').getBoundingClientRect(), a = freeArea();
  map.flyTo({ center: f.geometry.coordinates, zoom: 8.8, offset: [(a.x0 + a.x1 - m.width) / 2, (a.y0 + a.y1 - m.height) / 2] });
}

// Type, name and risk on hovering an asset (mouse only; phones tap for the full popup).
function updateHoverTip(e) {
  const f = state.assetsOn && map.queryRenderedFeatures(e.point, { layers: ['assets-icons', 'assets'] })[0];
  if (!f || f.properties.id === picked?.properties.id) { hoverTip?.remove(); hoverTip = null; return; }
  hoverTip ??= new mapboxgl.Popup({ closeButton: false, closeOnClick: false, offset: 22, className: 'map-pop hover-pop' });
  hoverTip.setLngLat(f.geometry.coordinates).setHTML(assetTip(f, places.STATE.asset_fire)).addTo(map);
}

// The county or municipality under the mouse; steps aside for an asset's tip.
function updatePlaceTip(e, place) {
  if (!place || hoverTip) { placeTip?.remove(); placeTip = null; return; }
  placeTip ??= new mapboxgl.Popup({ closeButton: false, closeOnClick: false, anchor: 'bottom', offset: 12, className: 'map-pop hover-pop place-tip' }).setLngLat(e.lngLat).addTo(map);
  placeTip.setLngLat(e.lngLat).setText(place.properties.NAME);
}

function bindMap() {
  const fills = () => ['fill', 'noparcels', 'notrun', 'nofema'].map((p) => placeLayer(state.view, p));

  map.on('click', (e) => {
    const countHit = state.assetsOn && map.queryRenderedFeatures(e.point, { layers: ['asset-counts'] })[0];
    if (countHit) return openCount(countHit);
    const asset = state.assetsOn && map.queryRenderedFeatures(e.point, { layers: ASSET_LAYERS })[0];
    if (asset) return openAsset(asset, e.lngLat);
    const fire = map.queryRenderedFeatures(e.point, { layers: ['fire', 'both'] })[0];
    if (fire) return showPopup(e.lngLat, firePopup(fire));
    const parcel = map.queryRenderedFeatures(e.point, { layers: ['parcels'] })[0];
    if (parcel) return showPopup(e.lngLat, parcelPopup(parcel));
    const place = map.queryRenderedFeatures(e.point, { layers: fills() })[0];
    if (place) selectPlace(place.properties.PLACE_ID, { fit: 'slide', at: e.lngLat });
  });

  map.on('mousemove', (e) => {
    const f = map.queryRenderedFeatures(e.point, { layers: fills() })[0];
    const src = `places-${state.view}`;
    if (hovered && (!f || hovered.id !== f.id || hovered.src !== src)) {
      map.setFeatureState({ source: hovered.src, id: hovered.id }, { hover: false });
      hovered = null;
    }
    if (f && !hovered) {
      hovered = { src, id: f.id };
      map.setFeatureState({ source: src, id: f.id }, { hover: true });
    }
    const clickable = f || map.queryRenderedFeatures(e.point, { layers: state.assetsOn ? [...ASSET_LAYERS, 'asset-counts', 'parcels'] : ['parcels'] }).length;
    map.getCanvas().style.cursor = clickable ? 'pointer' : '';
    if (matchMedia('(hover: hover)').matches) { updateHoverTip(e); updatePlaceTip(e, f); }
  });
  // The legend follows the switch from county counts to dots.
  let counts = map.getZoom() < ZOOM.assetDots;
  map.on('zoom', () => { const c = map.getZoom() < ZOOM.assetDots; if (c !== counts) { counts = c; updateLegend(); } });
  map.getCanvas().addEventListener('mouseleave', () => { hoverTip?.remove(); placeTip?.remove(); hoverTip = placeTip = null; });

}

function bindGeocoder() {
  const geocoder = new MapboxGeocoder({
    accessToken: MAPBOX_TOKEN, mapboxgl, marker: true, countries: 'us',
    bbox: CO_BOUNDS.flat(), placeholder: 'Address or place name', flyTo: false, // we place the pin clear of the popup ourselves
  });
  $('#geocoder').appendChild(geocoder.onAdd(map));
  geocoder.on('result', ({ result }) => {
    const pt = result.center;
    const hit = shapes[state.view].features.find((f) => containsPoint(f.geometry, pt));
    const address = Object.fromEntries(DISTRICT_VIEWS.map((v) => [v, shapes[v].features.find((f) => containsPoint(f.geometry, pt))?.properties.PLACE_ID]));
    if (hit) selectPlace(hit.properties.PLACE_ID, { fit: false, address });
    const m = $('#map').getBoundingClientRect(), f = hit ? freeArea() : { x0: 0, x1: m.width, y0: 0, y1: m.height };
    map.flyTo({ center: pt, zoom: 13, offset: [(f.x0 + f.x1 - m.width) / 2, (f.y0 + f.y1 - m.height) / 2] });
  });
}

function bindPanel() {
  $('#panel-close').addEventListener('click', closePanel);
  // Hot days bars: bring the hovered year to the front so its label sits over the neighbouring bars.
  $('#panel').addEventListener('mouseover', (e) => { const g = e.target.closest?.('.heat-bars .yr'); if (g && g.nextElementSibling) g.parentNode.appendChild(g); });
  $('#panel').addEventListener('click', (e) => {
    const level = e.target.closest('[data-level]');
    if (level) return toggleLevel(level);
    const pick = e.target.closest('[data-pick]');
    if (pick) return setHazard(pick.dataset.pick);
    const cl = e.target.closest('[data-climate]');
    if (cl) { state.climate = cl.dataset.climate; return setHazard('heat'); }
    if (e.target.closest('[data-heat]')) return setHazard('heat');
    const go = e.target.closest('[data-goto]');
    if (go) selectPlace(go.dataset.goto);
  });
  $('#about-body').innerHTML = about(places);
  $$('#info-btn, [data-about]').forEach((b) => b.addEventListener('click', () => $('#about').showModal()));
  $('#about [data-close]').addEventListener('click', () => $('#about').close());
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#panel').hidden) closePanel(); });
}

// ---------- start ----------

async function init() {
  await window.gateOpen; // password page (index.html); no effect once it is deleted
  mapboxgl.accessToken = MAPBOX_TOKEN;
  map = new mapboxgl.Map({
    container: 'map', style: BASEMAP, bounds: CO_BOUNDS, projection: 'mercator', maxBounds: [[-124, 27], [-88, 50]], // no panning far from Colorado
    fitBoundsOptions: { padding: isMobile() ? { top: 50, bottom: 300, left: 20, right: 20 } : { top: 40, bottom: 40, left: 40, right: 330 } }, // clear of the statewide card attributionControl: true,
  });
  map.setMinZoom(Math.max(0, map.getZoom() - 0.75)); // zoom out only a little past the statewide view
  map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
  window.coMap = map; // handle for automated render checks

  const styleReady = new Promise((resolve) => map.once('style.load', resolve));
  [{ places, shapes, labels }] = await Promise.all([loadData(), styleReady]);

  await addLayers(map, shapes, labels);
  heat = await fetch('data/heat.json').then((r) => r.json());
  await addHeatLayer(map, heat);
  weather = await fetch('data/weather.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (weather?.state) { addSnowLayer(map, weather, shapes.county); addDroughtLayer(map, weather, shapes.county); }
  $('#climate-controls').addEventListener('click', (e) => { const b = e.target.closest('[data-climate]'); if (b) { state.climate = b.dataset.climate; setHazard('heat'); } });
  $$('[data-heatcount]').forEach((s) => { s.textContent = `${Math.round(heat.STATE.d)} days a year where people live`; });
  fillPlaceSelect();
  fillAssetTypes();
  bindSidebar();
  bindMap();
  bindPanel();
  bindGeocoder();
  setHazard(new URLSearchParams(location.search).get('hazard') || 'flood');

  const fromHash = decodeURIComponent(location.hash.slice(1));
  if (places[fromHash]) selectPlace(fromHash);
  $('#loading').hidden = true;
  document.body.dataset.ready = '1';
}

init().catch((err) => {
  console.error(err);
  $('#loading').textContent = 'The map could not load. Please refresh.';
});
