/** Behaviour for the landing page: typed routes, pointer parallax, spotlight, magnetic buttons, scroll progress. */
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const ROUTES = ['Meerut → Muradnagar', 'Delhi → Goa', 'Mumbai → Pune', 'Delhi → Dehradun', 'Bengaluru → Chennai', 'Lucknow → Varanasi'];

/** Types each route out, holds it, deletes it, then moves on. */
export function initTyped(el = document.getElementById('typed')) {
  if (!el) return;
  if (reduce()) return;
  let r = 0;
  let i = 0;
  let deleting = false;
  const tick = () => {
    const word = ROUTES[r];
    i += deleting ? -1 : 1;
    el.textContent = word.slice(0, i);
    let wait = deleting ? 35 : 75;
    if (!deleting && i === word.length) {
      deleting = true;
      wait = 1700;
    } else if (deleting && i === 0) {
      deleting = false;
      r = (r + 1) % ROUTES.length;
      wait = 350;
    }
    setTimeout(tick, wait);
  };
  setTimeout(tick, 2200);
}

/** Orbs drift a little against the pointer, giving the hero depth. */
export function initParallax(root = document.querySelector('.hero2')) {
  if (!root || reduce() || matchMedia('(pointer: coarse)').matches) return;
  let raf = 0;
  addEventListener('pointermove', (e) => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      root.style.setProperty('--mx', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
      root.style.setProperty('--my', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
    });
  });
}

/** Cards with .spot get a soft light that follows the pointer. */
export function initSpotlight() {
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.('.spot');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--x', `${e.clientX - r.left}px`);
    el.style.setProperty('--y', `${e.clientY - r.top}px`);
  });
}

/** Buttons with .magnetic lean toward the pointer. */
export function initMagnetic() {
  if (reduce() || matchMedia('(pointer: coarse)').matches) return;
  document.querySelectorAll('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

/** Thin progress bar along the top edge showing how far down the page you are. */
export function initScrollProgress() {
  const bar = document.querySelector('.scroll-progress');
  if (!bar) return;
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
  };
  update();
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
}
