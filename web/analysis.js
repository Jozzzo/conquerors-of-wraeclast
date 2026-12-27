'use strict';
// Map lenses (Civ-style overlays), vulnerability / key-castle analysis, and the Balance of power tab.
// Loaded after app.js; uses its globals.

Object.assign(I18N.en, {
  lens: 'Map lens', lens_faction: 'Factions', lens_vuln: 'Weak spots', lens_garrison: 'Garrison', lens_strength: 'Strength',
  lens_fresh: 'Fresh captures', lens_key: 'Key castles',
  lensd_vuln: 'Our estimate: weak garrison, low strength, enemies around, under attack',
  lensd_garrison: 'Commanders stationed in the castle', lensd_strength: 'Relative strength from the API',
  lensd_fresh: 'How recently the castle changed hands', lensd_key: 'Losing it cuts the faction\'s territory apart',
  low: 'low', high: 'high', old: 'long ago', recent: 'just now', none_cut: 'no effect', many_cut: 'cuts off many',
  vuln: 'Vulnerability', why: 'Why', r_garrison: 'weak garrison ({0})', r_strength: 'low strength ({0})',
  r_enemies: '{0} of {1} neighbours are enemies', r_hot: 'under attack / blood moon', r_rear: 'deep in our territory',
  key_castle: 'Key castle', key_cut: 'if lost, {0} {1} get cut off',
  bal_now: 'Power comparison', bal_now_hint: 'Each bar is 100% of the Atlas for one measure — who dominates what.',
  m_castles: 'Castles', m_territory: 'Territory', m_garrison: 'Garrison', m_front: 'On the front', m_players: 'Players',
  bal_tug: 'Tug of war', bal_tug_hint: 'Share of castles over time, from every recorded snapshot.',
  bal_flow: 'Who takes from whom', bal_flow_hint: 'Captures recorded since the app started: rows took the castles, columns lost them.',
  took: 'took', lost: 'lost', net: 'net', from: 'from {0}', no_flow: 'No captures recorded yet — this fills in as castles change hands.',
  tug_none: 'Needs a few more snapshots — the chart fills in while the collector runs.',
});
Object.assign(I18N.ru, {
  lens: 'Слой карты', lens_faction: 'Фракции', lens_vuln: 'Слабые места', lens_garrison: 'Гарнизон', lens_strength: 'Сила',
  lens_fresh: 'Свежие захваты', lens_key: 'Ключевые замки',
  lensd_vuln: 'Наша оценка: слабый гарнизон, низкая сила, враги вокруг, атака',
  lensd_garrison: 'Сколько командиров стоит в замке', lensd_strength: 'Относительная сила из API',
  lensd_fresh: 'Как недавно замок сменил владельца', lensd_key: 'Потеря замка разрезает территорию фракции',
  low: 'низкий', high: 'высокий', old: 'давно', recent: 'только что', none_cut: 'не влияет', many_cut: 'отрезает много',
  vuln: 'Уязвимость', why: 'Почему', r_garrison: 'слабый гарнизон ({0})', r_strength: 'низкая сила ({0})',
  r_enemies: 'врагов среди соседей: {0} из {1}', r_hot: 'под атакой / кровавой луной', r_rear: 'в глубине своей территории',
  key_castle: 'Ключевой замок', key_cut: 'при потере отрежет {0} {1}',
  bal_now: 'Расклад сил', bal_now_hint: 'Каждая полоса — 100% Атласа по одному показателю: кто чем владеет.',
  m_castles: 'Замки', m_territory: 'Территория', m_garrison: 'Гарнизон', m_front: 'На фронте', m_players: 'Игроки',
  bal_tug: 'Перетягивание каната', bal_tug_hint: 'Доля замков во времени по всем записанным снимкам.',
  bal_flow: 'Кто у кого забирает', bal_flow_hint: 'Захваты с момента запуска сборщика: по строкам — кто взял, по столбцам — у кого.',
  took: 'взяли', lost: 'потеряли', net: 'итог', from: 'у {0}', no_flow: 'Захватов пока не записано — таблица заполнится, когда замки начнут переходить из рук в руки.',
  tug_none: 'Нужно ещё несколько снимков — график заполнится, пока работает сборщик.',
});

// ---------------------------------------------------------------- analysis
const RAMPS = { // sequential, one hue each, dark (low) → bright (high) on the dark map
  red:    ['#3a2422', '#5a2a25', '#7f3329', '#a83f2e', '#d35236', '#ff7350'],
  gold:   ['#2c2617', '#46391c', '#665222', '#8d6f29', '#b98f2f', '#eabb4c'],
  violet: ['#272033', '#3a2d52', '#523e78', '#6c51a0', '#8a66c8', '#ae86ef'],
};

function quantile(arr, q) {
  const a = arr.slice().sort((x, y) => x - y);
  return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : 0;
}

// Heuristic: how easy this castle looks to take. Not an official number.
function vulnerability(c) {
  const p90 = S._p90 ?? (S._p90 = quantile(S.castles.map((x) => x.commanders || 0), 0.9));
  const nb = neighbours(c).filter((n) => !n.destroyed), en = enemyNeighbours(c).length;
  const gw = 1 - Math.min(1, Math.log1p(c.commanders || 0) / Math.log1p(Math.max(1, p90)));
  const sw = 1 - Math.max(0, Math.min(1, c.relative_strength || 0));
  const ew = nb.length ? en / nb.length : 0;
  const hot = flagInfo(c.flags).some((f) => f.kind === 'attack' || f.kind === 'blood');
  let score = en ? 0.35 * gw + 0.25 * sw + 0.4 * ew : 0.25 * (0.6 * gw + 0.4 * sw);
  if (hot) score += 0.25;
  score = Math.max(0, Math.min(1, score));
  const why = [];
  if (hot) why.push(t('r_hot'));
  if (en) why.push(t('r_enemies', en, nb.length)); else why.push(t('r_rear'));
  if (gw > 0.5) why.push(t('r_garrison', fmtNum(c.commanders)));
  if (sw > 0.5) why.push(t('r_strength', fmtStr(c.relative_strength)));
  return { score, why };
}

// For each castle: how many castles of its faction would be cut off from the main body if it fell
// (articulation points of the faction's adjacency graph).
function keyCastles() {
  if (S._keyFor === S.meta.last_update && S._key) return S._key;
  const res = new Map();
  for (const f of new Set(living().map((c) => c.faction))) {
    const own = S.castles.filter((c) => c.faction === f);
    const ids = new Set(own.map((c) => c.index));
    const comp = (skip) => { // sizes of connected pieces without `skip`
      const seen = new Set([skip]), sizes = [];
      for (const c of own) {
        if (seen.has(c.index)) continue;
        let n = 0; const st = [c.index]; seen.add(c.index);
        while (st.length) {
          const i = st.pop(); n++;
          for (const j of S.byIdx.get(i).adjacent_castle_indices || []) if (ids.has(j) && !seen.has(j)) { seen.add(j); st.push(j); }
        }
        sizes.push(n);
      }
      return sizes;
    };
    const base = comp(null).sort((a, b) => b - a);
    for (const c of own) {
      const sizes = comp(c.index).sort((a, b) => b - a);
      // castles stranded = everything not in the largest remaining piece, minus what was already detached before
      const stranded = sizes.slice(1).reduce((s, x) => s + x, 0) - base.slice(1).reduce((s, x) => s + x, 0);
      res.set(c.index, Math.max(0, stranded));
    }
  }
  S._keyFor = S.meta.last_update; S._key = res;
  return res;
}

const LENSES = {
  faction:  { icon: 'flag' },
  vuln:     { icon: 'alert',  ramp: 'red',    lo: 'low', hi: 'high', value: (c) => vulnerability(c).score },
  key:      { icon: 'pin',    ramp: 'red',    lo: 'none_cut', hi: 'many_cut', value: (c) => { const k = keyCastles().get(c.index) || 0; return k ? Math.min(1, 0.25 + Math.log1p(k) / Math.log1p(12)) : 0; } },
  garrison: { icon: 'shield', ramp: 'gold',   lo: 'low', hi: 'high', value: (c) => Math.min(1, Math.log1p(c.commanders || 0) / Math.log1p(Math.max(1, S._p99 ?? (S._p99 = quantile(S.castles.map((x) => x.commanders || 0), 0.98))))) },
  strength: { icon: 'bolt',   ramp: 'gold',   lo: 'low', hi: 'high', value: (c) => Math.max(0, Math.min(1, c.relative_strength || 0)) },
  fresh:    { icon: 'clock',  ramp: 'violet', lo: 'old', hi: 'recent', value: (c) => (c.captured ? Math.max(0, 1 - Math.log1p(heldMs(c) / 3600e3) / Math.log1p(24 * 7)) : 0) },
  strikes:  { icon: 'weapon', fill: (c) => strikeFill(c), legend: () => strikeLegend() }, // strikes.js
};
S.lens = LENSES[localStorage.getItem('lens')] ? localStorage.getItem('lens') : 'faction';

// called by territoryLayer: colour for a castle's province under the active lens (null = faction colours)
function lensFill(c) {
  const L = LENSES[S.lens];
  if (L?.fill) return L.fill(c);
  if (!L || !L.value) return null;
  if (c.destroyed) return '#1b1a19';
  const v = L.value(c);
  const ramp = RAMPS[L.ramp];
  return ramp[Math.min(ramp.length - 1, Math.floor(v * ramp.length))];
}

function renderLensBar() {
  const el = $('#lensBar');
  if (!el) return;
  el.innerHTML = `<span class="lens-title">${t('lens')}</span>` + Object.entries(LENSES).map(([k, L]) =>
    `<button data-lens="${k}" class="${S.lens === k ? 'on' : ''}" ${k !== 'faction' ? tipAttr(t('lensd_' + k)) : ''}>${icon(L.icon)}<span>${t('lens_' + k)}</span></button>`).join('');
}

function lensLegend() {
  const L = LENSES[S.lens];
  if (L?.legend) return L.legend();
  if (!L || !L.ramp) return null;
  const ramp = RAMPS[L.ramp];
  return `<span class="lens-legend"><b>${t('lens_' + S.lens)}</b><em>${t(L.lo)}</em>
    <span class="ramp">${ramp.map((c) => `<i style="background:${c}"></i>`).join('')}</span><em>${t(L.hi)}</em></span>`;
}

// extra lines for the castle tooltip / card
function analysisRows(c) {
  const v = vulnerability(c), k = keyCastles().get(c.index) || 0;
  return { v, k };
}

// ---------------------------------------------------------------- Balance of power tab
function renderTimeline() {
  const el = $('#tab-timeline');
  const stats = Object.fromEntries(factionStats().map((s) => [s.f, s]));
  const terr = {};
  for (const tl of (S.tiles || new Map()).values()) if (tl.owner) terr[tl.owner.faction] = (terr[tl.owner.faction] || 0) + 1;
  const metrics = [
    ['m_castles', 'castle', (f) => stats[f]?.castles || 0],
    ['m_territory', 'flag', (f) => terr[f] || 0],
    ['m_garrison', 'shield', (f) => stats[f]?.commanders || 0],
    ['m_front', 'swords', (f) => stats[f]?.front || 0],
    ['m_players', 'users', (f) => stats[f]?.players || 0],
  ];
  const rows = metrics.map(([key, ic, get]) => {
    const vals = FACTION_ORDER.map((f) => ({ f, v: get(f) }));
    const total = vals.reduce((s, x) => s + x.v, 0) || 1;
    const lead = vals.slice().sort((a, b) => b.v - a.v)[0];
    return `<div class="pw-row">
      <div class="pw-label">${icon(ic)}${t(key)}</div>
      <div class="pw-bar">${vals.filter((x) => x.v).map((x) => {
        const p = x.v / total;
        return `<div style="--c:${fColor(x.f)};flex:${x.v}" ${tipAttr(`${x.f}: ${fmtNum(x.v)} · ${fmtPct(p)}`)}>${p > 0.12 ? `<span>${fmtPct(p)}</span>` : ''}</div>`;
      }).join('')}</div>
      <div class="pw-lead" ${tipAttr(lead.f)}>${crest(lead.f)}</div>
    </div>`;
  }).join('');

  el.innerHTML = `
    <div class="bal-grid">
      <section class="chart-block">
        <h4>${icon('crown')}${t('bal_now')}</h4><p class="tab-intro">${t('bal_now_hint')}</p>
        <div class="pw">${rows}</div>
        ${legendHtml(FACTION_ORDER)}
      </section>
      <section class="chart-block">
        <h4>${icon('swords')}${t('bal_flow')}</h4><p class="tab-intro">${t('bal_flow_hint')}</p>
        ${flowMatrix()}
      </section>
    </div>
    <section class="chart-block">
      <h4>${icon('chart')}${t('bal_tug')}</h4><p class="tab-intro">${t('bal_tug_hint')}</p>
      <div id="tugHost"></div>
    </section>`;
  tugOfWar($('#tugHost'));
}

function flowMatrix() {
  const caps = S.events.filter((e) => e.type === 'capture' && e.prev_faction && e.faction && e.prev_faction !== e.faction && !e.prev_flags?.Destroyed);
  if (!caps.length) return `<p class="note">${t('no_flow')}</p>`;
  const m = {};
  for (const e of caps) m[e.faction + '>' + e.prev_faction] = (m[e.faction + '>' + e.prev_faction] || 0) + 1;
  const max = Math.max(...Object.values(m));
  const took = (f) => FACTION_ORDER.reduce((s, g) => s + (m[f + '>' + g] || 0), 0);
  const lost = (f) => FACTION_ORDER.reduce((s, g) => s + (m[g + '>' + f] || 0), 0);
  return `<table class="flow"><thead><tr><th></th>${FACTION_ORDER.map((g) => `<th>${crest(g)}<small>${t('from', g)}</small></th>`).join('')}<th class="r">${t('net')}</th></tr></thead>
    <tbody>${FACTION_ORDER.map((f) => {
      const net = took(f) - lost(f);
      return `<tr><th>${crest(f)} ${esc(f)}</th>${FACTION_ORDER.map((g) => {
        if (f === g) return '<td class="self">—</td>';
        const v = m[f + '>' + g] || 0;
        return `<td style="--c:${fColor(f)};--a:${v ? 0.15 + 0.6 * v / max : 0}">${v || ''}</td>`;
      }).join('')}<td class="r net ${net > 0 ? 'up' : net < 0 ? 'down' : ''}">${net > 0 ? '+' : ''}${net}</td></tr>`;
    }).join('')}</tbody></table>`;
}

// 100% stacked area of castle share over time.
function tugOfWar(el) {
  const pts = S.timeline.filter((p) => p.t).map((p) => {
    const tot = FACTION_ORDER.reduce((s, f) => s + (p.factions?.[f]?.castles || 0), 0) || 1;
    return { t: new Date(p.t).getTime(), share: Object.fromEntries(FACTION_ORDER.map((f) => [f, (p.factions?.[f]?.castles || 0) / tot])), n: p.factions };
  });
  if (pts.length < 3) { el.innerHTML = `<p class="note">${t('tug_none')}</p>`; return; }
  const W = Math.max(600, el.clientWidth || 900), H = 260, m = { l: 40, r: 120, t: 8, b: 26 };
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const x = (ts) => m.l + ((ts - t0) / Math.max(1, t1 - t0)) * (W - m.l - m.r);
  const y = (v) => m.t + v * (H - m.t - m.b);
  let bands = '', acc = pts.map(() => 0), labels = '';
  for (const f of FACTION_ORDER) {
    const top = pts.map((p, i) => [x(p.t), y(acc[i])]);
    const bot = pts.map((p, i) => [x(p.t), y(acc[i] + p.share[f])]);
    bands += `<path d="M${top.map((q) => q.join(',')).join('L')}L${bot.reverse().map((q) => q.join(',')).join('L')}Z" fill="${fColor(f)}" fill-opacity=".85" stroke="#161412" stroke-width="2"/>`;
    const last = pts[pts.length - 1], mid = acc[acc.length - 1] + last.share[f] / 2;
    labels += `<text x="${W - m.r + 10}" y="${y(mid) + 4}" fill="#ece6dc" font-size="12">${f} ${fmtPct(last.share[f])}</text>`;
    acc = acc.map((a, i) => a + pts[i].share[f]);
  }
  const fmtT = (ts) => new Date(ts).toLocaleString(S.lang, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const nx = Math.max(2, Math.floor((W - m.l - m.r) / 160));
  el.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" id="tugChart">
    ${bands}
    <line x1="${m.l}" x2="${W - m.r}" y1="${y(0.5)}" y2="${y(0.5)}" stroke="#0d0c0b" stroke-opacity=".6" stroke-dasharray="4 4"/>
    <g class="axis"><text x="${m.l - 8}" y="${y(0.5) + 4}" text-anchor="end">50%</text>
      ${Array.from({ length: nx + 1 }, (_, i) => t0 + ((t1 - t0) / nx) * i).map((ts) => `<text x="${x(ts)}" y="${H - 6}" text-anchor="middle">${fmtT(ts)}</text>`).join('')}</g>
    ${labels}
    <line class="cross hidden" id="tugCross" y1="${m.t}" y2="${H - m.b}"/>
    <rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent" id="tugHit"/>
  </svg>`;
  const svg = $('#tugChart');
  $('#tugHit').addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * W;
    let best = pts[0];
    for (const p of pts) if (Math.abs(x(p.t) - sx) < Math.abs(x(best.t) - sx)) best = p;
    const cross = $('#tugCross');
    cross.classList.remove('hidden'); cross.setAttribute('x1', x(best.t)); cross.setAttribute('x2', x(best.t));
    showTip(`<div class="tt-head">${fmtT(best.t)}</div>` + FACTION_ORDER.map((f) =>
      `<div class="row"><span>${fTag(f)}</span><span class="num">${best.n?.[f]?.castles || 0} · ${fmtPct(best.share[f])}</span></div>`).join(''), e);
  });
  $('#tugHit').addEventListener('pointerleave', () => { hideTip(); $('#tugCross').classList.add('hidden'); });
}

// ---------------------------------------------------------------- wiring
document.addEventListener('click', (e) => {
  const b = e.target.closest('#lensBar [data-lens]');
  if (!b) return;
  S.lens = b.dataset.lens;
  localStorage.setItem('lens', S.lens);
  renderLensBar();
  renderMap();
});
