import { getScenario, settingsFor } from '../catalog/scenarios.mjs';
import { acceptTrace, normalizeResources, relative } from './trace.mjs';

function newFrame(run) {
  const frame = document.createElement('iframe');
  const url = new URL('/lab/frame.html', location.href);
  url.searchParams.set('run', run.id);
  frame.src = url.href;
  frame.title = '出版组件现场预览';
  frame.dataset.run = run.id;
  return frame;
}

function runRecord(input) {
  const settings = settingsFor(input);
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    settings,
    scenarioLabel: getScenario(settings.scenario).label,
    status: 'loading',
    elapsed: null,
    frameAt: null,
    interactionAt: null,
    importStart: null,
    timeOrigin: null,
    paper: null,
    trace: [],
    resources: [],
    issue: '',
  };
}

function snapshot(run) {
  return structuredClone(run);
}

export class ExperimentRunner {
  #current = null;
  #mount;
  #listener;
  #subscribe;
  #timer = null;

  constructor(mount, subscribe) {
    this.#mount = mount;
    this.#subscribe = subscribe;
    this.#listener = event => this.#receive(event);
    window.addEventListener('message', this.#listener);
  }

  get active() {
    return this.#current?.run.status === 'loading';
  }

  run(input) {
    if (this.active) throw new Error('当前试验仍在启动');
    const run = runRecord(input);
    const frame = newFrame(run);
    this.#current = { frame, run };
    this.#mount.replaceChildren(frame);
    this.#deadline(run);
    this.#emit('running', run);
    return run.id;
  }

  #deadline(run) {
    this.#clearTimer();
    this.#timer = setTimeout(() => {
      if (this.#current?.run !== run || run.status !== 'loading') return;
      run.status = 'timeout';
      run.elapsed = run.settings.deadline;
      run.issue = '达到试验等待上限';
      this.#emit('settled', run);
    }, run.settings.deadline);
  }

  #clearTimer() {
    clearTimeout(this.#timer);
    this.#timer = null;
  }

  #emit(kind, run) {
    this.#subscribe(kind, snapshot(run));
  }

  #receive(event) {
    const current = this.#current;
    const data = event.data;
    if (!current || event.origin !== location.origin || event.source !== current.frame.contentWindow) return;
    if (data?.channel !== 'module-init-lab' || data.runId !== current.run.id) return;
    const { run, frame } = current;
    if (data.kind === 'connected') {
      frame.contentWindow.postMessage({
        channel: 'module-init-lab', kind: 'start', runId: run.id, settings: run.settings,
      }, location.origin);
      return;
    }
    if (run.status === 'timeout') return;
    if (data.kind === 'started') {
      run.importStart = data.importStart;
      run.timeOrigin = data.timeOrigin;
    }
    if (data.kind === 'trace') this.#trace(run, data.event);
    if (data.kind === 'ready' || data.kind === 'failed') this.#finish(run, data);
    if (run.status === 'ready' && data.kind === 'frame') {
      run.frameAt = relative(data.at, run.importStart);
      this.#emit('update', run);
    }
    if (run.status === 'ready' && data.kind === 'interaction') {
      run.interactionAt = relative(data.at, run.importStart);
      run.resources = normalizeResources(data.resources);
      this.#emit('update', run);
    }
  }

  #trace(run, candidate) {
    const trace = acceptTrace(candidate);
    if (!trace || run.trace.length >= 1500) return;
    run.trace.push(trace);
    if (run.status === 'ready') this.#emit('update', run);
  }

  #finish(run, data) {
    if (run.status !== 'loading') return;
    this.#clearTimer();
    run.status = data.kind === 'ready' ? 'ready' : 'failed';
    run.elapsed = relative(data.at, run.importStart);
    run.paper = data.paper ?? null;
    run.issue = String(data.reason ?? '');
    run.resources = normalizeResources(data.resources);
    this.#emit('settled', run);
  }

  dispose() {
    this.#clearTimer();
    window.removeEventListener('message', this.#listener);
    this.#mount.replaceChildren();
    this.#current = null;
  }
}
