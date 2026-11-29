(() => {
  'use strict';
  const gallery = document.querySelector('.creations-gallery');
  if (!gallery || !Element.prototype.animate) return;

  const stage = gallery.querySelector('.gallery-stage');
  const projects = Array.from(stage.querySelectorAll('.gallery-story'));
  if (!projects.length) return;

  const toolbar = gallery.querySelector('.gallery-toolbar');
  const filters = toolbar.querySelector('.gallery-filters');
  const controls = toolbar.querySelector('.gallery-controls');
  const play = controls.querySelector('.play-control');
  const rail = stage.querySelector('.gallery-previews');
  const timer = stage.querySelector('.gallery-timer');
  const status = gallery.querySelector('.gallery-status');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const dwell = 4200;
  const openTime = 640;
  const easing = 'cubic-bezier(.4,.04,.2,1)';
  let group = projects;
  let current = projects[0];
  let paused = motion.matches;
  let reading = false;
  let inView = !('IntersectionObserver' in window);
  let clock = null;
  let flight = null;
  let effects = [];

  // The screenshot in the HTML is the sole asset for all three uses: cover, thumbnail and opening animation.
  const cards = new Map(projects.map(project => {
    const media = project.querySelector('.scene-media');
    const image = media.querySelector('img');
    media.style.setProperty('--project-image', 'url("' + image.getAttribute('src') + '")');

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'preview-card';
    const name = project.getAttribute('aria-label');
    card.setAttribute('aria-label', 'Show ' + name);
    const preview = document.createElement('span');
    preview.className = 'preview-image';
    preview.style.setProperty('--project-image', media.style.getPropertyValue('--project-image'));
    const thumbnail = image.cloneNode(false);
    thumbnail.alt = '';
    preview.append(thumbnail);
    const title = document.createElement('span');
    title.className = 'preview-title';
    title.textContent = name;
    card.append(preview, title);
    card.addEventListener('click', () => choose(project));
    return [project, card];
  }));

  function relative(step) {
    return group[(group.indexOf(current) + step + group.length) % group.length];
  }

  function stopClock() {
    if (!clock) return;
    clock.onfinish = null;
    clock.cancel();
    clock = null;
  }

  function syncClock() {
    play.classList.toggle('is-paused', paused);
    play.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
    play.title = play.getAttribute('aria-label');
    if (!clock) return;
    if (inView && !document.hidden && !paused && !reading) clock.play();
    else clock.pause();
  }

  function restartClock() {
    stopClock();
    if (group.length > 1 && !motion.matches) {
      clock = timer.firstElementChild.animate([{transform:'scaleX(0)'}, {transform:'scaleX(1)'}],
        {duration: dwell, fill: 'both'});
      clock.onfinish = () => show(relative(1));
    }
    syncClock();
  }

  function endOpening() {
    if (flight) {
      flight.animation.onfinish = null;
      flight.animation.cancel();
      flight.surface.remove();
      flight = null;
    }
    for (const effect of effects) effect.cancel();
    effects = [];
    stage.querySelector('.is-backdrop')?.classList.remove('is-backdrop');
    gallery.classList.remove('is-opening');
  }

  function updateControls() {
    const single = group.length === 1;
    gallery.classList.toggle('is-single', single);
    rail.hidden = single;
    play.hidden = single || motion.matches;
    timer.hidden = single || motion.matches;
    for (const button of controls.querySelectorAll('[data-step]')) button.hidden = single;
    const count = controls.querySelector('.gallery-count');
    count.querySelector('b').textContent = String(group.indexOf(current) + 1).padStart(2, '0');
    count.querySelector('span').textContent = String(group.length).padStart(2, '0');
  }

  function arrangePreviews(before, animate) {
    const index = group.indexOf(current);
    const next = group.slice(index + 1).concat(group.slice(0, index));
    for (const [project, card] of cards) card.hidden = !next.includes(project);
    for (const project of next) rail.append(cards.get(project));
    if (!animate) return;
    for (const project of next) {
      const card = cards.get(project);
      const after = card.getBoundingClientRect();
      const earlier = before.get(project);
      const x = earlier ? earlier.left - after.left : 10;
      const y = earlier ? earlier.top - after.top : 18;
      effects.push(card.animate([
        {transform: 'translate(' + x + 'px,' + y + 'px)', opacity: earlier ? 1 : 0},
        {transform: 'translate(0,0)', opacity: 1}
      ], {duration: openTime, easing}));
    }
  }

  function show(project, {instant = false, announce = false} = {}) {
    if (!group.includes(project)) return;
    const before = new Map();
    for (const [item, card] of cards) {
      if (card.isConnected && !card.hidden) before.set(item, card.getBoundingClientRect());
    }
    const origin = cards.get(project).querySelector('.preview-image').getBoundingClientRect();
    const previous = current;
    const focusedPreview = rail.contains(document.activeElement);
    const animate = previous !== project && before.has(project) && origin.width > 0 && !instant && !motion.matches;

    stopClock();
    endOpening();
    current = project;
    for (const item of projects) {
      const active = item === current;
      item.classList.toggle('is-current', active);
      item.setAttribute('aria-hidden', String(!active));
      item.inert = !active;
    }
    updateControls();
    arrangePreviews(before, animate);
    if (focusedPreview) {
      const target = group.length > 1 ? controls.querySelector('[data-step="1"]') : filters.querySelector('[aria-pressed="true"]');
      target.focus({preventScroll:true});
    }
    if (announce) status.textContent = project.getAttribute('aria-label') + ', ' + (group.indexOf(project) + 1) + ' of ' + group.length;
    if (!animate) { restartClock(); return; }

    previous.classList.add('is-backdrop');
    gallery.classList.add('is-opening');
    const media = project.querySelector('.scene-media');
    const dest = media.getBoundingClientRect();
    const frame = stage.getBoundingClientRect();
    const left = frame.left + stage.clientLeft;
    const top = frame.top + stage.clientTop;
    const surface = media.cloneNode(true);
    surface.className = 'gallery-opening';
    surface.setAttribute('aria-hidden', 'true');
    surface.querySelector('img').alt = '';
    stage.append(surface);
    const box = (rect, radius) => ({
      left: rect.left - left + 'px', top: rect.top - top + 'px',
      width: rect.width + 'px', height: rect.height + 'px', borderRadius: radius
    });
    const animation = surface.animate([box(origin, '10px'), box(dest, '0px')],
      {duration: openTime, easing, fill: 'both'});
    flight = {animation, surface};
    effects.push(project.querySelector('.story-details').animate(
      [{opacity:.25, transform:'translateY(6px)'}, {opacity:1, transform:'translateY(0)'}],
      {duration: 300, easing: 'ease-out'}
    ));
    animation.onfinish = () => { endOpening(); restartClock(); };
  }

  function choose(project) {
    paused = true;
    show(project, {announce:true});
  }

  for (const button of filters.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      const category = button.dataset.galleryFilter;
      group = projects.filter(project => category === 'all' || project.dataset.category === category);
      for (const filter of filters.querySelectorAll('button')) {
        filter.setAttribute('aria-pressed', String(filter === button));
        filter.classList.toggle('is-active', filter === button);
      }
      paused = true;
      show(group.includes(current) ? current : group[0], {instant:true, announce:true});
    });
  }
  for (const button of controls.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => choose(relative(Number(button.dataset.step))));
  }
  play.addEventListener('click', () => { paused = !paused; reading = false; syncClock(); });
  gallery.addEventListener('focusin', event => {
    if (event.target !== play) { paused = true; syncClock(); }
  });
  gallery.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      choose(relative(event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  gallery.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse') return;
    reading = Boolean(event.target.closest('.gallery-previews, .story-details, .gallery-filters'));
    syncClock();
  });
  gallery.addEventListener('pointerleave', () => { reading = false; syncClock(); });

  let touch;
  stage.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.pointerType !== 'mouse' && event.target.closest('.scene-media')) {
      touch = {id:event.pointerId, x:event.clientX, y:event.clientY};
    }
  });
  stage.addEventListener('pointerup', event => {
    if (!touch || touch.id !== event.pointerId) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4 && group.length > 1) choose(relative(dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', () => { touch = null; });

  gallery.classList.add('has-carousel');
  stage.setAttribute('role', 'group');
  stage.setAttribute('aria-roledescription', 'carousel');
  stage.setAttribute('aria-labelledby', 'projects-heading');
  toolbar.hidden = false;
  controls.hidden = false;
  show(current, {instant:true});
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .2;
      syncClock();
    }, {threshold:[0,.2]}).observe(stage);
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => {
    if (flight) { endOpening(); restartClock(); }
  }).observe(stage);
  document.addEventListener('visibilitychange', syncClock);
  motion.addEventListener('change', () => { paused = motion.matches; show(current, {instant:true}); });
})();
