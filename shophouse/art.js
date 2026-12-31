// The pictures: shophouses, people and the places you live. All drawn here as SVG.
const NS = 'http://www.w3.org/2000/svg';
export function S(tag, at = {}, ...kids) { const e = document.createElementNS(NS, tag); for (const k in at) if (at[k] != null) e.setAttribute(k, at[k]); e.append(...kids.flat().filter(k => k != null && k !== false)); return e; }
const P = (d, fill, more = {}) => S('path', { d, fill, ...more }), R = (x, y, width, height, fill, rx, more = {}) => S('rect', { x, y, width, height, fill, rx, ...more }), C = (cx, cy, r, fill, more = {}) => S('circle', { cx, cy, r, fill, ...more });
const INK = '#3a1730', line = (d, w = 3, c = INK) => P(d, 'none', { stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
// One small drawing for each kind of business, in a 40 by 40 box
const GOODS = {
  kopi: () => [P('M8 15h20v9a9 9 0 0 1-9 9h-2a9 9 0 0 1-9-9z', '#fff'), P('M10 17h16v4H10z', '#7a4a28'), line('M28 18h3a4 4 0 0 1 0 8h-3M14 6c-2 3 2 4 0 6M21 6c-2 3 2 4 0 6', 2.4)],
  tea: () => [line('M22 3l-2 9', 3, '#c2353f'), P('M10 12h20l-3 24H13z', '#e8c39a'), P('M9 9h22v5H9z', '#fff'), ...[[16, 31], [21, 32], [25, 30], [18, 27], [23, 26]].map(p => C(p[0], p[1], 1.9, INK))],
  bake: () => [P('M5 24c0-10 8-14 15-14s15 4 15 14c0 5-3 7-15 7S5 29 5 24z', '#e8a64a'), line('M13 15l3 6M20 13l2 7M27 15l1 6', 2.4, '#a9661f')],
  rice: () => [C(20, 23, 15, '#fff'), P('M9 23a9 7 0 0 1 14-5l-2 12a10 9 0 0 1-12-7z', '#f4ead2'), P('M22 17c6-1 9 3 8 8s-6 5-8 3z', '#d98a4a'), P('M13 12l4 3-5 2z', '#3f9a56')],
  mart: () => [P('M6 13h28l-3 21H9z', '#f5b324'), line('M12 13c0-9 16-9 16 0', 3), R(13, 20, 6, 9, '#fff', 1), R(22, 18, 6, 11, '#c2353f', 1)],
  flower: () => [line('M20 24v12M20 32c-4 0-6-2-7-5', 3, '#2f7f4f'), ...[[20, 9], [27, 14], [24, 22], [16, 22], [13, 14]].map(p => C(p[0], p[1], 5.4, '#f07ba4')), C(20, 16, 4.4, '#f5b324')],
  phone: () => [R(11, 4, 18, 32, INK, 4), R(13.5, 8, 13, 22, '#8fd3e8', 1.5), C(20, 33, 1.4, '#fff')],
  dress: () => [P('M14 5l3 4h6l3-4 2 9-3 4 6 17H9l6-17-3-4z', '#1c8a7a'), line('M15 18h10', 2.4, '#fff')],
  hair: () => [line('M10 7l15 20M30 7L15 27', 3.4, '#8a93a8'), C(12, 31, 4.4, 'none', { stroke: '#c2353f', 'stroke-width': 3 }), C(28, 31, 4.4, 'none', { stroke: '#c2353f', 'stroke-width': 3 })],
  wash: () => [R(7, 5, 26, 30, '#fff', 4), R(7, 5, 26, 7, '#b9d7e6', 4), C(20, 23, 9, '#3f8fb5'), P('M12 23c3-4 5 3 8 0s5 3 8 0a8 8 0 0 1-16 0z', '#d8eef7'), C(28, 8.5, 1.5, '#c2353f')],
  child: () => [R(5, 22, 13, 13, '#c2353f', 2), R(21, 22, 13, 13, '#12786a', 2), R(13, 7, 13, 13, '#f5b324', 2), C(19.5, 13.5, 3.2, '#fff'), P('M8.500 32l3-7 3 7z', '#fff'), R(24.500, 25.500, 6, 6, '#fff', 1)],
  dine: () => [C(20, 20, 12, '#fff'), C(20, 20, 7.5, '#f4ead2'), line('M5 7v8M5 15v19M2.500 7v6h5V7M35 7c-4 4-4 10 0 12v15', 2.4, '#8a93a8')],
  film: () => [P('M6 16h28v19H6z', INK), P('M5 9l27-5 1.500 7-27 5z', '#fff'), ...[0, 1, 2].map(k => P(`M${9 + k * 9} ${8.300 - k * 1.700}l4-.700 1 6-4 .800z`, INK)), P('M17 20l9 5.500-9 5.500z', '#f5b324')],
  gym: () => [line('M10 20h20', 4, '#8a93a8'), R(3, 14, 5, 12, INK, 2), R(8, 10, 5, 20, '#12786a', 2), R(27, 10, 5, 20, '#12786a', 2), R(32, 14, 5, 12, INK, 2)],
  toy: () => [C(12, 11, 5, '#b9793f'), C(28, 11, 5, '#b9793f'), C(20, 18, 11, '#cf8f50'), C(20, 22, 5, '#f4d9b8'), C(16, 16, 1.6, INK), C(24, 16, 1.6, INK), C(20, 20.500, 1.800, INK), P('M12 30l8 3 8-3v7l-8-3-8 3z', '#c2353f')],
  pet: () => [S('ellipse', { cx: 20, cy: 27, rx: 9, ry: 7.500, fill: '#7a5fc0' }), C(8, 19, 4, '#7a5fc0'), C(15.500, 11, 4.300, '#7a5fc0'), C(24.500, 11, 4.300, '#7a5fc0'), C(32, 19, 4, '#7a5fc0')],
  clinic: () => [R(6, 10, 28, 24, '#fff', 4), line('M14 10V6h12v4', 3, '#8a93a8'), R(17, 15, 6, 15, '#2d8f8b', 1), R(12.500, 19.500, 15, 6, '#2d8f8b', 1)],
  ice: () => [P('M12 20h16l-8 17z', '#e0a653'), line('M15 23l7 8M25 23l-7 8', 1.4, '#b9793f'), C(14.500, 15, 6.500, '#f7a8c4'), C(25.500, 15, 6.500, '#fff'), C(20, 9, 6.500, '#8fd3c0'), C(20, 2.500, 2, '#c2353f')],
  hotel: () => [line('M5 9v25M5 28h30v6', 3.4), R(7, 20, 28, 8, '#a83246', 3), R(8, 15, 9, 6, '#fff', 2.500), P('M27 4a7 7 0 1 0 6 10 6 6 0 0 1-6-10z', '#f5b324')],
  book: () => [R(6, 8, 7, 26, '#c2353f', 1.5), R(14, 12, 6, 22, '#f5b324', 1.5), R(21, 6, 8, 28, '#356b9a', 1.5), P('M30 13l5-1 3 21-5 1z', '#12786a')],
  optic: () => [C(12, 21, 7, '#d8eef7', { stroke: INK, 'stroke-width': 3 }), C(29, 21, 7, '#d8eef7', { stroke: INK, 'stroke-width': 3 }), line('M19 20c1-2 2-2 3 0M5 19l-2-5M36 19l2-5')],
  spa: () => [P('M20 9c6 6 6 15 0 21-6-6-6-15 0-21z', '#f07ba4'), P('M6 17c8 0 13 5 14 13C11 31 6 25 6 17z', '#d58fb0'), P('M34 17c-8 0-13 5-14 13 9 1 14-5 14-13z', '#d58fb0'), line('M8 35h24', 2.6, '#8fb7c9')],
  sing: () => [C(26, 12, 7.5, '#8a93a8'), P('M19 13l7 7-14 15-5-5z', INK), line('M22 6l10 11M20 11l8 8', 1.6, '#fff')],
  jewel: () => [C(20, 26, 9, 'none', { stroke: '#e0a92e', 'stroke-width': 4 }), P('M13 6h14l4 5-11 9L9 11z', '#8fd3e8'), line('M9 11h22M16 11l4 8 4-8', 1.4, '#fff')],
  sofa: () => [R(8, 11, 24, 14, '#d2752c', 4), R(4, 18, 7, 14, '#a0643a', 3), R(29, 18, 7, 14, '#a0643a', 3), R(10, 22, 20, 9, '#e59a5c', 2), line('M9 33v3M31 33v3')],
  court: () => [P('M5 20h30c0 9-6 14-15 14S5 29 5 20z', '#c2353f'), P('M8 20c2-6 22-6 24 0z', '#f4d9a0'), line('M23 16L35 4M19 16L30 3', 2.4, '#8a5a3a')],
  super: () => [P('M9 12h27l-4 15H13z', '#4f9143'), line('M3 7h5l5 20h19'), C(16, 33, 3, INK), C(29, 33, 3, INK)],
  car: () => [P('M3 27v-6l5-2 5-8h14l6 8 4 2v6z', '#c2353f'), P('M14 14h5v5h-8zM21 14h5l4 5h-9z', '#d8eef7'), C(11, 28, 4, INK), C(29, 28, 4, INK)],
  mall: () => [R(4, 15, 32, 20, '#fff', 2), R(4, 10, 32, 7, '#3f7f94', 2), R(16, 24, 8, 11, '#8fd3e8', 1), R(7, 21, 6, 6, '#f5b324', 1), R(27, 21, 6, 6, '#f07ba4', 1), line('M20 10V3h7', 2.4, '#c2353f')],
  tutor: () => [P('M4 10c6-3 12-2 16 1 4-3 10-4 16-1v21c-6-3-12-2-16 1-4-3-10-4-16-1z', '#fff'), line('M20 11v21M9 16c3-1 5-1 7 0M9 21c3-1 5-1 7 0M24 16c3-1 5-1 7 0M24 21c3-1 5-1 7 0', 2, '#3b8f4d')] };
export const goods = (key, size = 40) => S('svg', { viewBox: '0 0 40 40', width: size, height: size, 'aria-hidden': 'true' }, R(0, 0, 40, 40, '#f3dccb', 11), S('g', { transform: 'translate(4 4) scale(.8)' }, GOODS[key]()));
const WALLS = [['#f3b8a2', '#e08f76'], ['#a9d8cb', '#6fb5a4'], ['#f7d58a', '#e3b04f'], ['#b9cdee', '#8aa6d8'], ['#eab7cf', '#d288a9'], ['#c9dca4', '#9dbb6c']];
// A shophouse front. shop: { key, col, name, look, busy, closed }; without a shop it is an empty lot to let
export function house(n, shop, w = 132) {
  const [wall, trim] = shop ? WALLS[n % WALLS.length] : ['#ece0d8', '#cdbbb0'], kids = [];
  kids.push(P('M2 46L14 24h104l12 22z', shop ? '#b9563c' : '#bfa99c'), ...[20, 34, 48, 62, 76, 90, 104].map(x => line(`M${x + 4} 27l-3 17`, 1.6, '#00000026')), P('M44 24c0-14 10-10 22-20 12 10 22 6 22 20z', wall, { stroke: trim, 'stroke-width': 2.5 }), C(66, 16, 4, trim), R(6, 46, 120, 66, wall), R(6, 46, 120, 5, trim), R(6, 107, 120, 7, trim));
  for (const x of [15, 53, 91]) kids.push(P(`M${x} 98V68a13 12 0 0 1 26 0v30z`, '#fff8ee', { stroke: trim, 'stroke-width': 2 }), R(x + 3, 68, 9.300, 30, shop ? '#2f7a72' : '#b6a69c', 1, { class: 'pane' }), R(x + 13.700, 68, 9.300, 30, shop ? '#2f7a72' : '#b6a69c', 1, { class: 'pane' }), ...[74, 80, 86, 92].map(y => line(`M${x + 4.500} ${y}h6.500M${x + 15.200} ${y}h6.500`, 1.100, '#ffffff66')), R(x + 1, 98, 24, 5, trim));
  if (shop && shop.look > 1) kids.push(...[28, 66, 104].flatMap(x => [C(x - 6, 97, 4, '#3f9a56'), C(x + 6, 97, 4, '#3f9a56'), C(x, 96, 4, '#f07ba4')]));
  kids.push(R(6, 114, 120, 96, '#4a2a3c'), R(14, 142, 104, 62, shop && !shop.closed ? '#ffe7b8' : '#6d5563', 2, { class: 'glow' }));
  if (shop) { const g = S('g', { transform: 'translate(20 148) scale(1.05)' }, GOODS[shop.key]()); kids.push(g, R(74, 146, 36, 58, '#7a4a3a', 2), R(78, 151, 28, 34, '#bfe0e6', 1), C(80, 192, 1.8, '#f5b324'), R(20, 190, 48, 14, trim, 2), ...[0, 1, 2, 3].map(k => P(`M${26 + k * 12} 192l5 5-5 5-5-5z`, '#fff8ee')));
    if (shop.closed) kids.push(R(14, 142, 104, 62, '#8a7280', 2), ...[150, 158, 166, 174, 182, 190, 198].map(y => line(`M16 ${y}h100`, 1.200, '#00000033')));
    kids.push(...[0, 1, 2, 3, 4, 5, 6, 7].map(k => P(`M${10 + k * 14} 136h14v10a7 6 0 0 1-14 0z`, k % 2 ? '#fff8ee' : shop.col))); const t = S('text', { x: 66, y: 130, 'text-anchor': 'middle', fill: '#fff', 'font-size': shop.big ? 18 : 13, 'font-weight': 700, 'font-family': 'Bricolage Grotesque, sans-serif' }, shop.name); if (shop.big) t.setAttribute('y', 131.5); if (shop.name.length > (shop.big ? 10 : 13)) { t.setAttribute('textLength', 108); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } kids.push(shop.big ? R(8, 113, 116, 25, shop.col, 2) : R(8, 116, 116, 20, shop.col, 2), t); }
  else kids.push(...[150, 158, 166, 174, 182, 190, 198].map(y => line(`M16 ${y}h100`, 1.200, '#00000033')), R(24, 116, 84, 20, '#fff8ee', 3), S('text', { x: 66, y: 130.500, 'text-anchor': 'middle', fill: INK, 'font-size': 13, 'font-weight': 700, 'font-family': 'Bricolage Grotesque, sans-serif' }, 'To let'));
  kids.push(R(4, 112, 9, 98, wall), R(119, 112, 9, 98, wall), R(3, 204, 11, 6, trim), R(118, 204, 11, 6, trim));
  return S('svg', { viewBox: '0 0 132 214', width: w, height: Math.round(w * 214 / 132), 'aria-hidden': 'true' }, kids);
}
// A soft cloud. `dark` runs from 0 for a fair day to 2 for a storm
export function cloud(k, dark) { const [top, low] = [['#ffffff', '#e4f0f4'], ['#f1f4f6', '#ccd6dd'], ['#c3ccd6', '#94a1b0']][dark], shapes = [[[40, 34, 22], [66, 26, 27], [94, 34, 20], [20, 42, 14], [112, 43, 13]], [[34, 32, 20], [58, 27, 23], [82, 24, 25], [106, 35, 18], [16, 42, 12]]][k % 2]; return S('svg', { viewBox: '0 0 128 60', width: 128, height: 60, 'aria-hidden': 'true' }, shapes.map(c => C(c[0], c[1] + 3, c[2], low)), R(8, 38, 112, 19, low, 9), shapes.map(c => C(c[0] - 1, c[1] - 1, c[2] - 3, top)), R(12, 36, 102, 13, top, 6)); }
export function person(k, wet) { const skin = ['#e9b48c', '#b97a4f', '#f1c9a5', '#8d5a3a'][k % 4], top = ['#c2353f', '#12786a', '#f5b324', '#475a9c', '#d65a86', '#fff'][k % 6]; return S('svg', { viewBox: wet ? '-7 -14 34 54' : '0 0 20 40', width: wet ? 34 : 20, height: wet ? 54 : 40, 'aria-hidden': 'true' }, wet && [line('M10-8v20', 1.6), P('M-6-1C-5-14 25-14 26-1q-4-4-8 0-4-4-8 0-4-4-8 0-4-4-8 0z', ['#f5b324', '#c2353f', '#12786a', '#475a9c', '#d65a86'][k % 5])], S('g', { class: 'legs' }, R(6, 26, 3.500, 12, INK, 1.500), R(10.500, 26, 3.500, 12, INK, 1.500)), R(4, 13, 12, 16, top, 5), C(10, 7.500, 5, skin), P('M4.800 7a5.300 5.300 0 0 1 10.400 0z', INK)); }
// Where you live, from a rented room to a villa, with you at the front
export function home(level, mood, family = {}) {
  const kids = [R(0, 0, 320, 170, mood > 55 ? '#bfe3ea' : mood > 30 ? '#d9d9e2' : '#b7b3c6', 0), C(268, 38, 17, mood > 55 ? '#f5b324' : '#ffffff99'), P('M0 128c60-22 120-14 180-8s100-6 140-10v60H0z', '#a5cf95')];
  const win = (x, y, w = 9, h = 9, c = '#fff8ee') => R(x, y, w, h, c, 1);
  if (level === 0) kids.push(R(60, 34, 120, 108, '#d9b8a5'), R(54, 28, 132, 8, '#8f6a58'), ...[0, 1, 2].flatMap(r => [0, 1, 2, 3].map(c => win(72 + c * 27, 48 + r * 28, 14, 14, r === 1 && c === 2 ? '#ffd873' : '#fff8ee'))), R(110, 124, 18, 18, '#5b3646'));
  if (level === 1) kids.push(R(40, 14, 170, 128, '#fdf6ee'), ...[0, 1, 2, 3, 4, 5].flatMap(r => [R(40, 28 + r * 18, 170, 5, ['#e0745a', '#f5b324', '#12786a'][r % 3]), ...[0, 1, 2, 3, 4, 5, 6, 7].map(c => win(47 + c * 20.500, 17 + r * 18, 11, 9, r === 3 && c === 5 ? '#ffd873' : '#8fb7c9'))]), R(40, 126, 170, 16, '#cbb8ae'), ...[56, 90, 124, 158, 190].map(x => R(x, 126, 6, 16, '#fdf6ee')), S('text', { x: 125, y: 122, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: INK }, '308'));
  if (level === 2) kids.push(R(70, 6, 46, 136, '#eef4f5'), R(124, 24, 52, 118, '#dbe8ea'), ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(r => [R(74, 12 + r * 16, 38, 9, r === 4 ? '#ffd873' : '#7fb3c6', 1), r && R(128, 14 + r * 16, 44, 9, '#7fb3c6', 1)]), S('ellipse', { cx: 218, cy: 140, rx: 32, ry: 7, fill: '#5cc4d6' }));
  if (level === 3) kids.push(P('M52 70l66-34 66 34z', '#b9563c'), R(62, 68, 112, 74, '#fff3e2'), win(76, 80, 22, 20, '#8fb7c9'), win(138, 80, 22, 20, '#ffd873'), R(108, 104, 22, 38, '#7a4a3a', 2), R(184, 104, 46, 38, '#eadccf'), P('M180 104l27-14 27 14z', '#b9563c'));
  if (level === 4) kids.push(R(40, 62, 170, 80, '#fffaf3'), R(34, 54, 182, 10, '#3a1730'), R(90, 24, 90, 32, '#f3e6d8'), R(84, 18, 102, 8, '#3a1730'), ...[52, 88, 124, 160].map(x => R(x, 76, 28, 50, '#8fd3e8', 1)), S('ellipse', { cx: 250, cy: 146, rx: 50, ry: 9, fill: '#5cc4d6' }));
  if (level > 2) kids.push(line('M286 142c2-22-2-36 4-52', 5, '#8a5a3a'), ...[-1, 1].flatMap(d => [P(`M290 90q${d * 22}-14 ${d * 30} 8q${d * -14}-8 ${d * -30}-8z`, '#3f9a56'), P(`M290 90q${d * 12}-24 ${d * 26}-20q${d * -14} 6 ${d * -26} 20z`, '#4fb06a')]));
  const y = 88, smile = mood > 60 ? 'M239 111c4 6 12 6 16 0' : mood > 35 ? 'M240 113h14' : 'M239 116c4-6 12-6 16 0';
  kids.push(R(226, y + 34, 42, 60, '#12786a', 16), C(247, y + 17, 19, '#e0a377'), P('M227 104a20 20 0 0 1 40-2c-10-1-16-6-20-9-5 6-12 10-20 11z', INK), C(240, y + 18, 2, INK), C(254, y + 18, 2, INK), line(smile, 2.400));
  if (mood <= 30) kids.push(P('M270 92c5 6 5 10 0 11s-5-5 0-11z', '#8fd3e8'));
  const body = (x, foot, size, coat, skin, hair, long) => S('g', { transform: `translate(${x} ${foot}) scale(${size})` }, long && P('M-19-58c0-26 38-26 38 0v24h-38z', hair), R(-20, -36, 40, 50, coat, 16), C(0, -52, 18, skin), P('M-19-54c0-26 38-26 38 0-10-1-14-5-18-9-5 6-12 9-20 9z', hair), C(-6, -50, 2, INK), C(6, -50, 2, INK), line('M-6-44c3 4 9 4 12 0', 2.2));
  if (family.who) kids.push(body(203, 158, 1, family.who === 'her' ? '#c2353f' : '#356b9a', '#d69a6c', '#4a2a20', family.who === 'her'));
  (family.kids || []).forEach((a, k) => kids.push(body(164 - k * 34, 163, [.42, .5, .66, .9][a], ['#f5b324', '#f07ba4', '#7a5fc0', '#4f9143'][k % 4], '#dfa274', '#3a2018', k % 2 === 1)));
  return S('svg', { viewBox: '0 0 320 170', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMax slice' }, kids);
}
const ICON = { street: 'M3 21V9l9-6 9 6v12M3 21h18M9 21v-7h6v7', city: 'M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', life: 'M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20z', firm: 'M4 8h16v12H4zM9 8V4h6v4M4 13h16', ranks: 'M5 20v-7h4v7M10 20V5h4v15M15 20v-10h4v10M3 20h18', back: 'M15 5l-7 7 7 7' };
export const icon = k => S('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, S('path', { d: ICON[k] }));
