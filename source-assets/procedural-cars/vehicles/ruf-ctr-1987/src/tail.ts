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
const JOIN = 1.735,
  BREAK = 0.472,
  BOTTOM = 0.13,
  APRON = 0.457,
  TOP = 0.571
const profile = [
  [0.13, 1.948],
  [0.14, 1.979],
  [0.155, 2.006],
  [0.195, 2.044],
  [0.226, 2.062],
  [0.239, 2.068],
  [0.255, 2.085],
  [0.266, 2.103],
  [0.282, 2.117],
  [0.315, 2.124],
  [0.375, 2.13],
  [0.411, 2.127],
  [0.426, 2.118],
  [0.433, 2.104],
  [0.438, 2.079],
  [0.448, 2.056],
  [0.457, 2.048],
  [0.494, 2.054],
  [0.547, 2.06],
  [0.571, 2.059],
]
// One continuous section from the central verticals to the rear-quarter joint.
function wrap(a: number, y: number, s: number, d = 0) {
  const b = 0.559,
    t = Math.max(0, (a - b) / (1 - b)),
    q = Math.min(a / b, 1)
  const m = 0.198 * t + 0.802 * t ** 2.1
  const width = Math.abs(skin(JOIN, y, s).z)
  const z = a < b ? a : b + (width - b) * (1 - (1 - t) ** 2.05)
  // Relief for the tips. The tray sits above the exhaust, and rolls down over the oil tank.
  const e = Math.abs(z - 0.605)
  const arch = 0.089 * smooth(0.113, 0.026, e) * smooth(0.257, 0.13, y)
  const bolster = smooth(0.385, 0.275, a) * smooth(0.228, 0.255, y) * smooth(0.284, 0.255, y)
  const waist = smooth(0.451, 0.38, y) * smooth(0.148, 0.247, y)
  const base = spline(profile, y) - (0.021 + 0.012 * waist) * q * q + 0.013 * bolster
  const angle = PI * 0.5 * smooth(0, 0.86, t)
  return V(
    mix(base, JOIN, m) + d * Math.cos(angle),
    y +
      arch +
      0.021 * smooth(0.2, 0.13, y) * (1 - q * q) +
      0.018 *
        smooth(0.438, 0.278, y) *
        smooth(0.17, 0.3, y) *
        smooth(0.265, 0.436, a) *
        smooth(0.86, 0.694, a),
    s * (z + d * Math.sin(angle)),
  )
}
function roof(s: number, a: number, t: number) {
  const high = 0.74
  const p =
    a <= BREAK
      ? backEdge((s * a) / BREAK)
      : a <= high
        ? backRidge(s, (a - BREAK) / (high - BREAK))
        : skin(JOIN, mix(0.816, TOP, ((a - high) / (1 - high)) ** 1.96), s)
  const end = wrap(a, TOP, s)
  const l = t * (0.616 + 0.384 * t ** 3)
  return V(mix(p.x, end.x, t), mix(p.y, end.y, l), mix(p.z, end.z, t))
}
function metal(body: T.Group, lid: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    const edge = (a: number, y: number, d = 0) => wrap(a, y, s, d)
    const face = (a: number, t: number) => roof(s, a, t)
    patch(lid, 'Rear lid', f.paint, 50, 32, (u, v) => face(BREAK * u, v), s < 0)
    patch(body, 'Rear deck', f.paint, 90, 33, (u, v) => face(mix(BREAK, 1, u), v), s < 0)
    // A lap on the inside of the fender masks the different panel subdivisions.
    patch(body, 'Rear deck', f.paint, 82, 2, (u, v) =>
      face(mix(BREAK, 1, u), 0).add(V(0.011 * (v - 0.5), -0.003, -0.003 * s)),
    )
    sweep(body, 'Lid seal', f.seal, 0.0028, (t) => face(BREAK, t), 41)
    sweep(body, 'Lamp gasket', f.seal, 0.0024, (t) => edge(t * 0.836, TOP, 0.001), 77)
    sweep(body, 'Fascia seal', f.seal, 0.0024, (t) => edge(t, APRON, 0.0006), 86)
    const archX = AXLE + Math.sqrt(0.3515 ** 2 - (APRON - 0.3179) ** 2)
    sweep(
      body,
      'Bumper return seam',
      f.seal,
      0.0021,
      (t) => skin(mix(JOIN, archX, t), APRON + 0.006 * Math.sin(t * PI), s, 0.0006),
      38,
    )
    patch(
      body,
      'Rear reflector panel',
      f.paint,
      121,
      11,
      (u, v) => edge(u, mix(APRON, TOP, v)),
      s > 0,
    )
    patch(lid, 'Heat shield', f.dark, 40, 25, (u, v) =>
      face(BREAK * u, v).add(V(-0.002 * v, -0.009, 0)),
    )
    patch(lid, 'Inner return', f.paint, 42, 2, (u, v) =>
      face(BREAK * u, 1).add(V(-0.002 * v, -0.009 * v, 0)),
    )
    patch(lid, 'Inner lip', f.paint, 32, 2, (u, v) =>
      face(BREAK, u).add(V(-0.002 * u * v, -0.009 * v, 0)),
    )
    patch(body, 'Lower rail', f.seal, 44, 3, (u, v) =>
      edge(BREAK * u, TOP).lerp(V(2.009, 0.524, 0.483 * u * s), v),
    )
    patch(body, 'Latch panel', f.dark, 36, 2, (u, v) => V(2.009, mix(0.524, 0.218, v), 0.483 * s * u))
    patch(body, 'Deck gutter', f.dark, 32, 3, (u, v) =>
      face(BREAK, u).lerp(V(mix(JOIN, 2.009, u), 0.524, s * mix(0.515, 0.483, u)), v),
    )
    patch(body, 'Gutter return', f.dark, 7, 3, (u, v) =>
      V(JOIN + 0.017 * (u - 0.5), mix(0.764, 0.322, v), s * 0.511),
    )
  }
}
// Model the open louvres, rolled edges and backing inside each rectangular cell.
function perforatedScreen() {
  const screen = mat(0xffffff, 0.34, 0.478)
  screen.name = 'Intercooler screen'
  screen.map = tex(640, 64, (c) => {
    c.fillStyle = '#030305'
    c.fillRect(0, 0, 640, 64)
    c.strokeStyle = '#434245'
    c.lineWidth = 1.4
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 67; i++) {
        c.beginPath()
        for (let n = 0; n <= 6; n++) {
          const t = ((n + 0.5) * PI) / 3
          c.lineTo((i + 0.5 * (j % 2)) * 10.392 + 6 * Math.cos(t), j * 9 + 6 * Math.sin(t))
        }
        c.stroke()
      }
  })
  return screen
}
function grille(body: T.Group, f: Finish, s: number, screen: T.MeshStandardMaterial) {
  const at = (a: number, y: number, d = 0) => wrap(Math.abs(a), y, a < 0 ? -s : s, d)
  const flat = (
    a: number,
    b: number,
    y: number,
    Y: number,
    rows: number,
    n = Math.ceil((b - a) * 116),
  ) => {
    patch(body, 'Rear apron', f.paint, n, rows, (u, v) => at(mix(a, b, u), mix(y, Y, v)), s > 0)
  }
  function slot(a: number, b: number, y: number, Y: number, rx: number, ry: number, r: number) {
    const x = (a + b) / 2,
      h = (y + Y) / 2
    const edge = (u: number, w: number) => {
      const theta = 2 * PI * u,
        C = Math.cos(theta),
        S = Math.sin(theta)
      // rounded rectangle with straight tangent sections
      const px = rx - r,
        py = ry - r
      const vx = C * (b - a),
        vy = S * (Y - y)
      const dx = Math.abs(vx),
        dy = Math.abs(vy)
      const t0 = Math.min(rx / dx, ry / dy)
      const t =
        dx * t0 <= px || dy * t0 <= py
          ? t0
          : (() => {
              const A = dx * dx + dy * dy,
                B = dx * px + dy * py
              return (B + Math.sqrt(Math.max(0, B * B - A * (px * px + py * py - r * r)))) / A
            })()
      const l = Math.min((b - a) / 2 / dx, (Y - y) / 2 / dy)
      const tx = mix(t, l, w)
      return [x + vx * tx, h + vy * tx]
    }
    const ring = (u: number, w: number, d: number) => {
      const [a, y] = edge(u, w)
      return at(a, y, d)
    }
    patch(body, 'Rear apron', f.paint, 48, 5, (u, v) => ring(u, v, -0.0012 * (1 - v) ** 5), s < 0)
    patch(body, 'Slot lining', f.dark, 48, 1, (u, v) => ring(u, 0, -0.0012 - 0.012 * v))
    if (ry < rx) {
      patch(body, 'Intercooler mesh', screen, 22, 3, (u, v) =>
        at(mix(a, b, u), h + 1.08 * ry * (2 * v - 1), -0.007),
      )
    } else {
      patch(body, 'Screen', f.seal, 48, 1, (u, v) => ring(u, 0, -0.013).lerp(at(x, h, -0.019), v))
    }
  }
  // Nineteen punched outlets, including the single opening astride the centreline.
  const width = 0.036
  for (let i = 0; i < 9; i++)
    slot((i + 0.5) * width, (i + 1.5) * width, 0.162, 0.24, 0.0082, 0.032, 0.0072)
  flat(0.342, 1, BOTTOM, 0.24, 32)
  flat(0, 0.342, BOTTOM, 0.162, 6)
  if (s === 1) slot(-0.018, 0.018, 0.162, 0.24, 0.0082, 0.032, 0.0072)
  flat(0, 1, 0.24, 0.287, 12)
  flat(0, 0.426, 0.287, 0.407, 18)
  flat(0.906, 1, 0.287, 0.407, 12)
  for (let i = 0; i < 3; i++) {
    const y = 0.287 + i * 0.04
    slot(0.426, 0.61, y, y + 0.04, 0.079 - 0.004 * i, 0.0068, 0.0064)
    slot(0.61, 0.77, y, y + 0.04, 0.069, 0.0068, 0.0064)
    slot(0.77, 0.906, y, y + 0.04, 0.056 + 0.003 * i, 0.0068, 0.0064)
  }
  flat(0, 1, 0.407, APRON, 18)
  patch(body, 'Rear tray', f.dark, 84, 4, (u, v) =>
    at(u, BOTTOM).lerp(V(JOIN, 0.133, 0.753 * s * u), v),
  )
}
// Pattern lenses in local coordinates so the flutes follow the rear corners.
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
function optics(body: T.Group, f: Finish) {
  const amber = fluted('Bosch • turn lamps', [
    '#732600',
    '#cc4103',
    '#fc8c14',
    '#ffa321',
    '#cc5305',
    '#8b3206',
  ])
  const reverse = fluted('Bosch • reverse lamps', [
    '#46454b',
    '#85807c',
    '#e8decc',
    '#fffdfa',
    '#978c79',
    '#645c54',
  ])
  const red = fluted(
    'Bosch • rear lamps',
    ['#46050c', '#930513', '#b9091b', '#9c0512', '#680211'],
    'bands',
  )
  const reflector = fluted(
    'CTR • centre reflector',
    ['#530009', '#a70311', '#ac0719', '#a40311', '#640008'],
    'dots',
  )
  const cat = fluted('CTR • reflex reflector', ['#870718', '#c8000f', '#d91520', '#9c0711'], 'dots')
  const fog = fluted('Bosch • fog lamps', ['#39020a', '#770110', '#900114', '#710307', '#360108'])
  red.emissive.setHex(0xff0a07)
  red.emissiveMap = tex(300, 256, (c) => {
    const g = c.createRadialGradient(142, 119, 6, 147, 121, 155)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.25, '#ffdccb')
    g.addColorStop(0.7, '#ae2909')
    g.addColorStop(1, '#451512')
    c.fillStyle = g
    c.fillRect(0, 0, 300, 256)
    c.fillStyle = '#3f090340'
    for (let i = 0; i < 256; i += 7) c.fillRect(0, i, 300, 2)
  })
  fog.emissive.setHex(0xff1411)
  fog.emissiveMap = red.emissiveMap
  const halo = haloTexture(),
    glows: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const lamp = (a: number, v: number, d = 0.0065) => {
      const outer = 0.864 - 0.028 * v - 0.004 * (2 * v - 1) ** 6
      const u = a < 0.615 ? a : mix(0.615, outer, (a - 0.615) / 0.25)
      return wrap(u, mix(0.459, 0.568, v), s, d + 0.0038 * Math.sin(v * PI))
    }
    patch(body, 'Reflector backing', f.seal, 98, 8, (u, v) => lamp(u * 0.865, v, 0.0028))
    const lenses: [number, number, T.MeshStandardMaterial][] = [
      [0, 0.254, reflector],
      [0.254, 0.36, fog],
      [0.36, 0.469, cat],
      [0.479, 0.566, red],
      [0.566, 0.607, reverse],
      [0.607, 0.865, amber],
    ]
    for (const [a, b, m] of lenses) {
      patch(body, m.name, m, Math.ceil((b - a) * 231), 12, (u, v) =>
        lamp(mix(a, b, u), 0.035 + 0.93 * v),
      )
      const r = b === 0.469 || b === 0.865 ? 0.004 : 0.0018
      sweep(body, 'Lens moulding', f.dark, r, (t) => lamp(b, t, 0.0065), 17)
    }
    for (const v of [0, 1]) {
      sweep(body, 'Lamp gasket', f.seal, 0.0041, (t) => lamp(t * 0.865, v, 0.006), 96)
      patch(body, 'Lens lip', f.dark, 95, 2, (u, q) => lamp(u * 0.864, v, q * 0.006))
    }
    for (const a of [0.496, 0.621, 0.841]) {
      const bolt = lamp(a, 0.474, 0.0113)
      oval(body, 'Lens fastener', a < 0.58 ? f.dark : f.chrome, bolt, 0.0031, 0.0041, 0.0041, 12)
    }
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xff0d0a,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    glow.position.copy(wrap(0.521, 0.52, s, 0.026))
    glow.scale.set(0.299, 0.241, 0.16)
    body.add(glow)
    glows.push(glow)
  }
  return function set(braking: boolean, lit: boolean) {
    red.emissiveIntensity = braking ? 3.49 : lit ? 1.176 : 0
    fog.emissiveIntensity = lit ? 0.412 : 0
    glows.forEach((g) => {
      g.visible = braking || lit
      g.material.opacity = braking ? 0.642 : 0.279
    })
  }
}
function registration(body: T.Group, f: Finish) {
  const m = mat(0xffffff, 0.11, 0.347)
  m.name = 'Unterallgäu · MN – RU 87'
  m.map = tex(1560, 330, (c) => {
    c.fillStyle = '#f8f9f9'
    c.fillRect(0, 0, 1560, 330)
    // DIN-era layout with separate inspection and district seals.
    c.fillStyle = '#13151a'
    c.textAlign = 'center'
    c.font = '600 305px Arial'
    for (const [l, x] of [
      ['M', 157],
      ['N', 359],
      ['R', 876],
      ['U', 1068],
      ['8', 1255],
      ['7', 1434],
    ] as const)
      c.fillText(l, x, 271, 163)
    c.fillRect(649, 138, 99, 33)
    function seal(y: number, bg: string, n: number) {
      c.beginPath()
      c.arc(539, y, 67, 0, 2 * PI)
      c.fillStyle = bg
      c.fill()
      c.strokeStyle = '#232527'
      c.lineWidth = 4
      c.stroke()
      c.beginPath()
      c.arc(539, y, 42, 0, PI * 2)
      c.stroke()
      c.fillStyle = '#141518'
      c.font = 'bold 21px Arial'
      for (let i = 0; i < 12; i++) {
        c.save()
        c.translate(539, y)
        c.rotate((i * PI) / 6)
        c.fillText(String(i || 12), 0, -46)
        c.restore()
      }
      c.font = 'bold 53px Arial'
      c.fillText(String(n), 539, y + 17)
    }
    seal(83, '#e88053', 87)
    seal(243, '#b1cace', 89)
    c.strokeStyle = '#181a1d'
    c.lineWidth = 11
    c.beginPath()
    c.roundRect(5, 5, 1550, 320, 24)
    c.stroke()
  })
  m.emissiveMap = m.map
  m.emissive.setHex(0xfff9ef)
  const h = new T.Group()
  h.position.set(2.137, 0.344, 0)
  h.rotation.z = -0.084
  body.add(h)
  add(h, 'Plate holder', new RoundedBoxGeometry(0.012, 0.117, 0.49, 3, 0.005), f.dark)
  patch(h, 'MN – RU 87', m, 9, 2, (u, v) => V(0.0066, 0.109 * (v - 0.5), 0.478 * (0.5 - u)))
  for (const s of [-1, 1]) {
    oval(h, 'Cap screw', f.chrome, V(0.008, 0.04, 0.167 * s), 0.002, 0.004, 0.004, 12)
    const lamp = new T.Group()
    lamp.position.copy(wrap(0.284, 0.346, s, 0.004))
    lamp.rotation.y = -s * 0.11
    body.add(lamp)
    oval(lamp, 'Plate light liner', f.seal, V(0, 0, 0), 0.01, 0.043, 0.023, 24)
    oval(lamp, 'Plate light housing', f.paint, V(0.003, 0, 0), 0.023, 0.04, 0.021, 32)
    add(
      lamp,
      'Number plate lamp',
      new RoundedBoxGeometry(0.014, 0.039, 0.005, 3, 0.002),
      f.chrome,
      0.012,
      0,
      -s * 0.0165,
    )
    oval(lamp, 'Retainer', f.chrome, V(0.026, 0, 0), 0.002, 0.0027, 0.0027, 12)
  }
  return m
}

function crest(lid: T.Group, body: T.Group) {
  const sign = mat(0x111317, 0.51, 0.233)
  sign.name = 'RUF • black enamel'
  sign.map = tex(1024, 320, (c) => {
    c.fillStyle = '#fff'
    c.scale(3, 3)
    c.translate(5, 4)
    c.fill(
      new Path2D(
        'M0 90L63 0H137C171 0 155 51 114 53L121 65Q120 59 128 49L163 0H197L162 50C143 78 179 78 198 48L232 0H327L311 21H250L242 33H297L282 54H225C191 103 136 107 105 77L74 50L46 90Z M94 21L84 35H108C121 35 129 21 116 21Z',
      ),
      'evenodd',
    )
  })
  sign.alphaTest = 0.4
  // A dark mark under the reflector glass and a separate slanted CTR emblem on the lid.
  patch(body, 'RUF plaque', sign, 56, 10, (u, v) => {
    const a = (0.5 - u) * 0.222
    return wrap(Math.abs(a), 0.479 + 0.066 * v, a > 0 ? 1 : -1, 0.0115)
  })
  const ctr = mat(0x171718, 0.56, 0.273)
  ctr.name = 'CTR • enamel'
  ctr.map = tex(1000, 240, (c) => {
    c.fillStyle = 'white'
    c.scale(2.98, 2.47)
    c.fill(
      new Path2D(
        'M124 2H61L5 93H75L88 72H57L89 24H112ZM131 2H230L217 24H192L149 93H104L147 24H118ZM234 2H322C341 2 317 43 281 45L294 93H248L239 56L217 93H178ZM263 23L251 40H269C280 40 294 23 280 23Z',
      ),
      'evenodd',
    )
  })
  ctr.alphaTest = 0.45
  patch(lid, 'CTR emblem', ctr, 29, 11, (u, v) => {
    const p = roof(-1, mix(0.333, 0.45, u), 0.974 - 0.068 * v)
    return p.add(V(0.002, 0.002, 0))
  })
}
function outlets(body: T.Group, f: Finish) {
  const hot = mat(0x504b45, 0.714, 0.416)
  hot.name = 'Exhaust • brushed steel'
  const lip = mat(0x797670, 0.77, 0.342)
  const soot = mat(0x040404, 0.064, 0.84)
  soot.name = 'Exhaust • interior'
  const reflector = fluted('Reflex', ['#730514', '#ad0617', '#b40b19', '#810211'], 'grid')
  reflector.name = 'Rear reflectors'
  for (const s of [-1, 1]) {
    const tube = (u: number, x: number, d: number) => {
      const a = PI * 2 * u,
        C = Math.cos(a),
        S = Math.sin(a)
      const curve = (q: number) => Math.sign(q) * Math.abs(q) ** 0.718
      return V(
        x,
        0.162 + (0.041 + d) * curve(S) + 0.034 * (2.06 - x),
        s * (0.605 + (0.056 + d) * curve(C)),
      )
    }
    patch(body, 'Oval outlet', hot, 66, 7, (u, v) => tube(u, mix(1.811, 2.064, v), 0.002 * v))
    patch(body, 'Rolled rim', lip, 66, 7, (u, v) =>
      tube(u, 2.064 + 0.002 * Math.sin(PI * v), 0.002 - 0.005 * v),
    )
    patch(body, 'Outlet interior', soot, 66, 6, (u, v) => tube(u, mix(2.064, 1.871, v), -0.003))
    patch(body, 'Resonator', f.seal, 66, 3, (u, v) =>
      tube(u, 1.871, -0.003).lerp(V(1.855, 0.155, 0.605 * s), v),
    )
    const r = new T.Group()
    r.position.copy(wrap(0.451, 0.201, s, 0.005))
    r.rotation.z = -0.587
    r.rotation.y = -0.082 * s
    body.add(r)
    add(r, 'Reflector bezel', new RoundedBoxGeometry(0.009, 0.049, 0.079, 3, 0.004), f.chrome)
    add(r, 'Red reflector', new RoundedBoxGeometry(0.008, 0.04, 0.072, 3, 0.003), reflector, 0.003)
  }
  add(
    body,
    'Rear muffler',
    new RoundedBoxGeometry(0.263, 0.162, 1.065, 5, 0.059),
    hot,
    1.819,
    0.201,
    0,
  )
}
export function createTail(body: T.Group, f: Finish, deckPanel: T.Group) {
  metal(body, deckPanel, f)
  crest(deckPanel, body)
  const screen = perforatedScreen()
  for (const s of [-1, 1]) grille(body, f, s, screen)
  const lights = optics(body, f)
  const plate = registration(body, f)
  outlets(body, f)
  function tailLights(brake: boolean, lit: boolean) {
    lights(brake, lit)
    plate.emissiveIntensity = lit ? 0.447 : 0
  }
  tailLights(false, false)
  return { tailLights }
}
