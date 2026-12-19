import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
  smooth,
  spline,
  patch,
  sweep,
  trace,
  tex,
  haloTexture,
  V,
  PI,
  type Finish,
} from './geometry'

// Registration glyphs drawn from paths to avoid a runtime Japanese font dependency.
export function plateMaterial() {
  const m = mat(0xfffff8, 0.087, 0.365)
  m.name = 'Gunma 33 · 19-98'
  m.map = tex(1024, 512, (c) => {
    c.fillStyle = '#f8f9ee'
    c.fillRect(0, 0, 1024, 512)
    c.lineWidth = 7
    c.strokeStyle = '#bcc1b3'
    c.beginPath()
    c.roundRect(11, 11, 1002, 490, 30)
    c.stroke()
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.lineWidth = 13
    c.strokeStyle = '#104830'
    // 群馬 33. Strokes are local to a 148-unit square.
    c.save()
    c.translate(256, 43)
    c.lineWidth = 10
    c.stroke(
      new Path2D(
        'M13 18H68V71H11M4 44H78M42 13Q39 72 5 99M22 133V87H69V130M24 121H68M85 7L96 26M132 6L120 27M84 33H144M86 65H139M80 98H145M112 34V137',
      ),
    )
    c.translate(168, 0)
    c.stroke(
      new Path2D(
        'M131 14H24V90H139L134 125Q133 140 108 132M27 39H124M25 64H124M73 16V88M23 104L9 132M44 105L49 128M69 104L79 124M94 101L107 117',
      ),
    )
    c.restore()
    const three = new Path2D('M0 16C12 -4 59 -4 70 15Q84 49 44 58C81 60 88 111 62 123Q25 139 1 114')
    for (const x of [624, 736]) {
      c.save()
      c.translate(x, 54)
      c.lineWidth = 17
      c.stroke(three)
      c.restore()
    }
    c.lineWidth = 17
    c.stroke(
      new Path2D(
        'M71 303Q138 292 206 295 M157 247C161 342 170 374 135 368C84 358 138 293 158 347Q175 400 118 427',
      ),
    )
    c.lineWidth = 30
    c.stroke(new Path2D('M269 276L324 231V437 M558 337H610'))
    for (const x of [399, 660, 826]) {
      c.beginPath()
      c.roundRect(x, 229, 107, 104, 45)
      c.stroke()
      if (x === 826) {
        c.beginPath()
        c.roundRect(x - 4, 336, 115, 101, 43)
        c.stroke()
      } else c.stroke(new Path2D(`M${x + 107} 286V381Q${x + 98} 475 ${x + 7} 430`))
    }
  })
  return m
}

const START = 1.918
const ridge = (t: number) => 0.553 + 0.047 * smooth(0.75, 1.96, t)
const TOP = 0.928
const HALF_WIDTH = [
  [0.163, 0.793],
  [0.19, 0.821],
  [0.276, 0.852],
  [0.359, 0.869],
  [0.525, 0.881],
  [0.606, 0.877],
  [0.654, 0.869],
  [0.694, 0.858],
  [0.752, 0.844],
  [0.821, 0.822],
  [0.885, 0.784],
  [0.922, 0.734],
  [0.928, 0.71],
]
const PROFILE = [
  [0.163, 2.043],
  [0.172, 2.08],
  [0.191, 2.122],
  [0.227, 2.155],
  [0.267, 2.167],
  [0.389, 2.189],
  [0.461, 2.193],
  [0.506, 2.198],
  [0.54, 2.2],
  [0.574, 2.192],
  [0.619, 2.153],
  [0.644, 2.137],
  [0.669, 2.133],
  [0.698, 2.132],
  [0.756, 2.122],
  [0.809, 2.114],
  [0.841, 2.11],
  [0.866, 2.105],
  [0.898, 2.087],
  [0.914, 2.06],
  [0.923, 2.037],
  [0.928, 2.011],
]
function width(y: number) {
  let i = 1
  while (i < HALF_WIDTH.length - 1 && y > HALF_WIDTH[i][0]) i++
  const [a, w] = HALF_WIDTH[i - 1],
    [b, q] = HALF_WIDTH[i]
  return mix(w, q, (y - a) / (b - a))
}

// Resample the quarter ellipses so the lens, its chrome reveal and the
// bumper turn onto the flanks with the same tangent.
function surface(s: number, t: number, y: number, depth = 0) {
  const z0 = 0.658 - 0.051 * smooth(0.848, TOP, y)
  const w = width(y)
  const a = (Math.max(0, t - 1) * PI) / 2
  const z = t <= 1 ? t * z0 : z0 + (w - z0) * Math.sin(a)
  const crown = 0.037 * smooth(0.825, TOP, y) * (1 - (z / w) ** 2)
  const h = y + crown
  const tip = spline(PROFILE, y)
  const drop = 0.049 - 0.028 * smooth(0.83, TOP, y)
  const x =
    t <= 1
      ? tip - drop * t * t
      : START +
        (tip - START - drop) * Math.cos(a) -
        ((2 * drop * (w - z0)) / z0) * Math.sin(a) * Math.cos(a)
  return V(x + depth * Math.cos(a), h, s * (z + depth * Math.sin(a)))
}
function at(z: number, y: number, d = 0) {
  const z0 = 0.658 - 0.051 * smooth(0.848, TOP, y)
  const t = Math.abs(z)
  return surface(
    z < 0 ? -1 : 1,
    t <= z0 ? t / z0 : 1 + (2 / PI) * Math.asin(Math.min(1, (t - z0) / (width(y) - z0))),
    y,
    d,
  )
}

// Inset plate recess and larger rounded insert follow the same taper.
function recess(z: number, y: number) {
  const r = 0.043
  const a = Math.abs(z) - (0.234 + 0.033 * smooth(0.322, 0.486, y)) + r,
    b = Math.abs(y - 0.418) - 0.111 + r
  const distance = Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(Math.max(a, b), 0) - r
  return 0.111 * smooth(0.022, -0.028, distance)
}
function bodywork(root: T.Group, f: Finish, s: number) {
  const sill = (u: number) => {
    const z = Math.abs(surface(s, 2 * u, 0.163).z)
    return 0.163 + 0.084 * smooth(0.762, 0.669, z)
  }
  const lower = (u: number, v: number) => {
    const y = mix(sill(u), 0.259, v)
    const p = surface(s, 2 * u, y)
    p.x -= 0.024 * (1 - v) ** 3 * smooth(0.793, 0.629, Math.abs(p.z))
    return p
  }
  patch(root, 'Rear valance', f.paint, 100, 14, lower, s > 0)
  patch(root, 'Apron hem', f.dark, 100, 3, (u, v) =>
    lower(u, 0).add(V(-0.162 * (1 - u ** 6) * v, 0.002 * v, -s * 0.144 * u * v)),
  )
  const section = (u: number, y: number) => {
    const p = surface(s, u, y)
    const trim = smooth(0.403, 0.509, Math.abs(p.z)) * smooth(0.011, 0.004, Math.abs(y - ridge(u)))
    p.x -= recess(p.z, y) + 0.004 * trim * smooth(2, 1.25, u)
    return p
  }
  const grid = (rows: number[][]) => {
    const values: number[] = []
    for (const [a, b, count] of rows) {
      for (let i = 0; i < count; i++) values.push(mix(a, b, i / count))
    }
    values.push(rows[rows.length - 1][1])
    return (v: number) => values[Math.round(v * (values.length - 1))]
  }
  const across = grid([
    [0, 0.29, 16],
    [0.29, 0.459, 32],
    [0.459, 1, 42],
    [1, 2, 36],
  ])
  const up = grid([
    [0.259, 0.354, 14],
    [0.354, 0.479, 11],
    [0.479, 0.564, 18],
    [0.564, 0.7, 18],
    [0.7, 0.84, 12],
    [0.84, 0.904, 7],
    [0.904, TOP, 9],
  ])
  patch(root, 'Rounded bumper', f.paint, 126, 89, (u, v) => section(across(u), up(v)), s > 0)
  patch(
    root,
    'Hatch crown',
    f.paint,
    94,
    5,
    (u, v) => {
      const p = surface(s, u * 2, TOP)
      p.x = mix(START, p.x, v)
      return p
    },
    s < 0,
  )
  const outline = [
    at(0, 0.261),
    at(0.239 * s, 0.261),
    at(0.362 * s, 0.265),
    at(0.408 * s, 0.278),
    at(0.442 * s, 0.312),
    at(0.478 * s, 0.392),
    at(0.497 * s, 0.471),
    at(0.492 * s, 0.555),
    at(0.472 * s, 0.58),
    at(0.435 * s, 0.594),
    at(0.363 * s, 0.598),
    at(0.213 * s, 0.601),
    at(0, 0.601),
  ]
  // Reproject the trim after interpolating its corners to keep the seam flush.
  const border = new T.CatmullRomCurve3(outline)
  const reveal = (t: number, dy: number) => {
    const p = border.getPoint(t)
    return at(p.z, p.y + dy, 0.00089)
  }
  sweep(root, 'Bumper insert', f.dark, 0.0022, (t) => reveal(t, 0), 94)
  sweep(root, 'Insert reveal', f.paint, 0.0024, (t) => reveal(t, -0.0039), 94)
  sweep(
    root,
    'Side moulding',
    f.dark,
    0.0021,
    (t) => surface(s, mix(0.751, 2, t), ridge(mix(0.751, 2, t)), 0.0001),
    58,
  )
  sweep(
    root,
    'Body crease',
    f.paint,
    0.0031,
    (t) => surface(s, mix(0.751, 2, t), ridge(mix(0.751, 2, t)) + 0.006, 0.0001),
    58,
  )
  trace(
    root,
    'Tailgate reveal',
    f.seal,
    0.0022,
    [
      at(0.637 * s, 0.848, 0.001),
      at(0.641 * s, 0.871, 0.001),
      at(0.645 * s, 0.9, 0.001),
      at(0.648 * s, 0.916, 0.001),
      at(0.648 * s, 0.922, 0.001),
      at(0.65 * s, TOP, 0.001),
      V(START, 0.965 - 0.037 * 0.921 ** 2, s * 0.71 * 0.921),
    ],
    6,
    false,
    40,
  )
}
function lowerDetails(root: T.Group, f: Finish) {
  const steel = mat(0x818289, 0.813, 0.27)
  steel.name = 'Brushed steel'
  const soot = new T.MeshBasicMaterial({ color: 0x07080c, side: T.DoubleSide })
  soot.name = 'Exhaust pocket'
  const box = (
    name: string,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
  ) => add(root, name, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z)
  box('Luggage floor', f.dark, 1.992, 0.255, 0, 0.232, 0.089, 1.349, 0.035)
  box('Diffuser backplate', soot, 2.057, 0.21, 0, 0.079, 0.093, 1.387, 0.026)
  box('Licence bracket', f.dark, 2.082, 0.417, 0, 0.046, 0.179, 0.348, 0.008)
  add(
    root,
    'Gunma plate',
    new T.PlaneGeometry(0.33, 0.165).rotateY(PI / 2),
    plateMaterial(),
    2.107,
    0.417,
    0,
  )
  const lamp = mat(0xffefd1, 0.15, 0.34)
  lamp.name = 'Plate lights'
  lamp.emissive.setHex(0x989063)
  for (const s of [-1, 1]) {
    const r = s > 0 ? 0.01 : 0.005
    add(
      root,
      'Tag seal',
      new T.CylinderGeometry(r, r, 0.005, 18).rotateZ(PI / 2),
      f.chrome,
      2.11,
      0.477,
      0.105 * s,
    )
    box('Licence lamp', f.dark, 2.134, 0.517, 0.122 * s, 0.035, 0.015, 0.068, 0.004)
    box('Tag light', lamp, 2.14, 0.509, 0.122 * s, 0.02, 0.003, 0.056, 0.001)
    box('Silencer', steel, 1.966, 0.197, s * 0.595, 0.215, 0.121, 0.221, 0.052)
    for (const z of [0.549, 0.64]) {
      const y = 0.187
      const tip = z < 0.6 ? 2.185 : 2.175
      const pipe = (
        name: string,
        m: T.Material,
        radius: number,
        length: number,
        offset = 0,
        open = true,
      ) =>
        add(
          root,
          name,
          new T.CylinderGeometry(radius, radius, length, 40, 1, open).rotateZ(-PI / 2),
          m,
          tip - offset - length / 2,
          y,
          z * s,
        )
      pipe('Polished exhaust tip', f.chrome, 0.041, 0.144)
      pipe('Tailpipe bore', soot, 0.037, 0.135)
      pipe('Exhaust baffle', soot, 0.037, 0.01, 0.064, false)
      add(
        root,
        'Rolled exhaust edge',
        new T.TorusGeometry(0.039, 0.00215, 8, 40).rotateY(PI / 2),
        f.chrome,
        tip,
        y,
        z * s,
      )
    }
    // Double slot beneath the plate, with a small support at the centre.
    patch(
      root,
      'Rear diffuser lip',
      f.paint,
      64,
      24,
      (u, v) => {
        const w = 0.509 * u
        const q = 2 * PI * v
        const taper = Math.sqrt(1 - u ** 8)
        const fin = smooth(0.081, 0, w)
        const x = 2.104 + 0.058 * taper * Math.cos(q) - 0.011 * u * u
        const y = 0.187 + 0.015 * u ** 1.6 + taper * (0.021 + 0.017 * fin) * Math.sin(q) + 0.009 * fin
        return V(x, y, w * s)
      },
      s > 0,
    )
    patch(
      root,
      'Lower fin',
      f.paint,
      28,
      4,
      (u, v) => {
        const w = 0.094 * u
        const y = 0.187 + 0.066 * v
        return V(2.145 - 0.019 * v - 0.035 * u * u, y, s * w * (1 - 0.73 * (1 - v)))
      },
      s > 0,
    )
  }
}
// Moulded teeth, paired reflectors and the two darker centre bars on each stop lens.
function lensMaterial(name: string, color: number, emission: number, kind: 'stop' | 'turn' | 'reverse') {
  const m = mat(color, 0.174, 0.161)
  m.name = name
  m.emissive.setHex(emission)
  m.emissiveIntensity = 0.074
  const w = kind === 'stop' ? 768 : 384,
    h = 288
  m.map = m.emissiveMap = tex(w, h, (c) => {
    c.fillStyle = '#686868'
    c.fillRect(0, 0, w, h)
    const bulbs = kind === 'stop' ? [0.184, 0.816] : [0.5]
    for (const i of bulbs) {
      const gradient = c.createRadialGradient(w * i, h / 2, 5, w * i, h / 2, h * 0.65)
      for (const [d, tone] of [
        [0, '#ffffff'],
        [0.31, '#fafafa'],
        [0.45, '#eeeeee'],
        [0.7, '#9b9b9b'],
        [1, '#686868'],
      ] as const)
        gradient.addColorStop(d, tone)
      c.fillStyle = gradient
      c.fillRect(w * i - h * 0.65, 0, h * 1.3, h)
    }
    if (kind === 'stop') {
      for (const y of [65, 152]) {
        c.beginPath()
        c.roundRect(260, y, 248, 72, 13)
        c.fillStyle = '#424242'
        c.fill()
        c.strokeStyle = '#969696'
        c.lineWidth = 5
        c.stroke()
      }
    }
    for (let i = 0; i < w; i += 7) {
      c.fillStyle = 'rgba(255,255,255,.38)'
      c.fillRect(i, 0, 1.9, h)
      c.fillRect(0, i, w, 1.8)
      c.fillStyle = 'rgba(0,0,0,.32)'
      c.fillRect(i + 2, 0, 1.5, h)
      c.fillRect(0, i + 2, w, 1.4)
    }
    c.strokeStyle = 'rgba(0,0,0,.49)'
    c.lineWidth = 10
    c.strokeRect(0, 0, w, h)
  })
  return m
}
const LAMP_Y = 0.72
const LAMP_H = 0.129
const GARNISH = 0.404

function lighting(root: T.Group, f: Finish, late: boolean) {
  const ruby = lensMaterial('Stop lamps', 0xe30518, 0xff1507, 'stop')
  const amber = lensMaterial('Amber indicators', 0xef7815, 0xff3f03, 'turn')
  const clear = lensMaterial('Reverse lamps', 0xe2e1d9, 0xe1dcca, 'reverse')
  const smoked = mat(0x11151d, 0.312, 0.19)
  smoked.name = late ? 'Ribbed black garnish' : 'Smoke lens reveal'
  const oxblood = mat(0x45020c, 0.269, 0.2)
  oxblood.name = 'Burgundy lens frame'
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1d09,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  const glows: T.Sprite[] = []
  const reverseRed = lensMaterial('Ruby reverse light insert', 0x9c0712, 0x480204, 'turn')
  const high = mat(0xa3050d, 0.14, 0.232)
  high.name = 'Inside hatch brake light'
  const highGlows: T.Sprite[] = []
  if (late) {
    for (let i = -2; i <= 2; i++) {
      const glow = new T.Sprite(halo)
      glow.position.set(1.392, 1.019, 0.038 * i)
      glow.scale.set(0.152, 0.108, 1)
      glow.renderOrder = 3
      highGlows.push(glow)
      root.add(glow)
    }
    // The last revision moved its centre brake light to the rear window.
    high.emissive.setHex(0xff1506)
    add(
      root,
      'High stop lamp housing',
      new RoundedBoxGeometry(0.089, 0.047, 0.296, 3, 0.011),
      f.dark,
      1.329,
      1.014,
      0,
    )
    add(
      root,
      'High stop lamp',
      new RoundedBoxGeometry(0.011, 0.022, 0.24, 3, 0.005),
      high,
      1.372,
      1.019,
      0,
    )
  }

  for (const s of [-1, 1]) {
    const yAt = (v: number) => LAMP_Y + LAMP_H * v
    const strip = (u: number, v: number, d: number) => at(s * GARNISH * u, yAt(v), d)
    patch(root, 'Lamp base', f.seal, 26, 14, (u, v) => strip(u, v, 0.0032), s > 0)
    if (late) {
      patch(
        root,
        'Smoked garnish',
        smoked,
        26,
        14,
        (u, v) => strip(u, mix(0.048, 0.952, v), 0.006),
        s > 0,
      )
      for (let i = 1; i <= 5; i++) {
        sweep(root, 'Garnish rib', f.dark, 0.0023, (t) => strip(mix(0.09, 0.976, t), i / 6, 0.0072), 28)
      }
    } else {
      // The early centre garnish grows wider towards the bumper where it
      // sweeps under both reverse lamps. Match the tapered lens surrounds.
      const divider = (v: number) => 0.728 - 0.137 * Math.sqrt(0.0002 + 1 - v) - 0.066 * (1 - v) ** 6
      const plate = (u: number, v: number) => strip(u * divider(v), mix(0.043, 0.955, v), 0.0061)
      patch(root, 'Body colour rear panel', f.paint, 38, 26, plate, s > 0)
      sweep(root, 'Garnish shadow', f.seal, 0.0029, (v) => plate(1, v), 40)
      const lens = (u: number, v: number, d: number) => {
        const y = mix(0.022, 0.973, v)
        return strip(mix(divider(y) + 0.013, 0.988, u), mix(0.043, 0.955, y), d)
      }
      patch(
        root,
        'Flared reverse light insert',
        reverseRed,
        23,
        24,
        (u, v) => lens(u, v, 0.0075 + 0.0018 * Math.sin(PI * u) * Math.sin(PI * v)),
        s > 0,
      )
      for (const end of [0, 1]) {
        sweep(root, 'Ruby border', oxblood, 0.0027, (u) => lens(u, end, 0.0076))
        sweep(root, 'Lens extrusion', oxblood, 0.0028, (u) => lens(end, u, 0.0076))
      }
    }
    for (const v of [0, 1]) sweep(root, 'Rear panel reveal', f.seal, 0.0026, (u) => strip(u, v, 0.003))
    const pivot = at(s * (late ? 0.336 : 0.332), yAt(0.505), 0.012)
    const radius = 0.042
    const lamp = (a: number, b: number, d: number) => at(pivot.z + a * radius, pivot.y + b * radius, d)
    for (const [r, m] of [
      [1.145, f.seal],
      [1.055, smoked],
      [0.952, f.chrome],
    ] as const) {
      sweep(
        root,
        'Reverse light bezel',
        m,
        0.0038,
        (u) => lamp(r * Math.cos(2 * u * PI), r * Math.sin(2 * u * PI), 0.014),
        46,
      )
    }
    patch(root, 'Clear reverse light', clear, 24, 24, (u, v) => {
      const a = 1 - 2 * u,
        b = 2 * v - 1
      return lamp(
        0.99 * a * Math.sqrt(1 - (b * b) / 2),
        0.99 * b * Math.sqrt(1 - (a * a) / 2),
        0.016 + 0.006 * (1 - a * a) * (1 - b * b),
      )
    })

    // The red rectangle is almost planar, while the indicator sweeps onto the C-pillar.
    const edge = (v: number) => {
      const y = yAt(v)
      return GARNISH / (0.658 - 0.051 * smooth(0.848, TOP, y))
    }
    const round = (v: number) =>
      1.943 - 0.12 * (1 - Math.sqrt(1 - (1 - v) ** 10)) - 0.56 * (1 - Math.sqrt(1 - v ** 2))
    const end = (v: number) => 1.104 - 0.016 * v
    const band = (t: number, v: number, d: number) => surface(s, t, yAt(v) - (0.006 * t * t) / 4, d)
    patch(
      root,
      'Light gasket',
      f.seal,
      76,
      28,
      (u, v) => band(mix(edge(v), round(v), u), v, 0.0037),
      s > 0,
    )
    for (const j of [0, 1]) {
      const outside = (u: number, v: number, d: number, pad: number) => {
        const k = mix(pad * 0.33, 1 - pad * 0.33, v)
        const a = j ? end(k) : edge(k)
        const b = j ? round(k) : end(k)
        const t = mix(a + pad * 0.104, b - pad * 0.111, u)
        return band(t, k, d)
      }
      patch(root, 'Lens frame', oxblood, 43, 26, (u, v) => outside(u, v, 0.0063, 0.069), s > 0)
      patch(
        root,
        j ? 'Turn signal' : 'Brake cluster',
        j ? amber : ruby,
        41,
        26,
        (u, v) => {
          const bulge = (1 - (2 * u - 1) ** 10) * (1 - (2 * v - 1) ** 4)
          return outside(u, v, 0.0068 + 0.0058 * bulge, 0.188)
        },
        s > 0,
      )
      for (const v of [0, 1]) sweep(root, 'Lamp edge', smoked, 0.00265, (u) => outside(u, v, 0.0042, 0))
      for (const u of [0, 1])
        sweep(root, 'Lens rim', smoked, 0.0024, (v) => outside(u, v, 0.0051, 0), 29)
      if (!j)
        for (const x of [0.19, 0.81]) {
          const glow = new T.Sprite(halo)
          glow.position.copy(outside(x, 0.5, 0.034, 0.188))
          glows.push(glow)
          root.add(glow)
        }
    }
  }
  return (brake: boolean, on: boolean) => {
    high.emissiveIntensity = brake ? 7 : 0.04
    for (const g of highGlows) g.visible = brake
    ruby.emissiveIntensity = brake ? 5.7 : on ? 1.05 : 0.04
    halo.opacity = brake ? 1.39 : on ? 0.54 : 0
    for (const g of glows) {
      g.visible = brake || on
      g.scale.setScalar(brake ? 0.445 : 0.254)
    }
  }
}

function badging(root: T.Group, f: Finish, late: boolean) {
  const bright = mat(0xe1e4e9, 0.597, 0.157)
  bright.name = 'Mitsubishi chrome'
  const red = mat(0xce0c22, 0.227, 0.23)
  red.name = 'Three diamonds'
  red.emissive.setHex(0x550309)
  const center = late ? 0.753 : 0.697
  const atBadge = (a: number, b: number, d: number) =>
    late ? at(a, center + b, d) : at(0.696 + 0.405 * a, center + 0.405 * b, 0.0045)
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * PI) / 3
    const vertex = (u: number, v: number, d: number) => {
      const z = 0.0116 * (u - v),
        y = 0.0201 * (u + v)
      return atBadge(z * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - z * Math.sin(a), d)
    }
    patch(root, 'Red lozenge', red, 5, 5, (u, v) => vertex(u, v, 0.014))
    for (const j of [0, 1]) {
      sweep(root, 'Chrome surround', bright, 0.00105, (u) => vertex(u, j, 0.014), 8)
      sweep(root, 'Chrome surround', bright, 0.00105, (v) => vertex(j, v, 0.014), 8)
    }
  }
  const lock = at(0, 0.812, 0.012)
  for (const [r, d, m] of [
    [0.014, 0.0, f.seal],
    [0.009, 0.003, bright],
  ] as const) {
    add(
      root,
      'Hatch lock',
      new T.CylinderGeometry(r, r, 0.006, 24).rotateZ(PI / 2),
      m,
      lock.x + d,
      lock.y,
    )
  }
  add(root, 'Key slot', new T.BoxGeometry(0.002, 0.011, 0.002), f.dark, lock.x + 0.006, lock.y)
  const badge = (
    name: string,
    z: number,
    w: number,
    h: number,
    draw: (c: CanvasRenderingContext2D) => void,
    y = 0.698,
    depth = 0.0025,
  ) => {
    const m = bright.clone()
    m.name = name
    m.alphaTest = 0.41
    m.map = tex(1024, 128, (c) => {
      c.fillStyle = c.strokeStyle = '#ffffff'
      draw(c)
    })
    const shadow = mat(0x050612, 0.1, 0.498)
    shadow.name = name + ' shadow'
    shadow.map = m.map
    shadow.alphaTest = 0.33
    for (const [i, material] of [shadow, m].entries()) {
      patch(root, name, material, 28, 6, (u, v) =>
        at(z + (0.5 - u) * w, y + (v - 0.5) * h + 0.0016 * i, depth + 0.0015 * i),
      )
    }
  }

  // Stretched, square-cornered GTO lettering on the curved panel.
  const wordmark = (c: CanvasRenderingContext2D) => {
    c.translate(10, 6)
    c.scale(1.05, 1)
    c.fill(new Path2D('M308 4H98C-26 4 -26 111 98 111H308V48H145V69H235V86H113C45 86 44 29 116 29H308Z'))
    c.fill(new Path2D('M348 4H611V31H519V111H441V31H348Z'))
    c.beginPath()
    c.roundRect(649, 4, 305, 107, 53.5)
    c.roundRect(721, 29, 161, 57, 28.5)
    c.fill('evenodd')
  }
  if (late) badge('GTO hatch lettering', -0.533, 0.147, 0.025, wordmark, 0.878, 0.0028)
  else {
    badge('GTO centre lettering', 0, 0.251, 0.035, wordmark, 0.766, 0.009)
    badge('MITSUBISHI', 0.563, 0.209, 0.022, (c) => {
      c.font = '900 150px Arial, sans-serif'
      c.lineWidth = 4
      c.strokeText('MITSUBISHI', 8, 118, 1008)
      c.fillText('MITSUBISHI', 8, 118, 1008)
    })
  }
}
export function createTail(body: T.Group, f: Finish, late = false) {
  const root = new T.Group()
  root.name = late ? 'Z16A • August rear assembly' : 'Z16A • Early rear assembly'
  body.add(root)
  for (const s of [-1, 1]) bodywork(root, f, s)
  lowerDetails(root, f)
  badging(root, f, late)
  const setLights = lighting(root, f, late)
  setLights(false, true)
  return setLights
}
