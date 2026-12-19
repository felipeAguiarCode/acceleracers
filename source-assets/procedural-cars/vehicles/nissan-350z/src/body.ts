import * as T from 'three'
import { V, add, mix, patch, sweep, spline, clamp, PI, type Finish } from './geometry'
import { createDoorTrim } from './cabin'
import { addMirror, addSideDetails, addHandle } from './trim'
import { FRONT, REAR, AXLE, STEP, side as point, section as skin, baseY, topY } from './shape'
const ARCH = 0.372
const ARCH_CURVE = [
  [-0.372, 0],
  [-0.371, 0.195],
  [-0.368, 0.344],
  [-0.348, 0.563],
  [-0.298, 0.747],
  [-0.224, 0.874],
  [-0.117, 0.969],
  [0, 1],
  [0.117, 0.969],
  [0.224, 0.874],
  [0.298, 0.747],
  [0.348, 0.563],
  [0.368, 0.344],
  [0.371, 0.195],
  [0.372, 0],
]
const edgeY = (x: number, axle: number) =>
  mix(baseY(x), axle < 0 ? 0.704 : 0.718, clamp(spline(ARCH_CURVE, x - axle)))
const DOOR = [
  [0, -0.569, 0.367],
  [0.012, -0.589, 0.47],
  [0.046, -0.604, 0.536],
  [0.12, -0.609, 0.601],
  [0.258, -0.62, 0.671],
  [0.514, -0.624, 0.742],
  [0.763, -0.624, 0.786],
  [0.866, -0.606, 0.795],
  [0.967, -0.545, 0.803],
  [1, -0.515, 0.806],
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
    'Z33 body shell',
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
      p.z = mix(p.z, s * 0.783, v)
      p.x += (j ? -0.017 : 0.017) * v
      return p
    })
  }
  patch(g, 'Door cap', f.dark, 51, 8, (u, v) => {
    const p = face(u, 1)
    return p.lerp(V(p.x, p.y - 0.028, s * 0.773), v)
  })
  patch(g, 'Door flange', f.paint, 52, 4, (u, v) => {
    const p = face(u, 0)
    p.z = mix(p.z, 0.777 * s, v)
    return p
  })
  sweep(g, 'Door joint', f.seal, 0.0021, (t) => face(t, 0))

  addMirror(g, f, s)
  addHandle(g, f, s)
  createDoorTrim(g, f, s, doorSurface)
}
function fenders(g: T.Group, f: Finish, s: number) {
  const front = -AXLE - ARCH,
    rear = AXLE + ARCH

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
    const arch = (u: number) => {
      const x = axle - ARCH * Math.cos(PI * u)
      return point(x, edgeY(x, axle), s)
    }
    panel(
      g,
      f,
      s,
      (u, v) => {
        const p = arch(u)
        return point(p.x, mix(p.y, topY(p.x), v), s)
      },
      159,
      40,
    )
    const seam = arch
    sweep(g, 'Rolled lip', f.paint, 0.0028, seam, 152)
    patch(g, 'Inner flange', f.paint, 152, 3, (u, v) => seam(u).add(V(0, 0, -s * 0.008 * v)))
    patch(g, 'Wheelhouse', f.seal, 149, 3, (u, v) => {
      const p = seam(u)
      p.z = mix(p.z - 0.0069 * s, (axle < 0 ? 0.597 : 0.582) * s, v)
      return p
    })
    patch(g, 'Wheel tub', f.seal, 112, 8, (u, v) => {
      const p = arch(u)
      return V(p.x, mix(0.2, p.y, v), (axle < 0 ? 0.597 : 0.582) * s)
    })
  }
  for (const [x, y] of [
    [FRONT, front],
    [-AXLE + ARCH, AXLE - ARCH],
    [rear, REAR],
  ]) {
    patch(g, 'Rocker underside', f.dark, 45, 5, (u, v) => {
      const a = mix(x, y, u)
      const p = point(a, baseY(a), s)
      p.z = mix(p.z, 0.555 * s, v)
      p.y -= 0.009 * Math.sin(PI * v)
      return p
    })
  }
}

export function createBody(body: T.Group, f: Finish) {
  const a = -AXLE + ARCH,
    b = AXLE - ARCH
  add(body, 'Undertray', new T.BoxGeometry(3.806, 0.023, 1.194), f.seal, 0, 0.163)
  add(body, 'Floor pan', new T.BoxGeometry(1.71, 0.025, 1.59), f.dark, 0.04, 0.184)
  add(body, 'Footwell', new T.BoxGeometry(0.068, 0.574, 1.598), f.seal, -0.701, 0.478)
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.12, 0.533, 1.4), f.seal, 1.032, 0.497)
  add(body, 'Luggage compartment', new T.BoxGeometry(0.92, 0.062, 1.47), f.seal, 1.475, 0.762)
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
        p.z = mix(p.z, 0.744 * s, v)
        p.x += (i ? 0.017 : -0.017) * v
        p.y -= 0.037 * v * u ** 6
        return p
      })
      patch(body, 'Jamb return', f.dark, 53, 4, (u, v) => {
        const p = jamb(u)
        return V(mix(p.x + (i ? 0.017 : -0.017), flank, v), p.y - 0.037 * u ** 6, 0.746 * s)
      })
      sweep(body, 'Jamb seal', f.seal, 0.009, (u) => jamb(u).setZ(0.764 * s))
    }
    patch(body, 'Threshold', f.paint, 66, 6, (u, v) => {
      const p = doorSurface(u, 0, s)
      return p.lerp(V(p.x, 0.261, 0.752 * s), v)
    })
    patch(body, 'Sill return', f.seal, 56, 7, (u, v) => {
      const p = doorSurface(u, 0, s)
      return V(p.x, 0.261 - 0.087 * v, s * 0.752)
    })
    sweep(body, 'Scuff plate', f.chrome, 0.011, (u) => V(mix(-0.45, 0.334, u), 0.263, 0.794 * s))

    sweep(body, 'Rear bumper seam', f.seal, 0.0018, (t) => point(mix(1.559, REAR, t), 0.643, s, 0.0004))
    sweep(body, 'Front sill joint', f.dark, 0.0013, (t) =>
      point(mix(a, -0.594, t), mix(0.301, 0.294, t), s, 0.0004),
    )
    sweep(body, 'Rear sill joint', f.dark, 0.0013, (t) =>
      point(mix(0.584, b, t), mix(0.335, 0.359, t), s, 0.0004),
    )
    addSideDetails(body, f, s)
  }
}
