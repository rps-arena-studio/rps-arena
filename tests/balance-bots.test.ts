import { expect, it } from 'vitest';
import { levelScore } from '../scripts/simulate';

// Les trois niveaux de bot doivent rester nettement séparés.
it.each([
  ['normal', 'facile', 0.55],
  ['difficile', 'facile', 0.65],
  ['difficile', 'normal', 0.5],
  ['facile', 'aleatoire', 0.5],
] as const)('%s bat %s', (a, b, min) => {
  const { score, line } = levelScore(a, b, 500);
  console.log(line);
  expect(score).toBeGreaterThan(min);
}, 120000);
