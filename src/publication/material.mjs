import { footerLines } from '../../lab/editorial/footnotes.mjs';

export function editionOutline(edition) {
  let line = 1;
  return edition.sections.map(section => {
    const start = line;
    line += section.rows.length;
    return {
      id: section.id,
      title: section.title,
      rows: section.rows.length,
      start: section.rows.length ? start : null,
      end: section.rows.length ? line - 1 : null,
    };
  });
}

export function sectionDigest(section) {
  const words = new Map();
  for (const row of section.rows) {
    const observed = words.get(row.title) ?? { title: row.title, rows: 0, notes: new Set() };
    observed.rows += 1;
    if (row.detail) observed.notes.add(row.detail);
    words.set(row.title, observed);
  }
  return [...words.values()]
    .sort((left, right) => left.title.localeCompare(right.title, 'zh-CN'))
    .map(item => ({ ...item, notes: [...item.notes] }));
}

export function proofReadout(edition) {
  const outline = editionOutline(edition);
  const emptySections = outline.filter(section => section.rows === 0).map(section => section.title);
  const stationRows = new Map();
  for (const section of edition.sections) {
    for (const item of sectionDigest(section)) {
      const sections = stationRows.get(item.title) ?? [];
      sections.push({ section: section.title, count: item.rows });
      stationRows.set(item.title, sections);
    }
  }
  return {
    outline,
    emptySections,
    rows: outline.reduce((total, section) => total + section.rows, 0),
    coverage: [...stationRows].map(([title, sections]) => ({ title, sections })),
    notes: footerLines(edition.colophon),
  };
}

function csvField(value) {
  const field = String(value ?? '');
  return `"${field.replaceAll('"', '""')}"`;
}

export function editionIndexCsv(edition) {
  const report = proofReadout(edition);
  const rows = [['刊物', '分栏', '行数', '起始行', '末尾行']];
  for (const item of report.outline) {
    rows.push([edition.edition.title, item.title, item.rows, item.start, item.end]);
  }
  return `${rows.map(row => row.map(csvField).join(',')).join('\r\n')}\r\n`;
}

export function receiptName(edition, ext) {
  const prefix = edition.source.run.slice(0, 8).replace(/[^a-z0-9-]/gi, '') || 'observations';
  return `edition-${prefix}.${ext}`;
}
