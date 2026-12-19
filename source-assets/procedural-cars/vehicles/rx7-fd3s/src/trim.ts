import * as T from 'three'
import { sweep, tex, add, mat, patch, PI, V, mix, spline, oval, type Finish } from './geometry'
import { point, topY } from './body'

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
    point(-0.338 + 0.077 * Math.cos(2 * PI * t), topY(-0.338) - 0.011 + 0.012 * Math.sin(2 * PI * t), s)
  patch(g, 'Mirror foot', f.paint, 42, 10, (u, v) => base(u).lerp(post(u, 0.125), v))
  sweep(g, 'Mirror base', f.seal, 0.0025, base, 48)
  patch(g, 'Mirror arm', f.paint, 34, 20, (u, v) => post(u, mix(0.125, 1, v)))
  const edge = (u: number, k = 1) => {
    const dy = power(Math.cos(2 * PI * u), 0.743)
    const dz = power(Math.sin(2 * PI * u), 0.813)
    return V(
      -0.209 - 0.038 * dz * k,
      0.896 + (0.057 * dy + 0.008 * dz) * k,
      s * (0.902 + 0.109 * dz * k),
    )
  }
  const center = V(-0.394, 0.866, s * 0.864)
  patch(
    g,
    'Aero mirror',
    f.paint,
    57,
    24,
    (u, v) => {
      const phi = v * 1.57
      const p = edge(u, Math.sin(phi))
      p.x += (center.x + 0.209) * Math.cos(phi)
      p.y += (center.y - 0.896) * (1 - v) ** 2
      p.z += (center.z - s * 0.902) * (1 - v) ** 2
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
  const badge = mat(0xffffff, 0.36, 0.231)
  badge.name = 'Bathurst R'
  badge.alphaTest = 0.3
  badge.map = tex(640, 204, (c) => {
    c.lineJoin = 'round'
    c.textAlign = 'center'
    c.font = 'italic 900 122px Arial,sans-serif'
    c.fillStyle = '#fffefb'
    c.strokeStyle = '#4a4641'
    c.lineWidth = 8
    c.strokeText('BATHURST', 231, 141, 443)
    c.fillText('BATHURST', 231, 141, 443)
    c.font = 'italic 1000 211px Arial,sans-serif'
    c.strokeText('R', 534, 179, 174)
    c.fillText('R', 534, 179, 174)
    c.fillRect(18, 160, 416, 7)
  })
  patch(g, 'Door pillar emblem', badge, 18, 6, (u, v) => {
    const y = 0.172 + 0.118 * v
    const p = quarter(0.146 + s * (u - 0.5) * 0.188, y)
    return p.add(V(0, 0.0009, s * 0.0014))
  })
}

function sideMarker(body: T.Group, f: Finish, s: number, rear: boolean) {
  const lens = mat(rear ? 0x9a0c14 : 0xef5b05, 0.291, 0.17)
  lens.name = rear ? 'Side reflector' : 'Repeater'
  lens.emissive.setHex(rear ? 0x520002 : 0x852900)
  const path = (u: number, v: number) => {
    const x = power(Math.cos(2 * PI * u), rear ? 0.63 : 0.9) * v,
      y = power(Math.sin(2 * PI * u), rear ? 0.68 : 0.945) * v
    const a = rear ? 1.719 + 0.077 * x : -0.71 + 0.047 * x
    const b = rear ? 0.468 + 0.006 * x + 0.022 * y * (1 - 0.217 * x) : 0.56 + 0.019 * y
    return point(a, b, s, 0.003 + 0.008 * (1 - v * v))
  }
  patch(body, 'Marker lens', lens, 38, 9, path)
  sweep(body, 'Marker gasket', f.seal, 0.002, (t) => path(t, 1), 47)
  sweep(body, 'Marker bezel', lens, 0.0014, (t) => path(t, 0.839), 47)
  if (!rear) oval(body, 'Repeater bulb', lens, path(0.1, 0), 0.014, 0.006, 0.002, 15)
}
export function addSideDetails(g: T.Group, f: Finish, s: number) {
  sideMarker(g, f, s, true)
  sideMarker(g, f, s, false)
  // Dark throat on the front-facing wall of the recessed air exit.
  const opening = (u: number, v: number) => {
    const a = mix(-0.744, 0.75, v)
    const y = 0.356 + 0.104 * a
    const x = -0.703 - 0.049 * a - (0.069 - 0.009 * u) * (1 - a ** 4) ** 0.312
    return point(x, y, s, 0.0008)
  }
  patch(g, 'Air extractor', f.seal, 8, 48, opening)
  for (let i = 1; i < 8; i++) sweep(g, 'Extractor vane', f.dark, 0.0017, (t) => opening(t, i / 8), 12)
  if (s === 1) {
    const cap = (u: number, r: number) =>
      point(
        1.626 + 0.076 * r * Math.cos(u * 2 * PI),
        0.647 + 0.076 * r * Math.sin(u * 2 * PI),
        s,
        0.0014,
      )
    patch(g, 'Fuel filler lid', f.paint, 50, 12, cap)
    sweep(g, 'Filler lid seam', f.seal, 0.0022, (t) => cap(t, 1), 63)
    sweep(g, 'Filler lid return', f.paint, 0.0012, (t) => cap(t, 0.967), 62)
  }
  const a = -0.581
  sweep(g, 'Lower panel seam', f.dark, 0.0015, (t) => point(a, mix(0.153, 0.229, t), s))
}
