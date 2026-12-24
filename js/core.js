/* Shared helpers used by the public pages and the Menu Manager. */
(function () {
  'use strict';

  const PD = (window.PD = {});

  PD.DRAFT_KEY = 'punjabi-dhaba-menu-draft';
  PD.NO_PHOTO = 'images/no-photo.svg';
  PD.TAGS = { veg: 'Veg', 'non-veg': 'Non-veg', spicy: 'Spicy', kids: 'Kids' };
  PD.LIMITS = { name: 80, description: 240, image: 300, price: 1000000 };

  /* ---------- Safe text ---------- */

  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  PD.esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ESCAPES[c]);

  /* Escapes text and highlights any [placeholder] still waiting for a real detail. */
  PD.text = (value) => PD.esc(value).replace(/\[[^\]]+\]/g, (m) => `<mark class="todo">${m}</mark>`);

  PD.icon = (name) =>
    `<svg class="icon" aria-hidden="true" focusable="false"><use href="images/icons.svg?v=10#${PD.esc(name)}"></use></svg>`;

  /* ---------- Loading ---------- */

  PD.loadJSON = async (url, fresh) => {
    // "no-cache" re-checks with the server, so a newly uploaded menu shows straight away.
    const response = await fetch(url, { cache: fresh ? 'no-store' : 'no-cache' });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
  };

  let sitePromise;
  PD.site = () => (sitePromise = sitePromise || PD.loadJSON('data/site.json'));

  PD.localFileHint = () =>
    location.protocol === 'file:'
      ? '<p>This page was opened as a file. Start a small local server first (see the README).</p>'
      : '';

  /* Any missing photo falls back to a neutral drawing. */
  document.addEventListener(
    'error',
    (event) => {
      const img = event.target;
      if (img.tagName === 'IMG' && !img.dataset.fallback) {
        img.dataset.fallback = 'true';
        img.src = PD.NO_PHOTO;
      }
    },
    true
  );

  /* ---------- Menu data ---------- */

  const str = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

  PD.toPrice = (value) => {
    if (typeof value === 'number') return value;
    const text = str(value).replace(/,/g, '');
    return /^\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
  };

  PD.priceError = (value) => {
    const price = PD.toPrice(value);
    if (!Number.isFinite(price)) return 'Enter the price in rupees, using numbers only.';
    if (price <= 0) return 'The price must be more than 0.';
    if (price > PD.LIMITS.price) return 'The price looks too high. Check the number of zeros.';
    if (Math.abs(price * 100 - Math.round(price * 100)) > 1e-6) return 'Use no more than 2 decimal places.';
    return '';
  };

  /* Accepts a path inside the site ("images/menu/x.jpg") or a full https:// address. */
  PD.imageError = (value) => {
    const path = str(value);
    if (!path) return '';
    if (path.length > PD.LIMITS.image) return 'The photo path is too long.';
    if (/^https:\/\/[^\s"'<>]+$/i.test(path)) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith('//') || path.includes('\\') || path.split('/').includes('..')) {
      return 'Use a path like images/menu/dish.jpg, or an address starting with https://';
    }
    return /\.(jpe?g|png|webp|avif|gif|svg)$/i.test(path) ? '' : 'The photo path should end in .jpg, .png or .webp';
  };

  PD.slug = (text) =>
    str(text).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'item';

  PD.uniqueId = (text, used) => {
    const base = PD.slug(text);
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
  };

  /* Returns a tidy copy with known fields only. Never throws on a bad item. */
  PD.normaliseMenu = (raw) => {
    if (!isObject(raw) || !Array.isArray(raw.categories)) throw new Error('This file has no list of menu categories.');
    const catIds = new Set();
    const itemIds = new Set();
    return {
      sample: raw.sample === true,
      currency: str(raw.currency) || 'PKR',
      updated: str(raw.updated),
      categories: raw.categories.filter(isObject).map((cat) => ({
        id: PD.uniqueId(str(cat.id) || str(cat.name), catIds),
        name: str(cat.name),
        description: str(cat.description),
        items: (Array.isArray(cat.items) ? cat.items : []).filter(isObject).map((item) => ({
          id: PD.uniqueId(str(item.id) || str(item.name), itemIds),
          name: str(item.name),
          description: str(item.description),
          price: Number.isFinite(PD.toPrice(item.price)) ? PD.toPrice(item.price) : null,
          image: str(item.image),
          tags: Object.keys(PD.TAGS).filter((tag) => Array.isArray(item.tags) && item.tags.includes(tag)),
          status: item.status === 'soldout' ? 'soldout' : 'available',
          featured: item.featured === true
        }))
      }))
    };
  };

  /* Field errors for one item: { name: '...', price: '...' } */
  PD.itemErrors = (item) => {
    const errors = {};
    if (!item.name) errors.name = 'Enter a name.';
    else if (item.name.length > PD.LIMITS.name) errors.name = `Keep the name under ${PD.LIMITS.name} characters.`;
    if (!item.description) errors.description = 'Enter a short description.';
    else if (item.description.length > PD.LIMITS.description) errors.description = `Keep the description under ${PD.LIMITS.description} characters.`;
    const price = PD.priceError(item.price);
    if (price) errors.price = price;
    const image = PD.imageError(item.image);
    if (image) errors.image = image;
    if (item.tags.includes('veg') === item.tags.includes('non-veg')) errors.diet = 'Choose veg or non-veg.';
    return errors;
  };

  /* Every problem in a normalised menu, as [{ catId, itemId, message }]. */
  PD.validateMenu = (menu) => {
    const problems = [];
    if (!menu.categories.length) problems.push({ message: 'Add at least one category.' });
    menu.categories.forEach((cat, c) => {
      const catLabel = cat.name || `Category ${c + 1}`;
      if (!cat.name) problems.push({ catId: cat.id, message: `Category ${c + 1} needs a name.` });
      cat.items.forEach((item, i) => {
        const label = item.name || `Item ${i + 1}`;
        Object.values(PD.itemErrors(item)).forEach((message) =>
          problems.push({ catId: cat.id, itemId: item.id, message: `${catLabel}, ${label}: ${message}` })
        );
      });
    });
    return problems;
  };

  PD.readDraft = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(PD.DRAFT_KEY));
      return saved && saved.menu ? { ...saved, menu: PD.normaliseMenu(saved.menu) } : null;
    } catch (error) {
      return null;
    }
  };

  /* ---------- Menu display ---------- */

  PD.money = (price) => (Number.isFinite(price) && price > 0 ? `Rs ${price.toLocaleString('en-US')}` : 'Ask for price');

  PD.dishCard = (item, level) => {
    const sold = item.status === 'soldout';
    const src = item.image && !PD.imageError(item.image) ? item.image : PD.NO_PHOTO;
    const h = level || 3;
    return `<li class="dish${sold ? ' is-sold' : ''}">
      <div class="dish-photo">
        <img src="${PD.esc(src)}" alt="${PD.esc(item.name)}" width="800" height="600" loading="lazy" decoding="async">
      </div>
      <div class="dish-body">
        <h${h} class="dish-name">${PD.esc(item.name)}</h${h}>
        <p class="dish-text">${PD.esc(item.description)}</p>
        ${item.tags.length ? `<ul class="tags" aria-label="Type">${item.tags.map((t) => `<li class="tag tag-${t}">${PD.TAGS[t]}</li>`).join('')}</ul>` : ''}
        <p class="dish-foot"><span class="price">${PD.money(item.price)}</span>${sold ? '<span class="sold">Sold out</span>' : ''}</p>
      </div>
    </li>`;
  };

  /* Preview mode shows the owner's draft from this browser instead of the live file. */
  PD.isPreview = new URLSearchParams(location.search).has('preview');
  PD.menu = async () => {
    const draft = PD.isPreview && PD.readDraft();
    const menu = draft ? draft.menu : PD.normaliseMenu(await PD.loadJSON('data/menu.json'));
    menu.categories.forEach((cat) => (cat.items = cat.items.filter((item) => item.name)));
    menu.categories = menu.categories.filter((cat) => cat.name && cat.items.length);
    return menu;
  };
})();
