'use strict';
// Personal layer on top of the shared war map: pick a faction once, then see what is happening to *your* side.
// Loaded after app.js and uses its globals (S, t, $, esc, helpers).

Object.assign(I18N.en, {
  pick_title: 'Choose your side', pick_sub: 'Pick the faction you fight for. The page will tell you when your castles are attacked, where your faction is advancing and what to take next. You can change it any time.',
  pick_btn: 'Fight for {0}', pick_spectate: 'Just watch the war', pick_close: 'Back',
  me_for: 'For {0}', me_change: 'change', me_none: 'Choose faction',
  you: 'You', rank_line: '{0} place · {1} {2}', delta_24h: '{0} in 24h',
  st_danger: 'WE ARE UNDER ATTACK!', st_danger_sub: '{0} of our castles under attack right now',
  st_attack: 'WE ARE ATTACKING', st_attack_sub: '{0} enemy castles under attack on our border',
  st_calm: 'The front is quiet', st_calm_sub: 'No attacks on our castles or on our border right now',
  away_title: 'While you were away', away_for: 'last visit {0}', away_gain: '+{0} taken', away_loss: '−{0} lost', away_none: 'no changes recorded',
  c_attacked: 'Under attack', c_attacked_hint: 'Our castles being attacked or under a blood moon',
  c_offense: 'Our offensive', c_offense_hint: 'Enemy castles on our border under attack or blood moon — likely our doing',
  c_targets: 'Targets', c_targets_hint: 'Weakest enemy castles bordering our territory',
  c_threats: 'At risk', c_threats_hint: 'Our castles with the most enemies around them',
  empty_attacked: 'Nothing is attacking us. ✓', empty_offense: 'No active fights on our border.', empty_targets: 'No enemy castles border us.', empty_threats: 'None of our castles border an enemy.',
  borders_ours: 'borders {0} of ours', enemies_around: '{0} enemies around',
  toast_gain: 'We captured castle #{0}', toast_gain_sub: 'taken from {0}',
  toast_loss: 'We lost castle #{0}', toast_loss_sub: '{0} took it',
  toast_destroyed: 'Our castle #{0} was destroyed!', toast_attack: 'Castle #{0} is under attack!', toast_blood: 'Blood moon over our castle #{0}',
  title_alert: 'UNDER ATTACK',
  disclaimer: "This product isn't affiliated with or endorsed by Grinding Gear Games in any way.",
});
Object.assign(I18N.ru, {
  pick_title: 'Выберите сторону', pick_sub: 'За какую фракцию вы сражаетесь? Страница будет сообщать, когда на ваши замки нападают, где ваша фракция наступает и что брать дальше. Сменить можно в любой момент.',
  pick_btn: 'Сражаться за {0}', pick_spectate: 'Просто наблюдать за войной', pick_close: 'Назад',
  me_for: 'За {0}', me_change: 'сменить', me_none: 'Выбрать фракцию',
  you: 'Вы', rank_line: '{0} место · {1} {2}', delta_24h: '{0} за 24ч',
  st_danger: 'НА НАС НАПАЛИ!', st_danger_sub: 'Наших замков под атакой: {0}',
  st_attack: 'МЫ НАПАДАЕМ', st_attack_sub: 'Вражеских замков под ударом на нашей границе: {0}',
  st_calm: 'На фронте затишье', st_calm_sub: 'Сейчас никто не атакует наши замки и рядом с нами нет боёв',
  away_title: 'Пока вас не было', away_for: 'последний визит {0}', away_gain: '+{0} взяли', away_loss: '−{0} потеряли', away_none: 'изменений не записано',
  c_attacked: 'Под атакой', c_attacked_hint: 'Наши замки, которые атакуют или накрыла кровавая луна',
  c_offense: 'Наше наступление', c_offense_hint: 'Вражеские замки у нашей границы под атакой или кровавой луной — скорее всего, наша работа',
  c_targets: 'Цели', c_targets_hint: 'Самые слабые вражеские замки на границе с нами',
  c_threats: 'Под угрозой', c_threats_hint: 'Наши замки, вокруг которых больше всего врагов',
  empty_attacked: 'На нас никто не нападает. ✓', empty_offense: 'На нашей границе сейчас нет боёв.', empty_targets: 'С нами не граничит ни один вражеский замок.', empty_threats: 'Ни один наш замок не граничит с врагом.',
  borders_ours: 'граничит с {0} нашими', enemies_around: 'врагов вокруг: {0}',
  toast_gain: 'Мы захватили замок #{0}', toast_gain_sub: 'отбит у {0}',
  toast_loss: 'Мы потеряли замок #{0}', toast_loss_sub: 'его взяли {0}',
  toast_destroyed: 'Наш замок #{0} уничтожен!', toast_attack: 'Замок #{0} атакуют!', toast_blood: 'Кровавая луна над нашим замком #{0}',
  title_alert: 'НАС АТАКУЮТ',
  disclaimer: "This product isn't affiliated with or endorsed by Grinding Gear Games in any way.",
});

S.me = localStorage.getItem('faction');          // faction name, 'none' (spectator) or null (not chosen yet)
S.choosing = false;
// "While you were away" cut-off: a new visit starts only after 15+ minutes without the page open,
// so reloading the page does not reset the summary.
S.prevVisit = (() => {
  const last = +localStorage.getItem('lastSeen') || 0;
  if (!last) return 0;
  if (Date.now() - last > 15 * 60e3) localStorage.setItem('awaySince', last);
  return +localStorage.getItem('awaySince') || 0;
})();
localStorage.setItem('lastSeen', Date.now());
const BASE_TITLE = document.title;
const myFaction = () => (S.me && FACTIONS[S.me] ? S.me : null);
const hasKind = (c, kind) => flagInfo(c.flags).some((f) => f.kind === kind);
const isHot = (c) => hasKind(c, 'attack') || hasKind(c, 'blood');
setInterval(() => localStorage.setItem('lastSeen', Date.now()), 60000);
addEventListener('beforeunload', () => localStorage.setItem('lastSeen', Date.now()));

function chooseFaction(f) {
  S.me = f;
  S.choosing = false;
  localStorage.setItem('faction', f);
  if (FACTIONS[f]) { S.filters.factions = new Set(FACTION_ORDER); }
  renderAll();
  if (FACTIONS[f]) $('#warroom').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------------------------------------------------------------- onboarding
function renderOnboarding() {
  const el = $('#onboard');
  const open = S.me == null || S.choosing;
  el.classList.toggle('hidden', !open);
  document.body.classList.toggle('locked', open);
  if (!open) return;
  const stats = Object.fromEntries(factionStats().map((s) => [s.f, s]));
  el.innerHTML = `<div class="onboard-inner">
    <div class="ornament"><span></span><b>✦</b><span></span></div>
    <h2>${t('pick_title')}</h2>
    <p class="onboard-sub">${t('pick_sub')}</p>
    <div class="pick-grid">${FACTION_ORDER.map((f) => {
      const s = stats[f] || { castles: 0, share: 0, players: 0, commanders: 0 };
      return `<button class="pick ${S.me === f ? 'current' : ''}" data-pick="${f}" style="--c:${fColor(f)};--art:${fArt(f)}">
        <span class="pick-art"></span>
        <span class="b-plate">${esc(f)}</span>
        <span class="pick-crest">${emblem(f)}</span>
        <span class="pick-body">
          <span class="pick-name">${esc(f)}</span>
          <span class="pick-stats"><b>${s.castles}</b> ${plural(s.castles, t('castles_n'))} · ${fmtPct(s.share)}<br>
          ${s.players} ${t('players').toLowerCase()} · ${fmtNum(s.commanders)} ${t('garrison').toLowerCase()}</span>
          <span class="pick-cta">${t('pick_btn', esc(f))}</span>
        </span>
      </button>`;
    }).join('')}</div>
    <div class="pick-foot">
      <button class="link" data-pick="none">${t('pick_spectate')}</button>
      ${S.me != null ? `<button class="link" data-pick-close>${t('pick_close')}</button>` : ''}
    </div>
  </div>`;
}

function renderMe() {
  const b = $('#meBtn');
  const f = myFaction();
  b.style.setProperty('--c', f ? fColor(f) : 'var(--gold)');
  b.innerHTML = f ? `${crest(f)}<span>${t('me_for', esc(f))}</span><small>${t('me_change')}</small>` : `${icon('flag')}<span>${t('me_none')}</span>`;
  document.documentElement.style.setProperty('--me', f ? fColor(f) : 'var(--gold)');
  document.body.classList.toggle('has-side', !!f);
}

// ---------------------------------------------------------------- war room
function castleRow(c, right) {
  return `<li data-i="${c.index}" style="--c:${fColor(c.faction)}">
    <div><div class="t">${t('castle')} #${c.index}</div><div class="s">${esc(c.faction)} · ${accName(c.account)}</div></div>
    <div class="r">${right}</div></li>`;
}
const flagBadges = (c) => flagInfo(c.flags).map((f) => `<b class="fl ${f.kind}">${flagIcon(f.kind)} ${esc(f.label)}</b>`).join('');

function factionDelta24h(f) {
  const pts = S.timeline.filter((p) => p.t);
  if (pts.length < 2) return null;
  const target = Date.now() - 86400e3;
  let base = pts[0];
  for (const p of pts) if (new Date(p.t).getTime() <= target) base = p;
  if (new Date(base.t).getTime() > target + 3 * 3600e3) return null; // not enough history yet
  const now = S.castles.filter((c) => c.faction === f).length;
  return now - (base.factions?.[f]?.castles || 0);
}

function warState(f) {
  const mine = S.castles.filter((c) => c.faction === f);
  const attacked = mine.filter(isHot);
  const offense = S.castles.filter((c) => c.faction !== f && isHot(c) && neighbours(c).some((n) => n.faction === f));
  const targets = living().filter((c) => c.faction !== f && neighbours(c).some((n) => n.faction === f))
    .map((c) => ({ c, ours: neighbours(c).filter((n) => n.faction === f).length }))
    .sort((a, b) => (a.c.commanders || 0) - (b.c.commanders || 0) || b.ours - a.ours).slice(0, 5);
  const threats = mine.map((c) => ({ c, en: enemyNeighbours(c).length })).filter((x) => x.en)
    .sort((a, b) => b.en - a.en || (a.c.commanders || 0) - (b.c.commanders || 0)).slice(0, 5);
  return { mine, attacked, offense, targets, threats };
}

function awaySummary(f) {
  if (!S.prevVisit) return null;
  const since = S.prevVisit;
  const evs = S.events.filter((e) => (e.type === 'capture' || e.type === 'destroyed') && new Date(e.detected).getTime() > since);
  let gain = evs.filter((e) => e.type === 'capture' && e.faction === f && e.prev_faction !== f).length;
  const loss = evs.filter((e) => e.prev_faction === f && (e.type === 'destroyed' || e.faction !== f)).length;
  if (!evs.length) gain = S.castles.filter((c) => c.faction === f && c.captured && new Date(c.captured).getTime() > since).length;
  return { since, gain, loss };
}

function renderWarRoom() {
  const el = $('#warroom');
  const f = myFaction();
  el.classList.toggle('hidden', !f || !S.castles.length);
  if (!f || !S.castles.length) { document.title = BASE_TITLE; return; }
  const w = warState(f);
  const stats = factionStats();
  const rank = stats.findIndex((s) => s.f === f) + 1;
  const delta = factionDelta24h(f);
  const state = w.attacked.length ? 'danger' : w.offense.length ? 'attack' : 'calm';
  const head = {
    danger: [t('st_danger'), t('st_danger_sub', w.attacked.length), icon('flame')],
    attack: [t('st_attack'), t('st_attack_sub', w.offense.length), icon('swords')],
    calm: [t('st_calm'), t('st_calm_sub'), icon(FACTIONS[f].crest)],
  }[state];
  document.title = state === 'danger' ? `⚔ ${t('title_alert')} (${w.attacked.length}) · ${BASE_TITLE}` : BASE_TITLE;
  const away = awaySummary(f);
  const deltaHtml = delta == null ? '' : ` · <span class="${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}">${t('delta_24h', (delta > 0 ? '+' : '') + delta)}</span>`;

  el.style.setProperty('--c', fColor(f));
  el.style.setProperty('--art', fArt(f));
  el.dataset.f = f; // lets frame.css pick the faction-coloured frame corners
  el.innerHTML = `
    <div class="wr-head ${state}">
      <div class="wr-icon">${head[2]}</div>
      <div class="wr-title">
        <div class="wr-kicker">${crest(f)}${esc(f)} · ${t('rank_line', ROMAN[rank - 1] || rank, w.mine.length, plural(w.mine.length, t('castles_n')))}${deltaHtml}</div>
        <h2>${head[0]}</h2>
        <p>${head[1]}</p>
      </div>
      ${away ? `<div class="wr-away"><span>${t('away_title')}</span>
        <b>${away.gain || away.loss ? `<i class="up">${t('away_gain', away.gain)}</i> <i class="down">${t('away_loss', away.loss)}</i>` : t('away_none')}</b>
        <small>${t('away_for', fmtAgo(new Date(away.since).toISOString()))}</small></div>` : ''}
    </div>
    <div class="wr-grid">
      ${wrCard('c_attacked', w.attacked.length, w.attacked.length
        ? w.attacked.map((c) => castleRow(c, flagBadges(c) + `<span>${fmtNum(c.commanders)}</span>`)).join('')
        : `<p class="empty ok">${t('empty_attacked')}</p>`, state === 'danger' ? 'hot' : '')}
      ${wrCard('c_offense', w.offense.length, w.offense.length
        ? w.offense.map((c) => castleRow(c, flagBadges(c) + `<span>${fmtNum(c.commanders)}</span>`)).join('')
        : `<p class="empty">${t('empty_offense')}</p>`, state === 'attack' ? 'hot' : '')}
      ${wrCard('c_targets', null, w.targets.length
        ? w.targets.map(({ c, ours }) => castleRow(c, `<b>${fmtNum(c.commanders)}</b><span>${t('borders_ours', ours)}</span>`)).join('')
        : `<p class="empty">${t('empty_targets')}</p>`)}
      ${wrCard('c_threats', null, w.threats.length
        ? w.threats.map(({ c, en }) => castleRow(c, `<b>${fmtNum(c.commanders)}</b><span>${t('enemies_around', en)}</span>`)).join('')
        : `<p class="empty">${t('empty_threats')}</p>`)}
    </div>`;
}

function wrCard(key, count, body, cls = '') {
  return `<section class="wr-card ${cls}">
    <h3>${icon({ c_attacked: 'flame', c_offense: 'swords', c_targets: 'target', c_threats: 'alert' }[key])}${t(key)}${count ? `<span class="count">${count}</span>` : ''}</h3>
    <p class="hint">${t(key + '_hint')}</p>
    <ul class="feed">${body}</ul>
  </section>`;
}

// ---------------------------------------------------------------- live notifications
function announceChanges(prevByIdx) {
  const f = myFaction();
  if (!f || !prevByIdx || !prevByIdx.size) return;
  for (const c of S.castles) {
    const o = prevByIdx.get(c.index);
    if (!o) continue;
    if (c.destroyed) {
      if (!o.destroyed && o.faction === f) toast('loss', t('toast_destroyed', c.index), accName(o.account), c);
      continue;
    }
    if (o.destroyed) {
      if (c.faction === f) toast('gain', t('toast_gain', c.index), t('ruins'), c);
      continue;
    }
    if (o.faction !== c.faction) {
      if (c.faction === f) toast('gain', t('toast_gain', c.index), t('toast_gain_sub', esc(o.faction)), c);
      else if (o.faction === f) toast('loss', t('toast_loss', c.index), t('toast_loss_sub', esc(c.faction)), c);
    }
    if (c.faction === f) {
      if (hasKind(c, 'attack') && !hasKind(o, 'attack')) toast('loss', t('toast_attack', c.index), accName(c.account), c);
      if (hasKind(c, 'blood') && !hasKind(o, 'blood')) toast('loss', t('toast_blood', c.index), accName(c.account), c);
    }
  }
}

function toast(kind, title, sub, c) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.style.setProperty('--c', fColor(c.faction));
  el.dataset.i = c.index;
  el.innerHTML = `<b>${kind === 'gain' ? '⚑' : '⚔'} ${title}</b><span>${sub}</span>`;
  box.prepend(el);
  setTimeout(() => el.classList.add('out'), 12000);
  setTimeout(() => el.remove(), 12600);
}

// ---------------------------------------------------------------- wiring
$('#meBtn').addEventListener('click', () => { S.choosing = true; renderOnboarding(); });
$('#onboard').addEventListener('click', (e) => {
  if (e.target.closest('[data-pick-close]')) { S.choosing = false; renderOnboarding(); return; }
  const b = e.target.closest('[data-pick]');
  if (b) chooseFaction(b.dataset.pick);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.choosing && S.me != null) { S.choosing = false; renderOnboarding(); } });
$('#warroom').addEventListener('click', (e) => {
  const row = e.target.closest('[data-i]');
  if (row) { select(+row.dataset.i); $('.war').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
$('#toasts').addEventListener('click', (e) => {
  const tEl = e.target.closest('[data-i]');
  if (tEl) { select(+tEl.dataset.i); tEl.remove(); $('.war').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
