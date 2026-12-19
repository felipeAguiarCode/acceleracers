import * as T from 'three'
import { V, add, bell, clamp, mix, patch, smooth, spline, sweep, type Finish, PI } from './geometry'
import { addScript, addHandle, addMirror, addRepeater } from './trim'
import { createDoorTrim } from './cabin'

// X, lower belt width, height of crease, fender crown height, crown half width.
const STATIONS = [
  [-1.68, 0.781, 0.643, 0.721, 0.625],
  [-1.52, 0.788, 0.661, 0.748, 0.632],
  [-1.25, 0.791, 0.676, 0.779, 0.65],
  [-0.96, 0.79, 0.681, 0.803, 0.65],
  [-0.62, 0.788, 0.687, 0.822, 0.659],
  [-0.42, 0.782, 0.691, 0.831, 0.683],
  [-0.19, 0.776, 0.697, 0.839, 0.713],
  [0.112, 0.775, 0.705, 0.84, 0.716],
  [0.49, 0.779, 0.718, 0.85, 0.717],
  [0.76, 0.788, 0.728, 0.868, 0.712],
  [1.03, 0.803, 0.739, 0.889, 0.704],
  [1.28, 0.805, 0.743, 0.9, 0.696],
  [1.48, 0.804, 0.741, 0.895, 0.681],
  [1.72, 0.8, 0.731, 0.868, 0.671],
  [1.93, 0.784, 0.716, 0.836, 0.654],
  [2.022, 0.757, 0.7, 0.806, 0.628],
]
const FRONT = -1.1525,
  REAR = 1.1525,
  R = 0.35
export const crownY = (x: number) => spline(STATIONS, x, 3)
export const crownW = (x: number) => spline(STATIONS, x, 4)
export const crease = (x: number) => spline(STATIONS, x, 2)
export function sill(x: number) {
  return (
    0.163 +
    0.058 * smooth(-1.424, -1.545, x) +
    0.06 * smooth(1.379, 1.872, x) -
    0.013 * smooth(1.87, 2.022, x)
  )
}
export function backX(z: number, y: number) {
  return 2.047 - 0.045 * (Math.abs(z) / 0.76) ** 4 - 0.085 * Math.max(0, (0.44 - y) / 0.23) ** 2
}
export function skin(x: number, y: number, s: number, extra = 0) {
  const h = crease(x)
  const alpha = clamp((y - h) / (crownY(x) - h))
  const d = clamp((h - y) / (h - sill(x)))
  const w = spline(STATIONS, x)
  const foot = smooth(1.58, 1.98, x)
  const delta = Math.hypot(Math.abs(x) - REAR, Math.max(y - 0.311, 0)) - R
  const arch = 0.027 * (1 - smooth(0.001, 0.053, delta)) * (1 - smooth(0.006, 0.025, -delta))
  const edge = 1 - smooth(0.712, 0.808, Math.abs(x))
  const belt = edge * (0.004 * bell(y, 0.317, 0.009) - 0.004 * bell(y, 0.306, 0.006))
  const lower =
    w + 0.012 * Math.sin(d * PI) - 0.012 * d - 0.024 * d * d - 0.06 * Math.pow(d, 5) - 0.021 * foot * d
  const side =
    alpha > 0 ? mix(w, crownW(x), 0.387 * alpha + 0.613 * (1 - Math.sqrt(1 - alpha * alpha))) : lower
  const z = side + arch + belt + extra
  return V(mix(x, backX(side, y), smooth(1.79, 2.022, x)), y, s * z)
}
export const crown = (x: number, s: number) => skin(x, crownY(x), s)
const leading = (t: number) => -0.346 + 0.174 * Math.pow(t, 6)
const trailing = (t: number) => 0.775 + 0.036 * t
export function doorLower(t: number, u: number, s: number) {
  const a = -0.349 + 0.003 * t
  const b = 0.613 + 0.162 * t ** 0.65
  const x = mix(a, b, u)
  return skin(x, mix(0.257, crease(x), t), s)
}
export function doorTop(t: number, u: number, s: number) {
  const x = mix(leading(t), trailing(t), u)
  return skin(x, mix(crease(x), crownY(x), 1 - (1 - t) ** 2), s)
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const { paint, seal, chrome } = f
  patch(g, 'Door outer', paint, 42, 26, (u, v) => doorLower(v, u, s), s < 0)
  patch(g, 'Door shoulder', paint, 44, 22, (u, v) => doorTop(v, u, s), s < 0)
  const edges = [
    (u: number) => doorLower(0, u, s),
    (u: number) => doorLower(u, 0, s),
    (u: number) => doorLower(u, 1, s),
    (u: number) => doorTop(u, 0, s),
    (u: number) => doorTop(u, 1, s),
    (u: number) => doorTop(1, u, s),
  ]
  for (const [i, line] of edges.entries()) {
    const inside = (u: number) => {
      const p = line(u)
      if (i === 0) p.y = 0.272
      if (i === 5) p.y = 0.806
      p.z = s * 0.693
      return p
    }
    patch(g, 'Folded door edge', paint, 38, 3, (u, v) => line(u).lerp(inside(u), v))
    if (i !== 5) sweep(g, 'Door shut line', seal, 0.0034, line, 54)
    sweep(g, 'Door inner seal', seal, 0.0064, inside, 26)
  }
  for (const u of [0, 1]) {
    const edge = (t: number) => (t < 0.68 ? doorLower(t / 0.68, u, s) : doorTop((t - 0.68) / 0.32, u, s))
    patch(g, 'Lining return', seal, 24, 3, (t, v) => {
      const p = edge(t)
      p.z = s * 0.699
      p.x = mix(p.x, u ? 0.71 : -0.264, v)
      return p
    })
  }
  sweep(g, 'Belt brightwork', chrome, 0.005, (t) => doorLower(0.134, t, s), 32)
  const anchor = skin(0.586, 0.713, s, 0.005)
  addHandle(g, f, s, anchor)
  createDoorTrim(g, f, s)
}
export function createBody(body: T.Group, f: Finish) {
  const { paint, seal, dark, chrome } = f
  add(body, 'Floor pan', new T.BoxGeometry(3.71, 0.1, 1.084), seal, 0.026, 0.19)
  add(body, 'Inner sill', new T.BoxGeometry(1.59, 0.071, 1.377), seal, 0, 0.204)
  add(body, 'Trunk floor', new T.BoxGeometry(1.318, 0.15, 1.16), dark, 1.307, 0.272)
  for (const s of [1, -1]) {
    function lower(a: number, b: number, base: (x: number) => number = sill) {
      patch(
        body,
        'Side panel',
        paint,
        32,
        33,
        (u, v) => {
          const x = mix(a, b, u)
          return skin(x, mix(base(x), crease(x), v), s)
        },
        s < 0,
      )
    }
    const upper = (a: number, b: number) => {
      patch(
        body,
        'Rolled fender',
        paint,
        84,
        24,
        (u, v) => {
          const x = mix(a, b, u)
          return skin(x, mix(crease(x), crownY(x), 1 - (1 - v) ** 2), s)
        },
        s < 0,
      )
    }
    lower(-1.68, FRONT - R)
    lower(FRONT + R, -0.51)
    lower(0.789, REAR - R)
    lower(REAR + R, 2.022)
    upper(-1.68, -0.51)
    upper(0.87, 2.022)
    for (const hub of [FRONT, REAR]) {
      const arch = (t: number) => skin(hub - R * Math.cos(t * PI), 0.311 + R * Math.sin(t * PI), s)
      patch(
        body,
        'Arch lip',
        paint,
        80,
        24,
        (u, v) => {
          const p = arch(u)
          return skin(p.x, mix(p.y, crease(p.x), v), s)
        },
        s < 0,
      )
      const left = hub - R,
        right = hub + R
      const opening = (t: number) => {
        if (t < 0.109) return skin(left, mix(sill(left), 0.311, t / 0.109), s)
        if (t > 0.891) return skin(right, mix(0.311, sill(right), (t - 0.891) / 0.109), s)
        return arch((t - 0.109) / 0.782)
      }
      const inner = (u: number, depth: number) => {
        const p = opening(u)
        p.z = s * Math.min(depth, Math.abs(p.z) - 0.012)
        return p
      }
      patch(body, 'Arch reveal', paint, 128, 2, (u, v) => opening(u).lerp(inner(u, 0.791), v))
      patch(body, 'Fender liner', seal, 128, 2, (u, v) => inner(u, 0.791).lerp(inner(u, 0.52), v))
      patch(body, 'Wheel well', seal, 128, 2, (u, v) => {
        const p = inner(u, 0.52)
        p.y = mix(0.147, p.y, v)
        return p
      })
      sweep(body, 'Rolled wheel opening', paint, 0.004, opening, 140)
      for (const x of [left, right]) {
        patch(body, 'Well return', seal, 16, 2, (u, v) => {
          const p = skin(x, mix(sill(x), 0.311, u), s)
          p.z = mix(p.z - 0.013 * s, 0.515 * s, v)
          p.x += Math.sign(x - hub) * 0.006
          return p
        })
      }
    }
    for (const [a, b] of [
      [-1.68, FRONT - R],
      [FRONT + R, REAR - R],
      [REAR + R, 2.022],
    ]) {
      patch(body, 'Lower return', paint, 95, 5, (u, v) => {
        const x = mix(a, b, u),
          p = skin(x, sill(x), s)
        p.z = mix(p.z, s * 0.49, v)
        p.y += v * 0.023
        return p
      })
    }
    patch(
      body,
      'Rocker',
      paint,
      64,
      12,
      (u, v) => {
        const x = mix(-0.51, 0.789, u)
        return skin(x, mix(sill(x), 0.257, v), s)
      },
      s < 0,
    )
    patch(body, 'Sill step', paint, 46, 8, (u, v) => {
      const p = doorLower(0, u, s)
      return p.lerp(V(p.x, 0.244, s * 0.619), v)
    })
    sweep(body, 'Sill scuff plate', chrome, 0.007, (t) => V(mix(-0.314, 0.61, t), 0.257, s * 0.703))
    for (const end of [0, 1]) {
      const jump = end ? 0.789 : -0.51
      patch(body, 'Lower jamb', paint, 14, 27, (u, v) => {
        const x = mix(jump, doorLower(v, end, s).x, u)
        return skin(x, mix(0.257, crease(x), v), s)
      })
      patch(body, 'Upper jamb', paint, 21, 27, (u, v) => {
        const x = mix(end ? 0.87 : jump, doorTop(v, end, s).x, u)
        return skin(x, mix(crease(x), crownY(x), 1 - (1 - v) ** 2), s)
      })
      const jamb = (t: number) =>
        t < 0.68 ? doorLower(t / 0.68, end, s) : doorTop((t - 0.68) / 0.32, end, s)
      patch(body, 'Door jamb', paint, 64, 5, (u, v) => {
        const p = jamb(u)
        return p.lerp(V(p.x + (end ? 0.019 : -0.019), p.y, s * 0.61), v)
      })
      patch(body, 'Jamb liner', seal, 64, 4, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (end ? 0.019 : -0.019), end ? 0.87 : -0.435, v), p.y, s * 0.61)
      })
      sweep(body, 'Door rubber', seal, 0.008, (t) => {
        const p = jamb(t)
        p.z = s * 0.692
        return p
      })
    }
    sweep(body, 'Rocker brightwork', chrome, 0.005, (t) => skin(mix(-0.747, -0.348, t), 0.316, s), 28)
    sweep(body, 'Rocker brightwork', chrome, 0.005, (t) => skin(mix(0.66, 0.746, t), 0.318, s), 14)
    addMirror(body, f, s, skin(-1.366, crownY(-1.366) - 0.002, s))
    addScript(body, f, s, skin(-0.545, 0.365, s, 0.006))
    addRepeater(body, f, s, skin(-1.613, 0.559, s, 0.005))
    if (s === -1) {
      const cap = (u: number, v: number) => skin(1.688 + u * 0.087, 0.78 + v * 0.062, s, 0.001)
      const power = (x: number) => Math.sign(x) * Math.abs(x) ** 0.44
      sweep(
        body,
        'Fuel door',
        dark,
        0.0026,
        (t) => cap(power(Math.cos(2 * PI * t)), power(Math.sin(2 * PI * t))),
        86,
      )
      const lock = cap(0.54, 0)
      add(
        body,
        'Fuel key',
        new T.CylinderGeometry(0.011, 0.011, 0.012, 18).rotateX(PI / 2),
        chrome,
        lock.x,
        lock.y,
        lock.z,
      )
    }
  }
  patch(body, 'Tail wall', paint, 92, 38, (u, v) => {
    const y = mix(0.21, 0.806, v)
    const z = (2 * u - 1) * Math.abs(skin(2.022, y, 1).z)
    return V(backX(z, y), y, z)
  })
}
