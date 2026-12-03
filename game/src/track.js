// track.js — circuit definitions, spline sampling and track geometry queries.

export const TRACKS = [
  {
    id: 'velvet-coast',
    name: 'Velvet Coast',
    place: 'Lagoon Grand Prix',
    laps: 3,
    width: 168,
    theme: {
      sky: '#79c7d8', ground: '#3f9e63', ground2: '#358a54', infield: '#47aa6b',
      asphalt: '#343a46', asphaltEdge: '#f4f1e6', kerbA: '#e33f4e', kerbB: '#ffffff',
      water: '#1d7fa8', sand: '#ecd9a0', tree: '#1e6b3c', treeTop: '#2f9455',
      accent: '#ffd94d', dark: '#10231c', decor: 'palms',
    },
    points: [
      [420, 1180], [760, 1260], [1120, 1210], [1420, 1300], [1780, 1210],
      [2020, 980], [1880, 760], [2050, 520], [1820, 300], [1450, 360],
      [1180, 240], [900, 390], [620, 300], [380, 470], [520, 720], [340, 940],
    ],
  },
  {
    id: 'ember-dunes',
    name: 'Ember Dunes',
    place: 'Sunset Desert Circuit',
    laps: 3,
    width: 156,
    theme: {
      sky: '#f2a65a', ground: '#d99a55', ground2: '#c9853f', infield: '#e3a65e',
      asphalt: '#4a3a36', asphaltEdge: '#ffe8c2', kerbA: '#c93b2e', kerbB: '#fff3d6',
      water: '#b85c38', sand: '#f4c87e', tree: '#7a4a21', treeTop: '#4e7d3a',
      accent: '#ff7847', dark: '#331a10', decor: 'cacti',
    },
    points: [
      [460, 1120], [820, 1040], [1040, 1220], [1420, 1180], [1660, 940],
      [1420, 760], [1620, 520], [1960, 560], [2020, 300], [1640, 260],
      [1320, 430], [1040, 300], [760, 470], [470, 360], [330, 650], [560, 860],
    ],
  },
  {
    id: 'neon-harbor',
    name: 'Neon Harbor',
    place: 'Midnight Docklands GP',
    laps: 3,
    width: 160,
    theme: {
      sky: '#101735', ground: '#1c2748', ground2: '#16203c', infield: '#223058',
      asphalt: '#232936', asphaltEdge: '#bfe9ff', kerbA: '#ff3d81', kerbB: '#eaf6ff',
      water: '#0d3f66', sand: '#2c3d63', tree: '#0e2a3a', treeTop: '#175263',
      accent: '#37e0ff', dark: '#05081a', decor: 'lamps',
    },
    points: [
      [430, 1160], [760, 1240], [1080, 1080], [1360, 1240], [1740, 1140],
      [1980, 900], [1720, 700], [1900, 460], [1620, 280], [1280, 420],
      [1010, 260], [720, 420], [430, 320], [320, 600], [540, 800], [340, 980],
    ],
  },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(def) {
  const pts = def.points;
  const per = 56;
  const samples = [];
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      samples.push({ x, y, s: 0, angle: 0, curve: 0 });
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 4 + samples.length) % samples.length];
    const next = samples[(i + 4) % samples.length];
    samples[i].angle = Math.atan2(next.y - prev.y, next.x - prev.x);
  }
  for (let i = 0; i < samples.length; i++) {
    const a = samples[(i - 14 + samples.length) % samples.length].angle;
    const b = samples[(i + 14) % samples.length].angle;
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = Math.abs(d);
  }
  const bounds = samples.reduce((acc, p) => ({
    minX: Math.min(acc.minX, p.x), maxX: Math.max(acc.maxX, p.x),
    minY: Math.min(acc.minY, p.y), maxY: Math.max(acc.maxY, p.y),
  }), { minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9 });

  const track = { ...def, samples, length, bounds, decor: [] };
  track.decor = scatterDecor(track);
  return track;
}

export function wrapS(track, s) {
  const L = track.length;
  return ((s % L) + L) % L;
}

export function pointAt(track, s, lateral = 0) {
  const samples = track.samples;
  const target = wrapS(track, s);
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= target) lo = mid; else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const segLen = (lo === samples.length - 1 ? track.length : b.s) - a.s || 1;
  const t = Math.min(1, Math.max(0, (target - a.s) / segLen));
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const angle = a.angle;
  return {
    x: x + Math.cos(angle + Math.PI / 2) * lateral,
    y: y + Math.sin(angle + Math.PI / 2) * lateral,
    angle,
    curve: a.curve + (b.curve - a.curve) * t,
    index: lo,
  };
}

// Nearest centreline sample near a hint index; returns distance and signed lateral offset.
export function nearestOnTrack(track, x, y, hint = -1) {
  const samples = track.samples;
  const n = samples.length;
  let best = -1;
  let bestD = Infinity;
  const scan = (i) => {
    const p = samples[((i % n) + n) % n];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = ((i % n) + n) % n; }
  };
  if (hint < 0) {
    for (let i = 0; i < n; i += 2) scan(i);
    for (let i = best - 3; i <= best + 3; i++) scan(i);
  } else {
    for (let i = hint - 90; i <= hint + 90; i++) scan(i);
  }
  const p = samples[best];
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const lateral = (x - p.x) * nx + (y - p.y) * ny;
  return { index: best, s: p.s, dist: Math.sqrt(bestD), lateral, angle: p.angle, curve: p.curve };
}

export function curveAhead(track, s, distance) {
  let worst = 0;
  for (let d = 40; d <= distance; d += 40) {
    worst = Math.max(worst, pointAt(track, s + d).curve);
  }
  return worst;
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scatterDecor(track) {
  const rand = mulberry(track.id.length * 7919 + 12345);
  const items = [];
  const { minX, maxX, minY, maxY } = track.bounds;
  let guard = 0;
  while (items.length < 240 && guard++ < 6000) {
    const x = minX - 260 + rand() * (maxX - minX + 520);
    const y = minY - 260 + rand() * (maxY - minY + 520);
    const near = nearestOnTrack(track, x, y);
    if (near.dist < track.width / 2 + 56) continue;
    items.push({
      x, y,
      r: 12 + rand() * 26,
      kind: rand(),
      shade: rand(),
    });
  }
  return items;
}
