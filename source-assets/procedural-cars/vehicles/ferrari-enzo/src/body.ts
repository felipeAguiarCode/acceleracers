import * as T from 'three'
import {
  V,
  PI,
  mix,
  clamp,
  mat,
  spline,
  smooth,
  patch,
  sweep,
  oval,
  trace,
  tex,
  type Finish,
} from './geometry'
import { joinFront, joinRear, sideFront, sideRear, deckEdge } from './join'
import { canopy, glassRail, mirror, mountDoor, createGlazing } from './canopy'

type Curve = (t: number) => T.Vector3
type Panel = (t: number, v: number) => T.Vector3
const point = (p: T.Vector3, q: T.Vector3, t: number) => p.clone().lerp(q, t)
const sin = (u: number) => Math.sin(PI * u)
function carbon() {
  const m = mat(0x686a70, 0.3, 0.37)
  m.name = 'Enzo • carbon weave'
  m.map = tex(128, 128, (c) => {
    c.fillStyle = '#303135'
    c.fillRect(0, 0, 128, 128)
    for (let j = 0; j < 32; j++)
      for (let i = 0; i < 32; i++) {
        c.fillStyle = (i + j) % 4 < 2 ? '#53555a' : '#343436'
        c.fillRect(i * 4, j * 4, 3, 4)
      }
  })
  m.map.wrapT = m.map.wrapS = T.RepeatWrapping
  m.map.repeat.set(10, 4)
  return m
}
const frontLine = (t: number) =>
  V(
    spline(
      [
        [0, -0.725],
        [0.3, -0.755],
        [0.72, -0.817],
        [1, -0.86],
      ],
      t,
    ),
    spline(
      [
        [0, 0.126],
        [0.282, 0.281],
        [0.51, 0.43],
        [0.877, 0.646],
        [0.965, 0.688],
        [1, 0.706],
      ],
      t,
    ),
    spline(
      [
        [0, 0.941],
        [0.23, 0.94],
        [0.282, 0.936],
        [0.313, 0.919],
        [0.67, 0.899],
        [0.905, 0.903],
        [1, 0.901],
      ],
      t,
    ),
  )
const rearLine = (t: number) =>
  V(
    spline(
      [
        [0, 0.137],
        [0.28, 0.237],
        [0.535, 0.323],
        [0.965, 0.465],
        [1, 0.47],
      ],
      t,
    ),
    spline(
      [
        [0, 0.126],
        [0.28, 0.287],
        [0.535, 0.429],
        [0.755, 0.586],
        [0.955, 0.737],
        [1, 0.775],
      ],
      t,
    ),
    spline(
      [
        [0, 0.935],
        [0.268, 0.935],
        [0.395, 0.895],
        [0.527, 0.837],
        [0.569, 0.831],
        [0.82, 0.844],
        [0.955, 0.858],
        [1, 0.858],
      ],
      t,
    ),
  )
// The shoulder ridge flows into a hollow pressing just ahead of the side intake.
const skin: Panel = (u, t) => {
  const p = point(frontLine(t), rearLine(t), u)
  p.y -= sin(u) * (0.012 + 0.044 * Math.exp(-((t - 0.46) ** 2) / 0.067))
  const fold = 0.282 + 0.253 * u
  p.z +=
    sin(u) * (0.004 + 0.032 * t - 0.009 * sin(t) - 0.014 * Math.exp(-((t - fold - 0.096) ** 2) / 0.016))
  p.z += 0.006 * sin(u) * Math.exp(-((t - fold) ** 2) / 0.0013)
  return p
}
const shoulder: Panel = (u, t) => {
  const p = point(glassRail(u), skin(u, 1), t)
  p.y += sin(t) * (0.009 + 0.006 * sin(u))
  return p
}
const mainLip = (t: number) =>
  V(
    spline(
      [
        [0, 0.324],
        [0.26, 0.466],
        [0.54, 0.59],
        [0.91, 0.721],
        [1, 0.728],
      ],
      t,
    ),
    mix(0.43, 0.811, t),
    spline(
      [
        [0, 0.837],
        [0.12, 0.893],
        [0.36, 0.958],
        [0.84, 0.987],
        [1, 0.971],
      ],
      t,
    ),
  )
const engineFoot = (u: number) =>
  V(
    mix(0.55, 1.616, u),
    0.797 + 0.091 * Math.sin(u * 1.94) - 0.023 * u,
    0.74 + 0.012 * Math.sin(PI * u) - 0.094 * u,
  )
const quarterTable = [
  // station, shoulder height, edge width, crown, widest, bottom
  [0.137, 0.741, 0.917, 0.752, 0.935, 0.126],
  [0.324, 0.756, 0.929, 0.773, 0.933, 0.126],
  [0.728, 0.811, 0.971, 0.828, 0.987, 0.124],
  [0.88, 0.831, 0.99, 0.857, 1.003, 0.124],
  [1.095, 0.845, 1.002, 0.883, 1.015, 0.124],
  [1.302, 0.849, 1.007, 0.891, 1.0175, 0.124],
  [1.475, 0.838, 1.004, 0.886, 1.015, 0.127],
  [1.603, 0.806, 0.996, 0.879, 1.008, 0.135],
  [1.709, 0.759, 0.984, 0.87, 1.001, 0.147],
  [1.76, 0.736, 0.977, 0.865, 0.997, 0.155],
]
const quarter = (x: number, k: number) => spline(quarterTable, x, k)
const joinQ = (x: number) => V(x, quarter(x, 1), quarter(x, 2))
const bottom = (x: number) => quarter(x, 5)
const arcR = 0.396
const archRise = (x: number) => {
  const delta = Math.abs(x - 1.325)
  if (delta > arcR) return bottom(x)
  return 0.364 + Math.sqrt(Math.max(0, arcR ** 2 - delta ** 2))
}
function flare(x: number, y: number) {
  const t = clamp((quarter(x, 1) - y) / (quarter(x, 1) - bottom(x)))

  const z =
    quarter(x, 4) -
    spline(
      [
        [0, quarter(x, 4) - quarter(x, 2)],
        [0.088, 0.002],
        [0.282, 0],
        [0.7, 0.011],
        [0.928, 0.02],
        [1, 0.019],
      ],
      t,
    )
  return V(x, y, mix(z, sideRear(t).z, smooth(1.632, 1.76, x)))
}

function sideTools(group: T.Group, s: number) {
  const m = mirror(s)
  const surface = (name: string, material: T.Material, a: number, b: number, fn: Panel) =>
    patch(group, name, material, a, b, (u, v) => m(fn(u, v)), s < 0)
  const line = (name: string, material: T.Material, radius: number, fn: Curve, n = 42) =>
    sweep(group, name, material, radius, (t) => m(fn(t)), n)
  return { surface, line, m }
}

function buildFender(body: T.Group, f: Finish, s: number, c: T.Material) {
  const { surface, line, m } = sideTools(body, s)
  // Behind the door, the red side wall and its raised knife edge form a true duct.
  const throat = mat(0x120e10, 0.13, 0.6)
  throat.name = 'Side intake throat'
  const vent: Panel = (u, t) => {
    const p = point(rearLine(mix(0.535, 1, t)), mainLip(t), u)
    p.z -= 0.156 * sin(u) * Math.sqrt(t)
    return p
  }
  surface('Deep side intake', throat, 19, 36, vent)
  const vane: Panel = (u, t) => {
    const a = rearLine(mix(0.535, 1, t))
    const b = mainLip(t)
    const q = point(a, b, u * (0.572 - 0.26 * t))
    q.z = mix(a.z, a.z - 0.11 * t, u * u)
    return q
  }
  surface('Scoop vane', f.paint, 14, 30, vane)
  const post: Panel = (u, v) => {
    const p = point(shoulder(1, v), point(engineFoot(0), mainLip(1), v), u)
    p.x += sin(v) * 0.018 * u
    p.y += sin(u) * 0.009
    return p
  }
  surface('Door buttress', f.paint, 20, 12, post)
  surface('Intake ceiling', c, 10, 12, (u, v) => point(post(u, 1), vent(u, 1), v))
  line('Intake splitter', f.paint, 0.005, mainLip)
  // From the foremost point of the intake past the top of the wheel opening.
  const upper = (x: number, v: number) => {
    const t = clamp((x - 0.55) / 1.066)
    const p = point(engineFoot(t), joinQ(x), v)
    if (x > 1.616) {
      const blend = (x - 1.616) / 0.144
      const inside = point(engineFoot(1), deckEdge(1.76), blend)
      p.copy(point(inside, joinQ(x), v))
    }
    const y = quarter(x, 3)
    p.y = spline(
      [
        [0, p.y + ((p.y - joinQ(x).y) * v) / Math.max(1 - v, 0.001)],
        [0.355, y - 0.005],
        [0.612, y],
        [0.846, y - 0.01 - 0.018 * smooth(1.44, 1.72, x)],
        [1, quarter(x, 1)],
      ],
      v,
    )
    if (x > 1.622) p.z = mix(p.z, joinRear(v).z, smooth(1.622, 1.76, x))
    p.y = mix(p.y, joinRear(v).y, smooth(1.66, 1.76, x))
    return p
  }
  const upperPanel: Panel = (u, v) => {
    const start = mix(0.55, 0.728, v) + sin(v) * 0.018
    const x = mix(start, 1.76, u)
    const t = clamp((x - 0.55) / 1.066)
    const p = upper(x, v)
    if (x < 0.966) {
      const q = point(engineFoot(t), joinQ(x), v)
      q.x = x
      q.y += sin(v) * 0.011
      const target = point(post(1, v), q, smooth(0, 0.165, u))
      target.x = x
      p.lerp(target, (1 - smooth(0.008, 0.181, u)) * 4 * v * (1 - v))
    }
    return p
  }
  surface('Rear fender crown', f.paint, 114, 36, upperPanel)
  // Contoured lower panel and recessed undercut ahead of the back wheel.
  const leading = (v: number) => (v < 0.535 ? rearLine(v) : mainLip((v - 0.535) / 0.465))
  const endX = 1.325 - arcR
  const low: Panel = (u, v) => {
    const a = leading(v),
      x = mix(a.x, endX, u)
    const y = mix(a.y, bottom(x) + v * (quarter(endX, 1) - bottom(x)), u)
    const p = flare(x, y)
    const k = clamp((x - a.x) / (0.93 - a.x))
    const progress = k * (1.65 - 0.65 * k)
    p.z = mix(a.z, p.z, progress)
    const recess = smooth(0.16, 0.35, x) * smooth(0.796, 0.52, x) * smooth(0.286, 0.187, y)
    p.z -= 0.048 * recess
    p.y += v * (quarter(x, 1) - mix(0.811, quarter(endX, 1), u)) * smooth(0.85, 1, v) * u
    return p.lerp(flare(x, quarter(x, 1) - (1 - v) * 0.795), smooth(0.826, 1, v) * smooth(0.0, 0.25, u))
  }
  surface('Rear haunch', f.paint, 62, 85, low)
  surface('Sill duct', c, 54, 8, (u, v) => {
    const rise = (0.166 - 0.036 * u) * smooth(0.91, 0.68, u)
    return low(0.013 + 0.755 * u, 0.004 + rise * v).add(V(0, 0, 0.002))
  })
  const arch = (u: number) => {
    const x = 1.325 - arcR * Math.cos(u * PI)
    return flare(x, archRise(x))
  }
  const aft = 1.325 + arcR
  surface('Wheel brow', f.paint, 96, 24, (u, v) => {
    const a = arch(u)
    return flare(a.x, mix(a.y, quarter(a.x, 1), v))
  })
  surface('Rear corner', f.paint, 12, 36, (u, v) => {
    const x = mix(aft, 1.76, u)
    return flare(x, mix(bottom(x), quarter(x, 1), v))
  })
  line('Rear wheel rim', f.paint, 0.006, arch, 96)
  for (const x of [endX, aft]) {
    surface('Wheelwell vertical', f.dark, 5, 8, (u, v) => {
      const p = flare(x, mix(bottom(x), 0.364, v))
      p.z = mix(p.z, 0.625, u)
      return p
    })
    line('Wheel arch return', f.paint, 0.005, (t) => flare(x, mix(bottom(x), 0.364, t)))
  }
  surface('Wheel arch liner', f.seal, 88, 6, (u, v) => {
    const p = arch(u)
    p.z = mix(p.z, 0.622, v)
    return p
  })
  surface('Wheel arch flange', f.paint, 88, 2, (u, v) => arch(u).add(V(0, 0, -v * 0.017)))
  surface('Wheel well', f.seal, 36, 8, (u, v) => V(mix(endX, aft, u), mix(0.13, 0.777, v), 0.621))
  line('Quarter crease', f.paint, 0.0025, (t) => {
    const x = mix(0.728, 1.76, t)
    return joinQ(x)
  })
  const cut = (t: number) => flare(mix(1.571, 1.69, t), mix(quarter(1.571, 1), archRise(1.69), t))
  line('Rear bumper shut line', f.dark, 0.0025, cut)
  line('Deck shut line', f.dark, 0.0025, (t) => upper(mix(1.687, 1.571, t), t))

  const lettering = mat(0xffffff, 0.36, 0.31)
  lettering.map = tex(448, 88, (ctx) => {
    ctx.clearRect(0, 0, 448, 88)
    ctx.fillStyle = '#d9d9db'
    ctx.font = 'italic bold 63px Georgia,serif'
    ctx.fillText('pininfarina', 9, 60, 430)
  })
  lettering.name = 'Pininfarina script'
  lettering.alphaTest = 0.39
  surface('Pin badge', lettering, 28, 3, (u, v) =>
    low(mix(0.589, 0.876, s > 0 ? u : 1 - u), 0.238 + 0.052 * v).add(V(0, 0, 0.002)),
  )
  // The sail panel follows the curved engine glass, with a black NACA recess at its foot.
  const sail: Panel = (u, v) => {
    const x = mix(0.55, 1.616, u)
    const a = deckEdge(x),
      b = engineFoot(u)
    return point(a, b, v).add(V(0, sin(v) * (0.027 * (1 - u)), sin(v) * 0.025 * (1 - u)))
  }
  surface('Flying buttress', f.paint, 78, 24, sail)
  line('Glass lid seal', f.dark, 0.008, (t) => deckEdge(0.55 + t * 1.21))
  surface('Quarter panel heel', f.paint, 20, 6, (u, v) => {
    const x = mix(1.616, 1.76, u)
    return point(deckEdge(x), upper(x, 0), v)
  })
  surface('Rear air vent', c, 24, 8, (u, v) =>
    sail(mix(0.577, 0.832, u), 0.3 + v * (0.48 * u + 0.02)).add(V(0, 0.003, 0.003)),
  )
  line('Vent rim', f.paint, 0.004, (t) => sail(0.835, 0.297 + 0.42 * t))
  if (s === 1) {
    const cap = (t: number, r: number) =>
      sail(0.157 + 0.061 * r * Math.cos(PI * 2 * t), 0.531 + 0.169 * r * Math.sin(PI * 2 * t)).add(
        V(0, 0.003, 0.003),
      )
    line('Fuel filler cap', f.seal, 0.003, (t) => cap(t, 1), 70)
    line('Fuel filler lip', f.paint, 0.003, (t) => cap(t, 0.932), 70)
  }
  // Close the side of the engine compartment where the glass meets the fender.
  surface('Engine compartment lining', c, 54, 6, (u, v) => {
    const p = deckEdge(mix(0.55, 1.76, u))
    return point(p, V(p.x, 0.44, 0.618), v)
  })
  const sill = (x: number) => (x < 0.137 ? 0.944 : mix(0.935, 0.984, smooth(0.137, 0.763, x)))
  surface('Carbon sill blade', c, 80, 5, (u, v) => {
    const x = mix(-0.89, endX, u)
    return V(x, mix(0.077, bottom(x), v), sill(x) + sin(v) * 0.001)
  })
  surface('Sill underside', c, 56, 3, (u, v) => {
    const x = mix(-0.89, endX, u)
    return V(x, 0.077, sill(x) * v)
  })
  surface('Rear sill return', f.seal, 20, 2, (u, v) => {
    const x = mix(0.137, endX, u)
    return V(x, bottom(x), mix(0.749, sill(x), v))
  })
  const slot: Panel = (u, t) => point(sideFront(1 - t), frontLine(t), u)
  surface('Fender outlet', c, 18, 33, (u, t) => slot(u, t).add(V(0, 0, -0.065 * sin(u))))
  surface('Fender fin', f.paint, 8, 31, (u, v) =>
    slot(u * 0.37, 0.282 + 0.685 * v).add(V(0, 0, -0.011 * u * u)),
  )
  surface('Lower fender', f.paint, 8, 6, (u, v) => slot(u, 0.282 * v))
  surface('Upper fender', f.paint, 7, 5, (u, v) => slot(u, 0.963 + 0.037 * v))
  surface('Fender to A pillar', f.paint, 24, 8, (u, v) =>
    point(joinFront(mix(0.757, 1, v)), shoulder(0, v), u),
  )
  surface('Fender return', f.dark, 30, 8, (u, v) =>
    point(joinFront(0.757 * v), V(-0.815, mix(0.708, 0.748, v), 0.714 * v), u),
  )
  surface('Cowl backing', c, 10, 4, (u, v) => point(frontLine(v), V(-0.823, 0.181 + 0.505 * v, 0.69), u))
  addMirror(body, f, m)
}

function addMirror(body: T.Group, f: Finish, m: (p: T.Vector3) => T.Vector3) {
  const silver = mat(0x91a8b7, 0.75, 0.157)
  silver.name = 'Mirror glass'
  const stem = (t: number) => m(V(-1.003 + 0.103 * t, 0.737 + 0.141 * t, 0.827 + 0.15 * t))
  const pod = (u: number, v: number) => {
    const a = u * 2 * PI
    const h = Math.sqrt(1 - (1 - v) ** 2)
    const z = Math.cos(a) * 0.117 * h
    return m(V(-0.963 + 0.128 * v + 0.106 * z, 0.887 + 0.052 * h * Math.sin(a) + 0.05 * z, 0.999 + z))
  }
  patch(body, 'Aero mirror', f.paint, 40, 18, pod)
  sweep(body, 'Mirror rim', f.paint, 0.006, (u) => pod(u, 1))
  patch(body, 'Mirror lens', silver, 40, 8, (u, v) => point(m(V(-0.832, 0.887, 0.999)), pod(u, 1), v))
  sweep(body, 'Mirror rubber trim', f.seal, 0.003, (u) => pod(u, 1).add(V(0.003, 0, 0)))
  oval(body, 'Mirror base', f.paint, stem(0), 0.053, 0.017, 0.04, 24)
  patch(body, 'Mirror stalk', f.paint, 26, 8, (u, v) =>
    stem(v).add(
      m(V(0.034 * Math.cos(u * 2 * PI), -0.009 * Math.sin(u * 2 * PI), 0.012 * Math.sin(u * 2 * PI))),
    ),
  )
}
const doorInside: Panel = (u, t) => {
  const p = skin(u, t)
  p.z = 0.712 + 0.032 * t + 0.009 * sin(u)
  p.y = 0.292 + 0.383 * t + 0.03 * sin(u) * Math.sin(t * PI) + 0.066 * u
  return p
}
function buildDoor(door: T.Group, f: Finish, s: number, c: T.Material) {
  const { surface, line, m } = sideTools(door, s)
  surface('Door skin', f.paint, 46, 74, skin)
  surface('Shoulder', f.paint, 48, 14, shoulder)
  line('Front cut', f.seal, 0.0035, frontLine)
  line('Rear cut', f.seal, 0.0035, rearLine)
  for (const u of [0, 1]) {
    line('Edge', f.seal, 0.0034, (v) => shoulder(u, v))
    surface('Carbon door end', c, 10, 48, (t, v) => point(skin(u, v), doorInside(u, v), t))
  }
  surface('Hollow door', c, 32, 10, (u, v) => point(skin(u, 0), doorInside(u, 0), v))
  surface('Carbon inner door', c, 34, 24, doorInside)
  surface('Door cap', f.dark, 30, 6, (u, v) => point(doorInside(u, 1), glassRail(u), v))
  const grip = (u: number) =>
    m(doorInside(mix(0.24, 0.72, u), 0.28 + 0.11 * u + 0.09 * Math.cos(PI * u))).add(
      V(0, 0, -s * 0.066 * sin(u)),
    )
  trace(door, 'Door pull', f.dark, 0.019, [0, 0.125, 0.75, 0.99].map(grip), 10)
  sweep(door, 'Armrest seam', f.seal, 0.004, (t) => grip(t).add(V(0, 0.019, 0)))
  const release = mat(0xdb2124, 0.08, 0.58)
  release.name = 'Emergency release'
  trace(
    door,
    'Inner latch',
    release,
    0.008,
    [0.59, 0.645, 0.688].map((v, i) => m(doorInside(v, 0.69)).add(V(0, 0, -s * [0, 0.038, 0][i]))),
  )
  const h = skin(0.936, 0.951)
  oval(door, 'Handle pocket', f.dark, m(h), 0.041, 0.011, 0.006, 20)
  oval(
    door,
    'Flush release',
    f.paint,
    m(skin(0.935, 0.956)).add(V(0, 0, s * 0.005)),
    0.038,
    0.008,
    0.006,
    20,
  )
}
export function createBody(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const c = carbon()
  canopy(body, f)
  const doors: Array<(v: number) => void> = [],
    runners: Array<(v: number) => void> = []
  for (const s of [1, -1]) {
    buildFender(body, f, s, c)
    const { surface, line, m } = sideTools(body, s)
    const door = new T.Group()
    door.name = 'Butterfly door'
    buildDoor(door, f, s, c)
    runners.push(createGlazing(door, f, s))
    merge(door)
    doors.push(mountDoor(car, door, s))
    const tub = (u: number, v: number) =>
      V(mix(-0.768, 0.307, u), 0.11 + 0.17 * v + 0.047 * u * v, 0.862 - 0.122 * v)
    surface('Carbon tub', c, 46, 8, tub)
    surface('Sill step', f.seal, 36, 6, (u, v) =>
      point(tub(u, 1), V(mix(-0.763, 0.335, u), 0.28 + 0.046 * u, 0.643), v),
    )
    surface('Step inside', f.dark, 24, 4, (u, v) =>
      V(mix(-0.763, 0.335, u), mix(0.113, 0.28 + 0.046 * u, v), 0.643),
    )
    line('Door seal', f.seal, 0.011, (t) => tub(t, 1))
    for (const u of [0, 1]) {
      surface('Door jamb', c, 12, 28, (q, t) =>
        point(doorInside(u, t), V(u ? 0.552 : -0.875, mix(0.133, 0.743, t), 0.622), q),
      )
      line('Closure seal', f.seal, 0.012, (t) => doorInside(u, t))
    }
    surface('Behind sill', c, 16, 8, (u, v) => point(tub(1, u), rearLine(0.54 * u), v))
    surface('Opening front', c, 14, 5, (u, v) => point(tub(0, u), frontLine(0.49 * u), v))
    surface('Sail panel backing', f.dark, 22, 16, (u, v) =>
      point(V(0.552, 0.691, 0.611), point(glassRail(1), V(0.55, 1.083, 0.51), v), u),
    )
    for (const z of [0.662, 0.72])
      oval(body, 'Hinge', f.chrome, m(V(-0.813, 0.646, z)), 0.013, 0.016, 0.017, 16)
  }
  patch(body, 'Flat floor', f.seal, 6, 2, (u, v) => V(mix(-1.48, 1.721, u), 0.081, v * 1.3 - 0.65))
  return {
    openDoors: (v: number) => doors.forEach((fn) => fn(clamp(v))),
    setWindows: (v: number) => runners.forEach((fn) => fn(v)),
  }
}
