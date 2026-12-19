import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  mix,
  smooth,
  add,
  mat,
  spline,
  oval,
  tex,
  patch,
  sweep,
  PI,
  haloTexture,
  type Finish,
} from './geometry'
import { AXLE, backEdge, backRidge, skin } from './body'

const JOIN = 1.56,
  BREAK = 0.529,
  BOTTOM = 0.148,
  APRON = 0.445,
  TOP = 0.636,
  EXHAUST = 0.534
// Center-line section of the NA polyurethane bumper and its thin horizontal crease.
const profile = [
  [0.148, 1.833],
  [0.155, 1.858],
  [0.17, 1.881],
  [0.209, 1.928],
  [0.222, 1.948],
  [0.25, 1.961],
  [0.305, 1.976],
  [0.364, 1.982],
  [0.377, 1.982],
  [0.385, 1.977],
  [0.39, 1.981],
  [0.396, 1.983],
  [0.407, 1.981],
  [0.423, 1.967],
  [0.434, 1.935],
  [0.441, 1.9],
  [0.445, 1.893],
  [0.454, 1.893],
  [0.497, 1.903],
  [0.56, 1.912],
  [0.636, 1.918],
  [0.74, 1.925],
]
function wrap(a: number, y: number, s: number, d = 0) {
  const edge = 0.554,
    t = Math.max(0, (a - edge) / (1 - edge)),
    r = Math.min(1, a / edge)
  const side = skin(JOIN, y, s)
  const b = Math.abs(side.z)
  const blend = 0.145 * t + 0.855 * t * t
  const xCurve = spline(profile, y) - 0.022 * r * r
  const slope = (Math.abs(skin(JOIN - 0.001, y, s).z) - b) * 1000
  const shrink = (mix(xCurve, JOIN, blend) - JOIN) * slope * t ** 3
  const z = a < edge ? a : edge + (b - edge) * (1 - (1 - t) ** 2) - shrink
  const relief =
    s === -1
      ? 0.076 * (1 - smooth(0.02, 0.077, Math.abs(z - EXHAUST)) ** 2) * smooth(0.261, BOTTOM, y)
      : 0

  const cutout = 0.064 * smooth(0.204, 0.181, a) * smooth(0.451, 0.47, y)
  const x = xCurve - cutout
  const angle = PI * 0.5 * smooth(0, 0.89, t)
  const rise = 0.024 * smooth(0.23, BOTTOM, y) * smooth(0.302, 0.65, a) * (1 - blend)
  return V(
    mix(x, JOIN, blend) + d * Math.cos(angle),
    y + relief + rise,
    s * (z + d * Math.sin(angle)),
  )
}

function face(a: number, y: number, s: number, d = 0) {
  const step = 0.015 * smooth(0.343, 0.416, a) * smooth(0.93, 0.748, a)
  return wrap(a, y + step * smooth(0.564, TOP, y), s, d)
}

function roof(s: number, a: number, t: number) {
  const hi = 0.698
  // The longitudinal profile is tangent to the boot and shoulder at its leading edge,
  // then turns down towards the upper edges of the rear lights.
  const start =
    a <= BREAK
      ? backEdge((s * a) / BREAK)
      : a <= hi
        ? backRidge(s, (a - BREAK) / (hi - BREAK))
        : skin(JOIN, mix(0.811, TOP, ((a - hi) / (1 - hi)) ** 2), s)
  const end = face(a, TOP, s).add(V(0.064 * smooth(0.204, 0.181, a), 0, 0))
  const offer = 1 - (1 - t) ** 2.1
  const decline = t * (0.073 + 0.927 * t ** 2.18)
  const exit = face(a, TOP - 0.0005, s)
  const yDelta = (end.y - start.y) * 3.02
  const xSlope = (end.x - exit.x) / (end.y - exit.y)
  const zSlope = (end.z - exit.z) / (end.y - exit.y)
  const endWeight = yDelta * (t * t * t - t * t) * smooth(0.37, 0.53, a)
  const dx = (end.x - start.x) * 2.1
  const leadWeight = dx * t * (1 - t) ** 2 * smooth(0.559, 0.817, a)
  const lipSlope = mix(-0.074, -0.103, smooth(BREAK, hi, a))
  const height = (lipSlope * dx - (end.y - start.y) * 0.073) * t * (1 - t) ** 2

  return V(
    mix(start.x, end.x, offer) + xSlope * endWeight,
    mix(start.y, end.y, decline) + height,
    mix(start.z, end.z, t * t * (3 - 2 * t)) + zSlope * endWeight - 0.066 * s * leadWeight,
  )
}
function metal(body: T.Group, lid: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    const top = (a: number, t: number) => roof(s, a, t)
    const edge = (a: number, y: number, d = 0) => face(a, y, s, d)
    patch(lid, 'Rear lid', f.paint, 70, 45, (u, v) => top(BREAK * u, v), s < 0)
    patch(body, 'Rear deck', f.paint, 72, 45, (u, v) => top(mix(BREAK, 1, u), v), s < 0)
    patch(body, 'Rear deck', f.paint, 82, 2, (u, v) =>
      top(mix(BREAK, 1, u), 0).add(V(0.01 * (v - 0.5), -0.003, -0.003 * s)),
    )
    sweep(body, 'Lid seal', f.seal, 0.00225, (t) => top(BREAK, t), 46)
    sweep(body, 'Finish panel gap', f.seal, 0.0032, (t) => top(BREAK * t, 1).add(V(0.0006, 0, 0)), 80)
    sweep(body, 'Bumper gasket', f.seal, 0.003, (t) => edge(t, APRON, 0.0001), 88)
    const archX = AXLE + Math.sqrt(0.317 ** 2 - (APRON - 0.289) ** 2)
    sweep(
      body,
      'Bumper side return',
      f.seal,
      0.0017,
      (t) => skin(mix(JOIN, archX, t), APRON, s, 0.0007),
      36,
    )
    sweep(
      body,
      'Tail panel break',
      f.seal,
      0.0017,
      (t) => edge(0.602, mix(APRON, 0.548, t), 0.0008),
      20,
    )
    patch(body, 'Rear apron', f.paint, 168, 64, (u, v) => edge(u, mix(BOTTOM, APRON, v)), s > 0)
    patch(body, 'Rear tray', f.dark, 128, 7, (u, v) =>
      edge(u, BOTTOM).lerp(V(JOIN, 0.224, s * 0.73 * u), v),
    )
    // Extra subdivisions sculpt the rounded corners of the US plate recess.
    for (const [a, b, n] of [
      [0, 0.177, 25],
      [0.177, 0.208, 14],
      [0.208, 1, 114],
    ]) {
      patch(
        body,
        'Tail panel',
        f.paint,
        n,
        56,
        (u, v) => edge(mix(a, b, u), mix(APRON, TOP, v)),
        s > 0,
      )
    }
    patch(lid, 'Inner skin', f.dark, 48, 34, (u, v) =>
      top(BREAK * u, v).add(V(-0.011 * v, -0.011 * (1 - 0.77 * v), 0)),
    )
    patch(lid, 'Folded return', f.paint, 48, 3, (u, v) =>
      top(BREAK * u, 1).add(V(-0.012 * v, -0.0026 * v, 0)),
    )
    patch(lid, 'Inner lip', f.paint, 44, 3, (u, v) =>
      top(BREAK, u).add(V(-0.011 * u * v, -0.011 * (1 - 0.77 * u) * v, 0)),
    )
    patch(body, 'Latch sill', f.dark, 73, 4, (u, v) =>
      top(BREAK * u, 1).lerp(V(1.822, 0.639, 0.494 * s * u), v),
    )
    patch(body, 'Latch panel', f.dark, 72, 3, (u, v) => V(1.822, mix(0.639, 0.219, v), 0.494 * s * u))
    patch(body, 'Latch reinforcement', f.dark, 7, 3, (u, v) =>
      V(mix(1.822, 1.805, v), mix(0.639, 0.716, v), 0.495 * s * u),
    )
    patch(body, 'Trunk gutter', f.dark, 44, 3, (u, v) =>
      top(BREAK, u).lerp(V(mix(JOIN, 1.822, u), 0.639, 0.494 * s), v),
    )
    patch(body, 'Carpeted wheel housing', f.dark, 44, 3, (u, v) =>
      V(mix(JOIN, 1.822, u), mix(0.639, 0.215, v), 0.494 * s),
    )
  }
  patch(body, 'Luggage floor', f.dark, 2, 2, (u, v) =>
    V(mix(JOIN, 1.822, u), 0.233, 0.988 * (v - 0.5)),
  )
}
function fluted(name: string, colors: string[], mode: 'grid' | 'dots' | 'bands' = 'grid') {
  const m = mat(0xffffff, 0.136, 0.221)
  m.name = name
  m.map = tex(640, 240, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 240)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    c.fillStyle = g
    c.fillRect(0, 0, 640, 240)
    if (mode === 'dots') {
      for (let j = 0; j < 42; j++) {
        c.fillStyle = '#ffaaa042'
        for (let i = 0; i < 110; i++) c.fillRect(i * 6 + (j % 2) * 3, j * 6, 2, 2)
      }
    } else {
      for (let j = 0; j < 240; j += 5) {
        c.fillStyle = '#17060439'
        c.fillRect(0, j, 640, 1)
        c.fillStyle = '#fff3e337'
        c.fillRect(0, j + 1, 640, 1)
      }
      const step = mode === 'bands' ? 39 : 7
      for (let i = 0; i < 640; i += step) {
        c.fillStyle = '#22080246'
        c.fillRect(i, 0, 2, 240)
        c.fillStyle = '#ffecdc4a'
        c.fillRect(i + 2, 0, 1, 240)
      }
    }
    const shade = c.createLinearGradient(0, 0, 640, 0)
    shade.addColorStop(0, '#0d000051')
    shade.addColorStop(0.09, '#12000007')
    shade.addColorStop(0.89, '#16000008')
    shade.addColorStop(1, '#12000059')
    c.fillStyle = shade
    c.fillRect(0, 0, 640, 240)
  })
  return m
}
// Project lenses to the sculpted quarter. An exponent close to two gives round
// inserts, larger values give the squarer wraparound edges of the outer shells.
function lens(
  g: T.Group,
  title: string,
  m: T.Material,
  place: (a: number, y: number, d: number) => T.Vector3,
  a: number,
  y: number,
  w: number,
  h: number,
  d: number,
  power: number,
  bevel: number,
  tilt = 0,
) {
  const coords = (x: number, q: number, k: number) => {
    const b = Math.max(0, 1 - Math.abs(x) ** power) ** (1 / power)
    return place(a + w * x, y + h * q * b + tilt * x, d + bevel * (1 - q * q) * (1 - x * x) + k)
  }
  patch(g, title, m, 66, 19, (u, v) => coords(Math.sin((u - 0.5) * PI), v * 2 - 1, 0))
  for (const s of [-1, 1]) {
    patch(g, title, m, 66, 2, (u, v) => coords(Math.sin((u - 0.5) * PI), s, -0.0032 * v))
  }
}
function optics(body: T.Group, lid: T.Group, f: Finish) {
  const red = fluted('Stanley • brake and tail glass', [
    '#4c0610',
    '#ac101e',
    '#ad0311',
    '#770308',
    '#51020c',
  ])
  const redRing = fluted('Koito • reverse collar', ['#630815', '#a90e20', '#c51624', '#90050f'])
  const amber = fluted('Stanley • turn indicators', [
    '#512309',
    '#a64d09',
    '#d57b16',
    '#c64708',
    '#511600',
  ])
  const side = fluted('NA • side marker', ['#6a0711', '#c10913', '#a50812', '#710611'], 'dots')
  const reflect = fluted(
    'NA • prismatic reflector',
    ['#690510', '#b70913', '#c3151b', '#6d0715'],
    'dots',
  )
  const reverse = fluted(
    'Stanley • reverse lights',
    ['#66686a', '#c5c6c1', '#f8faf6', '#c3c2b8', '#63666b'],
    'bands',
  )
  const third = fluted('NA • center high-mounted stop lamp', [
    '#620712',
    '#be0713',
    '#a30317',
    '#4b0209',
  ])
  red.emissive.setHex(0xff0b07)
  red.emissiveMap = tex(640, 256, (c) => {
    const g = c.createRadialGradient(279, 102, 0, 286, 108, 144)
    g.addColorStop(0, '#fff9e1')
    g.addColorStop(0.31, '#ffe1bf')
    g.addColorStop(0.73, '#b82c19')
    g.addColorStop(1, '#38150d')
    c.fillStyle = g
    c.fillRect(0, 0, 640, 256)
    c.fillStyle = '#4c010336'
    for (let i = 0; i < 256; i += 6) c.fillRect(0, i, 640, 2)
  })
  third.emissive.setHex(0xff0505)
  third.emissiveMap = third.map
  side.emissive.setHex(0xff0805)
  const halo = haloTexture(),
    glows: T.Sprite[] = []
  const bezel = mat(0x2e1114, 0.43, 0.252)
  for (const s of [-1, 1]) {
    const at = (a: number, y: number, d: number) => wrap(a, y, s, d)
    lens(
      body,
      'Lamp rubber surround',
      f.seal,
      at,
      0.564,
      0.573,
      0.214,
      0.081,
      0.004,
      2.76,
      0.004,
      -0.003,
    )
    lens(body, 'Lamp bezel', bezel, at, 0.564, 0.573, 0.211, 0.078, 0.007, 2.76, 0.003, -0.003)
    lens(body, 'Tail lens', red, at, 0.564, 0.573, 0.207, 0.075, 0.0096, 2.72, 0.006, -0.003)
    lens(body, 'Turn border', bezel, at, 0.666, 0.572, 0.071, 0.05, 0.017, 2.23, 0.001, -0.003)
    lens(body, 'Turn lens', amber, at, 0.666, 0.572, 0.068, 0.047, 0.019, 2.21, 0.004, -0.003)
    lens(body, 'Reverse surround', bezel, at, 0.429, 0.574, 0.052, 0.052, 0.017, 2, 0.001)
    lens(body, 'Reverse reflector', redRing, at, 0.429, 0.574, 0.0505, 0.0505, 0.0187, 2, 0.003)
    lens(body, 'Reverse bezel', f.seal, at, 0.429, 0.574, 0.035, 0.035, 0.022, 2, 0.001)
    lens(body, 'Reverse lens', reverse, at, 0.429, 0.574, 0.0325, 0.0325, 0.024, 2, 0.003)
    lens(body, 'Marker surround', bezel, at, 0.927, 0.346, 0.042, 0.02, 0.0015, 3.74, 0.004)
    lens(body, 'Marker', side, at, 0.927, 0.346, 0.0405, 0.018, 0.0045, 3.74, 0.003)
    lens(body, 'Marker reflector', reflect, at, 0.943, 0.346, 0.014, 0.0165, 0.0078, 4, 0.001)
    for (const q of [-1, 1]) {
      oval(
        body,
        'Marker screw',
        f.dark,
        at(0.927 + 0.032 * q, 0.346, 0.0082),
        0.003,
        0.003,
        0.002,
        10,
      )
    }
    const g = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xff120c,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    g.position.copy(at(0.542, 0.576, 0.029))
    g.scale.set(0.323, 0.268, 0.142)
    body.add(g)
    glows.push(g)
  }
  const under = (z: number, y: number, d: number) => {
    const q = (0.828 - y) / 0.192
    let t = q ** 0.333
    for (let i = 0; i < 4; i++) {
      const point = roof(1, Math.abs(z), t)
      t -= ((point.y - y) * 0.0001) / (roof(1, Math.abs(z), t + 0.0001).y - point.y)
    }
    const p = roof(z > 0 ? 1 : -1, Math.abs(z), t)
    p.x += d
    p.z = z
    return p
  }
  lens(lid, 'Brake light seal', f.seal, under, 0, 0.693, 0.078, 0.017, 0.0018, 3.8, 0.0018)
  lens(lid, 'High-mounted brake light', third, under, 0, 0.693, 0.076, 0.015, 0.0042, 3.8, 0.002)
  return (braking: boolean, lit: boolean) => {
    red.emissiveIntensity = braking ? 3.87 : lit ? 0.861 : 0
    third.emissiveIntensity = braking ? 4.6 : 0
    side.emissiveIntensity = lit ? 0.243 : 0
    for (const g of glows) {
      g.visible = braking || lit
      g.material.opacity = braking ? 0.68 : 0.23
    }
  }
}
function registration(body: T.Group, f: Finish) {
  const plate = mat(0xffffff, 0.116, 0.364)
  plate.name = 'California • NA6 MX5'
  plate.map = tex(1200, 600, (c) => {
    c.fillStyle = '#f2f0dc'
    c.fillRect(0, 0, 1200, 600)
    c.lineWidth = 6
    c.strokeStyle = '#d7d2c7'
    c.beginPath()
    c.roundRect(15, 15, 1170, 570, 37)
    c.stroke()
    c.textAlign = 'center'
    c.fillStyle = '#be2b29'
    c.font = 'bold 87px Arial'
    c.fillText('CALIFORNIA', 600, 112, 570)
    c.fillStyle = '#113d6d'
    c.font = 'bold 61px Arial'
    c.fillText('JUL', 139, 106)
    c.fillStyle = '#ebbe28'
    c.fillRect(987, 46, 144, 85)
    c.fillStyle = '#182e40'
    c.fillText('90', 1058, 110)
    c.fillStyle = '#16356a'
    c.font = 'bold 420px Arial'
    for (const [i, char] of [...'NA6MX5'].entries())
      c.fillText(char, 148 + i * 164 + Number(i >= 3) * 84, 478, 142)
    c.font = 'bold 36px Arial'
    c.fillText('THE GOLDEN STATE', 600, 558)
  })
  plate.emissiveMap = plate.map
  plate.emissive.setHex(0xffe7b9)
  const holder = new T.Group()
  holder.position.set(1.861, 0.545, 0)
  holder.rotation.z = -0.086
  body.add(holder)
  add(holder, 'Plate frame', new RoundedBoxGeometry(0.012, 0.157, 0.314, 3, 0.005), f.seal)
  patch(holder, 'US plate', plate, 5, 3, (u, v) => V(0.0065, 0.1524 * (v - 0.5), 0.3048 * (0.5 - u)))
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      oval(
        holder,
        'Plate screw',
        f.chrome,
        V(0.008, 0.062 * k, 0.089 * s),
        0.0025,
        0.0043,
        0.0043,
        12,
      )
    }
    const g = new T.Group()
    body.add(g)
    g.position.set(1.88, 0.552, 0.18 * s)
    g.rotation.y = 0.219 * s
    add(g, 'Plate lamp seal', new RoundedBoxGeometry(0.041, 0.086, 0.013, 3, 0.006), f.dark)
    add(
      g,
      'Plate lamp',
      new RoundedBoxGeometry(0.034, 0.073, 0.008, 2, 0.003),
      f.chrome,
      0,
      0,
      -0.005 * s,
    )
  }
  const barrel = face(0.312, 0.578, -1, 0.002)
  oval(body, 'Boot lock surround', f.chrome, barrel, 0.0035, 0.013, 0.013, 24)
  oval(body, 'Boot lock', f.dark, barrel.clone().add(V(0.0025, 0, 0)), 0.003, 0.009, 0.009, 24)
  add(
    body,
    'Key slot',
    new T.BoxGeometry(0.002, 0.012, 0.0019),
    f.seal,
    barrel.x + 0.005,
    barrel.y,
    barrel.z,
  )
  return plate
}
function badges(body: T.Group, f: Finish) {
  const enamel = mat(0xffffff, 0.232, 0.386)
  enamel.name = 'Miata • MX-5 script plate'
  enamel.map = tex(1110, 330, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 330)
    g.addColorStop(0, '#f8fbff')
    g.addColorStop(0.3, '#a7b5be')
    g.addColorStop(0.48, '#737a81')
    g.addColorStop(0.54, '#a7abb4')
    g.addColorStop(1, '#eff7fc')
    c.fillStyle = g
    c.fillRect(0, 0, 1110, 330)
    c.scale(2.8, 2.8)
    c.translate(17, 7)
    c.fillStyle = '#16181e'
    c.fill(
      new Path2D(
        'M0 36 Q38 -3 81 2 Q89 2 96 9 Q116 0 137 0 Q155 1 154 13 L153 40 L161 61 Q167 74 149 70 Q127 64 125 40 L125 15 Q115 11 98 24 L96 42 Q94 55 88 58 L76 58 Q66 46 70 15 Q45 23 26 43 L15 45Z',
      ),
    )
    c.fill(
      new Path2D(
        'M164 18 L186 17 Q175 48 194 60 L188 70 Q154 70 164 18 M173 6 Q180 0 193 4 Q189 16 171 13Z',
      ),
    )
    c.fill(
      new Path2D(
        'M230 24 L251 22 Q244 41 258 60 L244 64 L229 51 C211 74 174 53 200 33 Q208 23 230 24 M226 37 Q202 35 216 50 L229 42Z',
      ),
      'evenodd',
    )
    c.fill(
      new Path2D(
        'M237 6 L259 7 L263 21 L281 19 L285 30 L267 33 Q280 58 301 63 Q287 77 265 61 L246 33 L233 34 L229 24 L242 23Z',
      ),
    )
    c.fill(
      new Path2D(
        'M322 28 L340 26 Q345 45 367 60 L351 65 L330 53 Q286 69 282 42 Q282 23 322 28 M323 39 Q298 34 305 49 L327 45Z',
      ),
      'evenodd',
    )
    c.font = 'bold 23px Arial'
    c.textAlign = 'center'
    c.fillText('MAZDA MX-5', 183, 98)
  })
  const p = face(0.289, 0.491, 1, 0.003)
  const block = add(
    body,
    'Miata script bezel',
    new RoundedBoxGeometry(0.007, 0.034, 0.115, 3, 0.003),
    f.chrome,
    p.x,
    p.y,
    p.z,
  )
  block.rotation.z = -0.139
  block.rotation.y = -0.043
  patch(block, 'Miata script', enamel, 3, 3, (u, v) =>
    V(0.0038, (v - 0.5) * 0.031, (0.5 - u) * 0.111),
  )
  const emblem = mat(0xffffff, 0.417, 0.211)
  emblem.name = 'Mazda • eighties wordmark'
  const glyph =
    'M1 26V3H25Q34 3 34 11V26H26V13Q26 9 20 10V26H12V10H8V26Z M36 3H53Q60 3 60 10V26H42C32 26 32 12 42 12H53Q53 9 50 9H36ZM43 17Q40 20 44 20H53V17Z M61 3H85V9L72 20H85V26H61V20L74 9H61ZM104 0H112V26H94Q86 26 86 18V11Q86 4 93 4H104ZM104 10H96Q93 11 94 16Q94 20 98 20H104Z M114 3H131Q138 3 138 10V26H120C110 26 110 12 120 12H131Q131 9 128 9H114ZM121 17Q118 20 122 20H131V17Z'
  emblem.map = tex(1120, 256, (c) => {
    c.scale(8, 8)
    c.fillStyle = '#1a1c1f'
    const path = new Path2D(glyph)
    c.save()
    c.translate(0, 3)
    c.fill(path, 'evenodd')
    c.restore()
    const g = c.createLinearGradient(0, 0, 0, 26)
    g.addColorStop(0, '#e5effb')
    g.addColorStop(0.43, '#fdfdfb')
    g.addColorStop(0.5, '#95948f')
    g.addColorStop(1, '#e8f1f9')
    c.fillStyle = g
    c.fill(path, 'evenodd')
  })
  emblem.alphaTest = 0.45
  patch(body, 'Mazda chrome letters', emblem, 33, 8, (u, v) =>
    face(0.231 + 0.123 * u, 0.475 + 0.029 * v, -1, 0.005),
  )
}

function fittings(body: T.Group, f: Finish) {
  const metal = mat(0x645c56, 0.673, 0.437)
  const steel = mat(0xacacab, 0.86, 0.24)
  const soot = mat(0x070606, 0.071, 0.816)
  const tube = (u: number, x: number, d: number) => {
    const a = PI * 2 * u,
      r = 0.037 + d
    return V(x, 0.183 + r * Math.sin(a) + 0.011 * (1.978 - x), -EXHAUST + r * Math.cos(a))
  }
  patch(body, 'Exhaust tip', metal, 56, 5, (u, v) => tube(u, mix(1.713, 1.946, v), 0.002 * v))
  patch(body, 'Rolled edge', steel, 56, 8, (u, v) =>
    tube(u, 1.946 + 0.002 * Math.sin(PI * v), 0.002 - 0.005 * v),
  )
  patch(body, 'Tailpipe inside', soot, 56, 4, (u, v) => tube(u, mix(1.946, 1.796, v), -0.003))
  patch(body, 'Exhaust baffle', soot, 56, 2, (u, v) =>
    tube(u, 1.796, -0.003).lerp(V(1.759, 0.171, -EXHAUST), v),
  )
  add(
    body,
    'Silencer',
    new RoundedBoxGeometry(0.232, 0.146, 0.924, 4, 0.067),
    metal,
    1.702,
    0.188,
    -0.097,
  )
  const base = roof(-1, 0.624, 0.078).add(V(0, 0.003, 0))
  oval(body, 'Radio gasket', f.seal, base, 0.023, 0.009, 0.023, 26)
  oval(body, 'Radio trim', steel, base.clone().add(V(0, 0.006, 0)), 0.016, 0.007, 0.016, 24)
  const pole = (t: number) => base.clone().add(V(0.057 * t, 0.718 * t, -0.007 * t))
  sweep(body, 'Antenna', f.dark, 0.002, (t) => pole(t), 28)
  sweep(body, 'Antenna mount', f.dark, 0.007, (t) => pole(0.032 * t), 12)
  oval(body, 'Mast cap', f.dark, pole(1), 0.0036, 0.0064, 0.0036, 14)
}
export function createTail(body: T.Group, f: Finish, deckPanel: T.Group) {
  metal(body, deckPanel, f)
  const lights = optics(body, deckPanel, f)
  const plate = registration(body, f)
  fittings(body, f)
  badges(body, f)
  function tailLights(brake: boolean, running: boolean) {
    lights(brake, running)
    plate.emissiveIntensity = running ? 0.469 : 0
  }
  tailLights(false, false)
  return { tailLights }
}
