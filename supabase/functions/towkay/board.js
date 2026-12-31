// The board, shared by the server and the page (build.sh copies it). Amounts are Singapore dollars.
export const START = 2000, PAYDAY = 200, TOLL = 50, JAM = 8, MAX = 6, TOP = 4;
export const GROUPS = [['North', '#c0563b', 60], ['North-East', '#8a4fa3', 80], ['East', '#1c8a5a', 110], ['Central', '#d98a00', 140], ['City fringe', '#d6336c', 180], ['Prime', '#1f6fd1', 220]]; // name, colour, cost of a block
const at = (name, g, price) => ({ t: 'place', name, g, price }), line = name => ({ t: 'mrt', name, price: 200 }), works = name => ({ t: 'works', name, price: 150 }), card = { t: 'card', name: 'Kopitiam talk' };
export const BOARD = [
  { t: 'payday', name: 'Payday' }, at('Woodlands', 0, 80), at('Sembawang', 0, 80), card, at('Yishun', 0, 100), line('North South Line'), at('Punggol', 1, 120), at('Sengkang', 1, 120),
  { t: 'jam', name: 'Causeway jam' }, at('Hougang', 1, 140), works('Water plant'), at('Tampines', 2, 180), at('Bedok', 2, 180), line('East West Line'), at('Pasir Ris', 2, 200), card,
  { t: 'rest', name: 'Void deck' }, at('Toa Payoh', 3, 230), at('Queenstown', 3, 230), card, at('Bishan', 3, 250), line('North East Line'), at('Tiong Bahru', 4, 280), at('Katong', 4, 280),
  { t: 'weekend', name: 'Long weekend' }, at('Holland Village', 4, 300), works('Power station'), at('Sentosa', 5, 360), line('Circle Line'), { t: 'coe', name: 'COE renewal', pay: 200 }, at('Orchard', 5, 400), at('Marina Bay', 5, 450)];
const nice = n => Math.max(5, Math.round(n / 5) * 5);
// Rent of a place with nothing built, then with one to three blocks, then with a condo. A full set doubles the first.
export const RENT = p => [.1, .5, 1.3, 2.4, 3.4].map(x => nice(p * x));
export const MRT = [30, 60, 120, 240], WORKS = [5, 12];
export const SETS = GROUPS.map((_, g) => BOARD.flatMap((s, i) => s.g === g ? [i] : []));
export const half = i => BOARD[i].price / 2, redeem = i => Math.ceil(BOARD[i].price * .55 / 5) * 5, block = i => GROUPS[BOARD[i].g][2];
// How long the page takes to show something that happened, in milliseconds. The server's clock waits for it.
export const SHOW = e => e.t === 'roll' ? 1100 : e.t === 'move' ? 250 + 170 * e.steps : e.t === 'card' ? 3200 : e.t === 'sold' ? 2600 : 700;
