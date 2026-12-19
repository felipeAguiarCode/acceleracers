import * as T from 'three'
import { V, add, mix, patch, sweep, spline, smooth, clamp, PI, bell, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addHandle, addMirror, addRepeater, addAntenna, addFuelDoor } from './trim'

const AXLE = 1.275,
  RADIUS = 0.354,
  STEP = 0.273,
  FRONT = -1.755,
  REAR = 1.952
// Station, half-beam, shoulder height, width at the shoulder.
const STATIONS = [
  [-1.755, 0.872, 0.74, 0.712],
  [-1.625, 0.884, 0.78, 0.718],
  [-1.385, 0.891, 0.817, 0.727],
  [-1.177, 0.887, 0.833, 0.738],
  [-0.92, 0.872, 0.849, 0.75],
  [-0.723, 0.861, 0.862, 0.757],
  [-0.583, 0.857, 0.87, 0.76],
  [-0.38, 0.853, 0.878, 0.764],
  [-0.026, 0.85, 0.891, 0.765],
  [0.296, 0.859, 0.9, 0.761],
  [0.52, 0.87, 0.91, 0.752],
  [0.661, 0.881, 0.917, 0.745],
  [0.88, 0.892, 0.926, 0.728],
  [1.082, 0.897, 0.933, 0.719],
  [1.3, 0.897, 0.941, 0.713],
  [1.512, 0.895, 0.944, 0.71],
  [1.59, 0.893, 0.943, 0.71],
  [1.755, 0.889, 0.943, 0.71],
  [1.952, 0.881, 0.943, 0.71],
]
export const topY = (x: number) => spline(STATIONS, x, 2)
export const topZ = (x: number) => spline(STATIONS, x, 3)
export const crown = (x: number, s: number) => V(x, topY(x), s * topZ(x))
const baseY = (x: number) => 0.165 - 0.056 * smooth(-1.623, FRONT, x) - 0.002 * smooth(1.645, REAR, x)
const FACE = [
  [0.109, 0.828],
  [0.124, 0.852],
  [0.218, 0.87],
  [0.234, 0.865],
  [0.351, 0.872],
  [0.488, 0.871],
  [0.536, 0.866],
  [0.539, 0.861],
  [0.58, 0.864],
  [0.643, 0.849],
  [0.705, 0.806],
  [0.731, 0.765],
  [0.74, 0.712],
]
const TAIL = [
  [0.163, 0.793],
  [0.19, 0.821],
  [0.276, 0.852],
  [0.359, 0.869],
  [0.525, 0.881],
  [0.606, 0.877],
  [0.654, 0.869],
  [0.694, 0.858],
  [0.764, 0.844],
  [0.834, 0.822],
  [0.9, 0.784],
  [0.937, 0.734],
  [0.943, 0.71],
]
const axleHeight = (x: number) => (x < 0 ? 0.322 : 0.318)
function channel(x: number, y: number) {
  const start = smooth(-0.535, 0.53, x)
  const h = 0.297 + 0.02 * start
  const height = 0.042 + 0.139 * start
  const depth = (0.012 + 0.047 * start) * smooth(-0.76, -0.093, x) * smooth(0.914, 0.689, x)
  return depth * smooth(h - 0.016, h + 0.032, y) * smooth(h + height + 0.049, h + 0.054, y)
}
export function skin(x: number, y: number) {
  const h = topY(x),
    w = spline(STATIONS, x)
  const bodySide = smooth(-1.109, -0.842, x) * smooth(1.083, 0.762, x)
  const edge = Math.hypot(Math.abs(x) - AXLE, Math.max(0, y - axleHeight(x))) - RADIUS
  const lip = 0.0064 * (1 - smooth(0.009, 0.071, edge))
  const tuck = (0.03 + 0.021 * bodySide) * smooth(0.58, 0.16, y)
  const t = clamp((y - h + 0.291) / 0.291)
  const z =
    w +
    lip -
    tuck +
    0.011 * bodySide * bell(y, 0.237, 0.044) -
    channel(x, y) -
    (w - topZ(x)) * (0.159 * t * t + 0.161 * t ** 3 + 0.314 * t ** 5 + 0.366 * t ** 12) -
    0.008 * bodySide * bell(y, 0.511, 0.077)
  const front =
    spline(FACE, y - (h - 0.74) * smooth(0.542, h, y)) + (topZ(x) - 0.712) * smooth(0.565, h, y)
  const back = spline(TAIL, y - (h - 0.943) * smooth(0.73, h, y)) + (topZ(x) - 0.71) * smooth(0.75, h, y)
  return mix(mix(z, front, smooth(-1.414, FRONT, x)), back, smooth(1.488, REAR, x))
}
const point = (x: number, y: number, s: number, d = 0) => V(x, y, s * (skin(x, y) + d))
const former = (x: number, t: number) => mix(STEP, topY(x), 1 - (1 - t) ** 1.67)
const DOOR = [
  [0, -0.548, 0.574],
  [0.032, -0.559, 0.611],
  [0.143, -0.594, 0.654],
  [0.335, -0.634, 0.71],
  [0.531, -0.646, 0.752],
  [0.701, -0.642, 0.751],
  [0.916, -0.61, 0.692],
  [1, -0.583, 0.661],
]
const doorEdge = (end: number, t: number) => spline(DOOR, 1 - (1 - t) ** 1.67, end + 1)
export const doorSurface = (u: number, v: number, s: number) => {
  const x = mix(doorEdge(0, v), doorEdge(1, v), u)
  return point(x, former(x, v), s)
}
// The rear brake duct takes its inlet line from the moving trailing edge of the door.
function rearSurround(g: T.Group, f: Finish, s: number) {
  const left = (t: number) => doorSurface(1, t, s)
  const cover = (u: number, t: number) => {
    const x = mix(left(t).x, 0.893, u)
    return point(x, former(x, t), s)
  }
  const a = 0.039,
    b = 0.19
  const depth = (v: number) => 0.532 * Math.sin(PI * v) ** 0.55 * (1.12 - 0.23 * v)
  const lip = (v: number) => cover(depth(v), mix(a, b, v))
  const inner = (v: number) => {
    const p = lip(v)
    return p.add(V(0.016 * Math.sin(PI * v), 0, -s * 0.062 * Math.sin(PI * v)))
  }
  const back = (u: number, v: number) => left(mix(a, b, v)).lerp(inner(v), u)
  for (const [lo, hi] of [
    [0, a],
    [b, 1],
  ])
    patch(g, 'Rear quarter', f.paint, 34, hi === 1 ? 58 : 10, (u, v) => cover(u, mix(lo, hi, v)), s > 0)
  patch(g, 'Brake air scoop', f.paint, 35, 46, (u, v) => cover(mix(1, depth(v), u), mix(a, b, v)), s > 0)
  patch(g, 'Scoop return', f.dark, 46, 12, (u, v) => {
    const p = inner(u).lerp(lip(u), 1 - (1 - v) ** 2)
    p.x += 0.006 * Math.sin(v * PI) * Math.sin(u * PI)
    return p
  })
  sweep(g, 'Intake roll', f.paint, 0.0045, lip)
  patch(g, 'Brake air inlet', f.seal, 12, 40, (u, v) => back(u, v), s < 0)
  for (let i = 0; i < 7; i++)
    sweep(g, 'Inlet screen', f.dark, 0.0021, (t) => back(mix(0.0, 0.99, t), 0.169 + i * 0.106), 12)
}

export function buildDoor(g: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  const panel = (u: number, v: number) => doorSurface(u, v, s)
  patch(g, 'Door skin', paint, 70, 82, panel, s < 0)
  for (const j of [0, 1]) {
    for (const fn of [(t: number) => panel(j, t), (t: number) => panel(t, j)]) {
      patch(g, 'Folded door edge', paint, 55, 4, (u, v) => {
        const p = fn(u)
        return p.lerp(V(p.x, p.y, s * 0.756), v)
      })
      sweep(g, 'Door gap', seal, 0.0033, fn, 68)
    }
    patch(g, 'Interior return', seal, 46, 5, (u, v) => {
      const p = panel(j, u)
      return V(mix(p.x, j ? 0.47 : -0.482, v), p.y, s * 0.754)
    })
  }
  patch(g, 'Door top cap', seal, 28, 5, (u, v) => {
    const p = panel(u, 1)
    return V(p.x, p.y - 0.038 * v, s * (0.754 - 0.009 * v))
  })

  addHandle(g, f, s, point(0.516, 0.761, s, 0.003))
  addMirror(g, f, s, V(-0.421, 0.859, 0.784 * s))
  matchSurfaces(g)
  createDoorTrim(g, f, s)
}
function arches(body: T.Group, f: Finish, s: number) {
  const { paint, seal } = f
  function panel(a: number, b: number) {
    patch(
      body,
      'Quarter panel',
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
  panel(FRONT, -AXLE - RADIUS)
  panel(-AXLE + RADIUS, -0.779)
  panel(0.893, AXLE - RADIUS)
  panel(AXLE + RADIUS, REAR)
  for (const axle of [-AXLE, AXLE]) {
    const arch = (u: number) =>
      point(axle - RADIUS * Math.cos(PI * u), axleHeight(axle) + RADIUS * Math.sin(PI * u), s)
    patch(
      body,
      'Overfender',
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
      if (t < 0.08) return point(axle - RADIUS, mix(baseY(axle - RADIUS), axleHeight(axle), t / 0.08), s)
      if (t > 0.92)
        return point(axle + RADIUS, mix(axleHeight(axle), baseY(axle + RADIUS), (t - 0.92) / 0.08), s)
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
    [FRONT, -AXLE - RADIUS],
    [-AXLE + RADIUS, AXLE - RADIUS],
    [AXLE + RADIUS, REAR],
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
  const { seal, dark, paint } = f
  add(body, 'Undertray', new T.BoxGeometry(3.817, 0.045, 1.204), seal, 0.021, 0.157)
  add(body, 'Cabin floor', new T.BoxGeometry(1.647, 0.043, 1.429), dark, 0.15, 0.157)
  add(body, 'Toe board', new T.BoxGeometry(0.105, 0.53, 1.324), seal, -0.593, 0.454)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.209, 0.413, 1.194), seal, 1.181, 0.418)
  for (const s of [-1, 1]) {
    arches(body, f, s)
    patch(body, 'Lower sill', paint, 68, 25, (u, v) => {
      const x = mix(-0.779, 0.893, u)
      return point(x, mix(baseY(x), STEP, v), s)
    })
    for (const end of [0, 1]) {
      const flank = end ? 0.893 : -0.779
      if (end) rearSurround(body, f, s)
      else
        patch(
          body,
          'Door surround',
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
          V(p.x + (end ? 0.015 : -0.015), p.y - 0.016 * smooth(0.757, 0.854, p.y), 0.633 * s),
          v,
        )
      })
      patch(body, 'Jamb recess', dark, 70, 2, (u, v) => {
        const p = jamb(u)
        return V(
          mix(p.x + (end ? 0.015 : -0.015), flank, v),
          p.y - 0.043 * v * smooth(0.715, 0.855, p.y),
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
      return p.lerp(V(p.x, 0.175, 0.63 * s), v)
    })
    sweep(body, 'Sill scuff plate', dark, 0.012, (t) => V(mix(-0.535, 0.596, t), 0.222, s * 0.698))

    sweep(body, 'Front bumper line', dark, 0.0023, (t) =>
      point(mix(FRONT, -1.553, t), 0.537 + 0.006 * t, s),
    )
    sweep(
      body,
      'Rear bumper line',
      dark,
      0.0021,
      (t) => point(REAR - 0.004 * Math.sin(PI * t), mix(0.218, 0.709, t), s),
      66,
    )

    // The skirts turn under the car midway along the door then flare out again
    // just ahead of the rear wheel. They stay fixed as the doors swing open.
    const skirt = (u: number, v: number) => {
      const x = mix(-AXLE + RADIUS, AXLE - RADIUS, u)
      const valley = Math.sin(PI * u) ** 2
      const y = mix(0.127 + 0.022 * valley, STEP - 0.004, v)
      const edgeZ = skin(x, Math.max(0.165, y))
      const fold = 0.027 * (1 - valley) * bell(v, 0.25, 0.28) + 0.019 * bell(v, 0.81, 0.156)
      const offset = 0.009 + 0.011 * valley + fold - 0.024 * (1 - v) ** 7
      return V(x, y, s * (edgeZ + offset * (1 - v ** 6) + 0.0017))
    }
    patch(body, 'Sculpted sill', paint, 103, 28, skirt, s < 0)
    for (const i of [0, 1]) {
      patch(
        body,
        'Skirt end plate',
        paint,
        28,
        6,
        (u, v) => {
          const p = skirt(i, u)
          return p.lerp(V(p.x, p.y + 0.02 * v, 0.77 * s), v)
        },
        (s === 1) !== (i === 1),
      )
    }
    sweep(body, 'Rocker seam', dark, 0.0015, (u) => skirt(u, 1), 105)
    sweep(body, 'Skirt edge', paint, 0.004, (u) => skirt(u, 0.07), 103)
    patch(body, 'Skirt underside', seal, 79, 3, (u, v) => {
      const p = skirt(u, 0)
      p.z = mix(p.z, 0.53 * s, v)
      return p
    })
    // The bumper is split in line with the upper edge of the rear brake duct.
    const corner = AXLE + Math.sqrt(RADIUS ** 2 - (0.539 - axleHeight(AXLE)) ** 2)
    sweep(body, 'Quarter seam', dark, 0.00195, (u) =>
      point(mix(corner, REAR, u), mix(0.539, 0.552, u), s, 0.0007),
    )
    sweep(body, 'Intake seam', dark, 0.00177, (u) =>
      point(mix(0.731, 2 * AXLE - corner, u), 0.536, s, 0.0006),
    )
    patch(body, 'Front lower lip', f.dark, 22, 12, (u, v) => {
      const x = mix(FRONT, -AXLE - RADIUS, u)
      return point(x, mix(baseY(x), 0.168 + 0.031 * u, v), s, 0.0023)
    })
    addRepeater(body, f, s, point(-0.789, 0.691, s, 0.003))
    if (s === -1) {
      addFuelDoor(body, f, s, point(1.704, 0.744, s, 0.003))
      addAntenna(body, f, s, point(1.87, 0.882, s, 0.003))
    }
  }

  matchSurfaces(body)
}

// Sample the same normal field on neighbouring panels so that highlights
// cross the irregular wheel arch, the door edge and the air inlet smoothly.
function matchSurfaces(group: T.Group) {
  const panels = new Set([
    'Overfender',
    'Door skin',
    'Quarter panel',
    'Rear quarter',
    'Door surround',
    'Lower sill',
    'Brake air scoop',
  ])
  const eps = 0.00065
  for (const mesh of group.children) {
    if (!(mesh instanceof T.Mesh) || !panels.has(mesh.name)) continue
    const { position, normal } = mesh.geometry.attributes
    const n = V(0, 0, 1)
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i)
      const min = Math.max(x - eps, FRONT),
        max = Math.min(x + eps, REAR)
      const h = topY(x),
        offset = h - y
      const low = y - eps,
        high = Math.min(y + eps, h)
      const tangent = (skin(max, topY(max) - offset) - skin(min, topY(min) - offset)) / (max - min)
      const slope = (topY(max) - topY(min)) / (max - min)
      const depth = (skin(x, high) - skin(x, low)) / (high - low)
      const side = Math.sign(position.getZ(i))
      n.set(slope * depth - tangent, -depth, side).normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
  }
}
