// enemies.js — the paper bestiary of the flooded archive and its intent patterns.
// A move is what the intent bubble promises: the player always plans against it.

export const ENEMY_TYPES = {
  moth: {
    name: 'Dust Moth', kind: 'moth', hp: [16, 20], hue: 45,
    moves: [
      { kind: 'attack', amt: 5, label: 'Wing Buffet' },
      { kind: 'debuff', weak: 1, label: 'Dust Cloud' },
      { kind: 'attack', amt: 7, label: 'Gnaw the Margins' },
    ],
  },
  imp: {
    name: 'Ink Imp', kind: 'imp', hp: [18, 23], hue: 255,
    moves: [
      { kind: 'attack', amt: 6, label: 'Ink Spit' },
      { kind: 'burn', burn: 2, label: 'Smouldering Quill' },
      { kind: 'attack', amt: 4, hits: 2, label: 'Double Scribble' },
    ],
  },
  golem: {
    name: 'Paper Golem', kind: 'golem', hp: [30, 38], hue: 35,
    moves: [
      { kind: 'attack', amt: 8, label: 'Chapter Slam' },
      { kind: 'block', amt: 10, label: 'Refold' },
      { kind: 'attack', amt: 11, label: 'Whole-Book Drop' },
      { kind: 'buff', strength: 2, label: 'Add Pages' },
    ],
  },
  knight: {
    name: 'Bookmark Knight', kind: 'knight', hp: [26, 32], hue: 350,
    moves: [
      { kind: 'attack', amt: 7, label: 'Ribbon Lance' },
      { kind: 'block', amt: 8, label: 'Raise the Ribbon' },
      { kind: 'attack', amt: 6, hits: 2, label: 'Twin Ribbons' },
    ],
  },
  spider: {
    name: 'Shelf Spider', kind: 'spider', hp: [20, 25], hue: 150,
    moves: [
      { kind: 'debuff', vuln: 1, label: 'Silk Snare' },
      { kind: 'attack', amt: 8, label: 'Bookmark Bite' },
      { kind: 'attack', amt: 5, burn: 1, label: 'Venomous Ink' },
    ],
  },
  cataloguer: {
    name: 'Hollow Cataloguer', kind: 'ghost', hp: [44, 52], hue: 190, elite: true,
    moves: [
      { kind: 'attack', amt: 10, label: 'Stamp of Denial' },
      { kind: 'debuff', weak: 2, label: 'Misfiled!' },
      { kind: 'attack', amt: 7, hits: 2, label: 'Cross-Reference' },
      { kind: 'buff', strength: 3, label: 'Recatalogue' },
    ],
  },
  falseLedger: {
    name: 'The False Ledger', kind: 'mimic', hp: [48, 56], hue: 20, elite: true,
    moves: [
      { kind: 'attack', amt: 12, label: 'Snap Shut' },
      { kind: 'block', amt: 12, label: 'Gilded Covers' },
      { kind: 'attack', amt: 9, burn: 2, label: 'Burning Accounts' },
    ],
  },
  unboundIndex: {
    name: 'THE UNBOUND INDEX', kind: 'boss', hp: [96, 96], hue: 280, boss: true,
    moves: [
      { kind: 'attack', amt: 12, label: 'Every Page at Once' },
      { kind: 'debuff', vuln: 2, weak: 1, label: 'You Are Mis-Shelved' },
      { kind: 'attack', amt: 7, hits: 3, label: 'Three Indexes Strike' },
      { kind: 'block', amt: 12, label: 'Rebind Itself' },
      { kind: 'buff', strength: 2, label: 'Absorb a Chapter' },
      { kind: 'attack', amt: 16, label: 'The Final Entry' },
    ],
  },
};

let enemyUid = 1;
export function makeEnemy(typeId, rng, floor) {
  const t = ENEMY_TYPES[typeId];
  const scale = 1 + Math.max(0, floor - 1) * 0.045;
  const hp = Math.round((t.hp[0] + rng() * (t.hp[1] - t.hp[0])) * (t.boss ? 1 : scale));
  return {
    uid: enemyUid++, typeId, name: t.name, kind: t.kind, hue: t.hue,
    elite: !!t.elite, boss: !!t.boss,
    hp, maxHp: hp, block: 0, strength: 0,
    vuln: 0, weak: 0, burn: 0,
    moveIndex: Math.floor(rng() * t.moves.length),
    intent: null,
  };
}

export function rollIntent(enemy, rng) {
  const moves = ENEMY_TYPES[enemy.typeId].moves;
  // Mostly follow the pattern, sometimes skip ahead: intents stay readable.
  if (rng() < 0.25) enemy.moveIndex = Math.floor(rng() * moves.length);
  enemy.intent = moves[enemy.moveIndex % moves.length];
  enemy.moveIndex += 1;
  return enemy.intent;
}

export function intentText(enemy) {
  const m = enemy.intent;
  if (!m) return '';
  if (m.kind === 'attack') {
    const each = Math.max(0, Math.floor((m.amt + enemy.strength) * (enemy.weak > 0 ? 0.75 : 1)));
    return `⚔ ${each}${m.hits ? '×' + m.hits : ''}`;
  }
  if (m.kind === 'block') return `🛡 ${m.amt}`;
  if (m.kind === 'buff') return `⬆ +${m.strength} Str`;
  if (m.kind === 'burn') return `♨ ${m.burn} Burn`;
  if (m.kind === 'debuff') {
    const bits = [];
    if (m.weak) bits.push(`${m.weak} Weak`);
    if (m.vuln) bits.push(`${m.vuln} Vuln`);
    return `☁ ${bits.join(' + ')}`;
  }
  return m.label;
}

export function encounterFor(nodeType, floor, rng) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  if (nodeType === 'boss') return ['unboundIndex'];
  if (nodeType === 'elite') return [pick(['cataloguer', 'falseLedger'])];
  if (floor <= 1) return [pick(['moth', 'imp'])];
  if (floor === 2) return rng() < 0.5 ? [pick(['moth', 'imp', 'spider']), pick(['moth', 'imp'])] : [pick(['golem', 'knight'])];
  if (floor <= 4) return rng() < 0.6
    ? [pick(['knight', 'spider', 'imp']), pick(['moth', 'imp', 'spider'])]
    : [pick(['golem', 'knight'])];
  return rng() < 0.7
    ? [pick(['golem', 'knight', 'spider']), pick(['imp', 'spider', 'moth'])]
    : [pick(['golem', 'knight'])];
}
