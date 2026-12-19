// Methodology popup: plain-language tabs, two drawings, every source linked. Opened by the i button and the sidebar link.

import { escapeHTML as esc } from './format.js';

// key: [label, publisher, url]
const SRC = {
  nfhl: ["FEMA National Flood Hazard Layer", "FEMA, statewide file Dec 2026", "https://www.fema.gov/flood-maps/national-flood-hazard-layer"],
  cwcb: ["Colorado Hazard Mapping (state flood maps, 6 counties)", "Colorado Water Conservation Board", "https://coloradohazardmapping.com/"],
  fema_prelim: ["FEMA draft flood map (Costilla County)", "FEMA, 2021", "https://hazards.fema.gov/arcgis/rest/services/PrelimPending/Prelim_NFHL/MapServer/21"],
  wrc: ["Wildfire Risk to Communities: Risk to Homes", "USDA Forest Service, 2024", "https://wildfirerisk.org/about/methods/"],
  prism: ["PRISM daily temperature", "PRISM Climate Group, Oregon State University", "https://prism.oregonstate.edu/"],
  acis: ["NOAA ACIS (how we pulled PRISM)", "NOAA Regional Climate Centers", "https://scacis.rcc-acis.org/"],
  usdm: ["U.S. Drought Monitor", "National Drought Mitigation Center, USDA, NOAA", "https://droughtmonitor.unl.edu/"],
  rma: ["Crop insurance Cause of Loss files", "USDA Risk Management Agency", "https://pubfs-rma.fpac.usda.gov/pub/Web_Data_Files/Summary_of_Business/cause_of_loss/"],
  qcew: ["Quarterly Census of Employment and Wages", "U.S. Bureau of Labor Statistics", "https://www.bls.gov/cew/"],
  snotel: ["SNOTEL snowpack", "USDA NRCS", "https://www.nrcs.usda.gov/resources/data-and-reports/snow-and-water-interactive-map"],
  openskimap: ["OpenSkiMap (ski areas)", "OpenStreetMap contributors", "https://openskimap.org/"],
  a_airport: ["Airports", "FAA", "https://adds-faa.opendata.arcgis.com/datasets/faa::airports-1/about"],
  a_bridge: ["Bridges and culverts (National Bridge Inventory)", "Federal Highway Administration", "https://www.fhwa.dot.gov/bridge/nbi.cfm"],
  a_dam: ["Dams (National Inventory of Dams)", "U.S. Army Corps of Engineers", "https://nid.sec.usace.army.mil"],
  a_shelter: ["Emergency shelters", "FEMA National Shelter System", "https://www.arcgis.com/home/item.html?id=9e731f5353f94ffba848d87d98fc064c"],
  a_fire: ["Fire and EMS stations", "USGS National Structures", "https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/Structures_Medical_Emergency_Response_v1/FeatureServer/2"],
  a_health: ["Hospitals, nursing homes and assisted living", "Colorado Dept. of Public Health and Environment", "https://data-cdphe.opendata.arcgis.com/datasets/CDPHE::cdphe-health-facilities/about"],
  a_library: ["Libraries", "Colorado Community Anchor Institutions", "https://geodata.colorado.gov/maps/70db95cc9c934bb9bf32ffa97564c6cd"],
  a_park: ["Parks and open space (ParkServe)", "Trust for Public Land", "https://www.tpl.org/park-data-downloads"],
  a_police: ["Police and sheriff stations", "USGS National Structures", "https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/Structures_Law_Enforcement_v1/FeatureServer/0"],
  a_power: ["Power plants", "U.S. Energy Information Administration", "https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/Power_Plants_in_the_US/FeatureServer/0"],
  a_housing: ["Public housing", "HUD", "https://hudgis-hud.opendata.arcgis.com/datasets/HUD::public-housing-developments/about"],
  a_school: ["Schools (K to 12)", "Colorado Dept. of Education", "https://geodata.colorado.gov/datasets/CDPHE::cdphe-cdoe-school-locations-and-district-office-locations/about"],
  a_college: ["Colleges and universities", "National Center for Education Statistics", "https://data-nces.opendata.arcgis.com/datasets/nces::postsecondary-school-locations-current/about"],
  a_waste: ["Solid waste sites", "Colorado Dept. of Public Health and Environment", "https://geodata.colorado.gov/maps/7b20ff63cbac431e8ae5a833545a5904"],
  a_superfund: ["Superfund sites", "Colorado Dept. of Public Health and Environment", "https://www.arcgis.com/home/item.html?id=36b88d5b8a6943ac92e946e2105845ca"],
  a_townhall: ["Town halls and courthouses", "USGS National Structures", "https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/Structures_Landmarks_v1/FeatureServer/2"],
  a_wastewater: ["Wastewater plants", "Colorado Dept. of Public Health and Environment", "https://www.cohealthmaps.dphe.state.co.us/arcgis/rest/services/WQCD/WQCD_SWAP_WASTEWATER_TREATEMENT_PLANTS/MapServer/0"],
  co_parcels: ["Colorado Public Parcels", "State of Colorado (OIT)", "https://geodata.colorado.gov/datasets/colorado-public-parcels/about"],
  regrid: ["Regrid", "Regrid", "https://regrid.com"],
  fpd: ["FreeParcelData", "FreeParcelData", "https://www.freeparceldata.com/"],
  landstats: ["Landstats", "Landstats", "https://www.landstats.com/"],
  census: ["2020 Census blocks and population", "U.S. Census Bureau", "https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html"],
  muni: ["Municipal boundaries", "Colorado Dept. of Local Affairs", "https://gis.dola.colorado.gov/CO_Muni/"],
  districts: ["State House and Senate districts (2021 maps)", "Colorado Independent Redistricting Commissions", "https://redistricting.colorado.gov/content/2021-final-maps"],
  openstates: ["State legislators", "Open States", "https://open.pluralpolicy.com/co/"],
  congress: ["Members of Congress", "unitedstates/congress-legislators", "https://github.com/unitedstates/congress-legislators"]
};

const link = (k) => `<a href="${SRC[k][2]}" target="_blank" rel="noopener">${esc(SRC[k][0])}</a>`;
const item = (k) => `<li>${link(k)} <span class="pub">${esc(SRC[k][1])}</span></li>`;
const names = (list) => (list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

// Drawings: shapes in small SVGs, every word in HTML so it stays readable on a phone and to screen readers.
const cell = (kind, svg, lines, ok) => `<div class="dia-cell"><b>${kind}</b>${svg}${lines.map((l) => `<span>${l}</span>`).join('')}<span class="${ok ? 'yes' : 'no'}">${ok ? '✓ Counts' : '✗ Does not count'}</span></div>`;

// Drawing 1: half the land rule. Risk land fills `frac` of the property from the left.
function lot(w, frac, fill, house) {
  const h = 100, hx = w * frac + (w * (1 - frac) - 26) / 2;
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><rect width="${w}" height="${h}" fill="#2b2b2b"/><rect width="${w * frac}" height="${h}" fill="${fill}"/>
    ${house ? `<g transform="translate(${Math.round(hx)},36)"><rect y="10" width="26" height="18" fill="#ddd"/><path d="M-3 11 L13 0 L29 11 Z" fill="#ddd"/></g>` : ''}
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="#fff" stroke-width="2"/></svg>`;
}

function parcelRule(hz) {
  const [fill, land, word, safe] = hz === 'flood'
    ? ['#3a7fc3', '100-year floodplain', 'in the floodplain', 'on dry ground']
    : ['#f27407', 'Land at elevated wildfire risk', 'at elevated risk', 'on land that is not'];
  return `<figure class="dia" role="group" aria-label="How a property counts as at ${hz === 'flood' ? 'high flood' : 'elevated wildfire'} risk">
    <div class="dia-key"><span><i class="k-lot"></i>Property (its land, as the county draws it)</span><span><i style="background: ${fill}"></i>${land}</span></div>
    <div class="dia-row">
      ${cell('House lot', lot(150, 0.7, fill, true), [`70% ${word}`], true)}
      ${cell('Farm or ranch', lot(190, 0.3, fill), [`30% ${word}`], false)}
      ${cell('Vacant land', lot(120, 0.5, fill), [`50% ${word}`], true)}
    </div>
    <figcaption>Half or more of the land counts. We measure land, not buildings, so the house lot counts even though its house is ${safe}.</figcaption></figure>`;
}

// Drawing 2: public assets. Points count with risky land within 100 ft; shapes count if they touch it.
const BAND = '<path d="M0,104 C60,96 120,112 180,100 L180,140 L0,140 Z" fill="#3a7fc3"/>';
const RING = (cy) => `<circle cx="90" cy="${cy}" r="44" fill="rgba(255,255,255,.08)" stroke="#fff" stroke-dasharray="4 4" stroke-width="1.5"/><circle cx="90" cy="${cy}" r="6" fill="#fff"/>`;
const ASSET_RULE = `<figure class="dia" role="group" aria-label="How a public asset counts as at risk">
  <div class="dia-key"><span><i style="background: #3a7fc3"></i>Floodplain or land at elevated wildfire risk</span><span><i class="k-ring"></i>100 ft around the asset</span></div>
  <div class="dia-row eq">
    ${cell('Fire station', `<svg viewBox="0 0 180 140" aria-hidden="true">${BAND}${RING(76)}<line x1="90" y1="76" x2="134" y2="76" stroke="#fff"/><text x="112" y="70" text-anchor="middle">100 ft</text></svg>`, ['Risky land within 100 ft'], true)}
    ${cell('School', `<svg viewBox="0 0 180 140" aria-hidden="true">${BAND}${RING(48)}</svg>`, ['Nothing within 100 ft'], false)}
    ${cell('Park', `<svg viewBox="0 0 180 140" aria-hidden="true">${BAND}<path d="M35,40 L150,32 L160,106 L40,108 Z" fill="rgba(116,196,118,.35)" stroke="#74c476" stroke-width="2"/></svg>`, ['Touches risky land'], true)}
  </div>
  <figcaption>Places on the map as a point (schools, hospitals, fire stations) count when risky land is within 100 ft. Parks and Superfund sites are drawn as shapes, and count if any part touches risky land.</figcaption></figure>`;

function topics(places) {
  const counties = (src) => Object.values(places).filter((p) => p.level === 'county' && p.flood_source === src).map((p) => p.name.replace(/ County$/, '')).sort();
  const state = counties('state'), prelim = counties('prelim');
  const most = Object.values(places).filter((p) => p.level === 'county' && p.most_values_missing).map((p) => p.name);
  const noValue = [...new Set([...places.STATE.flood.no_value, ...places.STATE.fire.no_value])];
  return [
    ['flood', 'Flood', 'var(--flood)', [
      'A property counts as at <b>high flood risk</b> when half or more of its land is in the 100-year floodplain: land with a 1% chance of flooding in any year.',
      parcelRule('flood'),
      `We use FEMA’s flood maps. Where FEMA has no final map, we use newer Colorado state flood maps (${names(state)} counties) or FEMA’s draft map (${names(prelim)} County).`,
      '11 counties have no flood map at all, and in Garfield County FEMA’s map covers only the area around Silt. Gaps show as a dotted pattern, never as zero risk.',
    ], ['nfhl', 'cwcb', 'fema_prelim']],
    ['fire', 'Wildfire', 'var(--fire)', [
      'A property counts as at <b>elevated wildfire risk</b> when half or more of its land is in Colorado’s top 60% on the U.S. Forest Service’s Risk to Homes map.',
      parcelRule('fire'),
      '<b>High</b> means half or more of its land is in Colorado’s top 30%. <b>Medium</b> is the rest.',
      'Levels are ranked within Colorado, so a place can show a different level on the Forest Service’s national website.',
    ], ['wrc']],
    ['wx', 'Extreme Weather', 'var(--heat)', [
      'These numbers describe a place, not individual properties. All are yearly averages for 2006 to 2025.',
      '<b>Days 90°F or Hotter:</b> days when the high reached 90°F or hotter, where people live.',
      '<b>Days Above 32°F:</b> days from November to April that averaged above freezing, in snowpack areas (land 9,000 ft and higher). Counties with no land that high have no number.',
      '<b>Weeks in Severe Drought:</b> weeks when half or more of the county was in severe drought or worse.',
      'County popups also show crop insurance payouts for drought (not adjusted for inflation), and for ski counties, tourism jobs and snowpack.',
    ], ['prism', 'acis', 'usdm', 'rma', 'qcew', 'snotel', 'openskimap']],
    ['assets', 'Public Assets', 'var(--accent)', [
      '17 kinds of public places, such as schools, hospitals, fire stations, bridges and power plants.',
      ASSET_RULE,
      'An asset counts as at risk when the floodplain, or land at elevated wildfire risk, is within 100 ft of it. Parks and Superfund sites count if any part touches it.',
    ], Object.keys(SRC).filter((k) => k.startsWith('a_'))],
    ['people', 'Property and People', 'var(--muted)', [
      `<b>Property values</b> are what county assessors report, from state, county and commercial parcel data. Each county’s newest year is used (mostly 2023 to 2026). ${noValue.length ? `Dollar totals leave out counties with no value data (${names(noValue)}).` : 'Every county has property values.'}${most.length ? ` Most values are missing in ${names(most)}.` : ''}`,
      '<b>Property tax</b> is an estimate from each county’s tax rate.',
      '<b>Residents</b> are estimated by spreading each census block’s 2020 population across its properties.',
      '<b>Districts</b> add up every property inside the State House, State Senate or Congressional district. <b>Ranks</b> compare places of the same kind; 1 = the most properties at risk.',
    ], ['co_parcels', 'regrid', 'fpd', 'landstats', 'census', 'muni', 'districts', 'openstates', 'congress']],
  ];
}

export function methodology(places) {
  const ts = topics(places);
  const tabs = [...ts, ['src', 'All Sources', 'var(--fg)']];
  const para = (p) => (p.startsWith('<figure') ? p : `<p>${p}</p>`);
  const panel = ([id, , c, paras, keys], i) => `<section class="m-panel" id="mp-${id}" role="tabpanel" aria-labelledby="mtab-${id}" style="--c: ${c}"${i ? ' hidden' : ''}>
    ${id === 'src' ? ts.map(([, name, , , k]) => `<h4>${name}</h4><ul>${k.map(item).join('')}</ul>`).join('')
    : paras.map(para).join('') + `<p class="m-src">Sources: ${keys.map(link).join(' · ')}</p>`}</section>`;
  return `<h2>Methodology</h2>
    <p class="m-lede">How we count what’s on this map, in plain terms.</p>
    <div class="m-tabs" role="tablist">${tabs.map(([id, name, c], i) => `<button type="button" role="tab" id="mtab-${id}" aria-controls="mp-${id}" aria-selected="${!i}" tabindex="${i ? -1 : 0}" style="--c: ${c}">${name}</button>`).join('')}</div>
    ${tabs.map(panel).join('')}`;
}

// Tabs: click or arrow keys.
export function bindMethodology(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const pick = (t) => {
    tabs.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; root.querySelector('#' + x.getAttribute('aria-controls')).hidden = !on; });
    t.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', (e) => {
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (j !== undefined) { e.preventDefault(); pick(tabs[(j + tabs.length) % tabs.length]); }
    });
  });
}
