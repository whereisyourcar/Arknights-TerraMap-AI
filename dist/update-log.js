import {currentLanguage, localize} from './i18n.js';

export function initUpdateLog(trigger, dialog) {
  const content = dialog.querySelector('.update-log-content');
  const heading = dialog.querySelector('h2');
  content.setAttribute('data-no-translate', '');
  let entries;
  let request;
  let failed = false;
  let pointerOnBackdrop = false;

  function render() {
    if (!entries) {
      const message = document.createElement('p');
      message.setAttribute('role', 'status');
      message.textContent = localize(failed ? '更新记录暂时无法载入。' : '正在载入更新记录…');
      content.replaceChildren(message);
      if (failed) {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = localize('重试');
        retry.addEventListener('click', load);
        content.append(retry);
      }
      return;
    }
    const formatter = new Intl.DateTimeFormat(currentLanguage(), {timeZone: 'UTC', dateStyle: 'medium'});
    const list = document.createElement('ol');
    for (const update of entries) {
      const item = document.createElement('li');
      const date = document.createElement('time');
      date.dateTime = update.date;
      date.textContent = formatter.format(new Date(`${update.date}T12:00:00Z`));
      const title = document.createElement('h3');
      title.textContent = localize(update.title);
      const details = document.createElement('p');
      details.textContent = localize(update.summary);
      item.append(date);
      if (update.version) {
        const version = document.createElement('span');
        version.className = 'update-log-version';
        version.textContent = update.version;
        item.append(version);
      }
      item.append(title, details);
      list.append(item);
    }
    content.replaceChildren(list);
  }

  function load() {
    if (entries || request) return;
    failed = false;
    render();
    request = fetch('update-log.json')
      .then(response => {
        if (!response.ok) throw new Error(`Update log: ${response.status}`);
        return response.json();
      })
      .then(data => { entries = data; })
      .catch(() => { failed = true; })
      .finally(() => {
        request = undefined;
        if (dialog.open) render();
      });
  }

  function isBackdrop(event) {
    if (event.target !== dialog) return false;
    const bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
  }

  trigger.addEventListener('click', () => {
    if (dialog.open) return;
    dialog.showModal();
    content.scrollTop = 0;
    heading.focus();
    render();
    load();
  });
  dialog.querySelector('footer button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('pointerdown', event => { pointerOnBackdrop = event.button === 0 && isBackdrop(event); });
  dialog.addEventListener('click', event => {
    if (pointerOnBackdrop && isBackdrop(event)) dialog.close();
    pointerOnBackdrop = false;
  });
  dialog.addEventListener('close', () => {
    pointerOnBackdrop = false;
    trigger.focus();
  });
  document.addEventListener('terramap-language', () => { if (dialog.open) render(); });
}
