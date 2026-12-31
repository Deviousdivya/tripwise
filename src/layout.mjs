/** Shared site chrome, used by the Vite HTML transform and by the static route-page generator. */
export const SITE_URL = process.env.SITE_URL || 'https://tripwise-sigma-ruby.vercel.app';

const SPROUT = `<svg class="logo-mark" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21v-8"/><path d="M12 13c0-4 2.5-6.5 7-6.5 0 4.2-2.6 6.5-7 6.5Z"/><path d="M12 15.5C12 12 9.8 10 5 10c0 3.6 2.4 5.5 7 5.5Z"/></svg>`;

const NAV = [
  ['home', '/', 'Home'],
  ['plan', '/plan/', 'Plan a trip'],
  ['routes', '/routes/', 'Routes'],
  ['sources', '/sources/', 'Sources'],
];

export function header(active = '') {
  return `<header class="site-header">
  <a class="logo" href="/" aria-label="TripWise home">${SPROUT}<span>TripWise</span></a>
  <nav class="pill-nav" aria-label="Primary">${NAV.map(
    ([id, href, label]) => `<a href="${href}"${id === active ? ' class="active" aria-current="page"' : ''}>${label}</a>`,
  ).join('')}</nav>
  <a class="outline-pill" href="/plan/">Plan a trip</a>
</header>`;
}

export function footer() {
  return `<footer class="site-footer">
  <div class="foot-in">
    <div>
      <a class="logo" href="/">${SPROUT}<span>TripWise</span></a>
      <p>Every real way to get from A to B — cab, bus, metro, RRTS, train and flight — compared in one place.</p>
    </div>
    <nav class="foot-links" aria-label="Footer">
      <a href="/plan/">Plan a trip</a><a href="/routes/">Popular routes</a><a href="/sources/">Data sources</a><a href="/privacy/">Privacy</a>
    </nav>
    <p class="fine">Timetables come from open datasets; fares marked <em>Estimated</em> are not live prices. Always confirm with the operator before booking. Maps © OpenFreeMap, OpenMapTiles, Esri, OpenStreetMap contributors. Places © GeoNames. © 2026 TripWise.</p>
  </div>
</footer>`;
}

export function searchForm() {
  return `<form id="trip-form" class="search" autocomplete="off" novalidate aria-label="Search your journey">
  <div class="s-field s-from">
    <label for="from">From</label>
    <div class="inp"><span data-icon="pin"></span><input id="from" type="text" placeholder="City, address or landmark" role="combobox" aria-expanded="false" aria-controls="from-list" required /><button type="button" class="clear-x" data-clear="from" aria-label="Clear starting point" hidden>×</button></div>
    <ul id="from-list" class="suggest" role="listbox" hidden></ul>
  </div>
  <button type="button" id="swap" class="swap" aria-label="Swap origin and destination" title="Swap"><span data-icon="swap"></span></button>
  <div class="s-field s-to">
    <label for="to">To</label>
    <div class="inp"><span data-icon="navigate"></span><input id="to" type="text" placeholder="City, address or landmark" role="combobox" aria-expanded="false" aria-controls="to-list" required /><button type="button" class="clear-x" data-clear="to" aria-label="Clear destination" hidden>×</button></div>
    <ul id="to-list" class="suggest" role="listbox" hidden></ul>
  </div>
  <div class="s-field s-date">
    <div class="lbl-row"><label for="date">Date</label><span class="qd" role="group" aria-label="Quick dates"><button type="button" data-qd="0">Today</button><button type="button" data-qd="1">Tomorrow</button></span></div>
    <div class="inp"><span data-icon="calendar"></span><input id="date" type="date" required /></div>
  </div>
  <div class="s-field s-time">
    <div class="lbl-row"><label for="time">Leave at</label><span class="qd"><button type="button" data-now>Now</button></span></div>
    <div class="inp"><span data-icon="clock"></span><input id="time" type="time" required /></div>
  </div>
  <div class="s-field s-pax">
    <label id="pax-label">Travellers</label>
    <div class="stepper" role="group" aria-labelledby="pax-label">
      <button type="button" id="pax-minus" aria-label="Fewer travellers"><span data-icon="minus" data-size="16"></span></button>
      <output id="pax-out" aria-live="polite">1</output>
      <button type="button" id="pax-plus" aria-label="More travellers"><span data-icon="plus" data-size="16"></span></button>
    </div>
    <input id="pax" type="hidden" value="1" />
  </div>
  <button type="submit" id="go" class="btn btn-primary"><span data-icon="search"></span><span>Search</span></button>
</form>`;
}

/** Replace `<!--@header page-->` and `<!--@footer-->` placeholders in an HTML document. */
export function applyLayout(html) {
  return html
    .replace(/<!--@header\s*([a-z]*)\s*-->/g, (_, page) => header(page))
    .replace(/<!--@search-->/g, searchForm())
    .replace(/<!--@footer-->/g, footer());
}
