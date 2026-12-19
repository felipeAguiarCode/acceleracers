import * as T from 'three'
import {
  add,
  PI,
  mat,
  patch,
  sweep,
  oval,
  trace,
  mix,
  smooth,
  clamp,
  bell,
  V,
  type Finish,
} from './geometry'
import { FRONT, REAR, AXLE, top, side, edgeZ, edgeY, sillY } from './shape'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const A = -0.817,
  B = 0.435,
  C = 0.572,
  STEP = 0.237,
  WIN = 0.805
export const windshieldX = (z: number) => -1.015 + (A + 1.015) * (z / WIN) ** 2
export const waist = (x: number, s: number) => top(x, s * (WIN + 0.025 * smooth(-0.24, B, x)))
export const ledge = (x: number, s: number, t: number) => {
  const z = mix(Math.abs(waist(x, s).z), edgeZ(x), 1 - (1 - t) ** 2)
  return top(x, z * s)
}
function arch(body: T.Group, f: Finish, s: number, rear: boolean) {
  const cx = rear ? AXLE : -AXLE,
    cy = rear ? 0.363 : 0.329,
    r = rear ? 0.39 : 0.356
  const outline = (u: number, h = 0) => {
    const a = PI * (1 - clamp((u - 0.124) / 0.752))
    let x = cx + (r + h) * Math.cos(a)
    const t = clamp(Math.min(u, 1 - u) / 0.124)
    x += (u < 0.5 ? -1 : 1) * 0.013 * (1 - t) ** 1.5
    const y = mix(sillY(x), cy, t) + (r + h) * Math.sin(a)
    return side(x, y, s)
  }
  const blend = (u: number, v: number) => {
    const p = outline(u)
    const y = mix(p.y, edgeY(p.x), v)
    const base = side(p.x, y, s)
    const gap = Math.hypot(p.x - cx, Math.max(y - cy, 0)) - r
    base.z += s * 0.0045 * (1 - smooth(0.005, 0.039, gap)) * (1 - v)
    return base
  }
  patch(body, 'Wheel brow', f.paint, 112, 20, blend, s < 0)
  const inside = (u: number) => {
    const p = outline(u)
    p.z = s * (rear ? 0.594 : 0.574)
    return p
  }
  patch(body, 'Wheel arch return', f.paint, 112, 2, (u, v) =>
    blend(u, 0).lerp(outline(u).add(V(0, 0, -0.019 * s)), v),
  )
  patch(body, 'Wheel tub', f.dark, 104, 3, (u, v) =>
    outline(u)
      .add(V(0, 0, -0.019 * s))
      .lerp(inside(u), v),
  )
  patch(body, 'Arch liner', f.seal, 104, 2, (u, v) =>
    inside(u).lerp(V(cx, 0.254, s * (rear ? 0.594 : 0.574)), v),
  )
  sweep(body, 'Rolled lip', f.paint, 0.003, (u) => blend(u, 0), 144)
  return [outline(0).x, outline(1).x]
}
function flank(
  g: T.Group,
  f: Finish,
  s: number,
  start: number,
  end: number,
  y0: number | undefined,
  y1: number | undefined,
  n = 28,
) {
  patch(
    g,
    Math.abs(start) > 1.66 ? 'Fender end' : 'GT flank',
    f.paint,
    n,
    22,
    (u, v) => {
      const x = mix(start, end, u)
      return side(x, mix(y0 ?? sillY(x), y1 ?? edgeY(x), v), s)
    },
    s < 0,
  )
}
export function buildBody(body: T.Group, f: Finish) {
  add(body, 'Undertray', new RoundedBoxGeometry(4.035, 0.061, 1.14, 2, 0.02), f.seal, 0, 0.14, 0)
  for (const s of [-1, 1]) {
    const [f0, f1] = arch(body, f, s, false)
    const [r0, r1] = arch(body, f, s, true)
    flank(body, f, s, FRONT, f0, undefined, 0.386, 6)
    body.children.at(-1)!.name = 'Front apron'
    flank(body, f, s, FRONT, f0, 0.386, undefined, 6)
    flank(body, f, s, f1, A, undefined, undefined, 14)
    flank(body, f, s, A, B, undefined, STEP, 60)
    flank(body, f, s, B, r0, undefined, undefined, 45)
    flank(body, f, s, r1, REAR, undefined, undefined, 10)
    sweep(body, 'Bumper joint', f.seal, 0.0025, (t) => side(mix(FRONT, -AXLE - 0.352, t), 0.386, s))
    for (const x of [A, B])
      sweep(body, 'Door shut line', f.seal, 0.003, (t) => side(x, mix(STEP, edgeY(x), t), s))
    sweep(body, 'Rocker line', f.seal, 0.0028, (t) => side(mix(A, B, t), STEP, s))
    patch(body, 'Rocker', f.paint, 64, 6, (u, v) => {
      const x = mix(f1, r0, u),
        y = mix(0.118, 0.163, v)
      return side(x, y, s).add(
        V(0, 0, s * 0.022 * (1 - v ** 2) * smooth(0, 0.067, u) * smooth(1, 0.953, u)),
      )
    })
    patch(body, 'Lower blade', f.dark, 55, 8, (u, v) => {
      const x = mix(f1, r0, u)
      const p = side(x, 0.116, s)
      return V(
        x,
        0.102 + 0.014 * smooth(0.7, 0.92, v),
        mix(0.55, Math.abs(p.z) + 0.025 * pulse(u), v) * s,
      )
    })
    const pulseSide = (u: number, v: number) =>
      side(mix(A, B, u), STEP - 0.007, s).lerp(V(mix(A, B, u), 0.208, 0.703 * s), v)
    patch(body, 'Sill return', f.paint, 48, 5, pulseSide)
    add(
      body,
      'Door sill',
      new RoundedBoxGeometry(1.3, 0.1, 0.2, 2, 0.014),
      f.dark,
      -0.19,
      0.166,
      0.74 * s,
    )
    const polished = mat(0x888c94, 0.7, 0.33)
    add(
      body,
      'Scuff plate',
      new RoundedBoxGeometry(0.904, 0.008, 0.069, 2, 0.004),
      polished,
      -0.139,
      0.221,
      0.776 * s,
    )
    for (const x of [A, B]) {
      patch(body, 'Door jamb', f.paint, 30, 6, (u, v) =>
        side(x, mix(STEP, edgeY(x), u), s).lerp(V(x, mix(0.216, edgeY(x), u), s * 0.733), v),
      )
      sweep(body, 'Weatherstrip', f.seal, 0.011, (t) =>
        side(x, mix(STEP, edgeY(x), t), s).add(V(0, 0, -s * 0.08)),
      )
    }
    patch(body, 'Front fender', f.paint, 68, 38, (u, v) => {
      const x = mix(FRONT, A, u)
      const z = mix(0.512, edgeZ(x), 1 - (1 - v) ** 2)
      if (x > windshieldX(0.512) && z < WIN) {
        const zz = mix(0.512, WIN, (z - 0.512) / (WIN - 0.512))
        if (x > windshieldX(zz)) return top(windshieldX(zz), s * zz)
      }
      return top(x, s * z)
    })
    sweep(body, 'Hood shut line', f.seal, 0.0026, (t) =>
      top(mix(FRONT, windshieldX(0.512), t), s * 0.512),
    )
    patch(body, 'Quarter lip', f.paint, 14, 24, (u, v) => ledge(mix(B, C, u), s, v))
    for (const x of [A, B]) sweep(body, 'Door corner', f.seal, 0.0028, (t) => ledge(x, s, t))
    // Extend the fixed rear quarter up to the leading edge of the engine cover.
    patch(body, 'B post base', f.paint, 21, 12, (u, v) => top(mix(B, C, u), s * mix(0.53, 0.83, v)))
    sweep(body, 'Rear clamshell joint', f.seal, 0.0027, (t) =>
      side(mix(C, REAR, t), edgeY(mix(C, REAR, t)), s),
    )
    add(
      body,
      'Rear inner panel',
      new RoundedBoxGeometry(0.41, 0.512, 0.143, 2, 0.035),
      f.dark,
      0.697,
      0.437,
      0.805 * s,
    )
    add(
      body,
      'Kick panel',
      new RoundedBoxGeometry(0.155, 0.511, 0.195, 2, 0.028),
      f.dark,
      -0.893,
      0.415,
      0.735 * s,
    )
    // Locking alloy fuel cap on passenger fender.
    if (s < 0) fuel(body, f)
  }
}
function pulse(u: number) {
  return smooth(0, 0.04, u) * smooth(1, 0.96, u)
}
function fuel(body: T.Group, f: Finish) {
  const p = top(-1.027, -0.666)
  const steel = mat(0xa1a2a1, 0.87, 0.302)
  steel.name = 'Machined fuel cap'
  const base = new T.Group()
  base.position.copy(p)
  const normal = top(p.x + 0.002, p.z)
    .sub(p)
    .cross(top(p.x, p.z - 0.002).sub(p))
    .normalize()
  base.quaternion.setFromUnitVectors(V(0, 1, 0), normal)
  body.add(base)
  for (const [r, y, m] of [
    [0.076, 0.001, f.seal],
    [0.073, 0.004, steel],
    [0.057, 0.006, f.dark],
    [0.055, 0.008, steel],
  ] as const)
    add(base, 'Fuel door', new T.CylinderGeometry(r, r, 0.006, 52), m, 0, y, 0)
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4
    add(
      base,
      'Fastener',
      new T.CylinderGeometry(0.003, 0.003, 0.0025, 8),
      f.dark,
      0.065 * Math.cos(a),
      0.007,
      0.065 * Math.sin(a),
    )
  }
  add(
    base,
    'Fuel flap lever',
    new RoundedBoxGeometry(0.089, 0.009, 0.016, 2, 0.003),
    f.chrome,
    0,
    0.014,
    0,
  )
}
export function doorBase(door: T.Group, f: Finish, s: number) {
  flank(door, f, s, A, B, STEP, undefined, 78)
  patch(door, 'Door shoulder', f.paint, 64, 26, (u, v) => ledge(mix(A, B, u), s, v))
  const lining = mat(0x17181b, 0.105, 0.51)
  lining.name = 'Black leather door trim'
  patch(door, 'Fascia', lining, 48, 27, (u, v) => {
    const x = mix(A + 0.005, B - 0.006, u)
    return V(
      x,
      mix(STEP + 0.012, waist(x, s).y - 0.021, v),
      s * (0.759 - 0.018 * bell(v, 0.36, 0.08)),
    )
  })
  for (const x of [A + 0.004, B - 0.004]) {
    patch(door, 'Door end', f.paint, 28, 6, (u, v) => {
      const a = side(x, mix(STEP, edgeY(x), u), s)
      return a.lerp(V(x, mix(STEP + 0.012, waist(x, s).y - 0.021, u), s * 0.758), v)
    })
    sweep(door, 'Door seal', f.seal, 0.008, (t) =>
      V(x, mix(STEP + 0.012, waist(x, s).y - 0.021, t), s * 0.766),
    )
  }
  patch(door, 'Door top', lining, 48, 4, (u, v) => {
    const x = mix(A, B, u)
    return waist(x, s).lerp(V(x, waist(x, s).y - 0.021, s * 0.758), v)
  })
  patch(door, 'Door bottom', f.dark, 40, 3, (u, v) => {
    const x = mix(A, B, u)
    return side(x, STEP, s).lerp(V(x, STEP + 0.012, 0.758 * s), v)
  })
  add(
    door,
    'Armrest',
    new RoundedBoxGeometry(0.765, 0.048, 0.085, 3, 0.018),
    f.dark,
    -0.076,
    0.426,
    0.744 * s,
  )
  add(
    door,
    'Handle',
    new RoundedBoxGeometry(0.152, 0.02, 0.031, 2, 0.008),
    f.chrome,
    -0.209,
    0.559,
    0.737 * s,
  )
  trace(door, 'Inner pull', f.dark, 0.018, [
    V(-0.294, 0.437, 0.734 * s),
    V(-0.388, 0.509, 0.707 * s),
    V(-0.419, 0.53, s * 0.752),
  ])
  for (const [r, z, m] of [
    [0.087, 0.754, f.seal],
    [0.082, 0.751, f.chrome],
    [0.078, 0.749, f.dark],
    [0.034, 0.746, f.seal],
  ] as const)
    add(door, 'Speaker', new T.CylinderGeometry(r, r, 0.01, 42), m, -0.588, 0.361, z * s).rotation.x =
      PI / 2
  const p = side(0.313, 0.676, s)
  oval(door, 'Finger recess', f.seal, p, 0.094, 0.016, 0.004, 24)
  add(
    door,
    'Door release',
    new RoundedBoxGeometry(0.143, 0.018, 0.017, 3, 0.007),
    f.paint,
    p.x,
    p.y + 0.006,
    p.z + s * 0.006,
  ).rotation.y = -s * 0.119
}
