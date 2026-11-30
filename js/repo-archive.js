(() => {
  'use strict';

  const section = document.getElementById('repositories');
  if (!section) return;
  const scene = section.querySelector('.archive-sequence');
  const viewport = scene.querySelector('.archive-viewport');
  const track = viewport.querySelector('.archive-scroll-track');
  const stage = track.querySelector('.archive-stage');
  const title = stage.querySelector('.archive-title');
  const grid = stage.querySelector('.repo-grid');
  const cards = Array.from(grid.querySelectorAll('a.repo-card'));
  const filters = Array.from(scene.querySelectorAll('[data-repo-filter]'));
  const tools = scene.querySelector('.archive-motion-tools');
  const hint = tools.querySelector('#archive-scroll-hint');
  const pause = tools.querySelector('.archive-pause');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canFly = cards.length > 1 && window.CSS?.supports('position', 'sticky') &&
    window.CSS.supports('transform', 'perspective(950px) rotateY(10deg)');

  const turn = 2 * Math.PI;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  function ease(start, end, value) {
    const t = clamp((value - start) / (end - start), 0, 1);
    return t * t * (3 - 2 * t);
  }

  let enabled = false;
  let inView = !('IntersectionObserver' in window);
  let paused = false;
  let pressed = null;
  let tabbing = false;
  let filter = 'all';
  let frame = 0;
  let lastTime = null;
  let dirty = true;
  let angle = -.38;
  let progress = 0;
  let travel = 0;
  let savedProgress = 0;
  let savedRows = 0;
  let width = 0;
  let height = 0;
  let centerX = 0;
  let titleCenter = 0;
  let slots = [];

  function localProgress() {
    return viewport.scrollTop >= travel - 1 ? 1 : clamp(viewport.scrollTop / travel, 0, 1);
  }

  function measure() {
    dirty = false;
    const oldTravel = travel;
    // The sticky stage stays still for exactly the height of the track's trailing spacer.
    travel = Math.max(1, track.offsetHeight - stage.offsetHeight);
    if (oldTravel && oldTravel !== travel) {
      const localY = viewport.scrollTop;
      viewport.scrollTop = localY < oldTravel ? localY / oldTravel * travel : travel + localY - oldTravel;
    }
    width = grid.clientWidth;
    height = viewport.clientHeight;
    centerX = grid.offsetLeft + width / 2;
    titleCenter = title.offsetTop + title.offsetHeight / 2;
    slots = cards.map(card => ({
      card,
      x: grid.offsetLeft + card.offsetLeft + card.offsetWidth / 2,
      y: grid.offsetTop + card.offsetTop + card.offsetHeight / 2,
      width: Math.max(1, card.offsetWidth),
      height: card.offsetHeight
    }));
  }

  function flatGrid() {
    if (!scene.classList.contains('is-flying')) return;
    scene.classList.remove('is-flying');
    title.style.removeProperty('transform');
    for (const card of cards) {
      card.style.removeProperty('transform');
      card.style.removeProperty('z-index');
      card.style.removeProperty('--archive-air');
    }
  }

  function paintOrbit() {
    scene.classList.add('is-flying');
    const titleAir = 1 - ease(.015, .81, progress);
    const centerY = height / 2;
    const titleScale = 1 + (width < 550 ? .08 : .19) * titleAir;
    title.style.transform = `translateY(${((centerY - titleCenter) * titleAir).toFixed(2)}px) scale(${titleScale.toFixed(4)})`;

    const step = turn / slots.length;
    const radius = width * (width < 550 ? .59 : .50);
    const panelWidth = 2 * radius * Math.sin(step / 2) * .98;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const theta = angle + i * step + progress * 1.10;
      const side = Math.sin(theta);
      const depth = Math.cos(theta);
      const perspective = 1 / (1.20 - .46 * depth);
      const orbitScale = panelWidth * perspective / slot.width;
      const orbitX = centerX + radius * side * perspective;
      const edge = Math.min(height * .43, slot.height * orbitScale * .52 + 6);
      const orbitY = clamp(centerY + height * ((.28 * depth + side * (.13 * depth - .055)) * perspective - .055), edge, height - edge);
      const order = i / (slots.length - 1);
      const dock = ease(order * .09, .80 + order * .20, progress);
      const air = 1 - dock;
      const arc = Math.sin(Math.PI * dock);
      const x = (orbitX - slot.x) * air + arc * width * .10 * depth;
      const y = (orbitY - slot.y) * air - arc * height * (.075 + .035 * Math.sin(i * 2));
      const scale = 1 + (orbitScale - 1) * air;
      const yaw = -57 * side * air + arc * 12 * Math.cos(i);
      const pitch = (7 - depth * 7 - side * 5) * air - arc * 9;
      const roll = (-8 + 11 * depth + 3 * side) * air + arc * 7 * Math.sin(i * 2);
      slot.card.style.transform =
        `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) perspective(950px) ` +
        `rotateZ(${roll.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      // The title's stacking level sits between the near and far sides of the ring.
      slot.card.style.zIndex = String(Math.round(10 + air * (116 + 91 * depth)));
      slot.card.style.setProperty('--archive-air', (air * (.78 + .21 * depth)).toFixed(3));
    }
  }

  function requestDraw() {
    if (enabled && !frame && !document.hidden) frame = window.requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (!enabled || document.hidden) return;
    if (dirty) measure();
    if (pressed !== null || !width) { lastTime = null; return; }
    const dt = lastTime === null ? 16 : clamp(now - lastTime, 0, 64);
    lastTime = now;
    const target = localProgress();
    progress += (target - progress) * (1 - Math.exp(-dt / 56));
    if (Math.abs(target - progress) < .001 || viewport.scrollTop > travel + 12) progress = target;

    const flying = progress < 1;
    const message = flying ? 'Scroll inside the orbit to form the grid.' : 'Scroll up inside the grid to return to orbit.';
    if (hint.textContent !== message) hint.textContent = message;
    if (flying) {
      if (inView && !paused) angle = (angle + dt * turn / 22000 * (1 - ease(.25, .98, progress))) % turn;
      paintOrbit();
    } else flatGrid();
    if (inView && (progress !== target || (flying && !paused && progress < .98))) requestDraw();
    else lastTime = null;
  }

  function invalidate() {
    dirty = true;
    requestDraw();
  }

  function updateMode() {
    const active = Boolean(canFly && !reduced.matches && filter === 'all');
    if (active === enabled) return;
    if (enabled) {
      savedProgress = localProgress();
      savedRows = Math.max(0, viewport.scrollTop - travel);
    }
    enabled = active;
    scene.classList.toggle('has-orbit', active);
    tools.hidden = !active;
    pressed = null;
    lastTime = null;
    if (active) {
      viewport.tabIndex = 0;
      viewport.setAttribute('aria-describedby', hint.id);
      travel = 0;
      measure();
      viewport.scrollTop = savedProgress * travel + savedRows;
      progress = localProgress();
      requestDraw();
    } else {
      window.cancelAnimationFrame(frame);
      frame = 0;
      viewport.removeAttribute('tabindex');
      viewport.removeAttribute('aria-describedby');
      flatGrid();
    }
  }

  // Wheel, trackpad, touch and scroll keys use the browser's local scrollport.
  // Document scrolling never feeds the gathering animation.
  viewport.addEventListener('scroll', () => { pressed = null; requestDraw(); }, {passive: true});
  pause.addEventListener('click', () => {
    paused = !paused;
    pause.toggleAttribute('data-paused', paused);
    const label = paused ? 'Resume orbit' : 'Pause orbit';
    pause.setAttribute('aria-label', label);
    pause.title = label;
    lastTime = null;
    requestDraw();
  });
  for (const button of filters) {
    button.addEventListener('click', () => {
      if (filter === button.dataset.repoFilter) return;
      filter = button.dataset.repoFilter;
      // Save the orbit's local position before hiding any cards changes its scroll range.
      if (filter !== 'all') updateMode();
      for (const item of filters) {
        item.classList.toggle('is-active', item === button);
        item.setAttribute('aria-pressed', String(item === button));
      }
      for (const card of cards) card.hidden = filter !== 'all' && card.dataset.repoCategory !== filter;
      if (filter === 'all') updateMode();
    });
  }

  // Keep a pressed link under the pointer until native activation completes.
  grid.addEventListener('pointerdown', event => {
    tabbing = false;
    if (enabled && event.target.closest('a.repo-card')) pressed = event.pointerId;
  }, true);
  function release(event) {
    if (pressed === null || (event.pointerId !== undefined && event.pointerId !== pressed)) return;
    pressed = null;
    lastTime = null;
    requestDraw();
  }
  document.addEventListener('pointerup', release, true);
  document.addEventListener('pointercancel', release, true);
  window.addEventListener('blur', release);
  document.addEventListener('keydown', event => { if (event.key === 'Tab') tabbing = true; }, true);
  grid.addEventListener('focusin', event => {
    if (enabled && tabbing && event.target.matches('a.repo-card') && progress < 1) {
      viewport.scrollTop = Math.max(travel, viewport.scrollTop);
      progress = 1;
      flatGrid();
      requestDraw();
    }
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      lastTime = null;
      if (inView) requestDraw();
    }).observe(viewport);
  }
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(invalidate);
    for (const element of [viewport, grid, title]) observer.observe(element);
  }
  window.addEventListener('resize', invalidate, {passive: true});
  window.addEventListener('pageshow', invalidate);
  document.fonts?.ready.then(invalidate);
  if (reduced.addEventListener) reduced.addEventListener('change', updateMode);
  else reduced.addListener(updateMode);
  document.addEventListener('visibilitychange', () => {
    pressed = null;
    lastTime = null;
    if (document.hidden) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    } else invalidate();
  });
  updateMode();
})();
