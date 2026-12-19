import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { side, top, hatchZ } from './shape'
import {
  add,
  mat,
  patch,
  sweep,
  trace,
  tex,
  V,
  haloTexture,
  PI,
  mix,
  smooth,
  spline,
  oval,
  type Finish,
} from './geometry'

// White passenger-car registration, painted with paths to avoid local font dependencies.
export function plateMaterial() {
  const plate = mat(0xfffef2, 0.13, 0.34)
  plate.name = 'Yokohama 33 · 19-88'
  plate.map = tex(1024, 512, (c) => {
    c.fillStyle = '#f4f5ec'
    c.fillRect(0, 0, 1024, 512)
    c.lineWidth = 7
    c.strokeStyle = '#b4b8ad'
    c.beginPath()
    c.roundRect(11, 11, 1002, 490, 30)
    c.stroke()
    c.fillStyle = c.strokeStyle = '#124832'
    c.lineWidth = 10
    c.lineJoin = 'round'
    c.lineCap = 'round'
    // 横浜
    c.stroke(
      new Path2D(
        'M226 84H271 M249 42V185 M246 85L221 151 M251 97L271 124 M276 64H359 M293 44V83 M338 44V83 M272 83H363 M316 83V154 M280 101H352V154H280Z M280 127H352 M300 165L273 182 M333 165L360 182',
      ),
    )
    c.stroke(
      new Path2D(
        'M404 48L426 61 M399 90L422 103 M402 178L426 130 M519 44L453 59V139 M453 90H527 M501 90V139 M434 139H531 M465 156L435 183 M501 156L529 183',
      ),
    )
    const three = 'M0 16C12 -4 59 -4 70 15Q84 49 44 58C81 60 88 111 62 123Q25 139 1 114'
    for (const x of [587, 700]) {
      c.save()
      c.translate(x, 54)
      c.lineWidth = 17
      c.stroke(new Path2D(three))
      c.restore()
    }
    c.lineWidth = 17
    c.stroke(
      new Path2D('M76 310Q139 322 203 289 M118 254Q148 326 186 358Q94 331 87 385Q83 430 178 425'),
    )
    c.lineWidth = 30
    c.stroke(new Path2D('M273 269L324 229V442 M600 338H654'))
    c.beginPath()
    c.roundRect(430, 229, 108, 104, 42)
    c.moveTo(538, 282)
    c.lineTo(538, 382)
    c.bezierCurveTo(538, 445, 467, 460, 435, 421)
    c.stroke()
    for (const x of [700, 868]) {
      c.beginPath()
      c.roundRect(x, 229, 102, 94, 42)
      c.moveTo(x, 378)
      c.roundRect(x - 5, 324, 112, 118, 42)
      c.stroke()
    }
  })
  return plate
}
function raceMaterial() {
  const m = mat(0xffffff, 0.25, 0.34)
  m.name = 'RALLIART'
  m.map = tex(1024, 512, (c) => {
    c.fillStyle = '#111317'
    c.fillRect(0, 0, 1024, 512)
    c.strokeStyle = '#737479'
    c.lineWidth = 8
    c.strokeRect(15, 15, 994, 482)
    c.fillStyle = 'white'
    c.textAlign = 'left'
    c.font = '900 148px Arial'
    c.fillText('RALLI', 41, 305, 389)
    c.fillText('ART', 678, 305, 310)
    for (let k = 0; k < 8; k++) {
      c.fillStyle = k < 4 ? '#ed2011' : '#fca409'
      c.fillRect(450 + k * 27, 200, 19, 105)
    }
    c.font = 'bold 44px Arial'
    c.textAlign = 'center'
    c.fillStyle = '#c8c9ce'
    c.fillText('M I T S U B I S H I    M O T O R S', 512, 392)
  })
  return m
}
const JOIN = 1.775,
  LIMIT = 0.915,
  BOUND = 0.64
const STATIONS = [
  [0.191, 2.023],
  [0.232, 2.058],
  [0.268, 2.109],
  [0.282, 2.135],
  [0.302, 2.152],
  [0.421, 2.176],
  [0.466, 2.184],
  [0.481, 2.184],
  [0.501, 2.171],
  [0.516, 2.165],
  [0.541, 2.156],
  [0.566, 2.129],
  [0.579, 2.104],
  [0.589, 2.091],
  [0.603, 2.083],
  [0.632, 2.078],
  [0.688, 2.071],
  [0.82, 2.049],
  [0.861, 2.042],
  [0.898, 2.029],
  [0.915, 2.023],
]
function contour(a: number, y: number, s: number, d = 0) {
  const b = 0.706,
    q = Math.min(1, a / b),
    t = Math.max(0, (a - b) / (1 - b))
  const r = Math.abs(side(JOIN, y, 1).z)
  // Flat rear panel tapers into tightly rounded corners and a long wraparound end.
  const z = a < b ? a : b + (r - b) * (1 - (1 - t) ** 4.42)
  const f = 0.034 * t + 0.966 * t ** 2.56
  const pad = 0.015 * smooth(0.43, 0.446, y) * smooth(0.497, 0.483, y) * smooth(0.78, 0.725, a)
  const shoulder = y + 0.015 * smooth(0.852, LIMIT, y) * (1 - q * q)
  const relief = smooth(0.018, 0.102, Math.abs(z - 0.522))
  const rise = s === -1 ? 0.018 * (1 - relief) : 0
  const baseRise =
    0.083 * smooth(0.595, 0.191, y) * smooth(0.783, 0.418, a) + rise * smooth(0.374, 0.191, y)
  const round = smooth(0, 0.553, t)
  const theta = (PI / 2) * round
  const x = mix(spline(STATIONS, y) - 0.009 * q * q + pad, JOIN, f) + d * Math.cos(theta)
  return V(x, shoulder + baseRise, s * (z + d * Math.sin(theta)))
}
function bodywork(body: T.Group, hatch: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    const edge = (u: number, y: number, d = 0) => contour(u, y, s, d)
    const band = (g: T.Group, a: number, b: number, y0: number, y1: number, n: number, h: number) => {
      patch(
        g,
        'Starion • rear fascia',
        f.paint,
        n,
        h,
        (u, v) => edge(mix(a, b, u), mix(y0, y1, v)),
        s > 0,
      )
    }
    band(body, 0, 1, 0.191, 0.604, 94, 73)
    band(body, 0, 1, 0.604, 0.842, 85, 20)
    band(body, BOUND, 1, 0.842, LIMIT, 45, 8)
    band(hatch, 0, BOUND, 0.842, LIMIT, 56, 7)
    const deck = (a: number, u: number) => {
      const v = a <= BOUND ? a : mix(BOUND, 0.765, (a - BOUND) / (1 - BOUND))
      return top(JOIN, s * v).lerp(edge(a, LIMIT), u)
    }
    patch(body, 'Shoulder', f.paint, 40, 18, (u, v) => deck(mix(BOUND, 1, u), v), s < 0)
    patch(hatch, 'Liftback outer steel', f.paint, 56, 18, (u, v) => deck(BOUND * u, v), s < 0)
    sweep(body, 'Bumper reveal', f.seal, 0.003, (t) => edge(t, 0.59, 0.0013), 95)
    sweep(body, 'Bumper end', f.dark, 0.002, (t) => edge(0.922, mix(0.241, 0.589, t), 0.001), 31)
    sweep(body, 'Moulding', f.paint, 0.003, (t) => edge(mix(0.78, 1, t), 0.511, 0.001), 38)
    sweep(hatch, 'Liftback seam', f.seal, 0.003, (t) => deck(BOUND, t), 30)
    sweep(body, 'Tail seam', f.seal, 0.002, (t) => edge(t, 0.841, 0.001), 72)
    sweep(hatch, 'Shoulder gap', f.seal, 0.002, (t) => edge(BOUND, mix(0.841, LIMIT, t), 0.001), 16)
    patch(body, 'Rear threshold', f.dark, 40, 4, (u, v) =>
      edge(BOUND * u, 0.84).lerp(V(1.873, 0.826, 0.637 * s * u), v),
    )
    patch(body, 'Flange', f.paint, 32, 4, (u, v) =>
      deck(BOUND, u).lerp(V(mix(JOIN, 1.978, u), 0.837, BOUND * s), v),
    )
    patch(hatch, 'Hatch liner', f.dark, 42, 3, (u, v) =>
      edge(BOUND * u, 0.842).lerp(V(JOIN, 0.92 - 0.015 * u * u, 0.634 * s * u), v),
    )
    patch(hatch, 'Rolled lip', f.paint, 18, 4, (u, v) =>
      deck(BOUND, u).lerp(V(mix(JOIN, 2.03, u), mix(0.905, 0.842, u), BOUND * s), v),
    )
    patch(body, 'Rear valance pan', f.dark, 78, 4, (u, v) =>
      edge(u, 0.191).lerp(V(JOIN, 0.193, 0.75 * s * u), v),
    )
  }
}
function lenses() {
  const m = mat(0xffffff, 0.145, 0.279)
  m.name = 'Starion • fluted ruby lenses'
  m.map = tex(1536, 512, (c) => {
    // JDM 1988 lamp comb. Three bands, smoked reverse window and amber corner.
    c.fillStyle = '#210810'
    c.fillRect(0, 0, 1536, 512)
    function field(x: number, y: number, w: number, h: number, colors: string[]) {
      const tint = c.createLinearGradient(0, y, 0, y + h)
      colors.forEach((value, i) => tint.addColorStop(i / (colors.length - 1), value))
      c.fillStyle = tint
      c.fillRect(x, y, w, h)
      for (let i = x + 2; i < x + w; i += 7) {
        c.fillStyle = '#0a05134a'
        c.fillRect(i, y, 2, h)
        c.fillStyle = '#ffffff39'
        c.fillRect(i + 2, y, 1, h)
      }
      for (let j = y + 1; j < y + h; j += 10) {
        c.fillStyle = '#1c070b57'
        c.fillRect(x, j, w, 2)
        c.fillStyle = '#ffffff39'
        c.fillRect(x, j + 3, w, 1.3)
      }
      const bg = c.createRadialGradient(
        x + w * 0.49,
        y + h * 0.5,
        1,
        x + w * 0.49,
        y + h * 0.5,
        w * 0.57,
      )
      bg.addColorStop(0, '#fff9cf27')
      bg.addColorStop(1, '#0e090d40')
      c.fillStyle = bg
      c.fillRect(x, y, w, h)
    }
    const red = ['#5b010c', '#a80319', '#d30b1d', '#bb0011', '#7a0714']
    const reverse = ['#49484c', '#adaeb1', '#e4e4d8', '#b3a89c', '#635c51']
    const amber = ['#602609', '#c04706', '#ff7e0c', '#cf4504', '#8e2a02']
    for (let i = 0; i < 3; i++) {
      const y = i * 171
      field(0, y, 303, 169, i === 2 ? reverse : red)
      field(307, y, 356, 169, red)
      field(665, y, 302, 169, i === 2 ? ['#960b1f', '#df0b19', '#d9031a'] : red)
      field(970, y, 566, 169, amber)
    }
  })
  m.emissive.setHex(0xff3221)
  m.emissiveMap = tex(512, 192, (c) => {
    c.fillStyle = 'black'
    c.fillRect(0, 0, 512, 192)
    c.globalCompositeOperation = 'lighter'
    for (const [x, r] of [
      [52, 79],
      [162, 104],
      [266, 93],
    ]) {
      const grad = c.createRadialGradient(x, 91, r * 0.08, x, 91, r)
      grad.addColorStop(0, '#ffbcb2')
      grad.addColorStop(0.36, '#c84535')
      grad.addColorStop(1, '#0d0000')
      c.fillStyle = grad
      c.fillRect(0, 0, 321, x === 52 ? 129 : 192)
    }
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = 'black'
    c.fillRect(0, 128, 103, 64)
    c.fillStyle = '#0000004a'
    for (let j = 0; j < 192; j += 4) c.fillRect(0, j, 320, 1)
    for (let i = 0; i < 320; i += 4) c.fillRect(i, 0, 1, 192)
  })
  return m
}
function tailPanel(body: T.Group, f: Finish, m: T.MeshStandardMaterial) {
  for (const s of [1, -1]) {
    const panel = (a: number, y: number, d = 0.009) => contour(a, y, s, d)
    const wrap = (u: number, v: number, amount = 0.011) => {
      const bound = 0.879 - 0.006 * (2 * v - 1) ** 8
      return panel(mix(0.322, bound, u), mix(0.619, 0.816, v), amount + 0.003 * Math.sin(v * PI))
    }
    patch(body, 'Tail light body', f.seal, 95, 11, (u, v) =>
      panel(u * 0.887, mix(0.608, 0.835, v), 0.006),
    )
    const lens = patch(body, 'Starion tail light', m, 78, 22, wrap)
    const uv = lens.geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i)
      uv.setX(i, u < 0.659 ? u * 0.958 : mix(0.631, 1, (u - 0.659) / 0.341))
    }
    for (const v of [0, 1 / 3, 2 / 3, 1]) {
      const g = v === 1 || v === 0
      sweep(body, 'Lens separator', f.dark, g ? 0.005 : 0.0035, (t) => wrap(t, v, 0.014), 88)
    }
    for (const u of [0, 0.187, 0.664, 1]) {
      sweep(
        body,
        'Lens border',
        f.seal,
        u === 1 || u === 0 ? 0.004 : 0.002,
        (t) => wrap(u, t, 0.014),
        18,
      )
    }
    for (const v of [0, 1]) {
      const y = v === 1 ? 0.835 : 0.609
      const wall = (u: number, k: number) => panel(0.887 * u, y, k * 0.009)
      patch(body, 'Lamp surround', f.seal, 72, 3, wall)
    }
    patch(body, 'Lens end', f.seal, 3, 14, (u, v) => panel(0.886, mix(0.609, 0.834, v), 0.008 * u))
    const slat = mat(0x222025, 0.285, 0.354)
    slat.name = 'Black tail reflector'
    for (let i = 0; i < 3; i++) {
      const face = (u: number, v: number) =>
        panel(mix(0.192, 0.313, u), 0.619 + 0.066 * i + 0.062 * v, 0.01 + 0.004 * Math.sin(PI * v))
      patch(body, 'Reverse light housing', slat, 8, 6, face)
      sweep(body, 'Trim light', f.dark, 0.0023, (t) => face(t, 0), 8)
    }
    oval(body, 'Retainer', f.chrome, panel(0.246, 0.801, 0.015), 0.004, 0.006, 0.006, 12)
  }
}
function deckBadge(hatch: T.Group) {
  const m = mat(0xffffff, 0.374, 0.294)
  m.name = 'STARION GSR-VR'
  m.map = tex(1024, 108, (c) => {
    c.textAlign = 'left'
    c.font = '900 94px Arial'
    c.lineWidth = 8
    c.lineJoin = 'round'
    c.strokeStyle = '#1d2025'
    c.fillStyle = '#fff'
    c.save()
    c.translate(0, 36)
    c.scale(1, 0.58)
    c.strokeText('STARION', 8, 99, 530)
    c.fillText('STARION', 8, 99, 530)
    c.restore()
    c.font = '900 italic 104px Arial'
    c.strokeText('GSR-VR', 532, 94, 483)
    c.fillText('GSR-VR', 532, 94, 483)
  })
  m.alphaTest = 0.38
  patch(hatch, 'Starion badge', m, 45, 5, (u, v) =>
    contour(mix(0.315, 0.623, u), mix(0.859, 0.892, v), -1, 0.0038),
  )
}
function spoiler(body: T.Group, hatch: T.Group, f: Finish) {
  // Upper lip and recessed rear face, joined to two fixed outer fins.
  const outline = [
    [0, 1.781, 0.937],
    [0.12, 1.847, 0.945],
    [0.29, 1.981, 0.971],
    [0.472, 2.083, 1.004],
    [0.493, 2.093, 1.005],
    [0.508, 2.094, 0.997],
    [0.553, 2.074, 0.98],
    [0.653, 2.046, 0.947],
    [0.769, 2.036, 0.918],
    [0.841, 2.029, 0.901],
    [1, 1.781, 0.915],
  ]
  const rim = (z: number, t: number) => {
    const x = spline(outline, t)
    const y = spline(outline, t, 2) + (0.01 - 0.027 * (Math.abs(z) / 0.761) ** 2)
    return V(x - 0.009 * (z / 0.762) ** 2, y, z)
  }
  patch(hatch, 'Hatch spoiler', f.paint, 74, 58, (u, v) => rim(mix(-BOUND, BOUND, u), v))
  for (const s of [-1, 1]) {
    const corner = (u: number, t: number) => {
      const w = mix(BOUND, 0.761, u)
      const p = rim(s * w, t)
      p.y -= 0.005 * u ** 6
      p.x -= 0.011 * u ** 8
      return p
    }
    patch(body, 'Outer fin', f.paint, 12, 56, corner)
    for (const u of [0, 1]) {
      const o = corner(u, 0.37)
      patch(body, 'Fin cap', f.paint, 3, 58, (q, t) => corner(u, t).lerp(V(1.937, 0.933, o.z), q))
    }
    patch(hatch, 'Spoiler end', f.paint, 2, 58, (q, t) =>
      rim(s * (BOUND - 0.001), t).lerp(V(1.937, 0.933, s * (BOUND - 0.001)), q),
    )
    sweep(body, 'Wing seam', f.seal, 0.002, (t) => corner(0, t), 68)
    const rib = (u: number, v: number) => {
      const start = 1.248
      const x = mix(start, JOIN, u)
      const d = smooth(0, 0.19, u)
      const w = mix(hatchZ(x) + 0.008, 0.747 + 0.014 * u, v)
      const p = top(x, w * s)
      p.y += 0.002 + d * (0.01 + 0.017 * u) * Math.min(1, 5.5 * (1 - v), v * 9)
      return p
    }
    patch(body, 'Outer fin extension', f.paint, 55, 13, rib)
    sweep(body, 'Fin seal', f.dark, 0.0019, (t) => rib(t, 1), 55)
    patch(body, 'Wing transition', f.paint, 12, 4, (u, v) => rib(1, u).lerp(corner(u, 0.043), v))
    for (const a of [0, 1]) {
      patch(body, 'Fin return', f.paint, 5, 3, (u, v) => {
        const p = rib(1, a).lerp(corner(a, 0.043), u)
        p.y -= 0.031 * v
        return p
      })
    }
  }
  const frame = new RoundedBoxGeometry(0.016, 0.048, 0.174, 2, 0.006)
  const red = mat(0x871521, 0.21, 0.24)
  red.name = 'High mount brake light'
  red.emissive.setHex(0xff0301)
  const redBox = new RoundedBoxGeometry(0.014, 0.037, 0.166, 2, 0.004)
  add(hatch, 'Brake housing', frame, f.seal, 2.061, 0.967, 0).rotation.z = -0.59
  add(hatch, 'Upper lens', redBox, red, 2.067, 0.962, 0).rotation.z = -0.59
  for (const s of [-1, 1])
    oval(hatch, 'Lens bolt', f.chrome, V(2.074, 0.958, 0.074 * s), 0.002, 0.003, 0.003, 10)
  deckBadge(hatch)
  return red
}

function registration(body: T.Group, f: Finish) {
  const normal = plateMaterial(),
    sport = raceMaterial()
  const mount = new T.Group()
  mount.name = 'Plate holder'
  mount.rotation.z = 0.162
  mount.position.set(2.084, 0.721, 0)
  body.add(mount)
  add(mount, 'Plate frame', new RoundedBoxGeometry(0.018, 0.188, 0.362, 2, 0.012), f.dark)
  const plaque = patch(mount, 'Registration', normal, 16, 6, (u, v) =>
    V(0.01, 0.165 * (v - 0.5), 0.33 * (0.5 - u)),
  )
  plaque.userData.dynamic = true
  for (const s of [1, -1]) {
    oval(mount, 'Plate mount', f.chrome, V(0.011, 0.062, 0.107 * s), 0.006, 0.009, 0.009, 16)
    oval(mount, 'Plate fastener', f.seal, V(0.017, 0.062, 0.107 * s), 0.001, 0.003, 0.003, 8)
  }
  for (const m of [normal, sport]) {
    m.emissiveMap = m.map
    m.emissive.setHex(0xfff5da)
  }
  function setPlate(on: boolean) {
    plaque.material = on ? sport : normal
  }
  function light(lit: boolean) {
    normal.emissiveIntensity = sport.emissiveIntensity = lit ? 0.464 : 0
  }
  return { setPlate, light }
}
function undercarriage(body: T.Group, f: Finish) {
  const steel = mat(0xb6b2ab, 0.828, 0.304)
  steel.name = 'Twin exhausts'
  const housing = mat(0x292830, 0.624, 0.491)
  add(
    body,
    'Fuel tank',
    new RoundedBoxGeometry(0.596, 0.21, 0.884, 3, 0.07),
    housing,
    1.677,
    0.259,
    0.137,
  )
  add(
    body,
    'Muffler',
    new RoundedBoxGeometry(0.396, 0.138, 0.255, 5, 0.068),
    housing,
    1.777,
    0.226,
    -0.524,
  )
  for (const s of [-1, 1]) {
    const z = -0.517 + s * 0.048
    const tube = (r: number, x: number, t: number) => {
      const y = 0.184 + r * Math.cos(t * 2 * PI) + 0.042 * (2.174 - x)
      return V(x, y, z + r * Math.sin(2 * PI * t))
    }
    patch(body, 'Rolled chrome tip', steel, 40, 4, (u, v) => tube(0.039, mix(1.905, 2.179, v), u))
    patch(body, 'Exhaust lip', f.chrome, 40, 5, (u, v) =>
      tube(0.039 - 0.004 * v, 2.179 + 0.002 * Math.sin(v * PI), u),
    )
    patch(body, 'Exhaust throat', f.seal, 40, 4, (u, v) => tube(0.035, mix(2.179, 1.971, v), u))
    patch(body, 'Exhaust core', f.seal, 40, 2, (u, v) => tube(0.036 * v, 1.976, u))
    sweep(
      body,
      'Tank strap',
      f.dark,
      0.012,
      (t) => V(1.738 - 0.289 * Math.cos(t * PI), 0.25 - 0.097 * Math.sin(t * PI), 0.128 + s * 0.288),
      33,
    )
  }
  trace(
    body,
    'Tow point',
    housing,
    0.009,
    [V(1.976, 0.301, 0.486), V(2.044, 0.253, 0.486), V(1.977, 0.214, 0.486), V(1.918, 0.258, 0.486)],
    8,
    true,
  )
}
export function createTail(body: T.Group, hatch: T.Group, f: Finish) {
  bodywork(body, hatch, f)
  const glass = lenses()
  tailPanel(body, f, glass)
  const topBrake = spoiler(body, hatch, f)
  const { setPlate, light } = registration(body, f)
  undercarriage(body, f)
  const sideLamp = mat(0x6c0712, 0.22, 0.248)
  sideLamp.name = 'Starion tail marker'
  sideLamp.emissive.setHex(0xdc0401)
  const halo = haloTexture()
  const glows: T.Sprite[] = []
  for (const s of [1, -1]) {
    const at = (u: number, v: number) => contour(mix(0.974, 0.931, u), 0.473 + 0.042 * v, s, 0.004)
    patch(body, 'Tail marker', sideLamp, 8, 7, at)
    for (const i of [0, 1]) {
      sweep(body, 'Tail marker seal', f.dark, 0.003, (t) => at(i, t), 10)
      sweep(body, 'Tail marker seal', f.dark, 0.003, (t) => at(t, i), 10)
    }
    const flare = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xff1911,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    flare.position.copy(contour(0.512, 0.727, s, 0.033))
    flare.scale.set(0.594, 0.292, 0.24)
    body.add(flare)
    glows.push(flare)
  }
  function tailLights(brake: boolean, lit: boolean) {
    light(lit)
    glass.emissiveIntensity = brake ? 2.25 : lit ? 0.692 : 0
    sideLamp.emissiveIntensity = lit ? 0.533 : 0
    topBrake.emissiveIntensity = brake ? 2.29 : 0
    for (const flare of glows) {
      flare.visible = lit || brake
      flare.material.opacity = brake ? 0.582 : 0.227
    }
  }
  tailLights(false, false)
  return { tailLights, setPlate }
}
