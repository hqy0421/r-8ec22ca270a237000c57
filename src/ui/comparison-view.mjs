import { sameSetup } from '../catalog/scenarios.mjs';
import { compareRuns, comparisonOptions, comparisonText } from '../analysis/comparison.mjs';
import { formatBytes, formatMillis } from '../analysis/timing.mjs';
import { releaseCandidate } from '../publication/decision.mjs';
import { retestSheet } from '../publication/plans.mjs';
import { downloadJson } from '../storage/library.mjs';
import { button, dataTable, el, notice, options, panel, paragraph, wrappedField } from './elements.mjs';

export function comparisonView(runs, selected, scratch) {
  const choices = comparisonOptions(runs, selected);
  if (choices.input.length < 2) return panel('启动对比', paragraph('需要至少两条有启动记录的试验。'));
  const byId = new Map(runs.map(run => [run.id, run]));
  const leftId = byId.has(scratch.left) ? scratch.left : choices.left;
  const rightId = byId.has(scratch.right) ? scratch.right : choices.right;
  const left = el('select', { id: 'compare-left' }, options(choices.input, leftId));
  const right = el('select', { id: 'compare-right' }, options(choices.input, rightId));
  const result = el('div', { id: 'compare-result' });

  function refresh() {
    scratch.left = left.value;
    scratch.right = right.value;
    const picked = compareRuns(byId.get(left.value), byId.get(right.value));
    const candidate = releaseCandidate([byId.get(left.value), byId.get(right.value)].filter(Boolean));
    if (!picked) {
      result.replaceChildren(notice('请选择两条不同的试验。', 'caution'));
      return;
    }
    const table = dataTable(['指标', '前项', '后项'], [
      ['启动设定', picked.left.setup, picked.right.setup],
      ['首版时间', formatMillis(picked.left.time), formatMillis(picked.right.time)],
      ['发表状态', picked.left.run.status, picked.right.run.status],
    ], { id: 'compare-table', caption: '两次启动的比较' });
    result.replaceChildren(
      notice(comparisonText(picked), 'info', 'compare-delta'),
      !picked.sameScenario ? paragraph('选择来自两条不同的线路。') : null,
      sameSetup(picked.left.run.settings, picked.right.run.settings) ? paragraph('两次试验的启动设定相同。') : null,
      paragraph(`后项传输差额 ${formatBytes(picked.transferredDelta)}`, 'compare-transfer'),
      candidate ? paragraph(`推荐候选：${candidate.scenarioLabel} · ${formatMillis(candidate.elapsed)} · ${candidate.status}`, 'compare-candidate') : null,
      table,
      el('div', { class: 'actions' }, button('下载复验单',
        () => downloadJson('startup-retest.json', retestSheet(picked.left.run, picked.right.run)), { id: 'save-retest' })),
    );
  }

  left.addEventListener('change', refresh);
  right.addEventListener('change', refresh);
  refresh();
  return panel('启动对比',
    el('div', { class: 'form-grid' }, wrappedField('前项', left), wrappedField('后项', right)),
    result);
}
