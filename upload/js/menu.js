/* Public menu page: category tabs, search and filters. */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const tabs = $('#menu-tabs');
  const search = $('#menu-search');
  const filters = [...document.querySelectorAll('[data-filter]')];
  const results = $('#menu-results');
  const count = $('#menu-count');
  const params = new URLSearchParams(location.search);
  const state = { category: 'all', query: '', filters: new Set() };
  let menu;

  const plain = (text) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

  function matches(item, category) {
    const f = state.filters;
    const diet = ['veg', 'non-veg'].filter((tag) => f.has(tag));
    if (diet.length && !diet.some((tag) => item.tags.includes(tag))) return false;
    if (f.has('spicy') && !item.tags.includes('spicy')) return false;
    if (f.has('kids') && !item.tags.includes('kids')) return false;
    const haystack = plain(`${item.name} ${item.description} ${category.name}`);
    return plain(state.query).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
  }

  function render() {
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.category === state.category)));
    filters.forEach((b) => b.setAttribute('aria-pressed', String(state.filters.has(b.dataset.filter))));

    const groups = menu.categories
      .filter((cat) => state.category === 'all' || cat.id === state.category)
      .map((cat) => ({ cat, items: cat.items.filter((item) => matches(item, cat)) }))
      .filter((group) => group.items.length);
    const total = groups.reduce((sum, group) => sum + group.items.length, 0);

    count.textContent = `${total} ${total === 1 ? 'dish' : 'dishes'}`;
    if (total) {
      results.innerHTML = groups
        .map(
          ({ cat, items }) => `<section class="menu-group" aria-labelledby="cat-${PD.esc(cat.id)}">
            <h2 id="cat-${PD.esc(cat.id)}">${PD.esc(cat.name)}</h2>
            ${cat.description ? `<p class="menu-group-text">${PD.esc(cat.description)}</p>` : ''}
            <ul class="dishes">${items.map((item) => PD.dishCard(item)).join('')}</ul>
          </section>`
        )
        .join('');
      return;
    }
    results.innerHTML = menu.categories.length
      ? `<div class="notice"><h2>No dishes match</h2><p>Try another word, or clear the search and filters.</p>
          <button type="button" class="btn btn-amber" data-clear>Show the whole menu</button></div>`
      : `<div class="notice"><h2>The menu is being updated</h2><p>Please call us to ask what is cooking.</p>
          <a class="btn btn-amber" href="contact.html">Contact us</a></div>`;
  }

  function start() {
    if (menu.categories.some((cat) => cat.id === params.get('category'))) state.category = params.get('category');
    // Hide a filter when no dish has that label.
    const used = new Set(menu.categories.flatMap((cat) => cat.items.flatMap((item) => item.tags)));
    filters.forEach((button) => (button.hidden = !used.has(button.dataset.filter)));
    (params.get('filter') || '').split(',').forEach((tag) => used.has(tag) && state.filters.add(tag));

    tabs.innerHTML = [{ id: 'all', name: 'All' }, ...menu.categories]
      .map((cat) => `<button type="button" data-category="${PD.esc(cat.id)}">${PD.esc(cat.name)}</button>`)
      .join('');
    $('#menu-tools').hidden = !menu.categories.length;
    $('#sample-note').hidden = !menu.sample;
    render();
  }

  tabs.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    state.category = button.dataset.category;
    render();
    button.scrollIntoView({ block: 'nearest', inline: 'center' });
    // If the visitor had scrolled down, bring them back to the start of the list.
    const top = results.getBoundingClientRect().top;
    if (top < 0) window.scrollBy({ top: top - tabs.offsetHeight - 24 });
  });

  search.addEventListener('input', () => {
    state.query = search.value.trim();
    if (state.query) state.category = 'all';
    render();
  });

  filters.forEach((button) =>
    button.addEventListener('click', () => {
      const tag = button.dataset.filter;
      if (!state.filters.delete(tag)) state.filters.add(tag);
      render();
    })
  );

  results.addEventListener('click', (event) => {
    if (event.target.closest('[data-retry]')) load();
    if (!event.target.closest('[data-clear]')) return;
    state.category = 'all';
    state.query = search.value = '';
    state.filters.clear();
    render();
    search.focus();
  });

  async function load() {
    results.setAttribute('aria-busy', 'true');
    results.innerHTML = '<p class="notice">Loading the menu…</p>';
    try {
      menu = await PD.menu();
      start();
    } catch (error) {
      console.error(error);
      results.innerHTML = `<div class="notice" role="alert"><h2>The menu did not load</h2>
        <p>Check your connection and try again, or call us and we will tell you what is available.</p>${PD.localFileHint()}
        <p class="btn-row"><button type="button" class="btn btn-amber" data-retry>Try again</button>
        <a class="btn btn-line" href="contact.html" data-link="call">Call us</a></p></div>`;
      // site.js may already have filled in the page, so set this new link here.
      PD.site()
        .then((site) => (results.querySelector('[data-link]').href = `tel:${site.phoneInternational}`))
        .catch(() => {});
    }
    results.removeAttribute('aria-busy');
  }

  $('#preview-note').hidden = !PD.isPreview;
  load();
})();
