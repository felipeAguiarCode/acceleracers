import * as T from 'three'
import {
  V,
  PI,
  add,
  clamp,
  mat,
  mix,
  oval,
  patch,
  smooth,
  spline,
  sweep,
  tex,
  haloTexture,
  type Finish,
} from './geometry'

// Surface shared with the leading edge of the bonnet and the front wings.
const BONNET = [
  [-0.32, -2.216, 0.62],
  [0, -2.23, 0.62],
  [0.32, -2.216, 0.62],
  [0.426, -2.204, 0.62],
  [0.445, -2.2, 0.62],
  [0.453, -2.197, 0.622],
  [0.479, -2.158, 0.637],
  [0.568, -1.997, 0.68],
  [0.655, -1.88, 0.701],
  [0.712, -1.83, 0.707],
]
export function brow(z: number): [number, number] {
  return [spline(BONNET, Math.abs(z)), spline(BONNET, Math.abs(z), 2)]
}

const EDGE = [
  [0.109, 0.828],
  [0.124, 0.852],
  [0.218, 0.87],
  [0.234, 0.865],
  [0.351, 0.872],
  [0.488, 0.871],
  [0.514, 0.866],
  [0.517, 0.861],
  [0.551, 0.864],
  [0.613, 0.849],
  [0.674, 0.806],
  [0.698, 0.765],
  [0.707, 0.712],
]
function width(y: number) {
  let k = 1
  while (k < EDGE.length - 1 && y > EDGE[k][0]) k++
  const [a, w] = EDGE[k - 1],
    [b, v] = EDGE[k]
  return mix(w, v, clamp((y - a) / (b - a)))
}

// The horizontal arc wraps around the intercoolers to the wing behind the
// corner lights. The central opening has a broad, almost flat top.
const PLAN = [
  [-0.298, 0.972, -0.352],
  [0, 1, 0],
  [0.298, 0.972, 0.352],
  [0.439, 0.943, 0.521],
  [0.52, 0.91, 0.619],
  [0.621, 0.829, 0.731],
  [0.731, 0.671, 0.854],
  [0.804, 0.543, 0.922],
  [0.878, 0.382, 0.972],
  [0.944, 0.201, 0.994],
  [1, 0, 1],
]
const NOSE = [
  [0.109, -2.303],
  [0.116, -2.317],
  [0.133, -2.321],
  [0.14, -2.32],
  [0.145, -2.352],
  [0.156, -2.369],
  [0.174, -2.377],
  [0.217, -2.39],
  [0.309, -2.398],
  [0.409, -2.4],
  [0.437, -2.397],
  [0.462, -2.387],
  [0.49, -2.369],
  [0.517, -2.35],
]
type Opening = { bottom: number; top: number; left: number; right: number; radius: number }
const CORE = { bottom: 0.218, top: 0.425, left: 0, right: 0.444, radius: 0.047 }
const DUCT = { bottom: 0.169, top: 0.366, left: 0.506, right: 0.796, radius: 0.025 }
const DUCTS = [CORE, DUCT]
// Through July 1998, two openings in the middle of the fascia wrap
// around a moulded vertical rib. A separate pair of ducts houses the fog lamps.
const SPLIT = { bottom: 0.173, top: 0.351, left: 0.017, right: 0.417, radius: 0.014 }
const SIDE = { bottom: 0.198, top: 0.351, left: 0.542, right: 0.833, radius: 0.068 }
const OVALS = [SPLIT, SIDE]
const ROUND_NOSE = [
  [0.109, -2.272],
  [0.116, -2.296],
  [0.138, -2.322],
  [0.17, -2.326],
  [0.22, -2.336],
  [0.29, -2.352],
  [0.352, -2.371],
  [0.409, -2.382],
  [0.452, -2.379],
  [0.489, -2.367],
  [0.517, -2.35],
]
function corner(o: Opening, top: boolean, right: boolean) {
  if (o === SPLIT) return right ? (top ? 0.097 : 0.038) : top ? o.radius : 0.031
  return right ? (top ? 0.078 : 0.051) : o.radius
}
function ovalLip(o: Opening, t: number, y: number) {
  const half = (o.top - o.bottom) * 0.5
  const outer = t > (o.left + o.right) * 0.5
  const top = y > o.bottom + half
  const radius = corner(o, top, outer)
  const rx = radius,
    ry = Math.min(radius, half)
  const dx = Math.max(o.left - t, t - o.right) + rx
  const dy = Math.max(o.bottom - y, y - o.top) + ry
  // Approximate distance outside the rounded corner, with continuous
  // first derivatives where the fillet meets a straight run.
  const x = Math.max(dx, 0) / rx,
    h = Math.max(dy, 0) / ry
  const d = (Math.hypot(x, h) - 1) * mix(ry, rx, (x * x) / (x * x + h * h + 1e-8))
  return 0.034 * (1 - smooth(-0.015, 0.044, d)) ** 2
}
function limit(o: Opening, y: number, k: number) {
  const v = clamp((y - o.bottom) / (o.top - o.bottom))
  if (o === SPLIT || o === SIDE) {
    const rx = corner(o, v > 0.5, !!k),
      ry = Math.min(rx, 0.5 * (o.top - o.bottom))
    const dy = clamp(1 - Math.min(y - o.bottom, o.top - y) / ry)
    const round = rx * (1 - Math.sqrt(1 - dy * dy))
    return k ? o.right - round : o.left + round
  }
  const r = o.radius * (v > 0.5 ? 1.56 : 0.74)
  const d = Math.max(0, r - Math.min(y - o.bottom, o.top - y))
  const round = r - Math.sqrt(Math.max(0, r * r - d * d))
  if (o === CORE) return k ? o.right - round - 0.008 * (1 - v) ** 2 : 0
  if (k) return o.right - round - 0.009 * v * v
  return (
    o.left +
    0.039 * smooth(0.233, 0.203, y) +
    0.044 * (1 - Math.sqrt(1 - Math.max(0, (v - 0.48) / 0.52) ** 2)) +
    round * (1 - v)
  )
}
function lipDepth(o: Opening, t: number, y: number) {
  const left = o === CORE ? -1 : o.left + 0.039 * smooth(0.233, 0.203, y)
  const r = o.radius * (y > 0.5 * (o.bottom + o.top) ? 1.56 : 0.74)
  const dx = Math.max(left - t, t - o.right) + r
  const dy = Math.max(o.bottom - y, y - o.top) + r
  const d = Math.hypot(Math.max(0, dx), Math.max(0, dy)) + Math.min(0, Math.max(dx, dy)) - r
  return 0.019 * (1 - smooth(-0.011, 0.034, d)) ** 2
}
function shell(s: number, t: number, y: number, late = true) {
  const lift =
    smooth(late ? 0.368 : 0.361, 0.517, y) *
    (0.037 * smooth(0.795, 0.386, t) + 0.004 * smooth(0.995, 0.908, t))
  const roll = late
    ? lipDepth(CORE, t, y) + lipDepth(DUCT, t, y)
    : ovalLip(SPLIT, t, y) + ovalLip(SIDE, t, y)
  const scallop = !late
    ? 0.048 *
        smooth(0.47, 0.542, t) *
        (1 - smooth(0.627, 0.859, t)) *
        smooth(0.404, 0.291, y) *
        smooth(0.13, 0.214, y) +
      0.015 * smooth(0.45, 0.48, t) * smooth(0.64, 0.48, t) * smooth(0.337, 0.15, y)
    : 0.046 *
      smooth(0.494, 0.552, t) *
      (1 - smooth(0.655, 0.884, t)) *
      smooth(0.339, 0.17, y) *
      smooth(0.148, 0.167, y)
  const side = smooth(0.999, 0.77, t)

  const x = -1.83 + (spline(late ? NOSE : ROUND_NOSE, y) + 1.83) * spline(PLAN, t) + roll + scallop
  const w = mix(width(y), 0.867 - 0.031 * smooth(0.176, 0.109, y), side)
  return V(x, y - lift, s * w * spline(PLAN, t, 2))
}
function fascia(body: T.Group, f: Finish, s: number, late: boolean) {
  const openings = late ? DUCTS : OVALS
  const skin = (t: number, y: number) => shell(s, t, y, late)
  const cuts = [
    0.109,
    0.116,
    0.124,
    0.137,
    0.14,
    0.145,
    0.156,
    0.18,
    0.203,
    0.234,
    0.345,
    0.406,
    0.454,
    0.488,
    0.514,
    0.517,
    ...openings.flatMap((o) => [
      o.bottom,
      o.bottom + 0.001,
      o.bottom + 0.005,
      o.top - 0.005,
      o.top - 0.001,
      o.top,
    ]),
  ].sort((a, b) => a - b)
  for (let i = 1; i < cuts.length; i++) {
    const lo = cuts[i - 1],
      hi = cuts[i]
    if (hi - lo < 1e-6) continue
    const slots = openings.filter((o) => o.bottom <= lo && o.top >= hi)
    for (let j = 0; j <= slots.length; j++) {
      const span = (y: number, k: number) =>
        k ? (j === slots.length ? 1 : limit(slots[j], y, 0)) : j === 0 ? 0 : limit(slots[j - 1], y, 1)
      const mid = (lo + hi) * 0.5
      if (span(mid, 1) <= span(mid, 0)) continue
      const nx = Math.max(6, Math.ceil((span(mid, 1) - span(mid, 0)) * 134))
      const ny = Math.max(3, Math.ceil((hi - lo) * 264))
      // The strips either side of each slot have different sample counts.
      // Close their T-junctions with a small return behind the visible skin.
      if (openings.some((o) => o.top === lo || o.bottom === lo)) {
        patch(
          body,
          'Internal panel return',
          f.paint,
          nx,
          2,
          (u, v) => {
            const t = mix(span(lo, 0), span(lo, 1), u),
              p = skin(t, lo + 0.001 * (2 * v - 1))
            p.x += 0.0009
            p.z -= 0.0007 * t * s
            return p
          },
          s < 0,
        )
      }
      const strip = patch(
        body,
        'Front bumper',
        hi <= (late ? 0.14 : 0.116) ? f.dark : f.paint,
        nx,
        ny,
        (u, v) => {
          const y = mix(lo, hi, v)
          return skin(mix(span(y, 0), span(y, 1), u), y)
        },
        s < 0,
      )
      // The horizontal cuts merely partition the topology. Normals at
      // both edges follow the continuous moulded surface across each cut.
      const normals = strip.geometry.getAttribute('normal')
      for (const j of [0, ny]) {
        const y = j ? hi : lo
        for (let i = 0; i <= nx; i++) {
          const t = mix(span(y, 0), span(y, 1), i / nx)
          const du = skin(Math.min(1, t + 0.0004), y).sub(skin(Math.max(0, t - 0.0004), y))
          const dv = skin(t, Math.min(0.517, y + 0.0004)).sub(skin(t, Math.max(0.109, y - 0.0004)))
          const n = du.cross(dv).multiplyScalar(s).normalize()
          normals.setXYZ(j * (nx + 1) + i, n.x, n.y, n.z)
        }
      }
    }
  }
  patch(body, 'Lower air dam', f.seal, 94, 2, (u, v) =>
    skin(u, 0.109).lerp(V(-1.83, 0.109, s * 0.828 * u), v),
  )
  sweep(body, 'Splitter lip', f.dark, 0.0023, (u) => skin(u, late ? 0.14 : 0.116), 104)
}
function screen() {
  const m = mat(0xffffff, 0.18, 0.495)
  m.name = 'Twin intercooler fins'
  m.map = tex(256, 128, (c) => {
    c.fillStyle = '#040509'
    c.fillRect(0, 0, 256, 128)
    for (let j = 0; j < 256; j += 9) {
      c.fillStyle = '#343943'
      c.fillRect(j, 0, 1.5, 128)
      c.fillStyle = '#0a0c10'
      c.fillRect(j + 2, 0, 2, 128)
    }
    c.fillStyle = '#282b32'
    for (let j = 4; j < 128; j += 9) c.fillRect(0, j, 256, 2)
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  m.map.repeat.set(1.5, 1)
  return m
}

function inlets(body: T.Group, f: Finish, s: number, fins: T.Material, lights: Optics, late: boolean) {
  for (const o of late ? DUCTS : OVALS) {
    const core = o === CORE || o === SPLIT
    const p = (u: number, v: number, d: number) => {
      const y = mix(o.bottom, o.top, v)
      const a = shell(s, mix(limit(o, y, 0), limit(o, y, 1), u), y, late)
      if (!late) {
        const b = core
          ? V(-2.134, mix(0.176, 0.353, v), s * mix(0.012, 0.406, u))
          : V(-1.97, mix(0.208, 0.338, v), s * mix(0.563, 0.754, u))
        const edge = Math.sin(Math.PI * d) * (1 - d) ** 3
        const q = a.lerp(b, d)
        q.y -= 0.012 * edge * (2 * v - 1)
        q.z -= s * 0.009 * edge * (2 * u - 1)
        return q
      }
      const b = core
        ? V(-2.169, mix(0.245, 0.406, v), s * 0.411 * u)
        : V(-1.993, mix(0.197, 0.352, v), s * mix(0.549, 0.727, u))
      return a.lerp(b, d)
    }
    for (const k of [0, 1]) {
      const wall = (m: T.Material, a: number, b: number) => {
        patch(body, 'Moulded intake sill', m, 64, 4, (u, v) => p(u, k, mix(a, b, v)))
        if (!late || !core || k)
          patch(body, 'Intake return', m, 88, 6, (u, v) =>
            p(k, 0.5 - 0.5 * Math.cos(PI * u), mix(a, b, v)),
          )
      }
      const depth = late ? (core ? 0.335 : 0.472) : core ? 0.263 : 0.34
      wall(f.paint, 0, depth)
      wall(lights.liner, depth, 1)
    }
    patch(body, core ? 'Radiator' : 'Intercooler', fins, 18, 9, (u, v) => p(u, v, 1), s < 0)
    if (!late && core) {
      for (const v of [0.094, 0.154, 0.86])
        sweep(body, 'Condenser return tube', f.dark, 0.0044, (t) => p(t, v, 0.918), 29)
      patch(
        body,
        'Front crossmember',
        f.dark,
        46,
        5,
        (u, v) => p(u, 0.85 + 0.15 * v, 0.35 + 0.11 * (1 - v) ** 2),
        s < 0,
      )
      for (const u of [0.093, 0.856]) {
        const at = p(u, 0.483, 0.68)
        add(body, 'Vertical support', new T.BoxGeometry(0.03, 0.136, 0.029), f.dark, at.x, at.y, at.z)
        for (const h of [-0.038, 0.041])
          oval(
            body,
            'Support fastener',
            f.chrome,
            at.clone().add(V(-0.017, h, 0)),
            0.002,
            0.004,
            0.004,
            10,
          )
      }
    } else if (core) {
      // Wide charcoal crash beam and recessed, bolted centre bracket.
      patch(
        body,
        'Bumper reinforcement',
        f.dark,
        64,
        7,
        (u, v) => p(u, mix(0.759, 1, v), 0.242 + 0.031 * (2 * v - 1) ** 2),
        s < 0,
      )
      patch(body, 'Reinforcement underside', f.seal, 56, 2, (u, v) => p(u, 0.76, 0.243 + 0.657 * v))
      for (const k of [0.09, 0.56])
        sweep(body, 'Condenser tube', f.dark, 0.005, (t) => p(t, k, 0.917), 30)
      for (const u of [0, 0.152, 0.858]) {
        const v = u === 0.152 ? 0.696 : u === 0 ? 0.412 : 0.159
        const at = p(u, v, 0.63)
        if (u !== 0 || s > 0)
          add(
            body,
            'Radiator support',
            new T.BoxGeometry(
              0.042,
              u === 0 ? 0.153 : u === 0.152 ? 0.065 : 0.09,
              u === 0 ? 0.03 : 0.038,
            ),
            f.dark,
            at.x,
            at.y,
            at.z,
          )
        if (u !== 0)
          for (const k of [-0.012, 0.012])
            oval(body, 'Rivet', f.chrome, at.clone().add(V(-0.022, k, 0)), 0.003, 0.005, 0.005, 12)
      }
    } else {
      if (late) {
        const rib = (u: number, v: number) =>
          p(
            mix(0.322, 1, u),
            0.503 + 0.052 * Math.sin(2 * PI * v),
            0.022 + 0.324 * (1 - Math.cos(2 * PI * v)) + 0.113 * (1 - u),
          )
        patch(body, 'Intercooler splitter', f.paint, 42, 24, rib)
        for (const k of [0, 1])
          patch(body, 'Splitter cap', f.paint, 22, 2, (u, v) =>
            rib(k, u).lerp(p(k || 0.322, 0.503, 0.346 + 0.113 * (1 - k)), v),
          )
        for (const u of [0.354, 0.794])
          patch(body, 'Vertical grille strut', f.dark, 4, 6, (t, v) => p(u + 0.055 * t, v, 0.714), s < 0)
        patch(body, 'Fog lamp mounting plate', f.dark, 22, 14, (u, v) => p(0.365 * u, v, 0.41), s < 0)

        patch(
          body,
          'Fog light cradle',
          f.dark,
          32,
          6,
          (u, v) => {
            const edge = p(0, mix(0.089, 0.942, u), 0.205)
            const base = p(0.16, mix(0.175, 0.811, u), 0.309)
            return edge.lerp(base, v)
          },
          s > 0,
        )
      } else {
        patch(
          body,
          'Intercooler divider',
          f.dark,
          24,
          4,
          (u, v) => p(0.56 + 0.073 * u, v, 0.31 + 0.47 * u),
          s < 0,
        )
        patch(
          body,
          'Recessed fog lamp housing',
          f.dark,
          28,
          12,
          (u, v) => p(0.519 * u, v, 0.56 - 0.12 * v),
          s < 0,
        )
      }
      const a = late ? p(0.171, 0.52, 0.291) : p(0.246, 0.51, 0.302)
      const fog = new T.Group()
      fog.name = 'Fog light'
      body.add(fog)
      fog.position.copy(a)
      fog.rotation.y = s * (late ? 0.143 : 0.245)
      if (!late) fog.scale.setScalar(1.04)
      for (const [r, x, h, m] of [
        [0.061, 0.033, 0.106, f.dark],
        [0.049, -0.009, 0.046, f.seal],
        [0.037, -0.029, 0.021, lights.bright],
      ] as const) {
        add(fog, 'Fog lamp barrel', new T.CylinderGeometry(r, r, h, 48).rotateZ(PI / 2), m, x)
      }
      add(
        fog,
        'Fog lamp bezel',
        new T.TorusGeometry(0.034, 0.0028, 8, 44).rotateY(PI / 2),
        f.chrome,
        -0.04,
      )
      oval(fog, 'Fog lamp lens', lights.fog, V(-0.038, 0, 0), 0.011, 0.032, 0.032, 28)
      oval(fog, 'Fog lamp filament', lights.bulb, V(-0.049, 0, 0), 0.003, 0.009, 0.009, 16)
      for (let k = -4; k <= 4; k++) {
        const z = 0.006 * k,
          h = Math.sqrt(0.031 ** 2 - z * z)
        sweep(
          fog,
          'Fog lens flute',
          lights.bright,
          0.00055,
          (t) => {
            const y = h * (2 * t - 1)
            return V(-0.038 - 0.011 * Math.sqrt(1 - (y * y + z * z) / 0.032 ** 2), y, z)
          },
          10,
        )
      }
    }
  }
}

// Crown parameter is deliberately independent of the bumper arc parameter.
// This keeps the top edge of each lamp on the bonnet shut line while the
// outer tip sweeps back to meet the wing.
const CROWN = [
  [0, 0],
  [0.376, 0.388],
  [0.434, 0.445],
  [0.51, 0.491],
  [0.62, 0.561],
  [0.703, 0.611],
  [0.799, 0.661],
  [0.91, 0.697],
  [1, 0.712],
]
function upper(s: number, t: number, v: number) {
  const a = shell(s, t, 0.517),
    z = spline(CROWN, t)
  const [x, y] = brow(z)
  const p = a.lerp(V(x, y, s * z), v)
  const blend = smooth(0.582, 0.887, t)
  const outer = smooth(0.847, 1, t)
  const roll = Math.sin(PI * v)
  p.y += 0.008 * roll * (1 - outer)
  p.x -= 0.004 * roll * (1 - outer)
  const excess = width(mix(0.517, 0.707, v)) - mix(0.861, 0.712, v)
  p.z += s * blend * mix(0.133 * (v - v ** 5) + 0.048 * (v ** 7 - v ** 18), excess, outer)
  return p
}
const lampLeft = (v: number) =>
  0.434 + 0.029 * (1 - Math.sqrt(1 - Math.max(0, 1 - v / 0.337) ** 2)) - 0.002 * Math.sin(v * PI)
const lampRight = (v: number) => 0.948 - 0.029 * v - 0.13 * (1 - Math.sqrt(1 - v ** 3.6))
const low = (u: number) => 0.29 - 0.19 * smooth(0.419, 0.746, u) + 0.031 * smooth(0.783, 0.952, u)
const high = (u: number) => 0.996 - 0.103 * smooth(0.729, 0.914, u)
const band = (u: number, v: number) => mix(low(u), high(u), v)
function surround(body: T.Group, f: Finish, s: number) {
  patch(
    body,
    'Upper bumper return',
    f.paint,
    142,
    2,
    (u, v) => {
      const p = upper(s, u, 0.016 * (2 * v - 1))
      return p.add(V(0.0007, 0, -0.0007 * u * s))
    },
    s < 0,
  )
  patch(body, 'Bumper brow', f.paint, 127, 12, (u, v) => upper(s, u, low(u) * v), s < 0)
  for (const k of [0, 1]) {
    patch(
      body,
      'Headlight surround',
      f.paint,
      k ? 39 : 66,
      52,
      (u, v) => {
        const t = k ? mix(lampRight(v), 1, u) : mix(0, lampLeft(v), u)
        return upper(s, t, band(t, v))
      },
      s < 0,
    )
  }
  patch(body, 'Crown arch', f.paint, 144, 6, (u, v) => upper(s, u, mix(high(u), 1, v)), s < 0)
  sweep(body, 'Wing joint', f.seal, 0.0019, (t) => upper(s, mix(0.948, 1, t), 0), 22)
  const tip = lampRight(0)
  sweep(body, 'Corner light seam', f.dark, 0.00167, (t) => upper(s, tip, mix(0, low(tip), t)), 20)
  // Inside surface visible when the bonnet is lifted.
  patch(body, 'Headlight carrier', f.dark, 80, 3, (u, v) => {
    const a = upper(s, u, 1)
    return a.add(V(0.006 * v, -0.002 - 0.194 * v, 0))
  })
}
function emblem(body: T.Group) {
  const metal = mat(0xb9bac0, 0.85, 0.19)
  metal.emissive.setHex(0x6f7480)
  metal.name = 'Three diamonds bezel'
  const red = mat(0xcf0719, 0.34, 0.187)
  red.name = 'Mitsubishi three diamonds'
  red.emissive.setHex(0x550006)
  red.emissiveIntensity = 0.25
  const c = upper(1, 0, 0.556)
  const dz = upper(1, 0, 0.564).sub(upper(1, 0, 0.548))
  const badge = new T.Group()
  body.add(badge)
  badge.position.copy(c)
  badge.scale.setScalar(1.31)
  badge.rotation.z = -Math.atan2(dz.x, dz.y)
  for (let i = 0; i < 3; i++) {
    const lobe = new T.Group()
    badge.add(lobe)
    lobe.rotation.x = (i * 2 * PI) / 3
    for (const [r, h, d, m] of [
      [0.0105, 0.032, 0.0025, metal],
      [0.0071, 0.026, 0.00445, red],
    ] as const) {
      const mid = 0.01575
      const pts = [
        V(-d, mid - h / 2, 0),
        V(-d, mid, -r),
        V(-d, mid + h / 2, 0),
        V(-d, mid, r),
        V(-d, mid - h / 2, 0),
      ]
      for (let k = 0; k < 4; k++) {
        const edge = (u: number) => pts[k].clone().lerp(pts[k + 1], u)
        patch(lobe, 'Diamond cut', m, 2, 2, (u, v) => edge(u).lerp(V(-d - 0.0017, mid, 0), v))
        patch(lobe, 'Diamond bevel', m, 2, 1, (u, v) => edge(u).add(V(d * v, 0, 0)))
      }
    }
  }
}
function optics(late: boolean) {
  const cover = new T.MeshPhysicalMaterial({
    color: late ? 0x34475c : 0x182a3d,
    metalness: 0.22,
    roughness: 0.088,
    clearcoat: 0.83,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: late ? 0.187 : 0.24,
    side: T.DoubleSide,
    depthWrite: false,
  })
  cover.forceSinglePass = true
  cover.name = 'Headlamp cover'
  const bright = mat(0xd4dfed, 0.83, 0.178)
  const parabola = mat(late ? 0xbfc7d2 : 0x6b7785, 0.83, 0.123)
  parabola.name = 'Fluted reflector'
  const liner = mat(0x080a0e, 0.18, 0.89)
  liner.name = 'Duct lining'
  bright.name = 'High beam reflector'
  const bulb = mat(0xedf5ff, 0.38, 0.13)
  bulb.emissive.setHex(0xfff6da)
  bulb.name = 'Projector bulb'
  const lens = mat(0x476582, 0.54, 0.108)
  lens.name = 'Projector lens'
  lens.emissive.setHex(0xfff2dd)
  const fog = mat(0x8598a3, 0.59, 0.22)
  fog.emissive.setHex(0xffe8d3)
  fog.name = 'Fog lamp glass'
  const trim = mat(0x15171b, 0.58, 0.206)
  trim.name = 'Anthracite headlight mask'
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xfff4dd,
  })
  const signal = mat(0xffffff, late ? 0.415 : 0.29, late ? 0.26 : 0.21)
  signal.name = late ? 'Clear indicator' : 'Amber corner lens'
  signal.map = tex(256, 256, (c) => {
    const g = c.createRadialGradient(127, 182, 11, 132, 183, 159)
    g.addColorStop(0, '#ffc034')
    g.addColorStop(0.234, late ? '#d97508' : '#ffae26')
    g.addColorStop(0.53, late ? '#9f7d5a' : '#ff8a03')
    g.addColorStop(0.669, late ? '#b9bec6' : '#ec6602')
    g.addColorStop(1, late ? '#666c7b' : '#a43302')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 256; i += 9) {
      c.fillStyle = '#331e11ab'
      c.fillRect(i, 0, 2, 256)
      c.fillStyle = '#ffffff8c'
      c.fillRect(i + 2, 0, 2, 256)
    }
    for (let i = 0; i < 256; i += 11) {
      c.fillStyle = '#150c0549'
      c.fillRect(0, i, 256, 4)
      c.fillStyle = '#ffffff6d'
      c.fillRect(0, i + 4, 256, 3)
    }
  })
  if (!late) signal.color.setHex(0xffb014)
  signal.emissiveMap = signal.map
  signal.emissive.setHex(0xffc883)
  return { cover, bright, bulb, lens, fog, trim, halo, signal, parabola, liner }
}
type Optics = ReturnType<typeof optics>

// Parameterise each bezel directly on its doubly curved aperture. The dark
// backplate, bezel, reflector and outer cover occupy separate depth layers.
function headlamp(body: T.Group, f: Finish, s: number, m: Optics, late: boolean) {
  const outer = (v: number) =>
    late ? lampRight(v) : 0.66 + 0.132 * v - 0.04 * (1 - Math.sqrt(1 - Math.max(0, 1 - v / 0.28) ** 2))
  const glass = (t: number, v: number, d = 0) => {
    const p = upper(s, t, band(t, v))
    const k = smooth(0.556, 0.946, t)
    const u = clamp((t - lampLeft(v)) / (lampRight(v) - lampLeft(v)))
    const swell = Math.sin(PI * u) * Math.sin(PI * v)
    p.x += d * (1 - 0.52 * k) - 0.011 * swell
    p.y -= d * (0.49 + 0.23 * k) - 0.005 * swell
    p.z -= s * k * (0.78 * d - 0.005 * swell)
    return p
  }
  const surface = (u: number, v: number, d = 0) => glass(mix(lampLeft(v), outer(v), u), v, d)
  patch(body, 'Light cavity', m.trim, 66, 41, (u, v) => surface(u, v, 0.055), s < 0)
  for (const k of [0, 1]) {
    const h = (t: number, d: number) => surface(t, k, d)
    const w = (t: number, d: number) => surface(k, t, d)
    for (const e of [h, w]) {
      patch(body, 'Headlight shroud', f.seal, 48, 4, (u, v) => e(u, 0.055 * v))
      if (late && k && e === h) sweep(body, 'Bonnet seal', f.seal, 0.007, (u) => e(u, 0.009), 62)
      sweep(body, 'Headlight seal', f.seal, late ? 0.0042 : 0.0032, (t) => e(t, 0), 57)
      sweep(body, 'Lens bead', m.trim, 0.0028, (t) => e(t, 0.006), 48)
    }
  }
  patch(body, 'Headlamp cover', m.cover, 72, 52, (u, v) => surface(u, v), s < 0)
  if (!late) {
    // The wing continues between the separate amber corner unit and
    // the body-colour insert underneath the headlight cover.
    patch(
      body,
      'Corner panel',
      f.paint,
      48,
      36,
      (u, v) => glass(mix(outer(v), lampRight(v), u), v),
      s < 0,
    )
    const lens = (u: number, v: number, d: number) => {
      const w = 0.053 + 0.541 * v
      const round = 1 - Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2))
      const a = outer(w) + 0.04 + 0.051 * round
      const b = lampRight(w) - 0.016 - 0.03 * round
      return glass(mix(a, b, u), w, d - 0.004 * Math.sin(u * PI) * Math.sin(v * PI))
    }
    patch(body, 'Amber prism', m.signal, 48, 38, (u, v) => lens(u, v, -0.004), s < 0)
    patch(body, 'Indicator cover', m.cover, 48, 38, (u, v) => lens(u, v, -0.0055), s < 0)
    for (const k of [0, 1]) {
      sweep(body, 'Corner lens seal', f.seal, 0.0034, (t) => lens(k, t, -0.002), 48)
      sweep(body, 'Corner lens seal', f.seal, 0.0034, (t) => lens(t, k, -0.002), 48)
    }
    oval(body, 'Indicator screw', f.dark, lens(0.038, 0.45, -0.006), 0.003, 0.003, 0.003, 10)
    sweep(body, 'Fender cut', f.seal, 0.0019, (t) => glass(lampRight(t), t), 52)
  } else {
    const division = (v: number) => 0.704 + 0.059 * v
    sweep(body, 'Indicator joint', f.seal, 0.0041, (t) => glass(division(t), t, 0.001), 47)
    sweep(body, 'Indicator rim', m.trim, 0.0027, (t) => glass(division(t) + 0.008, t, 0.002), 47)
    const indicator = (u: number, v: number, d: number) => {
      const w = 0.103 + 0.768 * v
      const left = division(w) + 0.015 + 0.033 * (1 - Math.sqrt(1 - (1 - 2 * v) ** 4))
      const right = lampRight(w) - 0.014 - 0.038 * (1 - v) ** 2 - 0.009 * v ** 8
      return glass(mix(left, right, u), w, d - 0.005 * Math.sin(u * PI) * Math.sin(v * PI))
    }
    patch(body, 'Prismatic blinker', m.signal, 46, 36, (u, v) => indicator(u, v, 0.012), s < 0)
    for (const k of [0, 1]) {
      sweep(body, 'Indicator gasket', f.dark, 0.0027, (t) => indicator(k, t, 0.011), 36)
      sweep(body, 'Indicator gasket', f.dark, 0.0027, (t) => indicator(t, k, 0.011), 36)
    }
  }
  for (const [i, t, v, w, h] of late
    ? [
        [0, 0.508, 0.457, 0.054, 0.354],
        [1, 0.643, 0.389, 0.05, 0.285],
      ]
    : [
        [1, 0.497, 0.439, 0.049, 0.333],
        [0, 0.615, 0.373, 0.0495, 0.277],
      ]) {
    const lamp = new T.Group()
    lamp.name = i ? 'Low beam' : 'High beam'
    body.add(lamp)
    const xt = (a: number, r: number) =>
      t + w * r * (Math.sin(2 * PI * a) + (late ? 0.17 * i : -0.038 - 0.134 * i) * Math.cos(2 * PI * a))
    const yt = (a: number, r: number) =>
      v + h * r * (Math.cos(2 * PI * a) - (late ? 0 : -0.047) * Math.sin(2 * PI * a))
    const ring = (a: number, r: number, d: number) => glass(xt(a, r), yt(a, r), d)
    if (!late) {
      // Two annuli cover the entire lamp with a thin painted insert.
      // Project each ring outwards to one half of its curved quadrilateral.
      patch(
        lamp,
        'Painted headlamp insert',
        f.paint,
        104,
        12,
        (a, r) => {
          const x = Math.sin(2 * PI * a),
            y = Math.cos(2 * PI * a)
          const edge = 0.5 / Math.max(Math.abs(x), Math.abs(y))
          const u = 0.5 + x * edge,
            w = 0.5 + y * edge
          const seam = 0.556 - 0.018 * (w - 0.414)
          const border = i ? mix(lampLeft(w), seam, u) : mix(seam, outer(w), u)
          return glass(mix(xt(a, 1.06), border, r), mix(yt(a, 1.06), w, r), 0.004)
        },
        s < 0,
      )
      patch(lamp, 'Inset aperture', m.trim, 96, 3, (a, r) =>
        ring(a, 1.061 - 0.074 * r, 0.004 + 0.011 * r),
      )
      sweep(lamp, 'Recessed rim', f.seal, 0.0025, (a) => ring(a, 1.048, 0.005), 80)
    }
    patch(lamp, 'Lens shroud', f.dark, 48, 4, (u, v) => ring(u, 1.114 + 0.049 * v, 0.012 + 0.047 * v))
    if (late) sweep(lamp, 'Projector rim', m.trim, 0.0068, (u) => ring(u, 1.067, 0.011), 56)
    sweep(lamp, 'Chrome bezel', f.chrome, late ? 0.0034 : 0.0024, (u) => ring(u, 1, 0.012), 56)
    patch(lamp, 'Parabolic reflector', m.parabola, 52, 12, (u, v) =>
      ring(u, 0.025 + 0.975 * v, 0.012 + 0.031 * (1 - v ** 2)),
    )
    if (i === 0) {
      for (let k = 0; k < 23; k++) {
        sweep(
          lamp,
          'Reflector flute',
          m.parabola,
          0.00084,
          (v) => ring(k / 23, 0.135 + 0.821 * v, 0.011 + 0.031 * (1 - (0.135 + 0.821 * v) ** 2)),
          9,
        )
      }
      oval(lamp, 'Filament cap', m.parabola, glass(t, v, 0.035), 0.013, 0.016, 0.016, 16)
      oval(lamp, 'Filament', m.bulb, glass(t, v, 0.024), 0.005, 0.009, 0.009, 14)
    } else {
      patch(lamp, 'Low beam housing', f.dark, 54, 4, (u, v) =>
        ring(u, 0.873 + 0.089 * v, 0.014 + 0.021 * v),
      )
      sweep(lamp, 'Projector trim', m.bright, 0.0025, (u) => ring(u, 0.838, 0.016), 48)
      patch(lamp, 'Projector glass', m.lens, 52, 12, (u, v) =>
        ring(u, 0.013 + 0.812 * v, 0.004 + 0.014 * v * v),
      )
      patch(lamp, 'Halogen core', m.bulb, 36, 4, (u, v) =>
        ring(u, 0.003 + 0.239 * v, 0.003 + 0.001 * v * v),
      )
      const glow = new T.Sprite(m.halo)
      glow.position.copy(glass(t, v, -0.001))
      glow.scale.set(0.377, 0.377, 1)
      lamp.add(glow)
    }
  }
}
export function createBumper(body: T.Group, f: Finish, late = false) {
  const fins = screen(),
    m = optics(late)
  for (const s of [-1, 1]) {
    fascia(body, f, s, late)
    inlets(body, f, s, fins, m, late)
    surround(body, f, s)
    headlamp(body, f, s, m, late)
  }
  emblem(body)
  return (on: boolean) => {
    m.bulb.emissiveIntensity = on ? 2.85 : 0.034
    m.lens.emissiveIntensity = on ? 1.15 : 0
    m.fog.emissiveIntensity = on ? 0.31 : 0
    m.halo.opacity = on ? 0.796 : 0
    m.signal.emissiveIntensity = on ? (late ? 0.194 : 0.76) : late ? 0.025 : 0.31
  }
}
