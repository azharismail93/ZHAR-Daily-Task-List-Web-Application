// The recipe app's invite link. Shows who invited you, and makes the account for a new person.
// The link's code stands in for a confirmation email. Only invites made by the owner of the apps can
// make accounts; otherwise anyone could open an account in another person's email.
import postgres from 'npm:postgres@3.4.7';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2 });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });
const no = (error: string) => reply(200, { error });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return reply(405, {});
  try {
    const b = await req.json(), code = String(b.code || '');
    if (!/^[0-9a-f]{40}$/.test(code)) return no('This link is not complete. Please open the whole link.');
    const [i] = await sql`select i.email, k.name as home, m.name as by, exists (select 1 from auth.users u where lower(u.email) = i.email) as known,
        exists (select 1 from public.invites x join auth.users o on lower(o.email) = x.email where o.id = i.created_by and x.is_owner) as allowed
      from public.kitchen_invites i join public.kitchens k on k.id = i.kitchen_id left join public.kitchen_members m on m.kitchen_id = k.id and m.user_id = i.created_by
      where i.code_hash = encode(extensions.digest(${code}, 'sha256'), 'hex') and i.expires_at > now()`;
    if (!i) return no('This invite has expired or was already used. Please ask for a new link.');
    if (!('password' in b)) return reply(200, i);
    if (i.known) return no('This email already has an account. Please sign in instead.');
    if (!i.allowed) return no('New accounts need an invite from the owner of the app.');
    const password = String(b.password), name = String(b.name || '').trim().slice(0, 40);
    if (password.length < 8 || password.length > 72) return no('Please choose a password with 8 to 72 characters.');
    if (!name) return no('Please enter your name.');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const made = await fetch(Deno.env.get('SUPABASE_URL') + '/auth/v1/admin/users', {
      method: 'POST', headers: { authorization: 'Bearer ' + key, apikey: key, 'content-type': 'application/json' },
      body: JSON.stringify({ email: i.email, password, email_confirm: true, user_metadata: { first_name: name } })
    });
    const user = await made.json();
    if (!made.ok) { console.error('account not made', made.status, user.error_code || user.code); return no(user.error_code === 'weak_password' ? 'Please choose a stronger password.' : 'The account could not be made. Please try again.'); }
    await sql`select private.join_kitchen(${user.id}::uuid, ${code}, ${name})`;
    return reply(200, { ok: true, email: i.email });
  } catch (e) { console.error(e); return reply(500, { error: 'Something went wrong. Please try again.' }); }
});
