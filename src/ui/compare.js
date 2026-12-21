import { formatCo2, formatDuration, formatMoney } from '../utils/format.js';

const COLUMNS = [
  { key: 'label', title: 'Mode', value: (o) => o.mode.label, text: (o) => `${o.mode.emoji} ${o.mode.label}` },
  { key: 'time', title: 'Time', value: (o) => o.leg.totalMin, text: (o) => formatDuration(o.leg.totalMin) },
  {
    key: 'cost',
    title: 'Cost / person',
    value: (o) => o.costPerPerson,
    text: (o) => (o.costPerPerson === 0 ? 'Free' : formatMoney(o.costPerPerson)),
  },
  { key: 'co2', title: 'CO₂', value: (o) => o.co2Person, text: (o) => formatCo2(o.co2Person) },
  {
    key: 'comfort',
    title: 'Comfort',
    value: (o) => o.mode.comfort,
    text: (o) => '★'.repeat(o.mode.comfort) + '☆'.repeat(5 - o.mode.comfort),
  },
];

/** Sortable side-by-side comparison table. */
export function renderCompare(container, options) {
  let sortKey = 'cost';
  let dir = 1;

  const paint = () => {
    const col = COLUMNS.find((c) => c.key === sortKey);
    const rows = [...options].sort((a, b) => {
      const x = col.value(a);
      const y = col.value(b);
      const r = typeof x === 'string' ? x.localeCompare(y) : x - y;
      return r * dir;
    });
    container.innerHTML = `
      <table>
        <thead><tr>${COLUMNS.map(
          (c) =>
            `<th scope="col" data-key="${c.key}" aria-sort="${
              c.key === sortKey ? (dir === 1 ? 'ascending' : 'descending') : 'none'
            }"><button type="button">${c.title}${c.key === sortKey ? (dir === 1 ? ' ▲' : ' ▼') : ''}</button></th>`,
        ).join('')}</tr></thead>
        <tbody>${rows
          .map((o) => `<tr>${COLUMNS.map((c) => `<td>${c.text(o)}</td>`).join('')}</tr>`)
          .join('')}</tbody>
      </table>`;
  };

  container.onclick = (e) => {
    const th = e.target.closest('th');
    if (!th) return;
    if (th.dataset.key === sortKey) dir = -dir;
    else {
      sortKey = th.dataset.key;
      dir = sortKey === 'comfort' ? -1 : 1;
    }
    paint();
  };
  paint();
}
