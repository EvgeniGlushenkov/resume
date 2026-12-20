(() => {
  const links = [...document.querySelectorAll('[data-skill]')];
  if (!links.length) return;
  const stack = document.createElement('div');
  stack.style.display = 'grid';
  const panels = links.map(link => document.getElementById(link.dataset.skill));
  panels[0].before(stack);
  for (const panel of panels) {
    stack.append(panel);
    panel.style.gridArea = '1 / 1';
    panel.style.minWidth = '0';
  }
  let selected = 'ai';
  function render() {
    const requested = location.hash.slice(1);
    if (links.some(link => link.dataset.skill === requested)) selected = requested;
    for (const link of links) {
      const active = link.dataset.skill === selected;
      const panel = document.getElementById(link.dataset.skill);
      panel.style.visibility = active ? 'visible' : 'hidden';
      panel.inert = !active;
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }
  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      render();
    });
  }
  window.addEventListener('popstate', render);
  window.addEventListener('hashchange', render);
  render();
})();

(() => {
  const archive = document.querySelector('[data-archive]');
  const panel = document.getElementById('eg-archive');
  if (!archive || !panel) return;
  let clicks = 0;
  let last = 0;
  archive.addEventListener('click', event => {
    event.preventDefault();
    const now = performance.now();
    if (now - last >= 2500) clicks = 0;
    last = now;
    clicks += 1;
    if (clicks === 7) {
      panel.hidden = false;
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      archive.setAttribute('aria-expanded', 'true');
      clicks = 0;
    }
  });
})();
