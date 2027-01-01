import { it } from 'vitest';
import { heroReport } from '../scripts/simulate';

// Pas une assertion : imprime les chiffres d'équilibrage entre héros (précision : environ ± 3 points).
// `npm test -- balance`
it('rapport d\'équilibrage', () => {
  for (const l of heroReport(1000)) console.log(l);
}, 240000);
