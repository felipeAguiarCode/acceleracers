import * as T from 'three'
import {
  V,
  PI,
  mix,
  smooth,
  spline,
  patch,
  sweep,
  mat,
  oval,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { FRONT, topY, skin, frontEdge, frontRidge } from './body'
const LOWER = 0.148,
  BELT = 0.467,
  TOP = 0.715
const NOSE = 'AP1 bumper',
  BOW = 'AP1 bow'
const SECTION = [
  [LOWER, -1.942],
  [0.158, -1.971],
  [0.176, -1.99],
  [0.196, -1.991],
  [0.28, -2.002],
  [0.378, -2.022],
  [0.452, -2.032],
  [0.471, -2.029],
  [0.484, -2.025],
  [0.503, -2.009],
  [0.517, -1.986],
  [0.54, -1.966],
  [0.58, -1.923],
  [0.621, -1.872],
  [0.649, -1.82],
  [0.673, -1.775],
  [0.695, -1.715],
  [TOP, -1.65],
]
const radius = (y: number) => skin(FRONT, y, 1).z
const qAt = (z: number, y: number) => (Math.asin(z / radius(y)) * 2) / PI
function face(q: number, y: number, s: number, d = 0) {
  const a = (q * PI) / 2,
    sn = Math.sin(a),
    cs = Math.cos(a)
  const lip = smooth(0.253, LOWER, y) * smooth(0.334, 0.82, q) * smooth(1, 0.835, q)
  // The narrow crease turns up below the lamps, fading into the fender.
  const edge = 0.5 + 0.05 * smooth(0.331, 0.8, q)
  const cut =
    (smooth(edge - 0.036, edge, y) - smooth(edge, edge + 0.021, y)) *
    smooth(0.27, 0.392, q) *
    smooth(0.846, 0.633, q)
  const center = spline(SECTION, y)
  const rise = smooth(0.393, 0.641, y)
  const power = 1.37 + 0.35 * rise
  const shoulder = 0.057 * smooth(0.15, 0.487, q) * smooth(1, 0.734, q) * rise
  const base = mix(center, FRONT, (1 - cs) ** power)
  return V(base - shoulder + 0.01 * cut + d * cs, y + lip * 0.019, s * sn * (radius(y) - d))
}
export const bumper = (u: number, y: number, offset = 0) =>
  face(Math.abs(u), y, Math.sign(u) || 1, -offset)
const strip = (s: number, z: number, y: number, d = 0) => face(qAt(z, y), y, s, d)
function blendShoulder(panel: T.Mesh, nx: number, ny: number, s: number) {
  const p = panel.geometry.attributes.position
  const n = panel.geometry.attributes.normal
  const v = V(0, 0, 0)
  for (let row = 0; row <= ny; row++) {
    const end = row * (nx + 1) + nx
    const here = V(0, 0, 0).fromBufferAttribute(p, end)
    const a = V(0, 0, 0).fromBufferAttribute(p, row === 0 ? end : end - nx - 1)
    const b = V(0, 0, 0).fromBufferAttribute(p, row === ny ? end : end + nx + 1)
    const dx = 0.002
    const y = here.y + (topY(FRONT + dx) - topY(FRONT)) * smooth(0.475, 0.767, here.y)
    const next = skin(FRONT + dx, y, s)
    const tangent = b.sub(a).normalize()
    const ref = next.sub(here).cross(tangent).normalize()
    for (let k = 0; k <= 10; k++) {
      const i = end - k
      v.fromBufferAttribute(n, i)
      if (ref.dot(v) < 0) ref.negate()
      v.lerp(ref, 1 - smooth(0, 10, k)).normalize()
      n.setXYZ(i, v.x, v.y, v.z)
    }
  }
}
type Pair = [number, number]
type Edge = (t: number) => Pair
const mix2 = (a: Pair, b: Pair, t: number): Pair => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
// Pairs represent normalized lateral angle and height. Using the same
// coordinates for lenses and cutouts avoids a floating decal effect.
function splineEdge(points: Pair[], closed = false): Edge {
  const path = new T.CatmullRomCurve3(
    points.map(([x, y]) => V(x, y, 0)),
    closed,
    'catmullrom',
    0.396,
  )
  return (t) => {
    const v = path.getPoint(t)
    return [v.x, v.y]
  }
}
type Surface = (q: number, y: number, d?: number) => T.Vector3
function fair(
  body: T.Group,
  paint: T.Material,
  name: string,
  at: Surface,
  inner: Edge,
  outer: Edge,
  bulge: number,
) {
  const ring = patch(body, name, paint, 128, 15, (u, v) => {
    const [q, y] = mix2(inner(u), outer(u), v)
    return at(q, y, -bulge * v * (1 - v) ** 2)
  })
  // A ring can have a very narrow corner. Use the underlying skin's
  // derivatives to keep reflected highlights smooth at the outer edge.
  const normal = ring.geometry.attributes.normal
  for (let j = 9; j <= 15; j++)
    for (let i = 0; i <= 128; i++) {
      const [x, y] = mix2(inner(i / 128), outer(i / 128), j / 15)
      const a = at(x + 0.0002, y).sub(at(x - 0.0002, y))
      const b = at(x, y + 0.0002).sub(at(x, y - 0.0002))
      const n = a.cross(b).normalize()
      const k = j * 129 + i
      const current = V(0, 0, 0).fromBufferAttribute(normal, k)
      if (n.dot(current) < 0) n.negate()
      current.lerp(n, smooth(9, 15, j)).normalize()
      normal.setXYZ(k, current.x, current.y, current.z)
    }
}
function panel(
  body: T.Group,
  f: Finish,
  s: number,
  a: number,
  b: number,
  y: number,
  Y: number,
  w: number,
  h: number,
) {
  const mesh = patch(
    body,
    Y <= BELT ? NOSE : BOW,
    f.paint,
    w,
    h,
    (u, v) => face(mix(a, b, u), mix(y, Y, v), s),
    s < 0,
  )
  if (b === 1) blendShoulder(mesh, w, h, s)
}
const mid = 0.388
// Narrow returns behind dissimilar panel subdivisions hide sub-pixel cracks.
function returns(body: T.Group, f: Finish, s: number) {
  for (const [x, y0, y1] of [
    [0.294, BELT, 0.647],
    [0.388, LOWER, BELT],
    [0.792, LOWER, BELT],
    [0.962, BELT, TOP],
  ]) {
    patch(body, y1 <= BELT ? NOSE : BOW, f.paint, 2, 56, (u, v) =>
      face(x + 0.009 * (u - 0.5), mix(y0, y1, v), s, 0.006),
    )
  }
  patch(body, NOSE, f.paint, 108, 2, (u, v) => face(u, BELT + 0.011 * (v - 0.5), s, 0.006))
  patch(body, BOW, f.paint, 64, 2, (u, v) =>
    face(mix(0.438, 1, u), TOP + 0.011 * (v - 0.5), s, 0.006).add(V(0, -0.003, 0)),
  )
  patch(body, BOW, f.paint, 2, 60, (u, v) =>
    skin(FRONT + (u - 0.5) * 0.013, mix(0.148, 0.755, v), s, -0.006),
  )
}
function centerIntake(body: T.Group, f: Finish, s: number, shadow: T.Material) {
  const at: Surface = (q, y, d = 0) => face(q, y, s, d)
  const inner = splineEdge([
    [0, 0.419],
    [0.082, 0.417],
    [0.178, 0.415],
    [0.287, 0.414],
    [0.331, 0.411],
    [0.348, 0.396],
    [0.348, 0.365],
    [0.34, 0.312],
    [0.327, 0.262],
    [0.308, 0.224],
    [0.283, 0.209],
    [0.249, 0.205],
    [0.191, 0.203],
    [0.115, 0.201],
    [0, 0.2],
  ])
  const outer: Edge = (u) =>
    u < 0.375
      ? [(mid * u) / 0.375, BELT]
      : u < 0.625
        ? [mid, mix(BELT, LOWER, (u - 0.375) / 0.25)]
        : [(mid * (1 - u)) / 0.375, LOWER]
  fair(body, f.paint, NOSE, at, inner, outer, 0.011)
  const rim = (u: number, v: number) => {
    const [q, y] = inner(u)
    return at(q * (1 - 0.032 * v), mix(y, 0.306, 0.195 * v), 0.078 * v ** 1.71)
  }
  patch(body, NOSE, f.paint, 128, 12, rim)
  patch(body, 'Air guide', shadow, 128, 3, (u, v) => {
    const p = rim(u, 1)
    return p.lerp(V(-1.724, p.y, p.z), v)
  })
  patch(body, 'A/C condenser', shadow, 2, 2, (u, v) => V(-1.713, mix(0.174, 0.428, v), 0.436 * s * u))
  const vane = mat(0x17191d, 0.28, 0.365)
  const fin = mat(0x282b31, 0.37, 0.56)
  for (let i = 0; i < 15; i++) {
    const y = 0.22 + 0.012 * i
    patch(body, 'Radiator matrix', fin, 2, 3, (u, v) =>
      V(-1.745 - 0.003 * Math.sin(v * PI), y + 0.007 * v, s * 0.43 * u),
    )
  }
  for (const z of [0.174, 0.337]) {
    patch(body, 'Radiator upright', vane, 8, 1, (u, v) =>
      V(
        -1.832 - 0.006 * Math.cos(u * PI * 2),
        mix(0.201, 0.421, v),
        s * (z + 0.006 * Math.sin(u * PI * 2)),
      ),
    )
  }
  for (const h of [0.267, 0.334]) {
    patch(body, 'AP1 • centre grille bar', vane, 30, 12, (u, v) =>
      strip(s, 0.409 * u, h + 0.006 * Math.cos(PI * 2 * v), 0.084 + 0.016 * Math.sin(PI * 2 * v)),
    )
  }
  for (const i of [0, 1])
    oval(
      body,
      'Bumper plug',
      i === 0 ? f.dark : f.paint,
      strip(s, 0.108, 0.454, -i * 0.0023),
      0.004,
      0.0059,
      0.013,
      20,
    )
  if (s === -1) {
    sweep(
      body,
      'Tow hook cap seam',
      f.dark,
      0.00092,
      (t) =>
        strip(s, 0.39 + 0.023 * Math.cos(2 * PI * t), 0.45 + 0.02 * Math.sin(2 * PI * t), -0.0013),
      42,
    )
  }
}
function sideIntake(body: T.Group, f: Finish, s: number, shadow: T.Material) {
  const outer: Edge = (t) => {
    const end = 0.792,
      v = t * 4
    if (v < 1) return [mix(mid, end, v), BELT]
    if (v < 2) return [end, mix(BELT, LOWER, v - 1)]
    if (v < 3) return [mix(end, mid, v - 2), LOWER]
    return [mid, mix(LOWER, BELT, v - 3)]
  }
  const intake = splineEdge(
    [
      [0.417, 0.337],
      [0.466, 0.343],
      [0.549, 0.353],
      [0.616, 0.359],
      [0.646, 0.351],
      [0.646, 0.327],
      [0.637, 0.291],
      [0.625, 0.259],
      [0.609, 0.242],
      [0.567, 0.233],
      [0.511, 0.225],
      [0.468, 0.22],
      [0.451, 0.219],
      [0.444, 0.237],
      [0.432, 0.278],
      [0.42, 0.321],
    ],
    true,
  )
  const port = splineEdge(
    [
      [0.511, 0.334],
      [0.535, 0.336],
      [0.564, 0.341],
      [0.607, 0.343],
      [0.631, 0.343],
      [0.634, 0.329],
      [0.628, 0.307],
      [0.615, 0.278],
      [0.603, 0.26],
      [0.582, 0.255],
      [0.546, 0.249],
      [0.529, 0.248],
      [0.522, 0.249],
      [0.518, 0.268],
      [0.512, 0.294],
      [0.508, 0.322],
    ],
    true,
  )
  const at: Surface = (a, b, d = 0) => face(a, b, s, d)
  fair(body, f.paint, NOSE, at, intake, outer, 0.0085)
  const side = (u: number, v: number) => {
    const [a, b] = mix2(intake(u), port(u), v)
    return at(a, b, 0.057 * v ** 1.51)
  }
  patch(body, NOSE, f.paint, 96, 9, side)
  patch(body, 'Side air duct', shadow, 96, 4, (u, v) => {
    const [q, y] = mix2(port(u), [0.57, 0.298], v)
    return at(q, y, 0.057 + 0.002 * v)
  })
  const flap = mat(0x25262a, 0.21, 0.383)
  for (let i = 0; i < 3; i++) {
    patch(body, 'Side intake vane', flap, 24, 8, (u, v) => {
      const a = i / 3,
        b = mix(0.525 - 0.013 * a, 0.605 + 0.029 * a, u)
      return at(
        b,
        mix(0.26, 0.277, u) + a * 0.079 + 0.006 * Math.cos(v * 2 * PI),
        0.051 + 0.005 * Math.sin(v * 2 * PI),
      )
    })
  }
  panel(body, f, s, 0.792, 1, LOWER, BELT, 28, 28)
  patch(body, 'Valance floor', f.dark, 56, 2, (u, v) =>
    face(u, LOWER, s).lerp(V(FRONT, LOWER, s * u * radius(LOWER)), v),
  )
}
const lamp = splineEdge(
  [
    [0.386, 0.603],
    [0.467, 0.657],
    [0.574, 0.688],
    [0.698, 0.703],
    [0.779, 0.701],
    [0.812, 0.691],
    [0.828, 0.668],
    [0.799, 0.632],
    [0.686, 0.574],
    [0.634, 0.56],
    [0.521, 0.541],
    [0.412, 0.52],
    [0.36, 0.517],
    [0.345, 0.523],
    [0.347, 0.545],
    [0.362, 0.575],
  ],
  true,
)
const lampCenter: Pair = [0.545, 0.608]
function brow(body: T.Group, hood: T.Group, f: Finish, s: number) {
  const at: Surface = (q, y, d = 0) => face(q, y, s, d)
  const inner = 0.294,
    end = 0.962,
    q0 = qAt(0.532, TOP),
    q1 = qAt(0.498, TOP)
  const turn: Edge = (t) => [mix(inner, q1, t), 0.647 + 0.068 * t ** 1.73]
  const outside: Edge = (t) => {
    const v = t * 4
    if (v < 1) return [mix(q1, end, v), TOP]
    if (v < 2) return [end, mix(TOP, BELT, v - 1)]
    if (v < 3) return [mix(end, inner, v - 2), BELT]
    if (v < 3.625) return [inner, mix(BELT, 0.647, (v - 3) / 0.625)]
    return turn((v - 3.625) / 0.375)
  }
  const base = (u: number, v: number) => at(u * inner, mix(BELT, 0.644 + 0.003 * u * u, v))
  patch(body, BOW, f.paint, 40, 40, base, s < 0)
  panel(body, f, s, end, 1, BELT, TOP, 16, 34)
  fair(body, f.paint, BOW, at, lamp, outside, 0.011)
  const crown = (u: number, v: number) => {
    const [q, y] = turn(v)
    return at(u * q, y - 0.003 * (1 - u * u) * (1 - v))
  }
  const flat = (u: number, v: number) => strip(s, u * 0.532, TOP).lerp(frontEdge(u * s), v)
  const split = (v: number) => mix(0.498 / 0.532, 1, v)
  const edgeShape = (u: number, v: number) => {
    if (v < 0.625) return crown(u, v / 0.625)
    const t = (v - 0.625) / 0.375
    const a = flat(u * split(t), t)
    const b = flat(u * split(1), 1)
    const c = flat(u * split(0), 0)
    a.y += (b.y - c.y - 0.198 * (b.x - c.x)) * t * (1 - t)
    return a
  }
  // Keep the crown smooth across the structural join to the main hood.
  const leading = (u: number, v: number) => {
    const p = edgeShape(u, v)
    if (u >= 1 || v >= 1 || v <= 0) return p
    const a = crown(u, 0),
      b = frontEdge(s * u)
    const dx = b.x - a.x,
      dy = b.y - a.y
    const t = (p.x - a.x) / dx
    const y =
      mix(a.y, b.y, t) + t * (1 - t) * mix(0.536 * dx - dy, dy - (0.194 - 0.022 * u * u) * dx, t)
    p.y = mix(y, p.y, smooth(0.72, 1, u))
    return p
  }
  patch(hood, BOW, f.paint, 42, 32, leading, s < 0)
  patch(hood, BOW, f.paint, 50, 2, (u, v) => leading(u, 0.981 + 0.03 * v).add(V(0, -0.003, 0)))
  patch(hood, 'Bonnet liner', f.dark, 42, 32, (u, v) => leading(u, v).add(V(0, -0.023, 0)))
  for (const fn of [(t: number) => leading(1, t), (t: number) => leading(t, 0)]) {
    sweep(hood, 'Bonnet joint', f.seal, 0.0019, fn, 52)
    patch(hood, 'Rolled hem', f.paint, 52, 3, (u, v) => fn(u).add(V(0, -0.024 * v, 0)))
    patch(body, 'Hood seal', f.seal, 52, 3, (u, v) => fn(u).add(V(0.001, -0.093 * v, 0)))
  }
  // Upper radiator crossmember masks the space under the bonnet extension.
  patch(body, 'Front crossmember', f.dark, 36, 24, (u, v) => leading(u, v).add(V(0, -0.061, 0)))
  sweep(body, 'Bonnet weatherstrip', f.seal, 0.005, (t) => leading(t, 0.106).add(V(0, -0.061, 0)), 48)
  for (let i = 0; i < 3; i++)
    oval(
      body,
      'Crossmember bolt',
      f.chrome,
      leading(0.29 + i * 0.284, 0.69).add(V(0, -0.06, 0)),
      0.009,
      0.004,
      0.009,
      12,
    )
  patch(body, BOW, f.paint, 5, 12, (u, v) => leading(mix(1, 1 / split(v), u), 0.625 + 0.375 * v))
  const ridge = (u: number, v: number) => {
    const a = at(mix(q0, 1, u), TOP)
    const b =
      u <= 0.455
        ? frontRidge(s, u / 0.455)
        : skin(FRONT, mix(0.767, TOP, ((u - 0.455) / 0.545) ** 1.77), s)
    return a.lerp(b, v).add(V(0, 0.008 * Math.sin(PI * v) * Math.sin(PI * u), 0))
  }
  patch(body, BOW, f.paint, 72, 16, ridge, s < 0)
  sweep(
    body,
    'Bumper joint',
    f.dark,
    0.00125,
    (t) => at(mix(0.706, 1, t), 0.586 + 0.021 * t ** 1.66, -0.00055),
    35,
  )
}
function indicator() {
  const m = mat(0xffaf46, 0.19, 0.19)
  m.name = 'AP1 • amber reflector'
  m.map = tex(768, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512)
    const grad = [
      '#5a1004',
      '#ed4409',
      '#ffac42',
      '#ff8629',
      '#ff6613',
      '#a71b04',
      '#f45410',
      '#651508',
    ]
    grad.forEach((col, i) => g.addColorStop(i / 7, col))
    c.fillStyle = g
    c.fillRect(0, 0, 768, 512)
    for (let i = 0; i < 768; i += 21) {
      const rib = c.createLinearGradient(i, 0, i + 21, 0)
      rib.addColorStop(0, '#3c100779')
      rib.addColorStop(0.19, '#ffffff70')
      rib.addColorStop(0.56, '#ffffff00')
      rib.addColorStop(0.94, '#e1510110')
      c.fillStyle = rib
      c.fillRect(i, 0, 21, 512)
    }
    for (let i = 0; i < 512; i += 29) {
      c.fillStyle = '#9a341568'
      c.fillRect(0, i, 768, 2)
      c.fillStyle = '#ffe4b666'
      c.fillRect(0, i + 2, 768, 2)
    }
    for (let i = 0; i < 768; i += 184) {
      c.fillStyle = '#fff5b878'
      c.fillRect(i, 0, 11, 512)
      c.fillStyle = '#66110874'
      c.fillRect(i + 11, 0, 7, 512)
    }
  })
  m.emissive.setHex(0xff7009)
  m.emissiveMap = m.map
  return m
}
function reflector() {
  const m = mat(0xbabec8, 0.58, 0.156)
  m.name = 'AP1 • halogen reflector'
  m.map = tex(1024, 384, (c) => {
    for (let i = 0; i < 32; i++) {
      const g = c.createLinearGradient(i * 32, 0, i * 32 + 32, 0)
      const k = i % 4
      const palette = [
        ['#8c99ac', '#ffffff', '#d7d7d7', '#3c4753'],
        ['#262e39', '#8792a7', '#7586a4', '#fafaff'],
        ['#fbfaff', '#606e82', '#fcfcff', '#586679'],
        ['#79849d', '#e9efff', '#929fb9', '#28313c'],
      ]
      palette[k].forEach((color, j) => g.addColorStop(j / 3, color))
      c.fillStyle = g
      c.fillRect(i * 32, 0, 32, 384)
    }
    for (let v = 13; v < 384; v += 89) {
      c.fillStyle = '#c0d3f877'
      c.fillRect(0, v, 1024, 8)
      c.fillStyle = '#15233b77'
      c.fillRect(0, v + 8, 1024, 6)
    }
  })
  m.emissiveMap = m.map
  return m
}
function createOptics() {
  const xenon = mat(0x394967, 0.41, 0.087)
  xenon.name = 'AP1 • xenon projector'
  const parking = mat(0xfaeee0, 0.4, 0.16),
    high = reflector(),
    amber = indicator()
  const glass = mat(0x89c0e3, 0.21, 0.102)
  glass.name = 'AP1 • clear polycarbonate'
  glass.transparent = true
  glass.opacity = 0.111
  glass.depthWrite = false
  const black = mat(0x12151f, 0.19, 0.464)
  const frame = mat(0x54555d, 0.57, 0.185)
  const mirror = mat(0xcdd1d5, 0.77, 0.169)
  const glow = haloTexture()
  return { xenon, parking, high, amber, glass, black, frame, mirror, glow }
}
type Optics = ReturnType<typeof createOptics>
function headlamp(body: T.Group, car: T.Group, s: number, f: Finish, opt: Optics) {
  const at: Surface = (q, y, d = 0) => face(q, y, s, d)
  const edge = (u: number, t = 0) => mix2(lamp(u), lampCenter, t)
  const boundary = (u: number, t = 0, d = 0) => {
    const [q, y] = edge(u, t)
    return at(q, y, d)
  }
  sweep(body, 'Headlamp seal', f.seal, 0.0044, (t) => boundary(t, 0, -0.0011), 128)
  sweep(body, 'Optical border', opt.frame, 0.002, (t) => boundary(t, 0.037, -0.002), 120)
  patch(body, 'Polycarbonate lens', opt.glass, 128, 18, (u, v) =>
    boundary(u, v, -0.008 * Math.sin((PI * v) / 2) - 0.0011),
  )
  patch(body, 'Light recess', opt.black, 112, 8, (u, v) => {
    const p = boundary(u, 0.038 * v)
    p.x += 0.122 * v
    return p
  })
  patch(body, 'Headlight back', opt.black, 112, 3, (u, v) => boundary(u, v).add(V(0.121, 0, 0)))
  const turn = (u: number, v: number) => {
    const a = lamp(0.557 - 0.27 * v)
    const b: Pair = [0.649 + 0.039 * v, 0.565 + 0.127 * v]
    const [q, y] = mix2(b, a, u * 0.939)
    return at(q, y, 0.0054)
  }
  patch(body, 'Turn signal', opt.amber, 52, 25, turn, s < 0)
  sweep(body, 'Turn signal rim', opt.mirror, 0.00145, (t) => turn(0, t), 18)
  // The high beam uses a bright faceted bowl. The lower, outboard HID
  // projector keeps a separate convex glass and double chrome surround.
  const emitters: T.Sprite[] = []
  for (const beam of [0, 1]) {
    const z0 = beam ? 0.529 : 0.629
    const y0 = beam ? 0.586 : 0.599
    const r = beam ? 0.0475 : 0.0445
    const center = strip(s, z0, y0)
    const p = (a: number, t: number, d: number) => {
      const z = z0 + r * t * Math.cos(a)
      const y = y0 + r * t * Math.sin(a) * (beam ? 0.883 : 1)
      const p = strip(s, z, y)
      p.x += Math.max(0.003, 0.031 + d - 0.54 * (p.x - center.x))
      return p
    }
    const ring = (v: number, y: number, t: number, m: T.Material) =>
      sweep(body, 'Optical ring', m, t, (u) => p(u * PI * 2, v, y), 54)
    const dish = (
      name: string,
      m: T.Material,
      ra: number,
      rb: number,
      fn: (v: number) => number,
      n = 8,
    ) => {
      return patch(body, name, m, 64, n, (u, v) => p(u * PI * 2, mix(ra, rb, v), fn(v)), s < 0)
    }
    ring(1.016, -0.002, 0.0028, opt.mirror)
    ring(1.04, 0.001, 0.0025, opt.frame)
    dish('Lamp holder', opt.black, 1.143, 1.071, (v) => mix(0.078, 0.001, v))
    if (beam) {
      dish('High beam', opt.high, 0, 1, (v) => 0.041 * (1 - v * v), 12)
      ring(0.93, 0.006, 0.0012, opt.mirror)
      oval(body, 'Bulb cap', opt.mirror, p(0, 0, 0.018), 0.009, 0.011, 0.011, 22)
      oval(body, 'Capsule', opt.parking, p(0, 0, 0.009), 0.006, 0.005, 0.005, 14)
    } else {
      dish('Projector bezel', opt.mirror, 0.735, 1, (t) => 0.011 * (1 - t) - 0.003 * Math.sin(PI * t))
      ring(0.765, 0.007, 0.0045, f.seal)
      ring(0.696, 0.008, 0.0019, opt.mirror)
      dish('Xenon hemisphere', opt.xenon, 0, 0.692, (t) => 0.011 - 0.02 * Math.sqrt(1 - t * t), 16)
      const sparkle = p(2.24, 0.351, -0.008)
      oval(body, 'Glass glint', opt.mirror, sparkle, 0.001, 0.0016, 0.0027, 16)
      sweep(
        body,
        'Lens highlight',
        opt.mirror,
        0.00095,
        (t) => p(1.11 + t * 0.89, 0.589, -0.00027),
        14,
      )
    }
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: opt.glow,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: T.AdditiveBlending,
      }),
    )
    glow.position.copy(strip(s, z0, y0).add(V(-0.009, 0, 0)))
    glow.scale.setScalar(beam ? 0.443 : 0.342)
    car.add(glow)
    emitters.push(glow)
  }
  return emitters
}
function badge(body: T.Group, f: Finish) {
  const at = (u: number, v: number, d: number) => {
    const x = u * 2 - 1,
      y = 0.577 + 0.046 * v
    return strip(x > 0 ? 1 : -1, Math.abs(x) * (0.037 + 0.004 * v), y, -d)
  }
  const outline = (w: number, t: number, y: number, d: number) => {
    const a = t * 2 * PI
    const wave = (v: number) => Math.sign(v) * Math.abs(v) ** 0.372
    return at(0.5 + 0.5 * w * wave(Math.cos(a)), 0.5 + 0.5 * y * wave(Math.sin(a)), d)
  }
  patch(body, 'Badge recess', f.seal, 64, 6, (u, v) => outline(v, u, v, 0.0029))
  const chrome = mat(0xecebed, 0.677, 0.173)
  sweep(body, 'Honda frame', chrome, 0.00245, (t) => outline(0.96, t, 0.94, 0.0047), 85)
  for (const s of [-1, 1]) {
    patch(body, 'Honda upright', chrome, 5, 17, (u, v) => {
      const x = 0.223 + 0.086 * v + 0.045 * v * v
      return at(0.5 + s * (x + (0.144 - 0.064 * v) * u - 0.045), v, 0.00555)
    })
  }
  patch(body, 'Honda bridge', chrome, 14, 4, (u, v) =>
    at(0.244 + 0.512 * u, 0.298 + 0.075 * Math.sin(PI * u) + v * 0.163, 0.00555),
  )
}
export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const opt = createOptics()
  const dark = new T.MeshBasicMaterial({ color: 0x0b0d11, side: T.DoubleSide })
  const sparks = [-1, 1].map((s) => {
    returns(body, f, s)
    centerIntake(body, f, s, dark)
    sideIntake(body, f, s, dark)
    brow(body, (car.getObjectByName('Bonnet panel') ?? body) as T.Group, f, s)
    return headlamp(body, car, s, f, opt)
  })
  badge(body, f)
  function frontLights(low: boolean, high: boolean, parking: boolean) {
    opt.xenon.emissiveIntensity = high || low ? 3.46 : 0.045
    opt.high.emissiveIntensity = high ? 5.5 : 0.093
    opt.parking.emissive.set(0xffe4b7)
    opt.parking.emissiveIntensity = parking || high || low ? 1.97 : 0.071
    opt.amber.emissiveIntensity = parking || low || high ? 0.56 : 0.145
    for (const [x, h] of sparks) {
      x.visible = low || high
      h.visible = high
      x.material.opacity = 0.53
      h.material.opacity = 0.74
    }
  }
  function setRace(on: boolean) {
    opt.xenon.emissive.set(0xd3e9ff)
    opt.high.color.set(on ? 0xffc85b : 0xd3dbef)
    opt.high.emissive.set(on ? 0xffbe38 : 0xffe0b9)
    for (const [x, h] of sparks) {
      x.material.color.set(0xc4edff)
      h.material.color.set(on ? 0xffdc67 : 0xffedbc)
    }
  }
  setRace(false)
  frontLights(false, false, false)
  return { frontLights, setRace }
}
