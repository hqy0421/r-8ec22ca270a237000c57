import { ExperimentRunner } from '../experiment/runner.mjs';
import { ExperimentSession } from '../experiment/session.mjs';
import { readLibrary, saveLibrary } from '../storage/library.mjs';
import { createTabs, el, notice } from './elements.mjs';
import { launchForm, previewPanel, renderSummary, runHistory } from './workbench.mjs';
import { inspectView } from './inspect.mjs';
import { comparisonView } from './comparison-view.mjs';
import { handoffView } from './handoff-view.mjs';

import { readRegister, writeRegister } from '../storage/editions.mjs';
import { registerIssue, removeIssue, toggledIssue } from '../publication/register.mjs';
import { analyticsView } from './analytics-view.mjs';
import { ledgerView } from './ledger-view.mjs';
import { observationView } from './observation-view.mjs';

const local = readLibrary();
const registerResult = readRegister();
let register = registerResult.register;
const session = new ExperimentSession(local.data);
const state = {
  tab: 'run',
  latest: null,
  comparison: {},
  analytics: {},
  observation: {},
  ledger: { search: '', protectedOnly: false },
  handoff: { split: {}, capacity: 14000 },
};
const tabs = [
  ['run', '试验'],
  ['inspect', '依赖与时序'],
  ['compare', '启动对比'],
  ['analytics', '会话概览'],
  ['observation', '证据覆盖'],
  ['handoff', '交接'],
  ['ledger', '签发台账'],
];
const overview = el('div', { class: 'summary', id: 'summary', 'aria-live': 'polite' });
const region = el('article', { id: 'workspace', class: 'workspace' });
const preview = previewPanel();
const messageArea = notice(local.issue || registerResult.issue, 'info', 'message');

function message(text) {
  messageArea.textContent = text;
}

const nav = createTabs(tabs, state.tab, id => {
  state.tab = id;
  renderWorkspace();
});
const content = el('div', { class: 'work-grid' }, region, preview);
const root = document.getElementById('app');
root.append(
  el('header', { class: 'masthead' },
    el('div', { class: 'masthead-core' },
      el('h1', {}, 'ModuleInitLab'),
      el('p', {}, '出版初始化实验台')),
    nav),
  messageArea,
  overview,
  content,
);

function persist() {
  const issue = saveLibrary(session);
  if (issue) message(issue);
}

function choose(id) {
  session.select(id);
  persist();
  render();
}

function remove(id) {
  if (session.remove(id)) {
    persist();
    render();
  }
}

function configure(input, updateForm) {
  session.configure(input);
  persist();
  renderOverview();
  if (updateForm) renderWorkspace();
}

function launch(input) {
  try {
    const config = session.configure(input);
    runner.run(config);
    message('');
  } catch (error) {
    message(error instanceof Error ? error.message : '试验无法启动');
  }
}

function repeat() {
  const recent = session.runs.find(run => run.id === state.latest) ?? session.selected;
  if (recent) launch(recent.settings);
}

function importRun(run) {
  session.import(run);
  persist();
  render();
}

function renderOverview() {
  overview.replaceChildren(renderSummary(session.selected, session.settings.publicationLimit, runner.active));
}

function persistRegister(next) {
  register = next;
  const issue = writeRegister(register);
  if (issue) message(issue);
}

function rememberEdition(edition) {
  const result = registerIssue(register, edition);
  persistRegister(result.register);
  state.ledger.selected = result.record.reference;
  if (result.preserved) message('已从台账取出该次试验的首份签发件');
  return result.record.edition;
}

function updateRegister(transform, id) {
  persistRegister(transform(register, id));
  renderWorkspace();
}

function renderWorkspace() {
  const selected = session.selected;
  if (state.tab === 'run') {
    region.replaceChildren(
      launchForm(session.settings, runner.active, {
        configure, launch, repeat, canRepeat: Boolean(selected),
      }),
      runHistory(session.runs, selected?.id, choose, remove),
    );
  }
  if (state.tab === 'inspect') region.replaceChildren(inspectView(selected, session.settings.scenario));
  if (state.tab === 'compare') region.replaceChildren(comparisonView(session.runs, selected?.id, state.comparison));
  if (state.tab === 'observation') region.replaceChildren(observationView(selected, state.observation));
  if (state.tab === 'analytics') region.replaceChildren(analyticsView(session.runs, selected, state.analytics));
  if (state.tab === 'handoff') region.replaceChildren(handoffView(
    selected, session.settings.publicationLimit, state.handoff, { importRun, message, rememberEdition },
  ));
  if (state.tab === 'ledger') region.replaceChildren(ledgerView(register, session.runs, state.ledger, {
    toggle: id => updateRegister(toggledIssue, id), remove: id => updateRegister(removeIssue, id),
  }));
}

function render() {
  renderOverview();
  renderWorkspace();
}

const runner = new ExperimentRunner(document.getElementById('frame-mount'), (kind, run) => {
  session.receive(kind, run);
  if (kind === 'running') state.latest = run.id;
  persist();
  if (kind === 'update') {
    renderOverview();
    return;
  }
  render();
});
window.addEventListener('pagehide', event => {
  if (!event.persisted) runner.dispose();
});
render();
