import type { Style } from './car'
import { skin } from './body'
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

// The leading edge sweeps over the projector before joining the fender.
const BONNET = [
  [-0.201, -2.129, 0.584],
  [0, -2.158, 0.586],
  [0.156, -2.151, 0.585],
  [0.243, -2.141, 0.586],
  [0.325, -2.127, 0.591],
  [0.47, -2.097, 0.608],
  [0.556, -2.073, 0.621],
  [0.635, -2.042, 0.636],
  [0.696, -2.009, 0.657],
  [0.72, -1.992, 0.664],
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
  y /= 0.935
  let i = 1
  while (i < EDGE.length - 1 && y > EDGE[i][0]) i++
  const [a, w] = EDGE[i - 1],
    [b, v] = EDGE[i]
  return mix(w, v, clamp((y - a) / (b - a)))
}

// Cross sections of the front fascia. Arc coordinate runs from the centre to the wheel.
const STANDARD = [
  [0.101, -2.144],
  [0.115, -2.158],
  [0.129, -2.185],
  [0.147, -2.193],
  [0.173, -2.172],
  [0.221, -2.165],
  [0.296, -2.175],
  [0.367, -2.2],
  [0.397, -2.2078],
  [0.403, -2.208],
  [0.409, -2.208],
]
const SPORT = [
  [0.093, -2.224],
  [0.105, -2.226],
  [0.115, -2.22],
  [0.141, -2.215],
  [0.16, -2.206],
  [0.191, -2.179],
  [0.211, -2.181],
  [0.266, -2.192],
  [0.321, -2.194],
  [0.37, -2.199],
  [0.397, -2.2078],
  [0.403, -2.208],
  [0.409, -2.208],
]
const PLAN = [
  [-0.23, 0.977, -0.27],
  [0, 1, 0],
  [0.23, 0.977, 0.27],
  [0.4, 0.9, 0.469],
  [0.58, 0.832, 0.676],
  [0.716, 0.746, 0.832],
  [0.774, 0.713, 0.9],
  [0.822, 0.608, 0.949],
  [0.861, 0.49, 0.976],
  [0.9, 0.363, 0.991],
  [0.989, 0.041, 0.999],
  [1, 0, 1],
]
function shell(s: number, t: number, y: number, sport: boolean) {
  const stations = sport ? SPORT : STANDARD
  const relief = sport
    ? smooth(0.39, 0.491, t) * smooth(0.82, 0.712, t) * smooth(0.406, 0.239, y) * 0.046
    : 0.019 * smooth(0.401, 0.179, y) * smooth(0.35, 0.622, t)
  const x = -1.86 + (spline(stations, y) + 1.86 + relief) * spline(PLAN, t)
  return V(x, y, s * width(y) * spline(PLAN, t, 2))
}
function meshTexture(core: boolean) {
  const mesh = mat(0xffffff, 0.32, 0.41)
  mesh.name = core ? 'Radiator' : 'DSM • expanded mesh'
  mesh.map = tex(256, 128, (c) => {
    c.fillStyle = core ? '#212731' : '#040508'
    c.fillRect(0, 0, 256, 128)
    if (core)
      for (let y = 2; y < 128; y += 9) {
        c.fillStyle = '#30343a'
        c.fillRect(0, y, 256, 2)
        c.fillStyle = '#202732'
        c.fillRect(0, y + 2, 256, 3)
      }
    c.lineWidth = 2.4
    for (let y = -1; y <= 8; y++)
      for (let x = -1; x <= 8; x++) {
        const a = x * 32 + (y % 2 ? 16 : 0),
          b = y * 16
        c.strokeStyle = '#4c555f'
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
  mesh.map.repeat.set(core ? 3.45 : 1.6, core ? 2.8 : 1.62)
  return mesh
}

type Opening = { bottom: number; top: number; left: number; right: number; radius: number }

const stockVents = [
  { bottom: 0.193, top: 0.355, left: 0, right: 0.456, radius: 0.083 },
  { bottom: 0.212, top: 0.356, left: 0.492, right: 0.735, radius: 0.067 },
]
const blitzVents = [
  { bottom: 0.177, top: 0.377, left: 0, right: 0.478, radius: 0.032 },
  { bottom: 0.161, top: 0.377, left: 0.54, right: 0.806, radius: 0.028 },
]
function limit(o: Opening, y: number, k: number, sport: boolean) {
  const t = clamp((y - o.bottom) / (o.top - o.bottom))
  const r = o.radius
  const d = Math.max(0, r - Math.min(y - o.bottom, o.top - y))
  const roll = r - Math.sqrt(Math.max(0, r * r - d * d))
  if (!sport) {
    if (!o.left) return k ? o.right - 1.87 * roll - 0.046 * t : 0
    return k ? o.right - roll - 0.025 * t : o.left + roll + 0.04 * (1 - t)
  }
  if (!o.left) return k ? o.right - roll - 0.114 * (1 - t) ** 2 - 0.006 * t : 0
  return k
    ? o.right - roll - 0.089 * (1 - t) ** 1.5
    : o.left + roll - 0.092 * (1 - t) + 0.013 * Math.sin(t * PI)
}
function lowerCover(cover: T.Group, f: Finish, s: number, sport: boolean) {
  const openings = sport ? blitzVents : stockVents
  const profile = sport ? SPORT : STANDARD
  const low = profile[0][0]
  const cuts = [
    ...new Set([...profile.map(([y]) => y), ...openings.flatMap((o) => [o.bottom, o.top])]),
  ].sort((a, b) => a - b)
  for (let i = 1; i < cuts.length; i++) {
    const lo = cuts[i - 1],
      hi = cuts[i]
    const slots = openings.filter((o) => o.bottom <= lo && o.top >= hi)
    for (let j = 0; j <= slots.length; j++) {
      const span = (y: number, k: number) =>
        k
          ? j === slots.length
            ? 1
            : limit(slots[j], y, 0, sport)
          : j === 0
            ? 0
            : limit(slots[j - 1], y, 1, sport)
      const mid = (lo + hi) * 0.5
      if (span(mid, 1) <= span(mid, 0)) continue
      const n = Math.ceil((span(mid, 1) - span(mid, 0)) * 105) + 2
      const ny = Math.max(5, Math.ceil((hi - lo) * 163))
      patch(
        cover,
        'Bumper skin',
        hi <= 0.115 ? f.dark : f.paint,
        n,
        ny,
        (u, v) => {
          const y = mix(lo, hi, v)
          const a = mix(span(y, 0), span(y, 1), u)
          const p = shell(s, a, y, sport)
          if (y < 0.115) p.y += (0.115 - y) * smooth(0.72, 1, a) * 0.27
          return p
        },
        s < 0,
      )
    }
  }
  patch(cover, 'Front diffuser', f.seal, 80, 2, (u, v) =>
    shell(s, u, low, sport).lerp(V(-1.86, low, s * 0.86 * u), v),
  )
  if (sport) {
    sweep(cover, 'Splitter bead', f.seal, 0.0042, (t) => shell(s, t, 0.115, sport), 80)
    patch(cover, 'Air dam step', f.dark, 80, 8, (u, v) => {
      const p = shell(s, u, 0.106, sport)
      p.x -= 0.021 * Math.cos((PI * u) / 2) * Math.sin(PI * v)
      p.y += 0.011 * Math.cos(PI * v)
      return p
    })
  }
  const skirt = (u: number, v: number) => {
    const x = mix(-1.86, -1.614, u)
    const y = mix(sport ? 0.1 : 0.11, 0.116 + 0.004 * u, v)
    return V(x, y, s * (skin(x, y) + 0.002))
  }
  patch(cover, 'Side splitter', f.dark, 32, 4, skirt, s < 0)
  patch(cover, 'Splitter base', f.seal, 32, 3, (u, v) => skirt(u, 0).add(V(0, 0, -0.09 * v * s)))
  patch(cover, 'Splitter cap', f.dark, 26, 3, (u, v) => skirt(u, 1).add(V(0, 0, -0.011 * s * v)))
}
function auxiliary(
  body: T.Group,
  f: Finish,
  s: number,
  sport: boolean,
  m: ReturnType<typeof optics>,
) {
  const lamp = new T.Group()
  body.add(lamp)
  const r = sport ? 0.082 : 0.048
  lamp.name = sport ? 'Blitz spot lamp' : 'Factory fog lamp'
  lamp.position.set(sport ? -2.175 : -2.105, sport ? 0.285 : 0.287, s * (sport ? 0.294 : 0.601))
  lamp.rotation.y = s * (sport ? 0.056 : 0.154)
  const ring = (name: string, rad: number, tube: number, material: T.Material, x: number) => {
    add(lamp, name, new T.TorusGeometry(rad, tube, 10, 58).rotateY(PI / 2), material, x)
  }
  add(
    lamp,
    'Auxiliary lamp housing',
    new T.CylinderGeometry(r + 0.004, r, 0.085, 56).rotateZ(PI / 2),
    f.seal,
    0.036,
  )
  add(lamp, 'Lamp stay', new T.BoxGeometry(0.045, 0.052, 0.051), f.dark, 0.055, -r * 0.991)
  add(
    lamp,
    'Lens adjuster',
    new T.CylinderGeometry(0.021, 0.021, 0.069, 16).rotateZ(PI / 2),
    f.seal,
    0.102,
  )
  ring('Fog bezel', r, 0.008, sport ? f.chrome : f.dark, -0.005)
  ring('Seal', r * 0.929, 0.0031, f.seal, -0.01)
  const cone = (a: number, k: number) => {
    const t = a * PI * 2
    return V(-0.015 + 0.009 * k * k, r * k * Math.cos(t), r * k * Math.sin(t))
  }
  const glass = patch(lamp, 'Fog glass', sport ? m.big : m.small, 72, 11, (u, v) =>
    cone(u, 0.953 * v),
  )
  const pos = glass.geometry.getAttribute('position'),
    uv = glass.geometry.getAttribute('uv')
  for (let j = 0; j < uv.count; j++)
    uv.setXY(j, 0.5 + pos.getZ(j) / (r * 2), 0.5 + pos.getY(j) / (r * 2))
  for (const k of [0.59, 0.823])
    sweep(lamp, 'Lens ring', m.high, 0.00087, (t) => cone(t, k).add(V(-0.001, 0, 0)), 72)
  const glow = new T.Sprite(m.fogGlow)
  glow.position.x = -0.019
  glow.scale.setScalar(sport ? 0.568 : 0.372)
  lamp.add(glow)
}
function lowerVents(
  body: T.Group,
  f: Finish,
  s: number,
  mesh: T.Material,
  core: T.Material,
  sport: boolean,
  m: ReturnType<typeof optics>,
) {
  for (const o of sport ? blitzVents : stockVents) {
    const point = (u: number, v: number, d = 0) => {
      const y = mix(o.bottom, o.top, v)
      const p = shell(s, mix(limit(o, y, 0, sport), limit(o, y, 1, sport), u), y, sport)
      if (!o.left) return p.lerp(V(-2.055, y, s * o.right * 0.958 * u), d)
      p.x += d * 0.082
      p.z += d * (1 - 2 * u) * 0.007 * s
      p.y += d * (1 - 2 * v) * 0.004
      return p
    }
    for (const k of [0, 1]) {
      const row = (u: number, d: number) => point(u, k, d),
        col = (v: number, d: number) => point(k, v, d)
      const draw = [row]
      if (k || o.left) draw.push(col)
      for (const line of draw) {
        patch(body, 'Intake wall', f.paint, 43, 8, (u, v) => line(u, 0.359 * v))
        patch(body, 'Intake throat', f.seal, 43, 8, (u, v) => line(u, 0.359 + 0.641 * v))
        sweep(body, 'Duct roll', f.paint, sport ? 0.0045 : 0.006, (t) => line(t, 0), 55)
      }
    }
    patch(body, 'Intake mesh', o.left ? mesh : core, 37, 19, (u, v) => point(u, v, 1), s < 0)
    if (!o.left) {
      for (let j = 0; j < 19; j++) {
        const p = point(0.5, (j + 0.5) / 19, 0.979)
        add(
          body,
          'Heat exchanger fin',
          new T.BoxGeometry(0.003, 0.003, o.right * 0.958),
          sport ? m.fins : f.dark,
          p.x,
          p.y,
          p.z,
        )
      }
      if (!sport)
        for (const j of [0.235, 0.478, 0.706]) {
          sweep(body, 'Radiator slat', f.dark, 0.006, (t) => point(t, j, 0.221))
        }
    } else if (sport) {
      for (const j of [0.241, 0.493]) {
        patch(body, 'Blitz vane', f.paint, 35, 9, (u, v) => {
          const p = point(u, j + 0.051 * u + 0.042 * v, 0.246 + 0.197 * v)
          p.x -= 0.012 * Math.sin(PI * v) * Math.sin(PI * u)
          return p
        })
        sweep(body, 'Blitz edge', f.paint, 0.003, (t) => point(t, j + 0.051 * t, 0.246))
      }
    } else {
      for (const j of [0.24, 0.704])
        sweep(body, 'Fog grille', f.dark, 0.004, (t) => point(t, j, 0.433))
    }
  }
  auxiliary(body, f, s, sport, m)
}
function upper(s: number, u: number, v: number) {
  const base = shell(s, u, 0.409, false)
  const lip =
    u < 0.72
      ? brow(s * u)
      : brow(s * 0.72).lerp(V(-1.86, 0.765 * 0.935, s * 0.72), (u - 0.72) / 0.28)
  const lift = smooth(0.351, 0.971, u) * smooth(1, 0.935, u)
  const w = v + 0.164 * lift * Math.sin(PI * v)
  const p = base.clone().lerp(lip, w)
  const roll = w * (1 - w) ** 5
  p.x -= (lip.x - base.x) * roll
  p.z -= (lip.z - base.z) * roll * smooth(0.837, 0.66, u)
  p.x -= 0.004 * Math.sin(PI * w) ** 2 * smooth(1, 0.698, u)
  if (u > 0.72) {
    const r = (width(mix(0.409, 0.765 * 0.935, w)) - 0.72) / (width(0.409) - 0.72)
    p.z += s * (r - (1 - w)) * (width(0.409) * spline(PLAN, u, 2) - 0.72) * smooth(0.72, 0.839, u)
  }
  return p
}
const LIGHT_BASE = 0.285,
  LIGHT_TOP = 0.983
const arc = (v: number) => clamp((v - LIGHT_BASE) / (LIGHT_TOP - LIGHT_BASE))
const lightStart = (v: number) => {
  const t = arc(v)
  return 0.245 + 0.054 * (1 - t) ** 2 + 0.063 * (1 - t) ** 15 + 0.025 * t ** 10
}
const lightEnd = (v: number) => {
  const t = arc(v)
  return 0.857 - 0.313 * (1 - t) ** 2 - 0.047 * (1 - t) ** 11 - 0.023 * t ** 6 - 0.114 * t ** 25
}
function topFascia(body: T.Group, f: Finish, s: number) {
  for (const [low, high] of [
    [0, LIGHT_BASE],
    [LIGHT_TOP, 1],
  ])
    patch(body, 'Front valance', f.paint, 142, 22, (u, t) => upper(s, u, mix(low, high, t)), s < 0)
  for (const k of [0, 1]) {
    patch(
      body,
      'Front valance',
      f.paint,
      55,
      72,
      (u, t) => {
        const v = mix(LIGHT_BASE, LIGHT_TOP, t)
        return upper(s, k ? mix(lightEnd(v), 1, u) : lightStart(v) * u, v)
      },
      s < 0,
    )
  }
  const bridge = (u: number, v: number) =>
    upper(s, u * 0.56, 0.985)
      .lerp(V(-1.995, 0.662, s * u * 0.56), v)
      .add(V(0, -0.021 - 0.009 * Math.sin(PI * v), 0))
  patch(body, 'Cooling panel', f.dark, 56, 18, bridge, s < 0)
  sweep(body, 'Bonnet seal', f.seal, 0.0054, (u) => bridge(u, 0.11))
  for (const u of [0.11, 0.44, 0.88]) {
    const p = bridge(u, 0.605)
    oval(body, 'Fastener', f.seal, p, 0.009, 0.004, 0.009, 16)
    oval(body, 'Clip', f.chrome, p.add(V(0, 0.004, 0)), 0.004, 0.0018, 0.004, 12)
  }
}
function emblem(body: T.Group, f: Finish) {
  const red = mat(0xad0014, 0.368, 0.192)
  red.name = 'Mitsubishi • three diamonds'
  red.emissive.setHex(0x4e0104)
  const silver = mat(0xe8e8f1, 0.35, 0.186)
  silver.name = 'Three diamonds • bright edge'
  const flat = (name: string, material: T.Material, scale: number, d: number) => {
    for (const angle of [0, (PI * 2) / 3, (-PI * 2) / 3]) {
      const tx = (u: number, v: number, k: number) => {
        const y = 0.0228 * (u + v - 1) * scale + 0.0258
        const z = 0.01315 * (u - v) * scale
        const a = z * Math.cos(angle) + y * Math.sin(angle)
        const b = y * Math.cos(angle) - z * Math.sin(angle)
        return upper(a < 0 ? -1 : 1, Math.abs(a), 0.59 + b / 0.173).add(V(-d * k, 0, 0))
      }
      patch(body, name, material, 9, 9, (u, v) => tx(u, v, 1))
      if (name === 'Diamond support')
        for (const j of [0, 1]) {
          patch(body, name, material, 8, 2, (u, v) => tx(u, j, v))
          patch(body, name, material, 8, 2, (u, v) => tx(j, u, v))
        }
    }
  }
  flat('Diamond support', f.seal, 1.244, 0.003)
  flat('Chrome surround', silver, 1.15, 0.0041)
  flat('Diamond face', red, 1, 0.0053)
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
    color: 0x586579,
    metalness: 0.31,
    roughness: 0.105,
    clearcoat: 0.69,
    clearcoatRoughness: 0.09,
    transparent: true,
    opacity: 0.246,
    side: T.DoubleSide,
    depthWrite: false,
  })
  cover.forceSinglePass = true
  cover.name = 'Headlamp cover'
  const high = mat(0xe2eaf6, 0.64, 0.218)
  high.name = 'High beam reflector'
  high.emissive.setHex(0x252b36)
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
  const signal = fluted('Eclipse • turn signal')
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
  const big = fluted('Blitz • auxiliary lamps')
  const small = fluted('Eclipse • fog lights')
  for (const light of [big, small]) light.emissive.setHex(0xfffcdf)
  const fogGlow = halo.clone()
  fogGlow.color.setHex(0xfff4d3)
  const fins = mat(0x98a3b3, 0.648, 0.38)
  fins.name = 'Intercooler • brushed aluminium'
  return {
    big,
    small,
    fogGlow,
    fins,
    cover,
    high,
    bulb,
    lens,
    halo,
    signal,
    reflector,
    prism,
    full,
    highGlow,
    position,
  }
}

function headlamp(body: T.Group, f: Finish, s: number, m: ReturnType<typeof optics>) {
  const split = (v: number) => 0.617 + 0.065 * arc(v) - 0.141 * (1 - arc(v)) ** 4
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
    const depth = turn ? 0.038 : 0.117
    patch(body, 'Light cavity', f.dark, 42, 21, (u, v) => surface(u, v, depth), s < 0)
    for (const k of [0, 1]) {
      const h = (t: number, d: number) => surface(t, k, d)
      const w = (t: number, d: number) => surface(k, t, d)
      for (const edge of [h, w]) {
        patch(body, 'Headlight shroud', f.dark, 40, 3, (u, v) => edge(u, v * depth))
        const cut = edge === w && k === (turn ? 0 : 1)
        sweep(
          body,
          'Headlamp seal',
          cut ? m.high : f.seal,
          cut ? 0.002 : 0.004,
          (t) => edge(t, 0),
          40,
        )
        sweep(body, 'Chrome finisher', m.high, 0.002, (t) => edge(t, 0.009), 40)
      }
    }
    patch(body, turn ? 'Corner lens' : 'Main lens', m.cover, 44, 32, (u, v) => surface(u, v), s < 0)
    if (turn) {
      patch(body, 'Corner reflector', m.reflector, 24, 20, (u, v) => surface(u, v, 0.009), s < 0)
      const blink = (u: number, v: number) => surface(0.276 + u * 0.63, 0.131 + 0.753 * v, 0.0034)
      patch(body, 'Amber turn lens', m.signal, 31, 22, blink, s < 0)
      for (const t of [0.116, 0.248, 0.391, 0.528, 0.657, 0.796, 0.918])
        sweep(body, 'Indicator prism', m.high, 0.0013, (u) => blink(u, t), 32)
      oval(body, 'Marker lamp', m.position, surface(0.16, 0.482, 0.005), 0.006, 0.013, 0.009, 18)
      return
    }
    patch(
      body,
      'Beam optics',
      m.prism,
      30,
      19,
      (u, v) => surface(0.041 + 0.457 * u, 0.135 + 0.744 * v, 0.012),
      s < 0,
    )
    patch(
      body,
      'Lamp reflector',
      m.high,
      26,
      18,
      (u, v) => surface(0.897 + 0.092 * u, 0.093 + 0.822 * v, 0.037),
      s < 0,
    )
    // Fine mould lines and horizontal flutes on the lower half of the lens.
    for (const t of [0.12, 0.156, 0.191, 0.22, 0.86])
      sweep(body, 'Cover rib', m.high, 0.00065, (u) => surface(u, t, 0.006), 37)
    for (const u of [0.539, 0.968])
      sweep(body, 'Light separator', f.chrome, 0.0018, (t) => surface(u, t, 0.032), 23)
  }
  unit(true)
  unit(false)
  // Round outboard dipped projector and inboard high beam with a prismatic lens.
  for (const projector of [true, false]) {
    const g = new T.Group()
    g.name = projector ? 'Ellipsoid projector' : 'Halogen reflector'
    const a = projector ? 0.542 : 0.376
    g.position.copy(sheet(a, projector ? 0.606 : 0.628, 0.044))
    g.rotation.set(0, s * (projector ? 0.376 : 0.238), -0.456, 'YXZ')
    body.add(g)
    const section = (t: number, r: number, x: number) => {
      const p = (n: number) => Math.sign(n) * Math.abs(n) ** (projector ? 1 : 0.563)
      return V(
        x,
        r * 0.046 * p(Math.cos(t * 2 * PI)),
        r * (projector ? 0.061 : 0.067) * p(Math.sin(t * 2 * PI)),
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

function sponsor(body: T.Group) {
  const type = mat(0xffffff, 0.06, 0.52)
  type.name = 'Robocar Motorsports'
  type.alphaTest = 0.3
  type.map = tex(1024, 136, (c) => {
    c.fillStyle = '#111114'
    c.font = 'italic 1000 99px Arial'
    c.textAlign = 'center'
    c.save()
    c.translate(512, 0)
    c.scale(1.75, 1)
    c.fillText('ROBOCAR', 0, 79)
    c.restore()
    c.font = 'italic bold 33px Arial'
    c.fillText('M  O  T  O  R  S  P  O  R  T  S', 512, 126)
  })
  patch(body, 'Nose decal', type, 86, 12, (u, v) => {
    const a = u * 2 - 1
    return upper(a > 0 ? 1 : -1, Math.abs(a) * 0.216, 0.021 + 0.278 * v).add(V(-0.003, 0, 0))
  })
}

export function createBumper(body: T.Group, f: Finish) {
  const mesh = meshTexture(false),
    core = meshTexture(true),
    m = optics()
  const stock = new T.Group(),
    sport = new T.Group(),
    sponsors = new T.Group()
  stock.name = 'Factory front bumper'
  sport.name = 'Blitz front bumper'
  sponsors.name = 'Front bumper decals'
  for (const g of [stock, sport, sponsors]) {
    g.userData.dynamic = true
    body.add(g)
  }
  for (const s of [-1, 1]) {
    for (const g of [stock, sport]) {
      lowerCover(g, f, s, g === sport)
      lowerVents(g, f, s, mesh, core, g === sport, m)
    }
    topFascia(body, f, s)
    headlamp(body, f, s, m)
  }
  sponsor(sponsors)
  emblem(body, f)
  const setStyle = (style: Style) => {
    stock.visible = style === 'plain'
    sport.visible = !stock.visible
    sponsors.visible = style === 'brian'
    m.cover.color.setHex(sponsors.visible ? 0x222532 : 0x586579)
    m.cover.opacity = sponsors.visible ? 0.386 : 0.233
    m.signal.color.setHex(sponsors.visible ? 0xdee1ed : 0xff9838)
  }
  const lights = (low: boolean, high = false, fog = false) => {
    m.bulb.emissiveIntensity = low ? 3.15 : 0.019
    m.lens.emissiveIntensity = low ? 1.59 : 0
    m.halo.opacity = low ? 0.723 : 0
    m.full.emissiveIntensity = high ? 3.81 : 0
    m.prism.emissiveIntensity = high ? 1.93 : 0
    m.highGlow.opacity = high ? 0.883 : 0
    m.signal.emissiveIntensity = fog ? 0.34 : 0.025
    m.position.emissiveIntensity = low || high || fog ? 2.81 : 0
    m.reflector.emissive.setHex(low || high || fog ? 0xffdda9 : 0x20232a)
    m.fogGlow.opacity = fog || high ? 0.755 : low ? 0.52 : 0
    m.big.emissiveIntensity = m.small.emissiveIntensity = fog || high ? 3.87 : low ? 1.95 : 0.051
  }
  setStyle('plain')
  lights(false)
  return { lights, setStyle }
}
