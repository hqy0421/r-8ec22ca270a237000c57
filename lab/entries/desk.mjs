import { begin, finish } from '../foundation/stage.mjs';
import { cards, indexSection } from '../editorial/index.mjs';
import { digest, digestMetadata } from '../editorial/digest.mjs';
import { typeset } from '../editorial/sheet.mjs';

const started = begin('desk');

export const paper = typeset(digestMetadata, 'directory', [digest, indexSection('站点目录')], cards);

export async function enableReading(container) {
  const { mountReading } = await import('../editorial/interaction.mjs');
  mountReading(container, cards);
}

finish('desk', started, { sections: paper.sections.length });
