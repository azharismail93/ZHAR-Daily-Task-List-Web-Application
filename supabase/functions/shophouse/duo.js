// Two players in one city. Each has a company of their own and runs their own days; the room keeps what they share:
// the rivals, the weather and the news of each day, the rivals that were bought, and money sent from one to the other.
import { mend, newGame, no, replay, wealth } from './game.js';

export const PACES = [[1, 'Side by side', 'Nobody gets more than one day ahead'], [7, 'At our own pace', 'Up to a week ahead of each other']], KEPT = 60;
const copy = x => JSON.parse(JSON.stringify(x)), kept = (l, used) => l.map(r => ({ ...r, shops: r.shops.filter(x => !used.has(x.unit)) }));

// What one player may know about the other. Never the save code
export const card = (s, idle = 0) => ({ mate: { name: s.name, day: s.day, worth: wealth(s), profit: s.last ? s.last.profit : null, over: s.over, away: idle > 86400, home: s.me.home, kids: (s.me.love ? s.me.love.kids : []).length }, shops: s.shops.map(x => ({ unit: x.unit, type: x.type, name: x.name, rep: x.rep, aware: x.aware, look: x.look, price: 1, war: 0 })) });
// Puts the other player's shops on the map and takes out the rivals that are gone
export function meet(s, c, gone = []) {
  s.gone = [...new Set([...(s.gone || []), ...gone])]; const used = new Set(c ? c.shops.map(x => x.unit) : []), l = kept(s.rivals.filter(r => !r.human && !s.gone.includes(r.name)), used);
  s.rivals = c ? [...l, { name: c.mate.name, human: 1, worth: c.mate.worth, shops: c.shops }] : l; s.mate = c ? c.mate : null; return s;
}
// How many days you must wait for the other player: 0 means go ahead
export const waiting = s => !s.duo ? false : !s.mate ? s.day - 1 >= s.duo.ahead : !s.mate.over && !s.mate.away && s.day - s.mate.day >= s.duo.ahead;

export function makeRoom(name, ahead, code) {
  const s = newGame(name); s.duo = { code, seat: 1, ahead: ahead === 7 ? 7 : 1 };
  return { s, room: { world: { 1: { rivals: copy(s.rivals), news: [], sky: s.sky, notes: [] } }, gone: [], mail: {} } };
}
export function joinRoom(name, room, host, code) {
  const s = newGame(name, Math.random, host.start), w = room.world[1]; if (s.name.toLowerCase() === host.name.toLowerCase()) no('Please choose a different name from the other player’s.');
  s.duo = { code, seat: 2, ahead: host.duo.ahead }; if (w) { s.rivals = copy(w.rivals); s.sky = w.sky; } return meet(s, card(host), room.gone);
}
// One player's moves, and perhaps their day. Changes the room, which the server saves together with the company
export function playDuo(s, moves, run, room, other, idle) {
  mend(s); meet(s, other && card(other, idle), room.gone); const seat = s.duo.seat, got = room.mail[seat] || 0; if (got) { s.cash += got; delete room.mail[seat]; }
  const wait = run && waiting(s), out = replay(s, moves, run && !wait, Math.random, room.world); s = out.s;
  if (s.sent) { room.mail[3 - seat] = (room.mail[3 - seat] || 0) + s.sent; delete s.sent; }
  room.gone = [...new Set([...room.gone, ...(s.gone || [])])]; const days = Object.keys(room.world).map(Number).sort((a, b) => b - a); // days that both have passed are no longer needed
  if (other) for (const [k, d] of days.entries()) if (k >= KEPT || d < Math.min(s.day, other.day)) delete room.world[d];
  return { s, error: out.error, wait: wait || undefined, got: got || undefined };
}
