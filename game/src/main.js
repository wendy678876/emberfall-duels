// Emberfall Duels — an original card game of the Ashen Court.
// You duel the Cinder Regent: spend ember (mana) to summon creatures and cast
// spells, trade on the board, and burn the Regent's 30 life down before yours
// runs out. Guard must be attacked first; Swift creatures strike at once;
// Drain heals your hero for the damage dealt. Mouse or keyboard, fully offline.

const app = document.getElementById('app');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // title | play | win | loss (screenshot scenes)
let seed = Number(params.get('seed') || 0) || (Math.random() * 1e9) | 0;
function rng() { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (a) => a[(rng() * a.length) | 0];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
const sleep = (ms) => new Promise((r) => setTimeout(r, SHOT ? 0 : ms));

// ---------------- card pool (all names, art glyphs and text are original) ----------------
// clan: ember/tide/thorn/stone. kind: creature | spell. kw: guard/swift/drain.
// cry: battlecry {dmg|heal|draw}. spell: {dmg|heal|draw|nova} (dmg needs a target).
const POOL = [
  { id:'imp',    name:'Cinder Imp',       clan:'ember', glyph:'♞', cost:1, atk:2, hp:1, text:'A spark with opinions.' },
  { id:'acolyte',name:'Ash Acolyte',      clan:'ember', glyph:'♜', cost:2, atk:2, hp:3, text:'Tends the court’s cold hearths.' },
  { id:'hound',  name:'Ember Hound',      clan:'ember', glyph:'♟', cost:2, atk:3, hp:2, kw:'swift', text:'<b>Swift.</b> Can attack at once.' },
  { id:'pyre',   name:'Pyre Herald',      clan:'ember', glyph:'♝', cost:3, atk:3, hp:3, cry:{dmg:1}, text:'<b>Arrival:</b> deal 1 damage to the enemy hero.' },
  { id:'knight', name:'Coal Knight',      clan:'stone', glyph:'♞', cost:3, atk:2, hp:5, kw:'guard', text:'<b>Guard.</b> Enemies must attack this first.' },
  { id:'sprite', name:'Mist Sprite',      clan:'tide',  glyph:'♟', cost:1, atk:1, hp:2, cry:{draw:1}, text:'<b>Arrival:</b> draw a card.' },
  { id:'siren',  name:'Lowtide Siren',    clan:'tide',  glyph:'♛', cost:3, atk:2, hp:4, kw:'drain', text:'<b>Drain.</b> Damage it deals heals your hero.' },
  { id:'warden', name:'Reef Warden',      clan:'tide',  glyph:'♜', cost:4, atk:3, hp:6, kw:'guard', text:'<b>Guard.</b> Enemies must attack this first.' },
  { id:'sapling',name:'Thorn Sapling',    clan:'thorn', glyph:'♟', cost:2, atk:1, hp:4, cry:{heal:3}, text:'<b>Arrival:</b> restore 3 life to your hero.' },
  { id:'stalker',name:'Bramble Stalker',  clan:'thorn', glyph:'♞', cost:4, atk:5, hp:3, kw:'swift', text:'<b>Swift.</b> Can attack at once.' },
  { id:'elder',  name:'Grove Elder',      clan:'thorn', glyph:'♝', cost:5, atk:4, hp:7, cry:{heal:4}, text:'<b>Arrival:</b> restore 4 life to your hero.' },
  { id:'golem',  name:'Basalt Golem',     clan:'stone', glyph:'♜', cost:5, atk:5, hp:6, text:'It remembers being a mountain.' },
  { id:'vampire',name:'Cinder Revenant',  clan:'ember', glyph:'♛', cost:5, atk:4, hp:5, kw:'drain', text:'<b>Drain.</b> Damage it deals heals your hero.' },
  { id:'dragon', name:'Ashfall Wyrm',     clan:'ember', glyph:'♚', cost:7, atk:7, hp:7, cry:{dmg:2}, text:'<b>Arrival:</b> deal 2 damage to the enemy hero.' },
  { id:'levi',   name:'Drowned Leviathan',clan:'tide',  glyph:'♚', cost:8, atk:8, hp:9, kw:'guard', text:'<b>Guard.</b> Enemies must attack this first.' },
  { id:'bolt',   name:'Kindled Bolt',     clan:'ember', glyph:'✦', cost:2, kind:'spell', spell:{dmg:3}, text:'Deal 3 damage to any creature or hero.' },
  { id:'rain',   name:'Ashen Rain',       clan:'tide',  glyph:'✧', cost:4, kind:'spell', spell:{nova:2}, text:'Deal 2 damage to all enemy creatures.' },
  { id:'feast',  name:'Hearth Feast',     clan:'thorn', glyph:'❀', cost:3, kind:'spell', spell:{heal:6,draw:1}, text:'Restore 6 life. Draw a card.' },
  { id:'omen',   name:'Read the Omens',   clan:'stone', glyph:'☾', cost:2, kind:'spell', spell:{draw:2}, text:'Draw 2 cards.' },
  { id:'surge',  name:'Ember Surge',      clan:'ember', glyph:'✦', cost:5, kind:'spell', spell:{dmg:5}, text:'Deal 5 damage to any creature or hero.' },
];
const byId = Object.fromEntries(POOL.map((c) => [c.id, c]));
let uid = 1;
function makeCard(id) { const d = byId[id]; return { ...d, uid: uid++, curHp: d.hp || 0, ready: false, sick: true }; }
function buildDeck() {
  const ids = [];
  for (const c of POOL) { ids.push(c.id); if (c.cost <= 4) ids.push(c.id); }
  return shuffle(ids).slice(0, 30).map(makeCard);
}

// ---------------- state ----------------
let S = null;
function newGame() {
  uid = 1;
  S = {
    screen: 'title', turn: 1, active: 'you', busy: false, over: null,
    you:  { hp: 30, maxHp: 30, mana: 0, maxMana: 0, deck: buildDeck(), hand: [], board: [], fatigue: 0 },
    foe:  { hp: 30, maxHp: 30, mana: 0, maxMana: 0, deck: buildDeck(), hand: [], board: [], fatigue: 0 },
    sel: null, // {type:'attacker'|'spell', uid}
    log: [], stats: { played: 0, slain: 0, dealt: 0 },
    banner: null,
  };
  for (let i = 0; i < 4; i++) draw('you', true);
  for (let i = 0; i < 4; i++) draw('foe', true);
}
function draw(who, silent) {
  const p = S[who];
  if (!p.deck.length) { p.fatigue++; hurtHero(who, p.fatigue); log(`${who === 'you' ? 'You' : 'The Regent'} draw${who === 'you' ? '' : 's'} ash — ${p.fatigue} fatigue damage.`); return; }
  if (p.hand.length >= 8) { p.deck.pop(); if (!silent) log('A card burns away — hand is full.'); return; }
  p.hand.push(p.deck.pop());
}
function log(msg) { S.log.unshift(msg); S.log = S.log.slice(0, 7); }
function announce(msg) { statusEl.textContent = msg; }

// ---------------- sound (synthesized, no files) ----------------
let audio = null, muted = false;
function tone(freq, dur = 0.12, type = 'triangle', vol = 0.12, slide = 0) {
  if (muted || SHOT) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audio.currentTime + dur);
    g.gain.setValueAtTime(vol, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* silent */ }
}
const sfx = {
  play: () => { tone(392, .1); setTimeout(() => tone(587, .14), 60); },
  hit: () => tone(160, .16, 'sawtooth', .1, -90),
  die: () => tone(300, .3, 'sawtooth', .08, -240),
  draw: () => tone(660, .07, 'sine', .06, 220),
  turn: () => tone(523, .16, 'triangle', .1),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .3), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, .34), i * 170)),
};

// ---------------- combat helpers ----------------
const other = (w) => (w === 'you' ? 'foe' : 'you');
function hurtHero(who, n) { if (n > 0) { S[who].hp -= n; if (who === 'foe') S.stats.dealt += n; } }
function healHero(who, n) { S[who].hp = Math.min(S[who].maxHp, S[who].hp + n); }
function cleanup() {
  for (const w of ['you', 'foe']) {
    const dead = S[w].board.filter((m) => m.curHp <= 0);
    for (const d of dead) { log(`${d.name} is unmade.`); if (w === 'foe') S.stats.slain++; }
    if (dead.length) sfx.die();
    S[w].board = S[w].board.filter((m) => m.curHp > 0);
  }
  if (!S.over) {
    if (S.foe.hp <= 0 && S.you.hp <= 0) S.over = 'loss';
    else if (S.foe.hp <= 0) S.over = 'win';
    else if (S.you.hp <= 0) S.over = 'loss';
    if (S.over) { S.screen = S.over; if (S.over === 'win') sfx.win(); else sfx.lose(); }
  }
}
function damageTarget(srcWho, target, n) {
  // target: {who, uid|null for hero}
  if (target.uid == null) { hurtHero(target.who, n); floatText(target.who, null, `-${n}`); }
  else {
    const m = S[target.who].board.find((x) => x.uid === target.uid);
    if (m) { m.curHp -= n; floatText(target.who, m.uid, `-${n}`); }
  }
}
function attack(who, attackerUid, target) {
  const atk = S[who].board.find((m) => m.uid === attackerUid);
  if (!atk || !atk.ready) return;
  atk.ready = false;
  const el = document.querySelector(`[data-minion="${attackerUid}"]`);
  if (el) { el.style.setProperty('--dir', who === 'you' ? '-30px' : '30px'); el.classList.add('attacking'); }
  sfx.hit();
  damageTarget(who, target, atk.atk);
  if (atk.kw === 'drain' && atk.atk > 0) { healHero(who, atk.atk); floatText(who, null, `+${atk.atk}`, true); }
  if (target.uid != null) {
    const def = S[target.who].board.find((m) => m.uid === target.uid);
    if (def) { atk.curHp -= def.atk; log(`${atk.name} strikes ${def.name} (${atk.atk} vs ${def.atk}).`); }
  } else log(`${atk.name} strikes ${target.who === 'foe' ? 'the Cinder Regent' : 'you'} for ${atk.atk}.`);
  cleanup();
}
function legalTargets(who) {
  const foe = S[other(who)];
  const guards = foe.board.filter((m) => m.kw === 'guard');
  const pool = guards.length ? guards : foe.board;
  const t = pool.map((m) => ({ who: other(who), uid: m.uid }));
  if (!guards.length) t.push({ who: other(who), uid: null });
  return t;
}
function playCard(who, cardUid, target) {
  const p = S[who];
  const i = p.hand.findIndex((c) => c.uid === cardUid);
  if (i < 0) return false;
  const card = p.hand[i];
  if (card.cost > p.mana) return false;
  if (card.kind !== 'spell' && p.board.length >= 5) return false;
  p.mana -= card.cost; p.hand.splice(i, 1);
  if (who === 'you') S.stats.played++;
  sfx.play();
  if (card.kind === 'spell') {
    log(`${who === 'you' ? 'You cast' : 'The Regent casts'} ${card.name}.`);
    const s = card.spell;
    if (s.dmg && target) damageTarget(who, target, s.dmg);
    if (s.nova) for (const m of [...S[other(who)].board]) { m.curHp -= s.nova; floatText(other(who), m.uid, `-${s.nova}`); }
    if (s.heal) { healHero(who, s.heal); floatText(who, null, `+${s.heal}`, true); }
    if (s.draw) for (let k = 0; k < s.draw; k++) draw(who);
  } else {
    card.curHp = card.hp; card.sick = card.kw !== 'swift'; card.ready = card.kw === 'swift';
    card.justPlayed = true;
    p.board.push(card);
    log(`${who === 'you' ? 'You summon' : 'The Regent summons'} ${card.name} (${card.atk}/${card.hp}).`);
    const c = card.cry || {};
    if (c.dmg) { hurtHero(other(who), c.dmg); floatText(other(who), null, `-${c.dmg}`); }
    if (c.heal) { healHero(who, c.heal); floatText(who, null, `+${c.heal}`, true); }
    if (c.draw) for (let k = 0; k < c.draw; k++) draw(who);
  }
  cleanup();
  return true;
}
function startTurn(who) {
  const p = S[who];
  p.maxMana = Math.min(10, p.maxMana + 1); p.mana = p.maxMana;
  for (const m of p.board) { m.sick = false; m.ready = true; }
  draw(who); sfx.draw();
  S.active = who; S.sel = null;
  if (who === 'you') { S.turn++; S.banner = `Turn ${S.turn}`; sfx.turn(); }
  else S.banner = 'Regent’s Turn';
  cleanup();
}

// ---------------- the Cinder Regent (AI) ----------------
async function foeTurn() {
  S.busy = true; render(); await sleep(750);
  // play cards: biggest affordable first; spells when they matter
  let guard = 0;
  while (!S.over && guard++ < 12) {
    const p = S.foe;
    const playable = p.hand.filter((c) => c.cost <= p.mana && (c.kind === 'spell' || p.board.length < 5));
    if (!playable.length) break;
    playable.sort((a, b) => b.cost - a.cost);
    let acted = false;
    for (const c of playable) {
      if (c.kind === 'spell') {
        const s = c.spell;
        if (s.nova && S.you.board.length < 2) continue;
        if (s.heal && p.hp > 22 && !s.draw) continue;
        let target = null;
        if (s.dmg) {
          const killable = S.you.board.filter((m) => m.curHp <= s.dmg).sort((a, b) => b.atk - a.atk)[0];
          if (killable) target = { who: 'you', uid: killable.uid };
          else if (S.you.hp <= s.dmg) target = { who: 'you', uid: null };
          else if (c.cost >= 5 && S.you.board.length) target = { who: 'you', uid: [...S.you.board].sort((a, b) => b.atk - a.atk)[0].uid };
          else continue;
        }
        playCard('foe', c.uid, target); acted = true;
      } else { playCard('foe', c.uid); acted = true; }
      if (acted) break;
    }
    if (!acted) break;
    render(); await sleep(620);
  }
  // attack: guards first (forced), favourable trades, else face; lethal check
  for (const m of [...S.foe.board]) {
    if (S.over) break;
    if (!m.ready || m.atk <= 0) continue;
    const targets = legalTargets('foe');
    const face = targets.find((t) => t.uid == null);
    const minions = targets.filter((t) => t.uid != null)
      .map((t) => S.you.board.find((x) => x.uid === t.uid)).filter(Boolean);
    let choice = null;
    const lethal = S.foe.board.filter((x) => x.ready).reduce((s, x) => s + x.atk, 0);
    if (face && lethal >= S.you.hp) choice = face;
    else {
      const good = minions.filter((d) => d.curHp <= m.atk && (d.atk >= m.curHp || d.atk >= 3))
        .sort((a, b) => b.atk - a.atk)[0];
      if (good) choice = { who: 'you', uid: good.uid };
      else if (!face && minions.length) choice = { who: 'you', uid: minions.sort((a, b) => a.curHp - b.curHp)[0].uid };
      else choice = face || (minions[0] && { who: 'you', uid: minions[0].uid });
    }
    if (choice) { attack('foe', m.uid, choice); render(); await sleep(560); }
  }
  S.busy = false;
  if (!S.over) { startTurn('you'); }
  render();
}

// ---------------- rendering ----------------
const CLAN = { ember: 'Ember', tide: 'Tide', thorn: 'Thorn', stone: 'Stone' };
function cardHTML(c, opts = {}) {
  const playable = opts.playable ? ' playable' : '';
  const un = opts.unplayable ? ' unplayable' : '';
  const sel = opts.sel ? ' sel' : '';
  const stats = c.kind === 'spell' ? '' :
    `<div class="atk" title="Attack">${c.atk}</div><div class="chp${c.curHp < c.hp ? ' hurt' : ''}" title="Health">${opts.board ? c.curHp : c.hp}</div>`;
  return `<div class="card ${c.clan}${opts.board ? ' minion' : ''}${playable}${un}${sel}${opts.extra || ''}"
    ${opts.board ? `data-minion="${c.uid}"` : `data-hand="${c.uid}"`} role="button" tabindex="-1"
    aria-label="${c.name}, cost ${c.cost}${c.kind === 'spell' ? ', spell' : `, ${c.atk} attack, ${opts.board ? c.curHp : c.hp} health`}">
    <div class="cost" title="Ember cost">${c.cost}</div>
    ${opts.key ? `<div class="key">${opts.key}</div>` : ''}
    <div class="art">${c.glyph}</div>
    <div class="cname">${c.name}</div>
    <div class="ctype">${CLAN[c.clan]} ${c.kind === 'spell' ? 'Spell' : 'Creature'}</div>
    <div class="ctext">${c.text}</div>${stats}</div>`;
}
function heroHTML(who) {
  const p = S[who];
  const targetable = S.sel && legalTargets('you').some((t) => t.who === who && t.uid == null) && who === 'foe';
  const gems = Array.from({ length: p.maxMana }, (_, i) =>
    `<span class="${i < p.mana ? '' : 'spent'}">◆</span>`).join('') || '<span class="spent">◆</span>';
  return `<div class="hero ${who === 'foe' ? 'foe' : 'you'}${targetable ? ' targetable' : ''}" data-hero="${who}">
    <div class="face">${who === 'foe' ? '♚' : '♞'}</div>
    <div><div class="name">${who === 'foe' ? 'The Cinder Regent' : 'You, the Ashen Challenger'}</div>
    <div class="title">${who === 'foe' ? 'Keeper of the Cold Throne' : 'Turn ' + S.turn}</div></div>
    <div class="hp${p.hp <= 10 ? ' low' : ''}"><span class="heart">♥</span>${Math.max(0, p.hp)}<span style="font-size:15px;color:var(--dim)">/${p.maxHp}</span></div>
    <div class="mana"><div class="gems">${gems}</div><div class="lbl">Ember ${p.mana}/${p.maxMana}</div></div>
    <div class="deckinfo">Deck <b>${p.deck.length}</b><br>Hand <b>${p.hand.length}</b></div>
  </div>`;
}
function boardHTML(who) {
  const p = S[who];
  if (!p.board.length) return `<div class="empty-slot">${who === 'foe' ? '— the Regent’s court is empty —' : '— summon creatures to your court —'}</div>`;
  const targets = S.sel ? legalTargets('you') : [];
  return p.board.map((m) => {
    let extra = '';
    if (who === 'you' && m.ready && S.active === 'you' && !S.busy) extra += ' ready';
    if (who === 'you' && !m.ready) extra += ' spent';
    if (who === 'foe' && targets.some((t) => t.uid === m.uid)) extra += ' targetable';
    if (m.justPlayed) extra += ' pop';
    return cardHTML(m, { board: true, extra });
  }).join('');
}
function floatText(who, uid, text, heal) {
  requestAnimationFrame(() => {
    const el = uid == null
      ? document.querySelector(`[data-hero="${who}"]`)
      : document.querySelector(`[data-minion="${uid}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const d = document.createElement('div');
    d.className = 'dmg' + (heal ? ' heal' : ''); d.textContent = text;
    d.style.left = (r.left + r.width / 2 - 20) + 'px'; d.style.top = (r.top + 6) + 'px';
    document.body.appendChild(d); setTimeout(() => d.remove(), 1050);
    el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 420);
  });
}
function render() {
  for (const w of ['you', 'foe']) for (const m of S[w].board) setTimeout(() => { m.justPlayed = false; }, 400);
  if (S.screen === 'title') return renderTitle();
  if (S.screen === 'win' || S.screen === 'loss') return renderEnd();
  const foeBacks = S.foe.hand.map((_, i) =>
    `<div class="cardback" style="--r:${(i - (S.foe.hand.length - 1) / 2) * 5}deg">♚</div>`).join('');
  const hand = S.you.hand.map((c, i) => cardHTML(c, {
    key: i + 1,
    playable: S.active === 'you' && !S.busy && c.cost <= S.you.mana && (c.kind === 'spell' || S.you.board.length < 5),
    unplayable: c.cost > S.you.mana,
    sel: S.sel && S.sel.uid === c.uid,
  })).join('');
  const prompt = S.sel
    ? (S.sel.type === 'spell' ? 'Choose a target for your spell — or press Esc' : 'Choose who to strike — Guards first — or press Esc')
    : (S.active === 'you' && !S.busy ? 'Play a glowing card, click a green creature to attack, then End Turn' : '');
  app.innerHTML = `
  ${S.banner ? `<div class="turnbanner">${S.banner}</div>` : ''}
  <div class="log"><b>Court Chronicle</b>${S.log.map((l, i) => `<div class="${i > 3 ? 'old' : ''}">${l}</div>`).join('') || '<div>The duel begins.</div>'}</div>
  <div class="table">
    <div class="side">${heroHTML('foe')}<div class="foe-hand">${foeBacks}</div></div>
    <div class="board">${boardHTML('foe')}</div>
    <div class="board">${boardHTML('you')}</div>
    <div class="handrow">
      <div>${heroHTML('you')}</div>
      <div class="hand">${hand || '<div class="empty-slot">— your hand is empty —</div>'}</div>
      <div class="controls">
        <button class="btn" id="endturn" ${S.active !== 'you' || S.busy ? 'disabled' : ''}>End Turn ⏎</button>
        <div class="hint"><kbd>1</kbd>–<kbd>8</kbd> play · <kbd>E</kbd> end · <kbd>M</kbd> ${muted ? 'unmute' : 'mute'}</div>
      </div>
    </div>
  </div>
  ${prompt ? `<div class="prompt">${prompt}</div>` : ''}`;
  if (S.banner) { const b = S.banner; setTimeout(() => { if (S.banner === b) { S.banner = null; const el = document.querySelector('.turnbanner'); if (el) el.remove(); } }, 1550); }
  const et = document.getElementById('endturn');
  if (et) et.onclick = endTurn;
  announce(`Your life ${S.you.hp}, Regent life ${S.foe.hp}, ember ${S.you.mana} of ${S.you.maxMana}.`);
}
function renderTitle() {
  const fan = ['dragon', 'siren', 'knight', 'bolt'].map((id) => cardHTML(makeCard(id))).join('');
  app.innerHTML = `<div class="screen">
    <div class="sub">A card duel of the Ashen Court</div>
    <h1>EMBERFALL<br>DUELS</h1>
    <div class="fan">${fan}</div>
    <p class="lore">The Cinder Regent holds the Cold Throne at 30 life. Spend ember, summon your court,
    trade wisely — and burn the throne down before your own ashes scatter.</p>
    <div class="rules">
      <div class="rule"><b>◆ Ember &amp; Cards</b><span>Each turn you gain an ember crystal (up to 10) and draw. Click a glowing card — or press <kbd>1</kbd>–<kbd>8</kbd> — to play it.</span></div>
      <div class="rule"><b>♞ Attack</b><span>Green-rimmed creatures can strike: click one, then its target. <b>Guard</b> must be attacked first; <b>Swift</b> strikes at once; <b>Drain</b> heals you.</span></div>
      <div class="rule"><b>♥ Victory</b><span>Reduce the Regent to 0 life. Beware fatigue when your deck runs dry — and the Regent plays to kill.</span></div>
    </div>
    <button class="btn" id="start">Begin the Duel</button>
    <div class="hint">Mouse or keyboard · <kbd>Enter</kbd> start · <kbd>E</kbd> end turn · <kbd>Esc</kbd> cancel · <kbd>M</kbd> mute · plays offline</div>
  </div>`;
  document.getElementById('start').onclick = startDuel;
}
function renderEnd() {
  const win = S.screen === 'win';
  app.innerHTML = `<div class="screen">
    <div class="sub">${win ? 'The Cold Throne is yours' : 'Your ashes scatter on the wind'}</div>
    <div class="big-result ${win ? 'win-text' : 'loss-text'}">${win ? 'VICTORY' : 'DEFEAT'}</div>
    <p class="lore">${win
      ? 'The Regent bows over a guttering crown. The court of embers names you its new keeper — until the next challenger knocks.'
      : 'The Regent’s court stands over cooling cinders. Shuffle, challenger: the throne has buried better duelists than you.'}</p>
    <div class="stats">
      <div class="stat"><b>${S.turn}</b><span>Turns</span></div>
      <div class="stat"><b>${S.stats.played}</b><span>Cards played</span></div>
      <div class="stat"><b>${S.stats.slain}</b><span>Foes unmade</span></div>
      <div class="stat"><b>${Math.max(0, S.you.hp)} ♥</b><span>Your life left</span></div>
      <div class="stat"><b>${Math.max(0, S.foe.hp)} ♥</b><span>Regent life left</span></div>
    </div>
    <button class="btn" id="again">Duel Again</button>
    <div class="hint">Press <kbd>R</kbd> or <kbd>Enter</kbd> for a rematch</div>
  </div>`;
  document.getElementById('again').onclick = () => { newGame(); startDuel(); };
}
function startDuel() {
  S.screen = 'play'; S.turn = 0;
  log('The duel begins. The Regent watches.');
  startTurn('you'); render();
}
function endTurn() {
  if (S.active !== 'you' || S.busy || S.over) return;
  S.sel = null; startTurn('foe'); render(); foeTurn();
}

// ---------------- input ----------------
function clickHand(uidv) {
  if (S.active !== 'you' || S.busy || S.over) return;
  const c = S.you.hand.find((x) => x.uid === uidv);
  if (!c || c.cost > S.you.mana) { tone(140, .12, 'square', .06); return; }
  if (c.kind === 'spell' && c.spell.dmg) { S.sel = { type: 'spell', uid: c.uid }; render(); return; }
  if (c.kind !== 'spell' && S.you.board.length >= 5) { log('Your court is full (5 creatures).'); render(); return; }
  playCard('you', c.uid); render();
}
function clickMinion(uidv) {
  if (S.active !== 'you' || S.busy || S.over) return;
  const mine = S.you.board.find((m) => m.uid === uidv);
  if (S.sel) {
    const t = legalTargets('you').find((x) => x.uid === uidv);
    const spellTargets = S.sel.type === 'spell';
    if (t || spellTargets) {
      const who = S.foe.board.some((m) => m.uid === uidv) ? 'foe' : 'you';
      if (S.sel.type === 'spell') playCard('you', S.sel.uid, { who, uid: uidv });
      else if (t) attack('you', S.sel.uid, t);
      S.sel = null; render(); return;
    }
  }
  if (mine && mine.ready && mine.atk > 0) { S.sel = { type: 'attacker', uid: uidv }; render(); }
  else if (mine) { log(mine.sick ? `${mine.name} just arrived — it strikes next turn (Swift strikes at once).` : `${mine.name} has already struck.`); render(); }
}
app.addEventListener('click', (e) => {
  const handEl = e.target.closest('[data-hand]');
  const minEl = e.target.closest('[data-minion]');
  const heroEl = e.target.closest('[data-hero]');
  if (handEl) return clickHand(Number(handEl.dataset.hand));
  if (minEl) return clickMinion(Number(minEl.dataset.minion));
  if (heroEl && S.sel) {
    const who = heroEl.dataset.hero;
    if (S.sel.type === 'spell') { playCard('you', S.sel.uid, { who, uid: null }); S.sel = null; render(); }
    else {
      const t = legalTargets('you').find((x) => x.uid == null && x.who === who);
      if (t) { attack('you', S.sel.uid, t); S.sel = null; render(); }
      else if (who === 'foe') { log('A Guard stands in the way — strike it first.'); render(); }
    }
  }
});
document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') { muted = !muted; render(); return; }
  if (S.screen === 'title' && (k === 'enter' || k === ' ')) { e.preventDefault(); startDuel(); return; }
  if ((S.screen === 'win' || S.screen === 'loss') && (k === 'r' || k === 'enter')) { newGame(); startDuel(); return; }
  if (S.screen !== 'play') return;
  if (k === 'escape') { S.sel = null; render(); return; }
  if (k === 'e' || k === 'enter') { endTurn(); return; }
  if (/^[1-8]$/.test(k)) { const c = S.you.hand[Number(k) - 1]; if (c) clickHand(c.uid); return; }
  if (k === 'a') { // select next ready attacker
    const ready = S.you.board.filter((m) => m.ready && m.atk > 0);
    if (ready.length) { const cur = ready.findIndex((m) => S.sel && m.uid === S.sel.uid); S.sel = { type: 'attacker', uid: ready[(cur + 1) % ready.length].uid }; render(); }
    return;
  }
  if (k === 'f' && S.sel && S.sel.type === 'attacker') { // strike face if legal
    const t = legalTargets('you').find((x) => x.uid == null);
    if (t) { attack('you', S.sel.uid, t); S.sel = null; render(); }
  }
});

// ---------------- screenshot scenes (real renders of this same code) ----------------
function shotScene(name) {
  newGame();
  if (name === 'title') { S.screen = 'title'; render(); return; }
  S.screen = 'play'; S.turn = 6; S.active = 'you';
  S.you.hp = 24; S.foe.hp = 19;
  S.you.maxMana = 6; S.you.mana = 4; S.foe.maxMana = 6; S.foe.mana = 1;
  const put = (who, id, hp, ready) => { const c = makeCard(id); c.curHp = hp; c.sick = false; c.ready = ready; S[who].board.push(c); return c; };
  put('foe', 'knight', 3, false); put('foe', 'siren', 4, false); put('foe', 'hound', 2, false);
  put('you', 'golem', 5, true); put('you', 'stalker', 3, true); put('you', 'sapling', 4, false);
  S.you.hand = ['bolt', 'elder', 'imp', 'omen'].map(makeCard);
  S.foe.hand = ['x', 'y', 'z'].map(() => makeCard('imp'));
  S.log = ['Bramble Stalker strikes Coal Knight (5 vs 2).', 'You summon Basalt Golem (5/6).',
    'The Regent casts Kindled Bolt.', 'Lowtide Siren drains 2 life.', 'Turn 6 — your move, challenger.'];
  S.stats = { played: 11, slain: 4, dealt: 11 };
  if (name === 'win') { S.foe.hp = 0; S.screen = 'win'; }
  if (name === 'loss') { S.you.hp = 0; S.foe.hp = 9; S.screen = 'loss'; }
  render();
}
if (SHOT) shotScene(SHOT);
else { newGame(); render(); }
