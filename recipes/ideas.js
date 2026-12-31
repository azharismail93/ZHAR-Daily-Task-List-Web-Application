// Where to look for new recipes. "find" is a site's own search; without it, the search goes through Google.
const CUISINES = {
  Chinese: { dishes: ['Steamed fish', 'Mapo tofu', 'Sweet and sour chicken', 'Hot and sour soup'], sites: [
    { name: 'The Woks of Life', about: 'A family’s home cooking, over 1,600 recipes and guides', url: 'https://thewoksoflife.com/' },
    { name: 'Red House Spice', about: 'Classic dishes made simpler, with exact measurements', url: 'https://redhousespice.com/' },
    { name: 'Omnivore’s Cookbook', about: 'Chinese cooking for a modern home kitchen', url: 'https://omnivorescookbook.com/' }] },
  French: { dishes: ['Ratatouille', 'Quiche', 'Crêpes', 'Onion soup'], sites: [
    { name: 'Pardon Your French', about: 'Everyday and regional French cooking', url: 'https://www.pardonyourfrench.com/', find: 'https://www.pardonyourfrench.com/?s=' },
    { name: 'RecipeTin Eats', about: 'French favourites, explained step by step', url: 'https://www.recipetineats.com/category/french-recipes/', find: 'https://www.recipetineats.com/?s=' },
    { name: 'Once Upon a Chef', about: 'French classics for home cooks', url: 'https://www.onceuponachef.com/cuisine/french' }] },
  Malay: { dishes: ['Rendang', 'Ayam masak merah', 'Asam pedas', 'Nasi lemak'], sites: [
    { name: 'Rasa Malaysia', about: 'Malaysian favourites, many from family recipes', url: 'https://rasamalaysia.com/recipes/malaysian-recipes/', find: 'https://rasamalaysia.com/?s=' },
    { name: 'Nomadette', about: 'Malay family recipes for any day of the week', url: 'https://nomadette.com/' },
    { name: 'Malaysian Chinese Kitchen', about: 'Its collection of Malay dishes', url: 'https://www.malaysianchinesekitchen.com/category/cuisine/malay/' }] },
  Indonesian: { dishes: ['Soto ayam', 'Ayam penyet', 'Gado-gado', 'Nasi goreng'], sites: [
    { name: 'Cook Me Indonesian', about: 'Traditional dishes and spice pastes', url: 'https://www.cookmeindonesian.com/', find: 'https://www.cookmeindonesian.com/?s=' },
    { name: 'What To Cook Today', about: 'Indonesian and Southeast Asian home cooking', url: 'https://whattocooktoday.com/category/by-country/southeast-asia/indonesia', find: 'https://whattocooktoday.com/?s=' },
    { name: 'Daily Cooking Quest', about: 'Easy Indonesian recipes, one dish at a time', url: 'https://dailycookingquest.com/cuisines/indonesian.html' }] }
};
const siteLink = (s, q) => !q ? s.url : s.find ? s.find + encodeURIComponent(q) : 'https://www.google.com/search?q=' + encodeURIComponent(q + ' site:' + new URL(s.url).hostname.replace(/^www\./, ''));

// Ways of cooking, and the words that point to each one, in English, Malay and Indonesian
const METHODS = [
  ['Deep-fry', /deep[- ]?fr(y|ied)/i], ['Stir-fry', /stir[- ]?fr(y|ied)|\btumis\b/i], ['Pan-fry', /pan[- ]?fr(y|ied)|\bsear\b/i], ['Fry', /\bfr(y|ied)\b|\bgoreng\b|saut[eé]/i],
  ['Steam', /\bsteam(ed)?\b|\bkukus\b/i], ['Simmer', /\bsimmer\b|\breneh\b|\bstew\b|\bbraise\b/i], ['Boil', /\bboil(ed)?\b|\brebus\b|\bdidih\b|\bblanch\b/i],
  ['Bake', /\bbake\b/i], ['Roast', /\broast\b/i], ['Grill', /\bgrill\b|\bbakar\b|\bpanggang\b/i], ['Marinate', /\bmarinate\b|\bperap\b/i], ['Soak', /\bsoak\b|\brendam\b/i], ['Chill', /\bchill\b|\brefrigerate\b/i], ['Rest', /\brest\b|\bprove\b|\bproof\b/i], ['Cook', /\bcook\b|\bmasak\b/i]
];
// Reads "Steam for 12 minutes" as Steam, 12. Of a range, the shorter time, so that you check early.
function readStep(text) {
  let first = null;
  for (const [name, re] of METHODS) { const at = text.search(re); if (at >= 0 && (!first || at < first.at)) first = { name, at }; }
  let minutes = 0;
  for (const m of text.matchAll(/(\d+(?:[.,]\d+)?|\bhalf an|\ban?)\s*(?:(?:-|–|to|hingga)\s*\d+(?:[.,]\d+)?\s*)?(hours?|hrs?|jam|minutes?|mins?|minit|menit|seconds?|secs?|saat|detik)\b/gi)) {
    const n = /half/i.test(m[1]) ? .5 : /^an?$/i.test(m[1]) ? 1 : parseFloat(m[1].replace(',', '.')), u = m[2].toLowerCase();
    minutes += n * (/^(h|jam)/.test(u) ? 60 : /^(s|detik)/.test(u) ? 1 / 60 : 1);
    if (!/^\s*(and|dan)?\s*\d+\s*(m|s|d)/i.test(text.slice(m.index + m[0].length))) break; // "1 hour 30 minutes" is one time
  }
  return { method: first ? first.name : '', minutes: Math.round(minutes * 60) / 60 };
}
function showTime(min) {
  const s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return [h && h + ' hr', m && m + ' min', x && x + ' sec'].filter(Boolean).join(' ');
}
