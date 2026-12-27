'use strict';
// "Strikes" map lens: replays every shot of the castle weapon as a rift that tears through the ground
// from the firing castle and erupts under the target. Loaded after analysis.js; uses its globals.

Object.assign(I18N.en, {
  lens_strikes: 'Strikes', lensd_strikes: 'Replay of the weapon shots that destroyed castles',
  strikes_none: 'Nobody has fired the weapon yet', strike_replay: 'Replay this strike',
});
Object.assign(I18N.ru, {
  lens_strikes: 'Выстрелы', lensd_strikes: 'Повтор выстрелов, которыми уничтожали замки',
  strikes_none: 'Из оружия ещё никто не стрелял', strike_replay: 'Повторить этот выстрел',
});

// phase ends, ms: the source charges, the rift runs, the ground erupts, the scar cools, everything fades
const STRIKE = { charge: 1300, rift: 3700, blast: 5500, hold: 7300, end: 7900 };
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
let strikeT0 = performance.now(), strikeRaf = 0;

const strikeList = () => S.events
  .filter((e) => e.type === 'destroyed' && e.by && S.byIdx.has(e.index) && S.byIdx.has(e.by.index))
  .sort((a, b) => a.detected.localeCompare(b.detected));

function strikeLegend() {
  const list = strikeList();
  return `<span class="lens-legend"><b>${t('lens_strikes')}</b>${list.length ? '' : `<em>${t('strikes_none')}</em>`}</span>` +
    list.map((e, i) => `<button class="strike-btn" data-strike="${i}" ${tipAttr(t('strike_replay'))}>${icon('weapon')}
      ${dot(e.by.faction)}#${e.by.index} → ${dot(e.prev_faction)}#${e.index}<small>${fmtDate(e.detected)}</small></button>`).join('');
}

// Province colour under this lens: the faction's own hue, nearly burnt out, so the rift is the brightest thing on the map.
function strikeFill(c) {
  if (c.destroyed) return '#1b1a19';
  const mix = (i) => Math.round(parseInt(fColor(c.faction).slice(i, i + 2), 16) * 0.2 + 14).toString(16).padStart(2, '0');
  return '#' + mix(1) + mix(3) + mix(5);
}

// Small seeded generator: the same strike always tears the same crack, whatever redraws the map.
function seeded(seed) {
  let s = seed * 7919 + 13;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function riftShape(a, b, seed) {
  const rnd = seeded(seed), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len, n = Math.max(6, Math.round(len / 11)), pts = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, edge = Math.min(1, Math.min(i, n - i) / 2);
    const off = (Math.sin(k * Math.PI) * len * 0.06 + (rnd() - 0.5) * 20) * edge;
    pts.push([a.x + dx * k + nx * off, a.y + dy * k + ny * off]);
  }
  const line = (p) => 'M' + p.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join('L');
  const twigs = [];
  for (let i = 1; i < n; i++) {
    if (rnd() < 0.3) continue;
    let [x, y] = pts[i], ang = Math.atan2(dy, dx) + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6);
    const tw = [[x, y]];
    for (let j = 0; j < 3; j++) {
      const step = 4 + rnd() * 6;
      x += Math.cos(ang) * step; y += Math.sin(ang) * step; ang += (rnd() - 0.5) * 1.3;
      tw.push([x, y]);
    }
    twigs.push({ at: i / n, d: line(tw) });
  }
  return { d: line(pts), twigs };
}

function strikeSvg(e, i, pos) {
  const a = pos.get(e.by.index), b = pos.get(e.index), rift = riftShape(a, b, e.by.index * 101 + e.index);
  const rnd = seeded(e.index + 5);
  const crack = (d, cls) => ['scar', 'lava', 'core'].map((k) => `<path class="${k} ${cls}" d="${d}" pathLength="1"/>`).join('');
  const rocks = Array.from({ length: 16 }, () => {
    const ang = -Math.PI * (0.08 + rnd() * 0.84), v = 26 + rnd() * 48, s = 1.2 + rnd() * 2.4;
    return `<path class="rock" data-vx="${(Math.cos(ang) * v).toFixed(1)}" data-vy="${(Math.sin(ang) * v).toFixed(1)}" d="M${-s},${s * 0.7}L${-s * 0.3},${-s}L${s},${-s * 0.4}L${s * 0.6},${s}Z"/>`;
  }).join('');
  return `<g class="strike" data-n="${i}">
    <g class="rift">${rift.twigs.map((w) => `<g class="twig" data-at="${w.at.toFixed(3)}">${crack(w.d, 'thin')}</g>`).join('')}
      <g class="main">${crack(rift.d, '')}</g></g>
    <g transform="translate(${a.x},${a.y})">${'<circle class="charge"/>'.repeat(3)}</g>
    <circle class="head-glow" r="13"/><circle class="head" r="3.4"/>
    <g transform="translate(${b.x},${b.y})">
      <circle class="glow" r="22"/>
      <path class="victim" d="${TOWER}" fill="${fColor(e.prev_faction)}"/>
      ${'<circle class="wave"/>'.repeat(3)}<circle class="flash"/>${rocks}
    </g></g>`;
}

// Called at the end of every renderMap().
function renderStrikes(pos) {
  const svg = $('#map'), on = S.lens === 'strikes';
  svg.classList.toggle('lens-strikes', on);
  if (!on) return;
  const list = strikeList();
  for (const i of new Set(list.flatMap((e) => [e.index, e.by.index]))) svg.querySelector(`.castle[data-i="${i}"]`)?.classList.add('involved');
  svg.insertAdjacentHTML('beforeend', `<g id="strikes">${list.map((e, i) => strikeSvg(e, i, pos)).join('')}</g>`);
  cancelAnimationFrame(strikeRaf);
  strikeFrame();
}
function replayStrike(i) {
  strikeT0 = performance.now() - i * STRIKE.end;
  cancelAnimationFrame(strikeRaf);
  strikeFrame();
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const phase = (ms, from, to) => clamp01((ms - from) / (to - from));
const easeOut = (x) => 1 - (1 - x) ** 3;

function strikeFrame() {
  const layer = document.getElementById('strikes');
  if (!layer || S.lens !== 'strikes' || !layer.children.length) return;
  const total = layer.children.length;
  const clock = Math.max(0, performance.now() - strikeT0) % (total * STRIKE.end);
  const active = CALM.matches ? -1 : Math.floor(clock / STRIKE.end);
  // strikes that are not playing stay on the map as cooled scars
  [...layer.children].forEach((g, i) => poseStrike(g, i === active ? clock - i * STRIKE.end : null));
  document.querySelectorAll('.strike-btn').forEach((b) => b.classList.toggle('on', +b.dataset.strike === active));
  if (!CALM.matches) strikeRaf = requestAnimationFrame(strikeFrame);
}

function poseStrike(g, ms) {
  const idle = ms == null;
  if (idle && g.dataset.idle) return;
  if (idle) g.dataset.idle = '1'; else delete g.dataset.idle;
  const T = STRIKE, time = idle ? T.hold : ms;
  const run = phase(time, T.charge, T.rift) ** 1.6;                         // slow start, then it races
  const boom = phase(time, T.rift, T.blast), out = idle ? 0 : phase(time, T.hold, T.end);
  const cool = idle ? 1 : phase(time, T.rift + 500, T.hold);               // lava → dark scar
  const op = (el, v) => { el.style.opacity = v.toFixed(3); };
  const draw = (paths, k) => paths.forEach((p) => {
    p.style.strokeDashoffset = 1 - k;
    op(p, k <= 0 ? 0 : p.classList.contains('scar') ? 0.95 : p.classList.contains('lava') ? 0.9 - 0.55 * cool : 1 - 0.75 * cool);
  });
  op(g.querySelector('.rift'), 1 - out);
  const main = g.querySelectorAll('.main path');
  draw(main, run);
  g.querySelectorAll('.twig').forEach((w) => draw(w.querySelectorAll('path'), clamp01((run - w.dataset.at) * 7)));

  // the source draws power in: rings collapse onto the castle
  const ch = phase(time, 0, T.charge);
  g.querySelectorAll('.charge').forEach((c, i) => {
    const k = (ch * 2 + i / 3) % 1;
    c.setAttribute('r', (30 - 22 * k).toFixed(1));
    op(c, ch < 1 && !idle ? k * Math.min(1, ch * 4) : 0);
  });

  const p = main[0].getPointAtLength(main[0].getTotalLength() * run), moving = !idle && run > 0 && run < 1;
  for (const cls of ['.head', '.head-glow']) {
    const h = g.querySelector(cls);
    h.setAttribute('cx', p.x); h.setAttribute('cy', p.y);
    op(h, moving ? (cls === '.head' ? 1 : 0.35 + 0.15 * Math.sin(time / 45)) : 0);
  }

  // the target stands and trembles until the rift reaches it; the real ruins are drawn underneath
  const victim = g.querySelector('.victim'), fear = run > 0.6 && boom === 0 ? (run - 0.6) * 4 : 0;
  victim.setAttribute('transform', `translate(${(Math.sin(time / 17) * fear).toFixed(2)},0) scale(1.15)`);
  op(victim, idle ? 0 : boom === 0 ? 1 : out);
  op(g.querySelector('.glow'), idle ? 0.25 : boom === 0 ? 0 : (0.9 - 0.65 * cool) * (1 - out));
  g.querySelectorAll('.wave').forEach((w, i) => {
    const k = clamp01(boom * 1.5 - i * 0.22);
    w.setAttribute('r', (4 + 78 * easeOut(k)).toFixed(1));
    op(w, !idle && k > 0 && k < 1 ? (1 - k) * 0.9 : 0);
  });
  const fl = phase(time, T.rift, T.rift + 450), flash = g.querySelector('.flash');
  flash.setAttribute('r', (6 + 26 * easeOut(fl)).toFixed(1));
  op(flash, !idle && fl > 0 && fl < 1 ? 1 - fl : 0);
  const s = boom * 1.5;                                                     // debris: plain ballistic arcs
  g.querySelectorAll('.rock').forEach((r) => {
    const { vx, vy } = r.dataset;
    r.setAttribute('transform', `translate(${(vx * s).toFixed(1)},${(vy * s + 42 * s * s).toFixed(1)}) rotate(${(vx * s * 9).toFixed(0)})`);
    op(r, !idle && boom > 0 && boom < 1 ? Math.min(1, (1 - boom) * 2.5) : 0);
  });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-strike]');
  if (b) return replayStrike(+b.dataset.strike);
  if (e.target.closest('#lensBar [data-lens="strikes"]')) replayStrike(Math.max(0, strikeList().length - 1)); // open on the newest one
});
