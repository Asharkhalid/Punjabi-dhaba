/* Fills every public page with the details from data/site.json. */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
  const isPlaceholder = (value) => /\[.*\]/.test(value || '');

  /* ---------- Phone navigation ---------- */

  const toggle = $('.nav-toggle');
  const nav = $('#site-nav');
  if (toggle && nav) {
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* ---------- Business details ---------- */

  const mapsSearch = (site) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.directions.searchText)}`;

  function links(site) {
    const maps = site.directions.mapsLink;
    return {
      call: `tel:${site.phoneInternational.replace(/[^\d+]/g, '')}`,
      call2: `tel:${(site.phone2International || '').replace(/[^\d+]/g, '')}`,
      whatsapp: `https://wa.me/${site.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(site.whatsappMessage || '')}`,
      profile: site.directions.googleProfile || mapsSearch(site),
      directions: /^https:\/\//.test(maps) ? maps : mapsSearch(site)
    };
  }

  function bind(site) {
    const a = site.address;
    const values = {
      name: site.name,
      tagline: site.tagline,
      phone: site.phoneDisplay,
      phone2: site.phone2Display,
      address: `${a.street}, ${a.city} ${a.postcode}, ${a.country}`,
      hours: site.hours.summary,
      hoursDays: site.hours.days,
      hoursTime: site.hours.time,
      payment: site.payment.summary,
      delivery: site.delivery && site.delivery.summary,
      paymentDetail: site.payment.detail
    };
    $$('[data-bind]').forEach((el) => {
      const value = values[el.dataset.bind];
      if (value) el.innerHTML = PD.text(value);
    });

    $$('[data-needs]').forEach((el) => (el.hidden = !values[el.dataset.needs]));
    $$('[data-photo-note]').forEach((el) => (el.hidden = site.photosAreSamples !== true));

    const hrefs = links(site);
    $$('[data-link]').forEach((el) => {
      el.href = hrefs[el.dataset.link];
      if (!el.dataset.link.startsWith('call')) {
        el.target = '_blank';
        el.rel = 'noopener';
      }
    });

    $$('[data-map-note]').forEach((el) => {
      el.hidden = site.directions.exact === true;
    });
    // Only needed while the button falls back to a general map search.
    $$('[data-directions-note]').forEach((el) => {
      el.hidden = hrefs.directions !== mapsSearch(site);
    });
    const map = $('[data-map]');
    if (map) {
      map.innerHTML = `<iframe title="Map showing ${PD.esc(site.name)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
        src="https://www.google.com/maps?q=${encodeURIComponent(site.directions.searchText)}&amp;z=${site.directions.exact ? 16 : 13}&amp;output=embed"></iframe>`;
    }
  }

  /* ---------- Facilities ---------- */

  const statusLabel = (f) => (f.status === 'available' ? 'Yes' : 'Call to confirm');

  const facilityRow = (f) => `<li class="board-row">
      ${PD.icon(f.icon)}
      <a href="rooms.html#${PD.esc(f.id)}">${PD.esc(f.name)}</a>
      <span class="status status-${f.status === 'available' ? 'yes' : 'ask'}">${statusLabel(f)}</span>
    </li>`;

  const facilityCard = (f) => `<li class="facility"${document.getElementById(f.id) ? '' : ` id="${PD.esc(f.id)}"`}>
      ${f.image ? `<img src="${PD.esc(f.image)}" alt="${PD.esc(f.alt)}" width="800" height="600" loading="lazy" decoding="async">` : `<div class="facility-blank">${PD.icon(f.icon)}</div>`}
      <div class="facility-body">
        <h3>${PD.icon(f.icon)}${PD.esc(f.name)}</h3>
        ${f.status === 'available' ? '' : '<p class="status status-ask">Call to confirm</p>'}
        <p>${PD.text(f.description)}</p>
        ${f.missing ? `<p>${PD.text(f.missing)}</p>` : ''}
      </div>
    </li>`;

  function facilities(site) {
    $$('[data-facilities]').forEach((el) => {
      const wanted = el.dataset.facilities;
      const list = site.facilities.filter((f) => wanted === 'all' || f.audience === wanted || f.audience === 'everyone');
      el.innerHTML = list.map(el.dataset.style === 'cards' ? facilityCard : facilityRow).join('');
    });
    // The cards arrive after the page loads, so honour links such as rooms.html#showers here.
    if (location.hash.length > 1) {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) target.scrollIntoView();
    }
  }

  /* ---------- Structured data for search engines ---------- */

  function structuredData(site) {
    const a = site.address;
    const address = {
      '@type': 'PostalAddress',
      addressLocality: a.city,
      postalCode: a.postcode,
      addressCountry: a.countryCode
    };
    if (!isPlaceholder(a.street)) address.streetAddress = a.street;
    const home = new URL('./', location.href).href;
    const data = {
      '@context': 'https://schema.org',
      '@type': 'Restaurant',
      name: site.name,
      url: home,
      image: new URL('images/site/front.jpg', home).href,
      telephone: [site.phoneInternational, site.phone2International].filter(Boolean),
      address,
      menu: new URL('menu.html', home).href,
      servesCuisine: ['Pakistani', 'Punjabi'],
      paymentAccepted: site.payment.summary.replace(/ only$/i, ''),
      currenciesAccepted: site.currency.code,
      amenityFeature: site.facilities
        .filter((f) => f.status === 'available')
        .map((f) => ({ '@type': 'LocationFeatureSpecification', name: f.name, value: true }))
    };
    if (/24/.test(site.hours.summary)) {
      data.openingHoursSpecification = {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: '00:00',
        closes: '23:59'
      };
    }
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(data);
    document.head.append(script);
  }

  /* ---------- Deals carousel (home page) ---------- */

  const dealSlide = (item, i, all) => {
    // "1 Shahi Daal, 2 kababs, 12 roti." becomes a list, one line for each part.
    const parts = item.description.replace(/\.\s*$/, '').split(/,\s*/).filter(Boolean);
    const src = item.image && !PD.imageError(item.image) ? item.image : PD.NO_PHOTO;
    return `<div class="deal" role="group" aria-roledescription="slide" aria-label="Deal ${i + 1} of ${all.length}">
      <img class="deal-photo" src="${PD.esc(src)}" alt="" width="1000" height="750" decoding="async"${i ? ' loading="lazy"' : ''}>
      <div class="deal-body">
        <h3>${PD.esc(item.name)}</h3>
        ${parts.length > 1 ? `<ul class="deal-items">${parts.map((part) => `<li>${PD.esc(part)}</li>`).join('')}</ul>` : `<p>${PD.esc(item.description)}</p>`}
        <p class="deal-price">${PD.money(item.price)}</p>
        <div class="btn-row">
          <a class="btn btn-amber" href="contact.html" data-deal-call>${PD.icon('phone')}Call to order</a>
          <a class="btn btn-line" href="contact.html" data-deal-chat="${PD.esc(`${item.name} (${PD.money(item.price)})`)}">${$('.wa-logo').outerHTML}WhatsApp</a>
        </div>
      </div>
    </div>`;
  };

  function dealCarousel(offers) {
    const track = $('[data-deals]');
    const nav = $('[data-deal-nav]');
    $('#deals').hidden = !offers.length;
    if (!offers.length) return;
    track.innerHTML = offers.map(dealSlide).join('');

    PD.site()
      .then((site) => {
        $$('[data-deal-call]', track).forEach((el) => (el.href = links(site).call));
        $$('[data-deal-chat]', track).forEach((el) => {
          const text = `Assalam o Alaikum. I would like to order: ${el.dataset.dealChat}`;
          el.href = `https://wa.me/${site.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
          el.target = '_blank';
          el.rel = 'noopener';
        });
      })
      .catch(() => {}); // The buttons then still open the contact page.

    if (offers.length < 2) return;
    nav.hidden = false;
    const dots = $('.deal-dots', nav);
    dots.innerHTML = offers.map(() => '<i></i>').join('');
    let current = -1;
    let target = 0; // where the arrows are heading, so quick taps are all counted
    let settled;
    let heading = false; // true from an arrow press until the deal has arrived
    const slideTo = (i, behavior) => track.scrollTo({ left: track.children[i].offsetLeft - track.children[0].offsetLeft, behavior });
    const show = () => {
      const now = Math.max(0, Math.min(offers.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
      clearTimeout(settled);
      settled = setTimeout(() => {
        // A slide still in motion can swallow the next one, so finish the trip here.
        if (heading && now !== target) return slideTo(target, 'instant');
        heading = false;
        target = now;
      }, 200);
      if (now === current) return;
      current = now;
      $('.deal-count', nav).textContent = `${now + 1} of ${offers.length}`;
      [...dots.children].forEach((dot, i) => dot.classList.toggle('on', i === now));
    };
    // After the last deal the arrows start again from the first.
    const go = (step) => {
      const next = (target + step + offers.length) % offers.length;
      const far = Math.abs(next - current) > 1;
      target = next;
      heading = true;
      slideTo(next, far ? 'instant' : 'auto');
    };
    track.addEventListener('scroll', show, { passive: true });
    window.addEventListener('resize', show);
    show();

    // Slides by itself. It waits while someone points at it, uses the keyboard in it, or cannot see it.
    const DELAY = 6000;
    const section = $('#deals');
    const play = $('[data-deal-play]', nav);
    let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer;
    const busy = () => {
      const box = track.getBoundingClientRect();
      return (
        document.hidden ||
        box.bottom < 0 ||
        box.top > innerHeight ||
        (matchMedia('(hover: hover)').matches && track.matches(':hover')) ||
        section.querySelector(':focus-visible') !== null
      );
    };
    const restart = () => {
      clearInterval(timer);
      if (playing) timer = setInterval(() => busy() || go(1), DELAY);
    };
    const label = () => {
      play.setAttribute('aria-label', playing ? 'Stop the deals sliding' : 'Let the deals slide');
      play.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${playing ? 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z' : 'M8 5l11 7-11 7z'}"/></svg>`;
      // Screen readers announce the deal number only when the visitor is moving the deals.
      $('.deal-count', nav).setAttribute('aria-live', playing ? 'off' : 'polite');
    };
    nav.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button === play) {
        playing = !playing;
        label();
      } else go(Number(button.dataset.step));
      restart();
    });
    track.addEventListener('pointerdown', () => {
      heading = false;
      restart();
    });
    track.addEventListener('touchend', restart, { passive: true });
    label();
    restart();
  }

  /* ---------- Featured dishes (home page) ---------- */

  async function featured() {
    const list = $('[data-featured]');
    if (!list) return;
    try {
      const menu = await PD.menu();
      const all = menu.categories.flatMap((cat) => cat.items);
      const leaves = $('[data-categories]');
      leaves.innerHTML = menu.categories
        .map((cat) => {
          // Phones show a small photo from the category beside its name.
          const photo = cat.items.find((item) => item.image && !PD.imageError(item.image));
          return `<li><a href="menu.html?category=${encodeURIComponent(cat.id)}"><span class="leaf-photo"><img src="${PD.esc(photo ? photo.image : PD.NO_PHOTO)}" alt="" width="800" height="600" loading="lazy" decoding="async"></span>${PD.esc(cat.name)}</a></li>`;
        })
        .join('');
      leaves.hidden = !menu.categories.length;
      $$('[data-kids-link]').forEach((el) => (el.hidden = !all.some((item) => item.tags.includes('kids'))));
      const deals = menu.categories.find((cat) => cat.id === 'deals');
      const offers = deals ? deals.items.filter((item) => item.status === 'available') : [];
      dealCarousel(offers);
      const items = all
        .filter((item) => item.featured && item.status === 'available')
        .slice(0, 6);
      list.innerHTML = items.length
        ? items.map((item) => PD.dishCard(item)).join('')
        : '<li class="notice">No dishes are featured right now. Open the full menu to see everything.</li>';
      $$('[data-sample-note]').forEach((el) => (el.hidden = !menu.sample));
    } catch (error) {
      console.error(error);
      list.innerHTML = `<li class="notice" role="alert">The dishes did not load. Please open the full menu or call us.${PD.localFileHint()}</li>`;
    }
    list.removeAttribute('aria-busy');
  }

  /* ---------- Gallery with lightbox ---------- */

  function gallery(site) {
    const grid = $('[data-gallery]');
    if (!grid) return;
    const photos = site.gallery;
    if (!photos.length) {
      grid.innerHTML = '<li class="notice">Photos are coming soon.</li>';
      return;
    }
    grid.innerHTML = photos
      .map(
        (p, i) => `<li><a href="${PD.esc(p.image)}" data-index="${i}">
          <img src="${PD.esc(p.image)}" alt="" width="800" height="600" loading="lazy" decoding="async">
          <span class="caption">${PD.esc(p.caption)}</span></a></li>`
      )
      .join('');

    const box = $('#lightbox');
    const image = $('img', box);
    let index = 0;
    const show = (next) => {
      index = (next + photos.length) % photos.length;
      delete image.dataset.fallback;
      image.src = photos[index].image;
      image.alt = photos[index].caption;
      $('.lightbox-caption', box).textContent = `${photos[index].caption} (${index + 1} of ${photos.length})`;
    };
    grid.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      show(Number(link.dataset.index));
      box.showModal();
    });
    $('[data-prev]', box).addEventListener('click', () => show(index - 1));
    $('[data-next]', box).addEventListener('click', () => show(index + 1));
    $('[data-close]', box).addEventListener('click', () => box.close());
    box.addEventListener('click', (event) => event.target === box && box.close());
    box.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') show(index - 1);
      if (event.key === 'ArrowRight') show(index + 1);
    });
    box.addEventListener('close', () => $(`a[data-index="${index}"]`, grid).focus());
    let startX = null;
    image.addEventListener('pointerdown', (event) => (startX = event.clientX));
    image.addEventListener('pointerup', (event) => {
      const moved = startX === null ? 0 : event.clientX - startX;
      startX = null;
      if (Math.abs(moved) > 40) show(index + (moved < 0 ? 1 : -1));
    });
  }

  /* ---------- Start ---------- */

  featured();
  PD.site()
    .then((site) => {
      bind(site);
      facilities(site);
      gallery(site);
      structuredData(site);
    })
    .catch((error) => {
      console.error(error);
      const alert = document.createElement('div');
      alert.className = 'load-error';
      alert.setAttribute('role', 'alert');
      alert.innerHTML = `<p>Our phone number and address did not load. Check your connection and try again.</p>${PD.localFileHint()}
        <button type="button" class="btn btn-amber">Try again</button>`;
      $('button', alert).addEventListener('click', () => location.reload());
      $('main').prepend(alert);
      $$('[data-facilities], [data-gallery]').forEach((el) => (el.innerHTML = '<li class="notice">These details did not load.</li>'));
    });
})();
