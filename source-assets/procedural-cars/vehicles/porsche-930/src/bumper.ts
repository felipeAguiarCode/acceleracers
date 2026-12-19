import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  clamp,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  tex,
  V,
  type Finish,
} from './geometry'
import { plateMaterial } from './tail'

// Distance along half the impact strip, fore/aft station, half-width.
const SPINE = [
  [-0.2, -2.032, -0.2],
  [0, -2.036, 0],
  [0.2, -2.032, 0.2],
  [0.38, -2.018, 0.378],
  [0.498, -2.002, 0.495],
  [0.56, -1.99, 0.556],
  [0.668, -1.948, 0.654],
  [0.762, -1.891, 0.731],
  [0.803, -1.858, 0.755],
  [0.863, -1.805, 0.781],
  [0.923, -1.749, 0.8],
  [1.08, -1.597, 0.826],
  [1.182, -1.498, 0.851],
]
const FOLD = 0.923,
  CUFF = 1.08,
  ARCH = 1.182
const point = (s: number, u: number, y: number, d = 0) => {
  const bend = smooth(0.58, 0.947, u) * PI * 0.5
  const flare = 0.005 * smooth(0.92, 1.07, u) * clamp((0.527 - y) / 0.161)
  return V(
    spline(SPINE, u) + d * Math.cos(bend),
    y,
    s * (spline(SPINE, u, 2) + flare - d * Math.sin(bend)),
  )
}

function buildBar(body: T.Group, f: Finish, s: number, rubber: T.Material) {
  // The rolled aluminium section and its projecting vinyl pads share the same spine.
  function extrusion(name: string, m: T.Material, a: number, b: number, outline: number[][], n: number) {
    const path = new T.CatmullRomCurve3(outline.map(([y, d]) => V(y, d, 0)))
    const ring = (u: number, v: number) => {
      const p = path.getPoint(v)
      return point(s, mix(a, b, u), p.x, p.y)
    }
    const k = (outline.length - 1) * 2
    patch(body, name, m, n, k, ring, s < 0)
    const cap = (t: number) => {
      const center = ring(t, 0).lerp(ring(t, 1), 0.5)
      patch(body, name + ' end', m, k, 1, (u, v) => ring(t, u).lerp(center, v))
    }
    if (a > 0) cap(0)
    cap(1)
  }
  extrusion(
    'Impact bar',
    f.paint,
    0,
    FOLD,
    [
      [0.366, 0.083],
      [0.366, 0.038],
      [0.37, 0.028],
      [0.379, 0.024],
      [0.394, 0.024],
      [0.403, 0.027],
      [0.409, 0.032],
      [0.465, 0.032],
      [0.474, 0.026],
      [0.481, 0.024],
      [0.495, 0.024],
      [0.511, 0.027],
      [0.522, 0.036],
      [0.527, 0.047],
    ],
    75,
  )
  const pad = [
    [0.402, 0.036],
    [0.403, 0.015],
    [0.406, 0.005],
    [0.412, 0.001],
    [0.424, 0.0001],
    [0.45, 0.0001],
    [0.462, 0.001],
    [0.469, 0.005],
    [0.473, 0.015],
    [0.474, 0.036],
  ]
  extrusion('Front rub strip', rubber, 0, 0.558, pad, 38)
  extrusion('Corner rub strip', rubber, 0.754, FOLD, pad, 26)
  for (const [a, b] of [
    [0, 0.558],
    [0.754, FOLD],
  ]) {
    for (const y of [0.411, 0.464]) {
      sweep(body, 'Moulded edge', f.dark, 0.0016, (t) => point(s, mix(a, b, t), y, 0.001), 28)
    }
  }
  // Broad flat sill underneath the bonnet and its continuous weatherstrip.
  patch(body, 'Front bumper deck', f.paint, 68, 3, (u, v) => {
    const t = u * FOLD
    const d = 0.047 + (0.129 - 0.09 * smooth(0.59, FOLD, t)) * v
    return point(s, t, 0.527, d)
  })
  const nozzle = point(s, 0.607, 0.528, 0.064)
  oval(body, 'Headlamp washer', f.dark, nozzle, 0.012, 0.008, 0.017, 18)
  oval(
    body,
    'Washer jet',
    f.seal,
    nozzle.clone().add(V(0.006, 0.004, 0.004 * s)),
    0.005,
    0.004,
    0.007,
    10,
  )
}

function buildBellows(body: T.Group, f: Finish, s: number, rubber: T.Material) {
  const corrugation = (u: number, v: number) => {
    const t = mix(FOLD, CUFF, u)
    const y = mix(0.365, 0.527, v)
    const rib = (0.5 + 0.5 * Math.cos(2 * PI * 8 * u)) ** 1.45
    const rim = 0.012 * (1 - smooth(0.003, 0.08, Math.min(v, 1 - v)))
    return point(s, t, y, 0.017 * taper(u) * rib + rim - 0.004)
  }
  function taper(t: number) {
    return smooth(0, 0.05, t) * smooth(1, 0.95, t)
  }
  patch(body, 'Impact bellows', rubber, 88, 12, corrugation, s < 0)
  for (const k of [0, 1]) {
    patch(body, 'Bellows return', rubber, 88, 3, (u, v) => {
      const p = corrugation(u, k)
      p.z -= s * v * 0.092
      return p
    })
    patch(body, 'Bellows cap', f.dark, 10, 3, (u, v) => {
      const p = corrugation(k, u)
      p.z -= s * v * 0.076
      return p
    })
  }
  patch(
    body,
    'Wheel arch cuff',
    rubber,
    10,
    13,
    (u, v) => {
      const y = mix(0.365, 0.527, v)
      const p = point(
        s,
        mix(CUFF, ARCH, u),
        y,
        0.002 * (1 - smooth(0, 0.09, Math.min(v, 1 - v))) - 0.004,
      )
      p.z += s * (0.005 * Math.sin(PI * u) + 0.002 * u)
      return p
    },
    s < 0,
  )
  patch(body, 'Underwing return', f.dark, 10, 2, (u, v) =>
    point(s, mix(CUFF, ARCH, u), 0.527, 0.009 + 0.09 * v),
  )
  patch(body, 'Cuff end', rubber, 10, 2, (u, v) => point(s, ARCH, mix(0.365, 0.527, u), 0.089 * v))
}

// The valance leans back under the bumper and blends into the flexible spoiler.
function chin(s: number, u: number, y: number) {
  const k = clamp((0.36 - y) / 0.16)
  const p = point(s, u, y)
  p.x += (0.069 + 0.063 * k + 0.017 * k * k) * (1 - smooth(0.694, CUFF, u))
  p.x -= 0.032 * smooth(0.22, 0.57, u) * smooth(0.93, 0.66, u)
  p.z -= s * (0.021 + 0.021 * k) * smooth(0.37, 0.871, u)
  return p
}
function buildSpoiler(body: T.Group, f: Finish, s: number, rubber: T.Material) {
  const height = (t: number) => 0.202 + 0.008 * smooth(0.71, 0.906, t) + 0.154 * smooth(0.914, 1.075, t)
  const surface = (u: number, v: number) => {
    const t = u * ARCH
    return chin(s, t, mix(height(t), 0.365, v))
  }
  patch(body, 'Front valance', f.paint, 86, 12, surface, s < 0)
  patch(body, 'Bumper undercut', f.seal, 86, 3, (u, v) =>
    surface(u, 1).lerp(point(s, u * ARCH, 0.366, 0.036), v),
  )
  const strip = (u: number, v: number) => {
    const t = ARCH * u
    const p = surface(u, 0)
    const side = smooth(0.625, 1.039, t)
    const y = 0.135 + 0.012 * smooth(0.58, ARCH, t)
    p.y = mix(p.y, y, v)
    p.x -= (1 - side) * (0.004 + 0.009 * v + 0.003 * Math.sin(PI * v))
    p.z += s * side * (0.011 + 0.005 * v + 0.003 * Math.sin(PI * v))
    p.z += s * 0.03 * smooth(0.927, 1.075, t)
    return p
  }
  patch(body, 'Lower rubber spoiler', rubber, 104, 11, strip, s > 0)
  patch(body, 'Spoiler upper return', rubber, 104, 3, (u, v) => {
    const p = strip(u, 0)
    return p.lerp(surface(u, 0), v).add(V(0, 0.003 * Math.sin(PI * v), 0))
  })
  patch(body, 'Chin underside', f.dark, 80, 2, (u, v) => {
    const p = strip(u, 1)
    return p.lerp(V(-1.498, 0.15, s * 0.727 * u), v)
  })
  patch(body, 'Mudguard', rubber, 12, 3, (u, v) => {
    const p = strip(1, u)
    p.z -= s * 0.134 * v
    return p
  })
}

function ribbedGlass(amber: boolean) {
  const m = mat(0xffffff, 0.21, 0.23)
  m.name = amber ? 'Amber position lamp' : 'Halogen fog lamp'
  m.map = tex(512, 128, (c) => {
    const g = c.createRadialGradient(230, 65, 7, 230, 65, 292)
    const shades = amber
      ? ['#ffc054', '#ff870a', '#db5101', '#ad3502']
      : ['#fffff4', '#e5e3df', '#9a9c9d', '#42494f']
    shades.forEach((color, i) => g.addColorStop(i / 3, color))
    c.fillStyle = g
    c.fillRect(0, 0, 512, 128)
    for (let i = 0; i < 512; i += amber ? 8 : 13) {
      c.fillStyle = amber ? '#87210366' : '#24283388'
      c.fillRect(i, 0, 3, 128)
      c.fillStyle = '#fffffd83'
      c.fillRect(i + 4, 0, 2, 128)
    }
    for (const top of [4, 11, 114, 121]) {
      c.fillStyle = '#30191566'
      c.fillRect(0, top, 512, 2)
      c.fillStyle = '#ffffff6c'
      c.fillRect(0, top + 2, 512, 1)
    }
    if (amber) {
      c.fillStyle = '#8530009a'
      c.fillRect(361, 0, 6, 128)
      c.fillStyle = '#ff950033'
      c.fillRect(367, 0, 145, 128)
    }
  })
  m.emissiveMap = m.map
  m.emissive.setHex(amber ? 0xff8526 : 0xffe7bd)
  return m
}

function buildLamp(body: T.Group, f: Finish, s: number, m: T.Material, isTurn: boolean) {
  const u0 = isTurn ? 0.656 : 0.515
  const y0 = isTurn ? 0.437 : 0.306
  const width = 0.196
  const h = isTurn ? 0.071 : 0.102
  const base = (u: number, v: number, layer: number) => {
    const b = (v - 0.5) * (h - layer * (isTurn ? 0.012 : 0.024))
    const r = 0.007
    const edge = Math.max(0, Math.abs(b) - (h - layer * (isTurn ? 0.012 : 0.024)) / 2 + r)
    const spread =
      width - layer * (isTurn ? 0.012 : 0.031) - 2 * r + 2 * Math.sqrt(Math.max(0, r * r - edge * edge))
    const t = u0 + (u - 0.5) * spread
    const y = y0 + b
    const p = isTurn ? point(s, t, y, 0.025 - 0.012 * layer) : chin(s, t, y)
    if (!isTurn) {
      p.x -= 0.023 + 0.007 * layer
      p.z += s * 0.003 * layer
    }
    return p
  }
  patch(body, 'Lamp recess', f.seal, 22, 12, (u, v) => base(u, v, 0))
  for (const side of [0, 1]) {
    for (const horizontal of [true, false]) {
      const panel = (u: number, v: number) => {
        const p = horizontal ? base(u, side, 0) : base(side, u, 0)
        const q = horizontal ? base(u, side, 1) : base(side, u, 1)
        if (v < 0.48) {
          const back = p.clone()
          back.x += 0.028
          return back.lerp(p, v / 0.48)
        }
        return p.lerp(q, (v - 0.48) / 0.52)
      }
      patch(body, 'Lamp bezel', f.dark, horizontal ? 22 : 14, 5, panel)
    }
  }
  const lens = (u: number, v: number) => {
    const p = base(u, v, 1)
    p.x -= 0.0035 * Math.sin(PI * v) * Math.sin(PI * u)
    return p
  }
  patch(body, 'Optical glass', m, 24, 12, lens, s < 0)
  if (isTurn)
    for (const u of [0.052, 0.95]) {
      const p = lens(u, 0.5)
      oval(body, 'Turn signal screw', f.dark, p, 0.002, 0.004, 0.004, 12)
    }
}

function licence(body: T.Group, f: Finish) {
  const frame = new T.Group()
  frame.name = 'Front registration'
  frame.position.set(-1.948, 0.284, 0)
  frame.rotation.z = 0.336
  body.add(frame)
  add(frame, 'Plate carrier', new RoundedBoxGeometry(0.018, 0.122, 0.535, 2, 0.006), f.dark)
  add(
    frame,
    'German registration',
    new T.PlaneGeometry(0.52, 0.11).rotateY(-PI / 2),
    plateMaterial(),
    -0.0098,
  )
  for (const s of [-1, 1]) {
    add(frame, 'Plate bracket', new T.BoxGeometry(0.074, 0.052, 0.02), f.dark, 0.039, 0.008, s * 0.186)
  }
}

export function createBumper(body: T.Group, f: Finish) {
  const rubber = mat(0x17191c, 0.055, 0.5)
  rubber.name = 'Bumper rubber'
  const turns = ribbedGlass(true)
  const fog = ribbedGlass(false)
  for (const s of [-1, 1]) {
    buildBar(body, f, s, rubber)
    buildBellows(body, f, s, rubber)
    buildSpoiler(body, f, s, rubber)
    buildLamp(body, f, s, turns, true)
    buildLamp(body, f, s, fog, false)
  }
  licence(body, f)
  return (on: boolean) => {
    turns.emissiveIntensity = on ? 0.53 : 0.022
    fog.emissiveIntensity = on ? 0.86 : 0.045
  }
}
