/* Menu Manager: edits a draft kept in this browser and exports menu.json. */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
  const list = $('#menu-list');
  const alerts = $('#alerts');
  const clone = (value) => JSON.parse(JSON.stringify(value));
  // The "updated" date changes on every download, so it is ignored when comparing menus.
  const fingerprint = (menu) => (menu ? JSON.stringify({ ...menu, updated: '' }) : '');

  let published = null; // what customers see now
  let draft = { sample: false, currency: 'PKR', updated: '', categories: [] };
  let editing = null; // { catId, itemId } while a form is open

  /* ---------- Small helpers ---------- */

  let toastTimer;
  function toast(message) {
    $('#toast').textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($('#toast').textContent = ''), 5000);
  }

  const showAlert = (html) => (alerts.innerHTML = html ? `<div class="alert">${html}</div>` : '');
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const findCat = (id) => draft.categories.find((cat) => cat.id === id);
  const findItem = (id) => {
    for (const cat of draft.categories) {
      const item = cat.items.find((i) => i.id === id);
      if (item) return { cat, item };
    }
    return null;
  };
  const allIds = () => new Set(draft.categories.flatMap((cat) => [cat.id, ...cat.items.map((i) => i.id)]));

  function confirmAction(title, text, action) {
    const dialog = $('#confirm-dialog');
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    $('[data-answer="yes"]', dialog).textContent = action;
    dialog.returnValue = 'no';
    dialog.showModal();
    return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true }));
  }
  $('#confirm-dialog').addEventListener('click', (event) => {
    const button = event.target.closest('[data-answer]');
    if (button) $('#confirm-dialog').close(button.dataset.answer);
  });

  /* ---------- Saving ---------- */

  const isChanged = () => fingerprint(draft) !== fingerprint(published);

  /* The draft is only stored while it differs from the live menu. */
  function save() {
    try {
      if (published && !isChanged()) localStorage.removeItem(PD.DRAFT_KEY);
      else localStorage.setItem(PD.DRAFT_KEY, JSON.stringify({ savedAt: new Date().toISOString(), base: fingerprint(published), menu: draft }));
      return true;
    } catch (error) {
      showAlert('<p><strong>This browser could not save your draft.</strong> Download menu.json before you close this page, or your changes will be lost.</p>');
      return false;
    }
  }

  function commit(message) {
    $('#next-steps').hidden = true;
    showAlert('');
    const saved = save();
    render();
    if (message && saved) toast(message);
  }

  /* ---------- What changed ---------- */

  function changes() {
    if (!published) return [];
    const out = [];
    const flat = (menu) => new Map(menu.categories.flatMap((cat) => cat.items.map((item) => [item.id, { item, cat }])));
    const before = flat(published);
    const after = flat(draft);
    const catsBefore = new Map(published.categories.map((cat) => [cat.id, cat]));
    const catsAfter = new Map(draft.categories.map((cat) => [cat.id, cat]));

    catsAfter.forEach((cat, id) => {
      const old = catsBefore.get(id);
      if (!old) out.push(`Added category: ${cat.name}`);
      else if (old.name !== cat.name) out.push(`Renamed category: ${old.name} to ${cat.name}`);
      else if (old.description !== cat.description) out.push(`Changed category description: ${cat.name}`);
    });
    catsBefore.forEach((cat, id) => catsAfter.has(id) || out.push(`Deleted category: ${cat.name}`));
    before.forEach(({ item }, id) => after.has(id) || out.push(`Deleted dish: ${item.name}`));
    after.forEach(({ item, cat }, id) => {
      const old = before.get(id);
      if (!old) return out.push(`Added dish: ${item.name}, ${PD.money(item.price)}`);
      const was = old.item;
      const parts = [];
      if (was.name !== item.name) parts.push(`renamed from ${was.name}`);
      if (was.price !== item.price) parts.push(`price ${PD.money(was.price)} to ${PD.money(item.price)}`);
      if (was.status !== item.status) parts.push(item.status === 'soldout' ? 'now sold out' : 'now available');
      if (was.featured !== item.featured) parts.push(item.featured ? 'now featured' : 'no longer featured');
      if (was.description !== item.description) parts.push('new description');
      if (was.image !== item.image) parts.push('new photo path');
      if (was.tags.join() !== item.tags.join()) parts.push('new labels');
      if (old.cat.id !== cat.id) parts.push(`moved to ${cat.name}`);
      if (parts.length) out.push(`${item.name}: ${parts.join(', ')}`);
    });

    // Order, compared using only the entries that exist on both sides.
    const order = (from, other) => from.filter((id) => other.includes(id)).join();
    const c1 = [...catsBefore.keys()];
    const c2 = [...catsAfter.keys()];
    if (order(c1, c2) !== order(c2, c1)) out.push('Changed the order of categories');
    catsAfter.forEach((cat, id) => {
      const old = catsBefore.get(id);
      if (!old) return;
      const a = old.items.map((i) => i.id);
      const b = cat.items.map((i) => i.id);
      if (order(a, b) !== order(b, a)) out.push(`Changed the order of dishes in ${cat.name}`);
    });
    if (published.sample !== draft.sample) out.push(draft.sample ? 'Sample notice turned on' : 'Sample notice turned off');
    return out;
  }

  /* ---------- Drawing the page ---------- */

  const moveButtons = (kind, id, name, index, total) => `
    <button type="button" data-do="up" data-kind="${kind}" data-id="${PD.esc(id)}" aria-label="Move ${PD.esc(name)} up"${index === 0 ? ' disabled' : ''}>${PD.icon('up')}</button>
    <button type="button" data-do="down" data-kind="${kind}" data-id="${PD.esc(id)}" aria-label="Move ${PD.esc(name)} down"${index === total - 1 ? ' disabled' : ''}>${PD.icon('down')}</button>`;

  function itemRow(item, index, total) {
    const id = PD.esc(item.id);
    const name = PD.esc(item.name || 'Unnamed dish');
    const src = item.image && !PD.imageError(item.image) ? item.image : PD.NO_PHOTO;
    return `<li class="row is-${item.status}">
      <div class="row-main">
        <img class="row-photo" src="${PD.esc(src)}" alt="" width="72" height="72" loading="lazy">
        <div><h4>${name}</h4><p class="meta"><strong>${PD.money(item.price)}</strong>&ensp;${item.tags.map((t) => PD.TAGS[t]).join(', ') || 'No labels'}</p></div>
      </div>
      <div class="tools">
        <select data-status="${id}" aria-label="Availability of ${name}">
          <option value="available"${item.status === 'available' ? ' selected' : ''}>Available</option>
          <option value="soldout"${item.status === 'soldout' ? ' selected' : ''}>Sold out</option>
        </select>
        <button type="button" class="star" data-do="feature" data-id="${id}" aria-pressed="${item.featured}" aria-label="Featured: ${name}">${item.featured ? '★' : '☆'} Featured</button>
        <button type="button" data-do="edit-item" data-id="${id}" aria-label="Edit ${name}">Edit</button>
        ${moveButtons('item', item.id, item.name, index, total)}
        <button type="button" class="danger" data-do="delete-item" data-id="${id}" aria-label="Delete ${name}">Delete</button>
      </div>
    </li>`;
  }

  function render() {
    // Remember which control had focus, because the list is redrawn.
    const active = document.activeElement;
    const focusKey = active && list.contains(active) ? { ...active.dataset } : null;

    list.innerHTML = draft.categories.length
      ? draft.categories
          .map((cat, c) => {
            const id = PD.esc(cat.id);
            const name = PD.esc(cat.name || 'Unnamed category');
            return `<section class="cat" aria-labelledby="cat-${id}">
              <div class="cat-head">
                <div><h3 id="cat-${id}">${name}</h3><p>${cat.items.length} ${cat.items.length === 1 ? 'dish' : 'dishes'}</p></div>
                <div class="tools">
                  <button type="button" data-do="edit-category" data-id="${id}" aria-label="Edit category ${name}">Edit</button>
                  ${moveButtons('category', cat.id, `category ${cat.name}`, c, draft.categories.length)}
                  <button type="button" class="danger" data-do="delete-category" data-id="${id}" aria-label="Delete category ${name}">Delete</button>
                </div>
              </div>
              ${cat.items.length ? `<ul>${cat.items.map((item, i) => itemRow(item, i, cat.items.length)).join('')}</ul>` : '<p class="empty">No dishes yet. Customers will not see this category until you add one.</p>'}
              <div class="cat-foot"><button type="button" class="btn btn-line" data-do="add-item" data-id="${id}" aria-label="Add dish to ${name}">Add dish</button></div>
            </section>`;
          })
          .join('')
      : '<p class="notice">There are no categories. Add one, or import a menu.json file.</p>';

    if (focusKey) {
      const same = $$('button, select', list).filter((el) => Object.keys(focusKey).every((k) => el.dataset[k] === focusKey[k]));
      let target = same[0];
      // At the top or bottom of the list the arrow is disabled, so use its neighbour.
      if (target && target.disabled) target = target.previousElementSibling.disabled ? target.nextElementSibling : target.previousElementSibling;
      if (target) target.focus();
    }

    $('#sample-flag').checked = draft.sample;
    const found = changes();
    const title = $('#publish-title');
    const text = $('#publish-text');
    if (!published) {
      title.textContent = 'The published menu did not load';
      text.textContent = 'You can still edit a draft here or import a menu.json file.';
    } else if (isChanged()) {
      title.textContent = 'You have changes that are not published';
      text.textContent = 'Preview them, then download the file and upload it.';
    } else {
      title.textContent = 'No changes. This is the menu customers see now';
      text.textContent = published.updated ? `Last published file: ${published.updated}.` : '';
    }
    const box = $('#changes');
    box.hidden = !found.length;
    $('summary', box).textContent = `See ${plural(found.length, 'change')}`;
    $('ul', box).innerHTML = found.map((line) => `<li>${PD.esc(line)}</li>`).join('');
    $('[data-do="reset"]').disabled = !published || !isChanged();
  }

  /* ---------- Forms ---------- */

  function setError(form, field, message) {
    const ids = { name: form.id === 'category' ? 'e-cname' : 'e-name', description: 'e-description', price: 'e-price', image: 'e-image', diet: 'e-diet' };
    const out = document.getElementById(ids[field]);
    if (out) out.textContent = message || '';
    [].concat(form.elements[field] instanceof RadioNodeList ? [...form.elements[field]] : form.elements[field] || []).forEach((input) => {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    });
  }

  const itemDialog = $('#item-dialog');
  const itemForm = $('form', itemDialog);
  const catDialog = $('#category-dialog');
  const catForm = $('form', catDialog);
  catForm.id = 'category';
  $$('[data-cancel]').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));

  function checkPhoto() {
    const path = itemForm.elements.image.value.trim();
    const img = $('#f-photo');
    const status = $('#s-image');
    const problem = PD.imageError(path);
    if (!path || problem) {
      img.src = PD.NO_PHOTO;
      status.textContent = path ? '' : 'No photo. Customers will see a simple drawing.';
      return;
    }
    status.textContent = 'Checking the photo…';
    const test = new Image();
    const current = () => itemForm.elements.image.value.trim() === path;
    test.onload = () => {
      if (!current()) return;
      img.src = path;
      status.textContent = 'Photo found.';
    };
    test.onerror = () => {
      if (!current()) return;
      img.src = PD.NO_PHOTO;
      status.textContent = 'Photo not found yet. Upload it to your hosting at this path.';
    };
    test.src = path;
  }
  itemForm.elements.image.addEventListener('input', checkPhoto);

  function openItem(catId, itemId) {
    const found = itemId && findItem(itemId);
    const item = found ? found.item : { name: '', description: '', price: null, image: '', tags: [], status: 'available', featured: false };
    editing = { catId, itemId };
    itemForm.reset();
    const f = itemForm.elements;
    f.category.innerHTML = draft.categories.map((cat) => `<option value="${PD.esc(cat.id)}">${PD.esc(cat.name)}</option>`).join('');
    f.category.value = catId;
    f.name.value = item.name;
    f.description.value = item.description;
    f.price.value = item.price === null ? '' : item.price;
    f.image.value = item.image;
    f.diet.value = item.tags.includes('veg') ? 'veg' : item.tags.includes('non-veg') ? 'non-veg' : '';
    f.spicy.checked = item.tags.includes('spicy');
    f.kids.checked = item.tags.includes('kids');
    f.featured.checked = item.featured;
    f.soldout.checked = item.status === 'soldout';
    ['name', 'description', 'price', 'image', 'diet'].forEach((field) => setError(itemForm, field, ''));
    checkPhoto();
    $('#item-title').textContent = found ? `Edit ${item.name}` : 'Add a dish';
    itemDialog.showModal();
    f.name.focus();
  }

  itemForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const f = itemForm.elements;
    const typed = {
      name: f.name.value.trim(),
      description: f.description.value.trim(),
      price: f.price.value,
      image: f.image.value.trim(),
      tags: [f.diet.value, f.spicy.checked && 'spicy', f.kids.checked && 'kids'].filter(Boolean),
      status: f.soldout.checked ? 'soldout' : 'available',
      featured: f.featured.checked
    };
    const errors = PD.itemErrors(typed);
    ['name', 'description', 'price', 'image', 'diet'].forEach((field) => setError(itemForm, field, errors[field]));
    if (Object.keys(errors).length) {
      $('[aria-invalid="true"]', itemForm).focus();
      return;
    }
    typed.price = PD.toPrice(typed.price);
    const target = findCat(f.category.value);
    const found = editing.itemId && findItem(editing.itemId);
    if (found) {
      Object.assign(found.item, typed);
      if (found.cat !== target) {
        found.cat.items.splice(found.cat.items.indexOf(found.item), 1);
        target.items.push(found.item);
      }
    } else {
      target.items.push({ id: PD.uniqueId(typed.name, allIds()), ...typed });
    }
    itemDialog.close();
    commit(`${typed.name} saved in your draft.`);
  });

  function openCategory(catId) {
    const cat = catId ? findCat(catId) : { name: '', description: '' };
    editing = { catId };
    catForm.elements.name.value = cat.name;
    catForm.elements.description.value = cat.description;
    setError(catForm, 'name', '');
    $('#category-title').textContent = catId ? 'Edit category' : 'Add a category';
    catDialog.showModal();
    catForm.elements.name.focus();
  }

  catForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = catForm.elements.name.value.trim();
    const description = catForm.elements.description.value.trim();
    const taken = draft.categories.some((cat) => cat.id !== editing.catId && cat.name.toLowerCase() === name.toLowerCase());
    const message = !name ? 'Enter a name.' : taken ? 'Another category already has this name.' : '';
    setError(catForm, 'name', message);
    if (message) return catForm.elements.name.focus();
    if (editing.catId) Object.assign(findCat(editing.catId), { name, description });
    else draft.categories.push({ id: PD.uniqueId(name, allIds()), name, description, items: [] });
    catDialog.close();
    commit(`${name} saved in your draft.`);
  });

  /* ---------- Actions ---------- */

  function move(kind, id, step) {
    const array = kind === 'category' ? draft.categories : findItem(id).cat.items;
    const from = array.findIndex((entry) => entry.id === id);
    const to = from + step;
    if (to < 0 || to >= array.length) return;
    [array[from], array[to]] = [array[to], array[from]];
    commit(`${array[to].name} moved to position ${to + 1} of ${array.length}.`);
  }

  function download() {
    const problems = PD.validateMenu(draft);
    if (problems.length) {
      showAlert(`<h2>Fix ${plural(problems.length, 'problem')} before downloading</h2><ul>${problems
        .map((p) => `<li>${p.catId ? `<button type="button" data-fix-cat="${PD.esc(p.catId)}" data-fix-item="${PD.esc(p.itemId || '')}">${PD.esc(p.message)}</button>` : PD.esc(p.message)}</li>`)
        .join('')}</ul>`);
      alerts.scrollIntoView({ block: 'center' });
      return;
    }
    showAlert('');
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const file = {
      _note: draft.sample
        ? 'SAMPLE DATA. Dishes and prices are examples only. Edit them with admin.html, then replace this file.'
        : 'Edit this menu with admin.html, then replace this file.',
      ...clone(draft),
      updated: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2) + '\n'], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'menu.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    $('#next-steps').hidden = false;
    $('#next-steps').focus();
  }

  async function checkLive() {
    try {
      published = PD.normaliseMenu(await PD.loadJSON('data/menu.json', true));
    } catch (error) {
      showAlert('<p><strong>The live menu could not be read.</strong> Check that data/menu.json is on your hosting, then try again.</p>');
      return;
    }
    if (isChanged()) {
      render();
      showAlert('<p><strong>Not live yet.</strong> The menu on your website is still different from this draft. Check that you replaced the file in the data folder. Some hosts take a few minutes to update.</p>');
    } else {
      commit('Your new menu is live.');
    }
  }

  async function importFile(file) {
    let menu;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('The file is larger than 2 MB, so it does not look like a menu.');
      let raw;
      try {
        raw = JSON.parse(await file.text());
      } catch (error) {
        throw new Error('The file is not valid JSON. Choose a menu.json file that you downloaded from here.');
      }
      menu = PD.normaliseMenu(raw);
      if (!menu.categories.length) throw new Error('The file has no menu categories.');
    } catch (error) {
      showAlert(`<p><strong>${PD.esc(file.name)} was not imported.</strong> ${PD.esc(error.message)} Your draft has not changed.</p>`);
      return;
    }
    const items = menu.categories.reduce((sum, cat) => sum + cat.items.length, 0);
    const size = `${menu.categories.length} ${menu.categories.length === 1 ? 'category' : 'categories'} and ${items} ${items === 1 ? 'dish' : 'dishes'}`;
    if (!(await confirmAction('Replace your draft?', `${file.name} has ${size}. It will replace everything in your current draft. The live menu will not change.`, 'Replace draft'))) return;
    draft = menu;
    commit('Menu imported into your draft.');
    const problems = PD.validateMenu(draft);
    if (problems.length) showAlert(`<p><strong>The imported menu has ${plural(problems.length, 'problem')}.</strong> Press “Download menu.json” to see and fix them.</p>`);
  }

  function preview() {
    if (!save()) return;
    if (published && !isChanged()) toast('There are no changes, so this is the live menu.');
    $('#preview-frame').src = `menu.html?preview=${Date.now()}`;
    $('#preview-dialog').showModal();
  }
  $('#preview-dialog').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-close')) return $('#preview-dialog').close();
    $('.preview-stage').classList.toggle('is-wide', button.dataset.size === 'wide');
    $$('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  });

  const actions = {
    preview,
    download,
    check: checkLive,
    import: () => $('#import-file').click(),
    'add-category': () => openCategory(null),
    'edit-category': (id) => openCategory(id),
    'add-item': (id) => openItem(id, null),
    'edit-item': (id) => openItem(findItem(id).cat.id, id),
    up: (id, kind) => move(kind, id, -1),
    down: (id, kind) => move(kind, id, 1),
    feature: (id) => {
      const { item } = findItem(id);
      item.featured = !item.featured;
      commit(`${item.name} is ${item.featured ? 'now featured' : 'no longer featured'}.`);
    },
    'delete-item': async (id) => {
      const { cat, item } = findItem(id);
      if (!(await confirmAction(`Delete ${item.name}?`, `It will be removed from ${cat.name} in your draft.`, 'Delete dish'))) return;
      cat.items.splice(cat.items.indexOf(item), 1);
      commit(`${item.name} deleted from your draft.`);
      $(`[data-do="add-item"][data-id="${CSS.escape(cat.id)}"]`).focus();
    },
    'delete-category': async (id) => {
      const cat = findCat(id);
      const n = cat.items.length;
      const text = n ? `This also deletes the ${n === 1 ? 'dish' : `${n} dishes`} in it from your draft.` : 'The category is empty.';
      if (!(await confirmAction(`Delete ${cat.name}?`, text, 'Delete category'))) return;
      draft.categories.splice(draft.categories.indexOf(cat), 1);
      commit(`${cat.name} deleted from your draft.`);
      $('[data-do="add-category"]').focus();
    },
    reset: async () => {
      if (!(await confirmAction('Reset to the published menu?', 'All changes in this draft will be lost. The live menu stays as it is.', 'Discard my changes'))) return;
      draft = clone(published);
      commit('Draft reset to the published menu.');
    }
  };

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-do]');
    if (button) return actions[button.dataset.do](button.dataset.id, button.dataset.kind);
    const fix = event.target.closest('[data-fix-cat]');
    if (fix) fix.dataset.fixItem ? openItem(fix.dataset.fixCat, fix.dataset.fixItem) : openCategory(fix.dataset.fixCat);
  });

  list.addEventListener('change', (event) => {
    const id = event.target.dataset.status;
    if (!id) return;
    const { item } = findItem(id);
    item.status = event.target.value;
    commit(`${item.name} is ${item.status === 'soldout' ? 'marked sold out' : 'available'} in your draft.`);
  });
  $('#sample-flag').addEventListener('change', (event) => {
    draft.sample = event.target.checked;
    commit(draft.sample ? 'Sample notice will show.' : 'Sample notice will be removed.');
  });
  $('#import-file').addEventListener('change', (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) importFile(file);
  });

  /* If the owner edits in two tabs, keep them the same instead of overwriting. */
  window.addEventListener('storage', (event) => {
    if (event.key !== PD.DRAFT_KEY && event.key !== null) return;
    $$('.form-dialog[open]').forEach((dialog) => dialog.close());
    const saved = PD.readDraft();
    if (saved) draft = saved.menu;
    else if (published) draft = clone(published);
    render();
    toast('The draft was changed in another tab. Showing the latest version.');
  });

  /* ---------- Start ---------- */

  (async function start() {
    let warning = '';
    try {
      published = PD.normaliseMenu(await PD.loadJSON('data/menu.json', true));
    } catch (error) {
      console.error(error);
      warning = `<p><strong>data/menu.json could not be read.</strong> It may be missing or damaged. Import a good copy, download it from here and upload it again.</p>${PD.localFileHint()}`;
    }
    const saved = PD.readDraft();
    if (saved) {
      draft = saved.menu;
      if (published && isChanged() && saved.base && saved.base !== fingerprint(published)) {
        warning = '<p><strong>The published menu has changed since you started this draft.</strong> Check the list of changes below before you publish, or reset to the published menu.</p>';
      }
    } else if (published) {
      draft = clone(published);
    }
    render();
    if (saved && published && !isChanged()) {
      save();
      toast('Your last changes are live.');
    }
    showAlert(warning);
  })();
})();
