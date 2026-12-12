const api = window.switchboard;
const get = id => document.getElementById(id);
const modal = get('dialog');
let view = 'accounts';
let model = { language: 'ru', glassStyle: 'clear', profiles: [], logs: [] };
let busy = '';
let toastTimer;

const words = {
  ru: {
    accounts: 'Аккаунты', settings: 'Настройки', logs: 'Журнал', profile: 'Аккаунт',
    demo: 'Демонстрация', local: 'Локальное хранилище',
    subtitle: 'Переключайтесь между профилями Codex и следите за лимитами.',
    list: 'Мои аккаунты', add: 'Добавить аккаунт', refresh: 'Обновить', five: '5 часов',
    seven: '7 дней', subscription: 'Подписка', active: 'Активен', current: 'Активный аккаунт',
    shared: 'Общий', personal: 'Личный', activate: 'Переключить', edit: 'Редактировать',
    noDate: 'Дата неизвестна', noReset: 'Сброс неизвестен', reset: 'Сброс', expired: 'Сброс ожидается',
    until: 'До', noLimits: 'Нет данных', noEmail: 'Почта недоступна', unknown: 'Тариф неизвестен',
    never: 'Лимиты ещё не обновлялись', updated: 'Лимиты обновлены', localTime: 'Местное время',
    emptyTitle: 'Подключите первый аккаунт', emptyText: 'Войдите через ChatGPT или сохраните текущий сеанс Codex.',
    importActive: 'Сохранить текущий', signIn: 'Войти через ChatGPT', signInText: 'Вход откроется в браузере. После подтверждения аккаунт появится в списке.',
    waitingLogin: 'Завершите вход в браузере', waiting: 'Ожидание входа…', cancel: 'Отмена',
    switchTitle: 'Переключить аккаунт?', switchText: 'Переключатель закроет открытый Codex и запустит его с выбранным аккаунтом. Сначала завершите текущие задачи в Codex.',
    switched: 'Аккаунт переключён', switching: 'Переключение…', openCodex: 'Открыть Codex', openLog: 'Открыть файл логов',
    desktopCloseFailed: 'Не удалось закрыть Codex. Завершите его через меню приложения и повторите переключение.',
    reopenFailed: 'Аккаунт переключён, но окно Codex пока не открылось.',
    name: 'Название', kind: 'Тип аккаунта', note: 'Заметка', noteHint: 'Например, для рабочих задач',
    save: 'Сохранить', saved: 'Изменения сохранены', avatar: 'Загрузить аватар', remove: 'Удалить',
    removeTitle: 'Удалить профиль?', removeText: 'Профиль, его заметка и сохранённый вход будут удалены из переключателя.',
    removed: 'Профиль удалён', imported: 'Аккаунт добавлен', refreshed: 'Лимиты обновлены',
    settingsText: 'Оформление, язык и запуск Codex.', language: 'Язык интерфейса', languageText: 'Русский или английский.',
    glassStyle: 'Прозрачность стекла', glassText: 'Настройте, насколько сильно виден фон за окном.',
    clear: 'Прозрачное', soft: 'Мягкое', dense: 'Плотное',
    codexText: 'Запустить Codex из Microsoft Store.', logsText: 'События входа, переключения и синхронизации.',
    noLogs: 'В журнале пока нет записей.', close: 'Закрыть', minimize: 'Свернуть', maximize: 'Развернуть',
    demoText: 'В деморежиме используются вымышленные профили. Для входа запустите приложение без параметра --demo.',
    free: 'Бесплатный', snapshot: 'Дата из данных входа Codex', operationFailed: 'Не удалось выполнить действие. Проверьте журнал.',
    busy: 'Дождитесь завершения текущего действия.', codexMissing: 'Не удалось найти Codex для Windows или Codex CLI. Проверьте установку Codex и повторите попытку.',
    codexClosed: 'Codex App Server завершился.', rpcFailed: 'Лимиты не удалось получить для одного или нескольких аккаунтов.', rpcTimeout: 'Codex не ответил вовремя.',
    noSession: 'Действующий файловый сеанс ChatGPT не найден. Проверьте, как настроен вход в Codex.',
    storeMode: 'В конфигурации Codex выбран другой способ хранения. Для переключения требуется cli_auth_credentials_store = "file".',
    vaultUnavailable: 'Шифрование Windows недоступно.', invalidProfile: 'Не удалось прочитать профиль.',
    badLogin: 'Не удалось завершить вход в ChatGPT.', loginTimeout: 'Время на вход истекло.', cancelled: 'Вход отменён.',
    badPicture: 'Выберите PNG, JPEG или WebP размером до 512 КБ.', openFailed: 'Не удалось запустить Codex.', logOpenFailed: 'Не удалось открыть файл логов.',
    remaining: 'Остаток', sessionChanged: 'Сеанс Codex изменился во время переключения. Закройте Codex и повторите.'
  },
  en: {
    accounts: 'Accounts', settings: 'Settings', logs: 'Activity', profile: 'Account',
    demo: 'Demo mode', local: 'Local storage',
    subtitle: 'Switch between Codex profiles and keep track of your limits.',
    list: 'My accounts', add: 'Add account', refresh: 'Refresh', five: '5 hours',
    seven: '7 days', subscription: 'Subscription', active: 'Active', current: 'Active account',
    shared: 'Shared', personal: 'Personal', activate: 'Switch', edit: 'Edit',
    noDate: 'Date unavailable', noReset: 'Reset unavailable', reset: 'Resets', expired: 'Reset pending',
    until: 'Until', noLimits: 'Unavailable', noEmail: 'No email available', unknown: 'Unknown plan',
    never: 'Limits haven’t been refreshed yet', updated: 'Limits updated', localTime: 'Local time',
    emptyTitle: 'Connect your first account', emptyText: 'Sign in with ChatGPT or save your current Codex session.',
    importActive: 'Save current session', signIn: 'Sign in with ChatGPT', signInText: 'Sign-in opens in your browser. The account appears here after you complete it.',
    waitingLogin: 'Complete sign-in in your browser', waiting: 'Waiting for sign-in…', cancel: 'Cancel',
    switchTitle: 'Switch accounts?', switchText: 'Switchboard will close Codex and open it with the selected account. Finish your active Codex tasks first.',
    switched: 'Account switched', switching: 'Switching…', openCodex: 'Open Codex', openLog: 'Open log file',
    desktopCloseFailed: 'Codex could not be closed. Quit Codex from its menu and try switching again.',
    reopenFailed: 'The account was switched, but the Codex window has not opened yet.',
    name: 'Display name', kind: 'Account type', note: 'Note', noteHint: 'For example, for work projects',
    save: 'Save', saved: 'Changes saved', avatar: 'Upload avatar', remove: 'Remove',
    removeTitle: 'Remove this profile?', removeText: 'This profile, its note, and its saved sign-in will be removed from Switchboard.',
    removed: 'Profile removed', imported: 'Account added', refreshed: 'Limits refreshed',
    settingsText: 'Appearance, language, and Codex launch.', language: 'Interface language', languageText: 'Russian or English.',
    glassStyle: 'Glass transparency', glassText: 'Adjust how much of the backdrop shows through.',
    clear: 'Clear', soft: 'Soft', dense: 'Dense',
    codexText: 'Launch Codex from the Microsoft Store.', logsText: 'Sign-in, switching, and sync events.',
    noLogs: 'No events recorded yet.', close: 'Close', minimize: 'Minimize', maximize: 'Maximize',
    demoText: 'Demo mode uses fictional profiles. Start the app without --demo to sign in.',
    free: 'Free', snapshot: 'Date from Codex sign-in data', operationFailed: 'The operation failed. Check the activity log.',
    busy: 'Wait for the current action to finish.', codexMissing: 'Codex for Windows or Codex CLI could not be found. Check your Codex installation and try again.',
    codexClosed: 'Codex App Server closed.', rpcFailed: 'Could not load limits for one or more accounts.', rpcTimeout: 'Codex did not respond in time.',
    noSession: 'A valid file-based ChatGPT session was not found. Check how Codex is signed in.',
    storeMode: 'Codex uses a different credential store. Switching requires cli_auth_credentials_store = "file".',
    vaultUnavailable: 'Windows encryption is unavailable.', invalidProfile: 'Could not read the profile.',
    badLogin: 'ChatGPT sign-in could not be completed.', loginTimeout: 'Sign-in timed out.', cancelled: 'Sign-in canceled.',
    badPicture: 'Choose a PNG, JPEG, or WebP under 512 KB.', openFailed: 'Codex could not be opened.', logOpenFailed: 'The log file could not be opened.',
    remaining: 'Remaining', sessionChanged: 'The Codex session changed while switching. Quit Codex and try again.'
  }
};

const linuxWords = {
  ru: {
    switchText: 'Switchboard закроет ChatGPT Desktop и откроет его с выбранным аккаунтом. Сначала завершите текущие задачи в ChatGPT и Codex.',
    switchCliText: 'Сначала завершите работу Codex CLI. После переключения откройте его заново, чтобы использовать выбранный аккаунт.',
    desktopCloseFailed: 'Не удалось закрыть ChatGPT Desktop. Выйдите из приложения и повторите переключение.',
    codexText: 'Открыть ChatGPT Desktop с Codex.',
    codexCliText: 'Запустить Codex CLI в терминале Ptyxis.',
    codexMissing: 'Codex CLI не найден. Установите Codex CLI или ChatGPT Desktop.',
    vaultUnavailable: 'Системное хранилище паролей недоступно. Разблокируйте GNOME Keyring и повторите попытку.',
    glassText: 'Измените прозрачность панелей интерфейса.'
  },
  en: {
    switchText: 'Switchboard will close ChatGPT Desktop and open it with the selected account. Finish your active ChatGPT and Codex tasks first.',
    switchCliText: 'Quit Codex CLI first. After switching accounts, open it again to use the selected account.',
    desktopCloseFailed: 'ChatGPT Desktop could not be closed. Quit the app and try switching again.',
    codexText: 'Open ChatGPT Desktop with Codex.',
    codexCliText: 'Launch Codex CLI in the Ptyxis terminal.',
    codexMissing: 'Codex CLI could not be found. Install Codex CLI or ChatGPT Desktop.',
    vaultUnavailable: 'The system password store is unavailable. Unlock GNOME Keyring and try again.',
    glassText: 'Adjust the transparency of the interface panels.'
  }
};

const strokes = {
  brand: '<path d="m3 8 4 4-4 4m9 1h8M3 4h18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/>',
  accounts: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M6 16c0-3 6-3 6 0m3-6h3m-3 4h3"/>',
  settings: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="#222"/><circle cx="15" cy="12" r="2" fill="#222"/><circle cx="10" cy="17" r="2" fill="#222"/>',
  logs: '<path d="M7 3h7l4 4v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM13 3v5h5m-9 4h5m-5 4h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  refresh: '<path d="M20 10a8 8 0 0 0-13-5L4 8m0-5v5h5m-5 6a8 8 0 0 0 13 5l3-3m0 5v-5h-5"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  pencil: '<path d="m4 16 11-11 4 4L8 20H4zm9-9 4 4"/>',
  arrow: '<path d="M4 12h14m-5-5 5 5-5 5"/>',
  external: '<path d="M13 5h6v6m0-6-8 8m7 0v6H5V6h6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  shield: '<path d="m12 3 7 3v5c0 4-3 7-7 10-4-3-7-6-7-10V6z"/>'
};

function icon(name, size = 17, extra = '') {
  return '<svg class="' + extra + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + strokes[name] + '</svg>';
}

const t = key => (model.linux && linuxWords[model.language]?.[key]) || words[model.language][key] || words.en[key] || key;
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const title = profile => profile.label || profile.name || profile.email || t('profile');
const date = (value, options) => new Intl.DateTimeFormat(model.language, options).format(value);
const moment = value => date(value, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function button(key, glyph, action, attrs = '', classes = '') {
  return '<button class="btn ' + classes + '" data-action="' + action + '" ' + attrs + '>' + (glyph ? icon(glyph, 15, key === 'refresh' && busy === 'refresh' ? 'spin' : '') : '') + safe(t(key)) + '</button>';
}

function avatar(profile, index = 0) {
  const picture = profile.customPicture || profile.picture;
  const initials = title(profile).trim().split(/[\s@]+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
  return '<div class="avatar" data-tone="' + index % 3 + '"><span>' + safe(initials) + '</span>' +
    (picture ? '<img src="' + safe(picture) + '" alt="">' : '') + '</div>';
}

function renderSidebar() {
  const profile = model.profiles.find(row => row.id === model.activeId);
  get('sidebar').innerHTML = '<div class="brand"><div class="brand-mark">' + icon('brand', 22) +
    '</div><div><div class="brand-title">Codex</div><div class="brand-sub">Switchboard</div></div></div>' +
    '<nav class="nav">' + ['accounts', 'settings', 'logs'].map(key =>
      '<button data-action="view" data-id="' + key + '"' + (view === key ? ' aria-current="page"' : '') + '>' + icon(key) + safe(t(key)) + '</button>').join('') +
    '</nav><div class="side-bottom">' + (profile ? '<div class="side-current">' + avatar(profile, model.profiles.indexOf(profile)) +
      '<div><div class="trim" title="' + safe(title(profile)) + '">' + safe(title(profile)) + '</div><div class="muted">' + safe(t('current')) + '</div></div></div>' : '') +
    '<div class="local-badge">' + icon('shield', 14) + safe(t(model.demo ? 'demo' : 'local')) + '</div></div>';
}

function meter(value) {
  const reset = value?.reset;
  const elapsed = reset && reset <= Date.now();
  return '<div class="meter"><div class="percent">' + (value ? Math.round(value.remaining) + '<small>%</small>' : '—') +
    '</div><div class="track">' + (value ? '<progress aria-label="' + safe(t('remaining')) + '" max="100" value="' + safe(value.remaining) + '"></progress>' : '') +
    '</div><div class="detail" title="' + safe(reset ? moment(reset) : t('noReset')) + '">' +
    safe(elapsed ? t('expired') : reset ? t('reset') + ' ' + moment(reset) : value ? t('noReset') : t('noLimits')) + '</div></div>';
}

function profileRow(profile, index) {
  const id = safe(profile.id);
  const active = model.activeId === profile.id;
  const dateText = profile.subscription ? t('until') + ' ' + date(profile.subscription, { month: 'short', day: 'numeric', year: 'numeric' }) : t('noDate');
  return '<article class="grid profile-row ' + (active ? 'active' : '') + '"><div class="identity">' + avatar(profile, index) +
    '<div class="person"><div class="trim person-name" title="' + safe(title(profile)) + '">' + safe(title(profile)) + '</div>' +
    '<div class="trim muted email" title="' + safe(profile.email) + '">' + safe(profile.email || t('noEmail')) + '</div>' +
    '<div class="tags"><span class="tag">' + safe(t(profile.kind)) + '</span>' + (active ? '<span class="tag current">' + safe(t('active')) + '</span>' : '') + '</div>' +
    (profile.note ? '<div class="trim note muted" title="' + safe(profile.note) + '">' + safe(profile.note) + '</div>' : '') + '</div></div>' +
    meter(profile.limits?.five) + meter(profile.limits?.seven) +
    '<div><div class="plan">' + safe(profile.plan === 'free' ? t('free') : profile.plan || t('unknown')) +
    '</div>' + (profile.plan === 'free' ? '' : '<div class="detail" title="' + safe(t('snapshot')) + '">' + safe(dateText) + '</div>') + '</div>' +
    '<div class="account-actions">' + (active ? '' : button('activate', null, 'askSwitch', 'data-id="' + id + '"' + (busy ? ' disabled' : ''), 'switch')) +
    '<button class="btn icon-only" data-action="edit" data-id="' + id + '" title="' + safe(t('edit')) + '" aria-label="' + safe(t('edit')) + '">' + icon('pencil', 15) + '</button></div></article>';
}

function accounts() {
  const profiles = model.profiles;
  const last = Math.max(0, ...profiles.map(row => row.updated || 0));
  const empty = '<section class="list empty">' + icon('accounts', 27) + '<h2>' + safe(t('emptyTitle')) + '</h2><p class="subtitle">' + safe(t('emptyText')) +
    '</p><div class="actions">' + button('signIn', 'plus', 'add', '', 'primary') + button('importActive', 'accounts', 'importActive') + '</div></section>';
  return '<section class="hero"><div class="hero-art" aria-hidden="true"><i class="orbit"></i><i class="orbit"></i><i class="orbit"></i></div>' +
    '<div class="hero-copy">' + (model.demo ? '<div class="eyebrow"><span class="dot"></span>' + safe(t('demo')) + '</div>' : '') +
    '<h1>' + safe(t('accounts')) + '</h1><p class="subtitle">' + safe(t('subtitle')) + '</p></div>' +
    button('add', 'plus', 'add', '', 'primary hero-btn') + '</section>' +
    '<div class="list-header"><div class="row"><h2>' + safe(t('list')) + '</h2><small>' + profiles.length + '</small></div>' +
    (profiles.length ? button('refresh', 'refresh', 'refresh', busy ? 'disabled' : '') : '') + '</div>' +
    (profiles.length ? '<section class="list"><div class="grid table-head"><div>' + safe(t('profile')) + '</div><div>' + safe(t('five')) + '</div><div>' +
      safe(t('seven')) + '</div><div>' + safe(t('subscription')) + '</div><div></div></div>' + profiles.map(profileRow).join('') + '</section>' : empty) +
    '<footer class="footer"><div class="row">' + icon('clock', 14) + safe(last ? t('updated') + ' · ' + moment(last) : t('never')) + '</div><div>' +
    safe(t('localTime')) + '</div></footer>';
}

function sectionTitle(key, description) {
  return '<div class="section-title"><h1>' + safe(t(key)) + '</h1><p class="subtitle">' + safe(t(description)) + '</p></div>';
}

function settings() {
  const glassOptions = ['clear', 'soft', 'dense'].map(style => {
    const selected = model.glassStyle === style;
    return '<button data-action="glassStyle" data-id="' + style + '" aria-pressed="' + selected + '"' +
      (busy === 'glassStyle' ? ' disabled' : '') + '>' + safe(t(style)) + '</button>';
  }).join('');
  return sectionTitle('settings', 'settingsText') + '<div class="panel">' +
    '<div class="setting"><div><strong>' + safe(t('glassStyle')) + '</strong><p class="muted">' + safe(t('glassText')) +
    '</p></div><div class="segmented" role="group" aria-label="' + safe(t('glassStyle')) + '">' + glassOptions + '</div></div>' +
    '<div class="setting"><div><strong>' + safe(t('language')) + '</strong><p class="muted">' + safe(t('languageText')) +
    '</p></div><select id="language" aria-label="' + safe(t('language')) + '"><option value="ru"' + (model.language === 'ru' ? ' selected' : '') +
    '>Русский</option><option value="en"' + (model.language === 'en' ? ' selected' : '') + '>English</option></select></div>' +
    '<div class="setting"><div><strong>Codex</strong><p class="muted">' + safe(t(model.linux && !model.desktopInstalled ? 'codexCliText' : 'codexText')) + '</p></div>' + button('openCodex', 'external', 'openCodex') + '</div></div>';
}

function logs() {
  return sectionTitle('logs', 'logsText') + '<div class="list-header">' + button('openLog', 'external', 'openLog') +
    button('refresh', 'refresh', 'reload') + '</div><section class="panel log-list">' +
    (model.logs.length ? model.logs.map(line => {
      const stamp = Date.parse(line.slice(0, 24));
      return '<div class="log-row"><time class="muted">' + safe(Number.isFinite(stamp) ? moment(stamp) : '') +
        '</time><span>' + safe(line.slice(26)) + '</span></div>';
    }).join('') : '<p class="muted">' + safe(t('noLogs')) + '</p>') + '</section>';
}

function render() {
  document.documentElement.lang = model.language;
  document.documentElement.dataset.glass = model.glassStyle;
  get('version').textContent = model.version ? 'V ' + model.version : '';
  for (const [action, glyph] of [['close', '×'], ['minimize', '−'], ['maximize', '+']]) {
    const control = document.querySelector('[data-control="' + action + '"]');
    control.title = control.ariaLabel = t(action);
    control.dataset.glyph = glyph;
  }
  renderSidebar();
  const main = get('main');
  const top = main.scrollTop;
  main.innerHTML = '<div class="wrap">' + ({ accounts, settings, logs }[view]()) + '</div>';
  main.scrollTop = top;
}

async function reload() {
  model = await api.state();
  render();
}

function toast(key, duration = 4800) {
  clearTimeout(toastTimer);
  get('toast').textContent = t(key);
  if (duration) toastTimer = setTimeout(() => { get('toast').textContent = ''; }, duration);
}

function showDialog(key, body, actions = '') {
  modal.innerHTML = '<div class="dialog-head"><h2>' + safe(t(key)) + '</h2><button class="btn icon-only" data-action="dismiss" aria-label="' +
    safe(t('close')) + '">' + icon('close', 16) + '</button></div>' + body + (actions ? '<div class="dialog-actions">' + actions + '</div>' : '');
  if (!modal.open) modal.showModal();
}

const copy = key => '<p class="dialog-copy">' + safe(t(key)) + '</p>';
const cancel = () => button('cancel', null, 'dismiss');

async function run(action, arg, completed) {
  if (busy) { toast('busy'); return; }
  busy = action;
  render();
  try {
    const result = await api[action](arg);
    if (completed && !result?.reopenFailed) toast(completed);
    return result;
  } catch (error) {
    toast(error.message);
  } finally {
    busy = '';
    try { await reload(); } catch { toast('operationFailed'); }
  }
}

function dismiss() {
  if (busy === 'signIn') api.control('cancelLogin');
  modal.close();
}

const handlers = {
  view(id) { view = id; get('main').scrollTop = 0; void reload(); },
  dismiss,
  add() {
    if (model.demo) return showDialog('demo', copy('demoText'), button('close', null, 'dismiss', '', 'primary'));
    showDialog('add', copy('signInText') + '<div class="dialog-options">' + button('signIn', 'external', 'signIn', '', 'primary') +
      button('importActive', 'accounts', 'importActive') + '</div>');
  },
  async signIn() {
    showDialog('waitingLogin', '<div class="row dialog-copy">' + icon('refresh', 17, 'spin') + safe(t('waiting')) + '</div>', cancel());
    await run('signIn', null, 'imported');
    if (modal.open) modal.close();
  },
  importActive() { modal.close(); return run('importActive', null, 'imported'); },
  refresh(id) { modal.close(); return run('refresh', id, 'refreshed'); },
  reload,
  glassStyle(id) { return run('glassStyle', id); },
  openLog() { return run('openLog'); },
  openCodex() { modal.close(); return run('openCodex'); },
  askSwitch(id) {
    const text = model.linux && !model.desktopInstalled ? 'switchCliText' : 'switchText';
    showDialog('switchTitle', model.demo ? '' : copy(text),
      cancel() + button('activate', 'arrow', 'activate', 'data-id="' + safe(id) + '"', 'primary'));
  },
  async activate(id) {
    modal.close();
    toast('switching', 0);
    const result = await run('activate', id, 'switched');
    if (result?.reopenFailed) {
      get('toast').textContent = '';
      showDialog('switched', copy('reopenFailed'), button('close', null, 'dismiss') + button('openCodex', 'external', 'openCodex', '', 'primary'));
    }
  },
  edit(id) {
    const profile = model.profiles.find(row => row.id === id);
    const attr = 'data-id="' + safe(id) + '"';
    const option = key => '<option value="' + key + '"' + (profile.kind === key ? ' selected' : '') + '>' + safe(t(key)) + '</option>';
    showDialog('edit', '<form id="edit-form" class="dialog-form" ' + attr + '><label>' + safe(t('name')) +
      '<input name="name" maxlength="60" value="' + safe(profile.label || '') + '" placeholder="' + safe(profile.name || profile.email) + '"></label><label>' +
      safe(t('kind')) + '<select name="kind">' + option('personal') + option('shared') + '</select></label><label>' + safe(t('note')) +
      '<textarea name="note" maxlength="500" placeholder="' + safe(t('noteHint')) + '">' + safe(profile.note) + '</textarea></label><div class="actions">' +
      button('avatar', 'accounts', 'avatar', 'type="button" ' + attr) + button('refresh', 'refresh', 'refresh', 'type="button" ' + attr) + '</div></form>',
      button('remove', null, 'askRemove', attr, 'danger') + cancel() + '<button class="btn primary" form="edit-form">' + safe(t('save')) + '</button>');
  },
  avatar(id) { return run('avatar', id); },
  askRemove(id) {
    showDialog('removeTitle', copy('removeText'), cancel() + button('remove', null, 'remove', 'data-id="' + safe(id) + '"', 'danger'));
  },
  remove(id) { modal.close(); return run('remove', id, 'removed'); }
};

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button?.dataset.control) api.control(button.dataset.control);
  if (button?.dataset.action) {
    event.preventDefault();
    Promise.resolve(handlers[button.dataset.action]?.(button.dataset.id)).catch(() => toast('operationFailed'));
  }
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'edit-form') return;
  event.preventDefault();
  const value = Object.fromEntries(new FormData(event.target));
  value.id = event.target.dataset.id;
  modal.close();
  void run('edit', value, 'saved');
});
document.addEventListener('change', event => {
  if (event.target.id === 'language') void run('language', event.target.value);
});
document.addEventListener('error', event => {
  if (event.target.tagName === 'IMG') event.target.remove();
}, true);
get('titlebar').addEventListener('dblclick', event => {
  if (!event.target.closest('button')) api.control('maximize');
});
modal.addEventListener('cancel', event => {
  event.preventDefault();
  dismiss();
});
window.addEventListener('focus', () => {
  if (!busy) void reload().catch(() => {});
});
void reload().then(() => {
  if (!model.demo && model.profiles.some(profile => !profile.updated)) return run('refresh');
}).catch(() => { render(); toast('operationFailed'); });
