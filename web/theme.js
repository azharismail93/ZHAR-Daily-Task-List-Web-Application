// The color theme. Loaded in the page's head so that the right colors show from the start.
const THEMES = {
  ...APP.theme,
  // name: [label, page, card, main color]
  blue: ['Blue', '#e6f0fb', '#ffffff', '#1557b0'],
  green: ['Green', '#e5f3ea', '#ffffff', '#1b6b45'],
  sand: ['Sand', '#faf0e4', '#ffffff', '#944a14'],
  grey: ['Grey', '#eceff2', '#ffffff', '#36424f'],
  dark: ['Dark', '#0e1724', '#24344b', '#2b6cd0'],
  auto: ['Match my phone', `linear-gradient(105deg,${APP.theme ? '#e1f3f0' : '#e6f0fb'} 50%,#0e1724 50.5%)`, 'linear-gradient(105deg,#ffffff 50%,#24344b 50.5%)', '#2b6cd0']
};
const night = matchMedia('(prefers-color-scheme: dark)');
const DAY = Object.keys(THEMES)[0];
let theme = DAY;
try { const t = localStorage.getItem('theme'); if (Object.hasOwn(THEMES, t || '')) theme = t; } catch (e) {}
function showTheme() {
  const t = theme === 'auto' ? (night.matches ? 'dark' : DAY) : theme; // auto: the first theme by day, dark when the phone is dark
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]').content = THEMES[t][1];
}
function setTheme(t) { theme = t; showTheme(); try { localStorage.setItem('theme', t); } catch (e) {} }
night.addEventListener('change', showTheme);
showTheme();
