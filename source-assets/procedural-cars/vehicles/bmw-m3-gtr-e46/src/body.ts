import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, type Finish, bell } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addHandle, addFuelDoor, addGills, addPipes } from './trim'
import type { Style } from './car'

const FRONT = -1.89,
  REAR = 1.98,
  STEP = 0.207
const A = -1.385,
  B = 1.346,
  RADIUS = 0.353
// Stations of the outer casting. Axles are intentionally offset from the centre of the body.
const STATIONS = [
  [-1.89, 0.913, 0.71, 0.764],
  [-1.769, 0.944, 0.755, 0.76],
  [-1.55, 0.955, 0.798, 0.754],
  [-1.37, 0.946, 0.819, 0.754],
  [-1.09, 0.906, 0.84, 0.76],
  [-0.856, 0.882, 0.856, 0.769],
  [-0.721, 0.871, 0.866, 0.772],
  [-0.51, 0.865, 0.872, 0.777],
  [-0.013, 0.862, 0.883, 0.78],
  [0.53, 0.871, 0.896, 0.773],
  [0.75, 0.887, 0.9, 0.766],
  [1.018, 0.92, 0.903, 0.759],
  [1.295, 0.953, 0.903, 0.752],
  [1.527, 0.951, 0.902, 0.744],
  [1.74, 0.935, 0.897, 0.774],
  [1.98, 0.93, 0.887, 0.795],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), topZ(x) * s)
const baseY = (_x: number) => 0.106
const sideBias = (x: number) => smooth(-1.72, -1.25, x) * smooth(1.873, 1.331, x)
const belt = (x: number) => 0.736 + 0.024 * (x + 0.7)
export function flank(x: number, y: number) {
  const h = topY(x),
    w = spline(STATIONS, x)
  const axial = Math.min(Math.abs(x - A), Math.abs(x - B))
  const dr = Math.hypot(axial, Math.max(0, y - 0.328)) - RADIUS
  const flare =
    (1 - smooth(0.014, 0.19, dr)) * (0.015 + 0.031 * smooth(0.1, 0.39, axial) * sideBias(x))
  const fold = 0.003 * bell(dr, 0.022, 0.021)
  const side = smooth(-1.11, -0.79, x) * smooth(1.07, 0.69, x)
  const lower =
    side * (0.021 * smooth(0.46, 0.205, y) - 0.067 * smooth(0.255, 0.154, y)) +
    0.013 * smooth(0.374, 0.114, y)
  const ridge = 0.0042 * smooth(-0.013, 0.002, y - belt(x)) * smooth(0.08, 0.01, y - belt(x))
  const nose = smooth(-1.394, -1.89, x)
  const t = clamp((y - (0.624 - 0.104 * nose)) / (h - (0.624 - 0.104 * nose)))
  const roll = 0.106 * t + 0.127 * t * t + 0.455 * t ** 4 + 0.312 * t ** 10
  const base = w + flare + fold - lower + ridge - 0.012 * bell(y, 0.092, 0.031) * side
  return mix(base, topZ(x), roll)
}
export const skin = flank
const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (flank(x, y) + d))
const step = (u: number) => 1 - (1 - u) ** 1.67
const former = (x: number, t: number) => mix(STEP, topY(x), step(t))
const DOOR = [
  [0, -0.614, 0.485],
  [0.018, -0.651, 0.513],
  [0.082, -0.668, 0.541],
  [0.39, -0.678, 0.612],
  [0.608, -0.675, 0.636],
  [0.854, -0.669, 0.631],
  [1, -0.691, 0.57],
]
const doorEdge = (end: number, t: number) => spline(DOOR, step(t), end + 1)
export const doorSurface = (u: number, v: number, s: number) => {
  const x = mix(doorEdge(0, v), doorEdge(1, v), u)
  return point(x, former(x, v), s)
}
function strip(g: T.Group, f: Finish, s: number, a: number, b: number) {
  const fn = (u: number, v: number) => {
    const x = mix(a, b, u)
    const q = 2 * v - 1
    const scale = 1 - 0.48 * smooth(0.92, 0.977, Math.abs(x))
    return point(
      x,
      0.456 + 0.011 * x + 0.017 * q * scale,
      s,
      0.001 + 0.009 * Math.sqrt(1 - q * q) * scale,
    )
  }
  patch(g, 'Side moulding', f.paint, 66, 12, fn, s < 0)
  sweep(g, 'Strip joint', f.dark, 0.00143, (t) => fn(t, 0))
  sweep(g, 'Strip shoulder', f.dark, 0.00097, (t) => fn(t, 1))
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const panel = (u: number, v: number) => doorSurface(u, v, s)
  patch(g, 'Door skin', f.paint, 76, 110, panel, s < 0)
  for (const j of [0, 1]) {
    for (const fn of [(t: number) => panel(j, t), (t: number) => panel(t, j)]) {
      patch(g, 'Folded edge', f.paint, 79, 5, (u, v) => {
        const p = fn(u)
        return p.lerp(V(p.x, p.y, s * 0.746), v)
      })
      sweep(g, 'Door gap', f.seal, 0.00255, fn, 80)
    }
    patch(g, 'Inside hem', f.dark, 48, 2, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, j ? 0.426 : -0.52, v), p.y, s * 0.745)
    })
  }
  patch(g, 'Door liner', f.dark, 52, 48, (u, v) => {
    const p = panel(u, v)
    return V(p.x, p.y, s * 0.749)
  })
  strip(g, f, s, -0.676, 0.604)
  addHandle(g, f, s, point(0.481, belt(0.481), s, 0.003))
  addMirror(g, f, s, V(-0.55, 0.897, s * 0.768))
  createDoorTrim(g, f, s)
}
function arches(body: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  function panel(a: number, b: number) {
    patch(
      body,
      a < 0 ? 'Front fender' : 'Rear quarter',
      paint,
      44,
      82,
      (u, v) => {
        const x = mix(a, b, u)
        const lo = baseY(x)
        return point(x, mix(lo, topY(x), 1 - (1 - v) ** 1.71), s)
      },
      s < 0,
    )
  }
  panel(FRONT, A - RADIUS)
  panel(A + RADIUS, -0.79)
  panel(0.784, B - RADIUS)
  panel(B + RADIUS, REAR)
  for (const axle of [A, B]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), 0.328 + RADIUS * Math.sin(PI * u), s)
    patch(
      body,
      axle < 0 ? 'Front fender' : 'Rear quarter',
      paint,
      96,
      65,
      (u, v) => {
        const p = arch(u)
        return point(p.x, mix(p.y, topY(p.x), 1 - (1 - v) ** 1.78), s)
      },
      s < 0,
    )
    const edge = (t: number) => {
      if (t < 0.08) return point(axle - RADIUS, mix(baseY(axle - RADIUS), 0.328, t / 0.08), s)
      if (t > 0.92)
        return point(axle + RADIUS, mix(0.328, baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
      return arch((t - 0.08) / 0.84)
    }
    patch(body, 'Rolled wheel opening', paint, 124, 3, (u, v) => {
      const p = edge(u)
      p.z -= s * 0.021 * v
      return p
    })
    patch(body, 'Fender liner', seal, 124, 3, (u, v) => {
      const p = edge(u)
      p.z = mix(p.z - s * 0.02, s * 0.592, v)
      return p
    })
    patch(body, 'Wheel tub', seal, 124, 3, (u, v) => {
      const p = edge(u)
      return V(p.x, mix(0.155, p.y, v), s * 0.593)
    })
    sweep(body, 'Arch bead', paint, 0.0033, edge, 124)
  }
  for (const [a, b] of [
    [FRONT, A - RADIUS],
    [A + RADIUS, B - RADIUS],
    [B + RADIUS, REAR],
  ]) {
    patch(body, 'Lower wing closure', paint, 46, 3, (u, v) => {
      const x = mix(a, b, u),
        p = point(x, baseY(x), s)
      p.z = mix(p.z, 0.552 * s, v)
      p.y += 0.012 * v
      return p
    })
  }
}

export function createBody(body: T.Group, f: Finish) {
  const street = new T.Group(),
    race = new T.Group()
  street.name = 'Road equipment'
  race.name = 'Race equipment'
  street.userData.dynamic = race.userData.dynamic = true
  body.add(street, race)
  const { seal, dark, paint } = f
  add(body, 'Undertray', new T.BoxGeometry(3.989, 0.05, 1.214), seal, 0.074, 0.136)
  add(body, 'Cabin floor', new T.BoxGeometry(1.676, 0.064, 1.459), dark, 0.084, 0.154)
  add(body, 'Toe board', new T.BoxGeometry(0.105, 0.53, 1.324), seal, -0.597, 0.478)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.282, 0.466, 1.194), seal, 1.131, 0.518)
  for (const s of [-1, 1]) {
    arches(body, f, s)
    patch(body, 'Sill', paint, 68, 25, (u, v) => {
      const x = mix(-0.79, 0.784, u)
      return point(x, mix(baseY(x), STEP, v), s)
    })
    for (const end of [0, 1]) {
      const flank = end ? 0.784 : -0.79
      patch(
        body,
        end ? 'Rear quarter' : 'Front fender',
        paint,
        38,
        82,
        (u, v) => {
          const x = mix(flank, doorEdge(end, v), u)
          return point(x, former(x, v), s)
        },
        end === Number(s > 0),
      )
      const jamb = (t: number) => doorSurface(end, t, s)
      patch(body, 'Door jamb', paint, 72, 4, (u, v) => {
        const p = jamb(u)
        return p.lerp(
          V(p.x + (end ? 0.015 : -0.015), p.y - 0.016 * smooth(0.82, 0.925, p.y), 0.633 * s),
          v,
        )
      })
      patch(body, 'Jamb recess', dark, 70, 2, (u, v) => {
        const p = jamb(u)
        return V(
          mix(p.x + (end ? 0.015 : -0.015), flank, v),
          p.y - 0.043 * v * smooth(0.77, 0.918, p.y),
          0.632 * s,
        )
      })
      sweep(body, 'Jamb seal', seal, 0.009, (t) => {
        const p = jamb(t)
        p.z = 0.745 * s
        return p
      })
    }
    patch(body, 'Door step', paint, 52, 8, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.187, 0.63 * s), v)
    })
    sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(-0.535, 0.596, t), 0.209, s * 0.698))

    strip(body, f, s, -0.975, -0.679)
    strip(body, f, s, 0.61, 0.956)
    for (const [a, b, y] of [
      [FRONT, -1.706, 0.494],
      [1.686, REAR, 0.532],
    ]) {
      sweep(body, 'Bumper joint', dark, 0.0022, (t) => point(mix(a, b, t), y, s))
      patch(
        body,
        'Bumper strip',
        paint,
        42,
        10,
        (u, v) => {
          const x = mix(a, b, u)
          return point(
            x,
            y - 0.079 + 0.049 * v,
            s,
            0.013 * Math.sin(PI * v) ** 0.44 * (a < 0 ? smooth(0, 0.47, u) : 1),
          )
        },
        s < 0,
      )
    }
    sweep(body, 'Sill shut line', dark, 0.0021, (t) => point(mix(-1.032, 0.991, t), 0.2, s), 90)
    sweep(body, 'Skirt edge', paint, 0.004, (t) => point(mix(-1.032, 0.991, t), 0.116, s), 96)
    patch(race, 'Carbon sill return', dark, 70, 6, (u, v) => {
      const x = mix(-1.033, 0.993, u)
      return point(x, 0.097 + 0.015 * v, s, 0.006 + 0.007 * Math.sin(PI * v))
    })
    addGills(body, f, s)
    if (s === -1) {
      addFuelDoor(street, f, s, point(1.692, 0.711, s))
      addPipes(race, f, s)
    }
    const pad = (u: number, v: number) => {
      const x = 1.835 + 0.11 * (2 * u - 1) + 0.023 * v
      const y = 0.731 + (0.056 + 0.009 * Math.sin(PI * u)) * (2 * v - 1)
      return point(x, y, s, 0.002)
    }
    patch(race, 'Dry break surround', seal, 30, 18, pad, s < 0)
    for (const x of [1.795, 1.895]) {
      const c = point(x, 0.738, s, 0.006)
      const socket = new T.Group()
      socket.position.copy(c)
      socket.quaternion.setFromUnitVectors(V(0, 0, 1), V(0.093, 0.46, s).normalize())
      race.add(socket)
      for (const [r, z, m] of [
        [0.047, 0, f.dark],
        [0.041, 0.003, f.chrome],
        [0.036, 0.005, seal],
        [0.027, 0.007, f.dark],
        [0.02, 0.008, f.chrome],
        [0.017, 0.009, seal],
      ] as const)
        add(
          socket,
          'Endurance fuel valve',
          new T.CylinderGeometry(r, r, 0.004, 28),
          m,
          0,
          0,
          z,
        ).rotation.x = PI / 2
    }
  }
  return (style: Style) => {
    street.visible = style === 'plain'
    race.visible = !street.visible
  }
}
