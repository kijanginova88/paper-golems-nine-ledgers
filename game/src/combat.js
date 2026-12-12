// combat.js — run state and the turn engine: energy, hand, block, statuses,
// Resonance (card-type sequences), enemy intents and rewards.

import { starterDeck, makeCard, effective, REWARD_POOL, RELICS, POTIONS } from './cards.js';
import { makeEnemy, rollIntent, encounterFor } from './enemies.js';
import { generateMap } from './map.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRun(seed) {
  const rng = mulberry32(seed);
  return {
    seed, rng,
    hp: 76, maxHp: 76, gold: 99,
    deck: starterDeck(),
    relics: [], potions: ['tonic'],
    floors: generateMap(rng),
    currentNodeId: null, floor: 0,
    fightsWon: 0, cardsPlayed: 0, damageDealt: 0,
    combat: null, log: [],
  };
}

export function log(run, text) {
  run.log.unshift(text);
  run.log = run.log.slice(0, 6);
}

function shuffle(run, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(run.rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function startCombat(run, node) {
  const types = encounterFor(node.type, node.row + 1, run.rng);
  const enemies = types.map((t) => makeEnemy(t, run.rng, node.row + 1));
  const c = {
    node, enemies, turn: 0,
    drawPile: shuffle(run, [...run.deck]),
    hand: [], discard: [], exhaustPile: [],
    energy: 3, maxEnergy: 3, block: 0,
    strength: 0, dex: 0, powerBurn: 0,
    vuln: 0, weak: 0, burn: 0,
    lastType: null, resonance: '',
    firstAttackDone: false, over: false, won: false,
  };
  run.combat = c;
  if (run.relics.includes('waxSeal')) c.block += 6;
  if (run.relics.includes('emberBookmark')) enemies.forEach((e) => { e.burn += 2; });
  for (const e of enemies) rollIntent(e, run.rng);
  beginPlayerTurn(run, true);
  log(run, node.type === 'boss'
    ? 'The Unbound Index opens every page at once!'
    : `${enemies.map((e) => e.name).join(' and ')} block${enemies.length > 1 ? '' : 's'} the aisle!`);
  return c;
}

export function drawCards(run, n) {
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= 10) return;
    if (!c.drawPile.length) {
      if (!c.discard.length) return;
      c.drawPile = shuffle(run, c.discard);
      c.discard = [];
      log(run, 'Discard pile reshuffled into the deck.');
    }
    c.hand.push(c.drawPile.pop());
  }
}

function beginPlayerTurn(run, first = false) {
  const c = run.combat;
  c.turn += 1;
  c.block = first ? c.block : 0;
  c.energy = c.maxEnergy + (first && run.relics.includes('spareCandle') ? 1 : 0);
  c.lastType = null;
  c.resonance = '';
  if (c.powerBurn > 0) for (const e of c.enemies) if (e.hp > 0) e.burn += c.powerBurn;
  if (c.burn > 0) {
    hurtPlayer(run, c.burn, 'Burn');
    c.burn = Math.max(0, c.burn - 1);
  }
  drawCards(run, 5 + (first && run.relics.includes('brassBookmark') ? 1 : 0));
}

export function hurtPlayer(run, amt, source = '') {
  const c = run.combat;
  let left = amt;
  if (c && c.block > 0) {
    const absorbed = Math.min(c.block, left);
    c.block -= absorbed;
    left -= absorbed;
  }
  run.hp = Math.max(0, run.hp - left);
  if (left > 0) log(run, `You take ${left} damage${source ? ' from ' + source : ''}.`);
  else if (amt > 0) log(run, `Your Block absorbs ${source || 'the hit'}.`);
  return left;
}

function hurtEnemy(run, enemy, raw, pierce = false) {
  const c = run.combat;
  let amt = raw;
  if (enemy.vuln > 0) amt = Math.floor(amt * 1.5);
  let left = amt;
  if (!pierce && enemy.block > 0) {
    const absorbed = Math.min(enemy.block, left);
    enemy.block -= absorbed;
    left -= absorbed;
  }
  enemy.hp = Math.max(0, enemy.hp - left);
  run.damageDealt += left;
  return { dealt: left, blocked: amt - left };
}

// Resonance: the order you play card types in matters.
// Attack after Skill hits harder; Skill after Attack braces you; Power echoes.
function resonanceBonus(run, card) {
  const c = run.combat;
  if (!c.lastType) return { dmg: 0, block: 0, note: '' };
  if (c.lastType === 'Skill' && card.type === 'Attack')
    return { dmg: 3, block: 0, note: 'Resonance Skill→Attack: +3 damage!' };
  if (c.lastType === 'Attack' && card.type === 'Skill')
    return { dmg: 0, block: 4, note: 'Resonance Attack→Skill: +4 Block!' };
  if (c.lastType === 'Power')
    return { dmg: 0, block: 0, note: 'Resonance: the Power echoes — draw 1.', draw: 1 };
  return { dmg: 0, block: 0, note: '' };
}

export function canPlay(run, card) {
  const c = run.combat;
  return c && !c.over && effective(card).cost <= c.energy;
}

export function playCard(run, handIndex, targetUid) {
  const c = run.combat;
  const card = c.hand[handIndex];
  if (!card || !canPlay(run, card)) return { ok: false };
  const e = effective(card);
  const alive = c.enemies.filter((x) => x.hp > 0);
  let targets = [];
  if (e.target === 'all') targets = alive;
  else if (e.target === 'one') {
    targets = [alive.find((x) => x.uid === targetUid) || alive[0]].filter(Boolean);
    if (!targets.length) return { ok: false };
  }
  c.energy -= e.cost;
  c.hand.splice(handIndex, 1);
  run.cardsPlayed += 1;
  const res = resonanceBonus(run, e);
  if (res.note) { c.resonance = res.note; log(run, res.note); }
  const events = [];

  if (e.dmg) {
    for (const t of targets) {
      const hits = e.hits || 1;
      for (let h = 0; h < hits; h++) {
        if (t.hp <= 0) break;
        let raw = e.dmg + c.strength + (h === 0 ? res.dmg : 0);
        if (c.weak > 0) raw = Math.floor(raw * 0.75);
        if (e.bonusVuln && t.vuln > 0) raw += e.bonusVuln;
        const wasAlive = t.hp > 0;
        const r = hurtEnemy(run, t, raw, e.pierce);
        events.push({ kind: 'hit', uid: t.uid, amount: r.dealt, blocked: r.blocked });
        if (wasAlive && t.hp <= 0 && e.goldOnKill) {
          run.gold += e.goldOnKill;
          log(run, `Gilded Edge pays out +${e.goldOnKill} gold.`);
        }
      }
      if (run.relics.includes('ironSpectacles') && !c.firstAttackDone && t.hp > 0) t.vuln += 1;
    }
    c.firstAttackDone = true;
  }
  for (const t of targets) {
    if (t.hp <= 0) continue;
    if (e.burn) t.burn += e.burn;
    if (e.vuln) t.vuln += e.vuln;
    if (e.weak) t.weak += e.weak;
  }
  if (e.block || res.block) {
    const gained = (e.block ? e.block + c.dex : 0) + res.block;
    c.block += gained;
    events.push({ kind: 'block', amount: gained });
  }
  if (e.draw) drawCards(run, e.draw);
  if (res.draw) drawCards(run, res.draw);
  if (e.energy) c.energy += e.energy;
  if (e.heal) run.hp = Math.min(run.maxHp, run.hp + e.heal);
  if (e.strength) c.strength += e.strength;
  if (e.dex) c.dex += e.dex;
  if (e.powerBurn) c.powerBurn += e.powerBurn;
  if (e.selfHurt) run.hp = Math.max(1, run.hp - e.selfHurt);

  log(run, `You play ${e.name}${e.upgraded ? '+' : ''}.`);
  c.lastType = e.type;
  if (e.exhaust || e.type === 'Power') c.exhaustPile.push(card);
  else c.discard.push(card);
  checkCombatEnd(run);
  return { ok: true, events, card: e };
}

export function endTurn(run) {
  const c = run.combat;
  if (!c || c.over) return { ok: false };
  c.discard.push(...c.hand);
  c.hand = [];
  const events = [];
  for (const enemy of c.enemies) {
    if (enemy.hp <= 0 || run.hp <= 0) continue;
    // Burn ticks before the enemy acts.
    if (enemy.burn > 0) {
      const r = hurtEnemy(run, enemy, enemy.burn, true);
      events.push({ kind: 'burn', uid: enemy.uid, amount: r.dealt });
      log(run, `${enemy.name} burns for ${r.dealt}.`);
      enemy.burn = Math.max(0, enemy.burn - 1);
      if (enemy.hp <= 0) continue;
    }
    enemy.block = 0;
    const m = enemy.intent;
    if (m.kind === 'attack') {
      const hits = m.hits || 1;
      for (let h = 0; h < hits; h++) {
        let raw = m.amt + enemy.strength;
        if (enemy.weak > 0) raw = Math.floor(raw * 0.75);
        if (c.vuln > 0) raw = Math.floor(raw * 1.5);
        const before = run.hp;
        hurtPlayer(run, raw, enemy.name);
        events.push({ kind: 'playerHit', amount: before - run.hp });
        if (run.hp <= 0) break;
      }
      if (m.burn) c.burn += m.burn;
      log(run, `${enemy.name} uses ${m.label}.`);
    } else if (m.kind === 'block') {
      enemy.block += m.amt;
      log(run, `${enemy.name} gains ${m.amt} Block (${m.label}).`);
    } else if (m.kind === 'buff') {
      enemy.strength += m.strength;
      log(run, `${enemy.name} gains ${m.strength} Strength (${m.label}).`);
    } else if (m.kind === 'burn') {
      c.burn += m.burn;
      log(run, `${enemy.name} sets you smouldering (${m.burn} Burn).`);
    } else if (m.kind === 'debuff') {
      if (m.weak) c.weak += m.weak;
      if (m.vuln) c.vuln += m.vuln;
      log(run, `${enemy.name}: ${m.label}.`);
    }
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    rollIntent(enemy, run.rng);
  }
  if (c.vuln > 0) c.vuln -= 1;
  if (c.weak > 0) c.weak -= 1;
  checkCombatEnd(run);
  if (!c.over && run.hp > 0) beginPlayerTurn(run);
  return { ok: true, events };
}

function checkCombatEnd(run) {
  const c = run.combat;
  if (!c || c.over) return;
  if (run.hp <= 0) { c.over = true; c.won = false; return; }
  if (c.enemies.every((e) => e.hp <= 0)) {
    c.over = true;
    c.won = true;
    run.fightsWon += 1;
    run.hp = Math.min(run.maxHp, run.hp + 3 + (run.relics.includes('mothJar') ? 3 : 0));
  }
}

export function combatRewards(run) {
  const c = run.combat;
  const elite = c.node.type === 'elite';
  const boss = c.node.type === 'boss';
  let gold = boss ? 0 : Math.round((elite ? 38 : 16) + run.rng() * 14);
  if (run.relics.includes('gildedQuill')) gold = Math.round(gold * 1.25);
  const choices = [];
  const pool = [...REWARD_POOL];
  while (choices.length < 3 && pool.length) {
    const i = Math.floor(run.rng() * pool.length);
    const id = pool.splice(i, 1)[0];
    choices.push(makeCard(id, run.rng() < 0.18));
  }
  let relic = null;
  if (elite || boss) {
    const unowned = Object.keys(RELICS).filter((r) => !run.relics.includes(r));
    if (unowned.length) relic = unowned[Math.floor(run.rng() * unowned.length)];
  }
  let potion = null;
  if (!boss && run.rng() < 0.4 && run.potions.length < 3) {
    const ids = Object.keys(POTIONS);
    potion = ids[Math.floor(run.rng() * ids.length)];
  }
  return { gold, choices, relic, potion };
}

export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return;
  run.relics.push(id);
  if (id === 'heavyBinding') {
    run.maxHp += 8;
    run.hp = Math.min(run.maxHp, run.hp + 8);
  }
  log(run, `Relic gained: ${RELICS[id].name}.`);
}

export function usePotion(run, index, targetUid) {
  const c = run.combat;
  const id = run.potions[index];
  if (!id) return { ok: false };
  if (id === 'tonic') run.hp = Math.min(run.maxHp, run.hp + 12);
  if (id === 'inkBomb' && c) {
    for (const e of c.enemies) if (e.hp > 0) hurtEnemy(run, e, 12, true);
    checkCombatEnd(run);
  }
  if (id === 'draught' && c) { c.energy += 2; drawCards(run, 2); }
  run.potions.splice(index, 1);
  log(run, `You use ${POTIONS[id].name}.`);
  return { ok: true };
}
