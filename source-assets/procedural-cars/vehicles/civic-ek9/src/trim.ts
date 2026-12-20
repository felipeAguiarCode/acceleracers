import { typeR } from './tail'
import * as T from 'three'
import { sweep, add, mat, patch, PI, V, mix, spline, oval, type Finish } from './geometry'
import { point, topY } from './body'

const power = (x: number, k: number) => Math.sign(x) * Math.abs(x) ** k

export function addMirror(g: T.Group, f: Finish, s: number) {
  const armProfile = [
    [0, -0.39, 0.839, 0.797, 0.071, 0.042],
    [0.18, -0.387, 0.86, 0.813, 0.048, 0.034],
    [0.5, -0.379, 0.882, 0.835, 0.036, 0.033],
    [0.9, -0.361, 0.898, 0.863, 0.042, 0.041],
    [1, -0.348, 0.908, 0.883, 0.049, 0.045],
  ]
  const post = (u: number, v: number) => {
    const h = (n: number) => spline(armProfile, v, n)
    return V(
      h(1) - 0.128 + h(4) * Math.cos(PI * 2 * u),
      h(2) - 0.02 - 0.014 * Math.sin(PI * 2 * u),
      s * (h(3) + h(5) * Math.sin(PI * 2 * u)),
    )
  }
  const base = (t: number) =>
    point(
      -0.518 + 0.071 * Math.cos(2 * PI * t),
      topY(-0.518) - 0.011 + 0.009 * Math.sin(2 * PI * t),
      s,
    )
  patch(g, 'Mirror foot', f.paint, 42, 10, (u, v) => base(u).lerp(post(u, 0.125), v))
  sweep(g, 'Mirror base', f.seal, 0.0025, base, 48)
  patch(g, 'Mirror arm', f.paint, 34, 20, (u, v) => post(u, mix(0.125, 1, v)))
  const edge = (u: number, k = 1) => {
    const dy = power(Math.cos(2 * PI * u), 0.498)
    const dz = power(Math.sin(2 * PI * u), 0.525)
    return V(
      -0.409 - 0.027 * dz * k,
      0.914 + (0.061 * dy - 0.003 * dz) * k,
      s * (0.91 + 0.102 * dz * k),
    )
  }
  const center = V(-0.565, 0.909, s * 0.892)
  patch(
    g,
    'Aero mirror',
    f.paint,
    57,
    24,
    (u, v) => {
      const phi = v * 1.57
      const p = edge(u, Math.sin(phi))
      p.x += (center.x + 0.409) * Math.cos(phi)
      p.y += (center.y - 0.914) * (1 - v) ** 2
      p.z += (center.z - s * 0.91) * (1 - v) ** 2
      return p
    },
    s < 0,
  )
  patch(g, 'Mirror lip', f.paint, 48, 6, (u, v) =>
    edge(u, 1 - 0.105 * v).add(V(0.006 * Math.sin(PI * v), 0, 0)),
  )
  const glass = mat(0x9cafbf, 0.92, 0.065)
  glass.name = 'Mirror silver'
  patch(g, 'Mirror bezel', f.seal, 48, 4, (u, v) =>
    edge(u, mix(0.895, 0.825, v)).add(V(-0.004 * v, 0, 0)),
  )
  patch(g, 'Mirror glass', glass, 48, 12, (u, v) => edge(u, 0.825 * v).add(V(-0.004 * v * v, 0, 0)))
}
export function addPull(g: T.Group, f: Finish, s: number) {
  const recess = (u: number, r: number) => {
    const a = 2 * PI * u,
      c = power(Math.cos(a), 0.63),
      d = power(Math.sin(a), 0.74)
    return point(
      0.356 + 0.09 * r * c * (0.96 + d * 0.048),
      0.752 + 0.034 * r * d,
      s,
      0.001 + 0.0018 * Math.pow(r, 6),
    )
  }
  patch(g, 'Handle pocket', f.paint, 42, 8, recess)
  sweep(g, 'Handle outline', f.dark, 0.0011, (t) => recess(t, 1))
  patch(g, 'Door pull', f.paint, 42, 9, (u, r) => {
    const a = 2 * PI * u,
      c = power(Math.cos(a), 0.47),
      d = power(Math.sin(a), 0.67)
    return point(0.356 + 0.083 * r * c, 0.763 + 0.014 * r * d, s, 0.009 + 0.01 * (1 - r * r))
  })
  sweep(g, 'Finger grip', f.dark, 0.0028, (t) => point(0.296 + 0.113 * t, 0.746, s, 0.013))
  const lock = point(0.42, 0.761, s, 0.0155)
  oval(g, 'Keyhole', f.dark, lock, 0.01, 0.01, 0.008, 18)
  oval(g, 'Lock barrel', f.chrome, lock.add(V(0, 0, s * 0.002)), 0.008, 0.008, 0.0077, 18)
  add(
    g,
    'Key slot',
    new T.BoxGeometry(0.0022, 0.012, 0.002),
    f.dark,
    lock.x,
    lock.y,
    lock.z + s * 0.0074,
  )
}
export function addSideDetails(g: T.Group, f: Finish, s: number) {
  const lens = mat(0xf86e04, 0.326, 0.204)
  lens.emissive.setHex(0x772200)
  lens.name = 'Amber repeater'
  const marker = (u: number, r: number) => {
    const a = PI * 2 * u
    return point(
      -0.927 + 0.043 * r * power(Math.cos(a), 0.71),
      0.604 + 0.017 * r * power(Math.sin(a), 0.78),
      s,
      0.002 + 0.01 * (1 - r * r),
    )
  }
  patch(g, 'Repeater', lens, 40, 11, marker)
  sweep(g, 'Rubber seal', f.seal, 0.0021, (t) => marker(t, 1))
  sweep(g, 'Lamp inset', lens, 0.0023, (t) => marker(t, 0.703))
  oval(g, 'Bulb', lens, marker(0, 0), 0.014, 0.007, 0.003, 14)
  const graphic = typeR()
  patch(g, 'Type R side decal', graphic, 46, 14, (u, v) =>
    point(0.655 + 0.242 * (s > 0 ? u : 1 - u), 0.358 + 0.068 * v, s, 0.002),
  )
  if (s === 1) {
    const lid = (t: number, r: number) => {
      const a = PI * 2 * t
      return point(
        1.428 + 0.084 * r * power(Math.cos(a), 0.49),
        0.749 + 0.072 * r * power(Math.sin(a), 0.48),
        s,
        0.0016,
      )
    }
    patch(g, 'Fuel filler lid', f.paint, 68, 14, lid)
    sweep(g, 'Fuel door surround', f.seal, 0.0028, (t) => lid(t, 1), 100)
  }
}
