/* The genuine Sakuga button handles its own impact. Keep native links and controls interactive. */
(() => {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fx = window.SakugaFX;
  const springButtons = new Set();
  const fxLayer = document.createElement('div');
  fxLayer.className = 'fx-particle-stage';
  fxLayer.setAttribute('aria-hidden', 'true');
  document.body.append(fxLayer);

  // Keep the gallery and archive filter nodes (and their existing listeners) in place.
  // These are the same spring, velocity and three ink wedges as Sakuga Button's secondary variant.
  if (fx) {
    for (const button of document.querySelectorAll('button[data-gallery-filter], button[data-repo-filter]')) {
      springButtons.add(button);
      const squash = fx.squashy(button, {low: .72, wide: .3});
      let frame = 0;
      let previousTime = 0;
      function draw(now) {
        frame = 0;
        if (reduced.matches) {
          squash.s.x = squash.s.to = 1;
          squash.s.v = 0;
          button.style.removeProperty('transform');
          previousTime = 0;
          return;
        }
        squash.step(previousTime ? Math.min(.05, (now - previousTime) / 1000) : 1 / 60);
        previousTime = now;
        if (Math.abs(squash.s.x - squash.s.to) > .0008 || Math.abs(squash.s.v) > .008) queueFrame();
        else previousTime = 0;
      }
      function queueFrame() { if (!frame) frame = window.requestAnimationFrame(draw); }
      for (const type of ['pointerdown', 'pointerup', 'pointerleave', 'pointercancel', 'blur']) {
        button.addEventListener(type, queueFrame);
      }
      button.addEventListener('click', () => {
        if (reduced.matches || button.disabled) return;
        squash.s.x = Math.min(squash.s.x, .8);
        squash.s.v += 4;
        const point = fx.at(button, 1, 0);
        fx.ticks(point.x - 8, point.y - 4, {dir: -1.05, n: 3, r: 5, len: 17, fan: .36, life: .5});
        queueFrame();
      });
      reduced.addEventListener?.('change', queueFrame);
    }
  }

  const punchTimers = new WeakMap();
  function trigger(control, x, y) {
    // These two links already move in 3D or between thumbnails. Punch their label so their hit area stays aligned.
    const target = control.matches('.repo-card') ? control.querySelector('.repo-link-label') :
      control.matches('.preview-card') ? control.querySelector('.preview-title') : control;
    if (target) {
      clearTimeout(punchTimers.get(target));
      target.classList.remove('fx-punch');
      void target.offsetWidth;
      target.classList.add('fx-punch');
      punchTimers.set(target, window.setTimeout(() => target.classList.remove('fx-punch'), 510));
    }
    const ring = document.createElement('i');
    ring.className = 'fx-ring';
    ring.style.setProperty('--fx-x', x + 'px');
    ring.style.setProperty('--fx-y', y + 'px');
    fxLayer.append(ring);
    ring.addEventListener('animationend', () => ring.remove(), {once:true});
    for (let j = 0; j < 11; j++) {
      const angle = j * Math.PI * 2 / 11 + .13;
      const radius = 29 + (j % 3) * 11;
      const part = document.createElement('i');
      part.className = 'fx-ink';
      const set = (name, value) => part.style.setProperty(name, value);
      set('--fx-x', x + 'px'); set('--fx-y', y + 'px');
      set('--fx-w', (3 + j % 3) + 'px'); set('--fx-h', (11 + (j % 4) * 3) + 'px');
      set('--fx-dx', Math.cos(angle) * radius + 'px'); set('--fx-dy', Math.sin(angle) * radius + 'px');
      set('--fx-rotation', Math.round(angle * 180 / Math.PI + 40) + 'deg');
      set('--fx-color', j % 4 === 0 ? '#ff5fa8' : j % 2 === 0 ? '#6a5cea' : '#1d1a4a');
      set('--fx-bg', j % 3 === 0 ? '#e5dcff' : 'white');
      set('--fx-delay', (j % 3) * 16 + 'ms');
      fxLayer.append(part);
      part.addEventListener('animationend', () => part.remove(), {once:true});
    }
  }

  document.addEventListener('click', event => {
    const control = event.target.closest?.('a, button, sakuga-button');
    if (!control || reduced.matches || control.closest('#page-loader') ||
        control.matches('[disabled], [aria-disabled="true"]') || springButtons.has(control)) return;
    if (control.localName === 'sakuga-button' && window.customElements?.get('sakuga-button')) return;
    const bounds = control.getBoundingClientRect();
    const x = event.detail ? event.clientX : bounds.left + bounds.width / 2;
    const y = event.detail ? event.clientY : bounds.top + bounds.height / 2;
    trigger(control, x, y);
  }, true);
  reduced.addEventListener?.('change', () => { if (reduced.matches) fxLayer.replaceChildren(); });
})();
