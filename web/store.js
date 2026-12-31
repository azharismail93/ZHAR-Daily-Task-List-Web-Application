// Talks to Supabase: sign-in, each person's own tasks, and the owner's invite list.
// The key below is the public one, meant to be in the page. What each person may
// read or change is enforced by the database rules in supabase/schema.sql.
const sb = supabase.createClient('https://tmrgqcvvxwqockxzgfmy.supabase.co', 'sb_publishable_Q4-0_z00Z02epewy9Www8Q_cTeQ5Cdd');

const toRow = o => {
  const r = {};
  for (const k of ['text', 'day', 'due', 'done', 'urgent', 'files']) if (k in o) r[k] = o[k];
  if ('progress' in o) r.in_progress = o.progress;
  if ('from' in o) r.from_day = o.from;
  if ('customer' in o) r.customer_id = o.customer;
  if ('doneAt' in o) r.done_at = o.doneAt ? new Date(o.doneAt).toISOString() : null;
  if ('created' in o) r.created_at = new Date(o.created).toISOString();
  return r;
};
const fromRow = r => ({ id: r.id, text: r.text, day: r.day, due: r.due, from: r.from_day, customer: r.customer_id, done: r.done, doneAt: r.done_at ? Date.parse(r.done_at) : null, urgent: r.urgent, progress: r.in_progress, files: r.files || [], created: Date.parse(r.created_at) });
const check = ({ data, error }) => { if (error) throw error; return data; };

// The signed-in person's list. Changes show at once and are then saved;
// if saving fails, the list is read again so that it shows what is really stored.
function openTasks(onChange, onError) {
  const all = new Map();
  let open = true, saving = 0;
  const tell = () => { if (open) onChange([...all.values()]); };
  const load = async () => {
    const rows = check(await sb.from('tasks').select('*').eq('space', APP.space).order('created_at', { ascending: false }).limit(1000));
    if (saving || !open) return;
    all.clear();
    for (const r of rows) all.set(r.id, fromRow(r));
    tell();
  };
  const save = async (change, request) => {
    change(); tell(); saving++;
    let failed = null;
    try { check(await request()); } catch (e) { failed = e; }
    saving--;
    if (failed) { load().catch(() => {}); throw failed; }
  };
  load().catch(e => { if (open) onError(e); });
  return {
    refresh: () => load().catch(() => {}),
    close: () => { open = false; },
    doc: (id = crypto.randomUUID()) => ({
      id,
      set: o => save(() => all.set(id, { ...o, id }), () => sb.from('tasks').insert({ id, space: APP.space, ...toRow(o) })),
      update: o => save(() => { if (all.has(id)) all.set(id, { ...all.get(id), ...o }); }, () => sb.from('tasks').update(toRow(o)).eq('id', id)),
      delete: () => save(() => all.delete(id), () => sb.from('tasks').delete().eq('id', id))
    })
  };
}

const customerStore = {
  list: async () => check(await sb.from('customers').select('id,name').limit(1000)),
  add: async name => check(await sb.from('customers').insert({ name }).select('id,name').single()),
  rename: async (id, name) => check(await sb.from('customers').update({ name }).eq('id', id)),
  remove: async id => check(await sb.from('customers').delete().eq('id', id))
};

// Photos and documents, in a private storage area with one folder per person.
const KINDS = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif',
  pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};
// Each edition keeps its files apart, so that tidying up in one never touches the other's.
const folder = userId => userId + (APP.space === 'work' ? '' : '/' + APP.space);
const fileStore = {
  max: 10 * 1024 * 1024,
  // Photos are made smaller first, which also drops hidden details such as where they were taken.
  async prepare(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const type = KINDS[ext] || (Object.values(KINDS).includes(file.type) ? file.type : null);
    if (!type) throw { code: 'type' };
    if (type.startsWith('image/') && type !== 'image/gif') try {
      const pic = await createImageBitmap(file), k = Math.min(1, 2000 / Math.max(pic.width, pic.height)), c = document.createElement('canvas');
      c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(pic, 0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85));
      if (blob) return { blob, type: 'image/jpeg', ext: 'jpg' };
    } catch (e) { /* a format this browser can't read: keep it as it is */ }
    return { blob: file, type, ext: Object.keys(KINDS).find(k => KINDS[k] === type) };
  },
  async add(userId, file) {
    const { blob, type, ext } = await this.prepare(file);
    if (blob.size > this.max) throw { code: 'size' };
    const path = folder(userId) + '/' + crypto.randomUUID() + '.' + ext;
    check(await sb.storage.from('files').upload(path, blob, { contentType: type }));
    return { path, name: file.name.slice(0, 150), type, size: blob.size };
  },
  // Private links that stop working after an hour
  async links(files) {
    const got = check(await sb.storage.from('files').createSignedUrls(files.map(f => f.path), 3600));
    return files.map(f => { const g = got.find(x => x.path === f.path); return g && g.signedUrl ? g.signedUrl + (/^image|pdf$/.test(f.type) ? '' : '&download=' + encodeURIComponent(f.name)) : null; });
  },
  remove: async paths => { if (paths.length) check(await sb.storage.from('files').remove(paths)); },
  // Files that no task uses any more, left alone for a day in case they are still being added
  async unused(userId, used) {
    const all = check(await sb.storage.from('files').list(folder(userId), { limit: 1000 }));
    return all.filter(o => o.id && !used.has(folder(userId) + '/' + o.name) && Date.now() - Date.parse(o.created_at) > 864e5).map(o => folder(userId) + '/' + o.name);
  }
};

// Hourly reminders for this device. The server's half is in supabase/functions/reminders.
const pushStore = {
  works: 'serviceWorker' in navigator && 'PushManager' in self && 'Notification' in self,
  key: 'BM1nokPHAMzRSRex_n8YLu3BtHhPcnoOK8W57rUN9ad_HonjYFxyPqhX4YolSE8aQzcLRAvwFwRzAcknmPlG5tk', // the public half
  async sub() { const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; },
  zone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  // This device's saved settings, or null when reminders are off
  async get() {
    const s = this.works && await this.sub(); if (!s) return null;
    return check(await sb.from('push_devices').select('from_hour,to_hour,every_hours,tz').eq('endpoint', s.endpoint).maybeSingle());
  },
  async on(times) {
    const old = await this.sub(); if (old) await old.unsubscribe(); // it may belong to someone who used this device before
    const reg = await navigator.serviceWorker.ready;
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this.key }), { p256dh, auth } = s.toJSON().keys;
    try { check(await sb.from('push_devices').insert({ space: APP.space, endpoint: s.endpoint, p256dh, auth, tz: this.zone(), ...times })); }
    catch (e) { await s.unsubscribe().catch(() => {}); throw e; }
  },
  async change(times) { const s = await this.sub(); check(await sb.from('push_devices').update({ ...times, tz: this.zone() }).eq('endpoint', s.endpoint)); },
  async off() {
    const s = this.works && await this.sub(); if (!s) return;
    const gone = await sb.from('push_devices').delete().eq('endpoint', s.endpoint).then(r => !r.error, () => false);
    if (!await s.unsubscribe().catch(() => false) && !gone) throw new Error('still on');
  },
  async test() { const s = await this.sub(); const { data, error } = await sb.functions.invoke('reminders', { body: { endpoint: s.endpoint } }); if (error || !data.sent) throw error || new Error('not sent'); }
};
if (pushStore.works) navigator.serviceWorker.register('sw.js').catch(() => {});
