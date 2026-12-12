import { begin, finish, note, waitFor } from '../foundation/stage.mjs';

const start = begin('interaction');
await waitFor('interaction');

export function mountReading(container, cards) {
  const output = container.querySelector('[data-reading-output]');
  const buttons = [...container.querySelectorAll('[data-reading-code]')];
  for (const button of buttons) button.disabled = false;
  output.textContent = '请选择一个站点';
  container.addEventListener('click', event => {
    const button = event.target.closest('[data-reading-code]');
    const card = cards.find(candidate => candidate.id === button?.dataset.readingCode);
    if (!card) return;
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
    output.textContent = `${card.station}：${card.count} 条，最近 ${card.latest}`;
    note('interaction', 'reading', { id: card.id, count: card.count });
  });
  note('interaction', 'mounted', buttons.length);
}

finish('interaction', start, { state: 'ready-to-mount' });
