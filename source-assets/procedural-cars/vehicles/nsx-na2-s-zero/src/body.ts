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
  mat,
  tex,
  type Finish,
} from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addRepeater, addLock, addFuelDoor } from './trim'

const AXLE = 1.265,
  FRONT = -1.79,
  REAR = 1.975,
  STEP = 0.214
const FRONT_RADIUS = 0.329,
  REAR_RADIUS = 0.345
const LEFT_EDGE = -AXLE + FRONT_RADIUS,
  RIGHT_EDGE = AXLE - REAR_RADIUS
// The side is sampled along the car. Each section stores the longitudinal
// coordinate, the waist half-width and the height and half-width of the crown.
const STATIONS = [
  [-1.79, 0.833, 0.567, 0.805],
  [-1.671, 0.851, 0.612, 0.795],
  [-1.481, 0.865, 0.674, 0.779],
  [-1.265, 0.87, 0.721, 0.766],
  [-1.107, 0.87, 0.739, 0.762],
  [-0.94, 0.861, 0.74, 0.764],
  [-0.742, 0.851, 0.731, 0.758],
  [-0.53, 0.85, 0.736, 0.76],
  [-0.071, 0.852, 0.761, 0.767],
  [0.359, 0.854, 0.793, 0.77],
  [0.534, 0.861, 0.807, 0.766],
  [0.74, 0.885, 0.818, 0.751],
  [0.918, 0.897, 0.827, 0.738],
  [1.238, 0.895, 0.839, 0.712],
  [1.483, 0.891, 0.846, 0.71],
  [1.669, 0.881, 0.85, 0.72],
  [1.818, 0.872, 0.863, 0.737],
  [1.975, 0.865, 0.89, 0.755],
]
const FRONT_EDGE = [
  [0.14, 0.788],
  [0.182, 0.799],
  [0.26, 0.811],
  [0.328, 0.827],
  [0.34, 0.827],
  [0.364, 0.831],
  [0.453, 0.833],
  [0.512, 0.824],
  [0.567, 0.805],
]
const REAR_EDGE = [
  [0.203, 0.792],
  [0.27, 0.842],
  [0.347, 0.86],
  [0.431, 0.865],
  [0.52, 0.861],
  [0.615, 0.854],
  [0.715, 0.855],
  [0.779, 0.851],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) => 0.135 + 0.005 * smooth(-1.54, FRONT, x) + 0.068 * smooth(1.537, REAR, x)
const intakeX = (y: number) => {
  const v = clamp((y - 0.379) / 0.269)
  return 0.677 + 0.087 * v - 0.037 * Math.abs(2 * v - 1) ** 4
}
function recess(x: number, y: number) {
  const q = smooth(-0.802, 0.795, x)
  const lower = 0.35 + 0.029 * q
  const upper = 0.589 + 0.059 * q
  const low = smooth(lower - 0.012, lower + 0.055, y)
  const high = 1 - smooth(upper - 0.071, upper + 0.008, y)
  const entry = clamp((y - lower) / (upper - lower))
  return low * high * (0.077 * q ** 1.85 + 0.059 * smooth(0.24, 0.748, x) ** 2 + 0.009 * q * entry)
}
export function skin(x: number, y: number, s: number, extra = 0, inlet = true) {
  const hi = topY(x),
    w = spline(STATIONS, x)
  const t = clamp((y - 0.45) / (hi - 0.45))
  const rise = 0.066 * t + 0.155 * t ** 2 + 0.779 * t ** 7.4
  const lower = clamp((0.409 - y) / (0.409 - baseY(x)))
  const arch =
    Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - (x < 0 ? 0.29995 : 0.3139))) -
    (x < 0 ? FRONT_RADIUS : REAR_RADIUS)
  const rolled =
    (x < 0 ? 0.013 : 0.01) * (1 - smooth(0.004, 0.059, arch)) * (1 - smooth(hi - 0.072, hi, y))
  const ledge =
    (0.01 * smooth(0.292, 0.225, y) - 0.009 * smooth(0.177, 0.134, y)) *
    (1 - smooth(0.819, 1.192, Math.abs(x)))
  const step = 0.004 * (1 - smooth(0.008, 0.046, Math.abs(y - 0.323)))
  let z = mix(w, topZ(x), rise) - 0.04 * lower ** 1.4 + rolled + ledge + step
  z = mix(z, spline(FRONT_EDGE, y), smooth(-1.61, FRONT, x) * (1 - smooth(0.5, hi, y)))
  z = mix(z, spline(REAR_EDGE, y), smooth(1.663, REAR, x) * (1 - smooth(0.779, hi, y)))
  if (inlet && x >= -0.82 && x <= intakeX(y) + 0.0001) z -= recess(x, y)
  return V(x, y, s * (z + extra))
}
// The lower corners of the long door turn inward as they meet the sill.
const edgeX = (end: number, v: number) => {
  if (!end) return -0.792 - 0.058 * Math.sin(v * PI) + 0.05 * v ** 8
  return (
    0.271 +
    0.263 * (1 - (1 - v) ** 2.01) +
    0.012 * Math.sin(v * PI) -
    0.04 * (1 - smooth(0, 0.075, v))
  )
}
const level = (x: number, v: number) => mix(STEP, topY(x), v)
export const doorSurface = (u: number, v: number, s: number) => {
  const x = mix(edgeX(0, v), edgeX(1, v), u)
  return skin(x, level(x, v), s)
}
export function buildDoor(g: T.Group, f: Finish, s: number) {
  const panel = (u: number, v: number) => doorSurface(u, v, s)
  patch(g, 'Door skin', f.paint, 78, 105, panel, s < 0)
  for (const i of [0, 1]) {
    for (const fn of [(t: number) => panel(i, t), (t: number) => panel(t, i)]) {
      patch(g, 'Folded door return', f.paint, 103, 5, (u, v) => {
        const p = fn(u)
        return p.lerp(V(p.x, p.y, s * 0.667), v)
      })
      sweep(g, 'Door gap', f.seal, 0.0029, fn, 102)
    }
    patch(g, 'Interior return', f.dark, 48, 4, (u, v) => {
      const p = panel(i, u)
      return V(mix(p.x, i ? 0.244 : -0.718, v), p.y, s * 0.665)
    })
  }
  patch(g, 'Inner sill cap', f.dark, 60, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.053 * v, s * (0.674 - 0.014 * v))
  })
  addLock(g, f, s, skin(0.423, 0.722, s, 0.003))
  addMirror(g, f, s, skin(-0.569, 0.721, s, 0.001))
  createDoorTrim(g, f, s)
}
function intake(body: T.Group, f: Finish, s: number) {
  // A real recess continues across the door gap, then opens into a
  // forward-facing duct. The aft panel rolls out to form a painted lip.
  const endX = (v: number) => {
    let x = 0.716
    for (let i = 0; i < 4; i++) x = intakeX(level(x, v))
    return x
  }
  const point = (v: number, w: number) => {
    const x = endX(v)
    const y = level(x, v)
    const inside = skin(x, y, s)
    const outside = skin(x, y, s, 0, false)
    const d = Math.abs(outside.z - inside.z)
    const p = inside.lerp(outside, w)
    const edge = Math.sin(PI * 0.5 * w)
    const offset = 0.011 * edge ** 2 * smooth(0, 0.126, d)
    p.x += offset
    p.z += w * (skin(x + offset, y, s, 0, false).z - outside.z)
    return p
  }
  patch(
    body,
    'Intake ramp',
    f.paint,
    43,
    105,
    (u, v) => {
      const x = mix(edgeX(1, v), endX(v), u)
      return skin(x, level(x, v), s)
    },
    s < 0,
  )
  patch(
    body,
    'Quarter panel over duct',
    f.paint,
    40,
    105,
    (u, v) => {
      const edge = point(v, 1)
      const x = mix(edge.x, RIGHT_EDGE, u)
      return skin(x, mix(edge.y, level(RIGHT_EDGE, v), u), s, 0, false)
    },
    s < 0,
  )
  const grille = mat(0x333b43, 0.55, 0.35)
  grille.name = 'Side intake mesh'
  const line = (v: number) => 0.838 * smooth(0.289, 0.362, v) * (1 - smooth(0.609, 0.701, v))
  patch(body, 'Air channel', f.seal, 18, 105, (u, v) => point(v, u * line(v)))
  patch(body, 'Channel lip', f.paint, 12, 105, (u, v) => point(v, mix(line(v), 1, u)))
  // The NA2 grille is woven on the warped intake surface.
  for (const slope of [-1, 1]) {
    for (let i = -9; i <= 22; i++) {
      const a = Math.max(0, -i / 10)
      const b = Math.min(1, (22.3 - i) / 10)
      if (a >= b) continue
      sweep(
        body,
        'Expanded mesh',
        grille,
        0.00094,
        (t) => {
          const j = mix(a, b, t)
          const v = 0.304 + 0.0169 * (i + 10 * j)
          return point(v, line(v) * (slope > 0 ? j : 1 - j)).add(V(-0.0028, 0, s * 0.0005))
        },
        12,
      )
    }
  }
  sweep(body, 'Rolled intake edge', f.paint, 0.0053, (t) => point(0.288 + 0.422 * t, 1), 48)
}

function arches(body: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  function panel(a: number, b: number) {
    patch(
      body,
      'Quarter panel',
      paint,
      34,
      41,
      (u, v) => {
        const x = mix(a, b, u)
        const lo = baseY(x)
        return skin(x, mix(lo, topY(x), 1 - (1 - v) ** 1.71), s)
      },
      s < 0,
    )
  }

  panel(FRONT, -AXLE - FRONT_RADIUS)
  panel(AXLE + REAR_RADIUS, REAR)
  for (const axle of [-AXLE, AXLE]) {
    const RADIUS = axle < 0 ? FRONT_RADIUS : REAR_RADIUS
    const center = axle < 0 ? 0.29995 : 0.3139
    const arch = (u: number) =>
      skin(axle - RADIUS * Math.cos(PI * u), center + RADIUS * Math.sin(PI * u), s)
    patch(
      body,
      'Overfender',
      paint,
      88,
      44,
      (u, v) => {
        const p = arch(u)
        return skin(p.x, mix(p.y, topY(p.x), 1 - (1 - v) ** 1.78), s)
      },
      s < 0,
    )
    const edge = (t: number) => {
      if (t < 0.08) return skin(axle - RADIUS, mix(baseY(axle - RADIUS), center, t / 0.08), s)
      if (t > 0.92)
        return skin(axle + RADIUS, mix(center, baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
      return arch((t - 0.08) / 0.84)
    }
    patch(body, 'Rolled wheel opening', paint, 124, 3, (u, v) => {
      const p = edge(u)
      p.z -= s * 0.021 * v
      return p
    })
    patch(body, 'Fender liner', seal, 124, 3, (u, v) => {
      const p = edge(u)
      p.z = mix(p.z - s * 0.02, s * 0.619, v)
      return p
    })
    patch(body, 'Wheel tub', seal, 124, 3, (u, v) => {
      const p = edge(u)
      return V(p.x, mix(0.135, p.y, v), s * 0.62)
    })
    sweep(body, 'Arch bead', paint, 0.0033, edge, 124)
  }
  for (const [a, b] of [
    [FRONT, -AXLE - FRONT_RADIUS],
    [LEFT_EDGE, RIGHT_EDGE],
    [AXLE + REAR_RADIUS, REAR],
  ]) {
    patch(body, 'Lower wing closure', paint, 46, 3, (u, v) => {
      const x = mix(a, b, u),
        p = skin(x, baseY(x), s)
      p.z = mix(p.z, 0.6 * s, v)
      p.y += 0.012 * v
      return p
    })
  }
}

export function createBody(body: T.Group, f: Finish) {
  const { seal, dark, paint } = f
  add(body, 'Undertray', new T.BoxGeometry(3.94, 0.059, 1.25), seal, 0.072, 0.168)
  add(body, 'Floor', new T.BoxGeometry(1.542, 0.063, 1.341), dark, -0.193, 0.187)
  add(body, 'Front bulkhead', new T.BoxGeometry(0.098, 0.482, 1.374), seal, -0.883, 0.453)
  for (const s of [-1, 1]) {
    arches(body, f, s)
    intake(body, f, s)
    patch(
      body,
      'Sill',
      paint,
      98,
      16,
      (u, v) => {
        const x = mix(LEFT_EDGE, RIGHT_EDGE, u)
        return skin(x, mix(baseY(x), STEP, v), s)
      },
      s < 0,
    )
    patch(
      body,
      'Front fender',
      paint,
      28,
      82,
      (u, v) => {
        const x = mix(LEFT_EDGE, edgeX(0, v), u)
        return skin(x, level(x, v), s)
      },
      s < 0,
    )
    for (const i of [0, 1]) {
      const jamb = (t: number) => doorSurface(i, t, s)
      patch(body, 'Door jamb', paint, 104, 4, (u, v) => {
        const p = jamb(u)
        return p.lerp(V(p.x + (i ? 0.014 : -0.014), p.y, s * 0.619), v)
      })
      patch(body, 'Jamb return', dark, 56, 2, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (i ? 0.014 : -0.014), i ? 0.87 : -0.932, v), p.y, s * 0.619)
      })
      sweep(body, 'Door weatherstrip', seal, 0.01, (u) => {
        const p = jamb(u)
        p.z = s * 0.663
        return p
      })
    }
    patch(body, 'Sill step', paint, 62, 5, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.221, s * 0.593), v)
    })
    sweep(body, 'Scuff plate', dark, 0.01, (u) => V(mix(-0.761, 0.228, u), 0.216, s * 0.665))
    for (const [a, b] of [
      [FRONT, -AXLE - FRONT_RADIUS],
      [LEFT_EDGE, -0.826],
      [0.416, RIGHT_EDGE],
      [AXLE + REAR_RADIUS, REAR],
    ]) {
      sweep(body, 'Lower seam', dark, 0.0017, (t) => {
        const x = mix(a, b, t)
        return skin(x, 0.332 + 0.014 * smooth(1.61, REAR, x), s)
      })
    }
    for (const x of [FRONT, REAR]) {
      sweep(body, 'Bumper seam', dark, 0.002, (t) =>
        skin(x, mix(baseY(x), x < 0 ? 0.567 : 0.779, t), s),
      )
    }
    const plate = mat(0xffffff, 0.46, 0.33)
    plate.name = 'NSX Type S Zero sill inlay'
    plate.map = tex(1024, 128, (c) => {
      const gradient = c.createLinearGradient(0, 0, 0, 128)
      ;['#445061', '#f3f6fd', '#b2bbc5', '#ecf1f7', '#576173'].forEach((v, i) =>
        gradient.addColorStop(i / 4, v),
      )
      c.fillStyle = gradient
      c.fillRect(0, 0, 1024, 128)
      c.fillStyle = '#16191f'
      c.font = 'italic 900 92px Arial'
      c.fillText('NSX', 206, 96)
      c.font = 'italic bold 55px Arial'
      c.fillText('TYPE', 441, 91)
      c.fillStyle = '#cc2021'
      c.font = 'italic bold 88px Arial'
      c.fillText('S', 589, 97)
      c.fillStyle = '#242930'
      c.font = 'italic bold 56px Arial'
      c.fillText('· Zero', 664, 90)
    })
    patch(body, 'Brushed aluminium step', plate, 12, 3, (u, v) =>
      V(-0.211 + s * (u - 0.5) * 0.597, 0.2214 - 0.0025 * (1 - v), s * (0.754 - 0.071 * v)),
    )
    addRepeater(body, f, s, skin(-0.935, 0.581, s, 0.004))
    if (s > 0) addFuelDoor(body, f, s, skin(0.858, 0.729, s, 0.004))
  }
}
