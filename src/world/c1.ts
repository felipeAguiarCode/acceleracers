import * as THREE from 'three';
import { getRoadSample, RAIL_OFFSET, sceneryPoint } from '../track';
import { C1_INNER, C1_SITES, C1_TREES, C1_TUNNELS } from '../tracks/c1Inner';
import {
  addInstances,
  canvasTexture,
  getMatrix,
  getPoolTexture,
  getTerrainStrip,
  hash,
  markGuardrails,
  type Chunk,
  type Materials,
  type WorldTheme,
} from './common';
import { tokyoBackdrop } from './c1City';
import { junctionSign, routeMarker } from '../procedural/roadSigns';
import { dressTunnelPortal, portalSignKey } from './tunnelPortals';

const MODELS = ['c1_a', 'c1_c', 'c1_g', 'c1_j', 'c1_m', 'c1_skyscraper_b', 'c1_skyscraper_d'];
const PARK_TREES = ['woodland_broadleaf_2', 'woodland_broadleaf_4'];
const SIGNS = [
  [400, '浜崎橋', 'Hamazakibashi JCT', '銀座　日本橋', 'Ginza    Nihonbashi'],
  [980, '芝浦', 'Shibaura', '銀座　羽田', 'Ginza    Haneda'],
  [1805, '汐留', 'Shiodome', '銀座　江戸橋', 'Ginza    Edobashi'],
  [2190, '汐留', 'Shiodome', '銀座　京橋', 'Ginza    Kyobashi'],
  [2930, '銀座', 'Ginza', '京橋　日本橋', 'Kyobashi    Nihonbashi'],
  [3650, '新富町', 'Shintomicho', '京橋　日本橋', 'Kyobashi    Nihonbashi'],
  [4770, '江戸橋', 'Edobashi JCT', '神田橋　竹橋', 'Kandabashi    Takebashi'],
  [5385, '日本橋', 'Nihonbashi', '神田橋　箱崎', 'Kandabashi    Hakozaki'],
  [5925, '常盤橋', 'Tokiwabashi', '神田橋　竹橋', 'Kandabashi    Takebashi'],
  [6380, '神田橋', 'Kandabashi JCT', '竹橋　霞が関', 'Takebashi    Kasumigaseki'],
  [6890, '大手町', 'Otemachi', '竹橋　北の丸', 'Takebashi    Kitanomaru'],
  [7340, '竹橋', 'Takebashi JCT', '北の丸　霞が関', 'Kitanomaru    Kasumigaseki'],
  [8285, '三宅坂', 'Miyakezaka JCT', '霞が関　谷町', 'Kasumigaseki    Tanimachi'],
  [9770, '霞が関', 'Kasumigaseki', '谷町　芝公園', 'Tanimachi    Shiba-koen'],
  [11120, '谷町', 'Tanimachi JCT', '一ノ橋　芝公園', 'Ichinohashi    Shiba-koen'],
  [11930, '飯倉', 'Iikura', '一ノ橋　芝公園', 'Ichinohashi    Shiba-koen'],
  [12850, '一ノ橋', 'Ichinohashi JCT', '芝公園　汐留', 'Shiba-koen    Shiodome'],
  [13335, '芝公園', 'Shiba-koen', '浜崎橋　汐留', 'Hamazakibashi    Shiodome'],
] as const;
const box = new THREE.BoxGeometry(1, 1, 1);
const signPlane = new THREE.PlaneGeometry(1, 1);
const lampPool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const neutral = new THREE.Color(1, 1, 1);

function standard(name: string, color: string) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.84, side: THREE.DoubleSide });
  mat.name = name;
  return mat;
}
function wallFinish(name: string, color: string, ceramic = false) {
  const material = standard(name, color);
  material.map = canvasTexture(
    512,
    256,
    (context) => {
      context.fillStyle = ceramic ? '#d9d7d0' : '#eeece6';
      context.fillRect(0, 0, 512, 256);
      if (ceramic) {
        for (let row = 0; row < 8; row++)
          for (let col = -1; col < 8; col++) {
            const x = col * 64 + (row % 2) * 32,
              y = row * 32;
            const light = 91 + 6 * hash(row * 17 + col);
            context.fillStyle = 'hsl(42 10% ' + light + '%)';
            context.fillRect(x + 1.3, y + 1.1, 61.7, 29.8);
          }
      } else {
        for (let i = 0; i < 2900; i++) {
          context.fillStyle = 'rgba(60,54,47,' + (0.03 + 0.11 * hash(i + 8)) + ')';
          context.fillRect(hash(i + 100) * 512, hash(7 * i + 5) * 256, 1 + hash(i) * 3, 1.4);
        }
        context.fillStyle = '#c4c2bb';
        context.fillRect(0, 0, 2.6, 256);
        for (const x of [45, 467])
          for (const y of [51, 205]) {
            context.beginPath();
            context.arc(x, y, 1.9, 0, 2 * Math.PI);
            context.fill();
          }
      }
    },
    true,
  );
  material.map.anisotropy = 4;
  if (ceramic) material.roughness = 0.48;
  return material;
}
/** Section vertices are lateral distance and vertical offset from the road. */
function section(chunk: Chunk, from: number, to: number, points: number[][], mat: THREE.Material, name: string) {
  if (to <= from) return;
  const geo = getTerrainStrip(
    from,
    to,
    points.map((p) => p[0]),
    (_s, _x, i, y) => ({ y: y + points[i][1], color: neutral }),
    3,
  );
  if (mat instanceof THREE.MeshStandardMaterial && mat.map) {
    const offsets = [0];
    for (let i = 1; i < points.length; i++) {
      offsets.push(offsets[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    const rows = geo.getAttribute('position').count / points.length,
      uv: number[] = [];
    for (let row = 0; row < rows; row++) {
      const distance = THREE.MathUtils.lerp(from, to, row / (rows - 1));
      for (const offset of offsets) uv.push(distance / 4, offset / 2);
    }
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.receiveShadow = true;
  chunk.group.add(mesh);
  return mesh;
}
function instances(
  chunk: Chunk,
  mesh: THREE.BufferGeometry,
  material: THREE.Material,
  poses: THREE.Matrix4[],
  name: string,
) {
  const item = addInstances(chunk.group, mesh, material, poses);
  if (item) item.name = name;
  return item;
}
const scale = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function guide(chunk: Chunk, m: Materials, index: number) {
  const [s] = SIGNS[index];
  const posts = [-1, 1].map((side) => getMatrix(s, side * (RAIL_OFFSET + .88), 2.95, scale(.34, 8.25, .43)));
  posts.push(getMatrix(s, 0, 7.02, scale(2 * RAIL_OFFSET + 2.1, .40, .64)));
  instances(chunk, box, m.c1Frame, posts, 'Guide sign gantry');
  const panel = new THREE.Mesh(signPlane, m['c1Sign' + index]);
  panel.applyMatrix4(getMatrix(s - 0.38, 0, 6.53, scale(9.05, 2.69, 1), Math.PI));
  panel.name = 'C1 bilingual direction sign';
  chunk.group.add(panel);
  instances(chunk, box, m.c1Frame, [-3.8, 3.8].map(x => getMatrix(s - .18, x, 6.53, scale(.19, 2.77, .16))),
    'Guide panel supports');
}
const isTrench = (s: number) => s > 2250 && s < 4820;
function addExpressway(chunk: Chunk, m: Materials) {
  const { start, end } = chunk,
    rail = RAIL_OFFSET;
  const seals: THREE.Matrix4[] = [],
    columns: THREE.Matrix4[] = [],
    uprights: THREE.Matrix4[] = [],
    shields: THREE.Matrix4[] = [];
  section(chunk, start, end, [
    [-rail - .56, -.74], [-rail + .08, -1.42], [-rail + .84, -1.58],
    [rail - .84, -1.58], [rail - .08, -1.42], [rail + .56, -.74],
  ], m.c1Concrete, 'Closed expressway deck soffit');
  for (const side of [-1, 1]) {
    const edge = [
      [rail, -1.46],
      [rail - 0.18, 0.2],
      [rail + 0.08, 0.75],
      [rail + 0.08, 1.15],
      [rail + 0.44, 1.15],
      [rail + 0.57, -1.46],
    ].map(([x, y]) => [side * x, y]);
    const parapet = section(chunk, start, end, edge, m.c1Barrier, 'Expressway concrete parapet');
    markGuardrails(chunk, parapet ?? null);
    section(
      chunk,
      start,
      end,
      [
        [side * (rail + 0.48), -0.7],
        [side * (rail + 0.48), -1.65],
      ],
      m.c1Girder,
      'Steel deck fascia',
    );
    const beam = side * rail * .56;
    section(chunk, start, end, [
      [beam - .47, -1.48], [beam - .32, -2.17], [beam + .32, -2.17], [beam + .47, -1.48],
    ], m.c1Girder, 'Longitudinal bridge box girder');
    for (const [a, b, height] of [
      [2260, 4770, 3.6],
      [11440, 12180, 1.65],
      [13010, 13590, 1.85],
    ]) {
      const lo = Math.max(start, a),
        hi = Math.min(end, b);
      if (hi <= lo) continue;
      const x = side * (rail + 0.42);
      section(
        chunk,
        lo,
        hi,
        [
          [x, 1.14],
          [x, 1.14 + height],
        ],
        isTrench(lo) ? m.c1Stone : m.c1Screen,
        'Retaining wall and noise panels',
      );
      section(
        chunk,
        lo,
        hi,
        [
          [x, 1.14 + height],
          [x + side * 0.24, 1.14 + height],
        ],
        m.c1Frame,
        'Parapet coping',
      );
      for (let s = Math.ceil(lo / 6) * 6; s < hi; s += 6)
        uprights.push(getMatrix(s, x - side * 0.08, 1.14 + height * 0.5, scale(0.15, height, 0.12)));
    }
  }
  for (let s = Math.ceil(start / 36) * 36; s < end; s += 36) {
    if (C1_TUNNELS.some((t) => s >= t.start - 2 && s <= t.end + 2)) continue;
    const y = getRoadSample(s).position.y;
    if (y > 5) {
      const twin = y > 13 ? rail * .42 : 0;
      const ground = -.28;
      for (const x of twin ? [-twin, twin] : [0]) {
        const shaft = y - 2.26 - ground;
        columns.push(
          getMatrix(s, x, ground - y + shaft / 2, scale(twin ? 2.05 : 3.5, shaft, 2.48)),
          getMatrix(s, x, ground - y + .26, scale(twin ? 3.25 : 4.7, .74, 3.56)),
        );
      }
      columns.push(
        getMatrix(s, 0, -1.94, scale(rail * 1.78, .86, 2.9)),
      );
      if (Math.round(s / 36) % 2 === 0) seals.push(getMatrix(s, 0, .013, scale(rail * 1.72, .015, .11)));
    }
    if (Math.round(s / 36) % 8 === 0) shields.push(getMatrix(s, rail + .56, 1.96, scale(1.36, 1.53, 1), Math.PI));
  }
  instances(chunk, box, m.c1Frame, uprights, 'Noise barrier frames');
  instances(chunk, box, m.c1Concrete, columns, 'Elevated carriageway piers');
  instances(chunk, box, m.c1Joint, seals, 'Expansion joints');
  instances(chunk, signPlane, m.c1Shield, shields, 'Inner loop reassurance markers');
  SIGNS.forEach(([s], i) => {
    if (s >= start && s < end) guide(chunk, m, i);
  });
  function place(sites: number[][], models: string[], trees: boolean) {
    for (const [s, x, z, height, model] of sites) {
      if (s < start || s >= end) continue;
      const track = C1_INNER.track(),
        p = track.project(x, z, s),
        road = getRoadSample(p.distance, track);
      chunk.placements[models[model]].push({
        distance: p.distance,
        lateral: -p.lateral,
        height: -road.position.y - 0.16,
        scale: height,
        angle: trees ? hash(s + x) * Math.PI * 2 : Math.PI / 2,
      });
    }
  }
  place(C1_SITES, MODELS, false);
  place(C1_TREES, PARK_TREES, true);
}

function addBores(chunk: Chunk, _circuit: typeof C1_INNER, m: Materials) {
  const lights: THREE.Matrix4[] = [],
    pools: THREE.Matrix4[] = [],
    ribs: THREE.Matrix4[] = [];
  const w = RAIL_OFFSET + 1.15,
    roof = 6.25;
  const opening: [number, number][] = [
    [-w, 0], [-w, roof - .46], [-w + .65, roof],
    [w - .65, roof], [w, roof - .46], [w, 0],
  ];
  for (const t of C1_TUNNELS) {
    const lo = Math.max(chunk.start, t.start),
      hi = Math.min(chunk.end, t.end);
    if (hi <= lo) continue;
    const short = t.end - t.start < 140;
    const park = t.name === 'Kitanomaru Tunnel' || t.name === 'Chiyoda Tunnel';
    const outer = w + (park ? 23 : 13);
    const rim = w + 2.1;
    const top = (s: number) => roof + 1.1 + (park ? 1.2 * Math.min(1, (s - t.start) / 26, (t.end - s) / 26) : 0);
    // Join the box to the park or street above it. The outside slopes meet city ground
    // at its absolute elevation, even on a graded tunnel approach.
    const cover = getTerrainStrip(
      lo,
      hi,
      [-outer, -rim, 0, rim, outer],
      (s, x, _i, roadY) => ({
        y: Math.abs(x) === outer ? -0.14 : roadY + top(s),
        color: neutral,
      }),
      4,
    );
    const mesh = new THREE.Mesh(cover, park ? m.c1Park : m.c1Street);
    mesh.name = park ? 'Parkland over tunnel' : 'City street over tunnel';
    mesh.receiveShadow = true;
    chunk.group.add(mesh);
    for (const portal of [t.start, t.end]) {
      if (portal < chunk.start || portal >= chunk.end) continue;
      const sample = getRoadSample(portal);
      const wing: number[] = [];
      for (const side of [-1, 1]) {
        for (const [offset, y] of [
          [w, -0.16],
          [rim, sample.position.y + top(portal)],
          [outer, -0.14],
          [w, -0.16],
          [w, sample.position.y + top(portal)],
          [rim, sample.position.y + top(portal)],
        ]) {
          const point = sceneryPoint(sample, side * offset);
          wing.push(point.x, y, point.z);
        }
      }
      const endWall = new THREE.BufferGeometry();
      endWall.setAttribute('position', new THREE.Float32BufferAttribute(wing, 3));
      endWall.computeVertexNormals();
      const wings = new THREE.Mesh(endWall, m.c1Concrete);
      wings.name = 'Portal wing walls';
      chunk.group.add(wings);
      const entrance = portal === t.start;
      const face = getMatrix(portal + (entrance ? -.24 : .24), 0, 0, scale(1, 1, 1), entrance ? 0 : Math.PI);
      const board = entrance ? { width: 6.34, height: 1.0, centre: roof + 1.08, face: m[portalSignKey(t.start)] } : undefined;
      dressTunnelPortal(chunk.group, face, opening, w, m, board);
    }
    section(
      chunk,
      lo,
      hi,
      opening,
      m.c1Bore,
      'Covered carriageway',
    );
    for (const side of [-1, 1]) {
      section(
        chunk,
        lo,
        hi,
        [
          [side * (w - 0.06), 0.15],
          [side * (w - 0.06), 3.54],
        ],
        m.c1Tile,
        'Glazed tunnel lining',
      );
      section(
        chunk,
        lo,
        hi,
        [
          [side * (w - 0.1), 2.1],
          [side * (w - 0.1), 2.4],
        ],
        m.c1Stripe,
        'Tunnel guidance band',
      );
    }
    for (let s = Math.ceil(lo / 10) * 10; s < hi; s += 10) {
      for (const side of [-1, 1]) lights.push(getMatrix(s, side * (w - 1), roof - 0.3, scale(0.38, 0.17, 2.5)));
      if (s % 20 === 0) pools.push(getMatrix(s, 0, 0.043, scale(6, 1, 14)));
    }
    for (const s of [t.start + 1, t.end - 1])
      if (s >= chunk.start && s < chunk.end) {
        ribs.push(getMatrix(s, 0, roof + 0.53, scale(2 * w + (short ? 13 : 4), 1.14, 2.4)));
        for (const side of [-1, 1]) ribs.push(getMatrix(s, side * (w + 0.72), roof / 2, scale(1.24, roof, 2.4)));
      }
  }
  instances(chunk, box, m.tubeLight0, lights, 'Sodium ceiling fixtures');
  instances(chunk, lampPool, m.c1Pool, pools, 'Tunnel lamp pools');
  instances(chunk, box, m.c1Concrete, ribs, 'Portal headwalls');
}

export const C1_THEME: WorldTheme = {
  models: [...MODELS, ...PARK_TREES],
  kerbs: false,
  guardrails: false,
  roadPaintColor: 0xf09932, // Haruna's amber road paint.
  parapetReflector: { offset: 0.053, height: 0.92 },
  reflectors: false,
  shoulderMaterial: 'c1Shoulder',
  lamps: { spacing: 38, layout: 'alternate', lateralExtra: 0.38 },
  cityLight: {
    sky: new THREE.Color('#a8c0d9'),
    ground: new THREE.Color('#6d6965'),
    fog: new THREE.Color('#273345'),
    hemi: 0.91,
    tint: 0.36,
    environment: 0.24,
    pool: 0.58,
  },
  roofAt: (s) => (C1_TUNNELS.some((t) => s >= t.start && s <= t.end) ? 6.25 : null),
  tunnelAir: {
    fog: (_s, c) => c.set('#39322d'),
    near: 42,
    far: 285,
    hemi: new THREE.Color('#efcfa2'),
    tint: 0.59,
    intensity: 0.5,
  },
  materials() {
    const concrete = standard('Weathered expressway concrete', '#9e9c91');
    const vermilion = new THREE.MeshStandardMaterial({
      color: '#dd6034',
      emissive: '#dc4d11',
      emissiveIntensity: 0.88,
    });
    const ivory = new THREE.MeshStandardMaterial({
      color: '#f5e8d5',
      emissive: '#ffb174',
      emissiveIntensity: 0.6,
    });
    return {
      c1Shoulder: standard('Expressway drainage strip', '#777c7b'),
      c1Concrete: concrete,
      c1Ground: standard('Tokyo city blocks', '#7f817b'),
      c1Park: standard('Palace parkland', '#497049'),
      c1Street: standard('Urban road deck', '#515760'),
      c1Paint: standard('Road edge line', '#d4d3c5'),
      c1Girder: standard('Painted steel girders', '#617f78'),
      c1Frame: standard('Galvanized steel', '#858e90'),
      c1Barrier: wallFinish('Formed barrier concrete', '#aaa99d'),
      c1Joint: standard('Bridge joint', '#44474a'),
      c1Stone: wallFinish('Cut-and-cover concrete', '#aaa897'),
      c1Screen: standard('Acoustic screen', '#88999d'),
      c1Bore: standard('Tunnel soffit', '#635f57'),
      c1Tile: wallFinish('Tunnel ceramic', '#e0d8c4', true),
      c1Stripe: standard('Tunnel direction stripe', '#c0934f'),
      c1Vermilion: vermilion,
      c1Ivory: ivory,
      c1Beacon: new THREE.MeshBasicMaterial({ color: '#ff462b' }),
      c1DeckLight: new THREE.MeshStandardMaterial({
        color: '#c7c6b6',
        emissive: '#ac592d',
        emissiveIntensity: 0.7,
      }),
      c1Shield: new THREE.MeshBasicMaterial({ map: routeMarker('C1', '内回り') }),
      tubeLight0: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.37, 0.78), toneMapped: false }),
      c1Pool: new THREE.MeshBasicMaterial({
        map: getPoolTexture(),
        color: '#f6c08a',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
      ...Object.fromEntries(
        SIGNS.map(([, j, r, d, en], i) => [
          'c1Sign' + i,
          new THREE.MeshBasicMaterial({ map: junctionSign(j, r, d, en, 'C1', '内回り') }),
        ]),
      ),
    };
  },
  background: tokyoBackdrop,
  chunk: addExpressway,
  tunnels: addBores,
};
