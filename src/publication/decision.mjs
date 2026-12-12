import { getScenario, setupDescription } from '../catalog/scenarios.mjs';
import { candidateOrder } from '../analysis/comparison.mjs';
import { formatMillis, launchMetrics } from '../analysis/timing.mjs';

import { footerLines } from '../../lab/editorial/footnotes.mjs';

export function publicationDecision(run, publicationLimit) {
  if (!run) return { allowed: false, code: 'unselected', label: '选择一条试验记录' };
  const limit = publicationLimit ?? run.settings.publicationLimit;
  if (run.status !== 'ready' || !run.paper) {
    return { allowed: false, code: run.status, label: run.issue || '出版内容尚未生成', limit };
  }
  if (!Number.isFinite(run.elapsed) || run.elapsed > limit) {
    return {
      allowed: false,
      code: 'budget',
      label: `组件启动 ${formatMillis(run.elapsed)}，超过刊发预算 ${limit} ms`,
      limit,
    };
  }
  return {
    allowed: true,
    code: 'component-ready',
    label: `组件已就绪，${formatMillis(run.elapsed)} / ${limit} ms`,
    limit,
  };
}

export function makeEdition(run, publicationLimit) {
  const verdict = publicationDecision(run, publicationLimit);
  if (!verdict.allowed) throw new Error(verdict.label);
  const { paper } = run;
  const scenario = getScenario(run.settings.scenario);
  return {
    schema: 'module-init-lab/edition',
    version: 1,
    edition: {
      title: paper.title,
      kind: paper.kind,
      period: paper.period,
      subject: scenario.label,
      stationCount: paper.stationCount,
      readingCount: paper.readingCount,
    },
    source: {
      run: run.id,
      start: run.createdAt,
      setup: setupDescription(run.settings),
      telemetry: run.settings.telemetry === 'essential' ? 'essential' : 'detailed',
    },
    budget: { elapsed: run.elapsed, limit: verdict.limit, decision: verdict.code },
    sections: paper.sections.map(section => ({
      id: section.id,
      title: section.title,
      description: section.description,
      rows: section.columns.flat().map(row => ({
        title: row.title,
        detail: row.detail ?? '',
        value: row.value ?? '',
        ...(row.points ? { points: row.points } : {}),
      })),
    })),
    colophon: paper.colophon ?? null,
    notes: paper.subtitle ? [paper.subtitle] : [],
  };
}

export function editionText(edition) {
  const summary = edition.edition;
  const text = [
    summary.title,
    `${summary.subject} · ${summary.period}`,
    `${summary.stationCount} 个站点 / ${summary.readingCount} 条记录`,
    ...edition.notes,
    '',
  ];
  for (const section of edition.sections) {
    text.push(section.title, section.description);
    for (const row of section.rows) text.push([row.title, row.detail, row.value].filter(Boolean).join(' · '));
    text.push('');
  }
  const appendix = footerLines(edition.colophon);
  if (appendix.length) text.push('刊物附记', ...appendix, '');
  text.push(`组件启动：${formatMillis(edition.budget.elapsed)}；预算：${edition.budget.limit} ms`);
  return `${text.join('\n').trimEnd()}\n`;
}

export function releaseCandidate(runs) {
  return candidateOrder(runs)[0] ?? null;
}

export function publicationMetrics(run) {
  const metrics = launchMetrics(run);
  const essential = run.settings?.telemetry === 'essential';
  return [
    { label: '首版组件', value: formatMillis(run.elapsed) },
    { label: '结束模块', value: essential ? '未逐模块记录' : `${metrics.complete} / ${metrics.observed}` },
    { label: '版面分栏', value: run.paper?.sections.length ?? 0 },
    { label: '观测记录', value: run.paper?.readingCount ?? 0 },
  ];
}
