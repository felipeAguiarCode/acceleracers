import * as T from 'three'
import { V, mat, mix, patch, sweep, spline, tex, smooth, type Finish } from './geometry'
import { WALL, BREAK, HALF } from './shape'
import { loft } from './surfaces'

const LID = [
  [WALL, 1.079, 0.045],
  [0.85, 1.051, 0.046],
  [1.123, 1.014, 0.052],
  [1.37, 0.966, 0.058],
  [1.56, 0.916, 0.057],
  [BREAK, 0.866, 0.051],
]
export function bonnet(x: number, u: number) {
  const t = (x - WALL) / (BREAK - WALL)
  const z = u * HALF
  const curve = mix(u * u, Math.abs(u), smooth(0.51, 1, t))
  return V(x, spline(LID, x) - spline(LID, x, 2) * curve, z)
}
function sharkFin(g: T.Group, f: Finish, s: number) {
  const label = mat(0x1b1c22, 0.308, 0.315)
  label.name = 'Veneno fin script'
  label.map = tex(768, 96, (c) => {
    c.fillStyle = 'white'
    c.transform(1, 0, -0.51, 1, 55, 0)
    c.font = 'italic 900 107px Arial'
    c.fillText('V E N E N O', 0, 87, 704)
  })
  label.transparent = true
  label.alphaTest = 0.6
  const surf = (u: number, t: number) => {
    const x = mix(WALL, BREAK, u)
    const half = 0.011 + 0.062 * (1 - t) + 0.091 * (1 - smooth(0, 0.53, u))
    const z = s * half
    const p = bonnet(x, z / HALF)
    const y = mix(p.y, 1.157 - 0.018 * (1 - u) ** 3, t)
    return V(x, y, z)
  }
  patch(g, 'Dorsal fin', f.paint, 95, 28, surf, s < 0)
  patch(g, 'Dorsal fin script', label, 24, 12, (u, v) =>
    surf(0.793 + (u - 0.5) * 0.293 * s, 0.671 + 0.168 * v).add(V(0, 0, s * 0.001)),
  )
  loft(
    g,
    'Dorsal ridge',
    f.paint,
    (t) => surf(t, 1),
    (t) => surf(t, 1).setZ(0),
    77,
    5,
  )
  loft(
    g,
    'Fin return',
    f.carbon,
    (t) => surf(1, t),
    (t) => surf(1, t).setZ(0),
    34,
  )
  loft(
    g,
    'Intake return',
    f.seal,
    (t) => surf(0, t),
    (t) => surf(0, t).setZ(0),
    22,
  )
}
function louvers(g: T.Group, f: Finish, s: number) {
  for (let i = 0; i < 3; i++) {
    const origin = 0.658 + i * 0.295
    const point = (u: number, v: number) => {
      const z = mix(0.161 - 0.017 * i, 0.581 - 0.018 * i, u)
      const delta = 0.137 * (1 - u) + 0.093 * Math.abs(u - 0.79)
      const x = origin + delta + v * (0.249 - 0.077 * Math.abs(2 * u - 1))
      const p = bonnet(x, (s * z) / HALF)
      p.y += 0.002 + 0.061 * v * (1 - 0.51 * u ** 8 - 0.57 * (1 - u) ** 8)
      return p
    }
    patch(g, 'Engine louver', f.paint, 48, 14, point)
    loft(
      g,
      'Louver throat',
      f.seal,
      (u) => point(u, 1),
      (u) => {
        const p = point(u, 1)
        return bonnet(p.x, p.z / HALF)
      },
    )
    for (const k of [0, 1])
      loft(
        g,
        'Louver side',
        f.carbon,
        (t) => point(k, t),
        (t) => {
          const p = point(k, t)
          return bonnet(p.x, p.z / HALF)
        },
      )
    sweep(g, 'Vane rim', f.dark, 0.0033, (t) => point(t, 1), 53)
    sweep(g, 'Louver crease', f.paint, 0.0038, (t) => point(0.79, t), 27)
  }
}
export function createHood(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const lid = new T.Group()
  lid.name = 'Engine_Cover'
  car.add(lid)
  const line = (u: number, v: number) => bonnet(mix(WALL, BREAK, v), 2 * u - 1)
  patch(lid, 'V12 cover', f.paint, 81, 66, line)
  patch(lid, 'Engine heat shield', f.carbon, 53, 38, (u, v) => line(u, v).add(V(0, -0.014, 0)), true)
  for (const s of [1, -1]) {
    sharkFin(lid, f, s)
    louvers(lid, f, s)
    sweep(lid, 'Engine cover seam', f.seal, 0.0032, (u) => bonnet(mix(WALL, BREAK, u), s))
  }
  for (const j of [0, 1]) {
    sweep(lid, 'Hatch seam', f.seal, 0.0028, (u) => line(u, j), 76)
    loft(
      body,
      'Bay flange',
      f.dark,
      (u) => line(u, j).add(V(0, -0.013, 0)),
      (u) => line(u, j).add(V(0, -0.09, 0)),
      74,
    )
    loft(
      lid,
      'Lid edge',
      f.dark,
      (u) => line(j, u),
      (u) => line(j, u).add(V(0, -0.014, 0)),
    )
  }
  merge(lid)
  // The rear cowling lifts off as a unit. Fade only cloned finishes.
  const fades: T.Material[] = []
  lid.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    o.material = o.material.clone()
    fades.push(o.material)
  })
  return (t: number) => {
    lid.visible = t < 0.999
    lid.position.y = 0.58 * t
    const opacity = 1 - smooth(0.39, 0.975, t)
    for (const m of fades) {
      const blend = m.name === 'Veneno fin script' || opacity < 1
      if (m.transparent !== blend) {
        m.transparent = blend
        m.needsUpdate = true
      }
      m.opacity = opacity
      m.depthWrite = opacity >= 1
    }
  }
}
