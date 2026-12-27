// ================== BARRA INFERIOR: TAMAÑO SEGÚN EL SCROLL ==================
// Al bajar por una sección la barra se encoge; al subir (o al llegar arriba, o al
// cambiar de sección) recupera su tamaño. El aspecto está en app_2.css (.is-compact).

(function (root) {
  'use strict';

  const STEP = 8;   // px seguidos en un mismo sentido antes de reaccionar

  // Devuelve 'compact', 'full' o null (sin cambio). `s` guarda la referencia de cada zona de scroll.
  function kxNavScrollStep(s, top, max) {
    const y = Math.max(0, Math.min(top, max));   // el rebote de iOS no cuenta
    if (s.y === undefined) s.y = s.ref = 0;
    const down = y > s.y;
    if (y === s.y) return null;
    if (s.down !== down) { s.down = down; s.ref = s.y; }
    s.y = y;
    if (y <= STEP) return 'full';
    if (Math.abs(y - s.ref) < STEP) return null;
    return down ? 'compact' : 'full';
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { kxNavScrollStep };
    return;
  }

  const states = new WeakMap();

  function setCompact(on) {
    const nav = document.querySelector('.bottom-nav');
    if (nav) nav.classList.toggle('is-compact', on);
  }

  // En captura: cada sección tiene su propia zona de scroll y el evento no burbujea
  document.addEventListener('scroll', (e) => {
    const isPage = e.target === document;
    const el = isPage ? document.scrollingElement : e.target;
    if (!el || !(el instanceof Element)) return;
    // Solo las secciones (o el contenedor que las lleva): ni hojas, ni modales, ni el mapa
    if (!isPage && !el.closest('.view.active') && !el.querySelector('.view.active')) return;
    if (document.body.classList.contains('map-active')) return;
    // Listas pequeñas dentro de una sección no mueven la barra
    if (el.clientHeight < root.innerHeight * 0.5) return;
    let s = states.get(el);
    if (!s) states.set(el, s = {});
    const r = kxNavScrollStep(s, el.scrollTop, el.scrollHeight - el.clientHeight);
    if (r) setCompact(r === 'compact');
  }, { capture: true, passive: true });

  document.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('.bottom-nav .nav-item')) setCompact(false);
  }, true);
})(typeof window !== 'undefined' ? window : globalThis);
