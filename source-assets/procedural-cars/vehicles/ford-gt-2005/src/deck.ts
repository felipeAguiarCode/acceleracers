import * as T from 'three'
import { add, PI, patch, sweep, oval, mix, smooth, clamp, V, type Finish } from './geometry'
import { FRONT, REAR, top, side, edgeZ } from './shape'
import { A, C, windshieldX } from './body'
import { roof } from './canopy'

const cover = (x: number, z: number) => {
  const w = Math.abs(z)
  const inlet = smooth(0.084, 0.108, w) * smooth(0.459, 0.432, w) * smooth(-1.159, -1.69, x)
  return top(x, z).add(V(0, -0.047 * inlet, 0))
}
export function hood(g: T.Group, f: Finish) {
  const surface = (u: number, v: number) => {
    const z = mix(-0.512, 0.512, u)
    return cover(mix(FRONT, windshieldX(z), v), z)
  }
  patch(g, 'Twin extractor hood', f.paint, 128, 34, surface)
  patch(g, 'Hood liner', f.dark, 76, 12, (u, v) => surface(u, v).add(V(0, -0.012, 0)), true)
  patch(g, 'Extractor wall', f.seal, 104, 3, (u, v) => {
    const z = mix(-0.512, 0.512, u)
    return top(FRONT, z)
      .lerp(cover(FRONT, z), v)
      .add(V(0, -0.014 * v, 0))
  })
  for (const s of [-1, 1]) {
    patch(g, 'Intake lip', f.paint, 34, 3, (u, v) => surface((s + 1) / 2, u).add(V(0, -0.013 * v, 0)))
    for (let j = 0; j < 20; j++) {
      const z = s * mix(0.109, 0.432, j / 19)
      sweep(g, 'Radiator fin', f.dark, 0.0015, (u) => top(FRONT, z).add(V(-0.001, -0.049 * u, 0)), 4)
    }
    sweep(g, 'Reinforcement', f.dark, 0.014, (t) => surface(0.5 + s * 0.467, t).add(V(0, -0.014, 0)))
  }
  sweep(g, 'Leading gap', f.seal, 0.0018, (t) => top(FRONT, mix(-0.511, 0.511, t)), 64)
  patch(g, 'Hood hem', f.paint, 50, 2, (u, v) => surface(u, 1).add(V(0, -0.014 * v, 0)))
  patch(g, 'Cowl outlet', f.seal, 35, 5, (u, v) =>
    cover(-1.149 + 0.057 * v, (u - 0.5) * 0.273).add(V(0, 0.002, 0)),
  )
  for (let k = 0; k < 4; k++)
    sweep(
      g,
      'Cowl vane',
      f.dark,
      0.0037,
      (t) => cover(-1.141 + 0.012 * k, 0.261 * (t - 0.5)).add(V(0, 0.004, 0)),
      12,
    )
}
const end = 1.566
function deck(x: number, z: number) {
  const q = clamp((x - C) / (end - C))
  const u = Math.abs(z)
  const final = top(x, z)
  const upper = roof(C, z)
  const y = mix(upper.y, final.y, 0.85 * q + 0.15 * q * q) + 0.013 * Math.sin(q * PI)
  const v = smooth(0.613, 0.83, u)
  return V(x, mix(y, final.y, v), z)
}
export function clamshell(g: T.Group, f: Finish) {
  const w = 0.419,
    lead = 0.652
  const shade = f.glass.clone()
  shade.opacity = 0.453
  shade.name = 'Supercharger window'
  const heat = (x: number, z: number) => deck(x, z).add(V(0, 0.002, 0))
  patch(g, 'Engine cover glazing', shade, 36, 42, (u, v) => deck(mix(lead, end, v), w * (2 * u - 1)))
  patch(g, 'Roof extension', f.paint, 40, 7, (u, v) => deck(mix(C, lead, v), w * (2 * u - 1)))
  patch(g, 'Deck center', f.paint, 50, 19, (u, v) => top(mix(end, REAR, v), w * (2 * u - 1)))
  sweep(g, 'Roof seam', f.seal, 0.0031, (t) => deck(C, mix(-0.605, 0.605, t)), 64)
  for (const s of [-1, 1]) {
    patch(g, 'Rear haunch', f.paint, 75, 55, (u, v) => {
      const x = mix(C, REAR, u)
      return deck(x, s * mix(w, edgeZ(x), 1 - (1 - v) ** 2))
    })
    const trim = (t: number, i: number) =>
      i === 0 ? deck(s > 0 ? end : lead, w * (2 * t - 1)) : deck(mix(lead, end, t), s * w)
    for (const i of [0, 1]) {
      sweep(g, 'Backlight surround', f.dark, 0.018, (t) => trim(t, i).add(V(0, -0.009, 0)))
      sweep(g, 'Backlight seam', f.seal, 0.0045, (t) => trim(t, i))
    }
    patch(g, 'Glass blackout', f.dark, 48, 7, (u, v) =>
      deck(mix(lead, end, u), s * mix(w, 0.364, v)).add(V(0, -0.003, 0)),
    )
    patch(g, 'Engine vent', f.seal, 48, 6, (u, v) =>
      heat(mix(0.738, 1.488, u), s * mix(0.451, 0.484, v)),
    )
    for (let j = 0; j < 39; j++) {
      sweep(
        g,
        'Vent blade',
        f.dark,
        0.0034,
        (t) => heat(0.746 + j * 0.0193, s * mix(0.451, 0.484, t)),
        5,
      )
    }
    patch(g, 'Rear grille', f.seal, 30, 6, (u, v) =>
      heat(mix(1.598, 1.827, u), s * mix(0.056, 0.165, v)),
    )
    for (let j = 0; j < 19; j++) {
      const x = 1.602 + j * 0.012
      patch(g, 'Louver', f.paint, 5, 2, (u, v) =>
        heat(x + 0.008 * v, s * mix(0.056, 0.165, u)).add(V(0, 0.004 * v, 0)),
      )
    }
    const a = (t: number) => deck(C, mix(0.613, edgeZ(C), t) * s)
    patch(g, 'Hatch leading seal', f.dark, 24, 2, (u, v) => a(u).add(V(0, -0.018 * v, 0)))
    sweep(g, 'B pillar shut line', f.seal, 0.0029, a)
    sweep(g, 'Rear rib', f.dark, 0.014, (t) => deck(mix(C, REAR, t), s * 0.528).add(V(0, -0.019, 0)))
    patch(g, 'Underwing', f.dark, 42, 30, (u, v) => {
      const x = mix(C, REAR, u)
      const z = mix(0.43, edgeZ(x) - 0.012, v)
      return deck(x, z * s).add(V(0, -0.015, 0))
    })
    patch(g, 'Hem', f.paint, 63, 5, (u, v) => {
      const x = mix(C, REAR, u)
      return deck(x, s * edgeZ(x)).lerp(deck(x, s * (edgeZ(x) - 0.012)).add(V(0, -0.015, 0)), v)
    })
    const duct = (u: number, v: number) => {
      const x = mix(0.663, 1.175, u),
        z = s * mix(0.633, 0.791, v)
      const p = deck(x, z)
      return p.add(V(0, 0.002 + 0.062 * (1 - u) ** 2 * Math.sin(PI * v) ** 0.47, s * 0.011 * (1 - u)))
    }
    patch(g, 'Ram air scoop', f.paint, 32, 19, duct)
    patch(g, 'Upper intake', f.seal, 22, 5, (u, v) =>
      duct(0, u).lerp(deck(0.663, mix(0.633, 0.791, u) * s), v),
    )
    sweep(g, 'Upper intake edge', f.paint, 0.0039, (t) => duct(0, t))
  }
}
export function cooling(body: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    const inlet = (u: number, v: number) => {
      const x = 0.446 + 0.334 * u - 0.053 * (2 * v - 1) ** 8
      const p = side(x, mix(0.384, 0.669, v), s)
      return p.add(V(0, 0, s * (0.008 + 0.067 * (1 - u ** 2) * Math.sin(PI * v) ** 0.35)))
    }
    patch(body, 'Side intake', f.paint, 30, 22, inlet)
    patch(body, 'Side intake black', f.seal, 25, 5, (u, v) => {
      const p = inlet(0, u)
      return p.lerp(side(0.423, p.y, s), v)
    })
    for (const m of [0, 1]) sweep(body, 'Intake reveal', f.seal, 0.003, (t) => inlet(t, m))
    sweep(body, 'Intake reveal', f.seal, 0.003, (t) => inlet(1, t))
    sweep(body, 'Side scoop lip', f.paint, 0.004, (t) => inlet(0, t))
    const latch = side(A - 0.018, 0.599, s)
    oval(body, 'Hinge recess', f.seal, latch, 0.018, 0.088, 0.005, 20)
    add(
      body,
      'Billet hinge',
      new T.CylinderGeometry(0.014, 0.014, 0.146, 24),
      f.chrome,
      latch.x,
      latch.y,
      latch.z + s * 0.009,
    )
    sweep(body, 'Rear sill joint', f.seal, 0.0024, (t) => side(mix(0.777, 0.982, t), 0.579, s))
  }
}
