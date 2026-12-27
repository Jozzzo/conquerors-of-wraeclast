'use strict';
// Timeline mode: replays the whole recorded war on the map. Ownership at any moment is rebuilt from the event log
// (each event knows the owner before and after it). Garrisons are not logged between events, so sizes are equal here.
// Loaded after strikes.js; uses its globals.

Object.assign(I18N.en, {
  replay: 'Timeline', rp_new: 'New', replay_tip: 'Replay the war from the first record to now', rp_play: 'Play / pause (space)', rp_speed: 'Speed', rp_exit: 'Back to the live map',
  rp_seek: 'Moment of the war', rp_feed: 'War diary', rp_feed_hint: 'What had just happened at this moment.', rp_start: 'The record starts here.',
  rp_since: 'Held since', rp_empty: 'No history recorded yet',
});
Object.assign(I18N.ru, {
  replay: 'Таймлайн', rp_new: 'Новое', replay_tip: 'Проиграть войну с первой записи до сейчас', rp_play: 'Пуск / пауза (пробел)', rp_speed: 'Скорость', rp_exit: 'Вернуться к живой карте',
  rp_seek: 'Момент войны', rp_feed: 'Дневник войны', rp_feed_hint: 'Что только что произошло к этому моменту.', rp_start: 'Здесь начинается запись.',
  rp_since: 'Удерживается с', rp_empty: 'История пока не записана',
});

const DAY_MS = 4500;                 // one day of war takes this long at 1×
const SPEEDS = [0.5, 1, 2, 4];
const FX_MS = 1100, REDRAW_MS = 70;
const NS = 'http://www.w3.org/2000/svg';
S.replay = null;

// ---------------------------------------------------------------- history
const weaponFlags = (f) => Object.fromEntries(Object.entries(f || {}).filter(([k, v]) => v && /weapon/i.test(k)));
const changesOwner = (e) => ['capture', 'destroyed', 'appeared', 'disappeared'].includes(e.type);
const changesWeapon = (e) => JSON.stringify(weaponFlags(e.flags)) !== JSON.stringify(weaponFlags(e.prev_flags));

// The API gives the exact capture time; `detected` is only when a snapshot showed it (up to a few minutes later).
// Now and then the owner changes but the API keeps the old capture time: then `detected` is all there is.
function eventTime(e) {
  const seen = Date.parse(e.detected), exact = changesOwner(e) && e.captured && e.captured !== e.prev_captured ? Date.parse(e.captured) : NaN;
  return exact <= seen && seen - exact < 30 * 60e3 ? exact : seen;
}

function buildHistory() {
  // events come newest first; reversed, so that equal times keep the order they were recorded in
  const steps = S.events.slice().reverse().filter((e) => S.byIdx.has(e.index) && (changesOwner(e) || changesWeapon(e)))
    .map((e) => ({ e, t: eventTime(e) })).sort((a, b) => a.t - b.t);
  const base = new Map();
  for (const c of S.castles) {
    const own = steps.find((s) => s.e.index === c.index && changesOwner(s.e))?.e;
    const gun = steps.find((s) => s.e.index === c.index && changesWeapon(s.e))?.e;
    const before = !own ? { faction: c.faction, account: c.account, captured: c.captured, destroyed: !!c.destroyed }
      : { faction: own.prev_flags?.Destroyed ? null : own.prev_faction, account: own.prev_account, captured: own.prev_captured, destroyed: !!own.prev_flags?.Destroyed };
    base.set(c.index, { ...before, present: own?.type !== 'appeared', flags: weaponFlags(gun ? gun.prev_flags : c.flags) });
  }
  const start = Math.min(...S.timeline.slice(0, 1).map((p) => Date.parse(p.t)), ...steps.slice(0, 1).map((s) => s.t));
  return { steps, base, start, end: Date.parse(S.meta.last_update) };
}

function resetTo(R) {
  for (const h of R.all) Object.assign(h, R.base.get(h.index), { flags: { ...R.base.get(h.index).flags } });
  R.next = 0;
  R.tiles = null;
}
function applyStep(R, { e }) {
  const h = R.byIdx.get(e.index);
  if (changesOwner(e)) {
    const present = e.type !== 'disappeared';
    if (present !== h.present) R.tiles = null;       // the set of castles changed: provinces need a new layout
    const dead = e.type === 'destroyed';
    Object.assign(h, { present, destroyed: dead, faction: dead ? null : e.faction, account: e.account, captured: e.captured });
  }
  h.flags = { ...weaponFlags(e.flags), ...(h.destroyed ? { Destroyed: true } : {}) };
}
const replayCounts = (R) => Object.fromEntries(FACTION_ORDER.map((f) => [f, R.all.filter((h) => h.present && h.faction === f).length]));

// ---------------------------------------------------------------- mode
function enterReplay() {
  const hist = S.castles.length ? buildHistory() : null;
  if (!hist || !hist.steps.length || !(hist.end > hist.start)) return toastPlain(t('rp_empty'));
  const all = S.castles.map((c) => ({ index: c.index, block_x: c.block_x, block_y: c.block_y, adjacent_castle_indices: c.adjacent_castle_indices }));
  const fx = document.createElementNS(NS, 'g');
  fx.setAttribute('pointer-events', 'none');
  fx.innerHTML = '<g class="rp-pulses"></g><g id="strikes"></g>';
  const R = { ...hist, all, byIdx: new Map(all.map((h) => [h.index, h])), T: hist.start, playing: true, speed: 1, last: performance.now(),
    pulses: [], strikes: new Map(), hold: null, fx, dirty: true, drawnAt: 0, lens: S.lens, next: 0, tiles: null };
  resetTo(R);
  R.shares = sampleShares(R);
  resetTo(R);
  cancelAnimationFrame(strikeRaf);
  S.lens = 'faction';
  S.selected = null;
  S.filters.mode = 'all'; S.filters.q = ''; $('#search').value = '';
  S.replay = R;
  document.querySelector('.map-card').classList.add('replaying');
  renderPlayer();
  renderToolbar();
  R.raf = requestAnimationFrame(replayFrame);
}
function exitReplay() {
  const R = S.replay;
  if (!R) return;
  cancelAnimationFrame(R.raf);
  S.replay = null;
  S.lens = R.lens;
  document.querySelector('.map-card').classList.remove('replaying');
  $('#player').classList.add('hidden');
  hideTip();
  renderLensBar(); renderToolbar(); renderMap(); renderSide();
}
function toastPlain(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('#toasts').prepend(el);
  setTimeout(() => el.remove(), 4000);
}

// ---------------------------------------------------------------- clock
function replayFrame(now) {
  const R = S.replay;
  if (!R) return;
  const dt = Math.min(100, now - R.last);            // a background tab must not jump ahead
  R.last = now;
  if (R.playing) {
    if (R.hold) stepStrike(R, dt); else advance(R, dt);
  }
  for (const s of R.strikes.values()) {
    if (s === R.hold || s.ms == null) continue;
    if (R.playing) s.ms += dt;
    if (s.ms >= STRIKE.hold) s.ms = null;            // cooled: stays as a scar
    poseStrike(s.g, s.ms);
  }
  R.pulses = R.pulses.filter((p) => {
    if (R.playing) p.ms += dt;
    const k = p.ms / FX_MS;
    if (k >= 1) { p.g.remove(); return false; }
    p.g.firstChild.style.opacity = (0.6 * (1 - k) ** 2).toFixed(3);
    p.g.lastChild.setAttribute('r', (8 + 26 * easeOut(k)).toFixed(1));
    p.g.lastChild.style.opacity = (1 - k).toFixed(3);
    return true;
  });
  if (R.dirty && now - R.drawnAt >= REDRAW_MS) { R.drawnAt = now; renderMap(); renderSide(); updateCounts(R); }
  updatePlayhead(R);
  R.raf = requestAnimationFrame(replayFrame);
}

function advance(R, dt) {
  const to = Math.min(R.end, R.T + dt * R.speed * 86400e3 / DAY_MS);
  while (R.next < R.steps.length && R.steps[R.next].t <= to) {
    const step = R.steps[R.next];
    if (step.e.type === 'destroyed' && step.e.by && R.byIdx.has(step.e.by.index)) { // time stands still while the weapon fires
      R.T = step.t;
      R.hold = addStrike(R, step.e, 0);
      return;
    }
    applyStep(R, step);
    R.next++;
    R.dirty = true;
    if (step.e.type !== 'fired' && changesOwner(step.e)) addPulse(R, step.e);
  }
  R.T = to;
  if (to >= R.end) setPlaying(false);
}
function stepStrike(R, dt) {
  const s = R.hold;
  s.ms += dt;
  if (!s.hit && s.ms >= STRIKE.rift) { s.hit = true; applyStep(R, R.steps[R.next++]); R.dirty = true; }
  poseStrike(s.g, s.ms);
  if (s.ms >= STRIKE.blast) R.hold = null;
}

function seek(T) {
  const R = S.replay;
  R.T = Math.max(R.start, Math.min(R.end, T));
  R.hold = null;
  R.pulses.forEach((p) => p.g.remove());
  R.pulses = [];
  R.strikes.forEach((s) => s.g.remove());
  R.strikes.clear();
  resetTo(R);
  while (R.next < R.steps.length && R.steps[R.next].t <= R.T) {
    const step = R.steps[R.next++];
    applyStep(R, step);
    if (step.e.type === 'destroyed' && step.e.by && R.byIdx.has(step.e.by.index)) poseStrike(addStrike(R, step.e, null).g, null);
  }
  R.dirty = true;
}
function setPlaying(on) {
  const R = S.replay;
  if (on && R.T >= R.end) seek(R.start);
  R.playing = on;
  updatePlayButton(R);
}

// ---------------------------------------------------------------- map
const replayPos = (R) => { S.layoutCastles = R.all; const { pos } = layout(); S.layoutCastles = null; return pos; };

function addStrike(R, e, ms) {
  const box = R.fx.lastChild;
  box.insertAdjacentHTML('beforeend', strikeSvg(e, 0, replayPos(R)));
  const s = { g: box.lastChild, ms, hit: false };
  R.strikes.set(e, s);
  return s;
}
function addPulse(R, e) {
  const p = replayPos(R).get(e.index), col = fColor(e.type === 'destroyed' ? null : e.faction), g = document.createElementNS(NS, 'g');
  let cell = '';
  for (const tl of (R.tiles || new Map()).values()) {
    if (tl.owner?.index === e.index) cell += 'M' + [0, 1, 2, 3, 4, 5].map((i) => hexCorner(tl.x, tl.y, i).join(',')).join('L') + 'Z';
  }
  g.innerHTML = `<path d="${cell}" fill="${col}"/><circle cx="${p.x}" cy="${p.y}" fill="none" stroke="${col}" stroke-width="3"/>`;
  R.fx.firstChild.append(g);
  R.pulses.push({ g, ms: 0 });
}

// renderMap() lands here in timeline mode: it draws the usual map, but from the castles as they were at that moment.
function drawReplay() {
  const R = S.replay, live = [S.castles, S.byIdx];
  if (R.flip !== S.flipY) {                           // mirrored map: everything placed so far is in the wrong spot
    const first = R.flip === undefined;
    R.flip = S.flipY;
    if (!first) seek(R.T);
    R.tiles = null;
  }
  S.castles = R.all.filter((h) => h.present);
  S.byIdx = new Map(S.castles.map((h) => [h.index, h]));
  S.layoutCastles = R.all;                            // same frame even when a castle is not on the map yet
  R.drawing = true;
  try { renderMap(); } finally { [S.castles, S.byIdx] = live; S.layoutCastles = null; R.drawing = false; }
  R.dirty = false;
  $('#map').append(R.fx);
}
const replayTiles = (pos, maxC) => (S.replay.tiles ||= computeTiles(pos, maxC));

function replayTooltip(h) {
  return `<div class="tt-head" style="--c:${fColor(h.faction)}">${h.destroyed ? icon('ruin') : dot(h.faction)}${t('castle')} #${h.index}<em>${h.destroyed ? t('ruins') : esc(h.faction)}</em></div>
    ${h.destroyed ? '' : `<div class="row"><span>${t('col_owner')}</span><span>${accName(h.account)}</span></div>
    <div class="row"><span>${t('rp_since')}</span><span class="num">${fmtDate(h.captured)}</span></div>`}
    ${flagInfo(weaponFlags(h.flags)).map((f) => `<div class="row"><span>${flagIcon(f.kind)}</span><span>${esc(f.label)}</span></div>`).join('')}`;
}

function replayFeed() {
  const R = S.replay, list = R.steps.slice(0, R.next).filter((s) => s.e.type !== 'fired').slice(-14).reverse();
  return `<div class="side-scroll"><section><h3>${icon('scroll')}${t('rp_feed')}</h3><p class="hint">${t('rp_feed_hint')}</p>
    ${list.length ? `<ul class="events">${list.map((s) => eventLine(s.e)).join('')}</ul>` : `<p class="hint">${t('rp_start')}</p>`}</section></div>`;
}

// ---------------------------------------------------------------- player
function sampleShares(R, n = 240) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const T = R.start + (R.end - R.start) * i / n;
    while (R.next < R.steps.length && R.steps[R.next].t <= T) applyStep(R, R.steps[R.next++]);
    const c = replayCounts(R), sum = FACTION_ORDER.reduce((s, f) => s + c[f], 0) || 1;
    out.push(FACTION_ORDER.map((f) => c[f] / sum));
  }
  return out;
}
function renderPlayer() {
  const R = S.replay, el = $('#player'), n = R.shares.length - 1;
  const at = (T) => ((T - R.start) / (R.end - R.start)) * 100;
  let acc = R.shares.map(() => 0), bands = '';
  FACTION_ORDER.forEach((f, fi) => {
    const top = acc.map((a, i) => `${(i / n * 100).toFixed(2)},${(a * 100).toFixed(2)}`);
    acc = acc.map((a, i) => a + R.shares[i][fi]);
    const bot = acc.map((a, i) => `${(i / n * 100).toFixed(2)},${(a * 100).toFixed(2)}`).reverse();
    bands += `<path d="M${top.join('L')}L${bot.join('L')}Z" fill="${fColor(f)}"/>`;
  });
  const days = [];
  const d = new Date(R.start); d.setHours(24, 0, 0, 0);
  for (; d.getTime() < R.end; d.setDate(d.getDate() + 1)) days.push(d.getTime());
  const every = Math.ceil(days.length / 12);
  const shots = R.steps.filter((s) => s.e.type === 'destroyed');
  el.classList.remove('hidden');
  el.innerHTML = `
    <button class="rp-btn" id="rpPlay" ${tipAttr(t('rp_play'))}></button>
    <div class="rp-now"><b id="rpDate"></b><span id="rpCounts"></span></div>
    <div class="rp-track">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${bands}</svg>
      <div class="rp-future" id="rpFuture"></div>
      ${days.map((x, i) => `<i class="rp-day" style="left:${at(x)}%">${i % every ? '' : `<span>${new Date(x).toLocaleDateString(S.lang, { month: 'short', day: 'numeric' })}</span>`}</i>`).join('')}
      ${shots.map((s) => `<i class="rp-shot" style="left:${at(s.t)}%">${icon('weapon')}</i>`).join('')}
      <input type="range" id="rpSeek" min="${R.start}" max="${R.end}" step="60000" aria-label="${esc(t('rp_seek'))}">
    </div>
    <button class="rp-btn" id="rpSpeed" ${tipAttr(t('rp_speed'))}>${R.speed}×</button>
    <button class="rp-btn" id="rpExit" ${tipAttr(t('rp_exit'))}>✕</button>`;
  updatePlayButton(R); updateCounts(R); updatePlayhead(R);
}
function updatePlayButton(R) { const b = $('#rpPlay'); if (b) b.textContent = R.playing ? '❚❚' : R.T >= R.end ? '↻' : '►'; }
function updateCounts(R) {
  const c = replayCounts(R);
  $('#rpCounts').innerHTML = FACTION_ORDER.map((f) => `<span ${tipAttr(f)}>${dot(f)}${c[f]}</span>`).join('');
}
function updatePlayhead(R) {
  $('#rpDate').textContent = fmtDate(new Date(R.T).toISOString());
  $('#rpFuture').style.left = ((R.T - R.start) / (R.end - R.start)) * 100 + '%';
  $('#rpSeek').value = R.T;
}

// the button glows as a novelty until the visitor opens the timeline for the first time
$('#replayBtn').classList.toggle('fresh', !localStorage.getItem('timelineSeen'));
$('#replayBtn').addEventListener('click', () => {
  localStorage.setItem('timelineSeen', '1');
  $('#replayBtn').classList.remove('fresh');
  S.replay ? exitReplay() : enterReplay();
});
$('#player').addEventListener('click', (e) => {
  const R = S.replay, b = e.target.closest('button');
  if (!R || !b) return;
  if (b.id === 'rpPlay') setPlaying(!R.playing);
  if (b.id === 'rpSpeed') { R.speed = SPEEDS[(SPEEDS.indexOf(R.speed) + 1) % SPEEDS.length]; b.textContent = R.speed + '×'; }
  if (b.id === 'rpExit') exitReplay();
});
$('#player').addEventListener('input', (e) => { if (S.replay && e.target.id === 'rpSeek') { seek(+e.target.value); updatePlayButton(S.replay); } });
document.addEventListener('keydown', (e) => {
  if (!S.replay || e.target.closest('button, select, input:not([type=range])')) return;
  if (e.code === 'Space') { e.preventDefault(); setPlaying(!S.replay.playing); }
  if (e.key === 'Escape') exitReplay();
});
