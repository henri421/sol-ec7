// Recherche du cercle critique : le cercle de pied d'une fouille verticale en argile est trouve meme
// sous une cote limite profonde ou de longs plateaux (rayons de la grille trop espaces auparavant).
import { describe, expect, it } from 'vitest';
import { rechercherCercleCritique, type CombinaisonStabilite, type DonneesBishop } from '../src/index';

const un = { valeur: 1, source: 'essai' };
const zero = { valeur: 0, source: 'essai' };
const neutre: CombinaisonStabilite = {
  nom: 'neutre',
  mode: 'actions',
  actions: { gG_dst: un, gG_stb: un, gQ_dst: un, gQ_stb: zero },
  sol: { gPhi: un, gC: un, gCu: un },
  gRe: un,
};
/** Fouille verticale de hauteur H en argile cu = 10 kPa, gamma = 20 : N_s = gamma H F / cu. */
const fouille = (H: number, L: number, base: number): DonneesBishop => ({
  profil: [{ x: -L, y: H }, { x: 0, y: H }, { x: 0.001, y: 0 }, { x: L, y: 0 }],
  couches: [{ nom: 'argile', base, gamma: 20, gammaSat: 20, drainage: 'non_draine', cu: 10 }],
  piezo: null,
  gammaW: 9.81,
  bandes: [],
  combinaison: neutre,
  nbTranches: 80,
});
const Ns = (H: number, L: number, base: number): number => (20 * H * rechercherCercleCritique(fouille(H, L, base))!.resultat.F) / 10;

describe('recherche : cercle de pied sous une cote limite profonde', () => {
  it.each([
    [2, 6, -2],
    [2, 30, -30],
    [2, 60, -60],
    [6, 30, -30],
  ])('H = %s m, plateaux de %s m, base à %s m : N_s entre 3,8 et 4,3 (Taylor 3,83)', (H, L, base) => {
    const n = Ns(H, L, base);
    expect(n).toBeGreaterThan(3.8);
    expect(n).toBeLessThan(4.3);
  });
});
