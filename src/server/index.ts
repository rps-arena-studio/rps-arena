// Point d'entrée du code serveur : regroupé en un seul fichier JavaScript
// (`npm run build:server` → supabase/functions/match/core.js) pour la fonction Supabase.
export * from './match';
export * from './rating';
export { RANKED, rankOf } from '../engine/ranks';
export { TIMING } from '../engine/types';
