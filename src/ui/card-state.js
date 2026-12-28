/**
 * Which result card is open and which departure row inside it is open.
 * Pure state, no DOM: one card is open at a time, and each card remembers its own open row.
 */
export function createCardState() {
  let open = null; // mode id of the expanded card
  const rows = new Map(); // mode id -> key of the expanded departure row

  return {
    get open() {
      return open;
    },
    isOpen: (id) => open === id,
    /** Open a card (closing any other). Returns the ids whose look changed. */
    expand(id) {
      const changed = [open, id].filter((x, i, a) => x && a.indexOf(x) === i && !(x === id && open === id));
      open = id;
      return changed;
    },
    collapse(id) {
      if (open !== id) return [];
      open = null;
      return [id];
    },
    toggle(id) {
      return open === id ? this.collapse(id) : this.expand(id);
    },
    openRow: (id) => rows.get(id) ?? null,
    /** Open one departure row, or close it when it is already open. */
    toggleRow(id, key) {
      if (rows.get(id) === key) rows.delete(id);
      else rows.set(id, key);
      return rows.get(id) ?? null;
    },
    clear() {
      open = null;
      rows.clear();
    },
  };
}
