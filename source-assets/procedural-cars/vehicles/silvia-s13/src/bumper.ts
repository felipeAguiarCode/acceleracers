import * as T from 'three'
import { clamp, mat, mix, patch, spline, sweep, smooth, V, PI, type Finish } from './geometry'
import { FRONT, skin } from './body'
import { createLamps } from './lamps'

const U = 0.77
const bez = (a: number, b: number, c: number, d: number, t: number) =>
  a * (1 - t) ** 3 + 3 * b * (1 - t) ** 2 * t + 3 * c * t * t * (1 - t) + d * t ** 3
// The crown of the bonnet, bumper cap and projector covers use the same edge curves.
export function lens(u: number, v: number, s: number) {
  const y = 0.507 + 0.131 * v
  const x = -2.076 + 0.023 * v - 0.003 * Math.sin(PI * v)
  if (u <= U) return V(x + 0.101 * u * u, y, s * 0.843 * u)
  const k = (u - U) / (1 - U)
  const end = FRONT - 0.089 * (1 - v) ** 0.83
  const px = bez(x + 0.101 * U * U, x + 0.084, x + 0.105, end, k)
  const z = bez(0.843 * U, 0.769, skin(FRONT, y) - 0.006, skin(FRONT, y), k)
  return V(px, y, s * z)
}
const BUMPER = [
  [0.169, -2.083],
  [0.18, -2.108],
  [0.193, -2.115],
  [0.235, -2.124],
  [0.326, -2.156],
  [0.347, -2.167],
  [0.377, -2.174],
  [0.411, -2.182],
  [0.441, -2.18],
  [0.458, -2.171],
  [0.476, -2.146],
  [0.494, -2.092],
  [0.507, -2.076],
]
// u follows the perimeter, with a rounded return that flows into the wing.
const plan = [
  [0, 0, 0],
  [0.421, 0.014, 0.421],
  [0.561, 0.024, 0.561],
  [0.67, 0.044, 0.666],
  [0.741, 0.075, 0.738],
  [0.803, 0.123, 0.786],
  [0.857, 0.181, 0.808],
  [0.932, 0.279, 0.819],
  [1, 0.386, 0.821],
]
function apron(u: number, y: number, s: number, d = 0) {
  const x = spline(BUMPER, y)
  const w = skin(FRONT, y)
  const shift = spline(plan, u)
  const point = V(x + ((FRONT - x) * shift) / 0.386, y, (s * spline(plan, u, 2) * w) / 0.821)
  const t = smooth(0.457, 0.507, y)
  if (t > 0) {
    const head =
      u < 0.911
        ? lens(u / 0.911, 0, s)
        : lens(1, 0, s).lerp(V(FRONT, 0.507, s * 0.818), (u - 0.911) / 0.089)
    head.y = y
    point.lerp(head, t)
  }
  point.x += d * (1 - smooth(0.749, 0.966, u))
  point.z -= d * s * smooth(0.536, 0.922, u)
  return point
}
type Cell = [number, number, number, number, number]
const central: Cell = [0, 0.421, 0.2, 0.339, 0.029]
const vents: Cell = [0.465, 0.747, 0.207, 0.317, 0.022]
const blinker: Cell = [0.486, 0.751, 0.349, 0.427, 0.014]
function duct(q: Cell, j: number, v: number) {
  const [l, r, b, t, rad] = q
  if (!j && l === 0) return 0
  const depth = clamp((rad - Math.min(v, 1 - v) * (t - b)) / rad)
  let pos = rad * (1 - Math.sqrt(1 - depth ** 2))
  if (q === central) pos += 0.026 * (1 - v) ** 1.8
  if (q === vents) pos += 0.013 * (1 - v) ** 1.3
  return j ? r - pos : l + pos
}
function intakes(body: T.Group, f: Finish, s: number, turn: T.MeshStandardMaterial) {
  const strip = (a: number, b: number, y1: number, y2: number, m: T.Material) => {
    patch(
      body,
      'Front valance',
      m,
      Math.max(4, Math.ceil(120 * (b - a))),
      Math.max(3, Math.ceil((y2 - y1) * 143)),
      (u, v) => apron(mix(a, b, u), mix(y1, y2, v), s),
      s < 0,
    )
  }
  const fill = (a: number, b: number, lo: number, hi: number) => {
    if (lo < 0.378) strip(a, b, lo, Math.min(0.378, hi), f.lower)
    if (hi > 0.378) strip(a, b, Math.max(0.378, lo), hi, f.paint)
  }
  const seam = (u: number, v: number) => apron(u, 0.378 + (v - 0.5) * 0.022, s, -0.004)
  patch(body, 'Bumper moulding', f.dark, 37, 4, (u, v) => seam(mix(blinker[1], 1, u), v), s < 0)
  sweep(body, 'Bumper joint', f.dark, 0.002, (t) => apron(t, 0.498, s, -0.001), 134)
  fill(0, 0.421, 0.169, 0.2)
  fill(0, 0.421, 0.339, 0.507)
  fill(0.421, 0.465, 0.169, 0.507)
  fill(0.465, 0.747, 0.169, 0.207)
  fill(0.465, 0.747, 0.317, 0.349)
  fill(0.747, 1, 0.169, 0.349)
  fill(0.465, 0.486, 0.349, 0.507)
  fill(0.486, 0.751, 0.427, 0.507)
  fill(0.751, 1, 0.349, 0.507)
  const satin = mat(0x191c21, 0.195, 0.58)
  satin.name = 'Cooling vanes'
  for (const q of [central, vents, blinker]) {
    const [l, r, b, t] = q
    const blink = q === blinker
    const color = blink ? f.paint : f.lower
    const depth = blink ? 0.037 : q === central ? 0.089 : 0.072
    const frame = (u: number, v: number, d = 0) =>
      apron(mix(duct(q, 0, v), duct(q, 1, v), u), mix(b, t, v), s, d)
    for (const j of [0, 1]) {
      const rim = (u: number, d = 0) => frame(u, j, d)
      patch(body, 'Intake return', blink ? color : satin, 55, 5, (u, v) => rim(u, depth * v), !!j)
      sweep(body, 'Moulded radius', color, 0.0032, (u) => rim(u), 56)
      if (!j && !l) continue
      const mark = (u: number, d = 0) => frame(j, u, d)
      patch(body, 'Duct wall', blink ? color : satin, 41, 5, (u, v) => mark(u, depth * v))
      sweep(body, 'Lip detail', color, 0.003, (u) => mark(u), 45)
      const filler = (u: number, v: number) => apron(mix(j ? r : l, duct(q, j, v), u), mix(b, t, v), s)
      if (!blink) patch(body, 'Rounded corner', color, 7, 44, filler)
      else
        for (const [y0, y1, m] of [
          [b, 0.378, f.lower],
          [0.378, t, f.paint],
        ] as const) {
          patch(body, 'Lamp surround', m, 6, 24, (u, v) => filler(u, (mix(y0, y1, v) - b) / (t - b)))
        }
    }
    patch(body, 'Recess', f.seal, 44, 19, (u, v) => frame(u, v, depth - 0.003), s < 0)
    if (blink) {
      patch(
        body,
        'Front turn signal',
        turn,
        70,
        13,
        (u, v) =>
          frame(
            0.274 + 0.699 * u,
            0.064 + v * 0.865,
            0.008 + 0.0021 * Math.cos(68 * PI * u) + 0.004 * (v * 2 - 1) ** 4,
          ),
        s < 0,
      )
      for (const y of [0.19, 0.336, 0.483, 0.63, 0.777])
        sweep(body, 'Fresnel ridge', turn, 0.0011, (t) => frame(0.28 + 0.677 * t, y, 0.006), 24)
      for (const j of [0, 1])
        sweep(
          body,
          'Turn signal edge',
          f.dark,
          0.003,
          (t) => frame(0.278 + 0.689 * j, 0.103 + 0.818 * t, 0.007),
          15,
        )
    } else if (q === vents) {
      for (let i = 0; i < 3; i++) {
        const y = 0.156 + 0.348 * i
        patch(
          body,
          'Cooling slot',
          satin,
          40,
          6,
          (u, v) => frame(u, y + 0.052 * v, 0.011 + 0.043 * v),
          s < 0,
        )
        sweep(body, 'Louvre', f.lower, 0.005, (u) => frame(u, y, 0.011), 48)
      }
      for (let j = 0; j < 8; j++)
        sweep(body, 'Cooling ribs', f.dark, 0.0023, (t) => frame(0.165 + 0.096 * j, t, 0.058), 22)
    } else {
      for (let i = 1; i < 17; i++)
        sweep(body, 'Radiator fin', satin, 0.0019, (u) => frame(u, i / 17, 0.087), 32)
      for (let i = 0; i < 67; i++)
        sweep(body, 'Radiator guard', f.dark, 0.0017, (u) => frame(i / 67, u, 0.082), 14)
      for (let i = 0; i < 3; i++)
        sweep(body, 'Grille slat', f.dark, 0.004, (u) => frame(u, 0.216 + 0.282 * i, 0.023), 44)
      sweep(body, 'Grille support', f.seal, 0.004, (t) => frame(0.737, t, 0.023), 10)
    }
  }
  // Triangular end of the headlamp recess.
  patch(
    body,
    'Indicator return',
    f.paint,
    13,
    21,
    (u, v) => {
      const p = lens(1, v, s)
      return p.setX(mix(p.x, FRONT, u))
    },
    s < 0,
  )
  patch(body, 'Front tray', f.seal, 66, 4, (u, v) => {
    const p = apron(u, 0.169, s)
    return p.lerp(V(FRONT, 0.169, 0.78 * s * u), v)
  })
}
export function createBumper(body: T.Group, f: Finish) {
  const turn = mat(0xff6705, 0.227, 0.261)
  turn.emissive.setHex(0xff4b00)
  turn.name = 'Amber turn signal'
  for (const s of [-1, 1]) intakes(body, f, s, turn)
  const illuminate = createLamps(body, f, lens)
  return (on: boolean) => {
    illuminate(on)
    turn.emissiveIntensity = on ? 0.153 : 0.011
  }
}
