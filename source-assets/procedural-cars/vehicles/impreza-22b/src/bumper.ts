import * as T from 'three'
import {
  V,
  PI,
  add,
  mat,
  patch,
  sweep,
  oval,
  spline,
  smooth,
  mix,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { FRONT, skin as sidePanel } from './body'
import { noseEdge } from './nose-line'

// Dimensions in metres. Plan distance stays monotone around the tight return at the front arch.
const HEIGHT = [
  [0.162, -2.025, 0.779],
  [0.167, -2.06, 0.803],
  [0.179, -2.076, 0.831],
  [0.198, -2.079, 0.846],
  [0.207, -2.08, 0.85],
  [0.211, -2.076, 0.851],
  [0.215, -2.08, 0.851],
  [0.219, -2.08, 0.851],
  [0.234, -2.075, 0.85],
  [0.256, -2.059, 0.847],
  [0.298, -2.053, 0.843],
  [0.379, -2.062, 0.841],
  [0.425, -2.071, 0.842],
  [0.463, -2.075, 0.853],
  [0.476, -2.085, 0.858],
  [0.497, -2.091, 0.86],
  [0.511, -2.089, 0.859],
  [0.533, -2.082, 0.857],
  [0.546, -2.068, 0.854],
  [0.553, -2.057, 0.85],
  [0.559, -2.048, 0.842],
  [0.565, -2.047, 0.831],
  [0.61, -2.046, 0.824],
  [0.677, -2.04, 0.817],
  [0.71, -2.03, 0.785],
  [0.737, -2.01, 0.741],
  [0.742, -2, 0.704],
]
const PLAN = [
  [-0.32, 0.021, -0.32],
  [0, 0, 0],
  [0.32, 0.021, 0.32],
  [0.48, 0.054, 0.48],
  [0.589, 0.105, 0.589],
  [0.661, 0.163, 0.659],
  [0.746, 0.272, 0.735],
  [0.8, 0.391, 0.787],
  [0.862, 0.562, 0.824],
  [0.927, 0.747, 0.839],
  [1, 1, 0.842],
]
function skin(u: number, y: number, s: number) {
  const arc = spline(PLAN, u)
  const side = smooth(0.594, 0.92, u)
  const width = mix(spline(HEIGHT, y, 2), sidePanel(FRONT, y), smooth(0.837, 0.971, u))
  const z = spline(PLAN, u, 2) * (1 + (width / 0.842 - 1) * side)
  const lowLip =
    0.016 * smooth(0.17, 0.219, y) * smooth(0.286, 0.219, y) * smooth(0.46, 0.64, u) * (1 - arc)
  return V(mix(spline(HEIGHT, y), -1.68, arc) - lowLip, y, z * s)
}
const MID = [
  [-0.38, -2.042, -0.338],
  [0, -2.057, 0],
  [0.38, -2.042, 0.338],
  [0.52, -2.03, 0.465],
  [0.8, -1.984, 0.671],
  [0.9, -1.941, 0.759],
  [0.94, -1.895, 0.795],
  [0.96, -1.84, 0.808],
  [0.98, -1.767, 0.817],
  [1, -1.68, 0.824],
]
const ROOT = [
  [-0.38, -0.337],
  [0, 0],
  [0.38, 0.337],
  [0.52, 0.462],
  [0.8, 0.675],
  [0.9, 0.769],
  [0.94, 0.826],
  [0.96, 0.878],
  [0.98, 0.936],
  [1, 1],
]
function upper(u: number, v: number, s: number) {
  const a = skin(spline(ROOT, u), 0.559, s),
    b = noseEdge(u, s)
  const width = spline(MID, u, 2)
  const side = smooth(0.77, 0.965, u)
  const k = mix(v, 1 - (1 - v) ** 1.56, side * smooth(0.902, 0.976, u))
  const y = mix(a.y, b.y, k)
  const mid = sidePanel(FRONT, 0.61)
  const fenderZ = sidePanel(FRONT, mix(0.559, 0.742, k))
  const change = mix(a.z / s - width, 0, smooth(0, 0.095, k))
  const outer = mix(b.z / s, width, (fenderZ - 0.704) / (mid - 0.704))
  const edge =
    outer +
    change -
    (((sidePanel(FRONT, 0.559) - mid) * (width - b.z / s)) / (mid - 0.704)) * (1 - smooth(0, 0.095, k))
  const zRaw = mix(mix(width, b.z / s, smooth(0.31, 1, k)) + change, edge, side)
  const x = mix(mix(a.x, spline(MID, u), smooth(0, 0.28, v)), b.x, smooth(0.38, 1, k))
  const endWidth = sidePanel(FRONT, y + (0.742 - b.y) * smooth(0.54, b.y, y))
  const z = mix(zRaw, endWidth + (b.z / s - 0.704) * smooth(0.9, 1, k), smooth(0.978, 1, u))
  return V(x, y, s * z)
}
type Chart = (u: number, v: number, s: number) => T.Vector3
function shift(p: T.Vector3, s: number, d: number, turn = 0) {
  const yaw = turn || smooth(0.358, 0.843, Math.abs(p.z)) * 1.17
  return p.add(V(d * Math.cos(yaw), 0, -s * d * Math.sin(yaw)))
}
function mats(f: Finish) {
  const recess = f.paint.clone()
  recess.color = f.paint.color
  recess.name = 'Intake chamfer'
  recess.map = tex(8, 96, (c) => {
    const g = c.createLinearGradient(0, 96, 0, 0)
    g.addColorStop(0, '#ededed')
    g.addColorStop(0.53, '#bfc3c8')
    g.addColorStop(1, '#59657a')
    c.fillStyle = g
    c.fillRect(0, 0, 8, 96)
  })
  recess.clearcoat = 0.1
  const mesh = mat(0xe3e8ef, 0.13, 0.762)
  mesh.name = 'Expanded metal grille'
  mesh.map = tex(1024, 256, (c) => {
    c.fillStyle = '#03050a'
    c.fillRect(0, 0, 1024, 256)
    for (let i = -256; i < 1350; i += 22) {
      for (const j of [-1, 1]) {
        c.lineWidth = 3.4
        c.strokeStyle = '#252933'
        c.beginPath()
        c.moveTo(i, 0)
        c.lineTo(i + 256 * j, 256)
        c.stroke()
        c.lineWidth = 0.9
        c.strokeStyle = '#535665'
        c.beginPath()
        c.moveTo(i + 1.5, 0)
        c.lineTo(i + 1.5 + 256 * j, 256)
        c.stroke()
      }
    }
  })
  const liner = mat(0x020407, 0.01, 0.96)
  liner.name = 'Intake shadow'
  const pink = mat(0xe0296a, 0.15, 0.22)
  pink.name = 'Cherry blossom pink'
  const print = mat(0xe6effc, 0.04, 0.32)
  print.name = 'STi fog covers'
  const bezel = mat(0xcbd1d5, 0.75, 0.19)
  bezel.name = 'Lamp brightwork'
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffddab,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  return {
    recess,
    mesh,
    liner,
    pink,
    print,
    bezel,
    glow,
    head: reflector('H4 headlamp'),
    corner: reflector('Corner light'),
    turn: reflector('Amber indicator'),
  }
}
type Parts = ReturnType<typeof mats>
type Opening = {
  bounds: number[]
  rim: number[][]
}
const UPPER: Opening = {
  bounds: [0, 0.437, 0, 1],
  rim: [
    [-0.25, -0.1, 0.072],
    [0, 0, 0.071],
    [0.54, 0.2, 0.073],
    [0.894, 0.31, 0.096],
    [1, 0.34, 0.144],
    [1.202, 0.367, 0.267],
    [1.628, 0.398, 0.612],
    [1.933, 0.409, 0.831],
    [2, 0.399, 0.875],
    [2.281, 0.293, 0.907],
    [2.722, 0.118, 0.924],
    [3, 0, 0.926],
    [3.26, -0.104, 0.924],
  ],
}
const MAIN: Opening = {
  bounds: [0, 0.462, 0.218, 0.493],
  rim: [
    [-0.36, -0.135, 0.237],
    [0, 0, 0.236],
    [0.663, 0.247, 0.236],
    [0.932, 0.352, 0.238],
    [1, 0.371, 0.244],
    [1.072, 0.384, 0.258],
    [1.661, 0.426, 0.392],
    [1.937, 0.448, 0.454],
    [2, 0.442, 0.466],
    [2.255, 0.332, 0.469],
    [2.668, 0.149, 0.469],
    [3, 0, 0.469],
    [3.31, -0.139, 0.469],
  ],
}
const BRAKE: Opening = {
  bounds: [0.674, 0.927, 0.248, 0.391],
  rim: [
    [-0.21, 0.684, 0.302],
    [0, 0.701, 0.283],
    [0.281, 0.743, 0.287],
    [0.736, 0.793, 0.315],
    [1, 0.812, 0.343],
    [1.332, 0.825, 0.363],
    [1.793, 0.83, 0.38],
    [2, 0.814, 0.386],
    [2.522, 0.747, 0.385],
    [3, 0.693, 0.38],
    [3.193, 0.685, 0.362],
    [3.725, 0.684, 0.308],
    [4, 0.701, 0.283],
    [4.281, 0.743, 0.287],
  ],
}
function socket(g: T.Group, f: Finish, m: Parts, s: number, o: Opening) {
  const upperSlot = o === UPPER,
    corner = o === BRAKE
  const map = upperSlot ? upper : skin
  const count = corner ? 4 : 3
  const [l, r, b, h] = o.bounds
  const point = (t: number, v: number) => {
    const y = t < 1 ? 0 : t < 2 ? t - 1 : t < 3 ? 1 : 4 - t
    const x = t < 1 ? t : t < 2 ? 1 : t < 3 ? 3 - t : 0
    const u = spline(o.rim, t),
      w = spline(o.rim, t, 2)
    const k = v <= 0.75 ? v * 1.2 : 0.9 + 0.1 * Math.sin((v - 0.75) * 2 * PI)
    const a = map(mix(mix(l, r, x), u, k), mix(mix(b, h, y), w, k), s)
    return shift(a, s, (corner ? 0.004 : 0.006) * (1 - Math.cos(Math.max(0, v - 0.75) * 2 * PI)))
  }
  patch(g, 'Intake surround', f.paint, 48 * count, 24, (u, v) => point(u * count, v), s < 0)
  const depth = upperSlot ? 0.043 : 0.119
  const sizeX = upperSlot ? 0.41 : corner ? 0.16 : 0.46
  const sizeY = upperSlot ? 0.131 : corner ? 0.122 : 0.245
  const mid = upperSlot ? 0.643 : corner ? 0.337 : 0.352
  const cavity = (t: number, k: number) => {
    const p = point(t, 1)
    if (corner) return p.lerp(V(-1.855, mid + (p.y - mid) * 0.934, p.z * 0.917), k)
    const a = upperSlot ? -2.055 : -2.075
    return p.lerp(V(a + depth, mid + (p.y - mid) * 0.872, p.z * 0.963), k)
  }
  const inside = upperSlot ? 0.3 : corner ? 0.4 : 0.322
  patch(g, 'Aperture radius', m.recess, 48 * count, 5, (u, v) => cavity(count * u, v * inside), s < 0)
  patch(
    g,
    'Recessed intake',
    m.liner,
    48 * count,
    3,
    (u, v) => cavity(count * u, mix(inside, 1, v)),
    s < 0,
  )
  const x = corner ? -1.855 : (upperSlot ? -2.055 : -2.075) + depth
  const edge = corner ? 0.609 : 0
  const lattice = patch(
    g,
    'Diamond mesh',
    m.mesh,
    3,
    3,
    (u, v) => V(x, mid + (v - 0.5) * sizeY, s * (edge + sizeX * u)),
    s < 0,
  )
  // Use consistent physical wire spacing around all three openings.
  const uv = lattice.geometry.getAttribute('uv')
  const spacing = upperSlot ? 0.704 : 0.987
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * sizeX) / spacing, (uv.getY(i) * 4 * sizeY) / spacing)
  }
  if (!corner) {
    if (!upperSlot) {
      sweep(g, 'Lower radiator strap', f.dark, 0.0033, (t) => V(x - 0.004, 0.288, s * t * 0.359), 14)
      add(g, 'Radiator lug', new T.BoxGeometry(0.009, 0.18, 0.019), f.dark, x - 0.003, 0.345, 0.018 * s)
    }
    for (const z of upperSlot ? [0.106, 0.304] : [0.037, 0.344]) {
      add(
        g,
        'Radiator support',
        new T.BoxGeometry(0.004, sizeY * 0.93, 0.007),
        f.dark,
        x - 0.004,
        mid,
        z * s,
      )
    }
  }
}
// Match the tangent of the adjoining fender across the independently tessellated return.
function joinFender(panel: T.Mesh, s: number) {
  const position = panel.geometry.getAttribute('position')
  const normals = panel.geometry.getAttribute('normal')
  const step = 0.0009
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i)
    if (x < FRONT - 0.042) continue
    const dx = (sidePanel(FRONT + step, y) - sidePanel(FRONT, y)) / step
    const dy = (sidePanel(FRONT, y + step) - sidePanel(FRONT, y - step)) / (2 * step)
    const adjacent = V(-dx, -dy, s).normalize()
    const n = V(0, 0, 0)
      .fromBufferAttribute(normals, i)
      .lerp(adjacent, smooth(FRONT - 0.042, FRONT, x))
      .normalize()
    normals.setXYZ(i, n.x, n.y, n.z)
  }
}
function lower(g: T.Group, f: Finish, m: Parts, s: number) {
  const fill = (l: number, r: number, b: number, h: number, n = 48, k = 24) => {
    const panel = patch(
      g,
      'Front bumper',
      f.paint,
      n,
      k,
      (u, v) => skin(mix(l, r, u), mix(b, h, v), s),
      s < 0,
    )
    if (r === 1) joinFender(panel, s)
  }
  for (const [a, b] of [
    [0, 0.462],
    [0.462, 0.674],
    [0.674, 0.927],
    [0.927, 1],
  ]) {
    fill(a, b, 0.162, 0.218, 48, 28)
    fill(a, b, 0.493, 0.559)
    if (a === 0.674) {
      fill(a, b, 0.218, 0.248, 48, 8)
      fill(a, b, 0.391, 0.493)
    } else if (a !== 0) fill(a, b, 0.218, 0.493, 48, 56)
  }
  patch(g, 'Air dam underside', f.lower, 122, 4, (u, v) => {
    const p = skin(u, 0.162, s)
    p.x = mix(p.x, -1.68, v)
    return p
  })
  sweep(g, 'Lip molding', f.lower, 0.0018, (t) => skin(t, 0.211, s), 154)
  patch(
    g,
    'Bumper return',
    f.paint,
    114,
    2,
    (u, v) => {
      const p = skin(1, mix(0.162, 0.559, u), s)
      return p.add(V(v * 0.003, 0, -s * 0.01 * v))
    },
    s > 0,
  )
  socket(g, f, m, s, MAIN)
  socket(g, f, m, s, BRAKE)
}

// Fluting and highlights are projected by the curved lens, with separate albedo and illumination maps.
function reflector(name: string) {
  const amber = name === 'Amber indicator'
  const main = name === 'H4 headlamp'
  const m = new T.MeshPhysicalMaterial({
    color: amber ? 0xff801e : 0xfafbff,
    metalness: amber ? 0.28 : 0.43,
    roughness: 0.245,
    clearcoat: 0.9,
    clearcoatRoughness: 0.135,
    side: T.DoubleSide,
  })
  m.name = name
  const w = 512,
    h = 192
  m.map = tex(w, h, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, h)
    for (const [t, tint] of [
      [0, '#2d353e'],
      [0.056, '#d2e2eb'],
      [0.095, '#8c98a8'],
      [0.19, '#e5e6e9'],
      [0.36, '#a5aab5'],
      [0.47, '#444752'],
      [0.62, '#a1a5aa'],
      [0.77, '#dde4eb'],
      [0.87, '#c9ccce'],
      [0.91, '#676c78'],
      [0.975, '#f8f9fa'],
      [1, '#47484b'],
    ] as const)
      grad.addColorStop(t, tint)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < (main ? 2 : 1); i++) {
      const cx = main ? (i ? 0.201 : 0.599) * w : w * 0.5,
        cy = 0.502 * h,
        rx = main ? (i ? 84 : 174) : 220
      c.save()
      c.translate(cx, cy)
      c.scale(rx, h * 0.408)
      c.beginPath()
      c.arc(0, 0, 1, 0, 2 * PI)
      c.clip()
      for (let j = 0; j < 46; j++) {
        const t = (j / 46) * 2 * PI
        const lum = Math.floor(156 + 75 * Math.sin(3 * t) + 27 * Math.cos(11 * t))
        c.fillStyle = 'rgba(' + lum + ',' + lum + ',' + lum + ',.63)'
        c.beginPath()
        c.moveTo(0, 0)
        c.arc(0, 0, 1, t, t + (2 * PI) / 46)
        c.fill()
      }
      const bulb = c.createRadialGradient(0, 0, 0.02, 0, 0, 1)
      bulb.addColorStop(0, '#f3f1df')
      bulb.addColorStop(0.065, '#fefefe')
      bulb.addColorStop(0.116, '#666a72')
      bulb.addColorStop(0.157, '#2e303a')
      bulb.addColorStop(0.25, '#ced9e7')
      bulb.addColorStop(0.4, '#adb7c650')
      bulb.addColorStop(0.81, '#d2dbeb30')
      bulb.addColorStop(0.945, '#fdfefe9c')
      bulb.addColorStop(1, '#4e545a8c')
      c.fillStyle = bulb
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    const rib = main ? 25 : 12
    for (let i = 0; i < w; i += rib) {
      c.fillStyle = '#ffffff4a'
      c.fillRect(i + 1, 0, rib * 0.21, h)
      c.fillStyle = '#22233056'
      c.fillRect(i + rib * 0.82, 0, rib * 0.18, h)
      c.fillStyle = '#14141b7d'
      c.fillRect(i + rib * 0.76, 0, 1.5, h)
      c.fillStyle = '#ffffffba'
      c.fillRect(i + rib * 0.93, 0, 1.75, h)
    }
    const rows = amber ? 9 : main ? 5 : 14
    for (let i = 1; i < rows; i++) {
      const y = (h * i) / rows
      c.fillStyle = '#14141b6e'
      c.fillRect(0, y, w, 1.5)
      c.fillStyle = '#ffffff99'
      c.fillRect(0, y + 2, w, 1.5)
    }
  })
  m.emissiveMap = tex(w, h, (c) => {
    c.fillStyle = amber ? '#a76b29' : main ? '#847865' : '#82796c'
    c.fillRect(0, 0, w, h)
    const lamp = c.createRadialGradient(
      w * (main ? 0.605 : 0.5),
      0.53 * h,
      10,
      w * (main ? 0.605 : 0.5),
      0.53 * h,
      main ? 187 : 222,
    )
    lamp.addColorStop(0, '#fffffc')
    lamp.addColorStop(0.26, '#fbfbfa')
    lamp.addColorStop(0.48, '#efebdce2')
    lamp.addColorStop(0.83, '#e1d9cc40')
    lamp.addColorStop(1, '#dbd4c400')
    c.fillStyle = lamp
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < w; i += main ? 25 : 12) {
      c.fillStyle = '#23212851'
      c.fillRect(i + 1, 0, 2.1, h)
    }
    for (let i = 0; i < h; i += main ? 38.4 : 14) {
      c.fillStyle = '#22202839'
      c.fillRect(0, i, w, 2.8)
    }
  })
  m.emissive.setHex(amber ? 0xff6c0f : 0xffebc8)
  return m
}
type Face = (u: number, v: number) => T.Vector3
function lamp(g: T.Group, f: Finish, s: number, m: Parts, kind: 'head' | 'turn' | 'corner') {
  const head = kind === 'head',
    turn = kind === 'turn'
  const chart: Chart = turn ? skin : upper
  const markerPath = [
    [0, -1.982, 0.675, -1.983, 0.665],
    [0.25, -1.964, 0.716, -1.962, 0.696],
    [0.5, -1.934, 0.763, -1.928, 0.742],
    [0.75, -1.894, 0.796, -1.892, 0.773],
    [1, -1.859, 0.806, -1.86, 0.793],
  ]
  const shape = (u: number, v: number, d: number) => {
    const round = (n: number) => 1 - Math.sqrt(1 - Math.max(0, 1 - n) ** 2)
    const inset = round(u / 0.059) + round((1 - u) / 0.043)
    const left = head ? 0.427 + 0.044 * v ** 1.65 : 0.69 - 0.044 * v
    const right = head ? 0.796 + 0.001 * v : 0.831 + 0.003 * v
    const t = mix(left, right, u)
    const low = head ? 0.076 - 0.023 * u : 0.3955 + 0.006 * u
    const high = head ? 0.803 + 0.169 * (1 - (1 - u) ** 2) : 0.461 + 0.005 * u
    const z = mix(low, high, v) + (1 - 2 * v) * (high - low) * inset * 0.104
    if (kind === 'corner') {
      const top = 0.691 - 0.003 * u - 0.011 * u ** 4
      const height = mix(0.568, top, v) + 0.023 * (1 - 2 * v) * inset
      const r = Math.sin(PI * v)
      const px = mix(spline(markerPath, u), spline(markerPath, u, 3), v) - 0.006 * r + 0.0031 * v * u
      const pz = mix(spline(markerPath, u, 2), spline(markerPath, u, 4), v) + 0.006 * r
      return shift(V(px, height, pz * s), s, -d, 0.396 + 1.017 * u)
    }
    const p = chart(t, z, s)
    const turnAngle = turn ? mix(0.45, 1.05, u) : mix(0.104, 0.402, u)
    return shift(p, s, -d, turnAngle)
  }
  const surface: Face = (u, v) => shape(u, v, 0.0087 + 0.0027 * Math.sin(PI * u) * Math.sin(PI * v))
  const w = head ? 60 : 42,
    h = 20
  patch(g, kind + ' reflector', m[kind], w, h, surface, s < 0)
  for (const [idx, edge] of [
    (t: number) => [t, 0],
    (t: number) => [1, t],
    (t: number) => [1 - t, 1],
    (t: number) => [0, 1 - t],
  ].entries()) {
    const n = idx % 2 ? h : w
    const strip = (t: number, z: number) => {
      const [u, v] = edge(t)
      return shape(u, v, z)
    }
    patch(
      g,
      'Lens holder',
      f.seal,
      n,
      3,
      (t, v) => strip(t, mix(kind === 'corner' ? -0.018 : -0.004, 0.009, v)),
      s < 0,
    )
    sweep(g, 'Butyl gasket', f.dark, turn ? 0.0049 : 0.0058, (t) => strip(t, 0.0064), n)
    sweep(g, 'Pressed lens edge', turn ? f.lower : m.bezel, 0.00157, (t) => strip(t, 0.0112), n)
  }
  const count = head ? 21 : turn ? 18 : 33
  for (let j = 1; j < count; j++) {
    const t = j / count
    sweep(
      g,
      'Prismatic lens ribs',
      turn ? m.turn : m.bezel,
      turn ? 0.00038 : 0.00048,
      (v) => surface(t, mix(0.034, 0.966, v)),
      7,
    )
  }
  if (head) {
    for (const [u, scale] of [
      [0.596, 0.753],
      [0.205, 0.258],
    ]) {
      const halo = new T.Sprite(m.glow)
      halo.position.copy(shape(u, 0.477, 0.028))
      halo.scale.set(scale, scale * 0.681, 1)
      g.add(halo)
    }
  }
}
function headlights(g: T.Group, f: Finish, m: Parts, s: number) {
  socket(g, f, m, s, UPPER)
  joinFender(
    patch(g, 'Corner cap', f.paint, 152, 58, (u, v) => upper(mix(0.437, 1, u), v, s), s < 0),
    s,
  )
  sweep(g, 'Bumper joint', f.dark, 0.0023, (t) => upper(mix(0.434, 1, t), 0, s), 136)
  sweep(g, 'Hood leading edge', f.seal, 0.0026, (t) => noseEdge(t * 0.8, s), 86)
  lamp(g, f, s, m, 'head')
  lamp(g, f, s, m, 'turn')
  lamp(g, f, s, m, 'corner')
}
function crest(g: T.Group, f: Finish, m: Parts) {
  const y = 0.637
  const ring = (u: number, r: number, x: number) =>
    V(x, y + 0.029 * r * Math.sin(u * PI * 2), 0.044 * r * Math.cos(u * PI * 2))
  add(g, 'Grille badge mount', new T.BoxGeometry(0.019, 0.112, 0.033), f.lower, -2.024, y, 0)
  oval(g, 'Medallion frame', f.paint, V(-2.039, y, 0), 0.016, 0.035, 0.049)
  sweep(g, 'Chrome ellipse', m.bezel, 0.00262, (t) => ring(t, 1, -2.057), 54)
  patch(g, 'Pink Subaru emblem', m.pink, 60, 7, (u, v) => ring(u, v, -2.057 - 0.005 * (1 - v * v)))
  for (const [a, b, r] of [
    [-0.015, 0.005, 0.017],
    [0.012, 0.015, 0.007],
    [0.024, 0.005, 0.008],
    [0.01, -0.003, 0.007],
    [0.019, -0.012, 0.006],
    [-0.006, -0.013, 0.008],
  ]) {
    patch(g, 'Pleiades', m.print, 8, 1, (u, v) => {
      const p = u * 8,
        spike = Math.round(p) % 2 === 0 ? 1 : 0.25
      return V(
        -2.0634,
        y + b + r * 0.706 * spike * Math.sin(2 * PI * u) * v,
        a + r * spike * Math.cos(2 * PI * u) * v,
      )
    })
  }
}
function cover(g: T.Group, f: Finish, m: Parts, s: number) {
  const x = 0.558,
    y = 0.342
  const warp = (u: number, v: number, d: number) => {
    const p = skin(x + u, y + v, s)
    return shift(p, s, -d, 0.248 + 0.5 * u)
  }
  const disc = (t: number, r: number, h: number) => {
    const a = 2 * PI * t
    const ears =
      Math.abs(Math.sin(a + PI / 2) * 0.08) + 0.082 * smooth(0.73, 0.987, Math.cos(3 * (a - PI / 2)))
    const radius = r * (1 + ears)
    const u = 0.097 * radius * Math.cos(a),
      v = 0.102 * radius * Math.sin(a)
    const p = warp(u, v, 0.012 + 0.003 * (1 - r * r) + h)
    p.x += (0.008 * (u * u + v * v)) / 0.0105
    return p
  }
  patch(g, 'Rally lamp blank', f.paint, 92, 17, (u, v) => disc(u, v, 0), s > 0)
  patch(g, 'Rally lamp rim', f.dark, 92, 3, (u, v) => disc(u, 1, mix(-0.012, 0, v)), s < 0)
  sweep(g, 'Fog cover seam', f.seal, 0.00264, (u) => disc(u, 1, 0), 92)
  sweep(g, 'Fog cover edge', f.paint, 0.00186, (u) => disc(u, 0.963, 0), 92)
  const screw = disc(0.25, 0.915, 0.002)
  oval(g, 'Retaining screw', m.bezel, screw, 0.0034, 0.005, 0.005, 14)
  oval(g, 'Recess', f.dark, screw.clone().add(V(-0.003, 0, 0.001 * s)), 0.001, 0.002, 0.002, 10)
  const logo = [
    [
      [0, 21],
      [26, 21],
      [28, 20],
      [29, 17],
      [29, 15],
      [28, 13],
      [26, 12],
      [10, 12],
      [7, 10],
      [7, 7],
      [8, 5],
      [11, 4],
      [62, 4],
      [65, -1],
      [74, -1],
      [69, 7],
      [13, 7],
    ],
    [
      [0, 24],
      [26, 24],
      [30, 23],
      [32, 20],
      [32, 15],
      [31, 12],
      [29, 10],
      [26, 9],
      [13, 9],
      [13, 7],
    ],
    [
      [36, 7],
      [36, 24],
    ],
    [
      [43, 7],
      [43, 24],
    ],
    [
      [58, 7],
      [47, 24],
    ],
    [
      [68, 9],
      [58, 24],
    ],
  ]
  // Each stroke lies on the compound curve, including the small crown of the blanking plate.
  const glyph = (u: number, v: number) => {
    const a = (u - 36) * 0.00192 * s,
      b = (11 - v) * 0.00215
    const r = Math.hypot(a / 0.097, b / 0.102)
    return warp(a, b, 0.0166 - 0.011 * r * r)
  }
  for (const stroke of logo) {
    for (let i = 1; i < stroke.length; i++) {
      const [a, b] = stroke[i - 1],
        [c, d] = stroke[i]
      sweep(
        g,
        'STi script',
        m.print,
        0.00276,
        (t) => glyph(mix(a, c, t), mix(b, d, t)),
        Math.max(3, Math.round(Math.hypot(c - a, d - b) / 5)),
      )
    }
  }
}
export function createBumper(body: T.Group, f: Finish) {
  const m = mats(f)
  for (const s of [-1, 1]) {
    lower(body, f, m, s)
    headlights(body, f, m, s)
    cover(body, f, m, s)
  }
  crest(body, f, m)
  add(body, 'Number plate bracket', new T.BoxGeometry(0.013, 0.031, 0.245), f.dark, -2.043, 0.43, 0)
  for (const s of [-1, 1]) {
    add(body, 'Bracket riser', new T.BoxGeometry(0.012, 0.05, 0.013), f.dark, -2.037, 0.452, 0.108 * s)
    oval(body, 'Bracket bolt', m.bezel, V(-2.051, 0.43, 0.104 * s), 0.002, 0.004, 0.004, 12)
  }
  return (on: boolean) => {
    m.head.emissiveIntensity = on ? 2.92 : 0.121
    m.turn.emissiveIntensity = on ? 0.224 : 0.097
    m.corner.emissiveIntensity = on ? 0.64 : 0.282
    m.glow.opacity = on ? 0.595 : 0
  }
}
