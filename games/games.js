(() => {
  'use strict';
  // Only these two public channel labels change the links. All other inputs
  // use the permanent website links already present in the HTML.
  const labels = new URLSearchParams(location.search).getAll('via');
  const source = labels.length === 1 && ['threads', 'fb'].includes(labels[0]) ? labels[0] : 'website';
  if (source !== 'website') {
    document.querySelectorAll('a[data-track]').forEach(link => {
      const url = new URL(link.href);
      if (link.dataset.track === 'play') {
        const referrer = new URLSearchParams(url.searchParams.get('referrer'));
        referrer.set('utm_source', source);
        referrer.set('utm_medium', 'organic_social');
        url.searchParams.set('referrer', referrer.toString());
      } else {
        const game = link.closest('article').id;
        if (!['main', 'guard'].includes(game)) return;
        url.searchParams.set('ct', 'games_tw_' + source + '_' + game);
      }
      link.href = url.href;
    });
  }
  const dialog = document.querySelector('dialog');
  if (!dialog || !dialog.showModal) return;
  const image = document.querySelector('#still');
  let frames = [];
  let active = 0;
  let opener;
  function select(step) {
    active = (active + step + frames.length) % frames.length;
    image.alt = frames[active].dataset.alt;
    image.src = frames[active].href;
    document.querySelector('#counter').textContent = (active + 1) + ' / ' + frames.length;
  }
  document.querySelectorAll('.shots a:not([hidden])').forEach(anchor => {
    anchor.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = anchor;
      frames = [...anchor.parentElement.querySelectorAll('a')];
      document.querySelector('#shot-title').textContent = anchor.closest('article').querySelector('h2').textContent;
      active = 0;
      select(0);
      dialog.showModal();
    });
  });
  document.querySelector('#close').onclick = () => dialog.close();
  document.querySelector('#prev').onclick = () => select(-1);
  document.querySelector('#next').onclick = () => select(1);
  dialog.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      select(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    image.removeAttribute('src');
    if (opener) opener.focus({preventScroll: true});
  });
})();
