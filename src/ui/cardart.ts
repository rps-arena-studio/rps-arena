// Illustrations « full art » des cartes : pixel art 128x192 fourni par l'équipe (une image par carte),
// embarqué dans le code (aucun asset externe), affiché en grand et net (image-rendering: pixelated).
const files = import.meta.glob<string>('../assets/cards/*.png', { eager: true, query: '?inline', import: 'default' });

export const CARD_ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, src]) => [path.slice(path.lastIndexOf('/') + 1, -4), src]));

/** L'illustration d'une carte, en balise image (chaîne vide si la carte n'en a pas). */
export const cardArt = (id: string) => (CARD_ART[id] ? `<img class="cart" src="${CARD_ART[id]}" alt="" draggable="false">` : '');
