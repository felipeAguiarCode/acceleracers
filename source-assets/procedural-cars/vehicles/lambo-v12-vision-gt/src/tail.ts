import * as T from 'three'
import type { Style } from './car'
import { add, mat, V, PI, mix, patch, tex, sweep, oval, type Finish } from './geometry'

type Node = T.Group
type Coords = [number, number]
type Vec = T.Vector3
type Skin = (u: number, v: number) => Vec
const group = (parent: Node, name: string, dynamic = false) => {
  const child = new T.Group()
  child.name = name
  child.userData.dynamic = dynamic
  parent.add(child)
  return child
}
function surface(
  parent: Node,
  name: string,
  m: T.Material,
  fn: Skin,
  thickness: number,
  segments = 12,
) {
  const bottom = (u: number, v: number) => fn(u, v).add(V(0, -thickness, 0))
  patch(parent, name, m, segments, 10, fn)
  patch(parent, name, m, segments, 10, bottom, true)
  for (const t of [0, 1]) {
    patch(parent, name, m, segments, 1, (u, v) => fn(u, t).lerp(bottom(u, t), v))
    patch(parent, name, m, 10, 1, (u, v) => fn(t, u).lerp(bottom(t, u), v))
  }
}
function panel(
  parent: Node,
  name: string,
  m: T.Material,
  outline: Coords[],
  d: number,
  bevel = 0.002,
) {
  const path = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
  const geo = new T.ExtrudeGeometry(path, {
    depth: d,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 3,
  })
  geo.translate(0, 0, -d / 2)
  return add(parent, name, geo, m)
}
function rearPanel(
  parent: Node,
  name: string,
  m: T.Material,
  outline: Coords[],
  d: number,
  x: number,
  s: number,
  bevel = 0.002,
) {
  const mesh = panel(
    parent,
    name,
    m,
    outline.map(([z, y]) => [-s * z, y]),
    d,
    bevel,
  )
  mesh.rotation.y = PI / 2
  mesh.position.x = x
  return mesh
}
function rod(n: Node, name: string, m: T.Material, start: Vec, end: Vec, r: number, segments = 12) {
  const a = start.clone().lerp(end, 0.5)
  const d = end.clone().sub(start)
  const obj = add(n, name, new T.CylinderGeometry(r, r, d.length(), segments), m, a.x, a.y, a.z)
  obj.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
  return obj
}
function legend(text: string, color: string, script = false) {
  const lettering = mat(0xffffff, 0.19, 0.27)
  lettering.name = 'Script • ' + text
  lettering.map = tex(1024, 192, (ctx) => {
    ctx.font = script ? 'bold italic 143px Georgia,serif' : 'italic 900 150px Arial,sans-serif'
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.translate(512, 104)
    ctx.transform(1, script ? -0.035 : 0, -0.18, 1, 0, 0)
    ctx.scale(992 / ctx.measureText(text).width, 1)
    ctx.fillText(text, 0, 0)
  })
  lettering.alphaTest = 0.34
  return lettering
}
const titanium = mat(0x8b929c, 0.875, 0.222)
titanium.name = 'V12 • titanium'
const ceramic = mat(0xa9aba9, 0.48, 0.24)
ceramic.name = 'V12 • ceramic edge'
ceramic.emissive.setHex(0xb0bfd1)
ceramic.emissiveIntensity = 0.59
const gold = mat(0xd1813e, 0.719, 0.285)
gold.name = 'V12 • exhaust inner'
const noir = mat(0x04060a, 0.28, 0.24)
noir.name = 'V12 • lacquer'
const exhaust = mat(0x41271c, 0.79, 0.31)
exhaust.name = 'V12 • heat tint'

function opticalSystem() {
  const reflector = mat(0x5c0108, 0.27, 0.164)
  reflector.name = 'Y • reflection'
  reflector.emissive.setHex(0x940006)
  const outer = mat(0xb6040d, 0.07, 0.19)
  outer.name = 'Y • light guide'
  outer.emissive.setHex(0xfa0006)
  const led = mat(0xff130c, 0.03, 0.158)
  led.name = 'Y • diode'
  led.emissive.setHex(0xff160b)
  const strip = (n: Node, line: (t: number) => Vec, width: number, steps = 16) => {
    const rail = (m: T.Material, r: number, dx: number, t0: number) => {
      const point = (t: number) => line(mix(t0, 1 - t0, t)).add(V(dx * width, 0, 0))
      sweep(n, 'Y • continuous beam', m, r * width, point, steps)
      for (const t of [0, 1]) oval(n, 'Guide tip', m, point(t), width * r, width * r, width * r, 10)
    }
    rail(noir, 1.68, -0.72, -0.019)
    rail(reflector, 1.38, -0.136, -0.012)
    rail(outer, 0.928, 0.529, 0)
    rail(led, 0.338, 1.165, 0.012)
  }
  const lights = (low: boolean, brake: boolean, high: boolean, park: boolean) => {
    const on = low || high || park
    reflector.emissiveIntensity = brake ? 1.87 : on ? 0.926 : 0.134
    outer.emissiveIntensity = brake ? 4.32 : on ? 2.112 : 0.525
    led.emissiveIntensity = brake ? 11.64 : on ? 4.87 : 1.038
  }
  return { strip, lights }
}

type Optics = ReturnType<typeof opticalSystem>

// The three throats of each exhaust occupy one rounded hexagonal bezel.
const bezel: Coords[] = [
  [-0.164, -0.01],
  [-0.079, 0.055],
  [-0.061, 0.062],
  [0.059, 0.062],
  [0.08, 0.055],
  [0.164, -0.01],
  [0.136, -0.052],
  [-0.136, -0.052],
]
const outlets: Coords[][] = [
  [
    [-0.092, 0.018],
    [-0.077, 0.041],
    [-0.056, 0.048],
    [0.057, 0.048],
    [0.078, 0.041],
    [0.092, 0.018],
    [0, -0.004],
  ],
  ...[-1, 1].map(
    (t) =>
      [
        [0.008 * t, -0.011],
        [0.107 * t, 0.012],
        [0.145 * t, -0.012],
        [0.122 * t, -0.041],
        [0.016 * t, -0.041],
      ] as Coords[],
  ),
]
function exhaustTips(n: Node, f: Finish, s: number) {
  const center = 0.377
  function contour(base: Coords[]) {
    const river: Vec[] = []
    for (let i = 0; i < base.length; i++) {
      const [z, y] = base[i]
      const p = V(0, y, (center + z) * s)
      const near = (dir: number) => {
        const [z1, y1] = base[(i + dir + base.length) % base.length]
        return V(0, y1 - y, s * (z1 - z))
          .normalize()
          .multiplyScalar(0.0065)
          .add(p)
      }
      const bend = new T.QuadraticBezierCurve3(near(-1), p, near(1))
      river.push(...bend.getPoints(4))
    }
    river.push(river[0])
    const axis = river
      .slice(1)
      .reduce((a, b) => a.add(b), V(0, 0, 0))
      .multiplyScalar(1 / (river.length - 1))
    const point = (i: number, scale: number, x: number) => {
      const p = axis.clone().lerp(river[i], scale)
      return V(x - 0.12 * (Math.abs(p.z) - center), p.y + 0.309, p.z)
    }
    return (m: T.Material, shape: Coords[]) => {
      for (let k = 1; k < shape.length; k++) {
        const [a, b] = shape[k - 1],
          [c, d] = shape[k]
        patch(n, 'Exhaust • folded lip', m, river.length - 1, 1, (u, v) =>
          point(Math.round((river.length - 1) * u), mix(b, d, v), mix(a, c, v)),
        )
      }
    }
  }
  contour(bezel)(titanium, [
    [2.058, 1.12],
    [2.138, 1.016],
    [2.139, 0.974],
    [2.135, 0.935],
  ])
  contour(bezel)(f.dark, [
    [2.136, 0.936],
    [2.093, 0.922],
  ])
  rearPanel(
    n,
    'Outlet shadow',
    f.seal,
    bezel.map(([z, y]) => [center + z, y + 0.309]),
    0.003,
    2.084,
    s,
  )
  for (const shape of outlets) {
    const ring = contour(shape)
    ring(gold, [
      [2.107, 1.036],
      [2.132, 1.029],
      [2.136, 0.967],
      [2.131, 0.917],
      [2.112, 0.848],
    ])
    ring(exhaust, [
      [2.112, 0.848],
      [2.099, 0.812],
    ])
    ring(f.seal, [
      [2.099, 0.812],
      [2.081, 0.738],
    ])
  }
  for (const z of [0.218, 0.531]) {
    rod(n, 'Torx', f.chrome, V(2.107, 0.301, z * s), V(2.111, 0.301, z * s), 0.0038, 6)
  }
}
function diffuser(n: Node, f: Finish, s: number, word: T.Material) {
  const rim: Coords[] = [
    [0.102, 0.46],
    [0.685, 0.46],
    [0.722, 0.459],
    [0.736, 0.452],
    [0.744, 0.439],
    [0.784, 0.245],
    [0.782, 0.226],
    [0.777, 0.216],
    [0.69, 0.124],
    [0.667, 0.119],
    [0.629, 0.12],
    [0.508, 0.193],
    [0.36, 0.19],
    [0.069, 0.207],
  ]
  rearPanel(n, 'Venturi • backplate', f.carbon, rim, 0.045, 2.039, s, 0.004)
  const curve = (u: number, inside: boolean) => {
    const edge = inside
      ? [
          [0.117, 0.439],
          [0.683, 0.439],
          [0.717, 0.437],
          [0.723, 0.429],
          [0.725, 0.421],
          [0.764, 0.247],
          [0.763, 0.232],
          [0.761, 0.226],
          [0.682, 0.132],
          [0.668, 0.122],
        ]
      : rim
    const i = Math.min(8, Math.floor(u * 9))
    const z = mix(edge[i][0], edge[i + 1][0], u * 9 - i),
      y = mix(edge[i][1], edge[i + 1][1], u * 9 - i)
    return V(2.067, y, z * s)
  }
  patch(n, 'Composite • edge trim', ceramic, 9, 1, (u, v) =>
    curve(u, false).lerp(curve(u, true), v),
  )
  patch(n, 'Venturi • return', f.carbon, 9, 10, (u, v) => {
    const p = curve(u, false)
    const t = Math.abs(p.z)
    p.x -= v * (t > 0.676 ? 0.249 : 0.385)
    p.z *= 1 - 0.162 * v
    p.y -= 0.024 * v
    return p
  })
  sweep(n, 'Venturi • lip', titanium, 0.00178, (t) => curve(t, false), 45)
  if (s < 0)
    patch(n, 'Centro Stile', word, 1, 1, (u, v) => V(2.0679, 0.44 + v * 0.019, -0.49 - u * 0.209))
  // Underside, sloping throat, longitudinal fences and diagonal braces.
  patch(n, 'Venturi • undercut', f.carbon, 16, 2, (u, v) => {
    const p = V(2.013, 0.127 + 0.068 * (1 - u ** 3), s * (0.049 + 0.593 * u))
    return p.lerp(V(1.961, 0.053 + 0.044 * (1 - u ** 3), s * (0.046 + 0.599 * u)), v)
  })
  const tray: Skin = (u, v) =>
    V(
      mix(1.24, 2.041, u),
      0.077 + 0.09 * u ** 2 - 0.055 * v ** 3,
      s * (0.019 + (0.618 + 0.056 * u) * v),
    )
  surface(n, 'Venturi floor', f.carbon, tray, 0.008)
  for (const t of [0.053, 0.351, 0.804, 0.97]) {
    const ramp: Coords[] = [
      [1.448, 0.091],
      [1.9, 0.275],
      [2.034, 0.268],
      [2.032, 0.12],
      [1.978, 0.08],
      [1.542, 0.066],
    ]
    const fin = panel(n, 'Fences', f.dark, ramp, 0.008)
    fin.position.z = s * t * 0.655
  }
  const edge: Skin = (u, v) =>
    V(1.805 + 0.255 * v, mix(0.136, 0.432, u) - 0.024 * (1 - v), s * (0.67 + 0.054 * v - 0.026 * u))
  surface(n, 'Brake guide', f.carbon, edge, 0.007)
  for (const k of [0, 1]) {
    const base = V(1.823, 0.238 + k * 0.074, s * (0.507 + k * 0.019))
    const tip = V(1.961, 0.73, s * (0.078 + 0.017 * k))
    rod(n, 'Diagonal brace', f.dark, base, tip, 0.027)
    rod(n, 'Sleeve', titanium, base.clone().lerp(tip, 0.45), base.clone().lerp(tip, 0.517), 0.029)
  }
  // Narrow the undertray tunnel behind the paired extraction vanes.
  patch(n, 'Venturi • throat', f.dark, 12, 8, (u, v) => {
    const y = 0.104 + 0.178 * v + 0.046 * (1 - u)
    return V(1.877 + 0.121 * u - 0.03 * v, y, (0.008 + u * 0.657) * s)
  })
  const flank = panel(
    n,
    'Venturi • brace',
    f.carbon,
    [
      [1.773, 0.078],
      [2.015, 0.135],
      [2.054, 0.194],
      [2.045, 0.449],
      [1.908, 0.422],
      [1.829, 0.302],
    ],
    0.009,
  )
  flank.position.z = 0.659 * s
  rearPanel(
    n,
    'Exhaust • winglet',
    f.carbon,
    [
      [0.333, 0.248],
      [0.387, 0.248],
      [0.36, 0.155],
    ],
    0.086,
    2.06,
    s,
    0.0018,
  )
  rearPanel(
    n,
    'Exhaust • pinstripe',
    f.accent,
    [
      [0.35, 0.24],
      [0.358, 0.24],
      [0.362, 0.171],
    ],
    0.002,
    2.106,
    s,
    0.0006,
  )
  exhaustTips(n, f, s)
}

function spine(n: Node, f: Finish, s: number) {
  // A narrow cross-plane under the diagonal stop lights joins the two pods.
  const bridge: Skin = (u, v) =>
    V(1.742 + 0.157 * v + 0.052 * u, 0.784 + 0.04 * u + 0.008 * v ** 2, s * (0.098 + 0.735 * u))
  surface(n, 'Rear • cross-plane', f.carbon, bridge, 0.0095)
  sweep(n, 'Rear • cross-plane bead', noir, 0.0035, (t) => bridge(t, 1), 14)
  const vane: Skin = (u, v) => {
    const z = 0.861 + 0.034 * u + 0.016 * v
    const y = 0.356 + 0.409 * u + 0.032 * v - 0.026 * Math.sin(v * PI)
    const x = 1.892 + 0.072 * v + 0.022 * u + 0.039 * u * v
    return V(x, y, s * z)
  }
  for (const j of [-1, 1]) {
    patch(n, 'Wheel wake • guide', f.carbon, 17, 10, (u, v) => vane(u, v).add(V(0, 0, 0.009 * j)))
    patch(n, 'Wheel wake • return', f.dark, 17, 2, (u, v) =>
      vane(u, (j + 1) * 0.5).add(V(0, 0, 0.009 * (2 * v - 1))),
    )
  }
  sweep(n, 'Wheel wake • hem', f.accent, 0.0025, (t) => vane(t, 1), 21)
  const keel: Skin = (u, v) =>
    V(1.888 + 0.111 * v + 0.011 * u, 0.721 + 0.099 * v + 0.021 * u, s * (0.691 + 0.27 * u))
  surface(n, 'Floating cowl • trailing section', f.dark, keel, 0.009)
  const heel: Skin = (u, v) =>
    V(1.888 + 0.116 * v, 0.719 + 0.1 * v - 0.056 * u, s * (0.692 + 0.234 * u))
  surface(n, 'Floating cowl • tangent', f.carbon, heel, 0.009)
  for (const x of [1.52, 1.689]) {
    oval(n, 'Fender • hydraulic socket', f.carbon, V(x, 0.943, 0.84 * s), 0.057, 0.011, 0.023, 16)
  }

  // Cross-sections at the fixed engine cover border and at the Y junction.
  const border = [
    V(1.765, 0.922, 0),
    V(1.765, 0.91, 0.29 * s),
    V(1.765, 0.73, 0.51 * s),
    V(1.741, 0.7, 0.492 * s),
    V(1.695, 0.363, 0.248 * s),
    V(1.687, 0.334, 0),
  ]
  const cone = [
    V(1.938, 0.846, 0),
    V(1.941, 0.843, 0.225 * s),
    V(1.954, 0.771, 0.332 * s),
    V(1.948, 0.736, 0.321 * s),
    V(1.933, 0.57, 0.176 * s),
    V(1.945, 0.552, 0),
  ]
  const root = [
    V(2.002, 0.815, 0),
    V(2.007, 0.82, 0.119 * s),
    V(2.007, 0.75, 0.108 * s),
    V(2.002, 0.722, 0.102 * s),
    V(1.982, 0.57, 0.067 * s),
    V(1.989, 0.553, 0),
  ]
  for (const [a, b] of [
    [border, cone],
    [cone, root],
  ]) {
    for (let i = 0; i < a.length - 1; i++) {
      const outer = (t: number) => a[i].clone().lerp(b[i], t)
      const inner = (t: number) => a[i + 1].clone().lerp(b[i + 1], t)
      patch(
        n,
        'V12 • shroud',
        i < 2 ? (a === border ? f.paint : f.accent) : f.carbon,
        7,
        7,
        (u, v) => outer(u).lerp(inner(u), v),
      )
      if (i === 1) sweep(n, 'Hot seam', f.dark, 0.0024, inner, 12)
      if (i === 3) sweep(n, 'Spine • return', f.accent, 0.0032, outer, 10)
    }
  }
  // The carbon centreline wraps the red vertical element.
  const stem = panel(
    n,
    'Keel',
    f.carbon,
    [
      [1.77, 0.181],
      [2.096, 0.178],
      [2.028, 0.716],
      [1.962, 0.805],
      [1.789, 0.693],
    ],
    0.067,
    0.004,
  )
  stem.position.z = s * 0.032
  rod(
    n,
    'Roll hoop crossbar',
    f.carbon,
    V(1.836, 0.79, 0.076 * s),
    V(1.795, 0.818, 0.82 * s),
    0.018,
  )
  rod(n, 'Support stay', titanium, V(1.878, 0.373, 0.412 * s), V(1.795, 0.815, 0.682 * s), 0.012)
  const tube = (u: number) => V(1.861 + 0.049 * u, 0.431 + u * 0.357, s * (0.585 - 0.116 * u))
  sweep(n, 'Double damper', f.dark, 0.041, tube, 10)
  for (const [a, b] of [
    [0.18, 0.215],
    [0.77, 0.811],
  ])
    sweep(n, 'Ferrule', f.accent, 0.043, (t) => tube(mix(a, b, t)), 6)
  sweep(
    n,
    'Damper winding',
    titanium,
    0.003,
    (t) => {
      const a = t * 14 * PI
      return tube(0.21 + t * 0.561).add(V(0.042 * Math.cos(a), 0, 0.042 * Math.sin(a)))
    },
    72,
  )
}

// A negative-lift section, blunt leading radius and a fine trailing edge.
// Use cosine sampling at both edges to give the highlights a well-defined rolloff.
function foil(parent: Node, name: string, m: T.Material, top: Skin, below: Skin) {
  const cosine = (t: number) => (1 - Math.cos(PI * t)) * 0.5
  for (const place of [top, below])
    patch(parent, name, m, 14, 24, (u, v) => place(u, cosine(v)), place === below)
  for (const t of [0, 1]) {
    patch(parent, name, m, 24, 1, (u, v) => top(t, cosine(u)).lerp(below(t, cosine(u)), v))
    patch(parent, name, m, 14, 1, (u, v) => top(u, t).lerp(below(u, t), v))
  }
}
const section = (v: number) => Math.pow(Math.max(0, v), 0.51) * (1.46 - 1.36 * v)
function spoiler(n: Node, f: Finish, s: number, lights: Optics, mark: T.Material) {
  // The Y is a structural spar as well as a light guide.
  const face = (u: number, v: number, bottom = false) => {
    const leading = 1.81 - 0.085 * u
    const trailing = 2.027 + 0.194 * u
    const shoulder = 0.873 + 0.211 * u
    return V(
      mix(leading, trailing, v),
      shoulder +
        0.064 * v ** 2 -
        0.027 * v +
        (bottom ? -0.041 : 0.029) * section(v) -
        (bottom ? 0.048 : 0),
      s * (0.098 + 0.536 * u),
    )
  }
  const upper = (u: number, v: number) => face(u, v)
  const lower = (u: number, v: number) => face(u, v, true)
  foil(n, 'Y • structural arm', f.carbon, upper, lower)
  const trailing = (t: number) => upper(t, 1).lerp(lower(t, 1), 0.502)
  lights.strip(n, (t) => trailing(0.048 + 0.92 * t).add(V(0.004, 0, 0)), 0.0114, 24)
  sweep(n, 'Y • metal return', f.accent, 0.002, (t) => upper(t, 0.986), 14)
  patch(n, 'Y • dorsal laminate', noir, 16, 16, (u, v) =>
    upper(0.037 + u * 0.872 + 0.063 * v, 0.083 + 0.596 * v).add(V(0, 0.0015, 0)),
  )
  for (const j of [0.16, 0.775]) {
    const q = upper(j, 0.394)
    rod(
      n,
      'Spoiler nut',
      titanium,
      q.clone().add(V(0, -0.004, 0)),
      q.clone().add(V(0, 0.0026, 0)),
      0.013,
      18,
    )
    rod(n, 'Torx', noir, q, q.clone().add(V(0, 0.0034, 0)), 0.008, 6)
  }
  // Suspended end planes. The green outer part has two exposed carbon bands.
  const span = (u: number, v: number, bottom = false) => {
    const a = 1.737 - 0.365 * u
    const b = 2.204 - 0.283 * u
    return V(
      mix(a, b, v),
      1.085 -
        0.023 * u +
        0.038 * v ** 2 -
        0.026 * v +
        (bottom ? -0.043 : 0.016) * section(v) +
        (bottom ? -0.016 : 0.006),
      s * (0.605 + 0.424 * u),
    )
  }
  const top = (u: number, v: number) => span(u, v)
  const base = (u: number, v: number) => span(u, v, true)
  foil(n, 'Wing • end plane', f.paint, top, base)
  for (const k of [0.58, 0.734])
    for (const fn of [top, base]) {
      patch(n, 'Exposed weave', f.carbon, 3, 20, (u, v) =>
        fn(k + u * 0.084, v).add(V(0, fn === top ? 0.00083 : -0.00083, 0)),
      )
    }
  sweep(n, 'Wing • trailing bead', titanium, 0.0032, (t) => top(t, 0.994), 20)
  const splitter = panel(
    n,
    'Wing • inner plate',
    f.carbon,
    [
      [1.674, 1.023],
      [1.894, 1.026],
      [2.196, 1.041],
      [2.253, 1.16],
      [1.829, 1.139],
    ],
    0.017,
  )
  splitter.position.z = s * 0.604
  const outer = panel(
    n,
    'Wing • end fence',
    noir,
    [
      [1.271, 1.018],
      [1.874, 1.039],
      [1.931, 1.147],
      [1.566, 1.12],
      [1.465, 1.096],
    ],
    0.022,
    0.004,
  )
  outer.position.z = s * 1.025
  const inset = panel(
    n,
    'Outboard weave',
    f.carbon,
    [
      [1.348, 1.029],
      [1.868, 1.047],
      [1.909, 1.136],
      [1.583, 1.112],
      [1.495, 1.09],
    ],
    0.003,
    0.001,
  )
  inset.position.z = s * 1.04
  patch(n, 'Outboard marking', mark, 1, 1, (u, v) =>
    V(
      1.599 + 0.237 * (s > 0 ? u : 1 - u) + 0.038 * v,
      1.044 + 0.07 * v + 0.025 * (s > 0 ? u : 1 - u),
      1.0432 * s,
    ),
  )
  lights.strip(n, (t) => V(1.916 + t * 0.03, 1.052 + 0.083 * t, 1.026 * s), 0.008)
  const spanArm = (t: number, u: number) =>
    V(1.435 + 0.273 * u + 0.092 * t, 0.942 + 0.104 * t - 0.017 * u, s * (0.817 + 0.211 * t))
  surface(n, 'Fender strake', f.carbon, spanArm, 0.013)
  sweep(n, 'Fender strake rim', f.accent, 0.0023, (t) => spanArm(t, 0.058), 12)
  for (const z of [0.616, 1.041]) {
    const x = z < 1 ? 1.958 : 1.537
    rod(n, 'Foil pin', titanium, V(x, 1.073, (z - 0.012) * s), V(x, 1.073, (z + 0.003) * s), 0.0087)
    rod(n, 'Foil pin • socket', noir, V(x, 1.073, z * s), V(x, 1.073, (z + 0.004) * s), 0.0043, 6)
  }
}
function lift(body: Node, active: Node, f: Finish, s: number) {
  const align: Array<() => void> = []
  function hydraulic(source: Vec, tie: Vec, r: number) {
    const device = group(body, 'Actuator', true)
    const axis = V(0, 1, 0)
    rod(device, 'Hydraulic shaft', titanium, V(0, 0, 0), V(0, 1, 0), r * 0.62)
    rod(device, 'Telescopic housing', f.dark, V(0, 0, 0), V(0, 0.5, 0), r)
    rod(device, 'Housing • collar', f.accent, V(0, 0.453, 0), V(0, 0.498, 0), r * 1.047)
    device.position.copy(source)
    align.push(() => {
      const goal = tie
        .clone()
        .add(V(-1.62, -0.886, 0))
        .applyQuaternion(active.quaternion)
        .add(active.position)
      const v = goal.sub(source)
      device.scale.y = v.length()
      device.quaternion.setFromUnitVectors(axis, v.normalize())
    })
  }
  for (const [x, z] of [
    [1.519, 0.793],
    [1.708, 0.798],
  ]) {
    hydraulic(V(x - 0.029, 0.791, z * s), V(x, 0.949, s * 0.846), 0.016)
    hydraulic(V(x + 0.029, 0.806, z * s), V(x - 0.024, 0.949, s * 0.846), 0.012)
  }
  const stanchion = panel(
    body,
    'Hydraulic saddle',
    f.carbon,
    [
      [1.402, 0.789],
      [1.501, 0.903],
      [1.695, 0.907],
      [1.789, 0.848],
      [1.786, 0.802],
    ],
    0.102,
    0.006,
  )
  stanchion.position.z = s * 0.811
  hydraulic(V(1.897, 0.737, 0.087 * s), V(1.893, 0.86, s * 0.084), 0.018)
  hydraulic(V(1.989, 0.691, 0.047 * s), V(1.99, 0.847, s * 0.039), 0.032)
  return () => align.forEach((fn) => fn())
}
function additionalAero(fins: Node, race: Node, f: Finish, s: number) {
  // Orange kit extends the tip vertically. Corsa bridges the two upper planes.
  const blade = panel(
    fins,
    'Arancio • shark fin',
    f.paint,
    [
      [1.392, 1.03],
      [1.718, 1.161],
      [1.896, 1.181],
      [1.925, 1.157],
      [1.845, 1.018],
      [1.684, 0.988],
    ],
    0.009,
  )
  blade.position.z = 1.049 * s
  const insert = panel(
    fins,
    'Arancio • tail slash',
    f.carbon,
    [
      [1.456, 1.04],
      [1.766, 1.137],
      [1.901, 1.151],
      [1.854, 1.085],
      [1.714, 1.034],
    ],
    0.003,
  )
  insert.position.z = 1.056 * s
  const wing = (u: number, v: number, bottom = false) =>
    V(
      1.872 - 0.092 * u + 0.375 * v,
      1.175 +
        0.032 * u +
        0.05 * v * v -
        0.019 * v +
        (bottom ? -0.014 - 0.029 * section(v) : 0.014 * section(v)),
      u * s * 0.978,
    )
  const top: Skin = (u, v) => wing(u, v),
    bottom: Skin = (u, v) => wing(u, v, true)
  foil(race, 'Corsa • bridge', f.carbon, top, bottom)
  patch(race, 'Corsa • trailing trim', f.orange, 14, 6, (u, v) =>
    top(u, 0.88 + 0.119 * v).add(V(0, 0.001, 0)),
  )
  patch(race, 'Corsa • diagonal', f.paint, 4, 16, (u, v) =>
    top(0.709 + 0.112 * u - 0.133 * v, v).add(V(0, 0.0015, 0)),
  )
  const strut = panel(
    race,
    'Corsa • support',
    f.accent,
    [
      [1.751, 1.057],
      [1.839, 1.216],
      [2.064, 1.217],
      [2.138, 1.055],
    ],
    0.012,
    0.003,
  )
  strut.position.z = s * 0.581
  const plate = panel(
    race,
    'Corsa • fence',
    f.orange,
    [
      [1.702, 1.091],
      [1.805, 1.254],
      [2.186, 1.263],
      [2.155, 1.141],
      [1.886, 1.064],
    ],
    0.013,
    0.003,
  )
  plate.position.z = 0.978 * s
  const shape = panel(
    race,
    'Corsa • vane trim',
    f.carbon,
    [
      [1.734, 1.103],
      [1.817, 1.238],
      [2.166, 1.25],
      [2.14, 1.151],
      [1.887, 1.078],
    ],
    0.003,
    0.002,
  )
  shape.position.z = 0.989 * s
}
export function createTail(body: T.Group, car: T.Group, f: Finish) {
  const n = group(body, 'Sant’Agata • hot end')
  const active = group(car, 'ActiveSpoiler')
  const carrier = group(active, 'Y • carrier')
  carrier.position.set(-1.62, -0.886, 0)
  const fins = group(carrier, 'ArancioFins', true)
  const race = group(carrier, 'CorsaBridge', true)
  const optics = opticalSystem()
  const plaque = legend('CENTRO STILE', '#06070a')
  const sign = legend('Lamborghini', '#fcf7e9', true)
  const racing = legend('63', '#dfab78')
  sign.emissive.setHex(0xc5dbea)
  sign.emissiveIntensity = 1.338
  const updates: Array<() => void> = []
  for (const s of [-1, 1]) {
    spine(n, f, s)
    diffuser(n, f, s, plaque)
    spoiler(carrier, f, s, optics, racing)
    additionalAero(fins, race, f, s)
    updates.push(lift(n, active, f, s))
  }
  const v: Coords[] = [
    [-0.143, 0.916],
    [-0.109, 0.928],
    [0.109, 0.928],
    [0.143, 0.916],
    [0.123, 0.861],
    [0.014, 0.715],
    [-0.014, 0.715],
    [-0.123, 0.861],
  ]
  rearPanel(carrier, 'Tridente • core', f.carbon, v, 0.19, 1.923, 1, 0.003)
  rearPanel(
    carrier,
    'Tridente • lens',
    noir,
    v.map(([z, y]) => [0.947 * z, 0.83 + 0.93 * (y - 0.83)]),
    0.011,
    2.018,
    1,
    0.003,
  )
  patch(carrier, 'Lamborghini • script', sign, 1, 1, (u, v) =>
    V(2.029, 0.858 + 0.053 * v, 0.095 - 0.19 * u),
  )
  optics.strip(n, (t) => V(2.089 - 0.061 * t, 0.253 + 0.459 * t, 0), 0.0109)
  const raiseSpoiler = (t: number) => {
    active.position.set(1.62, 0.886 + 0.128 * t, 0)
    active.rotation.z = 0.062 * t
    updates.forEach((update) => update())
  }
  let style: Style = 'plain'
  let equipped = true
  const setVane = (installed: boolean) => {
    equipped = installed
    fins.visible = equipped && style === 'arancio'
    race.visible = equipped && style === 'corsa'
  }
  const setStyle = (next: Style) => {
    style = next
    setVane(equipped)
  }
  setStyle('plain')
  raiseSpoiler(0)
  optics.lights(false, false, false, false)
  return { setVane, setStyle, raiseSpoiler, lights: optics.lights }
}
