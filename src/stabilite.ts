/**
 * Stabilite generale d'un talus, d'un deblai ou d'un remblai en deformation plane :
 * methode de Bishop simplifiee sur des cercles (EN 1997-1:2004, section 11 et
 * annexe A ; EN 1997-3:2025, 4.6.3). Noyau pur, sans dependance.
 *
 * Unites : m, kN/m, kPa, kN/m3 ; angles en radians. x horizontal croissant, y altitude.
 * Tranches : W poids propre du sol (kN/m), G surcharge permanente (kN/m), Q surcharge
 * variable (kN/m), toutes caracteristiques ; u pression interstitielle a la base (kPa).
 *
 * Choix de modelisation : arc de glissement = partie de l'arc inferieur du cercle sous
 * le terrain, sans reprise de la partie superieure ; tranches a midpoint, poids integre
 * par morceaux entre les couches et la ligne piezometrique, ce qui suit la geometrie
 * au nombre de tranches retenu.
 */
import type { CombinaisonStabilite } from './coefficients';

export interface Point {
  x: number;
  y: number;
}

/** Couche a limites horizontales, cotes de base, triees du haut vers le bas. */
export interface CoucheTalus {
  nom: string;
  /** Cote de la base de la couche (m). */
  base: number;
  gamma: number;
  gammaSat: number;
  drainage: 'draine' | 'non_draine';
  /** Draine : phi' en radians, dans ]0 ; pi/2[. */
  phi?: number;
  /** Draine : c' >= 0 (kPa). */
  c?: number;
  /** Non draine : cu > 0 (kPa). */
  cu?: number;
}

/** Bande de charge uniforme sur le terrain, q en kPa, nature permanente (G) ou variable (Q). */
export interface Bande {
  x0: number;
  x1: number;
  q: number;
  nature: 'G' | 'Q';
}

export interface Cercle {
  xc: number;
  yc: number;
  R: number;
}

/**
 * Materiau impose dans x in [xMin ; xMax] et y >= yMin (massif renforce). Hors de toute
 * zone, la couche de la hauteur s'applique. Premiere zone qui contient un point : elle gagne.
 */
export interface ZoneMateriau {
  xMin: number;
  xMax: number;
  yMin: number;
  couche: CoucheTalus;
}

/**
 * Polygone de materiau (limites inclinees, lentilles, remblais). Prioritaire sur les zones et
 * sur les couches : la premiere region qui contient un point gagne, un point sur une arete lui
 * appartient. Aucun controle de recouvrement entre regions (la premiere gagne).
 */
export interface RegionMateriau {
  /** Sommets dans l'ordre, polygone ferme implicitement, non croise (au moins 3 points). */
  contour: Point[];
  couche: CoucheTalus;
}

/**
 * Lit d'armatures horizontal, de x0 a x1 a la cote y. Rt (kN/m) et rpo (kN/m par metre
 * ancre) sont des valeurs de calcul, deja divisees par leurs gammas. Annexe F.3.1 de
 * l'EN 1997-3:2025 : ces forces entrent dans Bishop sans multiplication par gammaG ni gammaQ.
 */
export interface Renfort {
  y: number;
  x0: number;
  x1: number;
  Rt: number;
  rpo: number;
}

export type TypeRenfort = 'geosynthetique' | 'clou' | 'tirant';

/**
 * Renfort general : tete (x0 ; y0), longueur L le long de l'axe, inclinaison sous l'horizontale
 * (degres, positive vers le bas), dirigee vers l'interieur du massif (sens +1 : x croissants).
 * Valeurs de calcul, kN par metre de largeur. Compte seulement quand le glissement se fait vers
 * le parement, c'est-a-dire quand le sens du renfort est celui du glissement.
 */
export interface RenfortGeneral {
  type: TypeRenfort;
  x0: number;
  y0: number;
  L: number;
  inclinaison: number;
  sens: 1 | -1;
  /** Rupture en traction (kN/m). */
  Rt: number;
  /** Arrachement par metre de longueur ancree (kN/m par m). */
  rpo: number;
  /** Tirant : longueur libre, non comptee a l'arrachement (m), defaut 0. */
  longueurLibre?: number;
  /** Resistance en tete (kN/m), defaut Infinity. */
  Rtete?: number;
}

export type GouverneRenfort = 'rupture' | 'arrachement-stable' | 'arrachement-tete';

export interface ForceRenfortGeneral {
  /** Indice dans renfortsGeneraux. */
  indice: number;
  xCoupe: number;
  yCoupe: number;
  T: number;
  gouverne: GouverneRenfort;
}

/** Methode d'equilibre limite sur cercles. Bishop simplifie par defaut (chemin historique). */
export type MethodeStabilite = 'bishop' | 'spencer' | 'morgenstern-price';
/** Fonction f(x) des forces inter-tranches X = lambda f(x) E (Morgenstern et Price, 1965). */
export type FonctionInterTranches = 'constante' | 'demi-sinus';

export interface DonneesBishop {
  profil: Point[];
  couches: CoucheTalus[];
  /** Ligne piezometrique polyligne, ou null (sol sec). */
  piezo: Point[] | null;
  gammaW: number;
  bandes: Bande[];
  combinaison: CombinaisonStabilite;
  /** Nombre de tranches, defaut 50 : le meme pour la recherche et le cercle rendu. */
  nbTranches?: number;
  /** Zones de materiau (massif renforce) ; absent ou vide : couches seules. */
  zones?: ZoneMateriau[];
  /**
   * Polygones de materiau ; absent ou vide : zones et couches seules (chemin inchange).
   * Priorite : regions, puis zones, puis couches horizontales.
   */
  regions?: RegionMateriau[];
  /** Lits d'armatures ; absent ou vide : aucune force. */
  renforts?: Renfort[];
  /** Renforts generaux (inclines, clous, tirants) ; absent ou vide : aucune force. */
  renfortsGeneraux?: RenfortGeneral[];
  /** Methode ; absent ou 'bishop' : Bishop simplifie, chemin et nombres inchanges. */
  methode?: MethodeStabilite;
  /** Morgenstern-Price seulement : f(x), defaut 'demi-sinus'. Spencer impose 'constante'. */
  fonction?: FonctionInterTranches;
}

export interface Tranche {
  /** Milieu de la tranche (m). */
  x: number;
  b: number;
  ySol: number;
  yBase: number;
  /** Pente de la base (rad), positive quand la base remonte vers la droite. */
  alpha: number;
  W: number;
  G: number;
  Q: number;
  /** Vrai si la surcharge variable est comptee (faux si elle stabilise). */
  qRetenue: boolean;
  u: number;
  materiau: string;
  mAlpha: number;
}

export type ResultatCercle =
  | {
      valide: true;
      F: number;
      taux: number;
      sens: 1 | -1;
      momentMoteur: number;
      tranches: Tranche[];
      avertissements: string[];
      /** Armatures comptees dans le cercle (sens = +1 seulement) ; [] sinon. */
      renforts: { y: number; xCoupe: number; T: number }[];
      /** Renforts generaux coupes par la surface : force retenue et ce qui gouverne. */
      renfortsGeneraux: ForceRenfortGeneral[];
      methode: MethodeStabilite;
      /** Spencer : tan(theta) ; M-P : lambda ; Bishop : null. */
      lambda: number | null;
      /** Facteurs des moments et des forces a la convergence (null pour Bishop). */
      Fm: number | null;
      Ff: number | null;
    }
  | { valide: false; motif: string };

export interface OptionsRecherche {
  coteLimite?: number;
  /**
   * Abscisse maximale de l'extremite gauche de l'arc (m). Ecarte les cercles qui sortent plus
   * a droite, par exemple par un parement retenu (mur en sol renforce : sortie au pied ou devant).
   */
  xGaucheMax?: number;
}

const NB_TRANCHES_DEFAUT = 50;
const ITERATIONS_MAX = 200;
const TOLERANCE_F = 1e-7;
/** Borne basse de m_alpha : une sortie plus raide est bornee, avec avertissement. */
const M_ALPHA_MIN = 0.2;
const EPS = 1e-9;

/** Interpolation lineaire sur une polyligne ; hors de son emprise, prolongement horizontal. */
function interpoler(pts: Point[], x: number): number {
  if (x <= pts[0].x) return pts[0].y;
  const dernier = pts[pts.length - 1];
  if (x >= dernier.x) return dernier.y;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i];
    const q = pts[i + 1];
    if (x <= q.x) return p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x);
  }
  return dernier.y;
}

/** Cote de l'arc inferieur du cercle en x (x dans [xc - R ; xc + R]). */
function ordonneeArc(c: Cercle, x: number): number {
  return c.yc - Math.sqrt(Math.max(0, c.R * c.R - (x - c.xc) * (x - c.xc)));
}

/** Leve sur une saisie incoherente, en nommant la grandeur fautive. */
function verifierDonnees(d: DonneesBishop): number {
  const n = d.nbTranches ?? NB_TRANCHES_DEFAUT;
  if (!Number.isInteger(n) || n < 1) {
    throw new Error('Le nombre de tranches doit être un entier au moins égal à 1.');
  }
  if (d.methode !== undefined && !['bishop', 'spencer', 'morgenstern-price'].includes(d.methode)) {
    throw new Error('La méthode doit être « bishop », « spencer » ou « morgenstern-price ».');
  }
  if (d.fonction !== undefined && !['constante', 'demi-sinus'].includes(d.fonction)) {
    throw new Error('La fonction inter-tranches doit être « constante » ou « demi-sinus ».');
  }
  if (!d.profil || d.profil.length < 2) {
    throw new Error('Le profil du talus doit compter au moins 2 points.');
  }
  for (let i = 1; i < d.profil.length; i++) {
    if (!(d.profil[i].x > d.profil[i - 1].x)) {
      throw new Error('Les x du profil doivent être strictement croissants.');
    }
  }
  if (!d.couches || d.couches.length === 0) {
    throw new Error('Au moins une couche est nécessaire.');
  }
  d.couches.forEach((c, k) => {
    if (!(c.gamma > 0) || !(c.gammaSat > 0)) {
      throw new Error(`Les poids volumiques de la couche ${c.nom} doivent être strictement positifs (kN/m³).`);
    }
    if (k > 0 && !(c.base < d.couches[k - 1].base)) {
      throw new Error(`Les cotes de base des couches doivent être strictement décroissantes, du haut vers le bas (couche ${c.nom}).`);
    }
    if (c.drainage === 'draine') {
      if (c.phi === undefined || !(c.phi > 0 && c.phi < Math.PI / 2)) {
        throw new Error(`L'angle de frottement φ' de la couche ${c.nom} doit être dans ]0 ; π/2[ (rad).`);
      }
      if (c.c === undefined) {
        throw new Error(`La cohésion c' de la couche ${c.nom} est absente.`);
      }
      if (!(c.c >= 0)) {
        throw new Error(`La cohésion c' de la couche ${c.nom} doit être positive ou nulle (kPa).`);
      }
    } else {
      if (c.cu === undefined || !(c.cu > 0)) {
        throw new Error(`La résistance non drainée cu de la couche ${c.nom} doit être strictement positive (kPa).`);
      }
    }
  });
  if (d.piezo) {
    if (d.piezo.length < 2) {
      throw new Error('La ligne piézométrique doit compter au moins 2 points.');
    }
    for (let i = 1; i < d.piezo.length; i++) {
      if (!(d.piezo[i].x > d.piezo[i - 1].x)) {
        throw new Error('Les x de la ligne piézométrique doivent être strictement croissants.');
      }
    }
  }
  if (!(d.gammaW > 0)) {
    throw new Error('Le poids volumique de l\'eau doit être strictement positif (kN/m³).');
  }
  for (const bd of d.bandes) {
    if (!(bd.x0 < bd.x1)) {
      throw new Error('Une bande de charge doit avoir x0 < x1.');
    }
    if (!(bd.q >= 0)) {
      throw new Error('La charge q d\'une bande doit être positive ou nulle (kPa).');
    }
  }
  for (const z of d.zones ?? []) {
    if (!(z.xMin < z.xMax)) {
      throw new Error('Une zone de matériau doit avoir xMin < xMax (m).');
    }
    const cz = z.couche;
    if (!(cz.gamma > 0) || !(cz.gammaSat > 0)) {
      throw new Error(`Les poids volumiques de la couche ${cz.nom} de la zone doivent être strictement positifs (kN/m³).`);
    }
    if (cz.drainage === 'draine') {
      if (cz.phi === undefined || !(cz.phi > 0 && cz.phi < Math.PI / 2)) {
        throw new Error(`L'angle de frottement φ' de la couche ${cz.nom} de la zone doit être dans ]0 ; π/2[ (rad).`);
      }
      if (cz.c === undefined || !(cz.c >= 0)) {
        throw new Error(`La cohésion c' de la couche ${cz.nom} de la zone doit être positive ou nulle (kPa).`);
      }
    } else if (cz.cu === undefined || !(cz.cu > 0)) {
      throw new Error(`La résistance non drainée cu de la couche ${cz.nom} de la zone doit être strictement positive (kPa).`);
    }
  }
  (d.regions ?? []).forEach((rg, k) => {
    const nom = `${k + 1} (${rg.couche?.nom ?? '?'})`;
    if (!rg.contour || rg.contour.length < 3) {
      throw new Error(`La région ${nom} doit compter au moins 3 sommets.`);
    }
    if (rg.contour.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
      throw new Error(`Les sommets de la région ${nom} doivent avoir des coordonnées finies (m).`);
    }
    let aire2 = 0;
    for (let i = 0; i < rg.contour.length; i++) {
      const p = rg.contour[i];
      const q = rg.contour[(i + 1) % rg.contour.length];
      aire2 += p.x * q.y - q.x * p.y;
    }
    if (!(Math.abs(aire2) > EPS)) {
      throw new Error(`L'aire de la région ${nom} est nulle (sommets alignés ou confondus).`);
    }
    const cr = rg.couche;
    if (!(cr.gamma > 0) || !(cr.gammaSat > 0)) {
      throw new Error(`Les poids volumiques de la couche ${cr.nom} de la région ${k + 1} doivent être strictement positifs (kN/m³).`);
    }
    if (cr.drainage === 'draine') {
      if (cr.phi === undefined || !(cr.phi > 0 && cr.phi < Math.PI / 2)) {
        throw new Error(`L'angle de frottement φ' de la couche ${cr.nom} de la région ${k + 1} doit être dans ]0 ; π/2[ (rad).`);
      }
      if (cr.c === undefined || !(cr.c >= 0)) {
        throw new Error(`La cohésion c' de la couche ${cr.nom} de la région ${k + 1} doit être positive ou nulle (kPa).`);
      }
    } else if (cr.cu === undefined || !(cr.cu > 0)) {
      throw new Error(`La résistance non drainée cu de la couche ${cr.nom} de la région ${k + 1} doit être strictement positive (kPa).`);
    }
  });
  for (const r of d.renforts ?? []) {
    if (!Number.isFinite(r.y) || !Number.isFinite(r.x0) || !Number.isFinite(r.x1)) {
      throw new Error('Les cote et abscisses d\'un renfort doivent être finies (m).');
    }
    if (!(r.x0 < r.x1)) {
      throw new Error('Un renfort doit avoir x0 < x1 (m).');
    }
    if (!(r.Rt >= 0)) {
      throw new Error('La résistance de calcul Rt d\'un renfort doit être positive ou nulle (kN/m).');
    }
    if (!(r.rpo >= 0)) {
      throw new Error('La résistance d\'arrachement rpo d\'un renfort doit être positive ou nulle (kN/m par m ancré).');
    }
  }
  (d.renfortsGeneraux ?? []).forEach((r, k) => {
    const nom = `Le renfort général ${k + 1}`;
    if (r.type !== 'geosynthetique' && r.type !== 'clou' && r.type !== 'tirant') {
      throw new Error(`${nom} : type inconnu (géosynthétique, clou ou tirant).`);
    }
    if (!Number.isFinite(r.x0) || !Number.isFinite(r.y0)) {
      throw new Error(`${nom} : les coordonnées de la tête doivent être finies (m).`);
    }
    if (!(Number.isFinite(r.L) && r.L > 0)) {
      throw new Error(`${nom} : la longueur L doit être strictement positive (m).`);
    }
    if (!(Number.isFinite(r.inclinaison) && r.inclinaison > -90 && r.inclinaison < 90)) {
      throw new Error(`${nom} : l'inclinaison doit être comprise strictement entre −90 et 90 degrés.`);
    }
    if (r.sens !== 1 && r.sens !== -1) {
      throw new Error(`${nom} : le sens doit valoir 1 ou −1.`);
    }
    if (!(Number.isFinite(r.Rt) && r.Rt >= 0)) {
      throw new Error(`${nom} : la résistance de calcul Rt doit être positive ou nulle (kN/m).`);
    }
    if (!(Number.isFinite(r.rpo) && r.rpo >= 0)) {
      throw new Error(`${nom} : la résistance d'arrachement rpo doit être positive ou nulle (kN/m par m ancré).`);
    }
    if (r.longueurLibre !== undefined && !(r.longueurLibre >= 0 && r.longueurLibre < r.L)) {
      throw new Error(`${nom} : la longueur libre doit être comprise entre 0 et L (m).`);
    }
    if (r.Rtete !== undefined && !(r.Rtete >= 0)) {
      throw new Error(`${nom} : la résistance en tête Rtete doit être positive ou nulle (kN/m).`);
    }
  });
  return n;
}

function verifierCercle(c: Cercle): void {
  if (!Number.isFinite(c.xc) || !Number.isFinite(c.yc)) {
    throw new Error('Le centre du cercle doit avoir des coordonnées finies (m).');
  }
  if (!(c.R > 0) || !Number.isFinite(c.R)) {
    throw new Error('Le rayon du cercle doit être strictement positif (m).');
  }
}

/**
 * Arc de glissement : partie de l'arc inferieur du cercle sous le terrain. Rend
 * l'abscisse de ses deux extremites, ou le motif d'invalidite. Les racines sont
 * calculees exactement sur chaque segment du profil (intersection droite-cercle) ;
 * le signe de « terrain - arc » est lu au milieu de chaque morceau.
 */
function arcSousTerrain(profil: Point[], c: Cercle): { xa: number; xb: number } | string {
  const { xc, yc, R } = c;
  const X0 = profil[0].x;
  const X1 = profil[profil.length - 1].x;
  const gauche = xc - R;
  const droite = xc + R;
  const fg = Math.max(gauche, X0);
  const fd = Math.min(droite, X1);
  if (!(fg < fd)) return 'le cercle ne coupe pas le terrain';

  const bornes = [fg, fd];
  for (let i = 0; i + 1 < profil.length; i++) {
    const p = profil[i];
    const q = profil[i + 1];
    const s = (q.y - p.y) / (q.x - p.x);
    const b0 = p.y - s * p.x;
    const A = 1 + s * s;
    const B = 2 * (s * (b0 - yc) - xc);
    const C = xc * xc + (b0 - yc) * (b0 - yc) - R * R;
    const disc = B * B - 4 * A * C;
    if (disc < 0) continue;
    const racine = Math.sqrt(disc);
    for (const x of [(-B - racine) / (2 * A), (-B + racine) / (2 * A)]) {
      if (x < Math.max(p.x, fg) - EPS || x > Math.min(q.x, fd) + EPS) continue;
      const xr = Math.min(Math.max(x, fg), fd);
      // Seule la moitie inferieure du cercle borne le glissement.
      if (s * xr + b0 <= yc + EPS) bornes.push(xr);
    }
  }
  bornes.sort((a, b) => a - b);
  const points: number[] = [];
  for (const x of bornes) {
    if (points.length === 0 || x - points[points.length - 1] > EPS) points.push(x);
  }

  const morceaux: [number, number][] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const m = (a + b) / 2;
    const g = interpoler(profil, m) - ordonneeArc(c, m);
    if (g > EPS) {
      const dernier = morceaux[morceaux.length - 1];
      if (dernier && dernier[1] === a) dernier[1] = b;
      else morceaux.push([a, b]);
    }
  }
  if (morceaux.length === 0) return 'le cercle ne coupe pas le terrain';
  if (morceaux.length > 1) return 'le cercle coupe le terrain en plusieurs points';
  const [xa, xb] = morceaux[0];
  if (xa <= X0 + EPS || xb >= X1 - EPS) return 'l\'arc de glissement sort du profil';
  if (xa <= gauche + EPS || xb >= droite - EPS) {
    return 'l\'arc ne rejoint pas le terrain (le cercle reste sous le terrain)';
  }
  return { xa, xb };
}

/** Indice de la couche qui contient la cote y (la premiere dont la base est sous y). */
function indiceCouche(couches: CoucheTalus[], y: number): number {
  for (let k = 0; k < couches.length; k++) {
    if (couches[k].base <= y) return k;
  }
  return couches.length - 1;
}

/**
 * Poids de la colonne par unite de largeur de tranche (kPa = kN/m3 x m).
 * Chaque couche est decoupee par la ligne piezometrique : gamma au-dessus, gammaSat
 * au-dessous. L'eau au-dessus du terrain n'ajoute pas de poids (avertissement).
 */
function poidsColonne(couches: CoucheTalus[], yb: number, ys: number, pz: number): number {
  let surface = 0;
  for (let k = 0; k < couches.length; k++) {
    const haut = k === 0 ? Infinity : couches[k - 1].base;
    const bas = k === couches.length - 1 ? -Infinity : couches[k].base;
    const lo = Math.max(yb, bas);
    const hi = Math.min(ys, haut);
    if (hi <= lo) continue;
    const sat = Math.max(0, Math.min(hi, pz) - lo);
    const sec = hi - lo - sat;
    surface += couches[k].gamma * sec + couches[k].gammaSat * sat;
  }
  return surface;
}

/**
 * Couche qui porte le point (x, y) : la premiere zone qui le contient, sinon la couche de
 * la hauteur. Sans zone, rend la meme couche que indiceCouche.
 */
function coucheEn(d: DonneesBishop, x: number, y: number): CoucheTalus {
  for (const z of d.zones ?? []) {
    if (x >= z.xMin && x <= z.xMax && y >= z.yMin) return z.couche;
  }
  return d.couches[indiceCouche(d.couches, y)];
}

/** Vrai si (x, y) est dans le polygone ou sur une arete (tolerance EPS). */
function dansPolygone(contour: Point[], x: number, y: number): boolean {
  const n = contour.length;
  let dedans = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = contour[j];
    const b = contour[i];
    // Sur l'arete [a ; b] ?
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    if (l2 > 0) {
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / l2));
      if (Math.hypot(a.x + t * dx - x, a.y + t * dy - y) <= EPS) return true;
    }
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) * dx) / dy) dedans = !dedans;
  }
  return dedans;
}

/**
 * Materiau au point (x, y) : la premiere region qui le contient (arete comprise), sinon la
 * premiere zone, sinon la couche horizontale de la cote. Sans region, rend celui de coucheEn.
 */
export function materiauEn(d: DonneesBishop, x: number, y: number): CoucheTalus {
  for (const r of d.regions ?? []) {
    if (dansPolygone(r.contour, x, y)) return r.couche;
  }
  return coucheEn(d, x, y);
}

/**
 * Poids de colonne en présence de zones. La colonne est découpée aux cotes des couches,
 * des zones et de la piézométrique ; chaque morceau prend le poids volumique de la couche
 * qui porte son milieu. Même convention que poidsColonne (kPa = kN/m3 x m).
 */
function poidsColonneZones(d: DonneesBishop, xm: number, yb: number, ys: number, pz: number): number {
  if (!(ys > yb)) return 0;
  const coupures = [yb, ys];
  for (const c of d.couches) coupures.push(c.base);
  for (const z of d.zones ?? []) coupures.push(z.yMin);
  // Regions : cotes ou la verticale en xm coupe les aretes non verticales.
  for (const r of d.regions ?? []) {
    const n = r.contour.length;
    for (let i = 0; i < n; i++) {
      const a = r.contour[i];
      const b = r.contour[(i + 1) % n];
      if (a.x === b.x) continue;
      if (xm < Math.min(a.x, b.x) || xm > Math.max(a.x, b.x)) continue;
      coupures.push(a.y + ((b.y - a.y) * (xm - a.x)) / (b.x - a.x));
    }
  }
  if (Number.isFinite(pz)) coupures.push(pz);
  const pts = coupures
    .filter((y) => y >= yb && y <= ys)
    .sort((a, b) => a - b)
    .filter((y, i, tab) => i === 0 || y - tab[i - 1] > EPS);
  let surface = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const lo = pts[k];
    const hi = pts[k + 1];
    const couche = materiauEn(d, xm, (lo + hi) / 2);
    const sat = Math.max(0, Math.min(hi, pz) - lo);
    const sec = hi - lo - sat;
    surface += couche.gamma * sec + couche.gammaSat * sat;
  }
  return surface;
}

/**
 * Analyse d'un cercle, donnees deja verifiees. Bishop simplifie :
 * F = [sum T_i / m_i(F)] / sum(W_i sin alpha_i), iteree jusqu'a |dF| < 1e-7.
 * T_i = c_d b + (W_i - u_i b) tan phi_d (drainee) ; T_i = c_u,d b (non drainee).
 * m_i = cos alpha_i + sens sin alpha_i tan phi_d / F. Les surcharges variables suivent
 * le sens du glissement : tranche motrice (sin alpha du meme signe que le sens) ou
 * stabilisatrice (gamma_Q,stb = 0). Mode « effets » (DA1-1, DA2) : gamma_G,dst porte
 * sur l'effet, le moment moteur net des charges permanentes (poids du sol, action de
 * source unique), pas tranche par tranche ; le numerateur garde les poids
 * caracteristiques (EN 1997-1:2004, 2.4.7.3.2 et 11.5.1).
 */
interface Preparation {
  arc: { xa: number; xb: number };
  tranches: Tranche[];
  avertissements: string[];
  sens: 1 | -1;
  D: number;
  Wn: number[];
  tanPhi: number[];
  /** Cohesion de calcul (ou cu) de la base de chaque tranche, kPa. */
  cd: number[];
  T: number[];
  cosA: number[];
  sinA: number[];
  armatures: { y: number; xCoupe: number; T: number }[];
  /** Renforts generaux coupes : resultat, tranche porteuse, composantes de la force retenue. */
  generaux: { res: ForceRenfortGeneral; tranche: number; Tx: number; Ty: number }[];
  momentArmatures: number;
  cb: CombinaisonStabilite;
  c: Cercle;
}

function preparer(d: DonneesBishop, c: Cercle, n: number): Preparation | { valide: false; motif: string } {
  const arc = arcSousTerrain(d.profil, c);
  if (typeof arc === 'string') return { valide: false, motif: arc };

  const b = (arc.xb - arc.xa) / n;
  const avertissements: string[] = [];
  const tranches: Tranche[] = [];
  const couchesBase: CoucheTalus[] = [];
  let sommeCharge = 0;
  let eauAuDessus = false;
  const avecZones = (d.zones?.length ?? 0) > 0 || (d.regions?.length ?? 0) > 0;

  for (let i = 0; i < n; i++) {
    const xm = arc.xa + (i + 0.5) * b;
    const ys = interpoler(d.profil, xm);
    const yb = ordonneeArc(c, xm);
    const alpha = Math.asin(Math.min(1, Math.max(-1, (xm - c.xc) / c.R)));
    const pz = d.piezo ? interpoler(d.piezo, xm) : -Infinity;
    if (pz > ys + EPS) eauAuDessus = true;
    const W = b * (avecZones ? poidsColonneZones(d, xm, yb, ys, pz) : poidsColonne(d.couches, yb, ys, pz));
    const u = pz > yb ? d.gammaW * (pz - yb) : 0;
    let G = 0;
    let Q = 0;
    for (const bd of d.bandes) {
      const recouvrement = Math.max(0, Math.min(bd.x1, xm + b / 2) - Math.max(bd.x0, xm - b / 2));
      if (bd.nature === 'G') G += bd.q * recouvrement;
      else Q += bd.q * recouvrement;
    }
    const coucheBase = materiauEn(d, xm, yb);
    couchesBase.push(coucheBase);
    tranches.push({
      x: xm, b, ySol: ys, yBase: yb, alpha, W, G, Q,
      qRetenue: true, u, materiau: coucheBase.nom, mAlpha: 0,
    });
    sommeCharge += (W + G + Q) * Math.sin(alpha);
  }
  if (eauAuDessus) {
    avertissements.push('eau au-dessus du terrain : son poids et sa poussée ne sont pas modélisés');
  }

  const sens: 1 | -1 = sommeCharge >= 0 ? 1 : -1;
  const cb = d.combinaison;
  const actions = cb.actions;
  const surEffets = cb.mode === 'effets';

  // Facteurs de charges et numerateur (charges factorisees, ou caracteristiques en mode effets).
  const Wn: number[] = [];
  let moment = 0;
  for (let i = 0; i < n; i++) {
    const t = tranches[i];
    const sinA = Math.sin(t.alpha);
    const motrice = sinA * sens >= 0;
    t.qRetenue = motrice;
    const gG = motrice || surEffets ? actions.gG_dst.valeur : actions.gG_stb.valeur;
    const gQ = motrice ? actions.gQ_dst.valeur : actions.gQ_stb.valeur;
    const charges = gG * (t.W + t.G) + gQ * t.Q;
    Wn.push(surEffets ? t.W + t.G + (motrice ? t.Q : 0) : charges);
    moment += charges * sinA;
  }
  const D = sens * moment;
  if (!(D > 0)) {
    return { valide: false, motif: 'moment moteur nul ou négatif dans le sens du glissement' };
  }

  // Termes resistants T_i et tangentes de calcul par tranche.
  const tanPhi: number[] = [];
  const cd: number[] = [];
  const T: number[] = [];
  const cosA: number[] = [];
  const sinA: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = tranches[i];
    const couche = couchesBase[i];
    cosA.push(Math.cos(t.alpha));
    sinA.push(Math.sin(t.alpha));
    if (couche.drainage === 'draine') {
      const tp = Math.tan(couche.phi as number) / cb.sol.gPhi.valeur;
      const cdi = (couche.c as number) / cb.sol.gC.valeur;
      cd.push(cdi);
      tanPhi.push(tp);
      // Effort normal effectif borne a 0 : une sous-pression superieure au poids ne cree
      // pas de frottement negatif.
      T.push(cdi * t.b + Math.max(0, Wn[i] - t.u * t.b) * tp);
    } else {
      tanPhi.push(0);
      cd.push((couche.cu as number) / cb.sol.gCu.valeur);
      T.push(((couche.cu as number) / cb.sol.gCu.valeur) * t.b);
    }
  }

  // Armatures (EN 1997-3:2025, annexe F.3.1) : comptees seulement si sens = +1, avec
  // T = min(Rt ; rpo (x1 - xCoupe)) sans multiplication par gammaG ni gammaQ. Le point de
  // coupe est a l'arriere du cercle : xCoupe = xc + sqrt(R^2 - (yc - y)^2).
  const armatures: { y: number; xCoupe: number; T: number }[] = [];
  let momentArmatures = 0;
  if (sens === 1) {
    for (const r of d.renforts ?? []) {
      if (!(r.y < c.yc)) continue;
      const dy = c.yc - r.y;
      if (!(c.R * c.R - dy * dy > 0)) continue;
      const xCoupe = c.xc + Math.sqrt(c.R * c.R - dy * dy);
      if (!(r.x0 < xCoupe && xCoupe < r.x1)) continue;
      if (!(arc.xa <= xCoupe && xCoupe <= arc.xb)) continue;
      const Tr = Math.min(r.Rt, r.rpo * (r.x1 - xCoupe));
      armatures.push({ y: r.y, xCoupe, T: Tr });
      momentArmatures += Tr * dy;
    }
  }

  // Renforts generaux : le point de coupe est la sortie de l'axe hors du disque (racine la plus
  // grande), sur l'arc inferieur. La force T tire le massif vers l'interieur, le long de l'axe,
  // sans multiplication par gammaG ni gammaQ.
  const generaux: Preparation['generaux'] = [];
  (d.renfortsGeneraux ?? []).forEach((r, indice) => {
    if (r.sens !== sens) return;
    const th = (r.inclinaison * Math.PI) / 180;
    const ux = r.sens * Math.cos(th);
    const uy = -Math.sin(th);
    const wx = r.x0 - c.xc;
    const wy = r.y0 - c.yc;
    const bq = ux * wx + uy * wy;
    const disc = bq * bq - (wx * wx + wy * wy - c.R * c.R);
    if (!(disc > 0)) return;
    const s = -bq + Math.sqrt(disc);
    if (!(s > 0 && s < r.L)) return;
    const xCoupe = r.x0 + s * ux;
    const yCoupe = r.y0 + s * uy;
    if (!(yCoupe < c.yc)) return;
    if (!(arc.xa <= xCoupe && xCoupe <= arc.xb)) return;
    const libre = r.longueurLibre ?? 0;
    const Lstable = r.L - Math.max(s, libre);
    const Ltete = Math.max(0, s - libre);
    const aRupt = r.Rt;
    const aStable = r.rpo * Lstable;
    const aTete = (r.Rtete ?? Infinity) + r.rpo * Ltete;
    const Tr = Math.min(aRupt, aStable, aTete);
    const gouverne: GouverneRenfort =
      aRupt <= aStable && aRupt <= aTete ? 'rupture' : aStable <= aTete ? 'arrachement-stable' : 'arrachement-tete';
    const tranche = Math.min(n - 1, Math.max(0, Math.floor((xCoupe - arc.xa) / b)));
    // Moment de la force sur le massif autour du centre, compte positif dans le sens resistant.
    momentArmatures += sens * ((xCoupe - c.xc) * (Tr * uy) - (yCoupe - c.yc) * (Tr * ux));
    generaux.push({ res: { indice, xCoupe, yCoupe, T: Tr, gouverne }, tranche, Tx: Tr * Math.cos(th), Ty: Tr * Math.sin(th) });
  });

  return { arc, tranches, avertissements, sens, D, Wn, tanPhi, cd, T, cosA, sinA, armatures, generaux, momentArmatures, cb, c };
}

function analyser(d: DonneesBishop, c: Cercle, n: number): ResultatCercle {
  const p = preparer(d, c, n);
  if ('motif' in p) return p;
  if (d.methode === 'spencer' || d.methode === 'morgenstern-price') return resoudreGLE(d, p);
  const { tranches, avertissements, sens, D, tanPhi, T, cosA, sinA, armatures, momentArmatures, cb } = p;
  // alpha est compte positif dans le sens du glissement (sens * sin alpha, comme dans D).
  const mAlpha = (i: number, F: number): number => cosA[i] + (sens * sinA[i] * tanPhi[i]) / F;
  let F = 1;
  let converge = false;
  for (let it = 0; it < ITERATIONS_MAX; it++) {
    let numerateur = 0;
    for (let i = 0; i < n; i++) {
      numerateur += T[i] / Math.max(M_ALPHA_MIN, mAlpha(i, F));
    }
    // F = [R sum(T/m) + sum(T_arm (yc - y))] / (R sum moteur) ; D = sum moteur.
    const Fn = (numerateur + momentArmatures / c.R) / D;
    if (!Number.isFinite(Fn) || Fn <= 0) {
      return { valide: false, motif: 'F non physique (numérateur nul ou négatif)' };
    }
    if (Math.abs(Fn - F) < TOLERANCE_F) {
      F = Fn;
      converge = true;
      break;
    }
    F = Fn;
  }
  if (!converge) {
    return { valide: false, motif: `Bishop ne converge pas en ${ITERATIONS_MAX} itérations` };
  }

  let sortieRaide = false;
  for (let i = 0; i < n; i++) {
    const brut = mAlpha(i, F);
    if (brut < M_ALPHA_MIN) sortieRaide = true;
    tranches[i].mAlpha = Math.max(M_ALPHA_MIN, brut);
  }
  if (sortieRaide) {
    avertissements.push('m_α borné à 0,2 : sortie de glissement raide');
  }

  return {
    valide: true,
    F,
    taux: cb.gRe.valeur / F,
    sens,
    momentMoteur: D * c.R,
    tranches,
    avertissements,
    renforts: armatures,
    renfortsGeneraux: p.generaux.map((g) => g.res),
    methode: 'bishop',
    lambda: null,
    Fm: null,
    Ff: null,
  };
}

// ---------------------------------------------------------------------------------------------
// Methodes a equilibre limite generale (Fredlund et Krahn, 1977 ; Spencer, 1967 ; Morgenstern et
// Price, 1965) sur cercles. Les tranches, poids, pressions interstitielles, coefficients partiels
// et armatures viennent de preparer(), commun avec Bishop.
//
// Repere de glissement : les tranches sont numerotees de l'amont (j = 0) vers l'aval (j = n - 1) et
// alpha' = sens . alpha est positif quand la base descend vers l'aval. E_j est la poussee normale
// a l'interface j (amont de la tranche j), X_j = lambda f_j E_j l'effort vertical, positif vers le
// bas sur la tranche j ; E_0 = X_0 = E_n = X_n = 0. Equilibre d'une tranche, avec N la normale
// totale a la base et S = cap / F le cisaillement mobilise, cap = c l + (N - u l) tan(phi) :
//   vertical    N cos(a') + S sin(a') = W + X_j - X_(j+1)
//   horizontal  E_(j+1) = E_j + N sin(a') - S cos(a') - T / F
// Les efforts des armatures sont mobilises avec le meme facteur F que le sol (T / F), ce qui donne
// F_m(lambda = 0) = Bishop. F_m : equilibre des moments autour du centre ; F_f : E_n = 0.
// ---------------------------------------------------------------------------------------------

const LAMBDA_MAX = 1.5;

interface BalayageGLE {
  /** Poussee a l'extremite aval (doit s'annuler), kN/m. */
  En: number;
  /** Somme des capacites de cisaillement de base cap_j (kN/m). */
  somme: number;
  E: number[];
  N: number[];
  m: number[];
  borne: boolean;
}

/** Donnees de la formulation, dans le repere de glissement. */
interface RepereGLE {
  n: number;
  W: number[];
  cos: number[];
  sin: number[];
  tp: number[];
  /** c l et u l tan(phi) : K = (cl - ul tp) / F. */
  cl: number[];
  ult: number[];
  ul: number[];
  /** Effort d'armature applique a la tranche, kN/m. */
  Tr: number[];
  /** Composante verticale (vers le bas) de l'effort d'armature sur la tranche, kN/m. */
  Ty: number[];
  /** Indice dans le repere d'origine. */
  idx: number[];
  /** Dernier mu valable pour une interface : mu[j] = lambda f_j, j = 0..n. */
  f: number[];
}

function construireRepere(p: Preparation, fonction: FonctionInterTranches): RepereGLE {
  const n = p.tranches.length;
  const idx: number[] = [];
  for (let j = 0; j < n; j++) idx.push(p.sens === 1 ? n - 1 - j : j);
  const r: RepereGLE = { n, W: [], cos: [], sin: [], tp: [], cl: [], ult: [], ul: [], Tr: new Array(n).fill(0), Ty: new Array(n).fill(0), idx, f: [] };
  for (let j = 0; j < n; j++) {
    const i = idx[j];
    const t = p.tranches[i];
    const l = t.b / p.cosA[i];
    r.W.push(p.Wn[i]);
    r.cos.push(p.cosA[i]);
    r.sin.push(p.sens * p.sinA[i]);
    r.tp.push(p.tanPhi[i]);
    r.cl.push(p.cd[i] * l);
    r.ul.push(t.u * l);
    r.ult.push(t.u * l * p.tanPhi[i]);
  }
  // Armatures : sens = +1 seulement ; force sur la tranche qui contient le point de coupe.
  for (const a of p.armatures) {
    const xa = p.arc.xa;
    const b = p.tranches[0].b;
    const i = Math.min(n - 1, Math.max(0, Math.floor((a.xCoupe - xa) / b)));
    r.Tr[idx.indexOf(i)] += a.T;
  }
  // Renforts generaux : composante horizontale (vers l'amont du glissement) et composante
  // verticale (vers le bas si le renfort descend vers l'interieur).
  for (const g of p.generaux) {
    const j = idx.indexOf(g.tranche);
    r.Tr[j] += g.Tx;
    r.Ty[j] += g.Ty;
  }
  for (let k = 0; k <= n; k++) {
    r.f.push(k === 0 || k === n ? 0 : fonction === 'constante' ? 1 : Math.sin((Math.PI * k) / n));
  }
  return r;
}

/**
 * Balayage amont-aval pour F et lambda donnes. Rend null si une tranche est degeneree
 * (m_alpha <= 0, ou dénominateur de l'implicite nul).
 */
function balayer(r: RepereGLE, F: number, lambda: number): BalayageGLE | null {
  const { n } = r;
  const E: number[] = [0];
  const N: number[] = [];
  const m: number[] = [];
  let somme = 0;
  let borne = false;
  let e = 0;
  for (let j = 0; j < n; j++) {
    const brut = r.cos[j] + (r.sin[j] * r.tp[j]) / F;
    if (!(brut > 0)) return null;
    if (brut < M_ALPHA_MIN) borne = true;
    const mc = Math.max(M_ALPHA_MIN, brut);
    const K = (r.cl[j] - r.ult[j]) / F;
    const q = r.sin[j] - (r.tp[j] * r.cos[j]) / F;
    const Xj = lambda * r.f[j] * e;
    const muN = lambda * r.f[j + 1];
    const den = 1 + (q * muN) / mc;
    if (!(Math.abs(den) > 1e-9)) return null;
    const Wj = r.W[j] + r.Ty[j] / F;
    const rhs = e + (q * (Wj + Xj - K * r.sin[j])) / mc - K * r.cos[j] - r.Tr[j] / F;
    const eNew = rhs / den;
    const Nj = (Wj + Xj - muN * eNew - K * r.sin[j]) / mc;
    if (!Number.isFinite(eNew) || !Number.isFinite(Nj)) return null;
    somme += r.cl[j] + Math.max(0, Nj - r.ul[j]) * r.tp[j];
    N.push(Nj);
    m.push(mc);
    E.push(eNew);
    e = eNew;
  }
  return { En: e, somme, E, N, m, borne };
}

/** F_m(lambda) : point fixe F = (somme cap + moment des armatures / R) / D. */
function facteurMoments(r: RepereGLE, Dc: number, mArm: number, lambda: number, F0: number): number | null {
  let F = F0;
  for (let it = 0; it < ITERATIONS_MAX; it++) {
    const b = balayer(r, F, lambda);
    if (!b) return null;
    const Fn = (b.somme + mArm) / Dc;
    if (!Number.isFinite(Fn) || Fn <= 0) return null;
    if (Math.abs(Fn - F) < 1e-12 * Fn) return Fn;
    F = Fn;
  }
  return null;
}

/** F_f(lambda) : zero de la poussee aval E_n(F), par secante depuis F0. */
function facteurForces(r: RepereGLE, lambda: number, F0: number): number | null {
  const g = (F: number): number | null => {
    const b = balayer(r, F, lambda);
    return b ? b.En : null;
  };
  let a = F0;
  let b = F0 * 1.01;
  let ga = g(a);
  let gb = g(b);
  if (ga === null || gb === null) return null;
  for (let it = 0; it < 100; it++) {
    if (ga === gb) return Math.abs(ga) < 1e-9 ? b : null;
    let c = b - (gb * (b - a)) / (gb - ga);
    if (!Number.isFinite(c)) return null;
    // Garde-fou : pas plus d'un facteur 2 par iteration, F reste positif.
    c = Math.min(Math.max(c, b / 2), b * 2);
    const gc = g(c);
    if (gc === null) return null;
    a = b;
    ga = gb;
    b = c;
    gb = gc;
    if (Math.abs(b - a) < 1e-12 * b && Math.abs(gb) < 1e-8 * Math.max(1, Math.abs(r.W[0]))) return b;
    if (Math.abs(b - a) < 1e-13 * b) return b;
  }
  return null;
}

function parametresGLE(p: Preparation): { r: (f: FonctionInterTranches) => RepereGLE; Dc: number; rho: number; mArm: number } | null {
  let Dc = 0;
  for (let i = 0; i < p.tranches.length; i++) Dc += p.Wn[i] * p.sens * p.sinA[i];
  if (!(Dc > 0)) return null;
  return { r: (f) => construireRepere(p, f), Dc, rho: p.D / Dc, mArm: p.momentArmatures / p.c.R };
}

function fonctionDe(d: DonneesBishop): FonctionInterTranches {
  if (d.methode === 'spencer') return 'constante';
  return d.fonction ?? 'demi-sinus';
}

/**
 * Facteurs F_m et F_f pour un lambda donne (mise au point, tests) : pas de recherche de lambda.
 * Rend null pour un cercle sans arc valable ou si un balayage degenere. Meme echelle que F.
 */
export function facteursGLE(
  d: DonneesBishop,
  c: Cercle,
  lambda: number,
  fonction: FonctionInterTranches = 'demi-sinus'
): { Fm: number; Ff: number } | null {
  const n = verifierDonnees(d);
  verifierCercle(c);
  const p = preparer(d, c, n);
  if ('motif' in p) return null;
  const g = parametresGLE(p);
  if (!g) return null;
  const r = g.r(fonction);
  const Fm = facteurMoments(r, g.Dc, g.mArm, lambda, 1);
  if (Fm === null) return null;
  const Ff = facteurForces(r, lambda, Fm);
  if (Ff === null) return null;
  return { Fm: Fm / g.rho, Ff: Ff / g.rho };
}

function resoudreGLE(d: DonneesBishop, p: Preparation): ResultatCercle {
  const g = parametresGLE(p);
  if (!g) return { valide: false, motif: 'moment moteur nul ou négatif dans le sens du glissement' };
  const fonction = fonctionDe(d);
  const r = g.r(fonction);
  const nom = d.methode === 'spencer' ? 'Spencer' : 'Morgenstern-Price';

  let Fcache = 1;
  const h = (lambda: number): { Fm: number; Ff: number } | null => {
    const Fm = facteurMoments(r, g.Dc, g.mArm, lambda, Fcache);
    if (Fm === null) return null;
    const Ff = facteurForces(r, lambda, Fm);
    if (Ff === null) return null;
    Fcache = Fm;
    return { Fm, Ff };
  };
  const ecart = (lambda: number): number | null => {
    const v = h(lambda);
    return v ? (v.Fm - v.Ff) / v.Fm : null;
  };
  const TOL = 1e-11;

  // 1. Secante depuis lambda = 0.
  let lambda: number | null = null;
  let l0 = 0;
  let l1 = 0.1;
  let e0 = ecart(l0);
  let e1 = ecart(l1);
  if (e0 !== null && Math.abs(e0) < TOL) lambda = 0;
  for (let it = 0; lambda === null && it < 60 && e0 !== null && e1 !== null; it++) {
    if (Math.abs(e1) < TOL) {
      lambda = l1;
      break;
    }
    if (e1 === e0) break;
    const l2 = l1 - (e1 * (l1 - l0)) / (e1 - e0);
    if (!Number.isFinite(l2) || Math.abs(l2) > LAMBDA_MAX) break;
    const e2 = ecart(l2);
    l0 = l1;
    e0 = e1;
    l1 = l2;
    e1 = e2;
    if (e2 === null) break;
  }
  // 2. Repli : balayage de [-LAMBDA_MAX ; LAMBDA_MAX], puis Illinois sur le changement de signe le plus proche de 0.
  if (lambda === null) {
    const pas = 0.1;
    const pts: { l: number; e: number }[] = [];
    for (let k = -Math.round(LAMBDA_MAX / pas); k <= Math.round(LAMBDA_MAX / pas); k++) {
      const l = k * pas;
      const e = ecart(l);
      if (e !== null) pts.push({ l, e });
    }
    let meilleur: { a: { l: number; e: number }; b: { l: number; e: number } } | null = null;
    for (let k = 0; k + 1 < pts.length; k++) {
      if (Math.abs(pts[k + 1].l - pts[k].l) > pas * 1.01) continue;
      if (pts[k].e * pts[k + 1].e <= 0) {
        const dist = Math.min(Math.abs(pts[k].l), Math.abs(pts[k + 1].l));
        const dm = meilleur ? Math.min(Math.abs(meilleur.a.l), Math.abs(meilleur.b.l)) : Infinity;
        if (dist < dm) meilleur = { a: pts[k], b: pts[k + 1] };
      }
    }
    if (meilleur) {
      let { a, b } = meilleur;
      let side = 0;
      for (let it = 0; it < 100; it++) {
        const l = (a.l * b.e - b.l * a.e) / (b.e - a.e);
        const e = ecart(l);
        if (e === null) break;
        if (Math.abs(e) < TOL) {
          lambda = l;
          break;
        }
        if (e * b.e > 0) {
          b = { l, e };
          if (side === -1) a = { l: a.l, e: a.e / 2 };
          side = -1;
        } else {
          a = { l, e };
          if (side === 1) b = { l: b.l, e: b.e / 2 };
          side = 1;
        }
      }
    }
  }
  if (lambda === null) {
    return { valide: false, motif: `${nom} : pas de λ dans [−${LAMBDA_MAX} ; ${LAMBDA_MAX}] tel que F_m = F_f (non-convergence)` };
  }

  const fin = h(lambda);
  if (!fin) return { valide: false, motif: `${nom} : non-convergence au λ retenu` };
  const F = fin.Fm / g.rho;
  const bal = balayer(r, fin.Fm, lambda);
  if (!bal || !Number.isFinite(F) || F <= 0) return { valide: false, motif: `${nom} : F non physique` };

  const avertissements = [...p.avertissements];
  const Emax = Math.max(...bal.E);
  if (!(Emax > 0)) {
    return { valide: false, motif: `${nom} : poussées inter-tranches de signe aberrant (aucune compression)` };
  }
  if (bal.E.some((e) => e < -1e-6 * Emax)) {
    avertissements.push('poussée inter-tranches négative (traction) sur une partie de l\'arc');
  }
  if (bal.borne) avertissements.push('m_α borné à 0,2 : sortie de glissement raide');
  if (bal.N.some((Nj, j) => Nj - r.ul[j] < 0)) {
    avertissements.push('pression interstitielle supérieure à la contrainte normale sur une tranche');
  }
  for (let j = 0; j < r.n; j++) p.tranches[r.idx[j]].mAlpha = bal.m[j];

  return {
    valide: true,
    F,
    taux: p.cb.gRe.valeur / F,
    sens: p.sens,
    momentMoteur: p.D * p.c.R,
    tranches: p.tranches,
    avertissements,
    renforts: p.armatures,
    renfortsGeneraux: p.generaux.map((g) => g.res),
    methode: d.methode as MethodeStabilite,
    lambda,
    Fm: fin.Fm / g.rho,
    Ff: fin.Ff / g.rho,
  };
}

/**
 * Stabilite d'un cercle donne : F, taux = gamma_R;e / F, tranches et avertissements.
 * Rend { valide: false, motif } pour un cercle sans arc de glissement valable (hors
 * du terrain, sortie du profil, non convergence, moment moteur nul). Leve sur une
 * saisie incoherente (profil, couches, bandes, cercle), en francais.
 */
export function analyserCercle(d: DonneesBishop, c: Cercle): ResultatCercle {
  const n = verifierDonnees(d);
  verifierCercle(c);
  return analyser(d, c, n);
}

/**
 * Recherche du cercle critique : grille de centres au-dessus du profil et de rayons
 * balayes jusqu'a la cote limite, puis raffinement par motifs (pas divise par 2 jusqu'a
 * 0,05 m) depuis les trois meilleurs cercles de la grille. Les cercles invalides sont
 * ecartes. Le resultat rendu est celui de analyserCercle sur le cercle rendu, au meme
 * nombre de tranches. Cote limite par defaut : la plus haute de la base de la derniere
 * couche et de y_bas - 3H (H = hauteur du profil). Rend null si aucun cercle n'est valide.
 * Point de depart : fondbis, src/briques/stabiliteGenerale.ts, adapte au noyau.
 */
export function rechercherCercleCritique(
  d: DonneesBishop,
  o: OptionsRecherche = {}
): { cercle: Cercle; resultat: Extract<ResultatCercle, { valide: true }>; nbCercles: number } | null {
  const n = verifierDonnees(d);
  const profil = d.profil;
  const xMin = profil[0].x;
  const xMax = profil[profil.length - 1].x;
  const yHaut = Math.max(...profil.map((p) => p.y));
  const yBas = Math.min(...profil.map((p) => p.y));
  const H = Math.max(yHaut - yBas, (xMax - xMin) / 10, 1);
  const coteLimite = o.coteLimite ?? Math.max(d.couches[d.couches.length - 1].base, yBas - 3 * H);

  let nbCercles = 0;
  const evaluer = (c: Cercle): Extract<ResultatCercle, { valide: true }> | null => {
    if (c.R <= 0.1 || c.yc - c.R < coteLimite - EPS) return null;
    nbCercles++;
    const r = analyser(d, c, n);
    if (!r.valide) return null;
    if (o.xGaucheMax !== undefined) {
      const t0 = r.tranches[0];
      if (t0.x - t0.b / 2 > o.xGaucheMax + EPS) return null;
    }
    return r;
  };

  // 1. Grille de centres et de rayons.
  const candidats: { c: Cercle; F: number }[] = [];
  const nx = 14;
  const ny = 8;
  const nr = 10;
  for (let i = 0; i <= nx; i++) {
    const xc = xMin + ((xMax - xMin) * i) / nx;
    for (let j = 0; j <= ny; j++) {
      const yc = yHaut + 0.2 * H + (2.8 * H * j) / ny;
      const rMin = yc - yHaut + 0.05 * H;
      const rMax = yc - coteLimite;
      if (rMax <= rMin) continue;
      for (let k = 0; k <= nr; k++) {
        const c: Cercle = { xc, yc, R: rMin + ((rMax - rMin) * k) / nr };
        const r = evaluer(c);
        if (r) candidats.push({ c, F: r.F });
      }
    }
  }
  // 1 bis. Cercles a l'echelle de la pente elle-meme, seulement si les rayons de la grille sont
  // espaces de plus du quart de la hauteur du profil (cote limite profonde, longs plateaux) : le
  // cercle de pied etait alors manque. Rayons passant par chaque sommet du profil (cercles de pied et
  // de crete), pour les centres de la grille et pour des centres serres autour de la partie non
  // horizontale du profil. Ailleurs la recherche reste celle d'origine.
  const echelle: { c: Cercle; F: number }[] = [];
  const essayer = (c: Cercle): void => {
    const r = evaluer(c);
    if (r) echelle.push({ c, F: r.F });
  };
  const parSommets = (xc: number, yc: number): void => {
    for (const p of profil) {
      const R = Math.hypot(p.x - xc, p.y - yc);
      if (yc - R < yHaut - EPS) essayer({ xc, yc, R });
    }
  };
  const grossiere = (yHaut - coteLimite) / nr > 0.25 * (yHaut - yBas);
  for (let i = 0; i <= nx && grossiere; i++) {
    const xc = xMin + ((xMax - xMin) * i) / nx;
    for (let j = 0; j <= ny; j++) parSommets(xc, yHaut + 0.2 * H + (2.8 * H * j) / ny);
  }
  let xa = Infinity;
  let xb = -Infinity;
  for (let i = 1; i < profil.length; i++) {
    if (Math.abs(profil[i].y - profil[i - 1].y) > EPS) {
      xa = Math.min(xa, profil[i - 1].x);
      xb = Math.max(xb, profil[i].x);
    }
  }
  if (grossiere && xa <= xb) {
    const Hp = yHaut - yBas;
    const n2 = 10;
    for (let i = 0; i <= n2; i++) {
      const xc = xa - Hp + ((xb - xa + 2 * Hp) * i) / n2;
      for (const f of [0.1, 0.4, 0.8, 1.5]) {
        const yc = yHaut + f * Hp;
        parSommets(xc, yc);
        const rMin = yc - yHaut + 0.05 * Hp;
        const rMax = Math.min(yc - coteLimite, yc - yBas + 2 * Hp);
        for (let k = 0; k <= nr && rMax > rMin; k++) essayer({ xc, yc, R: rMin + ((rMax - rMin) * k) / nr });
      }
    }
  }
  if (candidats.length + echelle.length === 0) return null;
  candidats.sort((a, b) => a.F - b.F);
  echelle.sort((a, b) => a.F - b.F);

  // 2. Raffinement par motifs depuis les meilleurs cercles.
  const pasInitial = Math.max((xMax - xMin) / nx, H / 4);
  const directions = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, 1, 1], [0, -1, -1],
  ];
  // Departs : les trois meilleurs de chaque famille, pour que l'une ne masque pas l'autre.
  const departs = [...candidats.slice(0, 3), ...echelle.slice(0, 3)];
  let meilleur = departs.reduce((a, v) => (v.F < a.F ? v : a));
  for (const depart of departs) {
    let courant = depart;
    let pas = pasInitial;
    let coups = 0;
    while (pas > 0.05 && coups < 2000) {
      let ameliore = false;
      for (const [dxc, dyc, dR] of directions) {
        const c: Cercle = {
          xc: courant.c.xc + dxc * pas,
          yc: courant.c.yc + dyc * pas,
          R: courant.c.R + dR * pas,
        };
        const r = evaluer(c);
        if (r && r.F < courant.F - 1e-6) {
          courant = { c, F: r.F };
          ameliore = true;
          coups++;
        }
      }
      if (!ameliore) pas /= 2;
    }
    if (courant.F < meilleur.F) meilleur = courant;
  }

  const resultat = analyser(d, meilleur.c, n);
  if (!resultat.valide) return null;
  return { cercle: meilleur.c, resultat, nbCercles };
}
