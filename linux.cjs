const { spawn } = require('node:child_process');
const { constants } = require('node:fs');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

const launcher = '/usr/bin/chatgpt';
const desktopExecutable = '/usr/lib/chatgpt/ChatGPT';
const bundledCodex = '/usr/lib/chatgpt/resources/codex';

async function executable(file) {
  try {
    await fs.access(file, constants.X_OK);
    return (await fs.stat(file)).isFile();
  } catch { return false; }
}

async function findInPath(name) {
  for (const dir of (process.env.PATH || '').split(path.delimiter).filter(path.isAbsolute)) {
    const file = path.join(dir, name);
    if (await executable(file)) return file;
  }
  return null;
}

async function codexExecutable() {
  const cli = await findInPath('codex');
  if (cli) return cli;
  if (await executable(bundledCodex)) return bundledCodex;
  throw new Error('codexMissing');
}

async function findCodexDesktop() {
  return await executable(launcher) && await executable(desktopExecutable) ? desktopExecutable : null;
}

async function processInfo(pid) {
  const dir = '/proc/' + pid;
  try {
    const exe = (await fs.readlink(path.join(dir, 'exe'))).replace(/ \(deleted\)$/, '');
    if (exe !== desktopExecutable && exe !== bundledCodex) return null;
    const stat = await fs.readFile(path.join(dir, 'stat'), 'utf8');
    const fields = stat.slice(stat.lastIndexOf(') ') + 2).split(' ');
    if (fields[0] === 'Z' || fields[0] === 'X') return null;
    const args = await fs.readFile(path.join(dir, 'cmdline'), 'utf8');
    return { pid, exe, args, parent: Number(fields[1]), started: fields[19] };
  } catch (error) {
    if (['EACCES', 'EPERM', 'ENOENT', 'ESRCH'].includes(error.code)) return null;
    throw error;
  }
}

async function desktopProcesses(desktop) {
  const pids = (await fs.readdir('/proc')).filter(name => /^\d+$/.test(name)).map(Number);
  const processes = (await Promise.all(pids.map(processInfo))).filter(Boolean);
  const roots = processes.filter(proc => proc.exe === desktop && proc.args && !/(?:^|[\s\0])--type=/.test(proc.args));
  const owned = new Set(roots.map(proc => proc.pid));
  const byParent = Map.groupBy(processes, proc => proc.parent);
  for (const pid of owned) {
    for (const child of byParent.get(pid) || []) owned.add(child.pid);
  }
  const servers = processes.filter(proc => owned.has(proc.pid) && proc.exe === bundledCodex && /(?:^|[\s\0])app-server(?:[\s\0]|$)/.test(proc.args));
  return { roots, servers };
}

async function isSameProcess(record) {
  const live = await processInfo(record.pid);
  return live?.exe === record.exe && live.started === record.started;
}

async function terminate(record) {
  if (!await isSameProcess(record)) return;
  try { process.kill(record.pid, 'SIGTERM'); }
  catch (error) { if (error.code !== 'ESRCH') throw error; }
}

async function closeCodexDesktop(desktop) {
  try {
    const { roots, servers } = await desktopProcesses(desktop);
    if (!roots.length) return false;
    await Promise.all(roots.map(terminate));
    let serverWait = 0;
    for (let attempt = 0; attempt < 40; attempt++) {
      const desktopRunning = (await Promise.all(roots.map(isSameProcess))).some(Boolean);
      if (!desktopRunning) {
        const remaining = (await Promise.all(servers.map(isSameProcess))).some(Boolean);
        if (!remaining) {
          if (!(await desktopProcesses(desktop)).roots.length) return true;
          break;
        }
        if (++serverWait === 10) await Promise.all(servers.map(terminate));
      }
      await delay(200);
    }
    throw new Error('Desktop did not exit');
  } catch { throw new Error('desktopCloseFailed'); }
}

async function launch(command, args, home) {
  const child = spawn(command, args, {
    cwd: os.homedir(), env: { ...process.env, CODEX_HOME: home }, detached: true, stdio: 'ignore'
  });
  const exited = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error('Launcher exited: ' + (signal || code)));
    });
  });
  await Promise.race([exited, delay(750)]);
  child.unref();
}

async function openCodexDesktop(desktop, home) {
  try {
    if (desktop) {
      await launch(launcher, [], home);
      if (!(await desktopProcesses(desktop)).roots.length) throw new Error('Desktop did not start');
      return;
    }
    const cli = await codexExecutable();
    const terminal = await findInPath('ptyxis');
    if (!terminal) throw new Error('Terminal not found');
    await launch(terminal, ['--standalone', '--', cli], home);
  } catch (error) {
    if (error.message === 'codexMissing') throw error;
    throw new Error('openFailed');
  }
}

module.exports = { codexExecutable, findCodexDesktop, closeCodexDesktop, openCodexDesktop };
