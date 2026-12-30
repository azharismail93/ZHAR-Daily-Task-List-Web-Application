// Talks to Supabase: sign-in, each person's own tasks, and the owner's invite list.
// The key below is the public one, meant to be in the page. What each person may
// read or change is enforced by the database rules in supabase/schema.sql.
const sb = supabase.createClient('https://tmrgqcvvxwqockxzgfmy.supabase.co', 'sb_publishable_Q4-0_z00Z02epewy9Www8Q_cTeQ5Cdd');

const toRow = o => {
  const r = {};
  for (const k of ['text', 'day', 'due', 'done', 'urgent']) if (k in o) r[k] = o[k];
  if ('from' in o) r.from_day = o.from;
  if ('customer' in o) r.customer_id = o.customer;
  if ('doneAt' in o) r.done_at = o.doneAt ? new Date(o.doneAt).toISOString() : null;
  if ('created' in o) r.created_at = new Date(o.created).toISOString();
  return r;
};
const fromRow = r => ({ id: r.id, text: r.text, day: r.day, due: r.due, from: r.from_day, customer: r.customer_id, done: r.done, doneAt: r.done_at ? Date.parse(r.done_at) : null, urgent: r.urgent, created: Date.parse(r.created_at) });
const check = ({ data, error }) => { if (error) throw error; return data; };

// The signed-in person's list. Changes show at once and are then saved;
// if saving fails, the list is read again so that it shows what is really stored.
function openTasks(onChange, onError) {
  const all = new Map();
  let open = true, saving = 0;
  const tell = () => { if (open) onChange([...all.values()]); };
  const load = async () => {
    const rows = check(await sb.from('tasks').select('*').order('created_at', { ascending: false }).limit(1000));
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
      set: o => save(() => all.set(id, { ...o, id }), () => sb.from('tasks').insert({ id, ...toRow(o) })),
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
