import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, bell, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addSideDetails } from './trim'

// All dimensions in metres. The origin is halfway between axle centres.

export const AXLE = 1.31,
  FRONT = -1.76,
  REAR = 1.738,
  STEP = 0.211,
  RADIUS = 0.332
const HUB = 0.298
// x, body half-width, shoulder height and shoulder half-width
const STATIONS = [
  [FRONT, 0.824, 0.694, 0.697],
  [-1.572, 0.835, 0.725, 0.704],
  [-1.31, 0.843, 0.766, 0.722],
  [-1.05, 0.84, 0.789, 0.74],
  [-0.882, 0.834, 0.801, 0.751],
  [-0.71, 0.831, 0.812, 0.76],
  [-0.45, 0.829, 0.824, 0.76],
  [0, 0.83, 0.844, 0.759],
  [0.5, 0.833, 0.868, 0.757],
  [0.78, 0.837, 0.883, 0.747],
  [1.024, 0.835, 0.902, 0.736],
  [1.31, 0.843, 0.906, 0.724],
  [1.493, 0.839, 0.918, 0.717],
  [1.668, 0.833, 0.936, 0.714],
  [REAR, 0.832, 0.936, 0.714],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) =>
  0.143 - 0.019 * smooth(-1.323, FRONT, x) + 0.059 * smooth(1.48, REAR, x)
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
  const a = clamp(1 - (h - y) / 0.146)
  const shoulder = (w - topZ(x)) * (1 - Math.sqrt(Math.max(0, 1 - a ** 1.91)))
  const crease =
    smooth(-1.637, -1.021, x) *
    (0.0028 * bell(y, h - 0.132, 0.015) + 0.004 * bell(y, h - 0.175, 0.062))
  const belt = 0.461 + 0.012 * x
  const flute =
    centre * (0.002 * bell(y, belt + 0.01, 0.031) - 0.004 * bell(y, belt - 0.042, 0.061))
  const tuck = (0.028 + 0.022 * centre) * smooth(0.606, 0.206, y) + 0.007 * bell(y, 0.271, 0.038)
  const rocker =
    (1 - smooth(1.303, 1.564, x)) *
    (0.038 * bell(y, 0.188, 0.034) +
      0.009 * bell(y, 0.204, 0.009) -
      0.009 * smooth(0.154, 0.135, y))
  const core = w + arch + crease + flute + rocker - shoulder - tuck
  const face =
    spline(NOSE, y - (h - 0.694) * smooth(0.51, h, y)) + (topZ(x) - 0.697) * smooth(0.58, h, y)
  const tail =
    spline(TAIL, y - (h - 0.936) * smooth(0.61, h, y)) + (topZ(x) - 0.714) * smooth(0.815, h, y)
  return mix(mix(core, face, smooth(-1.42, FRONT, x)), tail, smooth(1.404, REAR, x))
}
export const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const DOOR = [
  [0, -0.734, 0.445],
  [0.042, -0.751, 0.464],
  [0.156, -0.771, 0.497],
  [0.428, -0.783, 0.537],
  [0.675, -0.779, 0.544],
  [0.865, -0.762, 0.526],
  [0.945, -0.736, 0.513],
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
    'EK9 monocoque',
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

  rubStrip(g, f, s, -0.775, 0.529)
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
      if (t > 0.91)
        return point(axle + RADIUS, mix(HUB, baseY(axle + RADIUS), (t - 0.91) / 0.09), s)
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
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.232, 0.65, 1.25), f.seal, 1.079, 0.506)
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
    rubStrip(body, f, s, -0.911, -0.789, true, false)
    rubStrip(body, f, s, 0.546, 0.957, false, true)
    addSideDetails(body, f, s)
  }
}

// Segmented at both door jambs so the rub strip follows each door independently.
function rubStrip(
  g: T.Group,
  f: Finish,
  s: number,
  a: number,
  b: number,
  start = false,
  end = false,
) {
  const p = (u: number, v: number) => {
    const q = v * 2 - 1
    const x = mix(a + (start ? 0.022 : 0) * q * q, b - (end ? 0.023 : 0) * q * q, u)
    const y = 0.462 + 0.011 * x + 0.024 * q
    const d =
      0.001 +
      0.011 * Math.sqrt(Math.max(0, 1 - q * q)) * smooth(a, a + 0.014, x) * smooth(b, b - 0.014, x)
    return point(x, y, s, d)
  }
  patch(g, 'Rub strip', f.paint, Math.ceil(90 * (b - a)), 13, p, s < 0)
  for (const j of [0, 1]) sweep(g, 'Moulding joint', f.dark, 0.00062, (t) => p(t, j))
}

export function buildSkirts(car: T.Group, f: Finish) {
  const skirts = new T.Group()
  skirts.name = 'Circuit sills'
  car.add(skirts)
  for (const s of [-1, 1]) {
    const outer = (u: number, t: number) => {
      const x = mix(-0.974, 0.974, u)
      const skirt = 0.011 + 0.017 * (u ** 5 + (1 - u) ** 4)
      return point(x, mix(0.12, 0.206, t), s, skirt * (1 - t) + 0.012 * Math.sin(t * PI))
    }
    patch(skirts, 'Track skirt', f.paint, 84, 20, outer, s < 0)
    patch(
      skirts,
      'Split sill',
      f.dark,
      80,
      6,
      (u, v) => outer(u, 0).add(V(0, -0.006 * smooth(0.72, 1, v), s * mix(-0.051, 0.018, v))),
      s > 0,
    )
    for (const a of [0, 1])
      patch(skirts, 'Skirt return', f.dark, 12, 4, (u, v) =>
        outer(a, u).add(V(0, 0, -s * v * 0.041)),
      )
  }
  return (on: boolean) => {
    skirts.visible = on
  }
}
