// The rules of Shophouse. The page runs them to show changes at once; the server runs them again on its own copy, so its result is the one that counts.
import { ADS, AGES, ASKS, BABY, BILL, BOSS, CITIES, DAYS, DISTRICTS, DREAMS, FESTIVE, FIRST, GIFT, GOALS, GROW, HANDLED, HOLIDAYS, HOMES, KIDS, LIFE, MEALS, NEEDS, NEWS, OFFICE, PEOPLE, RING, RIVALS, SCHOOL, SEASONS, SEG, SHIFTS, SICK, SIZES, SMALL, STORES, SUPPLIERS, TEAM, TYPES, UNITS, VAN, WEATHER, WEDDINGS } from './world.js';

export class Oops extends Error {}
export const no = t => { throw new Oops(t); }; const any = (l, rnd) => l[Math.floor(rnd() * l.length)], lim = (n, a, b) => Math.max(a, Math.min(b, n)), r2 = n => Math.round(n * 100) / 100;
export const START = 18000, cleanName = n => String(n || '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 18);
/* the calendar: a company starts on the real date it was made, and every day in the game is the next date */
const DAY = 864e5, today = () => new Date(Date.now() + 288e5).toISOString().slice(0, 10); // the date in Singapore
export const dateOf = (s, day = s.day) => new Date(Date.parse((s.start || '2026-12-31') + 'T00:00:00Z') + (day - 1) * DAY);
const kept = new Map(), once = (what, s, day, find) => { const k = `${what}${s.start}${day}`; if (!kept.has(k)) { if (kept.size > 4000) kept.clear(); kept.set(k, find()); } return kept.get(k); }; // the calendar is asked for very often
const isoOf = (s, day) => once('i', s, day, () => dateOf(s, day).toISOString().slice(0, 10)), hits = (iso, d) => d.length > 5 ? iso === d : iso.slice(5) === d;
export const weekday = s => once('w', s, s.day, () => (dateOf(s).getUTCDay() + 6) % 7), weekend = d => d > 4;
export const season = (s, day = s.day) => once('s', s, day, () => { const md = isoOf(s, day).slice(5); return SEASONS.filter(q => q[0] <= md).pop(); });
export const holiday = (s, day = s.day) => { const iso = isoOf(s, day); return HOLIDAYS[iso] || HOLIDAYS[iso.slice(5)] || null; };
// The festival coming up, if shoppers are already getting ready: [name, days to go, what sells more]
export const festive = (s, day = s.day) => once('f', s, day, () => { let best = null; for (const [name, date, before, sells] of FESTIVE) for (let n = 0; n <= before; n++) if (hits(isoOf(s, day + n), date)) { if (!best || n < best[1]) best = [name, n, sells]; break; } return best; });
// How the time of year changes what a kind of business sells
const yearly = (s, key, day) => { const md = isoOf(s, day).slice(5), f = festive(s, day); return (season(s, day)[3][key] || 1) * ((f && f[2][key]) || 1) * (key === 'tutor' ? (SCHOOL.find(q => q[0] <= md && md <= q[1]) || [0, 0, 1])[2] : 1); };
const OFFDAY = { fam: 1.2, off: .4, stu: 1.15, tou: 1.1 };
// Fitting out a shop costs more in dearer areas
export const setupCost = (type, unit) => Math.round(TYPES[type].setup * SIZES[UNITS[unit].size].cost * DISTRICTS[UNITS[unit].d].fit / 100) * 100;
// What people in that area usually pay for an item
export const usual = (unit, item) => { const n = item[2] * DISTRICTS[UNITS[unit].d].spend; return n < 20 ? Math.round(n * 10) / 10 : Math.round(n); };
// A business for families does best near homes, and one for shoppers and tourists in the city
const suits = (t, d) => !t.suits ? 1 : t.suits === 'home' ? { home: 1, mixed: .75, city: .4 }[d.kind] : { home: .7, mixed: 1, city: 1.1 }[d.kind];
export const fitsIn = (type, unit) => UNITS[unit].size >= (TYPES[type].min || 0);
// A full shop can be extended twice. Each time it fits half as many people and goods again, for half as much rent again
export const EXTEND = 2, wing = x => 1 + .5 * (x.ext || 0), beds = x => Math.round(SIZES[UNITS[x.unit].size].crew * wing(x)), rentOf = x => Math.round(UNITS[x.unit].rent * wing(x)), extendCost = x => Math.round(setupCost(x.type, x.unit) * .7 / 100) * 100;
export const shelf = x => Math.round(SIZES[UNITS[x.unit].size].shelf * wing(x) * (TYPES[x.type].bulk || 1) * (1 + .4 * x.shelves)), used = x => x.stock.reduce((a, b) => a + b, 0);
export const upgradeCost = (x, what) => Math.round(setupCost(x.type, x.unit) * (what === 'look' ? .22 : .16) * (1 + x[what] * .6) / 50) * 50;
export const stockOf = s => Object.values(s.goods).reduce((a, b) => a + b, 0), room = s => STORES[s.store] ? STORES[s.store].room : 0;
const isGood = i => i[4] >= 0;
export const worth = s => Math.round(s.cash - s.loan + s.vans * VAN.price * .6 + s.shops.reduce((n, x) => n + shopValue(x), 0) + Object.entries(s.goods).reduce((n, [k, q]) => { const [t, i] = k.split('.'); return n + q * TYPES[t].items[i][1] * .6; }, 0) + s.orders.reduce((n, o) => n + o.paid * .8, 0));
export const shopValue = x => setupCost(x.type, x.unit) * (.35 + .25 * x.cond / 100 + .07 * (x.look + x.till + x.shelves) + .35 * (x.ext || 0)) + x.stock.reduce((n, q, i) => n + q * TYPES[x.type].items[i][1] * .6, 0);
export const maxLoan = s => Math.max(10000, Math.round(Math.max(0, worth(s)) * .8 / 1000) * 1000);
export const crew = (s, x, shift, day = weekday(s)) => s.staff.filter(p => p.shop === x.id && p.shifts[shift] && p.off !== day);
export const helping = (s, x, shift) => s.me.shop === x.id && s.me.plan[shift] === 'work' && !s.me.ill;
export const wellbeing = s => { const n = Object.values(s.me.needs); return Math.round(n.reduce((a, b) => a + b, 0) / n.length * .6 + Math.min(...n) * .4); };
export const mySkill = s => s.me.skill * (.6 + wellbeing(s) / 170);
export const LIST = 400000, wealth = s => Math.round(worth(s) * s.stake + s.me.wallet);
export const load = p => p.shifts.filter(Boolean).length * 6;

const newStaff = (s, rnd, good = 0) => { const skill = lim(Math.round((2.5 + rnd() * 4 + good) * 10) / 10, 1, 9); return { id: s.next++, name: any(FIRST, rnd), skill, wage: Math.round((52 + skill * 7 + rnd() * 14) / 2) * 2, morale: 70, shop: null, shifts: [0, 0, 0], off: 6, week: 0 }; };
export function newGame(name, rnd = Math.random, start = today()) {
  const s = { ver: 1, start, name: cleanName(name) || no('Please enter a name for your company.'), day: 1, cash: START, loan: 0, next: 1, shops: [], staff: [], cands: [], orders: [], me: { shop: null, plan: ['work', 'work', 'nap'], needs: { food: 75, rest: 80, social: 65, fun: 65 }, meal: 2, home: 0, wallet: 1200, pay: 90, skill: 5, ill: 0 }, stake: 1, books: [], store: 0, goods: {}, vans: 0, office: false, team: { buyer: false, hr: false, price: false }, rivals: [], news: [], sky: 'sun', ask: null, hist: [], best: 0, week: 0, red: 0, done: [], marks: {}, over: false, last: null };
  s.cands = [1, 2, 3, 4].map(() => newStaff(s, rnd)); RIVALS.forEach((r, k) => s.rivals.push({ name: r[0], worth: 40000 + k * 15000, shops: [] })); for (let k = 0; k < 6; k++) openRival(s, s.rivals[k % 4], rnd); locals(s); return s;
}
export const taken = (s, u) => s.shops.some(x => x.unit === u) ? 'you' : (s.rivals.find(r => r.shops.some(x => x.unit === u)) || {}).name || null;

/* cities */
export const cityOf = unit => DISTRICTS[UNITS[unit].d].city || 0, canGo = (s, c) => !c || (s.cities || []).includes(c);
// A flagship's crew lead local teams: they do more, and are paid for it at local rates
const quick = unit => SIZES[UNITS[unit].size].quick || 1; export const teamPay = unit => quick(unit) * CITIES[cityOf(unit)].pay;
/* demand */
const segNow = s => Object.fromEntries(SEG.map(g => [g, s.news.reduce((n, e) => n * ((e.seg || {})[g] || 1), 1)]));
export function pool(s, unit, type, shift, day = weekday(s)) { const u = UNITS[unit], d = DISTRICTS[u.d], t = TYPES[type]; if (d.city) return d.foot[shift] * u.spot * suits(t, d) * SIZES[u.size].draw * (weekend(day) ? d.end : 1) * .95 * t.time[shift] * SEG.reduce((n, g) => n + d.mix[g] * t.want[g], 0); // Singapore's weather, news and holidays stay at home
  const seg = segNow(s), date = day === (weekday(s) + 1) % 7 ? s.day + 1 : s.day, off = holiday(s, date); return d.foot[shift] * u.spot * suits(t, d) * SIZES[u.size].draw * (weekend(day) ? d.end : 1) * WEATHER[s.sky].foot * t.time[shift] * SEG.reduce((n, g) => n + d.mix[g] * t.want[g] * seg[g] * (off ? OFFDAY[g] : 1), 0) * yearly(s, t.key, date); }
const pull = x => (.45 + x.rep / 110) * (.5 + x.aware / 130) * (1 + .1 * x.look);
export function rivalsNear(s, unit, type, self) { const d = UNITS[unit].d; let n = 0; for (const x of s.shops) if (x !== self && x.type === type && UNITS[x.unit].d === d) n += pull(x); for (const r of s.rivals) for (const x of r.shops) if (x.type === type && UNITS[x.unit].d === d) n += pull(x) * (1.15 - .5 * (x.price - 1)) * (UNITS[x.unit].size * .25 + .85); return n; }
export const guess = (s, unit, type) => SHIFTS.reduce((n, _, k) => n + pool(s, unit, type, k, 2), 0) * .8 / (.8 + rivalsNear(s, unit, type) * .75);
// How many people will come in a shift
export const expect = (s, x, shift, day = weekday(s)) => { const A = pull(x), others = rivalsNear(s, x.unit, x.type, x); return pool(s, x.unit, x.type, shift, day) * 1.75 * A / (A + others * .75 + .75); };
/* who works when: a day off is 0 to 6 for Monday to Sunday, or -1 for none */
export const staffNeed = (s, x, k, day = weekday(s)) => opens(x, k) ? Math.max(1, Math.min(beds(x), Math.ceil(expect(s, x, k, day) / pace(x, 5) * .92))) : 0;
// Each kind of business has its own hours, and the owner may shut a shift
export const canOpen = (type, k) => TYPES[type].time[k] > 0;
export const opens = (x, k) => !!x.hours[k] && canOpen(x.type, k);
const teamOf = (s, x) => s.staff.filter(p => p.shop === x.id), ownerIn = (s, x, k) => s.me.shop === x.id && s.me.plan[k] === 'work' ? 1 : 0;
// Shares out the shifts, always filling the emptiest one next with whoever has worked least that day
export function shareOut(people, want) { const out = new Map(people.map(p => [p.id, [0, 0, 0]])), left = [...want]; for (;;) { let best = null; for (let k = 0; k < 3; k++) if (left[k] > 0 && (best == null || left[k] / want[k] > left[best] / want[best]) && people.some(p => !out.get(p.id)[k] && out.get(p.id).filter(Boolean).length < 2)) best = k; if (best == null) return out; const n = p => out.get(p.id).filter(Boolean).length, p = people.filter(q => !out.get(q.id)[best] && n(q) < 2).sort((a, b) => n(a) - n(b) || b.skill - a.skill)[0]; out.get(p.id)[best] = 1; left[best]--; } }
export const managed = (s, x, day = weekday(s), away) => shareOut(teamOf(s, x).filter(p => p.off !== day && !(away && away.has(p.id))), SHIFTS.map((_, k) => Math.max(0, staffNeed(s, x, k, day) - (s.me.ill && day === weekday(s) ? 0 : ownerIn(s, x, k)))));
// For each shift of a day: how many will be there, and how many are needed
export const cover = (s, x, day = weekday(s)) => { const plan = x.boss ? managed(s, x, day) : null, ill = s.me.ill && day === weekday(s); return SHIFTS.map((_, k) => ({ have: Math.min(beds(x), (plan ? [...plan.values()].filter(q => q[k]).length : crew(s, x, k, day).length) + (ill ? 0 : ownerIn(s, x, k))), need: staffNeed(s, x, k, day) })); };
const dayNeed = (s, x, d) => SHIFTS.reduce((n, _, k) => n + Math.max(0, staffNeed(s, x, k, d) - ownerIn(s, x, k)), 0);
// People needed to cover a whole week, at two shifts a day for six days
export const teamNeed = (s, x) => { const days = DAYS.map((_, d) => dayNeed(s, x, d)), staff = teamOf(s, x), rest = staff.filter(p => p.off < 0).length; return Math.max(Math.ceil((days.reduce((a, b) => a + b, 0) - rest * 14) / 12) + rest, Math.ceil(Math.max(...days) / 2), 1); };
// The day this person is missed least
function restDay(s, x, p, others = teamOf(s, x).filter(q => q !== p)) { const score = DAYS.map((_, d) => { const n = dayNeed(s, x, d), here = others.filter(q => q.off !== d).length; return Math.max(0, n - here * 2) * 100 + n + others.filter(q => q.off === d).length; }); return score.indexOf(Math.min(...score)); }
function restDays(s, x) { const done = teamOf(s, x).filter(p => p.off < 0), all = teamOf(s, x); for (const p of all.filter(q => q.off >= 0)) { const later = all.filter(q => q !== p && q.off >= 0 && !done.includes(q)).map(() => ({ off: -1 })); p.off = restDay(s, x, p, [...done, ...later]); done.push(p); } }
// A fixed week for shops without a manager: the usual shifts, with spare people where they fit
function planWeek(s, x) { restDays(s, x); const room_ = beds(x), want = SHIFTS.map((_, k) => opens(x, k) ? Math.max(0, Math.max(...DAYS.map((_, d) => staffNeed(s, x, k, d))) - ownerIn(s, x, k)) : 0), team = teamOf(s, x), spare = team.length * 2 - want.reduce((a, b) => a + b, 0); for (let n = 0, k = 0; n < spare && k < 3; k++) if (opens(x, k) && want[k] <= room_) { want[k]++; n++; } const out = shareOut(team, want); for (const p of team) p.shifts = out.get(p.id); }
// A rough daily profit for a place, once it is known and fully staffed
export const hope = (s, unit, type) => { const t = TYPES[type], u = UNITS[unit], beds = SIZES[u.size].crew, speed = t.speed * quick(unit), cap = beds * speed * 1.02, week = (5 + 2 * DISTRICTS[u.d].end) / 7; let sum = -u.rent, people = 0; for (let k = 0; k < 3; k++) { const c = guess(s, unit, type) * pool(s, unit, type, k, 2) / Math.max(1, SHIFTS.reduce((n, _, j) => n + pool(s, unit, type, j, 2), 0)) * week, q = Math.min(c, cap); people += q; sum += q * t.items.reduce((n, i) => n + (usual(unit, i) - i[1] * (isGood(i) ? .9 : 1)) * i[3] / 10, 0) - Math.min(beds, Math.ceil(c / speed * .9)) * 104 * teamPay(unit); } return { people: Math.round(people), profit: Math.round(sum / 10) * 10 }; };
// How much people buy at a price. A discount brings in a little more; asking more than usual puts people off quickly
const wish = (unit, item, price) => { const v = usual(unit, item) / price; return lim(1.14 * Math.pow(v, v > 1 ? .7 : 2), 0, 1.7); };
// The share of customers who stay when they see the prices. Those who don't leave before they queue
const stay = x => { const l = TYPES[x.type].items, all = l.reduce((n, i) => n + i[3], 0); return Math.min(1, l.reduce((n, it, i) => n + it[3] * wish(x.unit, it, x.price[i]), 0) / all); };
export const pace = (x, skill) => TYPES[x.type].speed * quick(x.unit) * (.55 + skill * .09) * (1 + .18 * x.till);

/* what the player can do */
const shopOf = (s, id) => s.shops.find(x => x.id === id) || no('That shop is gone.'), staffOf = (s, id) => s.staff.find(p => p.id === id) || no('That person has left.');
// What a Buyer gets off every order: more with each shop, up to a limit
export const offer = shops => Math.min(.14, .02 + .015 * shops);
export const deal = s => s.office && s.team.buyer && s.shops.length ? 1 - offer(s.shops.length) : 1;
const saves = (s, n) => { s.saved = r2((s.saved || 0) + n); };
const pay = (s, n, why) => { if (s.cash < n) no('You need S$' + Math.ceil(n).toLocaleString('en-SG') + ' for that.'); s.cash = r2(s.cash - n); s.spent = r2((s.spent || 0) + n); if (why) s.bills = { ...(s.bills || {}), [why]: r2(((s.bills || {})[why] || 0) + n) }; };
const int = (n, a, b) => Number.isFinite(+n) ? lim(Math.round(+n), a, b) : no('Enter a number.');
// What customers will want on a day: everyone who is likely to come and can be served. `sunny` plans for good weather.
export function forecast(s, x, day = weekday(s), sunny) {
  const t = TYPES[x.type], team = teamOf(s, x), skill = team.length ? team.reduce((n, p) => n + p.skill * (.7 + p.morale / 230), 0) / team.length : 5, sky = sunny ? WEATHER.sun.foot / WEATHER[s.sky].foot : 1, there = cover(s, x, day); let people = 0;
  for (let k = 0; k < 3; k++) if (opens(x, k)) people += Math.min(expect(s, x, k, day) * sky * 1.1, Math.max(there[k].have, there[k].need) * pace(x, Math.max(skill, ownerIn(s, x, k) ? mySkill(s) : 0)) * 1.05);
  return t.items.map((it, i) => isGood(it) ? people * it[3] / 10 * wish(x.unit, it, x.price[i]) : 0);
}
// How much to have at the start of a day: enough for a busy day, and more of things that keep
export const keepFor = (s, x, day = weekday(s)) => { const ahead = forecast(s, x, day, true), want = TYPES[x.type].items.map((it, i) => isGood(it) ? [ahead[i], Math.ceil(ahead[i] * (it[4] ? 1.04 : 1.6) / 5 + 1) * 5] : null), full = shelf(x); if (want.reduce((n, w) => n + (w ? w[1] : 0), 0) <= full) return want.map(w => w ? w[1] : 0); const c = most(9, n => want.reduce((a, w) => a + (w ? Math.min(w[1], w[0] * n) : 0), 0) <= full); return want.map(w => w ? Math.floor(Math.min(w[1], w[0] * c)) : 0); };
// For a shop that keeps the same level all week: enough for its busier days
const keepWeek = (s, x) => { const a = keepFor(s, x, 2), b = keepFor(s, x, 5); return a.reduce((n, q) => n + q, 0) >= b.reduce((n, q) => n + q, 0) ? a : b; };
// The largest number up to `top` that still fits
const most = (top, fits) => { if (fits(top)) return top; let a = 0, b = top; for (let n = 0; n < 40; n++) { const m = (a + b) / 2; fits(m) ? a = m : b = m; } return a; };
// Shares out limited space or money, so that every item gets the same part of the level it should be at
function share(x, have, space, cash = Infinity, cost = () => 0) { const need = c => x.keep.map((k, i) => Math.max(0, Math.floor(k * c) - have[i])), c = most(1, n => { const q = need(n); return q.reduce((a, b) => a + b, 0) <= space && q.reduce((a, b, i) => a + b * cost(i), 0) <= cash; }); const q = need(c); return q.reduce((a, b) => a + b, 0) <= space ? q : q.map(() => 0); }
// What can wait in a warehouse: things that keep, or stay fresh for three days or more
export const storable = it => it[4] === 0 || it[4] >= 3;
// What the vans will carry each morning, dearest goods first, because those save the most
function vanPlan(s) { let left = s.vans * VAN.load; const goods = { ...s.goods }, out = new Map(), jobs = []; for (const x of s.shops) if (x.from === 'store') { out.set(x.id, x.stock.map(() => 0)); TYPES[x.type].items.forEach((it, i) => { if (isGood(it)) jobs.push([x, i, it[1]]); }); } jobs.sort((a, b) => b[2] - a[2]); const space = new Map(s.shops.map(x => [x.id, shelf(x) - used(x)])); for (const [x, i] of jobs) { const k = x.type + '.' + i, q = Math.max(0, Math.min(x.keep[i] - x.stock[i], space.get(x.id), left, goods[k] || 0)); out.get(x.id)[i] = q; left -= q; space.set(x.id, space.get(x.id) - q); goods[k] = (goods[k] || 0) - q; } return out; }
// Orders everything a shop is short of. Returns what it did. `vans` is what the warehouse will send.
export function restock(s, x, quiet, now, vans) {
  const items = TYPES[x.type].items, coming = items.map((_, i) => s.orders.filter(o => o.shop === x.id && o.i === i).reduce((n, o) => n + o.q, 0)), src = now ? 'cash' : SUPPLIERS[x.from] ? x.from : 'whole', p = SUPPLIERS[src], price = i => items[i][1] * p.cost * deal(s), lines = []; let sum = 0;
  const left = Math.max(0, shelf(x) - used(x) - (now ? 0 : coming.reduce((a, b) => a + b, 0)) - (vans ? vans.reduce((a, b) => a + b, 0) : 0)), have = items.map((it, i) => isGood(it) ? x.stock[i] + (now ? 0 : coming[i]) + (vans ? vans[i] : 0) : Infinity);
  share(x, have, left, quiet ? Math.max(0, s.cash - p.fee - 50) : Infinity, price).forEach((q, i) => { if (q > 0) { lines.push([i, q, r2(q * price(i))]); sum += q * price(i); } });
  if (!lines.length) return 0; if (sum < p.min) return have.some((q, i) => q < x.keep[i] * .4) ? restock(s, x, quiet, true) : 0; if (s.cash < sum + p.fee) { if (quiet) return 0; no('You don’t have enough cash for this order.'); }
  pay(s, sum + p.fee, 'stock'); saves(s, lines.reduce((n, [i, q]) => n + q * items[i][1], 0) - sum - p.fee); for (const [i, q, c] of lines) if (p.days) s.orders.push({ shop: x.id, t: x.type, i, q, due: s.day + p.days, paid: c }); else x.stock[i] += q; return r2(sum + p.fee);
}
// When one item has filled the storage and another has none, the extra goes back to the supplier
function makeRoom(s, x) { const full = shelf(x), sum = x.keep.reduce((a, b) => a + b, 0), c = Math.min(1, full / Math.max(1, sum)), items = TYPES[x.type].items; if (!items.some((it, i) => isGood(it) && x.stock[i] < x.keep[i] * c * .6)) return; let lack = items.reduce((n, it, i) => n + (isGood(it) ? Math.max(0, Math.ceil(x.keep[i] * c) - x.stock[i]) : 0), 0) - (full - used(x)); items.forEach((it, i) => { if (!isGood(it) || lack <= 0) return; const q = Math.min(lack, Math.max(0, x.stock[i] - Math.ceil(x.keep[i] * c))); x.stock[i] -= q; lack -= q; const back = q * it[1] * SUPPLIERS.whole.cost * deal(s); s.cash = r2(s.cash + back); saves(s, back - q * it[1]); }); }
const priceAt = (x, n) => { x.price = TYPES[x.type].items.map(i => usual(x.unit, i) * (1 + n / 100)).map(p => p < 20 ? Math.max(.1, Math.round(p * 10) / 10) : Math.round(p)); };
function newShop(s, unit, type, name) { const t = TYPES[type]; const x = { id: s.next++, unit, type, name: cleanName(name) || t.name, rep: 45, aware: 25, cond: 100, look: 0, till: 0, shelves: 0, ads: 0, boss: 0, stock: t.items.map(() => 0), price: t.items.map(i => usual(unit, i)), keep: [], sold: t.items.map(() => 0), from: 'whole', auto: 1, hours: t.time.map(n => n > 0 ? 1 : 0), day: null, made: s.day }; if (s.level) priceAt(x, s.level); x.keep = keepWeek(s, x); s.shops.push(x); restock(s, x, true, true); if (s.me.shop == null) { s.me.shop = x.id; fitDay(s, x); } return x; }
/* growing faster */
export const buyPrice = r => Math.round((15000 + r.shops.reduce((n, x) => n + setupCost(x.type, x.unit) * 1.5, 0)) / 1000) * 1000;
// The next good shops to open: places that earn well for what they cost, with some variety
export function expandPlan(s, count, budget) {
  const all = [], have = {}, out = []; for (const x of s.shops) have[x.type] = (have[x.type] || 0) + 1;
  for (const u of UNITS) if (canGo(s, cityOf(u.id)) && !taken(s, u.id)) TYPES.forEach((t, type) => { if (!fitsIn(type, u.id)) return; const c = setupCost(type, u.id) + u.rent * 7 + 1000; if (c > budget) return; const { profit } = hope(s, u.id, type); if (profit > 250 && c / profit < 110) all.push({ unit: u.id, d: u.d, type, c, profit, v: profit / Math.pow(c, .55) }); });
  while (out.length < count) { let best = null; for (const o of all) { if (o.gone || o.c * 1.12 > budget) continue; const v = o.v * Math.pow(.88, have[o.type] || 0); if (!best || v > best.v2) best = Object.assign(o, { v2: v }); } if (!best) break; out.push(best); budget -= best.c * 1.12; have[best.type] = (have[best.type] || 0) + 1; for (const o of all) if (o.unit === best.unit || (o.type === best.type && o.d === best.d)) o.gone = 1; }
  return out.map(o => ({ unit: o.unit, type: o.type, c: o.c, profit: o.profit, name: shopName(s, o.type, o.d) }));
}
// A short name such as Florist Bishan, with a number if you have one already
const SHORT = { rice: 'Chicken Rice', tea: 'Bubble Tea', ice: 'Ice Cream', hotel: 'Hotel', mall: 'Mall', court: 'Food Court', car: 'Cars', sing: 'Karaoke' };
function shopName(s, type, d) { const area = DISTRICTS[d].name, first = SHORT[TYPES[type].key] || TYPES[type].name.split(' ')[0]; let name = `${first} ${area}`; if (name.length > 16) name = `${first} ${{ 'Ang Mo Kio': 'AMK', 'Toa Payoh': 'TPY', 'Little India': 'Tekka', 'Tiong Bahru': 'TB' }[area] || area.split(' ')[0]}`; if (name.length > 16) name = first; let n = 1; while (s.shops.some(x => x.name === (n > 1 ? `${name} ${n}` : name))) n++; return n > 1 ? `${name} ${n}` : name; }
function expand(s, count) { const list = expandPlan(s, count, s.cash - growth(s).keep), names = []; for (const o of list) { if (s.cash - o.c < 0) break; act(s, { do: 'open', unit: o.unit, type: o.type, name: o.name }); const x = s.shops[s.shops.length - 1]; if (s.cash >= 400) act(s, { do: 'boss', shop: x.id }); x.ads = 1; names.push(x.name); } return names; }
export const growth = s => s.grow || { auto: 1, keep: 50000, pace: 1 };
/* love and family */
export const love = s => s.me.love || (s.me.love = { want: null, stage: 0, who: null, name: '', bond: 0, since: 0, met: null, due: 0, gift: 0, kids: [] });
export const ageOf = (s, k) => AGES.filter(a => s.day - k.born >= a.from).pop();
const heirs = s => (s.me.love ? s.me.love.kids : []).filter(k => s.day - k.born >= AGES[3].from).length;
// Grown-up children help in the office, which makes it cheaper to run
export const officeCut = s => 1 - Math.min(3, heirs(s)) * .15;
const mine = (s, n) => { if (s.me.wallet < n) no('You need S$' + n.toLocaleString('en-SG') + ' of your own money for that. You can take money from the company on this page.'); s.me.wallet = r2(s.me.wallet - n); };
// What a child costs each day. Your own childcare or tuition centre looks after them for free
export const childCost = (s, k) => { const a = ageOf(s, k), own = key => s.shops.some(x => TYPES[x.type].key === key); return (a === AGES[1] && own('child')) || (a === AGES[2] && own('tutor')) ? 0 : a.cost; };
function romance(s, a) {
  const l = love(s), m = s.me;
  switch (a.do) {
    case 'seek': if (!['her', 'him', 'any', null].includes(a.want)) no('Choose who you would like to meet.'); if (l.stage) no('You’re already with someone.'); l.want = a.want; if (!a.want) l.met = null; return;
    case 'askout': if (!l.met) no('You haven’t met anyone yet.'); if (a.yes) { Object.assign(l, { stage: 1, name: l.met.name, who: l.met.who, bond: 40, since: s.day }); if (!m.plan.includes('date')) m.plan[2] = 'date'; } l.met = null; return;
    case 'gift': if (!l.stage) no('You’re not with anyone yet.'); if (s.day - l.gift < 5 && l.gift) no('Wait a few days before the next gift.'); mine(s, GIFT); l.gift = s.day; l.bond = Math.min(100, l.bond + 10); return;
    case 'propose': if (l.stage !== 1) no('You can’t propose right now.'); if (s.day - l.since < 15 || l.bond < 75) no('It’s too soon. Spend more time together first.'); mine(s, RING); l.stage = 2; l.since2 = s.day; l.bond = Math.min(100, l.bond + 10); return;
    case 'marry': { const w = WEDDINGS[int(a.n, 0, WEDDINGS.length - 1)]; if (l.stage !== 2) no('You need to be engaged first.'); if (m.home < 1) no('You need a home of your own first, such as an HDB flat.'); if (s.day - l.since2 < 7) no('A wedding takes at least a week to plan.'); mine(s, w.cost); l.stage = 3; l.wed = s.day; l.bond = Math.min(100, l.bond + w.bond); for (const k in NEEDS) m.needs[k] = Math.min(100, m.needs[k] + w.bond); return; }
    case 'part': if (l.stage !== 1 && l.stage !== 2) no('You can’t do that now.'); Object.assign(l, { stage: 0, name: '', who: null, bond: 0 }); m.plan = m.plan.map(p => LIFE[p].pair ? 'nap' : p); return;
    case 'baby': if (l.stage !== 3) no('Get married first.'); if (l.due) no('A baby is already on the way.'); if (l.kids.length >= 4) no('Four children is a full house.'); if (l.bond < 60) no('Spend more time together first.'); l.due = s.day + BABY; return;
    case 'kidname': { const k = l.kids[int(a.n, 0, 9)] || no('Choose a child.'); k.name = cleanName(a.name) || k.name; return; }
    case 'dream': { const d = DREAMS[a.k] || no('Choose a dream.'); m.own = m.own || []; if (m.own.includes(a.k)) no('You’ve done that already.'); mine(s, d.cost); m.own.push(a.k); if (a.k === 1 || a.k === 6) for (const k in NEEDS) m.needs[k] = 100; if (a.k === 4) for (const x of s.shops) x.aware = 100; return; }
  }
}
// What happens at home overnight: meeting someone, babies and birthdays
function homeLife(s, rnd, note) {
  const l = love(s), chance = { sing: .16, net: .14, course: .14, kopi: .1, park: .08, movie: .06 }; if (!l.stage && l.want && !l.met && !s.me.ill) for (const p of s.me.plan) if (rnd() < (chance[p] || 0)) { const who = l.want === 'any' ? (rnd() < .5 ? 'her' : 'him') : l.want; l.met = { who, name: any(PEOPLE[who], rnd) }; note(`You met ${l.met.name} today. See the Life page.`); break; }
  if (l.stage && l.stage < 3 && l.bond <= 0) { note(`${l.name} felt forgotten and has left you.`); romance(s, { do: 'part' }); } else if (l.stage === 3 && l.bond < 15) note(`You and ${l.name} are growing apart. Plan some time together.`);
  if (l.due && s.day >= l.due) { const free = KIDS.filter(n => !l.kids.some(k => k.name === n)), name = any(free, rnd); l.kids.push({ name, born: s.day }); l.due = 0; note(`Your baby has arrived! Say hello to ${name}. You can change the name on the Life page.`); }
  for (const k of l.kids) { const days = s.day - k.born, a = AGES.find(q => q.from && q.from === days); if (a) note(a === AGES[1] ? `${k.name} has started preschool.` : a === AGES[2] ? `${k.name} has started school.` : `${k.name} has grown up and joined the family business. Your office now costs less to run.`); }
}
/* shares */
// New buyers pay a little over the company's worth; shareholders want a good deal more to part with theirs. So selling and buying back costs money
const r4 = n => n > .9995 ? 1 : Math.round(n * 1e4) / 1e4;
// For the company: it issues new shares, and everyone's part shrinks. For you: you sell your own
export const shareSale = (s, pct, to) => { const n = pct / 100, w = Math.max(0, worth(s)) * 1.2; return to === 'me' ? { cash: Math.round(w * n), stake: r4(s.stake - n) } : { cash: Math.round(w * n / (1 - n)), stake: r4(s.stake * (1 - n)) }; };
export const shareBuy = (s, pct, by) => { const n = Math.min(pct / 100, 1 - s.stake), cost = Math.round(Math.max(LIST / 4, worth(s)) * 1.5 * n); return { cost, stake: n >= 1 - s.stake - .0005 ? 1 : by === 'me' ? r4(s.stake + n) : r4(s.stake / (1 - n)) }; };
/* decisions */
const neat = n => { const k = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / k) * k; };
function settle(s, k, e) {
  const x = s.shops.find(y => y.id === k.shop), p = s.staff.find(y => y.id === k.staff), up = (o, key, n) => { if (n) o[key] = lim(o[key] + n, 0, 100); };
  if (e.cash < 0) pay(s, -e.cash, 'upkeep'); if (e.firm) s.cash = r2(s.cash + k.cash * e.firm); if (e.mine) s.me.wallet = r2(s.me.wallet + k.mine * e.mine); if (x) { up(x, 'cond', e.cond); up(x, 'rep', e.rep); up(x, 'aware', e.aware); } for (const y of s.shops) { up(y, 'aware', e.all); up(y, 'rep', e.reps); }
  if (p) { if (e.raise) { p.wage = Math.round(p.wage * 1.08); up(p, 'morale', 15); } up(p, 'morale', e.morale); } for (const q of s.staff) { up(q, 'morale', e.morales); if (e.skills) q.skill = Math.min(10, q.skill + e.skills); } for (const key in e.needs || {}) up(s.me.needs, key, e.needs[key]); if (e.bond && love(s).stage) up(love(s), 'bond', e.bond);
}
// Something comes up: a shop manager sees to it, or you are asked
function comesUp(s, rnd, note) {
  s.heard = null;  if (s.day <= 4 || !s.shops.length) return; const roll = rnd();
  if (roll < .13) {
    const n = Math.floor(rnd() * SMALL), about = ASKS[n][0].includes('{staff}'), p = about ? any(s.staff.filter(q => q.shop != null), rnd) : null, x = about ? p && s.shops.find(y => y.id === p.shop) : any(s.shops, rnd); if (!x) return; const k = { n, shop: x.id, staff: p ? p.id : null }; if (!x.boss) { s.ask = k; return; }
    const e = ASKS[n][1][1], yes = s.cash > -(e.cash || 0) * 5 + 500 && (!e.raise || p.wage < 52 + p.skill * 7); settle(s, k, yes ? e : ASKS[n][2][1]); if (yes) note(`The manager of ${x.name} ${HANDLED[n].replace('{staff}', p ? p.name : '')}.`);
  } else if (roll < .24 && s.day > 6) {
    const n = SMALL + Math.floor(rnd() * (ASKS.length - SMALL)), t = ASKS[n][0], l = love(s), kid = l.kids.find(c => ageOf(s, c) === AGES[2]); if (n === s.asked || (t.includes('{love}') && !l.stage) || (t.includes('{kid}') && !kid) || (t.includes('staff') && s.staff.length < 4)) return;
    s.asked = n; s.ask = { n, shop: null, staff: null, cash: neat(lim(worth(s) * .015, 400, 2e6)), mine: neat(lim(s.me.wallet * .05, 80, 5e5)), love: l.name, kid: kid ? kid.name : '' };
  }
}
export function act(s, a, rnd = Math.random) {
  if (s.over) no('This company has closed. Start a new one.'); if (s.ask && a.do !== 'answer') no('Answer the question on the Street page first.');
  switch (a.do) {
    case 'open': { const u = UNITS[a.unit] || no('Choose a place.'), t = TYPES[a.type] || no('Choose a business.'); if (!canGo(s, cityOf(u.id))) no(`Open an office in ${CITIES[cityOf(u.id)].name} first.`); if (taken(s, u.id)) no('That place is taken.'); if (!fitsIn(a.type, u.id)) no(`A ${t.name.toLowerCase()} needs a ${SIZES[t.min].name.toLowerCase()} place or bigger.`); pay(s, setupCost(a.type, u.id) + u.rent * 7, 'new');
      return newShop(s, u.id, a.type, a.name).id; }
    case 'close': { const x = shopOf(s, a.shop); s.cash = r2(s.cash + shopValue(x) * .8); s.shops = s.shops.filter(y => y !== x); for (const p of s.staff) if (p.shop === x.id) { p.shop = null; p.shifts = [0, 0, 0]; } s.orders = s.orders.filter(o => o.shop !== x.id); if (s.me.shop === x.id) s.me.shop = s.shops.length ? s.shops[0].id : null; return; }
    case 'name': shopOf(s, a.shop).name = cleanName(a.name) || no('Enter a name.'); return;
    case 'price': { const x = shopOf(s, a.shop), it = TYPES[x.type].items[a.i] || no('Choose an item.'); const n = +a.n; if (!(n >= it[1] * .5 && n <= usual(x.unit, it) * 4)) no('That price is out of range.'); x.price[a.i] = r2(n); return; }
    case 'keep': { const x = shopOf(s, a.shop); if (!TYPES[x.type].items[a.i]) no('Choose an item.'); x.keep[a.i] = int(a.n, 0, 5000); return; }
    case 'from': { const x = shopOf(s, a.shop); if (!['cash', 'whole', 'store'].includes(a.from)) no('Choose a supplier.'); if (a.from === 'store' && cityOf(x.unit)) no('Your vans can’t drive that far. Shops abroad buy from a local wholesaler.'); if (a.from === 'store' && !(s.store && s.vans)) no('You need a warehouse and a van first.'); x.from = a.from; x.own = a.from === 'store' ? 0 : 1; if (a.from === 'store') x.auto = 1; return; }
    case 'restock': return restock(s, shopOf(s, a.shop), false, true);
    case 'suggest': { const x = shopOf(s, a.shop); x.keep = keepWeek(s, x); return; }
    case 'auto': shopOf(s, a.shop).auto ^= 1; return;
    case 'ads': shopOf(s, a.shop).ads = int(a.n, 0, ADS.length - 1); return;
    case 'hours': { const x = shopOf(s, a.shop), k = int(a.k, 0, 2); if (!canOpen(x.type, k)) no(`This kind of shop doesn’t open in the ${SHIFTS[k].toLowerCase()}.`); if (opens(x, k) && SHIFTS.filter((_, j) => opens(x, j)).length < 2) no('Keep at least one shift open, or close the shop for good.'); x.hours[k] = x.hours[k] ? 0 : 1; if (!x.boss) planWeek(s, x); if (s.me.shop === x.id) fitDay(s, x); return; }
    case 'level': { // every price in one shop, or in all of them, a set amount above or below usual
      const n = int(a.n, -30, 50); if (a.shop == null) { s.level = n; for (const x of s.shops) { delete x.level; priceAt(x, n); } } else { const x = shopOf(s, a.shop); x.level = n; priceAt(x, n); } return; }
    case 'send': { if (!s.mate || s.mate.over) no('There is nobody to send money to.'); const n = int(a.n, 100, 1e9); if (n > s.cash) no('You don’t have that much cash.'); s.cash = r2(s.cash - n); s.sent = (s.sent || 0) + n; return; }
    case 'extend': { const x = shopOf(s, a.shop); if ((x.ext || 0) >= EXTEND) no('There is no more space next door.'); pay(s, extendCost(x), 'new'); x.ext = (x.ext || 0) + 1; x.full = 0; if (x.boss) bossHire(s, x); return; }
    case 'upgrade': { const x = shopOf(s, a.shop); if (!['look', 'till', 'shelves'].includes(a.what)) no('Choose an upgrade.'); if (x[a.what] >= 4) no('That is already at its best.'); pay(s, upgradeCost(x, a.what), 'new'); x[a.what]++; return; }
    case 'clean': { const x = shopOf(s, a.shop); pay(s, 60 + 60 * UNITS[x.unit].size, 'upkeep'); x.cond = 100; return; }
    case 'hire': { const p = s.cands.find(c => c.id === a.id) || no('That person has taken another job.'); if (s.staff.length >= 1800) no('That is enough people for now.'); pay(s, 80, 'staff'); s.cands = s.cands.filter(c => c !== p); s.staff.push(p); if (a.shop != null) place(s, p, shopOf(s, a.shop)); return; }
    case 'agency': pay(s, 180, 'staff'); s.cands = [1, 2, 3, 4, 5].map(() => newStaff(s, rnd, .8)); return;
    case 'move': { const p = staffOf(s, a.id); if (a.shop == null) { p.shop = null; p.shifts = [0, 0, 0]; } else place(s, p, shopOf(s, a.shop)); return; }
    case 'roster': { const p = staffOf(s, a.id), k = int(a.k, 0, 2); if (p.shop == null) no('Choose a shop for them first.'); const x = shopOf(s, p.shop); if (x.boss) no('Your shop manager plans the shifts here.'); if (!p.shifts[k]) { if (p.shifts.filter(Boolean).length >= 2) no('Two shifts a day is the most anyone can work.'); if (s.staff.filter(q => q.shop === p.shop && q.shifts[k]).length >= beds(x) + 1) no('That shift is full.'); } p.shifts[k] ^= 1; return; }
    case 'off': staffOf(s, a.id).off = int(a.d, -1, 6); return;
    case 'week': { const x = shopOf(s, a.shop); if (!teamOf(s, x).length) no('Hire someone first.'); planWeek(s, x); return; }
    case 'train': { const p = staffOf(s, a.id); if (p.skill >= 9.5) no('They know it all already.'); if (p.taught && s.day - p.taught < 4) no('Let them practise for a few days first.'); pay(s, 260, 'staff'); p.skill = r2(Math.min(10, p.skill + 1)); p.morale = lim(p.morale + 5, 0, 100); p.taught = s.day; return; }
    case 'raise': { const p = staffOf(s, a.id); p.wage += 6; p.morale = lim(p.morale + 14, 0, 100); return; }
    case 'fire': { const p = staffOf(s, a.id); pay(s, p.wage * 3, 'staff'); s.staff = s.staff.filter(q => q !== p); return; }
    case 'me': { { const x = shopOf(s, a.shop); if (cityOf(x.unit)) no('That shop is too far away to work in yourself.'); s.me.shop = x.id; fitDay(s, x); } return; }
    case 'seek': case 'askout': case 'gift': case 'propose': case 'marry': case 'part': case 'baby': case 'kidname': case 'dream': return romance(s, a);
    case 'expand': { if (!s.team.grow) no('Hire an expansion manager first.'); const names = expand(s, int(a.n, 1, 10)); if (!names.length) no('There isn’t enough cash above what you want to keep, or no good place is free.'); return names.length === 1 ? `${names[0]} is open.` : `${names.length} new shops are open.`; }
    case 'care': s.care = { auto: a.auto ? 1 : 0, all: a.all ? 1 : 0, keep: int(a.keep, 0, 1e8) }; return;
    case 'grow': s.grow = { auto: a.auto ? 1 : 0, keep: int(a.keep, 0, 1e8), pace: int(a.pace, 1, 3) }; return;
    case 'city': { const c = CITIES[a.n]; if (!c || !a.n) no('Choose a city.'); if (canGo(s, a.n)) no('You already have an office there.'); if (worth(s) < c.worth) no(`Your company must be worth S$${c.worth.toLocaleString('en-SG')} to go to ${c.name}.`); pay(s, c.cost, 'new'); s.cities = [...(s.cities || []), a.n]; return; }
    case 'buyout': { const r = s.rivals.find(q => q.name === a.name && !q.human) || no('That company is gone.'); if (!canGo(s, r.city || 0)) no(`Open an office in ${CITIES[r.city].name} first.`); const c = buyPrice(r); pay(s, c, 'new'); s.rivals = s.rivals.filter(q => q !== r); s.gone = [...(s.gone || []), r.name]; s.bought = (s.bought || 0) + 1; for (const o of r.shops) { const x = newShop(s, o.unit, o.type, shopName(s, o.type, UNITS[o.unit].d)); x.rep = Math.round(o.rep); x.aware = Math.round(o.aware); x.ads = 1; x.boss = 1; bossHire(s, x); } return `${r.name} is yours.`; }
    case 'plan': if (!LIFE[a.act]) no('Choose something to do.'); if (LIFE[a.act].pair && !love(s).stage) no('You need someone to go with first.'); s.me.plan[int(a.k, 0, 2)] = a.act; return;
    case 'meal': { const m = MEALS[int(a.n, 0, MEALS.length - 1)]; if (m.home && !s.me.home) no('A rented room has no kitchen. You need your own flat to cook.'); s.me.meal = MEALS.indexOf(m); return; }
    case 'home': { const n = int(a.n, 0, HOMES.length - 1); if (HOMES[n].cost > HOMES[s.me.home].cost) { const c = HOMES[n].cost * 10; if (s.me.wallet < c) no('You need S$' + c.toLocaleString('en-SG') + ' of your own money for the deposit.'); s.me.wallet = r2(s.me.wallet - c); } s.me.home = n; if (!n && MEALS[s.me.meal].home) s.me.meal = 2; return; }
    case 'pay': s.me.pay = int(a.n, 0, 1e6); return;
    case 'draw': { const n = int(a.n, 1, 1e9); if (s.cash - n < 0) no('The company doesn’t have that much cash.'); s.cash = r2(s.cash - n); s.drawn = (s.drawn || 0) + n; s.me.wallet = r2(s.me.wallet + n * s.stake); return; }
    case 'put': { const n = int(a.n, 1, 1e9); if (s.me.wallet < n) no('You don’t have that much of your own money.'); s.me.wallet = r2(s.me.wallet - n); s.cash = r2(s.cash + n); return; }
    case 'list': { if (s.stake < 1) no('Your company is already listed.'); if (worth(s) < LIST) no('Your company must be worth S$' + LIST.toLocaleString('en-SG') + ' to list.'); const n = int(a.n, 10, 40) / 100; s.cash = r2(s.cash + worth(s) * 1.6 * n * .95 / (1 - n * .5)); s.stake = 1 - n; return; }
    case 'boss': { const x = shopOf(s, a.shop); if (!x.boss) pay(s, 400, 'staff'); x.boss ^= 1; if (!x.boss) { planWeek(s, x); return; } restDays(s, x); const l = bossHire(s, x); return l.length ? `Your manager has started and hired ${listed(l)}.` : teamOf(s, x).length < teamNeed(s, x) ? `Your manager has started, but the company needs S$${HIRE + KEEP} in cash to hire anyone.` : 'Your manager has started.'; }
    case 'loan': { const n = int(a.n, -1e9, 1e9); if (n > 0) { if (s.loan + n > maxLoan(s)) no('The bank will lend you up to S$' + maxLoan(s).toLocaleString('en-SG') + ' in all.'); s.loan += n; s.cash += n; } else { const q = Math.min(-n, s.loan); if (s.cash < q) no('You don’t have enough cash.'); s.loan -= q; s.cash = r2(s.cash - q); } return; }
    case 'office': s.office = !s.office; if (s.office) pay(s, 1500, 'new'); else s.team = { buyer: false, hr: false, price: false }; return;
    case 'team': if (!TEAM[a.who]) no('Choose a manager.'); if (!s.office) no('Open an office first.'); if (a.who === 'ware' && !s.store) no('Rent a warehouse first, on this page.'); if (a.who === 'grow' && !s.team.grow && worth(s) < GROW) no(`An expansion manager joins once your company is worth S$${GROW.toLocaleString('en-SG')}.`); s.team[a.who] = !s.team[a.who]; return;
    case 'store': { const n = int(a.n, 0, 3); if (n === s.store) return; if (STORES[n] ? stockOf(s) > STORES[n].room : stockOf(s) > 0) no('Clear the stock first. It won’t fit.'); if (n > s.store) pay(s, STORES[n].rent * 10, 'new'); s.store = n; if (!n) s.team.ware = false; if (!n) for (const x of s.shops) if (x.from === 'store') x.from = 'whole'; return; }
    case 'van': if (a.n > 0) { if (!s.store) no('Rent a warehouse first.'); if (s.vans >= 12) no('Twelve vans is plenty.'); pay(s, VAN.price, 'new'); s.vans++; } else if (s.vans) { s.vans--; s.cash += VAN.price * .6; if (!s.vans) for (const x of s.shops) if (x.from === 'store') x.from = 'whole'; } return;
    case 'import': { const it = (TYPES[a.t] || no('Choose an item.')).items[a.i]; if (!it || it[4] < 0 || (it[4] && it[4] < 3)) no('That doesn’t keep long enough to import.'); if (!s.store) no('Rent a warehouse first.'); const q = int(a.q, 1, 45000), p = SUPPLIERS[a.from === 'whole' ? 'whole' : 'port'], c = q * it[1] * p.cost * deal(s); if (c < p.min) no(`${p.name} needs an order of at least S$${p.min.toLocaleString('en-SG')}.`);
      if (stockOf(s) + s.orders.filter(o => o.shop === 'store').reduce((n, o) => n + o.q, 0) + q > room(s)) no('Your warehouse doesn’t have room for that.'); pay(s, c + p.fee, 'stock'); saves(s, q * it[1] - c - p.fee); s.orders.push({ shop: 'store', t: a.t, i: a.i, q, due: s.day + p.days, paid: r2(c) }); return; }
    case 'answer': { const k = s.ask; if (!k) return; const e = ASKS[k.n][a.yes ? 1 : 2][1]; if (e.firm < 0 && s.cash < k.cash * -e.firm) no('The company doesn’t have enough cash for that.'); if (e.mine < 0 && s.me.wallet < k.mine * -e.mine) no('You don’t have enough money of your own for that.');
      settle(s, k, e); s.heard = null; if (e.chance) { const [p, good, told, bad, sad] = e.chance, won = rnd() < p; settle(s, k, won ? good : bad); s.heard = won ? told : sad; } s.ask = null; return; }
    case 'sell': { const o = shareSale(s, int(a.n, 1, 49), a.to); if (s.stake >= 1) no('List your company first.'); if (o.stake < .51) no('You must keep at least 51%, or you would lose control of the company.'); if (a.to === 'me') s.me.wallet = r2(s.me.wallet + o.cash); else s.cash = r2(s.cash + o.cash); s.stake = o.stake; return; }
    case 'buyback': { if (s.stake >= 1) no('You already own all of it.'); const o = shareBuy(s, a.all ? 100 : int(a.n, 1, 100), a.by); if (a.by === 'me') mine(s, o.cost); else pay(s, o.cost, 'new'); s.stake = o.stake; if (s.stake === 1) s.bought1 = 1; return; }
    default: no('Unknown move.');
  }
}
// Moves your own working hours to when the shop is open
function fitDay(s, x) { const m = s.me; let moved = 0; m.plan = m.plan.map((a, k) => a === 'work' && !opens(x, k) ? (moved++, 'nap') : a); for (let k = 0; k < 3 && moved; k++) if (opens(x, k) && m.plan[k] === 'nap') { m.plan[k] = 'work'; moved--; } }
// Brings a company saved under older rules up to date
// Each city abroad has a company of its own, there from the start. Worked out without luck, so that the page and the server agree
function locals(s) { CITIES.forEach((c, n) => { if (!n || (s.gone || []).includes(c.rival) || s.rivals.some(r => r.name === c.rival)) return; let seed = n * 7907 + 13; const luck = () => (seed = seed * 48271 % 2147483647) / 2147483647, r = { name: c.rival, city: n, worth: 4e6 * DISTRICTS.find(d => d.city === n).fit, shops: [] }; luck(); s.rivals.push(r); for (let k = 0; k < 4; k++) openRival(s, r, luck); }); }
export function mend(s) { locals(s); love(s); { const k = s.ask, x = k && k.n < SMALL && s.shops.find(y => y.id === k.shop); if (x && x.boss) s.ask = null; } // managers see to these now
  s.start = s.start || '2026-12-31'; for (const x of s.shops) if (SHIFTS.some((_, k) => x.hours[k] && !canOpen(x.type, k))) { x.hours = x.hours.map((n, k) => n && canOpen(x.type, k) ? 1 : 0); if (!x.hours.includes(1)) x.hours = TYPES[x.type].time.map(n => n > 0 ? 1 : 0); if (teamOf(s, x).length) planWeek(s, x); if (s.me.shop === x.id) fitDay(s, x); } if (!s.over) for (const x of s.shops) if (x.boss && !teamOf(s, x).length) bossHire(s, x); return s; }
function place(s, p, x) { p.shop = x.id; p.shifts = [0, 0, 0]; const need = SHIFTS.map((_, k) => (opens(x, k) ? 1 : 0) * (beds(x) - s.staff.filter(q => q.shop === x.id && q !== p && q.shifts[k]).length - (helping(s, x, k) ? 1 : 0)) * (.6 + TYPES[x.type].time[k])); [...need.keys()].sort((a, b) => need[b] - need[a]).slice(0, 2).forEach(k => { if (need[k] > 0) p.shifts[k] = 1; }); p.off = restDay(s, x, p); }

// Plays a list of moves on a saved company, then perhaps runs the day. Stops at the first move that isn't allowed.
export function replay(s, moves, run, rnd = Math.random, world) {
  let error; mend(s); for (const a of moves) { const was = JSON.stringify(s); try { act(s, a, rnd); } catch (e) { if (!(e instanceof Oops)) throw e; s = JSON.parse(was); error = e.message; break; } }
  if (run && !error) runDay(s, rnd, world); return { s, error };
}
/* a day */
export function runDay(s, rnd = Math.random, world) {
  if (s.over) no('This company has closed. Start a new one.'); if (s.ask) no('Answer the question on the Street page first.');
  const day = weekday(s), rep = { day: s.day, sky: s.sky, sales: 0, goods: 0, wages: 0, rent: 0, ads: 0, other: 0, waste: 0, tax: 0, shops: [], notes: [], reward: [] }, note = t => rep.notes.push(t), start = s.cash;
  if (s.team.hr) hrWork(s, rnd, note);
  for (const x of s.shops) if (x.boss) bossWork(s, x, note); vansOut(s); for (const x of s.shops) if (x.boss) moreRoom(s, x, note); for (const x of s.shops) if (x.boss || s.team.buyer) makeRoom(s, x); for (const x of s.shops) if (x.boss || s.team.buyer || (s.team.ware && x.from === 'store')) { const today = forecast(s, x, day); if (!x.stock.some((q, i) => q < today[i] * .97 - 2)) continue; const usual = x.keep, far = x.stock.some((q, i) => q < today[i] * .75); x.keep = usual.map((k, i) => Math.max(k, Math.ceil(today[i]))); if (restock(s, x, true, true) && far) note(`${x.name} was low on stock this morning, so the ${x.boss ? 'manager' : 'buyer'} went to the cash and carry.`); x.keep = usual; } const mood = wellbeing(s), hands = mySkill(s); const sick = new Set(); for (const p of s.staff) if (rnd() < (p.morale < 35 ? .06 : .02)) sick.add(p.id); for (const x of s.shops) if (x.boss) { const plan = managed(s, x, day, sick); for (const p of teamOf(s, x)) p.shifts = plan.get(p.id) || [0, 0, 0]; }
  for (const x of s.shops) {
    const t = TYPES[x.type], u = UNITS[x.unit], me = { id: x.id, type: x.type, came: 0, served: 0, sales: 0, cost: 0, wages: 0, queue: 0, empty: 0, shut: 0, waste: 0, sold: t.items.map(() => 0), ask: t.items.map(() => 0) }, max = beds(x); let skillSum = 0, heads = 0;
    for (let k = 0; k < 3; k++) {
      if (!opens(x, k)) continue; const mine = helping(s, x, k), team = crew(s, x, k, day).filter(p => !sick.has(p.id)).slice(0, max - (mine ? 1 : 0)); const cap = team.reduce((n, p) => n + pace(x, p.skill * (.7 + p.morale / 230)), 0) + (mine ? pace(x, hands) : 0), n0 = team.length + (mine ? 1 : 0);
      for (const p of team) { me.wages += Math.round(p.wage * teamPay(x.unit)); skillSum += p.skill; heads++; p.week++; } if (mine) { skillSum += hands; heads++; }
      const come = Math.round(expect(s, x, k, day) * (.9 + rnd() * .2)); me.came += come; if (!n0) { me.shut += come; continue; }
      const keen = Math.round(come * stay(x)); me.dear = (me.dear || 0) + come - keen; let slots = Math.round(cap), missing = 0, bought = 0; t.items.forEach((it, i) => { const want = Math.round(come * it[3] / 10 * wish(x.unit, it, x.price[i])); const can = Math.max(0, Math.round(want * Math.min(1, slots / Math.max(1, keen)))), got = isGood(it) ? Math.min(can, Math.floor(x.stock[i])) : can; if (isGood(it)) x.stock[i] -= got; missing += can - got; bought += got; me.sold[i] += got; me.ask[i] += can; me.sales += got * x.price[i]; me.cost += got * it[1] * (isGood(it) ? 0 : 1); rep.goods += isGood(it) ? got * it[1] : 0; });
      const inDoor = Math.min(keen, slots); me.queue += keen - inDoor; me.empty += missing; me.served += Math.min(inDoor, bought);
    }
    const avg = heads ? skillSum / heads : 0, value = t.items.reduce((n, it, i) => n + usual(x.unit, it) / x.price[i], 0) / t.items.length, lost = me.came ? (me.queue + me.empty * .6 + me.shut) / me.came : 0;
    const goal = lim(38 + avg * 3.6 + x.look * 5 + (value - 1) * 45 + (x.cond - 60) * .22 - lost * 45 + (mood - 55) * .06, 5, 98); if (me.came) x.rep = r2(x.rep + (goal - x.rep) * .13); x.aware = r2(lim(x.aware + ADS[x.ads].up + 2 + me.served / 90 - x.aware * .085, 5, 100)); x.cond = r2(lim(x.cond - 1.6 - me.served / 260, 0, 100));
    if (x.cond < 30 && rnd() < .15) { s.cash -= 400; rep.other += 400; x.rep = lim(x.rep - 8, 0, 100); note(`${x.name} failed a cleanliness check and was fined S$400.`); }
    t.items.forEach((it, i) => { { const q = me.ask[i] / (weekend(day) ? DISTRICTS[u.d].end : 1); x.sold[i] = Math.round(x.sold[i] ? x.sold[i] + (q - x.sold[i]) * (q > x.sold[i] ? .7 : .35) : q); } if (it[4] > 0) { const bad = it[4] === 1 ? x.stock[i] : Math.floor(x.stock[i] / it[4]); x.stock[i] -= bad; rep.waste += bad * it[1]; me.waste += bad * it[1]; } });
    me.wages += x.boss ? Math.round(BOSS * teamPay(x.unit)) : 0; me.rent = rentOf(x); x.full = me.queue > me.came * .15 ? (x.full || 0) + 1 : 0; x.slow = me.queue > me.came * .05 ? (x.slow || 0) + 1 : 0; me.ads = ADS[x.ads].cost; me.profit = Math.round(me.sales - me.cost - me.wages - me.rent - me.ads - me.sold.reduce((n, q, i) => n + (isGood(t.items[i]) ? q * t.items[i][1] : 0), 0)); s.cash = r2(s.cash + me.sales - me.cost - me.wages - me.rent - me.ads);
    rep.sales += me.sales; rep.wages += me.wages; rep.rent += me.rent; rep.ads += me.ads; rep.goods += me.cost; me.sales = Math.round(me.sales); x.day = me; x.run = [...(x.run || []), me.profit].slice(-14); rep.shops.push(me); if (s.team.price) priceWork(s, x, me, t);
  }
  const fixed = Math.round(((s.office ? OFFICE : 0) + Object.keys(TEAM).reduce((n, k) => n + (s.team[k] ? TEAM[k].wage : 0), 0)) * officeCut(s)) + (s.cities || []).reduce((n, c) => n + CITIES[c].day, 0) + (STORES[s.store] ? STORES[s.store].rent : 0) + s.vans * VAN.day + s.me.pay, interest = Math.round(s.loan * .0012 + (s.cash < 0 ? -s.cash * .02 : 0)); s.cash = r2(s.cash - fixed - interest); rep.other += fixed + interest;
  for (const p of s.staff) { if (p.shop == null) { s.cash -= 20; rep.other += 20; } const rest = p.off === day || p.shop == null, hard = load(p) > 11; p.morale = lim(p.morale + (sick.has(p.id) ? 2 : rest ? 3 : hard ? -.45 : .5) - (p.off < 0 ? .5 : 0) + (p.wage < 48 + p.skill * 7 ? -.9 : 0), 0, 100); if (p.shop != null && p.off !== day) p.skill = r2(Math.min(10, p.skill + .015)); }
  for (const p of s.staff.filter(q => q.morale < 18 && rnd() < .3)) { s.staff = s.staff.filter(q => q !== p); note(`${p.name} was unhappy and has quit.`); } if (sick.size) note(sick.size === 1 ? `${s.staff.find(p => sick.has(p.id))?.name || 'Someone'} was off sick.` : `${sick.size} people were off sick.`);
  rep.saved = Math.round(s.saved || 0); s.saved = 0; const profit = Math.round(rep.sales + rep.saved - rep.goods - rep.wages - rep.rent - rep.ads - rep.other - rep.waste); rep.profit = profit; s.best = Math.max(s.best, profit); s.week += profit; if (day === 6) { rep.tax = Math.max(0, Math.round(s.week * .09)); s.cash -= rep.tax; if (rep.tax) note(`Weekly tax of S$${rep.tax.toLocaleString('en-SG')} paid.`); s.week = 0; for (const p of s.staff) p.week = 0; }
  for (const x of s.shops) { if (x.boss) { tidy(s, x); moreRoom(s, x, note); } if (s.team.buyer || x.boss) x.keep = keepFor(s, x, (day + 1) % 7); } if (s.team.ware && s.store) wareWork(s, note); const plan = vanPlan(s); for (const x of s.shops) { if ((x.auto || x.boss || s.team.buyer || (s.team.ware && x.from === 'store')) && !restock(s, x, true, false, plan.get(x.id)) && x.stock.some((q, i) => q < x.keep[i] * .3) && s.cash < 300) note(`${x.name} couldn’t order stock because cash is low.`); }
  improve(s, note); if (s.team.grow && growth(s).auto) { const names = expand(s, growth(s).pace); if (names.length) note(`Your expansion manager opened ${listed(names)}.`); }
  live(s, rep, note); homeLife(s, rnd, note); if (!s.books.length || day === 0) s.books = [...s.books, { from: s.day, sales: 0, goods: 0, saved: 0, wages: 0, rent: 0, ads: 0, other: 0, waste: 0, tax: 0, profit: 0 }].slice(-8); { const b = s.books[s.books.length - 1]; for (const k in b) if (k !== 'from') b[k] = Math.round(b[k] + rep[k]); }
  s.day++; for (const o of s.orders.filter(q => q.due <= s.day)) { if (rnd() < .025 && !o.late) { o.due++; o.late = 1; note('A delivery is running a day late.'); continue; } arrive(s, o); s.orders = s.orders.filter(q => q !== o); }
  // In a game for two, whoever gets to a day first decides the city's day, and the other finds it the same
  const city = world && world[s.day]; if (city) { const used = new Set([...s.shops, ...s.rivals.filter(r => r.human).flatMap(r => r.shops)].map(x => x.unit)); s.rivals = [...JSON.parse(JSON.stringify(city.rivals)).filter(r => !(s.gone || []).includes(r.name)).map(r => ({ ...r, shops: r.shops.filter(x => !used.has(x.unit)) })), ...s.rivals.filter(r => r.human)]; s.news = city.news.map(e => ({ ...e })); s.sky = city.sky; city.notes.forEach(note); }
  else { const all = note, notes = []; { const note = t => { all(t); notes.push(t); }; rivalsDay(s, rnd, note); s.news = s.news.map(e => ({ ...e, days: e.days - 1 })).filter(e => e.days > 0); if (!s.news.length && rnd() < .11) { const e = any(NEWS, rnd); s.news.push({ ...e }); note(e.text); } s.sky = nextSky(s, rnd); } if (world) world[s.day] = JSON.parse(JSON.stringify({ rivals: s.rivals.filter(r => !r.human), news: s.news, sky: s.sky, notes: notes.filter(t => !/ has cut prices near /.test(t)) })); }
  { const now = season(s), was = season(s, s.day - 1), off = holiday(s); if (now[1] !== was[1]) note(`The ${now[1].toLowerCase()} has begun. ${now[4]}`); if (off) note(`Tomorrow is ${off}. Offices are shut and families are out.`); }
  comesUp(s, rnd, note);
  if ((s.day - 1) % 3 === 0) s.cands = [1, 2, 3, 4].map(() => newStaff(s, rnd)); const w = worth(s); GOALS.forEach((g, k) => { if (!s.done.includes(k) && g[2](s, w)) { s.done.push(k); if (g[3]) s.me.wallet = r2(s.me.wallet + g[1]); else s.cash += g[1]; rep.reward.push([g[0], g[1]]); } });
  if (s.cash < 0) { s.red++; if (s.red >= 6) { s.over = true; note('The bank has closed your company.'); } else note(`You’re overdrawn. Get back above zero within ${6 - s.red} day${s.red === 5 ? '' : 's'}.`); } else s.red = 0;
  s.hist = [...s.hist, [rep.day, worth(s), profit]].slice(-120); for (const m of [30, 100]) if (rep.day === m) s.marks[m] = wealth(s); for (const k of ['sales', 'goods', 'wages', 'rent', 'ads', 'other', 'waste']) rep[k] = Math.round(rep[k]); rep.cash = Math.round(s.cash - start); rep.bills = s.bills || {}; s.bills = {}; s.spent = 0; s.last = rep; return rep;
}
// A shop manager fills the whole team at once: spare staff first, then people looking for work, then people they know.
// No luck from outside here, so that the page and the server always choose the same people.
export const HIRE = 80, KEEP = 100, TIDY = 75; // TIDY: a manager cleans the shop when it falls below this
function tidy(s, x) { const cost = 60 + 60 * UNITS[x.unit].size; if (x.cond >= TIDY || s.cash < cost + KEEP) return; s.cash = r2(s.cash - cost); s.bills = { ...(s.bills || {}), upkeep: ((s.bills || {}).upkeep || 0) + cost }; x.cond = 100; }
function bossHire(s, x) {
  const names = []; for (let n = 0; n < 40 && teamOf(s, x).length < teamNeed(s, x); n++) {
    let p = s.staff.filter(q => q.shop == null).sort((a, b) => b.skill - a.skill)[0];
    if (!p) { if (s.cash < HIRE + KEEP || s.staff.length >= 1800) break; let seed = s.next * 7919 + s.day * 104729 + 1; const luck = () => (seed = seed * 48271 % 2147483647) / 2147483647; luck(); p = [...s.cands].sort((a, b) => b.skill - a.skill)[0] || newStaff(s, luck); s.cash = r2(s.cash - HIRE); s.bills = { ...(s.bills || {}), staff: ((s.bills || {}).staff || 0) + HIRE }; s.cands = s.cands.filter(c => c !== p); s.staff.push(p); }
    place(s, p, x); names.push(p.name);
  } if (names.length) restDays(s, x); return names;
}
// A manager buys more storage when a busy day no longer fits, if the company can easily afford it
export const tight = (s, x) => Math.max(...[2, 5].map(d => forecast(s, x, d, true).reduce((a, b) => a + b, 0))) > shelf(x) * .97;
function moreRoom(s, x, note) { let spent = 0; while (x.shelves < 4 && tight(s, x)) { const cost = upgradeCost(x, 'shelves'); if (s.cash < cost * 3) break; s.cash = r2(s.cash - cost); s.bills = { ...(s.bills || {}), upkeep: ((s.bills || {}).upkeep || 0) + cost }; x.shelves++; spent += cost; } if (spent) note(`The manager of ${x.name} bought more storage for S$${spent.toLocaleString('en-SG')}, because a busy day no longer fitted.`); }
const listed = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0];
// Shop managers improve their own shops, one step a night: faster service while there is a queue, a nicer shopfront when there isn't,
// and more space once a shop is full. Only when it should pay for itself within a month (or everything, if the owner wants), and never with the cash you want to keep
// Roughly what an upgrade adds to a day's profit: more of the queue served, or more customers coming in
function adds(s, x, what) {
  const d = x.day, t = TYPES[x.type]; if (!d || !d.served) return 0; const each = (d.sales - d.sold.reduce((n, q, i) => n + q * t.items[i][1], 0)) / d.served;
  if (what !== 'look') { const more = Math.min(d.queue, d.served * (what === 'ext' ? .5 / wing(x) : .18 / (1 + .18 * x.till))); return more * each * .85 - (what === 'ext' ? UNITS[x.unit].rent * .5 + d.wages * .5 / wing(x) : 0); }
  const sum = y => [0, 1, 2].reduce((n, k) => n + (opens(y, k) ? expect(s, y, k, weekday(s)) : 0), 0), now = sum(x); return now ? d.served * each * (sum({ ...x, look: x.look + 1, rep: Math.min(98, x.rep + 4.5) }) / now - 1) * .85 : 0;
}
export const care = s => s.care || { auto: 1, keep: 20000 };
function improve(s, note) {
  const c = care(s), list = [], up = [], big = []; if (!c.auto) return; let spent = 0;
  for (const x of s.shops) {
    if (c.all && x.boss) { const what = x.look < x.till ? 'look' : x.till < 4 ? 'till' : x.full >= 4 && (x.ext || 0) < EXTEND ? 'ext' : null; if (what) { const cost = what === 'ext' ? extendCost(x) : upgradeCost(x, what); list.push({ x, what, cost, days: cost / 1e5 }); } continue; }
    const last = (x.run || []).slice(-7), gain = last.reduce((a, b) => a + b, 0) / Math.max(1, last.length); if (!x.boss || last.length < 3 || gain <= 0) continue;
    const what = x.slow >= 2 ? (x.till < 4 ? 'till' : x.full >= 4 && (x.ext || 0) < EXTEND ? 'ext' : null) : !x.slow && x.look < 4 ? 'look' : null; if (!what) continue;
    const cost = what === 'ext' ? extendCost(x) : upgradeCost(x, what), days = cost / Math.max(1, adds(s, x, what)); if (days < 30) list.push({ x, what, cost, days });
  }
  for (const o of list.sort((a, b) => a.days - b.days)) { if (s.cash - o.cost < c.keep) continue; act(s, o.what === 'ext' ? { do: 'extend', shop: o.x.id } : { do: 'upgrade', shop: o.x.id, what: o.what }); spent += o.cost; (o.what === 'ext' ? big : up).push(o.x.name); }
  const say = l => l.length > 3 ? `${l.length} shops` : listed(l), did = [up.length && `improved ${say(up)}`, big.length && `extended ${say(big)}`].filter(Boolean); if (did.length) note(`Your shop managers ${did.join(' and ')}, for S$${spent.toLocaleString('en-SG')}.`);
}
function bossWork(s, x, note) { const names = bossHire(s, x); if (names.length) note(`The manager of ${x.name} hired ${listed(names)}.`); else if (teamOf(s, x).length < teamNeed(s, x)) note(`The manager of ${x.name} needs more staff but there isn’t enough cash to hire.`); tidy(s, x); }
export function live(s, rep, note) { // your own day: work, meals, sleep and time with people
  const m = s.me, n = m.needs, was = { ...n }, add = o => { for (const k in NEEDS) if (o[k]) n[k] += o[k]; }; let cost = HOMES[m.home].cost + MEALS[m.meal].cost; m.wallet += m.pay; n.food -= 45; n.social -= 13; n.fun -= 14; n.rest += 28 + HOMES[m.home].lv * 4; n.fun += HOMES[m.home].lv * 1.5; add(MEALS[m.meal]); add(HOMES[m.home]);
  const l = love(s), kidsNow = l.kids; if (l.stage === 3) add({ social: l.bond > 30 ? 6 : -4, food: 4 }); for (const k of kidsNow) { cost += childCost(s, k); add(ageOf(s, k)); } for (const k of m.own || []) { cost += DREAMS[k].day || 0; add(DREAMS[k]); } if (l.stage) l.bond += (MEALS[m.meal].bond || 0) + (HOMES[m.home].bond || 0) - (l.stage === 3 ? 2 : 3);
  if (!m.ill) for (const [j, k] of m.plan.entries()) { const a = LIFE[k]; if (k === 'work' && (m.shop == null || !opens(s.shops.find(x => x.id === m.shop), j))) { n.rest += 8; continue; } if (cost + a.cost > m.wallet) { n.rest += 6; rep.broke = true; continue; } cost += a.cost; add(a); if (a.bond && l.stage) l.bond += a.bond; if (a.skill) m.skill = r2(Math.min(10, m.skill + a.skill)); if (a.aware) for (const x of s.shops) x.aware = lim(x.aware + a.aware, 0, 100); } else { n.rest += 25; n.food += 15; }
  l.bond = Math.round(lim(l.bond, 0, 100)); m.wallet = r2(m.wallet - cost); if (rep.broke) note('You ran out of your own money, so you stayed home. Raise your pay on the Life page.'); if (m.wallet < 0) { m.wallet = 0; m.meal = Math.min(m.meal, 1); if (m.home) { m.home--; note('You couldn’t pay for your home, so you moved somewhere cheaper.'); } } for (const k in n) n[k] = Math.round(lim(n[k], 0, 100));
  m.ill = 0; const low = Object.keys(n).filter(k => n[k] <= SICK); if (low.length) { m.ill = 1; m.wallet = Math.max(0, r2(m.wallet - BILL)); for (const k of low) n[k] = 30; note(`You burnt out from too little ${low.map(k => NEEDS[k].toLowerCase()).join(' and ')}. The clinic says to rest tomorrow.`); } rep.life = Object.fromEntries(Object.keys(n).map(k => [k, n[k] - was[k]])); rep.lived = Math.round(cost); rep.pay = m.pay;
}
function arrive(s, o) { if (o.shop === 'store') { const k = o.t + '.' + o.i; s.goods[k] = (s.goods[k] || 0) + Math.min(o.q, Math.max(0, room(s) - stockOf(s))); } else { const x = s.shops.find(y => y.id === o.shop); if (x) x.stock[o.i] += Math.min(o.q, Math.max(0, shelf(x) - used(x))); } }
function vansOut(s) { const plan = vanPlan(s); for (const x of s.shops) if (plan.has(x.id)) plan.get(x.id).forEach((q, i) => { if (!q) return; const k = x.type + '.' + i; x.stock[i] += q; s.goods[k] -= q; if (s.goods[k] <= 0) delete s.goods[k]; }); }
// What the shops use of each storable item on a good day, dearest first
// The most the shops may sell of those items in one day, which the vans have to carry
export const carry = (s, shops) => Math.max(...[2, 5].map(d => shops.reduce((n, x) => { const f = forecast(s, x, d, true); return n + TYPES[x.type].items.reduce((m, it, i) => m + (isGood(it) && storable(it) ? f[i] : 0), 0); }, 0)));
export const usage = (s, shops) => { const use = {}; for (const x of shops) { const a = forecast(s, x, 2, true), b = forecast(s, x, 5, true); TYPES[x.type].items.forEach((it, i) => { if (!isGood(it) || !storable(it)) return; const k = x.type + '.' + i; use[k] = (use[k] || 0) + (a[i] * 5 + b[i] * 2) / 7 * .9; }); } return Object.entries(use).filter(([, q]) => q >= 1).map(([k, q]) => { const [t, i] = k.split('.'); return { k, t: +t, i: +i, q, cost: TYPES[t].items[i][1] }; }).sort((a, b) => b.cost - a.cost); };
export const COVER = 7; // days of stock a warehouse manager aims for: four on the way, three to spare
// The warehouse and vans that suit the shops, and what they would save each day after all costs
export function wareAdvice(s) {
  const near = s.shops.filter(x => !cityOf(x.unit)), use = usage(s, near), items = use.reduce((n, u) => n + u.q, 0), saving = use.reduce((n, u) => n + u.q * u.cost, 0) * (SUPPLIERS.whole.cost - SUPPLIERS.port.cost) * deal(s), most_ = near.length ? carry(s, near) : 0, vans = Math.max(1, Math.ceil(most_ / VAN.load)); let size = STORES.findIndex(o => o && o.room >= items * COVER); const full = size < 0 ? STORES[3].room / (items * COVER) : 1; if (size < 0) size = 3;
  return { size, vans: Math.ceil(vans * full), most: Math.round(most_), days: items ? room(s) / items : 0, net: Math.round(saving * full - STORES[size].rent - Math.ceil(vans * full) * VAN.day - TEAM.ware.wage - SUPPLIERS.port.fee / 2 - (s.office ? 0 : OFFICE)) };
}
// The warehouse manager's evening: send every shop to the warehouse, buy vans, and order one shipment of everything that runs low
function wareWork(s, note) {
  for (const x of s.shops) if (s.vans && !x.own && !cityOf(x.unit) && x.from !== 'store' && TYPES[x.type].items.some(it => isGood(it) && storable(it))) x.from = 'store';
  const use = usage(s, s.shops.filter(x => !x.own && !cityOf(x.unit))), total = use.reduce((n, u) => n + u.q, 0), safe = 1500 + s.shops.length * 500; if (!total) return;
  const wantVans = Math.min(12, Math.max(1, Math.ceil(Math.min(carry(s, s.shops.filter(x => !x.own && !cityOf(x.unit))), room(s) / 4) / VAN.load))); let bought = 0; while (s.vans < wantVans && s.cash > VAN.price + safe * 2) { s.cash = r2(s.cash - VAN.price); s.vans++; bought++; } if (bought) note(`Your warehouse manager bought ${bought === 1 ? 'a van' : bought + ' vans'}.`); if (!s.vans) return;
  const p = SUPPLIERS.port, coming = {}; for (const o of s.orders) if (o.shop === 'store') coming[o.t + '.' + o.i] = (coming[o.t + '.' + o.i] || 0) + o.q; let space = room(s) - stockOf(s) - Object.values(coming).reduce((a, b) => a + b, 0), budget = s.cash - safe - p.fee, low = false, sum = 0; const lines = [], kept = use.reduce((o, u) => { const fits = Math.min(COVER, o.left / u.q); o.left -= fits * u.q; o.days[u.k] = fits; return o; }, { left: room(s), days: {} }).days;
  for (const u of use) { const days = kept[u.k]; if (days < 1) continue; const have = (s.goods[u.k] || 0) + (coming[u.k] || 0), each = u.cost * p.cost * deal(s), q = Math.floor(Math.max(0, Math.min(u.q * days - have, space, (budget - sum) / each)) / 10) * 10; if (have < u.q * (days - 1.5)) low = true; if (q < 10) continue; lines.push([u, q, r2(q * each)]); sum += q * each; space -= q; }
  if (!low || sum < p.min) return; pay(s, sum + p.fee, 'stock'); saves(s, lines.reduce((n, [u, q]) => n + q * u.cost, 0) - sum - p.fee); for (const [u, q, c] of lines) s.orders.push({ shop: 'store', t: u.t, i: u.i, q, due: s.day + p.days, paid: c });
}
function hrWork(s, rnd, note) { for (const p of s.staff) if (p.morale < 60) p.morale = lim(p.morale + 3, 0, 100); const t = s.staff.filter(p => p.skill < 7.5 && (!p.taught || s.day - p.taught >= 6) && p.shop != null).sort((a, b) => a.skill - b.skill)[0]; if (t && s.cash > 4000) { s.cash -= 260; s.bills = { ...(s.bills || {}), staff: ((s.bills || {}).staff || 0) + 260 }; t.skill = r2(t.skill + 1); t.taught = s.day; }
  for (const x of s.shops) { if (x.boss) continue; const room_ = beds(x), gap = SHIFTS.some((_, k) => opens(x, k) && s.staff.filter(p => p.shop === x.id && p.shifts[k]).length + ownerIn(s, x, k) < staffNeed(s, x, k)); if (gap && s.cash > 3000 && s.staff.length < 1800) { const p = [...s.cands].sort((a, b) => b.skill - a.skill)[0] || newStaff(s, rnd); s.cands = s.cands.filter(c => c !== p); s.staff.push(p); place(s, p, x); note(`HR hired ${p.name} for ${x.name}.`); break; } } }
// The pricing manager keeps to about the usual price, and charges more where the queue is long
function priceWork(s, x, me, t) { const level = 1 + (x.level ?? s.level ?? 0) / 100; const busy = me.came ? me.queue / me.came : 0; t.items.forEach((it, i) => { const p = x.price[i], base = usual(x.unit, it) * level, aim = busy > .08 ? p * 1.12 : p > base * 1.02 && busy > .02 ? p : base; x.price[i] = r2(lim(p + (aim - p) * .3, it[1] * 1.3, base * 1.6)); }); }

/* rivals */
function openRival(s, r, rnd) { const free = UNITS.filter(u => cityOf(u.id) === (r.city || 0) && !taken(s, u.id)); if (free.length < (r.city ? 4 : 6)) return; let best = null; for (let k = 0; k < 14; k++) { const u = any(free, rnd), type = Math.floor(rnd() * TYPES.length), t = TYPES[type]; if (!fitsIn(type, u.id) || t.setup > 40000 + s.day * 1500) continue; const score = guess(s, u.id, type) * t.items.reduce((n, i) => n + (usual(u.id, i) - i[1]) * i[3] / 10, 0) - u.rent * 2; if (!best || score > best.score) best = { u, type, score }; } r.shops.push({ unit: best.u.id, type: best.type, rep: 50 + rnd() * 20, aware: 45 + rnd() * 25, look: 1, price: 1, war: 0 }); r.worth -= setupCost(best.type, best.u.id) * .4; return best; }
// Tomorrow's weather: often like today's, otherwise by the season
function nextSky(s, rnd) { if (rnd() < .3) return s.sky; const c = season(s)[2]; let n = rnd() * c.reduce((a, b) => a + b, 0); return ['sun', 'cloud', 'rain', 'storm'].find((_, k) => (n -= c[k]) < 0) || 'cloud'; }
function rivalsDay(s, rnd, note) {
  for (const r of s.rivals.filter(q => !q.human && canGo(s, q.city || 0))) { for (const x of [...r.shops]) { const t = TYPES[x.type], cust = Math.min(guess(s, x.unit, x.type) * (.6 + x.rep / 200), SIZES[UNITS[x.unit].size].crew * quick(x.unit) * t.speed * 3), made = cust * t.items.reduce((n, i) => n + (usual(x.unit, i) * x.price - i[1]) * i[3] / 10, 0) * .8 - UNITS[x.unit].rent - SIZES[UNITS[x.unit].size].crew * 170; r.worth = Math.round(r.worth + lim(made, -600, 2600)); x.poor = made < 0 ? (x.poor || 0) + 1 : 0; x.rep = lim(x.rep + (rnd() - .48) * 1.4, 30, 90); if (x.war && !--x.war) x.price = 1;
      const you = s.shops.find(y => y.type === x.type && UNITS[y.unit].d === UNITS[x.unit].d); if (you && !x.war && pull(you) > pull(x) * 1.15 && rnd() < .035) { x.war = 9; x.price = .8; note(`${r.name} has cut prices near ${you.name}.`); }
      if (x.poor > 12 && rnd() < .12) { r.shops = r.shops.filter(y => y !== x); note(`${r.name} has closed a ${t.name.toLowerCase()} in ${DISTRICTS[UNITS[x.unit].d].name}.`); } }
    if (r.shops.length < 2 + s.day / 14 && r.shops.length < (r.city ? 8 : 10) && r.worth > 15000 && rnd() < .07) { const b = openRival(s, r, rnd); if (b) note(`${r.name} has opened a ${TYPES[b.type].name.toLowerCase()} in ${DISTRICTS[b.u.d].name}.`); } }
}
