// Shared constants and the Ember Reach star system: every number the world, the renderer
// and the screenshot scenes agree on. All names, places and numbers are original.
export const STEP = 1 / 60;
export const BEST_KEY = 'starfall-survey-best';

export const WORLD = { width: 6000, height: 6000 };
export const STAR = { x: 3000, y: 3000, radius: 190, scoopRange: 760 };

export const SHIP = {
  startX: 3000,
  startY: 4400,
  radius: 16,
  thrust: 300,
  maxSpeed: 340,
  drag: 0.12,
  fuelMax: 100,
  burnPerSecond: 5.5,
  scanCost: 2,
  hullMax: 100,
  surveyRange: 175,
  surveySeconds: 1.4,
};

export const ASTEROID_BELT = { inner: 2050, outer: 2350, count: 26 };
export const FUEL_CACHES = [
  { x: 2550, y: 3050 },
  { x: 3550, y: 4650 },
  { x: 1750, y: 4850 },
];

/** The eight sites worth reaching. `yield` is what a survey of the site banks. */
export const SITES = [
  {
    id: 'virelle', name: 'Virelle', kind: 'planet', x: 2100, y: 2300, radius: 92,
    color: '#4fae62', detail: '#2c6e3c', blurb: 'Verdant world, rivers of liquid glass',
    yield: { titanium: 14, data: 6 },
  },
  {
    id: 'kargen', name: 'Kargen', kind: 'planet', x: 3900, y: 2100, radius: 80,
    color: '#c96a3b', detail: '#7e3a1c', blurb: 'Forge world, rivers of cooling slag',
    yield: { titanium: 18, data: 3 },
  },
  {
    id: 'thessa', name: 'Thessa', kind: 'planet', x: 1500, y: 3900, radius: 96,
    color: '#a8d8e8', detail: '#5d94a8', blurb: 'Ice world, helium lakes under the frost',
    yield: { helium: 16, data: 4 },
  },
  {
    id: 'morvain', name: 'Morvain', kind: 'planet', x: 4400, y: 3800, radius: 112,
    color: '#8a6fd0', detail: '#4e3a86', blurb: 'Storm world, lightning that never lands',
    yield: { xenocrystal: 9, data: 5 },
  },
  {
    id: 'ilys', name: 'Ilys', kind: 'planet', x: 3000, y: 1200, radius: 86,
    color: '#3f8fd2', detail: '#1d4f7e', blurb: 'Ocean world, one tide, no shore',
    yield: { helium: 10, data: 8 },
  },
  {
    id: 'durn', name: 'Durn', kind: 'planet', x: 4850, y: 4950, radius: 70,
    color: '#8d8578', detail: '#57503f', blurb: 'Dead world, silent cities of stone',
    yield: { xenocrystal: 7, titanium: 8 },
  },
  {
    id: 'lantern', name: 'Hollow Lantern', kind: 'station', x: 1200, y: 1500, radius: 42,
    color: '#e8c85a', detail: '#8a6d1f', blurb: 'Derelict station, beacon still warm',
    yield: { data: 12, titanium: 6 },
  },
  {
    id: 'comet', name: 'Ashen Comet', kind: 'comet', x: 4200, y: 4700, radius: 30,
    color: '#d8e4ea', detail: '#7d94a0', blurb: 'Comet on a long cold loop',
    yield: { helium: 12, xenocrystal: 5 },
  },
];

export const RESOURCE_LABELS = {
  helium: 'He-3',
  titanium: 'Titanium',
  xenocrystal: 'Xenocrystal',
  data: 'Data',
};

export const WIN_DISCOVERIES = SITES.length;
export const SURVEY_SCORE = 100;
