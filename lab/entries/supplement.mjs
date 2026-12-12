import { begin, finish } from '../foundation/stage.mjs';
import { appendix } from '../editorial/appendix.mjs';
import { digest, digestMetadata } from '../editorial/digest.mjs';
import { typeset } from '../editorial/sheet.mjs';

const started = begin('supplement');

export const paper = typeset(digestMetadata, 'supplement', [digest, appendix]);

finish('supplement', started, { sections: paper.sections.length });
