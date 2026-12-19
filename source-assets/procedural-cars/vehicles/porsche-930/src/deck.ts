import * as T from 'three'
import { V, patch, sweep, trace, spline, PI, mix, mat, smooth, type Finish } from './geometry'
import { crown } from './body'
import { addTurbo } from './trim'

const PROFILE = [
  [0, 0.958],
  [0.2, 0.911],
  [0.418, 0.854],
  [0.656, 0.777],
  [0.836, 0.714],
  [0.952, 0.667],
  [1, 0.629],
]
export function deck(u: number, v: number) {
  const x = mix(1.392, 2.106, v) - 0.029 * u * u * v
  const y = spline(PROFILE, v) - mix(0.021, 0.016, v) * u * u
  return V(x, y, 0.533 * u)
}
function quarter(body: T.Group, f: Finish, s: number) {
  const lamp = (v: number) => {
    const t = v * PI * 0.5,
      sn = Math.sin(t),
      cs = Math.cos(t)
    return V(mix(1.855, 2.077, cs) - 0.029 * sn * cs, mix(0.613, 0.607, sn), s * mix(0.533, 0.786, sn))
  }
  const side = (u: number, t: number) => {
    const p = deck(s, u).lerp(crown(mix(1.392, 1.855, u), s), t)
    const flat = deck(s, 1).lerp(crown(1.855, s), t)
    const delta = lamp(t).sub(flat)
    p.addScaledVector(delta, u ** 2)
    p.z += 0.022 * s * Math.sin(PI * t) * (1 - u)
    p.y += 0.013 * Math.sin(PI * t) * Math.sin(PI * u)
    return p
  }
  patch(body, 'Tail shoulder', f.paint, 50, 20, side)
  sweep(body, 'Lamp joint', f.seal, 0.003, lamp)
  patch(body, 'Hatch gutter', f.paint, 56, 3, (u, v) => {
    const p = deck(s, u)
    return p.lerp(V(p.x, p.y - 0.06, s * 0.496), v)
  })
  patch(body, 'Compartment liner', f.dark, 48, 2, (u, v) => {
    const p = deck(s, u)
    return V(p.x, mix(0.47, p.y - 0.024, v), s * 0.543)
  })
}
function teaTray(g: T.Group, f: Finish) {
  const { paint, seal, dark } = f
  const rubber = mat(0x181a1e, 0.09, 0.54)
  rubber.name = 'Tea tray • rubber edge'
  const arc = (a: number) => Math.sign(a) * Math.abs(a) ** 0.317
  const ring = (u: number) => [arc(Math.cos(2 * PI * u)), arc(Math.sin(2 * PI * u))]
  function pedestal(u: number, v: number) {
    const [x, z] = ring(u)
    const a = deck(0.912 * z, 0.394 + x * 0.288)
    const b = V(1.771 + x * 0.321, 0.886 - 0.023 * Math.abs(z) ** 5, z * 0.599)
    const p = a.lerp(b, v)
    p.z -= z * 0.044 * Math.sin(v * PI)
    p.x -= x * 0.039 * Math.sin(v * PI)
    return p
  }
  patch(g, 'Turbo plinth', paint, 148, 17, pedestal)
  sweep(g, 'Spoiler seal', seal, 0.004, (t) => pedestal(t, 0), 165)
  const tray = (x: number, z: number) => {
    const t = Math.abs(z)
    return V(
      1.792 + 0.322 * x + 0.052 * t ** 6,
      0.931 - 0.021 * x - 0.017 * t ** 4,
      0.683 * z * (1 - 0.025 * x),
    )
  }
  patch(g, 'Deck underwing', paint, 152, 8, (u, v) => {
    const [x, z] = ring(u)
    return pedestal(u, 1).lerp(tray(x, z).add(V(0, -0.036, 0)), v)
  })
  patch(g, 'Upper wing', rubber, 175, 14, (u, v) => {
    const [x, z] = ring(u)
    return tray(x * v, z * v)
  })
  const lower = (t: number) => {
    const [x, z] = ring(t)
    const p = tray(x, z)
    p.y -= 0.032
    return p
  }
  const lip = (u: number, v: number) => {
    const [x, z] = ring(u),
      a = lower(u)
    const tail = smooth(0.46, 0.98, x)
    const bump = 0.041 + 0.047 * smooth(-1, -0.31, x) + 0.014 * tail
    const side = Math.abs(z)
    const p = tray(x, z)
    const k = Math.sin(v * PI)
    p.x += 0.018 * k * x + 0.021 * tail
    p.z += z * (0.018 * k + 0.014 * v)
    p.y = a.y + v * bump
    p.x += 0.026 * side ** 4 * (1 - smooth(-0.57, 0.41, x)) * v
    return p
  }
  patch(g, 'Rubber rim', rubber, 175, 12, lip)
  patch(g, 'Rim underside', rubber, 175, 4, (u, v) => lower(u).lerp(lip(u, 0), v))
  const inside = (u: number) => {
    const [x, z] = ring(u)
    return tray(x * 0.775 - 0.087, z * 0.783).add(V(0, 0.0015, 0))
  }
  patch(g, 'Raised spoiler lip', rubber, 175, 14, (u, v) => {
    const [x, z] = ring(u)
    const a = lip(u, 1)
    const b = inside(u)
    const p = a.clone().lerp(b, v)
    p.y += Math.sin(PI * v) * 0.015 * (1 - Math.abs(z) ** 5)
    p.y -= smooth(0.11, 0.56, v) * (0.023 + 0.008 * x) * (1 - v)
    return p
  })
  const grille = (u: number, v: number) => tray(mix(-0.874, 0.695, v), u * 0.79).add(V(0, 0.007, 0))
  patch(g, 'Intercooler grille', seal, 32, 24, (u, v) => grille(2 * u - 1, v))
  for (let i = 0; i < 21; i++) {
    const t = (i + 0.5) / 21
    patch(g, 'Cooling louver', rubber, 40, 4, (u, v) => {
      const p = grille(2 * u - 1, t + (v - 0.5) * 0.032)
      return p.add(V(-0.007 * v, 0.006 + 0.008 * Math.sin(PI * v), 0))
    })
  }
  for (const u of [-0.985, -0.51, 0, 0.51, 0.985])
    sweep(g, 'Vent brace', dark, 0.005, (t) => grille(u, t).add(V(0, 0.0045, 0)))
  for (const i of [0, 1]) sweep(g, 'Intercooler grille frame', dark, 0.009, (t) => grille(2 * t - 1, i))
}
export function createDeck(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const lid = new T.Group()
  patch(body, 'Engine lid striker plate', f.dark, 52, 5, (u, v) => {
    const p = deck(2 * u - 1, 1)
    return p.lerp(V(2.057, 0.569, p.z), v)
  })
  lid.name = 'Engine lid and spoiler'
  for (const s of [-1, 1]) quarter(body, f, s)
  patch(lid, 'Rear cover', f.paint, 62, 54, (u, v) => deck(2 * u - 1, v))
  patch(lid, 'Lid liner', f.dark, 42, 34, (u, v) => deck(2 * u - 1, v).add(V(0, -0.009, 0)))
  for (const i of [0, 1]) {
    for (const edge of [(t: number) => deck(2 * t - 1, i), (t: number) => deck(2 * i - 1, t)]) {
      sweep(lid, 'Deck seal', f.seal, 0.0038, edge, 64)
      patch(lid, 'Folded lip', f.paint, 48, 2, (u, v) => edge(u).add(V(0, -0.016 * v, 0)))
      sweep(lid, 'Inner frame', f.paint, 0.008, (u) => edge(u).add(V(0, -0.016, 0)))
    }
    sweep(lid, 'Support', f.dark, 0.012, (t) => deck(2 * t - 1, i * 0.57 + 0.214).add(V(0, -0.026, 0)))
    const z = (2 * i - 1) * 0.393
    trace(body, 'Hinge', f.dark, 0.011, [V(1.372, 0.803, z), V(1.368, 0.893, z), V(1.392, 0.941, z)])
  }
  const emblem = new T.Group()
  emblem.position.copy(deck(0, 0.829)).add(V(0.003, 0.0025, 0))
  emblem.rotation.z = 1.072
  lid.add(emblem)
  addTurbo(emblem, f, V(0, 0, 0))
  teaTray(lid, f)
  merge(lid)
  const hinge = new T.Group()
  hinge.name = 'EngineLid'
  hinge.position.set(1.392, 0.944, 0)
  lid.position.copy(hinge.position).negate()
  hinge.add(lid)
  car.add(hinge)
  return (t: number) => {
    hinge.rotation.z = t * 1.142
  }
}
