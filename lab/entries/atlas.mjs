import { begin, finish } from '../foundation/stage.mjs';
import { digest, digestMetadata } from '../editorial/digest.mjs';
import { trend } from '../editorial/chart.mjs';
import { typeset } from '../editorial/sheet.mjs';

const started = begin('atlas');

export const paper = typeset(digestMetadata, 'feature', [digest, trend]);

finish('atlas', started, { sections: paper.sections.length });
