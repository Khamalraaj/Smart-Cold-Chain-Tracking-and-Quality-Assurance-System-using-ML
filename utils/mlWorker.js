const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ML_DIR = path.join(__dirname, '..', 'ml');
const VENV_WIN = path.join(__dirname, '..', '..', '.venv', 'Scripts', 'python.exe');
const VENV_POSIX = path.join(__dirname, '..', '..', '.venv', 'bin', 'python');
const DEFAULT_PYTHON = fs.existsSync(VENV_WIN) ? VENV_WIN : (fs.existsSync(VENV_POSIX) ? VENV_POSIX : 'python3');
const START_TIMEOUT_MS = Number(process.env.CRYOSYNC_ML_START_TIMEOUT_MS || 90000);
const REQUEST_TIMEOUT_MS = Number(process.env.CRYOSYNC_ML_REQUEST_TIMEOUT_MS || 10000);
const RETRY_AFTER_MS = 60000;

let proc = null;
let ready = null;
let meta = null;
let nextId = 1;
let failedAt = 0;
const pending = new Map();

function reset(reason) {
  failedAt = Date.now();
  ready = null;
  proc = null;
  for (const [, p] of pending) p.reject(new Error(reason));
  pending.clear();
}

function start() {
  const python = process.env.PYTHON_BIN || DEFAULT_PYTHON;
  proc = spawn(python, [path.join(ML_DIR, 'worker.py')], { cwd: ML_DIR, env: process.env });
  let buffer = '';
  ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { reject(new Error('ML worker start timed out')); if (proc) proc.kill(); }, START_TIMEOUT_MS);
    proc.on('error', (err) => { clearTimeout(timer); reject(err); reset(`ML worker failed to start: ${err.message}`); });
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`ML worker exited (${code})`)); reset(`ML worker exited (${code})`); });
    proc.stderr.on('data', () => {});
    proc.stdout.on('data', (chunk) => {
      buffer += chunk.toString();
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line) continue;
        let msg;
        try { msg = JSON.parse(line); } catch (e) { continue; }
        if (msg.ready !== undefined) {
          clearTimeout(timer);
          if (msg.ready) { meta = msg.meta; resolve(); } else reject(new Error(msg.error || 'ML worker not ready'));
        } else if (pending.has(msg.id)) {
          const p = pending.get(msg.id);
          pending.delete(msg.id);
          if (msg.error) p.reject(new Error(msg.error)); else p.resolve(msg);
        }
      }
    });
  });
  ready.catch(() => {});
}

async function predict(features) {
  if (process.env.CRYOSYNC_ML_DISABLED === '1') throw new Error('ML worker disabled');
  if (!proc) {
    if (failedAt && Date.now() - failedAt < RETRY_AFTER_MS) throw new Error('ML worker unavailable (recent failure)');
    start();
  }
  await ready;
  return new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('ML request timed out')); }, REQUEST_TIMEOUT_MS);
    pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
    proc.stdin.write(`${JSON.stringify({ id, features })}\n`);
  });
}

function status() {
  return { running: !!proc, model: meta, lastFailure: failedAt ? new Date(failedAt).toISOString() : null };
}

function shutdown() {
  if (proc) { const p = proc; proc = null; ready = null; p.kill(); }
}

module.exports = { predict, status, shutdown };
