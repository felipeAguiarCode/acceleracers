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
  const g = mount(parent, 'GTO door mirror', base)
  // A low, black folding joint and an upswept support at the base of the door glass.
  const stalk = (t: number, h: number) => {
    const a = 2 * PI * t
    const flare = (1 - h) ** 4
    return V(
      0.014 * h + (0.042 + 0.009 * flare + 0.02 * h * h) * Math.cos(a),
      -0.032 + 0.119 * h - 0.013 * Math.sin(a) * (1 - h),
      s * (0.011 + 0.049 * h + (0.024 + 0.008 * flare + 0.024 * h * h) * Math.sin(a)),
    )
  }
  patch(g, 'Mirror base', f.paint, 32, 6, (t, v) => stalk(t, 0.316 * v), s > 0)
  patch(g, 'Fold bearing', f.seal, 32, 3, (t, v) => stalk(t, 0.316 + 0.026 * v), s > 0)
  patch(g, 'Swept arm', f.paint, 32, 12, (t, v) => stalk(t, mix(0.342, 1, v)), s > 0)
  oval(g, 'Pedestal gasket', f.seal, V(0, -0.012, 0.007 * s), 0.05, 0.009, 0.034, 20).rotation.x =
    s * 0.44
  const profile = (a: number, r: number) => {
    const w = r * power(Math.cos(a), 0.715),
      h = r * power(Math.sin(a), 0.803)
    return V(
      0.077 + 0.012 * w + 0.005 * h,
      0.083 + 0.062 * h - 0.011 * w * Math.max(0, h) - 0.004 * w * w,
      s * (0.101 + 0.101 * w + 0.008 * h * Math.max(0, -w)),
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
      p.x -= 0.137 * depth
      p.y -= 0.01 * depth ** 2
      p.z -= s * 0.035 * depth ** 2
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
  // The forward end is round, the slanted back edge follows the door cut.
  function pad(r: number, a: number) {
    const c = Math.cos(a)
    const w = r * power(c, c > 0 ? 0.18 : 0.74),
      h = r * power(Math.sin(a), 0.43)
    const x = base.x + 0.099 * w + 0.011 * h
    const y = base.y + 0.04 * h * (1 - 0.23 * Math.max(0, -w) ** 2) + 0.006 * w
    return surfacePoint(x, y, s, 0)
  }
  function bezel(name: string, m: T.Material, radius: number, nose: number, edge: number) {
    dish(
      parent,
      name,
      m,
      9,
      58,
      (r, a) => {
        const p = pad(r * radius, a)
        p.z += s * mix(nose, edge, r ** 6)
        return p
      },
      s < 0,
    )
  }
  bezel('Handle seal', f.seal, 1, 0.004, 0.001)
  bezel('Painted handle bezel', f.paint, 0.95, 0.007, 0.004)
  function recess(r: number, a: number) {
    const w = r * power(Math.cos(a), 0.34),
      h = r * power(Math.sin(a), 0.424)
    const x = base.x + 0.024 + 0.056 * w + 0.004 * h
    const y = base.y - 0.01 + 0.016 * h + 0.003 * w
    return surfacePoint(x, y, s, 0.0077 + 0.001 * (1 - r * r))
  }
  dish(parent, 'Finger recess', f.dark, 8, 42, recess, s < 0)
  const rim = Array.from({ length: 50 }, (_, i) => recess(1, (i * PI) / 25))
  trace(parent, 'Pull recess rim', f.paint, 0.0029, rim, 6, true, 56)
  const plate = (r: number, a: number) => {
    const c = Math.cos(a)
    const w = r * power(c, c > 0 ? 0.21 : 0.6),
      h = r * power(Math.sin(a), 0.39)
    const taper = 1 - 0.72 * Math.max(0, -w) ** 3
    const x = base.x + 0.091 * w + 0.004 * h * taper
    const y = base.y + 0.014 + 0.016 * h * taper + 0.006 * w - 0.007 * Math.max(0, -w) ** 2
    return surfacePoint(x, y, s, 0)
  }
  for (const [name, m, scale, nose, edge] of [
    ['Lever seam', f.seal, 1, 0.011, 0.008],
    ['Flush pull', f.paint, 0.955, 0.018, 0.009],
  ] as const) {
    dish(
      parent,
      name,
      m,
      10,
      56,
      (r, a) => {
        const p = plate(r * scale, a)
        p.z += s * mix(nose, edge, r ** 5)
        return p
      },
      s < 0,
    )
  }
  const x = base.x - 0.055,
    y = base.y - 0.014
  const key = mount(parent, 'Door lock', surfacePoint(x, y, s, 0.007))
  if (s < 0) key.rotation.y = PI
  for (const [r, z, m] of [
    [0.012, 0.001, f.seal],
    [0.01, 0.003, f.chrome],
  ] as const) {
    add(key, 'Lock barrel', new T.CylinderGeometry(r, r, 0.004, 24), m, 0, 0, z).rotation.x = PI / 2
  }
  add(key, 'Lock slot', new T.BoxGeometry(0.0022, 0.01, 0.001), f.dark, 0, 0, 0.0052)
}

const amber = mat(0xf17d0c, 0.29, 0.215)
amber.name = 'Amber repeater'
amber.emissive.setHex(0x6a2b02)
const prism = mat(0xffa21d, 0.17, 0.215)
prism.name = 'Prismatic reflector ribs'
prism.emissive.setHex(0x623007)

export function addRepeater(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const point = (w: number, h: number, d: number) =>
    surfacePoint(base.x + 0.045 * w, base.y + 0.017 * h, s, d)
  dish(
    parent,
    'Side marker surround',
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
    'Side repeater',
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
  oval(g, 'Rubber seal', f.seal, V(0, 0, 0), 0.018, 0.008, 0.018, 24)
  add(g, 'Aerial boss', new T.CylinderGeometry(0.012, 0.015, 0.016, 24), f.dark, 0, 0.011, 0)
  add(g, 'Retaining nut', new T.CylinderGeometry(0.01, 0.011, 0.004, 12), f.chrome, 0, 0.021, 0)
  add(g, 'Stub', new T.CylinderGeometry(0.006, 0.007, 0.013, 20), f.seal, 0, 0.028, 0)
  oval(g, 'Aerial cap', f.dark, V(0, 0.034, 0), 0.006, 0.003, 0.006, 16)
}

export function addFuelDoor(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const points = Array.from({ length: 96 }, (_, i) => {
    const a = (PI * i) / 48
    const w = power(Math.cos(a), 0.268),
      h = power(Math.sin(a), 0.269)
    const x = base.x + 0.078 * w
    const y = base.y + 0.072 * h
    return surfacePoint(x, y, s, 0.00075)
  })
  trace(parent, 'Filler door seam', f.dark, 0.00165, points, 7, true, 132)
}
