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
export const AXLE = 1.1365,
  FRONT = -1.605,
  REAR = 1.735
export const frontEdge = (u: number) => V(FRONT, 0.614 + 0.022 * (1 - u * u), 0.47 * u)
export const frontRidge = (s: number, t: number) =>
  V(FRONT, 0.614 + 0.199 * Math.sin((t * PI) / 2), s * mix(0.47, 0.635, t))
export const backEdge = (u: number) => V(REAR, 0.781 + 0.019 * (1 - u * u), 0.515 * u)
export const backRidge = (s: number, t: number) =>
  V(REAR, 0.781 + 0.035 * Math.sin((t * PI) / 2), s * mix(0.515, 0.698, t))
// Stations [x, half beam, maximum shoulder height, top seam, belt line]
const STATIONS = [
  [FRONT, 0.789, 0.813, 0.635, 0.468],
  [-1.496, 0.796, 0.83, 0.632, 0.465],
  [-1.345, 0.802, 0.843, 0.626, 0.465],
  [-1.118, 0.803, 0.851, 0.626, 0.456],
  [-0.901, 0.794, 0.844, 0.628, 0.455],
  [-0.666, 0.769, 0.834, 0.654, 0.45],
  [-0.412, 0.756, 0.831, 0.705, 0.446],
  [-0.19, 0.753, 0.83, 0.704, 0.446],
  [0.23, 0.753, 0.831, 0.703, 0.45],
  [0.553, 0.769, 0.837, 0.698, 0.456],
  [0.745, 0.805, 0.849, 0.686, 0.481],
  [0.91, 0.835, 0.859, 0.673, 0.49],
  [1.08, 0.847, 0.864, 0.66, 0.499],
  [1.256, 0.848, 0.866, 0.652, 0.496],
  [1.482, 0.84, 0.86, 0.654, 0.492],
  [1.632, 0.826, 0.838, 0.681, 0.49],
  [REAR, 0.812, 0.816, 0.698, 0.484],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
export const baseY = (x: number) => (x > 1.55 ? 0.13 : 0.128)
export function skin(x: number, y: number, s: number, extra = 0) {
  const w = spline(STATIONS, x),
    hi = topY(x),
    belt = spline(STATIONS, x, 4)
  const upper = clamp((y - belt) / (hi - belt)),
    bottom = clamp((belt - y) / (belt - baseY(x)))
  const flare = smooth(0.57, 1.071, Math.abs(x))
  const curve = 1 - Math.sqrt(Math.max(0, 1 - upper ** mix(2.08, 2.82, flare)))
  const lipDist =
    Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - (x < 0 ? 0.31265 : 0.3179))) -
    (x < 0 ? 0.3465 : 0.3515)
  const lip = (x < 0 ? 0.008 : 0.006) * smooth(0.044, 0.006, Math.abs(lipDist))
  const drop = 0.032 * bottom ** 2.17 + 0.009 * bottom ** 6
  return V(x, y, s * (mix(w, topZ(x), curve) - drop + lip + extra))
}
const former = (x: number, t: number) => mix(0.239, topY(x), 1 - (1 - t) ** 1.72)
const doorEdge = (end: number, t: number) => {
  const h = 1 - (1 - t) ** 1.72
  if (end) return 0.457 + 0.102 * (1 - (1 - h) ** 1.77) - 0.006 * h
  return -0.651 - 0.008 * Math.sin(h * PI) + 0.239 * Math.pow(h, 13)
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
        return p.lerp(V(p.x, p.y, s * 0.693), v)
      })
      sweep(g, 'Door gap', seal, 0.0033, fn, 68)
    }
    patch(g, 'Interior return', seal, 46, 5, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, j ? 0.269 : -0.41, v), p.y, s * 0.691)
    })
  }
  patch(g, 'Door top cap', seal, 28, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.038 * v, s * (0.691 - 0.011 * v))
  })
  addHandle(g, f, s, skin(0.409, 0.713, s, 0.006))
  addMirror(g, f, s, skin(-0.424, 0.787, s, 0.002))
  createDoorTrim(g, f, s)
}

function addHandle(g: T.Group, f: Finish, s: number, p: T.Vector3) {
  oval(g, 'Recess', f.seal, p, 0.095, 0.024, 0.01, 28)
  const grip = (t: number) =>
    skin(0.32 + 0.165 * t, 0.729 - 0.006 * t, s, 0.005 + 0.026 * Math.sin(t * PI) ** 0.44)
  sweep(g, 'Lever', f.dark, 0.013, grip)
  sweep(g, 'Lever crown', mat(0x3d4144, 0.42, 0.29), 0.0023, (t) =>
    grip(t).add(V(0, 0.012, 0.005 * s)),
  )
  oval(g, 'Lock housing', f.seal, skin(0.473, 0.718, s, 0.022), 0.022, 0.022, 0.017, 24)
  oval(g, 'Key barrel', f.chrome, skin(0.473, 0.718, s, 0.037), 0.011, 0.011, 0.004, 24)
  trace(g, 'Slot', f.seal, 0.0016, [skin(0.473, 0.712, s, 0.041), skin(0.473, 0.724, s, 0.041)])
}
function addMirror(g: T.Group, f: Finish, s: number, p: T.Vector3) {
  const base = p.clone().add(V(0.081, 0.115, -0.059 * s))
  const pod = new T.Group()
  pod.name = 'Aero mirror'
  pod.position.copy(base).add(V(0, 0.006, 0.143 * s))
  pod.rotation.y = 0.271 * s
  g.add(pod)
  const exp = (t: number) => Math.sign(t) * Math.abs(t) ** 0.69
  const rim = (u: number, v: number) => {
    const a = (u - 0.5) * 2 * PI,
      k = 1 - (1 - v) ** 2.8,
      x = exp(Math.cos(a)),
      y = exp(Math.sin(a))
    return V(-0.119 + 0.166 * v, 0.059 * (1 - 0.15 * x) * y * k, 0.096 * s * (x * k - 0.8 * (1 - k)))
  }
  patch(pod, 'Cup mirror', f.paint, 55, 25, rim)
  sweep(pod, 'Mirror gasket', f.seal, 0.005, (t) => rim(t, 1), 70)
  patch(pod, 'Mirror glass', f.chrome, 55, 6, (u, t) => rim(u, 1).lerp(V(0.049, 0, 0), t))
  trace(g, 'Mirror joint', f.dark, 0.022, [
    base,
    pod.position.clone().add(V(-0.066, -0.007, -0.071 * s)),
  ])
}
function rearVent(body: T.Group, f: Finish, s: number) {
  const throat = (u: number, v: number) => {
    const x = mix(0.951 + 0.019 * Math.sin(PI * v), 1.379 - 0.017 * v, u)
    const h = 0.018 + 0.065 * smooth(0.071, 0.957, u)
    const y = 0.794 + (v - 0.5) * h + 0.013 * u - 0.033 * smooth(0.78, 1, u)
    return skin(x, y, s, 0.0032)
  }
  const duct = mat(0x161920, 0.11, 0.46)
  duct.name = 'CTR • NACA duct'
  patch(body, 'NACA duct', duct, 46, 17, throat)
  patch(body, 'NACA throat', f.seal, 13, 14, (u, v) =>
    throat(0.784 + 0.216 * u, v).add(V(0, 0, 0.001 * s)),
  )
  for (const i of [0, 1]) {
    sweep(body, 'Air scoop rim', f.seal, 0.003, (t) => throat(t, i))
    sweep(body, 'Air scoop edge', f.seal, 0.003, (t) => throat(i, t), 16)
  }
  sweep(body, 'Scoop lead-in', f.paint, 0.0023, (t) =>
    throat(0.69 * t, 0.085).add(V(0, 0.002, 0.002 * s)),
  )
}
function rocker(body: T.Group, f: Finish, s: number) {
  const point = (u: number, t: number) => {
    const x = mix(-0.79, 0.785, u)
    const p = skin(x, mix(0.124, 0.245, t), s, 0.011)
    p.z += s * (0.011 * Math.sin(t * PI) + 0.006 * smooth(0.84, 0.99, t))
    return p
  }
  patch(body, 'Side skirt', f.paint, 94, 12, point)
  patch(body, 'Skirt cap', f.paint, 74, 3, (u, v) =>
    point(u, 1).lerp(skin(mix(-0.79, 0.785, u), 0.25, s), v),
  )
  patch(body, 'Impact strip', f.dark, 77, 8, (u, v) => {
    const p = point(u, 0.609 + 0.353 * v)
    p.z += s * (0.003 + 0.007 * Math.sin(v * PI) ** 0.65)
    return p
  })
  sweep(body, 'Skirt seal', f.seal, 0.0031, (t) => point(t, 0.985), 83)
  patch(body, 'Jacking point', f.seal, 12, 7, (u, v) =>
    point(0.811 + 0.029 * u, 0.12 + 0.368 * v).add(V(0, 0, 0.005 * s)),
  )
  patch(body, 'Undertray lip', f.dark, 85, 12, (u, v) => {
    const p = point(u, 0.113 * (1 - v))
    p.z += s * 0.021 * (1 - (1 - v) ** 4)
    p.y -= 0.002 * v
    return p
  })
  for (const i of [0, 1])
    patch(body, 'Blade cap', f.dark, 12, 3, (u, v) => {
      const p = point(i, u)
      p.z = mix(p.z, s * 0.631, v)
      return p
    })
}
function arches(body: T.Group, f: Finish, s: number) {
  const panel = (a: number, b: number) =>
    patch(
      body,
      'CTR flank',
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
    [FRONT, -1.483],
    [-0.79, -0.719],
    [0.685, 0.785],
    [1.488, REAR],
  ]) {
    panel(a, b)
  }
  for (const [a, b] of [
    [FRONT, -1.483],
    [-0.79, 0.785],
    [1.488, REAR],
  ]) {
    patch(body, 'Return', f.dark, 55, 3, (u, v) => {
      const x = mix(a, b, u)
      const p = skin(x, baseY(x), s)
      p.z = mix(p.z, s * 0.515, v)
      return p
    })
  }
  for (const axle of [-AXLE, AXLE]) {
    const r = axle < 0 ? 0.3465 : 0.3515,
      h = axle < 0 ? 0.31265 : 0.3179
    const lip = (t: number) => {
      const a = PI * clamp((t - 0.107) / 0.786),
        x = axle - r * Math.cos(a)
      const y = mix(baseY(x), h, clamp(Math.min(t, 1 - t) / 0.107)) + r * Math.sin(a)
      return skin(x, y, s)
    }
    patch(
      body,
      'CTR arch',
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
  add(body, 'Undertray', new T.BoxGeometry(3.704, 0.071, 1.108), seal, 0.019, 0.164)
  add(body, 'Cabin floor', new T.BoxGeometry(1.605, 0.044, 1.364), dark, 0.071, 0.216)
  add(body, 'Toe board', new T.BoxGeometry(0.105, 0.499, 1.304), seal, -0.637, 0.523)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.125, 0.562, 1.194), seal, 1.075, 0.518)
  for (const s of [-1, 1]) {
    arches(body, f, s)
    rearVent(body, f, s)
    patch(body, 'Lower sill', paint, 68, 4, (u, v) => {
      const x = mix(-0.719, 0.685, u)
      return skin(x, mix(baseY(x), 0.239, v), s)
    })
    rocker(body, f, s)
    for (const end of [0, 1]) {
      const flank = end ? 0.685 : -0.719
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
        p.z = 0.68 * s
        return p
      })
    }
    patch(body, 'Door step', paint, 52, 8, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.24, 0.624 * s), v)
    })
    sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(-0.586, 0.282, t), 0.233, s * 0.694))
    if (s === 1) {
      sweep(
        body,
        'Fuel door',
        mat(0x0b0d0d, 0.26, 0.32),
        0.00155,
        (t) => {
          const a = t * 2 * PI,
            x = -0.936 + 0.076 * Math.cos(a)
          return skin(x, topY(x) - 0.038 + 0.027 * Math.sin(a), s, 0.0007)
        },
        78,
      )
    }
  }
}
