import * as T from 'three'
import { add, mat, tex, oval, sweep, trace, PI, patch, V, type Finish } from './geometry'
import { point, skin, topY } from './body'

// The die-cast R/T emblem belongs to the door scoop. The film car omits it.
export function sideScript() {
  const badge = mat(0xffffff, 0.38, 0.28)
  badge.name = 'R/T • red enamel'
  badge.map = tex(768, 256, (c) => {
    c.setTransform(1, 0, -0.32, 1, 96, 13)
    const logo = new Path2D(
      'M20 19 H210 Q260 19 260 62 V83 Q260 116 229 118 Q258 125 258 151 V207 H185 V158 Q185 144 161 144 H93 V207 H20 Z M93 67 V98 H168 Q188 98 188 81 Q188 67 168 67 Z M410 19 H650 V71 H569 V207 H491 V71 H410Z',
    )
    c.lineJoin = 'round'
    c.strokeStyle = '#11131a'
    c.lineWidth = 21
    c.stroke(logo)
    c.strokeStyle = '#d9dee6'
    c.lineWidth = 14
    c.stroke(logo)
    c.fillStyle = '#ed1014'
    c.fill(logo, 'evenodd')

    const slash = new Path2D('M358 2H403L313 225H268Z')
    c.stroke(slash)
    c.fill(slash)
  })
  badge.transparent = true
  badge.alphaTest = 0.25
  badge.forceSinglePass = true
  return badge
}
const signedPower = (x: number, k = 0.28) => Math.sign(x) * Math.abs(x) ** k
export function addDoorScoop(door: T.Group, f: Finish, s: number, badge: T.Material) {
  const part = new T.Group()
  part.name = 'Door scoop'
  part.userData.dynamic = true
  door.add(part)
  const p = (u: number, v: number) => {
    const edge = Math.pow(2 * v - 1, 8)
    const x = -0.727 + 0.166 * u + 0.05 * edge * (1 - 0.63 * u) + 0.018 * (1 - v)
    const y = 0.44 + 0.349 * v
    const d = 0.003 + 0.023 * Math.sin(u * 1.54) ** 1.15 * (1 - 0.84 * edge)
    return V(x, y, s * (skin(x, y, false) + d))
  }
  patch(part, 'Reversed air scoop', f.paint, 25, 44, p, s < 0)
  patch(part, 'Scoop shadow', f.seal, 6, 38, (u, v) => {
    const a = p(1, v)
    return a.lerp(point(a.x, a.y, s, 0.001), u)
  })
  sweep(part, 'Door scoop lip', f.paint, 0.0027, (t) => p(1, t))
  for (const j of [0, 1]) sweep(part, 'Door scoop edge', f.paint, 0.0016, (t) => p(t, j))
  patch(part, 'R/T medallion', badge, 22, 15, (u, v) =>
    p(0.116 + 0.777 * (s > 0 ? u : 1 - u), 0.427 + 0.135 * v).add(V(0, 0, 0.0027 * s)),
  )
}
export const STRIPE: [[number, number], [number, number], [number, number]] = [
  [2.219, 2.231],
  [2.25, 2.452],
  [2.471, 2.483],
]
export function stripeMaterial() {
  const m = mat(0x111115, 0.195, 0.39)
  m.name = 'Bumblebee stripe'
  return m
}
export function addSideDetails(g: T.Group, f: Finish, s: number) {
  const panels = new T.Group()
  panels.name = 'Quarter stripe'
  panels.userData.dynamic = true
  g.add(panels)
  const stripe = stripeMaterial()
  for (const [a, b] of STRIPE) {
    patch(
      panels,
      'Stripe',
      stripe,
      9,
      96,
      (u, v) => {
        const t = 1 - (1 - v) ** 2
        const x = a + (b - a) * u - 0.061 * Math.sin(t * PI)
        const bottom = 0.356 + 0.083 * (x - 2.373)
        return point(x, bottom + (topY(x) - bottom) * t, s, 0.0018)
      },
      s < 0,
    )
  }
  for (const front of [true, false]) {
    const x = front ? -2.159 : 2.302,
      y = front ? 0.488 : 0.541
    const lens = mat(front ? 0xea6104 : 0xaa0a0e, 0.192, 0.255)
    lens.name = front ? 'Amber side marker' : 'Rear side reflector'
    lens.emissive.setHex(front ? 0x501a02 : 0x410304)
    const pos = (t: number, r: number, p: number) => {
      const a = 2 * PI * t
      return point(
        x + 0.076 * r * signedPower(Math.cos(a)),
        y + 0.026 * r * signedPower(Math.sin(a)),
        s,
        p,
      )
    }
    patch(g, 'Side light', lens, 64, 6, (u, v) => pos(u, v, 0.005))
    sweep(g, 'Lamp seal', f.dark, 0.0024, (t) => pos(t, 1, 0.004))
    sweep(g, 'Bright trim', f.chrome, 0.0038, (t) => pos(t, 0.972, 0.0054), 80)
    for (let j = -2; j <= 2; j++)
      sweep(
        g,
        'Lens prism',
        lens,
        0.0016,
        (t) => point(x + 0.144 * (t - 0.5), y + 0.008 * j, s, 0.0058),
        10,
      )
  }
  if (s > 0) {
    const gcap = new T.Group()
    gcap.name = 'Flip-top fuel cap'
    g.add(gcap)
    gcap.position.copy(point(1.96, topY(1.96) - 0.011, 1, 0.002))
    gcap.rotation.x = 0.5
    const disc = (m: T.Material, r: number, y: number, d: number) =>
      add(gcap, 'Fuel filler', new T.CylinderGeometry(r, r, d, 56), m, 0, y)
    disc(f.seal, 0.092, 0.003, 0.013)
    disc(f.chrome, 0.089, 0.012, 0.013)
    disc(f.dark, 0.079, 0.021, 0.012)
    disc(f.chrome, 0.069, 0.032, 0.02)
    disc(f.dark, 0.058, 0.042, 0.004)
    const fuel = mat(0xf5f5fa, 0.34, 0.23)
    fuel.name = 'FUEL • lettering'
    fuel.map = tex(256, 256, (c) => {
      c.fillStyle = '#131518'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#dddde6'
      c.textAlign = 'center'
      c.font = 'bold 53px Arial'
      c.fillText('FUEL', 128, 148)
      for (const y of [86, 171]) c.fillRect(41, y, 174, 4)
    })
    add(gcap, 'Fuel insert', new T.CircleGeometry(0.057, 48), fuel, 0, 0.0445).rotation.x = -PI / 2
    add(gcap, 'Quick release', new T.BoxGeometry(0.028, 0.021, 0.035), f.chrome, -0.07, 0.033)
    add(gcap, 'Filler hinge', new T.BoxGeometry(0.025, 0.024, 0.055), f.chrome, 0.066, 0.025)
  }
}
export function addPull(g: T.Group, f: Finish, s: number) {
  const key = point(0.443, 0.763, s, 0.004)
  oval(g, 'Bright key cylinder', f.chrome, key, 0.016, 0.016, 0.008, 26)
  oval(g, 'Lock centre', f.dark, key.clone().add(V(0, 0, s * 0.006)), 0.011, 0.011, 0.004, 22)
  oval(g, 'Lock barrel', f.chrome, key.clone().add(V(0, 0, s * 0.008)), 0.01, 0.01, 0.003, 20)
  add(g, 'Keyway', new T.BoxGeometry(0.003, 0.013, 0.002), f.seal, key.x, key.y, key.z + s * 0.011)
  const base = (t: number) =>
    point(
      0.383 + 0.091 * signedPower(Math.cos(2 * PI * t), 0.35),
      0.812 + 0.014 * signedPower(Math.sin(2 * PI * t), 0.48),
      s,
      0.002,
    )
  sweep(g, 'Handle gasket', f.dark, 0.00255, base, 67)
  patch(g, 'Door handle escutcheon', f.chrome, 52, 3, (u, v) => base(u).add(V(0, 0, s * 0.012 * v)))
  patch(g, 'Pull surface', f.chrome, 52, 3, (u, v) =>
    base(u)
      .lerp(point(0.383, 0.812, s, 0.005), v)
      .add(V(0, 0, s * 0.012)),
  )
  trace(
    g,
    'Chrome pull',
    f.chrome,
    0.0095,
    [
      point(0.298, 0.812, s, 0.01),
      point(0.317, 0.816, s, 0.035),
      point(0.425, 0.816, s, 0.036),
      point(0.441, 0.813, s, 0.012),
    ],
    12,
  )
  const p = point(0.455, 0.812, s, 0.02)
  oval(g, 'Thumb button', f.dark, p, 0.014, 0.014, 0.011, 28)
  oval(g, 'Chrome button', f.chrome, p.clone().add(V(0, 0, s * 0.008)), 0.0125, 0.0125, 0.011, 26)
}
export function addMirror(g: T.Group, f: Finish, s: number) {
  const p = point(-0.416, topY(-0.416) - 0.021, s, 0.004)
  const q = V(-0.428, 1.041, s * 1.031)
  oval(g, 'Mirror gasket', f.seal, p, 0.068, 0.016, 0.024)
  oval(g, 'Chrome plinth', f.chrome, p.clone().add(V(0, 0.008, s * 0.01)), 0.064, 0.016, 0.026)
  trace(
    g,
    'Mirror stalk',
    f.chrome,
    0.013,
    [
      p,
      p.clone().add(V(-0.021, 0.038, s * 0.038)),
      q.clone().add(V(-0.035, -0.037, -s * 0.025)),
      q,
    ],
    12,
  )
  const m = new T.Group()
  m.position.copy(q)
  m.rotation.y = 0.244 * s
  g.add(m)
  oval(m, 'Mirror shell', f.chrome, V(-0.021, 0, 0), 0.032, 0.067, 0.067)
  const ring = add(m, 'Mirror edge', new T.TorusGeometry(0.064, 0.0048, 10, 56), f.chrome)
  ring.rotation.y = PI / 2
  const silver = mat(0x9daebf, 0.91, 0.099)
  silver.name = 'Rear view'
  add(m, 'Mirror', new T.CircleGeometry(0.061, 50), silver, 0.0106).rotation.y = PI / 2
}
