// One menu controller on calculator and article pages, including older templates.
(() => {
  const toggle = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-menu');
  const categories = document.getElementById('categories-menu');
  if (!toggle || !drawer || !categories) return;

  function setOpen(open) {
    drawer.classList.toggle('hidden', !open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  // Legacy calculators also register click handlers on this same button.
  // Handle the click once before their bubbling listeners can toggle it back.
  toggle.addEventListener('click', event => {
    event.stopImmediatePropagation();
    categories.open = false;
    setOpen(drawer.classList.contains('hidden'));
  }, true);
  document.addEventListener('click', event => {
    if (!categories.contains(event.target)) categories.open = false;
    if (!drawer.contains(event.target) || event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (categories.open) {
      categories.open = false;
      categories.querySelector('summary').focus();
    } else if (!drawer.classList.contains('hidden')) {
      setOpen(false);
      toggle.focus();
    }
  });
  const wide = matchMedia('(min-width:1024px)');
  wide.addEventListener?.('change', () => {
    categories.open = false;
    setOpen(false);
  });
})();