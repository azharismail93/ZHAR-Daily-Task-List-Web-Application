// Runs the game rooms. Every move goes through here, so the answers never reach a player's phone early.
// After a move, a short "something changed" note goes out over Realtime and each phone asks for its own view.
import postgres from 'npm:postgres@3.4.7';
import { act, addPlayer, newGame, Oops, setWeekly, takeDue, view } from './game.js';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3 });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });
const tell = (t: any, id: string, v: number) => t`select realtime.send(${t.json({ v })}, 'move', ${'pusing:' + id}, false)`;
// Adds what was just earned to the scoreboard. The same nickname always adds to the same row.
const today = (t: any) => t`(now() at time zone 'Asia/Singapore')::date`;
const score = async (t: any, g: any) => {
  const rows = takeDue(g).sort((a: any, b: any) => a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1);
  for (const r of rows) await t`insert into private.trivia_scores as s (key, day, name, points, wins, games, solved, correct)
    values (${r.name.toLowerCase()}, ${today(t)}, ${r.name}, ${r.points}, ${r.wins}, ${r.games}, ${r.solved}, ${r.correct})
    on conflict (key, day) do update set name = excluded.name, points = s.points + excluded.points, wins = s.wins + excluded.wins,
      games = s.games + excluded.games, solved = s.solved + excluded.solved, correct = s.correct + excluded.correct`;
};
let read = 0; // the weekly phrases are read again every ten minutes
const weekly = async () => { if (Date.now() - read < 600000) return; read = Date.now(); try { setWeekly(await sql`select id, phrase, category, clue, fact from private.trivia_phrases where active order by id`); } catch (e) { read = 0; console.error(e); } };
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
const uuid = /^[0-9a-f-]{36}$/;

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return reply({}, 405);
  try {
    const b = await req.json(), now = Date.now();
    if (b.do === 'board') {
      const since = (from: any) => sql`select (array_agg(name order by day desc))[1] as name, sum(points)::int as points, sum(wins)::int as wins, sum(games)::int as games, sum(solved)::int as solved, sum(correct)::int as correct
        from private.trivia_scores where day >= ${from} group by key having sum(points) > 0 order by 2 desc, 3 desc, key limit 50`;
      const [day, week] = await Promise.all([since(today(sql)), since(sql`date_trunc('week', now() at time zone 'Asia/Singapore')::date`)]); // weeks start on Monday
      return reply({ day, week });
    }
    if (b.do === 'create') {
      const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
      const [n] = await sql`select count(*)::int as here, (select count(*)::int from private.trivia_rooms where created_at > now() - interval '1 hour') as everywhere
        from private.trivia_rooms where maker = md5(${ip}) and created_at > now() - interval '1 hour'`;
      if (n.here >= 20 || n.everywhere >= 300) return reply({ error: 'Too many new rooms just now. Please try again later.' });
      const g = newGame(), token = crypto.randomUUID(); addPlayer(g, b.name, token, b.seen);
      for (let k = 0; k < 8; k++) {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(4)), x => LETTERS[x % LETTERS.length]).join('');
        const [r] = await sql`insert into private.trivia_rooms (code, maker, g) values (${code}, md5(${ip}), ${sql.json(g as any)}) on conflict (code) do nothing returning id`;
        if (r) return reply({ room: r.id, code, token, v: 1, game: view(g, 0, now) });
      }
      return reply({ error: 'No room is free. Please try again.' });
    }
    if (b.do === 'join') {
      const code = String(b.code || '').toUpperCase().trim();
      return reply(await sql.begin(async t => {
        const [r] = await t`select id, v, g from private.trivia_rooms where code = ${code} for update`;
        if (!r) return { error: 'There is no room with that code.' };
        const token = crypto.randomUUID(), seat = addPlayer(r.g, b.name, token, b.seen);
        await t`update private.trivia_rooms set g = ${t.json(r.g)}, v = v + 1, touched_at = now() where id = ${r.id}`; await tell(t, r.id, r.v + 1);
        return { room: r.id, code, token, v: r.v + 1, game: view(r.g, seat, now) };
      }));
    }
    if (!uuid.test(b.room) || !uuid.test(b.token)) return reply({ gone: true });
    if (b.do === 'state') {
      const [r] = await sql`select v, code, g from private.trivia_rooms where id = ${b.room}`, seat = r ? r.g.players.findIndex((p: any) => p.token === b.token && !p.gone) : -1;
      return reply(seat < 0 ? { gone: true } : { v: r.v, code: r.code, game: view(r.g, seat, now) });
    }
    await weekly();
    return reply(await sql.begin(async t => {
      const [r] = await t`select v, g from private.trivia_rooms where id = ${b.room} for update`, seat = r ? r.g.players.findIndex((p: any) => p.token === b.token && !p.gone) : -1;
      if (seat < 0) return { gone: true };
      if (act(r.g, seat, b, now) === false) return { v: r.v, game: view(r.g, seat, now) }; // a tick that came too early or too late
      await score(t, r.g);
      await t`update private.trivia_rooms set g = ${t.json(r.g)}, v = v + 1, touched_at = now() where id = ${b.room}`; await tell(t, b.room, r.v + 1);
      return b.do === 'leave' ? { gone: true } : { v: r.v + 1, game: view(r.g, seat, now) };
    }));
  } catch (e) {
    if (e instanceof Oops) return reply({ error: e.message });
    console.error(e); return reply({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
