import { begin, finish } from '../foundation/stage.mjs';
import { editionMetadata, ratedStations } from '../foundation/registry.mjs';
import { proofSection } from '../editorial/proof.mjs';
import { digest } from '../editorial/digest.mjs';
import { typeset } from '../editorial/sheet.mjs';

const started = begin('folio');

export const paper = typeset(editionMetadata(), 'folio', [digest, proofSection(ratedStations())]);

finish('folio', started, { sections: paper.sections.length });
