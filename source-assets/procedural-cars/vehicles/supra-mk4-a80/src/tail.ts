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
  m.name = 'Shinagawa 300 · 80-98'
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

    // 品川 300
    c.stroke(
      new Path2D(
        'M289 52H364V98H289ZM265 119H317V180H265ZM339 119H391V180H339Z M435 51V111Q435 153 414 179 M483 57V168 M533 50V180',
      ),
    )
    c.lineWidth = 17
    c.stroke(
      new Path2D('M588 72C598 49 642 46 652 68Q664 104 622 111C667 112 671 159 645 174Q610 190 585 163'),
    )
    for (const x of [686, 780]) {
      c.beginPath()
      c.roundRect(x, 54, 60, 123, 29)
      c.stroke()
    }
    c.lineWidth = 17
    c.stroke(
      new Path2D(
        'M71 303Q138 292 206 295 M157 247C161 342 170 374 135 368C84 358 138 293 158 347Q175 400 118 427',
      ),
    )
    c.lineWidth = 30
    for (const [x, y, w, h] of [
      [257, 229, 105, 103],
      [253, 332, 113, 108],
      [437, 229, 108, 211],
      [676, 229, 104, 104],
      [848, 229, 104, 103],
      [845, 332, 110, 108],
    ]) {
      c.beginPath()
      c.roundRect(x, y, w, h, 45)
      c.stroke()
    }
    c.stroke(new Path2D('M586 337H628 M780 286V371Q780 469 688 425'))
  })
  return m
}

// Half-width at the seam with the quarter panels and curvature at the tail centre.
const HALF_WIDTH = [
  [0.163, 0.793],
  [0.19, 0.821],
  [0.276, 0.852],
  [0.359, 0.869],
  [0.525, 0.881],
  [0.606, 0.877],
  [0.654, 0.869],
  [0.694, 0.858],
  [0.764, 0.844],
  [0.834, 0.822],
  [0.9, 0.784],
  [0.937, 0.734],
  [0.943, 0.71],
]
const PROFILE = [
  [0.163, 2.103],
  [0.171, 2.144],
  [0.19, 2.191],
  [0.217, 2.235],
  [0.244, 2.257],
  [0.261, 2.262],
  [0.278, 2.258],
  [0.308, 2.247],
  [0.336, 2.25],
  [0.39, 2.262],
  [0.46, 2.271],
  [0.528, 2.275],
  [0.561, 2.273],
  [0.584, 2.264],
  [0.601, 2.242],
  [0.614, 2.222],
  [0.632, 2.211],
  [0.667, 2.202],
  [0.735, 2.185],
  [0.782, 2.175],
  [0.824, 2.17],
  [0.865, 2.162],
  [0.892, 2.151],
  [0.916, 2.129],
  [0.934, 2.078],
  [0.941, 2.041],
  [0.943, 2.02],
]
function width(y: number) {
  return spline(HALF_WIDTH, y)
}

// The corner has a cubic return so the tangent is shared with the front-facing surface.
function surface(s: number, t: number, y: number, d = 0) {
  const z0 = 0.689 - 0.081 * smooth(0.82, 0.943, y)
  const z1 = width(y)
  const tip = spline(PROFILE, y)
  const drop = 0.046 - 0.029 * smooth(0.865, 0.943, y)
  const a = ((t - 1) * PI) / 2
  const z = t <= 1 ? z0 * t : z0 + (z1 - z0) * Math.sin(a)
  const h = y + 0.034 * smooth(0.797, 0.943, y) * (1 - (z / z1) ** 2)
  const apex = tip - drop
  const x =
    t <= 1
      ? tip - drop * t * t
      : 1.952 + (apex - 1.952) * Math.cos(a) - ((2 * drop * (z1 - z0)) / z0) * Math.sin(a) * Math.cos(a)
  return V(x + d, h, s * z)
}
function at(z: number, y: number, d = 0) {
  const z0 = 0.689 - 0.081 * smooth(0.82, 0.943, y)
  const w = Math.abs(z)
  const t = w <= z0 ? w / z0 : 1 + (2 / PI) * Math.asin(Math.min(1, (w - z0) / (width(y) - z0)))
  return surface(z > 0 ? 1 : -1, t, y, d)
}

function bodywork(root: T.Group, f: Finish, s: number) {
  const pocket = (z: number, y: number) => {
    // Flared upper shoulders on the shallow registration recess.
    const depthFactor = smooth(0.352, 0.559, y)
    const x = Math.abs(z) - 0.313 - 0.046 * depthFactor
    const h = Math.abs(y - 0.454) - 0.102
    const radius = 0.031
    const distance =
      Math.hypot(Math.max(0, x + radius), Math.max(0, h + radius)) +
      Math.min(Math.max(x + radius, h + radius), 0) -
      radius
    return (0.093 + 0.012 * depthFactor) * smooth(0.022, -0.021, distance)
  }
  const shell = (u: number, y: number) => {
    const p = surface(s, 2 * u, y)
    p.x -= pocket(p.z, y)
    return p
  }
  const exhaustEdge = (u: number) => {
    const z = surface(s, 2 * u, 0.163).z
    return 0.163 + 0.115 * Math.sqrt(Math.max(0, 1 - ((z - 0.56) / 0.091) ** 2))
  }
  const apron = (u: number, v: number) => {
    const y = mix(exhaustEdge(u), 0.308, v)
    return shell(u, y)
  }
  patch(root, 'Curved rear apron', f.paint, 168, 28, apron, s > 0)
  patch(root, 'Valance return', f.dark, 168, 2, (u, v) =>
    apron(u, 0).add(V(-0.13 * (1 - u ** 4) * v, 0.005 * v, -s * 0.115 * u * v)),
  )
  const sections = [
    0.308, 0.328, 0.337, 0.342, 0.347, 0.352, 0.357, 0.363, 0.369, 0.378, 0.412, 0.46, 0.5, 0.525, 0.538,
    0.544, 0.55, 0.555, 0.56, 0.565, 0.57, 0.579, 0.584, 0.601, 0.606, 0.614, 0.632, 0.654, 0.667, 0.694,
    0.735, 0.764, 0.782, 0.797, 0.824, 0.834, 0.865, 0.892, 0.9, 0.916, 0.93, 0.934, 0.937, 0.941, 0.943,
  ]
  const samples: number[] = []
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i]
    const n = Math.ceil((b - a) / 0.005)
    for (let j = 0; j < n; j++) samples.push(mix(a, b, j / n))
  }
  samples.push(0.943)
  // Concentrate vertices at the lip surrounding the recessed registration plate.
  const grid: number[] = []
  for (const [a, b, n] of [
    [0, 0.369, 27],
    [0.369, 0.465, 16],
    [0.465, 0.6, 35],
    [0.6, 1, 27],
    [1, 2, 56],
  ])
    for (let j = 0; j < n; j++) grid.push(mix(a, b, j / n))
  grid.push(2)
  const rearShell = patch(
    root,
    'Rear bumper and boot lid',
    f.paint,
    grid.length - 1,
    samples.length - 1,
    (u, v) =>
      shell(
        grid[Math.round(u * (grid.length - 1))] * 0.5,
        samples[Math.round(v * (samples.length - 1))],
      ),
    s > 0,
  )
  // Match the continuous cubic quarter-panel tangent at the last sample.
  const normals = rearShell.geometry.attributes.normal
  for (let row = 0; row < samples.length; row++) {
    const y = samples[row],
      lower = Math.max(0.163, y - 0.00035),
      upper = Math.min(0.943, y + 0.00035)
    const slope = (width(upper) - width(lower)) / (upper - lower)
    const n = V(0, -slope, s).normalize()
    normals.setXYZ((row + 1) * grid.length - 1, n.x, n.y, n.z)
  }
  patch(
    root,
    'Boot lid crown',
    f.paint,
    88,
    6,
    (u, v) => {
      const p = surface(s, 2 * u, 0.943)
      return V(mix(1.952, p.x, v), p.y, p.z)
    },
    s < 0,
  )
  // The adjacent body and deck panels use independent sample counts. A small
  // folded return directly beneath each joint prevents light leaking between them.
  patch(
    root,
    'Deck return',
    f.paint,
    66,
    2,
    (u, v) => {
      return V(1.947 + 0.01 * v, 0.9765 - 0.034 * u * u, 0.71 * u * s)
    },
    s < 0,
  )
  patch(
    root,
    'Panel return',
    f.paint,
    3,
    148,
    (u, v) => {
      const y = mix(0.164, 0.943, v)
      return V(1.945 + 0.014 * u, y, s * (width(y) - 0.0011))
    },
    s < 0,
  )
  sweep(
    root,
    'Wing joint',
    f.dark,
    0.0022,
    (t) => surface(s, mix(1.264, 2, t), 0.711 - 0.002 * t, 0.0004),
    54,
  )
  sweep(root, 'Hatch reveal', f.seal, 0.0026, (t) => at(0.214 * s * t, 0.755, 0.0005), 28)
  const seam = [
    at(0.695 * s, 0.821),
    at(0.692 * s, 0.853),
    at(0.682 * s, 0.89),
    at(0.665 * s, 0.915),
    at(0.638 * s, 0.934),
    at(0.621 * s, 0.943),
    V(1.952, 0.977 - 0.034 * 0.855 ** 2, 0.60705 * s),
  ]
  trace(root, 'Boot lid perimeter', f.seal, 0.0022, seam, 6, false, 52)
}

function lowerDetails(root: T.Group, f: Finish) {
  const steel = mat(0x686b70, 0.72, 0.238)
  steel.name = 'Brushed steel'
  const soot = mat(0x020203, 0.02, 0.969)
  add(
    root,
    'Luggage floor',
    new RoundedBoxGeometry(0.217, 0.111, 1.054, 3, 0.039),
    f.dark,
    2.061,
    0.206,
    0,
  )
  add(
    root,
    'Silencer',
    new RoundedBoxGeometry(0.173, 0.133, 0.266, 3, 0.062),
    steel,
    2.049,
    0.205,
    0.559,
  )
  add(
    root,
    'Exhaust pocket',
    new RoundedBoxGeometry(0.036, 0.121, 0.188, 2, 0.02),
    soot,
    2.114,
    0.228,
    0.558,
  )
  const pipe = (name: string, m: T.Material, r: number, x: number, length: number, open = true) => {
    const geo = new T.CylinderGeometry(r, r, length, 64, 1, open).rotateZ(-PI / 2)
    const axial = geo.getAttribute('position')
    for (let i = 0; i < axial.count; i++) {
      axial.setX(i, axial.getX(i) + 0.144 * axial.getY(i))
    }
    return add(root, name, geo, m, x - length * 0.5, 0.201, 0.559)
  }
  pipe('Polished exhaust tip', steel, 0.057, 2.266, 0.196)
  pipe('Exhaust collar', f.chrome, 0.058, 2.169, 0.025)
  pipe('Rear muffler', steel, 0.075, 2.145, 0.171)
  pipe('Exhaust transition', steel, 0.073, 2.146, 0.007, false)
  pipe('Tailpipe bore', soot, 0.052, 2.266, 0.143)
  pipe('Exhaust baffle', soot, 0.052, 2.167, 0.01, false)
  add(
    root,
    'Rolled stainless edge',
    new T.TorusGeometry(0.0545, 0.0028, 10, 64).rotateY(PI / 2).rotateZ(-0.142),
    f.chrome,
    2.266,
    0.201,
    0.559,
  )
  add(
    root,
    'Licence bracket',
    new RoundedBoxGeometry(0.048, 0.184, 0.35, 2, 0.007),
    f.seal,
    2.156,
    0.451,
    0,
  )
  add(
    root,
    'Shinagawa plate',
    new T.PlaneGeometry(0.33, 0.165).rotateY(PI / 2),
    plateMaterial(),
    2.185,
    0.451,
    0,
  )
  const lamp = mat(0xffefd5, 0.2, 0.38)
  lamp.name = 'Plate light'
  add(root, 'Licence rim', new RoundedBoxGeometry(0.009, 0.171, 0.338, 3, 0.003), steel, 2.18, 0.451, 0)
  lamp.emissive.setHex(0x746749)
  for (const s of [-1, 1]) {
    const r = s > 0 ? 0.011 : 0.005
    add(
      root,
      'Tag seal',
      new T.CylinderGeometry(r, r, 0.005, 14).rotateZ(PI / 2),
      f.chrome,
      2.188,
      0.507,
      0.105 * s,
    )
    add(
      root,
      'Licence lamp',
      new RoundedBoxGeometry(0.032, 0.012, 0.066, 2, 0.004),
      f.dark,
      2.193,
      0.542,
      0.117 * s,
    )
    add(root, 'Light source', new T.BoxGeometry(0.021, 0.003, 0.046), lamp, 2.196, 0.536, 0.117 * s)
    add(
      root,
      'Bracket screw',
      new T.CylinderGeometry(0.004, 0.004, 0.0045, 6).rotateZ(PI / 2),
      steel,
      2.19,
      0.507,
      0.105 * s,
    )
    add(root, 'Driver slot', new T.BoxGeometry(0.001, 0.005, 0.001), soot, 2.1925, 0.507, 0.105 * s)
  }
}

function lampMaterial(name: string, color: number, emission: number) {
  const lens = mat(color, 0.236, 0.192)
  lens.name = name
  lens.emissive.setHex(emission)
  lens.emissiveIntensity = 0.04
  const ruby = name === 'Stop lamps'
  const row = name === 'Centre brake light'
  // The reflector and optical map are separate. Braking illuminates the concentric
  // internal prisms while preserving the specular reflections on the cover.
  lens.map = tex(512, 512, (c) => {
    if (row) {
      c.fillStyle = '#99999b'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 512; i += 12) {
        const row = c.createLinearGradient(i, 0, i + 11, 0)
        row.addColorStop(0, '#7a7a7a')
        row.addColorStop(0.58, '#e2e2e2')
        row.addColorStop(1, 'white')
        c.fillStyle = row
        c.fillRect(i, 0, 11, 512)
      }
      return
    }
    c.translate(256, 256)
    const ash = (value: number) => 'rgb(' + value + ',' + value + ',' + value + ')'
    const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 250)
    for (const [k, v] of [
      [0, 255],
      [0.18, 143],
      [0.27, 76],
      [0.4, 109],
      [0.54, 238],
      [0.82, 214],
      [0.93, 108],
      [0.97, 208],
      [1, 113],
    ])
      gradient.addColorStop(k, ash(v))
    c.fillStyle = gradient
    c.fillRect(-256, -256, 512, 512)
    function step(x: number, y: number) {
      return 0.5 + 0.5 * Math.cos(6.18 * Math.sin(x * 7.362 + y * 0.139))
    }
    const size = ruby ? 31 : 43
    for (let j = -8; j <= 8; j++)
      for (let i = -9; i <= 9; i++) {
        const h = size * 0.798
        const x = (i + (j % 2) * 0.44) * size,
          y = j * h
        const ix = x + 0.5 * size,
          iy = y + 0.5 * h
        const distance = Math.hypot(ix, iy)
        if (distance > 281) continue
        const g = c.createLinearGradient(x + size * 0.19, y, x + size * 0.06, y + h)
        const intensity = step(i, j)
        g.addColorStop(0, ash(64 + 96 * intensity))
        g.addColorStop(0.17, ash(255 * intensity))
        g.addColorStop(0.46, ash((0.12 + 0.83 * step(i + 1, j)) * 255))
        g.addColorStop(0.94, ash(140 + 115 * intensity))
        g.addColorStop(1, ash(24 + 109 * intensity))
        c.fillStyle = g
        c.globalAlpha = ruby && distance > 129 ? 0.32 : 0.805
        c.fillRect(x, y, size, h)
        c.strokeStyle = 'rgba(0,0,0,.32)'
        c.lineWidth = 1.4
        c.strokeRect(x, y, size, h)
      }
    c.globalAlpha = 1
    for (let i = 0; i < 74; i++) {
      const phi = (2 * PI * i) / 74
      c.save()
      c.rotate(phi)
      c.fillStyle = 'rgba(250,250,250,.54)'
      c.fillRect(207, -1, 31, 2.3)
      c.restore()
    }
    for (const r of ruby
      ? [36, 56, 95, 104, 110, 122, 164, 167, 172, 183, 189, 196, 205, 219, 229, 235, 239]
      : [56, 95, 103, 213, 224, 236]) {
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * PI)
      c.lineWidth = 4.3
      c.strokeStyle = 'rgba(0,0,0,.36)'
      c.stroke()
      c.beginPath()
      c.arc(0, 0, r - 3, 0, 2 * PI)
      c.lineWidth = 2.6
      c.strokeStyle = 'rgba(255,255,255,.7)'
      c.stroke()
    }
    c.globalAlpha = 0.72
    c.fillStyle = '#ffffff'
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.ellipse(-52 + i * 24, -146 + i * 22, 64 - i * 9, 8 + i * 4, -0.226, 0, 2 * PI)
      c.fill()
    }
    c.globalAlpha = 1
    // Edge caustics on the lower half of the reflector.
    for (let i = 0; i < 4; i++) {
      c.beginPath()
      c.ellipse(8, 144 + i * 10, 96 - i * 15, 12 - i, 0, 0, PI * 2)
      c.fillStyle = 'rgba(255,255,255,.56)'
      c.fill()
    }
  })
  lens.emissiveMap = tex(256, 256, (c) => {
    if (row) {
      c.fillStyle = '#882111'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 256; i += 8) {
        c.fillStyle = 'white'
        c.fillRect(i, 21, 6, 221)
      }
      return
    }
    const beam = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (const [k, v] of [
      [0, '#ffffff'],
      [0.23, '#fff9ec'],
      [0.41, '#c4a293'],
      [0.52, '#935a41'],
      [0.59, '#c57c71'],
      [0.72, '#f3e0da'],
      [0.84, '#f5eedb'],
      [0.95, '#7c5848'],
      [1, '#2e241d'],
    ] as const)
      beam.addColorStop(k, v)
    c.fillStyle = beam
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 88; i++) {
      c.save()
      c.translate(128, 128)
      c.rotate((i * PI) / 44)
      c.fillStyle = 'rgba(0,0,0,.28)'
      c.fillRect(68, 0, 44, 1.9)
      c.restore()
    }
    for (let i = 0; i < 256; i += 13) {
      c.fillStyle = 'rgba(0,0,0,.205)'
      c.fillRect(0, i, 256, 2)
      c.fillRect(i, 0, 2, 256)
    }
  })
  return lens
}
function lighting(root: T.Group, f: Finish) {
  const ruby = lampMaterial('Stop lamps', 0xd20a21, 0xff1006)
  const orange = lampMaterial('Amber indicators', 0xff9b08, 0xff6b01)
  const clear = lampMaterial('Reverse lamps', 0xd8e1ee, 0xcfdcf7)
  const led = lampMaterial('Centre brake light', 0xb7c2c9, 0xff0502)
  const inset = mat(0x848992, 0.614, 0.21)
  inset.name = 'Nickel lamp insert'
  const cover = new T.MeshPhysicalMaterial({
    clearcoat: 0.95,
    roughness: 0.205,
    clearcoatRoughness: 0.135,
    color: 0x343a45,
    metalness: 0.24,
    transparent: true,
    opacity: 0.136,
    depthWrite: false,
    side: T.FrontSide,
  })
  cover.name = 'Tail lamp covers'
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1d09,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  orange.emissiveIntensity = 0.108
  clear.emissiveIntensity = 0.082
  const stamping = mat(0xd2d5d7, 0.25, 0.49)
  stamping.name = 'Koito lens script'
  stamping.alphaTest = 0.36
  stamping.map = tex(1024, 64, (c) => {
    c.font = 'bold 51px Arial'
    c.textAlign = 'center'
    c.fillStyle = '#efefef'
    c.fillText('TOYOTA      KOITO       JAPAN     12V    21/5W', 512, 49, 979)
  })
  const glows: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const panel = (u: number, v: number, depth: number, insetBy = 0) => {
      const k = 2 * v - 1
      const lower = Math.max(0, -k)
      const upper = Math.max(0, k)
      const r = 0.029 * (1 - Math.sqrt(1 - lower ** 4)) + 0.084 * (1 - Math.sqrt(1 - upper ** 2))
      const z = mix(
        0.192 + 0.026 * v + r + insetBy,
        0.787 - 0.005 * v - 1.13 * r - 0.021 * lower ** 2 - insetBy,
        u,
      )
      const y = 0.665 + 0.158 * v + 0.013 * (0.5 - v) * (z / 0.7) ** 2 - insetBy * k
      return at(s * z, y, depth)
    }
    patch(root, 'Lamp seal', f.seal, 56, 24, (u, v) => panel(u, v, 0.003), s > 0)
    patch(root, 'Lens shadow', f.dark, 57, 24, (u, v) => panel(u, v, 0.0055, 0.005), s > 0)
    patch(root, 'Lamp shell', inset, 71, 31, (u, v) => panel(u, v, 0.0065, 0.0096), s > 0)
    patch(
      root,
      'Moulded lens cover',
      cover,
      56,
      26,
      (u, v) => {
        const dome = (1 - (2 * u - 1) ** 22) * (1 - (2 * v - 1) ** 6)
        return panel(u, v, 0.009 + 0.0235 * dome, 0.005)
      },
      s > 0,
    )
    for (const v of [0, 1]) {
      sweep(root, 'Lens edge', f.dark, 0.0026, (u) => panel(u, v, 0.004), 52)
      sweep(root, 'Fascia lip', f.paint, 0.0019, (u) => panel(u, v, 0.001, -0.0025), 52)
    }
    for (const u of [0, 1]) {
      sweep(root, 'Lamp flange', f.seal, 0.0021, (v) => panel(u, v, 0.004), 26)
      patch(root, 'Lens return', inset, 4, 24, (k, v) => panel(u, v, k * 0.008, 0.005 * k), s < 0)
    }
    patch(root, 'Lens hallmark', stamping, 24, 3, (u, v) =>
      at(s * 0.377 + (0.5 - u) * 0.126, 0.672 + v * 0.004, 0.009),
    )
    for (const [i, z] of [0.299, 0.432, 0.564, 0.696].entries()) {
      const y = 0.742 + 0.003 * z
      const r = i === 3 ? 0.054 : i === 0 ? 0.056 : 0.06
      const lamp = i === 0 ? clear : i === 3 ? orange : ruby
      const path = (a: number, b: number, d: number) => {
        const p = at(s * z + a * r, y + b * r, d)
        if (i === 3) p.x += 0.006 * (a * a - 0.25)
        return p
      }
      const ring = (name: string, m: T.Material, curve: number[][]) => {
        patch(
          root,
          name,
          m,
          48,
          curve.length - 1,
          (u, v) => {
            const [k, d] = curve[Math.round(v * (curve.length - 1))]
            return path(k * Math.cos(2 * PI * u), k * Math.sin(2 * PI * u), d)
          },
          true,
        )
      }
      ring('Lens bezel', f.seal, [
        [1.071, 0.004],
        [1.067, 0.0085],
        [1.01, 0.0115],
        [0.982, 0.009],
      ])
      ring('Reflector edge', f.chrome, [
        [1.027, 0.011],
        [1.003, 0.013],
        [0.965, 0.014],
        [0.933, 0.011],
      ])
      ring('Optic lip', lamp, [
        [0.974, 0.013],
        [0.964, 0.014],
        [0.96, 0.016],
        [0.92, 0.0175],
      ])
      patch(root, lamp.name, lamp, 34, 34, (u, v) => {
        const x = 1 - 2 * u,
          k = 2 * v - 1
        const a = x * Math.sqrt(1 - (k * k) / 2),
          b = k * Math.sqrt(1 - (x * x) / 2)
        const radius = Math.hypot(a, b)
        const lens =
          0.014 + 0.008 * (1 - radius ** 2) + (lamp === ruby ? 0.0025 * Math.cos(8.033 * radius) : 0)
        return path(0.962 * a, 0.962 * b, lens)
      })
      if (lamp === ruby) {
        const h = new T.Sprite(halo)
        h.position.copy(path(0, 0, 0.038))
        glows.push(h)
        root.add(h)
      }
    }
  }
  const highMount = (name: string, m: T.Material, halfWidth: number, height: number, depth: number) => {
    patch(root, name, m, 48, 12, (u, v) => {
      const z = (1 - 2 * u) * (halfWidth - 0.009 * (1 - Math.sqrt(1 - (2 * v - 1) ** 2)))
      return at(z, 0.892 + height * (v - 0.5), depth)
    })
  }
  highMount('Stop light gasket', f.dark, 0.151, 0.03, 0.0024)
  highMount('High-mounted light', led, 0.147, 0.022, 0.004)
  return (brake: boolean, on: boolean) => {
    ruby.emissiveIntensity = brake ? 4.72 : on ? 0.937 : 0.045
    led.emissiveIntensity = brake ? 4.6 : 0
    led.color.setHex(brake ? 0xd61519 : 0xb7c2c9)
    halo.opacity = brake ? 1.25 : on ? 0.495 : 0
    for (const h of glows) {
      h.visible = brake || on
      h.scale.setScalar(brake ? 0.388 : 0.232)
    }
  }
}

function badging(root: T.Group, f: Finish) {
  const bright = mat(0xe9ecf1, 0.813, 0.166)
  bright.name = 'Toyota badge'
  const black = mat(0x080a0f, 0.205, 0.33)
  black.name = 'Emblem shadows'
  for (const [index, m] of [black, bright].entries()) {
    const d = 0.0022 + 0.0033 * index
    const oval = (y: number, w: number, h: number, r: number, offset: number) => {
      const points = Array.from({ length: 60 }, (_, j) => {
        const a = (2 * PI * j) / 60
        return at(w * Math.sin(a), y + h * Math.cos(a), d + offset)
      })
      trace(root, 'Toyota ellipse', m, r + 0.0007 * (1 - index), points, 9, true, 66)
    }
    oval(0.803, 0.043, 0.027, 0.0032, 0)
    oval(0.814, 0.034, 0.011, 0.0023, 0.0005)
    oval(0.802, 0.011, 0.024, 0.0028, 0.0008)
  }
  const nameplate = (
    name: string,
    z: number,
    y: number,
    w: number,
    h: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) => {
    const m = mat(0x777b81, 0.62, 0.218)
    m.name = name
    m.alphaTest = 0.35
    m.map = tex(1024, 256, (c) => {
      c.fillStyle = c.strokeStyle = '#fff'
      draw(c)
    })
    const label = (u: number, v: number, offset: number) =>
      at(z + (0.5 - u) * w, y + h * (v - 0.5) + offset, 0.0022 + offset)
    const shadow = black.clone()
    shadow.name = name + ' relief'
    shadow.alphaTest = 0.35
    shadow.map = m.map
    patch(root, name + ' relief', shadow, 16, 5, (u, v) => label(u, v, 0))
    patch(root, name, m, 16, 5, (u, v) => label(u, v, 0.0017))
  }
  nameplate('Supra script', -0.538, 0.858, 0.219, 0.053, (c) => {
    c.lineJoin = 'round'
    c.lineCap = 'round'

    c.lineWidth = 27
    c.stroke(
      new Path2D(
        'M278 67 Q279 35 181 29 Q72 29 175 74 L267 119 Q308 146 216 147 L28 156 Q46 185 170 168 L316 158',
      ),
    )
    c.stroke(
      new Path2D(
        'M306 111 Q331 202 393 110 Q396 154 424 150 L452 118 Q474 100 504 105 C564 119 511 151 461 161 M450 127 L470 220 M462 149 L579 118 L589 151 Q641 79 700 92 Q717 97 709 109 M810 97 C754 47 642 151 700 150 Q753 152 822 105 L836 145 Q914 121 994 154 Q926 145 868 163',
      ),
    )
  })
  const p = at(-0.231, 0.698, 0.021)
  add(
    root,
    'Key surround',
    new T.TorusGeometry(0.014, 0.0035, 8, 32).rotateY(PI / 2),
    black,
    p.x,
    p.y,
    p.z,
  )
  add(
    root,
    'Lock recess',
    new T.CylinderGeometry(0.014, 0.014, 0.016, 24).rotateZ(PI / 2),
    f.dark,
    p.x - 0.009,
    p.y,
    p.z,
  )
  add(
    root,
    'Hatch lock',
    new T.CylinderGeometry(0.0105, 0.0105, 0.005, 28).rotateZ(PI / 2),
    f.chrome,
    p.x,
    p.y,
    p.z,
  )
  add(root, 'Key slot', new T.BoxGeometry(0.003, 0.012, 0.002), f.dark, p.x + 0.003, p.y, p.z)
}

export function createTail(body: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = 'JZA80 · Rear assembly'
  body.add(root)
  for (const s of [-1, 1]) bodywork(root, f, s)
  lowerDetails(root, f)
  badging(root, f)
  const setLights = lighting(root, f)
  setLights(false, true)
  return setLights
}
