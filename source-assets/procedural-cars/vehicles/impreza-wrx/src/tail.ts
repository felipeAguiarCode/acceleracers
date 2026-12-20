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
  plate.name = 'Yokohama 33 · 20-06'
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
    c.font = '500 281px Arial,sans-serif'
    c.textAlign = 'center'
    for (const [i, x] of [311, 470, 726, 883].entries()) c.fillText('2006'[i], x, 441, 143)
    c.lineWidth = 29
    c.stroke(new Path2D('M570 351H630'))
  })
  return plate
}

const SIDE = [
  [0.152, 0.815],
  [0.22, 0.84],
  [0.282, 0.86],
  [0.445, 0.874],
  [0.545, 0.866],
  [0.575, 0.846],
  [0.598, 0.842],
  [0.61, 0.839],
  [0.67, 0.848],
  [0.825, 0.839],
  [0.902, 0.819],
  [0.94, 0.792],
  [0.956, 0.75],
]
const PROFILE = [
  [0.152, 2.112],
  [0.182, 2.144],
  [0.208, 2.165],
  [0.236, 2.176],
  [0.262, 2.178],
  [0.278, 2.185],
  [0.351, 2.211],
  [0.466, 2.226],
  [0.51, 2.227],
  [0.528, 2.226],
  [0.552, 2.218],
  [0.58, 2.197],
  [0.597, 2.164],
  [0.609, 2.155],
  [0.622, 2.158],
  [0.691, 2.158],
  [0.782, 2.153],
  [0.859, 2.144],
  [0.912, 2.135],
  [0.932, 2.13],
  [0.944, 2.12],
  [0.951, 2.108],
  [0.956, 2.093],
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
  const q = 0.716 - 0.009 * smooth(0.824, 0.956, y)
  const r = 0.038 - 0.025 * smooth(0.903, 0.956, y)
  const h = y + 0.022 * smooth(0.922, 0.956, y) * (1 - Math.min(t, 1) ** 2)
  if (t <= 1) return V(apex - r * t * t + d, h, s * q * t)
  const a = ((t - 1) * PI) / 2
  return V(
    2.035 + (apex - r - 2.035 + d) * Math.cos(a),
    h,
    s * (q + (width(y) - q + d) * Math.sin(a)),
  )
}
function rear(z: number, y: number, d = 0) {
  const q = 0.716 - 0.009 * smooth(0.824, 0.956, y)
  const t =
    Math.abs(z) <= q
      ? Math.abs(z) / q
      : 1 + (2 / PI) * Math.asin(Math.min(1, (Math.abs(z) - q) / (width(y) - q)))
  return point(Math.sign(z) || 1, t, y, d)
}

// The rising inboard edge of the lamp moulding also forms the return of the lid.
const cutY = 0.616,
  topY = 0.956,
  ledgeY = 0.916
const cut = (h: number) => {
  const t = (h - cutY) / (ledgeY - cutY)
  return 0.385 + 0.095 * t + 0.011 * t * t + 0.038 * (1 - Math.sqrt(Math.max(0, 1 - t ** 12)))
}
const topEdge = 0.703
const ratio = (z: number, y: number) => z / (0.716 - 0.009 * smooth(0.824, 0.956, y))
function shell(body: T.Group, lid: T.Group, f: Finish, s: number) {
  const contour = (u: number, v: number) => {
    const t = u * 2
    const z = Math.abs(point(s, t, 0.152).z)
    const w = s > 0 ? 0.075 * Math.sqrt(Math.max(0, 1 - ((z - 0.546) / 0.105) ** 4)) : 0
    const h = mix(0.152 + w, 0.607, v)
    const lateral = Math.abs(point(s, t, h).z)
    const diffuser = 0.039 * smooth(0.758, 0.685, lateral) * smooth(0.279, 0.237, h)
    const molding = 0.008 * smooth(0.75, 0.715, lateral) * smooth(0.389, 0.292, h)
    return point(s, t, h, -diffuser - molding)
  }
  patch(body, 'Rear bumper', f.paint, 148, 81, contour, s > 0)
  patch(body, 'Lower roll', f.dark, 96, 4, (u, v) =>
    contour(u, 0).add(V(-0.1 * v, 0, -0.063 * v * s)),
  )
  sweep(body, 'Bumper line', f.seal, 0.0035, (u) => point(s, 2 * u, 0.606, 0.0005), 96)
  const lower = (u: number, v: number) => {
    const z = 0.719 * u
    const t = ratio(z, 0.248)
    const rise = s > 0 ? 0.077 * Math.sqrt(Math.max(0, 1 - ((z - 0.546) / 0.105) ** 4)) : 0
    const h = (mix(0.154 + rise, 0.269 - 0.026 * u ** 6, v) - 0.152 - rise) / (0.607 - 0.152 - rise)
    return contour(t / 2, h).add(V(0.004, 0, 0))
  }
  patch(body, 'Rear diffuser', f.dark, 104, 9, lower, s > 0)
  sweep(body, 'Aerodynamic lip', f.seal, 0.004, (u) => lower(u, 1), 100)
  for (const z of [0.156, 0.349]) {
    add(
      body,
      'Rear strake',
      new RoundedBoxGeometry(0.196, 0.058, 0.013, 2, 0.006),
      f.dark,
      2.051,
      0.16,
      z * s,
    ).rotation.z = 0.185
  }
  patch(body, 'Garnish', f.paint, 112, 4, (u, v) => point(s, 2 * u, mix(0.607, cutY, v)), s > 0)
  const face = (u: number, v: number) => {
    const y = mix(cutY, ledgeY, Math.sin((PI * v) / 2))
    return point(s, mix(ratio(cut(y), y), 2, u), y)
  }
  patch(body, 'Taillight panel', f.paint, 104, 31, face, s > 0)
  const upper = (u: number, v: number) => {
    const y = mix(ledgeY, topY, 1 - (1 - v) ** 1.89)
    return point(s, mix(ratio(topEdge, y), 2, u), y)
  }
  patch(body, 'Tail corner', f.paint, 54, 28, upper, s > 0)
  const inner = (u: number, v: number) => {
    const y = mix(cutY, ledgeY, Math.sin((v * PI) / 2))
    const z = cut(y) * u
    const depth =
      0.061 *
      smooth(0.302 + 0.127 * (y - 0.636), 0.229 + 0.09 * (y - 0.636), z) *
      smooth(0.622, 0.659, y) *
      smooth(0.863, 0.828, y)
    return rear(s * z, y, -depth)
  }
  const upperLid = (u: number, v: number) =>
    rear(s * topEdge * u, mix(ledgeY, topY, 1 - (1 - v) ** 1.89))
  patch(lid, 'Trunk face', f.paint, 52, 28, inner, s > 0)
  patch(lid, 'Trunk face', f.paint, 56, 34, upperLid, s > 0)
  patch(lid, 'Boot liner', f.dark, 32, 14, (u, v) => inner(u, v).add(V(-0.024, 0, 0)), s < 0)
  patch(lid, 'Boot liner', f.dark, 38, 20, (u, v) => upperLid(u, v).add(V(-0.024, 0, 0)), s < 0)
  for (const seam of [
    (u: number) => inner(u, 0),
    (u: number) => inner(1, u),
    (u: number) => rear(s * mix(cut(ledgeY), topEdge, u), ledgeY),
    (u: number) => upperLid(1, u),
  ]) {
    sweep(lid, 'Boot seam', f.seal, 0.0028, seam, 48)
    patch(lid, 'Rolled hem', f.paint, 39, 3, (u, v) => seam(u).add(V(-0.024 * v, 0, 0)))
    patch(body, 'Trunk gasket', f.dark, 39, 3, (u, v) => seam(u).add(V(-0.027 - 0.056 * v, 0, 0)))
  }
  for (const center of [false, true]) {
    const p = (u: number) => (center ? upperLid(u, 1) : upper(u, 1))
    patch(
      center ? lid : body,
      'Deck lip',
      f.paint,
      48,
      5,
      (u, v) => {
        const a = p(u)
        return V(mix(2.035, a.x, v), mix(0.978 - 0.022 * (a.z / 0.75) ** 2, a.y, v), a.z)
      },
      s < 0,
    )
  }
  sweep(lid, 'Rear deck seam', f.seal, 0.0028, (u) =>
    upperLid(1, 1).lerp(V(2.035, 0.978 - 0.022 * (topEdge / 0.75) ** 2, s * topEdge), u),
  )
  // Stationary dark inner wings and lower sill visible with lid up.
  patch(body, 'Boot inner sill', f.dark, 48, 5, (u, v) =>
    V(mix(2.026, 2.151, v), 0.616, cut(cutY) * u * s),
  )
  patch(body, 'Rear bulkhead', f.dark, 55, 7, (u, v) => V(2.029, 0.315 + 0.301 * v, s * 0.717 * u))
  patch(body, 'Boot interior quarter', f.seal, 24, 12, (u, v) => {
    const p = face(0, u)
    p.z += 0.001 * s
    return p.lerp(V(2.032, p.y, p.z + 0.005 * s), v)
  })
  patch(body, 'Rear shelf outer frame', f.dark, 26, 4, (u, v) =>
    rear(s * mix(cut(ledgeY), topEdge, u), ledgeY).lerp(
      V(2.033, ledgeY, s * mix(cut(ledgeY), topEdge, u)),
      v,
    ),
  )
  patch(body, 'Rear shelf upright', f.dark, 27, 4, (u, v) =>
    upper(0, u).lerp(V(2.033, upper(0, u).y, s * topEdge), v),
  )
}

function exhaust(root: T.Group, f: Finish) {
  const steel = mat(0x43454a, 0.77, 0.32),
    soot = mat(0x060606, 0.1, 0.89)
  add(
    root,
    'Rear muffler',
    new RoundedBoxGeometry(0.45, 0.172, 0.272, 4, 0.074),
    steel,
    1.871,
    0.196,
    0.532,
  )
  add(
    root,
    'Lower pan',
    new RoundedBoxGeometry(0.315, 0.11, 1.32, 3, 0.042),
    f.seal,
    1.919,
    0.199,
    0,
  )
  steel.name = 'GDB • exhaust silencer'
  soot.name = 'GDB • exhaust bore'
  const pipe = (
    name: string,
    r: number,
    start: number,
    end: number,
    m: T.Material,
    open = true,
  ) => {
    const geom = new T.CylinderGeometry(r, r, end - start, 56, 1, open).rotateZ(PI / 2)
    const x = (start + end) / 2
    const tube = add(root, name, geom, m, x, 0.145, 0.547 + 0.14 * (x - 2.237))
    tube.rotation.y = -0.14
  }
  pipe('Resonator', 0.072, 2.03, 2.124, steel)
  pipe('Polished exhaust', 0.066, 2.04, 2.237, f.chrome)
  pipe('Exhaust bore', 0.062, 2.145, 2.237, soot)
  pipe('Baffle', 0.062, 2.142, 2.15, soot, false)
  add(
    root,
    'Rolled lip',
    new T.TorusGeometry(0.064, 0.0028, 10, 72),
    f.chrome,
    2.237,
    0.145,
    0.547,
  ).rotation.y = PI / 2 - 0.14
  const loop = mat(0xb31e28, 0.48, 0.31)
  add(
    root,
    'Recovery bracket',
    new RoundedBoxGeometry(0.142, 0.054, 0.044, 3, 0.012),
    f.dark,
    2.088,
    0.158,
    -0.523,
  )
  add(
    root,
    'Towing eye',
    new T.TorusGeometry(0.024, 0.008, 10, 30),
    loop,
    2.148,
    0.123,
    -0.523,
  ).rotation.y = 0.18
}
function license(root: T.Group, f: Finish) {
  add(
    root,
    'Plate backing',
    new RoundedBoxGeometry(0.021, 0.2, 0.382, 2, 0.009),
    f.dark,
    2.093,
    0.744,
    0,
  )
  add(
    root,
    'Plate frame',
    new RoundedBoxGeometry(0.012, 0.177, 0.349, 2, 0.005),
    f.chrome,
    2.104,
    0.744,
    0,
  )
  add(
    root,
    'Yokohama registration',
    new T.PlaneGeometry(0.33, 0.165).rotateY(PI / 2),
    plateMaterial(),
    2.111,
    0.744,
    0,
  )
  for (const s of [-1, 1]) {
    const r = s > 0 ? 0.01 : 0.005
    add(
      root,
      'Plate seal',
      new T.CylinderGeometry(r, r, 0.006, 12).rotateZ(PI / 2),
      f.chrome,
      2.115,
      0.8,
      0.105 * s,
    )
    add(
      root,
      'Plate lamp',
      new RoundedBoxGeometry(0.026, 0.018, 0.052, 2, 0.006),
      f.seal,
      2.121,
      0.839,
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
  const ruby = mat(0xbc0412, 0.22, 0.19)
  ruby.name = 'Ruby rings'
  ruby.emissive.setHex(0xfe0503)
  const glass = mat(0x6c030d, 0.24, 0.19)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1205,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  const halos: T.Sprite[] = []
  const reflector = mat(0xdde1e7, 0.62, 0.257)
  reflector.name = 'Hawkeye • crystal reflector'
  const cover = new T.MeshPhysicalMaterial({
    color: 0xd7ecff,
    roughness: 0.09,
    metalness: 0.19,
    opacity: 0.121,
    clearcoat: 1,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  cover.name = 'Hawkeye • clear tail lenses'
  const darkChrome = mat(0x616268, 0.78, 0.33)
  const marker = optic('Rear sidemarker', 0xd10414, 0xdb0313)
  for (const s of [-1, 1]) {
    // Unroll the rear corner to retain lens spacing around the returning edge.
    const lens = (z: number, y: number, d: number) => {
      const q = 0.716 - 0.009 * smooth(0.824, 0.956, y)
      const t = z < q ? z / q : 1 + (z - q) / 0.194
      return point(s, t, y, d)
    }
    const housing = (u: number, v: number, d: number) => {
      const y = mix(0.619, 0.914, v)
      const q = 2 * v - 1
      const z = 0.899 - 0.038 * (1 - v) ** 3 - 0.103 * v ** 7 - 0.036 * v ** 45
      const radius = 0.015 * (1 - Math.sqrt(Math.max(0, 1 - q ** 10)))
      return lens(mix(cut(y) + 0.003 + radius, z - radius, u), y, d)
    }
    const layer = (
      name: string,
      m: T.Material,
      left: number,
      right: number,
      low: number,
      high: number,
      d: number,
    ) => {
      patch(
        root,
        name,
        m,
        76,
        32,
        (u, v) => housing(mix(left, right, u), mix(low, high, v), d),
        s > 0,
      )
    }
    layer('Lens gasket', f.seal, 0, 1, 0, 1, 0.003)
    layer('Polished housing', reflector, 0.009, 0.991, 0.012, 0.988, 0.005)
    layer('Rear upper lens', glass, 0.017, 0.984, 0.395, 0.981, 0.0067)
    layer('Lower prism', reverse, 0.02, 0.97, 0.022, 0.369, 0.0067)
    layer('Parking lens', ruby, 0.026, 0.94, 0.423, 0.965, 0.008)
    layer('Outer marker', marker, 0.866, 0.98, 0.04, 0.895, 0.011)
    layer('Silver rib', darkChrome, 0.014, 0.989, 0.369, 0.389, 0.007)
    sweep(root, 'Prism seam', f.chrome, 0.0026, (t) => housing(t, 0.39, 0.0085))
    for (let i = 0; i < 9; i++) {
      sweep(root, 'Lens ribs', i % 2 ? glass : marker, 0.0015, (t) =>
        housing(mix(0.041, 0.926, t), 0.453 + 0.054 * i, 0.0093),
      )
    }
    for (let i = 0; i < 4; i++) {
      sweep(root, 'Lamp flute', i % 2 ? f.chrome : darkChrome, 0.0012, (t) =>
        housing(mix(0.025, 0.835, t), 0.048 + 0.094 * i, 0.0082),
      )
    }
    const opticCup = (z: number, y: number, r: number, m: T.Material, tinted: boolean) => {
      const ring = (k: number, u: number, d: number) => {
        const theta = 2 * PI * u
        return lens(z + k * r * Math.cos(theta), y + k * r * Math.sin(theta), d)
      }
      const cup = (mat: T.Material, k: number, l: number, a: number, b: number) => {
        patch(
          root,
          'Fresnel ring',
          mat,
          48,
          2,
          (u, v) => ring(mix(k, l, v), u, mix(a, b, v)),
          s < 0,
        )
      }
      const bezel = tinted ? glass : darkChrome
      const bowl = tinted ? ruby : reflector
      cup(bezel, 1.018, 0.948, 0.009, 0.012)
      cup(bowl, 0.95, 0.872, 0.012, 0.016)
      cup(bowl, 0.875, 0.6, 0.016, 0.013)
      cup(bezel, 0.606, 0.568, 0.013, 0.016)
      for (const k of [0.718, 0.785, 0.861]) cup(bezel, k + 0.009, k - 0.009, 0.016, 0.0162)
      patch(
        root,
        'Prismatic lens',
        m,
        28,
        26,
        (u, v) => {
          const x = 1 - 2 * u,
            b = 2 * v - 1
          const p = x * Math.sqrt(1 - (b * b) / 2),
            q = b * Math.sqrt(1 - (x * x) / 2)
          return lens(z + r * 0.577 * p, y + r * 0.577 * q, 0.015 + 0.005 * (1 - p * p - q * q))
        },
        s < 0,
      )
    }
    opticCup(0.557, 0.817, 0.064, red, true)
    opticCup(0.724, 0.817, 0.085, red, true)
    opticCup(0.48, 0.674, 0.045, reverse, false)
    opticCup(0.592, 0.675, 0.047, reverse, false)
    opticCup(0.715, 0.675, 0.049, amber, false)
    for (let i = 0; i < 6; i++) {
      const y = 0.662 + 0.018 * i
      sweep(root, 'Sidemarker ribs', glass, 0.0011, (u) => lens(0.803 + 0.063 * u, y, 0.012))
    }
    layer('Lens', cover, 0.008, 0.993, 0.01, 0.986, 0.022)
    for (const edge of [0, 1]) {
      patch(root, 'Lens edge', cover, 50, 3, (u, v) => housing(edge, u, 0.003 + 0.019 * v))
      patch(root, 'Lens edge', cover, 50, 3, (u, v) => housing(u, edge, 0.003 + 0.019 * v))
      sweep(root, 'Crystal trim', reflector, 0.0018, (u) => housing(edge, u, 0.019))
    }
    for (const edge of [0, 1]) {
      patch(root, 'Sealed upper edge', darkChrome, 48, 3, (u, v) =>
        housing(edge, u, 0.002 + 0.016 * v),
      )
      patch(root, 'Sealed corner', darkChrome, 48, 3, (u, v) => housing(u, edge, 0.002 + 0.016 * v))
    }
    const h = new T.Sprite(glow)
    h.position.copy(lens(0.693, 0.822, 0.033))
    root.add(h)
    halos.push(h)
  }
  return (brake: boolean, on: boolean) => {
    red.emissiveIntensity = brake ? 4.28 : on ? 0.79 : 0.109
    ruby.emissiveIntensity = brake ? 2.15 : on ? 1.02 : 0.123
    marker.emissiveIntensity = on ? 0.8 : 0.08
    glow.opacity = brake ? 0.904 : on ? 0.311 : 0
    for (const h of halos) {
      h.visible = brake || on
      h.scale.setScalar(brake ? 0.446 : 0.354)
    }
  }
}
function badges(lid: T.Group, f: Finish) {
  const label = (
    name: string,
    z: number,
    y: number,
    w: number,
    h: number,
    d: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) => {
    const m = mat(0xffffff, 0.258, 0.19)
    m.name = name
    m.map = tex(512, 256, draw)
    m.alphaTest = 0.42
    patch(lid, name, m, 32, 16, (u, v) => rear(z + (0.5 - u) * w, y + (v - 0.5) * h, d))
  }
  label('Subaru • six stars', 0, 0.891, 0.127, 0.063, 0.006, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 256)
    bg.addColorStop(0, '#2482e4')
    bg.addColorStop(0.47, '#113292')
    bg.addColorStop(1, '#081f4c')
    c.beginPath()
    c.ellipse(256, 128, 251, 120, 0, 0, 2 * PI)
    c.fillStyle = bg
    c.fill()
    c.strokeStyle = '#c8d1dc'
    c.lineWidth = 13
    c.stroke()
    c.fillStyle = '#f6fbff'
    for (const [x, y, w, h] of [
      [146, 100, 103, 56],
      [176, 183, 62, 32],
      [320, 64, 56, 29],
      [271, 132, 54, 28],
      [404, 118, 61, 32],
      [348, 177, 62, 34],
    ]) {
      c.save()
      c.translate(x, y)
      c.scale(w, h)
      c.fill(new Path2D('M-1 0L-.24 -.23L0 -1L.23 -.22L1 0L.25 .22L0 1L-.25 .24Z'))
      c.restore()
    }
  })
  sweep(lid, 'Badge trim', f.chrome, 0.0021, (u) =>
    rear(0.062 * Math.cos(2 * PI * u), 0.891 + 0.03 * Math.sin(2 * PI * u), 0.0065),
  )
  function lettering(
    name: string,
    z: number,
    y: number,
    w: number,
    h: number,
    word: string,
    red = false,
  ) {
    label(name, z, y, w, h, 0.005, (c) => {
      c.translate(256, 128)
      c.scale(0.98, 1.63)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = red ? '#ef154c' : '#f6f6f4'
      c.strokeStyle = '#101216'
      c.font = 'italic 900 166px Arial,sans-serif'
      c.lineWidth = 21
      c.strokeText(word, 0, 7, 480)
      c.strokeStyle = '#ccd4da'
      c.lineWidth = 9
      c.strokeText(word, 0, 7, 480)
      c.fillText(word, 0, 7, 480)
    })
  }
  lettering('SUBARU', 0.357, 0.777, 0.135, 0.027, 'SUBARU')
  lettering('Symmetrical AWD', 0.354, 0.75, 0.12, 0.017, 'AWD')
  lettering('IMPREZA', -0.362, 0.814, 0.141, 0.024, 'IMPREZA')
  lettering('WRX emblem', -0.364, 0.778, 0.126, 0.039, 'WRX')
  lettering('STI emblem', -0.369, 0.737, 0.082, 0.032, 'STI', true)
  const lock = rear(-0.271, 0.893, 0.004)
  add(
    lid,
    'Lock surround',
    new T.CylinderGeometry(0.012, 0.012, 0.007, 28).rotateZ(PI / 2),
    f.chrome,
    ...lock.toArray(),
  )
  add(
    lid,
    'Boot lock',
    new T.BoxGeometry(0.003, 0.002, 0.012),
    f.seal,
    lock.x + 0.004,
    lock.y,
    lock.z,
  )
  sweep(lid, 'Release lip', f.paint, 0.007, (t) => rear((t - 0.5) * 0.524, 0.863, 0.003))
}

export function createTail(body: T.Group, lid: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = 'GDB • Tail assembly'
  body.add(root)
  for (const s of [-1, 1]) shell(root, lid, f, s)
  exhaust(root, f)
  license(lid, f)
  badges(lid, f)
  const lights = lamps(root, f)
  lights(false, false)
  return lights
}
