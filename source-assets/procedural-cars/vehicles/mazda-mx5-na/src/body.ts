import { createDoorTrim } from './cabin'
import * as T from 'three'
import {
  V,
  add,
  mix,
  patch,
  sweep,
  trace,
  spline,
  smooth,
  clamp,
  PI,
  mat,
  oval,
  type Finish,
} from './geometry'
export const AXLE = 1.133,
  FRONT = -1.475,
  REAR = 1.56
export const frontEdge = (u: number) => V(FRONT, 0.673 + 0.012 * (1 - u * u), 0.477 * u)
export const frontRidge = (s: number, t: number) =>
  V(FRONT, 0.673 + 0.032 * t * t * (3 - 2 * t), s * mix(0.477, 0.632, t))
export const backEdge = (u: number) => V(REAR, 0.816 + 0.012 * (1 - u * u), 0.514 * u)
export const backRidge = (s: number, t: number) => V(REAR, 0.816 - 0.005 * t, s * mix(0.514, 0.65, t))
// Mazda NA cross sections. Each station sets the width, shoulder and inner rail.
const STATIONS = [
  [FRONT, 0.8, 0.705, 0.632],
  [-1.321, 0.821, 0.736, 0.618],
  [-1.133, 0.826, 0.759, 0.611],
  [-0.874, 0.822, 0.771, 0.623],
  [-0.672, 0.815, 0.772, 0.644],
  [-0.431, 0.807, 0.779, 0.683],
  [-0.291, 0.802, 0.788, 0.695],
  [0.012, 0.798, 0.79, 0.697],
  [0.388, 0.8, 0.792, 0.698],
  [0.657, 0.812, 0.796, 0.695],
  [0.811, 0.825, 0.808, 0.69],
  [0.943, 0.833, 0.821, 0.677],
  [1.133, 0.838, 0.833, 0.665],
  [1.34, 0.833, 0.834, 0.662],
  [REAR, 0.811, 0.811, 0.65],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
export const baseY = (x: number) => 0.145 + 0.003 * smooth(0.86, 1.5, x)
export function skin(x: number, y: number, s: number, extra = 0) {
  const w = spline(STATIONS, x),
    hi = topY(x)
  const upper = clamp((y - 0.45) / (hi - 0.45)),
    bottom = clamp((0.445 - y) / (0.445 - baseY(x)))
  const flare = smooth(0.57, 1.071, Math.abs(x))
  const curve = 1 - Math.sqrt(Math.max(0, 1 - upper ** mix(3.34, 2.5, flare)))
  const lipDist = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - 0.289)) - 0.317
  const lip = 0.011 * smooth(0.06, 0.008, Math.abs(lipDist))
  const drop = 0.037 * bottom ** 2.27 + 0.019 * bottom ** 6
  const relief = 0.003 * smooth(0.021, 0.004, Math.abs(y - 0.445))
  return V(x, y, s * (mix(w, topZ(x), curve) - drop + lip - relief + extra))
}
const former = (x: number, t: number) => mix(0.238, topY(x), 1 - (1 - t) ** 1.86)
const doorEdge = (end: number, t: number) => {
  const h = 1 - (1 - t) ** 1.86
  if (end) return 0.662 + 0.126 * (1 - (1 - h) ** 4) - 0.018 * smooth(0.65, 1, h)
  return -0.444 - 0.029 * Math.sin(h * PI) + 0.161 * h ** 11
}
export const doorSurface = (u: number, v: number, s: number) => {
  const x = mix(doorEdge(0, v), doorEdge(1, v), u)
  return skin(x, former(x, v), s)
}

export function buildDoor(g: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  const panel = (u: number, v: number) => doorSurface(u, v, s)
  patch(g, 'Door skin', paint, 48, 50, panel, s < 0)
  for (const j of [0, 1]) {
    for (const fn of [(t: number) => panel(j, t), (t: number) => panel(t, j)]) {
      patch(g, 'Folded door edge', paint, 55, 4, (u, v) => {
        const p = fn(u)
        return p.lerp(V(p.x, p.y, s * 0.664), v)
      })
      sweep(g, 'Door gap', seal, 0.0033, fn, 68)
    }
    patch(g, 'Interior return', seal, 46, 5, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, j ? 0.55 : -0.26, v), p.y, s * 0.663)
    })
  }
  patch(g, 'Door top cap', seal, 28, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.038 * v, s * (0.663 - 0.011 * v))
  })
  addHandle(g, f, s, skin(0.638, 0.702, s, 0.005))
  addMirror(g, f, s, skin(-0.195, 0.725, s, 0.002))
  createDoorTrim(g, f, s)
}

function addHandle(g: T.Group, f: Finish, s: number, p: T.Vector3) {
  const polished = mat(0xe2e4eb, 0.77, 0.23)
  oval(g, 'Oval surround', polished, p, 0.085, 0.026, 0.009, 32)
  oval(g, 'Lever recess', f.seal, p.clone().add(V(0, -0.001, 0.008 * s)), 0.077, 0.021, 0.009, 32)
  oval(
    g,
    'Chromed paddle',
    polished,
    p.clone().add(V(-0.011, 0.007, 0.016 * s)),
    0.064,
    0.013,
    0.009,
    32,
  )
  const key = skin(0.692, 0.695, s, 0.022)
  oval(g, 'Key barrel', polished, key, 0.011, 0.011, 0.004, 26)
  trace(g, 'Key slot', f.dark, 0.0015, [
    key.clone().add(V(0, 0.006, 0.004 * s)),
    key.clone().add(V(0, -0.006, 0.004 * s)),
  ])
}
function addMirror(g: T.Group, f: Finish, s: number, p: T.Vector3) {
  const base = p.clone().add(V(0.027, 0.089, -0.031 * s))
  const pod = new T.Group()
  pod.name = 'Aero mirror'
  pod.position.copy(base).add(V(0, 0.006, 0.143 * s))
  pod.rotation.y = 0.33 * s
  g.add(pod)
  const exp = (t: number) => Math.sign(t) * Math.abs(t) ** 0.84
  const rim = (u: number, v: number) => {
    const a = (u - 0.5) * 2 * PI,
      k = 1 - (1 - v) ** 2.8,
      x = exp(Math.cos(a)),
      y = exp(Math.sin(a))
    return V(-0.086 + 0.14 * v, 0.055 * (1 - 0.15 * x) * y * k, 0.09 * s * (x * k - 0.8 * (1 - k)))
  }
  patch(pod, 'Cup mirror', f.paint, 55, 25, rim)
  sweep(pod, 'Mirror gasket', f.seal, 0.005, (t) => rim(t, 1), 70)
  patch(pod, 'Mirror glass', f.chrome, 55, 6, (u, t) => rim(u, 1).lerp(V(0.055, 0, 0), t))
  oval(g, 'Mirror foot', f.dark, p, 0.045, 0.021, 0.017)
  trace(g, 'Mirror stalk', f.paint, 0.019, [
    p,
    p.clone().add(V(0.007, 0.053, 0.032 * s)),
    base.clone().add(V(-0.008, -0.012, 0.079 * s)),
    pod.position.clone().add(V(-0.021, -0.016, -0.031 * s)),
  ])
  trace(g, 'Mirror joint', f.dark, 0.006, [
    base.clone().add(V(0.0, -0.037, 0.069 * s)),

    base.clone().add(V(0, -0.013, 0.082 * s)),
    pod.position.clone().add(V(-0.066, -0.007, -0.071 * s)),
  ])
}

function rocker(body: T.Group, f: Finish, s: number) {
  const point = (u: number, t: number) =>
    skin(mix(-0.816, 0.816, u), mix(0.128, 0.224, t), s, 0.003 + 0.006 * Math.sin(t * PI))
  patch(body, 'Rocker cladding', f.dark, 91, 13, point)
  sweep(body, 'Rocker reveal', f.seal, 0.0025, (t) => point(t, 1), 90)
  patch(body, 'Sill base', f.seal, 55, 3, (u, v) =>
    point(u, 0).lerp(V(mix(-0.816, 0.816, u), 0.123, 0.528 * s), v),
  )
  for (const x of [0, 1])
    patch(body, 'Skirt end', f.dark, 11, 4, (u, v) => point(x, u).add(V(0, 0, -s * 0.046 * v)))
}
function arches(body: T.Group, f: Finish, s: number) {
  const panel = (a: number, b: number) =>
    patch(
      body,
      'NA flank',
      f.paint,
      24,
      52,
      (u, v) => {
        const x = mix(a, b, u)
        return skin(x, mix(baseY(x), topY(x), 1 - (1 - v) ** 1.86), s)
      },
      s < 0,
    )
  for (const [a, b] of [
    [FRONT, -1.45],
    [-0.816, -0.518],
    [0.804, 0.816],
    [1.45, REAR],
  ]) {
    panel(a, b)
  }
  for (const [a, b] of [
    [FRONT, -1.45],
    [-0.816, 0.816],
    [1.45, REAR],
  ]) {
    patch(body, 'Return', f.dark, 55, 3, (u, v) => {
      const x = mix(a, b, u)
      const p = skin(x, baseY(x), s)
      p.z = mix(p.z, s * 0.515, v)
      return p
    })
  }
  for (const axle of [-AXLE, AXLE]) {
    const r = 0.317,
      h = 0.289
    const lip = (t: number) => {
      const a = PI * clamp((t - 0.107) / 0.786),
        x = axle - r * Math.cos(a)
      const y = mix(baseY(x), h, clamp(Math.min(t, 1 - t) / 0.107)) + r * Math.sin(a)
      return skin(x, y, s)
    }
    patch(
      body,
      'NA arch',
      f.paint,
      100,
      49,
      (u, v) => {
        const a = u * PI,
          x = axle - r * Math.cos(a)
        return skin(x, mix(h + r * Math.sin(a), topY(x), 1 - (1 - v) ** 1.77), s)
      },
      s < 0,
    )
    patch(body, 'Inner arch', f.paint, 145, 3, (u, v) => lip(u).add(V(0, 0, -0.019 * v * s)))
    patch(body, 'Well', f.seal, 145, 4, (u, v) => {
      const p = lip(u)
      p.z = mix(p.z - 0.018 * s, s * 0.518, v)
      return p
    })
    patch(body, 'Wheelhouse', f.seal, 145, 2, (u, v) =>
      lip(u)
        .setZ(0.519 * s)
        .lerp(V(axle, h, 0.515 * s), v),
    )
    sweep(body, 'Arch bead', f.paint, 0.0026, lip, 144)
  }
}
export function createBody(body: T.Group, f: Finish) {
  const { seal, dark, paint } = f
  add(body, 'Undertray', new T.BoxGeometry(3.381, 0.035, 1.07), seal, 0.02, 0.142)
  add(body, 'Cabin floor', new T.BoxGeometry(1.286, 0.046, 1.346), dark, 0.292, 0.166)
  add(body, 'Toe board', new T.BoxGeometry(0.092, 0.59, 1.316), seal, -0.36, 0.48)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.034, 0.563, 1.245), seal, 0.927, 0.475)
  for (const s of [-1, 1]) {
    arches(body, f, s)

    patch(body, 'Lower sill', paint, 68, 4, (u, v) => {
      const x = mix(-0.518, 0.804, u)
      return skin(x, mix(baseY(x), 0.238, v), s)
    })
    rocker(body, f, s)
    for (const end of [0, 1]) {
      const flank = end ? 0.804 : -0.518
      patch(
        body,
        'Door surround',
        paint,
        38,
        50,
        (u, v) => {
          const x = mix(flank, doorEdge(end, v), u)
          return skin(x, former(x, v), s)
        },
        end === Number(s > 0),
      )
      const jamb = (t: number) => doorSurface(end, t, s)
      patch(body, 'Door jamb', paint, 72, 4, (u, v) => {
        const p = jamb(u)
        return p.lerp(V(p.x + (end ? 0.015 : -0.015), p.y, 0.633 * s), v)
      })
      patch(body, 'Jamb recess', dark, 70, 2, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (end ? 0.015 : -0.015), flank, v), p.y, 0.632 * s)
      })
      sweep(body, 'Jamb seal', seal, 0.009, (t) => {
        const p = jamb(t)
        p.z = 0.647 * s
        return p
      })
    }
    patch(body, 'Door step', paint, 52, 8, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.24, 0.624 * s), v)
    })
    sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(-0.33, 0.616, t), 0.233, s * 0.694))
  }
}
