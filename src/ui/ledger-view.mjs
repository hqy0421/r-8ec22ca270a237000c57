import { editionText } from '../publication/decision.mjs';
import { editionIndexCsv, proofReadout, receiptName } from '../publication/material.mjs';
import { issueCounts, issueStatus, registerReceipt, selectIssues } from '../publication/register.mjs';
import { downloadJson, downloadText } from '../storage/library.mjs';
import { button, dataTable, el, list, notice, observations, panel, paragraph, stat, wrappedField } from './elements.mjs';

function proofPanel(item, runs, callbacks) {
  const edition = item.edition;
  const detail = proofReadout(edition);
  const source = runs.find(run => run.id === item.reference);
  const status = issueStatus(item, source);
  const title = edition.edition.title;
  const rows = detail.outline.map(section => [
    section.title, String(section.rows), section.start === null ? '—' : `${section.start}–${section.end}`,
  ]);
  const matches = detail.coverage.map(record => [
    record.title, record.sections.map(section => `${section.section} × ${section.count}`).join('、'),
  ]);
  return panel(title,
    notice(status.label, status.code === 'matched' ? 'good' : 'caution', 'proof-status'),
    observations([
      ['来源', edition.source.setup],
      ['签发时刻', item.issuedAt],
      ['行数', String(detail.rows)],
      ['空栏', detail.emptySections.join('、') || '—'],
    ]),
    dataTable(['分栏', '行数', '正文行号'], rows, { caption: '签发件版面目录' }),
    el('details', {},
      el('summary', {}, '分栏互查'),
      dataTable(['版面条目', '分栏分布'], matches, { caption: '版本条目在栏分布' }),
      detail.notes.length ? list(detail.notes) : null),
    el('div', { class: 'actions' },
      button('保存编辑包副本', () => downloadJson(receiptName(edition, 'json'), edition), { id: 'ledger-json' }),
      button('保存文稿副本', () => downloadText(receiptName(edition, 'txt'), editionText(edition))),
      button('下载分栏目录', () => downloadText(
        receiptName(edition, 'csv'), editionIndexCsv(edition), 'text/csv;charset=utf-8')),
      button(item.protected ? '取消标记' : '标记为保留', () => callbacks.toggle(item.reference)),
      button('移出台账', () => callbacks.remove(item.reference), { disabled: item.protected })),
  );
}

export function ledgerView(register, runs, state, callbacks) {
  const { total, protected: retained, titles } = issueCounts(register);
  const match = el('input', { type: 'search', id: 'ledger-search', value: state.search, placeholder: '查标题或记录号' });
  const only = el('input', { type: 'checkbox', id: 'ledger-retained', checked: state.protectedOnly, class: 'small-input' });
  const result = el('div', { class: 'stack' });

  function render() {
    const choices = selectIssues(register, state.search, state.protectedOnly);
    const rows = choices.map(item => [
      button(item.edition.edition.title, () => {
        state.selected = item.reference;
        render();
      }, { class: 'link', 'aria-pressed': String(state.selected === item.reference) }),
      item.edition.edition.subject,
      item.issuedAt.slice(0, 10),
      item.protected ? '保留' : '普通',
      item.reference.slice(0, 8),
    ]);
    const focused = choices.find(item => item.reference === state.selected) ?? choices[0];
    result.replaceChildren(rows.length ? panel('已签发编辑包',
      dataTable(['刊物', '线路', 'UTC 日期', '台账标记', '记录号'], rows, { id: 'register-table', caption: '签发件台账' }))
      : panel('已签发编辑包', paragraph(register.length ? '没有符合当前条件的签发件。' : '签发第一个编辑包后可在这里复核内容。')),
    focused ? proofPanel(focused, runs, callbacks) : null);
  }

  match.addEventListener('input', () => {
    state.search = match.value;
    render();
  });
  only.addEventListener('change', () => {
    state.protectedOnly = only.checked;
    render();
  });
  render();
  return el('div', { class: 'stack' },
    panel('签发台账',
      el('dl', { class: 'stat-grid' }, stat('签发件', total), stat('已标记', retained), stat('刊物种类', titles)),
      el('div', { class: 'form-grid' }, wrappedField('查签发件', match), wrappedField('只看保留标记', only)),
      el('div', { class: 'actions' }, button('下载台账索引', () =>
        downloadJson('edition-register.json', registerReceipt(register, runs)), { id: 'save-register', disabled: !total }))),
    result);
}
