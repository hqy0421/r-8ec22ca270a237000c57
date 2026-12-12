import { getScenario, collections, holdTargets, settingsFor } from '../src/catalog/scenarios.mjs';
import { presentIssue, presentPaper } from './paper-view.mjs';

const paperRoot = document.getElementById('paper');
const expectedSource = window.parent;
const localOrigin = location.origin;
const runId = new URL(location.href).searchParams.get('run');
let accepted = false;

function send(kind, detail = {}) {
  expectedSource.postMessage({ channel: 'module-init-lab', kind, runId, ...detail }, localOrigin);
}

function timing(entry) {
  let url;
  try {
    url = new URL(entry.name);
  } catch {
    return null;
  }
  if (url.origin !== localOrigin || (!url.pathname.startsWith('/lab/') && !url.pathname.startsWith('/samples/'))) {
    return null;
  }
  return {
    path: `${url.pathname}${url.search}`,
    initiator: entry.initiatorType,
    start: entry.startTime,
    request: entry.requestStart,
    response: entry.responseStart,
    end: entry.responseEnd,
    transfer: entry.transferSize,
    encoded: entry.encodedBodySize,
    decoded: entry.decodedBodySize,
    protocol: entry.nextHopProtocol,
  };
}

function resources() {
  return performance.getEntriesByType('resource').map(timing).filter(Boolean);
}

async function start(input) {
  const settings = settingsFor(input);
  const scenario = getScenario(settings.scenario);
  const collection = collections[settings.collection];
  const moduleTrace = settings.telemetry !== 'essential';
  const gather = () => (moduleTrace ? resources() : []);
  const holds = Object.fromEntries(Object.entries(holdTargets).map(([id, target]) => [id, target.normal]));
  holds[settings.adjustment] += settings.extraDelay;
  globalThis.labContext = {
    holds,
    settings: { ...settings, collectionPath: collection.path, collectionTitle: collection.label },
    moduleTrace,
    record(event) {
      send('trace', { event });
    },
  };
  const importStart = performance.now();
  send('started', { importStart, timeOrigin: performance.timeOrigin });
  try {
    const entry = await import(scenario.root.path);
    const readyAt = performance.now();
    presentPaper(paperRoot, entry.paper);
    send('ready', { at: readyAt, paper: entry.paper, resources: gather() });
    requestAnimationFrame(at => send('frame', { at }));
    if (entry.enableReading) {
      await entry.enableReading(paperRoot);
      send('interaction', { at: performance.now(), resources: gather() });
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : '未知启动错误';
    presentIssue(paperRoot, reason);
    send('failed', { at: performance.now(), reason, resources: gather() });
  }
}

window.addEventListener('message', event => {
  if (event.source !== expectedSource || event.origin !== localOrigin || accepted) return;
  if (event.data?.channel !== 'module-init-lab' || event.data.kind !== 'start' || event.data.runId !== runId) return;
  accepted = true;
  start(event.data.settings);
});

send('connected');
