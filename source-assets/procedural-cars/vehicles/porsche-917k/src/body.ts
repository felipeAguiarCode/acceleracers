import * as T from 'three'
import { V, add, patch, sweep, oval, PI, mix, smooth, clamp, type Finish } from './geometry'
import {
  aperture,
  axleY,
  edge,
  endLight,
  frontEdge,
  NOSE,
  radius,
  sideZ,
  SPLIT,
  surface,
  TAIL,
  top,
  width,
} from './profile'
import type { Livery } from './livery'

export const DOOR_START = -0.716,
  DOOR_END = 0.079,
  BASE = 0.301
export const sillZ = 0.487
export const screenX = (t: number) => -1.351 + 0.635 * (0.512 * t * t + 0.488 * t ** 6)
export const sinPoint = (x: number, y: number, s: number, d = 0) => V(x, y, s * (sideZ(x, y) + d))

// A thin nose bridges the two front wheel pods. Split all the patches
// along the exact headlight perimeter and the base of the windscreen.
function bonnet(body: T.Group, f: Finish, kit: Livery, s: number) {
  const plain = (a: number, b: number, inner: number) => {
    kit.panel(
      body,
      'Front clamshell',
      0,
      48,
      Math.max(8, Math.round((b - a) * 93)),
      (u, v) => {
        const x = mix(a, b, v)
        return surface(x, s * mix(inner, width(x), u))
      },
      s < 0,
    )
  }
  plain(NOSE, frontEdge, 0)
  for (const outer of [0, 1]) {
    kit.panel(
      body,
      'Lamp flange',
      0,
      outer ? 23 : 47,
      114,
      (u, v) => {
        const x = mix(frontEdge, endLight, v)
        const w = aperture(v)
        return surface(x, s * (outer ? mix(0.676 + w, width(x), u) : mix(0, 0.676 - w, u)))
      },
      s < 0,
    )
  }
  plain(endLight, -1.351, 0)
  plain(-1.351, DOOR_START, sillZ)
  kit.panel(
    body,
    'Bonnet',
    0,
    62,
    47,
    (u, v) => surface(mix(-1.351, screenX(u), v), u * sillZ * s),
    s < 0,
  )
  plain(DOOR_END, SPLIT, sillZ)
  const gap = (t: number) => surface(mix(-2.041, -1.361, t), s * (0.372 + 0.061 * t), 0.0014)
  sweep(body, 'Bonnet joint', f.dark, 0.00147, gap)
  sweep(body, 'Nose cover joint', f.dark, 0.0013, (t) => surface(-2.041, s * 0.372 * t, 0.0012), 30)
  const lip = (t: number) => surface(-1.847 + 0.028 * t * t, s * 0.318 * t, 0.006)
  patch(
    body,
    'Cooler discharge',
    f.seal,
    46,
    12,
    (u, v) => {
      const p = lip(u)
      const d = v * (0.092 - 0.028 * u * u)
      return surface(p.x - d, p.z, 0.0039 + 0.008 * Math.sin(v * PI))
    },
    s > 0,
  )
  patch(
    body,
    'Deflector',
    f.paint,
    42,
    9,
    (u, v) => {
      const p = lip(u)
      p.x -= v * 0.079
      p.y += v * 0.005
      return p
    },
    s < 0,
  )
  sweep(body, 'Extractor lip', f.paint, 0.0031, (t) => lip(t).add(V(-0.079, 0.005, 0)))
  patch(
    body,
    'Brake cooling slot',
    f.seal,
    16,
    7,
    (u, v) => {
      const x = mix(-1.947, -1.879, v)
      return surface(x, s * mix(0.395, 0.478 - 0.008 * v, u), 0.003)
    },
    s < 0,
  )
  for (let j = 0; j < 7; j++) {
    const x = -1.267 + 0.034 * j
    const arc = (u: number) => surface(x + 0.012 * u * u, s * (0.694 + 0.196 * u), 0.003)
    patch(
      body,
      'Fender louvre',
      f.seal,
      16,
      4,
      (u, v) => {
        const p = arc(u)
        return surface(p.x + v * 0.015, p.z, 0.0025)
      },
      s < 0,
    )
    sweep(body, 'Pressed lip', f.paint, 0.0032, arc, 17)
  }
  for (const x of [-2.013, -1.422]) {
    const z = s * (x < -1.5 ? 0.32 : 0.388)
    const p = surface(x, z, 0.003)
    oval(body, 'Bonnet catch', f.chrome, p, 0.013, 0.0055, 0.015, 16)
    sweep(
      body,
      'Bonnet pin',
      f.seal,
      0.002,
      (u) => surface(x + 0.015 * (u - 0.5), z + 0.014 * s * (u - 0.5), 0.008),
      9,
    )
  }
}

const bottom = (x: number) => 0.114 + 0.016 * smooth(-1.73, NOSE, x)
const LOW = 0.1299
// Vertical rolled leading edge, two brake inlets and the centre oil cooler.
function grille(body: T.Group, f: Finish, s: number) {
  const zn = 0.769
  const high = (z: number) => top(NOSE, z)
  const front = (z: number, y: number, offset = 0) => {
    const t = clamp((y - LOW) / (high(z) - LOW))
    const x = NOSE + 0.017 * (1 - t) ** 4 - 0.011 * Math.sin(PI * t)
    return V(x + offset, y, s * z)
  }
  const skin = (z0: number, z1: number) => kitNose(z0, z1)
  function kitNose(z0: number, z1: number) {
    patch(
      body,
      'Front lip',
      f.paint,
      31,
      16,
      (u, v) => {
        const z = mix(z0, z1, u)
        const p = front(z, mix(LOW, high(z), v))
        if (z1 === zn) {
          const t = smooth(0.659, 0.769, z)
          p.z -= t * s * (zn - sideZ(NOSE, p.y))
          p.x = mix(p.x, NOSE, t)
        }
        return p
      },
      s > 0,
    )
  }
  for (const [l, r, lower, upper, k] of [
    [0, 0.326, 0.147, 0.237, 0.016],
    [0.348, 0.525, 0.147, 0.235, 0.032],
  ]) {
    const margin = (v: number) => {
      const a = clamp((Math.abs(v - 0.5) - 0.235) / 0.265)
      return k * (1 - Math.sqrt(1 - a * a))
    }
    const border = (u: number, v: number, depth = 0) =>
      front(mix(l ? l + margin(v) : 0, r - margin(v), u), mix(lower, upper, v), depth)
    for (const isTop of [0, 1]) {
      patch(
        body,
        'Fascia',
        f.paint,
        42,
        7,
        (u, v) => {
          const z = mix(l, r, u)
          return front(z, isTop ? mix(upper, high(z), v) : mix(LOW, lower, v))
        },
        s > 0,
      )
      if (l === 0 && !isTop) continue
      const start = isTop ? r : l
      patch(body, 'Duct corner', f.paint, 5, 32, (u, v) =>
        front(start + (isTop ? -1 : 1) * u * margin(v), mix(lower, upper, v)),
      )
    }
    for (const j of [0, 1]) {
      const wall = (u: number, v: number) => border(u, j, 0.117 * v)
      patch(body, 'Grille soffit', l ? f.dark : f.paint, 32, 8, wall)
      sweep(body, 'Rolled inlet', f.paint, 0.0039, (t) => wall(t, 0), 32)
      if (j === 1 || l !== 0) {
        patch(body, 'Inlet liner', l ? f.seal : f.paint, 36, 9, (u, v) => border(j, u, 0.117 * v))
        sweep(body, 'Duct edge', f.paint, 0.0039, (t) => border(j, t), 40)
      }
    }
    patch(body, 'Intake shadow', f.seal, 36, 17, (u, v) => border(u, v, 0.115))
    if (!l) {
      for (let i = 0; i < 63; i++) {
        const z = i * 0.005
        sweep(body, 'Oil cooler fins', f.dark, 0.0014, (v) => front(z, mix(0.151, 0.23, v), 0.026), 4)
      }
      for (let i = 0; i < 13; i++)
        sweep(body, 'Radiator screen', f.dark, 0.0015, (t) => border(t, (i + 1) / 14, 0.024), 14)
    }
  }
  skin(0.326, 0.348)
  skin(0.525, zn)
  patch(body, 'Front floor', f.dark, 40, 5, (u, v) =>
    V(mix(NOSE + 0.009, -1.496, v), bottom(mix(NOSE, -1.496, v)) + 0.003, s * u * 0.751),
  )
}

function arches(g: T.Group, f: Finish, kit: Livery, s: number, axle: number) {
  const r = radius(axle),
    cy = axleY(axle)
  const isFront = axle < 0
  const end = isFront ? PI : Math.acos(-0.653)
  const arch = (u: number) => {
    const a = end * u
    const x = axle - r * Math.cos(a)
    return sinPoint(x, cy + r * Math.sin(a), s)
  }
  kit.panel(
    g,
    'Wheel arch',
    s,
    112,
    27,
    (u, v) => {
      const p = arch(u)
      return sinPoint(p.x, mix(p.y, edge(p.x), v), s)
    },
    s < 0,
  )
  const seam = (u: number) => {
    if (u < 0.12) return sinPoint(axle - r, mix(bottom(axle - r), cy, u / 0.12), s)
    if (u > 0.88 && isFront) return sinPoint(axle + r, mix(cy, bottom(axle + r), (u - 0.88) / 0.12), s)
    return arch((u - 0.12) / (isFront ? 0.76 : 0.88))
  }
  const lip = (u: number, v: number) => {
    const p = seam(u)
    p.z -= s * v * 0.014
    p.y -= 0.001 * v
    return p
  }
  patch(g, 'Return lip', f.paint, 140, 3, lip)
  sweep(g, 'Wheel opening bead', f.paint, 0.0029, seam, 144)
  patch(g, 'Inner wheelhouse', f.seal, 140, 4, (u, v) => {
    const p = lip(u, 1)
    const q = seam(u)
    p.z = mix(p.z, (isFront ? 0.594 : 0.544) * s, v)
    p.y += v * 0.002
    p.x = mix(p.x, q.x, v)
    return p
  })
  if (isFront)
    patch(g, 'Front wheel tub', f.seal, 110, 3, (u, v) => {
      const p = arch(u)
      return V(p.x, mix(0.111, p.y, v), 0.587 * s)
    })
  if (!isFront) {
    const base = arch(1)
    const sideEnd = (v: number) => TAIL - 0.054 * (1 - v)
    const bridge = (u: number, v: number) => {
      const x = mix(base.x, sideEnd(v), u)
      return sinPoint(x, mix(base.y + 0.048 * u, edge(x), v), s)
    }
    kit.panel(g, 'Short tail overhang', s, 58, 16, bridge, s < 0)
    patch(g, 'Rolled lower edge', f.paint, 54, 3, (u, v) =>
      bridge(u, 0).add(V(0, 0.003 * v, -s * 0.056 * v)),
    )
  }
}
function side(g: T.Group, kit: Livery, s: number, a: number, b: number, lower = bottom, upper = edge) {
  kit.panel(
    g,
    'Flank',
    s,
    65,
    33,
    (u, v) => {
      const x = mix(a, b, u)
      return sinPoint(x, mix(lower(x), upper(x), v), s)
    },
    s < 0,
  )
}
export function upperDoor(door: T.Group, f: Finish, kit: Livery, s: number) {
  const lip = (x: number) => BASE + 0.009 * smooth(-0.136, DOOR_END, x)
  side(door, kit, s, DOOR_START, DOOR_END, lip)
  kit.panel(
    door,
    'Door shoulder',
    0,
    36,
    46,
    (u, v) => {
      const x = mix(DOOR_START, DOOR_END, v)
      return surface(x, s * mix(sillZ, width(x), u))
    },
    s < 0,
  )
  // The upward-opening door exposes both sides of the outer shoulder.
  const lining = (u: number, v: number) => {
    const x = mix(DOOR_START, DOOR_END, v)
    return surface(x, s * mix(sillZ + 0.003, width(x) - 0.012, u), -0.009)
  }
  patch(door, 'Inner shoulder', f.dark, 27, 42, lining, s > 0)
  for (const j of [0, 1]) {
    sweep(door, 'Door return', f.seal, 0.007, (v) => lining(j, v))
    sweep(door, 'End cap', f.seal, 0.006, (u) => lining(u, j))
  }
  for (const v of [0.081, 0.92])
    sweep(door, 'Pressed rib', f.seal, 0.008, (u) => lining(0.046 + 0.884 * u, v))
  const handle = (t: number) => lining(0.819, 0.362 + t * 0.257).add(V(0, -0.037 * Math.sin(t * PI), 0))
  sweep(door, 'Door pull', f.seal, 0.009, handle, 20)
  patch(door, 'Interior door card', f.seal, 23, 6, (u, v) => {
    const x = mix(DOOR_START, DOOR_END, u)
    return V(x, mix(lip(x), edge(x), v), s * (sideZ(x, lip(x)) - 0.012))
  })
  sweep(door, 'Lower shutline', f.dark, 0.0028, (t) => {
    const x = mix(DOOR_START, DOOR_END, t)
    return sinPoint(x, lip(x), s, 0.001)
  })
  for (const x of [DOOR_START, DOOR_END]) {
    const border = (u: number) => surface(x, s * mix(sillZ, width(x), u))
    sweep(door, 'Door seal', f.seal, 0.0025, border)
    sweep(door, 'Door gap', f.dark, 0.0022, (u) => sinPoint(x, mix(lip(x), edge(x), u), s, 0.001))
    patch(door, 'Door edge', f.paint, 25, 2, (u, v) => border(u).add(V(0, -0.009 * v, 0)))
  }
}
export function createBody(body: T.Group, rear: T.Group, f: Finish, kit: Livery) {
  for (const s of [1, -1]) {
    bonnet(body, f, kit, s)
    grille(body, f, s)
    arches(body, f, kit, s, -1.15)
    arches(rear, f, kit, s, 1.15)
    side(body, kit, s, NOSE, -1.486)
    side(body, kit, s, -0.814, DOOR_START)
    side(body, kit, s, DOOR_START, DOOR_END, bottom, (x) => BASE + 0.009 * smooth(-0.136, DOOR_END, x))
    side(body, kit, s, DOOR_END, SPLIT)
    side(rear, kit, s, SPLIT, 0.793)
    for (const [a, b, g] of [
      [NOSE, -1.486, body],
      [-0.814, SPLIT, body],
      [SPLIT, 0.793, rear],
    ] as const)
      patch(
        g,
        'Sill radius',
        f.paint,
        49,
        7,
        (u, v) => {
          const x = mix(a, b, u)
          const p = sinPoint(x, bottom(x), s)
          p.z -= s * (0.049 * v * v + 0.004 * v)
          p.y -= 0.011 * Math.sin((v * PI) / 2)
          return p
        },
        s > 0,
      )
    sweep(body, 'Shell seam', f.seal, 0.003, (u) =>
      sinPoint(SPLIT, mix(0.115, edge(SPLIT), u), s, 0.001),
    )
    const tub = (u: number, v: number) => {
      const x = mix(-0.763, 0.231, u)
      return V(x, 0.278 - 0.006 * v, s * mix(0.456, 0.87, v))
    }
    patch(body, 'Fuel cell', f.dark, 22, 5, tub)
    patch(body, 'Sill inside', f.seal, 22, 4, (u, v) => tub(u, 0).add(V(0, -0.152 * v, 0)))
    sweep(body, 'Frame rail', f.seal, 0.017, (u) => tub(u, 0.096).add(V(0, 0.017, 0)))
    patch(body, 'Inner fender', f.seal, 15, 4, (u, v) =>
      V(DOOR_START, mix(0.146, 0.594, v), s * mix(0.459, 0.88, u)),
    )
    patch(body, 'Tank bulkhead', f.seal, 15, 4, (u, v) =>
      V(DOOR_END, mix(0.146, 0.587, v), s * mix(0.459, 0.88, u)),
    )
    add(
      body,
      'Fuel tank casing',
      new T.BoxGeometry(0.926, 0.16, 0.376),
      f.seal,
      -0.317,
      0.194,
      s * 0.666,
    )
  }
}
