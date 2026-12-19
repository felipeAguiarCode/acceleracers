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
  m.name = 'Naniwa 33 · 80-94'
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
    // なにわ 33
    c.stroke(
      new Path2D(
        'M213 85Q239 89 272 77 M250 51Q243 111 211 147 M286 84Q311 88 331 105 M298 108C295 140 317 181 278 179C242 178 246 133 288 144Q307 147 329 171',
      ),
    )
    c.stroke(
      new Path2D(
        'M382 55Q364 137 381 177L395 149 M413 79Q449 71 477 75 M414 136C401 171 445 173 483 167',
      ),
    )
    c.stroke(
      new Path2D(
        'M518 93L562 83L516 157 M552 48L547 182 M530 134C564 91 618 55 629 116Q637 165 584 171',
      ),
    )
    const three = new Path2D('M0 16C12 -4 59 -4 70 15Q84 49 44 58C81 60 88 111 62 123Q25 139 1 114')
    for (const x of [673, 781]) {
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
    for (const [x, y, w, h] of [
      [257, 229, 105, 103],
      [253, 332, 113, 108],
      [437, 229, 108, 211],
      [681, 229, 107, 104],
    ]) {
      c.beginPath()
      c.roundRect(x, y, w, h, 45)
      c.stroke()
    }
    c.stroke(new Path2D('M592 337H632 M788 286V381Q779 475 688 430 M923 442V230H913L829 368H961'))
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
  let i = 1
  while (i < HALF_WIDTH.length - 1 && y > HALF_WIDTH[i][0]) i++
  const [a, w] = HALF_WIDTH[i - 1],
    [b, q] = HALF_WIDTH[i]
  return mix(w, q, (y - a) / (b - a))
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
    const x = Math.abs(z) - 0.373
    const h = Math.abs(y - 0.454) - 0.102
    const radius = 0.035
    const distance =
      Math.hypot(Math.max(0, x + radius), Math.max(0, h + radius)) +
      Math.min(Math.max(x + radius, h + radius), 0) -
      radius
    return 0.105 * smooth(0.018, -0.014, distance)
  }
  const shell = (u: number, y: number) => {
    const p = surface(s, 2 * u, y)
    p.x -= pocket(p.z, y)
    return p
  }
  const exhaustEdge = (u: number) => {
    const z = surface(s, 2 * u, 0.163).z
    return 0.163 + 0.093 * Math.sqrt(Math.max(0, 1 - ((z - 0.56) / 0.087) ** 2))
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
    const n = Math.ceil((b - a) / 0.012)
    for (let j = 0; j < n; j++) samples.push(mix(a, b, j / n))
  }
  samples.push(0.943)
  // Concentrate vertices at the lip surrounding the recessed registration plate.
  const grid: number[] = []
  for (const [a, b, n] of [
    [0, 0.465, 30],
    [0.465, 0.6, 35],
    [0.6, 1, 27],
    [1, 2, 42],
  ])
    for (let j = 0; j < n; j++) grid.push(mix(a, b, j / n))
  grid.push(2)
  patch(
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
  sweep(
    root,
    'Wing joint',
    f.dark,
    0.0022,
    (t) => surface(s, mix(1.264, 2, t), 0.711 - 0.002 * t, 0.0004),
    54,
  )
  sweep(root, 'Hatch reveal', f.seal, 0.0026, (t) => at(0.231 * s * t, 0.755, 0.0005), 28)
  const seam = [
    at(0.694 * s, 0.819),
    at(0.697 * s, 0.853),
    at(0.691 * s, 0.89),
    at(0.664 * s, 0.915),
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
    new RoundedBoxGeometry(0.036, 0.157, 0.243, 2, 0.02),
    soot,
    2.111,
    0.211,
    0.558,
  )
  const pipe = (name: string, m: T.Material, r: number, x: number, length: number, open = true) => {
    const geo = new T.CylinderGeometry(r, r, length, 52, 1, open).rotateZ(-PI / 2)
    const o = add(root, name, geo, m, x - length * 0.5, 0.193, 0.559)
    return o
  }
  pipe('Polished exhaust tip', f.chrome, 0.057, 2.27, 0.212)
  pipe('Tailpipe bore', soot, 0.052, 2.27, 0.128)
  pipe('Exhaust baffle', soot, 0.052, 2.167, 0.01, false)
  add(
    root,
    'Rolled stainless edge',
    new T.TorusGeometry(0.0545, 0.0026, 8, 50).rotateY(PI / 2),
    f.chrome,
    2.27,
    0.193,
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
    'Naniwa plate',
    new T.PlaneGeometry(0.33, 0.165).rotateY(PI / 2),
    plateMaterial(),
    2.181,
    0.451,
    0,
  )
  const lamp = mat(0xffefd5, 0.2, 0.38)
  lamp.emissive.setHex(0x746749)
  for (const s of [-1, 1]) {
    const r = s > 0 ? 0.011 : 0.005
    add(
      root,
      'Tag seal',
      new T.CylinderGeometry(r, r, 0.005, 14).rotateZ(PI / 2),
      f.chrome,
      2.184,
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
  }
}

function lampMaterial(name: string, color: number, emission: number) {
  const lens = mat(color, 0.29, 0.19)
  lens.name = name
  lens.emissive.setHex(emission)
  lens.emissiveIntensity = 0.094
  lens.map = lens.emissiveMap = tex(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 10, 128, 128, 136)
    for (const [d, colour] of [
      [0, '#f8f8f8'],
      [0.16, '#fff'],
      [0.24, '#adadad'],
      [0.52, '#fefefe'],
      [0.71, '#e8e8e8'],
      [0.86, '#aaa'],
      [1, '#686868'],
    ] as const)
      g.addColorStop(d, colour)
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 256; i += 8) {
      c.fillStyle = 'rgba(255,255,255,.55)'
      c.fillRect(i, 0, 2, 256)
      c.fillRect(0, i, 256, 2)
      c.fillStyle = 'rgba(0,0,0,.41)'
      c.fillRect(i + 2, 0, 1.6, 256)
      c.fillRect(0, i + 2, 256, 1.6)
    }
    for (const r of [33, 70, 98, 110, 117]) {
      c.beginPath()
      c.arc(128, 128, r, 0, PI * 2)
      c.lineWidth = 2
      c.strokeStyle = 'rgba(0,0,0,.23)'
      c.stroke()
    }
    for (let i = 0; i < 44; i++) {
      c.save()
      c.translate(128, 128)
      c.rotate((PI * 2 * i) / 44)
      c.fillStyle = 'rgba(255,255,255,.5)'
      c.fillRect(104, 0, 17, 3)
      c.restore()
    }
  })
  return lens
}

function lighting(root: T.Group, f: Finish) {
  const ruby = lampMaterial('Stop lamps', 0xf20918, 0xff1005)
  const orange = lampMaterial('Amber indicators', 0xf39013, 0xff5202)
  const clear = lampMaterial('Reverse lamps', 0xd8e1ee, 0xcfdcf7)
  const led = lampMaterial('Centre brake light', 0xb7c2c9, 0xff0502)
  const inset = mat(0x212127, 0.315, 0.26)
  inset.name = 'Anthracite lamp insert'
  const cover = new T.MeshPhysicalMaterial({
    clearcoat: 0.95,
    roughness: 0.205,
    clearcoatRoughness: 0.135,
    color: 0x49576a,
    metalness: 0.24,
    transparent: true,
    opacity: 0.164,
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
  const glows: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const panel = (u: number, v: number, depth: number, insetBy = 0) => {
      const k = 2 * v - 1
      const lower = Math.max(0, -k)
      const upper = Math.max(0, k)
      const r = 0.029 * (1 - Math.sqrt(1 - lower ** 6)) + 0.081 * (1 - Math.sqrt(1 - upper ** 2))
      const z = mix(0.211 + 0.014 * v + r + insetBy, 0.795 - 0.008 * v - 1.08 * r - insetBy, u)
      const y = 0.666 + 0.156 * v - 0.007 * (z / 0.7) ** 2 - insetBy * k
      return at(s * z, y, depth)
    }
    patch(root, 'Lamp seal', f.seal, 56, 24, (u, v) => panel(u, v, 0.003), s > 0)
    patch(root, 'Lamp shell', inset, 56, 22, (u, v) => panel(u, v, 0.005, 0.006), s > 0)
    patch(
      root,
      'Moulded lens cover',
      cover,
      56,
      26,
      (u, v) => {
        const dome = (1 - (2 * u - 1) ** 12) * (1 - (2 * v - 1) ** 4)
        return panel(u, v, 0.008 + 0.025 * dome, 0.005)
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
    for (const [i, z] of [0.305, 0.438, 0.571, 0.704].entries()) {
      const y = 0.744 - 0.007 * (z / 0.7) ** 2
      const r = i === 3 ? 0.057 : 0.058
      const lamp = i === 0 ? clear : i === 3 ? orange : ruby
      const path = (a: number, b: number, d: number) => at(s * z + a * r, y + b * r, d)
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
        [1.08, 0.004],
        [1.067, 0.007],
        [1.01, 0.01],
        [0.982, 0.009],
      ])
      ring('Reflector edge', f.chrome, [
        [1.006, 0.009],
        [0.995, 0.012],
        [0.965, 0.014],
        [0.929, 0.011],
      ])
      patch(root, lamp.name, lamp, 24, 24, (u, v) => {
        const x = 1 - 2 * u,
          k = 2 * v - 1
        const a = x * Math.sqrt(1 - (k * k) / 2),
          b = k * Math.sqrt(1 - (x * x) / 2)
        return path(0.968 * a, 0.968 * b, 0.012 + 0.011 * (1 - a * a - b * b))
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
  highMount('Stop light gasket', f.seal, 0.151, 0.026, 0.0024)
  highMount('High-mounted light', led, 0.147, 0.019, 0.004)
  return (brake: boolean, on: boolean) => {
    ruby.emissiveIntensity = brake ? 4.92 : on ? 1.24 : 0.073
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
    const m = mat(0xe1e5ea, 0.46, 0.24)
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
  nameplate('TOYOTA', 0.553, 0.847, 0.155, 0.027, (c) => {
    c.font = 'bold 244px Arial,sans-serif'
    c.fillText('TOYOTA', 7, 217, 1010)
  })
  nameplate('Supra script', -0.528, 0.847, 0.207, 0.046, (c) => {
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.lineWidth = 19
    // A connected italic line with the long underlining cross stroke of the badge.
    c.stroke(
      new Path2D(
        'M163 104C365 26 295 8 232 24C106 53 -19 129 83 121C181 113 253 92 191 146C164 170 42 197 17 167C7 152 124 131 337 160',
      ),
    )
    c.stroke(
      new Path2D(
        'M256 116Q200 182 285 141L349 104Q296 168 360 143L434 102L330 227M404 135C539 55 550 117 424 154Q358 168 410 151L546 117',
      ),
    )
    c.stroke(
      new Path2D(
        'M508 160L590 100L554 142Q618 94 690 97M792 114C789 72 641 118 640 149Q643 176 762 129L811 109Q755 168 857 146L982 144',
      ),
    )
    c.lineWidth = 13
    c.stroke(new Path2D('M23 169Q192 128 359 164Q517 185 731 165Q943 138 1004 157'))
  })
  const p = at(-0.249, 0.703, 0.011)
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
