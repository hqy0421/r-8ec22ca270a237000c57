import { getScenario, setupDescription } from '../catalog/scenarios.mjs';
import { closure, moduleLabel, modules } from '../catalog/modules.mjs';
import { branchCosts, structuralPath } from '../analysis/topology.mjs';
import { formatBytes, launchMetrics, stageRows } from '../analysis/timing.mjs';

export function moduleDisposition(run) {
  if (run?.settings?.telemetry === 'essential') {
    return {
      allowed: false,
      reason: '本次为精简采集，只保留首版必要测量，没有逐模块开始与结束记录。改回详细采集重新试验后，才能签出逐模块处置。',
    };
  }
  return { allowed: true, reason: '' };
}

export function reviewActions(run) {
  const scenario = getScenario(run.settings.scenario);
  const path = structuralPath(scenario.entry, scenario.graph).slice(1);
  const timing = new Map(stageRows(run).map(row => [row.id, row]));
  const actions = path.filter(id => timing.has(id)).map((id, index) => ({
    order: index + 1,
    id, label: moduleLabel(id),
    action: '复查初始化',
    reason: '位于静态最长线路',
    elapsed: timing.get(id).elapsed,
  }));
  const slowest = launchMetrics(run).slowest;
  if (slowest && !actions.some(action => action.id === slowest.id)) {
    actions.push({
      order: actions.length + 1,
      id: slowest.id,
      label: moduleLabel(slowest.id),
      action: '复查初始化',
      reason: '独立模块观测时间较长',
      elapsed: slowest.elapsed,
    });
  }
  return actions;
}

function lineage(run) {
  return { run: run.id, recordedAt: run.createdAt, setup: setupDescription(run.settings) };
}

export function reviewDocument(run) {
  return {
    schema: 'module-init-lab/review',
    source: lineage(run),
    outcome: { status: run.status, elapsed: run.elapsed, issue: run.issue },
    actions: reviewActions(run),
  };
}

export function splitOptions(run) {
  const scenario = getScenario(run.settings.scenario);
  return scenario.graph.filter(item => item.owner === '编辑');
}

export function splitPlan(run, selected, capacity) {
  const scenario = getScenario(run.settings.scenario);
  const target = splitOptions(run).find(item => item.id === selected);
  const bills = branchCosts(scenario.entry, run.resources);
  const total = bills.reduce((sum, bill) => sum + bill.bytes, 0);
  const cap = Number.isFinite(capacity) ? Math.max(0, capacity) : 0;
  const members = target ? closure(target.id) : [];
  const directUses = members.filter(id => id !== target?.id).map(moduleLabel);
  return {
    schema: 'module-init-lab/split',
    source: lineage(run),
    selected: target ? { id: target.id, label: target.label, path: target.path } : null,
    move: target ? [target.id] : [],
    prerequisites: directUses,
    branches: bills,
    transfer: total,
    capacity: cap,
    eligible: Boolean(target) && total <= cap,
    capacityMessage: `分栏合计 ${formatBytes(total)} / 可用 ${formatBytes(cap)}`,
  };
}

export function warmupPlan(run) {
  const scenario = getScenario(run.settings.scenario);
  const requests = scenario.root.dependencies.filter(id => id !== 'stage').map(id => {
    const module = modules.get(id);
    const evidence = run.resources.find(resource => resource.id === id);
    return {
      id, title: module.label, path: module.path,
      priority: id === scenario.root.dependencies[0] ? 'high' : 'auto',
      observed: evidence ? { initiator: evidence.initiator, start: evidence.start, transfer: evidence.transfer } : null,
    };
  });
  return {
    schema: 'module-init-lab/warmup',
    source: lineage(run),
    verification: 'proposal',
    root: scenario.root.path,
    requests,
  };
}

export function retestSheet(left, right) {
  return {
    schema: 'module-init-lab/retest',
    review: [left, right].map(run => ({
      source: lineage(run),
      status: run.status,
      elapsed: run.elapsed,
    })),
  };
}
