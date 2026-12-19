import * as T from 'three'
import { add, mat, mix, oval, patch, PI, trace, V, type Finish } from './geometry'
import { skin } from './body'

function mount(parent: T.Group, name: string, base: T.Vector3) {
  const group = new T.Group()
  group.name = name
  group.position.copy(base)
  parent.add(group)
  return group
}

const power = (t: number, p: number) => Math.sign(t) * Math.abs(t) ** p

// A single pole and welded concentric rings keep convex parts smooth across
// the entire perimeter, with no doubled vertices along the meridian.
function dish(
  parent: T.Group,
  name: string,
  m: T.Material,
  rings: number,
  points: number,
  position: (r: number, a: number) => T.Vector3,
  reverse: boolean,
) {
  const vertices = [position(0, 0)],
    index: number[] = []
  const triangle = (a: number, b: number, c: number) => {
    if (reverse) index.push(a, c, b)
    else index.push(a, b, c)
  }
  for (let i = 0; i < rings; i++) {
    const start = vertices.length
    for (let j = 0; j < points; j++) {
      vertices.push(position((i + 1) / rings, (2 * PI * j) / points))
      const a = start + j,
        b = start + ((j + 1) % points)
      if (!i) triangle(0, a, b)
      else {
        triangle(a - points, a, b)
        triangle(a - points, b, b - points)
      }
    }
  }
  const g = new T.BufferGeometry().setFromPoints(vertices)
  g.setIndex(index)
  g.computeVertexNormals()
  return add(parent, name, g, m)
}

export function addMirror(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Supra door mirror', base)
  // The foot starts below the shoulder crease and sweeps up into the housing.
  const stalk = (t: number, h: number) => {
    const a = 2 * PI * t
    const flare = (1 - h) ** 3
    return V(
      0.036 * h + (0.037 + 0.024 * flare + 0.013 * h * h) * Math.cos(a),
      -0.023 + 0.124 * h - 0.009 * Math.sin(a) * (1 - h),
      s * (0.045 * h + (0.024 + 0.013 * flare + 0.015 * h * h) * Math.sin(a)),
    )
  }
  patch(g, 'Mirror base', f.paint, 32, 6, (t, v) => stalk(t, 0.407 * v), s > 0)
  patch(g, 'Fold bearing', f.seal, 32, 3, (t, v) => stalk(t, 0.407 + 0.022 * v), s > 0)
  patch(g, 'Swept arm', f.paint, 32, 10, (t, v) => stalk(t, mix(0.429, 1, v)), s > 0)
  oval(g, 'Pedestal gasket', f.seal, V(0, -0.008, 0), 0.056, 0.007, 0.031, 20).rotation.x = -s * 0.28
  const profile = (a: number, r: number) => {
    const w = r * power(Math.cos(a), 0.666),
      h = r * power(Math.sin(a), 0.636)
    return V(
      0.128 + 0.014 * w + 0.007 * h,
      0.097 + 0.056 * h + 0.003 * w - 0.012 * w * w * Math.max(0, -w),
      s * (0.105 + 0.097 * w + 0.005 * h),
    )
  }
  dish(
    g,
    'Mirror shell',
    f.paint,
    20,
    52,
    (r, a) => {
      const radius = Math.sin(r * PI * 0.5)
      const depth = Math.cos(r * PI * 0.5)
      const p = profile(a, radius)
      p.x -= 0.156 * depth
      p.y -= 0.045 * depth ** 2
      p.z -= s * 0.068 * depth ** 2
      return p
    },
    s < 0,
  )
  patch(
    g,
    'Painted mirror bead',
    f.paint,
    7,
    52,
    (u, v) => {
      const a = (u * PI) / 2
      const p = profile(v * 2 * PI, 1 - 0.087 * (1 - Math.cos(a)))
      p.x += 0.008 * Math.sin(a)
      return p
    },
    s < 0,
  )
  patch(
    g,
    'Mirror gasket',
    f.seal,
    4,
    52,
    (u, v) => {
      const p = profile(v * 2 * PI, mix(0.913, 0.854, u))
      p.x += 0.008 - 0.003 * u
      return p
    },
    s < 0,
  )
  dish(
    g,
    'Convex glass',
    f.chrome,
    10,
    52,
    (r, a) => {
      const p = profile(a, 0.854 * r)
      p.x += 0.005 + 0.003 * (1 - r * r)
      return p
    },
    s > 0,
  )
}

function surfacePoint(x: number, y: number, s: number, offset: number) {
  return V(x, y, s * (skin(x, y) + offset))
}

export function addHandle(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  // Softly pointed ends blend into a thin recess under the lever.
  function pad(r: number, a: number) {
    const w = r * power(Math.cos(a), 0.89),
      h = r * power(Math.sin(a), 0.9)
    return { x: base.x + 0.125 * w, y: base.y + 0.026 * h + 0.0015 * w }
  }
  dish(
    parent,
    'Handle seal',
    f.seal,
    6,
    52,
    (r, a) => {
      const { x, y } = pad(r, a)
      return surfacePoint(x, y, s, 0.0032 - 0.0027 * r ** 9)
    },
    s < 0,
  )
  dish(
    parent,
    'Painted handle bezel',
    f.paint,
    12,
    52,
    (r, a) => {
      const { x, y } = pad(0.95 * r, a)
      return surfacePoint(x, y, s, 0.004 + 0.01 * (1 - r ** 3))
    },
    s < 0,
  )
  dish(
    parent,
    'Finger recess',
    f.dark,
    8,
    48,
    (r, a) => {
      const w = r * power(Math.cos(a), 0.76),
        h = r * power(Math.sin(a), 0.81)
      const x = base.x - 0.016 + 0.072 * w,
        y = base.y - 0.007 + 0.011 * h
      return surfacePoint(x, y, s, 0.015 - 0.006 * (w * w + Math.max(0, -h) ** 2))
    },
    s < 0,
  )
  // The grip curves outward slightly, leaving a reveal beneath the pull.
  patch(
    parent,
    'Door pull',
    f.paint,
    46,
    24,
    (u, v) => {
      const w = 2 * u - 1,
        a = v * 2 * PI,
        weight = 1 - w * w
      const x = base.x - 0.016 + 0.084 * w
      const y = base.y + 0.001 + 0.006 * weight + (0.008 + 0.002 * weight) * power(Math.cos(a), 0.72)
      return surfacePoint(x, y, s, 0.01 + 0.015 * weight + (0.006 + 0.003 * weight) * Math.sin(a))
    },
    s > 0,
  )
  const x = base.x + 0.087,
    y = base.y + 0.001
  const key = mount(parent, 'Door lock', surfacePoint(x, y, s, 0.011))
  if (s < 0) key.rotation.y = PI
  for (const [r, z, m] of [
    [0.012, 0.001, f.seal],
    [0.01, 0.003, f.chrome],
  ] as const) {
    add(key, 'Lock barrel', new T.CylinderGeometry(r, r, 0.004, 24), m, 0, 0, z).rotation.x = PI / 2
  }
  add(key, 'Lock slot', new T.BoxGeometry(0.0022, 0.01, 0.001), f.dark, 0, 0, 0.0052)
}

const amber = mat(0xf36d04, 0.29, 0.215)
amber.name = 'Amber side indicator'
amber.emissive.setHex(0x963804)
const prism = mat(0xf9951a, 0.17, 0.215)
prism.name = 'Prismatic reflector ribs'
prism.emissive.setHex(0xa2530c)

export function addRepeater(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const point = (w: number, h: number, d: number) =>
    surfacePoint(base.x + 0.034 * w, base.y + 0.023 * h, s, d)
  dish(
    parent,
    'Repeater bezel',
    f.seal,
    7,
    40,
    (r, a) => {
      return point(r * power(Math.cos(a), 0.655), r * power(Math.sin(a), 0.728), 0.006 - 0.005 * r ** 7)
    },
    s < 0,
  )
  dish(
    parent,
    'Fender signal',
    amber,
    11,
    40,
    (r, a) => {
      return point(
        0.964 * r * power(Math.cos(a), 0.655),
        0.921 * r * power(Math.sin(a), 0.728),
        0.006 + 0.006 * (1 - r ** 5),
      )
    },
    s < 0,
  )
  for (let i = -12; i <= 12; i++) {
    const w = i * 0.059
    patch(
      parent,
      'Prism',
      prism,
      1,
      6,
      (u, v) => {
        const x = w + 0.019 * (u - 0.5)
        const y = (1 - w * w) * 0.65 * (2 * v - 1)
        return point(x, y, 0.0123 - 0.006 * (x * x + y * y) ** 2.5)
      },
      s < 0,
    )
  }
}

export function addAntenna(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Retracted aerial', base)
  g.rotation.z = -0.14
  g.rotation.x = s * 0.24
  oval(g, 'Rubber seal', f.seal, V(0, 0, 0), 0.022, 0.011, 0.022, 24)
  add(g, 'Aerial boss', new T.CylinderGeometry(0.012, 0.018, 0.018, 24), f.dark, 0, 0.011, 0)
  add(g, 'Retaining nut', new T.CylinderGeometry(0.01, 0.011, 0.004, 12), f.chrome, 0, 0.021, 0)
  add(g, 'Stub', new T.CylinderGeometry(0.006, 0.007, 0.013, 20), f.seal, 0, 0.028, 0)
  oval(g, 'Aerial cap', f.dark, V(0, 0.034, 0), 0.006, 0.003, 0.006, 16)
}

export function addFuelDoor(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const points = Array.from({ length: 96 }, (_, i) => {
    const a = (PI * i) / 48
    const w = power(Math.cos(a), 0.4),
      h = power(Math.sin(a), 0.47)
    const x = base.x + 0.085 * w - 0.007 * h
    const y = base.y + 0.069 * h
    return surfacePoint(x, y, s, 0.00075)
  })
  trace(parent, 'Filler door seam', f.dark, 0.00165, points, 7, true, 132)
}
