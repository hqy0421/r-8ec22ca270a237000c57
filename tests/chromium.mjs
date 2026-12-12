import { access, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const profileRoot = fileURLToPath(new URL('../.browser-profile/', import.meta.url));
const options = process.platform === 'win32' ? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
] : ['/usr/bin/chromium', '/usr/bin/google-chrome'];

async function chromiumPath() {
  for (const candidate of [process.env.CHROMIUM_PATH, ...options].filter(Boolean)) {
    try {
      await access(candidate);
      return candidate;
    } catch {}
  }
  throw new Error('找不到 Chromium。请通过 CHROMIUM_PATH 指定可执行文件。');
}

export async function until(action, timeout = 8500) {
  const stop = Date.now() + timeout;
  let last;
  do {
    try {
      const result = await action();
      if (result) return result;
    } catch (error) {
      last = error;
    }
    await delay(35);
  } while (Date.now() < stop);
  throw new Error(`等待 Chromium 条件超时${last ? `：${last.message}` : ''}`);
}

async function wire(address) {
  const socket = new WebSocket(address);
  const waiting = new Map();
  const listeners = new Map();
  let sequence = 0;
  const opened = new Promise((accept, reject) => {
    socket.addEventListener('open', accept, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', event => {
    const response = JSON.parse(event.data);
    if (response.method) {
      for (const listener of listeners.get(response.method) ?? []) listener(response.params);
    }
    const pending = waiting.get(response.id);
    if (!pending) return;
    waiting.delete(response.id);
    clearTimeout(pending.timer);
    if (response.error) pending.reject(new Error(response.error.message));
    else pending.accept(response.result);
  });
  socket.addEventListener('close', () => {
    for (const entry of waiting.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error('Chromium 调试连接已关闭'));
    }
    waiting.clear();
  });
  await opened;
  const call = (method, params = {}) => new Promise((accept, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      waiting.delete(id);
      reject(new Error(`Chromium 命令超时：${method}`));
    }, 7000);
    waiting.set(id, { accept, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
  return {
    call,
    on(method, listener) {
      const active = listeners.get(method) ?? new Set();
      active.add(listener);
      listeners.set(method, active);
      return () => active.delete(listener);
    },
    close: () => socket.close(),
  };
}

export async function openChromium() {
  await mkdir(profileRoot, { recursive: true });
  const profile = await mkdtemp(resolve(profileRoot, 'test-'));
  const executable = await chromiumPath();
  const child = spawn(executable, [
    '--headless=new', '--disable-background-networking', '--disable-component-update', '--disable-default-apps',
    '--disable-features=MediaRouter,OptimizationHints', '--disable-sync', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--window-size=1360,1000', 'about:blank',
  ], { stdio: 'ignore', windowsHide: true });
  const exited = once(child, 'exit').catch(() => null);
  let client;
  async function close() {
    client?.close();
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await Promise.race([exited, delay(1500)]);
    await rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }
  try {
    const port = await until(async () => (await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0]);
    const endpoint = `http://127.0.0.1:${port}`;
    const targets = await (await fetch(`${endpoint}/json/list`)).json();
    const target = targets.find(item => item.type === 'page');
    client = await wire(target.webSocketDebuggerUrl);
    const version = await (await fetch(`${endpoint}/json/version`)).json();
    const requests = [];
    const errors = [];
    client.on('Network.requestWillBeSent', data => requests.push({
      url: data.request.url, type: data.type, timestamp: data.timestamp, initiator: data.initiator.type, frame: data.frameId,
    }));
    client.on('Runtime.exceptionThrown', event => errors.push(event.exceptionDetails.exception?.description ?? event.exceptionDetails.text));
    await client.call('Network.enable');
    await client.call('Runtime.enable');
    await client.call('Page.enable');
    async function evaluate(expression) {
      const result = await client.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      return result.result.value;
    }
    return {
      version: version.Browser, requests, errors, evaluate, close, call: client.call,
      async visit(url) {
        await client.call('Page.navigate', { url });
        await until(() => evaluate('Boolean(document.querySelector("#launch"))'));
      },
      async click(selector) {
        await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
      },
      async form(selector, value) {
        await evaluate(`(() => {
          const node = document.querySelector(${JSON.stringify(selector)});
          node.value = ${JSON.stringify(String(value))};
          node.dispatchEvent(new Event('change', { bubbles: true }));
        })()`);
      },
      async waitFor(expression, ms) {
        return until(() => evaluate(expression), ms);
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}
