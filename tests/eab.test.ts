// Lot H1 : regles de l'EAB 2014 (poussee minimale R 4, diagrammes de redistribution R 69 et R 70)
// et enveloppe de compactage. Valeurs attendues calculees a la main.
import { describe, expect, it } from 'vitest';
import {
  enveloppeCompactage,
  figureEab,
  pousseeMinimale,
  redistribuer,
  type DonneesDiagramme,
  type PointPression,
} from '../src/index';

const D = Math.PI / 180;

function memePolygone(p: [number, number][] | null, attendu: [number, number][]): void {
  expect(p).not.toBeNull();
  const q = p as [number, number][];
  expect(q.length).toBe(attendu.length);
  attendu.forEach(([x, y], i) => {
    expect(q[i][0]).toBeCloseTo(x, 9);
    expect(q[i][1]).toBeCloseTo(y, 9);
  });
}

describe('figureEab : un appui (R 69-2, R 70-1, R 5-1)', () => {
  it('berlinoise : rectangle, gradins 1,5 et 2, triangle au-dela de 0,3 H', () => {
    const a = figureEab({ paroi: 'berlinoise', H: 10, appuis: [0.5] });
    expect(a.cas).toBe('un-appui');
    expect(a.figure).toBe('R 69-2 a)');
    memePolygone(a.polygone, [[0, 1], [1, 1]]);
    expect(a.luSurFigure).toBe(false);
    const b = figureEab({ paroi: 'berlinoise', H: 10, appuis: [1.5] });
    expect(b.figure).toBe('R 69-2 b)');
    memePolygone(b.polygone, [[0, 1.5], [0.5, 1.5], [0.5, 1], [1, 1]]);
    const c = figureEab({ paroi: 'berlinoise', H: 10, appuis: [2.5] });
    expect(c.figure).toBe('R 69-2 c)');
    memePolygone(c.polygone, [[0, 2], [0.5, 2], [0.5, 1], [1, 1]]);
    const i = figureEab({ paroi: 'berlinoise', H: 10, appuis: [4] });
    expect(i.figure).toBe('R 5-1 i)');
    memePolygone(i.polygone, [[0, 0], [0.4, 1], [1, 0]]);
    expect(i.luSurFigure).toBe(true);
  });

  it('bornes incluses : 0,1 H donne a), 0,2 H donne b), 0,3 H donne c)', () => {
    expect(figureEab({ paroi: 'berlinoise', H: 10, appuis: [1] }).figure).toBe('R 69-2 a)');
    expect(figureEab({ paroi: 'berlinoise', H: 10, appuis: [2] }).figure).toBe('R 69-2 b)');
    expect(figureEab({ paroi: 'berlinoise', H: 10, appuis: [3] }).figure).toBe('R 69-2 c)');
  });

  it('palplanches et parois coulees : rapports 1,2 et 1,5', () => {
    memePolygone(figureEab({ paroi: 'palplanches', H: 10, appuis: [0.8] }).polygone, [[0, 1], [1, 1]]);
    const b = figureEab({ paroi: 'palplanches', H: 10, appuis: [1.5] });
    expect(b.figure).toBe('R 70-1 b)');
    memePolygone(b.polygone, [[0, 1.2], [0.5, 1.2], [0.5, 1], [1, 1]]);
    const c = figureEab({ paroi: 'palplanches', H: 10, appuis: [2.5] });
    expect(c.figure).toBe('R 70-1 c)');
    memePolygone(c.polygone, [[0, 1.5], [0.5, 1.5], [0.5, 1], [1, 1]]);
    const k = figureEab({ paroi: 'palplanches', H: 10, appuis: [4] });
    expect(k.figure).toBe('R 5-1 k)');
    memePolygone(k.polygone, [[0, 0], [0.4, 1], [1, 0.5]]);
    expect(k.luSurFigure).toBe(true);
  });

  it('console : diagramme classique (R 5, 1)', () => {
    const r = figureEab({ paroi: 'berlinoise', H: 6, appuis: [] });
    expect(r.cas).toBe('console');
    expect(r.polygone).toBeNull();
    expect(r.figure).toBe('');
  });
});

describe('figureEab : deux appuis et plus (R 69-3, R 69-4, R 70-2, R 70-3)', () => {
  it('berlinoise : appuis hauts (gradin 2 a l appui bas), appuis au milieu, appuis bas', () => {
    const a = figureEab({ paroi: 'berlinoise', H: 10, appuis: [0.5, 4] });
    expect(a.cas).toBe('deux-appuis');
    expect(a.figure).toBe('R 69-3 a)');
    memePolygone(a.polygone, [[0, 2], [0.4, 2], [0.4, 1], [1, 1]]);
    expect(a.luSurFigure).toBe(false);
    const b = figureEab({ paroi: 'berlinoise', H: 10, appuis: [2, 5] });
    expect(b.figure).toBe('R 69-3 b)');
    memePolygone(b.polygone, [[0, 0], [0.2, 1], [0.5, 1], [1, 0]]);
    expect(b.luSurFigure).toBe(true);
    const c = figureEab({ paroi: 'berlinoise', H: 10, appuis: [4, 7] });
    expect(c.figure).toBe('R 69-3 c)');
    memePolygone(c.polygone, [[0, 0], [0.4, 1], [0.7, 1], [1, 0]]);
  });

  it('palplanches : gradin 1,5, quadrilatere 2, rectangle effile', () => {
    const a = figureEab({ paroi: 'palplanches', H: 10, appuis: [0.5, 3] });
    expect(a.figure).toBe('R 70-2 a)');
    memePolygone(a.polygone, [[0, 1.5], [0.3, 1.5], [0.3, 1], [1, 1]]);
    const b = figureEab({ paroi: 'palplanches', H: 10, appuis: [0.5, 5] });
    expect(b.figure).toBe('R 70-2 b)');
    memePolygone(b.polygone, [[0, 2], [0.5, 2], [1, 1]]);
    const c = figureEab({ paroi: 'palplanches', H: 10, appuis: [4, 7] });
    expect(c.figure).toBe('R 70-2 c)');
    memePolygone(c.polygone, [[0, 0], [0.4, 1], [1, 1]]);
  });

  it('trois appuis : trapeze R 69-4 (z_e 0,50 a 0,55 H) et Lehmann R 70-3 (0,40 a 0,50 H)', () => {
    const b = figureEab({ paroi: 'berlinoise', H: 10, appuis: [2, 5, 8] });
    expect(b.cas).toBe('multiple');
    expect(b.figure).toBe('R 69-4');
    memePolygone(b.polygone, [[0, 0], [0.2, 1], [0.8, 1], [1, 0]]);
    expect(b.zeMin).toBe(0.5);
    expect(b.zeMax).toBe(0.55);
    const p = figureEab({ paroi: 'palplanches', H: 10, appuis: [2, 5, 8] });
    expect(p.figure).toBe('R 70-3');
    memePolygone(p.polygone, [[0, 0], [0.2, 2], [0.5, 2], [0.8, 1], [1, 1]]);
    expect(p.zeMin).toBe(0.4);
    expect(p.zeMax).toBe(0.5);
  });

  it('les conditions d application de R 69 / R 70 sont rappelees', () => {
    const r = figureEab({ paroi: 'berlinoise', H: 10, appuis: [1.5] });
    expect(r.avertissements.some((a) => a.includes('R 69'))).toBe(true);
    expect(r.source).toContain('EAB');
  });

  it('leve sur H nul, appui hors de [0 ; H], appuis non croissants', () => {
    expect(() => figureEab({ paroi: 'berlinoise', H: 0, appuis: [] })).toThrow(/hauteur/);
    expect(() => figureEab({ paroi: 'berlinoise', H: 5, appuis: [6] })).toThrow(/appui/);
    expect(() => figureEab({ paroi: 'berlinoise', H: 5, appuis: [-1] })).toThrow(/appui/);
    expect(() => figureEab({ paroi: 'berlinoise', H: 5, appuis: [3, 2] })).toThrow(/croissant/);
  });
});

describe('redistribuer : meme resultante', () => {
  const triangle: PointPression[] = [{ z: 0, e: 0 }, { z: 6, e: 60 }];

  it('rectangle : niveau 30 kPa, z_e = 3 m', () => {
    const r = redistribuer(triangle, 6, [[0, 1], [1, 1]]);
    expect(r.E).toBeCloseTo(180, 9);
    expect(r.niveau).toBeCloseTo(30, 9);
    expect(r.ze).toBeCloseTo(3, 9);
    expect(r.points[0]).toEqual({ z: 0, e: 30 });
  });

  it('gradin 1,5 : ordonnees 36 et 24, z_e = 3,3 m', () => {
    const r = redistribuer(triangle, 6, [[0, 1.5], [0.5, 1.5], [0.5, 1], [1, 1]]);
    expect(r.niveau).toBeCloseTo(24, 9);
    [36, 36, 24, 24].forEach((x, i) => expect(r.points[i].e).toBeCloseTo(x, 9));
    [0, 3, 3, 6].forEach((x, i) => expect(r.points[i].z).toBeCloseTo(x, 9));
    expect(r.points.length).toBe(4);
    expect(r.ze).toBeCloseTo(3.3, 9);
  });

  it('ne compte que la partie au-dessus de H', () => {
    const r = redistribuer([{ z: 0, e: 0 }, { z: 6, e: 60 }, { z: 8, e: 80 }], 6, [[0, 1], [1, 1]]);
    expect(r.E).toBeCloseTo(180, 9);
  });

  it('leve sur un polygone qui ne va pas de 0 a 1, ou d aire nulle', () => {
    expect(() => redistribuer(triangle, 6, [[0, 1], [0.8, 1]])).toThrow(/polygone/i);
    expect(() => redistribuer(triangle, 6, [[0, 0], [1, 0]])).toThrow(/polygone/i);
    expect(() => redistribuer(triangle, 6, [[0, 1], [0.6, 1], [0.4, 1], [1, 1]])).toThrow(/polygone/i);
  });
});

describe('pousseeMinimale : EAB R 4, paragraphes 3 et 4', () => {
  const argile = (c: number, phi: number): DonneesDiagramme => ({
    H: 6,
    couches: [{ h: 6, gamma: 20, gammaSat: 20, drainage: 'draine', phi: phi * D, c }],
    zw: null,
    mode: 'actif',
    methode: 'rankine',
  });

  it('argile phi 25, c 20 : 33,21 kN/m classique, 78,28 kN/m minimale, retenue', () => {
    const r = pousseeMinimale(argile(20, 25), 40 * D);
    expect(r.couches[0].Eclassique).toBeCloseTo(33.212, 2);
    expect(r.couches[0].Eminimale).toBeCloseTo(78.2795, 3);
    expect(r.couches[0].retenue).toBe('minimale');
    const E = r.points.reduce((s, p, i) => (i === 0 ? 0 : s + ((p.e + r.points[i - 1].e) / 2) * (p.z - r.points[i - 1].z)), 0);
    expect(E).toBeCloseTo(78.2795, 3);
    expect(r.source).toContain('R 4');
  });

  it('cohesion faible : la classique gouverne', () => {
    // c = 2 : z_c = 4 tan 32,5 / (0,405858 x 20) = 0,31394 m ; E = 4,05858 x 5,68606² = 131,22 kN/m > 78,28.
    const r = pousseeMinimale(argile(2, 25), 40 * D);
    expect(r.couches[0].Eclassique).toBeCloseTo(131.22, 1);
    expect(r.couches[0].retenue).toBe('classique');
  });

  it('sable sans cohesion : sans objet', () => {
    const r = pousseeMinimale(argile(0, 30), 40 * D);
    expect(r.couches[0].retenue).toBe('sans-objet');
    expect(r.couches[0].Eminimale).toBe(r.couches[0].Eclassique);
  });

  it('par couche : sable puis argile, chacune compare a part', () => {
    // Sable 3 m (phi 30, K 1/3) sur argile 3 m (phi 25, c 20).
    const d: DonneesDiagramme = {
      H: 6,
      couches: [
        { h: 3, gamma: 20, gammaSat: 20, drainage: 'draine', phi: 30 * D, c: 0 },
        { h: 3, gamma: 20, gammaSat: 20, drainage: 'draine', phi: 25 * D, c: 20 },
      ],
      zw: null,
      mode: 'actif',
      methode: 'rankine',
    };
    const r = pousseeMinimale(d, 40 * D);
    // Sable : 1/2 x 1/3 x 20 x 9 = 30 kN/m.
    expect(r.couches[0].Eclassique).toBeCloseTo(30, 9);
    expect(r.couches[0].retenue).toBe('sans-objet');
    // Argile : sv de 60 a 120 ; classique e = 0,405858 sv - 25,4828 : -1,13 (fissure) a 23,22 ;
    // z0 = 3 + (25,4828/0,405858 - 60)/20 = 3,13937 ; E = 23,2202 x 2,86063 / 2 = 33,212.
    expect(r.couches[1].Eclassique).toBeCloseTo(33.212, 2);
    // Minimale : 0,217443 x (60 + 120) / 2 x 3 = 58,710.
    expect(r.couches[1].Eminimale).toBeCloseTo(58.710, 2);
    expect(r.couches[1].retenue).toBe('minimale');
  });

  it('couche non drainee : K(phi_eq) x (sigma_v,tot + q)', () => {
    const d: DonneesDiagramme = {
      H: 4,
      couches: [{ h: 4, gamma: 18, gammaSat: 18, drainage: 'non_draine', cu: 30 }],
      zw: null,
      q: 10,
      mode: 'actif',
      methode: 'rankine',
    };
    const r = pousseeMinimale(d, 40 * D);
    // 04/12/2026 : comparaison sans la surcharge (EAB R 4 : poids propre et cohesion ; R 6, 4 : surcharge a part).
    // Classique : e = sv - 60 >= 0 : nulle jusqu a 60/18 = 3,3333 m, 12 kPa au pied ; E = 12 x 0,6667 / 2 = 4,000.
    expect(r.couches[0].Eclassique).toBeCloseTo(4.0, 2);
    // Minimale : 0,217443 x 72 / 2 x 4 = 31,312.
    expect(r.couches[0].Eminimale).toBeCloseTo(31.312, 2);
    expect(r.couches[0].retenue).toBe('minimale');
    // Ordonnee au pied : 0,217443 x 72 + q (K = 1 en non drainee).
    expect(r.points[r.points.length - 1].e).toBeCloseTo(0.217443 * 72 + 10, 3);
  });

  it('non drainee sous la nappe : contraintes effectives, eau a part (EAB R 94 et R 95, 3)', () => {
    // 04/12/2026. Argile c_u = 30, gamma = gamma_sat = 18, nappe en surface : sigma'_v = 8 z, u = 10 z.
    // Classique EAB : e_a = max(sigma'_v - 2 c_u, 0) = 0 sur 4 m (8 z < 60) : E = 0.
    // Minimale : K_a(40°) sigma'_v ; E = 0,217443 x 8 x 4² / 2 = 13,916 : retenue. Ordonnee au pied :
    // 0,217443 x 32 + 40 (eau comptee dans e, comme le diagramme non draine) = 46,958, jamais sous l'eau seule.
    const d: DonneesDiagramme = {
      H: 4,
      couches: [{ h: 4, gamma: 18, gammaSat: 18, drainage: 'non_draine', cu: 30 }],
      zw: 0,
      mode: 'actif',
      methode: 'rankine',
    };
    const r = pousseeMinimale(d, 40 * D);
    expect(r.couches[0].Eclassique).toBeCloseTo(0, 6);
    expect(r.couches[0].Eminimale).toBeCloseTo(13.916, 2);
    expect(r.couches[0].retenue).toBe('minimale');
    expect(r.points[r.points.length - 1].e).toBeCloseTo(0.217443 * 32 + 40, 3);
    // c_u = 5 : E_classique = int de 1,25 a 4 de (8 z - 10) = 30,25 > 13,916 : classique retenue,
    // e = max(8 z - 10, 0) + 10 z ; a 4 m : 62 ; a 1 m : 10 (l'eau, la terre etant nulle).
    const c = pousseeMinimale({ ...d, couches: [{ h: 4, gamma: 18, gammaSat: 18, drainage: 'non_draine', cu: 5 }] }, 40 * D);
    expect(c.couches[0].Eclassique).toBeCloseTo(30.25, 2);
    expect(c.couches[0].retenue).toBe('classique');
    expect(c.points[c.points.length - 1].e).toBeCloseTo(62, 6);
    const e1 = c.points.find((p) => Math.abs(p.z - 1) < 1e-9);
    const avant = c.points.filter((p) => p.z <= 1).pop()!;
    const apres = c.points.find((p) => p.z >= 1)!;
    const a1 = e1 ? e1.e : avant.e + ((apres.e - avant.e) * (1 - avant.z)) / (apres.z - avant.z);
    expect(a1).toBeCloseTo(10, 6);
  });

  it('surcharge : comparaison sans elle, puis ajoutee avec K_a(phi_k) (R 6, 4)', () => {
    // Minimale retenue (c = 20) : au pied, K_a(40°) x 120 + K_a(25°) x 10 = 26,093 + 4,0586.
    const m = pousseeMinimale({ ...argile(20, 25), q: 10 }, 40 * D);
    expect(m.couches[0].retenue).toBe('minimale');
    expect(m.couches[0].Eminimale).toBeCloseTo(78.2795, 3);
    expect(m.points[m.points.length - 1].e).toBeCloseTo(0.217443 * 120 + 0.405858 * 10, 3);
    // Classique retenue (c = 2) : en tete, la traction (-2,548) ne compense pas la surcharge : K_a q = 4,0586.
    const c = pousseeMinimale({ ...argile(2, 25), q: 10 }, 40 * D);
    expect(c.couches[0].retenue).toBe('classique');
    expect(c.points[0].e).toBeCloseTo(0.405858 * 10, 3);
    expect(c.points[c.points.length - 1].e).toBeCloseTo(0.405858 * 130 - 2 * Math.sqrt(0.405858) * 2, 3);
  });

  it('leve hors poussee active et sur phi_eq hors bornes', () => {
    expect(() => pousseeMinimale({ ...argile(20, 25), mode: 'repos' }, 40 * D)).toThrow(/active/);
    expect(() => pousseeMinimale(argile(20, 25), 0)).toThrow(/équivalent/);
    expect(() => pousseeMinimale(argile(20, 25), 95 * D)).toThrow(/équivalent/);
  });
});

describe('enveloppeCompactage', () => {
  it('max(e, e_c) jusqu a z_c, avec le point d intersection', () => {
    const r = enveloppeCompactage([{ z: 0, e: 0 }, { z: 6, e: 60 }], 25, 4);
    expect(r).toEqual([
      { z: 0, e: 25 },
      { z: 2.5, e: 25 },
      { z: 6, e: 60 },
    ]);
  });

  it('saut a z_c quand la pression y reste inferieure a e_c', () => {
    const r = enveloppeCompactage([{ z: 0, e: 0 }, { z: 6, e: 60 }], 25, 2);
    expect(r).toEqual([
      { z: 0, e: 25 },
      { z: 2, e: 25 },
      { z: 2, e: 20 },
      { z: 6, e: 60 },
    ]);
  });

  it('e_c nul : diagramme inchange ; e_c negatif : erreur', () => {
    expect(enveloppeCompactage([{ z: 0, e: 0 }, { z: 6, e: 60 }], 0, 3)).toEqual([{ z: 0, e: 0 }, { z: 6, e: 60 }]);
    expect(() => enveloppeCompactage([{ z: 0, e: 0 }], -1, 3)).toThrow(/compactage/);
  });
});
