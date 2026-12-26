// Keep the selected hero across locales. Copy only the canonical page and a known hero.
(() => {
  const heroes = new Map([...document.querySelectorAll('section a[id]')].map(a => [a.hash, a]));
  const button = document.querySelector('#copy');
  const share = document.querySelector('#share');
  const manual = document.querySelector('#manual');
  const canonical = document.querySelector('link[rel=canonical]').href;
  // A shared fragment scrolls past the header. Keep both attributed links by the tip.
  const stores = document.querySelector('.stores').cloneNode(true);
  stores.classList.add('hero-stores');
  for (const a of stores.querySelectorAll('a')) a.className = 'download';
  const route = document.createElement('p');
  route.className = 'recruit-route';
  // Keep :target on the hero while moving keyboard focus to the language list.
  const languages = document.querySelector('#languages');
  document.querySelector('header a[href="#languages"]')?.addEventListener('click', event => {
    if (!languages || !heroes.has(location.hash) || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    languages.tabIndex = -1;
    languages.focus({preventScroll:true});
    languages.scrollIntoView();
  });
  function update() {
    route.remove();
    stores.remove();
    const hero = heroes.get(location.hash);
    for (const a of document.querySelectorAll('#languages a')) a.hash = hero?.hash || '';
    button.hidden = !hero;
    button.textContent = hero ? button.dataset.label + ' · ' + hero.textContent : '';
    manual.hidden = true;
    manual.value = hero ? canonical + '?via=roster' + hero.hash : '';
    if (share) share.hidden = !hero || typeof navigator.share !== 'function';
    if (hero) {
      const anchor = hero.closest('.stage') || hero.parentElement;
      anchor.after(stores, button, manual);
      if (hero.dataset.route) {
        const steps = document.createElement('strong');
        steps.textContent = hero.dataset.route;
        route.replaceChildren(hero.dataset.tip + ' ', steps);
        stores.before(route);
      }
      if (share) button.before(share);
    }
  }
  share?.addEventListener('click', async () => {
    const hero = heroes.get(location.hash);
    if (!hero || share.disabled) return;
    share.disabled = true;
    try {
      await navigator.share({
        title: document.title,
        text: hero.dataset.tip,
        url: canonical + '?via=rostershare' + hero.hash
      });
    } catch (error) {
      // Cancellation is intentional. Never copy automatically.
      if (error.name !== 'AbortError' && location.hash === hero.hash) {
        manual.hidden = false;
        manual.select();
      }
    } finally {
      share.disabled = false;
    }
  });
  button.addEventListener('click', async () => {
    const url = manual.value;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      if (url === manual.value) button.textContent = button.dataset.done;
    } catch {
      if (url !== manual.value) return;
      manual.hidden = false;
      manual.select();
    }
  });
  window.addEventListener('hashchange', update);
  update();
})();
