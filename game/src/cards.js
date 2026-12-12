// cards.js — the card library, relics and potions of the Nine Ledgers.
// Every card is a plain record; combat.js interprets the effect fields.

export const CARD_LIBRARY = {
  paperCut:   { name: 'Paper Cut',        cost: 1, type: 'Attack', rarity: 'starter', icon: '✂', hue: 8,   dmg: 6, target: 'one' },
  foldedGuard:{ name: 'Folded Guard',     cost: 1, type: 'Skill',  rarity: 'starter', icon: '▣', hue: 210, block: 6 },
  quillJab:   { name: 'Quill Jab',        cost: 0, type: 'Attack', rarity: 'common',  icon: '✒', hue: 265, dmg: 4, target: 'one' },
  ledgerSlam: { name: 'Ledger Slam',      cost: 2, type: 'Attack', rarity: 'common',  icon: '▤', hue: 28,  dmg: 14, target: 'one' },
  shelfSweep: { name: 'Shelf Sweep',      cost: 1, type: 'Attack', rarity: 'common',  icon: '≋', hue: 150, dmg: 5, target: 'all' },
  inkSplash:  { name: 'Ink Splash',       cost: 1, type: 'Attack', rarity: 'common',  icon: '●', hue: 240, dmg: 4, burn: 3, target: 'one' },
  marginPierce:{name: 'Margin Pierce',    cost: 1, type: 'Attack', rarity: 'common',  icon: '➤', hue: 340, dmg: 8, pierce: true, target: 'one' },
  twinMarks:  { name: 'Twin Bookmarks',   cost: 1, type: 'Attack', rarity: 'common',  icon: '❚❚', hue: 45, dmg: 4, hits: 2, target: 'one' },
  riposte:    { name: 'Riposte Binding',  cost: 1, type: 'Attack', rarity: 'common',  icon: '↩', hue: 190, dmg: 5, block: 5, target: 'one' },
  origamiAegis:{name: 'Origami Aegis',    cost: 2, type: 'Skill',  rarity: 'common',  icon: '◆', hue: 200, block: 12 },
  indexAhead: { name: 'Index Ahead',      cost: 1, type: 'Skill',  rarity: 'common',  icon: '☰', hue: 120, draw: 2 },
  candlewick: { name: 'Candlewick',       cost: 0, type: 'Skill',  rarity: 'common',  icon: '✦', hue: 40,  energy: 1, exhaust: true },
  dustyTome:  { name: 'Dusty Tome',       cost: 1, type: 'Skill',  rarity: 'common',  icon: '≀', hue: 90,  weak: 2, target: 'one' },
  redUnderline:{name: 'Red Underline',    cost: 1, type: 'Skill',  rarity: 'common',  icon: '＿', hue: 0,   vuln: 2, target: 'one' },
  tornPage:   { name: 'Torn Page',        cost: 0, type: 'Skill',  rarity: 'common',  icon: '✄', hue: 300, draw: 2, selfHurt: 1, exhaust: true },
  secondBinding:{name:'Second Binding',   cost: 1, type: 'Skill',  rarity: 'common',  icon: '✚', hue: 140, heal: 4, block: 4, exhaust: true },
  siphonScript:{name: 'Siphon Script',    cost: 2, type: 'Attack', rarity: 'rare',    icon: '♡', hue: 320, dmg: 9, heal: 3, target: 'one' },
  finalFootnote:{name:'Final Footnote',   cost: 2, type: 'Attack', rarity: 'rare',    icon: '†', hue: 275, dmg: 10, bonusVuln: 10, target: 'one' },
  sealedChapter:{name:'Sealed Chapter',   cost: 2, type: 'Skill',  rarity: 'rare',    icon: '⬣', hue: 215, block: 8, draw: 1 },
  deepReading:{ name: 'Deep Reading',     cost: 1, type: 'Skill',  rarity: 'rare',    icon: '◉', hue: 175, draw: 3, exhaust: true },
  paperStorm: { name: 'Paper Storm',      cost: 3, type: 'Attack', rarity: 'rare',    icon: '✳', hue: 55,  dmg: 12, target: 'all' },
  marginalia: { name: 'Marginalia',       cost: 1, type: 'Power',  rarity: 'rare',    icon: '✎', hue: 25,  strength: 2 },
  neatHand:   { name: 'Neat Handwriting', cost: 1, type: 'Power',  rarity: 'rare',    icon: '𝓈', hue: 160, dex: 2 },
  slowEmber:  { name: 'Slow Ember',       cost: 1, type: 'Power',  rarity: 'rare',    icon: '♨', hue: 15,  powerBurn: 2 },
  gildedEdge: { name: 'Gilded Edge',      cost: 1, type: 'Attack', rarity: 'rare',    icon: '⚔', hue: 48,  dmg: 7, goldOnKill: 8, target: 'one' },
};

let uid = 1;
export function makeCard(id, upgraded = false) {
  return { uid: uid++, id, upgraded };
}

// Effective numbers for a card instance (upgrades sharpen every number).
export function effective(card) {
  const base = CARD_LIBRARY[card.id];
  const c = { ...base, id: card.id, uid: card.uid, upgraded: card.upgraded };
  if (card.upgraded) {
    if (c.dmg) c.dmg += 3;
    if (c.block) c.block += 3;
    if (c.draw) c.draw += 1;
    if (c.burn) c.burn += 2;
    if (c.vuln) c.vuln += 1;
    if (c.weak) c.weak += 1;
    if (c.heal) c.heal += 2;
    if (c.strength) c.strength += 1;
    if (c.dex) c.dex += 1;
    if (c.powerBurn) c.powerBurn += 1;
    if (c.bonusVuln) c.bonusVuln += 4;
  }
  return c;
}

export function cardText(c) {
  const bits = [];
  if (c.dmg) bits.push(`Deal ${c.dmg}${c.hits ? '×' + c.hits : ''} damage${c.target === 'all' ? ' to ALL enemies' : ''}.`);
  if (c.bonusVuln) bits.push(`+${c.bonusVuln} if the target is Vulnerable.`);
  if (c.pierce) bits.push('Ignores Block.');
  if (c.block) bits.push(`Gain ${c.block} Block.`);
  if (c.draw) bits.push(`Draw ${c.draw} card${c.draw > 1 ? 's' : ''}.`);
  if (c.energy) bits.push(`Gain ${c.energy} Energy.`);
  if (c.burn) bits.push(`Apply ${c.burn} Burn.`);
  if (c.vuln) bits.push(`Apply ${c.vuln} Vulnerable.`);
  if (c.weak) bits.push(`Apply ${c.weak} Weak.`);
  if (c.heal) bits.push(`Heal ${c.heal} HP.`);
  if (c.strength) bits.push(`Gain ${c.strength} Strength.`);
  if (c.dex) bits.push(`Gain ${c.dex} Dexterity.`);
  if (c.powerBurn) bits.push(`At turn start, ALL enemies gain ${c.powerBurn} Burn.`);
  if (c.selfHurt) bits.push(`Lose ${c.selfHurt} HP.`);
  if (c.goldOnKill) bits.push(`Killing blow: +${c.goldOnKill} gold.`);
  if (c.exhaust) bits.push('Exhaust.');
  return bits.join(' ');
}

export function starterDeck() {
  return [
    makeCard('paperCut'), makeCard('paperCut'), makeCard('paperCut'), makeCard('paperCut'),
    makeCard('foldedGuard'), makeCard('foldedGuard'), makeCard('foldedGuard'), makeCard('foldedGuard'),
    makeCard('inkSplash'), makeCard('indexAhead'),
  ];
}

export const REWARD_POOL = Object.keys(CARD_LIBRARY).filter(
  (id) => CARD_LIBRARY[id].rarity !== 'starter',
);

export const RELICS = {
  brassBookmark: { name: 'Brass Bookmark', icon: '🔖', text: 'Draw +1 card on turn 1 of each fight.' },
  waxSeal:       { name: 'Wax Seal',       icon: '⬤',  text: 'Start each fight with 6 Block.' },
  spareCandle:   { name: 'Spare Candle',   icon: '🕯',  text: '+1 Energy on turn 1 of each fight.' },
  ironSpectacles:{ name: 'Iron Spectacles',icon: '👓',  text: 'Your first Attack each fight applies 1 Vulnerable.' },
  mothJar:       { name: 'Moth Jar',       icon: '🫙',  text: 'Heal 3 HP after each fight.' },
  gildedQuill:   { name: 'Gilded Quill',   icon: '🪶',  text: 'Gain 25% more gold.' },
  heavyBinding:  { name: 'Heavy Binding',  icon: '📕',  text: '+8 max HP (heal 8 now).' },
  emberBookmark: { name: 'Ember Bookmark', icon: '🔥',  text: 'Enemies start each fight with 2 Burn.' },
};

export const POTIONS = {
  tonic:  { name: 'Restorative Tonic', icon: '🧪', text: 'Heal 12 HP.' },
  inkBomb:{ name: 'Ink Bomb',          icon: '💣', text: 'Deal 12 damage to ALL enemies.' },
  draught:{ name: 'Candle Draught',    icon: '⚗',  text: 'Gain 2 Energy and draw 2.' },
};
