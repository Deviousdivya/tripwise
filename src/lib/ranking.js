export const PRIORITIES = {
  balanced: { label: 'Balanced', weights: { cost: 0.4, time: 0.4, co2: 0.1, comfort: 0.1 } },
  cheapest: { label: 'Cheapest', weights: { cost: 1 } },
  fastest: { label: 'Fastest', weights: { time: 1 } },
  greenest: { label: 'Greenest', weights: { co2: 0.7, cost: 0.15, time: 0.15 } },
  comfort: { label: 'Most comfortable', weights: { comfort: 0.55, time: 0.25, cost: 0.2 } },
};

const metrics = {
  cost: (o) => o.costPerPerson,
  time: (o) => o.leg.totalMin,
  co2: (o) => o.co2Person,
  comfort: (o) => 5 - o.mode.comfort,
};

function normaliser(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  return (v) => (max === min ? 0 : (v - min) / (max - min));
}

/** Returns options with a 0-100 `score` (higher is better) and badge `tags`, best first. */
export function rankOptions(options, priority = 'balanced') {
  if (!options.length) return [];
  const weights = (PRIORITIES[priority] ?? PRIORITIES.balanced).weights;
  const norm = Object.fromEntries(
    Object.entries(metrics).map(([k, fn]) => [k, normaliser(options.map(fn))]),
  );

  const scored = options.map((o) => {
    let penalty = 0;
    for (const [key, w] of Object.entries(weights)) penalty += w * norm[key](metrics[key](o));
    return { ...o, score: Math.round((1 - penalty) * 100), tags: [] };
  });

  const pick = (key) => scored.reduce((a, b) => (metrics[key](b) < metrics[key](a) ? b : a));
  if (scored.length > 1) {
    pick('cost').tags.push('Cheapest');
    pick('time').tags.push('Fastest');
    const green = pick('co2');
    if (green.co2Person < Math.max(...scored.map((o) => o.co2Person))) green.tags.push('Greenest');
  }

  scored.sort((a, b) => b.score - a.score || a.leg.totalMin - b.leg.totalMin);
  scored[0].tags.unshift('Best pick');
  return scored;
}
