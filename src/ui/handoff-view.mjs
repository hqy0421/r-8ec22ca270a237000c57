import { formatBytes, formatMillis } from '../analysis/timing.mjs';
import { editionText, makeEdition, publicationDecision } from '../publication/decision.mjs';
import { reviewActions, reviewDocument, splitOptions, splitPlan, warmupPlan } from '../publication/plans.mjs';
import { archiveDocument, archiveImport } from '../storage/archive.mjs';
import { downloadJson, downloadText } from '../storage/library.mjs';
import { button, dataTable, el, notice, observations, options, panel, paragraph, wrappedField } from './elements.mjs';

function filename(run, category, ext = 'json') {
  return `${run.settings.scenario}-${category}-${run.id.slice(0, 6)}.${ext}`;
}

function editionPanel(run, budget, callbacks) {
  const gate = publicationDecision(run, budget);
  const heading = gate.allowed ? '刊发预算满足' : '刊发暂缓';
  return panel('编辑包',
    notice(`${heading} · ${gate.label}`, gate.allowed ? 'good' : 'caution', 'publish-result'),
    run.paper ? observations([
      ['标题', run.paper.title],
      ['时段', run.paper.period],
      ['实际分栏', run.paper.sections.map(section => section.title).join('、')],
      ['观测规模', `${run.paper.stationCount} 站 / ${run.paper.readingCount} 条`],
    ]) : null,
    el('div', { class: 'actions' },
      button('签发编辑包', () => {
        try {
          const edition = callbacks.rememberEdition(makeEdition(run, budget));
          downloadJson(filename(run, 'edition'), edition);
        } catch (error) {
          callbacks.message(error.message);
        }
      },
        { id: 'publish', class: 'primary', disabled: !gate.allowed }),
      button('下载可读文稿', () => downloadText(filename(run, 'paper', 'txt'), editionText(makeEdition(run, budget))),
        { id: 'save-paper', disabled: !gate.allowed }),
    ),
  );
}

function reviewPanel(run) {
  const actions = reviewActions(run);
  const rows = actions.map(item => [
    String(item.order), item.label, item.action, item.reason, formatMillis(item.elapsed),
  ]);
  return panel('初始化复查',
    actions.length ? dataTable(['次序', '模块', '处置', '理由', '观测'], rows, { id: 'review-table', caption: '初始化复查清单' })
      : paragraph('没有可列入复查清单的模块。'),
    el('div', { class: 'actions' },
      button('下载复查清单', () => downloadJson(filename(run, 'review'), reviewDocument(run)), { id: 'save-review' })),
  );
}

function splitPanel(run, scratch) {
  const candidates = splitOptions(run);
  if (!candidates.length) return panel('拆分交接', paragraph('线路没有编辑模块可供试排。'));
  const chosen = scratch.split[run.settings.scenario] ?? candidates[0].id;
  const target = el('select', { id: 'split-target' }, options(candidates, chosen));
  const cap = el('input', {
    id: 'split-capacity', type: 'number', min: 0, max: 1000000, step: 1, value: scratch.capacity,
  });
  const summary = el('div', { id: 'split-summary' });

  function refresh() {
    scratch.split[run.settings.scenario] = target.value;
    scratch.capacity = cap.valueAsNumber;
    const plan = splitPlan(run, target.value, cap.valueAsNumber);
    summary.replaceChildren(
      notice(`${plan.eligible ? '可列入拆分' : '暂缓拆分'} · ${plan.capacityMessage}`,
        plan.eligible ? 'good' : 'caution', 'split-status'),
      observations([
        ['移动模块', plan.selected?.label || '—'],
        ['依赖模块', plan.prerequisites.join('、') || '—'],
      ]),
      el('div', { class: 'actions' }, button('下载拆分交接单',
        () => downloadJson(filename(run, 'split'), plan), { id: 'save-split', disabled: !plan.eligible })),
    );
  }
  for (const control of [target, cap]) control.addEventListener('change', refresh);
  refresh();
  return panel('拆分交接',
    el('div', { class: 'form-grid' }, wrappedField('拟移动模块', target), wrappedField('分栏传输上限（字节）', cap)),
    summary);
}

function preloadPanel(run) {
  const output = el('div', { id: 'warmup-output' });
  return panel('预热试排',
    paragraph('按当前启动线路列出建议提前请求的模块。'),
    el('div', { class: 'actions' }, button('生成预热试排单', () => {
      const plan = warmupPlan(run);
      const rows = plan.requests.map(item => [
        item.title, item.path, item.priority, item.observed ? formatBytes(item.observed.transfer) : '—',
      ]);
      output.replaceChildren(notice('待验证的预热建议', 'info', 'warmup-status'),
        dataTable(['候选模块', '请求路径', '建议优先级', '原试验传输'], rows, { id: 'warmup-table', caption: '预热试排单' }),
        el('div', { class: 'actions' }, button('下载预热交接单',
          () => downloadJson(filename(run, 'warmup'), plan), { id: 'save-warmup' })));
    }, { id: 'make-warmup' })),
    output,
  );
}

function archivePanel(run, callbacks) {
  const picker = el('input', { id: 'import-record', type: 'file', accept: '.json,application/json' });
  const readout = notice('', 'info', 'import-message');
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    if (!file) return;
    try {
      if (file.size > 4_000_000) throw new Error('交接文件过大');
      const record = archiveImport(await file.text());
      callbacks.importRun(record);
      callbacks.message(`已导入 ${record.scenarioLabel} 的启动记录`);
    } catch (error) {
      readout.textContent = error instanceof Error ? error.message : '读取启动记录失败';
    }
  });
  return panel('归档与交接',
    el('div', { class: 'actions' }, button('下载启动记录', () =>
      downloadJson(filename(run, 'record'), archiveDocument(run)),
      { id: 'save-record', disabled: !run || run.status === 'loading' })),
    wrappedField('导入启动记录', picker),
    readout,
  );
}

export function handoffView(run, budget, scratch, callbacks) {
  const archive = archivePanel(run, callbacks);
  if (!run || run.status === 'loading') return el('div', { class: 'stack' }, archive);
  return el('div', { class: 'stack' },
    editionPanel(run, budget, callbacks), reviewPanel(run), splitPanel(run, scratch), preloadPanel(run), archive);
}
