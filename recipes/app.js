// The recipe app's screens. Storage is in store.js, inspiration sites and the time reader in ideas.js.
{
const $ = i => document.getElementById(i), view = $('view');
// Makes an element. Text always goes in as text, never as HTML.
const h = (tag, o = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(o)) if (v == null || v === false) continue; else if (k.startsWith('on')) e[k] = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat().filter(x => x != null && x !== false)); return e;
};
const put = (e, ...kids) => e.replaceChildren(...kids.flat().filter(x => x != null && x !== false && x !== ''));
const ICON = { back: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6L6 18', play: 'M8 5l11 7-11 7z', out: 'M8 16L17 7M9 7h8v8', cam: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3 3 0 100 6 3 3 0 000-6', bowl: 'M3 11h18c0 5-3 8-6 9H9c-3-1-6-4-6-9zM9 8c-1-1 1-2 0-4M14 8c-1-1 1-2 0-4' };
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[n]); s.append(p); return s; };
const memo = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
let toastT; const toast = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 6000); };
const why = (e, what) => e && e.code === 'P0001' ? e.message + '.' : what + ' Check your connection and try again.';
const busy = async (b, f) => { b.disabled = true; try { return await f(); } finally { b.disabled = false; } };
// A button that asks once more before doing something that can't be undone
const sure = (label, ask, cls, f) => { let t; const b = h('button', { type: 'button', className: cls, onclick: async () => { if (!t) { b.textContent = ask; t = setTimeout(() => { t = 0; b.textContent = label; }, 4000); return; } clearTimeout(t); t = 0; b.textContent = label; await busy(b, f); } }, label); return b; };

let user = null, list = [], home = null, people = [], recipes = [], ready = false, trouble = '', find = '', only = '', idea = '';
const code = { get: () => { try { return sessionStorage.getItem('join') || ''; } catch (e) { return ''; } }, set: v => { try { v ? sessionStorage.setItem('join', v) : sessionStorage.removeItem('join'); } catch (e) {} } };
const who = id => (people.find(p => p.user_id === id) || {}).name;
const linesOf = t => t.split('\n').map(x => x.trim()).filter(Boolean);

/* photos fill in once their private links arrive */
const photo = (path, alt = '') => { const i = h('img', { alt, loading: 'lazy' }); photoStore.links([path]).then(([u]) => { if (u) i.src = u; }).catch(() => {}); return i; };

/* the list */
const drawList = () => {
  const cuisines = [...new Set([...Object.keys(CUISINES), ...recipes.map(r => r.cuisine).filter(Boolean)])];
  const cards = h('ul', { className: 'cards' }), chips = h('div', { className: 'chips', role: 'group', 'aria-label': 'Cuisine' });
  const fill = () => {
    const q = find.trim().toLowerCase(), some = recipes.filter(r => (!only || r.cuisine === only) && q.split(/\s+/).every(w => (r.title + ' ' + r.cuisine + ' ' + r.ingredients).toLowerCase().includes(w)));
    photoStore.links(some.filter(r => r.photos[0]).map(r => small(r.photos[0]))).catch(() => {}).then(() => {
      cards.replaceChildren(...some.map(r => { const t = r.steps.reduce((n, s) => n + (s.minutes || 0), 0);
        return h('li', {}, h('a', { href: '#r=' + r.id }, h('div', { className: 'pic' }, r.photos[0] ? photo(small(r.photos[0])) : icon('bowl')), h('h3', {}, r.title), h('small', {}, [r.cuisine, t && showTime(t)].filter(Boolean).join(', ')))); }));
      empty.hidden = some.length > 0;
      empty.replaceChildren(...(trouble ? [h('h2', {}, 'Your recipes could not be loaded'), h('p', {}, trouble)] : !ready ? [h('p', {}, 'Loading your recipes')] : recipes.length ? [h('h2', {}, 'Nothing found'), h('p', {}, 'Try another word, or look for it under Ideas.')]
        : [h('h2', {}, 'Your first recipe'), h('p', {}, 'Add one you already know by heart, or find something new under Ideas.'), h('a', { className: 'btn main', href: '#new' }, 'Add a recipe')]));
    });
    chips.replaceChildren(...['', ...cuisines].map(c => h('button', { type: 'button', className: 'chip', 'aria-pressed': String(only === c), onclick: () => { only = c; fill(); } }, c || 'All')));
  };
  const empty = h('div', { className: 'none' });
  put(view, h('header', { className: 'top' }, h('h1', {}, home.name), h('p', {}, recipes.length === 1 ? '1 recipe' : recipes.length + ' recipes'), h('input', { type: 'search', value: find, placeholder: 'Search a dish or an ingredient', 'aria-label': 'Search recipes', oninput: e => { find = e.target.value; fill(); } })), chips, cards, empty);
  fill();
};

/* one recipe */
const ticked = new Map(); // what was ticked, for as long as the app is open
const drawRecipe = r => {
  const timed = r.steps.filter(s => s.minutes), total = timed.reduce((n, s) => n + s.minutes, 0), ticks = ticked.get(r.id) || new Set(); ticked.set(r.id, ticks);
  const enlarge = p => { $('big').lastChild.src = ''; photoStore.links([p]).then(([u]) => $('big').lastChild.src = u); $('big').showModal(); };
  const sums = new Map(); for (const s of timed) { const m = s.method || 'Cook'; sums.set(m, (sums.get(m) || 0) + s.minutes); }
  put(view, 
    h('div', { className: 'bar' }, h('a', { className: 'btn', href: '#', 'aria-label': 'Back to all recipes' }, icon('back'), 'Recipes'), h('a', { className: 'btn', href: '#edit=' + r.id }, 'Edit')),
    r.photos[0] && h('button', { type: 'button', className: 'cover', 'aria-label': 'Enlarge photo', onclick: () => enlarge(r.photos[0]) }, photo(r.photos[0], r.title)),
    r.photos.length > 1 && h('div', { className: 'strip' }, r.photos.slice(1).map((p, i) => h('button', { type: 'button', 'aria-label': 'Enlarge photo ' + (i + 2), onclick: () => enlarge(p) }, photo(small(p))))),
    h('h1', { className: 'title' }, r.title), h('p', { className: 'meta' }, [r.cuisine, r.serves && 'Serves ' + r.serves, who(r.added_by) && 'Added by ' + who(r.added_by)].filter(Boolean).join(', ')),
    timed.length > 0 && h('ul', { className: 'times', 'aria-label': 'Cooking times' }, [...sums].map(([m, n]) => h('li', {}, m + ' ' + showTime(n))), sums.size > 1 && h('li', { className: 'all' }, 'All together ' + showTime(total))),
    h('div', { className: 'cols' },
      linesOf(r.ingredients).length > 0 && h('section', {}, h('h2', {}, 'Ingredients'), h('ul', { className: 'ing' }, linesOf(r.ingredients).map((t, i) => /:$/.test(t) ? h('li', {}, h('h3', {}, t.slice(0, -1))) : h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: ticks.has(i), onchange: e => e.target.checked ? ticks.add(i) : ticks.delete(i) }), h('span', {}, t)))))),
      h('div', {}, r.steps.length > 0 && h('section', {}, h('h2', {}, 'Steps'), h('ol', { className: 'steps' }, r.steps.map((s, i) => h('li', {}, h('b', {}, String(i + 1)), h('p', {}, s.text || s.method),
        s.minutes ? h('button', { type: 'button', 'aria-label': 'Start timer: ' + (s.method || 'Cook') + ' ' + showTime(s.minutes), onclick: () => startTimer((s.method || 'Step ' + (i + 1)) + ', ' + r.title, s.minutes) }, icon('play'), (s.method ? s.method + ' ' : '') + showTime(s.minutes)) : s.method && h('span', { className: 'how' }, s.method))))),
        r.notes && h('section', { style: 'margin-top:28px' }, h('h2', {}, 'Notes'), h('p', { className: 'pre' }, r.notes)),
        r.source && h('p', { style: 'margin-top:24px' }, 'From ', h('a', { className: 'src', href: r.source, target: '_blank', rel: 'noopener noreferrer' }, new URL(r.source).hostname.replace(/^www\./, ''))),
        !r.steps.length && !r.ingredients && h('p', { className: 'none' }, 'No ingredients or steps yet. Tap Edit to add them.'))));
};
$('big').onclick = () => $('big').close();

/* timers, which keep going while you look at other screens */
let timers = [], sound = null, lock = null;
const awake = async () => { try { if (timers.length && !document.hidden) { if (!lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } } else if (lock) { const l = lock; lock = null; await l.release(); } } catch (e) { lock = null; } };
const beep = () => { try { for (const at of [0, .25, .5]) { const o = sound.createOscillator(), g = sound.createGain(); o.frequency.value = 880; g.gain.value = .25; o.connect(g).connect(sound.destination); o.start(sound.currentTime + at); o.stop(sound.currentTime + at + .15); } } catch (e) {} if (navigator.vibrate) navigator.vibrate([200, 100, 200]); };
const clock = s => { const m = Math.floor(s / 60); return (m > 59 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const startTimer = (label, minutes) => {
  try { sound = sound || new (self.AudioContext || self.webkitAudioContext)(); sound.resume(); } catch (e) {}
  if (timers.length >= 4) return toast('You can run 4 timers at once. Stop one first.');
  timers.push({ label, end: Date.now() + minutes * 6e4, rang: 0 }); tick(); awake(); if (!memo('timerTip')) { memo('timerTip', '1'); toast('Keep the app open to hear the timer. The screen stays on.'); } };
const tick = () => {
  const now = Date.now(), box = $('timers');
  while (box.children.length > timers.length) box.lastChild.remove();
  timers.forEach((t, i) => {
    let e = box.children[i]; const left = Math.ceil((t.end - now) / 1000);
    if (!e) { e = h('div', {}, h('span', {}), h('b', {}), h('button', { type: 'button' }, '+1 min'), h('button', { type: 'button' }, 'Stop')); box.append(e); }
    const [name, time, more, stop] = e.children;
    if (name.textContent !== t.label) name.textContent = t.label; time.textContent = left > 0 ? clock(left) : 'Done'; e.className = left > 0 ? '' : 'over';
    more.onclick = () => { t.end = Math.max(t.end, Date.now()) + 6e4; t.rang = 0; tick(); }; stop.onclick = () => { timers = timers.filter(x => x !== t); tick(); awake(); };
    if (left <= 0 && t.rang < 10 && now - (t.last || 0) > 2500) { t.rang++; t.last = now; beep(); }
  });
};
setInterval(() => { if (timers.length) tick(); }, 250);

/* adding and editing */
let form = null; // what is being typed: {id, seen, was, r, fresh}
const blankStep = () => ({ text: '', method: '', minutes: 0 });
const keep = () => { if (form) memo('draft:' + (form.id || 'new'), JSON.stringify({ seen: form.seen, r: form.r, fresh: form.fresh, home: home.id })); };
const leave = () => { if (form) memo('draft:' + (form.id || 'new'), null); form = null; };
const drawEdit = old => {
  const pick = o => Object.fromEntries(FIELDS.map(k => [k, structuredClone(o[k])]));
  const empty = { title: '', cuisine: '', serves: null, ingredients: '', steps: [], notes: '', source: '', photos: [] };
  let saved = null; try { saved = JSON.parse(memo('draft:' + (old ? old.id : 'new'))); } catch (e) {}
  if (saved && (saved.home !== home.id || !saved.r || !Array.isArray(saved.r.steps))) saved = null;
  form = saved ? { id: old && old.id, was: old ? old.photos : [], ...saved } : { id: old && old.id, seen: old && old.updated_at, was: old ? old.photos : [], r: pick(old || empty), fresh: [] };
  const f = form, r = f.r; if (!r.steps.length) r.steps.push(blankStep());
  const note = h('p', { className: 'msg', role: 'alert', hidden: true }), tell = t => { note.textContent = t; note.hidden = !t; note.classList.add('bad'); if (t) note.scrollIntoView({ block: 'center' }); };
  const field = (k, o = {}, tag = 'input') => h(tag, { value: r[k] || '', oninput: e => { r[k] = e.target.value; keep(); }, ...o });

  const shots = h('div', { className: 'shots' }), drawShots = () => put(shots, 
    ...r.photos.map((p, i) => h('div', {}, photo(small(p), i ? '' : 'Cover photo'), h('button', { type: 'button', 'aria-label': 'Remove photo ' + (i + 1), onclick: () => { r.photos = r.photos.filter(x => x !== p); if (f.fresh.includes(p)) { f.fresh = f.fresh.filter(x => x !== p); photoStore.remove([p]).catch(() => {}); } keep(); drawShots(); } }, icon('x')))),
    r.photos.length < 10 && h('label', {}, icon('cam'), h('span', {}, 'Add photos'), h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: addShots })) || '');
  let loading = 0;
  const addShots = async e => {
    const files = [...e.target.files], label = e.target.parentNode.children[1]; tell(''); const bad = []; let n = 0; loading++; e.target.disabled = true;
    for (const file of files) { label.textContent = 'Adding ' + (++n) + ' of ' + files.length; if (r.photos.length >= 10) { bad.push('A recipe can have 10 photos.'); break; }
      try { const p = await photoStore.add(home.id, file); r.photos.push(p); f.fresh.push(p); keep(); } catch (x) { bad.push(x.code === 'type' ? file.name + ' could not be read as a photo.' : /policy/i.test(x.message || '') ? 'Your home’s photo space is full.' : file.name + ' could not be added. Check your connection and try again.'); } }
    loading--; if (form === f) { drawShots(); tell([...new Set(bad)].join(' ')); } };

  const other = field('cuisine', { placeholder: 'Which cuisine?', maxLength: 30, 'aria-label': 'Cuisine' }), chips = h('div', { className: 'chips wrap', role: 'group', 'aria-label': 'Cuisine' });
  let odd = !!r.cuisine && !CUISINES[r.cuisine]; const drawChips = () => { other.hidden = !odd; chips.replaceChildren(...[...Object.keys(CUISINES), 'Other'].map(c => { const on = c === 'Other' ? odd : !odd && r.cuisine === c; return h('button', { type: 'button', className: 'chip', 'aria-pressed': String(on), onclick: () => { odd = c === 'Other' && !on; r.cuisine = c === 'Other' || on ? '' : c; other.value = ''; keep(); drawChips(); if (odd) other.focus(); } }, c); })); };

  const steps = h('div'), drawSteps = at => { put(steps, ...r.steps.map((s, i) => {
    const method = h('select', { 'aria-label': 'How to cook, step ' + (i + 1), onchange: e => { s.method = e.target.value; s.own = true; keep(); } }, h('option', { value: '' }, 'How?'), [...new Set([...METHODS.map(m => m[0]).sort(), s.method].filter(Boolean))].map(m => h('option', { value: m }, m)));
    const minutes = h('input', { type: 'number', min: 0, max: 2880, step: 'any', inputMode: 'decimal', 'aria-label': 'Minutes, step ' + (i + 1), oninput: e => { s.minutes = Math.min(2880, Math.max(0, parseFloat(e.target.value) || 0)); s.own = true; keep(); } });
    const show = () => { method.value = s.method || ''; minutes.value = s.minutes ? +s.minutes.toFixed(2) : ''; };
    const text = h('textarea', { rows: 2, value: s.text, maxLength: 1000, 'aria-label': 'Step ' + (i + 1), placeholder: i ? 'What next?' : 'Steam the fish for 12 minutes', oninput: () => { s.text = text.value; if (!s.own) { const g = readStep(s.text); s.method = g.minutes ? g.method : ''; s.minutes = g.minutes; show(); } keep(); },
      onpaste: e => { const l = linesOf(e.clipboardData.getData('text')); if (l.length < 2 || text.value.trim()) return; e.preventDefault(); r.steps.splice(i, 1, ...l.slice(0, 61 - r.steps.length).map(t => { t = t.replace(/^(step\s*)?\d+[.):]\s*/i, '').slice(0, 1000); const g = readStep(t); return { text: t, method: g.minutes ? g.method : '', minutes: g.minutes }; })); keep(); drawSteps(); } });
    show();
    return h('div', { className: 'step' }, h('header', {}, 'Step ' + (i + 1)), text, h('div', { className: 'row' }, method, h('label', { className: 'min' }, minutes, 'min'), h('button', { type: 'button', className: 'x', 'aria-label': 'Remove step ' + (i + 1), onclick: () => { r.steps.splice(i, 1); if (!r.steps.length) r.steps.push(blankStep()); keep(); drawSteps(); } }, icon('x')))); })); if (at != null) steps.children[at].querySelector('textarea').focus(); };

  const save = async () => {
    if (loading) return tell('Your photos are still being added. Try again in a moment.');
    const out = { ...pick(r), title: r.title.trim(), cuisine: r.cuisine.trim(), notes: r.notes.trim(), ingredients: r.ingredients.trim(), source: r.source.trim(), steps: r.steps.filter(s => s.text.trim() || s.minutes || s.method).map(s => ({ text: s.text.trim(), method: s.method, minutes: s.minutes })) };
    if (!out.title) return tell('Give your recipe a name first.');
    if (out.source) { if (!/^https?:\/\//i.test(out.source)) out.source = 'https://' + out.source; try { if (!new URL(out.source).hostname.includes('.')) throw 0; } catch (e) { return tell('The website link doesn’t look right. Copy it again from your browser, or leave it empty.'); } }
    await busy(go, async () => { try {
      const row = f.id ? await recipeStore.save(f.id, f.seen, out) : await recipeStore.add(home.id, out);
      if (!row) { await load(true); const now = recipes.find(x => x.id === f.id); if (!now) return tell('This recipe was deleted in the meantime. Copy what you need, then add it as a new recipe.'); f.seen = now.updated_at; f.was = [...new Set([...f.was, ...now.photos])]; return tell('Someone else changed this recipe while you were editing. Save again to keep your version instead of theirs.'); }
      const gone = f.was.filter(p => !out.photos.includes(p)); leave(); recipes = [row, ...recipes.filter(x => x.id !== row.id)].sort((a, b) => a.created_at < b.created_at ? 1 : -1);
      photoStore.remove(gone).catch(() => {}); toast('Saved'); location.replace('#r=' + row.id);
    } catch (e) { tell(why(e, 'Your recipe could not be saved. It is still here.')); } }); };
  const cancel = () => { const g = f.fresh; leave(); photoStore.remove(g).catch(() => {}); location.replace(f.id ? '#r=' + f.id : '#'); };
  const go = h('button', { type: 'button', className: 'main', onclick: save }, 'Save');
  put(view, h('div', { className: 'form' }, h('div', { className: 'save' }, sure('Cancel', 'Discard?', '', cancel), go),
    h('h1', {}, old ? 'Edit recipe' : 'New recipe'), saved && h('p', { className: 'msg' }, 'You’re back where you left off. Nothing was lost.'), note,
    h('label', {}, 'Name of the dish', field('title', { maxLength: 150, placeholder: 'Beef rendang' })),
    h('div', { className: 'lab' }, 'Photos', shots), h('div', { className: 'lab' }, 'Cuisine', chips, other),
    h('label', { style: 'max-width:160px' }, 'Serves', h('input', { type: 'number', min: 1, max: 99, inputMode: 'numeric', value: r.serves || '', oninput: e => { r.serves = Math.min(99, Math.max(0, parseInt(e.target.value) || 0)) || null; keep(); } })),
    h('label', {}, 'Ingredients', h('small', {}, 'One on each line'), field('ingredients', { rows: 6, maxLength: 10000, placeholder: '1 kg beef\n400 ml coconut milk\n5 lime leaves' }, 'textarea')),
    h('div', { className: 'lab' }, 'Steps', h('small', {}, 'Write the time in your step, such as “fry for 5 minutes”, and it fills in below.'), steps, h('button', { type: 'button', onclick: () => { if (r.steps.length < 60) { r.steps.push(blankStep()); keep(); drawSteps(r.steps.length - 1); } } }, 'Add a step')),
    h('label', {}, 'Notes', field('notes', { rows: 3, maxLength: 5000, placeholder: 'Less chilli for the kids' }, 'textarea')),
    h('label', {}, 'Where is it from?', h('small', {}, 'Paste a website link, if you found it online'), field('source', { inputMode: 'url', autocapitalize: 'off', autocomplete: 'off', maxLength: 1000, placeholder: 'https://' })),
    old && sure('Delete recipe', 'Tap again to delete it for everyone', 'danger', async () => { try { await recipeStore.remove(old.id); photoStore.remove([...new Set([...old.photos, ...f.fresh])]).catch(() => {}); leave(); recipes = recipes.filter(x => x.id !== old.id); toast(old.title + ' was deleted'); location.replace('#'); } catch (e) { tell('It could not be deleted. Check your connection and try again.'); } })));
  drawShots(); drawChips(); drawSteps();
};

/* ideas */
const drawIdeas = () => {
  let c = memo('ideas'); if (!Object.hasOwn(CUISINES, c || '')) c = 'Chinese';
  const box = h('div'), chip = (t, on, f) => h('button', { type: 'button', className: 'chip', 'aria-pressed': String(on), onclick: f }, t);
  const fill = () => { const q = idea.trim(), { dishes, sites } = CUISINES[c];
    put(box, h('div', { className: 'chips wrap pick', role: 'group', 'aria-label': 'Cuisine' }, Object.keys(CUISINES).map(x => chip(x, x === c, () => { c = x; memo('ideas', x); if (Object.values(CUISINES).some(y => y.dishes.includes(q))) { idea = ''; input.value = ''; } fill(); }))),
      h('h2', {}, 'Dishes to try'), h('div', { className: 'chips wrap' }, dishes.map(d => chip(d, q === d, () => { idea = q === d ? '' : d; input.value = idea; fill(); }))),
      h('h2', {}, q ? 'Find “' + q + '” on' : 'Good ' + c + ' recipe sites'), h('ul', {}, sites.map(s => h('li', {}, h('a', { className: 'site', href: siteLink(s, q), target: '_blank', rel: 'noopener noreferrer' }, h('span', {}, h('b', {}, s.name), h('small', {}, s.about)), icon('out')))))); };
  const input = h('input', { type: 'search', value: idea, placeholder: 'A dish or an ingredient', 'aria-label': 'What do you feel like?', oninput: e => { idea = e.target.value; fill(); } });
  put(view, h('h1', {}, 'What do you feel like?'), h('p', { className: 'lead' }, 'Pick a cuisine, choose a dish or type your own, then open a site. When you like a recipe, copy its link and add it here.'), input, box); fill();
};

/* home: who shares it */
const drawHome = async () => {
  const mine = home.created_by === user.id, me = who(user.id) || '', open = h('ul'), out = h('div'), note = h('p', { className: 'msg', role: 'status', hidden: true }), tell = (t, bad) => { note.textContent = t; note.hidden = !t; note.classList.toggle('bad', !!bad); };
  const address = h('input', { type: 'email', required: true, autocomplete: 'off', placeholder: 'name@example.com' });
  const text = h('input', { value: home.name, maxLength: 60, 'aria-label': 'Name of this home', onchange: async e => { const v = e.target.value.trim(); if (!v) return e.target.value = home.name; try { await homes.rename(home.id, v); home.name = v; tell('Saved.'); } catch (x) { tell('That could not be saved.', true); } } });
  const name = h('input', { value: me, maxLength: 40, onchange: async e => { const v = e.target.value.trim(); if (!v) return e.target.value = who(user.id); try { await homes.myName(home.id, user.id, v); people = await homes.members(home.id); drawHome(); } catch (x) { tell('That could not be saved.', true); } } });
  const invites = async () => { const l = await homes.invites(home.id).catch(() => []); open.replaceChildren(...l.map(i => h('li', {}, h('span', {}, i.email, h('small', {}, new Date(i.expires_at) > new Date() ? 'Invited, not joined yet' : 'The link has expired. Invite again for a new one.')), sure('Cancel', 'Sure?', '', async () => { await homes.cancel(i.id).catch(() => {}); invites(); })))); };
  const send = async e => { e.preventDefault(); const to = address.value.trim(); await busy(e.target.lastChild, async () => { try {
    const link = location.origin + '/#join=' + await homes.invite(home.id, to), words = 'Join our recipe book, ' + home.name + ': ' + link; address.value = ''; tell('');
    const copy = h('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(link); copy.textContent = 'Copied'; } catch (x) { tell('Press and hold the link to copy it.'); } } }, 'Copy link');
    out.replaceChildren(h('div', { className: 'share' }, h('p', {}, 'Send this link to ' + to + '. It works once, for 7 days. Only send it to them.'), h('p', {}, link), h('div', { className: 'row' }, navigator.share && h('button', { type: 'button', className: 'main', onclick: () => navigator.share({ text: words }).catch(() => {}) }, 'Send link'), copy))); invites();
  } catch (x) { tell(why(x, 'The invite could not be made.'), true); } }); };
  const app = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  put(view, h('h1', {}, 'Home'), h('p', { className: 'lead' }, 'Everyone here sees the same recipes, and can add and change them.'), note,
    h('section', { className: 'box' }, h('h2', {}, 'People in ' + home.name), h('ul', {}, people.map(p => h('li', {}, h('span', {}, p.name, p.user_id === user.id && h('small', {}, 'You')), mine && p.user_id !== user.id && sure('Remove', 'Sure?', '', async () => { try { await homes.remove(home.id, p.user_id); people = await homes.members(home.id); drawHome(); } catch (e) { tell('That did not work. Please try again.', true); } })))), open),
    h('section', { className: 'box' }, h('h2', {}, 'Invite someone'), h('form', { className: 'stack', onsubmit: send }, h('label', {}, 'Their email', address), h('button', { className: 'main' }, 'Make an invite link')), out),
    h('section', { className: 'box' }, h('h2', {}, 'Settings'), h('div', { className: 'stack' }, h('label', {}, 'Name of this home', text), h('label', {}, 'Your name', name),
      list.length > 1 && h('label', {}, 'Which home to show', h('select', { onchange: e => { memo('home', e.target.value); find = only = ''; load().then(() => location.hash = ''); } }, list.map(k => h('option', { value: k.id, selected: k.id === home.id }, k.name)))),
      !mine && sure('Leave this home', 'Sure? You won’t see its recipes', 'danger', async () => { try { await homes.remove(home.id, user.id); memo('home', null); home = null; await load(); location.hash = ''; } catch (e) { tell('That did not work. Please try again.', true); } }))),
    !app && h('section', { className: 'box' }, h('h2', {}, 'Add to your Home Screen'), h('ol', {}, (/iPhone|iPad/.test(navigator.userAgent) ? ['Tap the Share button in Safari.', 'Scroll down and tap Add to Home Screen.', 'Tap Add.'] : ['Open your browser’s menu.', 'Tap Add to Home screen or Install.']).map(t => h('li', {}, t)))),
    h('p', { className: 'foot' }, 'Signed in as ' + user.email), h('button', { type: 'button', className: 'link', onclick: () => sb.auth.signOut({ scope: 'local' }) }, 'Sign out'), h('p', { className: 'foot' }, 'Version ' + version));
  invites();
};

/* moving between screens */
let at = '', listAt = 0;
const route = () => {
  if (!user || !home) return;
  const [, page, id] = location.hash.match(/^#(\w*)=?(.*)$/) || [, '', ''], key = page + id, moved = key !== at, r = recipes.find(x => x.id === id);
  if (moved && at === '') listAt = scrollY; if (moved && form) form = null; /* the draft stays kept */ at = key;
  if (page === 'r' || page === 'edit') { if (!r) { if (ready) { toast('That recipe is no longer here.'); return location.replace('#'); } return put(view, h('p', { className: 'none' }, 'Loading')); } page === 'r' ? drawRecipe(r) : drawEdit(r); }
  else if (page === 'new') drawEdit(null); else if (page === 'ideas') drawIdeas(); else if (page === 'home') drawHome(); else drawList();
  for (const a of $('tabs').children) a.dataset.tab === (page === 'r' || !page ? 'list' : page === 'edit' ? '' : page) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  if (moved) scrollTo(0, page ? 0 : listAt); };
addEventListener('hashchange', () => { if (/^#join=/.test(location.hash)) return location.reload(); route(); });

/* loading */
const load = async quiet => {
  const me = user.id;
  try { const l = await homes.list(); if (!user || user.id !== me) return; list = l;
    const next = l.find(k => k.id === memo('home')) || l[0]; if (!next) { home = null; ready = false; return show(); }
    if (!home || home.id !== next.id) { recipes = []; ready = false; } home = next;
    const [p, r] = await Promise.all([homes.members(next.id), recipeStore.list(next.id)]); if (!user || user.id !== me) return;
    const same = ready && JSON.stringify([people, recipes]) === JSON.stringify([p, r]); people = p; recipes = r; ready = true; trouble = '';
    if (!quiet) show(); else if (!same && !form && !document.activeElement.matches('input,textarea,select')) route();
  } catch (e) { if (!quiet) { trouble = 'Check your connection, then reload the page.'; if (home) show(); else { $('login').hidden = $('start').hidden = $('app').hidden = true; toast('Your recipes could not be loaded. Check your connection, then reload the page.'); } } } };
document.addEventListener('visibilitychange', () => { awake(); if (!document.hidden && user && home) { load(true); update(); } });

/* signing in, and joining from an invite link */
let mode = 'in', invite = null, opened = null;
const note = (id, t, bad) => { $(id).textContent = t; $(id).hidden = !t; $(id).classList.toggle('bad', !!bad); };
const setMode = m => { mode = m; note('msg', ''); const j = invite;
  $('ltitle').textContent = j ? 'Join ' + j.home : 'Our recipes';
  $('intro').textContent = m === 'join' ? (j.by || 'Someone') + ' invited you to share recipes. Choose a password to make your account.' : m === 'forgot' ? 'Enter your email and we’ll send you a link to set a new password.' : m === 'reset' ? 'Choose a new password.' : j ? (j.by || 'Someone') + ' invited you to share recipes. Sign in with ' + j.email + ' to join.' : 'Your shared recipe book. Sign in with the same email and password as your other zhar.work apps.';
  $('go').textContent = { in: 'Sign in', join: 'Join', forgot: 'Send link', reset: 'Save password' }[m]; $('swap').textContent = m === 'in' ? 'Forgot password?' : 'Back to sign in'; $('swap').hidden = m === 'reset' || m === 'join';
  $('lname').hidden = m !== 'join'; $('name').required = m === 'join'; $('lemail').hidden = m === 'reset'; $('email').required = m !== 'reset'; $('email').readOnly = m === 'join'; if (j) $('email').value = j.email; $('lpass').hidden = m === 'forgot'; $('pass').required = m !== 'forgot'; $('pass').autocomplete = m === 'in' ? 'current-password' : 'new-password'; };
$('swap').onclick = () => setMode(mode === 'in' ? 'forgot' : 'in');
const explain = e => { const c = e.code || ''; return c === 'invalid_credentials' ? 'That email and password don’t match.' : /rate_limit/.test(c) ? 'Too many tries just now. Please wait a while and try again.' : c === 'email_address_not_authorized' ? 'Password emails can’t be sent to this address yet. Ask the person who runs the app.' : c === 'weak_password' ? 'Please choose a stronger password.' : c === 'same_password' ? 'Please choose a password you have not used here before.' : c ? e.message : 'Could not reach the server. Check your connection and try again.'; };
$('auth').onsubmit = async e => { e.preventDefault(); const email = $('email').value.trim(), password = $('pass').value; note('msg', '');
  await busy($('go'), async () => { try {
    if (mode === 'join') { const d = await homes.link({ code: code.get(), password, name: $('name').value }); if (d.error) return note('msg', d.error, true); code.set(''); invite = null; }
    if (mode === 'forgot') { check(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' })); setMode('in'); return note('msg', 'If that email has an account, a link is on its way.'); }
    if (mode === 'reset') { check(await sb.auth.updateUser({ password })); mode = 'in'; return enter(); }
    mode = 'in'; check(await sb.auth.signInWithPassword({ email, password })); $('pass').value = '';
  } catch (x) { note('msg', explain(x), true); } }); };
$('sform').onsubmit = async e => { e.preventDefault(); note('smsg', ''); await busy(e.target.lastElementChild, async () => { try { const id = await homes.start($('shome').value.trim(), $('sname').value.trim()); memo('home', id); await load(); } catch (x) { note('smsg', why(x, 'Your home could not be created.'), true); } }); };
$('sout').onclick = () => sb.auth.signOut({ scope: 'local' });

const show = () => { const inside = user && mode !== 'reset'; $('login').hidden = !!inside; $('start').hidden = !inside || !!home; $('app').hidden = !inside || !home;
  if (inside && !home && !$('sname').value) $('sname').value = user.user_metadata.first_name || ''; if (inside && home) route(); };
const enter = async () => {
  if (!user || mode === 'reset') { if (!user) { const was = opened; opened = home = form = null; list = []; people = []; recipes = []; ready = false; timers = []; tick(); awake(); view.replaceChildren(); photoStore.known.clear(); at = ''; find = only = idea = ''; ticked.clear(); $('big').close(); $('sname').value = ''; if (was) setMode('in'); } return show(); }
  if (opened === user.id) return show(); opened = user.id; $('login').hidden = true;
  if (code.get()) { try { const id = await homes.accept(code.get(), user.user_metadata.first_name || user.email.split('@')[0].slice(0, 40)); memo('home', id); toast('Welcome. You now share these recipes.'); } catch (x) { toast(why(x, 'You could not join the home.')); } code.set(''); invite = null; }
  await load(); };

/* a new version loads by itself on coming back, unless something is being typed or timed */
const version = document.querySelector('meta[name=version]').content;
const update = async () => { const v = await fetch('version.txt', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => t.trim()).catch(() => ''); if (!/^[0-9a-f]{7}$/.test(v) || v === version || form || timers.length || document.activeElement.matches('input,textarea,select')) return; try { if (sessionStorage.getItem('updated') === v) return; sessionStorage.setItem('updated', v); } catch (e) { return; } location.reload(); };

const boot = async () => {
  const j = location.hash.match(/^#join=(\w+)/); if (j) { code.set(j[1]); history.replaceState(null, '', location.pathname); }
  const expired = new URLSearchParams(location.hash.slice(1)).get('error_description');
  const { data } = await sb.auth.getSession(); setMode('in');
  if (code.get() && !data.session) { try { const d = await homes.link({ code: code.get() }); if (d.error) { code.set(''); note('msg', d.error, true); } else { invite = d; setMode(d.known ? 'in' : 'join'); } } catch (e) { note('msg', 'The invite could not be opened. Check your connection and reload.', true); } }
  else if (expired) note('msg', 'That link has expired or was already used. Please ask for a new one.', true);
  sb.auth.onAuthStateChange((event, session) => setTimeout(() => { user = session && session.user; if (event === 'PASSWORD_RECOVERY') setMode('reset'); enter(); }, 0)); /* not inside the callback: Supabase holds a lock there */
};
boot();
}
