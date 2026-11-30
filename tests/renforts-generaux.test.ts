// Tests d'acceptation du paquet sol-ec7, etape 15, T-B2 : renforts generaux (inclines, clous,
// tirants). Les forces retenues sont calculees a la main, en clair, sur une surface imposee.
// A ne pas modifier.
import { describe, expect, it } from 'vitest';
import {
  analyserCercle,
  rechercherCercleCritique,
  type Cercle,
  type CombinaisonStabilite,
  type CoucheTalus,
  type DonneesBishop,
  type Renfort,
  type RenfortGeneral,
  type ZoneMateriau,
} from '../src/index';

const RAD = Math.PI / 180;

function combinaison(): CombinaisonStabilite {
  const v = (valeur: number) => ({ valeur, source: 'test' });
  return {
    nom: 'neutre',
    mode: 'actions',
    actions: { gG_dst: v(1), gG_stb: v(1), gQ_dst: v(1), gQ_stb: v(0) },
    sol: { gPhi: v(1), gC: v(1), gCu: v(1) },
    gRe: v(1),
  };
}

// Mur de 6 m : massif renforce de 0 a 4,2 m, parement presque vertical, remblai retenu derriere.
const H = 6;
const L = 4.2;
const RETENU: CoucheTalus = { nom: 'Remblai retenu', base: 0, gamma: 18, gammaSat: 18, drainage: 'draine', phi: 30 * RAD, c: 0 };
const FONDATION: CoucheTalus = { nom: 'Fondation', base: -18, gamma: 19, gammaSat: 19, drainage: 'draine', phi: 32 * RAD, c: 0 };
const RENFORCE: CoucheTalus = { nom: 'Remblai renforce', base: 0, gamma: 19, gammaSat: 19, drainage: 'draine', phi: 36 * RAD, c: 0 };
const ZONE: ZoneMateriau = { xMin: 0, xMax: L, yMin: 0, couche: RENFORCE };

function mur(extra: Partial<DonneesBishop> = {}): DonneesBishop {
  return {
    profil: [{ x: -12, y: 0.5 }, { x: 0, y: 0.5 }, { x: 0.01, y: H }, { x: L + 18, y: H }],
    couches: [RETENU, FONDATION],
    piezo: null,
    gammaW: 9.81,
    bandes: [
      { x0: 0, x1: L + 18, q: 5, nature: 'G' },
      { x0: 0, x1: L + 18, q: 10, nature: 'Q' },
    ],
    combinaison: combinaison(),
    nbTranches: 200,
    zones: [ZONE],
    ...extra,
  };
}

/** Lits horizontaux de l'ancien format : 8 lits, valeurs variables. */
function litsHorizontaux(): Renfort[] {
  const out: Renfort[] = [];
  for (let k = 0; k < 8; k++) {
    out.push({ y: 0.375 + 0.75 * k, x0: 0, x1: L, Rt: 60 + 5 * k, rpo: 12 + k });
  }
  return out;
}
function enGeneraux(rs: Renfort[]): RenfortGeneral[] {
  return rs.map((r) => ({
    type: 'geosynthetique' as const,
    x0: r.x0,
    y0: r.y,
    L: r.x1 - r.x0,
    inclinaison: 0,
    sens: 1 as const,
    Rt: r.Rt,
    rpo: r.rpo,
  }));
}

const C1: Cercle = { xc: -3, yc: 8, R: 8.6 };

function valide(d: DonneesBishop, c: Cercle) {
  const r = analyserCercle(d, c);
  if (!r.valide) throw new Error(`cercle invalide : ${r.motif}`);
  return r;
}

// Surface imposee : cercle de centre (-3 ; 8) passant par le point situe a 2 m de la tete (0 ; 1,5)
// d'un renfort de 15 degres sous l'horizontale, dirigé vers les x croissants.
const TETE = { x: 0, y: 1.5 };
const INCL = 15;
const P = { x: TETE.x + 2 * Math.cos(INCL * RAD), y: TETE.y - 2 * Math.sin(INCL * RAD) };
const CENTRE = { xc: -3, yc: 8 };
const C2: Cercle = { ...CENTRE, R: Math.hypot(P.x - CENTRE.xc, P.y - CENTRE.yc) };

function renfort(extra: Partial<RenfortGeneral> = {}): RenfortGeneral {
  return {
    type: 'clou', x0: TETE.x, y0: TETE.y, L: 6, inclinaison: INCL, sens: 1,
    Rt: 150, rpo: 20, ...extra,
  };
}

describe('T-B2 : equivalence avec les renforts horizontaux', () => {
  it('Bishop, Spencer et Morgenstern-Price : meme F a 1e-9', () => {
    const lits = litsHorizontaux();
    for (const methode of [undefined, 'spencer', 'morgenstern-price'] as const) {
      const a = valide(mur({ renforts: lits, methode }), C1);
      const b = valide(mur({ renfortsGeneraux: enGeneraux(lits), methode }), C1);
      expect(a.renforts.length).toBeGreaterThan(0);
      expect(Math.abs(a.F - b.F)).toBeLessThan(1e-9);
      expect(b.renforts).toEqual([]);
      expect(b.renfortsGeneraux.length).toBe(a.renforts.length);
    }
  });

  it('sans renfortsGeneraux : champ vide, F inchange', () => {
    const r = valide(mur({ renforts: litsHorizontaux() }), C1);
    expect(r.renfortsGeneraux).toEqual([]);
    const vide = valide(mur({ renforts: litsHorizontaux(), renfortsGeneraux: [] }), C1);
    expect(vide.F).toBe(r.F);
  });
});

describe('T-B2 : force retenue sur une surface imposee (a la main)', () => {
  it('clou de 6 m a 15 degres, coupe a 2 m : L_stable = 4 m, rpo = 20 => 80 ; Rtete = 30 => 30 + 40 = 70', () => {
    const r = valide(mur({ renfortsGeneraux: [renfort({ Rtete: 30 })] }), C2);
    expect(r.renfortsGeneraux.length).toBe(1);
    const f = r.renfortsGeneraux[0];
    expect(f.indice).toBe(0);
    expect(f.xCoupe).toBeCloseTo(P.x, 9);
    expect(f.yCoupe).toBeCloseTo(P.y, 9);
    expect(f.T).toBeCloseTo(70, 9);
    expect(f.gouverne).toBe('arrachement-tete');
  });

  it('resistance en tete infinie : T = 80, arrachement du cote stable', () => {
    const f = valide(mur({ renfortsGeneraux: [renfort()] }), C2).renfortsGeneraux[0];
    expect(f.T).toBeCloseTo(80, 9);
    expect(f.gouverne).toBe('arrachement-stable');
  });

  it('rupture : Rt = 50 < 80 => T = 50', () => {
    const f = valide(mur({ renfortsGeneraux: [renfort({ Rt: 50 })] }), C2).renfortsGeneraux[0];
    expect(f.T).toBeCloseTo(50, 9);
    expect(f.gouverne).toBe('rupture');
  });

  it('tirant, longueur libre 3 m, coupe dans la partie libre : ancrage entier (3 m) cote stable', () => {
    const t = renfort({ type: 'tirant', longueurLibre: 3 });
    // L_stable = 6 - 3 = 3 m => 60 ; cote tete : 0 m ancres => Rtete seul.
    const a = valide(mur({ renfortsGeneraux: [t] }), C2).renfortsGeneraux[0];
    expect(a.T).toBeCloseTo(60, 9);
    expect(a.gouverne).toBe('arrachement-stable');
    const b = valide(mur({ renfortsGeneraux: [{ ...t, Rtete: 40 }] }), C2).renfortsGeneraux[0];
    expect(b.T).toBeCloseTo(40, 9);
    expect(b.gouverne).toBe('arrachement-tete');
  });

  it('un renfort qui ne coupe pas la surface est absent du resultat', () => {
    // Trop court : s = 2 m > L = 1,5 m.
    const court = valide(mur({ renfortsGeneraux: [renfort({ L: 1.5 })] }), C2);
    expect(court.renfortsGeneraux).toEqual([]);
    // Sens oppose au glissement : ignore.
    const oppose = valide(mur({ renfortsGeneraux: [renfort({ sens: -1 })] }), C2);
    expect(oppose.renfortsGeneraux).toEqual([]);
    // Tete hors du cercle, derriere la surface, qui s'eloigne du cercle : pas de coupe.
    const haut = valide(mur({ renfortsGeneraux: [renfort({ y0: 5.9, x0: 7, L: 3 })] }), C2);
    expect(haut.renfortsGeneraux).toEqual([]);
    // Un renfort sur deux coupe : l'indice d'origine est conserve.
    const deux = valide(mur({ renfortsGeneraux: [renfort({ L: 1.5 }), renfort()] }), C2);
    expect(deux.renfortsGeneraux.map((f) => f.indice)).toEqual([1]);
  });
});

describe('T-B2 : effet sur F', () => {
  const Fde = (extra: Partial<RenfortGeneral>, methode?: DonneesBishop['methode']) =>
    valide(mur({ renfortsGeneraux: [renfort(extra)], methode }), C2).F;
  const F0 = (methode?: DonneesBishop['methode']) => valide(mur({ methode }), C2).F;

  it('F croit avec Rt (limite par la rupture) et avec rpo (limite par l arrachement)', () => {
    const a = Fde({ Rt: 20, rpo: 100 });
    const b = Fde({ Rt: 40, rpo: 100 });
    const c = Fde({ Rt: 60, rpo: 100 });
    expect(F0()).toBeLessThan(a);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    const p1 = Fde({ Rt: 500, rpo: 5 });
    const p2 = Fde({ Rt: 500, rpo: 10 });
    expect(F0()).toBeLessThan(p1);
    expect(p1).toBeLessThan(p2);
  });

  it('l inclinaison compte : monter dans le massif aide plus que descendre', () => {
    const bas = Fde({ inclinaison: 15, Rt: 40, rpo: 100 });
    const hor = Fde({ inclinaison: 0, Rt: 40, rpo: 100 });
    const haut = Fde({ inclinaison: -15, Rt: 40, rpo: 100 });
    expect(Math.abs(bas - hor)).toBeGreaterThan(1e-3);
    expect(bas).toBeLessThan(hor);
    expect(hor).toBeLessThan(haut);
  });

  it('Spencer et Morgenstern-Price : le renfort incline augmente F, F_m = F_f', () => {
    for (const methode of ['spencer', 'morgenstern-price'] as const) {
      const sans = F0(methode);
      const d = mur({ renfortsGeneraux: [renfort({ Rt: 40, rpo: 100 })], methode });
      const r = valide(d, C2);
      expect(r.F).toBeGreaterThan(sans);
      expect(Math.abs((r.Fm as number) - (r.Ff as number))).toBeLessThan(1e-6);
      const bishop = valide(mur({ renfortsGeneraux: [renfort({ Rt: 40, rpo: 100 })] }), C2).F;
      expect(Math.abs(r.F - bishop) / bishop).toBeLessThan(0.03);
    }
  });

  it('Spencer : un renfort horizontal et un renfort incline donnent des F differents', () => {
    const a = Fde({ inclinaison: 0, Rt: 150, rpo: 100 }, 'spencer');
    const b = Fde({ inclinaison: 15, Rt: 150, rpo: 100 }, 'spencer');
    expect(Math.abs(a - b)).toBeGreaterThan(1e-3);
    expect(b).toBeLessThan(a);
  });

  it('la recherche du cercle critique tient compte des renforts generaux', () => {
    const sans = rechercherCercleCritique(mur());
    const avec = rechercherCercleCritique(mur({ renfortsGeneraux: enGeneraux(litsHorizontaux()) }));
    expect(sans).not.toBeNull();
    expect(avec).not.toBeNull();
    // Sur le cercle rendu avec renforts, le F sans renforts n'est pas plus grand.
    const sansSurAvec = analyserCercle(mur(), avec!.cercle);
    expect(sansSurAvec.valide && avec!.resultat.F >= sansSurAvec.F).toBe(true);
    // Les memes lits en ancien format donnent le meme cercle critique et le meme F.
    const ancien = rechercherCercleCritique(mur({ renforts: litsHorizontaux() }));
    expect(Math.abs(ancien!.resultat.F - avec!.resultat.F)).toBeLessThan(1e-9);
    expect(ancien!.cercle).toEqual(avec!.cercle);
  });
});

describe('T-B2 : refus des donnees invalides', () => {
  const refus = (extra: Partial<RenfortGeneral>) =>
    expect(() => analyserCercle(mur({ renfortsGeneraux: [renfort(extra)] }), C2)).toThrow(/renfort/);
  it('L, Rt, rpo, inclinaison, sens, longueur libre, Rtete', () => {
    refus({ L: 0 });
    refus({ L: -2 });
    refus({ Rt: -1 });
    refus({ rpo: -1 });
    refus({ inclinaison: 90 });
    refus({ inclinaison: -90 });
    refus({ inclinaison: Number.NaN });
    refus({ x0: Number.NaN });
    refus({ longueurLibre: 6 });
    refus({ longueurLibre: -1 });
    refus({ Rtete: -5 });
    refus({ sens: 0 as unknown as 1 });
    refus({ type: 'vis' as unknown as 'clou' });
  });
});
