import * as T from 'three'
import { V, PI, bell, clamp, mix, smooth, spline, patch, sweep, oval, mat } from '../../../shared/geometry'
import type { Finish } from '../../../shared/finish'
const NOSE = -2.265,
  TAIL = 2.18
// Stations, in metres. Centreline height, crown, half beam, shoulder height.
const stations = [
  [NOSE, 0.301, 0.322, 0.884, 0.272],
  [-2.17, 0.361, 0.395, 0.917, 0.303],
  [-2.04, 0.438, 0.523, 0.95, 0.354],
  [-1.87, 0.521, 0.657, 0.982, 0.411],
  [-1.68, 0.59, 0.752, 0.995, 0.47],
  [-1.46, 0.639, 0.794, 0.998, 0.514],
  [-1.31, 0.661, 0.796, 0.998, 0.53],
  [-1.13, 0.686, 0.775, 0.988, 0.562],
  [-0.88, 0.703, 0.713, 0.948, 0.601],
  [-0.65, 0.71, 0.681, 0.921, 0.604],
  [-0.15, 0.737, 0.672, 0.903, 0.594],
  [0.35, 0.771, 0.699, 0.915, 0.611],
  [0.63, 0.79, 0.736, 0.949, 0.643],
  [0.98, 0.779, 0.8, 0.995, 0.65],
  [1.3, 0.766, 0.859, 1.03, 0.647],
  [1.52, 0.764, 0.875, 1.033, 0.632],
  [1.83, 0.794, 0.867, 1.017, 0.603],
  [2.05, 0.821, 0.847, 0.994, 0.564],
  [TAIL, 0.84, 0.823, 0.973, 0.521],
]
const width = (x: number) => spline(stations, x, 3)
const crest = (x: number) => spline(stations, x, 2)
const belt = (x: number) => spline(stations, x, 4)
const taper = (x: number, z: number) =>
  x +
  (0.153 * z * z + 0.037 * z + 0.03 * smooth(0.85, 1, z)) * Math.pow(clamp((-x - 1.735) / 0.53), 1.38)
const wheelGap = (x: number) => {
  const front = x < 0,
    offset = Math.abs(x - (front ? -1.37 : 1.36)),
    r = front ? 0.369 : 0.391
  return (front ? 0.335 : 0.354) + Math.sqrt(Math.max(0, r * r - offset * offset))
}
const cut = (x: number) =>
  x < -1.37 + 0.369
    ? 0.142
    : x < 0.969
      ? 0.318 + 0.039 * clamp((x + 0.98) * 0.52)
      : 0.47 + 0.03 * smooth(1.76, 2.18, x)
const under = (x: number) => (x < -0.99 ? 0.106 : x < 0.98 ? 0.111 : 0.15 + 0.04 * smooth(1.75, 2.18, x))
const centerY = (x: number) => spline(stations, x, 1)
const pointHeight = (x: number, z: number) => {
  const half = width(x),
    q = clamp(z / (half * 0.8))
  const a = centerY(x),
    b = crest(x)
  const c = smooth(0.34, 1, q)
  const delta = a + (b - a) * (q * q * 0.16 + 0.84 * c)
  const front = 1 - smooth(-1.14, -0.75, x)
  const centerRidge = 0.027 * bell(z, 0, 0.065) * front * (1 - smooth(-2.25, -1.58, x))
  const shoulder = 0.023 * bell(q, 0.55, 0.135) * front * smooth(-2.3, -1.9, x)
  return delta + centerRidge - shoulder
}
export const top = (x: number, z: number, s: number, extra = 0) => {
  const a = Math.abs(z),
    w = width(x)
  let h = pointHeight(x, a)
  if (a > w * 0.8) {
    const t = clamp((a / w - 0.8) / 0.2)
    h = belt(x) + (crest(x) - belt(x)) * Math.sqrt(1 - t * t)
  }
  return V(taper(x, a / w), h + extra, s * a)
}
const sideZ = (x: number, y: number) => {
  const w = width(x),
    up = crest(x),
    h = belt(x)
  if (y >= h) return w * (0.8 + 0.2 * Math.sqrt(Math.max(0, 1 - ((y - h) / (up - h)) ** 2)))
  const waist =
    (0.038 + 0.023 * bell(x, 0, 0.74)) * ((h - y) / 0.4) ** 2 +
    0.009 * bell(y, 0.436, 0.116) * bell(x, -0.02, 0.76)
  return w - waist - 0.11 * smooth(1.78, 2.18, x) * clamp((0.5 - y) / 0.31) ** 1.65
}
const side = (x: number, y: number, s: number, extra = 0) => {
  const w = sideZ(x, y)
  return V(taper(x, w / width(x)), y, s * (w + extra))
}
function skins(body: T.Group, f: Finish, s: number) {
  const { paint, dark, carbon, seal, chrome } = f
  const cuts = [NOSE, -1.739, -1.001, 0.969, 1.751, TAIL]
  function getStart(x: number) {
    const h = cut(x)
    return x < -1.735 ? mix(0.286, h, smooth(NOSE, -2.16, x)) : h
  }
  // Join the roof of each fender to a quarter-elliptical shoulder.
  patch(
    body,
    'Clamshell • crown',
    paint,
    200,
    55,
    (u, t) => {
      const x = mix(NOSE, TAIL, u)
      return top(x, t * width(x) * 0.8, s)
    },
    s > 0,
  )
  for (let k = 0; k < 5; k++) {
    const isArch = k === 1 || k === 3
    const a = cuts[k],
      b = cuts[k + 1]
    const X = (u: number) => mix(a, b, isArch ? 0.5 - 0.5 * Math.cos(PI * u) : u)
    const bottom = (u: number) => (isArch ? wheelGap(X(u)) : getStart(X(u)))
    const n = isArch ? 84 : Math.max(35, Math.ceil((b - a) * 42))
    const shell = (u: number, t: number) => {
      const x = X(u),
        y = mix(crest(x), bottom(u), t * t)
      return side(x, y, s)
    }
    patch(body, isArch ? 'Wheel arch' : 'Clamshell • side', paint, n, 38, shell, s > 0)
    if (isArch) {
      const start = X(0),
        end = X(1)
      const curve = (u: number) => {
        const x = X(u)
        return side(x, bottom(u), s)
      }
      patch(body, 'Inner radius', paint, n, 3, (u, t) => curve(u).add(V(0, 0, -s * t * 0.019)), s > 0)
      patch(
        body,
        'Wheel liner',
        seal,
        n,
        5,
        (u, t) => curve(u).add(V(0, 0.007 * t, -s * (0.017 + t * 0.384))),
        s > 0,
      )
      sweep(body, 'Rolled arch', paint, 0.005, curve, n)
      for (const [x, sign] of [
        [start, -1],
        [end, 1],
      ]) {
        patch(body, 'Sill end', dark, 6, 4, (u, v) =>
          side(x, mix(under(x), Math.max(getStart(x), wheelGap(x)), u), s).add(
            V(sign * 0.008, 0, -s * 0.33 * v),
          ),
        )
      }
    } else {
      const lower = k === 0 ? paint : carbon
      patch(
        body,
        'Rocker',
        lower,
        n,
        14,
        (u, v) => {
          const x = X(u),
            y = mix(bottom(u), under(x), v)
          if (k === 0) {
            const p = side(x, y, s)
            p.x += v * 0.013
            p.z -= s * v * 0.017
            return p
          }
          return side(x, y, s)
        },
        s > 0,
      )
      if (k > 0) sweep(body, 'Belt seam', seal, 0.005, (u) => side(X(u), bottom(u), s, 0.002), n)
    }
  }
  // Covers visible below the body but behind the wheel rims.
  patch(
    body,
    'Wheel-well backing',
    seal,
    94,
    9,
    (u, v) => {
      const x = mix(-2.13, 2.095, u)
      return V(x, mix(0.094, Math.min(pointHeight(x, 0.576) - 0.068, 0.571), v), s * 0.576)
    },
    s < 0,
  )
  patch(
    body,
    'Floor',
    seal,
    60,
    2,
    (u, v) =>
      V(mix(-2.06, 2.16, u), 0.113 + smooth(1.72, 2.16, mix(-2.06, 2.16, u)) * 0.069, v * s * 0.68),
    s < 0,
  )
  // Carbon tunnel with a raised airfoil lip.
  const zSkirt = (x: number, y: number) => sideZ(x, y) + 0.021
  patch(
    body,
    'Side splitter',
    carbon,
    48,
    8,
    (u, v) => {
      const x = mix(-1.015, 0.975, u)
      return V(x, 0.108 + 0.014 * Math.sin(v * PI), s * mix(0.702, zSkirt(x, 0.25) + 0.023, v))
    },
    s > 0,
  )
  sweep(body, 'Sill • edge', carbon, 0.014, (u) => {
    const x = mix(-1.007, 0.966, u)
    return V(x, 0.11, s * (zSkirt(x, 0.25) + 0.02))
  })
  const vent = (u: number, v: number) => {
    const x = mix(-0.905 + 0.135 * (1 - v) ** 2, 0.628 - 0.365 * (1 - v), u)
    const head = 0.298 + 0.032 * u - 0.114 * Math.exp(-u * 20)
    const y = mix(head, 0.149 + 0.012 * u + 0.02 * bell(u, 0, 0.057), v)
    const distance = (0.006 + 0.016 * (1 - v) + 0.041 * v) * smooth(-1, -0.68, x)
    return side(x, y, s, distance)
  }
  patch(body, 'Door intake', seal, 62, 9, vent, s > 0)
  patch(
    body,
    'Inner rocker reflection',
    carbon,
    56,
    12,
    (u, v) => {
      const p = vent(u, 0.44 + v * 0.51)
      p.z += s * (0.004 + 0.006 * Math.sin(v * PI))
      return p
    },
    s > 0,
  )
  patch(
    body,
    'Raised intake blade',
    carbon,
    60,
    10,
    (u, v) => {
      const p = vent(u, 0)
      p.y += v * 0.031
      p.z += s * (0.006 + 0.015 * Math.sin(PI * v) - v * 0.008)
      return p
    },
    s < 0,
  )
  patch(
    body,
    'Sill floor return',
    carbon,
    48,
    4,
    (u, v) => {
      const x = mix(-1.015, 0.975, u)
      return V(x, 0.104 + v * 0.019, s * (zSkirt(x, 0.25) + 0.026 - v * 0.017))
    },
    s < 0,
  )
  sweep(body, 'Sill highlight', carbon, 0.009, (u) => vent(u, 1))
  for (const t of [0, 1]) sweep(body, 'Aperture lip', carbon, 0.009, (v) => vent(t, v))
  // Door cuts and latch.
  for (const back of [false, true]) {
    const x0 = back ? 0.365 : -0.984
    const door = (t: number) => {
      const x = x0 + (back ? 0.105 : 0.143) * t
      const y = mix(cut(x) + 0.003, back ? 0.702 : 0.69, t)
      return side(x, y, s, 0.002)
    }
    sweep(body, 'Door shutline', seal, 0.00225, door)
  }
  const lock = side(0.368, 0.593, s, 0.004)
  oval(body, 'Lock surround', chrome, lock, 0.016, 0.016, 0.004)
  oval(body, 'Lock', dark, lock.clone().add(V(0, 0, 0.005 * s)), 0.009, 0.009, 0.002)
  const sideLight = side(-0.835, 0.541, s, 0.002)
  oval(body, 'Indicator bezel', chrome, sideLight, 0.058, 0.024, 0.008)
  oval(
    body,
    'Side indicator',
    mat(0xffc284, 0.36, 0.2),
    sideLight.clone().add(V(0, 0, s * 0.006)),
    0.049,
    0.018,
    0.006,
  )
  sweep(body, 'Quarter seam', seal, 0.0023, (t) => top(-0.841 + 0.129 * t, 0.759 - 0.067 * t, s, 0.004))
  sweep(body, 'Door shoulder seam', seal, 0.0023, (t) =>
    top(0.469 - 0.09 * t, 0.736 - 0.036 * t, s, 0.004),
  )
  const latch = side(0.472, 0.632, s, 0.007)
  oval(body, 'Latch', seal, latch, 0.017, 0.045, 0.007).rotation.z = -0.23
  oval(
    body,
    'Pull',
    chrome,
    latch.clone().add(V(-0.006, 0.004, 0.006 * s)),
    0.008,
    0.035,
    0.008,
  ).rotation.z = -0.24
  // Air channels that lead from the doors to the rear deck.
  patch(
    body,
    'Flank intake',
    seal,
    36,
    14,
    (u, v) => {
      const x = 0.84 + u * 0.41 + 0.09 * v,
        z = 0.627 + v * 0.171
      return top(x, z, s, 0.005 + 0.042 * Math.sin(v * PI) * u)
    },
    s > 0,
  )
  const scoop = (u: number, v: number) => {
    const z = 0.61 + v * 0.206
    const x = 0.91 + 0.104 * v + u * 0.47
    return top(x, z, s, 0.002 + 0.059 * Math.sin(PI * v) ** 0.62 * (1 - u) ** 0.87)
  }
  patch(body, 'Shoulder scoop', paint, 36, 20, scoop, s > 0)
  patch(
    body,
    'Scoop inlet',
    dark,
    26,
    4,
    (u, v) => {
      const p = scoop(0, u)
      p.y -= 0.055 * v * Math.sin(u * PI) ** 0.62
      return p
    },
    s < 0,
  )
  for (const v of [0.4, 0.72]) sweep(body, 'Inlet divider', chrome, 0.004, (t) => scoop(t * 0.32, v))
}
export function createBody(body: T.Group, f: Finish) {
  for (const s of [-1, 1]) skins(body, f, s)
  const { carbon, dark, seal } = f
  // Closure and engine lid.
  patch(
    body,
    'Tail closure',
    dark,
    60,
    30,
    (u, v) => {
      const y = mix(0.19, 0.84, v)
      const z = (2 * u - 1) * sideZ(TAIL, y)
      return V(TAIL, Math.min(y, top(TAIL, Math.abs(z), 1).y), z)
    },
    true,
  )
  const lid = (u: number, v: number) => {
    const x = 0.642 + u * 1.348
    return top(x, (v * 2 - 1) * (0.422 + 0.064 * Math.sin(u * PI)), v > 0.5 ? 1 : -1, 0.004)
  }
  patch(body, 'Engine deck', carbon, 70, 50, lid, true)
  for (const s of [-1, 1]) {
    sweep(body, 'Bonnet cut', seal, 0.0024, (t) =>
      top(0.633 + t * 1.42, 0.539 + 0.012 * Math.sin(t * PI), s, 0.004),
    )
    for (let j = 0; j < 9; j++) {
      const x = 1.123 + j * 0.084
      patch(
        body,
        'Engine cooling slots',
        seal,
        18,
        3,
        (u, v) => top(x + 0.051 * v + 0.025 * u, 0.098 + u * 0.29, s, 0.011),
        s < 0,
      )
      patch(
        body,
        'Engine louvres',
        carbon,
        20,
        5,
        (u, v) =>
          top(
            x + 0.046 * v + 0.025 * u,
            0.095 + u * 0.298,
            s,
            0.013 + 0.021 * (1 - v) * Math.sin(u * PI) ** 0.3,
          ),
        s < 0,
      )
    }
  }
  const ridge = mat(0x20252a, 0.45, 0.28)
  sweep(body, 'Deck spine', ridge, 0.012, (t) => top(1.004 + 0.965 * t, 0, 1, 0.017))
}
export { NOSE, width, side, sideZ, crest }
