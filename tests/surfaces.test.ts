// Tests d'acceptation du paquet sol-ec7, T-B4 (etape 15) : surfaces de glissement non circulaires
// (polylignes), recherche de blocs, recherche entree-sortie, Janbu simplifie.
// Aucune valeur publiee n'est reprise ici : le talus infini (F = tan phi / tan beta), l'accord avec
// le cercle dont la polyligne est inscrite, l'independance au point de moment, le passage des
// cercles par leurs deux points. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import {
  analyserCercle,
  analyserSurface,
  rechercherBlocs,
  rechercherCercleCritique,
  rechercherEntreeSortie,
  type CombinaisonStabilite,
  type DonneesBishop,
  type MethodeStabilite,
  type Point,
  type Renfort,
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

/** Talus descendant vers la droite (glissement vers +x). */
const droite = (c = 10): DonneesBishop => ({
  profil: [{ x: -20, y: 10 }, { x: 0, y: 10 }, { x: 15, y: 0 }, { x: 35, y: 0 }],
  couches: [{ nom: 'Sol', base: -40, gamma: 18, gammaSat: 20, drainage: 'draine', phi: 30 * RAD, c }],
  piezo: null,
  gammaW: 9.81,
  bandes: [],
  combinaison: neutre(),
});
/** Le meme, en miroir : talus descendant vers la gauche (glissement vers -x, renforts horizontaux comptes). */
const gauche = (c = 10): DonneesBishop => ({
  ...droite(c),
  profil: [{ x: -35, y: 0 }, { x: -15, y: 0 }, { x: 0, y: 10 }, { x: 20, y: 10 }],
});
const cercleD = { xc: 3, yc: 18, R: 19 };
const cercleG = { xc: -3, yc: 18, R: 19 };

function ok<T extends { valide: boolean }>(r: T): Extract<T, { valide: true }> {
  if (!r.valide) throw new Error(`surface invalide : ${(r as unknown as { motif: string }).motif}`);
  return r as Extract<T, { valide: true }>;
}

/** Polyligne a n segments inscrite dans le cercle, entre les deux extremites de son arc dans le terrain. */
function inscrite(d: DonneesBishop, c: { xc: number; yc: number; R: number }, n: number): Point[] {
  const r = ok(analyserCercle(d, c));
  const xa = r.tranches[0].x - r.tranches[0].b / 2;
  const t = r.tranches[r.tranches.length - 1];
  const xb = t.x + t.b / 2;
  const pts: Point[] = [];
  for (let k = 0; k <= n; k++) {
    const x = xa + ((xb - xa) * k) / n;
    pts.push({ x, y: c.yc - Math.sqrt(c.R * c.R - (x - c.xc) * (x - c.xc)) });
  }
  return pts;
}

describe('T-B4 : talus infini', () => {
  // Pente de 20 degres sur 400 m, plan de glissement parallele a 3 m de profondeur verticale.
  const beta = 20 * RAD;
  const d: DonneesBishop = {
    profil: [{ x: 0, y: 150 }, { x: 400, y: 150 - 400 * Math.tan(beta) }],
    couches: [{ nom: 'Sable', base: -500, gamma: 18, gammaSat: 20, drainage: 'draine', phi: 30 * RAD, c: 0 }],
    piezo: null,
    gammaW: 9.81,
    bandes: [],
    combinaison: neutre(),
  };
  const y = (x: number) => 150 - x * Math.tan(beta) - 3;
  const plan = { points: [50, 200, 350].map((x) => ({ x, y: y(x) })) };
  const attendu = Math.tan(30 * RAD) / Math.tan(beta);
  for (const m of ['janbu', 'spencer', 'morgenstern-price'] as MethodeStabilite[]) {
    it(`F = tan(phi) / tan(beta) a 1 % (${m})`, () => {
      const r = ok(analyserSurface({ ...d, methode: m }, plan));
      proche(r.F, attendu, 0.01);
      expect(r.methode).toBe(m);
    });
  }
  it('le sens du plan (points donnes de la sortie a l entree) ne change rien', () => {
    const a = ok(analyserSurface({ ...d, methode: 'janbu' }, plan));
    const b = ok(analyserSurface({ ...d, methode: 'janbu' }, { points: [...plan.points].reverse() }));
    expect(b.F).toBeCloseTo(a.F, 10);
  });
});

describe('T-B4 : accord avec le cercle', () => {
  for (const m of ['spencer', 'morgenstern-price'] as MethodeStabilite[]) {
    it(`polyligne de 60 segments inscrite dans le cercle : ${m} a 0,5 %`, () => {
      const d = { ...droite(), methode: m };
      const sur = ok(analyserCercle(d, cercleD));
      const poly = ok(analyserSurface(d, { points: inscrite(d, cercleD, 60) }));
      proche(poly.F, sur.F, 0.005);
      expect(poly.sens).toBe(sur.sens);
    });
  }
  it('le miroir du talus donne le meme F (sens du glissement inverse)', () => {
    const a = ok(analyserSurface({ ...droite(), methode: 'spencer' }, { points: inscrite(droite(), cercleD, 40) }));
    const g = gauche();
    const b = ok(analyserSurface({ ...g, methode: 'spencer' }, { points: inscrite(g, cercleG, 40) }));
    expect(a.sens).toBe(-b.sens);
    proche(b.F, a.F, 1e-6);
  });
  it('Janbu simplifie sur un cercle : F fini, sans facteur de correction, lambda nul', () => {
    const j = ok(analyserCercle({ ...droite(), methode: 'janbu' }, cercleD));
    const s = ok(analyserCercle({ ...droite(), methode: 'spencer' }, cercleD));
    expect(j.methode).toBe('janbu');
    expect(j.lambda).toBe(0);
    proche(j.F, s.F, 0.2);
  });
});

describe('T-B4 : point de moment', () => {
  for (const m of ['spencer', 'morgenstern-price'] as MethodeStabilite[]) {
    it(`F ne depend pas du point de moment (${m}, 1e-6)`, () => {
      const d = { ...droite(), methode: m };
      const s = { points: inscrite(d, cercleD, 30) };
      const a = ok(analyserSurface(d, s, { pointMoment: { x: 3, y: 18 } }));
      const b = ok(analyserSurface(d, s, { pointMoment: { x: 40, y: 55 } }));
      const c = ok(analyserSurface(d, s, { pointMoment: { x: -30, y: 40 } }));
      proche(b.F, a.F, 1e-6);
      proche(c.F, a.F, 1e-6);
    });
  }
});

describe('T-B4 : refus', () => {
  const d = { ...droite() };
  const s = { points: inscrite(d, cercleD, 10) };
  it('Bishop sur polyligne refuse, en francais', () => {
    expect(() => analyserSurface({ ...d, methode: 'bishop' }, s)).toThrow(/Bishop simplifié suppose un cercle/);
    expect(() => analyserSurface(d, s)).toThrow(/Bishop simplifié suppose un cercle/);
  });
  it('polyligne a moins de 2 segments ou non monotone en x : leve', () => {
    const m = { ...d, methode: 'spencer' as const };
    expect(() => analyserSurface(m, { points: [{ x: 0, y: 5 }, { x: 5, y: 0 }] })).toThrow(/au moins 2 segments/);
    expect(() => analyserSurface(m, { points: [{ x: 0, y: 5 }, { x: 5, y: 0 }, { x: 3, y: 1 }] })).toThrow(/monotone/);
  });
  it('polyligne hors du terrain : invalide avec un motif', () => {
    const r = analyserSurface({ ...d, methode: 'spencer' }, { points: [{ x: 0, y: 20 }, { x: 5, y: 15 }, { x: 10, y: 20 }] });
    expect(r.valide).toBe(false);
  });
});

describe('T-B4 : entree-sortie', () => {
  it('chaque cercle essaye passe par ses deux points (1e-9)', () => {
    const d = { ...gauche(), nbTranches: 30 };
    const vus: number[] = [];
    rechercherEntreeSortie(d, {
      xEntree: [2, 14], xSortie: [-30, -16], n: 4, rayons: 5,
      observer: (c, e, s) => {
        vus.push(1);
        expect(Math.abs(Math.hypot(e.x - c.xc, e.y - c.yc) - c.R)).toBeLessThan(1e-9);
        expect(Math.abs(Math.hypot(s.x - c.xc, s.y - c.yc) - c.R)).toBeLessThan(1e-9);
        expect(e.x).toBeGreaterThanOrEqual(2 - 1e-12);
        expect(e.x).toBeLessThanOrEqual(14 + 1e-12);
        expect(s.x).toBeGreaterThanOrEqual(-30 - 1e-12);
        expect(s.x).toBeLessThanOrEqual(-16 + 1e-12);
      },
    });
    expect(vus.length).toBeGreaterThan(20);
  });
  it('le minimum ne depasse pas celui de la grille de centres de plus de 1 %', () => {
    const d = gauche(10);
    const grille = rechercherCercleCritique(d);
    expect(grille).not.toBeNull();
    const r = ok(rechercherEntreeSortie(d, { xEntree: [0, 16], xSortie: [-32, -14] }));
    expect(r.F).toBeLessThanOrEqual((grille as NonNullable<typeof grille>).resultat.F * 1.01);
  });
});

describe('T-B4 : blocs', () => {
  const d: DonneesBishop = { ...gauche(10), methode: 'spencer', nbTranches: 30 };
  const r = { xEntree: [0, 14] as [number, number], xSortie: [-30, -16] as [number, number], nEntree: 3, nSortie: 3, graine: 7 };
  it('determinisme : meme graine, meme F et meme surface', () => {
    const a = rechercherBlocs(d, { ...r, iterations: 60 });
    const b = rechercherBlocs(d, { ...r, iterations: 60 });
    expect(b.critique.valide && a.critique.valide).toBe(true);
    expect((b.critique as { F: number }).F).toBe((a.critique as { F: number }).F);
    expect(b.surface).toEqual(a.surface);
    expect(b.essais).toBe(a.essais);
  });
  it('les perturbations ne degradent pas le bloc initial', () => {
    const init = rechercherBlocs(d, { ...r, iterations: 0 });
    const fin = rechercherBlocs(d, { ...r, iterations: 80 });
    expect(ok(fin.critique).F).toBeLessThanOrEqual(ok(init.critique).F + 1e-12);
    expect(fin.essais).toBeGreaterThan(init.essais);
  });
  it('3 segments : surface a 4 points, entree et sortie dans leurs plages', () => {
    const b = rechercherBlocs(d, { ...r, segments: 3, iterations: 20 });
    expect(b.surface.points).toHaveLength(4);
    const pts = b.surface.points;
    expect(pts[0].x).toBeGreaterThanOrEqual(0 - 1e-9);
    expect(pts[0].x).toBeLessThanOrEqual(14 + 1e-9);
    expect(pts[3].x).toBeGreaterThanOrEqual(-30 - 1e-9);
    expect(pts[3].x).toBeLessThanOrEqual(-16 + 1e-9);
  });
});

describe('T-B4 : renforts coupes par un bloc', () => {
  const surface = { points: [{ x: 6, y: 10 }, { x: -4, y: -4 }, { x: -18, y: 0 }] };
  const lit: Renfort = { y: 2, x0: -2, x1: 12, Rt: 100, rpo: 20 };
  for (const m of ['janbu', 'spencer', 'morgenstern-price'] as MethodeStabilite[]) {
    it(`un lit horizontal coupe : F augmente (${m})`, () => {
      const d = { ...gauche(10), methode: m };
      const sans = ok(analyserSurface(d, surface));
      const avec = ok(analyserSurface({ ...d, renforts: [lit] }, surface));
      expect(avec.renforts).toHaveLength(1);
      expect(avec.renforts[0].T).toBeCloseTo(100, 9);
      expect(avec.F).toBeGreaterThan(sans.F + 1e-3);
    });
  }
  it('un renfort general coupe : F augmente et la force est rendue', () => {
    const d = { ...gauche(10), methode: 'spencer' as const };
    const sans = ok(analyserSurface(d, surface));
    const avec = ok(analyserSurface({
      ...d,
      renfortsGeneraux: [{ type: 'clou', x0: 2, y0: 6, L: 12, inclinaison: 15, sens: 1, Rt: 80, rpo: 30 }],
    }, surface));
    expect(avec.renfortsGeneraux).toHaveLength(1);
    expect(avec.F).toBeGreaterThan(sans.F + 1e-3);
  });
});
