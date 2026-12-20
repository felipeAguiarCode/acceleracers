import { skin } from './body'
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

// BCNR33 bonnet front seam. The outer corner turns back into the leading wing.
const BONNET = [
  [-0.24, -2.184, 0.697],
  [0, -2.196, 0.701],
  [0.24, -2.184, 0.697],
  [0.334, -2.171, 0.696],
  [0.478, -2.147, 0.695],
  [0.615, -2.109, 0.705],
  [0.679, -2.069, 0.719],
  [0.72, -2.028, 0.733],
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
  [0.123, -2.299],
  [0.132, -2.319],
  [0.142, -2.325],
  [0.158, -2.322],
  [0.19, -2.302],
  [0.211, -2.281],
  [0.215, -2.276],
  [0.222, -2.28],
  [0.247, -2.272],
  [0.327, -2.267],
  [0.379, -2.276],
  [0.413, -2.285],
  [0.454, -2.289],
  [0.482, -2.286],
  [0.496, -2.279],
  [0.506, -2.264],
  [0.526, -2.218],
]
const PLAN = [
  [-0.23, 0.977, -0.27],
  [0, 1, 0],
  [0.23, 0.977, 0.27],
  [0.4, 0.943, 0.469],
  [0.58, 0.884, 0.676],
  [0.716, 0.789, 0.832],
  [0.774, 0.713, 0.9],
  [0.822, 0.608, 0.949],
  [0.861, 0.49, 0.976],
  [0.9, 0.363, 0.991],
  [0.989, 0.041, 0.999],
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

const INTERCOOLER = { bottom: 0.213, top: 0.396, left: 0, right: 0.426, radius: 0.026 }
const BRAKE = { bottom: 0.226, top: 0.393, left: 0.495, right: 0.775, radius: 0.021 }
const NISMO = { bottom: 0.412, top: 0.492, left: 0.214, right: 0.41, radius: 0.013 }
const DUCTS = [BRAKE, INTERCOOLER, NISMO]
function limit(o: Opening, y: number, k: number) {
  const t = clamp((y - o.bottom) / (o.top - o.bottom))
  const r = o.radius,
    d = Math.max(0, r - Math.min(y - o.bottom, o.top - y))
  const round = r - Math.sqrt(Math.max(0, r * r - d * d))
  if (o === INTERCOOLER) return k ? o.right - round - 0.021 * (1 - t) : 0
  if (o === BRAKE) return k ? o.right - round - 0.01 * (1 - t) : o.left + round + 0.038 * (1 - t)
  return k ? o.right - round : o.left + round
}
function lowerCover(body: T.Group, f: Finish, s: number) {
  const cuts = [...NOSE.map(([y]) => y), ...DUCTS.flatMap((o) => [o.bottom, o.top])].sort(
    (a, b) => a - b,
  )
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
        hi <= 0.215 ? f.dark : f.paint,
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

  sweep(body, 'Splitter seam', f.seal, 0.0025, (t) => shell(s, t, 0.215), 80)
  sweep(
    body,
    'Bumper part line',
    f.seal,
    0.0016,
    (t) => shell(s, t, 0.512 + 0.008 * smooth(0.63, 0.94, t)),
    80,
  )
  const skirt = (u: number, v: number) => {
    const x = mix(-1.86, -1.715, u)
    const y = mix(0.122, 0.215 + 0.007 * u, v)
    const bulk = 0.002 + 0.005 * smooth(0.02, 0.25, u)
    return V(x, y, s * (skin(x, y) + bulk))
  }
  patch(body, 'Side splitter', f.dark, 32, 32, skirt, s < 0)
  patch(body, 'Splitter base', f.seal, 32, 3, (u, v) => skirt(u, 0).add(V(0, 0, -0.09 * v * s)))
  patch(body, 'Splitter cap', f.dark, 26, 3, (u, v) => skirt(u, 1).add(V(0, 0, -0.011 * s * v)))
  patch(body, 'Splitter end', f.dark, 26, 3, (u, v) => skirt(1, u).add(V(0, 0, -0.036 * s * v)))
  sweep(body, 'Splitter edge', f.seal, 0.0027, (t) => skirt(t, 1), 28)
  sweep(body, 'Wing return', f.dark, 0.002, (t) => shell(s, 1, mix(0.218, 0.526, t)), 40)
}
function lowerVents(
  body: T.Group,
  f: Finish,
  s: number,
  mesh: T.Material,
  core: T.Material,
  m: ReturnType<typeof optics>,
) {
  for (const o of DUCTS) {
    const point = (u: number, v: number, d = 0) => {
      const y = mix(o.bottom, o.top, v)
      const p = shell(s, mix(limit(o, y, 0), limit(o, y, 1), u), y)
      if (o === INTERCOOLER) return p.lerp(V(-2.143, mix(0.219, 0.39, v), s * 0.391 * u), d)
      p.x += d * (o === NISMO ? 0.085 : 0.071)
      p.z += d * (1 - 2 * u) * 0.007 * s
      p.y += d * (1 - 2 * v) * 0.004
      return p
    }
    const edge = f.paint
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
      // The turn signal runs through the middle of the outer cooling intake.
      const at = (u: number, v: number, d = 0) => point(u, 0.33 + 0.34 * v, d)
      const lens = (u: number, v: number) =>
        at(0.027 + 0.946 * u, 0.089 + 0.822 * v, 0.102 - 0.046 * Math.sin(PI * v))
      patch(body, 'Flasher mounting', f.seal, 42, 9, (u, v) => at(u, v, 0.17))
      for (const k of [0, 1]) {
        patch(body, 'Air guide', f.dark, 42, 8, (u, v) => at(u, k, v))
        sweep(body, 'Black signal frame', f.dark, 0.0046, (u) => at(u, k, 0.055))
        sweep(body, 'Refracting edge', m.high, 0.0015, (u) => lens(u, k))
      }
      patch(body, 'Turn signal', m.signal, 42, 14, lens, s < 0)
      for (const u of [0.05, 0.94]) {
        const p = lens(u, 0.5)
        oval(body, 'Socket screw', f.dark, p.add(V(-0.001, 0, 0)), 0.002, 0.0035, 0.0035, 10)
      }
    }
    if (o === INTERCOOLER) {
      for (let j = 0; j < 15; j++) {
        const p = point(0.5, (j + 0.5) / 15, 0.96)
        add(
          body,
          'Heat exchanger fin',
          new T.BoxGeometry(0.003, 0.003, 0.389),
          f.dark,
          p.x,
          p.y,
          p.z,
        )
      }
    }
  }
}

// Shape the sweep of the lamp housing independently of the bonnet cut line.
// All panels meeting at the fender share the same transverse section.
function upper(s: number, u: number, v: number) {
  const base = shell(s, u, 0.526)
  const lip =
    u <= 0.72 ? brow(u * s) : brow(0.72 * s).lerp(V(-1.86, 0.765, 0.72 * s), (u - 0.72) / 0.28)
  const lift = smooth(0.525, 0.933, u) * smooth(1, 0.92, u)
  const w = v + 0.347 * lift * smooth(0, 0.177, v) * Math.pow(1 - v, 1.24)
  const p = base.clone().lerp(lip, w)
  p.x -= (0.012 + 0.006 * lift) * Math.sin(PI * w) * smooth(1, 0.73, u)
  if (u > 0.72) {
    const r = (width(mix(0.526, 0.765, w)) - 0.72) / 0.118
    p.z += s * (r - (1 - w)) * (Math.abs(base.z) - 0.72) * smooth(0.72, 0.806, u)
  }
  return p
}

const LIGHT_BASE = 0.127,
  LIGHT_TOP = 0.938
const arc = (v: number) => clamp((v - LIGHT_BASE) / (LIGHT_TOP - LIGHT_BASE))
const lightStart = (v: number) => 0.25 + 0.085 * arc(v) + 0.015 * Math.exp(-arc(v) * 23)
const lightEnd = (v: number) =>
  0.93 - 0.097 * arc(v) ** 1.5 - 0.097 * arc(v) ** 8 - 0.043 * (1 - arc(v)) ** 9
const grilleEnd = (v: number) => lightStart(v) - 0.02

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
  // Deep diamond mesh with a thin return lip underneath the leading edge.
  sweep(body, 'Grille border', f.dark, 0.0045, (t) => slot(1, t, 0))
  sweep(body, 'Upper grille return', f.seal, 0.005, (t) => slot(t, 1, 0.32))
  // Moulded cooling plate over the gap between the radiator frame and the grille.
  const bridge = (u: number, v: number) => {
    const p = slot(u, 1, 1)
    p.lerp(V(-2.029, 0.646, s * 0.33 * u), v)
    p.y -= 0.009 * Math.sin(v * PI)
    return p
  }
  patch(body, 'Radiator air guide', f.dark, 35, 9, bridge, s < 0)
  sweep(body, 'Radiator weatherstrip', f.seal, 0.003, (u) => bridge(u, 0.93))
  for (const u of [0.21, 0.56, 0.88]) {
    const p = bridge(u, 0.65)
    sweep(body, 'Guide rib', f.seal, 0.002, (v) => bridge(u, 0.085 + 0.51 * v), 14)
    oval(body, 'Grille retainer', f.seal, p, 0.009, 0.0051, 0.009, 14)
    oval(body, 'Guide rivet', f.chrome, p.add(V(0, 0.004, 0)), 0.0042, 0.002, 0.0042, 12)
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
  add(body, 'Badge clamp', new T.BoxGeometry(0.081, 0.068, 0.056), backing, -2.18, 0.615)
  add(body, 'GT-R emblem', new T.PlaneGeometry(0.096, 0.09).rotateY(-PI / 2), mark, -2.221, 0.615)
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
    color: 0x76879e,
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
  const lens = mat(0x475775, 0.58, 0.135)
  lens.name = 'Projector lens'
  lens.emissive.setHex(0xb4d5ff)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xdaebff,
  })
  const signal = fluted('BCNR33 • bumper indicator')
  signal.color.setHex(0xff9838)
  signal.emissive.setHex(0xff8b30)
  const reflector = fluted('Position reflector')
  reflector.color.setHex(0xadb7c7)
  const prism = fluted('Main beam diffuser')
  prism.transparent = true
  prism.opacity = 0.255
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
  const split = (v: number) => 0.681 + 0.024 * v
  const sheet = (a: number, v: number, d: number) => {
    const p = upper(s, a, v)
    const side = smooth(0.68, 0.895, a)
    p.x += d * (1 - 0.81 * side)
    p.z -= s * d * side
    return p
  }
  // Separate the wraparound side lights from the twin beam headlamp.
  function unit(turn: boolean) {
    const surface = (u: number, v: number, d = 0) => {
      const t = mix(LIGHT_BASE, LIGHT_TOP, v)
      const a = turn ? mix(split(t), lightEnd(t), u) : mix(lightStart(t), split(t), u)
      return sheet(a, t, d - 0.004 * Math.sin(PI * v))
    }
    const depth = turn ? 0.028 : 0.096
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
    patch(body, turn ? 'Corner lens' : 'Main lens', m.cover, 44, 32, (u, v) => surface(u, v), s < 0)
    if (turn) {
      patch(body, 'Corner reflector', m.reflector, 24, 20, (u, v) => surface(u, v, 0.009), s < 0)
      for (const t of [0.11, 0.23, 0.39, 0.6, 0.81])
        sweep(body, 'Lens prism', m.high, 0.001, (u) => surface(u, t, 0.005), 30)
      oval(body, 'Marker lamp', m.position, surface(0.31, 0.486, 0.008), 0.004, 0.014, 0.009, 18)
      return
    }
    patch(
      body,
      'Beam optics',
      m.prism,
      30,
      19,
      (u, v) => surface(0.033 + 0.416 * u, 0.073 + 0.829 * v, 0.012),
      s < 0,
    )
    patch(
      body,
      'Lamp reflector',
      m.high,
      26,
      18,
      (u, v) => surface(0.887 + 0.092 * u, 0.093 + 0.822 * v, 0.037),
      s < 0,
    )
    // Fine mould lines and horizontal flutes on the lower half of the lens.
    for (const t of [0.12, 0.156, 0.191, 0.22, 0.86])
      sweep(body, 'Cover rib', m.high, 0.00065, (u) => surface(u, t, 0.006), 37)
    for (const u of [0.459, 0.877])
      sweep(body, 'Light separator', f.chrome, 0.0018, (t) => surface(u, t, 0.032), 23)
  }
  unit(true)
  unit(false)
  // Round outboard dipped projector and inboard high beam with a prismatic lens.
  for (const projector of [true, false]) {
    const g = new T.Group()
    g.name = projector ? 'Ellipsoid projector' : 'Halogen reflector'
    const a = projector ? 0.554 : 0.385
    g.position.copy(sheet(a, 0.546, 0.036))
    g.rotation.set(0, s * (projector ? 0.3 : 0.151), -0.301, 'YXZ')
    body.add(g)
    const section = (t: number, r: number, x: number) => {
      const p = (n: number) => Math.sign(n) * Math.abs(n) ** (projector ? 1 : 0.563)
      return V(
        x,
        r * 0.053 * p(Math.cos(t * 2 * PI)),
        r * (projector ? 0.064 : 0.069) * p(Math.sin(t * 2 * PI)),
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
        new T.TorusGeometry(0.04, 0.003, 8, 44).rotateY(PI / 2),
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
    -2.291,
    0.378,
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
    lowerVents(body, f, s, mesh, core, m)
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
