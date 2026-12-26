// The pages, store links and every download also work without scripts.
'use strict';
const localeMenu = document.querySelector('details.locale');
if (localeMenu) {
  document.addEventListener('click', e => {
    if (localeMenu.open && !localeMenu.contains(e.target)) localeMenu.open = false;
  });
  document.addEventListener('focusin', e => {
    if (localeMenu.open && !localeMenu.contains(e.target)) localeMenu.open = false;
  });
  localeMenu.addEventListener('keydown', e => {
    if (e.key === 'Escape' && localeMenu.open) {
      localeMenu.open = false;
      localeMenu.querySelector('summary').focus();
    }
  });
}
const language = document.querySelector('#language');
const shot = document.querySelector('figure[data-name="battle"]');
const switchImage = () => {
  const {dataset, textContent} = language.selectedOptions[0];
  const image = shot.querySelector('img');
  const label = shot.querySelector('strong').textContent + ' · ' + textContent;
  image.width = Number(dataset.width);
  image.height = Number(dataset.height);
  image.alt = label;
  image.src = dataset.src;
  for (const link of shot.querySelectorAll('a')) {
    link.href = dataset.src;
    const action = link.getAttribute('aria-label').split(' · ')[0];
    link.setAttribute('aria-label', action + ' · ' + label);
  }
  shot.querySelector('figcaption span').textContent =
    dataset.width + ' × ' + dataset.height + ' · WEBP';
};
document.querySelector('#switcher').hidden = false;
language.addEventListener('change', switchImage);
window.addEventListener('pageshow', switchImage);
switchImage();

const box = document.querySelector('#preview');
if (typeof box.showModal === 'function') {
  const image = document.querySelector('#full');
  const close = box.querySelector('button');
  const caption = document.querySelector('#caption');
  for (const link of document.querySelectorAll('figure .image')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      caption.textContent = link.querySelector('img').alt;
      image.src = link.href;
      image.alt = caption.textContent;
      box.querySelector('a').href = link.href;
      // Pointer activation in WebKit can leave focus on the language selector.
      // Give the dialog an unambiguous return target before opening it.
      link.focus({preventScroll:true});
      box.showModal();
      close.focus();
    });
  }
  close.addEventListener('click', () => box.close());
  box.addEventListener('click', event => {
    if (event.target !== box) return;
    const bounds = box.getBoundingClientRect();
    if (event.clientY < bounds.top || event.clientY > bounds.bottom ||
        event.clientX < bounds.left || event.clientX > bounds.right) box.close();
  });
}

const copy = document.querySelector('#copy');
const feedback = document.querySelector('#feedback');
const text = document.querySelector('#description');
copy.hidden = false;
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(text.textContent);
    feedback.textContent = feedback.dataset.done;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(text);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    feedback.textContent = feedback.dataset.fail;
  }
});
