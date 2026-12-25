/* Movement: runs the drawings while they are on screen, and lets the visitor stop them. */
(function () {
  'use strict';

  const KEY = 'punjabi-dhaba-motion';
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const button = document.querySelector('[data-motion]');
  if (navigator.deviceMemory <= 2) root.classList.add('lite');

  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch (error) {
    // Private mode: the choice then lasts for this page only.
  }
  // Visitors who asked their phone for less movement start with still pictures.
  let still = saved ? saved === 'off' : reduce;

  function show() {
    root.classList.toggle('still', still);
    if (!button) return;
    button.hidden = false;
    button.setAttribute('aria-label', still ? 'Start the animation' : 'Stop the animation');
    button.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${still ? 'M8 5l11 7-11 7z' : 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z'}"/></svg>`;
  }
  show();

  if (button) {
    button.addEventListener('click', () => {
      still = !still;
      try {
        localStorage.setItem(KEY, still ? 'off' : 'on');
      } catch (error) {
        // Nothing to do.
      }
      show();
    });
  }

  // Drops that jump out of the dish when the food lands. Where each one comes down, measured from the middle of the
  // plate (x, y), its length and width, all as parts of the plate's size, and how many seconds after the first one it leaves.
  const SPOTS = {
    plate: [
      [-0.525, -0.2, 0.065, 0.039, 0],
      [0.53, -0.12, 0.055, 0.039, 0.02],
      [-0.5, 0.3, 0.049, 0.033, 0.05],
      [0.52, 0.27, 0.072, 0.042, 0.03],
      [0.4, -0.42, 0.046, 0.033, 0.04],
      [-0.38, -0.45, 0.055, 0.033, 0.07],
      [-0.58, 0.06, 0.036, 0.026, 0.1],
      [0.585, 0.07, 0.032, 0.022, 0.08],
      [0.46, 0.4, 0.036, 0.023, 0.12],
      [-0.43, 0.41, 0.032, 0.023, 0.1],
      [-0.59, -0.1, 0.025, 0.018, 0.06],
      [0.5, -0.31, 0.028, 0.018, 0.1],
      [0.19, -0.5, 0.029, 0.02, 0.11],
      [0.42, 0.13, 0.039, 0.023, 0.09],
    ],
    pot: [
      [-0.52, 0.16, 0.065, 0.033, 0.02],
      [0.525, 0.2, 0.062, 0.03, 0],
      [-0.44, 0.36, 0.072, 0.033, 0.05],
      [0.45, 0.35, 0.058, 0.028, 0.04],
      [0.585, 0.06, 0.036, 0.02, 0.08],
      [-0.59, 0.04, 0.032, 0.018, 0.09],
      [-0.27, 0.42, 0.043, 0.021, 0.1],
      [0.29, 0.42, 0.049, 0.023, 0.08],
      [0.58, 0.31, 0.029, 0.016, 0.12],
      [-0.57, 0.28, 0.036, 0.018, 0.1],
      [-0.59, 0.18, 0.022, 0.014, 0.06],
      [0.5, 0.42, 0.028, 0.015, 0.12],
      [-0.51, -0.1, 0.026, 0.016, 0.05],
      [0.5, 0.09, 0.026, 0.015, 0.1],
    ],
  };
  // A very light tap in the hand, on phones that allow it, after the visitor has touched the page.
  const buzz = (wait) => {
    if (!navigator.vibrate || !navigator.userActivation || !navigator.userActivation.hasBeenActive) return;
    setTimeout(() => still || navigator.vibrate(12), wait);
  };
  function splash(dish) {
    const canvas = dish.querySelector('.show-bits');
    const size = canvas.parentNode.offsetWidth;
    if (!size) return;
    const side = Math.round(size * 1.3 * Math.min(2, devicePixelRatio || 1));
    canvas.width = canvas.height = side;
    const ink = canvas.getContext('2d');
    const unit = side / 1.3;
    const css = getComputedStyle(canvas);
    const sauce = css.getPropertyValue('--sauce').trim();
    const dark = css.getPropertyValue('--dark').trim();
    const id = dish.dataset.dish;
    const pot = dish.classList.contains('show-pot');
    const crumbs = id === 'paratha';
    const chai = id === 'chai';
    const near = pot ? 0.7 : chai ? 0.36 : 0.62; // drops start at the edge of the food
    const rim = pot ? -0.24 : 0;
    const drops = SPOTS[pot ? 'pot' : 'plate'].slice(0, crumbs ? 8 : 14).map(([x, y, w, h, wait], i) => ({
      x, y, i,
      w: crumbs ? (i % 2 ? 0.02 : 0.03) : chai ? w * 0.7 : w,
      h: crumbs ? 0.015 : chai ? h * 0.8 : h,
      from: (chai ? 0.42 : 0.5) + wait * (chai ? 5 : 1),
      air: 0.4 + (i % 3) * 0.07,
      high: 0.11 + (i % 4) * 0.025,
    }));
    const oval = (x, y, w, h, fill) => {
      ink.fillStyle = fill;
      ink.beginPath();
      ink.ellipse(x * unit, y * unit, (w * unit) / 2, (h * unit) / 2, 0, 0, 7);
      ink.fill();
    };
    const end = Math.max(...drops.map((d) => d.from + d.air)) + 0.1;
    const start = performance.now();
    const turn = (canvas.dataset.turn = String(Number(canvas.dataset.turn || 0) + 1)); // a newer splash replaces this one
    const draw = (time) => {
      if (canvas.dataset.turn !== turn) return;
      const now = dish.classList.contains('settled') ? end : (time - start) / 1000;
      ink.setTransform(1, 0, 0, 1, 0, 0);
      ink.clearRect(0, 0, side, side);
      drops.forEach((d) => {
        const p = Math.min(1, (now - d.from) / d.air);
        if (p < 0) return;
        const gone = near + (1 - near) * p;
        const hop = 4 * d.high * p * (1 - p); // thrown up and pulled down again
        const land = (now - d.from - d.air) / 0.1; // it flattens as it hits the table
        const flat = p < 1 ? 0.75 : land < 1 ? 1.3 - 0.3 * Math.max(0, land) : 1;
        const { w, h } = d;
        ink.setTransform(1, 0, 0, 1, (0.65 + d.x * gone) * unit, (0.65 + d.y * gone + rim * (1 - p) - hop) * unit);
        ink.rotate(Math.atan2(d.y, d.x));
        ink.scale(flat, flat);
        oval(0.002, 0.004, w, h, 'rgba(0, 0, 0, 0.35)');
        if (d.i < 5 && !crumbs && p === 1) {
          // The larger ones break into small dots beside them.
          oval(w * 0.75, h * 0.2, w * 0.4, w * 0.3, sauce);
          oval(-w * 0.55, h * 0.7, w * 0.3, w * 0.24, dark);
          oval(w * 1.08, -h * 0.2, w * 0.2, w * 0.17, sauce);
        }
        oval(0, 0, w, h, dark);
        oval(-w * 0.04, -h * 0.08, w * 0.86, h * 0.78, sauce);
        if (!crumbs) oval(-w * 0.16, -h * 0.2, w * 0.26, h * 0.2, 'rgba(255, 255, 255, 0.7)');
      });
      if (now < end && dish.classList.contains('served') && !still) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  // Dishes that arrive with the scroll. New browsers move them in CSS; for older ones we say how far along each part is.
  // The food itself falls in its own time, like real food: here we only say when to let go of it (class "served").
  const stage = document.querySelector('[data-show]');
  if (stage) {
    const old = !(window.CSS && CSS.supports('animation-timeline: view()'));
    const order = stage.querySelector('[data-show-order]');
    const timers = [];
    let waiting = false;
    let named = '';
    const serve = (el, i) => {
      clearTimeout(timers[i]);
      el.classList.add('served');
      splash(el);
      buzz(500);
      timers[i] = setTimeout(() => el.classList.add('settled'), 2600);
    };
    let current = 0;
    // Tapping the plate lets the food fall again.
    stage.querySelector('[data-show-again]').addEventListener('click', () => {
      const el = stage.querySelectorAll('.show-dish')[current];
      if (still || !el || !el.classList.contains('served')) return;
      el.classList.remove('served', 'settled');
      void el.offsetWidth; // starts the fall from the beginning
      serve(el, current);
    });
    const place = () => {
      waiting = false;
      const box = stage.getBoundingClientRect();
      if (stage.hidden || box.bottom < 0 || box.top > innerHeight) return;
      const list = [...stage.querySelectorAll('.show-dish')];
      const step = (box.height - innerHeight) / list.length;
      const now = -box.top / step; // 2.5 is halfway through the third dish

      // The order button is about the dish on screen.
      current = Math.max(0, Math.min(list.length - 1, Math.floor(now + 0.1)));
      const dish = still ? '' : list[current].dataset.order || '';
      if (order.dataset.chat && dish !== named) {
        named = dish;
        order.href = order.dataset.chat + encodeURIComponent(dish ? `Assalam o Alaikum. I would like to order: ${dish}` : order.dataset.hello);
        order.setAttribute('aria-label', dish ? `Order on WhatsApp: ${dish}` : 'Order on WhatsApp');
      }

      if (still) return;
      const vh = innerHeight / step;
      list.forEach((el, i) => {
        const ready = now >= (i ? i + 0.05 : -0.12 * vh);
        // Scrolled back to before this dish: the plate is empty again, so the food can fall next time.
        if (now < (i ? i - 0.28 : -0.6 * vh)) {
          clearTimeout(timers[i]);
          el.classList.remove('served', 'settled');
        } else if (ready && !el.classList.contains('served') && [...el.querySelectorAll('img')].every((img) => img.complete)) {
          serve(el, i);
        }
        const gone = i < list.length - 1 && now > i + 1.2;
        if (gone && el.classList.contains('served')) el.classList.add('settled');
        el.classList.toggle('away', gone || (i > 0 && now < i - 0.32));
      });
      if (!old) return;
      const part = (from, to) => Math.min(1, (now - from) / (to - from));
      const set = (el, a, b, c, d) => {
        el.style.setProperty('--in', Math.max(0, part(a, b)).toFixed(4));
        if (c !== undefined) el.style.setProperty('--out', now < c ? -1 : part(c, d).toFixed(4));
      };
      list.forEach((el, i) => {
        const first = i === 0;
        set(el, i - 0.3, i + 0.16);
        const roll = [first ? -0.65 * vh : i - 0.3, first ? 0 : i + 0.16, i + 0.7, i + 1.16];
        const words = [first ? -0.3 * vh : i - 0.08, first ? 0 : i + 0.1, i + 0.7, i + 0.86];
        el.querySelectorAll('.show-plate, .show-vessel').forEach((x) => set(x, ...roll));
        el.querySelectorAll('.show-text, .show-note').forEach((x) => set(x, ...words));
      });
      set(stage.querySelector('.show-ring'), -vh, list.length + vh);
      stage.querySelector('.show-steam').style.setProperty('--in', Math.max(0, Math.min(list.length, now)).toFixed(4));
    };
    const ask = () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(place);
    };
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    if ('ResizeObserver' in window) new ResizeObserver(ask).observe(document.body); // photos above may push the page down
    if (button) button.addEventListener('click', ask);
    // The pictures must be here before the food falls, so they load a little before the section is reached.
    const load = () =>
      stage.querySelectorAll('img').forEach((img) => {
        img.addEventListener('load', ask);
        img.loading = 'eager';
      });
    if ('IntersectionObserver' in window) {
      const near = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          near.disconnect();
          load();
        },
        { rootMargin: '900px 0px' }
      );
      near.observe(stage);
    } else load();
    place();
  }

  // The grill: each piece is laid on the coals when the scroll reaches it, the coals flare up and sparks rise.
  const grill = document.querySelector('[data-grill]');
  if (grill) {
    const canvas = grill.querySelector('.grill-sparks');
    const ink = canvas.getContext('2d');
    const embers = grill.querySelector('.grill-coals i');
    let cooking = 0;
    let sparks = [];
    let running = false;
    let last = 0;
    const spark = (x, y, wild) =>
      sparks.push({
        x, y,
        vx: (Math.random() - 0.5) * (wild ? 120 : 26),
        vy: -(wild ? 90 + Math.random() * 190 : 40 + Math.random() * 70),
        life: 0,
        long: 0.7 + Math.random() * (wild ? 0.8 : 1.4),
        r: 0.8 + Math.random() * 1.5,
      });
    const burn = (time) => {
      if (still || !grill.classList.contains('on')) {
        running = false;
        sparks = [];
        ink.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      const pass = Math.min(0.05, (time - last) / 1000);
      last = time;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (sparks.length < 14 + cooking * 5 && Math.random() < pass * (5 + cooking * 5)) spark(Math.random() * w, h * (0.35 + Math.random() * 0.5));
      ink.clearRect(0, 0, w, h);
      sparks = sparks.filter((s) => (s.life += pass) < s.long);
      sparks.forEach((s) => {
        s.vx += (Math.random() - 0.5) * 160 * pass; // hot air pushes them about
        s.vy += 30 * pass;
        s.x += s.vx * pass;
        s.y += s.vy * pass;
        const left = 1 - s.life / s.long;
        ink.strokeStyle = `rgba(255, ${Math.round(90 + 130 * left)}, ${Math.round(30 + 60 * left)}, ${left.toFixed(2)})`;
        ink.lineWidth = s.r * (0.5 + left);
        ink.beginPath();
        ink.moveTo(s.x, s.y);
        ink.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
        ink.stroke();
      });
      requestAnimationFrame(burn);
    };
    let waiting = false;
    const cook = () => {
      waiting = false;
      if (still || grill.hidden) return;
      const box = grill.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight * 1.2) return;
      const list = [...grill.querySelectorAll('.grill-item')];
      const names = grill.querySelectorAll('.grill-list li');
      const step = Math.max(1, (box.height - innerHeight) / list.length);
      const now = -box.top / step;
      list.forEach((el, i) => {
        const at = i ? i - 0.25 : -0.2 * (innerHeight / step);
        const laid = el.classList.contains('laid');
        if (laid && now < at - 0.25) {
          el.classList.remove('laid');
          names[i].classList.remove('laid');
        } else if (!laid && now >= at && el.querySelector('img').complete) {
          el.classList.add('laid');
          names[i].classList.add('laid');
          buzz(480);
          setTimeout(() => {
            if (!running || !el.classList.contains('laid')) return;
            const from = el.getBoundingClientRect().left - canvas.getBoundingClientRect().left;
            for (let k = 0; k < 22; k += 1) spark(from + Math.random() * el.offsetWidth, canvas.clientHeight * (0.3 + Math.random() * 0.45), true);
          }, 480);
        }
      });
      const lit = list.filter((el) => el.classList.contains('laid')).length;
      const heat = (0.5 + (0.5 * lit) / list.length).toFixed(2);
      if (embers.style.opacity !== heat) embers.style.opacity = heat;
      cooking = lit;
      if (!running && grill.classList.contains('on')) {
        running = true;
        last = performance.now();
        requestAnimationFrame(burn);
      }
    };
    const ask = () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(cook);
    };
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    if (button) button.addEventListener('click', ask);
    if ('ResizeObserver' in window) new ResizeObserver(ask).observe(document.body);
    if ('IntersectionObserver' in window) {
      const near = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          near.disconnect();
          grill.classList.add('near'); // the coals load now, not before
          grill.querySelectorAll('img').forEach((img) => {
            img.addEventListener('load', ask);
            img.loading = 'eager';
          });
          ask();
        },
        { rootMargin: '900px 0px' }
      );
      near.observe(grill);
    } else grill.classList.add('near', 'on');
  }

  // The truck's journey (Rooms page): scrolling drives the truck from stop to stop.
  const journey = document.querySelector('[data-journey]');
  if (journey) {
    const view = journey.querySelector('.journey-view');
    const layers = [...view.querySelectorAll('.j-layer')];
    const lorry = view.querySelector('.j-truck');
    const wheels = lorry.querySelectorAll('.wheel');
    const night = view.querySelectorAll('.j-night, .j-tint, .j-beam');
    const clamp = (n) => Math.max(0, Math.min(1, n));
    const ease = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n));
    const stops = () => [...journey.querySelectorAll('.journey-stops li')];
    let at = null; // where the truck is: stops passed, and how far it still is from (or already past) the picture
    let away = 0;
    let driving = false;
    let last = 0;
    const plan = () => {
      const n = stops().length;
      const box = journey.querySelector('.journey-stage').parentNode.getBoundingClientRect();
      const step = Math.max(1, (box.height - innerHeight) / (n - 0.4));
      return { n, step, box, now: -box.top / step };
    };
    const drive = (time) => {
      const { n, now } = plan();
      if (still || n < 2 || !view.classList.contains('on')) {
        driving = false;
        return;
      }
      const pass = Math.min(0.05, Math.max(0.001, (time - last) / 1000));
      last = time;
      const i = Math.max(0, Math.min(n - 1, Math.floor(now)));
      const goal = i < n - 1 ? i + ease((now - i - 0.4) / 0.6) : i;
      const goalAway = now < 0 ? -ease((-0.1 - now) / 0.9) : ease((now - (n - 1) - 0.32) / 0.28);
      if (at === null) {
        at = goal;
        away = goalAway;
      }
      const soft = 1 - Math.exp(-pass * 9);
      at += (goal - at) * soft;
      away += (goalAway - away) * soft;
      if (Math.abs(goal - at) < 0.0008) at = goal;
      if (Math.abs(goalAway - away) < 0.002) away = goalAway;
      const unit = view.clientHeight / 360;
      const half = view.clientWidth / unit / 2;
      const names = stops();
      // How far the truck has come, in units of the drawing, which is 360 units high
      const from = Math.min(n - 1, Math.floor(at));
      const [a, z] = [names[from], names[Math.min(n - 1, from + 1)]].map((el) => Number(el.dataset.place));
      const gone = a + (z - a) * (at - from);
      const drift = away * (away < 0 ? half : half + 240); // enters from the left edge, leaves past the right edge
      layers.forEach((el) => (el.style.transform = `translate3d(${(-gone * el.dataset.speed * unit).toFixed(1)}px, 0, 0)`));
      lorry.style.transform = `translate3d(${(drift * unit).toFixed(1)}px, 0, 0)`;
      const turn = `rotate(${(((gone + drift) / 13.8) * 57.3).toFixed(1)}deg)`;
      wheels.forEach((el) => (el.style.transform = turn));
      const near = Math.round(at);
      const here = Math.abs(at - near) < 0.05 && Math.abs(away) < 0.12;
      names.forEach((el, k) => el.classList.toggle('now', k === near));
      const id = names[near].dataset.for;
      view.querySelectorAll('[data-stop]').forEach((el) => el.classList.toggle('here', here && el.dataset.stop === id));
      lorry.classList.toggle('moving', !here);
      // Night falls at the sleeping room, and it is morning again after it.
      const bed = names.findIndex((el) => el.dataset.for === 'driver-rooms');
      const dark = bed < 0 ? 0 : clamp(1.15 - Math.abs(bed - at) * 1.9) * (bed === n - 1 ? 1 - 0.75 * Math.max(0, away) : 1);
      night.forEach((el) => (el.style.opacity = (dark * (el.classList.contains('j-tint') ? 0.58 : 1)).toFixed(2)));
      if (at === goal && away === goalAway) driving = false;
      else requestAnimationFrame(drive);
    };
    const start = () => {
      if (driving) return;
      driving = true;
      last = performance.now();
      requestAnimationFrame(drive);
    };
    addEventListener('scroll', start, { passive: true });
    addEventListener('resize', start);
    if (button) button.addEventListener('click', start);
    if ('ResizeObserver' in window) new ResizeObserver(start).observe(document.body);
    if ('IntersectionObserver' in window) new IntersectionObserver(start).observe(view);
    // Links such as rooms.html#fuel
    journey.addEventListener('journey', (event) => {
      const i = stops().findIndex((el) => el.dataset.for === event.detail);
      if (still || i < 0 || stops().length < 2) return;
      event.preventDefault();
      const { step, box } = plan();
      scrollTo({ top: scrollY + box.top + (i + 0.15) * step, behavior: 'instant' });
    });
  }

  if (!('IntersectionObserver' in window)) return;

  // Drawings off screen are paused, which saves battery.
  const scenes = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('on', e.isIntersecting)));
  document.querySelectorAll('.scene, .mini-road, .show, .grill').forEach((el) => scenes.observe(el));

  if (still) return;

  const risers = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        risers.unobserve(e.target);
        e.target.classList.add('in');
        setTimeout(() => e.target.classList.remove('rise', 'in'), 700);
      }),
    { rootMargin: '0px 0px -6% 0px' }
  );
  document.querySelectorAll('.section > .wrap > *').forEach((el) => {
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('rise');
    risers.observe(el);
  });
})();
