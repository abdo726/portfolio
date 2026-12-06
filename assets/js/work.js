(() => {
  'use strict';
  const filters = document.querySelector('[data-filters]');
  const grid = document.querySelector('[data-projects-grid]');
  if (!filters || !grid) return;

  const cards = Array.from(grid.querySelectorAll('.project-card'));
  const search = filters.querySelector('[data-search]');
  const categoryChips = Array.from(filters.querySelectorAll('[data-category]'));
  const platformChips = Array.from(filters.querySelectorAll('[data-platform]'));
  const featuredOnly = filters.querySelector('[data-featured-only]');
  const countEl = document.querySelector('[data-results-count]');
  const emptyEl = document.querySelector('[data-empty-state]');
  const resetButtons = Array.from(document.querySelectorAll('[data-reset]'));

  const state = { q: '', category: 'all', platform: 'all', featured: false };

  const normalise = (value) => (value || '')
    .toString()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  const apply = () => {
    let visible = 0;
    cards.forEach((card) => {
      const matchCategory = state.category === 'all' || card.dataset.category === state.category;
      const matchPlatform = state.platform === 'all' || card.dataset.platform === state.platform;
      const matchFeatured = !state.featured || card.dataset.featured === '1';
      const matchQuery = state.q === '' || normalise(card.dataset.search).includes(state.q);
      const show = matchCategory && matchPlatform && matchFeatured && matchQuery;
      card.hidden = !show;
      card.classList.add('is-in');
      if (show) visible += 1;
    });

    if (countEl) countEl.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'}`;
    if (emptyEl) emptyEl.hidden = visible !== 0;
    grid.hidden = visible === 0;

    const hasFilters = state.q !== '' || state.category !== 'all' || state.platform !== 'all' || state.featured;
    resetButtons.forEach((button) => { button.hidden = !hasFilters; });
  };

  search?.addEventListener('input', () => {
    state.q = normalise(search.value);
    apply();
  });

  categoryChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      state.category = chip.dataset.category;
      categoryChips.forEach((c) => c.classList.toggle('is-active', c === chip));
      apply();
    });
  });

  platformChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      state.platform = chip.dataset.platform;
      platformChips.forEach((c) => c.classList.toggle('is-active', c === chip));
      apply();
    });
  });

  featuredOnly?.addEventListener('change', () => {
    state.featured = featuredOnly.checked;
    apply();
  });

  resetButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.q = '';
      state.category = 'all';
      state.platform = 'all';
      state.featured = false;
      if (search) search.value = '';
      if (featuredOnly) featuredOnly.checked = false;
      categoryChips.forEach((c) => c.classList.toggle('is-active', c.dataset.category === 'all'));
      platformChips.forEach((c) => c.classList.toggle('is-active', c.dataset.platform === 'all'));
      apply();
      search?.focus({ preventScroll: true });
    });
  });

  apply();
})();
