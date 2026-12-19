// Readable links: #boulder-county, #boulder, #hd-49, #sd-18, #cd-3. Old codes (#COUNTY-013, #HOUSE-49) still open.

const PREFIX = { house: 'hd', senate: 'sd', congress: 'cd' };

export const linkName = (id, p) => (PREFIX[p.level]
  ? `${PREFIX[p.level]}-${id.split('-')[1]}`
  : p.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));

let byLink;
// Hash (with or without #) -> place code, or null.
export function resolve(hash, places) {
  const h = decodeURIComponent(hash.replace(/^#/, '')).trim();
  if (places[h]) return h;
  if (places[h.toUpperCase()]) return h.toUpperCase();
  byLink ??= Object.fromEntries(Object.entries(places).map(([id, p]) => [linkName(id, p), id]));
  return byLink[h.toLowerCase()] ?? null;
}
