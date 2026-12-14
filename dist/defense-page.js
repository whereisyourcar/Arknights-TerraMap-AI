import {currentLanguage, localize, searchable} from './i18n.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const t = text => escape(localize(text));
const external = (url, label, title = '') => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer" title="${escape(title)}">${label} ↗</a>`;
const img = (src, size) => `<img loading="lazy" src="${escape(src)}" alt="" width="${size}" height="${size}">`;
const labels = {lineups: '推荐阵容', pacts: '盟约图鉴', strategies: '策略图鉴'};
const phases = {opening: '起手', midgame: '过渡', finish: '成型', tip: '变阵要点'};

export function filterDefense(items, query, group = '', mode = '') {
  return items.filter(item => {
    if (group && group !== item.group || mode && mode !== item.mode) return false;
    if (!query.trim()) return true;
    if (item.video?.author.toLowerCase().includes(query.trim().toLowerCase())) return true;
    return searchable(Object.values(item).flat().filter(value => typeof value === 'string'), query);
  });
}

export function createDefensePage(root, operators) {
  const roster = new Map(operators.map(op => [op.name, op.image]));
  const el = selector => root.querySelector(selector);
  let data, art, guides, request, view = 'lineups', query = '', group = '', mode = '';
  const byName = (key, name) => data[key].find(item => item.name === name);

  function portraits(names) {
    return `<div class="dp-roster">${names.map(name => {
      const path = roster.get(name);
      if (!path) return `<span>${t(name)}</span>`;
      return `<button type="button" data-person="${escape(name)}" title="${t(name)}">${img(path, 64)}<span>${t(name)}</span></button>`;
    }).join('')}</div>`;
  }

  function chip(key, name) {
    const item = byName(key, name);
    return `<button type="button" class="dp-chip" data-kind="${key}" data-name="${escape(name)}">${img(art[key][name], 24)}${item.owner ? t(item.owner) + ' · ' : ''}${t(name)}</button>`;
  }

  function lineup(team) {
    const {video} = team;
    const number = String(guides.lineups.indexOf(team) + 1).padStart(2, '0');
    const likes = video.likes.toLocaleString(currentLanguage());
    return `<article class="dp-team">
      <header><span class="dp-index">${number}</span><h2>${t(team.name)}</h2><span class="dp-tag">${t(team.tag)}</span></header>
      <p>${t(team.summary)}</p>
      ${portraits(team.operators)}
      ${team.reserve ? `<div class="dp-row"><strong>${t('整备区')}</strong>${team.reserve.map(name => `<button class="dp-chip" data-person="${escape(name)}">${img(roster.get(name),24)}${t(name)}</button>`).join('')}</div>` : ''}
      <div class="dp-row"><strong>${t('盟约')}</strong>${team.pacts.map(name => chip('pacts', name)).join('')}</div>
      <div class="dp-row"><strong>${t('策略')}</strong>${team.strategies.map(name => chip('strategies', name)).join('')}</div>
      <details class="dp-play" data-team="${video.bvid}">
        <summary>${t('开局与运营')}</summary>
        <dl>${Object.entries(phases).map(([field, label]) => `<div><dt>${t(label)}</dt><dd>${t(team[field])}</dd></div>`).join('')}</dl>
        <div class="dp-video" lang="zh-CN"><time>${escape(video.published)}</time> ${external(video.url, escape(video.title))}</div>
      </details>
      <footer>${external(video.url, t('B站原视频') + ' · ' + escape(video.author), video.title)}
        <span>${likes} ${t('点赞')}</span></footer>
    </article>`;
  }

  function entry(item, key, popup = false) {
    const isPact = key === 'pacts';
    const meta = isPact ? t(item.required) : [t(item.mode), t('目标生命值') + ' ' + item.hp].join(' · ');
    const label = isPact ? t(item.group) : [t(item.owner), t(item.pact || item.group)].join(' · ');
    return `<article class="dp-record ${isPact ? 'dp-pact' : 'dp-strategy'}">
      <header>${img(art[key][item.name], 72)}<div><small>${label}</small><h2>${t(item.name)}</h2><strong>${meta}</strong></div></header>
      <p>${t(item.effect)}</p>
      ${item.bonus ? `<p class="dp-bonus">${t(item.bonus)}</p>` : ''}
      ${!isPact ? `<div class="dp-unlock">${item.unlock ? t('解锁条件') + ' · ' + t(item.unlock) : t('初始开放')}</div>` : ''}
      ${isPact && item.members.length ? `<details ${popup ? 'open' : ''}><summary>${t('盟约成员')} · ${item.members.length}</summary>${portraits(item.members)}</details>` : ''}
    </article>`;
  }

  function update() {
    const list = filterDefense(data[view], query, group, mode);
    const grid = el('.dp-grid');
    grid.className = 'dp-grid dp-' + view;
    el('.dp-count').textContent = list.length + ' / ' + data[view].length;
    grid.innerHTML = list.length ? list.map(item => view === 'lineups' ? lineup(item) : entry(item, view)).join('') :
      `<div class="dp-empty">${t('试试其他干员或关键词')} <button type="button" data-reset>${t('清空筛选')}</button></div>`;
  }

  function display() {
    root.setAttribute('aria-label', localize('卫戍协议'));
    const openTeams = [...root.querySelectorAll('details[data-team][open]')].map(d => d.dataset.team);
    const groups = [...new Set(data[view].map(item => item.group).filter(Boolean))];
    const modes = view === 'strategies' ? [...new Set(data.strategies.map(item => item.mode))] : [];
    const options = (entries, value, all) => [all, ...entries].map((label, i) =>
      `<option value="${i ? escape(label) : ''}" ${value === label ? 'selected' : ''}>${t(label)}</option>`).join('');
    const placeholder = view === 'lineups' ? '搜索干员、盟约或 UP 主' : view === 'pacts' ? '搜索盟约、成员或效果' : '搜索策略、发起人或效果';
    root.innerHTML = `<div class="dp-wrap">
      <header class="dp-hero">
        <div><div class="dp-season">${t('国服 · 规程 · 序列Ⅰ')}</div>
          <h1>${t('卫戍协议')}</h1>
          <div class="dp-dates">${t('通关主线 1-10 解锁')}</div>
          <div class="dp-dates">${t('规则更新')} <time>${escape(data.updatedAt.slice(0, 10))}</time></div>
        </div>
        <img src="${escape(art.banner)}" width="1560" height="500" alt="${t(data.title)}">
      </header>
      <div class="dp-toolbar">
        <div class="dp-tabs" role="group" aria-label="${t('卫戍协议')}">
          ${Object.entries(labels).map(([id, title])=>`<button type="button" data-view="${id}" aria-pressed="${view === id}">${t(title)} <b>${data[id].length}</b></button>`).join('')}
        </div>
        <div class="dp-filters">
          ${groups.length ? `<select data-group aria-label="${t('类别')}">${options(groups, group, '全部类别')}</select>` : ''}
          ${modes.length ? `<select data-action aria-label="${t('使用方式')}">${options(modes, mode, '全部方式')}</select>` : ''}
          <input type="search" value="${escape(query)}" placeholder="${t(placeholder)}" aria-label="${t(placeholder)}">
        </div>
      </div>
      <div class="dp-intro"><span>${view === 'lineups' ? t('按来牌选阵容，点盟约或策略查看效果。点赞数采自 B 站，统计于') + ' ' + escape(guides.checkedAt) :
        view === 'pacts' ? t('按盟约要求搭配干员，展开成员列表可查看干员档案。') : t('选择发起人时，先看目标生命值和策略的触发方式。')}</span>
        <output class="dp-count"></output></div>
      <div class="dp-grid"></div>
      <details class="dp-sources"><summary>${t('规则与攻略来源')}</summary>
        <p>${t('阵容依据本期实战视频与攻略整理，按 12 月调整补充替换和运营建议。')}</p>
        ${[...data.sources, ...guides.references].map(s=>external(s.url, t(s.label || s.title))).join('')}
        ${external('assets/defense/provenance.json', t('图像出处'))}
      </details>
      <dialog aria-label="${t('效果详情')}"><div></div><button type="button" data-close>${t('关闭')}</button></dialog>
    </div>`;
    update();
    for (const d of root.querySelectorAll('details[data-team]')) d.open = openTeams.includes(d.dataset.team);
    const dialog = el('dialog');
    dialog.addEventListener('click', e => {
      if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
    });
    el('input').oninput = e => { query = e.target.value; update(); };
    if (groups.length) el('[data-group]').onchange = e => { group = e.target.value; update(); };
    if (modes.length) el('[data-action]').onchange = e => { mode = e.target.value; update(); };
  }

  root.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const {view: selected, kind, name} = button.dataset;
    if (selected || button.hasAttribute('data-reset')) {
      view = selected || view;
      query = group = mode = '';
      display();
      el(selected ? '[data-view="' + view + '"]' : 'input').focus({preventScroll:true});
    } else if (kind) {
      const dialog = el('dialog');
      dialog.firstElementChild.innerHTML = entry(byName(kind, name), kind, true);
      dialog.showModal();
      dialog.scrollTop = 0;
    }
  });
  document.addEventListener('terramap-language', () => { if (data && !root.hidden) display(); });
  async function render() {
    if (data) { display(); return; }
    if (request) return;
    root.textContent = localize('正在载入卫戍协议…');
    request = Promise.all(['defense-season.json', 'defense-lineups.json', 'assets/defense/mapping.json'].map(async path => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(path);
      return response.json();
    }));
    try {
      const [season, teams, images] = await request;
      guides = teams;
      data = {...season, lineups: teams.lineups};
      art = images;
      display();
    } catch {
      data = null;
      root.innerHTML = `<div class="dp-empty"><button type="button">${t('重试')}</button></div>`;
      el('button').onclick = render;
    } finally { request = null; }
  }
  return render;
}
