import { describe, expect, it } from 'vitest';
import { cleanName, emptyStats, favoriteHero, pctOf, recordGame, type GameRecord } from '../src/ui/profile';

const game = (o: Partial<GameRecord> = {}): GameRecord => ({
  outcome: 'win', hero: 'colosse', diff: 'normal', seconds: 120,
  syms: { R: 3, P: 1, S: 1 }, duels: { won: 3, lost: 1, tied: 1 }, dealt: 20, ...o,
});

describe('profil', () => {
  it('compte victoires, défaites, symboles et duels', () => {
    let s = recordGame(emptyStats(), game());
    s = recordGame(s, game({ outcome: 'loss', hero: 'druide', forfeit: true }));
    expect([s.games, s.wins, s.losses, s.forfeits]).toEqual([2, 1, 1, 1]);
    expect(s.syms).toEqual({ R: 6, P: 2, S: 2 });
    expect(s.duels.won).toBe(6);
    expect(s.dealt).toBe(40);
    expect(s.heroes.colosse).toEqual({ games: 1, wins: 1 });
    expect(s.vsBot).toEqual({ normal: 1 });
  });

  it('suit la série en cours et la meilleure série', () => {
    let s = emptyStats();
    for (const o of ['win', 'win', 'win', 'loss', 'loss', 'win'] as const) s = recordGame(s, game({ outcome: o }));
    expect(s.bestStreak).toBe(3);
    expect(s.streak).toBe(1);
    s = recordGame(s, game({ outcome: 'draw' }));
    expect(s.streak).toBe(0);
  });

  it('garde la victoire la plus rapide, pas les défaites rapides', () => {
    let s = recordGame(emptyStats(), game({ seconds: 150 }));
    s = recordGame(s, game({ seconds: 90 }));
    s = recordGame(s, game({ seconds: 30, outcome: 'loss' }));
    expect(s.fastestWin).toBe(90);
  });

  it('héros favori, pourcentages et pseudo', () => {
    let s = recordGame(emptyStats(), game({ hero: 'assassin' }));
    s = recordGame(s, game({ hero: 'assassin' }));
    s = recordGame(s, game({ hero: 'druide' }));
    expect(favoriteHero(s)).toBe('assassin');
    expect(favoriteHero(emptyStats())).toBeNull();
    expect(pctOf(1, 3)).toBe(33);
    expect(pctOf(0, 0)).toBe(0);
    expect(cleanName('   Le   Roi des   Ciseaux du Nord  ')).toBe('Le Roi des Cisea');
  });
});
