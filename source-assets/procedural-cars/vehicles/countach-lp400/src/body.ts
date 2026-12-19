import * as T from 'three'
import {
  add,
  bell,
  clamp,
  Finish,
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
} from './geometry'
import { createDeck } from './deck'

// Sections in metres, starting at the nose. X, maximum half-width, shoulder
// elevation, shoulder half-width, height of the front lid at the centre.
const STATIONS = [
  [-2.126, 0.855, 0.372, 0.855, 0.39],
  [-2.048, 0.87, 0.407, 0.865, 0.424],
  [-1.952, 0.881, 0.45, 0.869, 0.466],
  [-1.763, 0.899, 0.534, 0.883, 0.548],
  [-1.565, 0.91, 0.62, 0.888, 0.633],
  [-1.397, 0.911, 0.685, 0.873, 0.689],
  [-1.22, 0.905, 0.731, 0.833, 0.725],
  [-1.055, 0.898, 0.749, 0.79, 0.755],
  [-0.793, 0.879, 0.733, 0.776, 0.75],
  [-0.54, 0.867, 0.735, 0.768, 0.76],
  [-0.28, 0.862, 0.751, 0.769, 0.764],
  [0.01, 0.87, 0.77, 0.777, 0.781],
  [0.25, 0.891, 0.792, 0.79, 0.794],
  [0.55, 0.915, 0.817, 0.82, 0.84],
  [0.847, 0.932, 0.834, 0.837, 0.84],
  [1.226, 0.945, 0.84, 0.864, 0.849],
  [1.515, 0.94, 0.823, 0.872, 0.824],
  [1.786, 0.919, 0.78, 0.87, 0.783],
  [1.906, 0.887, 0.754, 0.857, 0.764],
]
export const SILL = 0.344,
  FRONT = -1.055,
  BACK = 0.25
export const railY = (x: number) => spline(STATIONS, x, 2)
export const railZ = (x: number) => spline(STATIONS, x, 3)
export const rail = (x: number, s: number) => V(x, railY(x), s * railZ(x))
export const frontEdge = (v: number) => mix(-0.71, FRONT, v)
export const backEdge = (v: number) => mix(-0.017, BACK, 1 - (1 - v) ** 1.37)
export const frontY = (v: number) => mix(SILL, railY(FRONT), v)
export const backY = (v: number) => mix(SILL, railY(BACK), v)

export function hood(x: number, z: number, lift = 0) {
  const a = Math.abs(z),
    r = a / railZ(x)
  const middle = spline(STATIONS, x, 4)
  const y =
    mix(middle, railY(x), r ** 2.5) +
    0.007 * bell(r, 0.757, 0.237) * smooth(-2.1, -1.53, x) * (1 - smooth(0.92, 1, r))
  const rim = 0.007 * bell(1 - r, 0, 0.099) * smooth(-2.09, -1.78, x)
  return V(x, y + lift + (1 - r) * rim, z)
}
const radius = (x: number) => 0.011 + 0.088 * smooth(-0.052, 0.453, x)
const midY = (x: number) => 0.607 + 0.021 * (x + 0.06)
const inletY = (x: number, v: number) => midY(x) + radius(x) * (2 * v - 1)
function inset(x: number, y: number) {
  if (x < -0.092 || x > 0.486) return 0
  const h = Math.abs(y - midY(x))
  return (
    0.04 *
    smooth(-0.066, 0.408, x) *
    (1 - smooth(0.418, 0.472, x)) *
    (1 - smooth(radius(x) - 0.028, radius(x) + 0.007, h))
  )
}
const apron = (x: number) =>
  0.17 + 0.094 * (1 - smooth(-2.126, -1.952, x)) - 0.013 * smooth(-1.924, -1.612, x)
export function skin(x: number, y: number, s: number, lift = 0) {
  const w = spline(STATIONS, x)
  const a = railY(x)
  const d = clamp((a - y) / (0.083 + 0.038 * smooth(-1.85, -1.22, x)))
  const radius = 1 - Math.sqrt(Math.max(0, 1 - (1 - d) ** 2))
  const top = (w - railZ(x)) * radius
  const base = mix(0.153, apron(x), 1 - smooth(-1.52, -1.205, x))
  const rocker = 0.068 * (1 - smooth(base, SILL + 0.021, y)) ** 0.8
  const front = 1 - smooth(-2.126, -1.82, x)
  const chine = 0.011 * clamp((a - y - 0.094) / Math.max(0.05, a - SILL - 0.095))
  const kicker = smooth(1.54, 1.906, x)
  const taper = mix(
    rocker + chine - 0.004 * bell(y, 0.502, 0.124),
    0.013 * (1 - smooth(0.537, 0.584, y)),
    kicker,
  )
  let z = w - top - taper - inset(x, y)
  if (front > 0) {
    const h = clamp((y - base) / (a - base))
    const lip = spline(
      [
        [0, 0.072],
        [0.157, 0.03],
        [0.796, 0.001],
        [1, 0],
      ],
      h,
    )
    z = mix(z, w - lip - (w - railZ(x)) * smooth(0.7, 1, h), front)
  }
  if (x > 1.54)
    z = mix(
      z,
      w - (w - railZ(x)) * (1 - smooth(0, 0.026, a - y)) - 0.013 * (1 - smooth(0.537, 0.584, y)),
      kicker,
    )
  return V(x, y, s * (z + lift))
}
export const leading = (v: number, s: number, h = 0) => skin(frontEdge(v), frontY(v), s, h)
export const trailing = (v: number, s: number, h = 0) => skin(backEdge(v), backY(v), s, h)
export function doorPoint(u: number, v: number, s: number, lift = 0) {
  const x = mix(frontEdge(v), backEdge(v), u)
  const linear = mix(railY(FRONT), railY(BACK), u)
  const railHeight = railY(mix(FRONT, BACK, u))
  const y = mix(SILL, linear, v) + (railHeight - linear) * v ** 3
  return skin(x, y, s, lift)
}
export function createInlet(root: T.Group, f: Finish, s: number, onDoor: boolean) {
  const throat = mat(0x050609, 0.15, 0.69)
  throat.name = 'NACA • intake'
  // Split the black scoop exactly at the moving door seam.
  const crossing = (v: number) => {
    let a = 0.041,
      b = 0.279
    for (let i = 0; i < 14; i++) {
      const x = (a + b) * 0.5
      const hinge = backEdge((inletY(x, v) - SILL) / (railY(BACK) - SILL))
      if (x < hinge) a = x
      else b = x
    }
    return (a + b) / 2
  }
  const at = (u: number, v: number, h = 0.0027) => {
    const split = crossing(v)
    const end = 0.466 - 0.012 * (2 * v - 1) ** 12
    const x = onDoor
      ? mix(-0.079 + 0.005 * (2 * v - 1) ** 8, split - 0.001, u)
      : mix(split + 0.001, end, u)
    return skin(x, inletY(x, v), s, h)
  }
  patch(root, 'Air intake', throat, 55, 17, at, s < 0)
  for (const v of [0, 1]) sweep(root, 'Duct rim', f.seal, 0.0025, (t) => at(t, v, 0.003), 44)
  if (!onDoor) {
    patch(root, 'Recessed scoop', f.seal, 19, 16, (u, v) => at(0.58 + 0.42 * u, v, 0.0045), s < 0)
    sweep(root, 'Intake return', f.seal, 0.0027, (t) => at(1, t, 0.003), 22)
  } else {
    const p = at(0.78, 0.826, 0.009)
    oval(root, 'Door release', f.chrome, p, 0.016, 0.007, 0.005, 16)
  }
}
export function createBody(root: T.Group, f: Finish) {
  const { paint, seal, dark, chrome } = f
  const well = mat(0x040405, 0.08, 0.978)
  const repeater = mat(0xff7910, 0.29, 0.23)
  repeater.emissive.setHex(0x803400)
  add(root, 'Floor', new T.BoxGeometry(3.504, 0.036, 1.13), dark, -0.15, 0.181, 0)
  const bertone = mat(0xededf0, 0.61, 0.34)
  bertone.name = 'Bertone'
  bertone.map = tex(512, 96, (c) => {
    c.fillStyle = '#141619'
    c.fillRect(0, 0, 512, 96)
    c.strokeStyle = '#bdc2ca'
    c.lineWidth = 6
    c.strokeRect(3, 3, 506, 90)
    c.fillStyle = '#e6e3da'
    c.font = 'italic 67px serif'
    c.textAlign = 'center'
    c.fillText('disegno BERTONE', 256, 69, 470)
  })
  for (const s of [-1, 1]) {
    const panel = (
      name: string,
      m: T.Material,
      nx: number,
      ny: number,
      fn: (u: number, v: number) => T.Vector3,
      reverse = false,
    ) => patch(root, name, m, nx, ny, fn, reverse ? s > 0 : s < 0)
    const side = (x: number, y: number, h = 0) => skin(x, y, s, h)
    const top = (x: number, z: number, h = 0) => hood(x, z * s, h)
    const bonnet = (a: number, b: number, l: number, r: number, nx: number, ny: number) => {
      const unit = panel(
        'Bonnet',
        paint,
        nx,
        ny,
        (u, v) => {
          const x = mix(a, b, u)
          return top(x, mix(l, r < 0 ? railZ(x) : r, v))
        },
        true,
      )
      const normals = unit.geometry.getAttribute('normal')
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          const x = mix(a, b, i / nx),
            z = s * mix(l, r < 0 ? railZ(x) : r, j / ny)
          const dz = hood(x, z + 0.0007).sub(hood(x, z - 0.0007))
          const dx = hood(x + 0.0007, z).sub(hood(x - 0.0007, z))
          const n = dz.cross(dx).normalize()
          normals.setXYZ(j * (nx + 1) + i, ...n.toArray())
        }
    }
    bonnet(-2.126, FRONT, 0, 0.495, 74, 19)
    bonnet(-2.126, -1.557, 0.835, -1, 52, 11)
    for (const [a, b] of [
      [-2.126, -2.028],
      [-1.85, -1.794],
      [-1.557, FRONT],
    ])
      bonnet(a, b, 0.495, b === FRONT ? -1 : 0.835, Math.ceil((b - a) * 92), 22)
    const cover = (name: string, left: number, right: number, y: (x: number) => number, n: number) => {
      panel(name, paint, n, 34, (u, v) => {
        const x = mix(left, right, u)
        return side(x, mix(y(x), railY(x), 1 - (1 - v) ** 1.53))
      })
    }
    cover('Front apron', -2.126, -1.598, apron, 48)
    panel(
      'Lower valance',
      dark,
      44,
      1,
      (u, v) => {
        const x = mix(-2.126, -1.598, u)
        return side(x, apron(x)).lerp(V(x, apron(x) + 0.007, 0), v)
      },
      true,
    )
    const lens = side(-1.739, 0.448)
    oval(root, 'Repeater surround', chrome, lens, 0.054, 0.014, 0.006, 22)
    oval(root, 'Amber marker', repeater, lens.add(V(0, 0, s * 0.004)), 0.05, 0.011, 0.006, 26)
    const archF = (u: number) => [-1.224 - 0.374 * Math.cos(PI * u), 0.322 + 0.37 * Math.sin(PI * u)]
    const frontPath = (u: number, h = 0) => {
      const [x, y] = archF(u)
      return side(x, y, h)
    }
    // The last part of the wheel arch shares its upper boundary with the door.
    const cut = Math.acos((-1.224 - FRONT) / 0.374) / PI
    panel('Front wheel lip', paint, 65, 19, (u, v) => {
      const [x, y] = archF(u * cut)
      return side(x, mix(y, railY(x), 1 - (1 - v) ** 1.55))
    })
    panel('Front wing return', paint, 47, 32, (u, v) => {
      const [x, y] = archF(mix(cut, 1, u))
      const p = leading(1 - u, s)
      return side(mix(x, p.x, v), mix(y, p.y, v))
    })
    // Wheel tubs and rolled edges continue down to the rocker.
    const liner = (path: (t: number, h: number) => T.Vector3, depth: number) => {
      panel('Wheel tub', well, 112, 2, (u, v) => path(u, -depth * v), true)
      sweep(root, 'Rolled edge', paint, 0.004, (t) => path(t, -0.002), 90)
      sweep(root, 'Fender liner', well, 0.007, (t) => path(t, -0.01), 86)
    }
    liner(frontPath, 0.294)
    // Each well has a closed vertical back and a low inner return, behind the tire.
    const backing = (path: (t: number, h: number) => T.Vector3, depth: number, axle: number) => {
      panel('Wheel well back', well, 110, 4, (u, v) => {
        const p = path(u, -depth)
        p.y = mix(0.165, p.y, v)
        return p
      })
      panel('Wheel well floor', well, 110, 2, (u, v) => {
        const p = path(u, -depth)
        return V(p.x, 0.165, s * mix(Math.abs(p.z), 0.515, v))
      })
      if (s > 0) add(root, 'Chassis', new T.BoxGeometry(0.938, 0.276, 1.116), well, axle, 0.308, 0)
    }
    backing(frontPath, 0.294, -1.22)
    for (const [x, a] of [
      [-1.598, apron(-1.598)],
      [-0.85, 0.153],
    ]) {
      panel('Arch end', well, 15, 2, (u, v) => side(x, mix(a, 0.322, u), -v * 0.32))
    }
    panel('Side sill', paint, 84, 27, (u, v) => {
      const x = mix(-0.85, 0.83 - 0.079 * v, u)
      return side(x, mix(0.153, x < -0.71 ? mix(0.322, 0.344, (x + 0.85) / 0.14) : 0.344, v))
    })
    panel('Lower rocker', seal, 56, 2, (u, v) => {
      const x = mix(-0.85, 0.83, u)
      return side(x, 0.153, -0.171 * v)
    })
    sweep(root, 'Sill ridge', paint, 0.0028, (t) => side(mix(-0.704, 0.745, t), 0.344), 58)
    // Sweep the angular rear wheel cut-out through a sequence of tangent points.
    const rearPoints = [
      [0.751, 0.344],
      [0.756, 0.384],
      [0.801, 0.424],
      [0.9, 0.496],
      [1.08, 0.605],
      [1.218, 0.678],
      [1.307, 0.703],
      [1.4, 0.693],
      [1.496, 0.641],
      [1.574, 0.55],
      [1.617, 0.435],
      [1.609, 0.354],
      [1.59, 0.303],
    ]
    const arc = new T.CatmullRomCurve3(rearPoints.map(([x, y]) => V(x, y, 0)))
    const rearPath = (u: number, h = 0) => {
      const p = arc.getPoint(u)
      return side(p.x, p.y, h)
    }
    panel('Quarter', paint, 107, 81, (u, v) => {
      const x = mix(backEdge(v), 0.751, u)
      const y =
        mix(backY(v), mix(0.344, railY(0.751), v), u) +
        v ** 4 * (railY(mix(BACK, 0.751, u)) - mix(railY(BACK), railY(0.751), u))
      return side(x, y)
    })
    panel('Rear wheel shoulder', paint, 108, 26, (u, v) => {
      const p = rearPath(u)
      const x = mix(p.x, mix(0.751, 1.63, u), 1 - (1 - v) ** 1.58)
      return side(x, mix(p.y, railY(x), 1 - (1 - v) ** 1.58))
    })
    liner(rearPath, 0.35)
    backing(rearPath, 0.35, 1.201)
    panel('Rear wheel skirt', well, 12, 1, (u, v) =>
      side(mix(0.83, 0.751, u), mix(0.153, 0.344, u), -0.27 * v),
    )
    const aft = (u: number, v: number) => {
      const x = mix(mix(1.59, 1.63, v), 1.906, u)
      const b = mix(0.303, 0.537, u)
      return side(x, mix(b, railY(x), v))
    }
    panel('Tail wings', paint, 33, 31, aft)
    panel('Lower rear', paint, 32, 12, (u, v) => {
      const p = aft(u, 0)
      const z = spline(
        [
          [0, 0.874],
          [0.38, 0.75],
          [1, 0.5],
        ],
        v,
      )
      const y = spline(
        [
          [0, 0.537],
          [0.38, 0.493],
          [1, 0.454],
        ],
        v,
      )
      return V(p.x, p.y + (y - 0.537) * u, (Math.abs(p.z) + mix(-v * 0.374, z - 0.874, u)) * s)
    })
    panel('Exhaust lip', paint, 34, 4, (u, v) => {
      const p = aft(u, 0)
      return V(p.x, p.y + u * mix(-0.083, -0.04, v), s * (Math.abs(p.z) - 0.374) - s * 0.043 * v)
    })
    panel('Exhaust shield', dark, 32, 3, (u, v) => {
      const p = aft(u, 0)
      return V(p.x, p.y - 0.04 * u, s * (Math.abs(p.z) - 0.374 - 0.043) * v)
    })
    createInlet(root, f, s, false)
    panel('Coachbuilder', bertone, 12, 4, (u, v) =>
      side(0.399 + 0.12 * (s > 0 ? u : 1 - u), 0.355 + 0.022 * v, 0.0025),
    )
  }
  createDeck(root, f)
}
