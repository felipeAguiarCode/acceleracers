import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, bell, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addSideDetails } from './trim'

// All dimensions in metres. The origin is halfway between axle centres.
export const AXLE = 1.2125,
  FRONT = -1.669,
  REAR = 1.819,
  STEP = 0.223,
  RADIUS = 0.355
const hubY = (x: number) => (x < 0 ? 0.323 : 0.332)
// Longitudinal stations at the bumper, axles, door, quarters and liftgate.
// Each entry gives x, maximum half-width, shoulder height and its half-width.
const STATIONS = [
  [FRONT, 0.944, 0.671, 0.762],
  [-1.555, 0.96, 0.72, 0.765],
  [-1.398, 0.974, 0.768, 0.761],
  [-AXLE, 0.98, 0.796, 0.756],
  [-1.035, 0.978, 0.8, 0.742],
  [-0.89, 0.961, 0.794, 0.736],
  [-0.712, 0.92, 0.782, 0.735],
  [-0.484, 0.863, 0.774, 0.752],
  [-0.215, 0.851, 0.775, 0.756],
  [0.023, 0.858, 0.785, 0.754],
  [0.246, 0.879, 0.809, 0.751],
  [0.527, 0.922, 0.828, 0.742],
  [0.727, 0.957, 0.844, 0.72],
  [0.91, 0.981, 0.86, 0.693],
  [AXLE, 0.995, 0.885, 0.679],
  [1.47, 0.985, 0.889, 0.683],
  [1.651, 0.972, 0.882, 0.675],
  [REAR, 0.949, 0.875, 0.677],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
export const baseY = (x: number) =>
  0.107 +
  0.008 * smooth(-1.52, FRONT, x) +
  0.023 * smooth(0.713, 0.89, x) +
  0.115 * smooth(1.494, REAR, x)
const TAIL = [
  [0.245, 0.806],
  [0.27, 0.864],
  [0.307, 0.906],
  [0.381, 0.935],
  [0.456, 0.945],
  [0.532, 0.949],
  [0.619, 0.946],
  [0.711, 0.939],
  [0.767, 0.928],
  [0.81, 0.883],
  [0.845, 0.81],
  [0.865, 0.754],
  [0.875, 0.677],
]
const NOSE = [
  [0.115, 0.9],
  [0.133, 0.93],
  [0.153, 0.934],
  [0.16, 0.93],
  [0.176, 0.918],
  [0.212, 0.914],
  [0.268, 0.921],
  [0.34, 0.936],
  [0.4, 0.943],
  [0.477, 0.944],
  [0.512, 0.94],
]
// Cross-sections of the two ducts meet the outer skin at the rounded rims.
export function duct(q: number, rear: boolean) {
  const y = rear ? 0.437 + 0.184 * q : 0.428 + 0.21 * q
  const mid = rear ? 0.664 + 0.11 * q : -0.719 - 0.047 * q
  const half = rear ? 0.108 - 0.044 * q : 0.078 - 0.012 * q
  return { y, mid, half }
}
export function vent(x: number, y: number) {
  const rear = x > 0
  const v = rear ? (y - 0.437) / 0.184 : (y - 0.428) / 0.21
  if (Math.abs(v) > 1.3) return 0
  const { mid, half } = duct(v, rear)
  const u = (x - mid) / half
  const radius = (Math.abs(u) ** 3.1 + Math.abs(v) ** 3.1) ** (1 / 3.1)
  const depth = (rear ? 0.093 : 0.078) + (rear ? 0.025 : -0.022) * clamp(u, -1, 1)
  return 0.008 * bell(radius, 1.075, 0.11) - depth * (1 - smooth(0.59, 1.055, radius))
}
export function skin(x: number, y: number) {
  const w = spline(STATIONS, x),
    h = topY(x)
  const r = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - hubY(x))) - RADIUS
  const ring = 0.01 * (1 - smooth(0.008, 0.052, r)) + 0.003 * bell(r, 0.048, 0.009)
  const waist = smooth(-1.073, -0.553, x) * smooth(1.045, 0.41, x)
  const yLine = 0.624 + 0.035 * smooth(-0.43, 0.726, x) - 0.027 * bell(x, -0.018, 0.341)
  const sweepY = 0.551 + 0.036 * smooth(-1.25, 1.29, x)
  const t = clamp((y - sweepY) / (h - sweepY))
  const shoulder = (w - topZ(x)) * (1 - Math.sqrt(Math.max(0, 1 - t ** 2.27)))
  const chine =
    waist * (0.011 * bell(y, yLine + 0.014, 0.033) - 0.011 * bell(y, yLine - 0.034, 0.056))
  const sculpt =
    waist *
    (0.027 * smooth(0.59, 0.341, y) + 0.024 * bell(y, 0.311 + 0.1 * smooth(-0.4, 0.59, x), 0.095))
  const floor = 0.045 * smooth(0.394, 0.12, y) * (1 - waist)
  const rocker = waist * 0.072 * smooth(0.305, 0.166, y) - 0.02 * smooth(0.159, 0.109, y)
  const z = w + (ring + chine) * (1 - t ** 5) - shoulder - sculpt - floor + rocker + vent(x, y)
  const ty = clamp((y - 0.477) / (h - 0.477))
  const front =
    y < 0.477
      ? spline(NOSE, y) + 0.8 * (w - 0.944)
      : topZ(x) + (w - topZ(x)) * Math.sqrt(Math.max(0, 1 - ty * ty))
  const rear = spline(TAIL, y - (h - 0.875) * smooth(0.582, h, y))
  return mix(mix(z, front, smooth(-1.46, FRONT, x)), rear, smooth(1.578, REAR, x))
}
export const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const DOOR = [
  [0, -0.501, 0.251],
  [0.028, -0.526, 0.333],
  [0.099, -0.541, 0.398],
  [0.254, -0.55, 0.453],
  [0.51, -0.555, 0.566],
  [0.801, -0.543, 0.684],
  [0.93, -0.514, 0.716],
  [1, -0.484, 0.727],
]
const edgeX = (end: number, t: number) => spline(DOOR, t, end + 1)
export const doorSurface = (u: number, t: number, s: number) => {
  const x = mix(edgeX(0, t), edgeX(1, t), u)
  return point(x, mix(STEP, topY(x), t), s)
}
type Face = (u: number, v: number) => T.Vector3
// Cluster the rows around the rolled upper edge for continuous specular reflections.
const roundTop = (t: number) => 1 - (1 - t) ** 1.92
function panel(g: T.Group, f: Finish, s: number, fn: Face, n: number, rows = 48) {
  patch(g, 'FD body shell', f.paint, n, rows, (u, v) => fn(u, roundTop(v)), s < 0)
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const face = (u: number, v: number) => doorSurface(u, v, s)
  panel(g, f, s, face, 122, 95)
  for (const j of [0, 1]) {
    const seam = (v: number) => face(j, v)
    sweep(g, 'Door shutline', f.seal, 0.0021, seam, 119)
    patch(g, 'Door return', f.paint, 67, 4, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z, s * 0.742, v)
      p.x += (j ? -0.017 : 0.017) * v
      return p
    })
  }
  patch(g, 'Door cap', f.dark, 51, 8, (u, v) => {
    const p = face(u, 1)
    return p.lerp(V(p.x, p.y - 0.028, s * 0.736), v)
  })
  patch(g, 'Door flange', f.lower, 52, 4, (u, v) => {
    const p = face(u, 0)
    p.z = mix(p.z, 0.743 * s, v)
    return p
  })
  sweep(g, 'Door joint', f.seal, 0.0021, (t) => face(t, 0))

  addMirror(g, f, s)
  createDoorTrim(g, f, s)
}
function fenders(g: T.Group, f: Finish, s: number) {
  const front = -AXLE - RADIUS,
    rear = AXLE + RADIUS

  for (const [a, b] of [
    [FRONT, front],
    [rear, REAR],
  ]) {
    panel(
      g,
      f,
      s,
      (u, v) => {
        const x = mix(a, b, u)
        return point(x, mix(a === FRONT ? 0.16 : baseY(x), topY(x), v), s)
      },
      42,
    )
  }
  patch(
    g,
    'Front air dam return',
    f.lower,
    26,
    13,
    (u, v) => {
      const x = mix(FRONT, front, u)
      return point(x, mix(baseY(x), 0.16, v), s)
    },
    s < 0,
  )
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), hubY(axle) + RADIUS * Math.sin(PI * u), s)
    const outline = (u: number, v: number) => {
      const p = arch(u)
      return point(p.x, mix(p.y, topY(p.x), v), s)
    }
    panel(g, f, s, outline, 114, 34)
    const seam = (t: number) => {
      if (t < 0.09) return point(axle - RADIUS, mix(baseY(axle - RADIUS), hubY(axle), t / 0.09), s)
      if (t > 0.91)
        return point(axle + RADIUS, mix(hubY(axle), baseY(axle + RADIUS), (t - 0.91) / 0.09), s)
      return arch((t - 0.09) / 0.82)
    }
    sweep(g, 'Rolled lip', f.paint, 0.0028, seam, 152)
    patch(g, 'Inner flange', f.paint, 152, 3, (u, v) => seam(u).add(V(0, 0, -s * 0.008 * v)))
    patch(g, 'Wheelhouse', f.seal, 149, 3, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z - 0.0069 * s, 0.556 * s, v)
      return p
    })
    patch(g, 'Wheel tub', f.seal, 112, 8, (u, v) => {
      const p = arch(u)
      return V(p.x, mix(0.16, p.y, v), 0.556 * s)
    })
  }
  for (const [x, y] of [
    [FRONT, front],
    [-AXLE + RADIUS, AXLE - RADIUS],
    [rear, REAR],
  ]) {
    patch(g, 'Rocker underside', f.lower, 45, 5, (u, v) => {
      const a = mix(x, y, u)
      const p = point(a, baseY(a), s)
      p.z = mix(p.z, 0.543 * s, v)
      p.y -= 0.009 * Math.sin(PI * v)
      return p
    })
  }
}

export function createBody(body: T.Group, f: Finish) {
  const a = -AXLE + RADIUS,
    b = AXLE - RADIUS
  add(body, 'Underbody', new T.BoxGeometry(3.56, 0.046, 1.1), f.seal, -0.016, 0.167)
  add(body, 'Floor pan', new T.BoxGeometry(1.73, 0.062, 1.432), f.dark, 0, 0.164)
  add(body, 'Toe board', new T.BoxGeometry(0.035, 0.497, 1.405), f.seal, -0.562, 0.42)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.204, 0.46, 1.11), f.seal, 1.386, 0.447)
  for (const s of [1, -1]) {
    fenders(body, f, s)
    patch(
      body,
      'Sill',
      f.paint,
      66,
      19,
      (u, v) => {
        const x = mix(a, b, u)
        return point(x, mix(baseY(x), STEP, v), s)
      },
      s < 0,
    )
    for (const i of [0, 1]) {
      const flank = i ? b : a
      panel(
        body,
        f,
        s,
        (u, v) => {
          const x = i ? mix(edgeX(i, v), flank, u) : mix(flank, edgeX(i, v), u)
          return point(x, mix(STEP, topY(x), v), s)
        },
        i ? 97 : 83,
        i ? 117 : 134,
      )
      const jamb = (v: number) => doorSurface(i, v, s)
      patch(body, 'Door jamb', f.paint, 68, 6, (u, v) => {
        const p = jamb(u)
        p.z = mix(p.z, 0.657 * s, v)
        p.x += (i ? 0.017 : -0.017) * v
        p.y -= 0.037 * v * u ** 6
        return p
      })
      patch(body, 'Jamb return', f.dark, 53, 4, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (i ? 0.017 : -0.017), flank, v), p.y - 0.037 * u ** 6, 0.659 * s)
      })
      sweep(body, 'Jamb seal', f.seal, 0.009, (u) => jamb(u).setZ(0.703 * s))
    }
    patch(body, 'Threshold', f.lower, 66, 6, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.183, 0.67 * s), v)
    })
    sweep(body, 'Scuff plate', f.dark, 0.011, (u) => V(mix(-0.45, 0.135, u), 0.209, 0.711 * s))

    const end = -AXLE - Math.sqrt(RADIUS ** 2 - (0.462 - hubY(-1)) ** 2)
    sweep(body, 'Bumper split', f.dark, 0.0019, (u) =>
      point(mix(FRONT, end, u), mix(0.477, 0.462, u), s),
    )
    sweep(body, 'Front bumper seam', f.dark, 0.00185, (u) => point(FRONT, mix(0.115, 0.477, u), s))
    addSideDetails(body, f, s)
  }
}
