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

// The last turning point is shared by the hood, fender and headlamp surround.
const BONNET = [
  [-0.246, -2.046, 0.642],
  [0, -2.052, 0.644],
  [0.246, -2.046, 0.642],
  [0.31, -2.043, 0.641],
  [0.323, -2.041, 0.642],
  [0.337, -2.026, 0.65],
  [0.368, -1.935, 0.69],
  [0.397, -1.859, 0.714],
  [0.411, -1.837, 0.72],
  [0.458, -1.817, 0.726],
  [0.572, -1.79, 0.734],
  [0.712, -1.755, 0.74],
]
export function brow(z: number) {
  return V(spline(BONNET, Math.abs(z)), spline(BONNET, Math.abs(z), 2), z)
}
const EDGE = [
  [0.109, 0.828],
  [0.124, 0.852],
  [0.218, 0.87],
  [0.234, 0.865],
  [0.351, 0.872],
  [0.488, 0.871],
  [0.536, 0.866],
  [0.539, 0.861],
  [0.58, 0.864],
  [0.643, 0.849],
  [0.705, 0.806],
  [0.731, 0.765],
  [0.74, 0.712],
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
  [0.109, -2.19],
  [0.12, -2.212],
  [0.138, -2.217],
  [0.163, -2.213],
  [0.169, -2.211],
  [0.177, -2.214],
  [0.205, -2.215],
  [0.293, -2.218],
  [0.375, -2.228],
  [0.431, -2.243],
  [0.458, -2.245],
  [0.486, -2.239],
  [0.523, -2.219],
  [0.539, -2.2],
]
const PLAN = [
  [-0.26, 0.971, -0.302],
  [0, 1, 0],
  [0.26, 0.971, 0.302],
  [0.49, 0.898, 0.566],
  [0.67, 0.776, 0.763],
  [0.777, 0.616, 0.881],
  [0.86, 0.42, 0.958],
  [0.94, 0.19, 0.994],
  [1, 0, 1],
]
function shell(s: number, t: number, y: number) {
  const x = -1.755 + (spline(NOSE, y) + 1.755) * spline(PLAN, t)
  const lift = smooth(0.413, 0.536, y) * (0.038 * smooth(0.8, 0.32, t) + 0.003 * smooth(0.99, 0.9, t))
  const front = smooth(0.985, 0.76, t)
  return V(x, y - lift, s * (width(y) + 0.005 * front * smooth(0.536, 0.539, y)) * spline(PLAN, t, 2))
}
function fins() {
  const m = mat(0xffffff, 0.24, 0.49)
  m.name = 'Radiator fins'
  m.map = tex(256, 128, (c) => {
    c.fillStyle = '#040509'
    c.fillRect(0, 0, 256, 128)
    for (let j = 0; j < 256; j += 8) {
      c.fillStyle = '#252a32'
      c.fillRect(j, 0, 1.4, 128)
      c.fillStyle = '#0a0c10'
      c.fillRect(j + 2, 0, 2, 128)
    }
    c.fillStyle = '#17191f'
    for (let j = 4; j < 128; j += 11) c.fillRect(0, j, 256, 1.5)
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  m.map.repeat.set(1.8, 1)
  return m
}

type Opening = { bottom: number; top: number; left: number; right: number; radius: number }
const CORE = { bottom: 0.207, top: 0.373, left: 0, right: 0.463, radius: 0.036 }
const DUCT = { bottom: 0.222, top: 0.447, left: 0.519, right: 0.764, radius: 0.025 }
const DUCTS = [CORE, DUCT]
function limit(o: Opening, y: number, k: number) {
  const v = clamp((y - o.bottom) / (o.top - o.bottom))
  const r = o.radius,
    d = Math.max(0, r - Math.min(y - o.bottom, o.top - y))
  const round = r - Math.sqrt(Math.max(0, r * r - d * d))
  if (o === CORE) return k ? o.right - round - 0.018 * (1 - v) : 0
  return k ? o.right - 0.067 * (1 - v) ** 2.6 - round : o.left - 0.018 * (1 - v) + round
}
function lowerCover(body: T.Group, f: Finish, s: number) {
  const cuts = [
    0.109,
    0.124,
    0.168,
    0.179,
    0.351,
    0.44,
    0.488,
    0.536,
    0.539,
    ...DUCTS.flatMap((o) => [o.bottom, o.top]),
  ].sort((a, b) => a - b)
  for (let i = 1; i < cuts.length; i++) {
    const lo = cuts[i - 1],
      hi = cuts[i]
    const slots = DUCTS.filter((o) => o.bottom <= lo && o.top >= hi).sort((a, b) => a.left - b.left)
    for (let j = 0; j <= slots.length; j++) {
      const span = (y: number, k: number) =>
        k ? (j === slots.length ? 1 : limit(slots[j], y, 0)) : j === 0 ? 0 : limit(slots[j - 1], y, 1)
      const mid = (lo + hi) * 0.5
      if (span(mid, 1) <= span(mid, 0)) continue
      const n = Math.ceil((span(mid, 1) - span(mid, 0)) * 88)
      const ny = Math.max(3, Math.ceil((hi - lo) * 220))
      patch(
        body,
        'Bumper skin',
        hi <= 0.168 ? f.dark : f.paint,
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

  patch(body, 'Chin pan', f.seal, 88, 2, (u, v) =>
    shell(s, u, 0.109).lerp(V(-2.009 + 0.254 * smooth(0.36, 0.9, u), 0.109, s * 0.828 * u), v),
  )
  sweep(body, 'Chin spoiler seam', f.seal, 0.002, (u) => shell(s, u, 0.168), 88)
}
function vents(body: T.Group, f: Finish, s: number, screen: T.Material, amber: T.Material) {
  for (const o of DUCTS) {
    const core = o === CORE
    const p = (u: number, v: number, d: number) => {
      const y = mix(o.bottom, o.top, v)
      const a = shell(s, mix(limit(o, y, 0), limit(o, y, 1), u), y)
      const b = core
        ? V(-2.04, mix(0.217, 0.364, v), s * 0.423 * u)
        : V(-1.946, mix(0.243, 0.433, v), s * mix(0.591, 0.733, u))
      return a.lerp(b, d)
    }
    for (const k of [0, 1]) {
      const wall = (m: T.Material, a: number, b: number) => {
        patch(body, 'Intake sill', m, 44, 4, (u, v) => p(u, k, mix(a, b, v)))
        if (!core || k) patch(body, 'Intake side', m, 54, 4, (u, v) => p(k, u, mix(a, b, v)))
      }
      const d = core ? 0.19 : 0.616
      wall(f.paint, 0, d)
      wall(f.seal, d, 1)
    }
    patch(body, 'Radiator', core ? screen : f.dark, 20, 8, (u, v) => p(u, v, 1), s < 0)
    if (core) {
      for (const k of [0.18, 0.81])
        sweep(body, 'Condenser tube', f.dark, 0.004, (t) => p(t, k, 0.94), 30)
    } else {
      for (let i = 0; i < 7; i++) {
        const v = 0.08 + i * 0.077
        patch(body, 'Brake duct vane', f.dark, 23, 1, (u, t) => p(u, v - 0.022 * t, 0.781 + 0.165 * t))
        sweep(body, 'Rounded vane', f.dark, 0.0037, (t) => p(t, v, 0.78), 24)
      }
      const lens = (u: number, v: number, d: number) => {
        const r = 0.063 * Math.abs(2 * v - 1) ** 6
        return p(
          mix(0.096 + r, 0.968 - r, u),
          mix(0.657, 0.971, v),
          d - 0.032 * Math.sin(u * PI) * Math.sin(v * PI),
        )
      }
      patch(body, 'Indicator socket', f.seal, 25, 14, (u, v) => p(u, 0.606 + 0.394 * v, 0.547), s < 0)
      patch(body, 'Amber lens', amber, 34, 20, (u, v) => lens(u, v, 0.51), s < 0)
      for (const k of [0, 1]) {
        patch(body, 'Signal rim', f.dark, 24, 2, (u, v) => lens(k, u, 0.51 + 0.059 * v))
        patch(body, 'Signal rim', f.dark, 24, 2, (u, v) => lens(u, k, 0.51 + 0.059 * v))
      }
    }
  }
  const marker = (u: number, v: number, h: number) => {
    const t = 0.93 + 0.044 * (2 * u - 1) * Math.sqrt(1 - 0.76 * (v * 2 - 1) ** 8)
    const p = shell(s, t, 0.438 + 0.022 * (2 * v - 1))
    p.z += s * h
    return p
  }
  patch(body, 'Side marker base', f.dark, 25, 15, (u, v) => marker(u, v, 0.001), s < 0)
  patch(
    body,
    'Amber repeater',
    amber,
    25,
    15,
    (u, v) =>
      marker(0.022 + 0.956 * u, 0.046 + 0.908 * v, 0.003 + 0.005 * Math.sin(PI * u) * Math.sin(PI * v)),
    s < 0,
  )
}
// Ruled surface between the bumper crease and the bonnet. The lenses and
// their moulded surrounds share the same rails, including the compound curve
// turning into the wheel arch.
const TOP = [
  [0, 0],
  [0.316, 0.317],
  [0.39, 0.366],
  [0.453, 0.411],
  [0.79, 0.62],
  [1, 0.712],
]
function upper(s: number, u: number, v: number) {
  const a = shell(s, u, 0.539),
    b = brow(s * spline(TOP, u))
  const p = a.lerp(b, v)
  p.y += 0.019 * Math.sin(PI * v) * smooth(1, 0.72, u)
  p.z +=
    s *
    smooth(0.68, 1, u) *
    mix(
      0.142 * (v - v ** 5) + 0.073 * (v ** 8 - v ** 17),
      width(mix(0.539, 0.74, v)) - mix(0.861, 0.712, v),
      smooth(0.855, 1, u),
    )
  return p
}
const low = 0.038,
  high = 0.863
const lampLeft = (v: number) =>
  0.323 +
  0.079 * v ** 1.64 +
  0.044 * (1 - Math.sqrt(1 - Math.max(0, 1 - v / 0.179) ** 2)) +
  0.071 * (1 - Math.sqrt(1 - v ** 7))
const lampRight = (v: number) =>
  0.784 + 0.03 * Math.sin(v * PI) - 0.164 * (1 - Math.sqrt(1 - v ** 5)) - 0.009 * smooth(0.07, 0, v)
function surround(body: T.Group, f: Finish, s: number) {
  const strip = (
    bottom: number,
    top: number,
    left: (v: number) => number,
    right: (v: number) => number,
    n: number,
    m: number,
  ) => {
    patch(
      body,
      'Nose and headlight surround',
      f.paint,
      n,
      m,
      (u, v) => {
        const w = mix(bottom, top, v)
        return upper(s, mix(left(v), right(v), u), w)
      },
      s < 0,
    )
  }
  strip(
    0,
    low,
    () => 0,
    () => 1,
    100,
    2,
  )
  strip(low, high, () => 0, lampLeft, 54, 48)
  strip(low, high, lampRight, () => 1, 34, 48)
  strip(
    high,
    1,
    () => 0,
    () => 1,
    110,
    8,
  )
  sweep(body, 'Hood joint', f.seal, 0.0026, (t) => brow(s * 0.406 * t), 94)
  sweep(body, 'Fender reveal', f.dark, 0.0019, (t) => upper(s, 0.768 + 0.232 * t, 0), 32)
}
function emblem(body: T.Group) {
  const badge = new T.Group()
  badge.name = 'Toyota oval'
  body.add(badge)
  badge.position.copy(upper(1, 0, 0.555)).add(V(-0.002, 0.002, 0))
  const slope = upper(1, 0, 0.566).sub(upper(1, 0, 0.544))
  badge.rotation.z = -Math.atan2(slope.x, slope.y)
  const metal = mat(0xe9e8e5, 0.755, 0.18)
  metal.name = 'Toyota oval'
  const seat = mat(0x261414, 0.21, 0.35)
  oval(badge, 'Dark enamel', seat, V(0, 0, 0), 0.0027, 0.031, 0.047)
  for (const [w, h, y, d, r] of [
    [0.045, 0.029, 0, 0.002, 0.0029],
    [0.011, 0.028, 0, 0.003, 0.0034],
    [0.034, 0.012, 0.013, 0.0035, 0.0028],
  ]) {
    sweep(
      badge,
      'Toyota ellipse',
      metal,
      r,
      (t) => V(-d, y + h * Math.sin(2 * PI * t), w * Math.cos(2 * PI * t)),
      56,
    )
  }
}
function optics() {
  const cover = new T.MeshPhysicalMaterial({
    color: 0x34485c,
    metalness: 0.31,
    roughness: 0.105,
    clearcoat: 0.69,
    clearcoatRoughness: 0.09,
    transparent: true,
    opacity: 0.215,
    side: T.DoubleSide,
    depthWrite: false,
  })
  cover.forceSinglePass = true
  cover.name = 'Headlamp cover'
  const high = mat(0xc6d6e1, 0.77, 0.205)
  high.name = 'High beam reflector'
  const bulb = mat(0xe2edff, 0.47, 0.139)
  bulb.emissive.setHex(0xfff3d6)
  bulb.name = 'Projector bulb'
  const lens = mat(0x687b96, 0.58, 0.135)
  lens.name = 'Projector lens'
  lens.emissive.setHex(0xffedc5)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xfff4dd,
  })

  const signal = mat(0xffffff, 0.25, 0.215)
  signal.name = 'Amber indicator'
  signal.map = tex(512, 192, (c) => {
    const g = c.createRadialGradient(276, 90, 1, 260, 91, 260)
    g.addColorStop(0, '#ffd06c')
    g.addColorStop(0.43, '#ee7510')
    g.addColorStop(1, '#923005')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 192)
    for (let i = 0; i < 512; i += 14) {
      c.fillStyle = '#68240099'
      c.fillRect(i, 0, 5, 192)
      c.fillStyle = '#ffda8477'
      c.fillRect(i + 5, 0, 2, 192)
    }
    for (let i = 0; i < 192; i += 25) {
      c.fillStyle = '#68240099'
      c.fillRect(0, i, 512, 6)
      c.fillStyle = '#ffd5859a'
      c.fillRect(0, i + 6, 512, 3)
    }
  })
  signal.emissiveMap = signal.map
  signal.emissive.setHex(0xffcf84)
  return { cover, high, bulb, lens, halo, signal }
}
function headlamp(body: T.Group, f: Finish, s: number, m: ReturnType<typeof optics>) {
  const surface = (u: number, v: number, d = 0) => {
    const a = mix(lampLeft(v), lampRight(v), u)
    const p = upper(s, a, mix(low, high, v))
    const k = smooth(0.61, 0.82, a)
    p.x += d * (1 - 0.43 * k) - 0.008 * Math.sin(PI * v) * Math.sin(PI * u)
    p.y -= 0.61 * d
    p.z -= s * d * k * 0.29
    return p
  }
  patch(body, 'Light cavity', f.dark, 42, 32, (u, v) => surface(u, v, 0.108), s < 0)
  for (const k of [0, 1]) {
    const h = (t: number, d: number) => surface(t, k, d)
    const w = (t: number, d: number) => surface(k, t, d)
    for (const e of [h, w]) {
      patch(body, 'Headlight shroud', f.seal, 40, 4, (u, v) => e(u, 0.108 * v))
      sweep(body, 'Headlight gasket', f.seal, 0.0056, (t) => e(t, 0), 46)
      sweep(body, 'Inner silver lining', m.high, 0.0023, (t) => e(t, 0.009), 46)
    }
  }
  patch(body, 'Headlamp cover', m.cover, 44, 40, (u, v) => surface(u, v), s < 0)

  for (const [i, t, v, radius, depth] of [
    [0, 0.442, 0.436, 0.067, 0.052],
    [1, 0.581, 0.421, 0.059, 0.039],
    [2, 0.715, 0.386, 0.049, 0.036],
  ]) {
    const assembly = new T.Group()
    assembly.name = ['High beam', 'Low beam', 'Fog light'][i]
    body.add(assembly)
    const anchor = upper(s, t, v)
    assembly.position.copy(anchor).add(V(i === 0 ? 0.041 : 0.046, -0.026, -s * 0.002))
    assembly.rotation.set(0, s * (0.106 + i * 0.057), -0.429, 'YXZ')
    const ring = (t: number, scale: number, x: number) => {
      const a = 2 * PI * t
      return V(x, radius * scale * Math.cos(a) * 1.065, radius * scale * Math.sin(a))
    }
    patch(assembly, 'Parabolic reflector', m.high, 52, 10, (u, v) =>
      ring(u, 0.09 + 0.91 * v, depth * (1 - v * v)),
    )
    sweep(assembly, 'Chrome bezel', f.chrome, 0.0048, (t) => ring(t, 1, 0), 52)
    sweep(assembly, 'Outer shroud', f.dark, 0.0036, (t) => ring(t, 1.095, 0.002), 52)
    patch(assembly, 'Reflector bowl shell', f.dark, 48, 3, (u, v) => ring(u, 1 + 0.029 * v, 0.054 * v))
    if (i > 0) {
      const r = radius * 0.765
      add(
        assembly,
        'Projector housing',
        new T.CylinderGeometry(r, r, 0.034, 40).rotateZ(PI / 2),
        f.dark,
        0.012,
      )
      add(assembly, 'Lens bezel', new T.TorusGeometry(r, 0.0036, 10, 48).rotateY(PI / 2), m.high, -0.005)
      oval(assembly, 'Projector glass', m.lens, V(-0.004, 0, 0), 0.017, r * 0.943, r * 0.943, 28)
      oval(assembly, 'Halogen core', m.bulb, V(-0.019, 0, 0), 0.003, 0.012, 0.012, 18)
      if (i === 1) {
        const glow = new T.Sprite(m.halo)
        glow.position.set(-0.073, 0, 0)
        glow.scale.set(0.41, 0.41, 1)
        assembly.add(glow)
      }
    } else {
      for (let i = 0; i < 24; i++) {
        const t = i / 24
        sweep(
          assembly,
          'Reflector facets',
          m.high,
          0.0014,
          (v) => ring(t, 0.27 + 0.7 * v, depth * (1 - (0.18 + 0.8 * v) ** 2) - 0.003),
          9,
        )
      }
      oval(assembly, 'Halogen cap', m.high, V(0.016, 0, 0), 0.016, 0.02, 0.02, 20)
      oval(assembly, 'Filament', m.bulb, V(0.004, 0, 0), 0.006, 0.011, 0.011, 16)
    }
  }

  for (let i = 0; i < 17; i++) {
    const u = 0.065 + 0.016 * i
    sweep(
      body,
      'Fluted high-beam cover',
      m.high,
      0.00063,
      (t) => surface(u + 0.083 * (1 - t), 0.083 + 0.829 * t, 0.006),
      18,
    )
  }
}
export function createBumper(body: T.Group, f: Finish) {
  const screen = fins(),
    m = optics()
  for (const s of [-1, 1]) {
    lowerCover(body, f, s)
    vents(body, f, s, screen, m.signal)
    surround(body, f, s)
    headlamp(body, f, s, m)
  }
  emblem(body)
  return (on: boolean) => {
    m.bulb.emissiveIntensity = on ? 2.86 : 0.04
    m.lens.emissiveIntensity = on ? 0.985 : 0
    m.halo.opacity = on ? 0.59 : 0
    m.signal.emissiveIntensity = on ? 0.29 : 0.02
  }
}
