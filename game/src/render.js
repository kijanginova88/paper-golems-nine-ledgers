// render.js — every screen as HTML/SVG: title, branching map, battle with
// hand + energy + intents, reward, shop, rest, event and run endings.

import { effective, cardText, RELICS, POTIONS } from './cards.js';
import { intentText } from './enemies.js';
import { NODE_META, reachableIds, nodeById } from './map.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (ch) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function hpBar(hp, max, cls = '') {
  const pct = Math.max(0, Math.min(100, (hp / max) * 100));
  return `<div class="hpbar ${cls}"><div class="hpfill" style="width:${pct}%"></div><span>${hp} / ${max} HP</span></div>`;
}

function statusChips(entity, isPlayer = false) {
  const chips = [];
  if (entity.block > 0) chips.push(`<span class="chip block">🛡 ${entity.block} Block</span>`);
  if (entity.strength > 0) chips.push(`<span class="chip str">⬆ ${entity.strength} Strength</span>`);
  if (entity.dex > 0) chips.push(`<span class="chip str">✦ ${entity.dex} Dexterity</span>`);
  if (entity.vuln > 0) chips.push(`<span class="chip vuln">◎ ${entity.vuln} Vulnerable</span>`);
  if (entity.weak > 0) chips.push(`<span class="chip weak">☁ ${entity.weak} Weak</span>`);
  if (entity.burn > 0) chips.push(`<span class="chip burn">♨ ${entity.burn} Burn</span>`);
  if (isPlayer && entity.powerBurn > 0) chips.push(`<span class="chip burn">♨ Slow Ember ${entity.powerBurn}</span>`);
  return chips.length ? `<div class="chips">${chips.join('')}</div>` : '<div class="chips empty"></div>';
}

export function playerArt() {
  return `<svg viewBox="0 0 200 240" class="art" aria-label="The Archivist">
    <ellipse cx="100" cy="226" rx="58" ry="10" fill="rgba(0,0,0,.35)"/>
    <path d="M100 18 C58 34 48 82 54 128 L44 218 L156 218 L146 128 C152 82 142 34 100 18Z" fill="#2e4a5e"/>
    <path d="M100 18 C66 32 56 74 60 118 L140 118 C144 74 134 32 100 18Z" fill="#3d6478"/>
    <circle cx="100" cy="76" r="30" fill="#e8c39a"/>
    <path d="M68 70 C74 40 126 40 132 70 C118 56 82 56 68 70Z" fill="#22384a"/>
    <circle cx="89" cy="78" r="4" fill="#26303a"/><circle cx="111" cy="78" r="4" fill="#26303a"/>
    <path d="M90 94 Q100 100 110 94" stroke="#8a5a3b" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M62 122 Q100 142 138 122 L132 150 Q100 166 68 150Z" fill="#c8553d"/>
    <rect x="70" y="152" width="60" height="44" rx="6" fill="#7a4a2b"/>
    <rect x="70" y="152" width="60" height="14" rx="6" fill="#96603a"/>
    <rect x="92" y="164" width="16" height="12" rx="2" fill="#e9c46a"/>
    <path d="M146 128 L172 104" stroke="#e8c39a" stroke-width="11" stroke-linecap="round"/>
    <g class="lantern"><rect x="160" y="66" width="26" height="36" rx="5" fill="#3a2c1c"/>
    <rect x="165" y="72" width="16" height="24" rx="3" fill="#ffd97a"/>
    <circle cx="173" cy="84" r="17" fill="rgba(255,201,71,.35)"/>
    <path d="M164 66 Q173 52 182 66" stroke="#3a2c1c" stroke-width="4" fill="none"/></g>
    <path d="M54 132 L34 168" stroke="#e8c39a" stroke-width="11" stroke-linecap="round"/>
    <rect x="14" y="160" width="34" height="44" rx="4" fill="#8c2f39" transform="rotate(-12 31 182)"/>
    <rect x="20" y="166" width="22" height="32" fill="#f4ead5" transform="rotate(-12 31 182)"/>
  </svg>`;
}

export function enemyArt(enemy) {
  const h = enemy.hue;
  const body = `hsl(${h} 45% 62%)`, dark = `hsl(${h} 45% 34%)`, light = `hsl(${h} 70% 84%)`;
  const shadow = '<ellipse cx="100" cy="222" rx="56" ry="10" fill="rgba(0,0,0,.35)"/>';
  const eyes = '<circle cx="86" cy="92" r="6" fill="#221a2e"/><circle cx="114" cy="92" r="6" fill="#221a2e"/>';
  let inner = '';
  if (enemy.kind === 'moth') inner = `
    <ellipse cx="48" cy="96" rx="46" ry="66" fill="${light}" transform="rotate(24 48 96)"/>
    <ellipse cx="152" cy="96" rx="46" ry="66" fill="${light}" transform="rotate(-24 152 96)"/>
    <circle cx="44" cy="82" r="13" fill="${dark}"/><circle cx="156" cy="82" r="13" fill="${dark}"/>
    <ellipse cx="100" cy="132" rx="34" ry="66" fill="${body}"/>
    <path d="M84 66 Q66 30 44 26 M116 66 Q134 30 156 26" stroke="${dark}" stroke-width="6" fill="none" stroke-linecap="round"/>
    ${eyes}<path d="M88 112 Q100 104 112 112" stroke="#221a2e" stroke-width="4" fill="none"/>`;
  else if (enemy.kind === 'imp') inner = `
    <path d="M62 52 L40 14 L84 34 M138 52 L160 14 L116 34" fill="${dark}"/>
    <circle cx="100" cy="92" r="48" fill="${body}"/>${eyes}
    <path d="M76 118 Q100 140 124 118 L116 132 L104 120 L94 134 L84 120Z" fill="#fff"/>
    <path d="M58 142 Q100 166 142 142 L150 214 L50 214Z" fill="${dark}"/>
    <circle cx="100" cy="178" r="15" fill="${light}"/><path d="M100 163 v30 M85 178 h30" stroke="${dark}" stroke-width="4"/>`;
  else if (enemy.kind === 'golem') inner = `
    <rect x="42" y="58" width="116" height="150" rx="10" fill="#efe3c8"/>
    <rect x="42" y="58" width="20" height="150" fill="${dark}"/>
    ${[86, 112, 138, 164].map((y) => `<path d="M74 ${y} H146" stroke="#b9a888" stroke-width="5" stroke-linecap="round"/>`).join('')}
    <rect x="66" y="18" width="68" height="52" rx="8" fill="${light}"/>${eyes.replaceAll('92', '44')}
    <path d="M42 96 L10 156 M158 96 L190 156" stroke="#e3d3ae" stroke-width="24" stroke-linecap="round"/>
    <circle cx="100" cy="126" r="17" fill="none" stroke="${dark}" stroke-width="6"/>`;
  else if (enemy.kind === 'knight') inner = `
    <path d="M100 14 L152 52 L146 150 Q100 196 54 150 L48 52Z" fill="${body}"/>
    <path d="M100 14 L152 52 L146 150 Q100 196 54 150 L48 52Z" fill="none" stroke="${light}" stroke-width="7"/>
    <path d="M100 30 V168 M62 66 H138" stroke="${dark}" stroke-width="10"/>
    ${eyes}<path d="M146 60 Q186 110 168 196 L146 184 Q158 116 134 76Z" fill="#c8553d"/>
    <path d="M40 196 L66 120" stroke="#d9d9d9" stroke-width="9" stroke-linecap="round"/>`;
  else if (enemy.kind === 'spider') inner = `
    ${[0, 1, 2, 3].map((i) => `<path d="M66 ${110 + i * 22} L14 ${84 + i * 38} M134 ${110 + i * 22} L186 ${84 + i * 38}" stroke="${dark}" stroke-width="9" fill="none" stroke-linecap="round"/>`).join('')}
    <ellipse cx="100" cy="142" rx="52" ry="62" fill="${body}"/>
    <circle cx="100" cy="76" r="36" fill="${dark}"/>
    <circle cx="86" cy="72" r="7" fill="#ffe66d"/><circle cx="114" cy="72" r="7" fill="#ffe66d"/>
    <circle cx="72" cy="88" r="4" fill="#ffe66d"/><circle cx="128" cy="88" r="4" fill="#ffe66d"/>
    <path d="M84 96 L92 112 L100 98 L108 112 L116 96" stroke="#fff" stroke-width="5" fill="none"/>`;
  else if (enemy.kind === 'ghost') inner = `
    <path d="M48 214 L48 96 C48 40 152 40 152 96 L152 214 L128 192 L104 214 L80 192 L58 214Z" fill="${light}" opacity=".92"/>
    ${eyes}<ellipse cx="100" cy="122" rx="13" ry="20" fill="#221a2e"/>
    <rect x="66" y="146" width="68" height="42" rx="5" fill="${dark}"/>
    <path d="M76 160 H124 M76 174 H112" stroke="#f4ead5" stroke-width="5" stroke-linecap="round"/>
    <circle cx="152" cy="58" r="13" fill="#ffd97a"/>`;
  else if (enemy.kind === 'mimic') inner = `
    <path d="M34 84 Q100 40 166 84 L166 128 Q100 96 34 128Z" fill="${dark}"/>
    <path d="M34 128 Q100 96 166 128 L166 202 Q100 224 34 202Z" fill="${body}"/>
    ${[52, 76, 100, 124, 148].map((x) => `<path d="M${x} 112 L${x + 8} 142 L${x + 16} 110" fill="#fff"/>`).join('')}
    <circle cx="72" cy="70" r="8" fill="#ffe66d"/><circle cx="128" cy="70" r="8" fill="#ffe66d"/>
    <rect x="88" y="150" width="24" height="30" rx="4" fill="#e9c46a"/><circle cx="100" cy="162" r="5" fill="#5b4320"/>`;
  else inner = `
    <path d="M26 52 Q64 26 100 52 Q136 26 174 52 L174 206 Q136 182 100 206 Q64 182 26 206Z" fill="#efe3c8"/>
    <path d="M26 52 Q64 26 100 52 Q136 26 174 52 L174 206 Q136 182 100 206 Q64 182 26 206Z" fill="none" stroke="${dark}" stroke-width="9"/>
    <path d="M100 52 V206" stroke="${dark}" stroke-width="7"/>
    ${[86, 116, 146, 176].map((y) => `<path d="M42 ${y} H86 M114 ${y} H158" stroke="#b9a888" stroke-width="6" stroke-linecap="round"/>`).join('')}
    <circle cx="100" cy="104" r="34" fill="#fff"/><circle cx="100" cy="104" r="18" fill="${dark}"/>
    <circle cx="100" cy="104" r="8" fill="#12081f"/><circle cx="107" cy="96" r="4" fill="#fff"/>
    <path d="M58 34 L74 6 L94 30 L108 4 L124 30 L142 8 L146 40 Q100 20 58 34Z" fill="#e9c46a"/>`;
  return `<svg viewBox="0 0 200 240" class="art">${shadow}${inner}</svg>`;
}

export function cardHtml(card, opts = {}) {
  const c = effective(card);
  const cls = ['card', c.rarity, c.type.toLowerCase(), opts.selected ? 'selected' : '',
    opts.unplayable ? 'unplayable' : '', opts.big ? 'big' : ''].join(' ');
  const style = `--hue:${c.hue};${opts.rot !== undefined ? `--rot:${opts.rot}deg;--lift:${opts.lift || 0}px;` : ''}`;
  return `<button class="${cls}" style="${style}" data-action="${opts.action || 'play-card'}"
      data-i="${opts.index ?? ''}" data-uid="${card.uid}" ${opts.disabled ? 'disabled' : ''}
      aria-label="${esc(c.name)}, cost ${c.cost}. ${esc(cardText(c))}">
    <span class="cost">${c.cost}</span>
    ${opts.key ? `<span class="keyhint">${opts.key}</span>` : ''}
    <span class="card-art"><span class="card-icon">${c.icon}</span></span>
    <span class="card-name">${esc(c.name)}${c.upgraded ? '<em>+</em>' : ''}</span>
    <span class="card-type">${c.type} · ${c.rarity}</span>
    <span class="card-text">${esc(cardText(c))}</span>
  </button>`;
}

function topBar(run, ui) {
  const relics = run.relics.map((id) =>
    `<span class="relic" title="${esc(RELICS[id].name)}: ${esc(RELICS[id].text)}">${RELICS[id].icon}</span>`).join('');
  const potions = run.potions.map((id, i) =>
    `<button class="potion" data-action="potion" data-i="${i}" title="${esc(POTIONS[id].name)}: ${esc(POTIONS[id].text)}">${POTIONS[id].icon}</button>`).join('');
  return `<header class="topbar">
    <div class="brand">📚 PAPER GOLEM'S NINE LEDGERS</div>
    <div class="stat hp-stat">❤ ${run.hp}/${run.maxHp}</div>
    <div class="stat">🪙 ${run.gold} gold</div>
    <div class="stat">Floor ${Math.min(9, run.floor + 1)} / 9</div>
    <button class="stat link" data-action="deck">🂠 Deck ${run.deck.length}</button>
    <div class="relics">${relics || '<span class="dim">no relics yet</span>'}</div>
    <div class="potions">${potions}</div>
    <button class="icon-btn" data-action="map-peek" title="View map (M)">🗺</button>
    <button class="icon-btn" data-action="help" title="How to play (H)">?</button>
    <button class="icon-btn" data-action="mute" title="Sound on/off">${ui.muted ? '🔇' : '🔊'}</button>
  </header>`;
}

function libraryBackdrop() {
  const shelves = Array.from({ length: 7 }, (_, i) => {
    const books = Array.from({ length: 14 }, (_, j) =>
      `<i style="--bh:${88 + ((i * 31 + j * 17) % 58)}px;--bc:hsl(${(i * 53 + j * 37) % 360} 38% ${30 + (j % 4) * 7}%)"></i>`).join('');
    return `<div class="shelf" style="left:${i * 15 - 2}%">${books}</div>`;
  }).join('');
  return `<div class="backdrop"><div class="arches"></div>${shelves}<div class="water"></div><div class="motes"></div></div>`;
}

function battleHtml(run, ui) {
  const c = run.combat;
  const alive = c.enemies.filter((e) => e.hp > 0);
  const enemies = c.enemies.map((e) => `
    <button class="enemy ${e.hp <= 0 ? 'dead' : ''} ${ui.selected !== null ? 'targetable' : ''} ${e.boss ? 'boss' : ''}"
        data-action="target" data-uid="${e.uid}" ${e.hp <= 0 ? 'disabled' : ''}>
      ${e.hp > 0 ? `<span class="intent ${e.intent?.kind || ''}"><b>INTENT</b> ${esc(intentText(e))}<small>${esc(e.intent?.label || '')}</small></span>` : ''}
      ${enemyArt(e)}
      <span class="enemy-name">${esc(e.name)}${e.elite ? ' ♛' : ''}</span>
      ${hpBar(Math.max(0, e.hp), e.maxHp, 'enemy-hp')}
      ${statusChips(e)}
    </button>`).join('');
  const hand = c.hand.map((card, i) => {
    const mid = (c.hand.length - 1) / 2;
    return cardHtml(card, {
      index: i, key: i + 1, rot: (i - mid) * 4, lift: Math.abs(i - mid) * 7,
      selected: ui.selected === i,
      unplayable: effective(card).cost > c.energy,
    });
  }).join('');
  const floaters = (ui.floaters || []).map((f, i) =>
    `<span class="floater ${f.cls}" style="left:${f.x}%;top:${f.y}%;animation-delay:${i * 0.12}s">${esc(f.text)}</span>`).join('');
  return `${libraryBackdrop()}
  <main class="battle-screen">
    <div class="turn-banner">⚔ ${c.node.type === 'boss' ? 'BOSS — ' : c.node.type === 'elite' ? 'ELITE — ' : ''}Turn ${c.turn}
      ${c.resonance ? `<span class="resonance">${esc(c.resonance)}</span>` : '<span class="resonance dim">Resonance: Skill→Attack +3 dmg · Attack→Skill +4 Block</span>'}
    </div>
    <section class="combatants">
      <div class="player">
        ${playerArt()}
        <div class="enemy-name">The Archivist (you)</div>
        ${hpBar(run.hp, run.maxHp)}
        ${statusChips(c, true)}
      </div>
      <div class="versus">VS</div>
      <div class="enemies">${enemies}</div>
    </section>
    ${floaters}
    <section class="hand-zone">
      <div class="pile draw-pile" title="Draw pile"><span class="pile-cards">🂠</span><b>${c.drawPile.length}</b><small>DECK</small></div>
      <div class="energy" title="Energy: spend it to play cards">
        <span class="energy-orb">🕯</span><b>${c.energy}/${c.maxEnergy}</b><small>ENERGY</small>
      </div>
      <div class="hand">${hand || '<div class="empty-hand">Hand empty — end your turn (Enter)</div>'}</div>
      <div class="right-controls">
        <div class="pile discard-pile" title="Discard pile"><span class="pile-cards">🂡</span><b>${c.discard.length}</b><small>DISCARD</small></div>
        <button class="end-turn" data-action="end-turn">END TURN ⏎<small>${alive.length} ${alive.length === 1 ? 'enemy acts' : 'enemies act'} next</small></button>
      </div>
    </section>
    <aside class="battle-log">${run.log.slice(0, 3).map((l) => `<div>${esc(l)}</div>`).join('')}</aside>
    ${ui.selected !== null ? '<div class="target-hint">Choose a target enemy — or press Esc to cancel</div>' : ''}
  </main>`;
}

function mapHtml(run, ui) {
  const reach = reachableIds(run.floors, run.currentNodeId);
  const pos = (n) => ({ x: 8 + n.x * 84, y: 93 - n.row * 10.4 });
  let lines = '';
  for (const row of run.floors) for (const n of row) for (const nextId of n.next) {
    const up = nodeById(run.floors, nextId);
    const a = pos(n), b = pos(up);
    const active = reach.includes(nextId) && (run.currentNodeId === n.id || run.currentNodeId === null);
    lines += `<line x1="${a.x * 10}" y1="${a.y * 6}" x2="${b.x * 10}" y2="${b.y * 6}" class="${active ? 'path active' : 'path'}"/>`;
  }
  const nodes = run.floors.flat().map((n) => {
    const p = pos(n);
    const meta = NODE_META[n.type];
    const state = n.id === run.currentNodeId ? 'current' : n.done ? 'done' : reach.includes(n.id) ? 'open' : 'locked';
    return `<button class="map-node ${n.type} ${state}" style="left:${p.x}%;top:${p.y}%"
        data-action="map-node" data-id="${n.id}" ${state !== 'open' ? 'disabled' : ''}
        title="${esc(meta.label)} — ${esc(meta.hint)}">
      <span class="node-icon">${meta.icon}</span>
      <span class="node-label">${n.type === 'boss' ? 'BOSS ☠' : meta.label}</span>
    </button>`;
  }).join('');
  return `${libraryBackdrop()}
  <main class="map-screen">
    <div class="map-head">
      <h1>🗺 Map of the Flooded Archive</h1>
      <p>Choose your next room. Every road climbs to the boss — the run ends at <b>THE UNBOUND INDEX</b> on floor 9.
      ${ui.peek ? '<button class="small-btn" data-action="close-peek">Back to battle</button>' : ''}</p>
    </div>
    <div class="map-board">
      <svg class="map-lines" viewBox="0 0 1000 600" preserveAspectRatio="none">${lines}</svg>
      ${nodes}
      <div class="map-start">▲ you enter here · floor 1</div>
    </div>
    <aside class="map-legend">
      ${Object.entries(NODE_META).map(([k, m]) => `<div><span class="legend-icon ${k}">${m.icon}</span><span class="legend-text"><b>${m.label}</b><small>${m.hint}</small></span></div>`).join('')}
      <div class="deck-summary"><b>Your deck (${run.deck.length})</b><small>${run.deck.map((card) => esc(effective(card).name) + (card.upgraded ? '+' : '')).join(' · ')}</small></div>
    </aside>
  </main>`;
}

function titleHtml(run, ui) {
  const sample = run.deck.slice(0, 5).map((card, i) =>
    cardHtml(card, { index: i, rot: (i - 2) * 5, lift: Math.abs(i - 2) * 8, action: 'noop' })).join('');
  return `${libraryBackdrop()}
  <main class="title-screen">
    <div class="title-copy">
      <div class="eyebrow">A ROGUELIKE DECKBUILDER · 9 FLOORS · ONE BOSS</div>
      <h1>Paper Golem's<br><span>Nine Ledgers</span></h1>
      <p class="tagline">The archive flooded, and its books grew teeth. Build a deck of index cards,
      read every enemy <b>intent</b>, spend your candlelight <b>energy</b> wisely, and climb the
      branching map to burn the last page of <b>The Unbound Index</b>.</p>
      <div class="title-actions">
        <button class="primary-btn" data-action="start">▶ Start the run</button>
        <button class="ghost-btn" data-action="help">How to play</button>
      </div>
      <div class="feature-row">
        <span>🂠 24 cards to draft</span><span>⚔ intents you can plan against</span>
        <span>🗺 branching map</span><span>✦ Resonance combos</span><span>⌨ keyboard + mouse</span>
      </div>
      <p class="seed-line">Run seed ${run.seed} · every run shuffles a new map, deck draft and bestiary.</p>
    </div>
    <div class="title-stage">
      <div class="title-player">${playerArt()}</div>
      <div class="title-enemy">${enemyArt({ kind: 'golem', hue: 35 })}</div>
      <div class="title-intent">INTENT ⚔ 9<small>Chapter Slam</small></div>
      <div class="title-hand">${sample}</div>
      <div class="title-energy">🕯 <b>3/3</b><small>ENERGY</small></div>
    </div>
  </main>`;
}

function rewardHtml(run, ui) {
  const r = ui.reward;
  return `${libraryBackdrop()}
  <main class="panel-screen">
    <div class="panel reward-panel">
      <div class="eyebrow">VICTORY · FLOOR ${run.floor + 1} CLEARED</div>
      <h1>Choose a card for your deck</h1>
      <p class="reward-line">🪙 +${r.gold} gold${r.relic ? ` &nbsp;·&nbsp; Relic: <b>${RELICS[r.relic].icon} ${esc(RELICS[r.relic].name)}</b> — ${esc(RELICS[r.relic].text)}` : ''}${r.potion ? ` &nbsp;·&nbsp; Potion: <b>${POTIONS[r.potion].icon} ${esc(POTIONS[r.potion].name)}</b>` : ''}</p>
      <div class="reward-cards">${r.choices.map((card, i) =>
        cardHtml(card, { index: i, big: true, action: 'reward-card', key: i + 1 })).join('')}</div>
      <button class="ghost-btn" data-action="reward-skip">Skip — keep the deck lean</button>
      <p class="hint">Keys 1–3 pick a card. A smaller deck draws its best cards more often.</p>
    </div>
  </main>`;
}

function restHtml(run, ui) {
  if (ui.upgrading) {
    const cards = run.deck.map((card, i) => cardHtml(card, {
      index: i, action: 'upgrade-card', disabled: card.upgraded,
    })).join('');
    return `${libraryBackdrop()}<main class="panel-screen"><div class="panel wide-panel">
      <h1>🕯 Upgrade a card</h1><p>Sharpen one card forever. Upgraded cards gain bigger numbers.</p>
      <div class="deck-grid">${cards}</div>
      <button class="ghost-btn" data-action="rest-back">Back</button></div></main>`;
  }
  const heal = Math.floor(run.maxHp * 0.3);
  return `${libraryBackdrop()}<main class="panel-screen"><div class="panel">
    <div class="eyebrow">READING NOOK · FLOOR ${run.floor + 1}</div>
    <h1>Rest by candlelight</h1>
    <p>The water laps below. Your HP is <b>${run.hp}/${run.maxHp}</b>.</p>
    <div class="choice-row">
      <button class="choice-card" data-action="rest-heal"><span>✚</span><b>Rest</b><small>Heal ${heal} HP (30%)</small></button>
      <button class="choice-card" data-action="rest-upgrade"><span>✎</span><b>Annotate</b><small>Upgrade a card in your deck</small></button>
    </div></div></main>`;
}

function shopHtml(run, ui) {
  const s = ui.shop;
  const cards = s.cards.map((item, i) => `
    <div class="shop-item">${cardHtml(item.card, { index: i, action: 'shop-card', disabled: item.sold || run.gold < item.price })}
    <div class="price">${item.sold ? 'SOLD' : '🪙 ' + item.price}</div></div>`).join('');
  return `${libraryBackdrop()}<main class="panel-screen"><div class="panel wide-panel">
    <div class="eyebrow">THE BOOKSELLER · FLOOR ${run.floor + 1}</div>
    <h1>“Mind the damp, Archivist.”</h1>
    <p>You have <b>🪙 ${run.gold} gold</b>. Cards, a relic, a potion — or pay to tear a card out of your deck.</p>
    <div class="shop-row">${cards}
      ${s.relic ? `<div class="shop-item"><button class="relic-card" data-action="shop-relic" ${s.relicSold || run.gold < s.relicPrice ? 'disabled' : ''}>
        <span>${RELICS[s.relic].icon}</span><b>${esc(RELICS[s.relic].name)}</b><small>${esc(RELICS[s.relic].text)}</small></button>
        <div class="price">${s.relicSold ? 'SOLD' : '🪙 ' + s.relicPrice}</div></div>` : ''}
      ${s.potion ? `<div class="shop-item"><button class="relic-card" data-action="shop-potion" ${s.potionSold || run.gold < s.potionPrice ? 'disabled' : ''}>
        <span>${POTIONS[s.potion].icon}</span><b>${esc(POTIONS[s.potion].name)}</b><small>${esc(POTIONS[s.potion].text)}</small></button>
        <div class="price">${s.potionSold ? 'SOLD' : '🪙 ' + s.potionPrice}</div></div>` : ''}
    </div>
    <div class="choice-row">
      <button class="ghost-btn" data-action="shop-remove" ${run.gold < s.removePrice ? 'disabled' : ''}>✄ Remove a card from your deck — 🪙 ${s.removePrice}</button>
      <button class="primary-btn" data-action="leave-room">Leave the shop → map</button>
    </div></div></main>`;
}

function removeHtml(run) {
  const cards = run.deck.map((card, i) => cardHtml(card, { index: i, action: 'remove-card' })).join('');
  return `${libraryBackdrop()}<main class="panel-screen"><div class="panel wide-panel">
    <h1>✄ Tear out a card</h1><p>Removing weak cards makes every draw stronger.</p>
    <div class="deck-grid">${cards}</div>
    <button class="ghost-btn" data-action="shop-back">Back to shop</button></div></main>`;
}

function eventHtml(run, ui) {
  const ev = ui.event;
  return `${libraryBackdrop()}<main class="panel-screen"><div class="panel">
    <div class="eyebrow">STRANGE SHELF · FLOOR ${run.floor + 1}</div>
    <h1>${esc(ev.title)}</h1><p class="event-text">${esc(ev.text)}</p>
    <div class="choice-row">${ev.choices.map((ch, i) =>
      `<button class="choice-card" data-action="event-choice" data-i="${i}"><span>${ch.icon}</span><b>${esc(ch.label)}</b><small>${esc(ch.hint)}</small></button>`).join('')}
    </div></div></main>`;
}

function endHtml(run, ui, won) {
  return `${libraryBackdrop()}<main class="panel-screen"><div class="panel end-panel">
    <div class="eyebrow">${won ? 'THE LAST PAGE BURNS' : 'THE WATER TAKES ANOTHER READER'}</div>
    <h1>${won ? '🏆 You unbound the Index!' : '☠ The run ends here'}</h1>
    <p>${won
      ? 'Dawn comes through the broken dome. The nine ledgers close, the golems fold themselves flat, and your deck is shelved under “Victories”.'
      : `Your lantern gutters out on floor ${run.floor + 1}. Somewhere above, the Index turns a page and waits for the next Archivist.`}</p>
    <div class="stats-grid">
      <div><b>${run.fightsWon}</b><small>fights won</small></div>
      <div><b>${run.cardsPlayed}</b><small>cards played</small></div>
      <div><b>${run.damageDealt}</b><small>damage dealt</small></div>
      <div><b>${run.deck.length}</b><small>cards in deck</small></div>
      <div><b>${run.relics.length}</b><small>relics</small></div>
      <div><b>${run.gold}</b><small>gold left</small></div>
    </div>
    <div class="deck-summary"><b>Final deck</b><small>${run.deck.map((card) => esc(effective(card).name) + (card.upgraded ? '+' : '')).join(' · ')}</small></div>
    <button class="primary-btn" data-action="new-run">↻ New run, new shuffle</button>
  </div></main>`;
}

function overlays(run, ui) {
  let html = '';
  if (ui.help) html += `<div class="overlay"><div class="panel help-panel">
    <h1>How to play</h1>
    <ul>
      <li><b>Goal:</b> climb 9 floors of the branching map and defeat THE UNBOUND INDEX.</li>
      <li><b>Energy 🕯</b> refills to 3 each turn. Cards cost energy; you draw 5 each turn.</li>
      <li><b>Intents</b> above enemies show exactly what they will do next — block the big hits, race the buffs.</li>
      <li><b>Block 🛡</b> absorbs damage, then fades at the start of your turn.</li>
      <li><b>Statuses:</b> Vulnerable takes +50% damage, Weak deals −25%, Burn ticks each turn.</li>
      <li><b>Resonance ✦</b> Skill→Attack deals +3, Attack→Skill gains +4 Block, after a Power you draw 1.</li>
      <li><b>Draft</b> a card after every fight (or skip), win relics from elites, rest, shop, and choose your road.</li>
      <li><b>Keys:</b> 1–9 play/select a card, Enter/E ends the turn, M views the map, H help, Esc cancels.</li>
    </ul>
    <button class="primary-btn" data-action="close-help">Back to the archive</button></div></div>`;
  if (ui.deckOpen) html += `<div class="overlay"><div class="panel wide-panel">
    <h1>🂠 Your deck (${run.deck.length} cards)</h1>
    <div class="deck-grid">${run.deck.map((card, i) => cardHtml(card, { index: i, action: 'noop' })).join('')}</div>
    <button class="primary-btn" data-action="close-deck">Close</button></div></div>`;
  return html;
}

export function renderApp(run, ui) {
  let body = '';
  if (ui.screen === 'title') body = titleHtml(run, ui);
  else if (ui.screen === 'map') body = mapHtml(run, ui);
  else if (ui.screen === 'battle') body = ui.peek ? mapHtml(run, ui) : battleHtml(run, ui);
  else if (ui.screen === 'reward') body = rewardHtml(run, ui);
  else if (ui.screen === 'rest') body = restHtml(run, ui);
  else if (ui.screen === 'shop') body = ui.removing ? removeHtml(run) : shopHtml(run, ui);
  else if (ui.screen === 'event') body = eventHtml(run, ui);
  else if (ui.screen === 'victory') body = endHtml(run, ui, true);
  else if (ui.screen === 'defeat') body = endHtml(run, ui, false);
  const bar = ui.screen === 'title' ? '' : topBar(run, ui);
  return `${bar}${body}${overlays(run, ui)}`;
}
