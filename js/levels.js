// One place's numbers for the wildfire levels switched on. Medium is the total less High, so the two always add up.

const part = (d, lv) => {
  if (lv === 'all' || d.parcels == null) return d;
  const n = Object.fromEntries(Object.keys(d.hi).map((k) => [k, d[k] == null ? null : lv === 'hi' ? d.hi[k] : d[k] - d.hi[k]]));
  return { ...d, ...n, share: d.share == null ? null : d.parcels ? (d.share * n.parcels) / d.parcels : 0 };
};
const pick = (all, hi, lv) => (all == null ? null : { all, hi, mo: all - hi }[lv]);

export function atLevel(p, lv) {
  const rows = Object.values(p.assets);
  const sum = (i) => rows.reduce((s, r) => s + (r[i] ?? 0), 0);
  return {
    ...p, lv, fire: part(p.fire, lv), both: part(p.both, lv),
    // both levels' counts, for the switches
    split: p.fire.parcels == null ? null : { hi: p.fire.hi.parcels, mo: p.fire.parcels - p.fire.hi.parcels },
    assetSplit: { hi: sum(5), mo: sum(3) - sum(5) },
    // asset row: [total, flood, no flood map, wildfire, both, High part of wildfire]
    assets: Object.fromEntries(Object.entries(p.assets).map(([t, [n, flood, noMap, fire = 0, both = 0, hi = 0, bothHi = 0]]) =>
      [t, [n, flood, noMap, pick(fire, hi, lv), pick(both, bothHi, lv), lv === 'mo' ? 0 : hi]])),
    by_county: p.by_county && Object.fromEntries(Object.entries(p.by_county).map(([c, [flood, fire, both, hi, bothHi]]) =>
      [c, [flood, pick(fire, hi, lv), pick(both, bothHi, lv)]])),
    by_town: p.by_town && Object.fromEntries(Object.entries(p.by_town).map(([t, [flood, fire, both, hi, bothHi]]) =>
      [t, [flood, pick(fire, hi, lv), pick(both, bothHi, lv)]])),
  };
}
