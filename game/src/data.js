// data.js — everything the charts are made of: the three star systems, their
// twenty-one named worlds and stations, the resources, and the discovery
// events that change what you do next. No code here flies the ship; this file
// only says what is out there to find.

export const GAME_TITLE = 'STARLIGHT CHART';
export const GAME_TWIST = 'Slingshot or Starve';
export const GAME_TAGLINE = 'Every burn you skip is fuel you keep. Ride a planet\'s pull for free — or pay for speed and arrive hungry.';

// One day passes every DAY_SECONDS of flying; surveys and scans cost days too.
export const DAY_SECONDS = 6;
export const SYSTEM_DAY_LIMIT = 45;

export const RESOURCE_DEFS = {
  fuel:   { label: 'FUEL',   unit: 'u',  sell: 0,  color: '#ffb347' },
  ore:    { label: 'ORE',    unit: 't',  sell: 2,  color: '#d8a06a' },
  water:  { label: 'WATER',  unit: 't',  sell: 2,  color: '#6ec6ff' },
  helium: { label: 'HELIUM-3', unit: 't', sell: 3, color: '#c58cff' },
  food:   { label: 'FOOD',   unit: 't',  sell: 2,  color: '#8ee06a' },
  relics: { label: 'RELICS', unit: '',   sell: 25, color: '#ffd94d' },
  data:   { label: 'DATA',   unit: 'Tb', sell: 3,  color: '#7ef0d4' },
  credits:{ label: 'CREDITS', unit: 'cr', sell: 0, color: '#f2f2f2' },
};

// A discovery fires once, the first time its world is surveyed. Each one
// changes the next move: a depot, a reveal, a price, an immunity, a gate.
export const DISCOVERIES = {
  derelictFreighter: {
    name: 'DERELICT FREIGHTER',
    text: 'The Gull\'s Rest holds a dead freighter, hull intact. Her charts are yours now — every world in this system is revealed.',
    effect: 'revealSystem',
  },
  magmaVents: {
    name: 'MAGMA VENTS',
    text: 'Kiln breathes fire through cracks in its crust. You can skim fuel here for free — Kiln is a depot now.',
    effect: 'depot',
  },
  seedVault: {
    name: 'SEED VAULT',
    text: 'Mossdeep keeps a vault of a thousand sleeping gardens. Food sells for double from here on.',
    effect: 'foodDouble',
  },
  quietChoir: {
    name: 'THE QUIET CHOIR',
    text: 'The anomaly sings in twelve voices and none of them are human. Relics are worth double from here on.',
    effect: 'relicDouble',
  },
  ancientOrrery: {
    name: 'ANCIENT ORRERY',
    text: 'Vesper\'s Anvil turns on gears older than any chart. Your scanner drinks its light — scan range doubled, permanently.',
    effect: 'scanDouble',
  },
  pirateCache: {
    name: 'PIRATE CACHE',
    text: 'Ashmarsh hides a pirate cache under a false crater. +40 credits, no questions asked, no answers given.',
    effect: 'credits40',
  },
  iceCaves: {
    name: 'ICE CAVES',
    text: 'Frostbite\'s caves glitter with old water, clean as the day it froze. Water sells for double from here on.',
    effect: 'waterDouble',
  },
  farChapel: {
    name: 'THE FAR CHAPEL',
    text: 'Widow\'s Walk keeps a chapel with no congregation and one lit candle. +2 relics, and the gate to the next chart opens early.',
    effect: 'relics2',
  },
  stormCellar: {
    name: 'STORM CELLAR',
    text: 'Sporehaven\'s spores eat lightning. Your hull learns the trick — storms can no longer drain your fuel.',
    effect: 'stormImmune',
  },
  longGardenBloom: {
    name: 'THE LONG GARDEN BLOOMS',
    text: 'The Long Garden blooms once a century and you are here for it. +30 food, gathered by hand.',
    effect: 'food30',
  },
  hollowstarSignal: {
    name: 'HOLLOWSTAR SIGNAL',
    text: 'Hollowstar is a dead star that still broadcasts. You record fifty terabytes of signal before it goes quiet.',
    effect: 'data50',
  },
  lastCandleBeacon: {
    name: 'LAST CANDLE BEACON',
    text: 'Last Candle is a lighthouse with no shore. Its beam marks the richest world of the next chart on your map.',
    effect: 'markRichest',
  },
};

// The ship upgrades sold at every station. Prices in credits.
export const UPGRADES = [
  { id: 'tanks',   name: 'BIG TANKS',      price: 40, blurb: 'Fuel tank 100 → 150.' },
  { id: 'scanner', name: 'LONG SCANNER',   price: 60, blurb: 'Scan range 420 → 840.' },
  { id: 'ion',     name: 'ION BURN',       price: 80, blurb: 'Thrust burns 25% less fuel.' },
  { id: 'plating', name: 'STORM PLATING',  price: 50, blurb: 'Storms drain half as much fuel.' },
];

// type: what the world is. resource: what a survey takes home. amount: base
// take, before the deep-chart bonus. hazard: 'storm' | 'pirates' | null.
// keystone: surveying it opens the jump gate out of this system.
// far: the farthest world from the station — surveying it pays DEEP_BONUS.
export const DEEP_BONUS = 25;

export const STAR_SYSTEMS = [
  {
    id: 'ember',
    name: 'CHART I — THE EMBER REACH',
    hue: '#ff7a3c',
    blurb: 'A young system, still hot. Six worlds and one station, all of them burning.',
    station: { id: 'pyrelight', name: 'PYRELIGHT STATION', x: 240, y: 800, r: 26, type: 'station', color: '#c8d2e4' },
    worlds: [
      { id: 'cinderfall', name: 'CINDERFALL', x: 620, y: 420, r: 34, type: 'rocky', resource: 'ore', amount: 14, hazard: null, discovery: null, color: '#b56a3c', ring: false },
      { id: 'ashmarsh', name: 'ASHMARSH', x: 980, y: 700, r: 30, type: 'rocky', resource: 'ore', amount: 12, hazard: 'pirates', discovery: 'pirateCache', color: '#8a7a5a', ring: false },
      { id: 'kiln', name: 'KILN', x: 1330, y: 330, r: 44, type: 'volcanic', resource: 'helium', amount: 10, hazard: null, discovery: 'magmaVents', color: '#e2481e', ring: false, keystone: true },
      { id: 'vesper', name: "VESPER'S ANVIL", x: 1560, y: 900, r: 38, type: 'metallic', resource: 'ore', amount: 18, hazard: null, discovery: 'ancientOrrery', color: '#9aa4b0', ring: false },
      { id: 'gull', name: "THE GULL'S REST", x: 760, y: 1180, r: 26, type: 'derelict', resource: 'relics', amount: 2, hazard: null, discovery: 'derelictFreighter', color: '#c9b458', ring: false },
      { id: 'emberdeep', name: 'EMBERDEEP', x: 1980, y: 620, r: 62, type: 'gas giant', resource: 'helium', amount: 22, hazard: 'storm', discovery: null, color: '#d88a2e', ring: true, far: true },
    ],
  },
  {
    id: 'verdant',
    name: 'CHART II — THE VERDANT DRIFT',
    hue: '#7ed957',
    blurb: 'A green system, grown over. Six worlds and one station, all of them alive.',
    station: { id: 'tangleport', name: 'TANGLEPORT', x: 240, y: 800, r: 26, type: 'station', color: '#c8d2e4' },
    worlds: [
      { id: 'mossdeep', name: 'MOSSDEEP', x: 640, y: 460, r: 36, type: 'garden', resource: 'food', amount: 16, hazard: null, discovery: 'seedVault', color: '#4d9e4d', ring: false },
      { id: 'thistledown', name: 'THISTLEDOWN', x: 1020, y: 760, r: 28, type: 'garden', resource: 'food', amount: 12, hazard: null, discovery: null, color: '#a8c66a', ring: false },
      { id: 'bramblewick', name: 'BRAMBLEWICK', x: 1380, y: 380, r: 40, type: 'jungle', resource: 'food', amount: 18, hazard: 'storm', discovery: null, color: '#2e7d4f', ring: false },
      { id: 'longgarden', name: 'THE LONG GARDEN', x: 1620, y: 980, r: 46, type: 'garden', resource: 'food', amount: 20, hazard: null, discovery: 'longGardenBloom', color: '#6fbf5a', ring: false, keystone: true },
      { id: 'sporehaven', name: 'SPOREHAVEN', x: 820, y: 1240, r: 30, type: 'spore moon', resource: 'relics', amount: 2, hazard: 'storm', discovery: 'stormCellar', color: '#b678c9', ring: false },
      { id: 'greenwake', name: 'GREENWAKE', x: 1900, y: 640, r: 58, type: 'ocean', resource: 'water', amount: 24, hazard: null, discovery: null, color: '#2e8fa8', ring: true, far: true },
    ],
  },
  {
    id: 'pale',
    name: 'CHART III — THE PALE BEYOND',
    hue: '#8ec9ff',
    blurb: 'An old system, going quiet. Six worlds and one station, all of them far.',
    station: { id: 'nadir', name: "NADIR'S LANTERN", x: 240, y: 800, r: 26, type: 'station', color: '#c8d2e4' },
    worlds: [
      { id: 'frostbite', name: 'FROSTBITE', x: 660, y: 440, r: 34, type: 'ice', resource: 'water', amount: 16, hazard: null, discovery: 'iceCaves', color: '#bfe3f2', ring: false },
      { id: 'hollowstar', name: 'HOLLOWSTAR', x: 1080, y: 720, r: 30, type: 'dead star', resource: 'data', amount: 30, hazard: 'storm', discovery: 'hollowstarSignal', color: '#e8e4d8', ring: false },
      { id: 'choir', name: 'THE QUIET CHOIR', x: 1420, y: 360, r: 42, type: 'anomaly', resource: 'relics', amount: 3, hazard: null, discovery: 'quietChoir', color: '#8f7fd4', ring: true, keystone: true },
      { id: 'glimmerdeep', name: 'GLIMMERDEEP', x: 1680, y: 960, r: 38, type: 'ice', resource: 'water', amount: 20, hazard: null, discovery: null, color: '#9fd0e8', ring: false },
      { id: 'lastcandle', name: 'LAST CANDLE', x: 880, y: 1260, r: 28, type: 'lighthouse', resource: 'data', amount: 40, hazard: null, discovery: 'lastCandleBeacon', color: '#ffd94d', ring: false },
      { id: 'widow', name: "WIDOW'S WALK", x: 1900, y: 600, r: 56, type: 'ruins', resource: 'relics', amount: 4, hazard: 'pirates', discovery: 'farChapel', color: '#7a6a8a', ring: true, far: true },
    ],
  },
];

// Ranks handed out on the campaign-complete screen.
export function rankFor(score) {
  if (score >= 2400) return 'MASTER CARTOGRAPHER';
  if (score >= 1800) return 'STAR CHARTIST';
  if (score >= 1200) return 'DEEP SCOUT';
  if (score >= 700) return 'ROOKIE SURVEYOR';
  return 'DRIFTER';
}
