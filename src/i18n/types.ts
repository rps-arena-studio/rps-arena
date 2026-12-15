import type { HeroId } from '../engine/types';
import type { UiKey } from './fr';

export type CardTexts = Record<string, { name: string; text: string }>;
export type HeroTexts = Record<HeroId, { name: string; short: string; passive: string; ultName: string; ultText: string }>;

/** Tout ce qu'une langue doit fournir. Une clé oubliée = erreur de typecheck. */
export interface Dict {
  ui: Record<UiKey, string>;
  cards: CardTexts;
  heroes: HeroTexts;
  keywords: Record<string, string>;
}
