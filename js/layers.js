// Map sources and layers. Draw order, bottom to top:
// clickable places (no fill) -> gap patterns -> floodplain -> parcels -> place lines -> asset shapes -> asset points.

import { ASSET_TYPES, CO_BOUNDS, COLORS, HAZARDS, VIEWS, ZOOM } from './config.js';

const TILE_ROOT = new URL('../tiles/', import.meta.url).href;
const tiles = (name) => [`${TILE_ROOT}${name}/{z}/{x}/{y}.pbf`];

// Paints a small square pattern for gap areas (no data is never shaded as low risk).
function patternImage(draw, size = 8) {
  const ratio = 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  draw(ctx, size);
  return { image: ctx.getImageData(0, 0, size * ratio, size * ratio), ratio };
}

function addPatterns(map) {
  const hatch = patternImage((ctx, s) => {
    ctx.fillStyle = COLORS.hatchBg;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = COLORS.hatchLine;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, s); ctx.lineTo(s, 0);
    ctx.moveTo(-s / 2, s / 2); ctx.lineTo(s / 2, -s / 2);
    ctx.moveTo(s / 2, s * 1.5); ctx.lineTo(s * 1.5, s / 2);
    ctx.stroke();
  });
  const notRun = patternImage((ctx, s) => {
    ctx.fillStyle = COLORS.hatchBg;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#a9adb0';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 1.1, 0, Math.PI * 2);
    ctx.fill();
  });
  const dots = patternImage((ctx, s) => {
    ctx.fillStyle = COLORS.floodLite;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 1.2, 0, Math.PI * 2);
    ctx.fill();
  });
  map.addImage('notrun', notRun.image, { pixelRatio: notRun.ratio });
  map.addImage('hatch', hatch.image, { pixelRatio: hatch.ratio });
  map.addImage('dots', dots.image, { pixelRatio: dots.ratio });
}

const fadeWithZoom = (high, low) =>
  ['interpolate', ['linear'], ['zoom'], ZOOM.gapsFade[0], high, ZOOM.gapsFade[1], low];

function addPlaceLayers(map, view, data, before) {
  const src = `places-${view}`;
  map.addSource(src, { type: 'geojson', data, promoteId: 'PLACE_ID' });
  const vis = { visibility: view === 'county' ? 'visible' : 'none' };
  map.addLayer({
    id: `${src}-fill`, type: 'fill', source: src, layout: vis,
    filter: ['!=', ['get', 'gap'], 'no_parcels'],
    paint: { 'fill-color': '#000000', 'fill-opacity': 0 }, // invisible: only there to hover and click
  }, before);
  map.addLayer({
    id: `${src}-noparcels`, type: 'fill', source: src, layout: vis,
    filter: ['==', ['get', 'gap'], 'no_parcels'],
    paint: { 'fill-pattern': 'hatch', 'fill-opacity': fadeWithZoom(0.95, 0.3) },
  }, before);
  map.addLayer({
    id: `${src}-notrun`, type: 'fill', source: src, layout: vis,
    filter: ['==', ['get', 'gap'], 'not_run'],
    paint: { 'fill-pattern': 'notrun', 'fill-opacity': fadeWithZoom(0.95, 0.3) },
  }, before);
  map.addLayer({
    id: `${src}-nofema`, type: 'fill', source: src, layout: vis,
    filter: ['==', ['get', 'gap'], 'no_fema'],
    paint: { 'fill-pattern': 'dots', 'fill-opacity': fadeWithZoom(1, 0.3) },
  }, before);
}

// Outline widths [normal, hovered] at zoom 6 and zoom 11. Towns are small, so theirs start thinner.
const LINE = { county: [[0.9, 2.4], [1.8, 3.2]], town: [[0.5, 1.8], [1.5, 3]] };
const hoverWidth = (normal, hover) => ['case', ['boolean', ['feature-state', 'hover'], false], hover, normal];

function addPlaceLines(map, view, before) {
  const src = `places-${view}`;
  const vis = { visibility: view === 'county' ? 'visible' : 'none' };
  map.addLayer({
    id: `${src}-line`, type: 'line', source: src, layout: vis,
    paint: {
      'line-color': COLORS.outline,
      ...(view === 'town' && { 'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, ['case', ['boolean', ['feature-state', 'hover'], false], 1, 0.35], 9, 1] }),
      'line-width': ['interpolate', ['linear'], ['zoom'], 6, hoverWidth(...LINE[view][0]), 11, hoverWidth(...LINE[view][1])],
    },
  }, before);
  map.addLayer({
    id: `${src}-selected`, type: 'line', source: src, layout: vis,
    filter: ['==', ['get', 'PLACE_ID'], ''],
    paint: { 'line-color': COLORS.selected, 'line-width': 4 },
  }, before);
}

function addHazardLayers(map, before) {
  map.addSource('floodplain', { type: 'vector', tiles: tiles('floodplain'), minzoom: 4, maxzoom: 12, bounds: CO_BOUNDS.flat() });
  map.addLayer({
    id: 'floodplain', type: 'fill', source: 'floodplain', 'source-layer': 'floodplain',
    paint: { 'fill-color': COLORS.flood, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.8, 13, 0.55] },
  }, before);

  map.addSource('parcels', { type: 'vector', tiles: tiles('parcels'), minzoom: 4, maxzoom: 13, bounds: CO_BOUNDS.flat() });
  map.addLayer({
    id: 'parcels-far', type: 'fill', source: 'parcels', 'source-layer': 'parcels', maxzoom: ZOOM.parcels,
    paint: { 'fill-color': COLORS.floodLite, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 1, 11, 0.75] },
  }, before);
  // Same-colour outline so these show on the opening view; thins out to nothing by the time you zoom in.
  map.addLayer({
    id: 'parcels-far-line', type: 'line', source: 'parcels', 'source-layer': 'parcels', maxzoom: ZOOM.parcels,
    paint: { 'line-color': COLORS.floodLite, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.8, 11, 0] },
  }, before);
  map.addLayer({
    id: 'parcels', type: 'fill', source: 'parcels', 'source-layer': 'parcels',
    minzoom: ZOOM.parcels,
    paint: { 'fill-color': COLORS.floodLite, 'fill-opacity': 0.75 },
  }, before);
  map.addLayer({
    id: 'parcels-line', type: 'line', source: 'parcels', 'source-layer': 'parcels',
    minzoom: 13,
    paint: { 'line-color': '#0c0d0e', 'line-width': 0.5 },
  }, before);

  // Every property at elevated wildfire risk; l: 2 = High, 1 = Medium; b = 1 when it is also at high flood risk.
  map.addSource('fire', { type: 'vector', tiles: tiles('fire'), minzoom: 4, maxzoom: 13, bounds: CO_BOUNDS.flat() });
  const off = { visibility: 'none' };
  const fireColor = ['case', ['==', ['get', 'l'], 2], COLORS.fireHi, COLORS.fireMo]; // High draws on top
  map.addLayer({
    id: 'fire-far', type: 'fill', source: 'fire', 'source-layer': 'fire', maxzoom: ZOOM.parcels, layout: { ...off, 'fill-sort-key': ['get', 'l'] },
    paint: { 'fill-color': fireColor, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.75, 11, 0.6] },
  }, before);
  map.addLayer({
    id: 'fire', type: 'fill', source: 'fire', 'source-layer': 'fire', minzoom: ZOOM.parcels, layout: { ...off, 'fill-sort-key': ['get', 'l'] },
    paint: { 'fill-color': fireColor, 'fill-opacity': 0.6 },
  }, before);
  map.addLayer({
    id: 'fire-line', type: 'line', source: 'fire', 'source-layer': 'fire', minzoom: 13, layout: off,
    paint: { 'line-color': '#0c0d0e', 'line-width': 0.5 },
  }, before);
  // Few and tiny statewide, so a thin outline in the same colour keeps them visible.
  map.addLayer({
    id: 'both-far', type: 'fill', source: 'fire', 'source-layer': 'fire', maxzoom: ZOOM.parcels, layout: off,
    filter: ['==', ['get', 'b'], 1],
    paint: { 'fill-color': COLORS.bothLite, 'fill-opacity': 1 },
  }, before);
  map.addLayer({
    id: 'both-far-line', type: 'line', source: 'fire', 'source-layer': 'fire', maxzoom: ZOOM.parcels, layout: off,
    filter: ['==', ['get', 'b'], 1],
    paint: { 'line-color': COLORS.bothLite, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.6, 11, 0] },
  }, before);
  map.addLayer({
    id: 'both', type: 'fill', source: 'fire', 'source-layer': 'fire', minzoom: ZOOM.parcels, layout: off,
    filter: ['==', ['get', 'b'], 1],
    paint: { 'fill-color': COLORS.bothLite, 'fill-opacity': 0.9 },
  }, before);
}

// Swap the gap patterns and risk layers for one hazard.
export function showHazard(map, hazard) {
  const h = HAZARDS[hazard];
  for (const v of Object.keys(VIEWS)) {
    const gap = ['get', h.gap];
    map.setFilter(placeLayer(v, 'fill'), ['!', ['in', gap, ['literal', ['no_parcels', 'not_run']]]]);
    map.setFilter(placeLayer(v, 'noparcels'), ['==', gap, 'no_parcels']);
    map.setFilter(placeLayer(v, 'notrun'), ['==', gap, 'not_run']);
    map.setFilter(placeLayer(v, 'nofema'), ['==', gap, 'no_fema']);
  }
  const show = (id, on) => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  for (const id of ['floodplain', 'parcels-far', 'parcels-far-line', 'parcels', 'parcels-line']) show(id, hazard === 'flood');
  for (const id of ['fire-far', 'fire', 'fire-line']) show(id, hazard === 'fire');
  for (const id of ['both-far', 'both-far-line', 'both']) show(id, hazard === 'both');
}

// An asset's code with only some wildfire levels on: one whose level is off goes back to its flood code.
const assetCode = (lv) => (lv === 'all' ? ['get', 'f'] : ['case', ['==', ['get', 'w'], lv === 'hi' ? 2 : 1], ['get', 'f'], ['get', 'fl']]);
// On the wildfire button, at-risk assets take their wildfire level's colour. On the others, the hazard's colour.
const fireByLevel = ['case', ['==', ['get', 'w'], 2], COLORS.fireHi, COLORS.fireMo];
const assetColors = (hazard, none, lv = 'all') => ['match', assetCode(lv), 'y', COLORS.floodLite, 'w', fireByLevel, 'b', hazard === 'fire' ? fireByLevel : COLORS.both, 'n', none, none === COLORS.assetNo ? 'transparent' : none];
const atRisk = ['y', 'w', 'b'];
// At-risk points: bigger, white ring. Others: smaller and dim, so the at-risk ones pop.
const assetPaint = (hazard, lv) => {
  const f = assetCode(lv);
  return {
    'circle-radius': ['interpolate', ['linear'], ['zoom'],
      6, ['match', f, atRisk, 2.2, 1.4], 10, ['match', f, atRisk, 5.5, 3], 14, ['match', f, atRisk, 9, 5.5]],
    'circle-color': assetColors(hazard, COLORS.assetNo, lv),
    'circle-opacity': ['match', f, atRisk, 1, 0.8],
    'circle-stroke-color': ['match', f, atRisk, '#ffffff', 'm', '#7d8286', '#0c0d0e'],
    'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 6, ['match', f, atRisk, 0.5, 0.3], 10, ['match', f, atRisk, 1.5, 'm', 1, 0.5]],
  };
};

function addAssetLayers(map) {
  const hidden = { visibility: 'none' };
  map.addSource('asset-shapes', { type: 'vector', tiles: tiles('shapes'), minzoom: 6, maxzoom: 12 });
  map.addLayer({
    id: 'asset-shapes-fill', type: 'fill', source: 'asset-shapes', 'source-layer': 'shapes', layout: hidden, minzoom: ZOOM.assetShapes,
    paint: { 'fill-color': assetColors('flood', COLORS.assetNo), 'fill-opacity': 0.12 },
  });
  map.addLayer({
    id: 'asset-shapes-line', type: 'line', source: 'asset-shapes', 'source-layer': 'shapes', layout: hidden, minzoom: ZOOM.assetShapes,
    paint: { 'line-color': assetColors('flood', '#9aa0a4'), 'line-width': 1.5 },
  });

  map.addSource('assets', { type: 'geojson', data: 'data/assets.geojson' });
  map.addLayer({
    id: 'assets', type: 'circle', source: 'assets',
    layout: { ...hidden, 'circle-sort-key': ['match', ['get', 'f'], 'b', 3, ['y', 'w'], 2, 1] },
    paint: assetPaint('flood', 'all'),
  });
}

export const ASSET_LAYERS = ['assets', 'asset-shapes-fill', 'asset-shapes-line'];
export const placeLayer = (view, part) => `places-${view}-${part}`;

export function addLayers(map, places) {
  addPatterns(map);
  // Keep basemap labels on top of our fills.
  const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
  for (const view of Object.keys(VIEWS)) addPlaceLayers(map, view, places[view], firstSymbol);
  addHazardLayers(map, firstSymbol);
  for (const view of Object.keys(VIEWS)) addPlaceLines(map, view, firstSymbol);
  addAssetLayers(map);
}

export function showView(map, view) {
  for (const v of Object.keys(VIEWS)) {
    for (const part of ['fill', 'noparcels', 'notrun', 'nofema', 'line', 'selected']) {
      map.setLayoutProperty(placeLayer(v, part), 'visibility', v === view ? 'visible' : 'none');
    }
  }
}

export function setSelected(map, view, placeId) {
  map.setFilter(placeLayer(view, 'selected'), ['==', ['get', 'PLACE_ID'], placeId || '']);
}

// Assets follow the hazard button: flood shows flood + both, wildfire shows wildfire + both, overlap shows both.
const ASSET_CODES = { flood: ['y', 'b'], fire: ['w', 'b'], both: ['b'] };

export function setAssets(map, on, types, riskOnly, hazard, ready, level) {
  const lv = ready ? level : 'all'; // no wildfire levels on the assets yet
  const filter = ['all', ['in', ['get', 'a'], ['literal', [...types]]], ...(riskOnly ? [['in', assetCode(lv), ['literal', ready ? ASSET_CODES[hazard] : ['y']]]] : [])];
  for (const id of ASSET_LAYERS) {
    map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    map.setFilter(id, filter);
  }
  for (const [k, v] of Object.entries(assetPaint(hazard, lv))) map.setPaintProperty('assets', k, v);
  map.setPaintProperty('asset-shapes-fill', 'fill-color', assetColors(hazard, COLORS.assetNo, lv));
  map.setPaintProperty('asset-shapes-line', 'line-color', assetColors(hazard, '#9aa0a4', lv));
}

// Show only the wildfire levels switched on.
export function showLevels(map, lv) {
  const f = { all: ['>=', ['get', 'l'], 1], hi: ['==', ['get', 'l'], 2], mo: ['==', ['get', 'l'], 1] }[lv];
  for (const id of ['fire-far', 'fire', 'fire-line']) map.setFilter(id, f);
  for (const id of ['both-far', 'both-far-line', 'both']) map.setFilter(id, ['all', ['==', ['get', 'b'], 1], f]);
}

export const ALL_ASSET_TYPES = Object.keys(ASSET_TYPES);
