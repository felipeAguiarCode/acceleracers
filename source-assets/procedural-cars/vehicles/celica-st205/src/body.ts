import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, bell, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addSideDetails } from './trim'

// All dimensions in metres. The origin is halfway between axle centres.

export const AXLE = 1.2675,
  FRONT = -1.735,
  REAR = 1.91,
  STEP = 0.211,
  RADIUS = 0.342
const HUB = 0.3107
// x, body half-width, shoulder height and shoulder half-width
const STATIONS = [
  [FRONT, 0.824, 0.694, 0.697],
  [-1.564, 0.855, 0.736, 0.703],
  [-1.268, 0.87, 0.782, 0.715],
  [-1.06, 0.862, 0.795, 0.731],
  [-0.883, 0.853, 0.803, 0.749],
  [-0.71, 0.847, 0.812, 0.76],
  [-0.512, 0.844, 0.816, 0.754],
  [-0.26, 0.841, 0.822, 0.748],
  [0, 0.84, 0.829, 0.744],
  [0.31, 0.845, 0.842, 0.742],
  [0.5, 0.852, 0.856, 0.74],
  [0.765, 0.864, 0.879, 0.732],
  [1.013, 0.869, 0.908, 0.722],
  [1.268, 0.87, 0.932, 0.713],
  [1.47, 0.864, 0.944, 0.709],
  [1.65, 0.854, 0.946, 0.708],
  [1.805, 0.842, 0.941, 0.71],
  [REAR, 0.832, 0.936, 0.714],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) => 0.148 - 0.024 * smooth(-1.323, FRONT, x) + 0.054 * smooth(1.48, REAR, x)
const NOSE = [
  [0.124, 0.79],
  [0.14, 0.825],
  [0.158, 0.835],
  [0.194, 0.835],
  [0.21, 0.828],
  [0.225, 0.812],
  [0.251, 0.809],
  [0.32, 0.817],
  [0.422, 0.823],
  [0.49, 0.825],
  [0.51, 0.823],
  [0.537, 0.822],
  [0.615, 0.808],
  [0.664, 0.776],
  [0.685, 0.741],
  [0.694, 0.697],
]
const TAIL = [
  [0.202, 0.756],
  [0.218, 0.79],
  [0.273, 0.808],
  [0.467, 0.832],
  [0.543, 0.832],
  [0.562, 0.828],
  [0.57, 0.815],
  [0.578, 0.809],
  [0.637, 0.814],
  [0.779, 0.817],
  [0.867, 0.798],
  [0.919, 0.763],
  [0.936, 0.714],
]
export function skin(x: number, y: number) {
  const w = spline(STATIONS, x),
    h = topY(x)
  const radius = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - HUB))
  const arch = 0.0057 * (1 - smooth(0.008, 0.054, radius - RADIUS))
  const centre = smooth(-1.06, -0.79, x) * smooth(1.1, 0.872, x)
  const a = clamp(1 - (h - y) / (0.177 + 0.061 * smooth(0.31, 1.2, x)))
  const shoulder = (w - topZ(x)) * (1 - Math.sqrt(Math.max(0, 1 - a ** 2.15)))
  const crease = (0.0048 * bell(y, h - 0.129, 0.03) + 0.002 * bell(y, h - 0.188, 0.042)) * centre
  const belt = 0.42 + 0.009 * x
  const flute = centre * (0.004 * bell(y, belt + 0.009, 0.023) - 0.009 * bell(y, belt - 0.062, 0.068))
  const tuck = (0.039 + 0.012 * centre) * smooth(0.553, 0.15, y) + 0.009 * bell(y, 0.27, 0.066)
  const rocker =
    (1 - smooth(1.36, 1.54, x)) * (0.023 * bell(y, 0.18, 0.039) - 0.006 * smooth(0.167, 0.146, y))
  const core = w + arch + crease + flute + rocker - shoulder - tuck
  const face =
    spline(NOSE, y - (h - 0.694) * smooth(0.51, h, y)) + (topZ(x) - 0.697) * smooth(0.58, h, y)
  const tail =
    spline(TAIL, y - (h - 0.936) * smooth(0.61, h, y)) + (topZ(x) - 0.714) * smooth(0.815, h, y)
  return mix(mix(core, face, smooth(-1.42, FRONT, x)), tail, smooth(1.404, REAR, x))
}
export const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const DOOR = [
  [0, -0.679, 0.333],
  [0.034, -0.743, 0.389],
  [0.154, -0.78, 0.449],
  [0.38, -0.79, 0.508],
  [0.61, -0.787, 0.534],
  [0.82, -0.769, 0.532],
  [0.94, -0.745, 0.514],
  [1, -0.71, 0.5],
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
  const shell = patch(
    g,
    'ST205 flank',
    f.paint,
    n,
    Math.max(82, rows),
    (u, v) => fn(u, roundTop(v)),
    s < 0,
  )
  // All patches share a tangent field, including the cut-outs for the wheels.
  const { position, normal } = shell.geometry.attributes
  const delta = 0.00035
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i)
    const x1 = Math.max(x - delta, FRONT),
      x2 = Math.min(x + delta, REAR)
    const h = topY(x),
      d = Math.min(h - y, 0.91)
    const y1 = y - delta,
      y2 = Math.min(y + delta, h)
    const dx = (skin(x2, topY(x2) - d) - skin(x1, topY(x1) - d)) / (x2 - x1)
    const dy = (skin(x, y2) - skin(x, y1)) / (y2 - y1)
    const slope = (topY(x2) - topY(x1)) / (x2 - x1)
    const n = V(-dx + slope * dy, -dy, s).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const face = (u: number, v: number) => doorSurface(u, v, s)
  panel(g, f, s, face, 88, 62)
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
  patch(g, 'Door flange', f.paint, 52, 4, (u, v) => {
    const p = face(u, 0)
    p.z = mix(p.z, 0.739 * s, v)
    return p
  })
  sweep(g, 'Door joint', f.seal, 0.0021, (t) => face(t, 0))

  // Half-round side moulding, interrupted by the panel joints.
  for (const [a, b] of [[-0.773, 0.492]]) {
    patch(
      g,
      'Door moulding',
      f.paint,
      50,
      10,
      (u, v) => {
        const x = mix(a, b, u),
          y = 0.413 + x * 0.011 + 0.031 * (v - 0.5)
        return point(x, y, s, 0.001 + 0.007 * Math.sin(PI * v) ** 0.64)
      },
      s < 0,
    )
    sweep(g, 'Lower bead', f.dark, 0.0013, (t) => {
      const x = mix(a, b, t)
      return point(x, 0.3975 + x * 0.011, s, 0.001)
    })
  }
  addMirror(g, f, s)
  createDoorTrim(g, f, s, doorSurface)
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
        return point(x, mix(baseY(x), topY(x), v), s)
      },
      42,
    )
  }
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), HUB + RADIUS * Math.sin(PI * u), s)
    const outline = (u: number, v: number) => {
      const p = arch(u)
      return point(p.x, mix(p.y, topY(p.x), v), s)
    }
    panel(g, f, s, outline, 114, 34)
    const seam = (t: number) => {
      if (t < 0.09) return point(axle - RADIUS, mix(baseY(axle - RADIUS), HUB, t / 0.09), s)
      if (t > 0.91) return point(axle + RADIUS, mix(HUB, baseY(axle + RADIUS), (t - 0.91) / 0.09), s)
      return arch((t - 0.09) / 0.82)
    }
    sweep(g, 'Rolled lip', f.paint, 0.0028, seam, 152)
    patch(g, 'Inner flange', f.paint, 152, 3, (u, v) => seam(u).add(V(0, 0, -s * 0.008 * v)))
    patch(g, 'Wheelhouse', f.seal, 149, 3, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z - 0.0069 * s, 0.61 * s, v)
      return p
    })
    patch(g, 'Wheel tub', f.seal, 112, 8, (u, v) => {
      const p = arch(u)
      return V(p.x, mix(0.16, p.y, v), 0.61 * s)
    })
  }
  for (const [x, y] of [
    [FRONT, front],
    [-AXLE + RADIUS, AXLE - RADIUS],
    [rear, REAR],
  ]) {
    patch(g, 'Rocker underside', f.paint, 45, 5, (u, v) => {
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
  add(body, 'Underbody', new T.BoxGeometry(3.61, 0.032, 1.22), f.seal, -0.016, 0.153)
  add(body, 'Floor pan', new T.BoxGeometry(1.79, 0.041, 1.432), f.dark, 0, 0.151)
  add(body, 'Toe board', new T.BoxGeometry(0.035, 0.497, 1.405), f.seal, -0.774, 0.422)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.067, 0.578, 1.25), f.seal, 1.113, 0.485)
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
        i ? 52 : 76,
        i ? 56 : 135,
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
    patch(body, 'Threshold', f.paint, 66, 6, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.211, 0.67 * s), v)
    })
    sweep(body, 'Scuff plate', f.dark, 0.011, (u) => V(mix(-0.45, 0.334, u), 0.213, 0.711 * s))

    for (const k of [1, -1]) {
      const y = k === 1 ? 0.568 : 0.51
      const end = k * (AXLE + Math.sqrt(RADIUS ** 2 - (y - HUB) ** 2))
      sweep(body, 'Bumper split', f.dark, 0.002, (t) =>
        point(mix(k === 1 ? REAR : FRONT, end, t), y, s, 0.0004),
      )
    }
    sweep(body, 'Chin moulding', f.dark, 0.00127, (u) =>
      point(mix(FRONT, -AXLE - RADIUS, u), 0.218, s, 0.0007),
    )
    // Folded hem on the sill projects out to meet the two flares.
    sweep(body, 'Skirt reveal', f.dark, 0.0018, (t) => point(mix(a, b, t), STEP, s, 0.001), 98)
    sweep(body, 'Sill ridge', f.paint, 0.0035, (t) => point(mix(a, b, t), 0.196, s, 0.001), 89)
    for (const [left, right] of [
      [a + 0.004, -0.798],
      [0.523, b - 0.003],
    ]) {
      patch(
        body,
        'Side moulding',
        f.paint,
        28,
        10,
        (u, v) => {
          const x = mix(left, right, u),
            y = 0.413 + x * 0.011 + 0.031 * (v - 0.5)
          return point(x, y, s, 0.001 + 0.007 * Math.sin(PI * v) ** 0.64)
        },
        s < 0,
      )
      sweep(body, 'Lower bead', f.dark, 0.0013, (t) => {
        const x = mix(left, right, t)
        return point(x, 0.3975 + x * 0.011, s, 0.001)
      })
    }
    addSideDetails(body, f, s)
  }
}
