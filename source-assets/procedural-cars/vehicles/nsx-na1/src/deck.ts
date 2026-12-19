import * as T from 'three'
import { crown, skin, topY, topZ } from './body'
import { V, patch, mix, PI, smooth, sweep, spline, mat, tex, type Finish } from './geometry'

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

function buildTrunk(g: T.Group, f: Finish) {
  patch(g, 'Luggage lid', f.paint, 62, 68, (u, v) => floor(mix(START, TAIL, v), 2 * u - 1))
  sweep(g, 'Rear glass gasket', f.seal, 0.003, (t) => floor(START, 2 * t - 1))
  for (const s of [-1, 1]) {
    patch(g, 'Sail panel', f.paint, 28, 53, (u, v) => shoulder(mix(START, TURN, v), s, u), s < 0)
    patch(g, 'Spoiler upright', f.paint, 32, 32, (u, v) => bridge(v, s, u), s < 0)
    // Close the rear face of each buttress along the triangular lens.
    patch(
      g,
      'Buttress end',
      f.paint,
      32,
      12,
      (u, v) => {
        const p = bridge(1, s, u)
        p.y = mix(HEIGHT, p.y, v)
        p.x = rearX(p.z)
        return p
      },
      s > 0,
    )
    patch(g, 'Rounded tail corner', f.paint, 56, 32, (u, v) => quarter(u, v, s), s > 0)
    sweep(g, 'Deck joint', f.dark, 0.0022, (t) => shoulder(mix(START, TURN, t), s, 0.5))
    sweep(g, 'Wing joint', f.dark, 0.0022, (t) => bridge(t, s, 0.5))
    sweep(g, 'Sill trim', f.seal, 0.002, (t) => floor(TAIL, s * t))
  }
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

export function createDeck(body: T.Group, f: Finish) {
  buildTrunk(body, f)
  for (const s of [-1, 1]) endLamp(body, f, s)
  return spoiler(body, f)
}
