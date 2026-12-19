import * as T from 'three'
import { V, add, patch, sweep, oval, mix, PI, smooth, spline, type Finish } from './geometry'
import { surface, width, SPLIT, TAIL } from './profile'
import { panEnd } from './canopy'
import type { Livery } from './livery'
const R = 0.193
const CX = 0.566
const cutWidth = (x: number) => R * Math.sqrt(Math.max(0, 1 - ((x - CX) / R) ** 2))
const lift = (x: number, z: number) => {
  const t = smooth(SPLIT, 0.378, x) * smooth(1.108, 0.716, x)
  return 0.039 * t * (1 - smooth(0.199, 0.424, Math.abs(z)))
}
function skin(x: number, z: number) {
  const p = surface(x, z, lift(x, z))
  p.x -= 0.044 * smooth(1.815, TAIL, x) * (1 - smooth(0.311, 0.34, Math.abs(z)))
  return p
}
const flap = (s: number, u: number, v: number) => {
  const z = mix(0.329, 0.902, u)
  const p = skin(TAIL, z * s)
  return p.add(V(0.034 * v, 0.071 * v, 0.007 * v * s * u))
}
export function createDeck(g: T.Group, f: Finish, kit: Livery) {
  const { paint, dark, seal, chrome } = f
  for (const s of [-1, 1]) {
    for (const [a, b] of [
      [SPLIT, CX - R],
      [CX - R, CX + R],
      [CX + R, 1.136],
      [1.136, TAIL],
    ]) {
      kit.panel(
        g,
        'Kurzheck rear clip',
        0,
        108,
        Math.max(31, Math.round((b - a) * 143)),
        (u, v) => {
          const x = mix(a, b, v)
          const z = mix(cutWidth(x), width(x), u)
          return skin(x, s * z)
        },
        s < 0,
      )
    }
    patch(g, 'Fan return', paint, 60, 4, (u, v) => {
      const t = PI * u
      return skin(CX + R * Math.cos(t), R * s * Math.sin(t)).add(V(0, -v * 0.034, 0))
    })
    sweep(
      g,
      'Fan lip',
      paint,
      0.0053,
      (u) => skin(CX + R * Math.cos(PI * u), s * R * Math.sin(PI * u)),
      88,
    )
    const panels = [
      [SPLIT, 0.904, 0.326, 0.487],
      [0.285, 0.893, 0.335, 0.493],
      [0.402, 0.849, 0.341, 0.491],
      [0.565, 0.803, 0.338, 0.476],
      [0.799, 0.742, 0.329, 0.454],
      [0.956, 0.707, 0.32, 0.444],
      [1.144, 0.665, 0.316, 0.427],
      [1.27, 0.659, 0.324, 0.418],
    ]
    const sail = (u: number, v: number) => {
      const x = mix(SPLIT, 1.27, u)
      const t = smooth(0.787, 1.27, x)
      const a = spline(panels, x, 2),
        b = spline(panels, x, 3)
      const z = mix(b, a, v) + (0.052 - 0.033 * smooth(0.214, 0.56, x)) * Math.sin(v * PI)
      const e = skin(x, z * s)
      const y = mix(skin(x, s * b).y, spline(panels, x), v)
      e.y = mix(y, e.y, t)
      e.y += 0.018 * Math.sin(v * PI) * (1 - t) * smooth(SPLIT, 0.499, x)
      return e
    }
    patch(g, 'Engine fairing', paint, 66, 24, sail, s < 0)
    const wall = (u: number, v: number) => {
      const p = sail(u, 1)
      const a = skin(p.x, p.z)
      return a.lerp(p, v)
    }
    patch(g, 'Cooling channel side', paint, 64, 8, wall, s > 0)
    sweep(g, 'Shoulder ridge', paint, 0.0048, (t) => sail(t, 1), 68)
    const brand = (n: string, material: T.Material, x: number, w: number, v: number, h: number) => {
      const mark = patch(g, n, material, 42, 16, (a, b) => {
        const t = (x + (0.5 - a) * -s * w - SPLIT) / (1.27 - SPLIT)
        return sail(t, v + (b - 0.5) * h).add(V(0, 0.0033, s * 0.0041))
      })
      mark.userData.raceMark = true
    }
    brand('Tyres', kit.art.goodyear, 0.396, 0.267, 0.492, 0.359)
    brand('Fuel', kit.art.shell, 0.753, 0.277, 0.579, 0.567)
    sweep(g, 'Panel joint', f.dark, 0.0036, (u) => panEnd(s, u))
    sweep(g, 'Shut line', dark, 0.0028, (u) => surface(SPLIT, mix(0.485, width(SPLIT), u) * s, 0.002))
    const duct = (u: number, v: number) => {
      const x = mix(0.238, 0.996, u)
      const t = smooth(0.839, 1, x)
      return V(x, mix(0.738, 0.717, u) - 0.023 * t, s * (0.209 + 0.098 * v))
    }
    patch(g, 'Intake runner cover', paint, 32, 10, duct, s < 0)
    for (const j of [0, 1]) {
      patch(g, 'Cooling duct', paint, 38, 6, (u, v) => {
        const p = duct(u, j)
        return p.lerp(skin(p.x, p.z), v)
      })
      sweep(g, 'Duct edge', paint, 0.005, (t) => duct(t, j))
    }
    patch(g, 'Air outlet', seal, 12, 4, (u, v) => {
      const p = duct(1, u)
      return p.lerp(skin(p.x, p.z), v)
    })
    // Flush filler caps and a pair of NACA inlets just ahead of the rear wheels.
    const x = 0.255,
      z = s * 0.668
    const base = skin(x, z)
    for (const [h, r, m] of [
      [0.003, 0.059, seal],
      [0.006, 0.048, chrome],
      [0.007, 0.042, dark],
      [0.009, 0.038, chrome],
    ] as const) {
      const cap = add(
        g,
        'Dry break',
        new T.CylinderGeometry(r, r, 0.006, 36),
        m,
        base.x,
        base.y + h,
        base.z,
      )
      cap.rotation.z = 0.104
    }
    sweep(g, 'Cap hinge', dark, 0.005, (u) => base.clone().add(V(0, 0.013, 0.067 * (u - 0.5))), 8)
    const intake = (u: number, v: number) => {
      const x = mix(0.523, 0.86, v)
      const z = 0.757 + 0.076 * (2 * u - 1) * (0.161 + 0.839 * smooth(0, 1, v))
      return skin(x, s * z).add(V(0, 0.003 + (1 - v) * 0.004, 0))
    }
    patch(g, 'NACA aperture', f.dark, 18, 34, intake)
    patch(g, 'Inlet floor', paint, 18, 29, (u, v) => intake(u, 0.852 * v).add(V(0, 0.002, 0)))
    for (const j of [0, 1]) sweep(g, 'Slot rim', paint, 0.005, (v) => intake(j, v))
    sweep(g, 'Inlet brow', paint, 0.009, (u) => intake(u, 1))
    patch(g, 'Rear upturn', paint, 60, 7, (u, v) => flap(s, u, v))
    patch(g, 'Trailing edge', paint, 82, 7, (u, v) => {
      const z = s * mix(0.318, width(TAIL), u)
      const p = skin(TAIL, z)
      return p.add(V(-0.054 * (1 - v), 0, 0)).setY(mix(0.637, p.y, v))
    })
    patch(g, 'Inner return', paint, 8, 5, (u, v) =>
      V(mix(2.06, TAIL, u), mix(0.638, 0.817, v), 0.322 * s),
    )
    sweep(g, 'Rear lip', dark, 0.004, (u) => V(2.063, 0.637, mix(0.318, 0.897, u) * s))
    for (const t of [0.062, 0.328, 0.641, 0.955])
      oval(g, 'Flap fastener', dark, flap(s, t, 0.391).add(V(0.003, 0, 0)), 0.005, 0.006, 0.006, 10)
  }
  patch(g, 'Rear channel', paint, 31, 3, (u, v) =>
    skin(TAIL, (u - 0.5) * 0.644).add(V(0, -0.022 * v, 0)),
  )
  sweep(g, 'Trailing edge rubber', seal, 0.0038, (t) => V(2.071, 0.683, 0.644 * (t - 0.5)))
  const vault = (u: number, v: number) => {
    const x = mix(SPLIT, 0.383, v)
    const p = panEnd(u, 1)
    const z = mix(p.z, 0.33 * u, v)
    const arch = 1 - 0.069 * v * v
    return V(x, mix(p.y, arch * (0.904 - 0.016 * u * u), v), z)
  }
  patch(g, 'Airbox roof', paint, 54, 12, (u, v) => vault(2 * u - 1, v))
  patch(g, 'Cooling intake', seal, 44, 8, (u, v) => {
    const p = vault(2 * u - 1, 1)
    return p.lerp(V(0.335, 0.784, p.z), v)
  })
  sweep(g, 'Radiused intake', paint, 0.012, (t) => vault(2 * t - 1, 1))
  for (const s of [1, -1])
    patch(g, 'Roll hoop return', paint, 16, 4, (u, v) =>
      vault(s, u).lerp(V(mix(SPLIT, 0.38, u), 0.802, 0.33 * s), v),
    )
}
