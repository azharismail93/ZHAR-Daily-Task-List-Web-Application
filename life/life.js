// The personal edition's greeting: the time of day, the sky behind it, and the person's name.
{
  const $ = i => document.getElementById(i);
  let name = '';
  const greet = () => {
    const h = new Date().getHours(), part = h < 5 || h >= 19 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'day' : 'evening';
    $('sky').dataset.part = part;
    $('hello').textContent = (h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + (name ? ', ' + name : '') + (h < 5 ? '?' : '');
  };
  greet(); setInterval(greet, 60000); document.addEventListener('visibilitychange', greet);
  sb.auth.onAuthStateChange((event, session) => {
    name = String(session && session.user.user_metadata && session.user.user_metadata.first_name || '').slice(0, 40); greet();
    if (!session) $('namebox').close();
  });
  const tell = t => { $('nmsg').textContent = t; $('nmsg').hidden = !t; };
  $('nameb').onclick = () => { $('items').hidden = true; $('more').setAttribute('aria-expanded', false); tell(''); $('nname').value = name; $('namebox').showModal(); };
  $('nameclose').onclick = () => $('namebox').close();
  $('namebox').onclick = e => { if (e.target === $('namebox')) $('namebox').close(); };
  $('nform').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ data: { first_name: $('nname').value.trim().replace(/\s+/g, ' ') } });
    if (error) return tell('Your name could not be saved. Please try again.');
    $('namebox').close();
  };
}
