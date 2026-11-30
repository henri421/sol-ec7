// Tests d'acceptation du paquet sol-ec7, etape 15 T-B1 : materiaux en polygones (regions).
// Attendus : equivalence avec les saisies existantes (couches, zones), poids de colonne calcule
// a la main, sens de variation, refus des donnees invalides. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import {
  analyserCercle,
  materiauEn,
  rechercherCercleCritique,
  type CombinaisonStabilite,
  type CoucheTalus,
  type DonneesBishop,
  type Point,
  type RegionMateriau,
  type ZoneMateriau,
} from '../src/index';

const RAD = Math.PI / 180;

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

/** Rectangle large [xa ; xb] x [ya ; yb]. */
function rect(xa: number, xb: number, ya: number, yb: number): Point[] {
  return [{ x: xa, y: ya }, { x: xb, y: ya }, { x: xb, y: yb }, { x: xa, y: yb }];
}
const G = 1000;

const LIMON: CoucheTalus = { nom: 'Limon', base: 4, gamma: 19, gammaSat: 20, drainage: 'draine', phi: 30 * RAD, c: 5 };
const ARGILE: CoucheTalus = { nom: 'Argile', base: -40, gamma: 20, gammaSat: 21, drainage: 'non_draine', cu: 60 };

// Talus bicouche avec nappe (cas B du lot talus).
const bicouche = (avecRegions: boolean): DonneesBishop => ({
  profil: [{ x: -25, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 }, { x: 35, y: 0 }],
  couches: [LIMON, ARGILE],
  piezo: [{ x: -25, y: 7 }, { x: 0, y: 7 }, { x: 10, y: 0 }, { x: 35, y: 0 }],
  gammaW: 9.81,
  bandes: [{ x0: -25, x1: -5, q: 10, nature: 'Q' }],
  combinaison: neutre(),
  ...(avecRegions
    ? {
        regions: [
          { contour: rect(-G, G, 4, G), couche: LIMON },
          { contour: rect(-G, G, -G, 4), couche: ARGILE },
        ] as RegionMateriau[],
      }
    : {}),
});
const cercleB = { xc: 2, yc: 16, R: 15 };

// Homogene.
const homogene = (avecRegions: boolean): DonneesBishop => {
  const sol: CoucheTalus = { nom: 'Sable', base: -30, gamma: 18, gammaSat: 20, drainage: 'draine', phi: 32 * RAD, c: 2 };
  return {
    profil: [{ x: -20, y: 8 }, { x: 0, y: 8 }, { x: 8, y: 0 }, { x: 30, y: 0 }],
    couches: [sol],
    piezo: null,
    gammaW: 9.81,
    bandes: [],
    combinaison: neutre(),
    ...(avecRegions ? { regions: [{ contour: rect(-G, G, -G, G), couche: sol }] } : {}),
  };
};

// Massif renforce : zone prioritaire sur le remblai retenu.
const RETENU: CoucheTalus = { nom: 'Remblai retenu', base: 0, gamma: 18, gammaSat: 18, drainage: 'draine', phi: 30 * RAD, c: 0 };
const FONDATION: CoucheTalus = { nom: 'Fondation', base: -18, gamma: 19, gammaSat: 19, drainage: 'draine', phi: 32 * RAD, c: 0 };
const RENFORCE: CoucheTalus = { nom: 'Remblai renforce', base: 0, gamma: 19, gammaSat: 19, drainage: 'draine', phi: 36 * RAD, c: 0 };
const mur = (mode: 'zones' | 'regions'): DonneesBishop => ({
  profil: [{ x: -12, y: 0.5 }, { x: 0, y: 0.5 }, { x: 0.01, y: 6 }, { x: 22.2, y: 6 }],
  couches: [RETENU, FONDATION],
  piezo: null,
  gammaW: 9.81,
  bandes: [{ x0: 0, x1: 22.2, q: 5, nature: 'G' }],
  combinaison: neutre(),
  nbTranches: 200,
  ...(mode === 'zones'
    ? { zones: [{ xMin: 0, xMax: 4.2, yMin: 0, couche: RENFORCE } as ZoneMateriau] }
    : {
        regions: [
          { contour: rect(0, 4.2, 0, 100), couche: RENFORCE },
          { contour: rect(-G, G, 0, G), couche: RETENU },
          { contour: rect(-G, G, -G, 0), couche: FONDATION },
        ] as RegionMateriau[],
      }),
});
const cercleMur = { xc: -3, yc: 8, R: 8.6 };

function F(d: DonneesBishop, c: { xc: number; yc: number; R: number }): number {
  const r = analyserCercle(d, c);
  if (!r.valide) throw new Error(`cercle invalide : ${r.motif}`);
  return r.F;
}

describe('T-B1 : equivalence avec les saisies existantes', () => {
  it('talus homogene : une region large donne le meme F', () => {
    const c = { xc: 4, yc: 14, R: 15 };
    expect(Math.abs(F(homogene(true), c) - F(homogene(false), c))).toBeLessThan(1e-9);
  });

  it('bicouche avec nappe et bande : une region par couche donne le meme F', () => {
    expect(Math.abs(F(bicouche(true), cercleB) - F(bicouche(false), cercleB))).toBeLessThan(1e-9);
  });

  it('massif renforce : regions equivalentes aux zones donnent le meme F', () => {
    expect(Math.abs(F(mur('regions'), cercleMur) - F(mur('zones'), cercleMur))).toBeLessThan(1e-9);
  });

  it('le cercle critique est le meme avec regions equivalentes', () => {
    const a = rechercherCercleCritique(bicouche(false));
    const b = rechercherCercleCritique(bicouche(true));
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(Math.abs(a!.resultat.F - b!.resultat.F)).toBeLessThan(1e-9);
    expect(Math.abs(a!.cercle.xc - b!.cercle.xc)).toBeLessThan(1e-9);
    expect(Math.abs(a!.cercle.yc - b!.cercle.yc)).toBeLessThan(1e-9);
    expect(Math.abs(a!.cercle.R - b!.cercle.R)).toBeLessThan(1e-9);
  });

  it('regions vide : meme resultat que sans le champ', () => {
    const d = { ...bicouche(false), regions: [] };
    expect(F(d, cercleB)).toBe(F(bicouche(false), cercleB));
  });
});

describe('T-B1 : materiauEn', () => {
  const triangle: RegionMateriau = {
    contour: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 4 }],
    couche: { nom: 'Lentille', base: 0, gamma: 17, gammaSat: 17, drainage: 'draine', phi: 25 * RAD, c: 0 },
  };
  const d: DonneesBishop = { ...homogene(false), regions: [triangle] };

  it('un point dans la region rend sa couche', () => {
    expect(materiauEn(d, 1, 1).nom).toBe('Lentille');
  });

  it('un point sur une arete appartient a la region', () => {
    expect(materiauEn(d, 2, 2).nom).toBe('Lentille'); // hypotenuse
    expect(materiauEn(d, 2, 0).nom).toBe('Lentille'); // base
    expect(materiauEn(d, 0, 0).nom).toBe('Lentille'); // sommet
  });

  it('hors de toute region, retombe sur la couche', () => {
    expect(materiauEn(d, 3, 3).nom).toBe('Sable');
  });

  it('la premiere region qui contient le point gagne', () => {
    const autre: RegionMateriau = { contour: rect(-5, 5, -5, 5), couche: { ...triangle.couche, nom: 'Autre' } };
    expect(materiauEn({ ...d, regions: [triangle, autre] }, 1, 1).nom).toBe('Lentille');
    expect(materiauEn({ ...d, regions: [autre, triangle] }, 1, 1).nom).toBe('Autre');
  });

  it('region prioritaire sur les zones, zones prioritaires sur les couches', () => {
    const zone: ZoneMateriau = { xMin: -10, xMax: 10, yMin: -10, couche: { ...triangle.couche, nom: 'Zone' } };
    const dz: DonneesBishop = { ...homogene(false), zones: [zone], regions: [triangle] };
    expect(materiauEn(dz, 1, 1).nom).toBe('Lentille');
    expect(materiauEn(dz, 3, 3).nom).toBe('Zone');
    expect(materiauEn(dz, 20, 3).nom).toBe('Sable');
  });
});

describe('T-B1 : poids de colonne', () => {
  // Terrain plat y = 4 ; cercle (2 ; 8) R = 8, 3 tranches : la tranche du milieu est centree en
  // x = 2 et sa base est a y = 0. Limite inclinee y = 0,5 x : en x = 2, a la cote 1. Sous la limite,
  // gamma = 20 ; au-dessus, gamma = 18 (sec). Colonne : W/b = 20 x 1 + 18 x 3 = 74 kPa.
  it('colonne qui traverse une limite inclinee : W/b = 74', () => {
    const haut: CoucheTalus = { nom: 'Haut', base: -50, gamma: 18, gammaSat: 18, drainage: 'draine', phi: 30 * RAD, c: 0 };
    const bas: CoucheTalus = { nom: 'Bas', base: -50, gamma: 20, gammaSat: 20, drainage: 'draine', phi: 30 * RAD, c: 0 };
    const d: DonneesBishop = {
      profil: [{ x: -20, y: 4 }, { x: 20, y: 4 }],
      couches: [haut],
      piezo: null,
      gammaW: 9.81,
      bandes: [],
      combinaison: neutre(),
      nbTranches: 3,
      regions: [
        { contour: [{ x: -20, y: -10 }, { x: 20, y: -10 }, { x: 20, y: 10 }], couche: bas },
      ],
    };
    const r = analyserCercle(d, { xc: 2, yc: 8, R: 8 });
    if (!r.valide) throw new Error(r.motif);
    const t = r.tranches[1];
    expect(Math.abs(t.x - 2)).toBeLessThan(1e-9);
    expect(Math.abs(t.yBase - 0)).toBeLessThan(1e-9);
    expect(Math.abs(t.W / t.b - 74)).toBeLessThan(1e-9);
  });

  it('avec nappe : gamma_sat sous la piezometrique, dans le materiau de la region', () => {
    // Meme geometrie ; nappe a y = 1,5 (sous la limite en x = 2 : limite a 1). Colonne :
    // [0 ; 1] region basse, sature de 0 a 1 : 22 x 1 ; [1 ; 1,5] haut sature : 19 x 0,5 ;
    // [1,5 ; 4] haut sec : 18 x 2,5. W/b = 22 + 9,5 + 45 = 76,5.
    const haut: CoucheTalus = { nom: 'Haut', base: -50, gamma: 18, gammaSat: 19, drainage: 'draine', phi: 30 * RAD, c: 0 };
    const bas: CoucheTalus = { nom: 'Bas', base: -50, gamma: 20, gammaSat: 22, drainage: 'draine', phi: 30 * RAD, c: 0 };
    const d: DonneesBishop = {
      profil: [{ x: -20, y: 4 }, { x: 20, y: 4 }],
      couches: [haut],
      piezo: [{ x: -20, y: 1.5 }, { x: 20, y: 1.5 }],
      gammaW: 9.81,
      bandes: [],
      combinaison: neutre(),
      nbTranches: 3,
      regions: [
        { contour: [{ x: -20, y: -10 }, { x: 20, y: -10 }, { x: 20, y: 10 }], couche: bas },
      ],
    };
    const r = analyserCercle(d, { xc: 2, yc: 8, R: 8 });
    if (!r.valide) throw new Error(r.motif);
    expect(Math.abs(r.tranches[1].W / r.tranches[1].b - 76.5)).toBeLessThan(1e-9);
  });
});

describe('T-B1 : sens de variation', () => {
  it('un materiau plus faible sous une limite inclinee abaisse F', () => {
    const haut: CoucheTalus = { nom: 'Haut', base: -50, gamma: 19, gammaSat: 20, drainage: 'draine', phi: 32 * RAD, c: 5 };
    const bas = (phiDeg: number): CoucheTalus => ({
      nom: 'Bas', base: -50, gamma: 19, gammaSat: 20, drainage: 'draine', phi: phiDeg * RAD, c: 5,
    });
    const donnees = (phiDeg: number): DonneesBishop => ({
      profil: [{ x: -25, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 }, { x: 35, y: 0 }],
      couches: [haut],
      piezo: null,
      gammaW: 9.81,
      bandes: [],
      combinaison: neutre(),
      // Limite inclinee : de (-25 ; 14) a (35 ; 2) ; le materiau bas est dessous.
      regions: [{ contour: [{ x: -25, y: 14 }, { x: 35, y: 2 }, { x: 35, y: -50 }, { x: -25, y: -50 }], couche: bas(phiDeg) }],
    });
    const c = { xc: 2, yc: 16, R: 15 };
    const f35 = F(donnees(35), c);
    const f25 = F(donnees(25), c);
    const f15 = F(donnees(15), c);
    expect(f25).toBeLessThan(f35);
    expect(f15).toBeLessThan(f25);
  });
});

describe('T-B1 : donnees invalides', () => {
  const r = (contour: Point[], couche: CoucheTalus = LIMON): DonneesBishop => ({
    ...homogene(false),
    regions: [{ contour, couche }],
  });
  const c = { xc: 4, yc: 14, R: 15 };

  it('contour de moins de 3 points', () => {
    expect(() => analyserCercle(r([{ x: 0, y: 0 }, { x: 1, y: 1 }]), c)).toThrow(/région/i);
  });

  it('aire nulle (points alignes)', () => {
    expect(() => analyserCercle(r([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]), c)).toThrow(/aire/i);
  });

  it('sommet non fini', () => {
    expect(() => analyserCercle(r([{ x: 0, y: 0 }, { x: NaN, y: 1 }, { x: 2, y: 5 }]), c)).toThrow(/région/i);
  });

  it('couche de region incoherente', () => {
    const mauvaise: CoucheTalus = { ...LIMON, phi: 2 };
    expect(() => analyserCercle(r(rect(0, 1, 0, 1), mauvaise), c)).toThrow(/région/i);
  });

  it('la recherche du cercle critique refuse aussi une region invalide', () => {
    expect(() => rechercherCercleCritique(r([{ x: 0, y: 0 }, { x: 1, y: 1 }]))).toThrow(/région/i);
  });
});
