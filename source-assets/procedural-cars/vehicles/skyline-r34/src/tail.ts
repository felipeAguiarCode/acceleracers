import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  patch,
  sweep,
  tex,
  V,
  haloTexture,
  PI,
  mix,
  smooth,
  spline,
  type Finish,
} from './geometry'

// White passenger-car registration, painted with paths to avoid local font dependencies.
export function plateMaterial() {
  const plate = mat(0xfffef2, 0.13, 0.34)
  plate.name = 'Yokohama 33 · 34-00'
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
    c.stroke(new Path2D('M76 310Q139 322 203 289 M118 254Q148 326 186 358Q94 331 87 385Q83 430 178 425'))
    c.save()
    c.translate(250, 229)
    c.scale(1.42, 1.67)
    c.lineWidth = 19
    c.stroke(new Path2D(three))
    c.restore()
    c.lineWidth = 30
    c.stroke(new Path2D('M508 442V230H497L413 368H548 M592 337H632'))
    for (const x of [685, 849]) {
      c.beginPath()
      c.roundRect(x, 229, 106, 212, 50)
      c.stroke()
    }
  })
  return plate
}

// Width at the interface with the rear wings, joined by linear interpolation.
const SIDE = [
  [0.152, 0.815],
  [0.22, 0.84],
  [0.282, 0.86],
  [0.445, 0.874],
  [0.585, 0.866],
  [0.615, 0.846],
  [0.638, 0.842],
  [0.65, 0.839],
  [0.72, 0.848],
  [0.885, 0.839],
  [0.968, 0.819],
  [1.006, 0.792],
  [1.022, 0.75],
]
const PROFILE = [
  [0.152, 2.252],
  [0.162, 2.271],
  [0.205, 2.28],
  [0.233, 2.282],
  [0.251, 2.292],
  [0.27, 2.296],
  [0.287, 2.3],
  [0.316, 2.313],
  [0.37, 2.328],
  [0.422, 2.337],
  [0.48, 2.34],
  [0.526, 2.34],
  [0.544, 2.337],
  [0.557, 2.33],
  [0.566, 2.305],
  [0.58, 2.291],
  [0.608, 2.285],
  [0.633, 2.281],
  [0.65, 2.278],
  [0.661, 2.271],
  [0.677, 2.26],
  [0.7, 2.259],
  [0.755, 2.257],
  [0.88, 2.247],
  [0.929, 2.245],
  [0.949, 2.248],
  [0.976, 2.246],
  [0.996, 2.236],
  [1.006, 2.225],
  [1.016, 2.194],
  [1.022, 2.151],
]
function width(y: number) {
  let i = 1
  while (i < SIDE.length - 1 && y > SIDE[i][0]) i++
  const [a, w] = SIDE[i - 1],
    [b, q] = SIDE[i]
  return mix(w, q, (y - a) / (b - a))
}
function point(s: number, t: number, y: number, d = 0) {
  const apex = spline(PROFILE, y)
  const q = 0.752 - 0.026 * smooth(0.89, 1.022, y)
  const r = 0.021 - 0.009 * smooth(0.996, 1.022, y)
  const h = y + 0.009 * smooth(0.988, 1.022, y) * (1 - Math.min(t, 1) ** 2)
  if (t <= 1) return V(apex - r * t * t + d, h, s * q * t)
  const a = ((t - 1) * PI) / 2
  return V(2.115 + (apex - r - 2.115 + d) * Math.cos(a), h, s * (q + (width(y) - q + d) * Math.sin(a)))
}
function rear(z: number, y: number, d = 0) {
  const q = 0.752 - 0.026 * smooth(0.89, 1.022, y)
  const t =
    Math.abs(z) <= q
      ? Math.abs(z) / q
      : 1 + (2 / PI) * Math.asin(Math.min(1, (Math.abs(z) - q) / (width(y) - q)))
  return point(Math.sign(z) || 1, t, y, d)
}

function shell(root: T.Group, f: Finish, s: number) {
  const floor = (t: number) => {
    const z = Math.abs(point(s, t, 0.152).z)
    const aperture = s > 0 ? 0.125 * Math.sqrt(Math.max(0, 1 - ((z - 0.48) / 0.127) ** 4)) : 0
    return 0.152 + aperture + 0.007 * smooth(0.73, 0.67, z)
  }
  const skin = (t: number, y: number) => {
    const z = Math.abs(point(s, t, y).z)
    const pocket =
      (1 - smooth(0.193, 0.212, z)) * (1 - smooth(0.458, 0.479, y)) * smooth(0.213, 0.242, y)
    const apron =
      0.022 * (1 - smooth(0.702, 0.725, z)) * (1 - smooth(0.281, 0.292, y)) * smooth(0.143, 0.165, y)
    return point(s, t, y, apron - 0.055 * pocket)
  }
  const lower = (u: number, v: number) => {
    const bottom = floor(2 * u)
    const y =
      v < 1 / 3
        ? mix(0.152, 0.22, 3 * v)
        : v < 2 / 3
          ? mix(0.22, 0.282, 3 * v - 1)
          : mix(0.282, 0.316, 3 * v - 2)
    return skin(2 * u, mix(bottom, 0.316, (y - 0.152) / 0.164))
  }
  patch(root, 'V-spec lower skirt', f.paint, 196, 36, lower, s > 0)
  patch(root, 'Bumper underside', f.dark, 196, 1, (u, v) =>
    lower(u, 0).add(V(-0.133 * v * (1 - u ** 8), 0.004 * v, -s * 0.139 * u * v)),
  )
  const rows = [
    0.316, 0.37, 0.422, 0.445, 0.456, 0.462, 0.468, 0.473, 0.479, 0.49, 0.526, 0.544, 0.557, 0.566, 0.58,
    0.585, 0.608, 0.615, 0.633, 0.638, 0.65, 0.661, 0.677, 0.7, 0.72, 0.755, 0.88, 0.885, 0.929, 0.949,
    0.968, 0.976, 0.996, 1.006, 1.016, 1.022,
  ]
  const samples: number[] = []
  for (let i = 0; i < rows.length - 1; i++) {
    const count = Math.max(2, Math.ceil((rows[i + 1] - rows[i]) / 0.012))
    for (let k = 0; k < count; k++) samples.push(mix(rows[i], rows[i + 1], k / count))
  }
  samples.push(1.022)
  patch(
    root,
    'Tail bodywork',
    f.paint,
    128,
    samples.length - 1,
    (u, v) => skin(u * 2, samples[Math.round(v * (samples.length - 1))]),
    s > 0,
  )
  patch(
    root,
    'Deck lip',
    f.paint,
    80,
    4,
    (u, v) => {
      const p = point(s, 2 * u, 1.022)
      return V(mix(2.115, p.x, v), mix(1.031 - 0.009 * (p.z / 0.75) ** 2, p.y, v), p.z)
    },
    s < 0,
  )
  const gutter = (y: number, a: number, b: number, r: number) => {
    sweep(root, 'Panel joint', f.dark, r, (u) => point(s, mix(a, b, u), y, 0.0006), 62)
  }
  gutter(0.651, 0.518, 2, 0.0021)
  gutter(0.684, 0, 0.505, 0.0023)
  const cut = [
    [0.782, 1.022],
    [0.765, 1.003],
    [0.751, 0.985],
    [0.706, 0.965],
    [0.59, 0.926],
    [0.55, 0.905],
    [0.531, 0.88],
    [0.514, 0.8],
    [0.505, 0.735],
    [0.503, 0.68],
    [0.507, 0.66],
    [0.518, 0.651],
  ]
  // The rear lamp panel follows the curved edge of the boot lid.
  sweep(
    root,
    'Boot shut line',
    f.seal,
    0.0024,
    (u) => {
      const k = u * (cut.length - 1),
        i = Math.min(cut.length - 2, Math.floor(k))
      const a = k - i
      return point(s, mix(cut[i][0], cut[i + 1][0], a), mix(cut[i][1], cut[i + 1][1], a), 0.0004)
    },
    122,
  )
  sweep(
    root,
    'Deck seam',
    f.seal,
    0.0024,
    (u) => V(mix(2.115, point(s, 0.782, 1.022).x, u), 1.031 - 0.009 * 0.782 ** 2, s * 0.726 * 0.782),
    22,
  )
  for (const z of [0.256, 0.695]) {
    patch(
      root,
      'Diffuser cheek',
      f.paint,
      8,
      14,
      (u, v) => {
        const y = mix(0.166, 0.28, v),
          w = smooth(0.16, 0.18, y) * smooth(0.282, 0.265, y)
        return rear(s * (z + (u - 0.5) * 0.024), y, 0.019 + 0.012 * Math.sin(PI * u) * w)
      },
      s > 0,
    )
  }
}

function diffuser(root: T.Group, f: Finish) {
  const dark = mat(0x131619, 0.18, 0.51)
  dark.name = 'V·spec diffuser'
  const steel = mat(0x44474e, 0.8, 0.29)
  const soot = mat(0x020203, 0.005, 0.98)
  // The left side of the diffuser is relieved below the tailpipe.
  const tray = new T.Shape()
  tray.moveTo(0.66, 0.16)
  tray.lineTo(-0.359, 0.16)
  tray.bezierCurveTo(-0.401, 0.16, -0.403, 0.128, -0.427, 0.128)
  tray.lineTo(-0.536, 0.128)
  tray.bezierCurveTo(-0.563, 0.128, -0.566, 0.16, -0.609, 0.16)
  tray.lineTo(-0.66, 0.16)
  tray.lineTo(-0.642, 0.113)
  tray.lineTo(0.642, 0.113)
  tray.closePath()
  const pan = new T.ExtrudeGeometry(tray, {
    depth: 0.162,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 2,
  })
  add(root, 'Diffuser tray', pan.rotateY(PI / 2), dark, 2.119, 0, 0)
  for (const s of [-1, 1]) {
    const fin = add(
      root,
      'Diffuser vane',
      new RoundedBoxGeometry(0.162, 0.074, 0.013, 2, 0.006),
      f.dark,
      2.203,
      0.13,
      s * 0.255,
    )
    fin.rotation.z = 0.105
    add(
      root,
      'Skid plate',
      new RoundedBoxGeometry(0.075, 0.052, 0.034, 2, 0.008),
      dark,
      2.18,
      0.123,
      0.636 * s,
    )
  }
  add(
    root,
    'Undertray centre',
    new RoundedBoxGeometry(0.165, 0.069, 0.5, 3, 0.012),
    dark,
    2.204,
    0.126,
    0,
  )
  add(
    root,
    'Wheel well shadow',
    new RoundedBoxGeometry(0.038, 0.193, 0.331, 2, 0.014),
    soot,
    2.138,
    0.219,
    0.48,
  )
  add(root, 'Muffler', new RoundedBoxGeometry(0.075, 0.14, 0.287, 3, 0.032), steel, 2.157, 0.205, 0.484)
  const pipe = (
    m: T.Material,
    name: string,
    r: number,
    length: number,
    x: number,
    z: number,
    open = true,
  ) => {
    const geo = new T.CylinderGeometry(r, r, length, 52, 1, open).rotateZ(-PI / 2)
    const o = add(root, name, geo, m, x - length * 0.5, 0.21, z - 0.037 * length)
    o.rotation.y = -0.074
  }
  pipe(steel, 'Stainless silencer', 0.078, 0.14, 2.265, 0.479)
  pipe(f.chrome, 'Polished exhaust', 0.069, 0.139, 2.331, 0.484)
  pipe(soot, 'Exhaust bore', 0.064, 0.13, 2.331, 0.484)
  pipe(soot, 'Baffle', 0.063, 0.006, 2.249, 0.478, false)
  const lip = add(
    root,
    'Rolled tip',
    new T.TorusGeometry(0.0665, 0.0029, 9, 52),
    f.chrome,
    2.331,
    0.21,
    0.484,
  )
  lip.rotation.y = PI / 2 - 0.074
}

function license(root: T.Group, f: Finish) {
  add(
    root,
    'Plate backing',
    new RoundedBoxGeometry(0.021, 0.2, 0.382, 2, 0.009),
    f.dark,
    2.274,
    0.352,
    0,
  )
  add(
    root,
    'Plate frame',
    new RoundedBoxGeometry(0.012, 0.177, 0.349, 2, 0.005),
    f.chrome,
    2.286,
    0.352,
    0,
  )
  add(
    root,
    'Yokohama registration',
    new T.PlaneGeometry(0.33, 0.165).rotateY(PI / 2),
    plateMaterial(),
    2.293,
    0.352,
    0,
  )
  for (const s of [-1, 1]) {
    const r = s > 0 ? 0.01 : 0.005
    add(
      root,
      'Plate seal',
      new T.CylinderGeometry(r, r, 0.006, 12).rotateZ(PI / 2),
      f.chrome,
      2.295,
      0.408,
      0.105 * s,
    )
    add(
      root,
      'Plate lamp',
      new RoundedBoxGeometry(0.026, 0.018, 0.052, 2, 0.006),
      f.seal,
      2.294,
      0.444,
      0.112 * s,
    )
  }
}

function optic(name: string, color: number, emission: number) {
  const m = mat(color, 0.265, 0.182)
  m.name = name
  m.emissive.setHex(emission)
  m.emissiveIntensity = 0.095
  m.map = m.emissiveMap = tex(256, 256, (c) => {
    const light = c.createRadialGradient(128, 128, 10, 128, 128, 143)
    light.addColorStop(0, 'white')
    light.addColorStop(0.35, '#d3d3d3')
    light.addColorStop(0.54, '#9f9f9f')
    light.addColorStop(0.84, '#dcdcdc')
    light.addColorStop(1, '#616161')
    c.fillStyle = light
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 256; i += 6) {
      c.fillStyle = 'rgba(255,255,255,.46)'
      c.fillRect(i, 0, 1.5, 256)
      c.fillRect(0, i, 256, 1.5)
      c.fillStyle = 'rgba(0,0,0,.47)'
      c.fillRect(i + 2, 0, 1.25, 256)
      c.fillRect(0, i + 2, 256, 1.25)
    }
  })
  return m
}

function lamps(root: T.Group, f: Finish) {
  const red = optic('Stop lamps', 0xe7070d, 0xff0803)
  const amber = optic('Amber indicators', 0xff7405, 0xff6501)
  const reverse = optic('Reverse lamp', 0xf5f2e4, 0xedeccf)
  const fog = optic('Rear fog lamp', 0xd11009, 0xff2203)
  const third = optic('Centre brake light', 0xb20706, 0xf90403)
  const ruby = mat(0x97060c, 0.22, 0.21)
  ruby.name = 'Ruby rings'
  ruby.emissive.setHex(0xfe0503)
  const glass = mat(0x53040c, 0.24, 0.214)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1205,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  const halos: T.Sprite[] = []
  for (const s of [-1, 1]) {
    for (const outer of [false, true]) {
      const z = s * (outer ? 0.677 : 0.491)
      const y = outer ? 0.853 : 0.831
      const r = outer ? 0.1 : 0.08
      const arc = (k: number, t: number, d: number) => {
        const angle = 2 * PI * t
        return rear(z + k * r * Math.cos(angle), y + k * r * Math.sin(angle), d)
      }
      const cup = (name: string, m: T.Material, profile: number[][]) => {
        patch(root, name, m, 64, profile.length - 1, (u, v) => {
          const [k, d] = profile[Math.round(v * (profile.length - 1))]
          return arc(k, u, d)
        })
      }
      cup('Taillight recess', f.paint, [
        [1.081, 0],
        [1.06, 0.0025],
        [1.03, 0.004],
        [1, 0.0021],
      ])
      cup('Rubber gasket', f.seal, [
        [1.018, 0.0021],
        [1.002, 0.005],
        [0.953, 0.005],
        [0.926, 0.0031],
      ])
      cup('Outer lens rim', glass, [
        [0.964, 0.004],
        [0.94, 0.007],
        [0.922, 0.008],
        [0.897, 0.006],
      ])
      cup('Taillight bowl', ruby, [
        [0.916, 0.006],
        [0.871, 0.0055],
        [0.76, 0.0039],
        [0.642, 0.0022],
        [0.55, 0.0025],
        [0.514, 0.004],
      ])
      cup('Lamp barrel', glass, [
        [0.542, 0.0026],
        [0.528, 0.008],
        [0.513, 0.012],
        [0.484, 0.013],
      ])
      const m = outer ? red : amber
      patch(root, m.name, m, 26, 26, (u, v) => {
        const x = 1 - 2 * u,
          b = 2 * v - 1,
          k = x * Math.sqrt(1 - (b * b) / 2),
          l = b * Math.sqrt(1 - (x * x) / 2)
        return rear(z + r * 0.507 * k, y + r * 0.507 * l, 0.012 + 0.009 * (1 - k * k - l * l))
      })
      if (outer) {
        const h = new T.Sprite(glow)
        h.position.copy(rear(z, y, 0.033))
        halos.push(h)
        root.add(h)
      }
    }
    const lens = s > 0 ? reverse : fog
    const z = s * 0.28
    const p = rear(z, 0.42)
    const box = (m: T.Material, h: number, w: number, d: number, x: number) => {
      const o = add(
        root,
        'Auxiliary lamp',
        new RoundedBoxGeometry(d, h, w, 2, 0.009),
        m,
        p.x + x,
        p.y,
        z,
      )
      o.rotation.y = s * 0.02
    }
    box(f.seal, 0.085, 0.161, 0.018, -0.005)
    box(f.chrome, 0.075, 0.15, 0.018, -0.003)
    box(lens, 0.065, 0.142, 0.014, 0.001)
  }
  const h = rear(0, 0.988)
  add(
    root,
    'Brake lamp seal',
    new RoundedBoxGeometry(0.014, 0.03, 0.189, 2, 0.006),
    f.seal,
    h.x - 0.004,
    h.y,
    0,
  )
  add(
    root,
    'Third brake light',
    new RoundedBoxGeometry(0.012, 0.021, 0.178, 2, 0.005),
    third,
    h.x,
    h.y,
    0,
  )
  return (brake: boolean, on: boolean) => {
    red.emissiveIntensity = brake ? 4.7 : on ? 1.11 : 0.042
    ruby.emissiveIntensity = brake ? 1.73 : on ? 0.395 : 0.035
    third.emissiveIntensity = brake ? 3.99 : 0.14
    glow.opacity = brake ? 1.21 : on ? 0.54 : 0
    for (const h of halos) {
      h.visible = brake || on
      h.scale.setScalar(brake ? 0.535 : 0.329)
    }
  }
}

function badges(root: T.Group, f: Finish) {
  const bright = mat(0xe3e3df, 0.73, 0.184)
  bright.name = 'Brushed badges'
  const word = (
    name: string,
    z: number,
    y: number,
    w: number,
    h: number,
    d: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) => {
    const m = mat(0xffffff, 0.31, 0.27)
    m.map = tex(512, 256, draw)
    m.alphaTest = 0.4
    m.name = name
    patch(root, name, m, 14, 6, (u, v) => rear(z + (0.5 - u) * w, y + (v - 0.5) * h, d))
  }
  word('V·spec II', -0.704, 0.615, 0.147, 0.028, 0.004, (c) => {
    c.fillStyle = '#f7f6ef'
    c.font = 'italic 900 214px Arial,sans-serif'
    c.fillText('V·spec II', 8, 201, 498)
  })
  word('GT-R emblem', -0.302, 0.766, 0.087, 0.066, 0.005, (c) => {
    c.fillStyle = '#141516'
    c.fillRect(47, 17, 412, 67)
    c.font = 'italic 900 116px Arial,sans-serif'
    c.textAlign = 'center'
    c.save()
    c.scale(2.32, 1)
    c.fillStyle = '#f3f4f4'
    c.fillText('GT', 108, 90, 181)
    c.restore()
    const R = new Path2D(
      'M41 98 H351 Q451 98 451 144 Q451 179 376 184 L473 242 H323 L228 190 H161 V242 H41 Z M161 128V159H315 Q339 159 339 143 Q339 128 315 128Z',
    )
    c.strokeStyle = '#090705'
    c.lineWidth = 23
    c.stroke(R)
    c.strokeStyle = '#f5f3ef'
    c.lineWidth = 14
    c.stroke(R)
    c.fillStyle = '#db0013'
    c.fill(R, 'evenodd')
  })
  const k = rear(-0.301, 0.853)
  for (const [r, d, m] of [
    [0.023, 0.002, f.dark],
    [0.017, 0.005, bright],
  ] as const)
    add(root, 'Boot lock', new T.CylinderGeometry(r, r, 0.006, 28).rotateZ(PI / 2), m, k.x + d, k.y, k.z)
  add(root, 'Key slot', new T.BoxGeometry(0.003, 0.0027, 0.018), f.dark, k.x + 0.008, k.y, k.z)
  const p = rear(0, 0.823)
  add(
    root,
    'Nissan oval',
    new T.TorusGeometry(0.03, 0.0045, 8, 40).rotateY(PI / 2).scale(1, 0.89, 1),
    bright,
    p.x + 0.004,
    p.y,
    0,
  )
  add(
    root,
    'Emblem bar',
    new RoundedBoxGeometry(0.009, 0.022, 0.081, 2, 0.004),
    bright,
    p.x + 0.005,
    p.y,
    0,
  )
  word('NISSAN', 0, 0.823, 0.071, 0.019, 0.011, (c) => {
    c.fillStyle = '#131617'
    c.font = 'bold 235px sans-serif'
    c.fillText('NISSAN', 7, 219, 502)
  })
  // Raised block strokes catch highlights along the lower edge of the boot lid.
  const letters = [
    [
      [0.98, 1],
      [0.12, 1],
      [0, 0.88],
      [0, 0.6],
      [0.1, 0.51],
      [0.9, 0.51],
      [1, 0.41],
      [1, 0.12],
      [0.88, 0],
      [0, 0],
    ],
    [
      [0, 0],
      [0, 1],
    ],
    [
      [1, 1],
      [0.15, 0.52],
      [1, 0],
    ],
    [
      [0, 1],
      [0.5, 0.5],
      [1, 1],
    ],
    [
      [0.5, 0.5],
      [0.5, 0],
    ],
    [
      [0, 1],
      [0, 0],
      [1, 0],
    ],
    [
      [0.5, 0],
      [0.5, 1],
    ],
    [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
    [
      [1, 0],
      [0, 0],
      [0, 1],
      [1, 1],
    ],
    [
      [0, 0.5],
      [0.93, 0.5],
    ],
  ]
  const darkBlue = mat(0x131a27, 0.26, 0.37)
  darkBlue.name = 'SKYLINE embossing'
  for (const [i, pattern] of letters.entries()) {
    const index = [0, 1, 1, 2, 2, 3, 4, 5, 6, 6][i]
    const z0 = 0.3 - index * 0.087
    for (let j = 1; j < pattern.length; j++) {
      const [x0, y0] = pattern[j - 1],
        [x1, y1] = pattern[j]
      const line = (t: number, depth: number) =>
        rear(z0 - 0.066 * mix(x0, x1, t), 0.643 + 0.025 * mix(y0, y1, t), depth)
      sweep(root, 'Skyline shadow', darkBlue, 0.0037, (t) => line(t, 0.001), 6)
      sweep(root, 'Skyline face', f.paint, 0.0031, (t) => line(t, 0.003), 6)
    }
  }
}

export function createTail(body: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = 'BNR34 · Tail assembly'
  body.add(root)
  for (const s of [-1, 1]) shell(root, f, s)
  diffuser(root, f)
  license(root, f)
  badges(root, f)
  const lights = lamps(root, f)
  lights(false, true)
  return lights
}
