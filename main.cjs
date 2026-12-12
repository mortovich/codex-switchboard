const { app, BrowserWindow, ipcMain, safeStorage, shell, dialog, nativeTheme } = require('electron');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { atomicWrite, optionalRead, authProfile, extractLimits, CodexServer } = require('./codex.cjs');
const linux = process.platform === 'linux';
const { codexExecutable, findCodexDesktop, closeCodexDesktop, openCodexDesktop } = require(linux ? './linux.cjs' : './windows.cjs');
const { version, productName } = require('./package.json');

if (linux) app.setDesktopName('io.github.mortovich.codexswitchboard.desktop');

const demo = process.argv.includes('--demo');
const activeHome = path.resolve(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'));
const activeFile = path.join(activeHome, 'auth.json');
const root = path.join(app.getPath('userData'), demo ? 'demo' : 'switchboard');
const db = path.join(root, 'profiles.json');
const log = path.join(root, 'switchboard.log');
const staging = path.join(root, 'sessions');
const glassStyles = ['clear', 'soft', 'dense'];
const knownErrors = new Set(['busy', 'codexMissing', 'codexClosed', 'rpcFailed', 'rpcTimeout', 'noSession', 'storeMode', 'vaultUnavailable', 'invalidProfile', 'badLogin', 'loginTimeout', 'cancelled', 'badPicture', 'openFailed', 'logOpenFailed', 'sessionChanged', 'desktopCloseFailed']);
const servers = new Set();
let data;
let window;
let busy = false;
let login;
let quitting = false;

function logEvent(message) {
  return fs.appendFile(log, new Date().toISOString() + '  ' + message + '\n', { mode: 0o600 }).catch(() => {});
}

function exampleData() {
  const now = Date.now();
  const hour = 3600000;
  const rows = [
    ['alex', 'Алекс Морозов', 'alex@studio.example', 'pro', 'personal', 'Основной аккаунт для разработки', 82, 64, 2, 88, 23],
    ['studio', 'Studio North', 'team@north.example', 'business', 'shared', 'Общий аккаунт команды', 46, 73, 1, 125, 19],
    ['mira', 'Мира Волкова', 'mira@work.example', 'plus', 'personal', 'Личные проекты и эксперименты', 95, 31, 4, 55, 8]
  ];
  return { language: 'ru', activeId: 'alex', profiles: rows.map(([id, name, email, plan, kind, note, five, seven, h, d, end]) => ({
    id, name, email, plan, kind, note, subscription: now + hour * 24 * end, updated: now,
    limits: { five: { remaining: five, reset: now + hour * h }, seven: { remaining: seven, reset: now + hour * d } }
  })) };
}

async function save() {
  await atomicWrite(db, JSON.stringify(data, null, 2));
}

function vault() {
  if (!safeStorage.isEncryptionAvailable() || (linux && safeStorage.getSelectedStorageBackend() === 'basic_text')) {
    throw new Error('vaultUnavailable');
  }
}

async function readActive(checkStore = false) {
  if (checkStore) {
    const config = await optionalRead(path.join(activeHome, 'config.toml'));
    const ownStore = config?.toString().match(/^\s*cli_auth_credentials_store\s*=\s*["']([^"']+)["']/m)?.[1];
    if (ownStore && ownStore !== 'file') throw new Error('storeMode');
  }
  return optionalRead(activeFile);
}

function storeProfile(meta, raw) {
  vault();
  const encrypted = safeStorage.encryptString(raw.toString()).toString('base64');
  let profile = data.profiles.find(row => row.id === meta.id);
  if (!profile) {
    profile = { kind: 'personal', note: '', limits: {}, ...meta };
    data.profiles.push(profile);
  } else {
    Object.assign(profile, meta, { picture: meta.picture || profile.picture });
  }
  profile.credential = encrypted;
  return profile;
}

function findProfile(id) {
  const profile = data.profiles.find(row => row.id === id);
  if (!profile) throw new Error('invalidProfile');
  return profile;
}

function credential(profile) {
  vault();
  return safeStorage.decryptString(Buffer.from(profile.credential, 'base64'));
}

async function state() {
  const active = demo ? data.activeId : authProfile(await readActive())?.id;
  const text = await optionalRead(log);
  return {
    demo, linux, language: data.language, glassStyle: data.glassStyle || 'clear', version, activeId: active,
    desktopInstalled: !linux || Boolean(await findCodexDesktop()),
    imported: data.profiles.some(row => row.id === active),
    profiles: data.profiles.map(({ credential: _credential, ...profile }) => profile),
    logs: (text?.toString() || '').trim().split('\n').filter(Boolean).slice(-80).reverse()
  };
}

async function withServer(home, callback) {
  const server = new CodexServer(await codexExecutable(), home);
  servers.add(server);
  try {
    await server.initialize();
    return await callback(server);
  } finally {
    await server.close();
    servers.delete(server);
  }
}

async function withStage(callback) {
  const dir = await fs.mkdtemp(path.join(staging, 'auth-'));
  try { return await callback(dir); }
  finally { await fs.rm(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 }); }
}

async function refresh(profile) {
  const current = authProfile(await readActive());
  const update = async home => {
    const file = path.join(home, 'auth.json');
    let updatedProfile = profile;
    try {
      await withServer(home, async server => {
        const { account } = await server.request('account/read', { refreshToken: false });
        if (account?.type !== 'chatgpt') throw new Error('noSession');
        const result = await server.request('account/rateLimits/read');
        updatedProfile.limits = extractLimits(result);
        updatedProfile.updated = Date.now();
        if (account.planType) updatedProfile.plan = account.planType;
      });
    } finally {
      const raw = await optionalRead(file);
      const meta = authProfile(raw);
      if (meta?.id === profile.id) {
        updatedProfile = storeProfile({ ...meta, plan: profile.plan || meta.plan }, raw);
        await save();
      }
    }
  };
  if (current?.id === profile.id) return update(activeHome);
  return withStage(async home => {
    await atomicWrite(path.join(home, 'auth.json'), credential(profile));
    await update(home);
  });
}

function waitForLogin(server, id, signal) {
  return new Promise((resolve, reject) => {
    const finish = code => {
      clearTimeout(timer);
      server.listeners.delete(listener);
      signal.removeEventListener('abort', onAbort);
      if (code) reject(new Error(code));
      else resolve();
    };
    const listener = message => {
      if (message.method === 'account/login/completed' && message.params?.loginId === id) {
        finish(message.params.success ? null : 'badLogin');
      }
    };
    const onAbort = () => finish('cancelled');
    const timer = setTimeout(() => finish('loginTimeout'), 5 * 60 * 1000);
    server.listeners.add(listener);
    signal.addEventListener('abort', onAbort, { once: true });
    server.exited.then(() => finish('codexClosed'));
    if (signal.aborted) onAbort();
  });
}

async function addByLogin() {
  vault();
  login = new AbortController();
  try {
    const profile = await withStage(async home => {
      await withServer(home, async server => {
        const result = await server.request('account/login/start', { type: 'chatgpt', useHostedLoginSuccessPage: true });
        const url = new URL(result.authUrl);
        if (url.protocol !== 'https:' || !['auth.openai.com', 'chatgpt.com'].includes(url.hostname)) throw new Error('badLogin');
        await Promise.all([waitForLogin(server, result.loginId, login.signal), shell.openExternal(url.href)]);
      });
      const raw = await optionalRead(path.join(home, 'auth.json'));
      const meta = authProfile(raw);
      if (!meta) throw new Error('noSession');
      return storeProfile(meta, raw);
    });
    await save();
    await logEvent('account.sign_in');
    try { await refresh(profile); } catch { await logEvent('limits.refresh_unavailable'); }
  } finally { login = null; }
}

async function switchSession(next) {
  const replacement = credential(next);
  if (authProfile(replacement)?.id !== next.id) throw new Error('invalidProfile');
  const previous = await readActive(true);
  const active = authProfile(previous);
  if (previous && !active) throw new Error('noSession');
  if (active?.id === next.id) return;

  const desktop = await findCodexDesktop().catch(() => { throw new Error('desktopCloseFailed'); });
  const wasRunning = desktop ? await closeCodexDesktop(desktop) : false;
  try {
    const raw = await readActive(true);
    const current = authProfile(raw);
    if (raw && !current) throw new Error('noSession');
    if (current) {
      storeProfile(current, raw);
      await save();
    }
    await fs.mkdir(activeHome, { recursive: true, mode: 0o700 });
    const beforeWrite = await readActive(true);
    if (beforeWrite ? !raw?.equals(beforeWrite) : raw) throw new Error('sessionChanged');
    await atomicWrite(activeFile, replacement);
    if (authProfile(await readActive())?.id !== next.id) throw new Error('sessionChanged');
  } catch (error) {
    if (wasRunning) await openCodexDesktop(desktop, activeHome).catch(() => logEvent('desktop.reopen_failed'));
    throw error;
  }
  await logEvent('account.activated');
  if (desktop) {
    try { await openCodexDesktop(desktop, activeHome); }
    catch {
      await logEvent('desktop.reopen_failed');
      return { reopenFailed: true };
    }
    if (authProfile(await readActive())?.id !== next.id) throw new Error('sessionChanged');
    await logEvent('desktop.opened');
  }
}

const actions = {
  state,
  async language(language) {
    data.language = language === 'en' ? 'en' : 'ru';
    await save();
  },
  async glassStyle(style) {
    if (!glassStyles.includes(style)) return;
    data.glassStyle = style;
    await save();
  },
  async edit({ id, name, note, kind }) {
    const profile = findProfile(id);
    profile.label = String(name || '').trim().slice(0, 60);
    profile.note = String(note || '').trim().slice(0, 500);
    profile.kind = kind === 'shared' ? 'shared' : 'personal';
    await save();
    await logEvent('account.edited');
  },
  async avatar(id) {
    const profile = findProfile(id);
    const { canceled, filePaths } = await dialog.showOpenDialog(window, {
      properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    });
    if (canceled) return;
    const file = filePaths[0];
    const mime = { '.png': 'png', '.jpeg': 'jpeg', '.jpg': 'jpeg', '.webp': 'webp' }[path.extname(file).toLowerCase()];
    if (!mime || (await fs.stat(file)).size > 512 * 1024) throw new Error('badPicture');
    profile.customPicture = 'data:image/' + mime + ';base64,' + (await fs.readFile(file)).toString('base64');
    await save();
    await logEvent('account.avatar_updated');
  },
  async remove(id) {
    findProfile(id);
    data.profiles = data.profiles.filter(profile => profile.id !== id);
    if (demo && data.activeId === id) data.activeId = null;
    await save();
    await logEvent('account.removed');
  },
  async signIn() {
    if (!demo) await addByLogin();
  },
  async importActive() {
    if (demo) return;
    const raw = await readActive(true);
    const meta = authProfile(raw);
    if (!meta) throw new Error('noSession');
    const profile = storeProfile(meta, raw);
    await save();
    await logEvent('account.imported');
    try { await refresh(profile); } catch (error) {
      await logEvent('limits.refresh_unavailable ' + (knownErrors.has(error.message) ? error.message : 'operationFailed'));
    }
  },
  async activate(id) {
    const next = findProfile(id);
    if (!demo) return switchSession(next);
    data.activeId = id;
    await save();
    await logEvent('account.activated');
  },
  async refresh(id) {
    const targets = id ? [findProfile(id)] : data.profiles;
    if (!targets.length) return;
    const errors = [];
    for (const profile of targets) {
      if (demo) profile.updated = Date.now();
      else {
        try { await refresh(profile); }
        catch (error) {
          errors.push(error);
        }
      }
    }
    await save();
    if (errors.length) {
      if (errors.length < targets.length) await logEvent('limits.refresh_partial');
      const cause = errors[0];
      throw errors.every(error => error.message === cause.message) ? cause : new Error('rpcFailed');
    }
    await logEvent('limits.refreshed');
  },
  async openLog() {
    await fs.appendFile(log, '', { mode: 0o600 });
    if (await shell.openPath(log)) throw new Error('logOpenFailed');
  },
  async openCodex() {
    await openCodexDesktop(linux ? await findCodexDesktop() : undefined, activeHome);
  }
};

function register() {
  for (const [name, action] of Object.entries(actions)) {
    ipcMain.handle('switchboard:' + name, async (event, arg) => {
      if (event.sender !== window?.webContents || event.senderFrame !== window.webContents.mainFrame) return { error: 'operationFailed' };
      const writing = !['state', 'openLog'].includes(name);
      if (writing && busy) return { error: 'busy' };
      if (writing) busy = true;
      try {
        const result = await action(arg);
        return { result };
      } catch (error) {
        const code = knownErrors.has(error.message) ? error.message : 'operationFailed';
        if (code !== 'cancelled') await logEvent(name + '.error ' + code);
        return { error: code };
      } finally {
        if (writing) busy = false;
      }
    });
  }
  ipcMain.on('switchboard:window', (event, action) => {
    if (event.sender !== window?.webContents) return;
    if (action === 'cancelLogin') login?.abort();
    if (action === 'minimize') window.minimize();
    if (action === 'maximize') window.isMaximized() ? window.unmaximize() : window.maximize();
    if (action === 'close') window.close();
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.whenReady().then(async () => {
    await fs.mkdir(root, { recursive: true, mode: 0o700 });
    await fs.rm(staging, { recursive: true, force: true });
    await fs.mkdir(staging, { mode: 0o700 });
    const saved = await optionalRead(db);
    data = saved ? JSON.parse(saved) : demo ? exampleData() : { language: 'ru', profiles: [] };
    register();
    const acrylic = process.platform === 'win32' && Number(process.getSystemVersion().split('.')[2]) >= 22621;
    nativeTheme.themeSource = 'dark';
    window = new BrowserWindow({
      width: 1320, height: 900, minWidth: 850, minHeight: 610, frame: false,
      backgroundMaterial: acrylic ? 'acrylic' : 'none',
      backgroundColor: acrylic ? '#00000000' : '#202126', show: false, title: productName,
      icon: path.join(__dirname, linux ? 'linux/switchboard.png' : 'switchboard.ico'),
      webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false }
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', event => event.preventDefault());
    await window.loadFile('index.html');
    window.show();
    if (acrylic) window.setBackgroundMaterial('acrylic');
    await logEvent('app.started');
  }).catch(() => {
    dialog.showErrorBox('Codex Switchboard', 'Could not open the local profile store.');
    app.quit();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', event => {
    if ((busy || servers.size) && !quitting) {
      event.preventDefault();
      quitting = true;
      login?.abort();
      void (async () => {
        await Promise.all([...servers].map(server => server.close()));
        while (busy) await new Promise(resolve => setTimeout(resolve, 50));
        app.quit();
      })();
    }
  });
}
