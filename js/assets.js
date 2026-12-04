// Public assets on the map. Zoomed out: one count per county. Closer: dots. Closest: an icon per type.
// One colour on every hazard, used by no hazard, so assets never blend into the risk layers.

import { ASSET_TYPES, COLORS, ZOOM } from './config.js';
import { count } from './format.js';
import { ICONS } from './icons.js';
import { atLevel } from './levels.js';

const INK = '#0c0d0e';
const EMPTY = { type: 'FeatureCollection', features: [] };
const LAYERS = ['asset-shapes-line', 'assets-edge', 'assets', 'assets-icons', 'asset-counts', 'asset-counts-n'];
export const ASSET_LAYERS = ['assets-icons', 'assets', 'asset-shapes-line']; // clickable, top first

// When icons collide, these win first; the rest stay dots until you zoom in.
const PRIORITY = ['HOSPITAL', 'FIRE_EMS', 'POLICE', 'SHELTER', 'SCHOOL', 'NURSING_ASSISTED', 'WASTEWATER', 'POWER_PLANT', 'DAM', 'AIRPORT', 'TOWN_HALL_COURTHOUSE', 'PUBLIC_HOUSING', 'LIBRARY', 'SUPERFUND', 'SOLID_WASTE', 'PARK', 'BRIDGE'];

export const iconSvg = (type, fill = 'currentColor', size = 16) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 15 15" fill="${fill}" aria-hidden="true">${ICONS[type]}</svg>`;

// Round icon: dark edge, white ring, asset colour, dark symbol.
async function badge(type) {
  const px = 30, ratio = 4, mid = px / 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  for (const [inset, fill] of [[0.5, INK], [2, '#ffffff'], [3.8, COLORS.asset]]) {
    ctx.beginPath(); ctx.arc(mid, mid, mid - inset, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  }
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(iconSvg(type, INK, 60))}`;
  await img.decode();
  ctx.drawImage(img, 7.5, 7.5, 15, 15);
  return [ctx.getImageData(0, 0, px * ratio, px * ratio), { pixelRatio: ratio }];
}

export async function addAssetLayers(map, shapeTiles) {
  const badges = await Promise.all(Object.keys(ASSET_TYPES).map(async (t) => [t, await badge(t)]));
  for (const [t, [image, opts]] of badges) map.addImage(`asset-${t}`, image, opts);
  const off = { visibility: 'none' };
  const byZoom = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
  const icon = ['concat', 'asset-', ['get', 'a']];

  // Park and Superfund boundaries
  map.addSource('asset-shapes', { type: 'vector', tiles: shapeTiles, minzoom: 6, maxzoom: 12 });
  map.addLayer({
    id: 'asset-shapes-line', type: 'line', source: 'asset-shapes', 'source-layer': 'shapes', layout: off, minzoom: ZOOM.assetIcons,
    paint: { 'line-color': COLORS.asset, 'line-width': 1, 'line-opacity': 0.55 },
  });

  // Dots: dark edge, white ring, asset colour. Not at risk = small and grey.
  map.addSource('assets', { type: 'geojson', data: 'data/assets.geojson' });
  map.addSource('asset-picked', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'asset-picked-ring', type: 'circle', source: 'asset-picked',
    paint: { 'circle-radius': byZoom(8, 15, 13, 24, 16, 34), 'circle-color': '#ffffff', 'circle-opacity': 0.25, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 4 },
  });
  map.addLayer({
    id: 'assets-edge', type: 'circle', source: 'assets', layout: off, minzoom: ZOOM.assetDots,
    paint: { 'circle-color': INK, 'circle-radius': byZoom(8, 5.2, 11, 8.7, 14, 11.2) },
  });
  map.addLayer({ id: 'assets', type: 'circle', source: 'assets', layout: off, minzoom: ZOOM.assetDots });
  map.addLayer({
    id: 'assets-icons', type: 'symbol', source: 'assets', minzoom: ZOOM.assetIcons,
    layout: {
      ...off, 'icon-image': icon, 'icon-size': byZoom(11, 0.8, 13, 1.05, 16, 1.6), 'icon-padding': 1,
      'icon-allow-overlap': ['step', ['zoom'], false, 13, true], // from 13 every asset has its icon
      'symbol-sort-key': ['match', ['get', 'a'], ...PRIORITY.flatMap((t, i) => [t, i]), PRIORITY.length],
    },
  });
  // The clicked asset keeps a big ring at any zoom while its popup is open.
  map.addLayer({
    id: 'asset-picked', type: 'symbol', source: 'asset-picked',
    layout: { 'icon-image': icon, 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-size': byZoom(8, 0.9, 13, 1.4, 16, 2) },
  });

  map.addSource('asset-counts', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'asset-counts', type: 'circle', source: 'asset-counts', layout: { ...off, 'circle-sort-key': ['-', 0, ['get', 'n']] }, maxzoom: ZOOM.assetDots,
    paint: {
      'circle-radius': byZoom(5, ['*', 0.6, ['get', 'r']], 6.2, ['get', 'r'], 7.8, ['*', 1.5, ['get', 'r']]),
      'circle-color': COLORS.asset, 'circle-stroke-color': INK, 'circle-stroke-width': 2,
    },
  });
  map.addLayer({
    id: 'asset-counts-n', type: 'symbol', source: 'asset-counts', maxzoom: ZOOM.assetDots,
    layout: {
      ...off, 'text-field': ['get', 'label'], 'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
      'text-size': byZoom(5, 8, 6.2, 11, 7.8, 16), 'text-allow-overlap': true, 'text-ignore-placement': true,
    },
    paint: { 'text-color': INK },
  });
}

// Until the wildfire results for public assets are in (ready = false), everything here stays on flood.
const hazardOf = (s) => (s.ready ? s.hazard : 'flood');
const COLUMN = { flood: 1, fire: 3, both: 4 }; // in an asset row of places.json

// How many of one type the map is showing in a place: at risk only, or all.
export const typeCount = (place, type, s) => atLevel(place, s.ready ? s.level : 'all').assets[type]?.[s.riskOnly ? COLUMN[hazardOf(s)] : 0] ?? 0;

// County counts use the same numbers as the county's card. No flood map = no flood count.
function countyCounts(places, s) {
  const features = Object.entries(places).filter(([, p]) => p.at && !(s.riskOnly && hazardOf(s) !== 'fire' && p.no_fema)).map(([id, p]) => {
    const n = [...s.types].reduce((sum, t) => sum + typeCount(p, t, s), 0);
    return { type: 'Feature', properties: { id, n, label: count(n), r: Math.min(17, 8.5 + Math.sqrt(n) * (s.riskOnly ? 0.33 : 0.17)) }, geometry: { type: 'Point', coordinates: p.at } };
  });
  return { type: 'FeatureCollection', features: features.filter((f) => f.properties.n) };
}

// An asset's code with only some wildfire levels on: one whose level is off goes back to its flood code.
const assetCode = (lv) => (lv === 'all' ? ['get', 'f'] : ['case', ['==', ['get', 'w'], lv === 'hi' ? 2 : 1], ['get', 'f'], ['get', 'fl']]);
// Flood shows flood + both, wildfire shows wildfire + both, overlap shows both.
const AT_RISK = { flood: ['y', 'b'], fire: ['w', 'b'], both: ['b'] };

// s: { on, types, riskOnly, hazard, level, ready }
export function setAssets(map, places, s) {
  for (const id of LAYERS) map.setLayoutProperty(id, 'visibility', s.on ? 'visible' : 'none');
  if (!s.on) return;
  const risk = ['in', assetCode(s.ready ? s.level : 'all'), ['literal', AT_RISK[hazardOf(s)]]];
  const inTypes = ['in', ['get', 'a'], ['literal', [...s.types]]];
  const atRisk = ['all', inTypes, risk];
  const shown = s.riskOnly ? atRisk : inTypes;
  map.setFilter('assets', shown);
  map.setFilter('asset-shapes-line', shown);
  map.setFilter('assets-edge', atRisk);
  map.setFilter('assets-icons', atRisk);
  map.setLayoutProperty('assets', 'circle-sort-key', ['case', risk, 1, 0]);
  const pick = (yes, no) => ['case', risk, yes, no];
  map.setPaintProperty('assets', 'circle-color', pick(COLORS.asset, COLORS.assetNo));
  map.setPaintProperty('assets', 'circle-radius', ['interpolate', ['linear'], ['zoom'], 8, pick(3.2, 2), 11, pick(5.6, 3.5), 14, pick(7.8, 5)]);
  map.setPaintProperty('assets', 'circle-stroke-color', pick('#ffffff', INK));
  map.setPaintProperty('assets', 'circle-stroke-width', ['interpolate', ['linear'], ['zoom'], 8, 1, 11, pick(1.8, 1.2)]);
  map.getSource('asset-counts').setData(countyCounts(places, s));
}

export function pickAsset(map, f) {
  map.getSource('asset-picked').setData(f ? { type: 'Feature', properties: f.properties, geometry: f.geometry } : EMPTY);
}
