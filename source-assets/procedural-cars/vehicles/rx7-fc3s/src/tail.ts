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
  plate.name = 'Yokohama 33 · FC3S'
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
    c.beginPath()
    c.arc(319, 329, 21, 0, PI * 2)
    c.fill()
    c.lineWidth = 32
    c.lineCap = 'square'
    c.stroke(new Path2D('M437 257V230H559L475 439 M665 265L704 231V440'))
    c.save()
    c.translate(809, 230)
    c.scale(1.5, 1.68)
    c.lineWidth = 20
    c.stroke(new Path2D(three))
    c.restore()
  })
  return plate
}

function plateAssembly(root: T.Group, f: Finish) {
  add(
    root,
    'Registration surround',
    new RoundedBoxGeometry(0.026, 0.184, 0.367, 2, 0.009),
    f.seal,
    2.041,
    0.64,
    0,
  )
  add(
    root,
    'Yokohama plate',
    new T.PlaneGeometry(0.33, 0.165).rotateY(PI / 2),
    plateMaterial(),
    2.0548,
    0.64,
    0,
  )
  const bulb = mat(0xffe8cb, 0.12, 0.33)
  bulb.emissive.setHex(0x907b57)
  for (const s of [-1, 1]) {
    add(
      root,
      'Number plate light',
      new RoundedBoxGeometry(0.023, 0.077, 0.016, 2, 0.006),
      f.dark,
      2.057,
      0.642,
      0.177 * s,
    )
    add(root, 'Lamp glass', new T.BoxGeometry(0.012, 0.046, 0.003), bulb, 2.06, 0.642, 0.168 * s)
    const r = s > 0 ? 0.01 : 0.005
    add(
      root,
      'Plate stud',
      new T.CylinderGeometry(r, r, 0.005, 14).rotateZ(PI / 2),
      f.chrome,
      2.057,
      0.698,
      0.105 * s,
    )
  }
}

function ribbed(name: string, color: number, emission: number, cols: number, pupil = false) {
  const m = mat(color, 0.22, 0.235)
  m.name = name
  m.emissive.setHex(emission)
  m.emissiveIntensity = 0.135
  m.map = m.emissiveMap = tex(cols * 8, 256, (c) => {
    const w = cols * 8
    if (pupil) {
      const light = c.createRadialGradient(128, 128, 6, 128, 128, 129)
      light.addColorStop(0, '#fff')
      light.addColorStop(0.48, '#e1e1e1')
      light.addColorStop(0.74, '#adadad')
      light.addColorStop(0.91, '#d4d4d4')
      light.addColorStop(1, '#505050')
      c.fillStyle = light
    } else {
      const g = c.createLinearGradient(0, 0, 0, 256)
      g.addColorStop(0, '#666')
      g.addColorStop(0.15, '#d4d4d4')
      g.addColorStop(0.67, '#f1f1f1')
      g.addColorStop(1, '#797979')
      c.fillStyle = g
    }
    c.fillRect(0, 0, w, 256)
    for (let x = 0; x < w; x += 8) {
      c.fillStyle = 'rgba(255,255,255,.41)'
      c.fillRect(x, 0, 2, 256)
      c.fillStyle = 'rgba(0,0,0,.41)'
      c.fillRect(x + 2, 0, 2, 256)
    }
    for (let y = 0; y < 256; y += 9) {
      c.fillStyle = 'rgba(255,255,255,.28)'
      c.fillRect(0, y, w, 1.5)
      c.fillStyle = 'rgba(0,0,0,.39)'
      c.fillRect(0, y + 2, w, 1.5)
    }
    if (pupil)
      for (const r of [34, 65, 110, 116]) {
        c.lineWidth = 3
        c.strokeStyle = 'rgba(125,125,125,.39)'
        c.beginPath()
        c.arc(128, 128, r, 0, 2 * PI)
        c.stroke()
      }
  })
  return m
}

// u in [0, 1] traverses the rear face. [1, 2] turns into the quarter panels.
const quarterWidth = (y: number) =>
  spline(
    [
      [0.228, 0.748],
      [0.35, 0.786],
      [0.43, 0.818],
      [0.52, 0.818],
      [0.546, 0.807],
      [0.737, 0.809],
    ],
    y,
  )
function fascia(s: number, u: number, y: number, out = 0) {
  if (u <= 1) return V(2.038 - 0.022 * u * u + out, y, s * 0.7 * u)
  const angle = ((u - 1) * PI) / 2
  return V(
    1.81 + (0.206 + out) * Math.cos(angle),
    y,
    s * (0.7 + (quarterWidth(y) - 0.7 + out) * Math.sin(angle)),
  )
}

function lettering(root: T.Group, s: number) {
  const badge = mat(0xe6e7ec, 0.49, 0.28)
  badge.name = s > 0 ? 'Mazda lettering' : 'RX-7 lettering'
  badge.map = tex(512, 128, (c) => {
    c.fillStyle = '#fff'
    c.save()
    c.scale(512 / 464, 128 / 100)
    if (s > 0) {
      // Early block Mazda logotype.
      c.fill(
        new Path2D(
          'M4 89V32Q4 13 23 13H101Q120 13 120 32V89H98V35Q98 32 94 32H73V89H51V32H30Q26 32 26 35V89Z',
        ),
      )
      for (const x of [131, 368]) {
        c.save()
        c.translate(x, 0)
        c.fill(
          new Path2D(
            'M5 13H66Q88 13 88 35V89H24Q1 89 1 65T24 41H66V36Q66 31 59 31H5ZM66 59H29Q22 59 22 65Q22 71 29 71H66Z',
          ),
          'evenodd',
        )
        c.restore()
      }
      c.fill(
        new Path2D(
          'M228 13H310V31L259 71H310V89H224V70L276 31H228Z M362 2V89H335Q314 89 314 63V39Q314 13 335 13H342V2ZM342 32H339Q333 32 333 40V62Q333 70 339 70H342Z',
        ),
        'evenodd',
      )
    } else {
      c.transform(1, 0, -0.25, 1, 25, 0)
      c.fill(
        new Path2D(
          'M2 89V10H111Q130 10 130 36Q130 57 109 57L130 89H98L79 59H26V89ZM26 28V42H99Q106 42 106 35Q106 28 99 28Z M134 10H171L201 36L231 10H265L217 49L267 89H230L199 63L168 89H133L183 49Z M265 44H321V60H265Z M325 10H436V31L369 89H331L406 29H325Z',
        ),
        'evenodd',
      )
    }
    c.restore()
  })
  badge.alphaTest = 0.4
  patch(
    root,
    badge.name,
    badge,
    12,
    1,
    (u, v) => fascia(s, (0.259 + s * (0.5 - u) * 0.119) / 0.7, 0.638 + v * 0.027, 0.008),
    false,
  )
}

function buildLights(root: T.Group, f: Finish) {
  const smoked = mat(0x35040c, 0.35, 0.22)
  smoked.name = 'Smoked rear lens'
  const red = ribbed('Stop lamps', 0xe10c0e, 0xff0a03, 32, true)
  const amber = ribbed('Amber indicators', 0xb83a09, 0xff6502, 32)
  const clear = ribbed('Reverse lamps', 0xbabab9, 0xe9efe5, 8)
  const reflector = ribbed('Red reflex inserts', 0xce0e0e, 0xee0906, 64)
  const trim = mat(0x181317, 0.33, 0.224)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff0e05,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  const halos: T.Sprite[] = []
  for (const s of [-1, 1]) {
    patch(root, 'Tail panel', f.dark, 64, 4, (u, v) => fascia(s, 2 * u, mix(0.546, 0.737, v)), s > 0)
    const panel = (
      name: string,
      m: T.Material,
      start: number,
      end: number,
      a: number,
      b: number,
      d: number,
      n = 24,
    ) =>
      patch(
        root,
        name,
        m,
        n,
        7,
        (u, v) => {
          const t = mix(start, end, u)
          const ease = t > 1 ? smooth(1.98, 1.5, t) : 1
          return fascia(s, t, mix(a, b - 0.026 * (1 - ease), v), d + 0.001 * (1 - (2 * v - 1) ** 4))
        },
        s > 0,
      )
    panel('Smoked housing', smoked, 0.272, 1.943, 0.583, 0.729, 0.0022, 58)
    panel('Reverse bezel', f.dark, 0.462, 0.566, 0.59, 0.722, 0.004)
    panel('Reverse lens', clear, 0.472, 0.556, 0.597, 0.716, 0.005)
    panel('Indicator', amber, 0.952, 1.87, 0.59, 0.724, 0.004, 32)
    panel('Reflector', reflector, 0.557, 0.922, 0.555, 0.576, 0.002)
    for (const z of [0.459, 0.595]) {
      const r = 0.063
      const centre = fascia(s, z / 0.7, 0.653, 0.003)
      const ring = (name: string, m: T.Material, radius: number, depth: number) => {
        const g = new T.TorusGeometry(radius, 0.0023, 7, 46)
        const hoop = add(root, name, g, m, centre.x + depth, centre.y, centre.z)
        hoop.rotation.y = PI / 2 - (s * 0.063 * z) / 0.7
      }
      ring('Lens bezel', trim, r + 0.002, 0.0012)
      ring('Ruby rim', smoked, r - 0.002, 0.002)
      patch(root, 'Round brake light', red, 22, 34, (u, v) => {
        const x = 1 - 2 * u,
          y = 2 * v - 1
        const k = y * Math.sqrt(1 - (x * x) / 2)
        const a = x * Math.sqrt(1 - (y * y) / 2)
        return fascia(s, (z + a * r * s) / 0.7, 0.653 + r * k, 0.004 + 0.006 * (1 - k * k - a * a))
      })
      const h = new T.Sprite(glow)
      h.position.copy(centre).add(V(0.017, 0, 0))
      root.add(h)
      halos.push(h)
    }
    const line = (name: string, y: number, d: number, mat: T.Material, r: number) =>
      sweep(root, name, mat, r, (t) => fascia(s, mix(0.27, 1.94, t), y, d), 56)
    sweep(root, 'Glass join', smoked, 0.0008, (t) => fascia(s, mix(0.462, 1.89, t), 0.654, 0.0061), 48)
    line('Bottom weatherstrip', 0.584, 0.003, f.seal, 0.002)
    line('Top weatherstrip', 0.733, 0.001, f.seal, 0.0027)
    lettering(root, s)
  }
  return (brake: boolean, on: boolean) => {
    red.emissiveIntensity = brake ? 5.1 : on ? 1.44 : 0.046
    reflector.emissiveIntensity = on ? 0.32 : 0.09
    glow.opacity = brake ? 1.4 : on ? 0.52 : 0
    for (const halo of halos) {
      halo.visible = brake || on
      halo.scale.setScalar(brake ? 0.372 : 0.231)
    }
  }
}

// Return the same side coordinates as the rear quarters at X = 1.810.
const CONTOUR = [
  [0.228, 2.049, 0.748],
  [0.234, 2.066, 0.75],
  [0.246, 2.076, 0.754],
  [0.263, 2.077, 0.759],
  [0.286, 2.067, 0.766],
  [0.312, 2.068, 0.774],
  [0.35, 2.101, 0.786],
  [0.39, 2.126, 0.802],
  [0.43, 2.133, 0.818],
  [0.441, 2.136, 0.818],
  [0.449, 2.132, 0.818],
  [0.454, 2.132, 0.818],
  [0.462, 2.134, 0.818],
  [0.491, 2.135, 0.818],
  [0.517, 2.135, 0.818],
  [0.52, 2.135, 0.818],
  [0.525, 2.132, 0.816],
  [0.535, 2.119, 0.812],
  [0.542, 2.096, 0.809],
  [0.546, 2.038, 0.807],
]
function bumperPoint(s: number, t: number, y: number, out = 0) {
  const end = spline(CONTOUR, y)
  const width = quarterWidth(y)
  const q = 0.7 - 0.071 * smooth(0.546, 0.228, y)
  const a = (t - 1) * PI * 0.5
  if (t <= 1) return V(end - 0.022 * t * t + out, y, s * q * t)
  return V(1.81 + (end - 0.022 - 1.81 + out) * Math.cos(a), y, s * (q + (width - q + out) * Math.sin(a)))
}

function createBumper(root: T.Group, f: Finish, s: number) {
  const rim = (t: number, v: number) => {
    const z = bumperPoint(s, t, 0.228).z
    const delta = Math.abs(Math.abs(z) - 0.562)
    const cut = 0.058 * Math.sqrt(Math.max(0, 1 - (delta / 0.073) ** 2))
    const y = mix(0.228 + cut, 0.35, v)
    return bumperPoint(s, t, y)
  }
  patch(root, 'Twin exhaust cutout', f.paint, 168, 14, (u, v) => rim(2 * u, v), s > 0)
  patch(root, 'Valance underside', f.dark, 142, 1, (u, v) =>
    rim(2 * u, 0).add(V(-0.175 * v * (1 - u ** 8), 0.012 * v, -s * 0.079 * u * v)),
  )
  for (let i = 6; i < CONTOUR.length - 1; i++) {
    const a = CONTOUR[i][0],
      b = CONTOUR[i + 1][0]
    patch(root, 'Rear bumper', f.paint, 68, 3, (u, v) => bumperPoint(s, 2 * u, mix(a, b, v)), s > 0)
  }
  const band = (t: number, v: number) => {
    const shift = 0.002 + 0.008 * (1 - Math.abs(2 * v - 1) ** 5) + 0.002 * smooth(0.35, 0.09, v)
    return bumperPoint(s, t * 2, 0.491 + 0.059 * (v - 0.5), shift)
  }
  patch(root, 'Body colour rub strip', f.paint, 72, 14, band, s > 0)
  for (const v of [0, 1]) {
    sweep(root, 'Strip edge', f.paint, 0.0027, (t) => band(t, v), 82)
  }
  sweep(root, 'Lamp panel edge', f.seal, 0.002, (u) => fascia(s, 2 * u, 0.546), 82)
}

function exhaust(root: T.Group, f: Finish, s: number) {
  const steel = mat(0x555961, 0.79, 0.29)
  const black = mat(0x020203, 0.025, 0.96)
  const z = 0.562 * s
  const tube = (name: string, m: T.Material, r: number, d: number, x: number, open = true) => {
    add(
      root,
      name,
      new T.CylinderGeometry(r, r, d, 42, 1, open).rotateZ(PI / 2),
      m,
      x - d * 0.5,
      0.222,
      z,
    )
  }
  add(root, 'Silencer', new RoundedBoxGeometry(0.317, 0.151, 0.205, 4, 0.07), steel, 1.817, 0.23, z)
  tube('Polished exhaust tip', f.chrome, 0.047, 0.252, 2.145)
  tube('Bore', black, 0.043, 0.171, 2.145)
  tube('Exhaust baffle', black, 0.043, 0.007, 1.992, false)
  add(
    root,
    'Rolled edge',
    new T.TorusGeometry(0.045, 0.0024, 8, 42).rotateY(PI / 2),
    f.chrome,
    2.145,
    0.222,
    z,
  )
}

export function createTail(parent: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = 'FC3S · Rear fascia'
  parent.add(root)
  plateAssembly(root, f)
  for (const s of [-1, 1]) {
    createBumper(root, f, s)
    exhaust(root, f, s)
  }
  add(root, 'Rear tray', new RoundedBoxGeometry(0.346, 0.12, 1.095, 3, 0.049), f.dark, 1.799, 0.267, 0)
  const light = buildLights(root, f)
  light(false, true)
  return light
}
