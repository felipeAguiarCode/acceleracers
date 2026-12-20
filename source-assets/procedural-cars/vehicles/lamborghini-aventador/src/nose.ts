import * as T from 'three'
import { add, oval, V, mat, mix, patch, sweep, tex, PI, haloTexture, type Finish } from './geometry'
import { noseEdge, noseSkin } from './shape'

type Point = T.Vector3
type Rail = (t: number) => Point
const line =
  (a: Point, b: Point): Rail =>
  (t) =>
    a.clone().lerp(b, t)
const asRail = (p: Point | Rail): Rail => (typeof p === 'function' ? p : () => p.clone())

// Staggered hexagons. Clip each wall in the y-z plane to the aperture before
// laying the grate on the recessed, curved radiator surface.
type YZ = [number, number]
function grille(g: T.Group, face: Point[], s: number, trim: T.Material) {
  const points: number[] = [],
    faces: number[] = []
  const cut = (vertex: YZ, a: Point, b: Point) =>
    s * (b.z - a.z) * (vertex[0] - a.y) - (b.y - a.y) * (vertex[1] - s * a.z)
  function clip(poly: YZ[]) {
    for (let i = 0; i < face.length && poly.length; i++) {
      const a = face[i],
        b = face[(i + 1) % face.length]
      const clipped: YZ[] = []
      for (let j = 0; j < poly.length; j++) {
        const p = poly[j],
          q = poly[(j + 1) % poly.length]
        const x = cut(p, a, b),
          y = cut(q, a, b)
        if (x <= 0) clipped.push(p)
        if ((x < 0 && y > 0) || (y < 0 && x > 0)) {
          const t = x / (x - y)
          clipped.push([mix(p[0], q[0], t), mix(p[1], q[1], t)])
        }
      }
      poly = clipped
    }
    if (poly.length < 3) return
    const j = points.length / 3
    for (const [y, z] of poly) points.push(depth(z) - 0.003, y, s * z)
    for (let i = 2; i < poly.length; i++) faces.push(j, j + i - 1, j + i)
  }
  const dz = 0.018,
    dy = 0.0102
  const minZ = Math.floor(Math.min(...face.map((p) => p.z * s)) / (1.5 * dz)) - 1
  const maxZ = Math.ceil(Math.max(...face.map((p) => p.z * s)) / (1.5 * dz)) + 1
  for (let i = minZ; i <= maxZ; i++) {
    const z = i * 1.5 * dz
    for (let j = 5; j < 25; j++) {
      const y = (j + (i % 2) * 0.5) * Math.sqrt(3) * dy
      const corner = (k: number, r: number): YZ => [
        y + dy * r * Math.sin((k * PI) / 3),
        z + dz * r * Math.cos((k * PI) / 3),
      ]
      for (let k = 0; k < 6; k++)
        clip([corner(k, 0.996), corner(k + 1, 0.996), corner(k + 1, 0.872), corner(k, 0.872)])
    }
  }
  if (!points.length) return
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  add(g, 'Lattice • intake', geo, trim)
}

const depth = (z: number) => -2.329 + 0.298 * z * z
function jaw(
  g: T.Group,
  f: Finish,
  s: number,
  frame: T.Material,
  grilleTrim: T.Material,
  core: T.Material,
) {
  const pt = (x: number, y: number, z: number) => V(x, y, z * s)
  const ribbon = (
    name: string,
    m: T.Material,
    a: Rail | Point,
    b: Rail | Point,
    nx = 14,
    ny = 2,
    bend = 0,
  ) =>
    patch(
      g,
      name,
      m,
      nx,
      ny,
      (u, v) => {
        const p = asRail(a)(u).lerp(asRail(b)(u), v)
        p.x -= Math.sin(PI * v) * Math.sin(PI * u) * bend
        return p
      },
      s < 0,
    )
  const quad = (name: string, m: T.Material, a: Point, b: Point, c: Point, d: Point, bend = 0) =>
    ribbon(name, m, line(a, b), line(d, c), 12, bend ? 8 : 2, bend)
  const edge = (z: number) => noseEdge(s * z)

  const rib =
    (a: number, b: number): Rail =>
    (t) =>
      edge(mix(a, b, t))
  // Three crisp breaks under the shield sweep backward into the splitters.
  const topCorner = edge(0.419)
  const cheek = pt(-2.406, 0.321, 0.374)
  const cheekCenter = pt(-2.492, 0.315, 0)
  const point = pt(-2.438, 0.259, 0)
  const strut = pt(-2.362, 0.258, 0.355)
  const bridge = pt(-2.383, 0.246, 0)
  const bridgeEdge = pt(-2.339, 0.246, 0.348)
  const crease = (t: number) => cheekCenter.clone().lerp(cheek, t)
  ribbon('Nose • prow', f.paint, rib(0, 0.419), crease, 38, 9, 0.004)
  ribbon('Nose • chin', f.paint, crease, line(point, strut), 21, 5)
  quad('Nose • chin shadow', frame, point, strut, bridgeEdge, bridge)
  const A = pt(-2.37, 0.359, 0.445),
    B = pt(-2.297, 0.39, 0.769),
    C = pt(-2.163, 0.222, 0.868),
    D = pt(-2.214, 0.179, 0.777),
    E = pt(-2.307, 0.177, 0.492),
    F = pt(-2.338, 0.254, 0.422)
  // A black frame surrounds the intake and flares into an outboard deflector.
  const turn = pt(-2.321, 0.413, 0.787)
  const deflector = pt(-2.143, 0.213, 0.909)
  const toe = pt(-2.247, 0.134, 0.78)
  const blade = pt(-2.399, 0.131, 0.449)
  const bladeTip = pt(-2.397, 0.132, 0.43)
  const fin = pt(-2.403, 0.28, 0.385)
  const exchanger = pt(-2.377, 0.367, 0.417)
  ribbon('Intake • upper lip', f.paint, rib(0.419, 0.787), line(exchanger, turn), 44, 6, 0.003)
  quad('Strake • top', f.paint, topCorner, exchanger, fin, cheek)
  quad('Strake • cove', f.paint, cheek, fin, F, strut)
  quad('Aperture • upper return', frame, exchanger, turn, B, A)
  quad('Aperture • inner return', frame, exchanger, A, F, fin)
  quad('Aperture • outer deflector', f.dark, turn, deflector, C, B)
  sweep(g, 'Outer strake', grilleTrim, 0.0032, line(turn, deflector))
  sweep(g, 'Outer strake • edge', grilleTrim, 0.0029, line(B, C))
  quad('Aperture • lower deflector', f.paint, deflector, toe, D, C)
  quad('Aperture • shelf', f.paint, D, toe, blade, E)
  quad('Intake blade • inner wall', f.paint, E, blade, fin, F)
  quad('Intake blade • leading edge', f.paint, blade, bladeTip, strut, fin)
  const lip = pt(-2.382, 0.147, 0.412)
  const center = pt(-2.448, 0.146, 0)
  const shelf = pt(-2.353, 0.165, 0)
  const shelfEdge = pt(-2.315, 0.163, 0.384)
  quad('Intake blade • bevel', f.dark, bladeTip, lip, bridgeEdge, strut)
  quad('Nose • partition', frame, bridgeEdge, shelfEdge, lip, lip)
  quad('Central splitter • deck', f.dark, shelf, shelfEdge, lip, center)
  const splitterTip = pt(-2.448, 0.129, 0)
  const splitterSide = pt(-2.385, 0.129, 0.416)
  quad('Central splitter • edge', frame, splitterTip, center, lip, splitterSide)
  quad('Central splitter • ridge', f.dark, splitterSide, lip, bladeTip, bladeTip)
  sweep(g, 'Splitter • contrast edge', grilleTrim, 0.0029, line(center, lip))
  sweep(g, 'Intake • radius', f.paint, 0.0028, rib(0.419, 0.787), 42)
  sweep(g, 'Intake • inner crease', f.paint, 0.0027, line(cheek, topCorner))
  sweep(g, 'Aperture • dark return', frame, 0.003, line(A, B))

  sweep(g, 'Blade • return', f.paint, 0.0034, line(fin, blade))
  sweep(g, 'Blade • edge', f.paint, 0.0027, line(blade, toe))
  // Side bumper is built in sections to meet the fender at the wheel-house cut.
  const outerBrow = pt(-2.132, 0.409, 0.926)
  const outerCorner = pt(-2.1, 0.338, 0.957)
  const outerHeel = pt(-2.104, 0.218, 0.95)
  const lowerCorner = pt(-2.117, 0.142, 0.92)
  const archMid = pt(-1.89, 0.341, 0.982)
  const archBase = pt(-1.89, 0.122, 0.947)
  const sideLine = (u: number) => edge(mix(0.787, 0.925, u))
  ribbon('Wing • frontal facet', f.paint, sideLine, line(turn, outerBrow), 56, 7, 0.003)
  ribbon('Wing • side facet', f.paint, rib(0.925, 0.969), line(outerBrow, archMid), 64, 9, 0.004)
  quad('Wing • valance', f.paint, turn, outerBrow, outerCorner, deflector, 0.004)
  ribbon('Wing • upper edge', f.paint, line(outerBrow, outerCorner), archMid)
  ribbon('Wing • vertical bevel', f.paint, line(outerCorner, outerHeel), deflector)
  quad('Wing • lower blade', f.paint, deflector, outerHeel, lowerCorner, toe)
  quad('Wing • curve', f.paint, outerCorner, archMid, archBase, outerHeel, 0.003)
  ribbon('Wing • undercut', f.paint, line(outerHeel, lowerCorner), archBase)
  const floor = pt(-1.89, 0.122, 0)
  sweep(g, 'Splitter • lower fillet', f.paint, 0.0026, line(toe, lowerCorner))
  const drop = (p: Point) => pt(p.x, 0.122, s * p.z)
  for (const [a, b, finish] of [
    [splitterTip, splitterSide, f.dark],
    [splitterSide, bladeTip, f.dark],
    [bladeTip, blade, f.paint],
    [blade, toe, f.paint],
    [toe, lowerCorner, f.paint],
    [lowerCorner, archBase, f.paint],
  ] as const) {
    quad('Splitter • underside', finish, a, b, drop(b), drop(a))
    ribbon('Splitter • flat floor', frame, line(drop(a), drop(b)), floor)
  }
  function throat(outline: Point[]) {
    const center = outline.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(1 / outline.length)
    for (let i = 0; i < outline.length; i++) {
      const rail = line(outline[i], outline[(i + 1) % outline.length])
      const recessed = (t: number) => {
        const p = rail(t)
        p.x = depth(p.z)
        return p
      }
      if (Math.abs(rail(0).z) + Math.abs(rail(1).z) > 0.0001)
        ribbon('Intake • reveal', frame, rail, recessed, 32, 1)
      patch(g, 'Intake • shadow', core, 24, 4, (u, v) => {
        const p = recessed(u).lerp(center, v)
        p.x = depth(p.z)
        return p
      })
    }
    grille(g, outline, s, grilleTrim)
  }

  throat([A, B, C, D, E, F])
  throat([bridge, bridgeEdge, shelfEdge, shelf])
  // Narrow central web and side fins add structure inside the opening.
  const tip = pt(-2.365, 0.165, 0.005)
  const finEdge = pt(-2.396, 0.248, 0.005)
  quad('Central winglet', frame, finEdge, bridge, shelf, tip)
  sweep(g, 'Central winglet • leading edge', grilleTrim, 0.0038, line(finEdge, tip), 10)
  for (let i = 0; i < 3; i++) {
    const top = B.clone().lerp(turn, 0.38 + i * 0.19)
    const end = C.clone().lerp(deflector, 0.38 + i * 0.19)
    sweep(g, 'Guide rib', frame, 0.0013, line(top, end), 12)
  }
  // Both body-colored parking transducers sit on the bumper facets.
  for (const [position, n] of [
    [rib(0, 0.419)(0.706).lerp(crease(0.706), 0.272), V(-1, 0.251, s * 0.247)],
    [turn.clone().lerp(outerBrow, 0.297).lerp(deflector, 0.154), V(-0.827, 0.17, s * 0.496)],
  ]) {
    n.normalize()
    const o = add(g, 'Ultrasonic sensor', new T.CylinderGeometry(0.011, 0.011, 0.012, 26), f.paint)
    o.position.copy(position)
    o.quaternion.setFromUnitVectors(V(0, 1, 0), n)
    const ring = add(g, 'Ultrasonic gasket', new T.TorusGeometry(0.011, 0.00092, 5, 24), f.seal)
    ring.position.copy(position).addScaledVector(n, 0.006)
    ring.quaternion.setFromUnitVectors(V(0, 0, 1), n)
  }
}
function badge(g: T.Group) {
  const logo = mat(0xffffff, 0.32, 0.262)
  logo.name = 'Lamborghini • shield'
  logo.map = tex(512, 576, (c) => {
    const shape = new Path2D('M13 75Q256 -40 499 75Q509 403 256 559Q3 403 13 75Z')
    const gold = c.createLinearGradient(0, 0, 376, 522)
    for (const [i, col] of [
      [0, '#9f6c23'],
      [0.171, '#f6d267'],
      [0.303, '#fff4b5'],
      [0.734, '#be7d20'],
      [1, '#fff2a8'],
    ] as const)
      gold.addColorStop(i, col)
    c.lineWidth = 20
    c.strokeStyle = '#101015'
    c.stroke(shape)
    c.fillStyle = '#100e10'
    c.fill(shape)
    c.strokeStyle = gold
    c.lineWidth = 14
    c.stroke(shape)
    c.font = '900 50px Arial,sans-serif'
    c.textAlign = 'center'
    c.fillStyle = gold
    const word = 'LAMBORGHINI'
    for (let i = 0; i < word.length; i++) {
      c.save()
      c.translate(256, 713)
      c.rotate(0.059 * (i - 5))
      c.fillText(word[i], 0, -596)
      c.restore()
    }
    // Raging bull, drawn from the silhouette and separate engraved sections.
    const bull = new Path2D(
      'M88 227Q117 173 185 211L247 208Q312 164 339 196L375 222Q403 199 415 165Q415 208 392 231Q424 234 435 220Q425 244 404 254L409 276L395 309L354 283L333 288L311 315L333 341L375 325L370 346L323 366L278 324L263 386L223 417L215 398L237 381L247 309L225 289L188 287L165 315L151 348L160 389L144 391L127 348L141 312L106 321L80 292L119 282L111 261L123 240Q127 223 99 229Q68 246 108 306Q133 339 112 355Q111 368 119 379Q89 374 96 353Q101 333 82 308Q55 267 88 227Z',
    )
    c.fill(bull)
    c.strokeStyle = '#281b0d'
    c.lineWidth = 8
    c.stroke(
      new Path2D(
        'M111 261Q165 192 183 242Q207 246 199 275 M202 224L249 217Q218 242 243 259 M243 301Q222 258 279 240L269 193 M313 196Q278 229 336 266L314 306 M351 231L350 270L384 288 M227 269L176 282L145 312',
      ),
    )
    c.fillStyle = '#100e0e'
    c.fill(new Path2D('M371 251L393 254L383 263Z'))
  })
  logo.alphaTest = 0.5
  const point = (u: number, v: number) =>
    noseSkin(-2.411 + v * 0.102, (u - 0.5) * 0.088).add(V(-0.002, 0.003, 0))
  patch(g, 'Hood badge', logo, 48, 39, point)
}

function optics() {
  const drl = mat(0xc6dcf7, 0.18, 0.12),
    dip = mat(0x183055, 0.66, 0.109),
    high = mat(0x27334b, 0.68, 0.13)
  drl.name = 'Y • daytime running lights'
  drl.emissive.set(0xf2f9ff)
  dip.name = 'Bi-xenon • low beam'
  dip.emissive.set(0xdbeaff)
  high.name = 'LED • high beam'
  high.emissive.set(0xf7faff)
  const black = mat(0x07080a, 0.26, 0.348),
    graphite = mat(0x2d3035, 0.57, 0.243)
  const glass = mat(0x7589a3, 0.203, 0.116)
  glass.name = 'Polycarbonate • optical window'
  glass.transparent = true
  glass.opacity = 0.079
  glass.depthWrite = false
  return { drl, dip, high, black, graphite, glass, halo: haloTexture() }
}

function headlight(g: T.Group, car: T.Group, f: Finish, s: number, opt: ReturnType<typeof optics>) {
  // Map a broken trapezoid onto the front wing. The inboard corner is where
  // the diagonal parting line of the luggage cover meets the optical unit.
  function at(u: number, v: number, d = 0) {
    const k = 0.625
    const i = Math.min(1, v / k)
    const j = Math.max(0, (v - k) / (1 - k))
    const x0 = mix(-2.306, -2.182, i) + 0.102 * j
    const z0 = mix(0.567, 0.467, i) + 0.048 * j
    const x1 = mix(-2.218, -1.828, v)
    const z1 = mix(0.729, 0.891, v)
    return noseSkin(mix(x0, x1, u), s * mix(z0, z1, u)).add(V(-d * 0.307, d, s * d * 0.101))
  }
  const rails = [
    (t: number, d: number) => at(t, 0, d),
    (t: number, d: number) => at(0, t, d),
    (t: number, d: number) => at(1, t, d),
    (t: number, d: number) => at(t, 1, d),
  ]
  for (const rail of rails) {
    sweep(g, 'Crystal • perimeter', f.seal, 0.0032, (t) => rail(t, 0.0055), 32)
    patch(g, 'Headlamp shell', opt.black, 32, 2, (u, v) => rail(u, mix(-0.001, 0.009, v)))
  }
  patch(g, 'Lamp housing', opt.black, 32, 40, (u, v) => at(u, v, 0.005))
  patch(g, 'Headlamp • cover', opt.glass, 36, 32, (u, v) =>
    at(u, v, 0.009 + 0.02 * Math.sin(PI * u) * Math.sin(PI * v)),
  )
  sweep(g, 'Lamp • upper eyelid', opt.graphite, 0.004, (t) => at(t, 0.934, 0.008), 36)
  sweep(g, 'Lamp • lower bevel', opt.graphite, 0.0032, (t) => at(t, 0.059, 0.008), 36)
  // Single bi-xenon projector, behind a bright concentric bezel.
  const p = (a: number, t: number, d: number) =>
    at(
      0.602 + 0.129 * t * Math.cos(a),
      0.692 + 0.144 * t * Math.sin(a) - 0.096 * t * Math.cos(a),
      d,
    )
  const ring = (m: T.Material, r: number, rad: number, d: number) =>
    sweep(g, 'Lens • bezel', m, rad, (t) => p(t * 2 * PI, r, d), 42)
  function disc(m: T.Material, r0: number, r1: number, depth: (r: number) => number) {
    patch(g, 'Projector bowl', m, 42, 8, (u, v) => {
      const r = mix(r0, r1, v)
      return p(u * 2 * PI, r, depth(r))
    })
  }
  disc(opt.graphite, 0.78, 1.152, (r) => 0.009 + 0.013 * (1.152 - r))
  ring(f.chrome, 0.982, 0.0026, 0.013)
  ring(f.seal, 0.798, 0.0022, 0.015)
  disc(opt.dip, 0, 0.767, (r) => 0.014 + 0.009 * Math.sqrt(1 - (r / 0.767) ** 2))
  sweep(
    g,
    'Optical crescent',
    f.chrome,
    0.0013,
    (t) => p(PI * (0.212 + t * 0.341), 0.68, 0.0191),
    19,
  )
  sweep(
    g,
    'Xenon • cutoff',
    opt.graphite,
    0.0017,
    (t) => at(0.602 + 0.204 * (t - 0.5), 0.692 - 0.153 * (t - 0.5), 0.023),
    21,
  )
  oval(g, 'Xenon • glint', f.chrome, p(1.492, 0.361, 0.023), 0.004, 0.004, 0.004)
  // Dark metal facet below the main light guides.
  patch(g, 'Lamp • lower facet', opt.graphite, 13, 7, (u, v) =>
    at(mix(0.377, 0.938, u), 0.068 + v * (0.164 + u * 0.132), 0.006 + v * 0.002),
  )
  sweep(
    g,
    'Lamp • lower facet edge',
    f.seal,
    0.0024,
    (t) => at(mix(0.377, 0.938, t), 0.227 + 0.132 * t, 0.0098),
    24,
  )
  // Eight faceted hexagonal flash cells fitted in pairs inboard of the Y.
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++) {
      const y = 0.37 + 0.13 * i + 0.024 * j
      const x = 0.094 + 0.126 * j
      const cell = (t: number, r: number, d: number) =>
        at(
          x + 0.044 * r * Math.cos(2 * PI * t),
          y + 0.05 * r * Math.sin(2 * PI * t) - 0.021 * r * Math.cos(2 * PI * t),
          d,
        )
      patch(g, 'Hexagon • socket', opt.graphite, 6, 2, (u, v) =>
        cell(u, 1 - 0.111 * v, 0.001 + v * 0.014),
      )
      patch(g, 'Hexagon • reflector', opt.high, 6, 4, (u, v) =>
        cell(u, 0.876 * v, 0.009 + 0.006 * v * v),
      )
      for (let k = 0; k < 3; k++) {
        sweep(g, 'Reflector edge', f.chrome, 0.00082, (t) => cell((k + t) / 6, 0.87, 0.015), 3)
      }
    }
  // The outer branch has an additional kink echoing the shape of the bumper.
  const center = [0.386, 0.312]
  const corner = [0.846, 0.487]
  const lower = [0.185, 0.084]
  const top = [0.333, 0.826]
  const tip = [0.885, 0.861]
  for (const [a, b] of [
    [lower, center],
    [center, top],
    [center, corner],
    [corner, tip],
  ]) {
    const uv = (t: number, d: number) => at(mix(a[0], b[0], t), mix(a[1], b[1], t), d)
    sweep(g, 'Y • black channel', opt.black, 0.0154, (t) => uv(t, 0.001), 22)
    sweep(g, 'Y • alloy surround', opt.graphite, 0.0145, (t) => uv(t, 0.004), 22)
    sweep(g, 'Y • daylight guide', opt.drl, 0.0118, (t) => uv(t, 0.0128), 22)
    for (const t of [0, 1])
      oval(g, 'Y • light guide tip', opt.drl, uv(t, 0.0128), 0.0116, 0.0116, 0.0116, 12)
  }
  const emit = (at: Point, r: number) => {
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: opt.halo,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    glow.position.copy(at)
    glow.scale.setScalar(r)
    car.add(glow)
    return glow
  }
  return [emit(at(0.169, 0.589, 0.035), 0.487), emit(p(0, 0, 0.035), 0.573)]
}
export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const opt = optics()
  const trim = mat(0x2c3036, 0.46, 0.431)
  trim.name = 'Hexagonal honeycomb • front'
  const frame = mat(0x090c11, 0.83, 0.69)
  frame.envMapIntensity = 0.15
  const core = new T.MeshBasicMaterial({ color: 0x06070a, side: T.DoubleSide })
  core.name = 'Radiator core • shadow'
  const glows = [-1, 1].map((s) => {
    jaw(body, f, s, frame, trim, core)
    return headlight(body, car, f, s, opt)
  })
  badge(body)
  function frontLights(low: boolean, high: boolean, parking: boolean) {
    opt.drl.emissiveIntensity = parking ? 2.65 : low || high ? 1.96 : 3.247
    opt.dip.emissiveIntensity = low || high ? 4.75 : 0.063
    opt.high.emissiveIntensity = high ? 5.84 : 0.041
    for (const [h, l] of glows) {
      h.visible = high
      l.visible = low || high
      h.material.opacity = 0.836
      l.material.opacity = 0.694
    }
  }
  frontLights(false, false, false)
  return { frontLights }
}
