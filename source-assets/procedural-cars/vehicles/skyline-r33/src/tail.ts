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
  plate.name = 'Yokohama 33 · 33-97'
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
    for (const x of [250, 413]) {
      c.save()
      c.translate(x, 229)
      c.scale(1.42, 1.67)
      c.lineWidth = 19
      c.stroke(new Path2D(three))
      c.restore()
    }
    c.lineWidth = 30
    c.stroke(
      new Path2D(
        'M581 337H621 M669 421Q780 512 785 294C789 204 677 206 673 280Q671 374 784 325 M851 262V233H969L883 444',
      ),
    )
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
  [0.152, 2.181],
  [0.17, 2.216],
  [0.194, 2.253],
  [0.227, 2.269],
  [0.238, 2.268],
  [0.247, 2.263],
  [0.261, 2.273],
  [0.313, 2.299],
  [0.385, 2.321],
  [0.478, 2.337],
  [0.521, 2.339],
  [0.538, 2.334],
  [0.552, 2.316],
  [0.577, 2.273],
  [0.599, 2.254],
  [0.611, 2.253],
  [0.624, 2.257],
  [0.696, 2.253],
  [0.769, 2.244],
  [0.853, 2.231],
  [0.894, 2.223],
  [0.922, 2.211],
  [0.943, 2.191],
  [0.953, 2.169],
  [0.956, 2.147],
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
  const q = 0.752 - 0.026 * smooth(0.824, 0.956, y)
  const r = 0.038 - 0.025 * smooth(0.903, 0.956, y)
  const h = y + 0.009 * smooth(0.922, 0.956, y) * (1 - Math.min(t, 1) ** 2)
  if (t <= 1) return V(apex - r * t * t + d, h, s * q * t)
  const a = ((t - 1) * PI) / 2
  return V(
    2.115 + (apex - r - 2.115 + d) * Math.cos(a),
    h,
    s * (q + (width(y) - q + d) * Math.sin(a)),
  )
}
function rear(z: number, y: number, d = 0) {
  const q = 0.752 - 0.026 * smooth(0.824, 0.956, y)
  const t =
    Math.abs(z) <= q
      ? Math.abs(z) / q
      : 1 + (2 / PI) * Math.asin(Math.min(1, (Math.abs(z) - q) / (width(y) - q)))
  return point(Math.sign(z) || 1, t, y, d)
}

// The rising inboard edge of the lamp moulding also forms the return of the lid.
const cutY = 0.702,
  topY = 0.956,
  ledgeY = 0.873
const cut = (h: number) => {
  const t = (h - cutY) / (ledgeY - cutY)
  return 0.354 + 0.025 * t + 0.029 * (1 - Math.sqrt(Math.max(0, 1 - t ** 10)))
}
const topEdge = 0.703
const ratio = (z: number, y: number) => z / (0.752 - 0.026 * smooth(0.824, 0.956, y))
function shell(body: T.Group, lid: T.Group, f: Finish, s: number) {
  const contour = (u: number, v: number) => {
    const t = u * 2
    const z = Math.abs(point(s, t, 0.152).z)
    const w = s > 0 ? 0.075 * Math.sqrt(Math.max(0, 1 - ((z - 0.546) / 0.105) ** 4)) : 0
    const h = mix(0.152 + w, 0.607, v)
    const lateral = Math.abs(point(s, t, h).z)
    const pocket =
      smooth(0.27 + 0.033 * (h - 0.36), 0.228 + 0.033 * (h - 0.36), lateral) *
      smooth(0.235, 0.267, h) *
      smooth(0.508, 0.472, h)
    const diffuser = 0.032 * smooth(0.745, 0.684, lateral) * smooth(0.26, 0.213, h)
    return point(s, t, h, -pocket * (0.091 + 0.15 * (h - 0.35)) - diffuser)
  }
  patch(body, 'Rear bumper', f.paint, 174, 96, contour, s > 0)
  patch(body, 'Lower roll', f.dark, 96, 4, (u, v) =>
    contour(u, 0).add(V(-0.113 * v, 0, -0.051 * v * s)),
  )
  sweep(body, 'Bumper line', f.seal, 0.0035, (u) => point(s, 2 * u, 0.606, 0.0005), 96)
  sweep(
    body,
    'Lower bumper line',
    f.dark,
    0.0015,
    (u) => {
      const t = mix(0.407, 2, u)
      const q = point(s, t, 0.245)
      return point(
        s,
        t,
        0.245,
        0.001 - 0.032 * smooth(0.745, 0.684, Math.abs(q.z)) * smooth(0.26, 0.213, 0.245),
      )
    },
    96,
  )
  patch(body, 'Garnish', f.paint, 128, 18, (u, v) => point(s, 2 * u, mix(0.607, cutY, v)), s > 0)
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
    return rear(s * cut(y) * u, y)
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
        return V(mix(2.115, a.x, v), mix(0.965 - 0.009 * (a.z / 0.75) ** 2, a.y, v), a.z)
      },
      s < 0,
    )
  }
  sweep(lid, 'Rear deck seam', f.seal, 0.0028, (u) =>
    upperLid(1, 1).lerp(V(2.115, 0.965 - 0.009 * (topEdge / 0.75) ** 2, s * topEdge), u),
  )
  // Stationary dark inner wings and lower sill visible with lid up.
  patch(body, 'Boot inner sill', f.dark, 48, 5, (u, v) =>
    V(mix(2.113, 2.243, v), 0.702, cut(cutY) * u * s),
  )
  patch(body, 'Rear bulkhead', f.dark, 55, 7, (u, v) => V(2.116, 0.315 + 0.389 * v, s * 0.717 * u))
  patch(body, 'Boot interior quarter', f.seal, 24, 12, (u, v) => {
    const p = face(0, u)
    return p.lerp(V(2.112, p.y, p.z), v)
  })
  patch(body, 'Rear shelf outer frame', f.dark, 26, 4, (u, v) =>
    rear(s * mix(cut(ledgeY), topEdge, u), ledgeY).lerp(
      V(2.113, ledgeY, s * mix(cut(ledgeY), topEdge, u)),
      v,
    ),
  )
  patch(body, 'Rear shelf upright', f.dark, 27, 4, (u, v) =>
    upper(0, u).lerp(V(2.113, upper(0, u).y, s * topEdge), v),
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
    1.926,
    0.196,
    0.532,
  )
  add(
    root,
    'Lower pan',
    new RoundedBoxGeometry(0.315, 0.11, 1.32, 3, 0.042),
    f.seal,
    1.986,
    0.199,
    0,
  )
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
    const tube = add(root, name, geom, m, x, 0.145, 0.547 + 0.14 * (x - 2.335))
    tube.rotation.y = -0.14
  }
  pipe('Resonator', 0.072, 2.03, 2.206, steel)
  pipe('Polished exhaust', 0.066, 2.104, 2.335, f.chrome)
  pipe('Exhaust bore', 0.062, 2.145, 2.335, soot)
  pipe('Baffle', 0.062, 2.142, 2.15, soot, false)
  add(
    root,
    'Rolled lip',
    new T.TorusGeometry(0.064, 0.0028, 10, 72),
    f.chrome,
    2.335,
    0.145,
    0.547,
  ).rotation.y = PI / 2 - 0.14
  const loop = mat(0x1b1c22, 0.58, 0.34)
  add(
    root,
    'Recovery bracket',
    new RoundedBoxGeometry(0.142, 0.054, 0.044, 3, 0.012),
    f.dark,
    2.169,
    0.158,
    -0.523,
  )
  add(
    root,
    'Towing eye',
    new T.TorusGeometry(0.024, 0.008, 10, 30),
    loop,
    2.209,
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
    2.235,
    0.364,
    0,
  )
  add(
    root,
    'Plate frame',
    new RoundedBoxGeometry(0.012, 0.177, 0.349, 2, 0.005),
    f.chrome,
    2.246,
    0.364,
    0,
  )
  add(
    root,
    'Yokohama registration',
    new T.PlaneGeometry(0.33, 0.165).rotateY(PI / 2),
    plateMaterial(),
    2.253,
    0.364,
    0,
  )
  for (const s of [-1, 1]) {
    const r = s > 0 ? 0.01 : 0.005
    add(
      root,
      'Plate seal',
      new T.CylinderGeometry(r, r, 0.006, 12).rotateZ(PI / 2),
      f.chrome,
      2.257,
      0.42,
      0.105 * s,
    )
    add(
      root,
      'Plate lamp',
      new RoundedBoxGeometry(0.026, 0.018, 0.052, 2, 0.006),
      f.seal,
      2.256,
      0.464,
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
  for (const s of [-1, 1]) {
    for (const outer of [false, true]) {
      const z = s * (outer ? 0.705 : 0.476)
      const y = outer ? 0.769 : 0.763
      const r = outer ? 0.093 : 0.09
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
        [0.88, 0.012],
        [0.818, 0.016],
        [0.765, 0.016],
        [0.684, 0.011],
        [0.62, 0.011],
        [0.58, 0.014],
      ])
      for (const k of [0.698, 0.745, 0.824, 0.878]) {
        cup('Prismatic grooves', glass, [
          [k + 0.005, 0.014],
          [k, 0.0168],
          [k - 0.005, 0.014],
        ])
      }
      cup('Lamp barrel', glass, [
        [0.602, 0.014],
        [0.57, 0.017],
        [0.555, 0.018],
        [0.525, 0.015],
      ])
      patch(root, red.name, red, 28, 28, (u, v) => {
        const x = 1 - 2 * u,
          b = 2 * v - 1,
          k = x * Math.sqrt(1 - (b * b) / 2),
          l = b * Math.sqrt(1 - (x * x) / 2)
        return rear(z + r * 0.54 * k, y + r * 0.54 * l, 0.0164 + 0.008 * (1 - k * k - l * l))
      })
      const h = new T.Sprite(glow)
      h.position.copy(rear(z, y, 0.034))
      root.add(h)
      halos.push(h)
    }
    // Clear lower flute combines a reversing light and an amber bulb under one lens.
    const lens = (u: number, v: number, offset: number) => {
      const k = 2 * v - 1
      const r = 0.016 * (1 - Math.sqrt(Math.max(0, 1 - k * k)))
      return rear(s * mix(0.358 + r, 0.803 - r, u), 0.64 + 0.021 * k + 0.004 * u, offset)
    }
    const strip = (
      name: string,
      m: T.Material,
      start: number,
      end: number,
      inset: number,
      d: number,
    ) => {
      patch(
        root,
        name,
        m,
        48,
        12,
        (u, v) => lens(mix(start, end, u), mix(inset, 1 - inset, v), d),
        s > 0,
      )
    }
    strip('BCNR33 • lamp gasket', f.seal, 0, 1, 0, 0.002)
    strip('Reflector barrel', f.chrome, 0.01, 0.99, 0.065, 0.004)
    strip('Back-up lens', reverse, 0.016, 0.503, 0.125, 0.0053)
    strip('Corner lens', reverse, 0.522, 0.98, 0.125, 0.0053)
    strip('Turn signal', amber, 0.685, 0.86, 0.219, 0.006)
    for (let i = 1; i <= 6; i++) {
      const v = i / 7
      sweep(
        root,
        'Refractor',
        i % 2 ? f.chrome : reverse,
        0.00145,
        (u) => lens(0.013 + 0.974 * u, v, 0.0068),
        32,
      )
    }
    for (let i = 0; i < 38; i++) {
      const u = 0.024 + i / 39
      sweep(root, 'Reflector grid', f.chrome, 0.0006, (t) => lens(u, 0.124 + 0.75 * t, 0.007), 5)
    }
    const rim = (u: number) => {
      const a = (PI / 2) * u
      return rear(s * (0.715 + 0.105 * Math.sin(a)), 0.765 + 0.108 * Math.cos(a), 0.002)
    }
    sweep(root, 'Lamp shoulder', f.seal, 0.0024, rim, 42)
    sweep(root, 'Outer return', f.seal, 0.0023, (u) => rim(1).lerp(lens(1, 0.5, 0.002), u), 30)
    sweep(
      root,
      'Inner return',
      f.seal,
      0.0023,
      (u) => rear(s * mix(0.354, 0.358, u), mix(cutY, 0.64, u), 0.002),
      24,
    )
  }
  return (brake: boolean, on: boolean) => {
    red.emissiveIntensity = brake ? 4.28 : on ? 0.84 : 0.107
    ruby.emissiveIntensity = brake ? 2.35 : on ? 1.25 : 0.135
    glow.opacity = brake ? 0.88 : on ? 0.357 : 0
    for (const h of halos) {
      h.visible = brake || on
      h.scale.setScalar(brake ? 0.412 : 0.303)
    }
  }
}
function badges(root: T.Group, body: T.Group, f: Finish) {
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
  word('GT-R emblem', -0.286, 0.784, 0.096, 0.071, 0.005, (c) => {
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
  // The chromed Nissan ring houses the boot lock on the centre line.
  const k = rear(0, 0.818)
  add(
    root,
    'Boot lock',
    new T.CylinderGeometry(0.024, 0.024, 0.006, 40).rotateZ(PI / 2),
    f.dark,
    k.x + 0.003,
    k.y,
    0,
  )
  add(
    root,
    'Nissan ring',
    new T.TorusGeometry(0.034, 0.005, 10, 44),
    bright,
    k.x + 0.008,
    k.y,
    0,
  ).rotation.y = PI / 2
  add(
    root,
    'Chrome sash',
    new RoundedBoxGeometry(0.012, 0.026, 0.092, 3, 0.004),
    bright,
    k.x + 0.01,
    k.y,
    0,
  )
  word('NISSAN', 0, 0.818, 0.078, 0.018, 0.019, (c) => {
    c.fillStyle = '#15191a'
    c.font = '900 250px Arial,sans-serif'
    c.fillText('NISSAN', 4, 216, 504)
  })
  word('V • spec', -0.286, 0.728, 0.087, 0.021, 0.005, (c) => {
    c.fillStyle = '#e5dfc9'
    c.font = 'italic 900 204px Arial,sans-serif'
    c.fillText('V·spec', 4, 199, 506)
  })
  // Raised block strokes catch highlights along the lower edge of the fixed garnish.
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
  darkBlue.name = 'SKYLINE shadows'
  const alu = mat(0xc3c4c8, 0.55, 0.225)
  alu.name = 'SKYLINE embossing'
  for (const [i, pattern] of letters.entries()) {
    const index = [0, 1, 1, 2, 2, 3, 4, 5, 6, 6][i]
    const z0 = 0.292 - index * 0.087
    for (let j = 1; j < pattern.length; j++) {
      const [x0, y0] = pattern[j - 1],
        [x1, y1] = pattern[j]
      const line = (t: number, depth: number) =>
        rear(z0 - 0.066 * mix(x0, x1, t), 0.636 + 0.032 * mix(y0, y1, t), depth)
      sweep(body, 'Skyline shadow', darkBlue, 0.0037, (t) => line(t, 0.001), 6)
      sweep(body, 'Skyline face', alu, 0.0031, (t) => line(t, 0.003), 6)
    }
  }
}

export function createTail(body: T.Group, lid: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = 'BCNR33 • Tail assembly'
  body.add(root)
  for (const side of [-1, 1]) shell(root, lid, f, side)
  exhaust(root, f)
  license(root, f)
  badges(lid, root, f)
  const lights = lamps(root, f)
  lights(false, false)
  return lights
}
