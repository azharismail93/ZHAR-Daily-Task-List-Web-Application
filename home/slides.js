// The phone at the top of the page: shows each app in turn. Swiping works without this file.
{
  const box = document.getElementById('show'), strip = box.querySelector('.slides'), bar = box.querySelector('.now'), title = bar.querySelector('b'), dots = bar.querySelector('div');
  const pages = [...strip.children], names = pages.map(p => p.querySelector('img').alt.split(':')[0]), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = -1, playing = !calm, seen = true, held = false;
  // A copy of the first app at the end lets the strip carry on round instead of running back
  const copy = pages[0].cloneNode(true); copy.setAttribute('aria-hidden', 'true'); copy.firstChild.tabIndex = -1; strip.append(copy);
  pages.forEach(p => { p.querySelector('img').loading = 'eager'; });
  const width = () => strip.clientWidth || 1;
  const go = n => strip.scrollTo({ left: n * width(), behavior: calm ? 'instant' : 'smooth' });
  const buttons = names.map((name, n) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Show ' + name); b.append(document.createElement('i')); b.onclick = () => { play(false); go(n); }; dots.append(b); return b; });
  const halt = document.createElement('button'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.setAttribute('viewBox', '0 0 18 18'); svg.setAttribute('aria-hidden', 'true'); svg.append(path); halt.append(svg); halt.type = 'button'; halt.className = 'halt'; halt.onclick = () => play(!playing); dots.append(halt);
  function play(on) { playing = on; halt.setAttribute('aria-label', on ? 'Stop changing pictures' : 'Change pictures by itself'); path.setAttribute('d', on ? 'M4 3h3.5v12H4zM10.5 3H14v12h-3.5z' : 'M5 2.5v13l10-6.5z'); }
  function mark() {
    const n = Math.round(strip.scrollLeft / width()) % pages.length; if (n === at) return;
    at = n; title.textContent = names[n]; buttons.forEach((b, i) => i === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  }
  let settle;
  strip.addEventListener('scroll', () => { mark(); clearTimeout(settle); settle = setTimeout(() => { if (!held && strip.scrollLeft > (pages.length - .5) * width()) strip.scrollTo({ left: 0, behavior: 'instant' }); }, 160); }, { passive: true });
  strip.addEventListener('touchstart', () => { held = true; play(false); }, { passive: true });
  for (const e of ['touchend', 'touchcancel']) strip.addEventListener(e, () => { held = false; strip.dispatchEvent(new Event('scroll')); }, { passive: true });
  strip.addEventListener('focusin', () => play(false));
  new IntersectionObserver(l => { seen = l[0].isIntersecting; }, { threshold: .15 }).observe(box);
  addEventListener('resize', () => strip.scrollTo({ left: Math.max(at, 0) * width(), behavior: 'instant' }));
  setInterval(() => { if (playing && seen && !document.hidden && !strip.matches(':hover')) go(Math.round(strip.scrollLeft / width()) + 1); }, 4000);
  bar.hidden = false; play(playing); mark();
}
