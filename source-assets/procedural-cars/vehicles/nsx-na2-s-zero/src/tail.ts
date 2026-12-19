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
  plate.name = 'Yokohama 33 · 19-97'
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
    c.stroke(new Path2D('M273 269L324 229V442 M600 338H654 M856 230H970L891 442'))
    for (const x of [430, 694]) {
      c.beginPath()
      c.roundRect(x, 229, 108, 104, 42)
      c.moveTo(x + 108, 282)
      c.lineTo(x + 108, 382)
      c.bezierCurveTo(x + 108, 445, x + 37, 460, x + 5, 421)
      c.stroke()
    }
  })
  return plate
}

// The perimeter is shared with the trunk and rear fenders. The quarter-ellipse
// starts at u = 1 and turns through 90 degrees at u = 2 on each side.
const SIDES = [
  [0.203, 0.792],
  [0.27, 0.842],
  [0.347, 0.86],
  [0.431, 0.865],
  [0.52, 0.861],
  [0.615, 0.854],
  [0.715, 0.855],
  [0.779, 0.851],
]
const SECTIONS = [
  [0.203, 2.136, 0.646],
  [0.215, 2.161, 0.647],
  [0.25, 2.2, 0.652],
  [0.302, 2.244, 0.664],
  [0.333, 2.263, 0.668],
  [0.341, 2.264, 0.668],
  [0.346, 2.261, 0.668],
  [0.352, 2.269, 0.669],
  [0.365, 2.276, 0.672],
  [0.42, 2.287, 0.68],
  [0.482, 2.292, 0.691],
  [0.513, 2.291, 0.698],
  [0.533, 2.286, 0.703],
  [0.546, 2.275, 0.708],
  [0.555, 2.257, 0.713],
  [0.56, 2.238, 0.717],
  [0.571, 2.226, 0.721],
  [0.59, 2.22, 0.728],
  [0.637, 2.214, 0.735],
  [0.643, 2.212, 0.736],
  [0.779, 2.194, 0.736],
]
function face(s: number, u: number, y: number, d = 0) {
  const tip = spline(SECTIONS, y),
    shoulder = spline(SECTIONS, y, 2)
  if (u <= 1) return V(tip - 0.024 * u * u + d, y, s * shoulder * u)
  const t = (u - 1) * PI * 0.5
  const width = spline(SIDES, y)
  return V(
    1.975 + (tip - 0.024 - 1.975 + d) * Math.cos(t),
    y,
    s * (shoulder + (width - shoulder + d) * Math.sin(t)),
  )
}

function bumper(root: T.Group, f: Finish, s: number) {
  // The dark centre opening contains a narrower recess for the number plate.
  const lip = (u: number, v: number) => {
    const y = mix(0.203, 0.346, v)
    const inside = 0.695 - 0.039 * smooth(0.203, 0.335, y) - 0.016 * smooth(0.338, 0.346, y)
    const q = spline(SECTIONS, y, 2)
    const start =
      inside < q ? inside / q : 1 + (2 / PI) * Math.asin((inside - q) / (spline(SIDES, y) - q))
    return face(s, mix(start, 2, u), y)
  }
  patch(root, 'Bumper cheek', f.paint, 42, 23, lip, s > 0)
  patch(root, 'Exhaust recess', f.dark, 3, 23, (u, v) => lip(0, v).add(V(-0.167 * u, 0, 0)), s > 0)
  patch(root, 'Cheek return', f.dark, 42, 2, (u, v) =>
    lip(u, 0).add(V(-0.043 * v, 0, -s * 0.122 * v)),
  )
  const opening = (t: number) => {
    const w = 0.294,
      r = 0.022
    if (t < 0.52)
      return face(
        s,
        w / spline(SECTIONS, mix(0.346, 0.454, t / 0.52), 2),
        mix(0.346, 0.454, t / 0.52),
      )
    if (t < 0.69) {
      const a = (((t - 0.52) / 0.17) * PI) / 2
      const y = 0.454 + r * Math.sin(a)
      return face(s, (w - r + r * Math.cos(a)) / spline(SECTIONS, y, 2), y)
    }
    return face(s, ((w - r) * (1 - t)) / 0.31 / spline(SECTIONS, 0.476, 2), 0.476)
  }
  // Only the upper arc and horizontal part of the cut-out sweep upwards.
  const brow = (u: number, v: number) => {
    const a = opening(0.52 + 0.48 * u)
    const y = mix(a.y, 0.527, v)
    return face(s, Math.abs(a.z) / spline(SECTIONS, y, 2), y)
  }
  const outside = (u: number, v: number) => {
    const y = mix(0.346, 0.527, v)
    return face(s, mix(0.294 / spline(SECTIONS, y, 2), 2, u), y)
  }
  patch(root, 'Painted rear bumper', f.paint, 84, 25, outside, s > 0)
  patch(root, 'Licence recess brow', f.paint, 44, 9, brow, s < 0)
  patch(root, 'Panel return', f.dark, 65, 3, (u, v) => opening(u).add(V(-0.129 * v, 0, 0)))
  sweep(root, 'Aperture edge', f.paint, 0.004, (t) => opening(t).add(V(-0.002, 0, 0)), 65)
  const points = [0.527, 0.533, 0.546, 0.555, 0.56, 0.571, 0.59, 0.637, 0.643, 0.779]
  for (let i = 1; i < points.length; i++) {
    patch(
      root,
      'Upper bumper',
      f.paint,
      90,
      i === points.length - 1 ? 12 : 4,
      (u, v) => face(s, 2 * u, mix(points[i - 1], points[i], v)),
      s > 0,
    )
  }
  sweep(root, 'Valance joint', f.dark, 0.0019, (t) => outside(t, 0), 86)
  const start = 0.294 / spline(SECTIONS, 0.346, 2)
  const end = (lip(0, 1).z * s) / spline(SECTIONS, 0.346, 2)
  patch(root, 'Apron return', f.dark, 30, 2, (u, v) =>
    face(s, mix(start, end, u), 0.346).add(V(-0.153 * v, 0, 0)),
  )
}

// The plate surround and soft luggage carry the trim designation. The lamp
// panel keeps the original central Honda emblem and lock cylinder.
export function typeSMark() {
  const ink = mat(0xffffff, 0.12, 0.38)
  ink.name = 'NSX TYPE S·Zero'
  ink.map = tex(1024, 136, (c) => {
    c.fillStyle = '#0d0e14'
    c.fillRect(0, 0, 1024, 136)
    c.fillStyle = '#f6f7ff'
    c.transform(1, 0, -0.29, 1, 24, 0)
    c.fill(
      new Path2D(
        'M19 110V26H66L179 86V26H212V110H168L53 48V110Z M221 110V91H333Q346 90 346 80H252Q222 80 222 55Q222 26 252 26H380V45H270Q257 45 257 56H347Q380 56 380 83Q380 110 347 110Z M380 110L454 69L386 26H439L484 54L533 26H576L507 65L581 110H525L478 81L426 110Z',
      ),
    )
    c.font = 'bold 46px Arial, sans-serif'
    c.fillText('TYPE', 601, 102)
    c.fillStyle = '#ff2820'
    c.fill(
      new Path2D(
        'M728 119L741 97L823 78Q848 72 822 69L767 63Q734 57 770 35Q813 11 905 9L883 28L799 45L856 51Q900 56 858 89Q813 116 728 119Z',
      ),
    )
    c.fillStyle = '#f6f7ff'
    c.fillText('·Zero', 890, 101, 122)
  })
  return ink
}

function license(root: T.Group, f: Finish) {
  add(
    root,
    'Licence aperture',
    new RoundedBoxGeometry(0.037, 0.208, 0.591, 2, 0.018),
    f.dark,
    2.163,
    0.365,
    0,
  )
  add(
    root,
    'Tag frame',
    new RoundedBoxGeometry(0.056, 0.185, 0.355, 2, 0.007),
    f.seal,
    2.201,
    0.368,
    0,
  )
  add(
    root,
    'Yokohama plate',
    new T.PlaneGeometry(0.33, 0.165).rotateY(PI / 2),
    plateMaterial(),
    2.23,
    0.368,
    0,
  )
  add(
    root,
    'Plate surround',
    new RoundedBoxGeometry(0.024, 0.026, 0.326, 2, 0.005),
    f.seal,
    2.217,
    0.275,
  )
  add(
    root,
    'Model script',
    new T.PlaneGeometry(0.147, 0.0195).rotateY(PI / 2),
    typeSMark(),
    2.23,
    0.275,
  )
  const bulb = mat(0xfff2d5, 0.18, 0.26)
  bulb.emissive.setHex(0xdec594)
  for (const s of [-1, 1]) {
    add(
      root,
      'Tag light',
      new RoundedBoxGeometry(0.026, 0.015, 0.065, 2, 0.004),
      f.dark,
      2.238,
      0.463,
      0.112 * s,
    )
    add(
      root,
      'Number plate lens',
      new T.BoxGeometry(0.018, 0.004, 0.049),
      bulb,
      2.238,
      0.455,
      0.112 * s,
    )
    const r = s > 0 ? 0.01 : 0.005
    add(
      root,
      'Plate fixing',
      new T.CylinderGeometry(r, r, 0.005, 14).rotateZ(PI / 2),
      f.chrome,
      2.234,
      0.426,
      s * 0.105,
    )
  }
}

function diffuser(root: T.Group, f: Finish) {
  const carbon = mat(0x15171a, 0.16, 0.47)
  carbon.name = 'Black valance'
  const steel = mat(0x525253, 0.72, 0.37)
  steel.name = 'Brushed steel'
  const soot = mat(0x020203, 0.02, 0.95)
  add(
    root,
    'Undertray',
    new RoundedBoxGeometry(0.442, 0.063, 0.908, 3, 0.027),
    carbon,
    1.948,
    0.165,
    0,
  )
  add(
    root,
    'Exhaust silencer',
    new RoundedBoxGeometry(0.328, 0.157, 1.28, 3, 0.065),
    steel,
    1.987,
    0.257,
    0,
  )
  add(
    root,
    'Diffuser cavity',
    new RoundedBoxGeometry(0.062, 0.173, 1.34, 2, 0.022),
    f.seal,
    2.119,
    0.258,
    0,
  )
  for (let i = 0; i < 3; i++) {
    const blade = add(
      root,
      'Horizontal grille',
      new RoundedBoxGeometry(0.088, 0.012, 0.877, 2, 0.005),
      carbon,
      2.163,
      0.194 + 0.035 * i,
      0,
    )
    blade.rotation.z = 0.14
  }
  add(
    root,
    'Heat shield',
    new RoundedBoxGeometry(0.13, 0.025, 0.775, 2, 0.009),
    steel,
    2.078,
    0.155,
    0,
  )
  for (const s of [-1, 1]) {
    const fin = add(
      root,
      'Vertical guide',
      new RoundedBoxGeometry(0.14, 0.171, 0.04, 2, 0.013),
      carbon,
      2.14,
      0.241,
      s * 0.451,
    )
    fin.rotation.z = -0.19
    const z = 0.584 * s
    const pipe = (m: T.Material, name: string, r: number, len: number, x: number, open = true) => {
      const g = new T.CylinderGeometry(r, r, len, 46, 1, open).rotateZ(-PI / 2).scale(1, 1, 1.72)
      add(root, name, g, m, x - len * 0.5, 0.201, z)
    }
    pipe(f.chrome, 'Oval exhaust tip', 0.041, 0.238, 2.249)
    pipe(soot, 'Inner bore', 0.037, 0.106, 2.248)
    pipe(soot, 'Baffle', 0.037, 0.006, 2.154, false)
    const rim = new T.TorusGeometry(0.039, 0.0024, 8, 44).rotateY(PI / 2).scale(1, 1, 1.72)
    add(root, 'Rolled lip', rim, f.chrome, 2.249, 0.201, z)
  }
}
function lens(name: string, colour: number, emission: number, width: number, centres: number[]) {
  const m = mat(colour, 0.31, 0.214)
  m.name = name
  const map = tex(width, 256, (c) => {
    c.fillStyle = '#656565'
    c.fillRect(0, 0, width, 256)
    for (const x of centres) {
      const radius = width === 1024 ? 182 : 137
      const g = c.createRadialGradient(width * x, 129, 12, width * x, 129, radius)
      g.addColorStop(0, 'white')
      g.addColorStop(0.38, '#d6d6d6')
      g.addColorStop(0.59, '#b4b4b4')
      g.addColorStop(1, '#65656500')
      c.fillStyle = g
      c.fillRect(0, 0, width, 256)
    }
    for (let j = 0; j < 256; j += 7) {
      c.fillStyle = 'rgba(0,0,0,.45)'
      c.fillRect(0, j, width, 1.25)
      c.fillStyle = 'rgba(255,255,255,.21)'
      c.fillRect(0, j + 2, width, 1.25)
    }
    for (let i = 0; i < width; i += 8) {
      c.fillStyle = 'rgba(0,0,0,.25)'
      c.fillRect(i, 0, 1.5, 256)
      c.fillStyle = 'rgba(255,255,255,.21)'
      c.fillRect(i + 2, 0, 1.5, 256)
    }
  })
  m.map = m.emissiveMap = map
  m.emissive.setHex(emission)
  m.emissiveIntensity = 0.11
  return m
}

function medallion(root: T.Group, f: Finish) {
  const brushed = mat(0xe8e8df, 0.78, 0.185)
  brushed.name = 'Honda badge'
  const H = new T.Shape()
  H.moveTo(-0.024, 0.026)
  H.lineTo(-0.018, 0.026)
  H.bezierCurveTo(-0.016, 0.018, -0.015, 0.004, -0.009, 0.004)
  H.lineTo(0.009, 0.004)
  H.bezierCurveTo(0.015, 0.004, 0.016, 0.018, 0.018, 0.026)
  H.lineTo(0.024, 0.026)
  H.lineTo(0.02, -0.026)
  H.lineTo(0.012, -0.026)
  H.bezierCurveTo(0.011, -0.016, 0.013, -0.004, 0.006, -0.004)
  H.lineTo(-0.006, -0.004)
  H.bezierCurveTo(-0.013, -0.004, -0.011, -0.016, -0.012, -0.026)
  H.lineTo(-0.02, -0.026)
  H.closePath()
  const h = new T.ExtrudeGeometry(H, {
    bevelEnabled: true,
    bevelThickness: 0.0007,
    bevelSize: 0.0006,
    bevelSegments: 2,
    depth: 0.002,
  })
  add(root, 'Honda H', h.rotateY(PI / 2), brushed, 2.214, 0.71, 0)
  const curve = (t: number) => {
    const a = PI * 2 * t
    const power = (k: number) => Math.sign(k) * Math.abs(k) ** 0.38
    return V(
      2.215,
      0.71 + 0.027 * power(Math.cos(a)),
      (0.034 + 0.002 * power(Math.cos(a))) * power(Math.sin(a)),
    )
  }
  sweep(root, 'Badge rim', brushed, 0.0019, curve, 88)
  add(
    root,
    'Boot lock',
    new T.CylinderGeometry(0.018, 0.018, 0.006, 28).rotateZ(PI / 2),
    f.dark,
    2.213,
    0.71,
    -0.088,
  )
  add(
    root,
    'Cylinder',
    new T.CylinderGeometry(0.012, 0.012, 0.004, 28).rotateZ(PI / 2),
    f.chrome,
    2.218,
    0.71,
    -0.088,
  )
  add(root, 'Keyhole', new T.BoxGeometry(0.002, 0.003, 0.015), f.seal, 2.22, 0.71, -0.088)
}

function lighting(root: T.Group, f: Finish) {
  const ruby = mat(0x490609, 0.3, 0.205)
  ruby.name = 'Smoked rear panel'
  ruby.emissive.setHex(0x620405)
  const stop = lens('Stop lamps', 0xb10d10, 0xff0704, 1024, [0.235, 0.719])
  const white = lens('Reverse lamps', 0xe8dbd8, 0xffeee1, 256, [0.5])
  const turn = lens('Amber indicators', 0xb43610, 0xe14b0a, 256, [0.44])
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1002,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  const halos: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const edge = (v: number) => mix(1.502, 1.245, v) - 0.041 * (1 - smooth(0, 0.093, v))
    const lensFace = (u: number, v: number, d: number) =>
      face(s, u, mix(0.645, 0.778, v), d + 0.0013 * (1 - (2 * v - 1) ** 6))
    patch(root, 'Surround gasket', f.seal, 48, 16, (u, v) => lensFace(u * edge(v), v, 0.0026), s > 0)
    patch(
      root,
      'Smoked strip',
      ruby,
      48,
      16,
      (u, v) => {
        const k = mix(0.052, 0.953, v)
        return lensFace(u * (edge(k) - 0.023), k, 0.0045)
      },
      s > 0,
    )
    const cell = (m: T.Material, a: number, b: number, low: number, high: number, d: number) => {
      patch(root, m.name, m, 22, 9, (u, v) => lensFace(mix(a, b, u), mix(low, high, v), d), s > 0)
    }
    cell(f.seal, 0.167, 0.337, 0.067, 0.937, 0.0059)
    cell(white, 0.183, 0.326, 0.118, 0.877, 0.0069)
    cell(stop, 0.342, 0.841, 0.103, 0.899, 0.0061)
    patch(
      root,
      'Outer signal',
      turn,
      24,
      12,
      (u, v) => {
        const k = mix(0.095, 0.916, v)
        return lensFace(mix(0.852, edge(k) - 0.055, u), k, 0.0062)
      },
      s > 0,
    )
    sweep(root, 'Strip seam', f.dark, 0.0026, (v) => lensFace(0.167, v, 0.006), 16)
    sweep(root, 'Lamp seam', f.dark, 0.0019, (v) => lensFace(0.846, v, 0.006), 18)
    for (const z of [0.339, 0.512]) {
      const lamp = new T.Sprite(glow)
      lamp.position.copy(face(s, z / 0.736, 0.71, 0.025))
      root.add(lamp)
      halos.push(lamp)
    }
  }
  medallion(root, f)
  return (brake: boolean, on: boolean) => {
    ruby.emissiveIntensity = on ? 0.22 : 0.088
    stop.emissiveIntensity = brake ? 4.62 : on ? 0.91 : 0.042
    glow.opacity = brake ? 1.4 : on ? 0.47 : 0
    for (const halo of halos) {
      halo.visible = brake || on
      halo.scale.setScalar(brake ? 0.427 : 0.243)
    }
  }
}

export function createTail(body: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = 'NSX · Rear assembly'
  body.add(root)
  for (const s of [-1, 1]) bumper(root, f, s)
  license(root, f)
  diffuser(root, f)
  const setLights = lighting(root, f)
  setLights(false, true)
  return setLights
}
