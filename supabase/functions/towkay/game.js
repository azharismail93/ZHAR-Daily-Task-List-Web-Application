// The rules of Towkay. Plain functions on a plain object, so that they can be tested without a server.
import { BOARD, block, GROUPS, half, JAM, MAX, MRT, PAYDAY, redeem, RENT, SETS, SHOW, START, TOLL, TOP, WORKS } from './board.js';
import { CARDS } from './cards.js';

const TIME = { roll: 45000, buy: 40000, act: 60000, debt: 90000, auction: 25000, trade: 45000 }, THINK = 1300;
const BOTS = ['Uncle Lim', 'Aunty Rose', 'Ah Boon', 'Kak Siti', 'Ravi'];
export class Oops extends Error {}
const no = t => { throw new Oops(t); };
const S = n => 'S$' + n.toLocaleString('en-SG');
const auto = p => p.bot || p.away;
const live = g => g.players.filter(p => !p.out);
const mineOf = (g, s) => Object.keys(g.own).map(Number).filter(i => g.own[i].o === s);
const fullSet = (g, s, k) => SETS[k].every(i => g.own[i] && g.own[i].o === s);
const say = (g, t) => { g.log.push(t); g.log = g.log.slice(-30); };
const show = (g, e) => g.ev.push(e);
const to = (g, phase) => { g.phase = phase; g.fresh = true; };

export const newGame = () => ({ phase: 'lobby', players: [], own: {}, turn: 0, lead: 0, round: 1, limit: 20, n: 0, ev: [], log: [], deck: [], asked: {} });
const seatOf = (name, token, bot) => ({ name, token, bot: !!bot, cash: START, pos: 0, jam: 0, pass: 0, miss: 0, away: false, out: false });
export function addPlayer(g, name, token) {
  name = String(name || '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  if (!name) no('Please enter your name.');
  if (g.phase !== 'lobby') no('That game has already started. Ask for a new room when it ends.');
  if (g.players.length >= MAX) no('This room is full. ' + MAX + ' people can play.');
  if (g.players.some(p => p.name.toLowerCase() === name.toLowerCase())) no('Someone here already has that name. Try another.');
  g.players.push(seatOf(name, token)); return g.players.length - 1;
}

export const rentOf = (g, i, dice = 7) => { const s = BOARD[i], o = g.own[i]; if (!o || o.m) return 0; const same = t => mineOf(g, o.o).filter(j => BOARD[j].t === t && !g.own[j].m).length;
  if (s.t === 'mrt') return MRT[same('mrt') - 1]; if (s.t === 'works') return WORKS[same('works') - 1] * dice; return RENT(s.price)[o.l] * (!o.l && fullSet(g, o.o, s.g) ? 2 : 1); };
export const worth = (g, s) => g.players[s].cash + mineOf(g, s).reduce((n, i) => n + (g.own[i].m ? half(i) : BOARD[i].price) + (g.own[i].l || 0) * (BOARD[i].t === 'place' ? block(i) : 0), 0);
const canRaise = (g, s) => g.players[s].cash + mineOf(g, s).reduce((n, i) => n + (g.own[i].m ? 0 : half(i)) + (g.own[i].l ? g.own[i].l * block(i) / 2 : 0), 0);

/* money */
const owed = (g, s, d) => d.each ? d.amt * (live(g).length - 1) : d.amt;
function hand(g, s, d) { const p = g.players[s]; p.cash -= owed(g, s, d); if (d.each) for (const q of live(g)) { if (q !== p) q.cash += d.amt; } else if (d.to != null) g.players[d.to].cash += d.amt; }
function charge(g, s, d) { // pay now, or go and find the money, or go bust
  if (g.players[s].cash >= owed(g, s, d)) { hand(g, s, d); return to(g, 'act'); }
  if (canRaise(g, s) < owed(g, s, d)) return bust(g, s, d.to);
  g.debt = d; to(g, 'debt'); say(g, `${g.players[s].name} has to raise ${S(owed(g, s, d))}`);
}
const settle = (g, s) => { if (g.phase === 'debt' && g.players[s].cash >= owed(g, s, g.debt)) { hand(g, s, g.debt); g.debt = null; to(g, 'act'); } };
function bust(g, s, creditor = null, why = 'is out of money') {
  const p = g.players[s]; for (const i of mineOf(g, s)) { const o = g.own[i]; if (o.l) { p.cash += o.l * block(i) / 2; o.l = 0; } if (creditor == null) delete g.own[i]; else o.o = creditor; }
  if (creditor != null) g.players[creditor].cash += Math.max(0, p.cash); p.cash = 0; p.out = true; p.jam = 0; g.debt = null; say(g, `${p.name} ${why}`); show(g, { t: 'out', who: s });
  if (live(g).length < 2) return finish(g); if (g.turn === s) next(g);
}
function finish(g) { g.phase = 'over'; g.debt = g.trade = g.auction = null; const l = live(g), best = Math.max(...l.map(p => worth(g, g.players.indexOf(p)))), w = l.filter(p => worth(g, g.players.indexOf(p)) === best).map(p => p.name); g.winner = w.join(' and '); say(g, g.winner + (w.length > 1 ? ' win' : ' wins')); }
function next(g) {
  const n = g.players.length; for (let k = 1; k <= n; k++) { const i = (g.turn + k) % n; if (i === g.lead && ++g.round > g.limit) { g.round = g.limit; return finish(g); } if (!g.players[i].out) { g.turn = i; break; } }
  g.dbl = 0; g.again = false; g.deals = 0; g.dice = null; to(g, 'roll');
}

/* moving */
const jam = (g, s) => { const p = g.players[s]; show(g, { t: 'jam', who: s, from: p.pos }); p.pos = JAM; p.jam = 1; g.again = false; say(g, `${p.name} is stuck in the Causeway jam`); to(g, 'act'); };
function walk(g, s, steps, rnd, back) {
  const p = g.players[s], from = p.pos, goal = (from + (back ? 32 - steps : steps)) % 32; p.pos = goal; show(g, { t: 'move', who: s, from, to: goal, steps, back: !!back });
  if (!back && goal < from) { p.cash += PAYDAY; say(g, `${p.name} collects ${S(PAYDAY)} on Payday`); } land(g, s, rnd);
}
function land(g, s, rnd) {
  const p = g.players[s], i = p.pos, q = BOARD[i], o = g.own[i];
  if (q.price) { if (!o) { say(g, `${p.name} lands on ${q.name}`); g.buy = i; return to(g, 'buy'); }
    if (o.o === s || o.m) { say(g, `${p.name} visits ${q.name}`); return to(g, 'act'); }
    const amt = rentOf(g, i, g.dice[0] + g.dice[1]); say(g, `${p.name} pays ${g.players[o.o].name} ${S(amt)} for ${q.name}`); show(g, { t: 'pay', who: s, to: o.o, amt }); return charge(g, s, { amt, to: o.o }); }
  if (q.t === 'coe') { say(g, `${p.name} pays ${S(q.pay)} for COE renewal`); show(g, { t: 'pay', who: s, amt: q.pay }); return charge(g, s, { amt: q.pay }); }
  if (q.t === 'weekend') return jam(g, s);
  if (q.t !== 'card') { say(g, `${p.name} stops at ${q.name}`); return to(g, 'act'); }
  if (!g.deck.length) { g.deck = CARDS.map((_, k) => k); for (let a = g.deck.length - 1; a; a--) { const b = Math.floor(rnd() * (a + 1)); [g.deck[a], g.deck[b]] = [g.deck[b], g.deck[a]]; } }
  const [text, c] = CARDS[g.deck.pop()]; show(g, { t: 'card', who: s, text }); say(g, `${p.name}: ${text}`);
  if (c.get) { p.cash += c.get; return to(g, 'act'); } if (c.pay) return charge(g, s, { amt: c.pay }); if (c.pass) { p.pass++; return to(g, 'act'); } if (c.jam) return jam(g, s);
  if (c.block) return charge(g, s, { amt: c.block * mineOf(g, s).reduce((n, j) => n + g.own[j].l, 0) });
  if (c.each > 0) { for (const x of live(g)) if (x !== p) { const a = Math.min(x.cash, c.each); x.cash -= a; p.cash += a; } return to(g, 'act'); } if (c.each) return charge(g, s, { amt: -c.each, each: true });
  if (c.back) return walk(g, s, c.back, rnd, true); let goal = c.go; if (c.next) for (goal = (i + 1) % 32; BOARD[goal].t !== c.next;) goal = (goal + 1) % 32; walk(g, s, (goal - i + 32) % 32, rnd);
}

/* bidding: one secret bid each */
const bidders = g => g.players.map((p, i) => i).filter(i => !g.players[i].out);
function openBids(g, rnd) { g.auction = { i: g.buy, bids: {}, order: [] }; g.buy = null; to(g, 'auction'); say(g, `Bidding opens for ${BOARD[g.auction.i].name}`); for (const s of bidders(g)) if (auto(g.players[s])) putBid(g, s, thinkBid(g, s, g.auction.i, rnd)); closeIfDone(g); }
const putBid = (g, s, n) => { g.auction.bids[s] = n; g.auction.order.push(s); };
const closeIfDone = g => { if (bidders(g).every(s => s in g.auction.bids)) closeBids(g); };
function closeBids(g) {
  const { i, bids, order } = g.auction; let who = null; for (const s of order) if (!g.players[s].out && bids[s] >= 10 && (who == null || bids[s] > bids[who])) who = s;
  if (who != null) { g.players[who].cash -= bids[who]; g.own[i] = { o: who, l: 0, m: false }; say(g, `${g.players[who].name} wins ${BOARD[i].name} for ${S(bids[who])}`); } else say(g, `Nobody wants ${BOARD[i].name}`);
  show(g, { t: 'sold', i, who, amt: who == null ? 0 : bids[who], bids: { ...bids } }); g.auction = null; to(g, 'act');
}

/* places you own */
const placeOk = { build: (g, s, i) => { const o = g.own[i], k = BOARD[i].g; return o && o.o === s && BOARD[i].t === 'place' && fullSet(g, s, k) && SETS[k].every(j => !g.own[j].m && g.own[j].l >= o.l) && o.l < TOP; },
  sell: (g, s, i) => { const o = g.own[i]; return o && o.o === s && o.l > 0 && SETS[BOARD[i].g].every(j => g.own[j].l <= o.l); },
  pawn: (g, s, i) => { const o = g.own[i]; return o && o.o === s && !o.m && (BOARD[i].t !== 'place' || SETS[BOARD[i].g].every(j => !g.own[j] || !g.own[j].l)); }, redeem: (g, s, i) => { const o = g.own[i]; return o && o.o === s && o.m; } };
function place(g, s, what, i) {
  const p = g.players[s], o = g.own[i], name = BOARD[i] && BOARD[i].name; if (!placeOk[what](g, s, i)) no({ build: 'You need the full set, and must build evenly.', sell: 'Sell evenly across the set.', pawn: 'Sell the blocks in this set first.', redeem: 'That place isn’t pawned.' }[what]);
  if (what === 'build') { if (p.cash < block(i)) no('You don’t have enough cash.'); p.cash -= block(i); o.l++; say(g, `${p.name} builds ${o.l === TOP ? 'a condo' : 'a block'} at ${name}`); }
  if (what === 'sell') { p.cash += block(i) / 2; o.l--; say(g, `${p.name} sells a block at ${name}`); }
  if (what === 'pawn') { p.cash += half(i); o.m = true; say(g, `${p.name} pawns ${name}`); }
  if (what === 'redeem') { if (p.cash < redeem(i)) no('You don’t have enough cash.'); p.cash -= redeem(i); o.m = false; say(g, `${p.name} redeems ${name}`); }
}

/* trades */
const list = l => Array.isArray(l) ? [...new Set(l.map(Number))].slice(0, 24) : [], cash = n => Number.isInteger(n) && n >= 0 ? n : no('Enter whole dollars.');
function tradeOk(g, t) { const free = (s, i) => g.own[i] && g.own[i].o === s && (BOARD[i].t !== 'place' || SETS[BOARD[i].g].every(j => !g.own[j] || !g.own[j].l)); return !g.players[t.to].out && !g.players[t.from].out && t.give.every(i => free(t.from, i)) && t.get.every(i => free(t.to, i)) && g.players[t.from].cash >= t.pay && g.players[t.to].cash >= t.ask; }
function offer(g, s, a) {
  if (g.deals >= 3) no('Three offers a turn is the limit.'); const t = { from: s, to: a.to | 0, give: list(a.give), get: list(a.get), pay: cash(a.pay || 0), ask: cash(a.ask || 0) };
  if (!g.players[t.to] || t.to === s || g.players[t.to].out) no('Choose who to trade with.'); if (t.pay && t.ask) no('Only one side can add cash.'); if (!(t.give.length || t.pay) || !(t.get.length || t.ask)) no('Both sides need to give something.'); if (!t.give.length && !t.get.length) no('Add at least one place.');
  if (!tradeOk(g, t)) no('That trade isn’t possible. Places in a set with blocks can’t be traded.');
  g.deals++; g.trade = { ...t, back: g.phase }; to(g, 'trade'); say(g, `${g.players[s].name} makes ${g.players[t.to].name} an offer`);
}
function answer(g, yes) {
  const t = g.trade; g.trade = null; to(g, t.back); if (!yes || !tradeOk(g, t)) { say(g, `${g.players[t.to].name} says no`); return show(g, { t: 'deal', ok: false, from: t.from, to: t.to }); }
  for (const i of t.give) g.own[i].o = t.to; for (const i of t.get) g.own[i].o = t.from; const a = g.players[t.from], b = g.players[t.to]; a.cash += t.ask - t.pay; b.cash += t.pay - t.ask; say(g, `${a.name} and ${b.name} make a deal`); show(g, { t: 'deal', ok: true, from: t.from, to: t.to });
}

/* the computer: plays for its own seats, and for people who stepped away */
const have = (g, s, k) => SETS[k].filter(i => g.own[i] && g.own[i].o === s).length;
const value = (g, s, i) => { const q = BOARD[i]; if (q.t !== 'place') return q.price * 1.1; const n = SETS[q.g].filter(j => j !== i && g.own[j] && g.own[j].o === s).length; return q.price * [1, 1.3, 2.2][n]; };
const thinkBid = (g, s, i, rnd) => { const n = Math.floor(Math.min(g.players[s].cash - 60, value(g, s, i) * (.6 + rnd() * .4)) / 10) * 10; return n >= 10 ? n : 0; };
const likes = (g, t) => { const gain = t.give.reduce((n, i) => n + value(g, t.to, i), 0) + t.pay, loss = t.get.reduce((n, i) => n + value(g, t.to, i) + (BOARD[i].t === 'place' && have(g, t.from, BOARD[i].g) === 2 ? BOARD[i].price * .7 : 0), 0) + t.ask; return gain >= loss && g.players[t.to].cash - t.ask >= 50; };
function raise(g, s) { while (g.phase === 'debt') { const l = mineOf(g, s), i = l.filter(j => placeOk.pawn(g, s, j)).sort((a, b) => value(g, s, a) - value(g, s, b))[0] ?? null; if (i != null) place(g, s, 'pawn', i); else { const j = l.filter(x => placeOk.sell(g, s, x)).sort((a, b) => block(a) - block(b))[0]; place(g, s, 'sell', j); } settle(g, s); } }
function think(g, s, rnd) {
  const p = g.players[s];
  if (g.phase === 'roll') { if (p.jam) { if (p.pass) return leaveJam(g, s, true); if (p.cash > 400 && Object.keys(g.own).length < 20) return leaveJam(g, s, false); } return roll(g, s, rnd); }
  if (g.phase === 'buy') { const c = BOARD[g.buy].price; return p.cash - c >= (value(g, s, g.buy) > c * 1.2 ? 20 : 120) ? buy(g, s) : openBids(g, rnd); }
  if (g.phase === 'debt') return raise(g, s);
  if (g.phase !== 'act') return;
  for (const i of mineOf(g, s).filter(j => g.own[j].m)) if (p.cash - redeem(i) > 500) place(g, s, 'redeem', i);
  for (let k = 0; k < 6; k++) { const i = mineOf(g, s).filter(j => placeOk.build(g, s, j) && p.cash - block(j) >= 220).sort((a, b) => BOARD[b].price - BOARD[a].price)[0]; if (i == null) break; place(g, s, 'build', i); }
  if (!g.deals) for (let k = 0; k < SETS.length; k++) if (have(g, s, k) === 2) { const i = SETS[k].find(j => !g.own[j] || g.own[j].o !== s), o = g.own[i], pay = Math.floor(Math.min(p.cash - 150, BOARD[i].price * (1.8 + rnd() * .5)) / 10) * 10, key = s + '.' + i;
    if (o && pay >= BOARD[i].price * 1.2 && !(g.round - (g.asked[key] ?? -9) < 4)) { const t = { to: o.o, give: [], get: [i], pay, ask: 0 }; if (tradeOk(g, { ...t, from: s })) { g.asked[key] = g.round; return offer(g, s, t); } } }
  return end(g, s, rnd);
}

/* moves */
const leaveJam = (g, s, pass) => { const p = g.players[s]; if (pass) p.pass--; else p.cash -= TOLL; p.jam = 0; say(g, `${p.name} ${pass ? 'takes the shortcut' : 'pays ' + S(TOLL)} and leaves the jam`); g.fresh = true; };
function roll(g, s, rnd) {
  const p = g.players[s], d = [1, 2].map(() => 1 + Math.floor(rnd() * 6)), dbl = d[0] === d[1]; g.dice = d; g.again = false; show(g, { t: 'roll', who: s, dice: d });
  if (p.jam) { if (!dbl && p.jam < 3) { p.jam++; say(g, `${p.name} is still in the jam`); return to(g, 'act'); } p.jam = 0; say(g, `The jam clears for ${p.name}`); }
  else if (dbl) { if (++g.dbl === 3) { say(g, `${p.name} rolls a third double`); return jam(g, s); } g.again = true; }
  walk(g, s, d[0] + d[1], rnd);
}
const buy = (g, s) => { const i = g.buy, c = BOARD[i].price; if (g.players[s].cash < c) no('You don’t have enough cash. Raise some, or let it go to bidding.'); g.players[s].cash -= c; g.own[i] = { o: s, l: 0, m: false }; g.buy = null; say(g, `${g.players[s].name} buys ${BOARD[i].name} for ${S(c)}`); show(g, { t: 'bought', who: s, i }); to(g, 'act'); };
const end = (g, s, rnd) => g.again && !g.players[s].out ? roll(g, s, rnd) : next(g);

export function act(g, s, a, now, rnd = Math.random) {
  const p = g.players[s]; if (!p || p.gone || p.bot) no('You are not in this room.'); g.fresh = false;
  if (a.do === 'tick') { if (!g.deadline || now < g.deadline) return false; g.ev = []; g.n++; tick(g, rnd); return clock(g, now); }
  const mine = (...ph) => { if (g.turn !== s) no('It’s not your turn yet.'); if (!ph.includes(g.phase)) no('You can’t do that just now.'); };
  g.ev = []; g.n++; if (a.do !== 'leave') { p.miss = 0; p.away = false; }
  switch (a.do) {
    case 'bot': { if (g.phase !== 'lobby' || g.players.length >= MAX) return; const name = BOTS.find(b => !g.players.some(q => q.name === b)); g.players.push(seatOf(name, null, true)); break; }
    case 'unbot': { if (g.phase !== 'lobby') return; const i = g.players.findLastIndex(q => q.bot); if (i >= 0) g.players.splice(i, 1); break; }
    case 'start': if (g.phase !== 'lobby' && g.phase !== 'over') return; g.players = g.players.filter(q => !q.gone); if (g.players.length < 2) no('You need at least two players. Add a computer player to play alone.');
      Object.assign(g, { own: {}, log: [], deck: [], asked: {}, round: 1, limit: [10, 20, 60].includes(a.rounds) ? a.rounds : 20, debt: null, trade: null, auction: null, winner: null, dbl: 0, again: false, deals: 0, dice: null }); g.players = g.players.map(q => ({ ...seatOf(q.name, q.token, q.bot), away: q.away }));
      g.turn = g.lead = Math.floor(rnd() * g.players.length); say(g, `${g.players[g.turn].name} goes first`); to(g, 'roll'); break;
    case 'here': break;
    case 'resume': if (g.phase !== 'paused') return; to(g, g.back); break;
    case 'roll': if (g.phase === 'act') { mine('act'); if (!g.again) no('You have already rolled.'); } else mine('roll'); roll(g, s, rnd); break;
    case 'toll': mine('roll'); if (!p.jam || p.cash < TOLL) no('You can’t pay the toll now.'); leaveJam(g, s, false); break;
    case 'pass': mine('roll'); if (!p.jam || !p.pass) no('You don’t have a shortcut.'); leaveJam(g, s, true); break;
    case 'buy': mine('buy'); buy(g, s); break;
    case 'skip': mine('buy'); openBids(g, rnd); break;
    case 'bid': { if (g.phase !== 'auction' || p.out || s in g.auction.bids) return; const n = cash(a.amt); if (n > p.cash) no('You only have ' + S(p.cash) + '.'); if (n && n < 10) no('The lowest bid is S$10.'); putBid(g, s, n); closeIfDone(g); break; }
    case 'build': mine('roll', 'act'); place(g, s, 'build', a.i); g.fresh = true; break;
    case 'redeem': mine('roll', 'act'); place(g, s, 'redeem', a.i); g.fresh = true; break;
    case 'sell': case 'pawn': mine('roll', 'act', 'buy', 'debt'); place(g, s, a.do, a.i); settle(g, s); g.fresh = true; break;
    case 'offer': mine('roll', 'act'); offer(g, s, a); break;
    case 'answer': if (g.phase !== 'trade') return; if (g.trade.to !== s && !(g.trade.from === s && !a.yes)) no('That offer isn’t for you.'); answer(g, !!a.yes); break;
    case 'end': mine('act'); if (g.again) no('You rolled a double. Roll again.'); next(g); break;
    case 'bust': mine('debt'); bust(g, s, g.debt.to); break;
    case 'leave': if (g.phase === 'lobby') { g.players.splice(s, 1); if (!g.players.some(q => !q.bot)) g.players = []; break; } p.gone = true; if (g.phase === 'over') break;
      if (g.phase === 'paused') { g.phase = g.back; } if (g.trade && (g.trade.from === s || g.trade.to === s)) { const b = g.trade.back; g.trade = null; to(g, b); }
      if (!p.out) { bust(g, s, null, 'left the game'); if (g.phase === 'auction') closeIfDone(g); } break;
    default: no('Unknown move.');
  }
  if (g.phase !== 'lobby' && g.phase !== 'over' && !g.players.some(q => !q.bot && !q.gone && !q.away)) return pause(g);
  return clock(g, now);
}
const pause = g => { g.back = g.phase; g.phase = 'paused'; g.deadline = null; };
function clock(g, now) {
  if (['lobby', 'over', 'paused'].includes(g.phase)) { g.deadline = null; return; } if (!g.fresh && g.deadline) return;
  const film = g.ev.reduce((n, e) => n + SHOW(e), 0), who = g.players[g.phase === 'trade' ? g.trade.to : g.turn]; g.deadline = now + film + (g.phase !== 'auction' && auto(who) ? THINK + (g.phase === 'trade' ? 900 : 0) : TIME[g.phase]);
}
function tick(g, rnd) {
  const late = i => { const q = g.players[i]; if (!auto(q) && ++q.miss >= 2) { q.away = true; say(g, `${q.name} is away, so the computer plays for them`); } }; let s = g.turn; const first = !auto(g.players[s]);
  if (g.phase === 'auction') { for (const i of bidders(g)) if (!(i in g.auction.bids)) { late(i); putBid(g, i, 0); } closeBids(g); }
  else if (g.phase === 'trade') { const t = g.trade, q = g.players[t.to]; if (auto(q)) answer(g, likes(g, t)); else { late(t.to); answer(g, false); } }
  else { late(s); if (!first) think(g, s, rnd); else if (g.phase === 'roll') roll(g, s, rnd); else if (g.phase === 'buy') openBids(g, rnd); else if (g.phase === 'debt') raise(g, s); else end(g, s, rnd); }
  if (g.phase !== 'over' && !g.players.some(q => !q.bot && !q.gone && !q.away)) pause(g);
}

export function view(g, seat, now) {
  const v = { phase: g.phase, n: g.n, ev: g.ev, log: g.log.slice(-8), round: g.round, limit: g.limit, turn: g.turn, seat, dice: g.dice, again: !!g.again, own: g.own, winner: g.winner, deals: g.deals, left: g.deadline ? Math.max(0, g.deadline - now) : null,
    players: g.players.map((p, i) => ({ i, name: p.name, bot: p.bot, cash: p.cash, pos: p.pos, jam: p.jam, pass: p.pass, out: p.out, away: p.away, worth: g.phase === 'lobby' ? 0 : worth(g, i) })) };
  if (g.phase === 'buy') v.buy = g.buy; if (g.phase === 'debt') v.debt = { amt: owed(g, g.turn, g.debt), to: g.debt.to ?? null }; if (g.phase === 'trade') v.trade = g.trade;
  if (g.phase === 'auction') v.auction = { i: g.auction.i, done: g.auction.order, mine: seat in g.auction.bids ? g.auction.bids[seat] : null };
  return v;
}
