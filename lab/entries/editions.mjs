import { begin, finish } from '../foundation/stage.mjs';
import { indexSection as compactIndex } from '../editorial/index.mjs?layout=compact';
import { indexSection as detailedIndex } from '../editorial/index.mjs?layout=detailed';
import { digest, digestMetadata } from '../editorial/digest.mjs';
import { typeset } from '../editorial/sheet.mjs';

const started = begin('editions');

export const paper = typeset(digestMetadata, 'editions', [
  digest,
  compactIndex('便携版站点'),
  detailedIndex('详览版站点'),
]);

finish('editions', started, { sections: paper.sections.length });
