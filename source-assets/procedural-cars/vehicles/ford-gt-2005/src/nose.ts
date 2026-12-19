import * as T from 'three'
import {
  V,
  mat,
  mix,
  patch,
  sweep,
  PI,
  smooth,
  oval,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { FRONT, top, side, edgeY, edgeZ } from './shape'

const TAU = PI * 2
const WIDTH = edgeZ(FRONT)
const BELT = 0.386
const BREAK = 0.412
const LIP = 0.116
const roll = (w: number) => Math.sqrt(Math.max(0, 1 - (w / WIDTH) ** 4))
const back = (w: number) => FRONT - 0.514 * roll(w)
const rise = (w: number) =>
  BREAK + (edgeY(FRONT) - BREAK) * ((w > 0.46 ? w - 0.46 : 0) / (WIDTH - 0.46)) ** 3.7
function crown(x: number, z: number) {
  const w = Math.abs(z)
  const a = back(w)
  const t = (x - a) / Math.max(0.000001, FRONT - a)
  const d = top(FRONT, z).y
  const slope = (top(FRONT + 0.0001, z).y - d) * 10000
  return V(x, mix(rise(w), d, t) + (d - rise(w) - slope * (FRONT - a)) * t * (1 - t), z)
}
// 'w' is the half-width measured on the front edge of the fender.
function bumper(w: number, y: number, s: number) {
  const lift = smooth(0.295, rise(w), y)
  const spread = roll(w)
  const z = (w / WIDTH) * side(FRONT, y, 1).z
  const tuck = 0.019 * smooth(0.61, 0.84, w) * smooth(0.2, LIP, y)
  const length =
    0.514 -
    0.046 * (1 - smooth(LIP, 0.196, y)) +
    0.008 * smooth(0.321, 0.395, y) -
    0.008 * smooth(0.399, rise(w), y)
  const fraction = smooth(0.825, WIDTH, w)
  const flank = mix(
    z,
    w,
    (lift * (WIDTH - w)) / (WIDTH - w + Math.max(0, rise(w) - y) * 0.85 + 0.0000001),
  )
  return V(FRONT - length * spread, y, s * (flank - tuck * (1 - fraction)))
}
function grilleMesh() {
  const m = mat(0xffffff, 0.24, 0.65)
  m.name = 'Radiator • black anodised'
  m.map = tex(1024, 256, (c) => {
    c.fillStyle = '#020408'
    c.fillRect(0, 0, 1024, 256)
    for (let i = 0; i < 1024; i += 6) {
      c.fillStyle = '#20232a'
      c.fillRect(i, 0, 3, 256)
    }
    for (let j = 0; j < 256; j += 11) {
      c.fillStyle = '#373b42'
      c.fillRect(0, j, 1024, 3)
      c.fillStyle = '#0a1016'
      c.fillRect(0, j + 4, 1024, 2)
    }
  })
  return m
}
function apron(g: T.Group, f: Finish, s: number, m: T.Material) {
  const front = (w: number, y: number) => bumper(w, y, s)
  const ribFace = mat(0x252830, 0.35, 0.34)
  const half = 0.405
  const low = 0.181,
    high = 0.346
  const inner = (v: number) => 0.411 + 0.002 * v
  const outer = (v: number) => 0.501 - 0.006 * v - 0.019 * (1 - v) ** 7 - 0.01 * v ** 12
  const stream = (w: number, y: number, d: number) => front(w, y).add(V(d, 0, 0))
  const z = (u: number, v: number) => mix(inner(v), outer(v), u)
  const vent = (u: number, v: number, d: number) => stream(z(u, v), 0.173 + 0.204 * v, d)
  // Mouth, cooling passages and their rear faces are separate, recessed surfaces.
  for (const p of [0, 1]) {
    patch(g, 'Grille return', f.dark, 40, 4, (u, v) => stream(half * u, p ? high : low, v * 0.085))
    patch(g, 'Brake duct lip', f.paint, 12, 4, (u, v) => vent(u, p, 0.086 * v))
    patch(g, 'Brake duct wall', f.paint, 4, 24, (u, v) => vent(p, v, 0.086 * u))
  }
  patch(g, 'Air guide', f.dark, 4, 16, (u, v) => stream(half, mix(low, high, v), u * 0.087))
  patch(g, 'Brake duct', f.seal, 15, 19, (u, v) => vent(u, v, 0.084))
  patch(g, 'Cooler', m, 36, 2, (u, v) => stream(u * half, mix(low, high, v), 0.084))
  for (const w of s === 1 ? [0, 0.229] : [0.229]) {
    const rib = (u: number, v: number, d: number) =>
      stream(w + (u - 0.5) * 0.019, mix(low, high, v), d + 0.002 * v)
    patch(g, 'Grille blade', ribFace, 4, 5, (u, v) => rib(u, v, 0.014))
    for (const p of [0, 1])
      patch(g, 'Grille stay', f.seal, 3, 4, (u, v) => rib(p, v, 0.014 + u * 0.072))
  }
  const band = (w0: number, w1: number, y0: number, y1: number, n: number, h: number) =>
    patch(g, 'Front apron', f.paint, n, h, (u, v) => front(mix(w0, w1, u), mix(y0, y1, v)))
  band(0, half, LIP, low, 25, 8)
  band(0, half, high, BREAK, 25, 12)
  for (const y of [low, high]) sweep(g, 'Rolled lip', f.paint, 0.003, (t) => front(t * half, y), 25)
  const rim = 0.516
  patch(g, 'Fascia', f.paint, 5, 23, (u, v) => front(mix(half, inner(v), u), 0.173 + 0.204 * v))
  patch(g, 'Fascia', f.paint, 8, 23, (u, v) => front(mix(outer(v), rim, u), 0.173 + 0.204 * v))
  band(half, rim, LIP, 0.173, 12, 8)
  patch(g, 'Fascia', f.paint, 15, 8, (u, v) => {
    const w = mix(half, rim, u)
    return front(w, mix(0.377, rise(w), v))
  })
  for (const p of [0, 1]) {
    sweep(g, 'Duct edge', f.paint, 0.0034, (t) => vent(p, t, 0), 24)
    sweep(g, 'Duct edge', f.paint, 0.0034, (t) => vent(t, p, 0), 12)
  }
  // Recesses for the fog lamps and the amber bumper markers.
  const width = (v: number) => 0.657 + 0.111 * v - 0.042 * (1 - v) ** 6 - 0.011 * v ** 8
  const inside = (v: number) => 0.528 + 0.013 * v + 0.005 * (1 - v) ** 4 + 0.021 * v ** 12
  const cheek = (u: number, v: number) => front(mix(inside(v), width(v), u), 0.177 + 0.194 * v)
  const last = (t: number) => WIDTH * (1 - (1 - t) ** 1.7)
  patch(g, 'Fender foot', f.paint, 45, 9, (u, v) =>
    front(rim + ((WIDTH - rim) * last(u)) / WIDTH, mix(LIP, 0.177, v)),
  )
  patch(g, 'Inboard fairing', f.paint, 7, 24, (u, v) =>
    front(mix(rim, inside(v), u), 0.177 + 0.194 * v),
  )
  patch(g, 'Outboard fairing', f.paint, 36, 24, (u, v) =>
    front(mix(width(v), WIDTH, last(u) / WIDTH), 0.177 + 0.194 * v),
  )
  patch(g, 'Bumper', f.paint, 55, 8, (u, v) =>
    front(rim + ((WIDTH - rim) * last(u)) / WIDTH, mix(0.371, BELT, v)),
  )
  patch(g, 'Rounded wing', f.paint, 58, 16, (u, v) => {
    const w = rim + ((WIDTH - rim) * last(u)) / WIDTH
    return front(w, mix(BELT, rise(w), v))
  })
  sweep(g, 'Panel gap', f.seal, 0.0016, (t) => front(rim, mix(LIP, rise(rim), t)), 32)
  sweep(
    g,
    'Fender seam',
    f.seal,
    0.00165,
    (t) => front(0.76 + ((WIDTH - 0.76) * last(t)) / WIDTH, BELT),
    36,
  )
  sweep(
    g,
    'Shoulder seam',
    f.seal,
    0.00125,
    (t) => front(0.76 - 0.029 * t, mix(BELT, rise(0.731), t)),
    24,
  )
  const lip = (u: number, v: number) =>
    front(last(u), LIP).add(V(-0.069 * v * roll(last(u)), 0, s * v * 0.03 * u))
  patch(g, 'Splitter', f.dark, 96, 6, lip)
  patch(g, 'Splitter lip', f.dark, 96, 4, (u, v) => lip(u, 1).add(V(0.004 * v, -0.02 * v, 0)))
  patch(g, 'Splitter floor', f.dark, 96, 4, (u, v) =>
    lip(u, 1)
      .add(V(0.004, -0.02, 0))
      .lerp(V(FRONT, 0.1, 0.908 * s * u), v),
  )
  return cheek
}
function wing(g: T.Group, f: Finish, s: number) {
  const skin = (w: number, x: number) => crown(x, s * w)
  const lo = 0.538,
    hi = 0.837
  const low = (u: number) =>
    -2.225 + 0.041 * (1 - u) ** 12 + 0.033 * u + 0.072 * u ** 3 + 0.18 * u ** 6
  const high = (u: number) => -1.838 - 0.039 * (1 - u) ** 11 - 0.054 * u ** 10
  const last = (u: number) => mix(hi, WIDTH, 1 - (1 - u) ** 2.4)
  const blend = (w: number, v: number) => skin(w, mix(back(w), FRONT, v))
  patch(g, 'Bonnet • leading edge', f.paint, 50, 26, (u, v) => blend(u * lo, v))
  patch(g, 'Outer fender', f.paint, 30, 24, (u, v) => blend(last(u), v))
  const perimeter = (u: number, v: number) => skin(mix(lo, hi, u), mix(low(u), high(u), v))
  for (const p of [0, 1]) {
    patch(g, 'Lens return', f.paint, 52, 8, (u, v) => {
      const w = mix(lo, hi, u)
      return skin(w, mix(p ? high(u) : back(w), p ? FRONT : low(u), v))
    })
    for (const n of [0, 1]) {
      const line = (t: number) => (n === 0 ? perimeter(t, p) : perimeter(p, t))
      sweep(g, 'Headlamp seal', f.seal, 0.0036, line, 46)
      patch(g, 'Headlamp bowl', f.dark, 46, 5, (t, k) =>
        line(t).lerp(V(-1.852, 0.397, s * (n ? mix(lo, hi, p) : mix(lo, hi, t))), k),
      )
    }
  }
  sweep(
    g,
    'Hood surround',
    f.dark,
    0.0018,
    (t) => skin(mix(0.516, 0.512, t), mix(back(0.516), FRONT, t)),
    48,
  )
  const face = (w: number, y: number, d = 0) =>
    V(-1.967 + 0.95 * (y - 0.542) + 0.19 * (w - 0.648) + d, y + 0.015, s * w)
  const panel = (u: number, v: number) => {
    const inside = 0.556 + 0.013 * (1 - v) + 0.013 * v ** 9 + 0.007 * (1 - v) ** 9
    const outside = 0.743 + 0.071 * v - 0.023 * (1 - v) ** 9 - 0.019 * v ** 6
    const w = mix(inside, outside, u)
    return face(w, 0.494 + 0.096 * v + 0.004 * u + 0.02 * u * v)
  }
  const darkSilver = mat(0x656c76, 0.63, 0.33)
  const bright = mat(0xb2bcc9, 0.64, 0.2)
  const rim = mat(0xd2dee5, 0.65, 0.166)
  for (const i of [0, 1]) {
    patch(g, 'Headlight cradle', darkSilver, 23, 3, (u, v) =>
      panel(u, i).lerp(perimeter(0.083 + 0.71 * u, 0.286 + 0.546 * i).add(V(0.004, -0.026, 0)), v),
    )
  }
  patch(g, 'Headlamp brightwork', bright, 28, 14, panel)
  for (const j of [0, 1]) {
    sweep(g, 'Headlamp brightwork', rim, 0.0023, (t) => panel(t, j), 24)
    sweep(g, 'Headlamp brightwork', rim, 0.0023, (t) => panel(j, t), 24)
  }
  for (let i = 1; i <= 19; i++) {
    sweep(
      g,
      'Fluted reflector',
      darkSilver,
      0.0011,
      (t) => panel(t, i / 20).add(V(-0.0015, 0, 0)),
      17,
    )
  }
  const sidelight = (u: number, v: number) =>
    perimeter(0.042 + u * (0.401 + 0.154 * v), 0.068 + v * (0.159 - 0.039 * u)).add(
      V(0.001, -0.008, 0),
    )
  patch(g, 'Side light', darkSilver, 20, 9, sidelight)
  for (let j = 1; j < 7; j++) sweep(g, 'Prismatic rib', rim, 0.0016, (u) => sidelight(u, j / 7), 24)
  for (const j of [0, 1])
    sweep(
      g,
      'Headlamp brightwork',
      rim,
      0.0016,
      (t) => face(0.581 + j * 0.003, 0.503 + 0.058 * t, -0.005),
      6,
    )
  return { face, perimeter }
}
function optics() {
  function unit(name: string, col: number, metal: number, rough: number) {
    const m = mat(col, metal, rough)
    m.name = name
    return m
  }
  const clear = unit('Headlight cover', 0x869ab1, 0.42, 0.153)
  clear.transparent = true
  clear.depthWrite = false
  clear.opacity = 0.25
  clear.side = T.DoubleSide
  const halo = haloTexture()
  function filament(name: string, base: number, light: number) {
    const m = unit(name, base, 0.362, 0.186)
    const lamps: T.Sprite[] = []
    const add = (g: T.Group, p: T.Vector3, width: number) => {
      const sp = new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          transparent: true,
          color: light,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      )
      sp.position.copy(p)
      sp.scale.setScalar(width)
      sp.visible = false
      lamps.push(sp)
      g.add(sp)
    }
    return {
      m,
      add,
      set: (lit: boolean) => {
        m.emissive.setHex(lit ? light : 0)
        m.emissiveIntensity = lit ? 3.9 : 1
        for (const lamp of lamps) lamp.visible = lit
      },
    }
  }
  return {
    clear,
    amber: unit('Amber prism', 0xf77c08, 0.341, 0.203),
    gold: unit('Turn signal', 0xfaab2e, 0.35, 0.27),
    steel: unit('Silvered reflector', 0xc9d0d9, 0.694, 0.195),
    grey: unit('Optical housing', 0x525966, 0.41, 0.226),
    low: filament('HID • low beam', 0x182039, 0xdaf2ff),
    high: filament('HID • high beam', 0x466386, 0xedf6ff),
    fog: filament('Fog lamp', 0xb4b7ba, 0xffebc2),
  }
}
type Bank = ReturnType<typeof optics>
type Skin = (u: number, v: number) => T.Vector3
function opticalUnit(
  g: T.Group,
  f: Finish,
  bank: Bank,
  kind: 'projector' | 'amber' | 'fog',
  fn: (a: number, b: number, d: number) => T.Vector3,
) {
  const ring = (m: T.Material, a: number, b: number, d: number, d2: number) => {
    patch(g, 'Reflector', m, 52, 2, (u, v) => {
      const t = TAU * u,
        r = mix(a, b, v)
      return fn(r * Math.cos(t), r * Math.sin(t), mix(d, d2, v))
    })
  }
  ring(f.seal, 1.01, 0.947, -0.002, -0.005)
  ring(bank.steel, 0.947, 0.838, -0.005, -0.008)
  ring(f.chrome, 0.838, 0.744, -0.008, -0.004)
  if (kind === 'amber') {
    ring(bank.amber, 0.744, 0.092, -0.004, -0.005)
    ring(bank.grey, 0.24, 0.001, -0.005, -0.012)
    for (let i = 1; i <= 16; i++) {
      const d = 0.74 - i * 0.088
      const w = Math.sqrt(0.745 ** 2 - d ** 2)
      sweep(
        g,
        'Amber prism',
        i % 2 === 0 ? bank.gold : bank.amber,
        0.0012,
        (t) => fn(d, mix(-w, w, t), -0.006),
        5,
      )
    }
  } else if (kind === 'projector') {
    ring(bank.high.m, 0.744, 0.697, -0.003, -0.005)
    ring(bank.grey, 0.697, 0.61, -0.005, -0.007)
    ring(bank.low.m, 0.61, 0.488, -0.007, -0.012)
    ring(bank.low.m, 0.488, 0.255, -0.012, -0.0158)
    ring(bank.low.m, 0.255, 0.001, -0.0158, -0.017)
  } else {
    ring(bank.steel, 0.744, 0.611, -0.004, 0.006)
    ring(bank.grey, 0.611, 0.46, 0.006, 0.007)
    ring(bank.fog.m, 0.46, 0.001, 0.007, -0.006)
  }
}
function glass(g: T.Group, bank: Bank, surface: Skin) {
  const cover = patch(g, 'Lamp cover', bank.clear, 48, 18, surface)
  cover.renderOrder = 2
}
function lightWing(g: T.Group, f: Finish, s: number, bank: Bank, cheek: Skin) {
  const { face, perimeter } = wing(g, f, s)
  for (const [w, y, kind] of [
    [0.631, 0.543, 'projector'],
    [0.729, 0.552, 'amber'],
  ] as const) {
    opticalUnit(g, f, bank, kind, (x, h, d) => face(w + x * 0.045, y + h * 0.045, d - 0.004))
  }
  glass(g, bank, perimeter)
  bank.low.add(g, face(0.631, 0.543, -0.03), 0.253)
  bank.high.add(g, face(0.631, 0.543, -0.034), 0.479)
  const fogFace = (w: number, y: number, d: number) => V(-2.196 + 0.358 * (w - 0.631) + d, y, s * w)
  const back = (u: number, v: number) => fogFace(0.52 + 0.26 * u, 0.166 + 0.219 * v, 0.044)
  patch(g, 'Fog lamp back', f.dark, 12, 8, back)
  for (const j of [0, 1]) {
    patch(g, 'Fog lamp surround', bank.grey, 24, 4, (u, v) => cheek(u, j).lerp(back(u, j), v))
    patch(g, 'Fog lamp surround', bank.grey, 4, 24, (u, v) => cheek(j, v).lerp(back(j, v), u))
    sweep(g, 'Fog lamp seal', f.seal, 0.004, (t) => cheek(t, j), 22)
    sweep(g, 'Fog lamp seal', f.seal, 0.004, (t) => cheek(j, t), 22)
  }
  opticalUnit(g, f, bank, 'fog', (x, h, d) => fogFace(0.635 + 0.073 * x, 0.268 + h * 0.073, d))
  glass(g, bank, cheek)
  bank.fog.add(g, fogFace(0.635, 0.268, -0.018), 0.346)
  const marker = (u: number, v: number) => {
    const w = mix(0.814 + 0.006 * (2 * v - 1) ** 6, 0.873 - 0.006 * (2 * v - 1) ** 6, u)
    return bumper(w, 0.412 + v * 0.042 + 0.011 * u, s).add(V(-0.002, 0, s * 0.003))
  }
  patch(g, 'Amber side marker', bank.amber, 20, 8, marker)
  for (const j of [0, 1]) {
    sweep(g, 'Marker seat', f.seal, 0.0028, (t) => marker(t, j), 16)
    sweep(g, 'Marker seat', f.seal, 0.0028, (t) => marker(j, t), 13)
  }
  for (let j = 1; j <= 18; j++)
    sweep(g, 'Marker ridge', bank.gold, 0.0011, (t) => marker(j / 19, t), 6)
}
function emblem(g: T.Group, f: Finish) {
  const enamel = mat(0xffffff, 0.395, 0.228)
  enamel.name = 'Blue Oval • Ford'
  enamel.map = tex(1024, 386, (c) => {
    const fill = c.createLinearGradient(0, 0, 0, 386)
    fill.addColorStop(0, '#1b59aa')
    fill.addColorStop(1, '#001646')
    c.fillStyle = fill
    c.fillRect(0, 0, 1024, 386)
    c.strokeStyle = '#fff'
    c.lineWidth = 8
    c.beginPath()
    c.ellipse(512, 193, 475, 168, 0, 0, TAU)
    c.stroke()
    c.lineWidth = 18
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.stroke(
      new Path2D(
        'M246 151 C181 153 226 46 372 71 Q559 113 608 73 Q564 132 424 94 C344 75 313 56 254 95 M433 96 C391 126 383 138 338 205 S244 301 206 280 Q168 241 220 218 M301 195 Q330 172 408 169 Q462 142 432 143 Q413 167 433 183 M467 193 C459 153 384 244 423 267 Q471 285 497 216 Q508 180 481 185 Q472 206 485 213 Q500 241 581 186 L531 266 Q608 170 631 185 Q609 232 637 224 L678 198 M725 198 C719 147 615 238 661 268 Q702 285 799 112 L715 238 Q692 300 794 221',
      ),
    )
  })
  const at = (u: number, v: number, h: number) =>
    crown(-2.136 + 0.052 * (v - 0.5), 0.137 * (u - 0.5)).add(V(0, h, 0))
  const p = at(0.5, 0.5, 0.003)
  oval(g, 'Ford badge', f.chrome, p, 0.029, 0.005, 0.071, 36).rotation.z = 0.305
  const ring = (u: number, v: number) =>
    at(0.5 + 0.5 * v * Math.cos(u * TAU), 0.5 + 0.5 * v * Math.sin(u * TAU), 0.011 - 0.003 * v * v)
  const badge = patch(g, 'Blue Oval', enamel, 60, 8, ring)
  const uv = badge.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    const r = 0.5 * uv.getY(i),
      a = TAU * uv.getX(i)
    uv.setXY(i, 0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a))
  }
  sweep(g, 'Chrome badge rim', f.chrome, 0.00194, (t) => ring(t, 1), 52)
}
export function createNose(g: T.Group, f: Finish) {
  const bank = optics(),
    mesh = grilleMesh()
  for (const s of [-1, 1]) lightWing(g, f, s, bank, apron(g, f, s, mesh))
  emblem(g, f)
  function frontLights(low: boolean, high: boolean, fog: boolean) {
    bank.low.set(low || high)
    bank.high.set(high)
    bank.fog.set(fog)
  }
  return { frontLights }
}
