import { plateMaterial } from './tail'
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

const BONNET = [
  [-0.23, -2.105, 0.69],
  [0, -2.112, 0.691],
  [0.23, -2.105, 0.69],
  [0.38, -2.094, 0.686],
  [0.531, -2.069, 0.691],
  [0.662, -2.04, 0.699],
  [0.72, -2.018, 0.705],
]
export function brow(z: number) {
  return V(spline(BONNET, Math.abs(z)), spline(BONNET, Math.abs(z), 2), z)
}
const EDGE = [
  [0.123, 0.856],
  [0.143, 0.864],
  [0.21, 0.855],
  [0.256, 0.853],
  [0.34, 0.854],
  [0.425, 0.852],
  [0.484, 0.849],
  [0.517, 0.84],
  [0.526, 0.838],
  [0.554, 0.842],
  [0.669, 0.832],
  [0.719, 0.814],
  [0.751, 0.779],
  [0.765, 0.72],
]
function width(y: number) {
  let i = 1
  while (i < EDGE.length - 1 && y > EDGE[i][0]) i++
  const [a, w] = EDGE[i - 1],
    [b, v] = EDGE[i]
  return mix(w, v, clamp((y - a) / (b - a)))
}

// Cross sections of the front fascia. Arc coordinate runs from the centre to the wheel.
const NOSE = [
  [0.123, -2.222],
  [0.136, -2.24],
  [0.15, -2.239],
  [0.18, -2.226],
  [0.209, -2.203],
  [0.216, -2.197],
  [0.22, -2.19],
  [0.258, -2.192],
  [0.339, -2.207],
  [0.389, -2.216],
  [0.405, -2.225],
  [0.426, -2.228],
  [0.475, -2.226],
  [0.494, -2.217],
  [0.503, -2.208],
  [0.513, -2.176],
  [0.526, -2.138],
]
const PLAN = [
  [-0.24, 0.986, -0.283],
  [0, 1, 0],
  [0.24, 0.986, 0.283],
  [0.405, 0.961, 0.477],
  [0.58, 0.926, 0.68],
  [0.714, 0.859, 0.838],
  [0.779, 0.794, 0.91],
  [0.81, 0.712, 0.943],
  [0.844, 0.574, 0.975],
  [0.894, 0.382, 0.992],
  [0.99, 0.036, 0.999],
  [1, 0, 1],
]
function shell(s: number, t: number, y: number) {
  const x = -1.86 + (spline(NOSE, y) + 1.86) * spline(PLAN, t)
  return V(x, y, s * width(y) * spline(PLAN, t, 2))
}
function meshTexture(core: boolean) {
  const mesh = mat(0xffffff, 0.32, 0.41)
  mesh.name = core ? 'Intercooler' : 'Expanded grille'
  mesh.map = tex(256, 128, (c) => {
    c.fillStyle = core ? '#212731' : '#040508'
    c.fillRect(0, 0, 256, 128)
    if (core)
      for (let y = 2; y < 128; y += 9) {
        c.fillStyle = '#747f8c'
        c.fillRect(0, y, 256, 2)
        c.fillStyle = '#202732'
        c.fillRect(0, y + 2, 256, 3)
      }
    c.lineWidth = 2.4
    for (let y = -1; y <= 8; y++)
      for (let x = -1; x <= 8; x++) {
        const a = x * 32 + (y % 2 ? 16 : 0),
          b = y * 16
        c.strokeStyle = '#323943'
        c.beginPath()
        c.moveTo(a - 16, b)
        c.lineTo(a, b - 16)
        c.lineTo(a + 16, b)
        c.stroke()
        c.strokeStyle = core ? '#15181d' : '#12171d'
        c.beginPath()
        c.moveTo(a - 16, b)
        c.lineTo(a, b + 16)
        c.lineTo(a + 16, b)
        c.stroke()
      }
  })
  mesh.map.wrapS = mesh.map.wrapT = T.RepeatWrapping
  mesh.map.repeat.set(core ? 2.9 : 2.6, core ? 2.3 : 1.6)
  return mesh
}

type Opening = { bottom: number; top: number; left: number; right: number; radius: number }

const INTERCOOLER = { bottom: 0.214, top: 0.398, left: 0, right: 0.378, radius: 0.027 }
const BRAKE = { bottom: 0.252, top: 0.374, left: 0.518, right: 0.744, radius: 0.023 }
const FLOOR = { bottom: 0.161, top: 0.197, left: 0.449, right: 0.697, radius: 0.016 }
const NISMO = { bottom: 0.408, top: 0.489, left: 0.236, right: 0.442, radius: 0.008 }
const DUCTS = [FLOOR, BRAKE, INTERCOOLER, NISMO]
function limit(o: Opening, y: number, k: number) {
  const t = clamp((y - o.bottom) / (o.top - o.bottom))
  const r = o.radius,
    d = Math.max(0, r - Math.min(y - o.bottom, o.top - y))
  const round = r - Math.sqrt(Math.max(0, r * r - d * d))
  if (o === INTERCOOLER) return k ? o.right - round - 0.016 * t : 0
  if (o === BRAKE) return k ? o.right - round - 0.014 * (1 - t) : o.left + round + 0.017 * t
  return k ? o.right - round : o.left + round
}
function lowerCover(body: T.Group, f: Finish, s: number) {
  const cuts = [
    0.123,
    0.136,
    0.15,
    0.209,
    0.216,
    0.22,
    0.258,
    0.389,
    0.405,
    0.426,
    0.475,
    0.494,
    0.503,
    0.513,
    0.526,
    ...DUCTS.flatMap((o) => [o.bottom, o.top]),
  ].sort((a, b) => a - b)
  for (let i = 1; i < cuts.length; i++) {
    const lo = cuts[i - 1],
      hi = cuts[i]
    const slots = DUCTS.filter((o) => o.bottom <= lo && o.top >= hi).sort((a, b) => a.left - b.left)
    for (let j = 0; j <= slots.length; j++) {
      const span = (y: number, k: number) =>
        k
          ? j === slots.length
            ? 1
            : limit(slots[j], y, 0)
          : j === 0
            ? 0
            : limit(slots[j - 1], y, 1)
      const mid = (lo + hi) * 0.5
      if (span(mid, 1) <= span(mid, 0)) continue
      const n = Math.ceil((span(mid, 1) - span(mid, 0)) * 88)
      const ny = Math.max(3, Math.ceil((hi - lo) * 142))
      patch(
        body,
        'Bumper skin',
        hi <= 0.216 ? f.dark : f.paint,
        n,
        ny,
        (u, v) => {
          const y = mix(lo, hi, v)
          return shell(s, mix(span(y, 0), span(y, 1), u), y)
        },
        s < 0,
      )
    }
  }
  patch(body, 'Front diffuser', f.seal, 80, 2, (u, v) =>
    shell(s, u, 0.123).lerp(V(-1.86, 0.123, s * 0.863 * u), v),
  )

  sweep(body, 'Splitter seam', f.seal, 0.0025, (t) => shell(s, t, 0.216), 80)
  sweep(body, 'Bumper part line', f.seal, 0.0021, (t) => shell(s, t, 0.518), 80)
  sweep(body, 'Wing return', f.dark, 0.002, (t) => shell(s, 1, mix(0.123, 0.526, t)), 40)
}
function lowerVents(body: T.Group, f: Finish, s: number, mesh: T.Material, core: T.Material) {
  for (const o of DUCTS) {
    const point = (u: number, v: number, d = 0) => {
      const y = mix(o.bottom, o.top, v)
      const p = shell(s, mix(limit(o, y, 0), limit(o, y, 1), u), y)
      if (o === INTERCOOLER) return p.lerp(V(-2.109, mix(0.219, 0.39, v), s * 0.339 * u), d)
      p.x += d * (o === NISMO ? 0.085 : 0.071)
      p.z += d * (1 - 2 * u) * 0.007 * s
      p.y += d * (1 - 2 * v) * 0.004
      return p
    }
    const edge = o === FLOOR ? f.dark : f.paint
    const rim = (u: number, v: number) => point(u, v).add(V(-0.002, 0, 0))
    const material = o === NISMO ? f.dark : edge
    for (const k of [0, 1]) {
      const row = (u: number, d: number) => point(u, k, d),
        col = (v: number, d: number) => point(k, v, d)
      const draw = [row]
      if (k || o.left > 0) draw.push(col)
      for (const arc of draw) {
        patch(body, 'Intake wall', material, 36, 4, (u, v) => arc(u, 0.32 * v))
        patch(body, 'Intake throat', f.seal, 36, 4, (u, v) => arc(u, 0.32 + 0.68 * v))
        sweep(body, 'Duct roll', material, o === NISMO ? 0.004 : 0.0025, (t) => arc(t, 0), 40)
      }
      if (o === NISMO) {
        sweep(body, 'Vent surround', edge, 0.0018, (u) => rim(u, k))
        sweep(body, 'Vertical return', edge, 0.0018, (v) => rim(k, v))
      }
    }
    patch(
      body,
      'Duct mesh',
      o === INTERCOOLER ? core : mesh,
      33,
      18,
      (u, v) => point(u, v, 1),
      s < 0,
    )
    if (o === BRAKE) {
      patch(body, 'Air splitter', edge, 36, 8, (u, v) => point(u, 0.508 + 0.056 * v, v))
      sweep(body, 'Breaker edge', edge, 0.005, (u) => point(u, 0.508))
    }
    if (o === FLOOR) {
      patch(body, 'Chin vane', f.dark, 9, 7, (u, v) => point(0.512, v, u))
      sweep(body, 'Vane edge', f.dark, 0.003, (t) => point(0.512, t))
    }
    if (o === INTERCOOLER) {
      for (let j = 0; j < 15; j++) {
        const p = point(0.5, (j + 0.5) / 15, 0.96)
        add(
          body,
          'Heat exchanger fin',
          new T.BoxGeometry(0.003, 0.003, 0.337),
          f.dark,
          p.x,
          p.y,
          p.z,
        )
      }
    }
  }
}

// Upper fascia wraps around the turn signal and flows into the fender crown.
function upper(s: number, u: number, v: number) {
  const base = shell(s, u, 0.526)
  const lip =
    u <= 0.72 ? brow(u * s) : brow(0.72 * s).lerp(V(-1.86, 0.765, 0.72 * s), (u - 0.72) / 0.28)
  const p = base.clone().lerp(lip, v)
  if (u > 0.72) {
    const r = (width(mix(0.526, 0.765, v)) - 0.72) / 0.118
    p.z += s * (r - (1 - v)) * (Math.abs(base.z) - 0.72) * smooth(0.72, 0.805, u)
  }
  return p
}

const lightStart = (v: number) => 0.328 + 0.044 * v + 0.009 * v * v
const lightEnd = (v: number) => 0.94 - 0.008 * v - 0.195 * v ** 3
const grilleEnd = (v: number) => lightStart(v) - 0.011
const LIGHT_BASE = 0.064,
  LIGHT_TOP = 0.836
function grille(body: T.Group, f: Finish, s: number, mesh: T.Material) {
  const patchBand = (
    a: number,
    b: number,
    l: (v: number) => number,
    r: (v: number) => number,
    nu: number,
    nv: number,
  ) => {
    patch(
      body,
      'Upper nose',
      f.paint,
      nu,
      nv,
      (u, t) => {
        const v = mix(a, b, t)
        return upper(s, mix(l(v), r(v), u), v)
      },
      s < 0,
    )
  }
  patchBand(
    0,
    LIGHT_BASE,
    () => 0,
    () => 1,
    92,
    5,
  )
  patchBand(
    LIGHT_TOP,
    1,
    () => 0,
    () => 1,
    92,
    9,
  )
  patchBand(LIGHT_BASE, LIGHT_TOP, grilleEnd, lightStart, 4, 36)
  patchBand(LIGHT_BASE, LIGHT_TOP, lightEnd, () => 1, 35, 38)
  sweep(body, 'Bonnet join', f.seal, 0.0026, (u) => brow(0.662 * s * u), 54)
  const slot = (u: number, v: number, d: number) => {
    const t = mix(LIGHT_BASE, LIGHT_TOP, v)
    const p = upper(s, u * grilleEnd(t), t)
    p.x += d * 0.057
    return p
  }
  for (const j of [0, 1]) {
    patch(body, 'Grille sill', f.dark, 36, 5, (u, v) => slot(u, j, v))
    sweep(body, 'Grille lip', f.dark, 0.006, (t) => slot(t, j, 0))
  }
  patch(body, 'Radiator shroud', f.seal, 26, 6, (u, v) => slot(1, u, v))
  patch(body, 'Radiator mesh', mesh, 26, 16, (u, v) => slot(u, v, 1))
  const satin = mat(0x272b34, 0.54, 0.254)
  satin.name = 'BNR32 • grille bars'
  for (const t of [0.31, 0.629, 0.985]) {
    const blade = (u: number, v: number) => {
      const p = slot(u, t, 0.82 * (1 - v))
      return p.add(V(-0.022 * v, -0.007 * v, 0))
    }
    patch(body, 'Horizontal slat', satin, 32, 6, blade)
    sweep(body, 'Grille bar', satin, 0.004, (u) => blade(u, 1))
    sweep(body, 'Grille reveal', f.chrome, 0.0016, (u) => blade(u, 1).add(V(-0.002, 0.003, 0)))
  }
}
function emblem(body: T.Group) {
  const mark = mat(0xffffff, 0.24, 0.3)
  mark.name = 'GT-R grille badge'
  mark.map = tex(512, 448, (c) => {
    c.lineJoin = 'round'
    c.lineCap = 'butt'
    const chrome = c.createLinearGradient(0, 64, 0, 375)
    for (const [k, color] of ['#fbfcff', '#afb6c3', '#f8fdff', '#a1a9b3', '#fcfdff'].entries())
      chrome.addColorStop(k / 4, color)
    const gt = new Path2D(
      'M245 36H79Q30 36 30 94Q30 152 91 152H245V83H142V109H180V122H113Q92 122 92 94Q92 67 111 67H245ZM254 36H482V68H395V152H332V68H254Z',
    )
    const r = new Path2D(
      'M60 188H335Q446 188 446 246Q446 295 361 303L438 375L474 387V405H361L257 312H167V377L198 387V405H52V387L83 377V218L60 205Z M166 227V274H312Q353 274 353 249Q353 227 312 227Z',
    )
    c.strokeStyle = '#030408'
    c.lineWidth = 32
    c.stroke(gt)
    c.stroke(r)
    c.fillStyle = chrome
    c.fill(gt)
    c.strokeStyle = chrome
    c.lineWidth = 20
    c.stroke(r)
    c.fillStyle = '#ec0923'
    c.fill(r, 'evenodd')
  })
  mark.alphaTest = 0.35
  mark.emissiveMap = mark.map
  mark.emissive.setHex(0xffffff)
  mark.emissiveIntensity = 0.22
  const backing = mat(0x121315, 0.32, 0.34)
  backing.name = 'GT-R • badge support'
  add(body, 'Badge clamp', new T.BoxGeometry(0.039, 0.068, 0.053), backing, -2.145, 0.602)
  add(body, 'GT-R emblem', new T.PlaneGeometry(0.093, 0.081).rotateY(-PI / 2), mark, -2.165, 0.602)
}

function fluted(name: string) {
  const m = mat(0xffffff, 0.29, 0.22)
  m.name = name
  m.map = tex(256, 128, (c) => {
    const g = c.createRadialGradient(128, 65, 2, 128, 65, 150)
    g.addColorStop(0, '#f5fdff')
    g.addColorStop(0.48, '#c8cbd2')
    g.addColorStop(1, '#697483')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 128)
    for (let x = 0; x < 256; x += 8) {
      c.fillStyle = '#3037476d'
      c.fillRect(x, 0, 2, 128)
      c.fillStyle = '#ffffffad'
      c.fillRect(x + 2, 0, 2, 128)
    }
    for (let y = 0; y < 128; y += 11) {
      c.fillStyle = '#46454b63'
      c.fillRect(0, y, 256, 2)
      c.fillStyle = '#ffffff66'
      c.fillRect(0, y + 2, 256, 1)
    }
  })
  m.emissiveMap = m.map
  return m
}

function optics() {
  const cover = new T.MeshPhysicalMaterial({
    color: 0x657d96,
    metalness: 0.31,
    roughness: 0.105,
    clearcoat: 0.69,
    clearcoatRoughness: 0.09,
    transparent: true,
    opacity: 0.203,
    side: T.DoubleSide,
    depthWrite: false,
  })
  cover.forceSinglePass = true
  cover.name = 'Headlamp cover'
  const high = mat(0xc6d6e1, 0.77, 0.205)
  high.name = 'High beam reflector'
  const bulb = mat(0xe2edff, 0.47, 0.139)
  bulb.emissive.setHex(0xe0eeff)
  bulb.name = 'Projector bulb'
  const lens = mat(0x687b96, 0.58, 0.135)
  lens.name = 'Projector lens'
  lens.emissive.setHex(0xb4d5ff)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xdaebff,
  })
  const signal = fluted('BNR32 • orange corner lamp')
  signal.color.setHex(0xff870b)
  signal.emissive.setHex(0xffc885)
  const reflector = fluted('Corner reflector')
  const prism = fluted('Main beam diffuser')
  prism.transparent = true
  prism.opacity = 0.54
  prism.depthWrite = false
  prism.emissive.setHex(0xfffad7)
  const full = mat(0xeaf4ff, 0.4, 0.23)
  full.emissive.setHex(0xfff5e0)
  full.name = 'High beam lamp'
  const highGlow = halo.clone()
  highGlow.color.setHex(0xfff7d1)
  const position = mat(0xece8d8, 0.28, 0.17)
  position.emissive.setHex(0xffebc8)
  position.name = 'Sidelight'
  return { cover, high, bulb, lens, halo, signal, reflector, prism, full, highGlow, position }
}

function headlamp(body: T.Group, f: Finish, s: number, m: ReturnType<typeof optics>) {
  const split = (v: number) => 0.682 - 0.016 * v
  const sheet = (a: number, v: number, d: number) => {
    const p = upper(s, a, v)
    const side = smooth(0.68, 0.895, a)
    p.x += d * (1 - 0.81 * side)
    p.z -= s * d * side
    return p
  }
  // Separate the wraparound amber lens from the clear headlamp.
  function unit(turn: boolean) {
    const surface = (u: number, v: number, d = 0) => {
      const t = mix(LIGHT_BASE, LIGHT_TOP, v)
      const a = turn ? mix(split(t), lightEnd(t), u) : mix(lightStart(t), split(t), u)
      return sheet(a, t, d - 0.004 * Math.sin(PI * v))
    }
    const depth = turn ? 0.023 : 0.096
    patch(body, 'Light cavity', f.dark, 42, 21, (u, v) => surface(u, v, depth), s < 0)
    for (const k of [0, 1]) {
      const h = (t: number, d: number) => surface(t, k, d)
      const w = (t: number, d: number) => surface(k, t, d)
      for (const edge of [h, w]) {
        patch(body, 'Headlight shroud', f.seal, 40, 3, (u, v) => edge(u, v * depth))
        sweep(body, 'Headlamp seal', f.seal, 0.005, (t) => edge(t, 0), 40)
        sweep(body, 'Chrome finisher', m.high, 0.002, (t) => edge(t, 0.009), 40)
      }
    }
    patch(
      body,
      turn ? 'Turn signal' : 'Main lens',
      turn ? m.signal : m.cover,
      44,
      32,
      (u, v) => surface(u, v),
      s < 0,
    )
    if (turn) {
      for (const t of [0.21, 0.52, 0.81])
        sweep(body, 'Lens prism', m.signal, 0.0015, (u) => surface(u, t, -0.001), 30)
      return
    }
    patch(
      body,
      'Side reflector',
      m.reflector,
      12,
      12,
      (u, v) => surface(0.822 + 0.154 * u, 0.051 + 0.899 * v, 0.013),
      s < 0,
    )
    patch(
      body,
      'Beam optics',
      m.prism,
      20,
      12,
      (u, v) => surface(0.025 + 0.468 * u, 0.065 + 0.87 * v, 0.009),
      s < 0,
    )
    const lens = surface(0.893, 0.51, 0.008)
    oval(body, 'Marker lamp', m.position, lens, 0.006, 0.026, 0.018, 18)
    for (const u of [0.5, 0.81])
      sweep(body, 'Light separator', f.chrome, 0.0024, (t) => surface(u, t, 0.013), 23)
  }
  unit(true)
  unit(false)
  // Round outboard dipped projector and inboard high beam with a prismatic lens.
  for (const projector of [true, false]) {
    const g = new T.Group()
    g.name = projector ? 'Ellipsoid projector' : 'Halogen reflector'
    const a = projector ? 0.565 : 0.435
    g.position.copy(sheet(a, 0.453, 0.032))
    g.rotation.set(0, s * (projector ? 0.24 : 0.132), -0.155, 'YXZ')
    body.add(g)
    const section = (t: number, r: number, x: number) => {
      const p = (n: number) => Math.sign(n) * Math.abs(n) ** (projector ? 1 : 0.563)
      return V(
        x,
        r * 0.05 * p(Math.cos(t * 2 * PI)),
        r * (projector ? 0.052 : 0.068) * p(Math.sin(t * 2 * PI)),
      )
    }
    patch(g, 'Reflector bowl', m.high, 52, 13, (u, v) =>
      section(u, 0.11 + 0.89 * v, 0.043 * (1 - v * v)),
    )
    sweep(g, 'Lamp surround', f.seal, 0.005, (t) => section(t, 1.05, 0.001), 56)
    sweep(g, 'Reflector bezel', f.chrome, 0.003, (t) => section(t, 1, 0), 56)
    if (projector) {
      add(
        g,
        'Projector barrel',
        new T.CylinderGeometry(0.042, 0.043, 0.035, 38).rotateZ(PI / 2),
        f.dark,
        0.015,
      )
      add(
        g,
        'Lens retainer',
        new T.TorusGeometry(0.037, 0.003, 8, 44).rotateY(PI / 2),
        f.chrome,
        -0.004,
      )
      oval(g, 'Convex lens', m.lens, V(-0.005, 0, 0), 0.015, 0.034, 0.034, 32)
      oval(g, 'Low beam', m.bulb, V(-0.018, 0, 0), 0.003, 0.013, 0.013, 26)
    } else {
      for (let i = 0; i < 24; i++) {
        sweep(
          g,
          'Reflector rib',
          m.high,
          0.001,
          (t) => section(i / 24, 0.27 + 0.72 * t, 0.043 * (1 - (0.245 + 0.755 * t) ** 2) - 0.002),
          8,
        )
      }
      oval(g, 'Reflector cap', m.high, V(0.015, 0, 0), 0.014, 0.017, 0.017, 24)
      oval(g, 'Full beam', m.full, V(0.002, 0, 0), 0.006, 0.012, 0.012, 18)
    }
    const glow = new T.Sprite(projector ? m.halo : m.highGlow)
    glow.position.set(-0.051, 0, 0)
    glow.scale.setScalar(projector ? 0.412 : 0.502)
    g.add(glow)
  }
}
function frontRegistration(body: T.Group, f: Finish) {
  const bracket = add(
    body,
    'Number plate bracket',
    new T.BoxGeometry(0.023, 0.172, 0.339),
    f.dark,
    -2.227,
    0.358,
  )
  add(
    bracket,
    'Front registration',
    new T.PlaneGeometry(0.33, 0.165).rotateY(-PI / 2),
    plateMaterial(),
    -0.013,
  )
  for (const s of [-1, 1]) {
    const z = s * 0.11
    add(
      bracket,
      'Plate screw',
      new T.CylinderGeometry(0.005, 0.005, 0.004, 14).rotateZ(PI / 2),
      f.chrome,
      -0.015,
      0.064,
      z,
    )
    add(bracket, 'Bracket support', new T.BoxGeometry(0.043, 0.037, 0.03), f.seal, 0.012, 0.065, z)
  }
}
export function createBumper(body: T.Group, f: Finish) {
  const mesh = meshTexture(false),
    core = meshTexture(true),
    m = optics()
  for (const s of [-1, 1]) {
    lowerCover(body, f, s)
    lowerVents(body, f, s, mesh, core)
    grille(body, f, s, mesh)
    headlamp(body, f, s, m)
  }
  frontRegistration(body, f)
  emblem(body)
  return (low: boolean, high = false, fog = false) => {
    m.bulb.emissiveIntensity = low ? 3.15 : 0.019
    m.lens.emissiveIntensity = low ? 1.59 : 0
    m.halo.opacity = low ? 0.723 : 0
    m.full.emissiveIntensity = high ? 3.81 : 0
    m.prism.emissiveIntensity = high ? 1.93 : 0
    m.highGlow.opacity = high ? 0.883 : 0
    m.signal.emissiveIntensity = fog ? 0.34 : 0.025
    m.position.emissiveIntensity = low || high || fog ? 2.81 : 0
    m.reflector.emissive.setHex(low || high || fog ? 0xffdda9 : 0x20232a)
  }
}
