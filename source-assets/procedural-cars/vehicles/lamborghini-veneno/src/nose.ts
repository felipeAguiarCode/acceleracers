import * as T from 'three'
import {
  V,
  patch,
  add,
  tex,
  mat,
  mix,
  PI,
  sweep,
  smooth,
  spline,
  haloTexture,
  type Finish,
} from './geometry'

import { screenBase, doorFront } from './shape'

type Point = T.Vector3
type Rail = (t: number) => Point
type Surface = (u: number, v: number) => Point
function join(a: Rail, b: Rail): Surface {
  return (u, v) => a(u).lerp(b(u), v)
}
function straight(a: Point, b: Point): Rail {
  return (t) => a.clone().lerp(b, t)
}
function loft(rows: number[][], s: number): Rail {
  return (t) => V(spline(rows, t, 1), spline(rows, t, 2), s * spline(rows, t, 3))
}
function line(g: T.Group, m: T.Material, name: string, a: Point, b: Point, r = 0.002) {
  const d = a.distanceTo(b)
  if (d < 0.0001) return
  const p = a.clone().lerp(b, 0.5)
  const rod = add(g, name, new T.CylinderGeometry(r, r, d, 7, 1), m, p.x, p.y, p.z)
  rod.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())
}
function shell(g: T.Group, m: T.Material, name: string, fn: Surface, s: number, n = 22, l = 12) {
  return patch(g, name, m, n, l, fn, s < 0)
}
function hem(g: T.Group, m: T.Material, name: string, fn: Rail, drop: number, dx = 0, n = 28) {
  patch(g, name, m, n, 2, (u, v) => fn(u).add(V(dx * v, -v * drop, 0)))
}
function finish(name: string, a: number, b: number, c: number) {
  const m = mat(a, b, c)
  m.name = name
  return m
}
// The shallow nose folds up in three planes around each of the two exhaust slots.
const tip = (q: number) =>
  V(-2.464 + 0.024 * Math.abs(q) ** 1.53, 0.357 + 0.019 * Math.abs(q) ** 1.24, 0.173 * q)
const leading = (q: number, s: number) => tip(q * s)
function outerLip(u: number, s: number) {
  const p = leading(1, s).lerp(V(-2.193, 0.476, 0.746 * s), u)
  p.x -= 0.014 * u * (1 - u)
  return p
}
const centerPanel = (u: number, t: number) => {
  const q = Math.abs(u)
  const p = tip(u)
  const end = V(-1.833 + 0.058 * q, 0.663 + 0.015 * q, 0.275 * u)
  return p.lerp(end, t).add(V(0, (0.015 + 0.024 * q) * Math.sin(PI * t), 0))
}
const lipWing = (s: number) =>
  loft(
    [
      [0, -2.193, 0.476, 0.746],
      [0.231, -2.129, 0.511, 0.717],
      [0.71, -1.968, 0.596, 0.656],
      [1, -1.864, 0.643, 0.635],
    ],
    s,
  )
const quarterFront = (s: number) => V(-2.09, 0.547, 0.318 * s)
const quarterRear = (s: number) => V(-2.033, 0.593, 0.294 * s)

function quarterHood(g: T.Group, f: Finish, s: number) {
  const ridge = (t: number) => centerPanel(s, t)
  const center = (u: number, v: number) => centerPanel(u * s, v)
  shell(g, f.paint, 'Central blade', center, s, 25, 47)
  const inboard = ridge(0.505)
  const A = quarterFront(s),
    B = quarterRear(s)
  const shoulder = lipWing(s)
  const elbow = shoulder(0.817),
    peak = shoulder(1)
  const corner = V(-1.982, 0.595, 0.378 * s)
  const nose = (u: number) => outerLip(u, s)
  const under = (u: number) => {
    const p = A.clone().lerp(elbow, u)
    p.y += 0.002 * Math.sin(u * PI)
    return p
  }
  const over = (u: number) => corner.clone().lerp(peak, u)
  const face = (u: number, v: number) => {
    const a = nose(u).lerp(under(u), v)
    const outerEdge = shoulder(v * 0.817)
    const extra = outerEdge.sub(nose(1).lerp(under(1), v))
    return a.addScaledVector(extra, u).add(V(0, 0.013 * Math.sin(PI * v) * (1 - 0.49 * u), 0))
  }
  shell(g, f.paint, 'Lower hood cheek', face, s, 46, 37)
  const fold = join(
    (t) => ridge(t * 0.505),
    (t) => face(0, t),
  )
  shell(g, f.paint, 'Nose shoulder bevel', fold, -s, 30, 6)
  const rear = ridge(0.606)
  const upperFold = join(straight(inboard, rear), straight(A, B))
  shell(g, f.paint, 'Centre chamfer', upperFold, -s, 10, 8)
  const mid = join(straight(A, B), straight(A, corner))
  shell(g, f.paint, 'Bonnet ridge', mid, -s, 12, 7)
  const top = (t: number) => cowlEdge(0.275 / 0.723 + (0.448 / 0.723) * t, s)
  const channel = (t: number) => {
    if (t < 0.34) return shoulder(0.817 + (0.183 * t) / 0.34)
    return quarterEdge(s)((t - 0.34) / 0.66)
  }
  const entry = (u: number) =>
    u < 4 / 60
      ? rear.clone().lerp(B, 15 * u)
      : u < 0.15
        ? B.clone().lerp(corner, 12 * (u - 4 / 60))
        : over((u - 0.15) / 0.85)
  const bridge = (u: number, v: number) => {
    const a = entry(u).lerp(top(u), v)
    const inner = ridge(0.606 + 0.394 * v).sub(entry(0).lerp(top(0), v))
    const side = quarterEdge(s)(v).sub(entry(1).lerp(top(1), v))
    return a
      .addScaledVector(inner, 1 - u)
      .addScaledVector(side, u)
      .add(V(0, 0.004 * Math.sin(v * PI) * Math.sin(u * PI), 0))
  }
  shell(g, f.paint, 'Rear hood cheek', bridge, s, 60, 35)
  const slot = (u: number, v: number) => {
    const p = under(u).lerp(straight(corner, peak)(u), v)
    p.y -= 0.029 * Math.sin(v * PI) * (1 - 0.57 * u)
    return p
  }
  shell(g, f.seal, 'Air outlet', slot, s, 34, 17)
  shell(
    g,
    f.dark,
    'Vent throat',
    join(straight(A, corner), (t) => slot(0, t)),
    s,
    20,
    5,
  )
  shell(
    g,
    f.dark,
    'Vent cap',
    join(
      (t) => channel(t * 0.34),
      (t) => slot(1, t),
    ),
    s,
    22,
    5,
  )
  sweep(g, 'Outlet lip', f.dark, 0.0025, under, 33)
  sweep(g, 'Outlet return', f.dark, 0.0028, over, 37)
  for (const q of [0.27, 0.73]) {
    patch(g, 'Outlet vane', f.dark, 6, 9, (u, v) => {
      const p = slot(q + u * 0.009, v)
      p.y += 0.014 * Math.sin(v * PI)
      return p
    })
  }
  for (const rim of [nose, (u: number) => leading(u, s)]) {
    sweep(g, 'Leading edge', f.paint, 0.0025, rim, 32)
    hem(g, f.dark, 'Nose return', rim, 0.014, 0.006)
  }
}

// The cowl is sunken into the upper bonnet behind a swept, arched opening.
function cowlEdge(t: number, s: number) {
  const a = 0.275 / 0.723
  if (t < a) return centerPanel((s * t) / a, 1)
  const x = (t - a) / (1 - a)
  return V(-1.775 + 0.413 * x ** 1.44, 0.678 + 0.071 * x, 0.723 * t * s)
}
function quarterEdge(s: number) {
  return loft(
    [
      [0, -1.864, 0.643, 0.635],
      [0.32, -1.704, 0.692, 0.64],
      [0.69, -1.525, 0.733, 0.682],
      [1, -1.362, 0.749, 0.723],
    ],
    s,
  )
}
function scuttle(g: T.Group, f: Finish, s: number) {
  const rim = (u: number) => cowlEdge(u, s)
  const untrimmed = (u: number, t: number) => rim(u).lerp(screenBase(s * u), t)
  const scoop = (u: number, t: number) => {
    const p = untrimmed(u, t)
    const end = 1 - smooth(0.51, 1, u)
    p.y -= 0.066 * end * (1 - t)
    p.x += 0.018 * end * (1 - t)
    return p
  }
  shell(g, f.carbon, 'Radiator exhaust', scoop, s, 58, 22)
  shell(
    g,
    f.seal,
    'Scuttle opening',
    join(rim, (u) => scoop(u, 0)),
    s,
    54,
    4,
  )
  sweep(g, 'Vented bonnet rim', f.paint, 0.0023, rim, 57)
  for (const q of [0, 0.384]) {
    if (q === 0 && s < 0) continue
    for (const side of [-1, 1]) {
      const edge = (u: number, v: number) => {
        const a = scoop(q, u).lerp(untrimmed(q, u), v)
        a.z += side * (0.004 + 0.009 * (1 - v) * (1 - u))
        a.y += v * 0.004
        return a
      }
      patch(g, 'Hood vane', f.paint, 19, 4, edge)
      sweep(g, 'Winglet ridge', f.paint, 0.0044, (t) => edge(t, 1))
    }
  }
  sweep(g, 'Windshield footing', f.seal, 0.004, (t) => screenBase(s * t))
}

function badge(g: T.Group) {
  const logo = finish('Lamborghini • shield', 0xffffff, 0.32, 0.262)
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
    centerPanel((u - 0.5) * 0.48, 0.05 + 0.171 * v).add(V(-0.002, 0.003, 0))
  patch(g, 'Hood badge', logo, 48, 39, point)
}

const SIDE = 0.35,
  RAIL = 0.58,
  BACK = 0.836,
  EDGE = 0.94,
  FRONT = 0.445,
  AXLE = 0.812
const ARCEND = 0.721
function arch(t: number, s: number) {
  const a = t * PI
  return V(
    -1.35 - 0.369 * Math.cos(a),
    0.331 + 0.361 * Math.sin(a),
    s * (1.006 - 0.003 * Math.sin(a) + 0.002 * Math.sin(2 * a)),
  )
}
function edge(s: number) {
  const flank = loft(
    [
      [0, -2.233, 0.17, 0.884],
      [0.117, -2.143, 0.181, 0.922],
      [0.272, -1.953, 0.19, 0.962],
      [FRONT, -1.727, 0.207, 0.994],
    ],
    s,
  )
  return (t: number) => {
    if (t < FRONT) return flank(t)
    if (t < 0.5) return flank(FRONT).lerp(arch(0, s), (t - FRONT) / (0.5 - FRONT))
    if (t < AXLE) return arch(0.5 * ((t - 0.5) / (AXLE - 0.5)), s)
    if (t < EDGE) return arch(0.5 + ((ARCEND - 0.5) * (t - AXLE)) / (EDGE - AXLE), s)
    return arch(ARCEND, s).lerp(doorFront(0.82, s), (t - EDGE) / (1 - EDGE))
  }
}
const rim = (s: number) =>
  loft(
    [
      [0, -2.234, 0.175, 0.797],
      [0.115, -2.239, 0.299, 0.798],
      [0.203, -2.235, 0.391, 0.794],
      [SIDE, -2.193, 0.476, 0.746],
    ],
    s,
  )
function upper(s: number) {
  const a = rim(s),
    b = lipWing(s),
    c = quarterEdge(s)
  return (t: number) => {
    if (t < SIDE) return a(t)
    if (t < RAIL) return b((t - SIDE) / (RAIL - SIDE))
    if (t < BACK) return c((t - RAIL) / (BACK - RAIL))
    return c(1).lerp(screenBase(s), (t - BACK) / (1 - BACK))
  }
}
const AERO = [
  [0, -2.244, 0.178, 0.854],
  [0.104, -2.248, 0.291, 0.898],
  [0.19, -2.23, 0.37, 0.909],
  [0.26, -2.197, 0.419, 0.93],
  [0.35, -2.138, 0.488, 0.949],
  [0.5, -1.957, 0.585, 0.968],
  [0.58, -1.802, 0.647, 0.981],
  [0.67, -1.63, 0.714, 0.988],
  [0.726, -1.511, 0.751, 0.98],
  [0.822, -1.328, 0.763, 0.963],
  [0.891, -1.178, 0.745, 0.956],
  [0.942, -1.084, 0.726, 0.937],
  [1, -0.982, 0.689, 0.939],
]
function fender(s: number) {
  const inside = upper(s),
    outside = edge(s),
    peak = loft(AERO, s)
  const cross = (u: number, t: number) => {
    const a = inside(t),
      d = outside(t),
      pt = peak(t)
    const spread = smooth(0.35, 0.843, t)
    const b = a.clone().lerp(pt, 0.53),
      c = pt.clone().lerp(d, 0.15)
    b.x = mix(b.x, a.x, 0.127)
    b.y = mix(a.y, pt.y, 0.837) + 0.009 * smooth(0.212, 0.688, t)
    b.z = mix(a.z, pt.z, 0.6)
    c.y = pt.y + (0.015 + 0.045 * spread) * smooth(0, 0.244, t)
    c.z = mix(pt.z, d.z, 0.882)
    const v = 1 - u
    const p = a
      .multiplyScalar(v ** 3)
      .addScaledVector(b, 3 * u * v * v)
      .addScaledVector(c, 3 * u * u * v)
      .addScaledVector(d, u ** 3)
    return p
  }
  return (u: number, t: number) => {
    const p = cross(u, t)
    const w = smooth(0.893, 1, t)
    if (w > 0) p.addScaledVector(doorFront(1 - 0.18 * u, s).sub(cross(u, 1)), w)
    return p
  }
}

function fairing(g: T.Group, f: Finish, s: number) {
  const profile = fender(s)
  for (const [start, end] of [
    [0, SIDE],
    [SIDE, RAIL],
    [RAIL, BACK],
    [BACK, EDGE],
    [EDGE, 1],
  ]) {
    shell(
      g,
      f.paint,
      'Front wing',
      (u, v) => profile(u, mix(start, end, v)),
      s,
      62,
      Math.ceil((end - start) * 195),
    )
  }
  const aft = (u: number, v: number) => {
    const a =
      v < 0.196
        ? V(-0.969, 0.22, 1.001 * s).lerp(arch(1, s), v / 0.196)
        : arch(mix(1, ARCEND, (v - 0.196) / 0.804), s)
    return a.lerp(doorFront(0.82 * v, s), u)
  }
  shell(g, f.paint, 'Rear fender cap', aft, s, 22, 65)
  sweep(g, 'Scissor door seam', f.seal, 0.0022, (t) => doorFront(t, s), 86)
  sweep(g, 'Raised arch', f.paint, 0.0034, (t) => arch(t, s), 117)
  sweep(g, 'Arch hem', f.paint, 0.0032, (t) => profile(1, mix(FRONT, 0.5, t)), 20)
  sweep(g, 'Arch hem', f.paint, 0.0031, (t) => aft(0, t * 0.196), 20)
  const inside = (fn: Rail, n: number) => {
    patch(g, 'Wheel well', f.seal, n, 6, (u, v) => {
      const p = fn(u)
      p.z = mix(p.z, 0.68 * s, v)
      return p
    })
    patch(g, 'Wheelhouse closure', f.dark, n, 5, (u, v) => {
      const p = fn(u)
      return V(p.x, mix(p.y, 0.156, v), 0.68 * s)
    })
  }
  inside((t) => arch(t, s), 120)
  inside((t) => profile(1, mix(FRONT, 0.5, t)), 14)
  inside((t) => aft(0, t * 0.196), 12)
  patch(g, 'Rear arch return', f.carbon, 17, 5, (u, v) =>
    aft(u, 0).add(V(-0.002 * v * (1 - u), -v * (0.105 - 0.075 * u), -0.007 * v * s)),
  )
  sweep(g, 'Rear wing piping', f.chrome, 0.0025, (u) => aft(u, 0))
  const edgeLine = (u: number) => profile(1, u * FRONT)
  patch(g, 'Front arch return', f.carbon, 45, 8, (u, v) => {
    const p = edgeLine(u)
    p.y = mix(p.y, 0.103, v)
    p.z -= 0.008 * s * v
    return p
  })
  patch(g, 'Carbon lip', f.carbon, 42, 7, (u, v) => profile(u, 0).add(V(0, -v * 0.066, s * 0.01 * v)))
  accent(g, edgeLine, s)
  accent(g, (u) => aft(1 - u, 0), s)
  const turn = finish('Clear side marker', 0xbdc8d2, 0.392, 0.21)
  const position = (u: number, v: number) =>
    profile(0.766 + 0.038 * v, 0.382 + 0.063 * u).add(V(-0.002, 0.001, 0.002 * s))
  shell(g, turn, 'Clear reflector', position, s, 15, 5)
  for (const j of [0, 1]) {
    sweep(g, 'Marker edge', f.dark, 0.0011, (u) => position(u, j), 16)
  }
  for (let j = 1; j < 13; j++) sweep(g, 'Marker prism', f.chrome, 0.00071, (v) => position(j / 13, v), 7)
  sweep(g, 'Hood joint', f.dark, 0.0023, (t) => profile(0, mix(SIDE, 1, t)), 84)
}
function accent(g: T.Group, edge: Rail, s: number) {
  const colors = [
    finish('Tricolore • red', 0xf20e24, 0.31, 0.29),
    finish('Tricolore • white', 0xffffff, 0.31, 0.295),
    finish('Tricolore • green', 0x097d42, 0.27, 0.27),
  ]
  for (let i = 0; i < 3; i++) {
    const c = colors[i]
    patch(g, 'Tricolore trim', c, 32, 2, (u, v) => edge(u).add(V(0, (v + i) * 0.0042, 0.0026 * s)))
  }
}

// Optical cartridge follows the changing curvature of the wheel cover.
function optics() {
  const white = finish('Y running lights', 0xf9feff, 0.171, 0.161)
  white.emissive.setHex(0xd9ecff)
  const led = finish('Bi-Xenon LEDs', 0x526579, 0.562, 0.112)
  led.emissive.setHex(0xe6f2ff)
  const reflector = finish('Front reflector cups', 0x7f8c99, 0.882, 0.174)
  const lens = finish('Headlamp liner', 0x060910, 0.378, 0.253)
  const bevel = finish('LED surround', 0x52606f, 0.643, 0.232)
  const glass = new T.MeshPhysicalMaterial({
    color: 0x4b678d,
    transparent: true,
    opacity: 0.175,
    roughness: 0.094,
    metalness: 0.224,
    depthWrite: false,
    side: T.FrontSide,
    clearcoat: 1,
    clearcoatRoughness: 0.085,
  })
  glass.name = 'Veneno optical glass'
  const bloom = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
    color: 0xd5eaff,
  })
  const halo = bloom.clone()
  const setLights = (on: boolean) => {
    white.emissiveIntensity = on ? 3.1 : 0.763
    led.emissiveIntensity = on ? 4.26 : 0.029
    bloom.opacity = on ? 0.892 : 0
    halo.opacity = on ? 0.16 : 0
  }
  setLights(false)
  return { white, led, reflector, lens, bevel, glass, bloom, halo, setLights }
}
const PANE = [
  [0, 0.132, 0.273, 0.049, 0.057],
  [0.044, 0.087, 0.433, 0.056, 0.087],
  [0.173, 0.065, 0.475, 0.135, 0.16],
  [0.344, 0.062, 0.507, 0.259, 0.273],
  [0.493, 0.054, 0.533, 0.378, 0.381],
  [0.527, 0.072, 0.538, 0.398, 0.407],
  [0.65, 0.173, 0.554, 0.47, 0.491],
  [0.844, 0.338, 0.56, 0.564, 0.589],
  [0.948, 0.454, 0.546, 0.61, 0.62],
  [0.987, 0.503, 0.533, 0.622, 0.626],
  [1, 0.52, 0.52, 0.625, 0.625],
]
function lamps(g: T.Group, f: Finish, s: number, d: ReturnType<typeof optics>) {
  const profile = fender(s)
  const lens = (u: number, v: number, offset = 0.004) => {
    const a = mix(spline(PANE, v, 1), spline(PANE, v, 2), u)
    const t = mix(spline(PANE, v, 3), spline(PANE, v, 4), u)
    const p = profile(a, t)
    const du = profile(a + 0.0008, t).sub(profile(a - 0.0008, t))
    const dv = profile(a, t + 0.0008).sub(profile(a, t - 0.0008))
    return p.addScaledVector(du.cross(dv).normalize(), s * offset)
  }
  shell(g, d.lens, 'Lens chamber', (u, v) => lens(u, v), s, 35, 91)
  shell(
    g,
    d.glass,
    'Clear cover',
    (u, v) => lens(u, v, 0.014 + 0.002 * Math.sin(PI * u) * Math.sin(PI * v)),
    s,
    35,
    75,
  ).renderOrder = 4
  for (const edge of [0, 1]) {
    sweep(g, 'Lens seal', f.seal, 0.0046, (t) => lens(edge, t, 0.004), 78)
    sweep(g, 'Metal trim', d.reflector, 0.0017, (t) => lens(edge, t, 0.009), 78)
    patch(g, 'Return edge', f.dark, 58, 4, (u, v) => lens(edge, u, 0.012 * v))
  }
  sweep(g, 'Optical edge', f.seal, 0.0037, (t) => lens(t, 0))
  const strip = (a: Rail, b: Rail) => {
    const fn = join(a, b)
    patch(g, 'Lightguide', d.white, 54, 4, fn)
    for (const path of [a, b]) sweep(g, 'Lightguide diffuser', d.white, 0.0019, path, 49)
  }
  const outer = (t: number) => (t < 0.023 ? 0.879 : 0.901)
  const joinLED = (v: number) => 0.61 + 0.068 * smooth(0, 0.4, v) - 0.21 * smooth(0.64, 0.96, v)
  strip(
    (t) => lens(joinLED(t), 0.021 + 0.934 * t, 0.011),
    (t) => lens(outer(t), 0.038 + 0.917 * t, 0.011),
  )
  strip(
    (t) => lens(0.745 - 0.67 * t, 0.259 + 0.18 * t, 0.011),
    (t) => lens(0.758 - 0.647 * t, 0.341 + 0.154 * t, 0.011),
  )
  const lensDisc = (u: number, v: number, ru: number, rv: number) => {
    const map = (t: number, r: number, h: number) =>
      lens(u + r * ru * Math.cos(2 * PI * t), v + r * rv * Math.sin(2 * PI * t), h)
    patch(g, 'Optical well', d.bevel, 28, 3, (a, b) => map(a, b * 1.1, 0.0062))
    patch(g, 'Parabolic bowl', d.reflector, 28, 5, (a, b) =>
      map(a, 0.46 + 0.54 * b, 0.007 + 0.004 * b * b),
    )
    patch(g, 'Photodiode', d.led, 24, 5, (a, b) => map(a, b * 0.481, 0.0085 + 0.0044 * (1 - b * b)))
    sweep(g, 'Reflector rim', d.reflector, 0.0013, (t) => map(t, 0.989, 0.011), 27)
  }
  for (let j = 0; j < 7; j++) {
    const v = 0.067 + 0.043 * j
    lensDisc(0.295 - 0.037 * smooth(0.302, 0.41, v), v, 0.17, 0.0185)
  }
  lensDisc(0.323, 0.586, 0.252, 0.071)
  lensDisc(0.298, 0.726, 0.207, 0.036)
  const glow = new T.Sprite(d.bloom),
    flare = new T.Sprite(d.halo)
  glow.name = 'Front beams'
  flare.name = 'Lens flare'
  glow.position.copy(lens(0.332, 0.588, 0.029))
  flare.position.copy(glow.position)
  glow.scale.set(0.273, 0.252, 1)
  flare.scale.set(0.437, 0.113, 1)
  g.add(glow, flare)
}

const CUT = [
  [0, -2.508, 0.106],
  [0.242, -2.473, 0.109],
  [0.268, -2.471, 0.109],
  [0.405, -2.56, 0.1],
  [0.424, -2.553, 0.101],
  [0.563, -2.491, 0.101],
  [0.797, -2.374, 0.102],
  [0.911, -2.281, 0.106],
  [1.026, -2.185, 0.118],
]
const KNEE = 0.405
function chine(u: number, s: number) {
  const a = Math.abs(u)
  const x =
    a < 0.268
      ? mix(-2.508, -2.471, a / 0.268)
      : a < KNEE
        ? mix(-2.471, -2.56, (a - 0.268) / 0.137)
        : spline(CUT, a)
  return V(x, spline(CUT, a, 2), s * u)
}
function screen() {
  const m = finish('Hexagonal intake grille', 0xffffff, 0.281, 0.657)
  m.map = tex(640, 320, (c) => {
    c.fillStyle = '#010206'
    c.fillRect(0, 0, 640, 320)
    c.lineWidth = 2.5
    for (let j = -1; j < 16; j++)
      for (let i = -1; i < 27; i++) {
        const x = (i + (j % 2) * 0.5) * 25.6,
          y = 21.33333 * j
        c.beginPath()
        for (let k = 0; k < 6; k++) {
          const a = (k * PI) / 3
          c.lineTo(x + 12.85 * Math.sin(a), y + 14.22 * Math.cos(a))
        }
        c.closePath()
        c.strokeStyle = '#15191d'
        c.stroke()
        c.beginPath()
        c.moveTo(x + 12.57, y - 7.51)
        c.lineTo(x, y - 14.6)
        c.lineTo(x - 12.57, y - 7.51)
        c.strokeStyle = '#343639'
        c.lineWidth = 1.44
        c.stroke()
      }
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  m.map.repeat.set(1.44, 1)
  return m
}
function blades(g: T.Group, f: Finish, s: number, mesh: T.Material) {
  // Occlusion under the overhanging nose.
  const inset = f.carbon.clone()
  inset.name = 'Shaded carbon'
  inset.envMapIntensity = 0.21
  inset.roughness = 0.56
  inset.metalness = 0.529
  const floor = (z: number, t: number) => {
    const p = chine(z, s)
    const far = V(-1.733, 0.117, s * z)
    return p.lerp(far, t)
  }
  for (const [start, end] of [
    [0, 0.268],
    [0.268, KNEE],
    [KNEE, 1.026],
  ]) {
    const outline = (u: number) => chine(mix(start, end, u), s)
    const part = (u: number, v: number) => floor(mix(start, end, u), v)
    shell(g, inset, 'Front splitter', part, s, 43, 9)
    shell(g, f.dark, 'Splitter underside', (u, v) => part(u, v).add(V(0, -0.019, 0)), -s, 38, 3)
    hem(g, f.carbon, 'Splitter bullnose', outline, 0.02, 0.0001, 40)
    hem(g, f.red, 'Veneno piping', (u) => outline(u).add(V(-0.0016, -0.011, 0.0017 * s)), 0.006, 0, 39)
    sweep(g, 'Gloss nose rim', f.carbon, 0.0028, outline)
  }
  const end = (t: number) => floor(1.026, t)
  hem(g, f.carbon, 'Wingtip cutoff', end, 0.019)
  hem(g, f.red, 'Wingtip piping', (u) => end(u).add(V(0, -0.011, 0.0012 * s)), 0.006)
  const roof = (t: number) => (t < 0.234 ? leading(t / 0.234, s) : outerLip((t - 0.234) / 0.766, s))
  const ventRoof = join(roof, (t) => V(-1.829, 0.465 + t * 0.13, 0.816 * s * t))
  patch(g, 'Intake ceiling', f.carbon, 78, 9, ventRoof)
  const lip = (v: number) => rim(s)(v * SIDE)
  const ventSide = join(lip, (t) => V(-1.829, mix(0.122, 0.595, t), s * 0.816))
  patch(g, 'Side wall', f.carbon, 21, 14, ventSide)
  patch(g, 'Radiator inlet', mesh, 30, 6, (u, v) =>
    V(-1.942 - 0.061 * (1 - u), mix(0.109, 0.468 + 0.132 * u, v), s * 0.824 * u),
  )
  // Pair of diagonal keels between centre tunnel and outboard channels.
  const keelBottom = V(-2.503, 0.099, s * KNEE),
    keelTop = outerLip(0.043, s)
  const blade = (u: number, v: number) => {
    const front = keelBottom.clone().lerp(keelTop, v)
    const rear = V(-1.833, mix(0.106, 0.552, v), mix(0.376, 0.232, v) * s)
    return front.lerp(rear, u)
  }
  patch(g, 'Inclined splitter', f.carbon, 20, 12, blade)
  for (const q of [-1, 1]) {
    patch(g, 'Kevlar skin', f.carbon, 21, 12, (u, v) =>
      blade(u, v).add(V(0.002, 0.004 * q, 0.008 * s * q)),
    )
  }
  sweep(g, 'Splitter leading edge', f.carbon, 0.01, (v) => blade(0, v), 17)
  const centerLip = (u: number) => V(-2.392 + 0.04 * u, 0.229 + 0.019 * u, u * 0.318 * s)
  const sideLip = (u: number) => {
    const p = V(-2.334 + 0.185 * u, 0.236 + 0.081 * u, (0.289 + 0.519 * u) * s)
    p.x += 0.034 * (1 - smooth(0, 0.096, u))
    p.y += 0.006 * (1 - smooth(0, 0.096, u)) - 0.012 * Math.sin(PI * u)
    return p
  }
  const aerofoil = (edge: Rail) => {
    const aft = (u: number) => {
      const p = edge(u)
      p.y += 0.021
      p.x = -1.84
      return p
    }
    const wing = join(edge, aft)
    patch(g, 'Intake plane', inset, 32, 12, (u, v) => wing(u, v).add(V(0, 0.009 * Math.sin(PI * v), 0)))
    patch(g, 'Aerofoil underside', f.dark, 32, 9, (u, v) => wing(u, v).add(V(0, -0.009, 0)))
    hem(g, f.carbon, 'Vane edge', edge, 0.009)
    sweep(g, 'Intake vane bead', f.carbon, 0.0036, edge, 39)
  }
  aerofoil(centerLip)
  aerofoil(sideLip)
  const wedge = join(
    (t) => chine(mix(0.767, 0.922, t), s),
    (t) => V(-2.273, 0.167, mix(0.804, 0.884, t) * s),
  )
  patch(g, 'Front ramp', f.dark, 13, 5, wedge)
  for (const edge of [0, 1]) {
    line(g, f.carbon, 'Ramp edge', wedge(edge, 0), wedge(edge, 1), 0.009)
    const upper = fender(s)(edge, 0)
    const lower = upper.clone().setY(0.103)
    patch(
      g,
      'Ramp end plate',
      inset,
      9,
      5,
      join((t) => wedge(edge, t), straight(lower, upper)),
    )
  }
  line(g, f.carbon, 'Ramp crown', wedge(0, 1), wedge(1, 1), 0.007)
  patch(
    g,
    'Upper ramp',
    f.carbon,
    13,
    7,
    join(
      (u) => wedge(u, 1),
      (u) => fender(s)(u, 0),
    ),
  )
  // Outboard winglets with a cutout for the front brake cooling duct.
  const out = (x: number, y: number) => V(x, y, s * 1.026)
  const border = [
    [-2.185, 0.118],
    [-2.164, 0.25],
    [-2.142, 0.301],
    [-2.124, 0.313],
    [-1.994, 0.328],
    [-1.966, 0.315],
    [-1.793, 0.114],
    [-1.855, 0.114],
    [-1.912, 0.17],
    [-2.01, 0.168],
    [-2.057, 0.116],
  ]
  const contour = new T.Shape(border.map((a) => new T.Vector2(a[0], a[1])))
  const solid = new T.ExtrudeGeometry(contour, {
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
    depth: 0.006,
  })
  add(g, 'Fender dive plane', solid, f.carbon, 0, 0, s > 0 ? 1.02 : -1.026)
  const cap = loft(
    [
      [0, -2.162, 0.25, 1.026],
      [0.19, -2.142, 0.302, 1.026],
      [0.27, -2.124, 0.313, 1.026],
      [0.78, -1.994, 0.328, 1.026],
      [0.88, -1.966, 0.315, 1.026],
      [1, -1.914, 0.252, 1.026],
    ],
    s,
  )
  patch(g, 'Canard crown', f.carbon, 29, 9, (u, v) => {
    const p = cap(u)
    p.z -= s * 0.104 * v
    p.y -= 0.024 * v * v
    return p
  })
  const cheek = join(
    straight(out(-2.169, 0.253), out(-1.918, 0.251)),
    straight(V(-2.189, 0.255, s * 0.882), V(-1.927, 0.263, s * 0.929)),
  )
  patch(g, 'Outer vane', f.carbon, 23, 6, cheek)
  hem(g, f.dark, 'Outer vane bead', (u) => cheek(0, u), 0.011)
  for (const i of [0, 1]) {
    const x = -2.117 + 0.14 * i
    patch(g, 'Air fence', inset, 4, 4, (u, v) =>
      V(x + 0.085 * u, 0.241 - 0.131 * v, s * (1.016 - 0.076 * v)),
    )
  }
}
export function createNose(body: T.Group, f: Finish) {
  const d = optics()
  const intake = screen()
  badge(body)
  for (const s of [-1, 1]) {
    quarterHood(body, f, s)
    scuttle(body, f, s)
    fairing(body, f, s)
    lamps(body, f, s, d)
    blades(body, f, s, intake)
  }
  return d.setLights
}
