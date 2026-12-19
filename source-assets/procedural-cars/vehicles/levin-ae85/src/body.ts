import * as T from 'three'
import {
  V,
  add,
  mix,
  patch,
  sweep,
  spline,
  smooth,
  clamp,
  PI,
  bell,
  tex,
  mat,
  type Finish,
} from './geometry'
import { createDoorTrim } from './cabin'
import { addHandle, addMirror, addBadge, addFuelDoor } from './trim'

// All dimensions in metres. The origin is halfway between axle centres.
export const AXLE = 1.2,
  FRONT = -1.72,
  REAR = 1.835,
  STEP = 0.218,
  RADIUS = 0.331
const HUB = 0.294
// x, body half-width, top of shoulder and width at the hood or window joint.
const STATIONS = [
  [FRONT, 0.788, 0.709, 0.691],
  [-1.56, 0.792, 0.731, 0.694],
  [-1.2, 0.794, 0.779, 0.703],
  [-0.87, 0.79, 0.818, 0.711],
  [-0.656, 0.786, 0.84, 0.715],
  [-0.03, 0.785, 0.861, 0.714],
  [0.537, 0.787, 0.88, 0.713],
  [0.923, 0.791, 0.894, 0.709],
  [1.2, 0.794, 0.906, 0.706],
  [1.55, 0.793, 0.922, 0.7],
  [1.71, 0.794, 0.927, 0.695],
  [REAR, 0.795, 0.932, 0.691],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
export const baseY = (x: number) =>
  0.15 - 0.019 * smooth(-1.531, FRONT, x) + 0.042 * smooth(1.531, REAR, x)
export const band = (x: number) => 0.38 + (0.018 * (x - FRONT)) / (REAR - FRONT)
const stripe = (x: number) => band(x) + 0.056 - (0.001 * (x - FRONT)) / (REAR - FRONT)
const crease = (x: number) =>
  band(x) + 0.12 - (0.002 * (x - FRONT)) / (REAR - FRONT) + 0.011 * smooth(-1.458, FRONT, x)
const TAIL = [
  [0.192, 0.727],
  [0.227, 0.761],
  [0.336, 0.789],
  [0.398, 0.793],
  [0.453, 0.795],
  [0.516, 0.788],
  [0.522, 0.782],
  [0.55, 0.773],
  [0.66, 0.771],
  [0.752, 0.786],
  [0.851, 0.777],
  [0.91, 0.748],
  [0.932, 0.691],
]
const NOSE = [
  [0.131, 0.696],
  [0.168, 0.736],
  [0.224, 0.767],
  [0.33, 0.782],
  [0.38, 0.789],
  [0.436, 0.791],
  [0.5, 0.787],
  [0.506, 0.78],
  [0.55, 0.773],
  [0.62, 0.77],
  [0.668, 0.753],
  [0.695, 0.727],
  [0.709, 0.691],
]
export function skin(x: number, y: number) {
  const w = spline(STATIONS, x),
    h = topY(x)
  const edge = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - HUB)) - RADIUS
  const lip = 0.018 * (1 - smooth(0.013, 0.05, edge)) + 0.004 * bell(edge, 0.009, 0.011)
  const t = clamp((y - crease(x)) / (h - crease(x)))
  const side =
    w - 0.013 * smooth(0.456, 0.24, y) - 0.035 * smooth(0.23, 0.137, y) + 0.006 * bell(y, 0.183, 0.013)
  const shoulder = (w - topZ(x)) * (0.067 * t + 0.55 * t * t + 0.383 * t ** 12)
  const fold =
    -0.004 * smooth(crease(x) - 0.005, crease(x) + 0.008, y) * (1 - t) +
    0.002 * bell(y, h - 0.091, 0.017)
  const z = side + lip - shoulder + fold
  const front = spline(NOSE, y - (h - 0.709) * smooth(0.53, h, y))
  const rear = spline(TAIL, y - (h - 0.932) * smooth(0.66, h, y))
  return mix(mix(z, front, smooth(-1.564, FRONT, x)), rear, smooth(1.59, REAR, x))
}
export const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const DOOR = [
  [0, -0.62, 0.417],
  [0.018, -0.65, 0.451],
  [0.08, -0.667, 0.467],
  [0.39, -0.672, 0.49],
  [0.73, -0.664, 0.515],
  [1, -0.656, 0.537],
]
const edgeX = (end: number, t: number) => spline(DOOR, t, end + 1)
export const doorSurface = (u: number, t: number, s: number) => {
  const x = mix(edgeX(0, t), edgeX(1, t), u)
  return point(x, mix(STEP, topY(x), t), s)
}
type Face = (u: number, v: number) => T.Vector3
// Solve the three height intersections independently on every curved panel.
// This keeps the break between the colour options level across the doors and wheel arches.
function cladding(g: T.Group, f: Finish, s: number, face: Face, res: number) {
  const samples = new Map<number, number[]>()
  function cuts(u: number) {
    if (samples.has(u)) return samples.get(u)!
    const values = [0]
    const a = face(u, 0)
    for (const level of [band, stripe, crease]) {
      let l = values.at(-1)!,
        r = 1
      if (a.y < level(a.x))
        for (let j = 0; j < 18; j++) {
          const t = (l + r) * 0.5,
            p = face(u, t)
          if (p.y > level(p.x)) r = t
          else l = t
        }
      values.push(l)
    }
    values.push(1)
    samples.set(u, values)
    return values
  }
  const onBumper = Math.abs(face(0.5, 0).x) > AXLE
  for (const [i, name, m, n] of [
    [0, 'Rocker', onBumper ? f.dark : f.lower, 18],
    [1, 'Side crease', onBumper ? f.dark : f.paint, 5],
    [2, 'Midline', onBumper ? f.dark : f.paint, 10],
    [3, 'Bodywork', f.paint, 45],
  ] as const) {
    if ([0, 0.25, 0.5, 0.75, 1].every((t) => cuts(t)[i + 1] === cuts(t)[i])) continue
    patch(
      g,
      name,
      m,
      res,
      n,
      (u, v) => {
        const c = cuts(u)
        return face(u, mix(c[i], c[i + 1], i === 3 ? 1 - (1 - v) ** 1.34 : v))
      },
      s < 0,
    )
  }
}
// The moulding is made of three pieces. Each end is trimmed to the local
// door seam, so the centre strip can move with the door.
function rubStrip(g: T.Group, f: Finish, s: number, section: -1 | 0 | 1) {
  const height = (x: number) => band(x) + 0.039
  const edges = (i: number, v: number) => {
    let x = i === 0 ? -0.67 : 0.49
    for (let n = 0; n < 4; n++) x = edgeX(i, (height(x) + v - STEP) / (topY(x) - STEP))
    return x
  }
  const trim = (u: number, v: number) => {
    const dy = 0.051 * (v - 0.5)
    const inset = 0.012 * (2 * v - 1) ** 8
    const left = section === -1 ? -0.848 + inset : edges(section === 1 ? 1 : 0, dy) + 0.004
    const right = section === 1 ? 0.85 - inset : edges(section === -1 ? 0 : 1, dy) - 0.004
    const x = mix(left, right, u)
    const rise = 0.009 * smooth(0, 0.084, v) * smooth(1, 0.926, v)
    const cap = Math.min(1, (right - left) * Math.min(u, 1 - u) * 125)
    return point(x, height(x) + dy, s, 0.0004 + rise * cap - 0.0013 * bell(v, 0.18, 0.039))
  }
  patch(g, 'SR side moulding', f.dark, section === 0 ? 122 : 40, 18, trim, s < 0)
  sweep(g, 'Lower moulding cut', f.seal, 0.00135, (u) => trim(u, 0.18))
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const face = (u: number, v: number) => doorSurface(u, v, s)
  cladding(g, f, s, face, 82)
  for (const j of [0, 1]) {
    const seam = (v: number) => face(j, v)
    sweep(g, 'Door shutline', f.seal, 0.0027, seam, 79)
    patch(g, 'Door return', f.paint, 67, 4, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z, s * 0.726, v)
      p.x += (j ? -0.017 : 0.017) * v
      return p
    })
  }
  patch(g, 'Door cap', f.dark, 51, 8, (u, v) => {
    const p = face(u, 1)
    return p.lerp(V(p.x, p.y - 0.028, s * 0.705), v)
  })
  patch(g, 'Door flange', f.lower, 52, 4, (u, v) => {
    const p = face(u, 0)
    p.z = mix(p.z, 0.735 * s, v)
    return p
  })
  sweep(g, 'Door joint', f.seal, 0.0027, (t) => face(t, 0))

  rubStrip(g, f, s, 0)
  addHandle(g, f, s)
  addMirror(g, f, s)
  createDoorTrim(g, f, s)
}
function fenders(g: T.Group, f: Finish, s: number) {
  const front = -AXLE - RADIUS,
    rear = AXLE + RADIUS
  for (const [start, end] of [
    [FRONT, front],
    [rear, REAR],
  ]) {
    cladding(
      g,
      f,
      s,
      (u, v) => {
        const x = mix(start, end, u)
        return point(x, mix(baseY(x), topY(x), v), s)
      },
      38,
    )
  }

  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), HUB + RADIUS * Math.sin(PI * u), s)
    const outline = (u: number, v: number) => {
      const p = arch(u)
      return point(p.x, mix(p.y, topY(p.x), v), s)
    }
    // Separate slivers under the band so the wheel openings remain circular.
    let t0 = 0.065,
      t1 = 0.917
    for (let j = 0; j < 5; j++) {
      t0 = Math.asin((band(arch(t0).x) - HUB) / RADIUS) / PI
      t1 = 1 - Math.asin((band(arch(t1).x) - HUB) / RADIUS) / PI
    }
    const spans = [0, t0, t1, 1]
    for (const height of [stripe, crease]) {
      let a = 0.17,
        b = 0.81
      for (let i = 0; i < 5; i++) {
        a = Math.asin((height(arch(a).x) - HUB) / RADIUS) / PI
        b = 1 - Math.asin((height(arch(b).x) - HUB) / RADIUS) / PI
      }
      spans.push(a, b)
    }
    // Continue the black bumper up to the stamped edge of the wheel arch.
    if (axle < 0) t0 = spans[6]
    else t1 = spans[7]
    spans.sort((a, b) => a - b)
    for (let k = 1; k < spans.length; k++) {
      const a = spans[k - 1],
        b = spans[k]
      cladding(g, f, s, (u, v) => outline(mix(a, b, u), v), Math.ceil((b - a) * 142))
    }
    const seam = (t: number) => {
      if (t < 0.09) return point(axle - RADIUS, mix(baseY(axle - RADIUS), HUB, t / 0.09), s)
      if (t > 0.91) return point(axle + RADIUS, mix(HUB, baseY(axle + RADIUS), (t - 0.91) / 0.09), s)
      return arch((t - 0.09) / 0.82)
    }
    for (const [a, b, m] of [
      [0, 0.09 + 0.82 * t0, axle < 0 ? f.dark : f.lower],
      [0.09 + 0.82 * t0, 0.09 + 0.82 * t1, f.paint],
      [0.09 + 0.82 * t1, 1, axle > 0 ? f.dark : f.lower],
    ] as const) {
      const n = b - a > 0.5 ? 97 : 26
      const rim = (u: number) => seam(mix(a, b, u))
      sweep(g, 'Pressed rim', m, 0.003, rim, n)
      patch(g, 'Folded lip', m, n, 3, (u, v) => rim(u).add(V(0, 0, -s * 0.007 * v)))
    }
    patch(g, 'Wheelhouse', f.seal, 149, 3, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z - 0.0069 * s, 0.555 * s, v)
      return p
    })
    patch(g, 'Wheel tub', f.seal, 112, 8, (u, v) => {
      const p = arch(u)
      return V(p.x, mix(0.16, p.y, v), 0.556 * s)
    })
    // The flap is recessed behind the lip, with a slight kick at its foot.
    const guard = (u: number, v: number) => {
      const x = axle + RADIUS - 0.008 + 0.037 * (1 - v) ** 2
      const y = 0.099 + 0.203 * v + 0.009 * (2 * u - 1) ** 14
      return V(x + 0.007 * u, y, mix(0.607, 0.779 + 0.024 * v, u) * s)
    }
    patch(g, 'Splash guard', f.dark, 12, 14, guard)
    sweep(g, 'Splash guard edge', f.dark, 0.003, (t) => guard(1, t))
    sweep(g, 'Rubber welt', f.dark, 0.0027, (t) => guard(t, 0))
    const marking = mat(0xc3c9d1, 0.04, 0.63)
    marking.name = 'LEVIN flap decal'
    marking.map = tex(384, 80, (c) => {
      c.font = 'italic 900 74px sans-serif'
      c.fillStyle = '#ffffff'
      c.textAlign = 'center'
      c.translate(192, 67)
      c.scale(366 / c.measureText('LEVIN').width, 1)
      c.fillText('LEVIN', 0, 0)
    })
    marking.alphaTest = 0.5
    patch(g, 'Flap label', marking, 20, 4, (u, v) =>
      guard(0.64 + s * (0.5 - u) * 0.473, 0.058 + 0.082 * v).add(V(0.001, 0, 0)),
    )
  }
  for (const [x, y] of [
    [FRONT, front],
    [-AXLE + RADIUS, AXLE - RADIUS],
    [rear, REAR],
  ]) {
    patch(g, 'Rocker underside', Math.abs((x + y) / 2) > AXLE ? f.dark : f.lower, 45, 5, (u, v) => {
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
  add(body, 'Floor pan', new T.BoxGeometry(1.73, 0.062, 1.432), f.dark, 0.019, 0.171)
  add(body, 'Toe board', new T.BoxGeometry(0.055, 0.53, 1.366), f.seal, -0.686, 0.461)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.204, 0.46, 1.11), f.seal, 1.386, 0.447)
  for (const s of [1, -1]) {
    fenders(body, f, s)
    patch(
      body,
      'Sill',
      f.lower,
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
      cladding(
        body,
        f,
        s,
        (u, v) => {
          const x = i ? mix(edgeX(i, v), flank, u) : mix(flank, edgeX(i, v), u)
          return point(x, mix(STEP, topY(x), v), s)
        },
        35,
      )
      const jamb = (v: number) => doorSurface(i, v, s)
      patch(body, 'Door jamb', f.paint, 68, 6, (u, v) => {
        const p = jamb(u)
        p.z = mix(p.z, 0.641 * s, v)
        p.x += (i ? 0.017 : -0.017) * v
        p.y -= 0.037 * v * u ** 6
        return p
      })
      patch(body, 'Jamb return', f.dark, 53, 4, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (i ? 0.017 : -0.017), flank, v), p.y - 0.037 * u ** 6, 0.642 * s)
      })
      sweep(body, 'Jamb seal', f.seal, 0.009, (u) => jamb(u).setZ(0.697 * s))
    }
    patch(body, 'Threshold', f.lower, 66, 6, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.183, 0.654 * s), v)
    })
    sweep(body, 'Scuff plate', f.dark, 0.011, (u) => V(mix(-0.55, 0.4, u), 0.21, 0.705 * s))
    for (const outer of [FRONT, REAR]) {
      const axis = Math.sign(outer) * AXLE
      let inner = outer
      for (let i = 0; i < 5; i++)
        inner = axis + Math.sign(outer) * Math.sqrt(RADIUS ** 2 - (crease(inner) - HUB) ** 2)
      sweep(body, 'Cover joint', f.seal, 0.002, (u) => {
        const x = mix(inner, outer, u)
        return point(x, crease(x), s, 0.001)
      })
    }
    for (const section of [-1, 1] as const) rubStrip(body, f, s, section)
    addBadge(body, f, s)
    if (s === -1) addFuelDoor(body, f, s)
  }
}
