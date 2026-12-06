const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const { createHash } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs/promises');
const { version, productName } = require('./package.json');

async function atomicWrite(file, data) {
  const tmp = file + '.' + process.pid + '.tmp';
  try {
    await fs.writeFile(tmp, data, { mode: 0o600 });
    await fs.rename(tmp, file);
  } finally {
    await fs.rm(tmp, { force: true });
  }
}

async function optionalRead(file) {
  try { return await fs.readFile(file); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

function authProfile(raw) {
  try {
    const { tokens } = JSON.parse(raw);
    if (!tokens?.access_token || !tokens.id_token || !tokens.refresh_token) return null;
    const claims = JSON.parse(Buffer.from(tokens.id_token.split('.')[1], 'base64url'));
    const details = claims['https://api.openai.com/auth'] || {};
    const account = tokens.account_id || details.chatgpt_account_id || '';
    const user = claims.sub || details.chatgpt_user_id || claims.email;
    if (!user) return null;
    const id = createHash('sha256').update(JSON.stringify([user, account])).digest('hex');
    let picture = '';
    try {
      const url = new URL(claims.picture);
      if (url.protocol === 'https:' && ['lh3.googleusercontent.com', 'images.openai.com', 'cdn.auth0.com', 's.gravatar.com'].includes(url.hostname)) picture = url.href;
    } catch { /* An account may omit its avatar. */ }
    const sameWorkspace = !account || details.chatgpt_account_id === account;
    const date = Date.parse(details.chatgpt_subscription_active_until);
    return {
      id, email: claims.email || '', name: claims.name || '', picture,
      plan: sameWorkspace ? details.chatgpt_plan_type || '' : '',
      subscription: sameWorkspace && Number.isFinite(date) ? date : null
    };
  } catch { return null; }
}

function extractLimits(result) {
  const bucket = result.rateLimitsByLimitId?.codex || result.rateLimits || {};
  const windows = [bucket.primary, bucket.secondary];
  return Object.fromEntries([['five', 300], ['seven', 10080]].map(([key, minutes]) => {
    const window = windows.find(value => value?.windowDurationMins === minutes);
    if (!Number.isFinite(window?.usedPercent)) return [key, null];
    return [key, {
      remaining: Math.max(0, Math.min(100, 100 - window.usedPercent)),
      reset: Number.isFinite(window.resetsAt) ? window.resetsAt * 1000 : null
    }];
  }));
}

class CodexServer {
  constructor(executable, home) {
    this.requests = new Map();
    this.listeners = new Set();
    this.serial = 0;
    const env = { ...process.env, CODEX_HOME: home };
    for (const key of ['OPENAI_API_KEY', 'CODEX_API_KEY', 'CODEX_ACCESS_TOKEN', 'CHATGPT_AUTH_TOKEN']) delete env[key];
    this.child = spawn(executable, ['app-server', '--listen', 'stdio://', '-c', 'cli_auth_credentials_store="file"'], {
      env, cwd: home, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore']
    });
    this.child.stdin.on('error', () => this.fail('codexClosed'));
    this.child.on('error', () => this.fail('codexMissing'));
    this.exited = new Promise(resolve => this.child.once('close', () => {
      this.fail('codexClosed');
      resolve();
    }));
    createInterface({ input: this.child.stdout }).on('line', line => this.receive(line));
  }

  receive(line) {
    let message;
    try { message = JSON.parse(line); } catch { return; }
    if (message.method && message.id !== undefined) {
      this.send({ id: message.id, error: { code: -32601, message: 'Unsupported server request' } });
      return;
    }
    const finish = this.requests.get(message.id);
    if (finish) finish(message.error ? 'rpcFailed' : null, message.result);
    for (const listener of this.listeners) listener(message);
  }

  send(message) {
    if (this.child.stdin.writable) this.child.stdin.write(JSON.stringify(message) + '\n');
  }

  fail(code) {
    this.failure = code;
    for (const finish of this.requests.values()) finish(code);
  }

  request(method, params) {
    if (this.failure) return Promise.reject(new Error(this.failure));
    const id = ++this.serial;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.requests.get(id)?.('rpcTimeout'), 25000);
      this.requests.set(id, (error, result) => {
        clearTimeout(timer);
        this.requests.delete(id);
        if (error) reject(new Error(error));
        else resolve(result);
      });
      this.send({ id, method, params });
    });
  }

  async initialize() {
    await this.request('initialize', { clientInfo: { name: 'codex_switchboard', title: productName, version } });
    this.send({ method: 'initialized' });
  }

  async close() {
    if (this.child.exitCode === null) this.child.kill();
    await this.exited;
  }
}

module.exports = { atomicWrite, optionalRead, authProfile, extractLimits, CodexServer };
