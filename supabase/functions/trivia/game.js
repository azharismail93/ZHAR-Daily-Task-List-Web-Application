// The rules of Pusing. Plain functions on a plain object, so that they can be tested without a server.
// g is a whole game, answers included. view() is what one player may see.
import { PHRASES as BASE, QUIZ } from './content.js';
import { MORE } from './more.js';
import { make } from './make.js';
export const PHRASES = [...BASE, ...MORE];

// Phrases added every week, from the database: [id, phrase, category, clue, fact]
let weekly = [];
export const setWeekly = l => { weekly = l.map(p => ['x' + p.id, p.phrase, p.category, p.clue, p.fact]); };
const words = g => g.ph || PHRASES[g.phrase];

export const WHEEL = [500, 200, 350, 'saman', 600, 250, 400, 'delay', 300, 800, 150, 450];
export const CATS = Object.keys(QUIZ);
const WORTH = [200, 300, 500], VOWELS = 'AEIOU', VOWEL_COST = 200, SOLVE_BONUS = 500, MAX = 6;
const SPIN = 4500, TURN = 40000, PICK = 20000, SHOW = 9000; // milliseconds
export class Oops extends Error {}
const no = t => { throw new Oops(t); };
const any = (l, rnd) => l[Math.floor(rnd() * l.length)];
const plain = t => t.normalize('NFD').toUpperCase().replace(/&/g, 'AND').replace(/[^A-Z0-9]/g, '');
// Scoreboard points, which add up from game to game. A win only counts against somebody else.
export const EARN = { solved: 3, correct: 1, wins: 5, games: 0 };
const earn = (p, what) => { p.earned = (p.earned || 0) + EARN[what]; p.due = p.due || {}; p.due[what] = (p.due[what] || 0) + 1; };
// What still has to go on the scoreboard. Taking it empties it.
export const takeDue = g => g.players.filter(p => p.due).map(p => { const d = p.due; delete p.due; return { name: p.name, solved: 0, correct: 0, wins: 0, games: 0, ...d, points: Object.keys(d).reduce((n, k) => n + EARN[k] * d[k], 0) }; });
const here = p => !p.gone && !p.away;

export const newGame = () => ({ phase: 'lobby', of: 4, r: -1, players: [], turn: 0, spin: { n: 0, i: 0, by: 0 }, used: [], log: '', first: 0 });
// What the players' phones say they have already had, so that nobody gets a repeat while something new is left
const known = l => Array.isArray(l) ? l.slice(-800).filter(x => typeof x === 'string' && /^[pqmx][0-9a-z.]{1,8}$/.test(x)) : [];
const fresh = (g, ids) => { const old = new Set([...g.used, ...g.players.flatMap(p => p.seen)]); let l = ids.filter(x => !old.has(x)); if (!l.length) l = ids.filter(x => !g.used.includes(x)); return l.length ? l : ids; };
export function addPlayer(g, name, token, seen) {
  name = String(name || '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  if (!name) no('Please enter your name.');
  if (g.players.filter(p => !p.gone).length >= MAX) no('This room is full. ' + MAX + ' people can play.');
  if (g.players.some(p => !p.gone && p.name.toLowerCase() === name.toLowerCase())) no('Someone here already has that name. Try another.');
  g.players.push({ name, token, seen: known(seen), score: 0, pts: 0, miss: 0, away: false, gone: false, pick: null, gain: 0 });
  g.log = name + ' joined'; return g.players.length - 1;
}
const until = (g, now, ms) => { g.deadline = now + ms; };
const pause = g => { g.back = g.phase; g.phase = 'paused'; g.deadline = null; g.log = 'Paused, as nobody was playing'; };

function pass(g, now, extra = 0) {
  for (let k = 1; k <= g.players.length; k++) { const i = (g.turn + k) % g.players.length; if (here(g.players[i])) { g.turn = i; g.phase = 'spin'; g.value = 0; return until(g, now, TURN + extra); } }
  g.phase = 'spin'; pause(g);
}
function startRound(g, now, rnd) {
  g.r++; for (const p of g.players) { p.pts = 0; p.pick = null; p.gain = 0; }
  if (g.r >= g.of) { g.phase = 'over'; g.deadline = null; const top = Math.max(...g.players.map(p => p.score)), best = g.players.filter(p => p.score === top), w = best.map(p => p.name);
    for (const p of g.players) if (!p.gone) { earn(p, 'games'); if (top > 0 && best.includes(p) && g.players.length > 1) earn(p, 'wins'); }
    g.log = top > 0 ? w.join(' and ') + (w.length > 1 ? ' win!' : ' wins!') : 'Nobody scored this time'; return; }
  g.kind = g.r % 2 ? 'quiz' : 'phrase';
  g.turn = (g.first++) % g.players.length; if (!here(g.players[g.turn])) { const i = g.players.findIndex(here); if (i < 0) return pause(g); g.turn = i; }
  if (g.kind === 'phrase') {
    // Half the time a weekly phrase, while there is one that nobody here has had
    const old = new Set([...g.used, ...g.players.flatMap(p => p.seen)]), extra = weekly.map(w => w[0]), base = PHRASES.map((_, i) => 'p' + i), unseen = l => l.filter(x => !old.has(x));
    const a = unseen(extra), b = unseen(base), id = any(a.length && (rnd() < .5 || !b.length) ? a : b.length ? b : fresh(g, [...base, ...extra]), rnd); g.used.push(id); g.phrase = id;
    g.ph = id[0] === 'x' ? weekly.find(w => w[0] === id).slice(1) : PHRASES[+id.slice(1)]; g.letters = ''; g.moves = 0; g.phase = 'spin'; g.value = 0;
    g.log = 'New phrase'; until(g, now, TURN + 2000);
  } else { g.qi = 0; askSpin(g, now); }
}
function askSpin(g, now) { g.phase = 'qspin'; g.q = null; for (const p of g.players) { p.pick = null; p.gain = 0; } g.log = g.players[g.turn].name + ' spins for the category'; until(g, now, 15000); }
function quizSpin(g, now, rnd) {
  const i = Math.floor(rnd() * 12), cat = CATS[i % CATS.length]; g.spin = { n: g.spin.n + 1, i, by: g.turn };
  // Two in three are made on the spot; the rest are written by hand
  const c = i % CATS.length, order = [0, 1, 2, 3]; let q = null;
  const hand = QUIZ[cat].map((_, k) => 'q' + c + '.' + k), id = any(fresh(g, hand), rnd), had = g.players.some(p => p.seen.includes(id));
  if (had || rnd() < 2 / 3) for (let t = 0; t < 40 && !q; t++) { const m = make(cat, rnd); if (fresh(g, [m.id, '-'])[0] === m.id) q = m; }
  if (!q) { const [text, right, wrong, fact] = QUIZ[cat][+id.split('.')[1]]; q = { id, text, all: [right, ...wrong], fact }; }
  g.used.push(q.id);
  for (let a = 3; a; a--) { const b = Math.floor(rnd() * (a + 1)); [order[a], order[b]] = [order[b], order[a]]; }
  g.q = { ...q, cat, order, from: now + SPIN }; g.phase = 'question'; g.log = cat + ', for ' + WORTH[g.qi] + ' points'; until(g, now, SPIN + PICK);
}
function endQuestion(g, now) {
  const right = []; for (const p of g.players) { p.gain = 0; if (p.gone) continue; if (!p.pick) { if (!p.away && ++p.miss >= 2) p.away = true; continue; } if (g.q.order[p.pick.i] === 0) { p.gain = p.pick.worth; p.score += p.gain; earn(p, 'correct'); right.push(p.name); } }
  g.phase = 'answer'; g.log = right.length ? right.join(', ') + ' got it' : 'Nobody got that one'; until(g, now, SHOW);
}
function afterAnswer(g, now, rnd) {
  if (!g.players.some(here)) return pause(g);
  if (++g.qi >= WORTH.length) return startRound(g, now, rnd);
  for (let k = 1; k <= g.players.length; k++) { const i = (g.turn + k) % g.players.length; if (here(g.players[i])) { g.turn = i; break; } } askSpin(g, now);
}
const hidden = g => [...words(g)[0]].filter(c => /[A-Z]/.test(c) && !g.letters.includes(c));
function win(g, now, p) { p.gain = p.pts + SOLVE_BONUS; p.score += p.gain; earn(p, 'solved'); g.phase = 'solved'; g.log = p.name + ' solved it for ' + p.gain + ' points'; g.letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; until(g, now, SHOW + 1000); }

export function act(g, seat, a, now, rnd = Math.random) {
  const me = g.players[seat]; if (!me || me.gone) no('You are not in this room.');
  const mine = () => { if (g.turn !== seat) no('It’s not your turn yet.'); };
  if (a.do === 'tick') return tick(g, now, rnd);
  if (a.do === 'leave') {
    if (g.phase === 'lobby') { g.players.splice(seat, 1); g.log = me.name + ' left'; return; }
    me.gone = true; g.log = me.name + ' left'; if (!g.players.some(p => !p.gone)) return pause(g);
    if (g.turn === seat && (g.phase === 'spin' || g.phase === 'letter')) pass(g, now); else if (g.turn === seat && g.phase === 'qspin') quizSpin(g, now, rnd); else if (g.phase === 'question') allIn(g, now); return;
  }
  me.miss = 0; me.away = false;
  switch (a.do) {
    case 'start': if (g.phase !== 'lobby' && g.phase !== 'over') return; g.of = [2, 4, 6].includes(a.rounds) ? a.rounds : 4; g.r = -1; g.players = g.players.filter(p => !p.gone); for (const p of g.players) p.score = p.earned = 0; return startRound(g, now, rnd);
    case 'resume': if (g.phase !== 'paused') return; g.phase = g.back; if (g.phase === 'answer') return afterAnswer(g, now, rnd); g.turn = seat; g.log = me.name + ' is back'; if (g.phase === 'qspin') return askSpin(g, now); g.phase = 'spin'; return until(g, now, TURN);
    case 'spin': mine(); if (g.phase === 'qspin') return quizSpin(g, now, rnd); if (g.phase !== 'spin') no('You can’t spin just now.');
      if (!hidden(g).some(c => !VOWELS.includes(c))) no('Only vowels are left. Buy one, or solve it.');
      { const i = Math.floor(rnd() * WHEEL.length), w = WHEEL[i]; g.moves++; g.spin = { n: g.spin.n + 1, i, by: seat };
        if (w === 'saman') { g.log = me.name + ' kena saman, and loses ' + me.pts + ' points'; me.pts = 0; return pass(g, now, SPIN); }
        if (w === 'delay') { g.log = 'MRT delay! ' + me.name + ' misses this turn'; return pass(g, now, SPIN); }
        g.value = w; g.phase = 'letter'; g.log = me.name + ' spun ' + w; return until(g, now, SPIN + 25000); }
    case 'letter': { mine(); const c = String(a.letter || '').toUpperCase(); if (!/^[A-Z]$/.test(c)) no('Pick a letter.'); if (g.letters.includes(c)) no('That letter was already picked.');
      const vowel = VOWELS.includes(c); if (vowel ? g.phase !== 'spin' : g.phase !== 'letter') no(vowel ? 'Vowels are bought before you spin.' : 'Spin the wheel first.');
      if (vowel) { if (me.pts < VOWEL_COST) no('A vowel costs ' + VOWEL_COST + ' points from this round.'); me.pts -= VOWEL_COST; }
      g.letters += c; const n = [...words(g)[0]].filter(x => x === c).length; g.moves++;
      if (!n) { g.log = 'No ' + c + '. ' + me.name + '’s turn is over'; return pass(g, now); }
      if (!vowel) me.pts += n * g.value; g.log = (n === 1 ? 'One ' : n + ' × ') + c + (vowel ? '' : ', ' + n * g.value + ' points for ' + me.name);
      if (!hidden(g).length) return win(g, now, me); g.phase = 'spin'; g.value = 0; return until(g, now, TURN); }
    case 'solve': { mine(); if (g.phase !== 'spin') no('You can solve before you spin.'); const t = String(a.text || '').slice(0, 60); if (!plain(t)) no('Type the whole phrase.');
      if (plain(t) === plain(words(g)[0])) return win(g, now, me); g.moves++; g.log = me.name + ' guessed “' + t.trim() + '”. Not quite'; return pass(g, now); }
    case 'pass': mine(); if (g.phase !== 'spin') return; g.moves++; g.log = me.name + ' passed'; return pass(g, now);
    case 'pick': { if (g.phase !== 'question' || me.pick || !(a.i >= 0 && a.i < 4)) return; const early = Math.max(0, Math.min(1, 1 - (now - g.q.from) / PICK)), w = WORTH[g.qi];
      me.pick = { i: a.i | 0, worth: Math.round(w * (1 + early / 2) / 10) * 10 }; return allIn(g, now); }
    case 'next': if ((g.phase === 'answer' || g.phase === 'solved') && now > g.deadline - SHOW + 2500) return g.phase === 'answer' ? afterAnswer(g, now, rnd) : startRound(g, now, rnd); return;
    default: no('Unknown move.');
  }
}
const allIn = (g, now) => { if (g.players.filter(here).every(p => p.pick)) endQuestion(g, now); };
function tick(g, now, rnd) {
  if (!g.deadline || now < g.deadline) return false;
  const p = g.players[g.turn];
  if (g.phase === 'spin' || g.phase === 'letter') {
    if (++p.miss >= 2) p.away = true; g.log = 'Time’s up for ' + p.name;
    if (++g.moves > 80) { g.log = 'Nobody solved it in time'; g.letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; g.phase = 'solved'; return until(g, now, SHOW); } return pass(g, now); }
  if (g.phase === 'qspin') return quizSpin(g, now, rnd);
  if (g.phase === 'question') return endQuestion(g, now);
  if (g.phase === 'answer') return afterAnswer(g, now, rnd);
  if (g.phase === 'solved') return g.players.some(here) ? startRound(g, now, rnd) : pause(g);
}

export function view(g, seat, now) {
  const v = { phase: g.phase, r: g.r, of: g.of, kind: g.kind, turn: g.turn, seat, log: g.log, spin: g.spin, value: g.value || 0, left: g.deadline ? Math.max(0, g.deadline - now) : null,
    players: g.players.map((p, i) => ({ i, name: p.name, score: p.score, pts: p.pts, away: p.away, gone: p.gone, picked: !!p.pick, earned: p.earned || 0, gain: g.phase === 'answer' || g.phase === 'solved' ? p.gain : 0 })) };
  if (g.phase === 'lobby' || g.phase === 'over' || g.r < 0) return v;
  if (g.kind === 'phrase') { const [text, cat, clue, fact] = words(g), done = g.phase === 'solved';
    v.board = [...text].map(c => /[A-Z]/.test(c) && !g.letters.includes(c) ? '_' : c).join(''); v.cat = cat; v.clue = clue; v.letters = done ? '' : g.letters; v.cost = VOWEL_COST; if (done) { v.fact = fact; v.id = g.phrase; } }
  else { v.qi = g.qi; v.worth = WORTH[g.qi]; if (g.q) { const { text, all, fact } = g.q, open = g.phase === 'answer', me = g.players[seat];
    v.q = { cat: g.q.cat, text, options: g.q.order.map(i => all[i]), mine: me && me.pick ? me.pick.i : null }; if (open) { v.q.right = g.q.order.indexOf(0); v.q.picks = g.players.map(p => p.pick ? p.pick.i : null); v.fact = fact; v.id = g.q.id; } } }
  return v;
}
