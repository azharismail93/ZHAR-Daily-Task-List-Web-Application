// Keeps each company. The page plays the same rules to feel quick, then sends its moves here; this copy is the one that counts.
import postgres from 'npm:postgres@3.4.7';
import { newGame, Oops, replay, wealth } from './game.js';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3 });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });
const LETTERS = 'BCDFGHJKMNPQRSTVWXYZ23456789';
const tidy = (c: unknown) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return reply({}, 405);
  try {
    const text = await req.text(); if (text.length > 60000) return reply({ error: 'That was too much at once.' }, 413);
    const b = JSON.parse(text), ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    if (b.do === 'start') {
      const [n] = await sql`select count(*) filter (where maker = md5(${ip}))::int as here, count(*)::int as everywhere from private.shophouse_saves where created_at > now() - interval '1 hour'`;
      if (n.here >= 12 || n.everywhere >= 200) return reply({ error: 'Too many new companies just now. Please try again later.' });
      const s = newGame(b.name), code = Array.from(crypto.getRandomValues(new Uint8Array(12)), x => LETTERS[x % LETTERS.length]).join('');
      await sql`insert into private.shophouse_saves (code, maker, name, s) values (${code}, md5(${ip}), ${s.name}, ${sql.json(s as any)})`;
      return reply({ code, v: 1, s });
    }
    if (b.do === 'board') {
      const top = (col: string, extra = sql``) => sql`select name, ${sql(col)} as worth, day, code = ${tidy(b.code)} as you from private.shophouse_saves where ${sql(col)} is not null ${extra} order by ${sql(col)} desc limit 20`;
      const [now, d30, d100] = await Promise.all([top('worth', sql`and not closed and day > 1`), top('d30'), top('d100')]);
      return reply({ now, d30, d100 });
    }
    const code = tidy(b.code); if (code.length !== 12) return reply({ error: 'That save code isn’t right.', gone: true });
    if (b.do === 'load') { const [r] = await sql`select v, s from private.shophouse_saves where code = ${code}`; return reply(r ? { code, v: r.v, s: r.s } : { error: 'No company has that save code.', gone: true }); }
    if (b.do !== 'play' || !Array.isArray(b.moves) || b.moves.length > 400) return reply({ error: 'Unknown move.' }, 400);
    return reply(await sql.begin(async t => {
      const [r] = await t`select v, s from private.shophouse_saves where code = ${code} for update`;
      if (!r) return { error: 'No company has that save code.', gone: true };
      if (r.v !== b.v) return { v: r.v, s: r.s, moved: true }; // played on another device, or an answer got lost on the way
      const { s, error } = replay(r.s, b.moves, !!b.run), w = wealth(s);
      await t`update private.shophouse_saves set s = ${t.json(s)}, v = v + 1, worth = ${w}, day = ${s.day}, closed = ${s.over}, d30 = ${s.marks[30] ?? null}, d100 = ${s.marks[100] ?? null}, touched_at = now() where code = ${code}`;
      return { v: r.v + 1, s, error };
    }));
  } catch (e) {
    if (e instanceof Oops) return reply({ error: e.message });
    console.error(e); return reply({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
