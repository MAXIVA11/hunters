// Attack path: click a step or "Next step". Without script, and on phones, all four screens are simply shown.
{
  const list = document.getElementById('steps'), next = document.getElementById('next');
  if (list) {
    const items = [...list.children], buttons = items.map(li => li.querySelector('button')), wide = matchMedia('(min-width:960px)');
    let at = 0;
    const show = n => {
      at = n;
      items.forEach((li, i) => { li.classList.toggle('on', i === n); li.classList.toggle('past', i < n); });
      buttons.forEach((b, i) => b.setAttribute('aria-expanded', String(!wide.matches || i === n)));
      next.textContent = n === items.length - 1 ? 'Start again' : 'Next step';
    };
    const go = n => { list.classList.add('go'); show(n); };
    const fit = () => { buttons.forEach(b => { b.disabled = !wide.matches; }); show(at); };
    buttons.forEach((b, i) => b.addEventListener('click', () => go(i)));
    next.addEventListener('click', () => go((at + 1) % items.length));
    next.hidden = false;
    wide.addEventListener('change', fit);
    fit();
  }
  // Write-up: mark the section being read in "On this page".
  const links = [...document.querySelectorAll('.toc a')], heads = links.map(a => document.getElementById(a.hash.slice(1)));
  if (links.length) {
    const mark = () => {
      let n = -1;
      heads.forEach((h, i) => { if (h && h.getBoundingClientRect().top < innerHeight * .35) n = i; });
      if (innerHeight + scrollY > document.querySelector('.prose').getBoundingClientRect().bottom + scrollY) n = Math.max(n, links.length - 1);
      links.forEach((a, i) => i === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
}
