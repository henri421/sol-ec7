// Tests d'acceptation du paquet sol-ec7, T-B3 (etape 15) : Spencer et Morgenstern-Price sur cercles,
// formulation a equilibre limite generale (Fredlund et Krahn, 1977, Can. Geotech. J. 14).
// Aucune valeur publiee n'est reprise ici : les verifications sont des identites (lambda = 0 donne
// Bishop, f constante donne Spencer, equilibre des forces et des moments, homogeneite) et des
// ecarts relatifs entre methodes. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import {
  analyserCercle,
  facteursGLE,
  rechercherCercleCritique,
  type Bande,
  type CombinaisonStabilite,
  type CoucheTalus,
  type DonneesBishop,
  type Renfort,
  type ZoneMateriau,
} from '../src/index';

const RAD = Math.PI / 180;
const proche = (x: number, attendu: number, rel: number) =>
  expect(Math.abs(x - attendu) / Math.abs(attendu)).toBeLessThanOrEqual(rel);

function neutre(): CombinaisonStabilite {
  const un = { valeur: 1, source: 'essai' };
  const zero = { valeur: 0, source: 'essai' };
  return {
    nom: 'neutre',
    mode: 'actions',
    actions: { gG_dst: un, gG_stb: un, gQ_dst: un, gQ_stb: zero },
    sol: { gPhi: un, gC: un, gCu: un },
    gRe: un,
  };
}

const homogene = (gamma = 18, bandes: Bande[] = [], c = 0): DonneesBishop => ({
  profil: [{ x: -20, y: 10 }, { x: 0, y: 10 }, { x: 15, y: 0 }, { x: 35, y: 0 }],
  couches: [{ nom: 'Sable', base: -40, gamma, gammaSat: gamma + 2, drainage: 'draine', phi: 30 * RAD, c }],
  piezo: null,
  gammaW: 9.81,
  bandes,
  combinaison: neutre(),
});
const cercleH = { xc: 3, yc: 18, R: 19 };

// Meme cas que le cas B du lot talus : limon sur argile, ligne piezometrique.
const bicouche = (bandes: Bande[] = []): DonneesBishop => ({
  profil: [{ x: -25, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 }, { x: 35, y: 0 }],
  couches: [
    { nom: 'Limon', base: 4, gamma: 19, gammaSat: 20, drainage: 'draine', phi: 30 * RAD, c: 5 },
    { nom: 'Argile', base: -40, gamma: 20, gammaSat: 21, drainage: 'non_draine', cu: 60 },
  ],
  piezo: [{ x: -25, y: 7 }, { x: 0, y: 7 }, { x: 10, y: 0 }, { x: 35, y: 0 }],
  gammaW: 9.81,
  bandes,
  combinaison: neutre(),
});
const cercleB = { xc: 2, yc: 16, R: 15 };

// Massif renforce : meme geometrie que le lot sol renforce (parement presque vertical).
const H = 6;
const L = 4.2;
const RETENU: CoucheTalus = { nom: 'Remblai retenu', base: 0, gamma: 18, gammaSat: 18, drainage: 'draine', phi: 30 * RAD, c: 0 };
const FONDATION: CoucheTalus = { nom: 'Fondation', base: -18, gamma: 19, gammaSat: 19, drainage: 'draine', phi: 32 * RAD, c: 0 };
const ZONE: ZoneMateriau = {
  xMin: 0, xMax: L, yMin: 0,
  couche: { nom: 'Remblai renforce', base: 0, gamma: 19, gammaSat: 19, drainage: 'draine', phi: 36 * RAD, c: 0 },
};
function lits(Rt: number): Renfort[] {
  const out: Renfort[] = [];
  for (let k = 0; k < 8; k++) out.push({ y: 0.375 + 0.75 * k, x0: 0, x1: L, Rt, rpo: 60 });
  return out;
}
const mur = (Rt: number | null): DonneesBishop => ({
  profil: [{ x: -12, y: 0.5 }, { x: 0, y: 0.5 }, { x: 0.01, y: H }, { x: L + 18, y: H }],
  couches: [RETENU, FONDATION],
  piezo: null,
  gammaW: 9.81,
  bandes: [{ x0: 0, x1: L + 18, q: 10, nature: 'Q' }],
  combinaison: neutre(),
  nbTranches: 100,
  zones: [ZONE],
  renforts: Rt === null ? [] : lits(Rt),
});
const cercleM = { xc: -3, yc: 8, R: 8.6 };

function ok(d: DonneesBishop, c: { xc: number; yc: number; R: number }) {
  const r = analyserCercle(d, c);
  if (!r.valide) throw new Error(`cercle invalide : ${r.motif}`);
  return r;
}

const cas: [string, DonneesBishop, { xc: number; yc: number; R: number }][] = [
  ['homogene', homogene(), cercleH],
  ['bicouche avec nappe', bicouche(), cercleB],
  ['avec bande', homogene(18, [{ x0: -10, x1: -2, q: 30, nature: 'G' }, { x0: -2, x1: 4, q: 20, nature: 'Q' }], 4), cercleH],
];

describe('T-B3 : Bishop par defaut, chemin inchange', () => {
  it('methode absente et methode bishop : resultats strictement identiques', () => {
    for (const [, d, c] of cas) {
      const a = ok(d, c);
      const b = ok({ ...d, methode: 'bishop' }, c);
      expect(b.F).toBe(a.F);
      expect(b.momentMoteur).toBe(a.momentMoteur);
      expect(b.tranches).toEqual(a.tranches);
      expect(a.methode).toBe('bishop');
      expect(a.lambda).toBeNull();
      expect(a.Fm).toBeNull();
      expect(a.Ff).toBeNull();
    }
  });
});

describe('T-B3 : formulation generale', () => {
  it('F_m(lambda = 0) egale le F de Bishop a 1e-6 (trois cercles)', () => {
    for (const [, d, c] of cas) {
      const bishop = ok(d, c).F;
      const g = facteursGLE(d, c, 0, 'constante');
      expect(g).not.toBeNull();
      proche((g as { Fm: number }).Fm, bishop, 1e-6);
    }
  });

  it('Spencer et M-P a f constante coincident a 1e-4 (F et lambda)', () => {
    for (const [, d, c] of cas) {
      const s = ok({ ...d, methode: 'spencer' }, c);
      const m = ok({ ...d, methode: 'morgenstern-price', fonction: 'constante' }, c);
      proche(s.F, m.F, 1e-4);
      proche(s.lambda as number, m.lambda as number, 1e-4);
    }
  });

  it('F_m = F_f a 1e-6 a la convergence, pour Spencer et M-P demi-sinus', () => {
    for (const [, d, c] of cas) {
      for (const methode of ['spencer', 'morgenstern-price'] as const) {
        const r = ok({ ...d, methode }, c);
        expect(r.methode).toBe(methode);
        proche(r.Fm as number, r.Ff as number, 1e-6);
        proche(r.F, r.Fm as number, 1e-6);
        expect(Number.isFinite(r.lambda as number)).toBe(true);
      }
    }
  });

  it('F_m et F_f different quand lambda est mal choisi (equilibre non atteint)', () => {
    const [, d, c] = cas[0];
    const s = ok({ ...d, methode: 'spencer' }, c);
    const g = facteursGLE(d, c, (s.lambda as number) + 0.4, 'constante');
    expect(g).not.toBeNull();
    const { Fm, Ff } = g as { Fm: number; Ff: number };
    expect(Math.abs(Fm - Ff) / Fm).toBeGreaterThan(1e-3);
  });

  it('talus homogene sec, c = 0 : F de Spencer independant de gamma', () => {
    const a = ok({ ...homogene(16), methode: 'spencer' }, cercleH);
    const b = ok({ ...homogene(23), methode: 'spencer' }, cercleH);
    proche(a.F, b.F, 1e-8);
    proche(a.lambda as number, b.lambda as number, 1e-6);
  });
});

describe('T-B3 : ecart aux cercles critiques de Bishop (inferieur a 3 %)', () => {
  for (const [nom, d] of [['homogene', homogene(18, [], 4)], ['bicouche avec nappe', bicouche()]] as const) {
    it(nom, () => {
      const bishop = rechercherCercleCritique(d);
      expect(bishop).not.toBeNull();
      const c = (bishop as NonNullable<typeof bishop>).cercle;
      const fb = (bishop as NonNullable<typeof bishop>).resultat.F;
      for (const methode of ['spencer', 'morgenstern-price'] as const) {
        const r = ok({ ...d, methode }, c);
        proche(r.F, fb, 0.03);
      }
    });
  }

  it('la recherche accepte la methode et rend un resultat de cette methode', () => {
    const d = { ...homogene(18, [], 4), methode: 'spencer' as const };
    const r = rechercherCercleCritique(d);
    expect(r).not.toBeNull();
    const res = (r as NonNullable<typeof r>).resultat;
    expect(res.methode).toBe('spencer');
    const bishop = rechercherCercleCritique(homogene(18, [], 4)) as NonNullable<ReturnType<typeof rechercherCercleCritique>>;
    proche(res.F, bishop.resultat.F, 0.05);
  });
});

describe('T-B3 : renforts dans les deux equilibres', () => {
  it('F augmente avec Rt, et F_f tient compte de la force', () => {
    const sans = ok({ ...mur(null), methode: 'spencer' }, cercleM);
    const faible = ok({ ...mur(20), methode: 'spencer' }, cercleM);
    const fort = ok({ ...mur(80), methode: 'spencer' }, cercleM);
    expect(faible.renforts.length).toBeGreaterThan(0);
    expect(faible.F).toBeGreaterThan(sans.F);
    expect(fort.F).toBeGreaterThan(faible.F);
    proche(fort.Ff as number, fort.Fm as number, 1e-6);
    // F_f seul : a lambda fixe, la force des renforts change F_f.
    const a = facteursGLE(mur(null), cercleM, 0.1, 'constante') as { Ff: number };
    const b = facteursGLE(mur(80), cercleM, 0.1, 'constante') as { Ff: number };
    expect(b.Ff).toBeGreaterThan(a.Ff);
  });

  it('lambda = 0 : F_m avec renforts egale Bishop a 1e-6', () => {
    const d = mur(40);
    const bishop = ok(d, cercleM).F;
    proche((facteursGLE(d, cercleM, 0, 'constante') as { Fm: number }).Fm, bishop, 1e-6);
  });
});

describe('T-B3 : refus', () => {
  it('cercle sans arc : invalide avec motif, quelle que soit la methode', () => {
    const r = analyserCercle({ ...homogene(), methode: 'spencer' }, { xc: 0, yc: 50, R: 5 });
    expect(r.valide).toBe(false);
  });

  it('methode inconnue : leve', () => {
    expect(() => analyserCercle({ ...homogene(), methode: 'x' as never }, cercleH)).toThrow(/méthode/);
  });
});
