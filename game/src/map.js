// map.js — the branching floor plan of the flooded archive.
// Eight floors of choices, then the boss room that ends the run.

export const NODE_META = {
  battle: { icon: '⚔', label: 'Battle', hint: 'Fight for gold and a card' },
  elite:  { icon: '♛', label: 'Elite', hint: 'Harder fight, wins a relic' },
  rest:   { icon: '🕯', label: 'Reading Nook', hint: 'Heal or upgrade a card' },
  shop:   { icon: '⚖', label: 'Bookseller', hint: 'Spend gold on cards and relics' },
  event:  { icon: '?', label: 'Strange Shelf', hint: 'Something is written here…' },
  boss:   { icon: '☠', label: 'THE UNBOUND INDEX', hint: 'The run ends here — one way or another' },
};

const FLOOR_PLANS = [
  ['battle', 'battle', 'battle'],
  ['battle', 'event', 'battle', 'battle'],
  ['battle', 'elite', 'shop', 'battle'],
  ['event', 'battle', 'rest', 'battle'],
  ['battle', 'battle', 'elite', 'shop'],
  ['rest', 'battle', 'event', 'elite'],
  ['battle', 'shop', 'battle', 'rest'],
  ['rest', 'rest', 'rest'],
];

export function generateMap(rng) {
  const floors = [];
  let id = 0;
  FLOOR_PLANS.forEach((plan, row) => {
    const shuffled = [...plan].sort(() => rng() - 0.5);
    floors.push(shuffled.map((type, col) => ({
      id: id++, row, col, type, next: [], done: false,
      x: (col + 0.5) / shuffled.length + (rng() - 0.5) * 0.05,
    })));
  });
  floors.push([{ id: id++, row: 8, col: 0, type: 'boss', next: [], done: false, x: 0.5 }]);

  for (let row = 0; row < floors.length - 1; row++) {
    const here = floors[row], above = floors[row + 1];
    for (const node of here) {
      const sorted = [...above].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].id);
    }
    // Every room above must be reachable from somewhere below.
    for (const up of above) {
      if (!here.some((n) => n.next.includes(up.id))) {
        const nearest = [...here].sort((a, b) => Math.abs(a.x - up.x) - Math.abs(b.x - up.x))[0];
        nearest.next.push(up.id);
      }
    }
  }
  return floors;
}

export function nodeById(floors, id) {
  for (const row of floors) for (const n of row) if (n.id === id) return n;
  return null;
}

export function reachableIds(floors, currentId) {
  if (currentId === null || currentId === undefined) return floors[0].map((n) => n.id);
  const cur = nodeById(floors, currentId);
  return cur ? cur.next : [];
}
