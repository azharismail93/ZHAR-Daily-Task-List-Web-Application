// Talks to Supabase: sign-in, homes, recipes and photos. The key is the public one, meant to be in the
// page. Who may read or change what is enforced by the rules in supabase/schema.sql.
const sb = supabase.createClient('https://tmrgqcvvxwqockxzgfmy.supabase.co', 'sb_publishable_Q4-0_z00Z02epewy9Www8Q_cTeQ5Cdd');
const check = ({ data, error }) => { if (error) throw error; return data; };
const FIELDS = ['title', 'cuisine', 'serves', 'ingredients', 'steps', 'notes', 'source', 'photos'];

const homes = {
  list: async () => check(await sb.from('kitchens').select('id,name,created_by,created_at').order('created_at')),
  members: async id => check(await sb.from('kitchen_members').select('user_id,name').eq('kitchen_id', id).order('joined_at')),
  invites: async id => check(await sb.from('kitchen_invites').select('id,email,expires_at').eq('kitchen_id', id).order('email')),
  start: async (home, me) => check(await sb.rpc('create_kitchen', { home, me })),
  invite: async (home, address) => check(await sb.rpc('invite_to_kitchen', { home, address })),
  accept: async (code, me) => check(await sb.rpc('accept_invite', { code, me })),
  rename: async (id, name) => check(await sb.from('kitchens').update({ name }).eq('id', id)),
  myName: async (id, user, name) => check(await sb.from('kitchen_members').update({ name }).eq('kitchen_id', id).eq('user_id', user)),
  remove: async (id, user) => check(await sb.from('kitchen_members').delete().eq('kitchen_id', id).eq('user_id', user)),
  cancel: async id => check(await sb.from('kitchen_invites').delete().eq('id', id)),
  // The invite link's own service: who is inviting, and making an account for a new person
  link: async body => { const { data, error } = await sb.functions.invoke('join', { body }); if (error) throw error; return data; }
};

const recipeStore = {
  list: async home => check(await sb.from('recipes').select('*').eq('kitchen_id', home).order('created_at', { ascending: false }).limit(1000)),
  add: async (home, r) => check(await sb.from('recipes').insert({ kitchen_id: home, ...r }).select().single()),
  // Saves only if nobody changed the recipe since it was opened; null when somebody did
  save: async (id, seen, r) => check(await sb.from('recipes').update(r).eq('id', id).eq('updated_at', seen).select())[0] || null,
  remove: async id => check(await sb.from('recipes').delete().eq('id', id))
};

// Photos: a private folder per home, each photo in two sizes. Made smaller here first, which also
// drops hidden details such as where they were taken.
const small = p => p.replace(/\.jpg$/, '.s.jpg');
const photoStore = {
  known: new Map(),
  async add(home, file) {
    let pic; try { pic = await createImageBitmap(file); } catch (e) { throw { code: 'type' }; }
    const draw = max => {
      const k = Math.min(1, max / Math.max(pic.width, pic.height)), c = document.createElement('canvas');
      c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(pic, 0, 0, c.width, c.height);
      return c;
    };
    const blob = c => new Promise((ok, bad) => c.toBlob(b => b ? ok(b) : bad({ code: 'type' }), 'image/jpeg', .82));
    const path = home + '/' + crypto.randomUUID() + '.jpg', thumb = draw(520), put = sb.storage.from('recipes'), o = { contentType: 'image/jpeg', cacheControl: '31536000' };
    check(await put.upload(path, await blob(draw(1600)), o));
    check(await put.upload(small(path), await blob(thumb), o));
    this.known.set(small(path), { url: thumb.toDataURL('image/jpeg', .8), until: Infinity });
    return path;
  },
  // Private links that stop working after an hour
  async links(paths) {
    const now = Date.now(), need = [...new Set(paths)].filter(p => !(this.known.get(p) || {}).until || this.known.get(p).until < now);
    for (let i = 0; i < need.length; i += 200) for (const g of check(await sb.storage.from('recipes').createSignedUrls(need.slice(i, i + 200), 3600)))
      if (g.signedUrl) this.known.set(g.path, { url: g.signedUrl, until: now + 33e5 });
    return paths.map(p => (this.known.get(p) || {}).url || '');
  },
  remove: async paths => { if (paths.length) check(await sb.storage.from('recipes').remove(paths.flatMap(p => [p, small(p)]))); }
};
