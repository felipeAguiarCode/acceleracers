import * as T from 'three'
import { crown, skin, topY, topZ } from './body'
import { typeSMark } from './tail'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  trace,
  patch,
  mix,
  PI,
  smooth,
  sweep,
  spline,
  mat,
  tex,
  type Finish,
} from './geometry'

const START = 1.505
const TURN = 1.975
const TAIL = 2.194
const HEIGHT = 0.779
const OPENING = 0.623
const rearX = (z: number) => TAIL - 0.024 * (z / 0.736) ** 2
const tilt = (x: number) => smooth(START, TURN, x)
const deckHeight = (x: number) =>
  spline(
    [
      [START, topY(START) + 0.018],
      [1.635, 0.844],
      [1.815, 0.817],
      [1.975, 0.799],
      [2.143, 0.79],
      [2.175, 0.786],
      [2.194, 0.779],
    ],
    x,
  )
function floor(x: number, u: number) {
  const t = tilt(x)
  const z = mix(topZ(START), OPENING, t) * u
  const back = smooth(TURN, TAIL, x)
  return V(x - back * (TAIL - rearX(z)), deckHeight(x) - 0.018 * (1 - t) * u * u, z)
}

// The inner wall of each upright blends out below the root of the sail panel.
function shoulder(x: number, s: number, u: number) {
  const k = tilt(x),
    e = floor(x, s),
    end = crown(x, s)
  const base = mix(e.y, end.y, u)
  const rise = smooth(1.59, 1.973, x)
  const y = spline(
    [
      [0, 0],
      [0.12, 0.023],
      [0.22, 0.124],
      [0.34, 0.65],
      [0.44, 0.963],
      [0.57, 1],
      [0.82, 0.983],
      [1, 0.9],
    ],
    u,
  )
  const z = spline(
    [
      [0, 0],
      [0.12, 0.049],
      [0.22, 0.085],
      [0.34, 0.143],
      [0.44, 0.218],
      [0.57, 0.374],
      [0.82, 0.793],
      [1, 1],
    ],
    u,
  )
  const p = e.clone().lerp(end, mix(u, z, rise))
  p.y = mix(base, mix(e.y, end.y, y / 0.9), k)
  return p
}
const profile = (u: number) =>
  spline(
    [
      [0, 0.623],
      [0.12, 0.63],
      [0.22, 0.634],
      [0.34, 0.642],
      [0.44, 0.652],
      [0.57, 0.666],
      [0.82, 0.683],
      [1, 0.694],
    ],
    u,
  )
const roofY = (u: number) =>
  spline(
    [
      [0, 0.779],
      [0.12, 0.782],
      [0.22, 0.792],
      [0.34, 0.852],
      [0.44, 0.891],
      [0.57, 0.902],
      [0.82, 0.901],
      [1, 0.894],
    ],
    u,
  )
function bridge(t: number, s: number, u: number) {
  const p = shoulder(TURN, s, u)
  const z = profile(u)
  const edge = floor(mix(TURN, TAIL, t), s)
  const q = edge.clone()
  q.z = s * mix(Math.abs(p.z), z, t * t)
  q.y = mix(p.y, roofY(u), t) + 0.007 * Math.sin(PI * t) * smooth(0.17, 0.63, u)
  if (u === 0) q.y = edge.y
  else q.y += (edge.y - mix(0.799, 0.779, t)) * (1 - smooth(0, 0.25, u))
  q.x = mix(TURN, rearX(z), t) - 0.002 * smooth(0.55, 1, u) * Math.sin(PI * t)
  if (u === 0) return edge
  q.x = mix(edge.x, q.x, smooth(0, 0.22, u))
  return q
}

function perimeter(t: number, s: number) {
  if (t < 0.18) {
    const z = mix(0.694, 0.736, t / 0.18)
    return V(rearX(z), HEIGHT, s * z)
  }
  const a = ((t - 0.18) / 0.82) * PI * 0.5
  return V(TURN + 0.195 * Math.cos(a), HEIGHT, s * (0.736 + 0.115 * Math.sin(a)))
}
function quarter(t: number, h: number, s: number) {
  const q = bridge(Math.cos(PI * 0.5 * t), s, 1)
  const p = perimeter(t, s)
  const y = mix(HEIGHT, q.y, h)
  const side = skin(TURN, mix(HEIGHT, 0.89, h), 1)
  const k = (side.z - 0.755) / (0.851 - 0.755)
  const rr = Math.sin((PI * t) / 2)
  const span = mix(1 - h, k, rr)
  const z = mix(q.z, p.z, span)
  const x = mix(q.x, p.x, 1 - h)
  return V(x, y, z)
}

// The upper half of the spoiler supports moves with the trunk lid. The
// outer shoulders and the small corner reflectors stay on the quarter panels.
function buildTrunk(g: T.Group, lid: T.Group, f: Finish) {
  patch(lid, 'Luggage lid', f.paint, 62, 68, (u, v) => floor(mix(START, TAIL, v), 2 * u - 1))
  sweep(g, 'Rear glass gasket', f.seal, 0.003, (t) => floor(START, 2 * t - 1))
  for (const s of [-1, 1]) {
    for (const moving of [true, false]) {
      const group = moving ? lid : g
      const section = (u: number) => (moving ? 0 : 0.5) + u * 0.5
      patch(
        group,
        'Sail panel',
        f.paint,
        20,
        40,
        (u, v) => shoulder(mix(START, TURN, v), s, section(u)),
        s < 0,
      )
      patch(group, 'Spoiler upright', f.paint, 20, 30, (u, v) => bridge(v, s, section(u)), s < 0)
      patch(
        group,
        'Buttress end',
        f.paint,
        20,
        9,
        (u, v) => {
          const p = bridge(1, s, section(u))
          p.y = mix(HEIGHT, p.y, v)
          p.x = rearX(p.z)
          return p
        },
        s > 0,
      )
    }
    patch(g, 'Rounded tail corner', f.paint, 56, 32, (u, v) => quarter(u, v, s), s > 0)
    const seam = (t: number) =>
      t < 0.7 ? shoulder(mix(START, TURN, t / 0.7), s, 0.5) : bridge((t - 0.7) / 0.3, s, 0.5)
    sweep(g, 'Wing joint', f.dark, 0.0023, seam, 70)
    patch(g, 'Gutter wall', f.paint, 70, 6, (u, v) => {
      const p = seam(u)
      return p.lerp(V(mix(1.571, 2.135, u), deckHeight(p.x) - 0.054, s * 0.565), v)
    })
    patch(
      lid,
      'Wing support skin',
      f.paint,
      70,
      6,
      (u, v) => {
        const p = seam(u)
        const inside = floor(mix(START, TAIL, u), s)
        inside.y -= 0.02
        return p.lerp(inside, v)
      },
      s < 0,
    )
    sweep(lid, 'Sill trim', f.seal, 0.002, (t) => floor(TAIL, s * t))
  }
  const surface = (u: number, v: number, inset: number) =>
    floor(mix(START, TAIL, v), 2 * u - 1).add(V(0, -inset, 0))
  patch(lid, 'Stamped inner skin', f.paint, 38, 24, (u, v) => surface(u, v, 0.02), true)
  for (const k of [0, 1]) {
    patch(lid, 'Luggage lid return', f.paint, 38, 3, (u, v) => surface(u, k, 0.02 * v))
    sweep(lid, 'Return bead', f.paint, 0.01, (u) =>
      surface(mix(0.03, 0.97, u), k ? 0.923 : 0.061, 0.022),
    )
    const flange = k ? 0.89 : 0.11
    for (const direction of [1, -1]) {
      sweep(lid, 'Stamped rib', f.paint, 0.012, (t) =>
        surface(mix(flange, 0.5, t), mix(0.11, 0.87, direction > 0 ? t : 1 - t), 0.02),
      )
    }
    const p = surface(flange, 0.84, 0.024)
    add(lid, 'Wing mount pad', new T.CylinderGeometry(0.018, 0.018, 0.006, 20), f.dark, p.x, p.y, p.z)
    add(
      lid,
      'Wing mount nut',
      new T.CylinderGeometry(0.007, 0.007, 0.007, 6),
      f.chrome,
      p.x,
      p.y - 0.005,
      p.z,
    )
  }
  trace(lid, 'Trunk striker', f.chrome, 0.0038, [
    V(2.147, 0.771, -0.021),
    V(2.147, 0.735, -0.018),
    V(2.147, 0.735, 0.018),
    V(2.147, 0.771, 0.021),
  ])
}

function endLamp(g: T.Group, f: Finish, s: number) {
  const lens = mat(0x84070d, 0.28, 0.205)
  lens.name = 'Rear corner reflector'
  lens.map = tex(256, 128, (c) => {
    c.fillStyle = '#dbdbdb'
    c.fillRect(0, 0, 256, 128)
    c.fillStyle = '#747474'
    for (let i = 0; i < 256; i += 7) c.fillRect(i, 0, 1.7, 128)
    for (let i = 0; i < 128; i += 5) c.fillRect(0, i, 256, 1.5)
  })
  const corner = (u: number, v: number, offset: number) => {
    const k = smooth(0, 1, v)
    const angle = 0.18 + (0.82 * 0.385) / (PI / 2)
    const split = mix(angle, 0.051, 0.77 * v + 0.23 * v ** 4)
    const a = mix(-0.222 + 0.064 * k, split, u)
    const h = 0.96 * v
    if (a >= 0) {
      const p = quarter(a, h, s)
      return p.add(V(offset, 0, s * offset * Math.sin(a * 1.67)))
    }
    const z = 0.694 + 0.232 * a
    return V(rearX(z) + offset, HEIGHT + (0.894 - HEIGHT) * h, s * z)
  }
  patch(g, 'Corner gasket', f.seal, 32, 16, (u, v) => corner(u, v, 0.0026), s > 0)
  patch(
    g,
    'Corner ruby insert',
    lens,
    28,
    16,
    (u, v) => corner(mix(0.064, 0.927, u), mix(0.027, 0.93, v), 0.0045),
    s > 0,
  )
  sweep(g, 'Lens rim', f.seal, 0.0022, (t) => corner(1, t, 0.003), 24)
}

const SECTION = [
  [0, 0.902, 0],
  [0.024, 0.903, 0.009],
  [0.086, 0.905, 0.014],
  [0.26, 0.906, 0.017],
  [0.62, 0.907, 0.017],
  [0.87, 0.907, 0.016],
  [0.98, 0.907, 0.014],
  [1, 0.907, 0.011],
]
function wing(u: number, t: number, side: number) {
  const w = u * u
  const x = mix(1.985 - 0.039 * w, 2.204 - 0.031 * w, t)
  const tip = smooth(0.912, 1, Math.abs(u))
  const y =
    spline(SECTION, t) + side * spline(SECTION, t, 2) * (1 - 0.35 * tip) - 0.008 * w - 0.008 * tip
  return V(x, y, u * 0.674)
}
function spoiler(g: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    patch(
      g,
      'Integrated aerofoil',
      f.paint,
      88,
      24,
      (u, v) => wing(Math.sin((u - 0.5) * PI), v, s),
      s < 0,
    )
    patch(g, 'Spoiler tip', f.paint, 24, 4, (u, v) => wing(s, u, 2 * v - 1), s < 0)
  }
  patch(g, 'Trailing edge', f.paint, 70, 4, (u, v) => wing(2 * u - 1, 1, 2 * v - 1), true)
  const led = mat(0x820403, 0.21, 0.25)
  led.name = 'Spoiler LED stop lamp'
  led.emissive.setHex(0xff0b03)
  led.map = led.emissiveMap = tex(1024, 32, (c) => {
    c.fillStyle = '#5a5a5a'
    c.fillRect(0, 0, 1024, 32)
    for (let x = 8; x < 1024; x += 16) {
      c.fillStyle = '#eaeaea'
      c.fillRect(x - 6, 3, 12, 26)
      c.fillStyle = '#ffffff'
      c.fillRect(x - 4, 9, 8, 14)
    }
  })
  for (const [material, width, h, d] of [
    [f.seal, 0.329, 0.75, 0.0008],
    [led, 0.324, 0.55, 0.0016],
  ] as const)
    patch(
      g,
      'High stop lamp',
      material,
      48,
      2,
      (u, v) => wing((width * (2 * u - 1)) / 0.674, 1, h * (2 * v - 1)).add(V(d, 0, 0)),
      true,
    )
  led.emissiveIntensity = 0.027
  return (brake: boolean) => {
    led.emissiveIntensity = brake ? 4.15 : 0.027
  }
}

function rounded(
  g: T.Group,
  name: string,
  m: T.Material,
  at: T.Vector3,
  size: T.Vector3,
  radius: number,
) {
  return add(g, name, new RoundedBoxGeometry(size.x, size.y, size.z, 3, radius), m, at.x, at.y, at.z)
}

function luggageBay(body: T.Group, lid: T.Group, f: Finish) {
  const carpet = mat(0x2b2b33, 0, 0.97)
  carpet.name = 'Charcoal trunk felt'
  const bed = 0.39
  rounded(body, 'Boot well', carpet, V(1.841, bed - 0.021, 0), V(0.657, 0.042, 1.203), 0.014)
  for (const k of [0, 1]) {
    const x = k ? 2.133 : 1.573
    const edge = k ? TAIL : START
    const height = deckHeight(edge) - 0.053
    patch(body, 'Deck lip', f.paint, 44, 4, (u, v) => {
      const p = floor(edge, 2 * u - 1)
      p.y -= 0.021
      return p.lerp(V(x, height, 0.565 * (2 * u - 1)), v)
    })
    sweep(body, 'Lid stop', f.seal, 0.01, (u) => floor(edge, 2 * u - 1).add(V(0, -0.031, 0)))
    rounded(
      body,
      'Luggage bulkhead',
      carpet,
      V(x, (height + bed) / 2, 0),
      V(0.031, height - bed + 0.024, 1.172),
      0.01,
    )
    sweep(body, 'Boot seal', f.seal, 0.011, (u) => V(x, height + 0.01, 0.565 * (2 * u - 1)))
  }
  for (const s of [-1, 1]) {
    const rail = (u: number) => {
      const x = mix(1.572, 2.134, u)
      return V(x, deckHeight(mix(START, TAIL, u)) - 0.053, s * 0.565)
    }
    patch(body, 'Trunk liner', carpet, 28, 3, (u, v) => {
      const p = rail(u)
      p.y = mix(bed, p.y, v)
      return p
    })
    sweep(body, 'Boot seal', f.seal, 0.011, (u) => rail(u).add(V(0, 0.009, 0)))
    rounded(body, 'Hinge perch', f.paint, V(1.529, 0.813, s * 0.489), V(0.055, 0.075, 0.044), 0.008)
    add(
      body,
      'Hinge pin',
      new T.CylinderGeometry(0.012, 0.012, 0.071, 16).rotateX(PI / 2),
      f.chrome,
      START,
      0.851,
      0.489 * s,
    )
    trace(lid, 'Gooseneck hinge', f.dark, 0.009, [
      V(START, 0.85, 0.518 * s),
      V(1.549, 0.772, 0.518 * s),
      V(1.647, 0.78, 0.518 * s),
      V(1.66, 0.826, 0.518 * s),
    ])
  }
  rounded(body, 'Trunk latch', f.dark, V(2.142, 0.735, 0), V(0.048, 0.036, 0.102), 0.006)
  rounded(body, 'Latch throat', f.seal, V(2.142, 0.752, 0), V(0.016, 0.004, 0.046), 0.002)
  const led = mat(0xfdf0c2, 0.14, 0.2)
  led.emissive.setHex(0xffbd84)
  rounded(body, 'Courtesy light', led, V(1.592, 0.741, 0.065), V(0.013, 0.027, 0.074), 0.005)
  const orange = mat(0xfb4a07, 0.18, 0.38)
  orange.name = 'Safety orange'
  const pad = mat(0x1c1c24, 0.04, 0.81)
  rounded(body, 'Helmet case base', pad, V(1.818, 0.415, 0.28), V(0.351, 0.05, 0.348), 0.024)
  trackBag(body, f, orange)
  helmet(body, f, orange)
}

function trackBag(body: T.Group, f: Finish, orange: T.Material) {
  const bag = new T.Group()
  bag.name = 'Track gear bag'
  bag.position.set(1.848, 0.516, -0.229)
  bag.rotation.y = -0.065
  body.add(bag)
  const nylon = mat(0x262837, 0.05, 0.89)
  nylon.name = 'Navy canvas'
  const strap = mat(0x12141c, 0.02, 0.64)
  strap.name = 'Bag webbing'
  rounded(bag, 'Main compartment', nylon, V(0, 0, 0), V(0.304, 0.252, 0.512), 0.061)
  rounded(bag, 'Outer pocket', nylon, V(0.151, -0.008, 0), V(0.056, 0.157, 0.413), 0.024)
  rounded(bag, 'Bag flap', nylon, V(0, 0.118, 0), V(0.211, 0.023, 0.41), 0.011)
  const oval = (t: number) => Math.sign(t) * Math.abs(t) ** 0.35
  sweep(
    bag,
    'Orange piping',
    orange,
    0.002,
    (t) => V(0.109 * oval(Math.cos(t * 2 * PI)), 0.124, 0.211 * oval(Math.sin(t * 2 * PI))),
    96,
  )
  for (const s of [-1, 1]) {
    const z = s * 0.143
    patch(bag, 'Webbing', strap, 6, 84, (u, v) => {
      const a = v * 2 * PI
      return V(0.154 * oval(Math.cos(a)), 0.132 * oval(Math.sin(a)), z + 0.034 * (u - 0.5))
    })
    if (s > 0)
      trace(bag, 'Handle', strap, 0.009, [
        V(-0.059, 0.131, z),
        V(-0.047, 0.17, 0.061 * s),
        V(-0.047, 0.173, 0),
        V(-0.047, 0.17, -0.061 * s),
        V(-0.059, 0.131, -z),
      ])
    rounded(bag, 'Carry tab', orange, V(-0.06, 0.132, z), V(0.043, 0.007, 0.023), 0.003)
    rounded(bag, 'Side pocket', nylon, V(0, -0.014, 0.257 * s), V(0.221, 0.163, 0.036), 0.017)
    rounded(bag, 'Release buckle', f.dark, V(0.156, 0.072, z), V(0.022, 0.035, 0.042), 0.004)
    rounded(bag, 'Zip pull', f.chrome, V(0.091, 0.133, s * 0.089), V(0.018, 0.004, 0.009), 0.001)
  }
  rounded(bag, 'Grip', strap, V(-0.047, 0.174, 0), V(0.036, 0.018, 0.113), 0.008)
  patch(bag, 'Embroidered label', typeSMark(), 2, 2, (u, v) =>
    V(0.044 - 0.029 * v, 0.131, 0.106 - 0.212 * u),
  )
  trace(bag, 'Outer zip', f.seal, 0.003, [
    V(0.17, -0.042, -0.201),
    V(0.174, 0.045, -0.187),
    V(0.175, 0.051, 0),
    V(0.174, 0.045, 0.187),
    V(0.17, -0.042, 0.201),
  ])
}

function helmet(body: T.Group, f: Finish, orange: T.Material) {
  const mount = new T.Group()
  mount.name = 'Helmet'
  body.add(mount)
  mount.position.set(1.861, 0.426, 0.274)
  mount.rotation.order = 'YXZ'
  mount.rotation.y = 0.54
  mount.rotation.z = 0.284
  const porcelain = mat(0xfcfbef, 0.21, 0.19)
  porcelain.name = 'Pearl helmet shell'
  const visor = mat(0x23374a, 0.61, 0.095)
  visor.name = 'Iridium face shield'
  const levels = [
    [0, 0.126, 0.104, 0.012],
    [0.024, 0.151, 0.124, 0.018],
    [0.077, 0.164, 0.136, 0.013],
    [0.13, 0.154, 0.139, 0.002],
    [0.175, 0.154, 0.14, 0.001],
    [0.23, 0.139, 0.127, -0.006],
    [0.276, 0.102, 0.096, -0.01],
    [0.303, 0.061, 0.057, -0.011],
    [0.316, 0.004, 0.004, -0.013],
  ]
  const shell = (angle: number, h: number, d = 0) =>
    V(
      spline(levels, h, 3) + (spline(levels, h, 1) + d) * Math.cos(angle),
      h,
      (spline(levels, h, 2) + d) * Math.sin(angle),
    )
  patch(mount, 'Full-face helmet', porcelain, 66, 49, (u, v) => shell(u * PI * 2, 0.316 * v), true)
  add(mount, 'Crown cap', new T.SphereGeometry(0.005, 12, 6), porcelain, -0.013, 0.311, 0)
  for (const [h, w, material] of [
    [0, 0.02, f.seal],
    [0.025, 0.006, orange],
    [0.031, 0.006, f.dark],
  ] as const)
    patch(mount, 'Skirt', material, 64, 4, (u, v) => shell(u * 2 * PI, h + w * v, 0.0018), true)
  // A pair of stripes follows the helmet crown from the brow to the nape.
  for (const s of [-1, 1]) {
    for (const [a, b, m] of [
      [0.004, 0.032, orange],
      [0.037, 0.043, f.dark],
    ] as const) {
      // Join the two halves along the crown, keeping band width constant.
      const line = (u: number, t: number) => {
        const z = s * mix(a, b, u)
        const base = t > 0 ? 0.202 : 0.041
        let low = 0.275,
          high = 0.316
        for (let k = 0; k < 13; k++) {
          const mid = (low + high) * 0.5
          if (spline(levels, mid, 2) > Math.abs(z)) low = mid
          else high = mid
        }
        const h = mix(low, base, t * t)
        const ang = Math.asin(z / spline(levels, h, 2))
        const point = shell(t > 0 ? ang : PI - ang, h, 0.0015)
        if (t === 0) point.x = spline(levels, h, 3)
        return point.add(V(0, 0.0017, 0))
      }
      patch(mount, 'Racing stripe', m, 7, 66, (u, v) => line(u, 2 * v - 1), s < 0)
    }
    for (let i = 0; i < 3; i++) {
      const port = (u: number, v: number) =>
        shell(s * (0.587 + i * 0.088 + u * 0.047), 0.227 + v * 0.024, 0.002)
      patch(mount, 'Vent slot', f.seal, 5, 8, port, s > 0)
    }
    const disc = (r: number, z: number, m: T.Material) =>
      add(
        mount,
        'Pivot',
        new T.CylinderGeometry(r, r, 0.006, 24).rotateX(PI / 2),
        m,
        0.016,
        0.151,
        z * s,
      )
    disc(0.022, 0.145, f.dark)
    disc(0.016, 0.148, f.chrome)
    disc(0.006, 0.151, f.seal)
    for (let i = 0; i < 3; i++) {
      const p = shell(s * (0.087 + i * 0.069), 0.058, 0.001)
      rounded(mount, 'Chin vent', f.dark, p, V(0.008, 0.023, 0.005), 0.002).rotation.z = -0.15
    }
  }
  const shield = (u: number, v: number, d: number) => {
    const a = (2 * u - 1) * 1.55
    const h =
      0.101 +
      0.036 * smooth(0.77, 1.59, Math.abs(a)) +
      v * (0.107 - 0.055 * smooth(0.78, 1.6, Math.abs(a)))
    return shell(a, h, d + 0.006 * Math.cos(a))
  }
  patch(mount, 'Visor seal', f.seal, 58, 13, (u, v) => shield(u, v, 0.003), true)
  patch(
    mount,
    'Visor',
    visor,
    58,
    13,
    (u, v) => shield(mix(0.021, 0.979, u), mix(0.073, 0.937, v), 0.005),
    true,
  )
  patch(
    mount,
    'Sunscreen',
    f.dark,
    42,
    5,
    (u, v) => shield(mix(0.207, 0.793, u), mix(0.754, 0.951, v), 0.006),
    true,
  )
  patch(mount, 'Shield decal', typeSMark(), 38, 4, (u, v) =>
    shield(mix(0.629, 0.371, u), mix(0.778, 0.945, v), 0.0068),
  )
}

export function createDeck(body: T.Group, f: Finish) {
  const pivot = new T.Group()
  pivot.name = 'Trunk'
  pivot.userData.dynamic = true
  pivot.position.set(START, 0.851, 0)
  const lid = new T.Group()
  lid.name = 'Deck and lightweight spoiler'
  lid.position.copy(pivot.position).negate()
  pivot.add(lid)
  body.add(pivot)
  buildTrunk(body, lid, f)
  for (const s of [-1, 1]) endLamp(body, f, s)
  const stopLight = spoiler(lid, f)
  luggageBay(body, lid, f)
  const openTrunk = (t: number) => {
    pivot.rotation.z = 1.12 * t
  }
  return { stopLight, openTrunk }
}
