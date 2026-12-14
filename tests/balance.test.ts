import { it } from 'vitest';
import { report } from '../scripts/simulate';

// Pas une assertion : imprime les chiffres d'équilibrage. `npm test -- balance`
it('rapport d\'équilibrage', () => {
  for (const l of report(1500)) console.log(l);
}, 120000);
