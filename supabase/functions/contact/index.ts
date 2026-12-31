// The contact form on zhar.work. Keeps each message in the database, then emails it to the owner
// with Resend (the key is the secret RESEND_API_KEY). The owner's address comes from the database, so it is in neither the page
// nor this repository. Called again by a schedule for messages whose email did not go out.
import postgres from 'npm:postgres@3.4.7';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2 });
const site = 'https://zhar.work';
const cors = { 'access-control-allow-origin': site, 'access-control-allow-headers': 'content-type', vary: 'origin' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

async function email(m: any) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) { console.error('email not sent: RESEND_API_KEY is not set'); return false; } // the message waits in the database
  await sql`update private.messages set tries = tries + 1 where id = ${m.id}`;
  try {
    const [o] = await sql`select email from public.invites where is_owner limit 1`;
    const post = (from: string, n: string) => fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json', 'idempotency-key': 'contact-' + n + m.id },
      body: JSON.stringify({ from, to: [o.email], reply_to: m.email, subject: 'Message from ' + m.name, text: m.message + '\n\n' + m.name + '\n' + m.email + '\nSent from the contact form on zhar.work' })
    });
    // From our own domain; until that is verified with Resend, from its starter address
    let res = await post('zhar.work <website@zhar.work>', '');
    if (res.status === 403) { await res.body?.cancel(); res = await post('zhar.work <onboarding@resend.dev>', 'starter-'); }
    if (res.ok) await sql`update private.messages set sent = true where id = ${m.id}`; else console.error('email not sent', res.status, (await res.text()).slice(0, 200));
    return res.ok;
  } catch (e) { console.error('email not sent', String(e).slice(0, 200)); return false; }
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return reply(405, {});
  try {
    const secret = req.headers.get('x-cron-secret');
    if (secret) {
      const [c] = await sql`select cron_secret from private.push_config`;
      if (secret !== c.cron_secret) return reply(401, {});
      const late = await sql`select * from private.messages where not sent and tries < 8 order by created_at limit 10`;
      let sent = 0; for (const m of late) if (await email(m)) sent++;
      return reply(200, { sent, of: late.length });
    }
    const b = await req.json(), one = (v: unknown, n: number) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, n);
    const name = one(b.name, 80), from = one(b.email, 254), message = String(b.message ?? '').trim().slice(0, 4000);
    if (b.website) return reply(200, { ok: true }); // a hidden box that only robots fill in
    if (!name || message.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) return reply(200, { error: 'Please fill in your name, a valid email and a message.' });
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    const [m] = await sql`select * from private.take_message(${name}, ${from}, ${message}, ${ip})`;
    if (!m) return reply(200, { error: 'Too many messages just now. Please try again later.' });
    await email(m);
    return reply(200, { ok: true });
  } catch (e) { console.error(e); return reply(500, { error: 'Something went wrong. Please try again.' }); }
});
