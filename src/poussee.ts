/**
 * Poussee et butee des terres : moteur commun de la suite (lot G5). Noyau pur.
 *
 * Unites : m, kN, kPa, kN/m3. Angles en radians.
 *
 * Trois etages :
 *   1. coefficients : Rankine (terre-plein horizontal ou incline), Coulomb (parement et terre-plein
 *      inclines, frottement delta), EN 1997 annexe C de la 1re generation et annexe D de
 *      l'EN 1997-3:2025 (parement vertical, terre-plein horizontal), non draine (D.9), repos ;
 *   2. diagramme de pression sur un ecran vertical : couches, nappe, surcharge, cohesion et
 *      fissure de traction ;
 *   3. coins d'essai (methode de Culmann, numerique) : terre-plein quelconque, charges lineiques
 *      et en bande, parement incline, cohesion et adherence ; repartition par derivation de la
 *      poussee le long du parement.
 * Plus les charges en bande sur un ecran (Boussinesq, coin de poussee), reprises des parois.
 */

const EPS = 1e-12;

function verifierAngle(v: number, nom: string, min: number, max: number): void {
  if (!(Number.isFinite(v) && v > min - EPS && v < max + EPS)) {
    throw new Error(`${nom} doit être compris entre ${min} et ${max} (rad).`);
  }
}

function positif(v: number, nom: string, unite: string): void {
  if (!(Number.isFinite(v) && v > 0)) throw new Error(`${nom} doit être un nombre strictement positif (${unite}).`);
}

function positifOuNul(v: number, nom: string, unite: string): void {
  if (!(Number.isFinite(v) && v >= 0)) throw new Error(`${nom} doit être un nombre positif ou nul (${unite}).`);
}

export type ModePoussee = 'actif' | 'passif';

// -------------------------------------------------------------------------------------------------
// 1. Coefficients
// -------------------------------------------------------------------------------------------------

/** Rankine, ecran vertical lisse, terre-plein horizontal : tan²(45° -/+ phi/2). */
export function kRankine(phi: number, mode: ModePoussee = 'actif'): number {
  verifierAngle(phi, "L'angle de frottement", 0, Math.PI / 2);
  const s = Math.sin(phi);
  return mode === 'actif' ? (1 - s) / (1 + s) : (1 + s) / (1 - s);
}

/**
 * Rankine, terre-plein incline de beta (|beta| <= phi), ecran vertical : contrainte parallele au
 * terre-plein. K' = (cos b -/+ sqrt(cos² b - cos² phi)) / (cos b +/- sqrt(cos² b - cos² phi)) ;
 * la poussee vaut ½ K' gamma H² cos b, inclinee de beta (composante horizontale ½ K' gamma H² cos² b).
 * beta = 0 redonne `kRankine`.
 */
export function kRankineIncline(phi: number, beta: number, mode: ModePoussee = 'actif'): number {
  verifierAngle(phi, "L'angle de frottement", 0, Math.PI / 2);
  if (beta === 0) return kRankine(phi, mode);
  if (Math.abs(beta) > phi + EPS) throw new Error("Le talus ne peut pas être plus raide que l'angle de frottement (Rankine).");
  const cb = Math.cos(beta);
  const r = Math.sqrt(Math.max(0, cb * cb - Math.cos(phi) ** 2));
  return mode === 'actif' ? (cb - r) / (cb + r) : (cb + r) / (cb - r);
}

export interface GeometrieCoulomb {
  /** Angle de frottement du sol (rad). */
  phi: number;
  /** Frottement sol-ecran (rad), positif : la poussee est inclinee vers le bas, la butee vers le haut. */
  delta: number;
  /** Inclinaison du terre-plein sur l'horizontale (rad), positive en montant depuis l'ecran. */
  beta: number;
  /**
   * Inclinaison du parement sur la verticale (rad), positive quand le parement penche vers le
   * remblai (la tete est du cote du remblai, le sol surplombe le pied).
   */
  lambda: number;
}

/**
 * Coulomb (coin plan) : P = ½ K gamma H², H hauteur verticale du parement, P inclinee de delta sur
 * la normale au parement. Formule de Coulomb et de Muller-Breslau ; les coins d'essai
 * (`coinCritique`) la redonnent pour un terre-plein plan sans charge.
 */
export function kCoulomb(g: GeometrieCoulomb, mode: ModePoussee = 'actif'): number {
  const { phi, delta, beta, lambda } = g;
  verifierAngle(phi, "L'angle de frottement", 0, Math.PI / 2);
  verifierAngle(delta, 'Le frottement sol-écran', 0, phi);
  // Convention de la formule : t = inclinaison du dos sur la verticale, positive quand le dos
  // s'ecarte du remblai ; ici lambda > 0 rapproche la tete du remblai, donc t = -lambda.
  const t = -lambda;
  if (mode === 'actif') {
    if (beta > phi + EPS) throw new Error("Le talus ne peut pas être plus raide que l'angle de frottement (Coulomb).");
    const num = Math.cos(phi - t) ** 2;
    const r = Math.sqrt((Math.sin(phi + delta) * Math.sin(phi - beta)) / (Math.cos(t + delta) * Math.cos(t - beta)));
    return num / (Math.cos(t) ** 2 * Math.cos(t + delta) * (1 + r) ** 2);
  }
  const num = Math.cos(phi + t) ** 2;
  const arg = (Math.sin(phi + delta) * Math.sin(phi + beta)) / (Math.cos(t - delta) * Math.cos(t - beta));
  const r = Math.sqrt(Math.max(0, arg));
  if (r >= 1) throw new Error('Butée de Coulomb non définie pour ces angles (racine supérieure à 1).');
  return num / (Math.cos(t) ** 2 * Math.cos(t - delta) * (1 - r) ** 2);
}

/**
 * EN 1997-3:2025 annexe D, D.1 a D.6 (meme procedure que l'annexe C de l'EN 1997-1:2004), parement
 * vertical, terre-plein horizontal (alpha = beta = lambda = 0) : coefficient K_q de la composante
 * normale ET tangentielle (resultante), delta >= 0 en poussee comme en butee. Repris des parois.
 */
export function kAnnexe(phi: number, delta: number, mode: ModePoussee = 'actif'): number {
  verifierAngle(phi, "L'angle de frottement", 0, Math.PI / 2);
  verifierAngle(delta, 'Le frottement sol-écran', 0, phi);
  if (mode === 'actif') {
    const w = Math.asin(Math.sin(delta) / Math.sin(phi));
    const psi = (w - delta) / 2;
    return ((Math.cos(delta) - Math.sin(phi) * Math.cos(w)) / (1 + Math.sin(phi))) * Math.exp(-2 * psi * Math.tan(phi));
  }
  const d = -delta;
  const w = Math.asin(Math.sin(d) / Math.sin(phi));
  const psi = -(w + d) / 2;
  return ((Math.cos(d) + Math.sin(phi) * Math.cos(w)) / (1 - Math.sin(phi))) * Math.exp(2 * psi * Math.tan(phi));
}

/** Terme de cohesion de l'annexe D : K_c = (1 / cos delta - K_q) / tan phi (actif), (K_q - 1 / cos delta) / tan phi (passif). */
export function kcAnnexe(phi: number, delta: number, Kq: number, mode: ModePoussee = 'actif'): number {
  return mode === 'actif' ? (1 / Math.cos(delta) - Kq) / Math.tan(phi) : (Kq - 1 / Math.cos(delta)) / Math.tan(phi);
}

/** D.9, conditions non drainees : K_ac,u = K_pc,u = 1 + asin(x) + cos(asin(x)), x = a / c_u dans [0 ; 1]. */
export function kNonDraine(x: number): number {
  if (!(Number.isFinite(x) && x >= 0 && x <= 1)) throw new Error("Le rapport d'adhérence a/c_u doit être compris entre 0 et 1.");
  return 1 + Math.asin(x) + Math.cos(Math.asin(x));
}

/**
 * Repos : K0 = (1 - sin phi) sqrt(OCR) (EN 1997-1:2004, 9.5.2), multiplie par (1 + sin beta) pour
 * un terre-plein incline (beta <= phi).
 */
export function kRepos(phi: number, OCR = 1, beta = 0): number {
  verifierAngle(phi, "L'angle de frottement", 0, Math.PI / 2);
  positif(OCR, 'Le rapport de surconsolidation OCR', '-');
  if (Math.abs(beta) > phi + EPS) throw new Error("Le talus ne peut pas être plus raide que l'angle de frottement (repos).");
  return (1 - Math.sin(phi)) * Math.sqrt(OCR) * (1 + Math.sin(beta));
}

/**
 * Angle sur l'horizontale du plan de glissement actif de Coulomb (ecran vertical, terre-plein
 * horizontal) : maximum de cot(t) sin(t - phi) / cos(t - phi - delta). Repris des parois.
 */
export function angleGlissementActif(phi: number, delta: number): number {
  if (phi <= 0) return Math.PI / 4;
  const f = (t: number): number => Math.sin(t - phi) / Math.tan(t) / Math.cos(t - phi - delta);
  let a = phi + 1e-9;
  let b = Math.PI / 2 - 1e-9;
  const r = (Math.sqrt(5) - 1) / 2;
  for (let k = 0; k < 100; k += 1) {
    const x1 = b - r * (b - a);
    const x2 = a + r * (b - a);
    if (f(x1) < f(x2)) a = x1;
    else b = x2;
  }
  return (a + b) / 2;
}

// -------------------------------------------------------------------------------------------------
// Charges en bande sur un ecran (reprises des parois)
// -------------------------------------------------------------------------------------------------

/**
 * Pression horizontale d'une bande q (largeur b, bord a la distance a de l'ecran) a la profondeur z,
 * en elasticite : Boussinesq (facteur 1, ecran souple) ou doublee (facteur 2, ecran rigide).
 */
export function pressionBandeElastique(q: number, a: number, b: number, z: number, rigide: boolean): number {
  if (z <= 0) return 0;
  const t1 = Math.atan(a / z);
  const t2 = Math.atan((a + b) / z);
  const ang = t2 - t1;
  return ((rigide ? 2 : 1) * q * (ang - Math.sin(ang) * Math.cos(t1 + t2))) / Math.PI;
}

/**
 * Bande par coin de poussee : resultante Kah q b repartie uniformement entre les profondeurs
 * a tan(phi) et (a + b) tan(theta), theta angle du plan de glissement.
 */
export function pressionBandeCoin(q: number, a: number, b: number, z: number, Kah: number, phi: number, theta: number): number {
  const z1 = a * Math.tan(Math.max(phi, 0));
  const z2 = (a + b) * Math.tan(theta);
  if (z < z1 || z >= z2 || z2 <= z1) return 0;
  return (Kah * q * b) / (z2 - z1);
}

// -------------------------------------------------------------------------------------------------
// 2. Diagramme de pression sur un ecran vertical
// -------------------------------------------------------------------------------------------------

export type MethodeCoefficient = 'rankine' | 'coulomb' | 'annexe';

export type CouchePoussee =
  | {
      nom?: string;
      /** Epaisseur (m) ; la derniere couche peut etre plus epaisse que l'ecran. */
      h: number;
      gamma: number;
      gammaSat: number;
      drainage: 'draine';
      /** phi' et c' de calcul (rad, kPa). */
      phi: number;
      c: number;
      /** Frottement sol-ecran (rad), 0 par defaut. */
      delta?: number;
      /** Coefficient impose (remplace celui de la methode), ou absent. */
      K?: number;
    }
  | {
      nom?: string;
      h: number;
      gamma: number;
      gammaSat: number;
      drainage: 'non_draine';
      /** Cohesion non drainee de calcul (kPa). */
      cu: number;
      /** Rapport d'adherence a / c_u (0 par defaut). */
      adherence?: number;
    };

export interface DonneesDiagramme {
  /** Hauteur de l'ecran (m) : profondeur du bas du diagramme sous la surface. */
  H: number;
  couches: CouchePoussee[];
  /** Profondeur de la nappe sous la surface, ou null (m). */
  zw: number | null;
  gammaW?: number;
  /** Surcharge uniforme en surface (kPa). */
  q?: number;
  /** 'actif', 'passif' ou 'repos' (drainee seulement ; non drainee : contrainte totale au repos). */
  mode: ModePoussee | 'repos';
  methode: MethodeCoefficient;
  /** Terre-plein incline (rad), Rankine incline ou Coulomb ; 0 par defaut. */
  beta?: number;
  /** Rapport de surconsolidation pour le repos (1 par defaut). */
  OCR?: number;
}

export interface PointDiagramme {
  z: number;
  /** Contrainte verticale effective (kPa). */
  sv: number;
  /** Pression interstitielle (kPa). */
  u: number;
  /** Pression des terres (kPa), normale a l'ecran, effective en drainee, totale en non drainee. */
  e: number;
  /** Composantes horizontale et verticale de la pression des terres (kPa). */
  eh: number;
  ev: number;
  /** Pression de l'eau comptee a part (0 dans une couche non drainee : deja dans e). */
  eau: number;
}

export interface ResultatDiagramme {
  points: PointDiagramme[];
  /** Coefficient retenu par couche (null en non drainee). */
  K: (number | null)[];
  /** Profondeurs des fissures de traction (actif : la ou la pression s'annule). */
  fissures: number[];
  /** Resultantes horizontales (kN/m) et leurs profondeurs d'application (m sous la surface). */
  Ph: number;
  zPh: number;
  /** Resultante verticale des terres (kN/m), vers le bas en actif. */
  Pv: number;
  Peau: number;
  zPeau: number;
  avertissements: string[];
}

interface Coef {
  K: number;
  Kc: number;
  delta: number;
}

function coefficientCouche(c: Extract<CouchePoussee, { drainage: 'draine' }>, d: DonneesDiagramme, avert: Set<string>): Coef {
  const delta = c.delta ?? 0;
  const beta = d.beta ?? 0;
  if (d.mode === 'repos') {
    return { K: c.K ?? kRepos(c.phi, d.OCR ?? 1, beta), Kc: 0, delta: 0 };
  }
  const mode = d.mode;
  if (c.K !== undefined) {
    return { K: c.K, Kc: 2 * Math.sqrt(c.K), delta };
  }
  if (d.methode === 'rankine') {
    if (delta !== 0) avert.add('Rankine : le frottement sol-écran est ignoré (écran lisse).');
    const K = kRankineIncline(c.phi, beta, mode);
    if (beta !== 0) return { K: K * Math.cos(beta), Kc: 2 * Math.sqrt(K), delta: beta };
    return { K, Kc: 2 * Math.sqrt(K), delta: 0 };
  }
  if (d.methode === 'coulomb') {
    // P = ½ K gamma H² : la pression le long de la hauteur verticale vaut K sv, inclinee de delta.
    const K = kCoulomb({ phi: c.phi, delta, beta, lambda: 0 }, mode);
    if (c.c > 0) avert.add('Coulomb avec cohésion : terme 2 c √K de Rankine (approché).');
    return { K, Kc: 2 * Math.sqrt(K), delta };
  }
  if (beta !== 0) throw new Error("Annexe D : terre-plein horizontal seulement ; utiliser Coulomb pour un talus.");
  const K = kAnnexe(c.phi, delta, mode);
  return { K, Kc: kcAnnexe(c.phi, delta, K, mode), delta };
}

/**
 * Diagramme de pression sur un ecran vertical de hauteur H. Pression des terres normale a l'ecran
 * e = K (sv + q) -/+ Kc c (drainee), e = sv,tot + q -/+ K_c,u c_u (non drainee), inclinee de delta ;
 * en poussee, e >= 0 (fissure de traction la ou elle s'annulerait). Eau hydrostatique a part sous la
 * nappe dans les couches drainees.
 */
export function diagrammePression(d: DonneesDiagramme): ResultatDiagramme {
  positif(d.H, "La hauteur de l'écran", 'm');
  if (d.couches.length === 0) throw new Error('Aucune couche de sol.');
  const gw = d.gammaW ?? 10;
  const q = d.q ?? 0;
  positifOuNul(q, 'La surcharge', 'kPa');
  if (d.zw !== null) positifOuNul(d.zw, 'La profondeur de la nappe', 'm');
  for (const c of d.couches) {
    positif(c.h, "L'épaisseur de couche", 'm');
    positif(c.gamma, 'Le poids volumique', 'kN/m3');
    positif(c.gammaSat, 'Le poids volumique saturé', 'kN/m3');
    if (c.drainage === 'draine') {
      verifierAngle(c.phi, "L'angle de frottement", 0, Math.PI / 2);
      positifOuNul(c.c, 'La cohésion', 'kPa');
    } else positif(c.cu, 'La cohésion non drainée', 'kPa');
  }
  const avert = new Set<string>();
  const coefs = d.couches.map((c) => (c.drainage === 'draine' ? coefficientCouche(c, d, avert) : null));
  const actif = d.mode === 'actif';
  const signe = d.mode === 'passif' ? 1 : -1;

  // Profondeurs de coupure : sommets et bases de couches, nappe, H.
  const bornes: { z0: number; z1: number; i: number }[] = [];
  let z = 0;
  d.couches.forEach((c, i) => {
    const z0 = z;
    const z1 = i === d.couches.length - 1 ? Math.max(z + c.h, d.H) : z + c.h;
    z = z1;
    if (z0 < d.H) bornes.push({ z0, z1: Math.min(z1, d.H), i });
  });

  // Contraintes a une profondeur dans la couche i (sv effective, sv totale, u).
  const contraintes = (zz: number): { svTot: number; u: number } => {
    let s = 0;
    let haut = 0;
    for (let i = 0; i < d.couches.length && haut < zz; i += 1) {
      const c = d.couches[i];
      const bas = i === d.couches.length - 1 ? Infinity : haut + c.h;
      const fin = Math.min(bas, zz);
      if (d.zw === null || fin <= d.zw) s += c.gamma * (fin - haut);
      else if (haut >= d.zw) s += c.gammaSat * (fin - haut);
      else s += c.gamma * (d.zw - haut) + c.gammaSat * (fin - d.zw);
      haut = fin;
    }
    const u = d.zw === null ? 0 : gw * Math.max(0, zz - d.zw);
    return { svTot: s, u };
  };

  const point = (zz: number, i: number): PointDiagramme => {
    const c = d.couches[i];
    const { svTot, u } = contraintes(zz);
    if (c.drainage === 'non_draine') {
      const k = kNonDraine(c.adherence ?? 0);
      const brut = d.mode === 'repos' ? svTot + q : svTot + q + signe * k * c.cu;
      const e = actif ? Math.max(0, brut) : brut;
      return { z: zz, sv: svTot - u, u, e, eh: e, ev: 0, eau: 0 };
    }
    const k = coefs[i] as Coef;
    const sv = svTot - u;
    const brut = k.K * (sv + q) + signe * k.Kc * c.c;
    const e = actif ? Math.max(0, brut) : brut;
    return { z: zz, sv, u, e, eh: e * Math.cos(k.delta), ev: e * Math.sin(k.delta), eau: u };
  };

  const points: PointDiagramme[] = [];
  const fissures: number[] = [];
  for (const b of bornes) {
    // Sous-intervalles : coupure a la nappe.
    const coupes = [b.z0, b.z1];
    if (d.zw !== null && d.zw > b.z0 && d.zw < b.z1) coupes.splice(1, 0, d.zw);
    for (let k = 0; k + 1 < coupes.length; k += 1) {
      const p0 = point(coupes[k], b.i);
      const p1 = point(coupes[k + 1], b.i);
      points.push(p0);
      // Fissure de traction : pression brute qui change de signe dans l'intervalle (lineaire).
      if (actif) {
        const brut = (zz: number): number => {
          const c = d.couches[b.i];
          const { svTot, u } = contraintes(zz);
          if (c.drainage === 'non_draine') return svTot + q - kNonDraine(c.adherence ?? 0) * c.cu;
          const kk = coefs[b.i] as Coef;
          return kk.K * (svTot - u + q) - kk.Kc * c.c;
        };
        const b0 = brut(coupes[k]);
        const b1 = brut(coupes[k + 1]);
        if (b0 < 0 && b1 > 0) {
          const zc = coupes[k] + ((coupes[k + 1] - coupes[k]) * -b0) / (b1 - b0);
          fissures.push(zc);
          points.push(point(zc, b.i));
        }
      }
      points.push(p1);
    }
  }
  if (fissures.length > 0) avert.add('Fissure de traction : pression nulle au-dessus de z_c, sans eau dans la fissure.');
  if (d.couches.some((c) => c.drainage === 'non_draine') && d.zw !== null) {
    avert.add('Couches non drainées : contrainte totale, eau comprise dans la pression des terres.');
  }

  // Integrales par trapezes (exactes : morceaux lineaires).
  let Ph = 0;
  let Mh = 0;
  let Pv = 0;
  let Peau = 0;
  let Meau = 0;
  for (let k = 0; k + 1 < points.length; k += 1) {
    const a = points[k];
    const b = points[k + 1];
    const dz = b.z - a.z;
    if (dz <= 0) continue;
    const f = (x0: number, x1: number): [number, number] => [
      ((x0 + x1) / 2) * dz,
      (dz * (x0 * (2 * a.z + b.z) + x1 * (a.z + 2 * b.z))) / 6,
    ];
    const [ph, mh] = f(a.eh, b.eh);
    Ph += ph;
    Mh += mh;
    Pv += ((a.ev + b.ev) / 2) * dz;
    const [pw, mw] = f(a.eau, b.eau);
    Peau += pw;
    Meau += mw;
  }
  return {
    points,
    K: coefs.map((k) => (k ? k.K : null)),
    fissures,
    Ph,
    zPh: Ph !== 0 ? Mh / Ph : 0,
    Pv,
    Peau,
    zPeau: Peau !== 0 ? Meau / Peau : 0,
    avertissements: [...avert],
  };
}

// -------------------------------------------------------------------------------------------------
// 3. Coins d'essai (Culmann numerique)
// -------------------------------------------------------------------------------------------------

export interface Point2 {
  x: number;
  y: number;
}

export interface DonneesCoin {
  /** Hauteur verticale du parement (m). Pied en (0 ; 0), tete en (H tan lambda ; H). */
  H: number;
  /** Inclinaison du parement sur la verticale (rad), positive vers le remblai (x > 0). */
  lambda: number;
  /**
   * Terre-plein : polyligne de la tete du parement vers le remblai (x croissants) ; le premier point
   * est la tete, (H tan lambda ; H). Prolonge horizontalement au-dela du dernier point.
   */
  terrain: Point2[];
  gamma: number;
  /** phi, c de calcul (rad, kPa) ; frottement delta (rad) et adherence a (kPa) sur le parement. */
  phi: number;
  c: number;
  delta: number;
  adherence?: number;
  /** Charges lineiques verticales V (kN/m) a l'abscisse x (sur le terre-plein). */
  lineiques?: { x: number; V: number }[];
  /** Charges en bande verticales q (kPa) de x0 a x1 (projection horizontale). */
  bandes?: { x0: number; x1: number; q: number }[];
  mode: ModePoussee;
}

export interface EssaiCoin {
  /** Angle du plan de glissement sur l'horizontale (rad). */
  theta: number;
  /** Poussee (kN/m) inclinee de delta sur la normale au parement ; NaN si le plan ne recoupe pas le terrain. */
  P: number;
}

export interface ResultatCoin {
  P: number;
  /** Composantes horizontale (vers l'ecran, x < 0 en actif) et verticale (vers le bas en actif) en valeur absolue. */
  Ph: number;
  Pv: number;
  theta: number;
  /** Polygone du coin critique (pied, tete, terrain..., point de sortie). */
  coin: Point2[];
  /** Courbe de Culmann : P en fonction de theta. */
  courbe: EssaiCoin[];
  /** Poids du coin et charges dedans (kN/m). */
  W: number;
  charges: number;
}

/** Ordonnee du terre-plein en x (prolonge horizontalement). */
function yTerrain(t: Point2[], x: number): number {
  if (x <= t[0].x) return t[0].y;
  for (let i = 0; i + 1 < t.length; i += 1) {
    const a = t[i];
    const b = t[i + 1];
    if (x <= b.x) return b.x === a.x ? b.y : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  }
  return t[t.length - 1].y;
}

/** Premiere intersection du rayon issu de o, d'angle theta, avec le terre-plein ; null si aucune. */
function sortie(t: Point2[], o: Point2, theta: number): Point2 | null {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  if (c <= 1e-9) return null;
  const pts = [...t, { x: t[t.length - 1].x + 1e6, y: t[t.length - 1].y }];
  // Fonction g(x) = y_rayon(x) - y_terrain(x) ; le rayon part sous le terrain (g < 0 en x0).
  const yr = (x: number): number => o.y + ((x - o.x) * s) / c;
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    if (b.x <= o.x) continue;
    const xa = Math.max(a.x, o.x);
    const ga = yr(xa) - yTerrain(pts, xa);
    const gb = yr(b.x) - b.y;
    if (ga <= 0 && gb >= 0) {
      const x = gb === ga ? xa : xa + ((b.x - xa) * -ga) / (gb - ga);
      return { x, y: yr(x) };
    }
  }
  return null;
}

function aire(p: Point2[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i += 1) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

interface EssaiDetaille {
  P: number;
  W: number;
  charges: number;
  coin: Point2[];
}

/** Un coin d'essai : plan d'angle theta issu du pied o, parement de o a la tete. */
function essai(d: DonneesCoin, o: Point2, tete: Point2, theta: number): EssaiDetaille | null {
  const s = sortie(d.terrain, o, theta);
  if (!s || s.x < tete.x - 1e-9) return null;
  const surf = d.terrain.filter((p) => p.x > tete.x + 1e-12 && p.x < s.x - 1e-12);
  const coin = [o, tete, ...surf, s];
  const W = d.gamma * aire(coin);
  let charges = 0;
  for (const l of d.lineiques ?? []) if (l.x >= tete.x - 1e-12 && l.x <= s.x + 1e-12) charges += l.V;
  for (const b of d.bandes ?? []) {
    const x0 = Math.max(b.x0, tete.x);
    const x1 = Math.min(b.x1, s.x);
    if (x1 > x0) charges += b.q * (x1 - x0);
  }
  const Lp = Math.hypot(s.x - o.x, s.y - o.y);
  const Lw = Math.hypot(tete.x - o.x, tete.y - o.y);
  const lam = d.lambda;
  const phi = d.phi;
  const dl = d.delta;
  const C = d.c * Lp;
  const A = (d.adherence ?? 0) * Lw;
  const actif = d.mode === 'actif';
  // Forces sur le coin : poids (0 ; -W-charges) ; ecran P.u ; plan R.v ; cohesion C.tp ; adherence A.tw.
  const u = actif
    ? { x: Math.cos(lam - dl), y: Math.sin(dl - lam) }
    : { x: Math.cos(lam + dl), y: -Math.sin(lam + dl) };
  const v = actif
    ? { x: Math.sin(phi - theta), y: Math.cos(theta - phi) }
    : { x: -Math.sin(theta + phi), y: Math.cos(theta + phi) };
  const sg = actif ? 1 : -1;
  const fx = sg * (C * Math.cos(theta) + A * Math.sin(lam));
  const fy = sg * (C * Math.sin(theta) + A * Math.cos(lam)) - W - charges;
  // P u + R v = -(fx ; fy)
  const det = u.x * v.y - u.y * v.x;
  if (Math.abs(det) < 1e-12) return null;
  const P = (-fx * v.y + fy * v.x) / det;
  return { P, W, charges, coin };
}

function rechercher(d: DonneesCoin, o: Point2, tete: Point2): { theta: number; e: EssaiDetaille; courbe: EssaiCoin[] } | null {
  const actif = d.mode === 'actif';
  const tMax = Math.PI / 2 - d.lambda - 1e-6;
  const n = 180;
  const courbe: EssaiCoin[] = [];
  let best: { theta: number; e: EssaiDetaille } | null = null;
  const meilleur = (a: number, b: number): boolean => (actif ? a > b : a < b);
  for (let i = 1; i < n; i += 1) {
    const theta = (tMax * i) / n;
    const e = essai(d, o, tete, theta);
    courbe.push({ theta, P: e ? e.P : NaN });
    if (!e || !Number.isFinite(e.P)) continue;
    if (!actif && e.P <= 0) continue;
    if (!best || meilleur(e.P, best.e.P)) best = { theta, e };
  }
  if (!best) return null;
  // Affinage par section doree autour du meilleur pas.
  let a = Math.max(1e-6, best.theta - tMax / n);
  let b = Math.min(tMax, best.theta + tMax / n);
  const r = (Math.sqrt(5) - 1) / 2;
  const val = (t: number): number => {
    const e = essai(d, o, tete, t);
    if (!e || !Number.isFinite(e.P) || (!actif && e.P <= 0)) return actif ? -Infinity : Infinity;
    return e.P;
  };
  for (let k = 0; k < 60; k += 1) {
    const x1 = b - r * (b - a);
    const x2 = a + r * (b - a);
    if (meilleur(val(x1), val(x2))) b = x2;
    else a = x1;
  }
  const t = (a + b) / 2;
  const e = essai(d, o, tete, t);
  if (e && Number.isFinite(e.P) && (actif ? e.P >= best.e.P : e.P <= best.e.P)) best = { theta: t, e };
  return { theta: best.theta, e: best.e, courbe };
}

function verifierCoin(d: DonneesCoin): void {
  positif(d.H, 'La hauteur du parement', 'm');
  positif(d.gamma, 'Le poids volumique', 'kN/m3');
  verifierAngle(d.phi, "L'angle de frottement", 0, Math.PI / 2);
  verifierAngle(d.delta, 'Le frottement sol-écran', 0, d.phi);
  positifOuNul(d.c, 'La cohésion', 'kPa');
  positifOuNul(d.adherence ?? 0, "L'adhérence", 'kPa');
  if (!(Math.abs(d.lambda) < Math.PI / 3)) throw new Error("L'inclinaison du parement doit être inférieure à 60° en valeur absolue (rad).");
  if (d.terrain.length === 0) throw new Error('Le terre-plein doit avoir au moins un point (la tête du parement).');
  const t0 = d.terrain[0];
  if (Math.abs(t0.x - d.H * Math.tan(d.lambda)) > 1e-6 || Math.abs(t0.y - d.H) > 1e-6) {
    throw new Error('Le premier point du terre-plein doit être la tête du parement (H tan λ ; H).');
  }
  for (let i = 1; i < d.terrain.length; i += 1) {
    if (!(d.terrain[i].x > d.terrain[i - 1].x)) throw new Error('Les abscisses du terre-plein doivent croître strictement.');
  }
}

/**
 * Coin critique sur tout le parement : poussee maximale (actif) ou butee minimale (passif) parmi les
 * coins plans issus du pied. Leve si aucun coin n'est valide.
 */
export function coinCritique(d: DonneesCoin): ResultatCoin {
  verifierCoin(d);
  const o = { x: 0, y: 0 };
  const tete = d.terrain[0];
  const r = rechercher(d, o, tete);
  if (!r) throw new Error("Coins d'essai : aucun coin valide.");
  const P = Math.max(0, r.e.P);
  const ang = d.mode === 'actif' ? d.lambda - d.delta : d.lambda + d.delta;
  return {
    P,
    Ph: P * Math.cos(ang),
    Pv: Math.abs(P * Math.sin(d.mode === 'actif' ? d.delta - d.lambda : d.lambda + d.delta)),
    theta: r.theta,
    coin: r.e.coin,
    courbe: r.courbe,
    W: r.e.W,
    charges: r.e.charges,
  };
}

export interface RepartitionCoin {
  /** Profondeurs sous la tete (m, verticales) et pression horizontale moyenne sur chaque tranche (kPa). */
  z: number[];
  eh: number[];
  /** Poussee horizontale cumulee jusqu'a chaque profondeur (kN/m). */
  Ph: number[];
  /** Resultante horizontale et sa profondeur d'application sous la tete (m). */
  PhTotal: number;
  zPh: number;
}

/**
 * Repartition le long du parement : coin critique pour chaque hauteur partielle h (pied fictif sur le
 * parement a la profondeur h sous la tete), puis pression = derivee de la poussee horizontale.
 * `n` tranches egales en hauteur.
 */
export function repartitionCoin(d: DonneesCoin, n = 40): RepartitionCoin {
  verifierCoin(d);
  const tete = d.terrain[0];
  const ang = d.mode === 'actif' ? d.lambda - d.delta : d.lambda + d.delta;
  const z: number[] = [0];
  const Ph: number[] = [0];
  for (let i = 1; i <= n; i += 1) {
    const h = (d.H * i) / n;
    const o = { x: tete.x - h * Math.tan(d.lambda), y: tete.y - h };
    const r = rechercher(d, o, tete);
    const P = r ? Math.max(0, r.e.P) : 0;
    z.push(h);
    // Les coins issus d'un pied plus haut sont aussi des coins du parement complet : la poussee
    // cumulee ne decroit pas en actif.
    const ph = P * Math.cos(ang);
    Ph.push(d.mode === 'actif' ? Math.max(ph, Ph[Ph.length - 1]) : ph);
  }
  const eh: number[] = [];
  let M = 0;
  for (let i = 1; i <= n; i += 1) {
    const dz = z[i] - z[i - 1];
    const dp = Ph[i] - Ph[i - 1];
    eh.push(dp / dz);
    M += dp * (z[i - 1] + dz / 2);
  }
  const PhTotal = Ph[n];
  return { z, eh, Ph, PhTotal, zPh: PhTotal > 0 ? M / PhTotal : 0 };
}
