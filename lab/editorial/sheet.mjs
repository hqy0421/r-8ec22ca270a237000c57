import { begin, finish } from '../foundation/stage.mjs';
import { intoColumns } from '../foundation/layout.mjs';

import { editionFooter } from './footnotes.mjs';

const start = begin('sheet');
const supportedTypes = new Set(['feature', 'folio', 'supplement', 'directory', 'editions']);

export function typeset(metadata, kind, sections, readingCards = []) {
  if (!supportedTypes.has(kind)) throw new Error('未知出版类型');
  const ids = new Set();
  const prepared = [];
  for (const section of sections) {
    if (!section.id || ids.has(section.id) || !Array.isArray(section.rows)) throw new Error('版面段落无效');
    ids.add(section.id);
    prepared.push({
      id: section.id,
      title: section.title,
      description: section.description,
      columns: intoColumns(section.rows, section.rows.length > 3 ? 2 : 1),
      rowCount: section.rows.length,
    });
  }
  const paper = {
    kind,
    title: metadata.title,
    subtitle: metadata.subtitle,
    period: metadata.period,
    readingCount: metadata.readingCount,
    stationCount: metadata.stationCount,
    sections: prepared,
    readingCards,
    colophon: editionFooter(metadata, prepared),
  };
  return { ...paper, caption: pageCaption(paper) };
}

export function pageCaption(paper) {
  return `${paper.period} · ${paper.stationCount} 个站点 · ${paper.readingCount} 条记录`;
}

finish('sheet', start, { layouts: supportedTypes.size });
