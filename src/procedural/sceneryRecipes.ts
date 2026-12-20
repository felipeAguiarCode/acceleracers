import * as THREE from 'three';
import { hash } from '../world/common';

type Form = 'coast' | 'mountain' | 'townhouse' | 'deco' | 'office' | 'tower' | 'store' |
  'warehouse' | 'container' | 'waterTower' | 'stoneTower' | 'station' | 'pagoda' | 'torii' |
  'lifeguard' | 'stands' | 'pit' | 'control' | 'marquee' | 'rock' |
  'glassHeadquarters' | 'stoneOffices' | 'brickWorks' | 'freightDepot';

interface Recipe {
  form: Form;
  width: number;
  depth: number;
  color: string;
  trim?: string;
}

const recipes: Readonly<Record<string, Recipe>> = {
  rock_large: { form: 'rock', width: 3.02, depth: 3.91, color: '#7f7b71' },
  rock_medium: { form: 'rock', width: .99, depth: .69, color: '#8b8270' },
  rock_small: { form: 'rock', width: 1.89, depth: 1.89, color: '#958978' },
  touge_boulder: { form: 'rock', width: 1.88, depth: 1.81, color: '#767870' },
  touge_rock_tall: { form: 'rock', width: .99, depth: .69, color: '#696965' },
  building_house: { form: 'coast', width: 1.56, depth: 1.23, color: '#d3b68e', trim: '#934d39' },
  building_tower: { form: 'stoneTower', width: 1, depth: 1, color: '#bd9d78' },
  coast_villa_a: { form: 'coast', width: .99, depth: .97, color: '#e3ceb0', trim: '#a05740' },
  coast_villa_b: { form: 'coast', width: 1.35, depth: 1.08, color: '#d3a67c', trim: '#904736' },
  coast_townhouse_a: { form: 'townhouse', width: .54, depth: .58, color: '#b65d49', trim: '#e4be9f' },
  coast_townhouse_b: { form: 'townhouse', width: .54, depth: .58, color: '#d6a556', trim: '#f2d4ac' },
  coast_townhouse_c: { form: 'townhouse', width: .68, depth: .44, color: '#7da0ac', trim: '#debf9d' },
  touge_house_a: { form: 'mountain', width: 1.35, depth: 1.08, color: '#b9a893', trim: '#514e4f' },
  touge_house_b: { form: 'mountain', width: .99, depth: .97, color: '#cabca7', trim: '#4e3934' },
  touge_station: { form: 'station', width: 2.21, depth: 2.07, color: '#ded0ae', trim: '#655445' },
  touge_torii: { form: 'torii', width: .87, depth: .93, color: '#b34130', trim: '#3a3335' },
  sakura_pagoda: { form: 'pagoda', width: .48, depth: .48, color: '#9a433b', trim: '#3b3944' },
  miami_deco_a: { form: 'deco', width: 1.84, depth: 1.13, color: '#d7a8b7', trim: '#b0e1da' },
  miami_deco_b: { form: 'deco', width: 1.42, depth: .64, color: '#a6cfcc', trim: '#eab6a6' },
  miami_tower_a: { form: 'tower', width: .30, depth: .30, color: '#819da9' },
  miami_tower_b: { form: 'tower', width: .23, depth: .25, color: '#788598' },
  miami_lifeguard: { form: 'lifeguard', width: .99, depth: 1.20, color: '#6bb0bb', trim: '#ec9c72' },
  c1_a: { form: 'office', width: .68, depth: .73, color: '#949c9f' },
  c1_c: { form: 'office', width: .99, depth: 1.22, color: '#a7a598' },
  c1_g: { form: 'office', width: .57, depth: .54, color: '#978687' },
  c1_j: { form: 'office', width: 1.23, depth: .79, color: '#b1b4ac' },
  c1_m: { form: 'tower', width: .39, depth: .39, color: '#a2a9af' },
  c1_skyscraper_b: { form: 'tower', width: .30, depth: .30, color: '#8c9ca8' },
  c1_skyscraper_d: { form: 'tower', width: .23, depth: .25, color: '#747887' },
  'kasumi_tower-a': { form: 'tower', width: .47, depth: .47, color: '#9c9aa7' },
  'kasumi_tower-b': { form: 'tower', width: .30, depth: .30, color: '#8ba1ad' },
  'kasumi_tower-e': { form: 'tower', width: .32, depth: .30, color: '#a1a49d' },
  'kasumi_store-c': { form: 'store', width: .99, depth: 1.22, color: '#9ba5ad', trim: '#6ea8ad' },
  'kasumi_store-h': { form: 'store', width: .68, depth: .78, color: '#c19a88', trim: '#d5897f' },
  'kasumi_store-n': { form: 'store', width: .94, depth: .73, color: '#b4aeb2', trim: '#a47d9b' },
  'kasumi_warehouse-b': { form: 'warehouse', width: 1.42, depth: .86, color: '#9aaba9' },
  'kasumi_warehouse-q': { form: 'warehouse', width: 2.43, depth: 2.01, color: '#a49c91' },
  'kasumi_container-a': { form: 'container', width: 1.07, depth: 2.36, color: '#925d50' },
  'kasumi_water-tower': { form: 'waterTower', width: .40, depth: .39, color: '#9ea9a6' },
  business_glass: { form: 'glassHeadquarters', width: .48, depth: .43, color: '#6b929d', trim: '#bac7c8' },
  business_stone: { form: 'stoneOffices', width: 1.26, depth: .86, color: '#bdb3a0', trim: '#e0d9cd' },
  business_brick: { form: 'brickWorks', width: 1.76, depth: 1.17, color: '#946453', trim: '#a49988' },
  business_freight: { form: 'freightDepot', width: 2.02, depth: 1.30, color: '#899da0', trim: '#d0b883' },
  gp_bleachers: { form: 'stands', width: 1.12, depth: 1.12, color: '#a9ada9', trim: '#a54748' },
  gp_grandstand: { form: 'stands', width: .84, depth: .86, color: '#b4b8b1', trim: '#a54748' },
  gp_garage: { form: 'pit', width: 1.43, depth: 1.56, color: '#b6b8b3', trim: '#387280' },
  gp_control: { form: 'control', width: 1.96, depth: 2.04, color: '#b6bab5', trim: '#527781' },
  gp_marquee: { form: 'marquee', width: 2.86, depth: 1.43, color: '#b5ab9b', trim: '#aa544a' },
};

export const proceduralSceneryIds = Object.keys(recipes);

export function sceneryRecipe(id: string): Recipe | undefined {
  return Object.hasOwn(recipes, id) ? recipes[id] : undefined;
}

/** Surface codes shared by the generator and its material. */
export const SURFACE = { solid: 0, facade: 1, rock: 2, lit: 3, metal: 4, sign: 5, ribbed: 6, shop: 7,
  curtainWall: 8, factoryMasonry: 9, companyBand: 10 } as const;
type Ink = { color: THREE.Color; surface: number; columns?: number; rows?: number };
type Point = readonly [number, number, number];

class Shell {
  private positions: number[] = [];
  private colors: number[] = [];
  private uv: number[] = [];
  private surface: number[] = [];
  private indices: number[] = [];

  face(points: readonly Point[], ink: Ink) {
    const first = this.positions.length / 3;
    const u = ink.columns ?? 1, v = ink.rows ?? 1;
    for (const [i, [x, y, z]] of points.entries()) {
      this.positions.push(x, y, z);
      this.colors.push(ink.color.r, ink.color.g, ink.color.b);
      this.uv.push(i === 1 || i === 2 ? u : 0, i >= 2 ? v : 0);
      this.surface.push(ink.surface);
    }
    for (let i = 1; i + 1 < points.length; i++) this.indices.push(first, first + i, first + i + 1);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, wall: Ink, top = wall) {
    const a = x - w / 2, b = x + w / 2, f = z - d / 2, g = z + d / 2, t = y + h;
    this.face([[a, y, g], [b, y, g], [b, t, g], [a, t, g]], wall);
    this.face([[b, y, g], [b, y, f], [b, t, f], [b, t, g]], wall);
    this.face([[b, y, f], [a, y, f], [a, t, f], [b, t, f]], wall);
    this.face([[a, y, f], [a, y, g], [a, t, g], [a, t, f]], wall);
    this.face([[a, t, g], [b, t, g], [b, t, f], [a, t, f]], top);
    this.face([[a, y, f], [b, y, f], [b, y, g], [a, y, g]], top);
  }

  gable(y: number, w: number, h: number, d: number, roof: Ink, gable: Ink, offset = 0) {
    const a = -w / 2, b = w / 2, f = offset - d / 2, g = offset + d / 2;
    const front: Point = [0, y + h, g], rear: Point = [0, y + h, f];
    this.face([[a, y, g], front, rear, [a, y, f]], roof);
    this.face([front, [b, y, g], [b, y, f], rear], roof);
    this.face([[a, y, g], [b, y, g], front], gable);
    this.face([[b, y, f], [a, y, f], rear], gable);
  }

  // Rectangular roof with a tapered upper ring. A second contrasting ring can cap the eaves.
  hip(y: number, w: number, h: number, d: number, fraction: number, ink: Ink, z = 0) {
    const outer: Point[] = [[-w/2, y, z+d/2], [w/2, y, z+d/2], [w/2, y, z-d/2], [-w/2, y, z-d/2]];
    const inner: Point[] = outer.map(([x, , p]) => [x * fraction, y + h, z + (p - z) * fraction]);
    for (let i = 0; i < 4; i++) this.face([outer[i], outer[(i + 1) % 4], inner[(i + 1) % 4], inner[i]], ink);
    this.face(inner, ink);
  }

  round(y: number, h: number, base: number, top: number, sides: number, ink: Ink) {
    const ring = (r: number, level: number): Point[] => Array.from({ length: sides }, (_, i) => {
      const a = i / sides * Math.PI * 2;
      return [Math.sin(a) * r, level, Math.cos(a) * r];
    });
    const lower = ring(base, y), upper = ring(top, y + h);
    for (let i = 0; i < sides; i++) this.face([lower[i], lower[(i + 1) % sides], upper[(i + 1) % sides], upper[i]], ink);
    this.face(upper, ink);
  }

  finish() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('scenerySurface', new THREE.Float32BufferAttribute(this.surface, 1));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    return geo;
  }
}

const paint = (color: THREE.ColorRepresentation, surface: number = SURFACE.solid): Ink => ({ color: new THREE.Color(color), surface });
const roofMetal = paint('#5d6267');
const wood = paint('#523e39');
const white = paint('#e9ded0');
const dark = paint('#34393c');
const floor = paint('#8f9088');

/** A faceted closed stone, with correlated points around uneven strata and a flattened contact patch. */
export function rockGeometry(width: number, depth: number, seed: number, high: boolean, color: string) {
  const shell = new Shell();
  const sides = high ? 9 : 6;
  const turn = hash(seed + 3) * .6;
  const lean = (hash(seed + 16) - .5) * width * .34;
  const layers = high ? [[.05, .7], [.32, 1], [.68, .83], [.94, .44]] : [[.04, .73], [.44, 1], [.88, .53]];
  const form = Array.from({ length: sides }, (_, i) => .77 + hash(seed + i * 3.71) * .23);
  const rings = layers.map(([y, r], row): Point[] => form.map((edge, i) => {
    const a = turn + i * 2 * Math.PI / sides + (hash(seed + i * 7.4) - .5) * .28;
    const radius = r * edge * (.86 + .14 * hash(seed + i * 5.1 + row * 2.3));
    return [Math.sin(a) * radius * width * .5 + lean * y, y + (row ? .12 : .022) * (hash(seed + i + row * 14) - .5),
      Math.cos(a) * radius * depth * .5 + Math.sin(seed) * depth * .11 * y];
  }));
  const stone = new THREE.Color(color);
  const tone = (i: number) => ({ color: stone.clone().multiplyScalar(.77 + hash(seed + i * 3.2) * .44), surface: SURFACE.rock });
  for (let row = 0; row < rings.length - 1; row++) for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    shell.face([rings[row][i], rings[row][j], rings[row + 1][i]], tone(row * 22 + i));
    shell.face([rings[row][j], rings[row + 1][j], rings[row + 1][i]], tone(row * 22 + i + .3));
  }
  const upper = rings[rings.length - 1];
  const tip: Point = [lean * 1.3, 1, depth * (hash(seed + 9) - .5) * .28];
  for (let i = 0; i < sides; i++) shell.face([upper[i], upper[(i + 1) % sides], tip], tone(90 + i));
  shell.face([...rings[0]].reverse(), tone(89));
  return shell.finish();
}

function buildArchitecture(id: string, recipe: Recipe, variant: number, detail: boolean) {
  const { form, width: w, depth: d, color, trim } = recipe;
  const shell = new Shell();
  const hue = new THREE.Color(color).multiplyScalar(.91 + variant * .04);
  const wall = paint(hue), edge = paint(trim ?? '#9ca4a5');
  const roof = paint(trim ?? '#68656a');
  const facade = (columns: number, rows: number): Ink => ({ color: hue, surface: SURFACE.facade, columns, rows });
  const box = (y: number, h: number, width: number, depth: number, ink: Ink, cap?: Ink) =>
    shell.box(0, y, 0, width, h, depth, ink, cap);

  switch (form) {
    case 'coast':
    case 'mountain': {
      const mountain = form === 'mountain';
      box(0, .11, w * .96, d * .94, mountain ? wood : floor);
      box(.11, .55, w * .89, d * .88, facade(3, 2), wall);
      shell.gable(.66, w, .32, d, roof, wall);
      if (detail) {
        for (const x of [-.42, .42]) shell.box(x * w, .1, 0, .035 * w, .57, d * .9, mountain ? wood : white);
        shell.box(.18 * w, .72, -.22 * d, .13 * w, .24, .15 * d, roof);
      }
      break;
    }
    case 'townhouse':
      box(0, .21, w * .96, d * .93, facade(3, 1), wall);
      box(.21, .64, w * .96, d * .93, facade(3 + variant % 2, 3), wall);
      box(.21, .025, w, d, edge);
      shell.hip(.85, w, .14, d, .30, paint('#784940'));
      if (detail) for (const y of [.39, .60]) shell.box(.47 * w, y, 0, .10 * w, .045, .74 * d, dark, edge);
      break;
    case 'deco':
      box(0, .23, w, d * .86, { ...facade(5, 1), surface: SURFACE.shop }, wall);
      box(.23, .57, w * .96, d * .92, facade(5, 3), wall);
      box(.80, .10, w * .64, d * .82, edge);
      shell.box(-w * .24, .90, d * .13, w * .22, .10, d * .42, roof);
      for (const y of detail ? [.22, .38, .55, .72] : [.22, .71])
        box(y, .024, w, d, paint(edge.color, SURFACE.lit));
      break;
    case 'office':
    case 'tower': {
      const tower = form === 'tower';
      const setback = tower && variant !== 1;
      box(0, .13, w, d, { ...facade(4, 1), surface: SURFACE.shop }, wall);
      box(.13, setback ? .68 : .82, w * .96, d * .94, facade(5, tower ? 19 + variant * 2 : 8 + variant), roofMetal);
      if (setback) box(.81, .14, w * .76, d * .75, facade(4, 4), roofMetal);
      box(.95, .05, w * .69, d * .7, roofMetal);
      if (detail) for (const x of [-.45, .45]) shell.box(x * w, .13, 0, w * .045, .69, d, edge);
      break;
    }
    case 'glassHeadquarters': {
      const glass = (columns: number, rows: number) => ({ ...facade(columns, rows), surface: SURFACE.curtainWall });
      const ledge = .73 + variant * .027;
      box(0, .11, w, d, { ...glass(5, 2), surface: SURFACE.shop }, roofMetal);
      box(.11, ledge - .11, w * .91, d * .89, glass(7, 17 + variant * 2), roofMetal);
      shell.box((variant - 1.5) * w * .053, ledge, .05 * d, w * .68, .94 - ledge, d * .64, glass(5, 5), roofMetal);
      box(.94, .025, w * .57, d * .51, edge);
      shell.box(w * .06, .965, 0, w * .18, .035, d * .21, roofMetal);
      if (detail) for (const y of [.11, .38, .62])
        box(y, .009, w * .93, d * .91, edge);
      break;
    }
    case 'stoneOffices': {
      box(0, .22, w, d, { ...facade(6, 1), surface: SURFACE.shop }, wall);
      box(.22, .59, w * .91, d * .94, facade(6 + variant, 3 + variant % 2), roofMetal);
      box(.81, .065, w * .94, d * .98, edge, roofMetal);
      shell.box(w * .19, .875, -.16 * d, .31 * w, .125, d * .28, roofMetal, floor);
      shell.box(0, .17, .48 * d, w * .44, .06, d * .27, paint(edge.color, SURFACE.companyBand), roofMetal);
      if (detail) for (const x of [-.2, .2]) shell.box(x * w, 0, .53 * d, .023 * w, .185, .025 * d, edge);
      break;
    }
    case 'brickWorks': {
      const brick = (columns: number, rows: number) => ({ ...facade(columns, rows), surface: SURFACE.factoryMasonry });
      box(0, .12, w, d, floor);
      box(.12, .66, w * .96, d * .94, brick(8 + variant, 2), roofMetal);
      box(.76, .065, w, d, edge, roofMetal);
      shell.box(-w * .30, .825, -.12 * d, w * .25, .175, d * .36, brick(2, 1), roofMetal);
      if (detail) for (const x of [-.29, .29])
        shell.box(x * w, .11, d * .48, w * .135, .17, .021 * d, dark);
      break;
    }
    case 'freightDepot': {
      box(0, .61, w * .95, d * .94, paint(hue, SURFACE.ribbed), floor);
      for (const x of [-.24, .24]) {
        // The raised rear edge and contrasting clerestory make the pair readable from the elevated road.
        shell.box(x * w, .60, -.07 * d, w * .48, .21, d * .48, facade(5, 1), roofMetal);
        shell.box(x * w, .81, -.20 * d, w * .48, .19, d * .32, roofMetal);
      }
      shell.box(0, .39, .47 * d, .84 * w, .08, .13 * d, paint(edge.color, SURFACE.companyBand), roofMetal);
      if (detail) for (const x of [-.32, 0, .32])
        shell.box(x * w, .025, .469 * d, w * .22, .365, .023 * d, paint('#434b4e', SURFACE.ribbed));
      break;
    }
    case 'store':
    case 'pit':
    case 'control': {
      const upper = form === 'control';
      box(0, .23, w * .97, d * .92, { ...facade(5, 1), surface: SURFACE.shop }, wall);
      box(.23, upper ? .26 : .62, w * .93, d * .88, facade(5, upper ? 1 : 3), roofMetal);
      box(upper ? .49 : .85, .07, w, d, edge);
      if (upper) {
        box(.56, .33, w * .68, d * .63, facade(4, 2), wall);
        box(.90, .10, w * .76, d * .70, roofMetal);
      } else box(.92, .08, w * .62, d * .65, roofMetal);
      break;
    }
    case 'warehouse':
      box(0, .73, w * .94, d * .93, paint(hue, SURFACE.ribbed), floor);
      shell.gable(.73, w, .27, d, roofMetal, wall);
      if (detail) for (const x of [-.25, .25]) shell.box(w * x, .02, d * .47, w * .22, .41, .03 * d, dark);
      break;
    case 'container':
      box(0, .98, w, d, paint(hue, SURFACE.ribbed), roofMetal);
      for (const y of [.01, .96]) box(y, .028, w * 1.008, d, edge);
      break;
    case 'waterTower':
      for (const x of [-.28, .28]) for (const z of [-.28, .28]) {
        shell.box(w * x, 0, d * z, w * .16, .74, d * .16, roofMetal);
      }
      shell.round(.65, .09, w * .24, w * .50, 8, wall);
      shell.round(.74, .18, w * .50, w * .50, 8, paint(hue, SURFACE.metal));
      shell.round(.92, .08, w * .50, w * .16, 8, roofMetal);
      break;
    case 'stoneTower':
      box(0, .74, w * .85, d * .85, facade(2, 3), wall);
      box(.74, .18, w * .94, d * .94, facade(2, 1), wall);
      box(.92, .035, w, d, floor);
      for (const x of [-.39, .39]) for (const z of [-.39, .39])
        shell.box(x * w, .95, z * d, w * .22, .05, d * .22, wall);
      break;
    case 'station':
      shell.box(0, 0, -d * .08, w * .88, .64, d * .76, facade(5, 2), wall);
      shell.gable(.64, w, .36, d * .80, roof, wall, -d * .09);
      shell.box(0, .46, d * .32, w * .98, .05, d * .34, roof);
      for (const x of [-.41, -.14, .14, .41])
        shell.box(w * x, 0, d * .45, .04 * w, .46, .045 * d, wood);
      shell.box(0, 0, d * .35, w, .06, d * .29, floor);
      shell.face([[-w*.30,.525,d*.304], [w*.30,.525,d*.304], [w*.30,.625,d*.304], [-w*.30,.625,d*.304]],
        paint('#cbf1b3', SURFACE.sign));
      break;
    case 'torii':
      for (const x of [-.32, .32]) {
        shell.box(w*x, 0, 0, w*.14, .88, d*.19, wall);
        shell.box(w*x, 0, 0, w*.16, .105, d*.23, dark);
      }
      box(.63, .095, w*.92, d*.26, wall);
      box(.83, .08, w, d*.37, wall);
      box(.91, .04, w, d*.41, dark);
      for (const x of [-.42, .42]) shell.box(w*x, .95, 0, w*.16, .05, d*.44, roof);
      box(.72, .11, w*.11, d*.12, dark);
      break;
    case 'pagoda':
      box(0, .07, w, d, floor);
      for (let level = 0; level < 5; level++) {
        const step = .15 + level * .167, size = 1 - level * .13;
        box(step - .082, .08, w*size*.64, d*size*.64, facade(3, 1), wall);
        box(step, .016, w*size, d*size, edge);
        shell.hip(step + .016, w*size*.98, .074, d*size*.98, .43, roofMetal);
        if (detail) for (const x of [-.42, .42])
          shell.box(x * w * size, step + .015, d * size * .44, w * size * .12, .023, d * size * .10, roof);
      }
      shell.round(.90, .10, w*.056, w*.012, 6, paint('#b8a363', SURFACE.metal));
      break;
    case 'lifeguard':
      for (const x of [-.33, .33]) for (const z of [-.34, .22])
        shell.box(x*w, 0, z*d, .065*w, .48, .06*d, white);
      box(.46, .06, w, d*.86, edge);
      shell.box(0, .52, -d*.12, w*.75, .31, d*.63, facade(2, 1), wall);
      shell.hip(.83, w, .17, d*.82, .44, edge, -d*.10);
      if (detail) for (let i=0; i<5; i++)
        shell.box(0, .075*i, d*(.47-i*.053), .29*w, .055, d*.09, white);
      break;
    case 'stands': {
      const steps = detail ? 8 : 4;
      const covered = id === 'gp_grandstand';
      for (let i = 0; i < steps; i++) {
        const z = d * (.5 - (i + .5) / steps);
        const height = .11 + i / (steps - 1) * (covered ? .5 : .88);
        shell.box(0, 0, z, w, height, d / steps, floor, i % 2 ? white : edge);
      }
      if (covered) {
        for (const x of [-.45, 0, .45]) shell.box(w*x, .53, -d*.44, .055*w, .40, .06*d, dark);
        shell.box(0, .93, -d*.16, w, .07, d*.65, edge);
      }
      break;
    }
    case 'marquee':
      for (const x of [-.45, .45]) for (const z of [-.43, .43])
        shell.box(w*x, 0, d*z, w*.026, .77, d*.043, wall);
      box(.75, .05, w, d, edge);
      shell.hip(.80, w, .20, d, .12, edge);
      break;
  }
  return shell.finish();
}

export function sceneryGeometry(id: string, variant = 0, detail = true): THREE.BufferGeometry | undefined {
  const recipe = sceneryRecipe(id);
  if (!recipe) return undefined;
  return recipe.form === 'rock'
    ? rockGeometry(recipe.width, recipe.depth, 41 + variant * 23, detail, recipe.color)
    : buildArchitecture(id, recipe, variant, detail);
}
