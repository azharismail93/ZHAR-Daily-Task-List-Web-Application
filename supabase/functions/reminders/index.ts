// Sends the hourly reminders. Called by the database's schedule every hour with a secret only the
// database knows, or by a signed-in person for a test on their own devices.
import postgres from 'npm:postgres@3.4.7';
import { encrypt, message, newKeys, signature } from './push.js';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2 });
const url = Deno.env.get('SUPABASE_URL')!;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

// The sender's keys are made here on first use and never leave the project.
async function config() {
  const [c] = await sql`select cron_secret, keys from private.push_config`;
  if (c.keys) return c;
  await sql`update private.push_config set keys = ${sql.json(await newKeys())} where keys is null`;
  return (await sql`select cron_secret, keys from private.push_config`)[0];
}

async function send(s: any, keys: any, text: object) {
  const res = await fetch(s.endpoint, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000),
    headers: { authorization: await signature(s.endpoint, keys, 'https://zhar.work'), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '3000', urgency: 'high' },
    body: await encrypt(JSON.stringify(text), s.p256dh, s.auth)
  });
  const said = (await res.text().catch(() => '')).slice(0, 200);
  if (res.status === 404 || res.status === 410) await sql`delete from public.push_devices where id = ${s.id}`; // turned off on that device
  if (!res.ok) console.error('push refused', new URL(s.endpoint).host, res.status, said);
  return res.ok;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  try {
    const { cron_secret, keys } = await config();
    if (req.method === 'GET') return reply(200, { key: keys.pub });
    if (req.method !== 'POST') return reply(405, {});
    const hourly = req.headers.get('x-cron-secret') === cron_secret;
    let list;
    if (hourly) list = await sql`select * from private.reminders_due()`;
    else {
      const who = await fetch(url + '/auth/v1/user', { headers: { authorization: req.headers.get('authorization') || '', apikey: Deno.env.get('SUPABASE_ANON_KEY')! } });
      if (!who.ok) return reply(401, { error: 'sign in first' });
      const { id } = await who.json(), { endpoint } = await req.json();
      list = await sql`select * from private.reminders_test(${id}::uuid, ${String(endpoint)})`;
    }
    const results = await Promise.allSettled(list.map(s => send(s, keys, s.tasks ? message(s.space, s.tasks) : { title: 'Reminders are working', body: 'You have nothing left to do today.' })));
    for (const r of results) if (r.status === 'rejected') console.error('not sent', String(r.reason).slice(0, 200));
    const sent = results.filter(r => r.status === 'fulfilled' && r.value).length;
    return reply(200, { sent, of: list.length });
  } catch (e) { console.error(e); return reply(500, { error: 'something went wrong' }); }
});
