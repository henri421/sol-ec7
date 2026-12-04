/**
 * Regles de l'EAB (Empfehlungen des Arbeitskreises Baugruben, 3e ed. anglaise, 2014) sur la poussee
 * des terres des ecrans de soutenement de fouille. Noyau pur.
 *
 * Unites : m, kN, kPa. Angles en radians.
 *
 *   - poussee minimale des sols coherents (R 4, paragraphes 3 et 4) ;
 *   - choix d'un diagramme de redistribution selon le type de paroi et les appuis (R 5, R 69, R 70) ;
 *   - redistribution d'un diagramme a resultante egale ;
 *   - enveloppe d'une pression de compactage saisie (source a fournir : DIN 4085:2017, chapitre 11).
 *
 * Les formes que le texte chiffre (rapports e_ho / e_hu) sont reprises du texte ; celles que seule
 * la figure donne sont marquees `luSurFigure` : l'application les signale et les laisse modifiables.
 */

import { diagrammePression, kNonDraine, type DonneesDiagramme, type PointDiagramme } from './poussee';

const EPS = 1e-9;

export type TypeParoiEab = 'berlinoise' | 'palplanches';

export interface DonneesFigureEab {
  paroi: TypeParoiEab;
  /** Hauteur de la zone de redistribution : du terrain au fond de fouille (m). */
  H: number;
  /** Profondeurs des appuis sous le terrain (m), croissantes ; vide pour une console. */
  appuis: number[];
}

export interface FigureEab {
  cas: 'console' | 'un-appui' | 'deux-appuis' | 'multiple';
  /** Figure de l'EAB, 'R 69-2 b)' par exemple ; '' pour une console. */
  figure: string;
  /** Polygone (z/H, valeur relative), z/H de 0 a 1 ; null : diagramme classique conserve. */
  polygone: [number, number][] | null;
  source: string;
  /** Forme relevee sur la figure, non chiffree dans le texte. */
  luSurFigure: boolean;
  /** Plage recommandee de z_e / H, z_e hauteur de la resultante au-dessus du fond (R 69, 4 ; R 70, 4). */
  zeMin?: number;
  zeMax?: number;
  avertissements: string[];
}

const SOURCE_EAB = 'EAB 2014 (3e éd.)';

const CONDITIONS: Record<TypeParoiEab, string> = {
  berlinoise:
    'EAB R 69, 1 : terrain horizontal, sol au moins moyennement dense ou au moins raide, appuis non déformables, excavation limitée avant chaque appui (fig. R 69-1). Diagrammes indicatifs, pour le poids du sol, la cohésion et p_k ≤ 10 kN/m².',
  palplanches:
    'EAB R 70, 1 : terrain horizontal, sol au moins moyennement dense ou au moins raide, appuis non déformables, excavation limitée avant chaque appui (fig. R 69-1). Diagrammes indicatifs, pour le poids du sol, la cohésion et p_k ≤ 10 kN/m² ; sous le fond de fouille, la poussée classique est conservée.',
};

const AVERT_FIGURE = 'Forme relevée sur la figure de l’EAB, non chiffrée dans le texte : à vérifier, le polygone est modifiable.';
const AVERT_SEUILS =
  'Choix entre les figures à deux appuis : seuils de l’outil (haut ≤ 0,1 H : au niveau du terrain ; bas ≤ 0,5 H : moitié haute ; bas entre 0,4 H et 0,6 H : vers mi-hauteur), l’EAB étant qualitatif. La figure peut être imposée.';

function gradin(r: number, zr: number): [number, number][] {
  return [[0, r], [zr, r], [zr, 1], [1, 1]];
}

/**
 * Diagramme de redistribution recommande par l'EAB pour un ecran etaye : R 69 (berlinoises,
 * fig. R 69-2 a R 69-4) ou R 70 (palplanches et parois coulees, fig. R 70-1 a R 70-3), et R 5-1 i)
 * ou k) pour un appui unique plus bas que 0,3 H. Sans appui (console), la distribution classique
 * est conservee (R 5, 1). Les points de cassure sont places aux appuis (R 5, 6).
 */
export function figureEab(d: DonneesFigureEab): FigureEab {
  if (!(Number.isFinite(d.H) && d.H > 0)) throw new Error('La hauteur de redistribution H doit être un nombre strictement positif (m).');
  d.appuis.forEach((z, i) => {
    if (!(Number.isFinite(z) && z >= 0 && z <= d.H)) throw new Error(`La profondeur d'appui ${i + 1} doit être comprise entre 0 et H (m).`);
    if (i > 0 && z <= d.appuis[i - 1]) throw new Error("Les profondeurs d'appui doivent être strictement croissantes (m).");
  });
  const berl = d.paroi === 'berlinoise';
  const R = berl ? 'R 69' : 'R 70';
  const avert = [CONDITIONS[d.paroi]];
  const r = d.appuis.map((z) => z / d.H);
  const fin = (f: Omit<FigureEab, 'source' | 'avertissements'>): FigureEab => {
    if (f.luSurFigure) avert.push(AVERT_FIGURE);
    const clause = f.figure.startsWith('R 5') ? `R 5, 6 et ${R}, 2` : R;
    return { ...f, source: `${SOURCE_EAB}, ${clause}, fig. ${f.figure}`, avertissements: avert };
  };

  if (r.length === 0) {
    return {
      cas: 'console',
      figure: '',
      polygone: null,
      source: `${SOURCE_EAB}, R 5, 1`,
      luSurFigure: false,
      avertissements: ['EAB R 5, 1 : écran en console ou appui souple, distribution classique.'],
    };
  }
  if (r.length === 1) {
    const h = r[0];
    const fig = berl ? 'R 69-2' : 'R 70-1';
    if (h <= 0.1 + EPS) return fin({ cas: 'un-appui', figure: `${fig} a)`, polygone: [[0, 1], [1, 1]], luSurFigure: false });
    if (h <= 0.2 + EPS) return fin({ cas: 'un-appui', figure: `${fig} b)`, polygone: gradin(berl ? 1.5 : 1.2, 0.5), luSurFigure: false });
    if (h <= 0.3 + EPS) return fin({ cas: 'un-appui', figure: `${fig} c)`, polygone: gradin(berl ? 2 : 1.5, 0.5), luSurFigure: false });
    return berl
      ? fin({ cas: 'un-appui', figure: 'R 5-1 i)', polygone: [[0, 0], [h, 1], [1, 0]], luSurFigure: true })
      : fin({ cas: 'un-appui', figure: 'R 5-1 k)', polygone: [[0, 0], [h, 1], [1, 0.5]], luSurFigure: true });
  }
  if (r.length === 2) {
    avert.push(AVERT_SEUILS);
    const [h1, h2] = r;
    const haut = h1 <= 0.1 + EPS;
    const milieu = h2 >= 0.4 - EPS && h2 <= 0.6 + EPS;
    if (berl) {
      if (haut && h2 <= 0.5 + EPS) return fin({ cas: 'deux-appuis', figure: 'R 69-3 a)', polygone: gradin(2, h2), luSurFigure: false });
      const poly: [number, number][] = [[0, 0], [h1, 1], [h2, 1], [1, 0]];
      if (!haut && milieu) return fin({ cas: 'deux-appuis', figure: 'R 69-3 b)', polygone: poly, luSurFigure: true });
      return fin({ cas: 'deux-appuis', figure: 'R 69-3 c)', polygone: poly, luSurFigure: true });
    }
    if (haut && h2 < 0.4 - EPS) return fin({ cas: 'deux-appuis', figure: 'R 70-2 a)', polygone: gradin(1.5, h2), luSurFigure: false });
    if (haut && milieu) return fin({ cas: 'deux-appuis', figure: 'R 70-2 b)', polygone: [[0, 2], [h2, 2], [1, 1]], luSurFigure: true });
    return fin({ cas: 'deux-appuis', figure: 'R 70-2 c)', polygone: [[0, 0], [h1, 1], [1, 1]], luSurFigure: true });
  }
  const n = r.length;
  if (berl) {
    return fin({ cas: 'multiple', figure: 'R 69-4', polygone: [[0, 0], [r[0], 1], [r[n - 1], 1], [1, 0]], luSurFigure: true, zeMin: 0.5, zeMax: 0.55 });
  }
  return fin({
    cas: 'multiple',
    figure: 'R 70-3',
    polygone: [[0, 0], [r[0], 2], [r[n - 2], 2], [r[n - 1], 1], [1, 1]],
    luSurFigure: true,
    zeMin: 0.4,
    zeMax: 0.5,
  });
}

export interface PointPression {
  z: number;
  /** Pression horizontale (kPa). */
  e: number;
}

export interface Redistribution {
  points: PointPression[];
  /** Ordonnee correspondant a la valeur relative 1 (kPa). */
  niveau: number;
  /** Resultante redistribuee, egale a celle du diagramme d'origine sur [0 ; H] (kN/m). */
  E: number;
  /** Hauteur de la resultante au-dessus du bas de la zone (m). */
  ze: number;
}

/**
 * Resultante (kN/m) et moment par rapport a z = 0 (kN.m/m) d'un diagramme lineaire par morceaux,
 * borne a [0 ; H] ; un saut est donne par deux points de meme profondeur.
 */
export function integrerPression(points: PointPression[], H: number): { E: number; M: number } {
  let E = 0;
  let M = 0;
  for (let i = 0; i + 1 < points.length; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const z0 = Math.max(a.z, 0);
    const z1 = Math.min(b.z, H);
    if (!(z1 > z0) || !(b.z > a.z)) continue;
    const e = (z: number): number => a.e + ((b.e - a.e) * (z - a.z)) / (b.z - a.z);
    const e0 = e(z0);
    const e1 = e(z1);
    const dz = z1 - z0;
    E += ((e0 + e1) / 2) * dz;
    M += (dz * (e0 * (2 * z0 + z1) + e1 * (z0 + 2 * z1))) / 6;
  }
  return { E, M };
}

/**
 * Diagramme de forme `polygone` (z/H, valeur relative) et de meme resultante que `points` sur
 * [0 ; H] : principe des diagrammes de redistribution de l'EAB (R 5, 6 ; R 69 ; R 70).
 */
export function redistribuer(points: PointPression[], H: number, polygone: [number, number][]): Redistribution {
  if (!(Number.isFinite(H) && H > 0)) throw new Error('La hauteur de redistribution H doit être un nombre strictement positif (m).');
  const p = polygone;
  if (p.length < 2 || Math.abs(p[0][0]) > EPS || Math.abs(p[p.length - 1][0] - 1) > EPS) {
    throw new Error('Polygone de redistribution : il doit aller de z/H = 0 à z/H = 1.');
  }
  for (let i = 1; i < p.length; i += 1) {
    if (p[i][0] < p[i - 1][0] - EPS) throw new Error('Polygone de redistribution : z/H doit être croissant.');
  }
  const rel = p.map(([x, y]) => ({ z: x * H, e: y }));
  const forme = integrerPression(rel, H);
  if (!(forme.E > EPS)) throw new Error('Polygone de redistribution : son aire doit être strictement positive.');
  const { E } = integrerPression(points, H);
  const niveau = E / forme.E;
  return { points: rel.map((q) => ({ z: q.z, e: q.e * niveau })), niveau, E, ze: H - forme.M / forme.E };
}

export interface MinimaleCouche {
  couche: number;
  /** Resultantes horizontales sur la couche (kN/m). */
  Eclassique: number;
  Eminimale: number;
  /** 'sans-objet' : couche sans cohesion, la poussee classique gouverne d'office (R 4, 4 a). */
  retenue: 'classique' | 'minimale' | 'sans-objet';
}

export interface ResultatMinimale {
  /** Diagramme retenu, composante horizontale (kPa), couche par couche. */
  points: PointPression[];
  couches: MinimaleCouche[];
  phiEq: number;
  source: string;
}

interface Segment {
  a: PointPression;
  b: PointPression;
}

/** Segments d'un diagramme du moteur, ranges par couche (milieu du segment). */
function segmentsParCouche(pts: PointDiagramme[], bornes: [number, number][], val: (p: PointDiagramme) => number): Segment[][] {
  const res: Segment[][] = bornes.map(() => []);
  for (let k = 0; k + 1 < pts.length; k += 1) {
    const a = pts[k];
    const b = pts[k + 1];
    if (!(b.z > a.z)) continue;
    const m = (a.z + b.z) / 2;
    const i = bornes.findIndex(([z0, z1]) => m >= z0 && m <= z1);
    if (i >= 0) res[i].push({ a: { z: a.z, e: val(a) }, b: { z: b.z, e: val(b) } });
  }
  return res;
}

const aireSegments = (s: Segment[]): number => s.reduce((t, g) => t + ((g.a.e + g.b.e) / 2) * (g.b.z - g.a.z), 0);

/**
 * Poussee minimale des sols coherents (EAB R 4, paragraphes 3 et 4) : pour chaque couche coherente,
 * la resultante horizontale classique du poids propre et de la cohesion (parametres caracteristiques,
 * tractions ignorees : R 4, 3 a) est comparee a celle obtenue avec l'angle de frottement equivalent
 * phi_eq (40°, ou 45° sur mesures : R 4, 3 b), sans cohesion et avec le meme rapport delta / phi. La plus
 * grande gouverne, couche par couche (R 4, 4 b). Couche sans cohesion : la classique (R 4, 4 a).
 * Surcharge repartie q : hors de la comparaison (R 4 porte sur le poids propre et la cohesion), puis
 * ajoutee avec le coefficient de phi_k, sans compensation par les tractions (R 6, 4) ; K = 1 en non drainee.
 * Couche non drainee : contraintes effectives, eau a part (EAB R 94 et R 95, 3) : classique max(sigma'_v - K c_u, 0),
 * minimale K(phi_eq) sigma'_v, delta nul ; l'eau u est ajoutee a l'ordonnee retenue (convention du diagramme non draine).
 */
export function pousseeMinimale(d: DonneesDiagramme, phiEq: number): ResultatMinimale {
  if (d.mode !== 'actif') throw new Error('Poussée minimale : en poussée active seulement.');
  if (!(Number.isFinite(phiEq) && phiEq > 0 && phiEq < Math.PI / 2)) {
    throw new Error("L'angle de frottement équivalent doit être compris entre 0 et 90° (rad).");
  }
  const q = d.q ?? 0;
  const propre: DonneesDiagramme = { ...d, q: 0 };
  const classique = diagrammePression(propre);
  const equivalent: DonneesDiagramme = {
    ...propre,
    couches: d.couches.map((c) => {
      if (c.drainage === 'non_draine') {
        return { nom: c.nom, h: c.h, gamma: c.gamma, gammaSat: c.gammaSat, drainage: 'draine' as const, phi: phiEq, c: 0, delta: 0 };
      }
      const rapport = c.phi > 0 ? Math.tan(c.delta ?? 0) / Math.tan(c.phi) : 0;
      return { ...c, phi: phiEq, c: 0, delta: Math.atan(rapport * Math.tan(phiEq)), K: undefined };
    }),
  };
  const eq = diagrammePression(equivalent);
  // Surcharge seule, couches drainees : difference de deux diagrammes sans cohesion (lineaires, sans traction).
  const sansC: DonneesDiagramme = { ...d, couches: d.couches.map((c) => (c.drainage === 'draine' ? { ...c, c: 0 } : c)) };
  const avecQ = q > 0 ? diagrammePression(sansC) : null;
  const sansQ = q > 0 ? diagrammePression({ ...sansC, q: 0 }) : null;
  const bornes: [number, number][] = [];
  let z = 0;
  d.couches.forEach((c, i) => {
    const z1 = i === d.couches.length - 1 ? Math.max(z + c.h, d.H) : z + c.h;
    bornes.push([z, Math.min(z1, d.H)]);
    z = z1;
  });
  const segC = segmentsParCouche(classique.points, bornes, (p) => p.eh);
  const segE = segmentsParCouche(eq.points, bornes, (p) => p.eh);
  const segS = segmentsParCouche(classique.points, bornes, (p) => p.sv);
  const segW = segmentsParCouche(classique.points, bornes, (p) => p.u);
  const segQ1 = avecQ ? segmentsParCouche(avecQ.points, bornes, (p) => p.eh) : bornes.map(() => [] as Segment[]);
  const segQ0 = sansQ ? segmentsParCouche(sansQ.points, bornes, (p) => p.eh) : bornes.map(() => [] as Segment[]);
  const valeur = (segs: Segment[], zz: number): number => {
    const g = segs.find((x) => zz >= x.a.z - 1e-12 && zz <= x.b.z + 1e-12);
    if (g === undefined) return 0;
    return g.b.z > g.a.z ? g.a.e + ((g.b.e - g.a.e) * (zz - g.a.z)) / (g.b.z - g.a.z) : g.a.e;
  };

  const couches: MinimaleCouche[] = [];
  const points: PointPression[] = [];
  d.couches.forEach((c, i) => {
    let Ec: number;
    let Em: number;
    let segMin: Segment[];
    let segCl: Segment[];
    if (c.drainage === 'non_draine') {
      const K = eq.K[i] as number;
      const kcu = kNonDraine(c.adherence ?? 0) * c.cu;
      // Terre seule (effective), coupee la ou sigma'_v - K c_u change de signe ; l'eau ajoutee ensuite.
      const terreCl: Segment[] = [];
      const terreMin: Segment[] = [];
      const eau: Segment[] = [];
      segS[i].forEach((g, k) => {
        const w = segW[i][k];
        const zs = [g.a.z, g.b.z];
        const fa = g.a.e - kcu;
        const fb = g.b.e - kcu;
        if (fa * fb < 0) zs.splice(1, 0, g.a.z + ((g.b.z - g.a.z) * -fa) / (fb - fa));
        const val = (h: Segment, zz: number): number => (h.b.z > h.a.z ? h.a.e + ((h.b.e - h.a.e) * (zz - h.a.z)) / (h.b.z - h.a.z) : h.a.e);
        for (let m = 0; m + 1 < zs.length; m += 1) {
          const [z0, z1] = [zs[m], zs[m + 1]];
          terreCl.push({ a: { z: z0, e: Math.max(val(g, z0) - kcu, 0) }, b: { z: z1, e: Math.max(val(g, z1) - kcu, 0) } });
          terreMin.push({ a: { z: z0, e: K * val(g, z0) }, b: { z: z1, e: K * val(g, z1) } });
          eau.push({ a: { z: z0, e: val(w, z0) }, b: { z: z1, e: val(w, z1) } });
        }
      });
      Ec = aireSegments(terreCl);
      Em = aireSegments(terreMin);
      const plusEau = (t: Segment[]): Segment[] => t.map((g, k) => ({ a: { z: g.a.z, e: g.a.e + eau[k].a.e }, b: { z: g.b.z, e: g.b.e + eau[k].b.e } }));
      segCl = plusEau(terreCl);
      segMin = plusEau(terreMin);
    } else {
      Ec = aireSegments(segC[i]);
      segCl = segC[i];
      segMin = segE[i];
      Em = c.c > 0 ? aireSegments(segMin) : Ec;
    }
    const coherente = c.drainage === 'non_draine' || c.c > 0;
    const retenue = !coherente ? 'sans-objet' : Em > Ec ? 'minimale' : 'classique';
    couches.push({ couche: i, Eclassique: Ec, Eminimale: Em, retenue });
    const surcharge = (zz: number): number => {
      if (q === 0) return 0;
      if (c.drainage === 'non_draine') return q;
      return valeur(segQ1[i], zz) - valeur(segQ0[i], zz);
    };
    for (const g of retenue === 'minimale' ? segMin : segCl) {
      const a = { z: g.a.z, e: g.a.e + surcharge(g.a.z) };
      const b = { z: g.b.z, e: g.b.e + surcharge(g.b.z) };
      const der = points[points.length - 1];
      if (!der || der.z !== a.z || der.e !== a.e) points.push(a);
      points.push(b);
    }
  });
  return { points, couches, phiEq, source: `${SOURCE_EAB}, R 4, 3 et 4 ; R 6, 4 ; R 95, 3` };
}

/**
 * Enveloppe max(e, e_c) d'un diagramme par une pression de compactage e_c (kPa) constante, de la
 * surface a la profondeur z_c (m). Valeurs saisies par l'utilisateur : la source (DIN 4085:2017,
 * chapitre 11) reste a fournir, l'application le signale.
 */
export function enveloppeCompactage(points: PointPression[], ec: number, zc: number): PointPression[] {
  if (!(Number.isFinite(ec) && ec >= 0)) throw new Error('La pression de compactage e_c doit être un nombre positif ou nul (kPa).');
  if (!(Number.isFinite(zc) && zc >= 0)) throw new Error('La profondeur de compactage z_c doit être un nombre positif ou nul (m).');
  if (ec === 0 || zc === 0) return points.map((p) => ({ ...p }));
  const out: PointPression[] = [];
  const pousser = (p: PointPression): void => {
    const der = out[out.length - 1];
    if (der && Math.abs(der.z - p.z) < 1e-12 && Math.abs(der.e - p.e) < 1e-12) return;
    out.push(p);
  };
  const env = (z: number, e: number): number => (z <= zc + 1e-12 ? Math.max(e, ec) : e);
  for (let i = 0; i + 1 < points.length; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    pousser({ z: a.z, e: env(a.z, a.e) });
    if (!(b.z > a.z)) continue;
    const e = (z: number): number => a.e + ((b.e - a.e) * (z - a.z)) / (b.z - a.z);
    // Croisement de e avec e_c dans le segment, au-dessus de z_c.
    if ((a.e - ec) * (b.e - ec) < 0) {
      const zx = a.z + ((ec - a.e) * (b.z - a.z)) / (b.e - a.e);
      if (zx > a.z && zx < b.z && zx < zc) pousser({ z: zx, e: ec });
    }
    // Saut a z_c, a l'interieur du segment.
    if (zc > a.z && zc < b.z) {
      const ez = e(zc);
      pousser({ z: zc, e: Math.max(ez, ec) });
      pousser({ z: zc, e: ez });
    }
  }
  const der = points[points.length - 1];
  if (der) pousser({ z: der.z, e: env(der.z, der.e) });
  // Points alignes retires : seuls restent ceux qui cassent la pente ou marquent un saut.
  return out.filter((p, k) => {
    if (k === 0 || k === out.length - 1) return true;
    const a = out[k - 1];
    const b = out[k + 1];
    if (a.z === p.z || p.z === b.z) return true;
    const t = (p.z - a.z) / (b.z - a.z);
    return Math.abs(a.e + t * (b.e - a.e) - p.e) > 1e-9;
  });
}
