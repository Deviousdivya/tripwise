import { CITIES, POPULAR_ROUTES, routeSlug, placeOf } from '../src/data/routes.js';
import { planJourney } from '../src/lib/planner.js';
import { rankOptions } from '../src/lib/ranking.js';
import { haversineKm } from '../src/utils/geo.js';
import { createTrainIndex, searchTrains } from '../src/lib/trains-search.js';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { formatCo2, formatDistance, formatDuration, formatMoney } from '../src/utils/format.js';

import { SITE_URL, header, footer } from '../src/layout.mjs';
export { SITE_URL };
const ROAD_FACTOR = 1.25;

let trainIndex;
function trainsBetween(a, b) {
  trainIndex ??= createTrainIndex(JSON.parse(gunzipSync(readFileSync(new URL('../data/trains.json.gz', import.meta.url))).toString('utf8')));
  return searchTrains(trainIndex, a, b);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Typical (wait-free) journey figures for a city pair, from the same model the app uses. */
export function summariseRoute(aKey, bKey) {
  const a = placeOf(aKey);
  const b = placeOf(bKey);
  const straightKm = haversineKm(a, b);
  const roadKm = straightKm * ROAD_FACTOR;
  const when = new Date(2026, 0, 5, 8, 0); // a Monday morning; only used to build departures
  const { options } = planJourney({ from: a, to: b, straightKm, roadKm, pax: 1, when, trains: trainsBetween(a, b) });
  const ranked = rankOptions(options, 'balanced').map((o) => ({
    id: o.mode.id,
    label: o.mode.label,
    minutes: Math.round(o.mode.schedule.type === 'real' ? o.leg.totalMin - o.leg.waitMin : o.moveMin + (o.mode.overheadMin ?? 0)),
    ride: Math.round(o.leg.rideMin ?? o.moveMin),
    low: Math.round(o.costLow),
    high: Math.round(o.costHigh),
    co2: o.co2Person,
    tags: o.tags,
  }));
  return { a, b, straightKm, roadKm, options: ranked };
}

const appLink = (a, b) =>
  `/plan/?${new URLSearchParams({
    f: `${a.lat},${a.lon},${a.label}`,
    t: `${b.lat},${b.lon},${b.label}`,
    n: '1',
    a: 'depart',
  })}`;

export function renderRoutePage(aKey, bKey, { css, js = '' } = {}) {
  const A = CITIES[aKey];
  const B = CITIES[bKey];
  const s = summariseRoute(aKey, bKey);
  const slug = routeSlug(aKey, bKey);
  const url = `${SITE_URL}/routes/${slug}/`;
  const cheapest = [...s.options].sort((x, y) => x.low - y.low)[0];
  const fastest = [...s.options].sort((x, y) => x.minutes - y.minutes)[0];
  const best = s.options.find((o) => o.tags.includes('Best pick')) ?? s.options[0];
  const LABEL = { rrts: 'RRTS', metro: 'Metro', train: 'Train', bus: 'Bus', flight: 'Flight', cab: 'Cab' };
  const present = ['rrts', 'metro', 'train', 'bus', 'flight', 'cab'].filter((id) => s.options.some((o) => o.id === id)).map((id) => LABEL[id]);
  const title = `${A.name} to ${B.name}: ${present.slice(0, -1).join(', ')} & ${present.at(-1)} – Time and Fare | Marganaut`;
  const description = `Compare ways to travel from ${A.name} to ${B.name} (about ${Math.round(s.roadKm)} km by road). Cheapest: ${cheapest.label} from ${formatMoney(cheapest.low)}; fastest: ${fastest.label} in about ${formatDuration(fastest.minutes)}.`;

  const faqs = [
    [
      `How far is ${A.name} from ${B.name}?`,
      `${A.name} to ${B.name} is roughly ${Math.round(s.roadKm)} km by road and about ${Math.round(s.straightKm)} km in a straight line.`,
    ],
    [
      `What is the cheapest way to travel from ${A.name} to ${B.name}?`,
      `${cheapest.label} is typically the cheapest, from about ${formatMoney(cheapest.low)} per person. Fares vary by operator and how early you book.`,
    ],
    [
      `What is the fastest way to get from ${A.name} to ${B.name}?`,
      `${fastest.label} is usually fastest at around ${formatDuration(fastest.minutes)} door to door, including waiting and boarding.`,
    ],
  ];

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Marganaut', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Popular routes', item: `${SITE_URL}/#routes` },
          { '@type': 'ListItem', position: 3, name: `${A.name} to ${B.name}`, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ],
  };

  const related = POPULAR_ROUTES.filter(([x, y]) => (x !== aKey || y !== bKey) && (x === aKey || y === bKey || x === bKey || y === aKey))
    .slice(0, 6)
    .map(([x, y]) => `<li><a href="/routes/${routeSlug(x, y)}/">${esc(CITIES[x].name)} to ${esc(CITIES[y].name)}</a></li>`)
    .join('');

  const rows = s.options
    .map(
      (o) => `<tr><th scope="row" style="color:inherit;text-transform:none;letter-spacing:0;font-size:inherit">${esc(o.label)}</th><td>${formatDuration(o.ride)}</td><td>${formatDuration(o.minutes)}</td><td>${
        o.high === 0 ? 'Free' : `${formatMoney(o.low)} – ${formatMoney(o.high)}`
      }</td><td>${formatCo2(o.co2)}</td></tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${url}" />
<meta name="theme-color" content="#ffffff" />
<meta property="og:type" content="article" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:site_name" content="Marganaut" />
<meta property="og:image" content="${SITE_URL}/og.png" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${SITE_URL}/og.png" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<link rel="apple-touch-icon" href="/icon-180.png" />
<link rel="manifest" href="/site.webmanifest" />
${css ? `<link rel="stylesheet" href="${css}" />` : ''}
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="backdrop">
${header('routes')}
<section class="page-hero"><div class="container narrow">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Marganaut</a> › <a href="/routes/">Popular routes</a> › ${esc(A.name)} to ${esc(B.name)}</nav>
<h1>${esc(A.name)} to ${esc(B.name)}: the best ways to travel</h1>
<p class="lead">About ${Math.round(s.roadKm)} km by road. ${esc(best.label)} is our best all-round pick, ${esc(cheapest.label)} is usually the cheapest and ${esc(fastest.label)} is usually the fastest.</p>
<p style="margin-top:22px"><a class="btn btn-primary" href="${esc(appLink(placeOf(aKey), placeOf(bKey)))}">Plan this trip for your date</a></p>
</div></section>
</div>
<main id="main" class="page-body page"><div class="container narrow">
<div class="facts">
<div class="fact"><b>${formatDistance(s.roadKm)}</b><span>Approx. road distance</span></div>
<div class="fact"><b>${formatMoney(cheapest.low)}+</b><span>Cheapest: ${esc(cheapest.label)}</span></div>
<div class="fact"><b>${formatDuration(fastest.minutes)}</b><span>Fastest: ${esc(fastest.label)}</span></div>
</div>
<h2 class="sec">Compare ${esc(A.name)} to ${esc(B.name)} options</h2>
<div class="tbl"><table><thead><tr><th scope="col">Mode</th><th scope="col">Time on the vehicle</th><th scope="col">Door to door</th><th scope="col">Fare per person</th><th scope="col">CO₂</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Train times come from the Indian Railways timetable (open data) and airlines from open route data; fares are estimates, not live prices. Use the planner for your date and confirm with the operator before booking. <a class="link" href="/sources/">How we source data</a>.</p>
<h2 class="sec">Frequently asked questions</h2>
<div class="prose">${faqs.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}</div>
${related ? `<h2 class="sec">Related routes</h2><ul class="related">${related}</ul>` : ''}
</div></main>
${footer()}
</body>
</html>
`;
}

const LASTMOD = new Date().toISOString().slice(0, 10);

export function renderSitemap(routes) {
  const urls = [`${SITE_URL}/`, `${SITE_URL}/plan/`, `${SITE_URL}/routes/`, `${SITE_URL}/sources/`, `${SITE_URL}/privacy/`, ...routes.map(([a, b]) => `${SITE_URL}/routes/${routeSlug(a, b)}/`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u}</loc><lastmod>${LASTMOD}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`;
}
