'use strict';

// ------------------------------------------------------------------ constants
const FACTIONS = {
  Ezomyte:  { color: '#4a90e2' },
  Maraketh: { color: '#c98a1e' },
  Karui:    { color: '#2fae7f' },
};
const FACTION_ORDER = ['Ezomyte', 'Maraketh', 'Karui'];
// Faction artwork: drop images into web/img/factions/ (ezomyte.jpg, maraketh.jpg, karui.jpg). Missing files simply show nothing.
const fArt = (f) => `url('img/factions/${String(f).toLowerCase()}.jpg')`;
const UNKNOWN_COLOR = '#7d818b';
// On GitHub Pages the data comes from the repo's `data` branch, written every 5 minutes by a GitHub Action.
// Locally it comes from the Java server's /api.
const ON_PAGES = location.hostname.endsWith('github.io');
const DATA_BASE = ON_PAGES
  ? `https://raw.githubusercontent.com/${location.hostname.split('.')[0]}/${location.pathname.split('/')[1]}/data/`
  : null;
const CHECK_MS = ON_PAGES ? 60000 : 30000;
function dataUrl(name, force) {
  if (!ON_PAGES) return force && name === 'castles' ? '/api/refresh' : '/api/' + name;
  const file = { castles: 'latest', events: 'events', timeline: 'timeline' }[name];
  return `${DATA_BASE}${file}.json?t=${Date.now()}`; // query string bypasses the raw CDN cache
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const TOWER = 'M-8 8V-4H-6V-8H-4V-6H-2V-8H2V-6H4V-8H6V-4H8V8H2V3A2 2 0 0 0-2 3V8Z'; // 16x16, centred

const I18N = {
  en: {
    live: 'Live', subtitle: 'War for the castles of the Atlas', refresh: 'Refresh now', atlas_control: 'Control of the Atlas',
    search_ph: 'Find account or castle #', mode_all: 'All', mode_front: 'Frontline', mode_recent: 'Taken in 24h',
    settings: 'Map settings', size_by: 'Castle size', by_commanders: 'by commanders', by_strength: 'by strength', by_none: 'equal',
    show_idx: 'Show castle numbers', show_terr: 'Show territories', flip_y: 'Flip map vertically', reset_view: 'Reset view',
    map_hint: 'Scroll to zoom · drag to move · click a castle',
    tab_table: 'All castles', tab_chronicle: 'Chronicle', tab_timeline: 'Balance of power', tab_accounts: 'Warlords',
    footer: 'Data: GGG endgame-castles API · updates every few minutes',
    castles_n: ['castle', 'castles', 'castles'], cmd_n: ['commander', 'commanders', 'commanders'], of_atlas: 'of the Atlas', leader: 'Leading',
    commanders: 'Commanders', strength: 'Strength', avg_strength: 'Avg strength', frontline: 'On the front', players: 'Players',
    frontline_edge: 'Front line', alliance_edge: 'Own territory', under_attack: 'Under attack', blood_moon: 'Blood moon',
    updated: 'updated {0}', checked: 'server checked GGG {0}',
    recent_title: 'Latest conquests', recent_hint: 'Castles that changed hands most recently.',
    strong_title: 'Mightiest garrisons', strong_hint: 'Most commanders stationed in one castle.',
    hot_title: 'Hot spots', hot_hint: 'Castles under attack or under a blood moon right now.',
    taken_by: 'taken by {0}', castle: 'Castle', held_for: 'Held for', captured_on: 'captured {0}',
    garrison: 'Garrison', rel_strength: 'Relative strength', enemy_nb: 'Enemy neighbours', position: 'Atlas block',
    neighbours: 'Neighbouring castles', enemy: 'enemy', flags: 'Status', no_flags: 'Nothing unusual',
    history: 'Recorded history', no_history: 'No changes recorded for this castle since the app started.',
    not_in_data: 'missing from data',
    intro_table: 'Every castle on the Atlas. "On the front" counts neighbouring castles held by another faction — those are the ones that can be fought over. Click a row to see it on the map.',
    col_castle: 'Castle', col_owner: 'Owner', col_garrison: 'Garrison', col_strength: 'Strength', col_held: 'Held for', col_front: 'Enemy neighbours', col_status: 'Status',
    intro_chronicle: 'When the current owners took their castles, and every change of ownership this app has witnessed while running.',
    captures_title: 'Age of current holdings', changes_title: 'Change log',
    events_none: 'No changes recorded yet. Each new GGG snapshot is compared with the previous one — keep the app running and conquests will appear here.',
    ev_capture: 'captured', ev_flags: 'status changed', ev_appeared: 'appeared', ev_disappeared: 'disappeared',
    intro_timeline: 'How many castles each faction held over time, recorded from every snapshot while the app was running.',
    timeline_none: 'Needs at least two snapshots — the chart fills in as the app keeps running.',
    intro_accounts: 'Players ranked by how many castles they hold right now.',
    col_player: 'Player', col_faction: 'Faction', col_castles: 'Castles', col_which: 'Which',
    error_server: 'Cannot load data: {0}', error_upstream: 'Last request to GGG failed: {0}', none: 'none',
    d: 'd', h: 'h', m: 'm',
  },
  ru: {
    live: 'Онлайн', subtitle: 'Война за замки Атласа', refresh: 'Обновить сейчас', atlas_control: 'Контроль Атласа',
    search_ph: 'Найти аккаунт или № замка', mode_all: 'Все', mode_front: 'Линия фронта', mode_recent: 'Взяты за 24ч',
    settings: 'Настройки карты', size_by: 'Размер замка', by_commanders: 'по командирам', by_strength: 'по силе', by_none: 'одинаковый',
    show_idx: 'Показывать номера замков', show_terr: 'Показывать территории', flip_y: 'Отразить карту по вертикали', reset_view: 'Сбросить вид',
    map_hint: 'Колёсико — масштаб · перетаскивание — сдвиг · клик — замок',
    tab_table: 'Все замки', tab_chronicle: 'Хроника', tab_timeline: 'Баланс сил', tab_accounts: 'Полководцы',
    footer: 'Данные: GGG endgame-castles API · обновляются раз в несколько минут',
    castles_n: ['замок', 'замка', 'замков'], cmd_n: ['командир', 'командира', 'командиров'], of_atlas: 'Атласа', leader: 'Лидер',
    commanders: 'Командиры', strength: 'Сила', avg_strength: 'Ср. сила', frontline: 'На фронте', players: 'Игроки',
    frontline_edge: 'Линия фронта', alliance_edge: 'Своя территория', under_attack: 'Под атакой', blood_moon: 'Кровавая луна',
    updated: 'обновлено {0}', checked: 'сервер проверил GGG {0}',
    recent_title: 'Последние завоевания', recent_hint: 'Замки, которые сменили владельца позже всех.',
    strong_title: 'Сильнейшие гарнизоны', strong_hint: 'Больше всего командиров в одном замке.',
    hot_title: 'Горячие точки', hot_hint: 'Замки под атакой или под кровавой луной прямо сейчас.',
    taken_by: 'взят: {0}', castle: 'Замок', held_for: 'Удерживается', captured_on: 'захвачен {0}',
    garrison: 'Гарнизон', rel_strength: 'Отн. сила', enemy_nb: 'Соседи-враги', position: 'Блок атласа',
    neighbours: 'Соседние замки', enemy: 'враг', flags: 'Статус', no_flags: 'Всё спокойно',
    history: 'Записанная история', no_history: 'С момента запуска приложения изменений у этого замка не было.',
    not_in_data: 'нет в данных',
    intro_table: 'Все замки Атласа. «Соседи-враги» — сколько соседних замков у другой фракции: именно за такие замки идёт борьба. Нажмите на строку, чтобы увидеть замок на карте.',
    col_castle: 'Замок', col_owner: 'Владелец', col_garrison: 'Гарнизон', col_strength: 'Сила', col_held: 'Удерживается', col_front: 'Соседи-враги', col_status: 'Статус',
    intro_chronicle: 'Когда текущие владельцы взяли свои замки, и все смены владельца, которые приложение увидело, пока было запущено.',
    captures_title: 'Возраст текущих владений', changes_title: 'Журнал изменений',
    events_none: 'Изменений пока нет. Каждый новый снимок GGG сравнивается с предыдущим — оставьте приложение запущенным, и завоевания появятся здесь.',
    ev_capture: 'захвачен', ev_flags: 'статус изменился', ev_appeared: 'появился', ev_disappeared: 'исчез',
    intro_timeline: 'Сколько замков было у каждой фракции во времени — по всем снимкам, пока приложение работало.',
    timeline_none: 'Нужно минимум два снимка — график заполнится, пока приложение работает.',
    intro_accounts: 'Игроки по числу замков, которыми они владеют сейчас.',
    col_player: 'Игрок', col_faction: 'Фракция', col_castles: 'Замки', col_which: 'Какие',
    error_server: 'Не удалось загрузить данные: {0}', error_upstream: 'Последний запрос к GGG не удался: {0}', none: 'нет',
    d: 'д', h: 'ч', m: 'м',
  },
};

// ------------------------------------------------------------------ state
const S = {
  lang: localStorage.getItem('lang') || 'ru',
  castles: [], byIdx: new Map(), meta: {}, status: {}, events: [], timeline: [],
  selected: null,
  filters: { factions: new Set(FACTION_ORDER), q: '', mode: 'all' },
  sort: { key: 'commanders', dir: -1 },
  tab: 'table',
  flipY: localStorage.getItem('flipY') === '1',
  sizeBy: 'commanders', showIdx: false, showTerr: true,
  view: null, home: null, nextCheck: 0,
};

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const t = (k, ...a) => { let s = I18N[S.lang][k] ?? I18N.en[k] ?? k; a.forEach((v, i) => { s = s.replace('{' + i + '}', v); }); return s; };
const fColor = (f) => (FACTIONS[f] || {}).color || UNKNOWN_COLOR;
const fmtNum = (n) => Number(n ?? 0).toLocaleString(S.lang);
const fmtPct = (x) => Math.round(x * 100) + '%';
const fmtStr = (x) => (x == null ? '–' : Math.round(x * 100) + '%');
const dot = (f) => `<span class="dot" style="--c:${fColor(f)}"></span>`;
const fTag = (f) => `<span class="chip">${dot(f)}${esc(f ?? '?')}</span>`;
const accName = (a) => esc(String(a ?? '').replace(/#\d+$/, ''));
const accTag = (a) => { const m = String(a ?? '').match(/#\d+$/); return m ? `<span class="faint">${m[0]}</span>` : ''; };

function plural(n, forms) {
  if (S.lang !== 'ru') return n === 1 ? forms[0] : forms[1];
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return forms[0];
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return forms[1];
  return forms[2];
}
function fmtDate(iso) {
  if (!iso) return '–';
  return new Date(iso).toLocaleString(S.lang, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function fmtAgo(iso) {
  if (!iso) return '';
  const sec = (new Date(iso).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(S.lang, { numeric: 'auto' });
  const a = Math.abs(sec);
  if (a < 60) return rtf.format(Math.round(sec), 'second');
  if (a < 3600) return rtf.format(Math.round(sec / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(sec / 3600), 'hour');
  return rtf.format(Math.round(sec / 86400), 'day');
}
function heldMs(c) { return c.captured ? Date.now() - new Date(c.captured).getTime() : 0; }
function fmtDuration(ms) {
  let m = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(m / 1440); m -= d * 1440;
  const h = Math.floor(m / 60); m -= h * 60;
  if (d) return `${d}${t('d')} ${h}${t('h')}`;
  if (h) return `${h}${t('h')} ${m}${t('m')}`;
  return `${m}${t('m')}`;
}

function flagInfo(flags) {
  const out = [];
  for (const [k, v] of Object.entries(flags || {})) {
    if (v === false || v == null || v === 0) continue;
    const kind = /blood|moon/i.test(k) ? 'blood' : /attack|siege|contest|battle/i.test(k) ? 'attack' : 'other';
    out.push({ key: k, kind, value: v, label: kind === 'blood' ? t('blood_moon') : kind === 'attack' ? t('under_attack') : k });
  }
  return out;
}
const flagIcon = (k) => (k === 'blood' ? '☾' : k === 'attack' ? '⚔' : '⚑');
const neighbours = (c) => (c.adjacent_castle_indices || []).map((i) => S.byIdx.get(i)).filter(Boolean);
const enemyNeighbours = (c) => neighbours(c).filter((n) => n.faction !== c.faction);
const isFront = (c) => enemyNeighbours(c).length > 0;

function matches(c) {
  const f = S.filters;
  if (FACTIONS[c.faction] && !f.factions.has(c.faction)) return false;
  if (f.mode === 'front' && !isFront(c)) return false;
  if (f.mode === 'recent' && heldMs(c) > 86400e3) return false;
  if (f.q) {
    const q = f.q.toLowerCase().replace(/^#/, '');
    if (!(String(c.index) === q || String(c.account || '').toLowerCase().includes(q))) return false;
  }
  return true;
}

// ------------------------------------------------------------------ data
async function loadAll(force) {
  const btn = $('#refreshBtn');
  if (force) btn.classList.add('spin');
  try {
    const r = await fetch(dataUrl('castles', force), { cache: 'no-store' });
    const st = await r.json();
    S.status = st;
    S.nextCheck = Date.now() + CHECK_MS;
    if (!st.upstream) throw new Error(st.error || 'no data yet');
    showError(st.error ? t('error_upstream', st.error) : '');
    const changed = force || !S.castles.length || st.upstream.meta?.last_update !== S.meta.last_update;
    if (changed) {
      const prevByIdx = S.byIdx;
      S.meta = st.upstream.meta || {};
      S.castles = (st.upstream.data || []).slice().sort((a, b) => a.index - b.index);
      S.byIdx = new Map(S.castles.map((c) => [c.index, c]));
      const [ev, tl] = await Promise.all([
        fetch(dataUrl('events'), { cache: 'no-store' }).then((x) => x.json()).catch(() => []),
        fetch(dataUrl('timeline'), { cache: 'no-store' }).then((x) => x.json()).catch(() => []),
      ]);
      S.events = ev; S.timeline = tl;
      renderAll();
      if (typeof announceChanges === 'function') announceChanges(prevByIdx);
    } else renderStatus();
  } catch (e) {
    showError(t('error_server', e.message));
    S.nextCheck = Date.now() + CHECK_MS;
  } finally { btn.classList.remove('spin'); }
}
function showError(msg) { const el = $('#errorBar'); el.textContent = msg; el.classList.toggle('hidden', !msg); }

// ------------------------------------------------------------------ render
function renderAll() {
  applyLang();
  renderStatus();
  if (typeof renderWarRoom === 'function') { renderMe(); renderWarRoom(); renderOnboarding(); }
  renderStandings();
  renderToolbar();
  renderMap();
  renderSide();
  renderTab();
}
function rerenderFiltered() { renderStandings(); renderToolbar(); renderMap(); renderTab(); }

function applyLang() {
  document.documentElement.lang = S.lang;
  $('#langBtn').textContent = S.lang === 'ru' ? 'EN' : 'RU';
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
}

function renderStatus() {
  $('#lastUpdate').textContent = S.meta.last_update ? t('updated', fmtAgo(S.meta.last_update)) : '';
  $('#fetchInfo').textContent = S.status.fetched_at ? t('checked', fmtAgo(S.status.fetched_at)) : '';
}

function factionStats() {
  const total = S.castles.length || 1;
  return FACTION_ORDER.map((f) => {
    const cs = S.castles.filter((c) => c.faction === f);
    return {
      f, castles: cs.length, share: cs.length / total,
      commanders: cs.reduce((s, c) => s + (c.commanders || 0), 0),
      strength: cs.length ? cs.reduce((s, c) => s + (c.relative_strength || 0), 0) / cs.length : 0,
      front: cs.filter(isFront).length,
      players: new Set(cs.map((c) => c.account)).size,
    };
  }).sort((a, b) => b.castles - a.castles || b.commanders - a.commanders);
}

function renderStandings() {
  const stats = factionStats();
  $('#banners').innerHTML = stats.map((s, i) => `
    <div class="banner ${S.filters.factions.has(s.f) ? '' : 'off'}" style="--c:${fColor(s.f)};--art:${fArt(s.f)}" data-f="${s.f}">
      <div class="rank">${ROMAN[i]}${i === 0 ? `<span class="crown">♛ ${t('leader')}</span>` : ''}${typeof myFaction === 'function' && myFaction() === s.f ? `<span class="you">${t('you')}</span>` : ''}</div>
      <h2>${esc(s.f)}</h2>
      <div class="big"><b>${s.castles}</b><span>${plural(s.castles, t('castles_n'))}</span><em>${fmtPct(s.share)}</em></div>
      <div class="facts">
        <div><b>${fmtNum(s.commanders)}</b><span>${t('commanders')}</span></div>
        <div><b>${fmtStr(s.strength)}</b><span>${t('avg_strength')}</span></div>
        <div><b>${s.front}</b><span>${t('frontline')}</span></div>
        <div><b>${s.players}</b><span>${t('players')}</span></div>
      </div>
    </div>`).join('');
  $('#shareBar').innerHTML = stats.filter((s) => s.castles).map((s) =>
    `<div style="--c:${fColor(s.f)};flex:${s.castles}" title="${esc(s.f)} · ${s.castles} · ${fmtPct(s.share)}"></div>`).join('');
  $('#shareBar').setAttribute('aria-label', stats.map((s) => `${s.f} ${s.castles}`).join(', '));
  $('#totalCastles').textContent = `${S.castles.length} ${plural(S.castles.length, t('castles_n'))}`;
}

function renderToolbar() {
  $('#factionChips').innerHTML = FACTION_ORDER.map((f) =>
    `<button class="pill ${S.filters.factions.has(f) ? '' : 'off'}" style="--c:${fColor(f)}" data-f="${f}">${dot(f)}${f}</button>`).join('');
  document.querySelectorAll('#viewMode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.filters.mode));
}

// ------------------------------------------------------------------ map
const U = 30;
function layout() {
  const xs = S.castles.map((c) => c.block_x), ys = S.castles.map((c) => c.block_y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pos = new Map();
  for (const c of S.castles) pos.set(c.index, { x: (c.block_x - minX) * U, y: (S.flipY ? c.block_y - minY : maxY - c.block_y) * U });
  return { pos, w: (maxX - minX) * U, h: (maxY - minY) * U };
}
function radius(c, maxC) {
  if (S.sizeBy === 'uniform') return 10;
  if (S.sizeBy === 'strength') return 6 + 10 * Math.max(0, Math.min(1, c.relative_strength || 0));
  return 6.5 + 10 * Math.log1p(c.commanders || 0) / Math.log1p(maxC || 1);
}

function renderMap() {
  const svg = $('#map');
  if (!S.castles.length) { svg.innerHTML = ''; return; }
  const { pos, w, h } = layout();
  const pad = 50;
  S.home = [-pad, -pad, w + pad * 2, h + pad * 2];
  if (!S.view) S.view = S.home.slice();
  svg.setAttribute('viewBox', S.view.join(' '));
  const maxC = Math.max(...S.castles.map((c) => c.commanders || 0));
  const sel = S.selected != null ? S.byIdx.get(S.selected) : null;
  const focus = sel ? new Set([sel.index, ...(sel.adjacent_castle_indices || [])]) : null;
  const visible = (c) => (focus ? focus.has(c.index) : matches(c));

  const terr = S.showTerr ? territoryLayer(pos, visible, maxC) : '';

  const seen = new Set();
  let edges = '';
  for (const a of S.castles) {
    for (const bi of a.adjacent_castle_indices || []) {
      const b = S.byIdx.get(bi);
      if (!b) continue;
      const key = Math.min(a.index, bi) + '-' + Math.max(a.index, bi);
      if (seen.has(key)) continue;
      seen.add(key);
      const pa = pos.get(a.index), pb = pos.get(bi);
      const same = a.faction === b.faction;
      const hl = sel && (a.index === sel.index || bi === sel.index);
      const on = sel ? hl : visible(a) || visible(b);
      edges += `<line class="edge ${same ? '' : 'front'}" x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}"
        ${same ? `stroke="${fColor(a.faction)}" stroke-width="${hl ? 3 : 2}"` : ''}
        opacity="${on ? (hl ? 1 : S.showTerr ? (same ? 0.35 : 0.45) : (same ? 0.55 : 0.6)) : 0.06}"/>`;
    }
  }

  let nodes = '';
  const order = S.castles.slice().sort((a, b) => (a.commanders || 0) - (b.commanders || 0)); // big ones on top
  for (const c of order) {
    const p = pos.get(c.index), r = radius(c, maxC);
    const flags = flagInfo(c.flags);
    let rings = '';
    if (flags.some((f) => f.kind === 'blood')) rings += `<circle class="blood-ring" r="${r + 8}"/>`;
    if (flags.some((f) => f.kind === 'other')) rings += `<circle class="other-ring" r="${r + 5}"/>`;
    if (flags.some((f) => f.kind === 'attack')) rings += `<circle class="attack-ring" r="${r + 3}"/>`;
    nodes += `<g class="castle ${visible(c) ? '' : 'dim'}" data-i="${c.index}" transform="translate(${p.x},${p.y})">
      <circle r="${Math.max(r + 6, 14)}" fill="transparent"/>
      ${rings}
      ${c.index === S.selected ? `<circle class="sel-ring" r="${r + 6}"/>` : ''}
      <path class="icon" d="${TOWER}" transform="scale(${(r / 8).toFixed(3)})" fill="${fColor(c.faction)}"/>
      ${S.showIdx || c.index === S.selected ? `<text class="idx" y="${r + 13}">${c.index}</text>` : ''}
    </g>`;
  }
  svg.innerHTML = `${terr}<g>${edges}</g><g>${nodes}</g>`;

  const anyFlag = (k) => S.castles.some((c) => flagInfo(c.flags).some((f) => f.kind === k));
  $('#mapLegend').innerHTML =
    FACTION_ORDER.map((f) => `<span>${dot(f)}${f}</span>`).join('') +
    `<span><svg width="24" height="4"><line x1="1" y1="2" x2="23" y2="2" stroke="#e9dcc0" stroke-width="1.6" stroke-dasharray="2 5" stroke-linecap="round"/></svg>${t('frontline_edge')}</span>` +
    (anyFlag('attack') ? `<span style="color:#ffb4ad">⚔ ${t('under_attack')}</span>` : '') +
    (anyFlag('blood') ? `<span style="color:#ff8c9b">☾ ${t('blood_moon')}</span>` : '');
}

// ------------------------------------------------------------------ civ-style hex territories
const HEX = 8.5;                // hex circumradius in map units
const SQ3 = Math.sqrt(3);
const HEX_DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; // neighbour across edge k (pointy-top, y down)
const hexCenter = (q, r) => ({ x: HEX * SQ3 * (q + r / 2), y: HEX * 1.5 * r });
const hexCorner = (x, y, i) => { const a = Math.PI / 180 * (60 * i - 30); return [(x + HEX * Math.cos(a)).toFixed(1), (y + HEX * Math.sin(a)).toFixed(1)]; };
function pixelToHex(x, y) {
  const q = (SQ3 / 3 * x - y / 3) / HEX, r = (2 / 3 * y) / HEX, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r); const rs = Math.round(s);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return rq + ',' + rr;
}

// Every hex goes to the nearest castle; bigger garrisons reach a little further. Hexes too far from any castle stay unclaimed.
function computeTiles(pos, maxC) {
  const reach = U * 1.7;
  const src = S.castles.map((c) => ({ c, p: pos.get(c.index), w: 0.85 + 0.35 * Math.log1p(c.commanders || 0) / Math.log1p(maxC || 1) }));
  const [bx, by, bw, bh] = S.home;
  const tiles = new Map();
  const rMin = Math.floor(by / (1.5 * HEX)) - 1, rMax = Math.ceil((by + bh) / (1.5 * HEX)) + 1;
  for (let r = rMin; r <= rMax; r++) {
    const qMin = Math.floor(bx / (HEX * SQ3) - r / 2) - 1, qMax = Math.ceil((bx + bw) / (HEX * SQ3) - r / 2) + 1;
    for (let q = qMin; q <= qMax; q++) {
      const { x, y } = hexCenter(q, r);
      let best = null, bd = Infinity;
      for (const o of src) {
        const dx = o.p.x - x, dy = o.p.y - y, d = Math.sqrt(dx * dx + dy * dy) / o.w;
        if (d < bd) { bd = d; best = o.c; }
      }
      tiles.set(q + ',' + r, { q, r, x, y, owner: bd <= reach ? best : null });
    }
  }
  return tiles;
}

function territoryLayer(pos, visible, maxC) {
  const tiles = S.tiles = computeTiles(pos, maxC);
  const fill = {}, border = {}, clip = {};
  let empty = '', prov = '', selFill = '', selBorder = '';
  const sel = S.selected;
  for (const tl of tiles.values()) {
    const cs = [0, 1, 2, 3, 4, 5].map((i) => hexCorner(tl.x, tl.y, i));
    const poly = 'M' + cs.map((c) => c.join(',')).join('L') + 'Z';
    if (!tl.owner) { empty += poly; continue; }
    const f = tl.owner.faction, key = f + '|' + (visible(tl.owner) ? 1 : 0);
    fill[key] = (fill[key] || '') + poly;
    clip[f] = (clip[f] || '') + poly;
    if (tl.owner.index === sel) selFill += poly;
    for (let k = 0; k < 6; k++) {
      const [dq, dr] = HEX_DIRS[k];
      const nb = tiles.get((tl.q + dq) + ',' + (tl.r + dr));
      const no = nb ? nb.owner : null;
      const seg = `M${cs[k].join(',')}L${cs[(k + 1) % 6].join(',')}`;
      if (!no || no.faction !== f) border[key] = (border[key] || '') + seg;
      else if (no.index !== tl.owner.index && tl.owner.index < no.index) prov += seg;
      if (tl.owner.index === sel && (!no || no.index !== sel)) selBorder += seg;
    }
  }
  const fid = (f) => 'clip-' + String(f).replace(/\W/g, '');
  let out = `<defs>${Object.entries(clip).map(([f, d]) => `<clipPath id="${fid(f)}"><path d="${d}"/></clipPath>`).join('')}
    ${selFill ? `<clipPath id="clip-sel"><path d="${selFill}"/></clipPath>` : ''}</defs>
    <path d="${empty}" fill="none" stroke="#ffffff" stroke-opacity=".035" stroke-width=".8"/>`;
  for (const [key, d] of Object.entries(fill)) {
    const [f, vis] = key.split('|'), col = fColor(f), on = vis === '1';
    out += `<path d="${d}" fill="${col}" fill-opacity="${on ? 0.26 : 0.06}" stroke="${col}" stroke-opacity="${on ? 0.10 : 0.03}" stroke-width=".8"/>`;
  }
  out += `<path d="${prov}" fill="none" stroke="#0d0c0b" stroke-opacity=".45" stroke-width="1.1" stroke-dasharray="3 2.5"/>`;
  for (const [key, d] of Object.entries(border)) {
    const [f, vis] = key.split('|'), col = fColor(f), on = vis === '1';
    // clipped to the faction's own hexes, so each side of a border shows its own colour (Civ-style double line)
    out += `<g clip-path="url(#${fid(f)})" opacity="${on ? 1 : 0.25}" stroke-linecap="round" fill="none">
      <path d="${d}" stroke="${col}" stroke-opacity=".22" stroke-width="12"/>
      <path d="${d}" stroke="${col}" stroke-width="4.5"/></g>`;
  }
  if (selFill) {
    out += `<path d="${selFill}" fill="#fff" fill-opacity=".07"/>
      <g clip-path="url(#clip-sel)" fill="none"><path d="${selBorder}" stroke="#f3dca3" stroke-width="5" stroke-linecap="round"/></g>`;
  }
  return out;
}
const tileOwnerAt = (x, y) => (S.tiles ? S.tiles.get(pixelToHex(x, y))?.owner : null) || null;

function castleTooltip(c) {
  const flags = flagInfo(c.flags);
  const en = enemyNeighbours(c).length;
  return `<div class="tt-head" style="--c:${fColor(c.faction)}">${dot(c.faction)}${t('castle')} #${c.index}<em>${esc(c.faction)}</em></div>
    <div class="row"><span>${t('col_owner')}</span><span>${accName(c.account)}</span></div>
    <div class="row"><span>${t('garrison')}</span><span class="num">${fmtNum(c.commanders)}</span></div>
    <div class="row"><span>${t('strength')}</span><span class="num">${fmtStr(c.relative_strength)}</span></div>
    <div class="row"><span>${t('held_for')}</span><span class="num">${fmtDuration(heldMs(c))}</span></div>
    ${en ? `<div class="row"><span>${t('enemy_nb')}</span><span class="num">${en}</span></div>` : ''}
    ${flags.map((f) => `<div class="row"><span>${flagIcon(f.kind)}</span><span>${esc(f.label)}</span></div>`).join('')}`;
}

function showTip(html, ev) {
  const tip = $('#tooltip');
  tip.innerHTML = html;
  tip.classList.remove('hidden');
  const r = tip.getBoundingClientRect();
  let x = ev.clientX + 16, y = ev.clientY + 16;
  if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 16;
  if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 16;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
const hideTip = () => $('#tooltip').classList.add('hidden');

function zoomAt(k, px, py) {
  const [vx, vy, vw, vh] = S.view;
  const nw = Math.min(Math.max(vw * k, 150), S.home[2] * 2.5), nh = vh * (nw / vw);
  if (px == null) { px = vx + vw / 2; py = vy + vh / 2; }
  S.view = [px - (px - vx) * (nw / vw), py - (py - vy) * (nh / vh), nw, nh];
  $('#map').setAttribute('viewBox', S.view.join(' '));
}
function svgPoint(svg, e, view) {
  const rect = svg.getBoundingClientRect();
  const [vx, vy, vw, vh] = view;
  const scale = Math.max(vw / rect.width, vh / rect.height);
  const ox = vx - (rect.width * scale - vw) / 2, oy = vy - (rect.height * scale - vh) / 2;
  return { x: ox + (e.clientX - rect.left) * scale, y: oy + (e.clientY - rect.top) * scale, scale };
}

function setupMapInteraction() {
  const svg = $('#map');
  let drag = null;
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!S.view) return;
    const p = svgPoint(svg, e, S.view);
    zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, p.x, p.y);
  }, { passive: false });
  svg.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, view: S.view.slice(), moved: false };
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', (e) => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) { drag.moved = true; svg.classList.add('dragging'); hideTip(); }
      if (drag.moved) {
        const { scale } = svgPoint(svg, e, drag.view);
        S.view = [drag.view[0] - dx * scale, drag.view[1] - dy * scale, drag.view[2], drag.view[3]];
        svg.setAttribute('viewBox', S.view.join(' '));
      }
      return;
    }
    const g = e.target.closest('.castle');
    const c = g ? S.byIdx.get(+g.dataset.i) : S.showTerr && S.view ? tileOwnerAt(svgPoint(svg, e, S.view).x, svgPoint(svg, e, S.view).y) : null;
    if (c) showTip(castleTooltip(c), e); else hideTip();
  });
  svg.addEventListener('pointerup', (e) => {
    const wasDrag = drag && drag.moved;
    drag = null;
    svg.classList.remove('dragging');
    if (wasDrag) return;
    const g = document.elementFromPoint(e.clientX, e.clientY)?.closest('.castle');
    const c = g ? S.byIdx.get(+g.dataset.i) : S.showTerr ? tileOwnerAt(svgPoint(svg, e, S.view).x, svgPoint(svg, e, S.view).y) : null;
    select(c ? c.index : null);
  });
  svg.addEventListener('pointerleave', hideTip);
  document.querySelector('.zoom').addEventListener('click', (e) => {
    const z = e.target.closest('[data-zoom]')?.dataset.zoom;
    if (z === 'in') zoomAt(1 / 1.3);
    if (z === 'out') zoomAt(1.3);
    if (z === 'reset') { S.view = S.home.slice(); $('#map').setAttribute('viewBox', S.view.join(' ')); }
  });
}

function select(idx) {
  S.selected = idx;
  renderMap();
  renderSide();
  if (S.tab === 'table') renderTab();
}

// ------------------------------------------------------------------ side panel
function renderSide() {
  const el = $('#side');
  const c = S.selected != null ? S.byIdx.get(S.selected) : null;
  el.innerHTML = c ? castleCard(c) : overview();
}

function overview() {
  const recent = S.castles.filter((c) => c.captured).sort((a, b) => b.captured.localeCompare(a.captured)).slice(0, 8);
  const strong = S.castles.slice().sort((a, b) => (b.commanders || 0) - (a.commanders || 0)).slice(0, 5);
  const hot = S.castles.filter((c) => flagInfo(c.flags).length);
  const row = (c, right) => `<li data-i="${c.index}" style="--c:${fColor(c.faction)}">
      <div><div class="t">${t('castle')} #${c.index}</div><div class="s">${esc(c.faction)} · ${accName(c.account)}</div></div>
      <div class="r">${right}</div></li>`;
  return `<div class="side-scroll">
    ${hot.length ? `<section><h3>${t('hot_title')}</h3><p class="hint">${t('hot_hint')}</p><ul class="feed">${hot.map((c) =>
      row(c, flagInfo(c.flags).map((f) => `<b>${flagIcon(f.kind)} ${esc(f.label)}</b>`).join(''))).join('')}</ul></section>` : ''}
    <section><h3>${t('recent_title')}</h3><p class="hint">${t('recent_hint')}</p>
      <ul class="feed">${recent.map((c) => row(c, `<b>${fmtAgo(c.captured)}</b>${fmtDate(c.captured)}`)).join('')}</ul></section>
    <section><h3>${t('strong_title')}</h3><p class="hint">${t('strong_hint')}</p>
      <ul class="feed">${strong.map((c) => row(c, `<b>${fmtNum(c.commanders)}</b>${plural(c.commanders || 0, t('cmd_n'))}`)).join('')}</ul></section>
  </div>`;
}

function castleCard(c) {
  const flags = flagInfo(c.flags);
  const en = enemyNeighbours(c);
  const adj = c.adjacent_castle_indices || [];
  const hist = S.events.filter((e) => e.index === c.index);
  return `<div class="castle-card" style="--c:${fColor(c.faction)};--art:${fArt(c.faction)}">
    <div class="head">
      <button class="close" data-close title="×">✕</button>
      <div class="kicker">${dot(c.faction)}${esc(c.faction)}</div>
      <h2>${t('castle')} #${c.index}</h2>
      <div class="owner">${accName(c.account)} ${accTag(c.account)}</div>
      <div class="since">${t('captured_on', fmtDate(c.captured))} · ${fmtAgo(c.captured)}</div>
    </div>
    <div class="side-scroll">
      <div class="stats4">
        <div class="stat"><span>${t('garrison')}</span><b>${fmtNum(c.commanders)}</b> <small>${plural(c.commanders || 0, t('cmd_n'))}</small></div>
        <div class="stat"><span>${t('rel_strength')}</span><b>${fmtStr(c.relative_strength)}</b><div class="meter"><i style="width:${(c.relative_strength || 0) * 100}%"></i></div></div>
        <div class="stat"><span>${t('held_for')}</span><b>${fmtDuration(heldMs(c))}</b></div>
        <div class="stat"><span>${t('enemy_nb')}</span><b>${en.length}</b> <small>/ ${adj.length}</small></div>
      </div>
      <section><h3>${t('flags')}</h3>
        ${flags.length ? flags.map((f) => `<span class="flag ${f.kind}" title="${esc(f.key)}">${flagIcon(f.kind)} ${esc(f.label)}</span>`).join('') : `<p class="hint">${t('no_flags')}</p>`}
      </section>
      <section><h3>${t('neighbours')}</h3>
        <ul class="neigh">${adj.map((i) => {
          const n = S.byIdx.get(i);
          if (!n) return `<li class="faint">#${i} · ${t('not_in_data')}</li>`;
          const enemy = n.faction !== c.faction;
          return `<li data-i="${i}" class="${enemy ? 'enemy' : ''}">${dot(n.faction)}
            <span>#${i} <span class="acc">${accName(n.account)}</span></span>
            <span class="num">${enemy ? `<span class="tag">⚔ ${t('enemy')}</span> ` : ''}${fmtNum(n.commanders)}</span></li>`;
        }).join('')}</ul>
      </section>
      <section><h3>${t('history')}</h3>
        ${hist.length ? `<ul class="events">${hist.map(eventLine).join('')}</ul>` : `<p class="hint">${t('no_history')}</p>`}
      </section>
      <p class="hint" style="margin-top:18px">${t('position')}: x ${c.block_x}, y ${c.block_y}</p>
    </div>
  </div>`;
}

// ------------------------------------------------------------------ tabs
function renderTab() {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
  document.querySelectorAll('.tab').forEach((d) => d.classList.toggle('hidden', d.id !== 'tab-' + S.tab));
  ({ table: renderTable, chronicle: renderChronicle, timeline: renderTimeline, accounts: renderAccounts })[S.tab]();
}

const COLS = [
  { key: 'index', label: 'col_castle', get: (c) => c.index },
  { key: 'account', label: 'col_owner', get: (c) => String(c.account || '').toLowerCase() },
  { key: 'commanders', label: 'col_garrison', r: true, get: (c) => c.commanders || 0 },
  { key: 'strength', label: 'col_strength', get: (c) => c.relative_strength || 0 },
  { key: 'held', label: 'col_held', r: true, get: (c) => heldMs(c) },
  { key: 'enemy', label: 'col_front', r: true, get: (c) => enemyNeighbours(c).length },
  { key: 'flags', label: 'col_status', get: (c) => flagInfo(c.flags).length },
];

function renderTable() {
  const col = COLS.find((c) => c.key === S.sort.key) || COLS[0];
  const rows = S.castles.filter(matches).sort((a, b) => {
    const x = col.get(a), y = col.get(b);
    return (x < y ? -1 : x > y ? 1 : a.index - b.index) * S.sort.dir;
  });
  $('#tab-table').innerHTML = `<p class="tab-intro">${t('intro_table')}</p><div class="tbl-wrap"><table>
    <thead><tr>${COLS.map((c) => `<th data-sort="${c.key}" class="${c.r ? 'r' : ''} ${c.key === S.sort.key ? 'sorted' : ''}">${t(c.label)}${c.key === S.sort.key ? (S.sort.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((c) => {
      const flags = flagInfo(c.flags);
      const en = enemyNeighbours(c).length;
      return `<tr data-i="${c.index}" class="${c.index === S.selected ? 'sel' : ''}">
        <td class="idxcell">#${c.index}</td>
        <td><div class="who">${dot(c.faction)}<div>${accName(c.account)} ${accTag(c.account)}<small>${esc(c.faction)}</small></div></div></td>
        <td class="r num">${fmtNum(c.commanders)}</td>
        <td class="num">${fmtStr(c.relative_strength)}<span class="bar"><i style="width:${(c.relative_strength || 0) * 100}%"></i></span></td>
        <td class="r num" title="${esc(fmtDate(c.captured))}">${fmtDuration(heldMs(c))}</td>
        <td class="r"><span class="badge ${en ? '' : 'zero'}">${en}</span></td>
        <td>${flags.map((f) => `<span class="flag ${f.kind}">${flagIcon(f.kind)} ${esc(f.label)}</span>`).join('') || '<span class="faint">—</span>'}</td>
      </tr>`;
    }).join('')}</tbody></table></div>`;
}

function eventLine(e) {
  const when = `<time title="${esc(e.detected)}">${fmtDate(e.detected)}</time>`;
  let body;
  if (e.type === 'capture') {
    body = `<b>#${e.index}</b> ${t('ev_capture')}: ${fTag(e.prev_faction)} <span class="muted">${accName(e.prev_account)}</span>
      <span class="arrow">→</span> ${fTag(e.faction)} <span class="muted">${accName(e.account)}</span>`;
  } else if (e.type === 'flags') {
    const lbl = (f) => flagInfo(f).map((x) => x.label).join(', ') || t('none');
    body = `<b>#${e.index}</b> ${t('ev_flags')}: ${esc(lbl(e.prev_flags))} <span class="arrow">→</span> ${esc(lbl(e.flags))}`;
  } else {
    body = `<b>#${e.index}</b> ${t('ev_' + e.type)} ${fTag(e.faction)} <span class="muted">${accName(e.account)}</span>`;
  }
  return `<li data-i="${e.index}">${when}<span>${body}</span></li>`;
}

function legendHtml(names) { return `<div class="legend">${names.map((f) => `<span>${dot(f)}${esc(f)}</span>`).join('')}</div>`; }
function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
const ticks = (max, n = 4) => Array.from({ length: n + 1 }, (_, i) => (max / n) * i);

function renderChronicle() {
  const el = $('#tab-chronicle');
  const list = S.events.filter((e) => { const c = S.byIdx.get(e.index); return !c || matches(c) || S.filters.factions.has(e.prev_faction); });
  el.innerHTML = `<p class="tab-intro">${t('intro_chronicle')}</p>
    <div class="chart-block"><h4>${t('captures_title')}</h4><div id="capHost"></div></div>
    <div class="chart-block"><h4>${t('changes_title')}</h4>
      ${list.length ? `<ul class="events">${list.slice(0, 1000).map(eventLine).join('')}</ul>` : `<p class="note">${t('events_none')}</p>`}</div>`;
  renderCaptures($('#capHost'));
}

// Stacked histogram of when each current owner captured their castle.
function renderCaptures(el) {
  const cs = S.castles.filter(matches).filter((c) => c.captured);
  if (!cs.length) { el.innerHTML = ''; return; }
  const times = cs.map((c) => new Date(c.captured).getTime());
  const span = Date.now() - Math.min(...times);
  const bin = span <= 2 * 86400e3 ? 3600e3 : span <= 10 * 86400e3 ? 6 * 3600e3 : 86400e3;
  const tz = new Date().getTimezoneOffset() * 60e3;
  const start = Math.floor((Math.min(...times) - tz) / bin) * bin + tz;
  const n = Math.max(1, Math.ceil((Date.now() - start) / bin));
  const bins = Array.from({ length: n }, (_, i) => ({ t: start + i * bin, by: {} }));
  for (const c of cs) {
    const b = bins[Math.min(n - 1, Math.floor((new Date(c.captured).getTime() - start) / bin))];
    b.by[c.faction] = (b.by[c.faction] || 0) + 1;
  }
  const names = FACTION_ORDER.filter((f) => cs.some((c) => c.faction === f));
  const W = Math.max(600, el.clientWidth || 900), H = 240, m = { l: 32, r: 8, t: 8, b: 26 };
  const max = niceMax(Math.max(...bins.map((b) => Object.values(b.by).reduce((s, v) => s + v, 0))));
  const bw = (W - m.l - m.r) / n;
  const y = (v) => H - m.b - (v / max) * (H - m.t - m.b);
  let bars = '';
  bins.forEach((b, i) => {
    let acc = 0;
    const segs = names.filter((f) => b.by[f]);
    segs.forEach((f, si) => {
      const v = b.by[f], gap = si > 0 ? 2 : 0;
      const y0 = y(acc) - gap, y1 = y(acc + v), hgt = Math.max(0, y0 - y1);
      const x = m.l + i * bw + 2, wdt = Math.max(1, bw - 4), rr = Math.min(4, hgt, wdt / 2);
      bars += si === segs.length - 1
        ? `<path d="M${x},${y0} V${y1 + rr} q0,-${rr} ${rr},-${rr} H${x + wdt - rr} q${rr},0 ${rr},${rr} V${y0} Z" fill="${fColor(f)}" data-bin="${i}"/>`
        : `<rect x="${x}" y="${y1}" width="${wdt}" height="${hgt}" fill="${fColor(f)}" data-bin="${i}"/>`;
      acc += v;
    });
  });
  const fmtBin = (ts) => new Date(ts).toLocaleString(S.lang, bin >= 86400e3 ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', hour: '2-digit' });
  const every = Math.ceil(n / Math.max(1, Math.floor((W - m.l - m.r) / 90)));
  el.innerHTML = `${legendHtml(names)}<svg class="chart" viewBox="0 0 ${W} ${H}">
      <g class="grid">${ticks(max).map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
      <g class="axis">${ticks(max).map((v) => `<text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`).join('')}
      ${bins.map((b, i) => (i % every ? '' : `<text x="${m.l + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${fmtBin(b.t)}</text>`)).join('')}</g>
      <g>${bars}</g></svg>`;
  const svg = el.querySelector('svg');
  svg.addEventListener('pointermove', (e) => {
    const tgt = e.target.closest('[data-bin]');
    if (!tgt) return hideTip();
    const b = bins[+tgt.dataset.bin];
    const total = Object.values(b.by).reduce((s, v) => s + v, 0);
    showTip(`<div class="tt-head">${fmtBin(b.t)} – ${fmtBin(b.t + bin)}</div>` +
      names.filter((f) => b.by[f]).map((f) => `<div class="row"><span>${fTag(f)}</span><span class="num">${b.by[f]}</span></div>`).join('') +
      `<div class="row"><span>Σ</span><span class="num">${total}</span></div>`, e);
  });
  svg.addEventListener('pointerleave', hideTip);
}

function renderTimeline() {
  const el = $('#tab-timeline');
  const pts = S.timeline.filter((p) => p.t).map((p) => ({ t: new Date(p.t).getTime(), f: p.factions || {} }));
  if (pts.length < 2) { el.innerHTML = `<p class="tab-intro">${t('intro_timeline')}</p><p class="note">${t('timeline_none')}</p>`; return; }
  const names = FACTION_ORDER.filter((f) => pts.some((p) => p.f[f]));
  const W = Math.max(600, el.clientWidth || 900), H = 300, m = { l: 32, r: 110, t: 12, b: 26 };
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const max = niceMax(Math.max(...pts.flatMap((p) => names.map((f) => p.f[f]?.castles || 0))));
  const x = (ts) => m.l + ((ts - t0) / Math.max(1, t1 - t0)) * (W - m.l - m.r);
  const y = (v) => H - m.b - (v / max) * (H - m.t - m.b);
  const lines = names.map((f) => `<path class="series" stroke="${fColor(f)}" d="${pts.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ',' + y(p.f[f]?.castles || 0).toFixed(1)).join(' ')}"/>`).join('');
  const last = pts[pts.length - 1];
  const ends = names.map((f) => ({ f, v: last.f[f]?.castles || 0, y: y(last.f[f]?.castles || 0) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  const labels = ends.map((e) => `<text x="${W - m.r + 10}" y="${e.y + 4}" fill="#ece6dc" font-size="12">${e.f} · ${e.v}</text>`).join('');
  const fmtT = (ts) => new Date(ts).toLocaleString(S.lang, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const nx = Math.max(2, Math.floor((W - m.l - m.r) / 150));
  const xt = Array.from({ length: nx + 1 }, (_, i) => t0 + ((t1 - t0) / nx) * i);
  el.innerHTML = `<p class="tab-intro">${t('intro_timeline')}</p>${legendHtml(names)}
    <svg class="chart" viewBox="0 0 ${W} ${H}" id="tlChart">
      <g class="grid">${ticks(max).map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
      <g class="axis">${ticks(max).map((v) => `<text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`).join('')}
        ${xt.map((ts) => `<text x="${x(ts)}" y="${H - 6}" text-anchor="middle">${fmtT(ts)}</text>`).join('')}</g>
      ${lines}${labels}
      <line class="cross hidden" id="tlCross" y1="${m.t}" y2="${H - m.b}"/><g id="tlDots"></g>
      <rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent" id="tlHit"/>
    </svg>`;
  const svg = $('#tlChart');
  $('#tlHit').addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * W;
    let best = pts[0];
    for (const p of pts) if (Math.abs(x(p.t) - sx) < Math.abs(x(best.t) - sx)) best = p;
    const cx = x(best.t), cross = $('#tlCross');
    cross.classList.remove('hidden'); cross.setAttribute('x1', cx); cross.setAttribute('x2', cx);
    $('#tlDots').innerHTML = names.map((f) => `<circle cx="${cx}" cy="${y(best.f[f]?.castles || 0)}" r="4.5" fill="${fColor(f)}" stroke="#161412" stroke-width="2"/>`).join('');
    showTip(`<div class="tt-head">${fmtT(best.t)}</div>` + names.map((f) => `<div class="row"><span>${fTag(f)}</span><span class="num">${best.f[f]?.castles || 0}</span></div>`).join(''), e);
  });
  $('#tlHit').addEventListener('pointerleave', () => { hideTip(); $('#tlCross').classList.add('hidden'); $('#tlDots').innerHTML = ''; });
}

function renderAccounts() {
  const m = new Map();
  for (const c of S.castles.filter(matches)) {
    const a = m.get(c.account) || { account: c.account, castles: [], commanders: 0, factions: new Set() };
    a.castles.push(c.index); a.commanders += c.commanders || 0; a.factions.add(c.faction);
    m.set(c.account, a);
  }
  const rows = [...m.values()].sort((a, b) => b.castles.length - a.castles.length || b.commanders - a.commanders);
  $('#tab-accounts').innerHTML = `<p class="tab-intro">${t('intro_accounts')}</p><div class="tbl-wrap"><table>
    <thead><tr><th>#</th><th>${t('col_player')}</th><th>${t('col_faction')}</th><th class="r">${t('col_castles')}</th><th class="r">${t('commanders')}</th><th>${t('col_which')}</th></tr></thead>
    <tbody>${rows.map((a, i) => `<tr data-i="${a.castles[0]}"><td class="idxcell">${i + 1}</td>
      <td>${accName(a.account)} ${accTag(a.account)}</td><td>${[...a.factions].map(fTag).join(' ')}</td>
      <td class="r num"><b>${a.castles.length}</b></td><td class="r num">${fmtNum(a.commanders)}</td>
      <td class="muted">${a.castles.map((x) => '#' + x).join(', ')}</td></tr>`).join('')}</tbody></table></div>`;
}

// ------------------------------------------------------------------ wiring
function toggleFaction(f) {
  const s = S.filters.factions;
  s.has(f) ? s.delete(f) : s.add(f);
  if (!s.size) FACTION_ORDER.forEach((x) => s.add(x)); // never leave the map empty
  rerenderFiltered();
}

function setup() {
  $('#flipY').checked = S.flipY;
  $('#refreshBtn').addEventListener('click', () => loadAll(true));
  $('#langBtn').addEventListener('click', () => { S.lang = S.lang === 'ru' ? 'en' : 'ru'; localStorage.setItem('lang', S.lang); renderAll(); });
  $('#factionChips').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) toggleFaction(b.dataset.f); });
  $('#banners').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) toggleFaction(b.dataset.f); });
  $('#viewMode').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) { S.filters.mode = b.dataset.mode; rerenderFiltered(); } });
  $('#search').addEventListener('input', (e) => { S.filters.q = e.target.value.trim(); rerenderFiltered(); });
  $('#sizeBy').addEventListener('change', (e) => { S.sizeBy = e.target.value; renderMap(); });
  $('#showIdx').addEventListener('change', (e) => { S.showIdx = e.target.checked; renderMap(); });
  $('#showTerr').addEventListener('change', (e) => { S.showTerr = e.target.checked; renderMap(); });
  $('#flipY').addEventListener('change', (e) => { S.flipY = e.target.checked; localStorage.setItem('flipY', S.flipY ? '1' : '0'); renderMap(); });
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { S.tab = b.dataset.tab; renderTab(); } });
  document.querySelector('.lower').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-sort]');
    if (th) {
      const k = th.dataset.sort;
      S.sort = { key: k, dir: S.sort.key === k ? -S.sort.dir : (k === 'index' || k === 'account' ? 1 : -1) };
      renderTable();
      return;
    }
    const row = e.target.closest('[data-i]');
    if (row) { select(+row.dataset.i); $('.war').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  $('#side').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return select(null);
    const row = e.target.closest('[data-i]');
    if (row) select(+row.dataset.i);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.selected != null) select(null); });
  setupMapInteraction();
  let resizeT;
  addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (S.tab !== 'table') renderTab(); }, 200); });

  applyLang();
  if (typeof renderOnboarding === 'function') { renderMe(); renderOnboarding(); }
  loadAll(false);
  setInterval(() => { if (Date.now() >= S.nextCheck) loadAll(false); else renderStatus(); }, 1000);
}

// start once every script (incl. warroom.js) has run
addEventListener('DOMContentLoaded', setup);
