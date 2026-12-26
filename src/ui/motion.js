/**
 * Small, dependency-free motion helpers shared by every page:
 * header state on scroll, reveal-on-scroll for sections, animated number count-up, and a press ripple.
 */
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initHeaderScroll() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  const update = () => header.classList.toggle('scrolled', scrollY > 8);
  update();
  addEventListener('scroll', update, { passive: true });
}

/** Fade sections in as they enter the viewport. Elements opt in with [data-reveal]. */
export function initReveal(root = document) {
  const els = [...root.querySelectorAll('[data-reveal]:not(.in)')];
  if (!els.length) return;
  if (reduce() || !('IntersectionObserver' in window)) return els.forEach((el) => el.classList.add('in'));
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  els.forEach((el, i) => {
    el.style.setProperty('--d', `${(i % 4) * 70}ms`);
    io.observe(el);
  });
}

/** Count a "₹1,240" style figure up from zero. Ranges ("₹180 – ₹240") are animated number by number. */
export function countUp(el, ms = 650) {
  if (reduce()) return;
  const text = el.textContent;
  const nums = [...text.matchAll(/\d[\d,]*/g)];
  if (!nums.length) return;
  const targets = nums.map((m) => Number(m[0].replace(/,/g, '')));
  const start = performance.now();
  const fmt = new Intl.NumberFormat('en-IN');
  const step = (now) => {
    const t = Math.min(1, (now - start) / ms);
    const ease = 1 - (1 - t) ** 3;
    let i = 0;
    el.textContent = text.replace(/\d[\d,]*/g, () => fmt.format(Math.round(targets[i++] * ease)));
    if (t < 1) requestAnimationFrame(step);
    else el.textContent = text;
  };
  requestAnimationFrame(step);
}

/** Soft ripple from the pointer on any .btn or .ghost press. */
export function initRipple() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn, .ghost, .book');
    if (!b || reduce()) return;
    const r = b.getBoundingClientRect();
    const dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.left = `${e.clientX - r.left}px`;
    dot.style.top = `${e.clientY - r.top}px`;
    b.append(dot);
    dot.addEventListener('animationend', () => dot.remove());
  });
}

const AUTO = '.feat, .source, .fact, .route-grid li, .section-title, .section-lead, .tbl, .callout, .source-panel, .trip-summary';

export function initMotion() {
  document.querySelectorAll(AUTO).forEach((el) => el.setAttribute('data-reveal', ''));
  initHeaderScroll();
  initReveal();
  initRipple();
}
