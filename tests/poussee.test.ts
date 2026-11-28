// Lot G5 : moteur commun de poussee et de butee. Valeurs a la main ou recoupements entre methodes.
import { describe, expect, it } from 'vitest';
import {
  coinCritique,
  diagrammePression,
  kAnnexe,
  kCoulomb,
  kNonDraine,
  kRankine,
  kRankineIncline,
  kRepos,
  repartitionCoin,
  type DonneesCoin,
} from '../src/index';

const D = Math.PI / 180;

describe('coefficients', () => {
  it('Rankine : 1/3 et 3 pour phi = 30', () => {
    expect(kRankine(30 * D)).toBeCloseTo(1 / 3, 12);
    expect(kRankine(30 * D, 'passif')).toBeCloseTo(3, 12);
    expect(kRankine(20 * D)).toBeCloseTo(Math.tan(35 * D) ** 2, 12);
  });

  it('Rankine incline : formule a la main, beta = 0 redonne Rankine, talus trop raide refuse', () => {
    const cb = Math.cos(20 * D);
    const r = Math.sqrt(cb * cb - Math.cos(30 * D) ** 2);
    expect(kRankineIncline(30 * D, 20 * D)).toBeCloseTo((cb - r) / (cb + r), 12);
    expect(kRankineIncline(30 * D, 20 * D)).toBeCloseTo(0.44079, 4);
    expect(kRankineIncline(30 * D, 20 * D, 'passif')).toBeCloseTo((cb + r) / (cb - r), 12);
    expect(kRankineIncline(30 * D, 0)).toBe(kRankine(30 * D));
    expect(() => kRankineIncline(30 * D, 35 * D)).toThrow(/talus/);
  });

  it('Coulomb : Rankine sans frottement ni inclinaison ; 0,297 pour phi 30 delta 20 (tables)', () => {
    const g = { phi: 30 * D, delta: 0, beta: 0, lambda: 0 };
    expect(kCoulomb(g)).toBeCloseTo(1 / 3, 12);
    expect(kCoulomb(g, 'passif')).toBeCloseTo(3, 12);
    expect(kCoulomb({ ...g, delta: 20 * D })).toBeCloseTo(0.2973, 4);
  });

  it('annexe D : Rankine pour delta = 0 ; poussee qui baisse et butee qui monte avec delta', () => {
    expect(kAnnexe(30 * D, 0)).toBeCloseTo(1 / 3, 12);
    expect(kAnnexe(30 * D, 0, 'passif')).toBeCloseTo(3, 12);
    expect(kAnnexe(30 * D, 20 * D)).toBeLessThan(1 / 3);
    expect(kAnnexe(30 * D, 20 * D, 'passif')).toBeGreaterThan(3);
    // Butee de l'annexe (spirale) au-dessous de Coulomb (plan) pour delta eleve.
    expect(kAnnexe(30 * D, 20 * D, 'passif')).toBeLessThan(kCoulomb({ phi: 30 * D, delta: 20 * D, beta: 0, lambda: 0 }, 'passif'));
  });

  it('non draine D.9 et repos', () => {
    expect(kNonDraine(0)).toBe(2);
    expect(kNonDraine(1)).toBeCloseTo(1 + Math.PI / 2, 12);
    expect(() => kNonDraine(1.2)).toThrow();
    expect(kRepos(30 * D)).toBeCloseTo(0.5, 12);
    expect(kRepos(30 * D, 4)).toBeCloseTo(1, 12);
    expect(kRepos(30 * D, 1, 10 * D)).toBeCloseTo(0.5 * (1 + Math.sin(10 * D)), 12);
  });
});

describe('diagramme sur un ecran vertical', () => {
  const sable = { h: 6, gamma: 18, gammaSat: 20, drainage: 'draine' as const, phi: 30 * D, c: 0 };

  it('sable sec, surcharge : resultante et point d application a la main', () => {
    const r = diagrammePression({ H: 6, couches: [sable], zw: null, q: 10, mode: 'actif', methode: 'rankine' });
    expect(r.Ph).toBeCloseTo(108 + 20, 9);
    expect(r.zPh).toBeCloseTo((108 * 4 + 20 * 3) / 128, 9);
    expect(r.Peau).toBe(0);
    expect(r.fissures).toEqual([]);
  });

  it('nappe a 2 m : terres effectives et eau a part', () => {
    const r = diagrammePression({ H: 6, couches: [sable], zw: 2, q: 10, mode: 'actif', methode: 'rankine' });
    const e0 = 10 / 3;
    const e2 = 46 / 3;
    const e6 = 86 / 3;
    expect(r.Ph).toBeCloseTo(((e0 + e2) / 2) * 2 + ((e2 + e6) / 2) * 4, 9);
    expect(r.Peau).toBeCloseTo(80, 9);
    expect(r.zPeau).toBeCloseTo(2 + (2 / 3) * 4, 9);
  });

  it('argile drainee : fissure de traction z_c = 2c / (gamma racine Ka)', () => {
    const Ka = Math.tan(35 * D) ** 2;
    const r = diagrammePression({
      H: 6,
      couches: [{ h: 6, gamma: 18, gammaSat: 18, drainage: 'draine', phi: 20 * D, c: 10 }],
      zw: null,
      mode: 'actif',
      methode: 'rankine',
    });
    const zc = 20 / (18 * Math.sqrt(Ka));
    expect(r.fissures[0]).toBeCloseTo(zc, 9);
    expect(r.Ph).toBeCloseTo(0.5 * (Ka * 18 * 6 - 20 * Math.sqrt(Ka)) * (6 - zc), 9);
    expect(r.avertissements.length).toBeGreaterThan(0);
  });

  it('argile non drainee : e = sigma_v - 2 c_u, fissure a 2 c_u / gamma', () => {
    const r = diagrammePression({
      H: 6,
      couches: [{ h: 6, gamma: 18, gammaSat: 18, drainage: 'non_draine', cu: 20 }],
      zw: null,
      mode: 'actif',
      methode: 'rankine',
    });
    expect(r.fissures[0]).toBeCloseTo(40 / 18, 9);
    expect(r.Ph).toBeCloseTo(0.5 * (108 - 40) * (6 - 40 / 18), 9);
  });

  it('butee de Rankine et repos', () => {
    expect(diagrammePression({ H: 6, couches: [sable], zw: null, mode: 'passif', methode: 'rankine' }).Ph).toBeCloseTo(972, 9);
    expect(diagrammePression({ H: 6, couches: [sable], zw: null, mode: 'repos', methode: 'rankine' }).Ph).toBeCloseTo(0.5 * 0.5 * 18 * 36, 9);
  });

  it('deux couches : saut de pression a l interface', () => {
    const r = diagrammePression({
      H: 6,
      couches: [
        { h: 2, gamma: 18, gammaSat: 18, drainage: 'draine', phi: 30 * D, c: 0 },
        { h: 4, gamma: 18, gammaSat: 18, drainage: 'draine', phi: 20 * D, c: 0 },
      ],
      zw: null,
      mode: 'actif',
      methode: 'rankine',
    });
    const K1 = 1 / 3;
    const K2 = Math.tan(35 * D) ** 2;
    const a = r.points.filter((p) => Math.abs(p.z - 2) < 1e-12).map((p) => p.e);
    expect(a).toEqual([expect.closeTo(K1 * 36, 9), expect.closeTo(K2 * 36, 9)]);
    expect(r.Ph).toBeCloseTo(0.5 * K1 * 36 * 2 + ((K2 * 36 + K2 * 108) / 2) * 4, 9);
  });

  it('Rankine incline et Coulomb : composante horizontale', () => {
    const K = kRankineIncline(30 * D, 15 * D);
    const r = diagrammePression({ H: 6, couches: [sable], zw: null, mode: 'actif', methode: 'rankine', beta: 15 * D });
    expect(r.Ph).toBeCloseTo(0.5 * K * 18 * 36 * Math.cos(15 * D) ** 2, 9);
    const Kc = kCoulomb({ phi: 30 * D, delta: 20 * D, beta: 0, lambda: 0 });
    const c = diagrammePression({ H: 6, couches: [{ ...sable, delta: 20 * D }], zw: null, mode: 'actif', methode: 'coulomb' });
    expect(c.Ph).toBeCloseTo(0.5 * Kc * 18 * 36 * Math.cos(20 * D), 9);
    expect(c.Pv).toBeCloseTo(0.5 * Kc * 18 * 36 * Math.sin(20 * D), 9);
  });

  it('annexe D : meme K que kAnnexe ; terre-plein incline refuse', () => {
    const r = diagrammePression({ H: 6, couches: [{ ...sable, delta: 20 * D }], zw: null, mode: 'actif', methode: 'annexe' });
    expect(r.K[0]).toBeCloseTo(kAnnexe(30 * D, 20 * D), 12);
    expect(() => diagrammePression({ H: 6, couches: [sable], zw: null, mode: 'actif', methode: 'annexe', beta: 0.1 })).toThrow(/Annexe/);
  });
});

describe('coins d essai (Culmann)', () => {
  const H = 5;
  const base: DonneesCoin = {
    H,
    lambda: 0,
    terrain: [{ x: 0, y: H }],
    gamma: 18,
    phi: 30 * D,
    c: 0,
    delta: 0,
    mode: 'actif',
  };

  it('terre-plein horizontal, ecran lisse : Rankine, plan a 45 + phi/2', () => {
    const r = coinCritique(base);
    expect(r.P).toBeCloseTo(0.5 * (1 / 3) * 18 * H * H, 6);
    expect(r.theta).toBeCloseTo(60 * D, 4);
    expect(r.courbe.length).toBeGreaterThan(100);
  });

  for (const [beta, delta, lambda] of [
    [0, 20, 0],
    [10, 20, 0],
    [15, 10, 10],
    [15, 10, -10],
    [-10, 15, 5],
  ] as const) {
    it(`terre-plein plan : Coulomb actif (beta ${beta}, delta ${delta}, lambda ${lambda})`, () => {
      const tete = { x: H * Math.tan(lambda * D), y: H };
      const d: DonneesCoin = {
        ...base,
        lambda: lambda * D,
        delta: delta * D,
        terrain: [tete, { x: tete.x + 200, y: H + 200 * Math.tan(beta * D) }],
      };
      const K = kCoulomb({ phi: 30 * D, delta: delta * D, beta: beta * D, lambda: lambda * D });
      expect(coinCritique(d).P).toBeCloseTo(0.5 * K * 18 * H * H, 5);
    });
  }

  it('butee : Coulomb passif (delta 10, lambda 0)', () => {
    const d: DonneesCoin = { ...base, delta: 10 * D, mode: 'passif' };
    const K = kCoulomb({ phi: 30 * D, delta: 10 * D, beta: 0, lambda: 0 }, 'passif');
    expect(coinCritique(d).P).toBeCloseTo(0.5 * K * 18 * H * H, 4);
  });

  it('charge lineique : maximum de (W + V) tan(theta - phi) a la main', () => {
    const V = 50;
    const x = 1;
    let best = 0;
    for (let i = 1; i < 200000; i += 1) {
      const t = (Math.PI / 2) * (i / 200000);
      const W = 0.5 * 18 * H * H / Math.tan(t);
      const dedans = H / Math.tan(t) >= x;
      best = Math.max(best, (W + (dedans ? V : 0)) * Math.tan(t - 30 * D));
    }
    const r = coinCritique({ ...base, lineiques: [{ x, V }] });
    expect(r.P).toBeCloseTo(best, 3);
    expect(r.charges).toBe(V);
  });

  it('charge en bande : seule la partie dans le coin compte', () => {
    const r = coinCritique({ ...base, bandes: [{ x0: 0, x1: 100, q: 10 }] });
    // Bande infinie = surcharge uniforme : P = ½ Ka gamma H² + Ka q H.
    expect(r.P).toBeCloseTo(0.5 * (1 / 3) * 18 * H * H + (1 / 3) * 10 * H, 5);
  });

  it('non draine, ecran lisse : P = ½ gamma H² - 2 c_u H, plan a 45', () => {
    const r = coinCritique({ ...base, phi: 0, c: 10 });
    expect(r.P).toBeCloseTo(0.5 * 18 * H * H - 2 * 10 * H, 5);
    expect(r.theta).toBeCloseTo(45 * D, 3);
  });

  it('terre-plein irregulier : polygone du coin ferme sur le terrain', () => {
    const d: DonneesCoin = { ...base, terrain: [{ x: 0, y: H }, { x: 2, y: H + 1 }, { x: 6, y: H + 1 }, { x: 8, y: H + 2 }] };
    const r = coinCritique(d);
    expect(r.coin[0]).toEqual({ x: 0, y: 0 });
    expect(r.coin[1]).toEqual({ x: 0, y: H });
    const s = r.coin[r.coin.length - 1];
    expect(s.y).toBeCloseTo(s.x * Math.tan(r.theta), 9);
    expect(r.P).toBeGreaterThan(coinCritique(base).P);
  });

  it('repartition : triangle de Rankine, resultante aux deux tiers', () => {
    const r = repartitionCoin(base, 40);
    expect(r.PhTotal).toBeCloseTo(0.5 * (1 / 3) * 18 * H * H, 4);
    expect(r.zPh).toBeCloseTo((2 / 3) * H, 2);
    expect(r.eh[r.eh.length - 1]).toBeCloseTo((1 / 3) * 18 * H * (1 - 0.5 / 40), 1);
  });

  it('refus : premier point du terrain hors de la tete, abscisses non croissantes', () => {
    expect(() => coinCritique({ ...base, terrain: [{ x: 1, y: H }] })).toThrow(/tête/);
    expect(() => coinCritique({ ...base, terrain: [{ x: 0, y: H }, { x: 0, y: H + 1 }] })).toThrow(/croître/);
  });
});
