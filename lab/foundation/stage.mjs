function current() {
  if (!globalThis.labContext) throw new Error('缺少实验窗环境');
  return globalThis.labContext;
}

function tracing() {
  return current().moduleTrace !== false;
}

export function now() {
  return Math.round(performance.now() * 100) / 100;
}

export function begin(id) {
  const start = now();
  if (!tracing()) return start;
  performance.mark(`lab:${id}:begin`);
  current().record({ type: 'begin', id, at: start });
  return start;
}

export function finish(id, start, metrics = {}) {
  const at = now();
  if (!tracing()) return;
  performance.mark(`lab:${id}:end`);
  performance.measure(`lab:${id}`, `lab:${id}:begin`, `lab:${id}:end`);
  current().record({ type: 'end', id, at, elapsed: Math.max(0, at - start), metrics });
}

export function fail(id, reason) {
  if (tracing()) current().record({ type: 'module-error', id, at: now(), reason });
}

export function waitFor(id) {
  const amount = current().holds[id] ?? 0;
  return new Promise(resolve => setTimeout(resolve, amount));
}

export function configuration() {
  return current().settings;
}

export function note(id, name, value) {
  if (tracing()) current().record({ type: 'note', id, name, at: now(), value });
}

const started = begin('stage');
finish('stage', started, { clock: 'performance.now' });
