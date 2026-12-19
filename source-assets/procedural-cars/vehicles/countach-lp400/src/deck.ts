import * as T from 'three'
import { Finish, mix, patch, spline, sweep, V, PI } from './geometry'
import { rail } from './body'

// The LP400 has a stepped rear shelf between two tapering flying buttresses.
export const REAR_GLASS = 0.583
export const QUARTER = 0.625
const DECK = [
  [0.583, 0.557, 1.021, 0.443, 0.835],
  [0.704, 0.55, 1.008, 0.45, 0.841],
  [0.961, 0.54, 0.966, 0.461, 0.849],
  [1.181, 0.526, 0.931, 0.474, 0.855],
  [1.366, 0.512, 0.9, 0.481, 0.858],
  [1.485, 0.506, 0.878, 0.48, 0.847],
  [1.797, 0.497, 0.821, 0.468, 0.783],
  [1.906, 0.49, 0.8, 0.455, 0.764],
]
const ridge = (x: number, s: number) => V(x, spline(DECK, x, 2), s * spline(DECK, x, 1))
const lip = (x: number, s: number) => V(x, spline(DECK, x, 4), s * spline(DECK, x, 3))
const shelf = (x: number, r: number, h = 0) =>
  V(x, spline(DECK, x, 4) + h + 0.003 * (1 - r * r), r * spline(DECK, x, 3))
export function deckSide(u: number, v: number, s: number) {
  const x = mix(REAR_GLASS, 1.906, u)
  const inner = ridge(x, s)
  const outer = rail(mix(QUARTER, 1.906, u), s)
  const p = inner.lerp(outer, v)
  const tail =
    spline(
      [
        [0, 0.8],
        [0.72, 0.772],
        [1, 0.754],
      ],
      v,
    ) - mix(0.8, 0.754, v)
  p.y += 0.015 * Math.sin(PI * v) * (1 - u) + u * tail
  return p
}
export function createDeck(root: T.Group, f: Finish) {
  const { paint, seal, dark } = f
  const black = seal.clone()
  black.color.setHex(0x010101)
  black.name = 'Intake shadow'
  const satin = dark.clone()
  satin.name = 'Black aluminium'
  satin.roughness = 0.379
  for (const s of [-1, 1]) {
    const flank = (u: number, v: number) => deckSide(u, v, s)
    patch(root, 'Rear shoulder', paint, 71, 32, flank, s > 0)
    patch(
      root,
      'Buttress return',
      paint,
      64,
      8,
      (u, v) => {
        const x = mix(0.583, 1.906, u)
        return lip(x, s).lerp(ridge(x, s), v)
      },
      s < 0,
    )
    patch(
      root,
      'Tunnel side',
      dark,
      45,
      5,
      (u, v) => {
        const x = mix(0.583, 1.337, u)
        return lip(x, s)
          .lerp(ridge(x, s), v * 0.94)
          .add(V(0, 0, -0.002 * s))
      },
      s < 0,
    )
    sweep(root, 'Inner ridge', paint, 0.004, (t) => ridge(mix(0.583, 1.906, t), s), 74)
    sweep(root, 'Wing seam', seal, 0.0026, (t) => flank(t, 0.018).add(V(0, 0.001, 0)), 62)
    // An open-ended scoop with horizontal baffles feeds each radiator.
    const intake = (u: number, v: number, w: number) => {
      const x = mix(0.669 + 0.078 * v, 1.08 + 0.044 * v, u)
      const p = flank((x - REAR_GLASS) / (1.906 - REAR_GLASS), 0.061 + 0.917 * v)
      p.y += mix(0.039 + 0.129 * v, 0.005 + 0.014 * v, u) * w + 0.007 * w * Math.sin(v * PI)
      p.z += s * v * w * 0.027 * (1 - u)
      return p
    }
    patch(root, 'Radiator cowl', paint, 26, 20, (u, v) => intake(u, v, 1), s > 0)
    for (const v of [0, 1]) patch(root, 'Cowl side', paint, 24, 4, (u, w) => intake(u, v, w), s < 0)
    patch(root, 'Cowl exit', paint, 18, 4, (v, w) => intake(1, v, w))
    patch(root, 'Radiator opening', black, 28, 6, (u, v) => intake(0, u, v))
    for (const w of [0, 1]) sweep(root, 'Cowl edge', paint, 0.0046, (t) => intake(0, t, w), 28)
    for (const v of [0, 1]) sweep(root, 'Air scoop lip', paint, 0.0046, (t) => intake(t, v, 1), 30)
    for (let j = 1; j < 6; j++) {
      const r = j / 6
      patch(root, 'Intake baffle', satin, 14, 2, (u, v) =>
        intake(0, u, r + 0.03 * v).add(V(-0.005 + v * 0.003, 0, 0)),
      )
    }
    const vent = (u: number, v: number, h = 0) => {
      const x = mix(1.288 + 0.012 * v, 1.72 + 0.023 * v, u)
      const p = flank((x - REAR_GLASS) / (1.906 - REAR_GLASS), mix(0.065, 0.933, v))
      p.y += h + 0.003
      return p
    }
    patch(root, 'Quarter extractor', black, 24, 14, vent, s > 0)
    for (let i = 0; i < 9; i++) {
      patch(
        root,
        'Extractor fin',
        satin,
        3,
        14,
        (u, v) => vent((i + u * 0.59) / 9, v, 0.003 + u * 0.011),
        s > 0,
      )
      sweep(root, 'Folded edge', dark, 0.002, (t) => vent((i + 0.59) / 9, t, 0.014), 14)
    }
    for (const k of [0, 1]) sweep(root, 'Extractor border', dark, 0.004, (t) => vent(t, k), 26)
  }
  patch(root, 'Engine cover', paint, 90, 52, (u, v) => shelf(mix(0.583, 1.906, u), 2 * v - 1), true)
  // Four individual black louvres with rolled body-coloured trailing edges.
  for (let j = 0; j < 4; j++) {
    const start = 0.633 + j * 0.18
    const slot = (u: number, v: number, h = 0) => {
      const x = start + 0.118 * u + 0.014 * (2 * v - 1) ** 14 * (1 - 2 * u)
      return shelf(x, (2 * v - 1) * 0.908, h + 0.002)
    }
    patch(root, 'Engine bay vent', black, 9, 42, slot, true)
    for (let i = 0; i < 5; i++)
      patch(
        root,
        'Inside vane',
        dark,
        1,
        24,
        (u, v) => slot(0.15 * i + 0.107 * u, v, 0.001 + 0.002 * u),
        true,
      )
    sweep(root, 'Rolled engine cover', paint, 0.005, (t) => slot(0.959, t, 0.002), 46)
    sweep(root, 'Vent shadow', seal, 0.003, (t) => slot(0.022, t, 0.002), 44)
  }
  sweep(root, 'Luggage compartment', seal, 0.0032, (t) => shelf(1.36, 2 * t - 1, 0.001), 48)
  for (const s of [1, -1]) {
    sweep(root, 'Trunk rim', seal, 0.0029, (t) => shelf(mix(1.357, 1.906, t), s, 0.001), 44)
    patch(root, 'Backlight corner', dark, 4, 3, (u, v) =>
      V(0.582, mix(0.795, 1.02, v), s * mix(0.476, 0.551, u)),
    )
  }
  patch(root, 'Parcel ledge', dark, 2, 1, (u, v) => V(0.584, 0.79 + 0.049 * v, (u - 0.5) * 1.054))
}
