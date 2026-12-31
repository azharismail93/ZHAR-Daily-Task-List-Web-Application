// The screens of Pusing. The rules and the answers live on the server (supabase/functions/trivia).
{
const sb = supabase.createClient('https://tmrgqcvvxwqockxzgfmy.supabase.co', 'sb_publishable_Q4-0_z00Z02epewy9Www8Q_cTeQ5Cdd', { auth: { persistSession: false } });
const $ = i => document.getElementById(i), view = $('view');
const h = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) if (v == null || v === false) continue; else if (k.startsWith('on')) e[k] = v; else if (k in e) e[k] = v; else e.setAttribute(k, v === true ? '' : v); e.append(...kids.flat().filter(x => x != null && x !== false && x !== '')); return e; };
const put = (e, ...kids) => e.replaceChildren(...kids.flat().filter(x => x != null && x !== false));
const memo = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
let toastT; const toast = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 4500); };
const COLOURS = ['#ffc72c', '#7fdcd3', '#ffb3c1', '#c9e58f', '#a9d1ff', '#ffc999'];
const dot = (p, i = p.i) => h('span', { className: 'dot', style: 'background:' + COLOURS[i % 6], title: p.name, 'aria-hidden': 'true' }, [...p.name][0].toUpperCase());

/* sounds, made on the spot */
let ear = null, quiet = memo('quiet') === '1';
const wake = () => { try { ear = ear || new (self.AudioContext || self.webkitAudioContext)(); ear.resume(); } catch (e) {} };
const note = (f, at = 0, len = .12, vol = .15) => { if (!ear || quiet) return; try { const o = ear.createOscillator(), g = ear.createGain(), t = ear.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ear.destination); o.start(t); o.stop(t + len); } catch (e) {} };
const good = () => [523, 659, 784].forEach((f, i) => note(f, i * .09, .2)), sad = () => [330, 247].forEach((f, i) => note(f, i * .15, .25));

/* the wheel */
const WHEELS = { phrase: ['500', '200', '350', 'Kena saman', '600', '250', '400', 'MRT delay', '300', '800', '150', '450'], quiz: ['Food', 'Places', 'History', 'Singlish', 'Everyday', 'Nature', 'Food', 'Places', 'History', 'Singlish', 'Everyday', 'Nature'] };
const wheels = {}, NS = 'http://www.w3.org/2000/svg';
const makeWheel = kind => {
  const svg = document.createElementNS(NS, 'svg'), el = (n, o, t) => { const e = document.createElementNS(NS, n); for (const k in o) e.setAttribute(k, o[k]); if (t) e.textContent = t; svg.append(e); };
  svg.setAttribute('viewBox', '-160 -160 320 320'); svg.setAttribute('aria-hidden', 'true'); el('circle', { r: 158, fill: '#2b1216' });
  const at = a => [150 * Math.sin(a * Math.PI / 180), -150 * Math.cos(a * Math.PI / 180)].map(n => n.toFixed(2)).join(' ');
  WHEELS[kind].forEach((t, i) => { const a = i * 30, bad = /[a-z]/.test(t) && kind === 'phrase';
    el('path', { d: `M0 0L${at(a - 15)}A150 150 0 0 1 ${at(a + 15)}Z`, fill: bad ? '#2b1216' : kind === 'quiz' ? COLOURS[i % 6] : ['#ffc72c', '#7fdcd3', '#ffb3c1', '#fff8ea'][i % 4], stroke: '#2b1216', 'stroke-width': 2 });
    el('text', { transform: `rotate(${a}) translate(0 -142) rotate(90)`, x: 0, y: 6, fill: bad ? '#fff' : '#2b1216', class: t.length > 4 ? 'small' : '' }, t); });
  el('circle', { r: 26, fill: '#c8102e', stroke: '#fff8ea', 'stroke-width': 6 });
  return { box: h('div', { className: 'wheel' }, svg), svg, angle: 0 }; };
const wheel = kind => wheels[kind] = wheels[kind] || makeWheel(kind);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const turnTo = (kind, i) => { const w = wheel(kind), to = -i * 30 + (Math.random() * 18 - 9), now = w.angle; w.angle = now + 360 * (calm ? 0 : 5) + ((to - now) % 360 + 360) % 360; w.box.getBoundingClientRect();
  w.svg.style.transition = `transform ${calm ? .4 : 3.6}s cubic-bezier(.12,.7,.1,1)`; w.svg.style.transform = `rotate(${w.angle}deg)`; if (!calm) for (let k = 0; k < 22; k++) note(900, 3.3 * Math.pow(k / 22, 2.2), .03, .06); };

/* talking to the server */
let seat = null, v = 0, game = null, waiting = null, busy = false, turning = false, spun = -1, seen = '', ends = 0, span = 1, heard = 0, ticked = 0, channel = null, ui = { mode: '', text: '' }, rounds = 4;
const call = async body => { const { data, error } = await sb.functions.invoke('trivia', { body }); if (error) throw error; return data; };
const got = d => {
  heard = Date.now(); if (d.gone) { if (seat) { leave(); toast('That game has ended.'); } return; } if (d.error) { toast(d.error); return; }
  if (d.v < v) return; const fresh = d.v > v || !game; v = d.v; if (turning) { waiting = d; return; } if (fresh) show(d.game); };
const show = g => {
  ends = g.left == null ? 0 : performance.now() + g.left; span = Math.max(1, g.left || 1);
  if (spun >= 0 && g.spin.n > spun) { spun = g.spin.n; turning = true; const kind = g.kind; game = { ...(game || g), kind, spinning: true }; draw(); turnTo(kind, g.spin.i); waiting = { game: g }; const t0 = performance.now();
    return void setTimeout(() => { turning = false; const w = waiting; waiting = null; show({ ...w.game, left: w.game.left == null ? null : Math.max(0, w.game.left - (performance.now() - t0)) }); }, calm ? 700 : 3900); }
  if (g.id) remember(g.id); spun = g.spin.n; const old = game; game = g; if (!old || old.turn !== g.turn || old.phase !== g.phase || old.letters !== g.letters || (old.log !== g.log && /Not quite$/.test(g.log))) ui = { mode: '', text: '' };
  if (old && old.log !== g.log) { if (/^No |Not quite|saman|delay|Nobody|Time’s up/.test(g.log)) sad(); else if (/points for|solved it|win|got it|^One |×/.test(g.log)) good(); }
  draw(); };
const send = async body => { if (busy || !seat) return; busy = true; try { got(await call({ room: seat.room, token: seat.token, ...body })); } catch (e) { toast('Could not reach the game. Check your connection.'); } finally { busy = false; } };
const refresh = async () => { if (!seat) return; const s = seat; try { const d = await call({ do: 'state', room: s.room, token: s.token }); if (seat === s) got(d); } catch (e) {} };
const enter = d => { $('toast').hidden = true; board0 = false; seat = { room: d.room, token: d.token, code: d.code }; memo('seat', JSON.stringify(seat)); history.replaceState(null, '', '#' + d.code); v = 0; game = null; spun = -1; got(d); listen(); };
const listen = () => { if (channel) sb.removeChannel(channel); channel = sb.channel('pusing:' + seat.room).on('broadcast', { event: 'move' }, ({ payload }) => { if (payload && payload.v > v) refresh(); }).subscribe(s => { if (s === 'SUBSCRIBED') refresh(); }); };
const leave = () => { if (channel) sb.removeChannel(channel); channel = null; seat = game = waiting = null; v = 0; spun = -1; turning = false; memo('seat', null); history.replaceState(null, '', location.pathname); front(); };
setInterval(() => { if (!seat || document.hidden) return; const bar = view.querySelector('.time i'), left = ends ? ends - performance.now() : 0; if (bar) bar.style.transform = `scaleX(${ends ? Math.max(0, Math.min(1, left / span)) : 0})`;
  if (ends && left < -300 && !turning && Date.now() - ticked > 2500 + Math.random() * 1500) { ticked = Date.now(); call({ do: 'tick', room: seat.room, token: seat.token }).then(got).catch(() => {}); }
  else if (Date.now() - heard > 9000) { heard = Date.now(); refresh(); } }, 200);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

/* what this phone has already had, so that the server can pick something new */
const had = () => { try { return JSON.parse(memo('had')) || []; } catch (e) { return []; } };
const remember = id => { const l = had(); if (id && !l.includes(id)) memo('had', JSON.stringify([...l, id].slice(-800))); };

/* the front page */
const top = () => h('header', { className: 'front' }, makeWheel('phrase').box, h('h1', {}, 'Pusing'), h('p', {}, 'Spin the wheel. How well do you know Singapore?'));
const front = (code = '', ask = false) => {
  const name = memo('name');
  board0 = false; if (!name || ask) { // the name comes first
    const f = h('input', { value: name || '', maxLength: 14, autocomplete: 'nickname', placeholder: 'Ah Boy', 'aria-label': 'Your name' });
    return put(view, top(), h('form', { className: 'card', onsubmit: e => { e.preventDefault(); const n = f.value.replace(/\s+/g, ' ').trim(); if (!n) { toast('Enter your name first.'); return f.focus(); } $('toast').hidden = true; memo('name', n); myName = n; front(code); } },
      h('h2', {}, 'What’s your name?'), f, h('button', { className: 'go' }, 'Continue'), h('p', {}, 'Use the same name each time so that your points add up. Everyone can see it on the scoreboard, so a nickname is best.'))); }
  myName = name; const room = h('input', { id: 'code', value: code, maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'ABCD', 'aria-label': 'Room code' });
  const go = (what, b) => async () => { wake(); if (what === 'join' && room.value.trim().length !== 4) { toast('Enter the 4-letter room code.'); return room.focus(); }
    b().disabled = true; try { const d = await call({ do: what, name: myName, code: room.value, seen: had() }); if (d.error) { toast(d.error); if (/name/.test(d.error)) return front(room.value, true); } else return enter(d); } catch (e) { toast('Could not reach the game. Check your connection.'); } b().disabled = false; };
  const make = h('button', { type: 'button', className: code ? '' : 'go' }, 'Start a new room'), join = h('button', { type: 'submit', className: code ? 'go' : 'go2' }, 'Join'); make.onclick = go('create', () => make);
  const form = h('form', { className: 'or', onsubmit: e => { e.preventDefault(); go('join', () => join)(); } }, h('label', {}, code ? 'Room code' : 'Have a room code?', room), join);
  put(view, top(), h('section', { className: 'card' }, h('div', { className: 'hi' }, h('h2', {}, 'Hi, ' + name), h('button', { type: 'button', className: 'plain', onclick: () => front(room.value, true) }, 'Change name')), code ? [form, make] : [make, form], h('p', {}, 'Play alone or with up to 6 people, each on their own phone.')),
    h('button', { type: 'button', onclick: () => scores(code) }, 'Scoreboard'), h('a', { className: 'home', href: 'https://zhar.work', target: '_blank', rel: 'noopener' }, 'More from zhar.work')); };

/* the scoreboard */
let myName = memo('name') || '';
const scores = async (code = '') => {
  let list = null, when = 'day';
  const s = (n, t) => n + ' ' + t + (n === 1 ? '' : 's');
  const paint = () => { const rows = list && list[when]; put(view, h('div', { className: 'top' }, h('button', { type: 'button', className: 'plain', onclick: () => seat ? draw() : front(code) }, 'Back')), h('section', { className: 'card' }, h('h2', {}, 'Scoreboard'),
    h('div', { className: 'pick3 two' }, [['day', 'Today'], ['week', 'This week']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(when === k), onclick: () => { when = k; paint(); } }, t))),
    !rows ? h('p', {}, 'Loading') : !rows.length ? h('p', {}, when === 'day' ? 'No points yet today. Play a game to be the first.' : 'No points yet this week. Play a game to be the first.') : h('ol', { className: 'people ranks' }, rows.map((p, i) => h('li', { className: p.name.toLowerCase() === myName.toLowerCase() ? 'me' : '' }, h('span', { className: 'dot', style: 'background:' + (['#ffc72c', '#d5dbe0', '#e9b48a'][i] || '#fff') }, String(1 + rows.findIndex(x => x.points === p.points))), h('span', {}, p.name, h('small', {}, [s(p.wins, 'win'), s(p.solved, 'phrase'), s(p.correct, 'answer')].join(', '))), h('b', {}, String(p.points))))),
    h('p', {}, 'Solve a phrase: 3 points. Right quiz answer: 1 point. Win against friends: 5 points. Today starts again at midnight, and the week on Monday.'))); scrollTo(0, 0); };
  board0 = true; paint(); try { list = await call({ do: 'board' }); } catch (e) { return toast('Could not load the scoreboard. Check your connection.'); } if (board0) paint(); };
let board0 = false;

/* a room */
const people = (sorted, score) => h('ul', { className: 'people' }, sorted.filter(p => score || !p.gone).map(p => h('li', {}, dot(p), p.name + (p.i === game.seat ? ' (you)' : ''), score && h('b', {}, String(p.score)))));
const lobby = g => {
  const link = location.origin + '/#' + seat.code, copy = async () => { if (navigator.share) return navigator.share({ text: 'Play Pusing with me! Room ' + seat.code + ': ' + link }).catch(() => {}); try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch (e) { toast(link); } };
  put(view, bar('Waiting room'), h('section', { className: 'card' }, h('p', { style: 'text-align:center' }, 'Room code'), h('div', { className: 'code' }, seat.code), h('button', { type: 'button', className: 'go2', onclick: copy }, 'Invite friends')),
    h('section', { className: 'card' }, h('h2', {}, g.players.length === 1 ? 'Just you so far' : g.players.length + ' players'), people(g.players)),
    h('section', { className: 'card' }, h('h2', {}, 'How long?'), h('div', { className: 'pick3' }, [[2, 'Short'], [4, 'Normal'], [6, 'Long']].map(([n, t]) => h('button', { type: 'button', 'aria-pressed': String(rounds === n), onclick: () => { rounds = n; draw(); } }, t))),
      h('p', {}, 'Phrase rounds: spin, guess letters, then solve. Quiz rounds: everyone answers at once, and faster is better.'), h('button', { type: 'button', className: 'go', onclick: () => { wake(); send({ do: 'start', rounds }); } }, g.players.length === 1 ? 'Play alone' : 'Start the game'))); };
let sureT = 0;
const bar = t => h('div', { className: 'top' }, h('span', {}, t), h('span', {}, h('button', { type: 'button', className: 'plain', onclick: e => { quiet = !quiet; memo('quiet', quiet ? '1' : '0'); e.target.textContent = quiet ? 'Sound off' : 'Sound on'; } }, quiet ? 'Sound off' : 'Sound on'),
  h('button', { type: 'button', className: 'plain', onclick: e => { if (Date.now() - sureT > 3500) { sureT = Date.now(); e.target.textContent = 'Sure?'; return; } const s = seat; leave(); call({ do: 'leave', room: s.room, token: s.token }).catch(() => {}); } }, 'Leave')));
const board = g => { const words = g.board.split(' '), wide = Math.max(...words.map(w => w.length)), b = h('div', { className: 'board', role: 'img', 'aria-label': 'Phrase: ' + words.map(w => [...w].map(c => c === '_' ? 'blank' : c).join(' ')).join(', '), style: `--t:min(38px,calc((min(100vw,560px) - 56px)/${Math.max(wide, 8)} - 3px))` }, words.map(w => h('div', {}, [...w].map(c => h('i', { className: c === '_' ? '' : 'up' }, c === '_' ? '' : c)))));
  const all = b.querySelectorAll('i'), flat = g.board.replace(/ /g, ''); if (seen.length === flat.length) [...flat].forEach((c, i) => { if (c !== '_' && seen[i] === '_') all[i].classList.add('new'); }); seen = flat; return b; };
const keys = (set, g, f) => h('div', { className: 'keys' + (set.length === 5 ? ' v' : '') }, [...set].map(c => h('button', { type: 'button', disabled: g.letters.includes(c), onclick: () => f(c) }, c)));
const btn = (t, cls, f, off) => h('button', { type: 'button', className: cls, onclick: f, disabled: off }, t);

const phraseStage = (g, mine, name) => {
  const me = g.players[g.seat];
  if (g.spinning) return [wheel('phrase').box];
  if (g.phase === 'solved') { const rank = [...g.players].filter(p => !p.gone).sort((a, b) => b.score - a.score); return [h('section', { className: 'card' }, h('p', { className: 'fact' }, g.fact), people(rank, true), btn('Next round', 'go', () => send({ do: 'next' })))]; }
  if (!mine) return [wheel('phrase').box];
  if (g.phase === 'letter') return [h('section', { className: 'card' }, h('h2', {}, 'Pick a letter, ' + g.value + ' points each'), keys('BCDFGHJKLMNPQRSTVWXYZ', g, c => send({ do: 'letter', letter: c })))];
  if (ui.mode === 'vowel') return [h('section', { className: 'card' }, h('h2', {}, 'Buy a vowel for ' + g.cost), keys('AEIOU', g, c => send({ do: 'letter', letter: c })), btn('Back', 'plain', () => { ui.mode = ''; draw(); }))];
  if (ui.mode === 'solve') { const t = h('input', { value: ui.text, maxLength: 60, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'The whole phrase', placeholder: 'Type the whole phrase', oninput: () => ui.text = t.value });
    setTimeout(() => t.isConnected && t.focus(), 0); return [h('form', { className: 'card', onsubmit: e => { e.preventDefault(); if (t.value.trim()) send({ do: 'solve', text: t.value }); } }, h('h2', {}, 'What’s the phrase?'), t, h('button', { className: 'go' }, 'Solve it'), btn('Back', 'plain', () => { ui.mode = ''; draw(); }))]; }
  return [h('div', { className: 'acts' }, btn('Spin', 'go wide', () => { wake(); send({ do: 'spin' }); }), btn('Buy a vowel', '', () => { ui.mode = 'vowel'; draw(); }, me.pts < g.cost), btn('Solve', 'go2', () => { ui.mode = 'solve'; draw(); })), wheel('phrase').box]; };
const quizStage = (g, mine, name) => {
  if (g.spinning || !g.q) return [mine && !g.spinning && h('div', { className: 'acts' }, btn('Spin', 'go wide', () => { wake(); send({ do: 'spin' }); })), wheel('quiz').box];
  const open = g.phase === 'answer', q = g.q;
  return [h('section', { className: 'card' }, h('p', {}, q.cat + ', ' + g.worth + ' points and a bonus for speed'), h('p', { className: 'ask' }, q.text),
    h('div', { className: 'opts' }, q.options.map((o, i) => h('button', { type: 'button', disabled: open || q.mine != null, className: [q.mine === i && 'mine', open && i === q.right && 'right', open && q.mine === i && i !== q.right && 'wrong'].filter(Boolean).join(' '), onclick: () => { wake(); send({ do: 'pick', i }); } }, h('span', {}, o, open && i === q.right && h('span', { className: 'sr' }, ' ✓')), open && h('em', {}, g.players.filter(p => q.picks[p.i] === i).map(p => dot(p)))))),
    open && [h('p', { className: 'fact' }, g.fact), btn('Next', 'go', () => send({ do: 'next' }))])]; };

const draw = () => {
  board0 = false;
  const g = game; if (!g || !seat) return; if (g.phase === 'lobby') return lobby(g);
  if (g.phase === 'over') { const rank = [...g.players].sort((a, b) => b.score - a.score); return put(view, bar('Game over'), h('header', { className: 'front' }, h('h1', { style: 'font-size:clamp(44px,14vw,76px)' }, g.log)), h('section', { className: 'card' }, h('h2', {}, 'Final scores'), people(rank, true), h('p', { className: 'fact' }, `You earned ${g.players[g.seat].earned} scoreboard point${g.players[g.seat].earned === 1 ? '' : 's'} this game.`), btn('Play again', 'go', () => send({ do: 'start', rounds: g.of })), btn('Scoreboard', 'go2', () => scores()), btn('Invite more friends', '', () => { const link = location.origin + '/#' + seat.code; navigator.share ? navigator.share({ text: 'Play Pusing with me! Room ' + seat.code + ': ' + link }).catch(() => {}) : toast('Room code: ' + seat.code); }))); }
  if (g.phase === 'paused') return put(view, bar('Room ' + seat.code), h('section', { className: 'card' }, h('h2', {}, 'Game paused'), h('p', {}, 'Nobody was playing, so the game is waiting for you.'), btn('Continue', 'go', () => { wake(); send({ do: 'resume' }); })));
  const mine = g.turn === g.seat, name = g.players[g.turn].name, quiz = g.kind === 'quiz', open = g.phase === 'question' || g.phase === 'answer';
  const say = g.spinning ? 'Pusing, pusing' : g.phase === 'spin' || g.phase === 'qspin' ? (mine ? 'Your turn' : name + '’s turn') : g.phase === 'question' ? (g.q.mine != null ? 'Waiting for the others' : 'Everyone answers') : '';
  const line = !g.spinning && (g.phase === 'spin' || g.phase === 'solved' || g.phase === 'answer' || (g.phase === 'letter' && !mine)) ? g.log : '';
  put(view, bar(quiz ? `Quiz question ${g.qi + 1} of 3` : `Round ${g.r + 1} of ${g.of}`), h('div', { className: 'time', 'aria-hidden': 'true' }, h('i')),
    h('ul', { className: 'seats' }, g.players.filter(p => !p.gone).map(p => h('li', { className: (!open && p.i === g.turn && g.phase !== 'solved' ? 'on' : '') + (p.away ? ' off' : '') }, h('span', {}, p.i === g.seat ? 'You' : p.name), h('b', {}, String(p.score)), h('small', {}, p.gain ? ' +' + p.gain : !quiz && p.pts && g.phase !== 'solved' ? ' +' + p.pts : g.phase === 'question' && p.picked ? ' ready' : p.away ? ' away' : '')))),
    !quiz && g.board && [board(g), g.phase !== 'solved' && h('div', { className: 'clue' }, h('b', {}, g.cat), h('p', {}, g.clue))],
    h('p', { className: 'log', role: 'status' }, [line, say].filter(Boolean).join('. ').replace(/([!?.])\. /, '$1 ')),
    h('div', { className: 'stage' }, quiz ? quizStage(g, mine, name) : phraseStage(g, mine, name))); };

/* keyboards work too */
addEventListener('keydown', e => { const g = game; if (!g || g.turn !== g.seat || turning || e.metaKey || e.ctrlKey || e.altKey || /INPUT/.test(e.target.tagName) || !/^[a-z]$/i.test(e.key)) return; const c = e.key.toUpperCase(); if (g.kind === 'phrase' && !g.letters.includes(c) && ('AEIOU'.includes(c) ? g.phase === 'spin' && ui.mode === 'vowel' : g.phase === 'letter')) send({ do: 'letter', letter: c }); });

/* a new version loads by itself between games */
const version = document.querySelector('meta[name=version]').content;
document.addEventListener('visibilitychange', async () => { if (document.hidden || seat) return; const n = await fetch('version.txt', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => t.trim()).catch(() => ''); if (/^[0-9a-f]{7}$/.test(n) && n !== version && !document.activeElement.matches('input')) location.reload(); });

const start = () => { const code = (location.hash.match(/^#([A-Za-z]{4})$/) || [])[1]; let s = null; try { s = JSON.parse(memo('seat')); } catch (e) {} 
  if (s && s.room && (!code || code.toUpperCase() === s.code)) { seat = s; put(view, h('p', { className: 'log', style: 'margin-top:40vh' }, 'Getting back to your game')); v = 0; refresh(); listen(); } else front(code ? code.toUpperCase() : ''); };
addEventListener('hashchange', () => { const c = location.hash.slice(1).toUpperCase(); if (/^[A-Z]{4}$/.test(c) && !(seat && seat.code === c)) location.reload(); });
start();
}
