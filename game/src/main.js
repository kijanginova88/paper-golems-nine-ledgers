// main.js — boot, screen flow, mouse + keyboard input, shop/rest/event rooms,
// and deterministic ?shot= setups used to photograph the real game.

import { createRun, startCombat, playCard, endTurn, combatRewards, gainRelic, usePotion, log } from './combat.js';
import { makeCard, effective, REWARD_POOL, RELICS, POTIONS } from './cards.js';
import { makeEnemy } from './enemies.js';
import { nodeById, reachableIds } from './map.js';
import { renderApp } from './render.js';
import { sfx, startMusic, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 900000) + 100000;
let run = createRun(seed);
let ui = freshUi('title');

function freshUi(screen) {
  return {
    screen, selected: null, targetUid: null, floaters: [], reward: null,
    shop: null, event: null, upgrading: false, removing: false,
    help: false, deckOpen: false, peek: false, muted: isMuted(),
  };
}

const app = document.getElementById('app');
function render() {
  app.innerHTML = renderApp(run, ui);
  document.getElementById('status').textContent =
    `${ui.screen}. HP ${run.hp} of ${run.maxHp}, ${run.gold} gold, deck of ${run.deck.length}.`;
}

function showFloaters(events) {
  const c = run.combat;
  ui.floaters = (events || []).map((ev) => {
    if (ev.kind === 'playerHit') return { text: `-${ev.amount}`, cls: '', x: 20, y: 34 };
    if (ev.kind === 'block') return { text: `🛡 +${ev.amount}`, cls: 'good', x: 20, y: 30 };
    const idx = c ? c.enemies.findIndex((e) => e.uid === ev.uid) : 0;
    return {
      text: ev.kind === 'burn' ? `♨ -${ev.amount}` : `-${ev.amount}`,
      cls: ev.kind === 'burn' ? 'gold' : '', x: 58 + Math.max(0, idx) * 17, y: 30,
    };
  }).filter((f) => !f.text.endsWith('-0') && f.text !== '🛡 +0');
  if (ui.floaters.length) setTimeout(() => { ui.floaters = []; if (ui.screen === 'battle') render(); }, 1550);
}

function afterCombatAction(events) {
  showFloaters(events);
  const c = run.combat;
  ui.selected = null;
  if (c && c.over) {
    if (!c.won) {
      ui.screen = 'defeat';
      sfx('lose');
    } else if (c.node.type === 'boss') {
      ui.screen = 'victory';
      sfx('win');
    } else {
      const reward = combatRewards(run);
      run.gold += reward.gold;
      if (reward.relic) gainRelic(run, reward.relic);
      if (reward.potion) run.potions.push(reward.potion);
      ui.reward = reward;
      ui.screen = 'reward';
      sfx('win');
      setTimeout(() => sfx('coin'), 350);
    }
  }
  render();
}

function enterNode(node) {
  run.currentNodeId = node.id;
  run.floor = node.row;
  node.done = true;
  ui.peek = false;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, node);
    ui.screen = 'battle';
    sfx('turn');
  } else if (node.type === 'rest') {
    ui.screen = 'rest';
    ui.upgrading = false;
  } else if (node.type === 'shop') {
    ui.shop = makeShop();
    ui.removing = false;
    ui.screen = 'shop';
  } else if (node.type === 'event') {
    ui.event = makeEvent();
    ui.screen = 'event';
  }
  render();
}

function makeShop() {
  const pool = [...REWARD_POOL];
  const cards = [];
  while (cards.length < 3) {
    const id = pool.splice(Math.floor(run.rng() * pool.length), 1)[0];
    const rare = effective(makeCard(id)).rarity === 'rare';
    cards.push({ card: makeCard(id, run.rng() < 0.2), price: rare ? 92 : 52, sold: false });
  }
  const unowned = Object.keys(RELICS).filter((r) => !run.relics.includes(r));
  const potionIds = Object.keys(POTIONS);
  return {
    cards,
    relic: unowned.length ? unowned[Math.floor(run.rng() * unowned.length)] : null,
    relicPrice: 145, relicSold: false,
    potion: potionIds[Math.floor(run.rng() * potionIds.length)],
    potionPrice: 38, potionSold: false,
    removePrice: 60,
  };
}

const EVENTS = [
  {
    id: 'fountain', title: 'The Ink Fountain',
    text: 'A fountain bubbles with midnight ink. Something glints at the bottom — a brass bookmark, or a tooth.',
    choices: [
      { icon: '✋', label: 'Reach in', hint: 'Lose 6 HP, gain a relic' },
      { icon: '💧', label: 'Drink deeply', hint: 'Heal 14 HP' },
      { icon: '🚶', label: 'Walk on', hint: 'Nothing happens' },
    ],
  },
  {
    id: 'moth', title: 'A Moth That Reads',
    text: '“Trade you,” says the moth, unfolding a page covered in gold leaf. “A memory for a fortune.”',
    choices: [
      { icon: '🪙', label: 'Sell a memory', hint: 'Remove a random card, gain 90 gold' },
      { icon: '📖', label: 'Read the page', hint: 'Gain a rare card, lose 4 HP' },
      { icon: '🚶', label: 'Walk on', hint: 'Nothing happens' },
    ],
  },
  {
    id: 'shrine', title: 'Shrine of the First Draft',
    text: 'Candles burn around a manuscript full of crossings-out. A margin note reads: “Better. Again.”',
    choices: [
      { icon: '✎', label: 'Revise yourself', hint: 'Upgrade 2 random cards' },
      { icon: '🕯', label: 'Take the candle', hint: 'Gain a potion and 30 gold' },
      { icon: '🚶', label: 'Walk on', hint: 'Nothing happens' },
    ],
  },
];

function makeEvent() {
  const ev = EVENTS[Math.floor(run.rng() * EVENTS.length)];
  return { ...ev, done: false };
}

function resolveEvent(index) {
  const ev = ui.event;
  if (ev.done) { ui.screen = 'map'; render(); return; }
  let result = 'You walk on. The shelves whisper, but let you pass.';
  if (ev.id === 'fountain' && index === 0) {
    run.hp = Math.max(1, run.hp - 6);
    const unowned = Object.keys(RELICS).filter((r) => !run.relics.includes(r));
    if (unowned.length) {
      const id = unowned[Math.floor(run.rng() * unowned.length)];
      gainRelic(run, id);
      result = `The ink bites — but your hand closes on the ${RELICS[id].name}! (−6 HP)`;
    } else { run.gold += 60; result = 'Only coins at the bottom. +60 gold (−6 HP).'; }
    sfx('coin');
  } else if (ev.id === 'fountain' && index === 1) {
    run.hp = Math.min(run.maxHp, run.hp + 14);
    result = 'It tastes of thunderstorms and footnotes. Heal 14 HP.';
  } else if (ev.id === 'moth' && index === 0 && run.deck.length > 5) {
    const i = Math.floor(run.rng() * run.deck.length);
    const [gone] = run.deck.splice(i, 1);
    run.gold += 90;
    result = `The moth eats your memory of ${effective(gone).name}. +90 gold.`;
    sfx('coin');
  } else if (ev.id === 'moth' && index === 1) {
    const rares = REWARD_POOL.filter((id) => effective(makeCard(id)).rarity === 'rare');
    const id = rares[Math.floor(run.rng() * rares.length)];
    run.deck.push(makeCard(id));
    run.hp = Math.max(1, run.hp - 4);
    result = `The page rewrites a corner of you. Gained ${effective(makeCard(id)).name} (−4 HP).`;
  } else if (ev.id === 'shrine' && index === 0) {
    const plain = run.deck.filter((c) => !c.upgraded);
    let n = 0;
    while (plain.length && n < 2) {
      plain.splice(Math.floor(run.rng() * plain.length), 1)[0].upgraded = true;
      n += 1;
    }
    result = n ? `${n} card${n > 1 ? 's are' : ' is'} revised into something sharper.` : 'Every card already shines.';
  } else if (ev.id === 'shrine' && index === 1) {
    if (run.potions.length < 3) run.potions.push('draught');
    run.gold += 30;
    result = 'The candle is warm. Gained a Candle Draught and 30 gold.';
    sfx('coin');
  }
  ev.done = true;
  ev.text = result;
  ev.choices = [{ icon: '➜', label: 'Continue to the map', hint: 'The road climbs on' }];
  render();
}

function tryPlayCard(index) {
  const c = run.combat;
  const card = c.hand[index];
  if (!card) return;
  const e = effective(card);
  if (e.cost > c.energy) { sfx('hurt'); return; }
  const alive = c.enemies.filter((x) => x.hp > 0);
  if (e.target === 'one' && alive.length > 1 && ui.selected !== index) {
    ui.selected = index;
    ui.targetUid = alive[0].uid;
    sfx('select');
    render();
    return;
  }
  const result = playCard(run, index, ui.targetUid);
  if (result.ok) {
    sfx(e.dmg ? 'hit' : e.block ? 'block' : 'card');
    afterCombatAction(result.events);
  }
}

const actions = {
  noop() {},
  start() { ui.screen = 'map'; startMusic(); sfx('card'); render(); },
  'new-run'() {
    run = createRun(Math.floor(Math.random() * 900000) + 100000);
    ui = freshUi('map');
    render();
  },
  help() { ui.help = true; render(); },
  'close-help'() { ui.help = false; render(); },
  deck() { ui.deckOpen = true; render(); },
  'close-deck'() { ui.deckOpen = false; render(); },
  mute() { setMuted(!isMuted()); ui.muted = isMuted(); if (!ui.muted) startMusic(); render(); },
  'map-peek'() { if (ui.screen === 'battle') { ui.peek = !ui.peek; render(); } },
  'close-peek'() { ui.peek = false; render(); },
  'map-node'(el) {
    const node = nodeById(run.floors, Number(el.dataset.id));
    if (node && reachableIds(run.floors, run.currentNodeId).includes(node.id)) {
      startMusic();
      enterNode(node);
    }
  },
  'play-card'(el) { tryPlayCard(Number(el.dataset.i)); },
  target(el) {
    if (ui.selected === null) return;
    ui.targetUid = Number(el.dataset.uid);
    const index = ui.selected;
    ui.selected = null;
    const result = playCard(run, index, ui.targetUid);
    if (result.ok) { sfx('hit'); afterCombatAction(result.events); }
  },
  'end-turn'() {
    const result = endTurn(run);
    if (result.ok) { sfx('turn'); afterCombatAction(result.events); }
  },
  potion(el) {
    const result = usePotion(run, Number(el.dataset.i));
    if (result.ok) { sfx('coin'); afterCombatAction([]); }
  },
  'reward-card'(el) {
    const card = ui.reward.choices[Number(el.dataset.i)];
    if (card) { run.deck.push(card); log(run, `${effective(card).name} joins your deck.`); }
    ui.reward = null;
    ui.screen = 'map';
    sfx('card');
    render();
  },
  'reward-skip'() { ui.reward = null; ui.screen = 'map'; render(); },
  'rest-heal'() {
    run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
    ui.screen = 'map'; sfx('coin'); render();
  },
  'rest-upgrade'() { ui.upgrading = true; render(); },
  'rest-back'() { ui.upgrading = false; render(); },
  'upgrade-card'(el) {
    const card = run.deck[Number(el.dataset.i)];
    if (card && !card.upgraded) card.upgraded = true;
    ui.upgrading = false;
    ui.screen = 'map';
    sfx('win');
    render();
  },
  'shop-card'(el) {
    const item = ui.shop.cards[Number(el.dataset.i)];
    if (item && !item.sold && run.gold >= item.price) {
      run.gold -= item.price;
      item.sold = true;
      run.deck.push(item.card);
      sfx('coin');
    }
    render();
  },
  'shop-relic'() {
    const s = ui.shop;
    if (s.relic && !s.relicSold && run.gold >= s.relicPrice) {
      run.gold -= s.relicPrice;
      s.relicSold = true;
      gainRelic(run, s.relic);
      sfx('win');
    }
    render();
  },
  'shop-potion'() {
    const s = ui.shop;
    if (s.potion && !s.potionSold && run.gold >= s.potionPrice && run.potions.length < 3) {
      run.gold -= s.potionPrice;
      s.potionSold = true;
      run.potions.push(s.potion);
      sfx('coin');
    }
    render();
  },
  'shop-remove'() { ui.removing = true; render(); },
  'shop-back'() { ui.removing = false; render(); },
  'remove-card'(el) {
    if (run.gold >= ui.shop.removePrice && run.deck.length > 5) {
      run.gold -= ui.shop.removePrice;
      run.deck.splice(Number(el.dataset.i), 1);
      ui.removing = false;
      sfx('card');
    }
    render();
  },
  'leave-room'() { ui.screen = 'map'; render(); },
  'event-choice'(el) { resolveEvent(Number(el.dataset.i)); },
};

app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el);
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'escape') {
    ui.help = false; ui.deckOpen = false; ui.peek = false; ui.selected = null;
    render();
    return;
  }
  if (key === 'h') { ui.help = !ui.help; render(); return; }
  if (ui.help || ui.deckOpen) return;
  if (ui.screen === 'title' && (key === 'enter' || key === ' ')) { actions.start(); return; }
  if (key === 'm' && ui.screen === 'battle') { actions['map-peek'](); return; }
  if (ui.screen === 'reward' && ['1', '2', '3'].includes(key)) {
    actions['reward-card']({ dataset: { i: String(Number(key) - 1) } });
    return;
  }
  if (ui.screen !== 'battle' || ui.peek) return;
  if (ui.selected !== null && (key === 'arrowleft' || key === 'arrowright')) {
    const alive = run.combat.enemies.filter((e) => e.hp > 0);
    let idx = alive.findIndex((e) => e.uid === ui.targetUid);
    idx = (idx + (key === 'arrowright' ? 1 : -1) + alive.length) % alive.length;
    ui.targetUid = alive[idx].uid;
    render();
    return;
  }
  if ((key === 'enter' || key === 'e') && ui.selected !== null) {
    const index = ui.selected;
    ui.selected = null;
    const result = playCard(run, index, ui.targetUid);
    if (result.ok) { sfx('hit'); afterCombatAction(result.events); }
    return;
  }
  if (key === 'enter' || key === 'e') { actions['end-turn'](); return; }
  const digit = Number(key);
  if (digit >= 1 && digit <= 9) tryPlayCard(digit - 1);
});

// ---- deterministic screenshot setups: real run state, photographed as-is ----
function enrichDeck() {
  run.deck.push(makeCard('ledgerSlam'), makeCard('twinMarks', true), makeCard('origamiAegis'),
    makeCard('redUnderline'), makeCard('marginalia'), makeCard('shelfSweep'));
  run.relics = ['brassBookmark', 'waxSeal'];
  run.potions = ['tonic', 'inkBomb'];
  run.gold = 137;
}

function setupShot(name) {
  enrichDeck();
  if (name === 'map') {
    run.hp = 54;
    let node = run.floors[0][1];
    for (let row = 0; row < 3; row++) {
      node.done = true;
      run.currentNodeId = node.id;
      run.floor = row;
      node = nodeById(run.floors, node.next[0]);
    }
    ui.screen = 'map';
  } else if (name === 'reward') {
    run.hp = 51;
    run.floor = 3;
    ui.reward = {
      gold: 27, relic: 'emberBookmark', potion: 'draught',
      choices: [makeCard('finalFootnote'), makeCard('paperStorm'), makeCard('deepReading', true)],
    };
    ui.screen = 'reward';
  } else if (name === 'boss') {
    run.hp = 47;
    run.floor = 8;
    const node = run.floors[8][0];
    run.currentNodeId = node.id;
    node.done = true;
    startCombat(run, node);
    const c = run.combat;
    const boss = c.enemies[0];
    boss.hp = 74; boss.block = 12; boss.vuln = 2; boss.burn = 3; boss.strength = 3;
    boss.intent = { kind: 'attack', amt: 8, hits: 3, label: 'Three Indexes Strike' };
    c.turn = 5; c.block = 9; c.strength = 2; c.energy = 3;
    c.hand = [makeCard('paperStorm'), makeCard('finalFootnote', true), makeCard('sealedChapter'),
      makeCard('candlewick'), makeCard('twinMarks', true)];
    c.discard = [makeCard('paperCut'), makeCard('foldedGuard'), makeCard('inkSplash'), makeCard('indexAhead')];
    c.resonance = 'Resonance Skill→Attack: +3 damage!';
    run.log = ['The Unbound Index gains 12 Block (Rebind Itself).',
      'You play Red Underline — it is Vulnerable!', 'Final Footnote is waiting for its moment.'];
    ui.floaters = [{ text: '-18', cls: 'static', x: 63, y: 26 }, { text: '🛡 +9', cls: 'good static', x: 21, y: 32 }];
    ui.screen = 'battle';
  } else {
    // battle (cover): two enemies, readable intents, full hand, energy, piles
    run.hp = 54;
    run.floor = 3;
    const node = run.floors[3][0];
    node.type = 'battle';
    run.currentNodeId = node.id;
    node.done = true;
    startCombat(run, node);
    const c = run.combat;
    c.enemies = [makeEnemy('knight', run.rng, 4), makeEnemy('moth', run.rng, 4)];
    c.enemies[0].hp = 19; c.enemies[0].vuln = 2;
    c.enemies[0].intent = { kind: 'attack', amt: 7, label: 'Ribbon Lance' };
    c.enemies[1].hp = 13; c.enemies[1].burn = 2;
    c.enemies[1].intent = { kind: 'debuff', weak: 1, label: 'Dust Cloud' };
    c.turn = 2; c.block = 5; c.energy = 3;
    c.hand = [makeCard('paperCut', true), makeCard('inkSplash'), makeCard('foldedGuard'),
      makeCard('redUnderline'), makeCard('ledgerSlam')];
    c.discard = [makeCard('paperCut'), makeCard('indexAhead'), makeCard('foldedGuard')];
    c.resonance = 'Resonance: Skill→Attack +3 dmg · Attack→Skill +4 Block';
    run.log = ['Bookmark Knight will strike for 7 — block or race it.',
      'You play Index Ahead and draw 2 cards.', 'Dust Moth is burning (2 Burn).'];
    ui.floaters = [{ text: '-12', cls: 'static', x: 57, y: 27 }];
    ui.screen = 'battle';
  }
}

const shot = params.get('shot');
if (shot) setupShot(shot);
render();
