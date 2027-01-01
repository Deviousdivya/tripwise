/**
 * Plain-text summary of one chosen departure, ready to paste into a chat.
 * Every field is already formatted, so this stays a pure, easy-to-test function.
 */
export function tripText({ mode, from, to, day, leaveAt, departs, arrives, ride, door, reachAt, price, basis, url }) {
  return [
    `${mode}: ${from} → ${to}`,
    `${day}, leave ${leaveAt}`,
    `${departs} ${from} → ${arrives} ${to} (${ride} ride)`,
    `Door to door ${door}, reach ${reachAt}`,
    `Fare ${price}${basis ? ` (${basis})` : ''} per person`,
    url ? `Plan: ${url}` : '',
    'Planned with Marganaut',
  ]
    .filter(Boolean)
    .join('\n');
}
