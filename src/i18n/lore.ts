// Petites phrases d'ambiance des cartes (lore) : Sombrebourg, la ville où, chaque nuit sous la
// Lune Violette, les champions règlent leurs comptes à Pierre-Feuille-Ciseaux dans l'Arène des Serments.
import { getLang } from './index';

const LORE: Record<'fr' | 'en', Record<string, string>> = {
  fr: {
    golem: 'Pierre qui roule n\'amasse pas mousse. Lui, si.',
    dryade: 'Elle arrose ses amis. Même ceux qui n\'ont rien demandé.',
    faucheur: 'Coupe offerte. Pas forcément voulue.',
    sentinelle: 'N\'a jamais quitté son poste. Ni son quignon de pain.',
    eclair: 'Le ciel a choisi son camp.',
    bouclier: 'Testé sur mille tomates. Aucune n\'a survécu.',
    feinte: 'Ce n\'était pas lui. Ça n\'a jamais été lui.',
    embuscade: 'La peau de banane est une arme noble.',
    charge: 'Les portes, c\'est pour les faibles.',
    carapace: 'Sous la roche, une autre roche.',
    dague: 'Petite lame, gros ego.',
    jumelles: 'Deux fois plus de lames, deux fois plus de disputes.',
    ronces: 'Ça pique. C\'est tout le principe.',
    bosquet: 'Une forêt de poche, arrosage non inclus.',
  },
  en: {
    golem: 'A rolling stone gathers no moss. This one does.',
    dryade: 'She waters her friends. Even the ones who didn\'t ask.',
    faucheur: 'Free haircut. Not necessarily wanted.',
    sentinelle: 'Never left his post. Nor his bread crust.',
    eclair: 'The sky has picked a side.',
    bouclier: 'Tested on a thousand tomatoes. None survived.',
    feinte: 'It wasn\'t him. It was never him.',
    embuscade: 'The banana peel is a noble weapon.',
    charge: 'Doors are for the weak.',
    carapace: 'Under the rock, another rock.',
    dague: 'Small blade, big ego.',
    jumelles: 'Twice the blades, twice the arguments.',
    ronces: 'It stings. That\'s the whole point.',
    bosquet: 'A pocket forest, watering not included.',
  },
};

export const cardLore = (id: string) => LORE[getLang()]?.[id] ?? '';
