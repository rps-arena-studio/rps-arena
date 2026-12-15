// ⚠️ TEMPORAIRE — bouton de test « +1000 billets » dans la boutique, pour essayer les paquets sans jouer.
// Pas pensé pour l'ergonomie finale. Pour le retirer : passer DEV_CASH à false (le bouton disparaît),
// ou supprimer ce fichier et les lignes marquées « DEV_CASH » dans src/main.ts et src/style.css.
// Sans risque : les billets ne sont stockés que dans le navigateur du joueur (rien côté serveur).

export const DEV_CASH = true;
export const DEV_CASH_AMOUNT = 1000;

/** Le bouton (chaîne vide si désactivé). */
export const devCashButton = () => DEV_CASH
  ? `<button class="dev-cash" id="devCash" title="Bouton de test, sera retiré"><span>TEST</span><b>+${DEV_CASH_AMOUNT}</b></button>`
  : '';
