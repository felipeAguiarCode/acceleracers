import * as T from 'three'
import { add, mat, mix, oval, patch, PI, trace, V, type Finish } from './geometry'
import { skin } from './body'

function mount(parent: T.Group, name: string, base: T.Vector3) {
  const g = new T.Group()
  g.name = name
  g.position.copy(base)
  parent.add(g)
  return g
}

function power(x: number, p: number) {
  return Math.sign(x) * Math.abs(x) ** p
}

// Each ring of the mirror housing
// follows the outline of the rear glass, contracting towards the rounded nose.
export function addMirror(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'NA1 exterior mirror', base)
  function stem(t: number, h: number) {
    const a = 2 * PI * t
    const neck = (1 - h) ** 2.6
    const broad = h ** 3
    const x = -0.002 + 0.028 * h + (0.041 + 0.021 * neck + 0.008 * broad) * Math.cos(a)
    const heelY = -0.004 - 0.017 * Math.sin(a)
    const heelZ = skin(base.x + x, base.y + heelY, s).z - base.z
    const shaftZ = s * (0.043 * h + 0.008 * h * h + (0.026 + 0.012 * broad) * Math.sin(a))
    return V(x, mix(heelY, 0.1 + 0.008 * Math.sin(a), h), mix(shaftZ, heelZ - s * 0.003, neck))
  }
  function band(t: number, v: number) {
    const flare = 1 + 0.019 * Math.sin(PI * v)
    const p = stem(t, mix(0.266, 0.298, v))
    p.x *= flare
    p.z *= flare
    return p
  }
  patch(g, 'Pedestal foot', f.paint, 38, 7, (u, v) => stem(u, 0.266 * v), s > 0)
  patch(g, 'Folding hinge', f.seal, 38, 3, band, s > 0)
  patch(g, 'Swan neck', f.paint, 38, 14, (u, v) => stem(u, mix(0.298, 1, v)), s > 0)
  patch(
    g,
    'Mount gasket',
    f.seal,
    38,
    3,
    (u, v) => {
      const p = stem(u, 0.01 + 0.05 * v)
      return V(p.x * 1.02, p.y, p.z + 0.002 * s)
    },
    s > 0,
  )

  const profile = (t: number, scale: number, depth: number) => {
    const a = 2 * PI * t
    const w = power(Math.cos(a), 0.71) * scale
    const h = power(Math.sin(a), 0.655) * scale
    const innerHeel = (0.5 - 0.5 * w) ** 3 * (0.5 - 0.5 * h) ** 3
    return V(
      0.083 + depth + 0.015 * w + 0.005 * h,
      0.1 + 0.054 * h + 0.002 * w - 0.033 * innerHeel,
      s * (0.096 + 0.099 * w - 0.003 * h),
    )
  }
  const shell = (u: number, t: number) => {
    const angle = u * PI * 0.5
    const scale = 0.014 + 0.986 * Math.sin(angle)
    const p = profile(t, scale, -0.111 * Math.cos(angle))
    p.y -= 0.03 * (1 - scale)
    p.z -= s * 0.044 * (1 - scale)
    return p
  }
  const rim = (u: number, t: number) => profile(t, 1 - 0.054 * u, 0.006 * Math.sin(u * PI * 0.68))
  const gasket = (u: number, t: number) =>
    profile(t, 0.946 - 0.07 * u, 0.006 * Math.sin(PI * 0.68) - 0.006 * u)
  const lens = (u: number, t: number) => {
    const r = mix(0.876, 0.002, u)
    return profile(t, r, 0.006 * Math.sin(PI * 0.68) - 0.006 + 0.004 * (1 - (r / 0.876) ** 2))
  }
  patch(g, 'Streamlined mirror shell', f.paint, 20, 52, shell, s < 0)
  patch(g, 'Painted mirror bead', f.paint, 6, 52, rim, s < 0)
  patch(g, 'Rubber surround', f.seal, 4, 52, gasket, s < 0)
  patch(g, 'Convex glass', f.chrome, 12, 52, lens, s < 0)
  const cap = (front: boolean) => {
    const points: T.Vector3[] = [],
      index: number[] = []
    for (let i = 0; i < 52; i++) {
      points.push(front ? shell(0, i / 52) : lens(1, i / 52))
      if (i < 2) continue
      if (s > 0 === front) index.push(0, i - 1, i)
      else index.push(0, i, i - 1)
    }
    const geo = new T.BufferGeometry().setFromPoints(points)
    geo.setIndex(index)
    geo.computeVertexNormals()
    add(g, front ? 'Mirror nose' : 'Lens centre', geo, front ? f.paint : f.chrome)
  }
  cap(true)
  cap(false)
}

function panel(
  g: T.Group,
  name: string,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  r: number,
  d: number,
) {
  const b = w / 2 - r,
    a = h / 2 - r
  const p = new T.Shape()
  p.moveTo(b, -a - r)
  p.absarc(b, -a, r, -PI / 2, 0, false)
  p.absarc(b, a, r, 0, PI / 2, false)
  p.absarc(-b, a, r, PI / 2, PI, false)
  p.absarc(-b, -a, r, PI, PI * 1.5, false)
  p.closePath()
  const geo = new T.ExtrudeGeometry(p, {
    depth: d,
    bevelSize: 0.0006,
    bevelThickness: 0.0006,
    bevelSegments: 1,
    curveSegments: 6,
  })
  geo.translate(0, 0, -d / 2)
  return add(g, name, geo, m, x, y, z)
}

const amber = mat(0xff7f02, 0.13, 0.214)
amber.name = 'Amber side repeater'
amber.emissive.setHex(0x692301)
const prism = mat(0xe85300, 0.19, 0.25)
prism.name = 'Refracting ribs'

export function addRepeater(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Wing indicator', base)
  g.rotation.x = -s * 0.081
  g.rotation.y = s * 0.052
  panel(g, 'Lamp backing', f.seal, 0, 0, 0, 0.069, 0.031, 0.014, 0.009)
  panel(g, 'Amber side lens', amber, 0, 0, 0.004 * s, 0.064, 0.026, 0.012, 0.009)
  for (let i = -10; i <= 10; i++) {
    const height = 0.021 - 0.01 * (i / 10) ** 6
    add(g, 'Lens ribs', new T.BoxGeometry(0.0008, height, 0.0011), prism, 0.0027 * i, 0, 0.009 * s)
  }
  oval(g, 'Lamp core', amber, V(0, 0, s * 0.009), 0.011, 0.01, 0.002, 16)
}

export function addLock(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Lock barrel', base)
  g.rotation.x = -s * 0.352
  g.rotation.y = -s * 0.04
  for (const [r, length, z, material] of [
    [0.016, 0.008, 0, f.seal],
    [0.014, 0.004, 0.004, f.chrome],
    [0.012, 0.002, 0.006, f.dark],
    [0.007, 0.002, 0.007, f.chrome],
  ] as const) {
    const face = add(g, 'Lock face', new T.CylinderGeometry(r, r, length, 28), material, 0, 0, s * z)
    face.rotation.x = PI / 2
  }
  add(g, 'Key slot', new T.BoxGeometry(0.0025, 0.009, 0.0012), f.seal, 0, 0, s * 0.008)
}

const satin = mat(0x262c35, 0.23, 0.345)
satin.name = 'Satin paddle'

export function addHandle(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Concealed pillar release', base)
  g.rotation.x = -s * Math.atan(0.39)
  panel(g, 'Pocket', f.seal, 0, 0, 0, 0.088, 0.061, 0.009, 0.011)
  panel(g, 'Release paddle', satin, -0.0175, 0, 0.005 * s, 0.047, 0.051, 0.005, 0.008)
  panel(g, 'Trailing lip', f.dark, 0.034, -0.002, 0.006 * s, 0.009, 0.05, 0.004, 0.009)
  panel(g, 'Latch', satin, 0.007, 0, 0.008 * s, 0.003, 0.042, 0.001, 0.006)
  // Shear the release parallel to the trailing edge of the side window.
  g.children.forEach((o) => {
    if (!(o instanceof T.Mesh)) return
    const geo = o.geometry as T.BufferGeometry
    geo.applyMatrix4(new T.Matrix4().makeShear(0, 0, -0.36, 0, 0, 0))
    o.position.x -= 0.36 * o.position.y
  })
}

export function addFuelDoor(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  // Trace the rolled seam directly on the convex flank. The centre of the
  // panel keeps the same paint and the same normals as the rear quarter.
  const outline = Array.from({ length: 104 }, (_, i) => {
    const angle = (PI * 2 * i) / 104
    const x = base.x + 0.089 * power(Math.cos(angle), 0.505)
    const y = base.y + 0.057 * power(Math.sin(angle), 0.56)
    return skin(x, y, s, 0.00055, false)
  })
  trace(parent, 'Fuel filler panel gap', f.dark, 0.0016, outline, 7, true, 150)
}
