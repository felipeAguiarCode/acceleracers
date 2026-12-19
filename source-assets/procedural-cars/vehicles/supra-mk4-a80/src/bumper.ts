import * as T from 'three'
import {
  V,
  PI,
  add,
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
const width = (y: number) => spline(EDGE, y)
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
export function shell(s: number, t: number, y: number) {
  const x = -1.755 + (spline(NOSE, y) + 1.755) * spline(PLAN, t)
  const lift = smooth(0.413, 0.536, y) * (0.038 * smooth(0.8, 0.32, t) + 0.003 * smooth(0.99, 0.9, t))
  const front = smooth(0.985, 0.76, t)
  // An eased return has zero plan derivative at the body joint.
  const outward = spline(PLAN, t, 2) - 0.1 * (t - 1) * smooth(0.89, 1, t)
  return V(x, y - lift, s * (width(y) + 0.005 * front * smooth(0.536, 0.539, y)) * outward)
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

type Opening = { bounds: number[]; rim: number[][] }
// A rolled edge sweeps around each intake. Parameters 0…4 step around the
// lower, outer, upper and inner sides, with no dividing pillar at centre.
const CORE: Opening = {
  bounds: [0, 0.493, 0.168, 0.475],
  rim: [
    [-0.39, -0.166, 0.203],
    [0, 0, 0.203],
    [0.68, 0.314, 0.203],
    [0.894, 0.404, 0.204],
    [0.969, 0.431, 0.21],
    [1, 0.443, 0.217],
    [1.062, 0.454, 0.23],
    [1.172, 0.461, 0.249],
    [1.733, 0.473, 0.333],
    [1.897, 0.473, 0.359],
    [2, 0.464, 0.372],
    [2.064, 0.439, 0.377],
    [2.301, 0.333, 0.377],
    [2.722, 0.128, 0.377],
    [3, 0, 0.377],
    [3.32, -0.151, 0.377],
  ],
}
const DUCT: Opening = {
  bounds: [0.493, 0.847, 0.168, 0.475],
  rim: [
    [-0.231, 0.525, 0.271],
    [0, 0.531, 0.228],
    [0.112, 0.561, 0.219],
    [0.343, 0.619, 0.221],
    [0.657, 0.697, 0.242],
    [1, 0.752, 0.281],
    [1.225, 0.771, 0.318],
    [1.515, 0.782, 0.385],
    [1.781, 0.78, 0.425],
    [2, 0.761, 0.443],
    [2.23, 0.708, 0.448],
    [2.75, 0.585, 0.447],
    [3, 0.546, 0.438],
    [3.143, 0.534, 0.417],
    [3.769, 0.525, 0.271],
    [4, 0.531, 0.228],
    [4.112, 0.561, 0.219],
  ],
}
type Optics = ReturnType<typeof optics>
function mouth(body: T.Group, f: Finish, s: number, o: Opening, m: Optics, screen: T.Material) {
  const main = o === CORE
  const [inside, outside, bottom, top] = o.bounds
  const count = main ? 3 : 4
  const n = count * 62
  const side = (t: number, v: number) => {
    const y = t < 1 ? 0 : t < 2 ? t - 1 : t < 3 ? 1 : 4 - t
    const u = t < 1 ? t : t < 2 ? 1 : t < 3 ? 3 - t : 0
    const k = v < 0.67 ? (v / 0.67) * 0.837 : 0.837 + 0.163 * Math.sin(((v - 0.67) * PI) / 0.66)
    const a = mix(mix(inside, outside, u), spline(o.rim, t), k)
    const b = mix(mix(bottom, top, y), spline(o.rim, t, 2), k)
    const depth = (main ? 0.005 : 0.008) * (1 - Math.cos((PI * Math.max(0, v - 0.67)) / 0.66))
    const p = shell(s, a, b)
    p.x += depth
    p.z -= s * depth * 0.19 * smooth(0.585, 0.765, a)
    return p
  }
  patch(body, 'Intake fillet', f.paint, n, 27, (u, v) => side(u * count, v), s < 0)
  const inner = (u: number, v: number) => {
    const p = side(u * count, 1)
    const x = main ? -2.023 : -1.902
    const h = main ? 0.293 : 0.333
    const k = main ? 0.935 : 0.884
    const offset = main ? 0 : 0.642 * s
    return p.lerp(V(x, h + (p.y - h) * k, offset + (p.z - offset) * k), v)
  }
  const recess = main ? 0.155 : 0.493
  patch(body, 'Paint return', m.recess, n, 8, (u, v) => inner(u, v * recess), s < 0)
  patch(body, 'Intake duct', m.black, n, 4, (u, v) => inner(u, mix(recess, 1, v)), s < 0)
  if (main) {
    patch(body, 'Radiator', screen, 24, 5, (u, v) => V(-2.023, 0.205 + 0.173 * v, s * u * 0.47), s < 0)
    for (const y of [0.236, 0.342])
      sweep(body, 'Radiator support', f.dark, 0.004, (u) => V(-2.031, y, 0.453 * u * s), 26)
    for (const t of [0.112, 0.295]) {
      const p = shell(s, t, 0.298)
      add(body, 'Intake stay', new T.BoxGeometry(0.015, 0.201, 0.006), f.dark, p.x + 0.064, 0.29, p.z)
    }
    // The restyled bumper has one narrow, bright blade spanning the full centre vent.
    const blade = (u: number, v: number) => {
      const a = v * PI * 2
      const p = shell(s, u * 0.469, 0.301)
      p.x += 0.051 - 0.033 * Math.cos(a)
      p.y += 0.0067 * Math.sin(a)
      return p
    }
    patch(body, 'Grille bar', f.dark, 55, 18, blade)
    patch(body, 'Satin front strip', m.bar, 58, 11, (u, v) =>
      blade(u, mix(-0.169, 0.169, v)).add(V(-0.001, 0, 0)),
    )
    return
  }
  patch(
    body,
    'Cooler',
    m.mesh,
    16,
    6,
    (u, v) => V(-1.902, 0.218 + 0.239 * v, (0.502 + 0.289 * u) * s),
    s < 0,
  )
  for (let i = 0; i < 7; i++) {
    const y = 0.238 + i * 0.017
    patch(body, 'Vane', f.dark, 15, 2, (u, v) =>
      V(-1.945 + 0.039 * v, y - 0.014 * v, s * (0.529 + u * 0.233)),
    )
    sweep(body, 'Louvre lip', f.dark, 0.0028, (u) => V(-1.945, y, s * (0.529 + u * 0.233)), 16)
  }
  combinationLamp(body, f, s, m)
}
function combinationLamp(body: T.Group, f: Finish, s: number, m: Optics) {
  // A prismatically ribbed clear lens contains separate amber and clear chambers.
  const lens = (u: number, v: number, d: number) => {
    const h = 2 * v - 1
    const a = 0.645 + 0.108 * (2 * u - 1) * Math.sqrt(1 - 0.213 * h ** 6)
    const p = shell(s, a, 0.396 + 0.034 * h + 0.004 * u)
    p.x += d + 0.006 * (2 * u - 1) ** 2 + 0.005 * h * h
    return p
  }
  patch(body, 'Turn signal back', f.seal, 27, 8, (u, v) => lens(u, v, 0.058), s < 0)
  patch(body, 'Faceted lens', m.clear, 42, 23, (u, v) => lens(u, v, 0.024), s < 0)
  patch(
    body,
    'Amber capsule',
    m.signal,
    38,
    12,
    (u, v) => lens(mix(0.057, 0.699, u), mix(0.119, 0.881, v), 0.0235),
    s < 0,
  )
  for (const k of [0, 1]) {
    for (const edge of [
      (t: number, d: number) => lens(t, k, d),
      (t: number, d: number) => lens(k, t, d),
    ]) {
      patch(body, 'Indicator backing', f.dark, 32, 3, (u, v) => edge(u, 0.024 + v * 0.033))
      sweep(body, 'Indicator gasket', f.seal, 0.0053, (t) => edge(t, 0.0256), 32)
      sweep(body, 'Chromed edge', m.high, 0.0023, (t) => edge(t, 0.022), 32)
    }
  }
  for (let row = 1; row < 7; row++)
    sweep(body, 'Prismatic cut', m.prism, 0.00077, (u) => lens(u, row / 7, 0.022), 27)
  sweep(body, 'Divider', m.high, 0.0017, (v) => lens(0.7, v, 0.022), 18)
}
function lowerCover(body: T.Group, f: Finish, s: number, m: Optics, screen: T.Material) {
  for (const [a, b] of [
    [0, 0.493],
    [0.493, 0.847],
    [0.847, 1],
  ]) {
    const strip = (lo: number, hi: number, n: number, k: number, paint = f.paint as T.Material) =>
      patch(body, 'Bumper skin', paint, n, k, (u, v) => shell(s, mix(a, b, u), mix(lo, hi, v)), s < 0)
    strip(0.109, 0.168, 62, 17, f.dark)
    strip(0.475, 0.539, 62, 24)
    if (a === 0.847) strip(0.168, 0.475, 32, 62)
  }
  mouth(body, f, s, CORE, m, screen)
  mouth(body, f, s, DUCT, m, screen)
  patch(body, 'Chin pan', f.seal, 104, 3, (u, v) =>
    shell(s, u, 0.109).lerp(V(-2.009 + 0.254 * smooth(0.36, 0.9, u), 0.109, s * 0.828 * u), v),
  )
  sweep(body, 'Chin spoiler seam', f.seal, 0.002, (u) => shell(s, u, 0.168), 100)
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
  p.y += 0.012 * Math.sin(PI * v) * smooth(1, 0.72, u)
  p.x += 0.029 * Math.sin(PI * v) * (1 - v) ** 2 * smooth(0.63, 0.23, u)
  p.z +=
    s *
    smooth(0.68, 1, u) *
    mix(
      0.142 * (v - v ** 5) + 0.073 * (v ** 8 - v ** 17),
      width(mix(0.539, 0.74, v)) - mix(0.861, 0.712, v),
      smooth(0.855, 1, u),
    )
  // Continue the fender's shoulder profile and tangent across the panel joint.
  const k = smooth(0.849, 1, u) * (1 - smooth(0.799, 1, v))
  const along = p.x + 1.755
  const h = 0.74 + 0.307 * along
  const level = p.y - 0.307 * along * smooth(0.542, h, p.y)
  const outward = width(level) + 0.04615 * along * smooth(0.565, h, p.y)
  p.z = mix(p.z, s * outward, k)
  return p
}
const low = 0.023,
  high = 0.902
const lampLeft = (v: number) =>
  0.323 +
  0.068 * v ** 2.15 +
  0.044 * (1 - Math.sqrt(1 - Math.max(0, 1 - v / 0.179) ** 2)) +
  0.062 * (1 - Math.sqrt(1 - v ** 5))
const lampRight = (v: number) =>
  0.784 +
  0.025 * Math.sin(v * PI) -
  0.168 * (1 - Math.sqrt(1 - v ** 4)) -
  0.027 * (1 - Math.sqrt(1 - Math.max(0, 1 - v / 0.131) ** 2))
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
  strip(low, high, lampRight, () => 1, 68, 72)
  strip(
    high,
    1,
    () => 0,
    () => 1,
    132,
    16,
  )
  sweep(body, 'Hood joint', f.seal, 0.0026, (t) => brow(s * 0.406 * t), 94)
  sweep(body, 'Fender reveal', f.dark, 0.0019, (t) => upper(s, 0.757 + 0.243 * t, 0), 32)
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
  const seat = mat(0x161a21, 0.21, 0.35)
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
function optics(f: Finish) {
  const black = mat(0x030407, 0.04, 0.89)
  black.name = 'Brake duct liner'
  const recess = f.paint.clone()
  recess.name = 'Inlet return'
  recess.color = f.paint.color
  recess.map = tex(8, 64, (c) => {
    const g = c.createLinearGradient(0, 64, 0, 0)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.24, '#d0d4db')
    g.addColorStop(0.76, '#525961')
    g.addColorStop(1, '#191e24')
    c.fillStyle = g
    c.fillRect(0, 0, 8, 64)
  })
  const mesh = mat(0xe0e4eb, 0.18, 0.66)
  mesh.name = 'Duct mesh'
  mesh.map = tex(512, 384, (c) => {
    c.fillStyle = '#010307'
    c.fillRect(0, 0, 512, 384)
    for (let i = -384; i < 896; i += 23) {
      for (const j of [1, -1]) {
        c.lineWidth = 3
        c.strokeStyle = '#252c34'
        c.beginPath()
        c.moveTo(i, 0)
        c.lineTo(i + 384 * j, 384)
        c.stroke()
        c.lineWidth = 0.83
        c.strokeStyle = '#4a4e5a'
        c.beginPath()
        c.moveTo(i, 0)
        c.lineTo(i + 384 * j, 384)
        c.stroke()
      }
    }
  })
  const bar = mat(0x8d9094, 0.59, 0.298)
  bar.name = 'Grille blade'
  const clear = mat(0xf2ece0, 0.37, 0.21)
  clear.name = 'Clear combination lamp'
  clear.map = tex(448, 128, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 128)
    for (const [i, t] of [
      '#a6957c',
      '#ede4ce',
      '#64615d',
      '#a29c91',
      '#f0ebdc',
      '#766d60',
      '#a49881',
      '#f8f2d9',
    ].entries())
      grad.addColorStop(i / 7, t)
    c.fillStyle = grad
    c.fillRect(0, 0, 448, 128)
    for (let j = 0; j < 448; j += 11) {
      c.fillStyle = '#fffcdd91'
      c.fillRect(j, 0, 3.4, 128)
      c.fillStyle = '#27262990'
      c.fillRect(j + 5, 0, 3.1, 128)
    }
  })
  const prism = mat(0xbfbdb7, 0.36, 0.1)
  prism.name = 'Lens ribs'
  const cover = new T.MeshPhysicalMaterial({
    color: 0x556576,
    metalness: 0.23,
    roughness: 0.084,
    clearcoat: 0.82,
    clearcoatRoughness: 0.083,
    transparent: true,
    opacity: 0.209,
    side: T.DoubleSide,
    depthWrite: false,
  })
  cover.forceSinglePass = true
  cover.name = 'Headlamp cover'
  const high = mat(0xd0dae2, 0.72, 0.19)
  high.name = 'High beam reflector'
  const bowl = mat(0xe5edff, 0.375, 0.251)
  bowl.name = 'Prismatic high beam'
  bowl.map = tex(768, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    for (const [i, t] of [
      '#676f75',
      '#c0c5cd',
      '#455463',
      '#727884',
      '#a9acaf',
      '#f2f6ff',
      '#5a606a',
    ].entries())
      g.addColorStop(i / 6, t)
    c.fillStyle = g
    c.fillRect(0, 0, 768, 256)
    for (let y = 0; y < 256; y += 42) {
      for (let x = 0; x < 768; x += 16) {
        const bright = 38 + 80 * Math.cos(x / 71 + y / 143) ** 2 + 132 * Math.sin(x * 13 + y * 12) ** 2
        c.fillStyle = 'rgba(' + bright + ',' + bright + ',' + bright + ',.67)'
        c.fillRect(x, y, 15, 41)
        c.fillStyle = '#fcffffb8'
        c.fillRect(x + 4, y, 3, 41)
        c.fillStyle = '#080e189c'
        c.fillRect(x, y + 4, 2, 37)
      }
    }
  })
  bowl.emissive.setHex(0x8e9098)
  bowl.emissiveMap = bowl.map
  const bulb = mat(0xe7eeff, 0.47, 0.139)
  bulb.emissive.setHex(0xfff4d7)
  bulb.name = 'Projector bulb'
  const lens = mat(0x20232a, 0.574, 0.108)
  lens.name = 'Projector lens'
  lens.emissive.setHex(0xffefd2)
  const fog = mat(0x424c5b, 0.64, 0.138)
  fog.name = 'Outboard fog lens'
  fog.emissive.setHex(0xffefcb)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xfff4dd,
  })
  const signal = mat(0xffffff, 0.35, 0.209)
  signal.name = 'Amber indicator'
  signal.map = tex(512, 192, (c) => {
    const g = c.createRadialGradient(312, 90, 1, 312, 91, 285)
    g.addColorStop(0, '#ffd79f')
    g.addColorStop(0.184, '#e9934a')
    g.addColorStop(0.317, '#f6ca8a')
    g.addColorStop(0.638, '#ad4d24')
    g.addColorStop(1, '#c8ba99')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 192)
    for (let i = 0; i < 512; i += 17) {
      c.fillStyle = '#3f190089'
      c.fillRect(i, 0, 5, 192)
      c.fillStyle = '#ffeba586'
      c.fillRect(i + 6, 0, 2, 192)
    }
    for (let i = 0; i < 192; i += 23) {
      c.fillStyle = '#20130099'
      c.fillRect(0, i, 512, 7)
      c.fillStyle = '#fff7dcb1'
      c.fillRect(0, i + 7, 512, 3)
    }
  })
  signal.emissiveMap = signal.map
  signal.emissive.setHex(0xffcf93)
  return { cover, high, bulb, lens, halo, signal, fog, bar, prism, bowl, recess, mesh, black, clear }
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
  patch(body, 'Light cavity', m.black, 42, 32, (u, v) => surface(u, v, 0.108), s < 0)
  for (const k of [0, 1]) {
    const line = (u: number, t: number) =>
      surface(u, k === 0 ? 0.018 + t * 0.205 : 0.98 - t * 0.109, 0.009 + 0.098 * t)
    patch(body, 'Headlamp bucket', f.dark, 74, 15, line, k === 0 ? s < 0 : s > 0)
    sweep(body, 'Silver trim', m.high, 0.0011, (u) => line(u, 0.086), 65)
  }
  // Prisms at the top of the clear cover mark the edge of the sealed housing.
  for (let k = 0; k < 33; k++) {
    const u = 0.078 + 0.026 * k
    sweep(
      body,
      'Upper optical rib',
      m.high,
      0.00059,
      (t) => surface(u + 0.018 * t, 0.895 + 0.07 * t, 0.006),
      6,
    )
  }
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
    [0, 0.45, 0.453, 0.061, 0.052],
    [1, 0.595, 0.415, 0.0468, 0.039],
    [2, 0.707, 0.388, 0.039, 0.036],
  ]) {
    const assembly = new T.Group()
    assembly.name = ['High beam', 'Low beam', 'Fog light'][i]
    body.add(assembly)
    const anchor = upper(s, t, v)
    assembly.position.copy(anchor).add(V(i === 0 ? 0.057 : 0.051, -0.029, -s * 0.002))
    assembly.rotation.set(0, s * (0.106 + i * 0.057), -0.429, 'YXZ')
    const ring = (t: number, scale: number, x: number) => {
      const a = 2 * PI * t
      return V(x, radius * scale * Math.cos(a) * 1.032, radius * scale * Math.sin(a))
    }
    patch(assembly, 'Parabolic reflector', i === 0 ? m.bowl : m.high, 72, 14, (u, v) =>
      ring(u, 0.09 + 0.91 * v, depth * (1 - v * v)),
    )
    sweep(assembly, 'Chrome bezel', f.chrome, 0.0039, (t) => ring(t, 1, 0), 52)
    sweep(assembly, 'Outer shroud', f.dark, 0.0032, (t) => ring(t, 1.126, 0.002), 52)
    patch(assembly, 'Reflector bowl shell', f.dark, 48, 3, (u, v) => ring(u, 1 + 0.086 * v, 0.064 * v))
    if (i > 0) {
      const r = radius * 0.857
      add(
        assembly,
        'Projector housing',
        new T.CylinderGeometry(r, r, 0.034, 40).rotateZ(PI / 2),
        f.dark,
        0.012,
      )
      add(assembly, 'Lens bezel', new T.TorusGeometry(r, 0.0021, 8, 52).rotateY(PI / 2), m.high, -0.004)
      oval(
        assembly,
        'Projector glass',
        i === 1 ? m.lens : m.fog,
        V(-0.004, 0, 0),
        0.017,
        r * 0.943,
        r * 0.943,
        28,
      )
      oval(assembly, 'Lamp focal point', m.bulb, V(0.013, 0, 0), 0.006, 0.007, 0.007, 18)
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
      for (let j = 0; j < 3; j++)
        sweep(
          assembly,
          'Reflector step',
          m.high,
          0.00091,
          (u) => ring(u, 0.258 + 0.179 * j, depth * (1 - (0.19 + j * 0.181) ** 2) - 0.0038),
          41,
        )
      oval(assembly, 'Halogen cap', m.high, V(0.016, 0, 0), 0.012, 0.014, 0.014, 20)
      oval(assembly, 'Filament', m.high, V(0.004, 0, 0), 0.006, 0.008, 0.008, 16)
    }
  }

  for (let i = 0; i < 17; i++) {
    const u = 0.093 + 0.0154 * i
    sweep(
      body,
      'Fluted high-beam cover',
      m.high,
      0.00037,
      (t) => surface(u + 0.083 * (1 - t), 0.151 + 0.677 * t, 0.006),
      18,
    )
  }
}
export function createBumper(body: T.Group, f: Finish) {
  const screen = fins(),
    m = optics(f)
  for (const s of [-1, 1]) {
    lowerCover(body, f, s, m, screen)
    surround(body, f, s)
    headlamp(body, f, s, m)
  }
  emblem(body)
  return (on: boolean) => {
    m.bulb.emissiveIntensity = on ? 2.86 : 0.04
    m.lens.emissiveIntensity = on ? 2.34 : 0
    m.fog.emissiveIntensity = on ? 0.185 : 0
    m.bowl.emissiveIntensity = on ? 0.936 : 0.246
    m.halo.opacity = on ? 0.891 : 0
    m.signal.emissiveIntensity = on ? 0.29 : 0.02
  }
}
