import '../styles/index.css';
import { encodeTrip } from '../lib/share.js';
import { hydrateIcons, initSearchForm } from '../ui/search-form.js';
import { renderShowcase } from '../ui/home-cards.js';
import { $ } from '../utils/dom.js';
import { initMotion } from '../ui/motion.js';
import { fillHeroCards, wireQuickTrip } from '../ui/hero-live.js';
import { initMagnetic, initParallax, initStats, initScrollProgress, initSpotlight, initTyped } from '../ui/landing.js';

hydrateIcons();
initMotion();
initTyped();
initParallax();
initSpotlight();
initMagnetic();
initScrollProgress();
initStats();
fillHeroCards();
wireQuickTrip();

const statusEl = $('#status');
const setStatus = (msg, isError = false) => {
  statusEl.textContent = msg;
  statusEl.classList.toggle('error', isError);
};

// Searching from the home page opens the planner with the trip in the URL.
initSearchForm({
  setStatus,
  onSubmit: (input) => {
    const trip = { ...input, anchor: 'depart', priority: 'balanced', budget: 0 };
    setStatus('Opening your trip plan…');
    location.href = `/plan/?${encodeTrip(trip)}`;
  },
});

renderShowcase().catch(() => {});
