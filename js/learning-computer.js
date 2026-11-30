(() => {
  'use strict';

  const computer = document.getElementById('learning-computer');
  if (!computer) return;
  const menu = computer.querySelector('.learning-keys');
  const display = computer.querySelector('.crt-scroll');
  const beam = computer.querySelector('.crt-retrace');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const keys = Array.from(menu.children, native => ({
    native,
    host: native,
    control: native,
    component: null,
    panel: document.getElementById(native.getAttribute('aria-controls'))
  }));
  let active = 0;
  let retrace;

  function select(index, animate = true) {
    const changed = active !== index;
    active = index;
    keys.forEach(({host, control, panel}, i) => {
      const selected = i === active;
      host.classList.toggle('is-current', selected);
      control.setAttribute('aria-selected', String(selected));
      control.tabIndex = selected ? 0 : -1;
      panel.hidden = !selected;
    });
    if (changed) display.scrollTop = 0;
    if (changed && animate && !reduced.matches && beam.animate) {
      retrace?.cancel();
      retrace = beam.animate([
        { transform: 'translateY(-100%)', opacity: 0 },
        { transform: 'translateY(30%)', opacity: .7, offset: .2 },
        { transform: 'translateY(540%)', opacity: 0 }
      ], { duration: 240, easing: 'ease-out' });
    }
  }

  function prepareKeys() {
    const focused = keys.find(key => document.activeElement === key.host);
    const useSakuga = !reduced.matches && window.customElements?.get('sakuga-button');
    for (const key of keys) {
      if (useSakuga && !key.component) {
        const component = document.createElement('sakuga-button');
        component.className = 'learning-key';
        component.dataset.topic = key.native.dataset.topic;
        component.setAttribute('variant', 'primary');
        for (const node of key.native.childNodes) component.append(node.cloneNode(true));
        key.component = component;
      }
      let host = useSakuga ? key.component : key.native;
      if (host !== key.host) key.host.replaceWith(host);
      // Put tab semantics on the actual focusable button inside the genuine Sakuga control.
      let control = host === key.native ? host : host.shadowRoot?.querySelector('button[part="button"]');
      if (!control) {
        host.replaceWith(key.native);
        host = control = key.native;
      }
      key.host = host;
      key.control = control;
      control.setAttribute('role', 'tab');
      control.setAttribute('aria-controls', key.panel.id);
      if (host !== key.native && 'ariaControlsElements' in control) {
        control.ariaControlsElements = [key.panel];
      }
    }
    select(active, false);
    menu.hidden = false;
    if (reduced.matches) retrace?.cancel();
    focused?.control.focus({preventScroll: true});
  }

  menu.addEventListener('click', event => {
    const host = event.target.closest('[data-topic]');
    const index = keys.findIndex(key => key.host === host);
    if (index >= 0) select(index);
  });
  menu.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const count = keys.length;
    let index;
    switch (event.key) {
      case 'ArrowRight': index = (active + 1) % count; break;
      case 'ArrowLeft': index = (active + count - 1) % count; break;
      case 'Home': index = 0; break;
      case 'End': index = count - 1; break;
      default: return;
    }
    event.preventDefault();
    select(index);
    keys[index].control.focus({preventScroll: true});
  });

  prepareKeys();
  if (reduced.addEventListener) reduced.addEventListener('change', prepareKeys);
  else reduced.addListener(prepareKeys);
})();
