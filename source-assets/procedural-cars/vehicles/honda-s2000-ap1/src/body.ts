import { createDoorTrim } from './cabin'
import * as T from 'three'
import {
  V,
  tex,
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
export const AXLE = 1.2,
  FRONT = -1.575,
  REAR = 1.6
export const frontEdge = (u: number) => V(FRONT, 0.728 + 0.016 * (1 - u * u), 0.534 * u)
export const frontRidge = (s: number, t: number) =>
  V(FRONT, 0.728 + 0.039 * smooth(0, 1, t), s * mix(0.534, 0.668, t))
export const backEdge = (u: number) => V(REAR, 0.885 + 0.011 * (1 - u * u), 0.554 * u)
export const backRidge = (s: number, t: number) =>
  V(REAR, 0.885 - 0.009 * t, s * mix(0.554, 0.703, t))
// x, half beam, crown height, crown radius from centerline
const STATIONS = [
  [FRONT, 0.834, 0.767, 0.668],
  [-1.399, 0.85, 0.793, 0.679],
  [-1.194, 0.855, 0.813, 0.692],
  [-0.932, 0.852, 0.826, 0.69],
  [-0.677, 0.842, 0.833, 0.698],
  [-0.404, 0.83, 0.839, 0.714],
  [-0.221, 0.825, 0.844, 0.726],
  [-0.107, 0.823, 0.848, 0.731],
  [0.151, 0.824, 0.851, 0.731],
  [0.441, 0.828, 0.854, 0.731],
  [0.63, 0.844, 0.862, 0.729],
  [0.84, 0.858, 0.874, 0.725],
  [0.987, 0.865, 0.886, 0.716],
  [1.228, 0.871, 0.893, 0.707],
  [1.447, 0.863, 0.887, 0.703],
  [REAR, 0.852, 0.876, 0.703],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
export const baseY = (x: number) => 0.148 + 0.004 * smooth(0.86, 1.5, x)
export function skin(x: number, y: number, s: number, extra = 0) {
  const w = spline(STATIONS, x),
    hi = topY(x)
  const upper = clamp((y - 0.468) / (hi - 0.468))
  const bottom = clamp((0.468 - y) / (0.468 - baseY(x)))
  const dist = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - 0.316)) - 0.345
  const lip = 0.012 * smooth(0.051, 0.007, Math.abs(dist))
  const flare = smooth(0.63, 1.082, Math.abs(x))
  const curve = 1 - Math.sqrt(Math.max(0, 1 - upper ** mix(3.8, 3.01, flare)))
  const drop = 0.035 * bottom ** 2.2 + 0.009 * bottom ** 6
  // The AP1 has a knife-edge shoulder and a swept depression along the rocker.
  const line = 0.607 + 0.058 * (x + 1.575) + 0.022 * smooth(-0.64, -0.206, x)
  const relief =
    0.008 * smooth(0.088, 0.002, Math.abs(y - line)) * (1 - smooth(1.36, 1.58, Math.abs(x)))
  const undercut =
    0.026 *
    smooth(-0.743, -0.502, x) *
    smooth(0.924, 0.719, x) *
    smooth(0.115, 0.006, Math.abs(y - 0.281 - 0.022 * x))
  return V(x, y, s * (mix(w, topZ(x), curve) - drop + lip + relief - undercut + extra))
}
const former = (x: number, t: number) => mix(0.25, topY(x), 1 - (1 - t) ** 1.87)
const doorEdge = (end: number, t: number) => {
  const h = 1 - (1 - t) ** 1.87
  return end
    ? 0.698 + 0.14 * (1 - (1 - h) ** 2.39) - 0.032 * h ** 10
    : -0.33 - 0.009 * Math.sin(h * PI) + 0.223 * h ** 9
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
        return p.lerp(V(p.x, p.y, s * 0.695), v)
      })
      sweep(g, 'Door gap', seal, 0.00255, fn, 68)
    }
    patch(g, 'Interior return', seal, 46, 5, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, j ? 0.55 : -0.26, v), p.y, s * 0.695)
    })
  }
  patch(g, 'Door top cap', seal, 28, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.038 * v, s * (0.695 - 0.011 * v))
  })
  addHandle(g, f, s, skin(0.615, 0.762, s, 0.005))
  addMirror(g, f, s, skin(-0.035, 0.815, s, 0.002))
  createDoorTrim(g, f, s)
}

function addHandle(g: T.Group, f: Finish, s: number, p: T.Vector3) {
  const hollow = mat(0x27272b, 0.47, 0.3)
  oval(g, 'Handle recess', hollow, p, 0.085, 0.022, 0.011, 32)
  const lever = (u: number) =>
    skin(0.542 + 0.149 * u, 0.767 + 0.004 * u, s, 0.006 + 0.022 * Math.sin(PI * u) ** 0.52)
  sweep(g, 'Body color handle', f.paint, 0.0105, lever)
  sweep(g, 'Latch edge', f.chrome, 0.002, (t) => lever(t).add(V(0, -0.009, 0.003 * s)))
  const key = skin(0.711, 0.759, s, 0.004)
  oval(g, 'Key escutcheon', f.chrome, key, 0.011, 0.011, 0.006, 21)
  trace(g, 'Keyway', f.seal, 0.0018, [
    key.clone().add(V(0, -0.006, 0.006 * s)),
    key.clone().add(V(0, 0.006, 0.006 * s)),
  ])
}
function addMirror(g: T.Group, f: Finish, s: number, p: T.Vector3) {
  const base = p.clone().add(V(0.004, 0.071, -0.045 * s))
  const pod = new T.Group()
  pod.name = 'Aero mirror'
  pod.position.copy(base).add(V(0, 0.006, 0.155 * s))
  pod.rotation.y = 0.308 * s
  g.add(pod)
  const exp = (t: number) => Math.sign(t) * Math.abs(t) ** 0.674
  const rim = (u: number, v: number) => {
    const a = (u - 0.5) * 2 * PI,
      k = 1 - (1 - v) ** 2.8,
      x = exp(Math.cos(a)),
      y = exp(Math.sin(a))
    return V(-0.086 + 0.14 * v, 0.06 * (1 - 0.212 * x) * y * k, 0.1 * s * (x * k - 0.8 * (1 - k)))
  }
  patch(pod, 'Cup mirror', f.paint, 55, 25, rim)
  sweep(pod, 'Mirror gasket', f.seal, 0.005, (t) => rim(t, 1), 70)
  patch(pod, 'Mirror glass', f.chrome, 55, 6, (u, t) => rim(u, 1).lerp(V(0.055, 0, 0), t))
  oval(g, 'Mirror foot', f.dark, p, 0.045, 0.021, 0.017)
  trace(g, 'Mirror stalk', f.paint, 0.026, [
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
  const point = (u: number, v: number) => {
    const x = mix(-0.855, 0.855, u)
    const ramp = smooth(-0.765, -0.492, x)
    const y = mix(0.133, 0.227 + (0.055 + 0.013 * x) * ramp, v)
    const lip = 0.012 + 0.037 * Math.sin(PI * v) ** 0.82 + 0.006 * ramp
    return skin(x, y, s, lip * (0.27 + 0.73 * Math.sin(u * PI) ** 0.44))
  }
  patch(body, 'Body skirt', f.paint, 112, 17, point, s < 0)
  patch(body, 'Rocker shoulder', f.paint, 95, 4, (u, v) => {
    const p = point(u, 1)
    return p.lerp(skin(p.x, p.y + 0.012, s), v)
  })
  patch(body, 'Sill base', f.seal, 55, 3, (u, v) =>
    point(u, 0).lerp(V(mix(-0.855, 0.855, u), 0.13, 0.55 * s), v),
  )
  for (const j of [0, 1])
    patch(body, 'Skirt end', f.paint, 14, 4, (u, v) => point(j, u).add(V(0, 0, -s * 0.054 * v)))
}
function badges(body: T.Group, f: Finish, s: number) {
  const pos = skin(-0.742, 0.589, s, 0.0025)
  const amber = mat(0xff7302, 0.18, 0.255)
  oval(body, 'Indicator bezel', f.chrome, pos, 0.042, 0.017, 0.009, 28)
  oval(body, 'Repeater', amber, pos.clone().add(V(0, 0, 0.005 * s)), 0.039, 0.014, 0.011, 28)
  for (let k = -5; k <= 5; k++) {
    const h = 0.009 * Math.cos(k * 0.204)
    const p = pos.clone().add(V(0.006 * k, 0, s * (0.0164 - 0.00016 * k * k)))
    trace(body, 'Amber prism', mat(0xffac18, 0.15, 0.24), 0.00077, [
      p.clone().add(V(0, h, 0)),
      p.clone().add(V(0, -h, 0)),
    ])
  }
  const tag = mat(0xf5f6ff, 0.68, 0.19)
  tag.name = 'S2000 • fender script'
  tag.map = tex(768, 154, (c) => {
    c.font = 'italic 900 151px Arial, sans-serif'
    const label = 'S2000'
    c.scale(687 / c.measureText(label).width, 1)
    c.strokeStyle = '#30323b'
    c.lineWidth = 15
    c.lineJoin = 'round'
    c.strokeText(label, 21, 132)
    c.fillStyle = '#ffffff'
    c.fillText(label, 21, 132)
  })
  tag.alphaTest = 0.47
  patch(body, 'S2000 badge', tag, 32, 6, (u, v) =>
    skin(-0.555 + s * (u - 0.5) * 0.229, 0.594 + (v - 0.5) * 0.045 + 0.005 * s * (u - 0.5), s, 0.003),
  )
  if (s === 1) {
    const squircle = (n: number) => Math.sign(n) * Math.abs(n) ** 0.47
    const seal = (t: number) =>
      skin(
        1.408 + 0.096 * squircle(Math.cos(t * PI * 2)),
        0.758 + 0.062 * squircle(Math.sin(t * PI * 2)),
        s,
        0.00055,
      )
    sweep(body, 'Fuel lid', f.seal, 0.00175, seal, 92)
  }
}
function arches(body: T.Group, f: Finish, s: number) {
  const panel = (a: number, b: number) =>
    patch(
      body,
      'AP1 flank',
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
    [FRONT, -1.545],
    [-0.855, -0.42],
    [0.843, 0.855],
    [1.545, REAR],
  ]) {
    panel(a, b)
  }
  for (const [a, b] of [
    [FRONT, -1.545],
    [-0.855, 0.855],
    [1.545, REAR],
  ]) {
    patch(body, 'Return', f.dark, 55, 3, (u, v) => {
      const x = mix(a, b, u)
      const p = skin(x, baseY(x), s)
      p.z = mix(p.z, s * 0.555, v)
      return p
    })
  }
  for (const axle of [-AXLE, AXLE]) {
    const r = 0.345,
      h = 0.316
    const lip = (t: number) => {
      const a = PI * clamp((t - 0.107) / 0.786),
        x = axle - r * Math.cos(a)
      const y = mix(baseY(x), h, clamp(Math.min(t, 1 - t) / 0.107)) + r * Math.sin(a)
      return skin(x, y, s)
    }
    patch(
      body,
      'AP1 arch',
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
      p.z = mix(p.z - 0.018 * s, s * 0.558, v)
      return p
    })
    patch(body, 'Wheelhouse', f.seal, 145, 2, (u, v) =>
      lip(u)
        .setZ(0.559 * s)
        .lerp(V(axle, h, 0.555 * s), v),
    )
    sweep(body, 'Arch bead', f.paint, 0.0026, lip, 144)
  }
}
export function createBody(body: T.Group, f: Finish) {
  const { seal, dark, paint } = f
  add(body, 'Undertray', new T.BoxGeometry(3.527, 0.035, 1.125), seal, 0.02, 0.142)
  add(body, 'Cabin floor', new T.BoxGeometry(1.184, 0.047, 1.395), dark, 0.221, 0.178)
  add(body, 'Rear floor', new T.BoxGeometry(0.241, 0.047, 1.232), dark, 0.932, 0.178)
  add(body, 'Toe board', new T.BoxGeometry(0.102, 0.614, 1.408), seal, -0.305, 0.51)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.034, 0.563, 1.245), seal, 1.035, 0.519)
  for (const s of [-1, 1]) {
    arches(body, f, s)

    patch(body, 'Lower sill', paint, 68, 4, (u, v) => {
      const x = mix(-0.42, 0.843, u)
      return skin(x, mix(baseY(x), 0.25, v), s)
    })
    rocker(body, f, s)
    badges(body, f, s)
    for (const end of [0, 1]) {
      const flank = end ? 0.843 : -0.42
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
        return p.lerp(V(p.x + (end ? 0.015 : -0.015), p.y, 0.681 * s), v)
      })
      patch(body, 'Jamb recess', dark, 70, 2, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (end ? 0.015 : -0.015), flank, v), p.y, 0.68 * s)
      })
      sweep(body, 'Jamb seal', seal, 0.009, (t) => {
        const p = jamb(t)
        p.z = 0.69 * s
        return p
      })
    }
    patch(body, 'Door step', paint, 52, 8, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.25, 0.662 * s), v)
    })
    sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(-0.264, 0.674, t), 0.251, s * 0.727))
  }
}
