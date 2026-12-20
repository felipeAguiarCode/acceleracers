import * as T from 'three'
import {
  smooth,
  sweep,
  tex,
  add,
  mat,
  patch,
  PI,
  V,
  mix,
  spline,
  oval,
  type Finish,
} from './geometry'
import { point, topY, duct, baseY } from './body'

type Face = (u: number, v: number) => T.Vector3
const power = (x: number, k: number) => Math.sign(x) * Math.abs(x) ** k

export function addMirror(g: T.Group, f: Finish, s: number) {
  const armProfile = [
    [0, -0.335, 0.768, 0.769, 0.071, 0.042],
    [0.18, -0.329, 0.789, 0.787, 0.048, 0.034],
    [0.5, -0.314, 0.834, 0.825, 0.036, 0.033],
    [0.9, -0.306, 0.86, 0.863, 0.042, 0.041],
    [1, -0.302, 0.87, 0.883, 0.049, 0.045],
  ]
  const post = (u: number, v: number) => {
    const h = (n: number) => spline(armProfile, v, n)
    return V(
      h(1) + h(4) * Math.cos(PI * 2 * u),
      h(2) - 0.014 * Math.sin(PI * 2 * u),
      s * (h(3) + h(5) * Math.sin(PI * 2 * u)),
    )
  }
  const base = (t: number) =>
    point(
      -0.338 + 0.077 * Math.cos(2 * PI * t),
      topY(-0.338) - 0.011 + 0.012 * Math.sin(2 * PI * t),
      s,
    )
  patch(g, 'Mirror foot', f.lower, 42, 10, (u, v) => base(u).lerp(post(u, 0.125), v))
  sweep(g, 'Mirror base', f.seal, 0.0025, base, 48)
  patch(g, 'Mirror arm', f.lower, 34, 20, (u, v) => post(u, mix(0.125, 1, v)))
  const edge = (u: number, k = 1) => {
    const dy = power(Math.cos(2 * PI * u), 0.743)
    const dz = power(Math.sin(2 * PI * u), 0.813)
    return V(
      -0.209 - 0.038 * dz * k,
      0.896 + (0.057 * dy + 0.008 * dz) * k,
      s * (0.924 + 0.101 * dz * k),
    )
  }
  const center = V(-0.394, 0.866, s * 0.864)
  patch(
    g,
    'Aero mirror',
    f.lower,
    57,
    24,
    (u, v) => {
      const phi = v * 1.57
      const p = edge(u, Math.sin(phi))
      p.x += (center.x + 0.209) * Math.cos(phi)
      p.y += (center.y - 0.896) * (1 - v) ** 2
      p.z += (center.z - s * 0.924) * (1 - v) ** 2
      return p
    },
    s < 0,
  )
  patch(g, 'Mirror lip', f.lower, 48, 6, (u, v) =>
    edge(u, 1 - 0.105 * v).add(V(0.006 * Math.sin(PI * v), 0, 0)),
  )
  const glass = mat(0x9cafbf, 0.92, 0.065)
  glass.name = 'Mirror silver'
  patch(g, 'Mirror bezel', f.seal, 48, 4, (u, v) =>
    edge(u, mix(0.895, 0.825, v)).add(V(-0.004 * v, 0, 0)),
  )
  patch(g, 'Mirror glass', glass, 48, 12, (u, v) => edge(u, 0.825 * v).add(V(-0.004 * v * v, 0, 0)))
}
export function addPull(g: T.Group, f: Finish, s: number, pane: Face) {
  const width = (v: number) => 0.118 * (1 - v) ** 1.17 + 0.022
  const place = (u: number, v: number) => pane(1 - u * width(v), v).add(V(0.001, 0, 0.0025 * s))
  patch(g, 'Concealed handle panel', f.dark, 20, 37, place)
  sweep(g, 'Window channel', f.seal, 0.0065, (t) => place(1, t))
  const handle = (u: number, r: number) => {
    const a = Math.cos(2 * PI * u) * r,
      b = Math.sin(2 * PI * u) * r
    const p = place(0.511 + 0.382 * a, 0.181 + 0.098 * b - 0.023 * a)
    p.z += s * (0.005 + 0.007 * (1 - r * r))
    return p
  }
  patch(g, 'Recessed door pull', f.seal, 40, 9, handle)
  sweep(g, 'Handle surround', f.dark, 0.0035, (t) => handle(t, 1))
  patch(g, 'Lever', f.lower, 24, 7, (u, v) =>
    handle(0.04 + 0.414 * u, 0.24 + 0.613 * v).add(V(0, 0, 0.002 * s)),
  )
  const lock = place(0.493, 0.351)
  oval(g, 'Door lock', f.seal, lock, 0.013, 0.013, 0.009, 18)
  oval(g, 'Lock barrel', f.chrome, lock.clone().add(V(0, 0, 0.005 * s)), 0.01, 0.01, 0.007, 18)
  add(g, 'Key', new T.BoxGeometry(0.0022, 0.011, 0.003), f.dark, lock.x, lock.y, lock.z + 0.012 * s)
}
export function addDecal(g: T.Group, s: number, quarter: Face) {
  const mark = mat(0xffffff, 0.31, 0.26)
  mark.name = 'VeilSide • quarter script'
  mark.alphaTest = 0.34
  mark.map = tex(640, 192, (c) => {
    c.fillStyle = '#eeeee9'
    c.textAlign = 'center'
    c.font = 'italic 900 119px Georgia,serif'
    c.lineWidth = 7
    c.strokeStyle = '#18171d'
    c.strokeText('VeilSide', 320, 126, 608)
    c.fillText('VeilSide', 320, 126, 608)
    c.fillRect(36, 148, 568, 6)
  })
  patch(g, 'Sail script', mark, 24, 8, (u, v) =>
    quarter(0.146 + s * (u - 0.5) * 0.18, 0.185 + 0.108 * v).add(V(0, 0.001, 0.002 * s)),
  )
}
function honeycomb() {
  const m = mat(0xffffff, 0.11, 0.5)
  m.name = 'Fortune • side vent mesh'
  m.map = tex(768, 768, (c) => {
    c.fillStyle = '#07080a'
    c.fillRect(0, 0, 768, 768)
    c.lineWidth = 1.7
    c.strokeStyle = '#3a3a3f'
    for (let j = 0; j <= 33; j++)
      for (let i = -1; i < 43; i++) {
        c.beginPath()
        const x = i * 19.05 + (j % 2) * 9.525,
          y = j * 16.5
        for (let a = 0; a <= 6; a++) {
          c.lineTo(x + 11 * Math.sin((a * PI) / 3), y + 11 * Math.cos((a * PI) / 3))
        }
        c.stroke()
      }
  })
  return m
}
const weave = honeycomb()
function extractor(g: T.Group, f: Finish, s: number, rear: boolean) {
  const at = (u: number, v: number, k: number, offset: number) => {
    const t = (2 * v - 1) * k
    const { mid, half, y } = duct(t, rear)
    const x = mid + (2 * u - 1) * half * k * Math.pow(1 - Math.abs(2 * v - 1) ** 3.1, 1 / 3.1)
    return point(x, y, s, offset)
  }
  const edge = (t: number, k: number, offset: number) => {
    const q = power(Math.cos(t * 2 * PI), 2 / 3.1) * k,
      u = power(Math.sin(t * 2 * PI), 2 / 3.1) * k
    const { mid, half, y } = duct(q, rear)
    return point(mid + u * half, y, s, offset)
  }
  patch(g, 'Duct liner', weave, 32, 58, (u, v) => at(u, v, 0.747, 0.0042), s < 0)
  patch(g, 'Intake bevel', f.lower, 95, 10, (u, v) => edge(u, 0.713 + 0.202 * v, 0.0041), s > 0)
  sweep(g, 'Lip gasket', f.seal, 0.0038, (u) => edge(u, 0.912, 0.0037), 103)
  sweep(g, 'Radiused inlet', f.paint, 0.0031, (u) => edge(u, 0.999, 0.0023), 105)
  if (!rear) {
    for (let i = 0; i < 3; i++) {
      const q = 0.229 + 0.264 * i
      patch(g, 'Wing vent fin', f.dark, 25, 6, (u, v) => {
        const p = at(u, q + 0.031 * (v - 0.5), 0.874, 0.004)
        p.z += s * (0.045 + 0.015 * Math.cos(v * PI)) * Math.sin(PI * u)
        return p
      })
      sweep(g, 'Vane edge', f.lower, 0.0025, (u) => {
        const p = at(u, q - 0.0155, 0.874, 0.004)
        p.z += s * 0.06 * Math.sin(PI * u)
        return p
      })
    }
  }
}
function sill(g: T.Group, f: Finish, s: number) {
  const blade = (u: number, v: number) => {
    const x = mix(-0.857, 0.857, u)
    const arch = smooth(0.58, 0.855, Math.abs(x))
    const z = 0.949 + 0.024 * arch - 0.007 * Math.sin(PI * u)
    const a = point(x, baseY(x) + 0.023, s)
    a.y = mix(a.y, 0.097 + 0.023 * arch, v)
    a.z = mix(a.z - 0.013 * s, s * z, v)
    return a
  }
  patch(g, 'Side undertray', f.lower, 84, 9, blade)
  patch(g, 'Side blade', f.lower, 84, 6, (u, v) =>
    blade(u, 1).add(V(0, -0.02 * v, s * 0.002 * Math.sin(PI * v))),
  )
  patch(g, 'Side blade base', f.lower, 84, 3, (u, v) => blade(u, v).add(V(0, -0.02, 0)))
  const fin = (u: number, v: number) => {
    const x = mix(-0.857, 0.857, u)
    const arch = smooth(0.603, 0.875, Math.abs(x))
    const dart = 0.085 * smooth(0.666, 0.866, x)
    const p = point(x, 0.199 + 0.032 * arch + dart, s, 0.001)
    const b = blade(u, 0.77)
    return b.lerp(p, v).add(V(0, 0, s * (0.004 + 0.018 * arch) * Math.sin(v * PI)))
  }
  patch(g, 'Fortune rocker', f.paint, 116, 20, fin, s < 0)
  sweep(g, 'Skirt cut line', f.seal, 0.0024, (u) => fin(u, 1), 111)
  sweep(g, 'Lower rim', f.paint, 0.004, (u) => fin(u, 0.014), 101)
  for (const j of [0, 1]) {
    patch(g, 'Sill end cap', f.dark, 12, 3, (u, v) => {
      const p = fin(j, u)
      p.z = mix(p.z, s * 0.644, v)
      return p
    })
  }
}
export function addSideDetails(g: T.Group, f: Finish, s: number) {
  extractor(g, f, s, false)
  extractor(g, f, s, true)
  sill(g, f, s)
  if (s === 1) {
    const cap = (u: number, r: number) =>
      point(
        1.64 + 0.079 * r * Math.cos(2 * PI * u),
        0.689 + 0.075 * r * Math.sin(2 * PI * u),
        s,
        0.0016,
      )
    patch(g, 'Fuel filler lid', f.paint, 72, 12, cap)
    sweep(g, 'Filler lid seam', f.seal, 0.0022, (t) => cap(t, 1), 72)
  }
  const indicator = mat(0xc3c4c5, 0.37, 0.19)
  indicator.name = 'Crystal repeater'
  const loc = point(-0.683, 0.69, s, 0.002)
  oval(g, 'Seal', f.seal, loc, 0.045, 0.014, 0.009)
  oval(g, 'Side repeater', indicator, loc.add(V(0, 0.003, s * 0.004)), 0.043, 0.011, 0.01)
  oval(g, 'Amber side bulb', mat(0xf37909), loc.add(V(0, 0, s * 0.009)), 0.017, 0.008, 0.004)
}
