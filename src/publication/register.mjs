const MAX = 18;

export function editionReference(edition) {
  return edition?.source?.run ?? '';
}

export function registerIssue(register, edition, now = new Date()) {
  const reference = editionReference(edition);
  if (!reference || edition?.schema !== 'module-init-lab/edition') throw new Error('缺少可登记的编辑包');
  const previous = register.find(item => item.reference === reference);
  if (previous) return { preserved: true, record: previous, register };
  let retained = register;
  if (register.length >= MAX) {
    const removable = register.findLastIndex(item => !item.protected);
    if (removable === -1) throw new Error('签发台账已满，请先取消一件的保留标记');
    retained = register.filter((_, index) => index !== removable);
  }
  const record = {
    reference,
    issuedAt: now.toISOString(),
    protected: false,
    edition,
  };
  return { preserved: false, record, register: [record, ...retained] };
}

export function toggledIssue(register, reference) {
  return register.map(item => item.reference === reference ? { ...item, protected: !item.protected } : item);
}

export function removeIssue(register, reference) {
  const issue = register.find(item => item.reference === reference);
  if (!issue || issue.protected) return register;
  return register.filter(item => item.reference !== reference);
}

export function issueCounts(register) {
  return {
    total: register.length,
    protected: register.filter(item => item.protected).length,
    titles: new Set(register.map(item => item.edition.edition.title)).size,
  };
}

export function issueStatus(item, run) {
  const stored = item.edition;
  if (!run) return { label: '源记录不在本机会话', code: 'outside' };
  if (stored.budget.elapsed !== run.elapsed) return { label: '当前源记录的组件时间不同', code: 'changed' };
  if (stored.sections.map(section => section.id).join('|') !== run.paper?.sections.map(section => section.id).join('|')) {
    return { label: '当前源记录的分栏不同', code: 'changed' };
  }
  if (stored.edition.readingCount !== run.paper?.readingCount) {
    return { label: '当前源记录的观测数不同', code: 'changed' };
  }
  return { label: '可在本机会话复核', code: 'matched' };
}

export function selectIssues(register, search, protectedOnly) {
  const needle = search.trim().toLocaleLowerCase();
  return register.filter(item => {
    if (protectedOnly && !item.protected) return false;
    const common = item.edition.edition;
    const searchable = [common.title, common.period, common.subject, item.reference].join(' ').toLocaleLowerCase();
    return !needle || searchable.includes(needle);
  });
}

export function registerReceipt(register, runs, now = new Date()) {
  const byId = new Map(runs.map(run => [run.id, run]));
  return {
    schema: 'module-init-lab/register',
    timestamp: now.toISOString(),
    counts: issueCounts(register),
    editions: register.map(item => ({
      reference: item.reference,
      issuedAt: item.issuedAt,
      protected: item.protected,
      title: item.edition.edition.title,
      period: item.edition.edition.period,
      grade: issueStatus(item, byId.get(item.reference)).code,
      rows: item.edition.sections.reduce((total, section) => total + section.rows.length, 0),
    })),
  };
}
