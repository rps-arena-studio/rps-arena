// Lance l'entraînement du bot et enregistre ses poids : `npx vite-node scripts/train-bot.mjs [parties] [tours]`.
import { writeFileSync } from 'node:fs';
import { train } from './train-bot.ts';

const [games = '1500', turns = '4'] = process.argv.slice(2);
const weights = train(Number(games), Number(turns));
writeFileSync('src/engine/ai-weights.ts',
  '// Fichier généré par `npx vite-node scripts/train-bot.mjs` : ne pas modifier à la main.\n'
  + `export const WEIGHTS: readonly number[] = [\n  ${weights.map(x => x.toFixed(3)).join(', ')},\n];\n`);
