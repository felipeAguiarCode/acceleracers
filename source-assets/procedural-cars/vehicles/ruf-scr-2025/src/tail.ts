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
import { backEdge, backRidge, skin } from './body'
const JOIN = 1.735,
  BREAK = 0.434,
  BOTTOM = 0.13,
  APRON = 0.468,
  TOP = 0.565
const profile = [
  [0.13, 1.948],
  [0.138, 1.969],
  [0.155, 1.987],
  [0.197, 2.022],
  [0.228, 2.044],
  [0.251, 2.065],
  [0.266, 2.081],
  [0.296, 2.096],
  [0.338, 2.104],
  [0.396, 2.109],
  [0.422, 2.109],
  [0.439, 2.104],
  [0.449, 2.094],
  [0.455, 2.082],
  [0.463, 2.068],
  [0.468, 2.066],
  [0.489, 2.067],
  [0.554, 2.065],
  [0.565, 2.064],
]
// One continuous section from the central verticals to the rear-quarter joint.
function wrap(a: number, y: number, s: number, d = 0) {
  const b = 0.548,
    t = Math.max(0, (a - b) / (1 - b)),
    q = Math.min(a / b, 1)
  const m = 0.198 * t + 0.802 * t ** 2.1
  const width = Math.abs(skin(JOIN, y, s).z)
  const z = a < b ? a : b + (width - b) * (1 - (1 - t) ** 2.05)
  const h = smooth(0.173, 0.131, y),
    e = Math.abs(z - 0.586)
  const arch = 0.089 * smooth(0.095, 0.041, e) * smooth(0.263, 0.13, y)
  const well = smooth(0.31, 0.268, a) * smooth(0.242, 0.271, y) * smooth(0.439, 0.422, y)
  const scoop =
    smooth(0.272, 0.309, a) *
    smooth(0.924, 0.811, a) *
    smooth(0.248, 0.265, y) *
    smooth(0.294, 0.269, y)
  const base = spline(profile, y) - 0.029 * q * q - 0.047 * well - 0.014 * scoop
  const angle = PI * 0.5 * smooth(0, 0.86, t)
  return V(
    mix(base, JOIN, m) + d * Math.cos(angle),
    y + arch + 0.002 * h * (1 - q * q),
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
  const l = t * (0.603 + 0.397 * t ** 3)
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
    sweep(body, 'Lamp gasket', f.seal, 0.0024, (t) => edge(t * 0.822, TOP, 0.001), 77)
    sweep(body, 'Fascia seal', f.seal, 0.0018, (t) => edge(t, APRON, 0.0006), 86)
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
function grille(body: T.Group, f: Finish, s: number) {
  const at = (a: number, y: number, d = 0) => wrap(a, y, s, d)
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
    patch(body, 'Screen', f.seal, 48, 1, (u, v) => ring(u, 0, -0.013).lerp(at(x, h, -0.019), v))
  }
  for (let i = 0; i < 9; i++) slot(i * 0.032, (i + 1) * 0.032, 0.145, 0.242, 0.0066, 0.039, 0.0064)
  flat(0, 0.288, BOTTOM, 0.145, 4)
  flat(0.288, 1, BOTTOM, 0.242, 24)
  flat(0, 1, 0.242, 0.296, 15)
  flat(0, 0.405, 0.296, 0.416, 13)
  flat(0.905, 1, 0.296, 0.416, 9)
  for (let i = 0; i < 3; i++) {
    const y = 0.296 + i * 0.04
    slot(0.405, 0.591, y, y + 0.04, 0.084, 0.009, 0.0088)
    slot(0.591, 0.766, y, y + 0.04, 0.078, 0.009, 0.0088)
    slot(0.766, 0.905, y, y + 0.04, 0.061, 0.009, 0.0088)
  }
  flat(0, 1, 0.416, APRON, 17)
  patch(body, 'Rear tray', f.dark, 84, 4, (u, v) =>
    at(u, BOTTOM).lerp(V(JOIN, 0.133, 0.753 * s * u), v),
  )
}
// Smoked optics, luminous perimeter and horizontal micro-prisms.
function optics(body: T.Group, f: Finish) {
  const lamp = mat(0xffffff, 0.17, 0.224)
  lamp.name = 'SCR • smoked red optics'
  lamp.map = tex(768, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    for (const [h, col] of [
      [0, '#20202a'],
      [0.09, '#888894'],
      [0.215, '#c2c2c5'],
      [0.29, '#605861'],
      [0.304, '#26010b'],
      [0.39, '#710611'],
      [0.59, '#51020b'],
      [0.64, '#2c0006'],
      [0.69, '#620110'],
      [0.83, '#dd101c'],
      [1, '#49000c'],
    ] as const)
      g.addColorStop(h, col)
    c.fillStyle = g
    c.fillRect(0, 0, 768, 256)
    c.fillStyle = '#f1c0aa22'
    for (let i = 1; i < 256; i += 4) c.fillRect(0, i, 768, 1)
    c.fillStyle = '#00000036'
    for (let i = 2; i < 768; i += 7) c.fillRect(i, 0, 768 > i + 36 ? 1 : 4, 256)
  })
  const led = mat(0xa80715, 0.16, 0.273)
  led.name = 'SCR • running light'
  led.emissive.setHex(0xff0206)
  const brake = mat(0x630715, 0.17, 0.24)
  brake.name = 'SCR • brake light'
  brake.emissive.setHex(0xff0011)
  const halo = haloTexture(),
    glows: T.Sprite[] = []
  for (const s of [1, -1]) {
    const lens = (u: number, v: number, d: number) => {
      const outer = 0.855 - 0.03 * v - 0.004 * (2 * v - 1) ** 8
      return wrap(mix(BREAK, outer, u), mix(0.469, 0.563, v), s, d + 0.003 * Math.sin(PI * v))
    }
    patch(body, 'Light housing', lamp, 86, 17, (u, v) => lens(u, v, 0.004))
    patch(body, 'Red brake reflector', brake, 99, 4, (u, v) =>
      lens(0.009 + u * 0.951, mix(0.385, 0.625, v), 0.0047),
    )
    for (const i of [0, 1]) {
      sweep(body, 'Lamp join', f.seal, 0.0027, (t) => lens(i, t, 0.003), 16)
      sweep(body, 'Glass edge', f.dark, 0.0019, (t) => lens(t, i, 0.004), 68)
    }
    patch(body, 'Light channel', f.seal, 56, 4, (u, v) =>
      wrap(BREAK * u, 0.468 + 0.031 * v, s, 0.002),
    )
    patch(body, 'Light guide', lamp, 56, 4, (u, v) => wrap(BREAK * u, 0.469 + 0.029 * v, s, 0.004))
    patch(body, 'Centre light', led, 52, 5, (u, v) => wrap(0.432 * u, 0.473 + 0.02 * v, s, 0.0049))
    patch(body, 'Wraparound light', led, 88, 5, (u, v) =>
      lens(0.004 + 0.951 * u, (0.004 + 0.02 * v) / 0.094, 0.005),
    )
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xff1019,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    glow.position.copy(wrap(0.584, 0.512, s, 0.019))
    glow.scale.set(0.516, 0.206, 0.192)
    body.add(glow)
    glows.push(glow)
  }
  return function set(braking: boolean, lit: boolean) {
    led.emissiveIntensity = lit || braking ? 2.235 : 0
    brake.emissiveIntensity = braking ? 3.1 : 0
    glows.forEach((g) => {
      g.visible = braking || lit
      g.material.opacity = braking ? 0.587 : 0.176
    })
  }
}
function registration(body: T.Group, f: Finish) {
  const m = mat(0xffffff, 0.11, 0.347)
  m.name = 'Unterallgäu · MN RU 40'
  m.map = tex(1560, 330, (c) => {
    c.fillStyle = '#f8f9f9'
    c.fillRect(0, 0, 1560, 330)
    c.fillStyle = '#072d90'
    c.fillRect(0, 0, 140, 330)
    c.fillStyle = '#ffda08'
    for (let i = 0; i < 12; i++) {
      const t = (i * PI) / 6
      c.save()
      c.translate(70 + 43 * Math.cos(t), 87 + 43 * Math.sin(t))
      c.beginPath()
      for (let j = 0; j < 10; j++) {
        const a = (j * PI) / 5 - PI / 2,
          r = j % 2 === 0 ? 9 : 4
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      c.fill()
      c.restore()
    }
    c.font = 'bold 121px Arial'
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.fillText('D', 70, 284)
    c.fillStyle = '#101114'
    c.font = 'bold 286px Arial'
    for (const [l, x] of [
      ['M', 292],
      ['N', 506],
      ['R', 884],
      ['U', 1074],
      ['4', 1264],
      ['0', 1444],
    ] as const)
      c.fillText(l, x, 264, 162)
    function seal(y: number, bg: string, n: number) {
      c.beginPath()
      c.arc(696, y, 67, 0, 2 * PI)
      c.fillStyle = bg
      c.fill()
      c.strokeStyle = '#232527'
      c.lineWidth = 4
      c.stroke()
      c.beginPath()
      c.arc(696, y, 42, 0, PI * 2)
      c.stroke()
      c.fillStyle = '#141518'
      c.font = 'bold 21px Arial'
      for (let i = 0; i < 12; i++) {
        c.save()
        c.translate(696, y)
        c.rotate((i * PI) / 6)
        c.fillText(String(i || 12), 0, -46)
        c.restore()
      }
      c.font = 'bold 53px Arial'
      c.fillText(String(n), 696, y + 17)
    }
    seal(83, '#e79f42', 25)
    seal(243, '#bdd2dd', 40)
    c.strokeStyle = '#181a1d'
    c.lineWidth = 11
    c.beginPath()
    c.roundRect(5, 5, 1550, 320, 24)
    c.stroke()
  })
  m.emissiveMap = m.map
  m.emissive.setHex(0xfff9ef)
  const h = new T.Group()
  h.position.set(2.061, 0.341, 0)
  h.rotation.z = -0.186
  body.add(h)
  add(h, 'Plate holder', new RoundedBoxGeometry(0.012, 0.119, 0.528, 3, 0.005), f.dark)
  patch(h, 'MN RU 40', m, 9, 2, (u, v) => V(0.0066, 0.11 * (v - 0.5), 0.52 * (0.5 - u)))
  for (const s of [-1, 1]) {
    oval(h, 'Cap screw', f.chrome, V(0.008, 0.04, 0.167 * s), 0.002, 0.004, 0.004, 12)
    if (s < 0)
      sweep(
        body,
        'Tow eye cover',
        f.dark,
        0.00065,
        (t) =>
          wrap(0.352 + 0.017 * Math.cos(2 * PI * t), 0.396 + 0.017 * Math.sin(2 * PI * t), s, 0.0003),
        40,
      )
  }
  return m
}

function crest(lid: T.Group) {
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
  patch(lid, 'RUF crest', sign, 22, 8, (u, v) => {
    const a = 0.054 * (1 - 2 * u)
    const p = roof(a < 0 ? -1 : 1, Math.abs(a), 0.728 - 0.093 * v)
    return p.add(V(0.002, 0.003, 0))
  })
}

function outlets(body: T.Group, f: Finish) {
  const hot = mat(0x796958, 0.837, 0.249)
  hot.name = 'Exhaust • brushed titanium'
  const lip = mat(0xc9c6c2, 0.83, 0.194)
  const reflector = mat(0x920512, 0.19, 0.218)
  reflector.name = 'Rear reflectors'
  for (const s of [-1, 1]) {
    const tube = (u: number, x: number, d: number) => {
      const a = PI * 2 * u,
        C = Math.cos(a),
        S = Math.sin(a)
      const curve = (q: number) => Math.sign(q) * Math.abs(q) ** 0.756
      return V(
        x,
        0.16 + (0.038 + d) * curve(S) + 0.034 * (2.06 - x),
        s * (0.586 + (0.063 + d) * curve(C)),
      )
    }
    patch(body, 'Oval outlet', hot, 66, 7, (u, v) => tube(u, mix(1.811, 2.019, v), 0.002 * v))
    patch(body, 'Rolled rim', lip, 66, 7, (u, v) =>
      tube(u, 2.019 + 0.002 * Math.sin(PI * v), 0.002 - 0.005 * v),
    )
    patch(body, 'Outlet interior', f.dark, 66, 6, (u, v) => tube(u, mix(2.019, 1.871, v), -0.003))
    patch(body, 'Resonator', f.seal, 66, 3, (u, v) =>
      tube(u, 1.871, -0.003).lerp(V(1.855, 0.155, 0.586 * s), v),
    )
    const r = new T.Group()
    r.position.copy(wrap(0.397, 0.204, s, 0.0025))
    r.rotation.z = -0.676
    r.rotation.y = -0.082 * s
    body.add(r)
    add(r, 'Reflector bezel', new RoundedBoxGeometry(0.009, 0.049, 0.074, 3, 0.004), f.dark)
    add(r, 'Red reflector', new RoundedBoxGeometry(0.008, 0.04, 0.065, 3, 0.003), reflector, 0.003)
  }
  add(
    body,
    'Rear muffler',
    new RoundedBoxGeometry(0.245, 0.155, 1.288, 5, 0.062),
    hot,
    1.808,
    0.224,
    0,
  )
}
export function createTail(body: T.Group, f: Finish, deckPanel: T.Group) {
  metal(body, deckPanel, f)
  crest(deckPanel)
  for (const s of [-1, 1]) grille(body, f, s)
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
