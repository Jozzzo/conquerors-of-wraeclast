'use strict';
// "New updates" window: shown once per NEWS_ID to every visitor, again on demand from the footer.
// For the next release: change NEWS_ID, the date and the cards (texts below, pictures in img/news/, 480×252).
const NEWS_ID = '2026-12-27';
const NEWS = ['timeline', 'strike', 'ruins'];

Object.assign(I18N.en, {
  news: 'New updates', news_date: 'December 27', news_close: 'Close', news_go: 'Watch the timeline', news_hint: 'click anywhere to close',
  news_timeline: 'Timeline', news_timeline_d: 'The whole war in 45 seconds: who took what, and when.',
  news_strike: 'Strikes', news_strike_d: 'A new map lens: see the weapon hit a castle.',
  news_ruins: 'Ruins', news_ruins_d: 'Destroyed castles are now marked on the map.',
});
Object.assign(I18N.ru, {
  news: 'Новые обновления', news_date: '27 декабря', news_close: 'Закрыть', news_go: 'Смотреть таймлайн', news_hint: 'нажмите в любом месте, чтобы закрыть',
  news_timeline: 'Таймлайн', news_timeline_d: 'Вся война за 45 секунд: кто, что и когда захватил.',
  news_strike: 'Выстрелы', news_strike_d: 'Новый слой карты: как оружие бьёт по замку.',
  news_ruins: 'Руины', news_ruins_d: 'Уничтоженные замки теперь отмечены на карте.',
});

function openNews() {
  const el = $('#news');
  el.innerHTML = `<div class="news-box" role="dialog" aria-modal="true" aria-label="${esc(t('news'))}">
    <button class="news-x" aria-label="${esc(t('news_close'))}">✕</button>
    <h2>${t('news')} <span>${t('news_date')}</span></h2>
    <div class="news-grid">${NEWS.map((k) => `<div class="news-card"><img src="img/news/${k}.jpg" width="480" height="252" alt="">
      <b>${t('news_' + k)}</b><p>${t(`news_${k}_d`)}</p></div>`).join('')}</div>
    <button class="replay-btn" data-news-go>► ${t('news_go')}</button>
    <small>${t('news_hint')}</small></div>`;
  el.classList.remove('hidden');
  el.querySelector('.news-x').focus({ preventScroll: true });
}
function closeNews() {
  $('#news').classList.add('hidden');
  localStorage.setItem('newsSeen', NEWS_ID);
}
// a first-time visitor picks a faction first, then sees the news
function maybeNews() { if (S.me != null && !S.choosing && localStorage.getItem('newsSeen') !== NEWS_ID) openNews(); }

$('#news').addEventListener('click', (e) => {
  closeNews();
  if (!e.target.closest('[data-news-go]')) return;
  if (!S.replay) $('#replayBtn').click();
  $('.war').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('#newsLink').addEventListener('click', openNews);
$('#onboard').addEventListener('click', () => setTimeout(maybeNews));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('#news').classList.contains('hidden')) return;
  e.stopImmediatePropagation();
  closeNews();
}, true);
addEventListener('DOMContentLoaded', maybeNews);
