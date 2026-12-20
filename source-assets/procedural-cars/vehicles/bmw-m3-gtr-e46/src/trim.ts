import * as T from 'three'
import {
  add,
  mat,
  mix,
  oval,
  patch,
  PI,
  sweep,
  spline,
  tex,
  trace,
  V,
  type Finish,
} from './geometry'
import { skin } from './body'

function mount(parent: T.Group, name: string, base: T.Vector3) {
  const group = new T.Group()
  group.name = name
  group.position.copy(base)
  parent.add(group)
  return group
}

function power(n: number, p: number) {
  return Math.sign(n) * Math.abs(n) ** p
}

function flush(parent: T.Group, name: string, s: number, base: T.Vector3) {
  const g = mount(parent, name, base)
  const { x, y } = base
  const dx = (skin(x + 0.002, y) - skin(x - 0.002, y)) / 0.004
  const dy = (skin(x, y + 0.002) - skin(x, y - 0.002)) / 0.004
  g.quaternion.setFromUnitVectors(V(0, 0, s), V(-dx, -dy, s).normalize())
  return g
}

function plate(
  g: T.Group,
  name: string,
  m: T.Material,
  points: number[][],
  s: number,
  z: number,
  depth: number,
  bevel: number,
) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  const geom = new T.ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  })
  geom.translate(0, 0, -depth / 2)
  return add(g, name, geom, m, 0, 0, s * z)
}

export function addMirror(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Folding door mirror', base)
  g.scale.set(0.91, 0.84, 1.04)
  // A low triangular sail and a painted, outboard cantilever.
  const foot = [
    [-0.095, -0.015],
    [-0.081, 0.002],
    [0.035, 0.031],
    [0.044, 0.025],
    [0.054, -0.018],
    [-0.044, -0.023],
  ]
  plate(g, 'Mounting seal', f.seal, foot, s, 0, 0.04, 0.006)
  patch(
    g,
    'Painted foot',
    f.paint,
    36,
    12,
    (u, t) => {
      const a = u * 2 * PI
      return V(
        -0.026 + 0.048 * t + (0.079 - 0.027 * t) * power(Math.cos(a), 0.76),
        -0.007 + 0.007 * t + (0.023 - 0.006 * t) * power(Math.sin(a), 0.78) + 0.009 * Math.cos(a),
        s * (0.012 + 0.07 * t),
      )
    },
    s < 0,
  )
  oval(g, 'Folding joint', f.seal, V(0.017, 0.002, s * 0.073), 0.048, 0.017, 0.019, 22)
  // Each station stores the height, lateral centre, two radii and corner exponent.
  const stations = [
    [-0.056, 0.013, 0.069, 0.001, 0.002, 0.94],
    [-0.049, 0.015, 0.078, 0.017, 0.048, 0.87],
    [-0.034, 0.021, 0.094, 0.032, 0.072, 0.77],
    [-0.012, 0.033, 0.107, 0.047, 0.089, 0.73],
    [0.015, 0.045, 0.114, 0.059, 0.095, 0.676],
    [0.046, 0.051, 0.119, 0.065, 0.096, 0.63],
    [0.074, 0.053, 0.122, 0.067, 0.095, 0.714],
    [0.092, 0.053, 0.122, 0.065, 0.094, 0.71],
    [0.099, 0.053, 0.122, 0.063, 0.092, 0.71],
  ]
  const point = (x: number, v: number, r = 1) => {
    const exponent = spline(stations, x, 5)
    const w = power(Math.cos(2 * PI * v), exponent) * r
    const h = power(Math.sin(2 * PI * v), exponent) * r
    const yaw = (x + 0.056) / 0.155
    return V(
      x + yaw * (0.016 * w + 0.003 * h),
      spline(stations, x) + spline(stations, x, 3) * h + 0.005 * w,
      s * (spline(stations, x, 2) + spline(stations, x, 4) * w + 0.004 * h),
    )
  }
  const shell = (u: number, v: number) => point(mix(-0.056, 0.099, u), v)
  const lip = (u: number, v: number) => {
    const p = point(0.099, v, 1 - 0.066 * u)
    p.x += 0.004 * Math.sin(u * PI * 0.7)
    return p
  }
  patch(g, 'Mirror housing', f.paint, 28, 48, shell, s < 0)
  patch(g, 'Rolled mirror edge', f.paint, 5, 48, lip, s < 0)
  patch(
    g,
    'Window seal',
    f.seal,
    4,
    48,
    (u, v) => {
      const p = point(0.099, v, 0.934 - 0.071 * u)
      p.x += 0.004 * Math.sin(PI * 0.7) - 0.005 * u
      return p
    },
    s < 0,
  )
  const lens = (u: number, v: number) => {
    const r = 0.863 - 0.862 * u
    const p = point(0.099, v, r)
    p.x += 0.004 * Math.sin(PI * 0.7) - 0.005 + 0.003 * (1 - (r / 0.863) ** 2)
    return p
  }
  patch(g, 'Recessed mirror glass', f.chrome, 10, 48, lens, s < 0)
  // Close both small pole rings without creating zero-area triangles.
  for (const front of [true, false]) {
    const vertices: T.Vector3[] = [],
      indices: number[] = []
    for (let i = 0; i < 48; i++) {
      vertices.push(front ? shell(0, i / 48) : lens(1, i / 48))
      if (i < 2) continue
      if ((front && s > 0) || (!front && s < 0)) indices.push(0, i - 1, i)
      else indices.push(0, i, i - 1)
    }
    const geo = new T.BufferGeometry().setFromPoints(vertices)
    geo.setIndex(indices)
    geo.computeVertexNormals()
    add(g, front ? 'Mirror nose' : 'Glass centre', geo, front ? f.paint : f.chrome)
  }
  const seam: T.Vector3[] = []
  for (let i = 0; i <= 60; i++) {
    const u = Math.abs(i - 30) / 30
    const v = i < 30 ? 0.5 + 0.056 * u : 1 - 0.056 * u
    seam.push(shell(u, v))
  }
  trace(g, 'Lower cover joint', f.dark, 0.00085, seam, 5, false, 68)
}

export function addHandle(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = flush(parent, 'Recessed door release', s, base)
  g.scale.set(0.78, 0.81, 0.94)
  // Follow the door curvature all the way to the lower lip of the finger cup.
  function pocket(u: number, v: number) {
    const w = 2 * u - 1
    const x = base.x + 0.064 * w
    const y = base.y + mix(-0.057 + 0.038 * w ** 4, -0.009, v)
    const d = 0.0012 + 0.0022 * Math.sin(PI * v) ** 2
    return V(x, y, s * (skin(x, y) + d))
  }
  patch(parent, 'Cup shade', f.dark, 42, 8, (u, v) => pocket(u, mix(0.51, 1, v)), s < 0)
  patch(
    parent,
    'Pressed finger cup',
    f.paint,
    42,
    10,
    (u, v) => {
      const p = pocket(u, 0.51 * v)
      p.z += s * 0.004 * Math.sin(PI * v)
      return p
    },
    s < 0,
  )
  const bar = [
    [-0.122, -0.011],
    [-0.122, 0.004],
    [-0.109, 0.01],
    [-0.065, 0.016],
    [0.011, 0.02],
    [0.108, 0.021],
    [0.119, 0.016],
    [0.122, 0.006],
    [0.122, -0.007],
    [0.116, -0.014],
    [0.103, -0.016],
    [-0.093, -0.018],
    [-0.116, -0.016],
  ]
  plate(g, 'Handle gasket', f.seal, bar, s, 0.003, 0.009, 0.0055)
  plate(g, 'Handle plinth', f.paint, bar, s, 0.01, 0.012, 0.0038)
  const lever = [
    [-0.061, -0.014],
    [-0.061, 0.011],
    [-0.038, 0.015],
    [0.053, 0.016],
    [0.057, 0.013],
    [0.057, -0.014],
  ]
  plate(g, 'Release seam', f.dark, lever, s, 0.019, 0.002, 0.0025)
  plate(g, 'Pull lever', f.paint, lever, s, 0.023, 0.005, 0.0015)
  for (const [r, z, m] of [
    [0.013, 0.019, f.seal],
    [0.011, 0.021, f.chrome],
  ] as const) {
    add(
      g,
      'Lock barrel',
      new T.CylinderGeometry(r, r, 0.003, 24),
      m,
      0.101,
      0.003,
      z * s,
    ).rotation.x = PI / 2
  }
  add(g, 'Key slot', new T.BoxGeometry(0.0023, 0.011, 0.0013), f.dark, 0.101, 0.003, 0.023 * s)
}

export function addFuelDoor(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const outline = Array.from({ length: 100 }, (_, i) => {
    const t = (PI * 2 * i) / 100
    const x = base.x + 0.089 * power(Math.cos(t), 0.31)
    const y = base.y + 0.072 * power(Math.sin(t), 0.31)
    return V(x, y, s * (skin(x, y) + 0.0006))
  })
  trace(parent, 'Fuel door seam', f.dark, 0.00175, outline, 7, true, 140)
}
const polished = mat(0xa7b0bf, 0.867, 0.189)
polished.name = 'Polished aluminium'
const alloy = mat(0x8e7465, 0.81, 0.314)
alloy.name = 'Thermal shield'
const sideBadge = mat(0xffffff, 0.26, 0.29)
sideBadge.name = 'M3 wing badge'
sideBadge.map = tex(256, 90, (c) => {
  c.fillStyle = '#11141b'
  c.fillRect(0, 0, 256, 90)
  c.transform(1, 0, -0.38, 1, 39, 0)
  ;['#5bc0fb', '#3553a5', '#fa112c'].forEach((a, i) => {
    c.fillStyle = a
    c.fillRect(i * 21, 9, 20, 72)
  })
  c.fillStyle = '#fff'
  c.font = '1000 95px Arial'
  c.fillText('M3', 66, 78)
})
export function addGills(parent: T.Group, f: Finish, s: number) {
  const point = (u: number, v: number, d: number) => {
    const x = -0.942 + 0.212 * u + 0.019 * (1 - v)
    const y = 0.604 + 0.07 * v + 0.003 * u
    return V(x, y, s * (skin(x, y) + d))
  }
  patch(parent, 'Fender vent', f.seal, 34, 12, (u, v) => point(u, v, 0.002), s < 0)
  for (const i of [0, 1]) {
    sweep(parent, 'Vent surround', polished, 0.0034, (t) => point(t, i, 0.004))
    sweep(parent, 'Vent surround', polished, 0.0034, (t) => point(i, t, 0.004))
  }
  for (const j of [0.19, 0.392, 0.599, 0.8]) {
    patch(
      parent,
      'Fender vent blade',
      polished,
      28,
      5,
      (u, v) => point(u, j + 0.083 * v, 0.004 + 0.006 * Math.sin(PI * v)),
      s < 0,
    )
  }
  patch(
    parent,
    'Sidemarker',
    sideBadge,
    16,
    5,
    (u, v) => point(0.5 + 0.29 * s * (u - 0.5), 0.376 + 0.315 * v, 0.012),
    s < 0,
  )
  sweep(parent, 'Repeater lens', polished, 0.005, (t) =>
    V(-0.893 + 0.089 * t, 0.446, s * (skin(-0.893 + 0.089 * t, 0.446) + 0.012)),
  )
}
export function addPipes(parent: T.Group, f: Finish, s: number) {
  const point = (x: number, y: number, d = 0) => V(x, y, s * (skin(x, y) + d))
  const at = (u: number, v: number, d = 0) =>
    point(mix(0.156, 0.764, u), mix(0.104, 0.227, v), d + 0.003)
  patch(parent, 'Inconel shield', alloy, 40, 14, (u, v) => at(u, v), s < 0)
  for (const v of [0.09, 0.885]) {
    for (let i = 0; i < 9; i++)
      oval(parent, 'Rivet', polished, at(0.016 + i * 0.121, v, 0.002), 0.005, 0.005, 0.004, 10)
  }
  for (const x of [0.359, 0.515]) {
    const cy = 0.161
    const ring = (a: number, r: number, z: number) => {
      const y = cy + 0.048 * r * Math.sin(PI * 2 * a)
      const xx = x + 0.074 * r * Math.cos(PI * 2 * a) + 0.043 * z
      return point(xx, y, 0.011 + 0.037 * z)
    }
    patch(parent, 'Side exhaust', alloy, 46, 5, (u, v) => ring(u, 1.02, v))
    patch(parent, 'Exhaust bore', f.seal, 46, 6, (u, v) => ring(u, 0.935 * v, 0.5 * v))
    patch(parent, 'Exhaust tip', f.dark, 46, 3, (u, v) => ring(u, 0.935, 0.5 + 0.5 * v))
    sweep(parent, 'Burnished lip', polished, 0.0049, (u) => ring(u, 1, 1), 44)
  }
}
