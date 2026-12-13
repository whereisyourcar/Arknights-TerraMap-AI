import {currentLanguage, localize, searchable} from './i18n.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const t = text => escape(localize(text));
const seasonOrder = {'年初': 1, '春季': 3, '夏季': 6, '秋季': 9, '冬季': 12, '年末': 12};

function terraOrder({year, month, day, season}) {
  // Dates without a month stay together after dated entries in the same year.
  return year * 10000 + (month ?? seasonOrder[season] ?? 13) * 100 + (day ?? 32);
}

function formatTerraDate({year, month, day, season, precision, endYear, endMonth, endDay}) {
  const dateParts = (y, m, d) => {
    const options = {timeZone: 'UTC', year: 'numeric'};
    if (m) options.month = 'short';
    if (d) options.day = 'numeric';
    const iso = `${String(y).padStart(4, '0')}-${String(m || 1).padStart(2, '0')}-${String(d || 1).padStart(2, '0')}`;
    return new Intl.DateTimeFormat(currentLanguage(), options).format(new Date(`${iso}T12:00:00Z`));
  };
  let date = dateParts(year, month, day);
  if (season) date += ` · ${localize(season)}`;
  if (endYear || endMonth || endDay) date += ` – ${dateParts(endYear ?? year, endMonth, endDay)}`;
  if (precision === 'approximate') date += ` · ${localize('约略日期')}`;
  if (precision === 'by') date += ` · ${localize('最迟时间')}`;
  return date;
}

function formatActivityDate(date) {
  return new Intl.DateTimeFormat(currentLanguage(), {timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric'})
    .format(new Date(`${date}T12:00:00Z`));
}

function sourceLinks(sources) {
  return (sources || []).filter(source => /^https?:\/\//i.test(source.url)).map(source =>
    `<a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${t(source.label)} ↗</a>`).join('');
}

async function readData(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

export function createCalendarPage(root, {onEvent, onActivityView}) {
  let data;
  let pending;
  let view = 'terra';
  const filters = {terra: {year: '', query: ''}, activities: {year: '', query: ''}};
  const isActivities = () => view === 'activities';
  const yearOf = row => isActivities() ? Number(row.date.slice(0, 4)) : row.date.year;
  const yearLabel = year => formatTerraDate({year});

  function eventButton(id) {
    return data.guideIds.has(id) ? `<button type="button" class="calendar-story-link" data-calendar-event="${escape(id)}">${t('阅读活动导读')} →</button>` : '';
  }

  function renderRow(row) {
    const activity = isActivities() ? row : data.byEvent.get(row.eventId);
    const date = isActivities()
      ? `<time datetime="${escape(row.date + (row.time ? `T${row.time}:00+08:00` : ''))}">${escape(formatActivityDate(row.date))}</time>${row.time ? `<small>${escape(row.time)} <span>UTC+8</span></small>` : ''}`
      : `<span>${escape(formatTerraDate(row.date))}</span>`;
    const logo = activity?.logo?.startsWith('assets/calendar/') && (isActivities() || data.openings.get(row.eventId) === row.id) ? activity.logo : '';
    return `<li class="calendar-entry">
      <div class="calendar-entry-date">${date}</div>
      <article class="calendar-record">
        <div class="calendar-record-heading">
          <div class="calendar-record-title"><span class="calendar-tag">${t(row.arc || row.kind)}</span>
          <h3>${t(row.title)}</h3></div>
          ${logo ? `<figure class="calendar-art"><img class="calendar-logo" src="${escape(logo)}" alt="" width="144" height="76" loading="lazy">${isActivities() ? '' : `<figcaption>${t(activity.title)}</figcaption>`}</figure>` : ''}
        </div>
        ${row.summary ? `<p>${t(row.summary)}</p>` : ''}
        ${isActivities() && row.endDate ? `<p class="calendar-end">${t('结束日期')} <time datetime="${escape(row.endDate)}">${escape(formatActivityDate(row.endDate))}</time></p>` : ''}
        <footer class="calendar-record-links">${eventButton(row.eventId)}${sourceLinks(row.sources)}</footer>
      </article>
    </li>`;
  }

  function renderResults() {
    const {year, query} = filters[view];
    const groups = new Map();
    let count = 0;
    for (const row of data[view]) {
      const startYear = yearOf(row);
      if (year && Number(year) !== startYear) continue;
      const activity = data.byEvent.get(row.eventId);
      if (query && !searchable([row.title, row.arc, row.kind, row.summary, activity?.title, startYear], query)) continue;
      if (!groups.has(startYear)) groups.set(startYear, []);
      groups.get(startYear).push(row);
      count++;
    }
    root.querySelector('.calendar-count').textContent = localize('记录 {0}').replace('{0}', count);
    root.querySelector('.calendar-results').innerHTML = groups.size
      ? [...groups].map(([year, rows]) => `<section class="calendar-year" aria-label="${escape(yearLabel(year))}">
        <h2>${escape(yearLabel(year))}</h2><ol>${rows.map(renderRow).join('')}</ol></section>`).join('')
      : `<p class="calendar-empty">${t('没有找到符合条件的记录。')}</p>`;
  }

  function render() {
    const {year, query} = filters[view];
    const years = [...new Set(data[view].map(yearOf))];
    const description = isActivities()
      ? '按国服剧情活动首次开放时间排序。时间均为北京时间。'
      : '从早到晚阅读泰拉大事。仅标注有资料依据的年、月、日或时段。';
    root.innerHTML = `<div class="calendar-wrap">
      <header class="calendar-hero"><h1>${t('泰拉历')}</h1>
        <p>${t('沿泰拉纪年读剧情，按国服首开日期查活动。')}</p></header>
      <div class="calendar-toolbar">
        <div class="calendar-views" role="group" aria-label="${t('时间线类型')}">
          <button type="button" data-calendar-view="terra" aria-pressed="${!isActivities()}">${t('泰拉纪年')}</button>
          <button type="button" data-calendar-view="activities" aria-pressed="${isActivities()}">${t('活动历')}</button>
        </div>
        <div class="calendar-filters">
          <label><span class="sr-only">${t('搜索时间线')}</span><input type="search" id="calendar-search" placeholder="${t('搜索时间线')}"></label>
          <label><span class="sr-only">${t('筛选年份')}</span><select id="calendar-year"><option value="">${t('所有年份')}</option>
          ${years.map(value => `<option value="${value}">${escape(yearLabel(value))}</option>`).join('')}</select></label>
        </div>
      </div>
      <div class="calendar-context"><p>${t(description)}</p><span class="calendar-count" aria-live="polite"></span></div>
      ${isActivities() ? `<details class="calendar-scope"><summary>${t('收录范围与来源')}</summary><p>${t(data.meta.note)}</p><div class="calendar-provenance">${data.meta.checked ? `<span>${t('资料核对')} <time datetime="${escape(data.meta.checked)}">${escape(formatActivityDate(data.meta.checked))}</time></span>` : ''}${sourceLinks(data.meta.sources)}</div></details>` : `<p class="calendar-provenance">${t('剧情剧透 · 同年内的模糊日期仅作年内索引。')}</p>`}
      <div class="calendar-results"></div>
    </div>`;
    root.querySelector('#calendar-search').value = query;
    root.querySelector('#calendar-year').value = year;
    renderResults();
  }

  root.setAttribute('data-no-translate', '');
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.calendarView && button.dataset.calendarView !== view) {
      onActivityView(button.dataset.calendarView === 'activities');
      root.querySelector(`[data-calendar-view="${view}"]`)?.focus({preventScroll: true});
    } else if (button.dataset.calendarEvent) {
      onEvent(button.dataset.calendarEvent);
    } else if (button.hasAttribute('data-calendar-retry')) {
      show(view === 'activities');
    }
  });
  root.addEventListener('input', event => {
    if (event.target.id !== 'calendar-search') return;
    filters[view].query = event.target.value;
    renderResults();
  });
  root.addEventListener('change', event => {
    if (event.target.id !== 'calendar-year') return;
    filters[view].year = event.target.value;
    renderResults();
  });
  document.addEventListener('terramap-language', () => {
    root.setAttribute('aria-label', localize('泰拉历'));
    if (!root.hidden && data) render();
  });

  async function show(activities) {
    view = activities ? 'activities' : 'terra';
    root.setAttribute('aria-label', localize('泰拉历'));
    if (data) return render();
    root.innerHTML = `<div class="calendar-wrap" role="status">${t('正在读取泰拉历…')}</div>`;
    if (!pending) {
      pending = Promise.all(['terra-calendar-early.json', 'terra-calendar-late.json', 'activity-calendar.json', 'activity-calendar-meta.json', 'events.json'].map(readData));
    }
    try {
      const [early, late, activitiesData, meta, guides] = await pending;
      const terra = [...early, ...late].sort((a, b) => terraOrder(a.date) - terraOrder(b.date));
      const sortedActivities = [...activitiesData].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
      const byEvent = new Map();
      const openings = new Map();
      for (const row of sortedActivities) if (row.eventId && !byEvent.has(row.eventId)) byEvent.set(row.eventId, row);
      for (const row of terra) if (row.eventId && !openings.has(row.eventId)) openings.set(row.eventId, row.id);
      const guideIds = new Set([...guides.events, ...guides.activeEvents].map(row => row.id));
      data = {terra, activities: sortedActivities, meta, byEvent, openings, guideIds};
      if (!root.hidden) render();
    } catch {
      pending = null;
      root.innerHTML = `<div class="calendar-wrap"><p role="status">${t('泰拉历暂时无法载入。')}</p><button type="button" data-calendar-retry>${t('重试')}</button></div>`;
    }
  }
  return show;
}
