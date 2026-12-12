import { setupDescription } from '../catalog/scenarios.mjs';
import { statuses } from '../experiment/session.mjs';
import { formatMillis, launchMetrics } from './timing.mjs';

function recordedNumber(run) {
  return Number.isFinite(run?.elapsed) ? run.elapsed : null;
}

export function compareRuns(left, right) {
  if (!left || !right || left.id === right.id) return null;
  const leftTime = recordedNumber(left);
  const rightTime = recordedNumber(right);
  return {
    left: { run: left, time: leftTime, setup: setupDescription(left.settings) },
    right: { run: right, time: rightTime, setup: setupDescription(right.settings) },
    delta: leftTime == null || rightTime == null ? null : rightTime - leftTime,
    transferredDelta: launchMetrics(right).transfer - launchMetrics(left).transfer,
    sameScenario: left.settings.scenario === right.settings.scenario,
    comparable: leftTime != null && rightTime != null,
  };
}

export function comparisonText(comparison) {
  if (!comparison?.comparable) return '没有两项可读时间';
  if (comparison.delta === 0) return '两项时间相同';
  const direction = comparison.delta < 0 ? '后项快' : '后项慢';
  return `${direction} ${formatMillis(Math.abs(comparison.delta))}`;
}

export function candidateOrder(runs) {
  return [...runs].filter(run => run.status !== 'loading' && Number.isFinite(run.elapsed))
    .sort((left, right) => left.elapsed - right.elapsed || left.createdAt.localeCompare(right.createdAt));
}

export function comparisonOptions(runs, selected) {
  const usable = candidateOrder(runs);
  const input = usable.map(run => ({
    id: run.id,
    label: `${run.scenarioLabel} · ${statuses[run.status]} · ${formatMillis(run.elapsed)} · ${run.id.slice(0, 6)}`,
  }));
  return {
    input,
    left: input.find(option => option.id === selected)?.id ?? input[0]?.id ?? '',
    right: input.find(option => option.id !== selected)?.id ?? '',
  };
}
