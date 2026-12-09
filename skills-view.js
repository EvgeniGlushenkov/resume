(() => {
  const links = [...document.querySelectorAll('[data-skill]')];
  if (!links.length) return;
  let selected = 'ai';
  function render() {
    const requested = location.hash.slice(1);
    if (links.some(link => link.dataset.skill === requested)) selected = requested;
    for (const link of links) {
      const active = link.dataset.skill === selected;
      document.getElementById(link.dataset.skill).hidden = !active;
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }
  // Reveal the destination before the browser follows its anchor.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link && links.some(item => item.hash === link.hash)) {
      document.getElementById(link.hash.slice(1)).hidden = false;
    }
  });
  window.addEventListener('hashchange', render);
  render();
})();

(() => {
  const kam = document.querySelector('[data-skill="kam"]');
  if (!kam) return;
  let clicks = 0;
  let last = 0;
  kam.addEventListener('click', event => {
    const now = performance.now();
    if (now - last >= 2500) clicks = 0;
    last = now;
    if (++clicks === 7) {
      event.preventDefault();
      location.assign('avito.html');
    }
  });
})();
