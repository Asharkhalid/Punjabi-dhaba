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

  // The truck's journey: one stop for each drawing whose facility is in site.json, in the order of the drawings.
  function truckJourney(journey, site) {
    const ids = [...new Set($$('[data-stop]', journey).map((el) => el.dataset.stop))];
    const hotel = ['outdoor-seating', 'washroom', 'driver-rooms']; // parts of one building
    const order = ['fuel', ...hotel, 'truck-parking'];
    const stops = order.filter((id) => ids.includes(id)).map((id) => site.facilities.find((f) => f.id === id)).filter(Boolean);
    // Where the truck stands at each stop. The parts of the hotel join up, and the parking is right beside them.
    const places = [];
    stops.forEach((f, i) => places.push(i ? places[i - 1] + (hotel.includes(stops[i - 1].id) ? 246 : 620) : 0));
    $$('[data-stop]', journey).forEach((el) => {
      const i = stops.findIndex((f) => f.id === el.dataset.stop);
      if (i < 0) el.remove();
      else el.setAttribute('transform', `translate(${900 + places[i]} 0)`);
    });
    $('[data-stops]', journey).innerHTML = stops
      .map(
        (f, i) => `<li data-for="${PD.esc(f.id)}" data-place="${places[i]}">${PD.icon(f.icon)}<div>
          <h3>${PD.esc(f.name)}</h3>
          ${f.status === 'available' ? '' : '<p class="status status-ask">Call to confirm</p>'}
          <p>${PD.text(f.description)}</p>
        </div></li>`
      )
      .join('');
    // While the truck moves, the cards below show only what the journey does not.
    const cards = $$('.journey-cards .facility', journey);
    const shown = drivers(site).map((f) => stops.includes(f));
    cards.forEach((el, i) => el.classList.toggle('in-journey', shown[i]));
    $('.journey-cards', journey).classList.toggle('all-in-journey', shown.every(Boolean));
    journey.style.setProperty('--n', stops.length);
    journey.classList.toggle('ready', stops.length > 1);
  }

  const drivers = (site) => site.facilities.filter((f) => f.audience === 'drivers' || f.audience === 'everyone');

  function facilities(site) {
    $$('[data-facilities]').forEach((el) => {
      const wanted = el.dataset.facilities;
      const list = site.facilities.filter((f) => wanted === 'all' || f.audience === wanted || f.audience === 'everyone');
      el.innerHTML = list.map(el.dataset.style === 'cards' ? facilityCard : facilityRow).join('');
    });
    const journey = $('[data-journey]');
    if (journey) truckJourney(journey, site);
    // The cards arrive after the page loads, so honour links such as rooms.html#showers here.
    if (location.hash.length > 1) {
      const id = decodeURIComponent(location.hash.slice(1));
      const target = document.getElementById(id);
      // The truck goes to the stop with this name. Without movement, or for anything else, the page scrolls to it.
      const taken = journey && !journey.dispatchEvent(new CustomEvent('journey', { detail: id, cancelable: true }));
      if (target && !taken) target.scrollIntoView();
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

  // The deal photos in separate pieces, so a deal can put itself together.
  // Each piece: picture in images/deals/, left, top and width in percent, and the line of the deal it belongs to.
  const DEAL_PIECES = {
    'deal-four-people': [
      ['roti-6', 1.6, 5.47, 26.8, 3],
      ['roti-6', 26.1, 5.47, 26.8, 3],
      ['cola', 79.9, 4.27, 14.2, 4],
      ['karahi-pot', 45.6, 26.4, 36.8, 0],
      ['daal-pot', 6.6, 32.4, 36.8, 1],
      ['raita', 3.1, 76, 21.8, 5],
      ['kababs', 27.8, 68, 40.4, 2],
      ['salad', 64.8, 70.53, 33.4, 5]
    ],
    'deal-white-jalfrezi': [
      ['roti-5', 1.6, 6.27, 26.8, 3],
      ['roti-5', 26.1, 6.27, 26.8, 3],
      ['cola', 81, 3.73, 14, 4],
      ['karahi-pot', 45.9, 25.2, 37.2, 0],
      ['tikka', 4.5, 41.73, 39.5, 2],
      ['raita', 3.1, 76, 21.8, 6],
      ['kababs', 27.8, 68, 40.4, 1],
      ['salad', 64.8, 70.53, 33.4, 5]
    ],
    'deal-bbq': [
      ['cola', 74.3, 2.13, 15.4, 3],
      ['legs', 10, 9.33, 58, 0],
      ['kababs', 3.8, 61.2, 46.4, 2],
      ['tikka', 50.3, 64.53, 44.9, 1]
    ],
    'deal-tikka-fry-karahi': [
      ['karahi', 8.1, 14.53, 83.8, 0],
      ['tikka-a', 26.8, 32, 47.1, 1],
      ['tikka-b', 27.3, 42, 48, 2]
    ],
    'deal-kabab-fry-karahi': [
      ['karahi', 8.1, 14.53, 83.8, 0],
      ['kabab-a', 26, 32.27, 45.2, 1],
      ['kabab-b', 29.4, 41.6, 45.2, 2]
    ]
  };

  const dealPicture = (item, src) => {
    const pieces = DEAL_PIECES[item.id];
    // A deal with a new photo of its own shows that photo.
    if (!pieces || src !== `images/menu/${item.id}.jpg`) return `<img class="deal-photo" src="${PD.esc(src)}" alt="" width="1000" height="750" loading="lazy" decoding="async">`;
    return `<div class="deal-scene"><div class="deal-pieces">${pieces
      .map(([name, left, top, width, line]) => `<img src="images/deals/${name}.webp" alt="" loading="lazy" decoding="async" style="left:${left}%;top:${top}%;width:${width}%;--s:${line}">`)
      .join('')}</div></div>`;
  };

  const dealSlide = (item, i, all) => {
    // "1 Shahi Daal, 2 seekh kababs, 12 roti." becomes a list, one line for each part.
    const parts = item.description.replace(/\.\s*$/, '').split(/,\s*/).filter(Boolean);
    const src = item.image && !PD.imageError(item.image) ? item.image : PD.NO_PHOTO;
    const last = Math.max(parts.length, ...(DEAL_PIECES[item.id] || []).map((piece) => piece[4] + 1)); // the price comes after everything else
    return `<div class="deal" role="group" aria-roledescription="slide" aria-label="Deal ${i + 1} of ${all.length}" style="--last:${last}">
      ${dealPicture(item, src)}
      <div class="deal-body">
        <h3>${PD.esc(item.name)}</h3>
        ${parts.length > 1 ? `<ul class="deal-items">${parts.map((part, line) => `<li style="--s:${line}">${PD.esc(part)}</li>`).join('')}</ul>` : `<p>${PD.esc(item.description)}</p>`}
        <p class="deal-price">${PD.money(item.price)}</p>
        <div class="btn-row">
          <a class="btn btn-amber" href="contact.html" data-deal-call>${PD.icon('phone')}Call to order</a>
          <a class="btn btn-line" href="contact.html" data-deal-chat="${PD.esc(`${item.name} (${PD.money(item.price)})`)}">${$('.wa-logo').outerHTML}WhatsApp</a>
        </div>
      </div>
    </div>`;
  };

  // A deal waits empty and puts itself together when it comes on screen, every time.
  function buildDeals(track) {
    const slides = $$('.deal', track);
    const seen = new IntersectionObserver(
      (entries) =>
        entries.forEach(({ target: deal, intersectionRatio: ratio, intersectionRect: part, boundingClientRect: box }) => {
          if (!ratio) {
            delete deal.dataset.on;
            deal.classList.remove('built');
            deal.classList.add('wait');
          } else if (part.width > box.width * 0.6 && (ratio >= 0.4 || box.top < 0)) {
            // Enough of it is on screen, or the visitor is looking at its lower part.
            deal.dataset.on = '1';
            // On a slow connection the words and the price do not wait long for the pictures.
            const pictures = Promise.all($$('img', deal).map((img) => img.decode().catch(() => {})));
            Promise.race([pictures, new Promise((done) => setTimeout(done, 1200))]).then(() => {
              if (!deal.dataset.on || deal.classList.contains('built')) return;
              deal.classList.remove('wait');
              deal.classList.add('built');
              track.dispatchEvent(new Event('built'));
            });
          }
        }),
      { threshold: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6] }
    );
    slides.forEach((deal) => {
      deal.classList.add('wait');
      seen.observe(deal);
    });
    // The pictures load a little before the deals come into view.
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        near.disconnect();
        $$('img', track).forEach((img) => (img.loading = 'eager'));
      },
      { rootMargin: '900px 0px' }
    );
    near.observe(track);
  }

  function dealCarousel(offers) {
    const track = $('[data-deals]');
    const nav = $('[data-deal-nav]');
    $('#deals').hidden = !offers.length;
    if (!offers.length) return;
    track.innerHTML = offers.map(dealSlide).join('');
    if ('IntersectionObserver' in window) buildDeals(track);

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

    // Always slides by itself, and starts again after the last deal or after the visitor has moved it.
    // It waits while someone points at it, uses the keyboard in it, cannot see it, or has stopped the animations.
    const DELAY = 8000;
    const section = $('#deals');
    const count = $('.deal-count', nav);
    let timer;
    const busy = () => {
      const box = track.getBoundingClientRect();
      return (
        document.hidden ||
        document.documentElement.classList.contains('still') ||
        box.bottom < 0 ||
        box.top > innerHeight ||
        (matchMedia('(hover: hover)').matches && track.matches(':hover')) ||
        section.querySelector(':focus-visible') !== null
      );
    };
    const restart = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        if (busy()) return;
        count.setAttribute('aria-live', 'off'); // announced only when the visitor moves the deals
        go(1);
      }, DELAY);
    };
    nav.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      count.setAttribute('aria-live', 'polite');
      go(Number(button.dataset.step));
      restart();
    });
    track.addEventListener('pointerdown', () => {
      heading = false;
      restart();
    });
    track.addEventListener('touchend', restart, { passive: true });
    track.addEventListener('built', restart); // the full time to read it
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
      // Dishes that arrive with the scroll: names and prices come from the menu, and a dish that is not available is left out.
      const show = $('[data-show]');
      $$('[data-dish]', show).forEach((el) => {
        const item = all.find((dish) => dish.id === el.dataset.dish && dish.status === 'available');
        if (!item) return el.remove();
        $('.show-name', el).textContent = item.name;
        $('.show-about', el).textContent = item.description;
        $('.show-price', el).textContent = PD.money(item.price);
        el.dataset.order = `${item.name} (${PD.money(item.price)})`;
      });
      const shown = $$('[data-dish]', show);
      show.style.setProperty('--n', shown.length);
      shown.forEach((el, i) => el.style.setProperty('--i', i));
      show.hidden = !shown.length;
      PD.site()
        .then((site) => {
          const order = $('[data-show-order]', show);
          order.dataset.chat = `https://wa.me/${site.whatsappNumber.replace(/\D/g, '')}?text=`;
          order.dataset.hello = site.whatsappMessage || '';
          order.href = order.dataset.chat + encodeURIComponent(order.dataset.hello);
          order.target = '_blank';
          order.rel = 'noopener';
        })
        .catch(() => {}); // The button then still opens the contact page.
      // The grill: one portion of each, with its name and price from the menu.
      const grill = $('[data-grill]');
      $$('[data-on-grill]', grill).forEach((el) => {
        const item = all.find((dish) => dish.id === el.dataset.onGrill && dish.status === 'available');
        if (!item) return el.remove();
        if (el.localName !== 'li') return;
        $('h3', el).textContent = item.name;
        $('p', el).textContent = PD.money(item.price);
      });
      grill.style.setProperty('--n', $$('.grill-item', grill).length);
      grill.hidden = !$('.grill-item', grill);
      PD.site()
        .then((site) => {
          const order = $('[data-grill-order]', grill);
          order.href = `https://wa.me/${site.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent('Assalam o Alaikum. I would like to order BBQ: ')}`;
          order.target = '_blank';
          order.rel = 'noopener';
        })
        .catch(() => {}); // The button then still opens the contact page.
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

  /* ---------- Inventstarts: the small button, the footer line and their card ---------- */

  function maker() {
    const card = $('#maker');
    if (!card || !card.showModal) return; // The links then open Inventstarts.com.
    $$('[data-maker]').forEach((el) => {
      el.setAttribute('aria-haspopup', 'dialog');
      el.addEventListener('click', (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        card.showModal();
      });
    });
    // The cross, or a tap outside the card, closes it.
    card.addEventListener('click', (event) => {
      if (event.target === card || event.target.closest('[data-maker-close]')) card.close();
    });
    // The small button asks its question twice in a visit at most: after 25 seconds on a page, then a minute later.
    const KEY = 'punjabi-dhaba-asked';
    const button = $('.made-by');
    const ask = () => {
      let asked = 2;
      try {
        asked = Number(sessionStorage.getItem(KEY));
        if (asked < 2) sessionStorage.setItem(KEY, asked + 1);
      } catch (error) {
        // Without storage it does not ask, so that it can never ask on every page.
      }
      if (asked >= 2) return;
      button.classList.add('ask');
      setTimeout(() => button.classList.remove('ask'), 6000);
      setTimeout(ask, 60000);
    };
    setTimeout(ask, 25000);
  }

  maker();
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
