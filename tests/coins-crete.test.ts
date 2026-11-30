// Etape 15, T-A2 : la crete quelconque (talus, bermes) est couverte par les coins d'essai existants
// (`coinCritique`, `repartitionCoin`). Ces tests fixent les cas de reference, valeurs ecrites en clair.
import { describe, expect, it } from 'vitest';
import { coinCritique, repartitionCoin, type DonneesCoin } from '../src/index';

const D = Math.PI / 180;

/** Coulomb, dos vertical, terre-plein incline de beta, frottement delta : Ka = cos²φ / (cosδ (1+r)²),
 *  r = sqrt(sin(φ+δ) sin(φ-β) / (cosδ cosβ)) ; P = ½ γ H² Ka (resultante, inclinee de delta). */
function coulombVertical(gamma: number, H: number, phiDeg: number, deltaDeg: number, betaDeg: number): number {
  const phi = phiDeg * D, delta = deltaDeg * D, beta = betaDeg * D;
  const r = Math.sqrt((Math.sin(phi + delta) * Math.sin(phi - beta)) / (Math.cos(delta) * Math.cos(beta)));
  const Ka = Math.cos(phi) ** 2 / (Math.cos(delta) * (1 + r) ** 2);
  return 0.5 * gamma * H * H * Ka;
}

const horiz: DonneesCoin = {
  H: 6, lambda: 0, terrain: [{ x: 0, y: 6 }], gamma: 20, phi: 30 * D, c: 0, delta: 0, mode: 'actif',
};

describe('coins d\'essai, crete quelconque', () => {
  it('surface horizontale, delta = 0 : P = 120 kN/m, theta = 60, point a H/3', () => {
    const r = coinCritique(horiz);
    expect(Math.abs(r.P - 120) / 120).toBeLessThan(1e-3);       // ½ x 20 x 36 x 1/3
    expect(Math.abs(r.theta / D - 60)).toBeLessThanOrEqual(0.5);
    const rep = repartitionCoin(horiz, 40);
    expect(Math.abs(rep.PhTotal - 120) / 120).toBeLessThan(2e-3);
    expect(Math.abs((6 - rep.zPh) - 2) / 2).toBeLessThan(0.01);  // zPh compte depuis la tete
  });

  it('talus plan beta = 15, delta = 20 : Coulomb a 0,2 %', () => {
    const t = Math.tan(15 * D);
    const r = coinCritique({ ...horiz, delta: 20 * D, terrain: [{ x: 0, y: 6 }, { x: 100, y: 6 + 100 * t }] });
    const ref = coulombVertical(20, 6, 30, 20, 15);
    expect(Math.abs(r.P - ref) / ref).toBeLessThan(2e-3);
  });

  it('surcharge uniforme q : P = ½γH²Ka + qHKa', () => {
    const r = coinCritique({ ...horiz, bandes: [{ x0: 0, x1: 1000, q: 30 }] });
    const ref = 120 + (30 * 6) / 3;
    expect(Math.abs(r.P - ref) / ref).toBeLessThan(1e-3);
  });

  it('crete brisee (talus 1V:2H sur 4 m puis palier) : entre horizontal et talus infini ; bande lointaine sans effet', () => {
    const brisee: DonneesCoin = { ...horiz, terrain: [{ x: 0, y: 6 }, { x: 4, y: 8 }, { x: 30, y: 8 }] };
    const r = coinCritique(brisee);
    expect(r.P).toBeGreaterThan(120);
    expect(r.P).toBeLessThan(coulombVertical(20, 6, 30, 0, Math.atan(0.5) / D));
    const loin = coinCritique({ ...brisee, bandes: [{ x0: 100, x1: 110, q: 50 }] });
    expect(loin.P).toBeCloseTo(r.P, 9);
  });
});
