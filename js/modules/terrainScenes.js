/**
 * Original terrain illustrations drawn in SVG (no photos: no image-rights issue).
 * One scene per terrain kind. Decorative: the text next to it carries the meaning.
 */
import { svg } from '../core/dom.js';

const W = 640; const H = 300;
const sky = (id, top, bottom) => [
  svg('defs', {}, svg('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 },
    svg('stop', { offset: '0', 'stop-color': top }), svg('stop', { offset: '1', 'stop-color': bottom }))),
  svg('rect', { width: W, height: H, fill: `url(#${id})` }),
];
const sun = (cx, cy, r, c = '#fff4c2') => svg('circle', { cx, cy, r, fill: c, opacity: 0.9 });
const hill = (d, fill, op = 1) => svg('path', { d, fill, opacity: op });
const dots = (n, seed, y0, y1, color, rmax = 5) => {
  // deterministic pseudo-random gravel / stones
  let s = seed; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: n }, () => svg('ellipse', {
    cx: Math.round(rnd() * W), cy: Math.round(y0 + rnd() * (y1 - y0)),
    rx: 1 + rnd() * rmax, ry: 1 + rnd() * rmax * 0.6, fill: color, opacity: 0.55 + rnd() * 0.4,
  }));
};
const pines = (xs, base, h, fill) => xs.map((x, i) => svg('path', {
  d: `M${x} ${base - h - (i % 3) * 8} l${h * 0.32} ${h + (i % 3) * 8} h-${h * 0.64} z`, fill,
}));

const SCENES = {
  asphalt: (u) => [
    ...sky(u, '#8ec5ff', '#e6f2ff'), sun(520, 70, 34),
    hill('M0 190 Q160 140 320 175 T640 160 V300 H0Z', '#9cc79a'),
    svg('path', { d: 'M250 300 L305 180 H335 L390 300Z', fill: '#3a3f47' }),
    svg('path', { d: 'M319 186 v14 M319 214 v20 M319 250 v30', stroke: '#f4f4f4', 'stroke-width': 4, 'stroke-linecap': 'round' }),
    hill('M0 230 Q120 210 250 300 H0Z', '#7fb37d'), hill('M640 220 Q520 205 390 300 H640Z', '#7fb37d'),
  ],
  gravel: (u) => [
    ...sky(u, '#ffd39a', '#fff2dc'), sun(110, 80, 40, '#fff8e0'),
    hill('M0 170 Q200 120 400 160 T640 140 V300 H0Z', '#c9b48a', 0.8),
    hill('M0 200 Q300 170 640 205 V300 H0Z', '#b59a6b'),
    svg('path', { d: 'M200 300 C260 250 300 230 330 205 C350 190 370 190 395 200 C420 215 470 260 560 300Z', fill: '#d8c3a0' }),
    ...dots(70, 7, 215, 300, '#8d7656', 4),
  ],
  rough: (u) => [
    ...sky(u, '#9fb6c9', '#dde6ee'),
    hill('M0 160 L90 110 L170 150 L260 95 L360 150 L450 105 L560 150 L640 120 V300 H0Z', '#7b8794'),
    hill('M0 220 Q150 190 300 220 T640 210 V300 H0Z', '#6d5b45'),
    ...pines([40, 75, 560, 600], 225, 50, '#2f4a3a'),
    ...dots(26, 3, 232, 296, '#a8a29a', 12),
  ],
  adventure: (u) => [
    ...sky(u, '#f6a96b', '#ffe3c4'), sun(320, 120, 46, '#fff1d6'),
    hill('M0 175 L120 95 L210 160 L330 70 L450 160 L540 105 L640 165 V300 H0Z', '#6b5d7a', 0.85),
    hill('M0 215 Q180 175 360 210 T640 200 V300 H0Z', '#4d6b4f'),
    svg('path', { d: 'M60 300 C200 250 380 260 420 225 S560 205 640 210', stroke: '#e9d8b8', 'stroke-width': 10, fill: 'none', 'stroke-linecap': 'round' }),
    ...pines([480, 515, 600], 215, 42, '#2f4a3a'),
  ],
  rock: (u) => [
    ...sky(u, '#a9c4dc', '#eef4f9'),
    hill('M0 150 L80 120 L150 140 L240 80 L330 140 L420 100 L520 140 L640 110 V300 H0Z', '#8a8f98'),
    svg('path', { d: 'M0 300 L60 230 L150 250 L210 205 L300 240 L380 200 L470 235 L560 215 L640 240 V300Z', fill: '#6e737c' }),
    svg('path', { d: 'M150 250 L210 205 L240 228 M380 200 L420 218', stroke: '#b9bec6', 'stroke-width': 3, fill: 'none' }),
    ...dots(18, 11, 250, 298, '#9aa0a9', 14),
  ],
  mud: (u) => [
    ...sky(u, '#8fa3a8', '#cfd8d6'),
    hill('M0 175 Q160 150 320 175 T640 165 V300 H0Z', '#5f7d4f'),
    svg('path', { d: 'M0 230 Q180 205 320 228 T640 222 V300 H0Z', fill: '#5a4331' }),
    ...[[120, 262, 60], [330, 250, 80], [520, 272, 55]].map(([cx, cy, rx]) =>
      svg('ellipse', { cx, cy, rx, ry: 9, fill: '#7d6a58', opacity: 0.8 })),
    ...[[120, 260], [330, 248], [520, 270]].map(([cx, cy]) =>
      svg('ellipse', { cx: cx - 10, cy: cy - 2, rx: 18, ry: 2.5, fill: '#c9d6d6', opacity: 0.6 })),
    ...pines([30, 70, 590], 180, 44, '#34503a'),
  ],
  descent: (u) => [
    ...sky(u, '#7fb2e5', '#e2efff'), sun(560, 60, 28),
    hill('M0 300 L0 110 Q200 140 380 210 T640 270 V300Z', '#6f8f5e'),
    svg('path', { d: 'M40 125 C160 150 210 175 260 200 S420 250 600 285', stroke: '#c8b08a', 'stroke-width': 12, fill: 'none', 'stroke-linecap': 'round' }),
    ...dots(22, 5, 150, 295, '#8a8f98', 7),
    ...pines([420, 470], 205, 46, '#2f4a3a'),
  ],
  mountain: (u) => [
    ...sky(u, '#6fa8dc', '#dcecff'),
    svg('path', { d: 'M120 230 L270 60 L420 230Z', fill: '#7d8794' }),
    svg('path', { d: 'M230 106 L270 60 L310 106 L290 98 L270 112 L250 98Z', fill: '#ffffff' }),
    svg('path', { d: 'M330 230 L470 95 L610 230Z', fill: '#69737f' }),
    svg('path', { d: 'M440 124 L470 95 L500 124 L480 118Z', fill: '#f4f7fb' }),
    hill('M0 225 Q200 195 400 225 T640 215 V300 H0Z', '#4f7a52'),
    svg('path', { d: 'M100 300 C220 270 300 262 360 240', stroke: '#d9c7a4', 'stroke-width': 8, fill: 'none', 'stroke-linecap': 'round' }),
    ...pines([40, 80, 560, 600], 232, 40, '#2f4a3a'),
  ],
  running: (u) => [
    ...sky(u, '#ffc9a8', '#fff0e6'), sun(500, 90, 38, '#ffe7c2'),
    hill('M0 190 Q200 160 400 185 T640 175 V300 H0Z', '#a9cfa1'),
    svg('path', { d: 'M0 300 C150 250 300 235 640 230 V300Z', fill: '#c97b4f' }),
    svg('path', { d: 'M0 300 C150 258 300 243 640 238', stroke: '#fff', 'stroke-width': 2, fill: 'none', opacity: 0.8 }),
    svg('path', { d: 'M0 300 C150 270 300 258 640 254', stroke: '#fff', 'stroke-width': 2, fill: 'none', opacity: 0.8 }),
  ],
  fitness: (u) => [
    ...sky(u, '#e9edf3', '#f8f9fb'),
    svg('rect', { y: 210, width: W, height: 90, fill: '#c9a77a' }),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => svg('rect', { x: i * 80, y: 210, width: 2, height: 90, fill: '#b18f63' })),
    svg('rect', { x: 60, y: 60, width: 150, height: 100, rx: 6, fill: '#cfe0ef' }),
    svg('rect', { x: 430, y: 60, width: 150, height: 100, rx: 6, fill: '#cfe0ef' }),
    svg('rect', { x: 250, y: 150, width: 140, height: 8, rx: 4, fill: '#3d4650' }),
    svg('rect', { x: 238, y: 132, width: 18, height: 44, rx: 4, fill: '#2b3138' }),
    svg('rect', { x: 384, y: 132, width: 18, height: 44, rx: 4, fill: '#2b3138' }),
    svg('ellipse', { cx: 320, cy: 250, rx: 120, ry: 10, fill: '#a8865b', opacity: 0.5 }),
  ],
  daily: (u) => [
    ...sky(u, '#bfe0ff', '#f1f8ff'), sun(90, 70, 30),
    ...[[40, 110, 120], [180, 80, 150], [350, 120, 110], [480, 95, 140]].map(([x, h, w]) =>
      svg('rect', { x, y: 220 - h, width: w, height: h, fill: '#c3cbd6' })),
    ...[[60, 130], [210, 160], [380, 120], [510, 140]].map(([x, y]) =>
      svg('rect', { x, y, width: 18, height: 22, fill: '#eef3f9' })),
    svg('rect', { y: 220, width: W, height: 80, fill: '#9aa3ae' }),
    svg('rect', { y: 255, width: W, height: 45, fill: '#7f8893' }),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => svg('rect', { x: 20 + i * 95, y: 275, width: 50, height: 5, fill: '#f2f2f2' })),
  ],
};

/**
 * Supplied photos (scene kind → file). A kind listed here is shown as a
 * photo; every other kind keeps its drawing.
 * TERRA·FLUX 46: rock, mud, descent, mountain. Socks RS 100: running, fitness, daily.
 * Gravel GRVL AF: asphalt, gravel, rough, adventure.
 */
export const SCENE_PHOTOS = {
  rock: 'data/images/terrain-rocky.png',
  mud: 'data/images/terrain-muddy.jpg',
  descent: 'data/images/terrain-descents.jpg',
  mountain: 'data/images/terrain-mountain.jpg',
  running: 'data/images/socks-course.jpg',
  fitness: 'data/images/socks-fitness.jpg',
  daily: 'data/images/socks-everyday.jpg',
  asphalt: 'data/images/bike-route.jpg',
  gravel: 'data/images/bike-gravel.jpg',
  rough: 'data/images/bike-rough.jpg',
  adventure: 'data/images/bike-adventure.jpg',
};

/** Framing per photo (object-position), so socks and shoes stay in view. */
export const SCENE_PHOTO_POSITION = {
  running: 'center 45%',
  fitness: '30% 70%',
  daily: '55% 50%',
  asphalt: '78% 55%',
  gravel: '45% 70%',
  rough: '60% 40%',
  adventure: '55% 55%',
};

let n = 0;
/** @returns {SVGElement} decorative scene for a terrain kind (unknown → gravel) */
export function terrainScene(kind) {
  const draw = SCENES[kind] || SCENES.gravel;
  return svg('svg', {
    viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid slice',
    class: 'terrain-scene', 'aria-hidden': 'true', focusable: 'false',
  }, ...draw(`tsky-${++n}`));
}

export const SCENE_KINDS = Object.keys(SCENES);
