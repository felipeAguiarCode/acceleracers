import * as T from 'three'
import { REAR, skin, topY, topZ } from './body'
import {
  V,
  PI,
  add,
  trace,
  sweep,
  patch,
  mat,
  tex,
  spline,
  smooth,
  mix,
  clamp,
  oval,
  haloTexture,
  type Finish,
  type XYZ,
} from './geometry'

function rounded(parent: T.Group, name: string, m: T.Material, p: XYZ, d: XYZ, r: number) {
  const [dx, dy, dz] = d
  const shape = new T.Shape()
  const w = dz / 2 - r,
    h = dy / 2 - r
  for (let i = 0; i < 4; i++)
    shape.absarc(i === 0 || i === 3 ? w : -w, i < 2 ? h : -h, r, i * PI * 0.5, (i + 1) * PI * 0.5, false)
  const bevel = Math.min(r * 0.29, dx * 0.2)
  const mesh = add(
    parent,
    name,
    new T.ExtrudeGeometry(shape, {
      depth: dx,
      curveSegments: 4,
      bevelSegments: 2,
      bevelThickness: bevel,
      bevelSize: bevel,
    }),
    m,
    ...p,
  )
  mesh.rotation.y = PI / 2
  mesh.position.x -= dx / 2
  return mesh
}
function mapped(map: T.Texture, metal = 0.07, rough = 0.4) {
  const m = mat(0xffffff, metal, rough)
  m.map = map
  return m
}

// Rear stations in metres: vertical position and longitudinal reach.
// Closely spaced rows define the rolled edges of the bumper and trunk panel.
const SECTION = [
  [0.18, 2.129],
  [0.189, 2.172],
  [0.214, 2.204],
  [0.259, 2.232],
  [0.328, 2.254],
  [0.399, 2.265],
  [0.434, 2.268],
  [0.441, 2.267],
  [0.452, 2.273],
  [0.484, 2.274],
  [0.512, 2.271],
  [0.528, 2.265],
  [0.539, 2.254],
  [0.545, 2.236],
  [0.551, 2.212],
  [0.558, 2.197],
  [0.565, 2.194],
  [0.568, 2.193],
  [0.579, 2.193],
  [0.609, 2.195],
  [0.678, 2.2],
  [0.742, 2.202],
  [0.795, 2.196],
  [0.829, 2.187],
  [0.862, 2.171],
  [0.902, 2.14],
  [0.924, 2.113],
  [0.939, 2.079],
  [0.946, 2.047],
  [0.949, 2.021],
]
const LID = 0.949
const START = 1.49
const INNER = 0.395
const LENS_OUTER = 0.833
const DECK_SEAM = 0.602

function crown(x: number, z: number) {
  const at = Math.min(REAR, x)
  return topY(at) + 0.023 * (1 - (z / topZ(at)) ** 2) - 0.02 * Math.max(0, x - REAR)
}
function cubic(t: number, a: number, b: number, c: number, d: number) {
  return a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + d * t ** 3
}
function surface(s: number, h: number, side: number, offset = 0) {
  const width = skin(REAR, h)
  const end = spline(SECTION, h)
  const t = clamp((s - 0.49) / 0.51)
  const z = s <= 0.49 ? s : cubic(t, 0.49, Math.min(0.748, width - 0.016), width - 0.003, width)
  const x =
    s <= 0.49 ? end - 0.012 * (s / 0.49) ** 2 : cubic(t, end - 0.012, end - 0.025, REAR + 0.267, REAR)
  const normal = t ** 1.32 * 1.52 + 0.05 * Math.min(1, s / 0.49)
  const skirt = 0.053 * smooth(0.595, 0.49, s) + 0.018 * smooth(0.963, 0.764, s)
  const arch = side === 1 ? 0.04 * (1 - smooth(0.022, 0.091, Math.abs(s - 0.487))) : 0
  const y =
    h + (skirt + arch) * (1 - smooth(0.18, 0.434, h)) + smooth(0.799, LID, h) * (crown(x, z) - LID)
  const recess = (1 - smooth(0.294, 0.32, s)) * (1 - smooth(0.438, 0.464, y)) * Math.max(0, x - 2.191)
  const crease = 0.0035 * (1 - smooth(0.35, 0.379, s)) * (1 - smooth(0.001, 0.007, Math.abs(h - 0.796)))
  const contour =
    0.015 *
    smooth(0.588, 0.906, s) *
    smooth(1, 0.908, s) *
    (1 - smooth(0.005, 0.069, Math.abs(y - 0.297)))
  return V(
    x - recess - crease + offset * Math.cos(normal),
    y,
    side * (z - contour + offset * Math.sin(normal)),
  )
}

function shell(body: T.Group, f: Finish) {
  for (const side of [1, -1]) {
    // Non-uniform heights put samples on every major change of curvature.
    const rows = SECTION.flatMap(([a], i) => {
      const b = SECTION[i + 1]?.[0]
      if (!b) return [a]
      const n = Math.max(2, Math.ceil((b - a) / 0.007))
      return Array.from({ length: n }, (_, k) => mix(a, b, k / n))
    })
    patch(
      body,
      '22B rear panel and bumper',
      f.paint,
      180,
      rows.length - 1,
      (u, v) => surface(u, rows[Math.round(v * (rows.length - 1))], side),
      side > 0,
    )
    // A narrow inner flange covers the quarter panel joint, whose tessellation
    // follows the fender roll rather than the height changes of the bumper.
    patch(
      body,
      'Quarter panel flange',
      f.paint,
      2,
      122,
      (u, v) => {
        const h = mix(0.183, 0.948, 1 - (1 - v) ** 1.45)
        return V(REAR + 0.009 * (u - 0.5), h, side * (skin(REAR, h) - 0.00175))
      },
      side < 0,
    )
    patch(
      body,
      'Boot lid',
      f.paint,
      88,
      16,
      (u, v) => {
        const x = mix(START, REAR, v),
          z = side * u * topZ(x)
        return V(x, crown(x, z), z)
      },
      side < 0,
    )
    patch(
      body,
      'Boot lip',
      f.paint,
      90,
      20,
      (u, v) => {
        const p = surface(u, LID, side),
          x = mix(REAR, p.x, v),
          z = mix(side * u * topZ(REAR), p.z, v)
        return V(x, crown(x, z), z)
      },
      side < 0,
    )
    patch(
      body,
      'Valance underside',
      f.lower,
      144,
      8,
      (u, v) => {
        const p = surface(u, 0.18, side)
        return V(
          mix(p.x, REAR, v),
          mix(p.y, 0.18, v) - 0.034 * Math.sin(PI * v) * (1 - u),
          mix(p.z, side * 0.764 * u, v),
        )
      },
      side > 0,
    )
    sweep(body, 'Bumper joint', f.seal, 0.0023, (t) => surface(t, 0.568, side, 0.0005), 110)
    sweep(body, 'Boot lower edge', f.seal, 0.0017, (t) => surface(t * INNER, 0.577, side, 0.001), 41)
    sweep(body, 'Boot shut line', f.seal, 0.0023, (t) =>
      surface(INNER, mix(0.577, 0.703, t), side, 0.0006),
    )
    sweep(body, 'Wing joint', f.lower, 0.0016, (t) => surface(0.786, mix(0.568, 0.62, t), side, 0.0005))
    const end = surface(DECK_SEAM, LID, side)
    sweep(body, 'Boot shut line', f.seal, 0.0019, (t) => {
      const x = mix(START, end.x, t)
      return V(x, crown(x, end.z), end.z)
    })
    sweep(body, 'Boot shut line', f.seal, 0.0019, (t) =>
      surface(DECK_SEAM, mix(LID, 0.805, t), side, 0.0007),
    )
    sweep(body, 'Forward boot seam', f.dark, 0.0018, (t) => V(START, crown(START, t * end.z), t * end.z))
  }
  oval(body, 'Spare wheel well', f.dark, V(1.738, 0.226, 0), 0.313, 0.062, 0.348, 40)
  oval(body, 'Rear differential', f.lower, V(1.291, 0.228, 0), 0.169, 0.114, 0.148, 28)
  for (const z of [-0.373, 0.373]) {
    sweep(body, 'Rear control arm', f.lower, 0.021, (t) =>
      V(1.364 - 0.074 * t, 0.181 + 0.053 * t, z * (0.2 + 1.36 * t)),
    )
  }
}

function optic(name: string, ruby: boolean, reverse = false) {
  const map = tex(1024, 196, (c) => {
    c.fillStyle = ruby ? '#ae0610' : reverse ? '#e2e7ed' : '#b9b5ac'
    c.fillRect(0, 0, 1024, 196)
    const points = ruby ? [128, 458, 808] : [142, 556, 826]
    for (const x of points) {
      const g = c.createRadialGradient(x, 94, 7, x, 94, 237)
      const colors = ruby
        ? ['#ff5342bf', '#bb071063', '#7312177b', '#f0202664', '#640816ac']
        : ['#ffffffe6', '#85848282', '#ced3d56e', '#eef3f56a', '#25273298']
      colors.forEach((color, i) => g.addColorStop([0, 0.32, 0.52, 0.72, 1][i], color))
      c.fillStyle = g
      c.fillRect(x - 219, 0, 438, 196)
    }
    const grad = c.createLinearGradient(0, 0, 0, 196)
    grad.addColorStop(0, '#0c050ee7')
    grad.addColorStop(0.04, '#13020497')
    grad.addColorStop(0.08, '#ffece13d')
    grad.addColorStop(0.36, '#2a151927')
    grad.addColorStop(0.74, '#ffeef222')
    grad.addColorStop(0.92, '#08060860')
    grad.addColorStop(0.96, '#ffffff56')
    grad.addColorStop(1, '#140c19a8')
    c.fillStyle = grad
    c.fillRect(0, 0, 1024, 196)
    for (let i = 0; i < 1024; i += 5) {
      c.fillStyle = '#08050b45'
      c.fillRect(i, 0, 1.75, 196)
      c.fillStyle = '#ffffee35'
      c.fillRect(i + 1.5, 0, 1, 196)
    }
    for (let i = 3; i < 196; i += 10) {
      c.fillStyle = '#12000646'
      c.fillRect(0, i, 1024, 2)
      c.fillStyle = '#fbf1ee20'
      c.fillRect(0, i + 3, 1024, 1)
    }
    if (ruby) {
      for (let y = 20; y <= 125; y += 16) {
        c.fillStyle = '#83010670'
        c.fillRect(31, y, 230, 3)
        c.fillStyle = '#ff543a55'
        c.fillRect(31, y + 4, 230, 4)
      }
    }
  })
  const m = mapped(map, 0.19, 0.22)
  m.name = name
  if (ruby) {
    m.emissiveMap = tex(1024, 196, (c) => {
      c.fillStyle = '#160100'
      c.fillRect(0, 0, 1024, 196)
      for (const x of [141, 480]) {
        const g = c.createRadialGradient(x, 94, 10, x, 94, 207)
        g.addColorStop(0, '#ffc089')
        g.addColorStop(0.29, '#ff641e')
        g.addColorStop(0.47, '#ff1003')
        g.addColorStop(0.71, '#df0103b1')
        g.addColorStop(1, '#ba030300')
        c.fillStyle = g
        c.fillRect(x - 214, 0, 428, 196)
      }
      for (let i = 0; i < 196; i += 13) {
        c.fillStyle = '#17000369'
        c.fillRect(0, i, 1024, 3)
      }
    })
    m.emissive.setHex(0xff4417)
  }
  return m
}
function lensPanel(body: T.Group, f: Finish) {
  const red = optic('GC8 tail lamps', true)
  const indicator = optic('Rear indicators', false)
  const clear = optic('Reverse lamps', false, true)
  const gasket = mat(0x250209, 0.23, 0.254)
  gasket.name = 'Lamp housing'
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1304,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const lower = 0.616,
    upper = 0.807
  for (const side of [1, -1]) {
    const roundedEdge = (t: number) => 1 - Math.sqrt(Math.max(0, 1 - clamp(t) ** 2))
    const leftEdge = (v: number) => INNER + 0.004 * v + 0.062 * roundedEdge((v - 0.44) / 0.56)
    const rightEdge = (v: number) =>
      LENS_OUTER - 0.031 * roundedEdge(1 - v / 0.24) - 0.167 * roundedEdge((v - 0.203) / 0.797)
    const lens = (u: number, v: number, d = 0) => {
      const h = mix(lower, upper, v) - 0.0017 * Math.sin(PI * u) * (1 - v)
      const a = mix(leftEdge(v), rightEdge(v), u)
      return surface(a, h, side, 0.007 + d + 0.005 * Math.sin(PI * u) * Math.sin(PI * v))
    }
    const row = (v: number) => (v < 0.6 ? v : 1 - 0.4 * ((1 - v) / 0.4) ** 2)
    patch(body, 'Rear light cluster', red, 72, 42, (u, v) => lens(u, row(v)), side > 0)
    for (const edge of [0, 1]) {
      patch(body, 'Red return', gasket, 69, 2, (u, v) => lens(edge, row(u), mix(-0.01, 0.001, v)))
      patch(body, 'Lamp return', gasket, 62, 2, (u, v) => lens(u, edge, mix(-0.01, 0.001, v)))
      sweep(body, 'Lamp seal', f.seal, 0.0033, (u) => lens(edge, row(u), -0.003), 80)
      sweep(body, 'Lamp seal', f.seal, 0.0033, (u) => lens(u, edge, -0.003), 62)
      sweep(body, 'Lamp bead', gasket, 0.0019, (u) => lens(edge, row(u)), 66)
      sweep(body, 'Lamp bead', gasket, 0.0019, (u) => lens(u, edge), 60)
    }
    // The smoked lower section tapers to a narrow, curved tip around the corner.
    const bottom = (u: number, v: number, d: number) => {
      const t = mix(0.021, 0.405, v)
      const tip = INNER + (LENS_OUTER - INNER) * (0.879 - 0.139 * roundedEdge(v))
      const end = (tip - leftEdge(t)) / (rightEdge(t) - leftEdge(t))
      return lens(mix(0.013, end, u), t, d)
    }
    patch(body, 'Clear lens', indicator, 60, 18, (u, v) => bottom(u, 1 - (1 - v) ** 2, 0.0012), side > 0)
    for (const edge of [0, 1]) {
      sweep(body, 'Lower lens edge', gasket, 0.0019, (u) => bottom(u, edge, 0.0011), 60)
      sweep(body, 'Tail lamp edge', gasket, 0.0017, (u) => bottom(edge, 1 - (1 - u) ** 2, 0.0011), 23)
    }
    const reverse = (u: number, v: number, d: number) => {
      const inset = (0.004 * Math.max(0, Math.abs(2 * v - 1) - 0.79)) / 0.21
      return surface(INNER + mix(0.015 + inset, 0.119 - inset, u), 0.628 + 0.057 * v, side, d)
    }
    patch(body, 'Reverse optic', clear, 21, 6, (u, v) => reverse(u, v, 0.014), side > 0)
    for (const edge of [0, 1]) {
      sweep(body, 'Reverse lens joint', f.lower, 0.0015, (u) => reverse(u, edge, 0.014), 26)
      sweep(body, 'Reverse lens joint', f.lower, 0.0015, (u) => reverse(edge, u, 0.014), 16)
    }
    for (const mid of [0.14, 0.449]) {
      const glow = new T.Sprite(halo)
      glow.position.copy(lens(mid, 0.69, 0.026))
      glow.scale.set(0.285, 0.202, 1)
      body.add(glow)
    }
  }
  return (brake: boolean, lit: boolean) => {
    red.emissiveIntensity = brake ? 3.73 : lit ? 1.35 : 0.013
    halo.opacity = brake ? 0.711 : lit ? 0.225 : 0
  }
}
function badges(body: T.Group, f: Finish) {
  const plaque = tex(768, 398, (c) => {
    c.fillStyle = '#161828'
    c.fillRect(0, 0, 768, 398)
    c.strokeStyle = '#d4bb80'
    c.lineWidth = 11
    c.strokeRect(13, 13, 742, 372)
    const gold = c.createLinearGradient(0, 44, 0, 237)
    gold.addColorStop(0, '#fffecc')
    gold.addColorStop(0.42, '#ffc344')
    gold.addColorStop(0.56, '#ce6b0c')
    gold.addColorStop(0.72, '#ffda75')
    gold.addColorStop(1, '#ffc343')
    c.save()
    c.transform(1, 0, -0.1, 1, 22, 0)
    c.fillStyle = gold
    // Octagonal raised letters, narrower counters and the square lower B.
    const two = new Path2D(
      'M50 99 L87 60 H230 L265 94 V137 L225 163 H109 V183 H263 V219 H54 V157 L93 129 H204 V100 H105 V119 H50Z',
    )
    c.fill(two)
    c.translate(218, 0)
    c.fill(two)
    c.translate(218, 0)
    c.fill(
      new Path2D(
        'M50 60 H226 L261 89 V124 L242 142 L264 159 V187 L228 219 H50Z M109 98 H203 V124 H109Z M109 157 H203 V182 H109Z',
      ),
      'evenodd',
    )
    c.restore()
    c.fillStyle = '#ff166c'
    c.font = 'italic 900 100px Arial,sans-serif'
    c.fillText('STi', 46, 338)
    c.fillStyle = '#ecebe4'
    c.font = 'bold 46px Arial,sans-serif'
    c.fillText('S U B A R U', 318, 287)
    c.fillText('I M P R E Z A', 318, 342)
  })
  const badge = mapped(plaque, 0.17, 0.273)
  badge.name = '22B STi'
  badge.emissiveMap = plaque
  badge.emissive.setHex(0x6e6c67)
  const plate = (u: number, v: number, d: number) =>
    surface(0.305 + 0.111 * (0.5 - u), 0.658 + 0.055 * (v - 0.5), 1, d)
  patch(body, 'Limited edition badge', badge, 18, 9, (u, v) => plate(u, v, 0.0038))
  for (const edge of [0, 1]) {
    patch(body, 'Badge return', f.dark, 14, 2, (u, v) => plate(edge, u, 0.0038 * v))
    patch(body, 'Badge edge', f.dark, 14, 2, (u, v) => plate(u, edge, 0.0038 * v))
  }
  const lock = surface(0.281, 0.662, -1, 0.002)
  for (const [name, r, m, x] of [
    ['Lock surround', 0.015, f.seal, 0.001],
    ['Boot cylinder', 0.013, f.chrome, 0.003],
    ['Lock centre', 0.0086, mat(0xb9b6af, 0.55, 0.38), 0.0045],
  ] as const)
    add(body, name, new T.CylinderGeometry(r, r, 0.004, 30), m, lock.x + x, lock.y, lock.z).rotation.z =
      PI / 2
  add(body, 'Key slot', new T.BoxGeometry(0.001, 0.002, 0.011), f.seal, lock.x + 0.0066, lock.y, lock.z)
}
function plate(body: T.Group, f: Finish) {
  const print = tex(900, 450, (c) => {
    c.fillStyle = '#f1f3ed'
    c.fillRect(0, 0, 900, 450)
    c.strokeStyle = '#babdb8'
    c.lineWidth = 6
    c.strokeRect(8, 8, 884, 434)
    c.fillStyle = '#16382b'
    c.textAlign = 'center'
    c.font = 'bold 104px "Noto Sans CJK JP", sans-serif'
    c.fillText('群馬 300', 450, 129)
    c.font = 'bold 100px "Noto Sans CJK JP",sans-serif'
    c.fillText('す', 93, 316)
    c.save()
    c.translate(646, 392)
    c.scale(0.76, 1)
    c.font = 'bold 308px Arial,sans-serif'
    c.fillText('2 2', 0, 0)
    c.restore()
    for (const x of [254, 398]) {
      c.beginPath()
      c.arc(x, 252, 21, 0, 2 * PI)
      c.fill()
    }
  })
  const metal = mapped(print, 0.14, 0.52)
  metal.name = 'Gunma 300'
  metal.emissiveMap = print
  metal.emissive.setHex(0xffedcf)
  rounded(body, 'Recessed tag frame', f.seal, [2.204, 0.357, 0], [0.027, 0.178, 0.343], 0.009)
  rounded(body, 'Plate lip', f.chrome, [2.217, 0.357, 0], [0.008, 0.166, 0.333], 0.006)
  patch(body, 'Gunma 300', metal, 4, 4, (u, v) => V(2.224, 0.357 + 0.163 * (v - 0.5), (0.5 - u) * 0.329))
  for (const z of [-0.229, 0.229]) {
    rounded(body, 'Number plate lamp', f.lower, [2.211, 0.449, z], [0.038, 0.013, 0.067], 0.004)
    rounded(body, 'Frosted cover', f.chrome, [2.215, 0.443, z], [0.025, 0.007, 0.051], 0.003)
  }
  add(
    body,
    'Registration seal',
    new T.CylinderGeometry(0.012, 0.012, 0.005, 18),
    f.chrome,
    2.228,
    0.411,
    0.105,
  ).rotation.z = PI / 2
  for (const z of [-0.105, 0.105]) {
    add(
      body,
      'Plate bolt',
      new T.CylinderGeometry(0.0065, 0.0065, 0.004, 12),
      f.chrome,
      2.226,
      0.411,
      z,
    ).rotation.z = PI / 2
    add(
      body,
      'Bolt slot',
      new T.BoxGeometry(0.001, 0.0017, 0.007),
      f.dark,
      2.2285,
      0.411,
      z,
    ).rotation.x = 0.25
  }
  return (lit: boolean) => (metal.emissiveIntensity = lit ? 0.386 : 0)
}
function pipes(body: T.Group, f: Finish) {
  const shell = mat(0x655f59, 0.68, 0.327),
    tip = mat(0xa6a2a1, 0.85, 0.241)
  shell.name = 'Steel silencer'
  tip.name = 'Stainless tip'
  const tube = (m: T.Material, r: number, a: XYZ, b: XYZ, open = false) => {
    const delta = V(...b).sub(V(...a))
    const unit = add(body, 'Exhaust', new T.CylinderGeometry(r, r, delta.length(), 34, 1, open), m)
    unit.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize())
    unit.position.copy(V(...a).lerp(V(...b), 0.5))
    return unit
  }

  tube(shell, 0.031, [1.28, 0.181, 0.1], [1.655, 0.214, 0.478])
  const box = tube(shell, 0.077, [1.644, 0.206, 0.483], [2.065, 0.206, 0.483])
  box.scale.z = 1.53
  for (const x of [1.655, 1.714, 1.989, 2.061]) {
    const weld = tube(tip, 0.078, [x - 0.004, 0.206, 0.483], [x + 0.004, 0.206, 0.483])
    weld.scale.z = 1.53
  }
  const z = 0.487
  tube(tip, 0.053, [2.055, 0.201, z], [2.269, 0.204, z], true)
  tube(f.seal, 0.049, [2.055, 0.201, z], [2.269, 0.204, z], true)
  tube(f.seal, 0.049, [2.056, 0.202, z], [2.069, 0.202, z])
  add(
    body,
    'Rolled lip',
    new T.TorusGeometry(0.051, 0.0026, 12, 52),
    f.chrome,
    2.269,
    0.204,
    z,
  ).rotation.y = PI / 2
  trace(body, 'Silencer bracket', shell, 0.006, [
    V(1.969, 0.292, 0.632),
    V(1.969, 0.21, 0.623),
    V(1.969, 0.211, 0.588),
  ])
}
export function createTail(body: T.Group, f: Finish) {
  shell(body, f)
  const lamps = lensPanel(body, f)
  badges(body, f)
  pipes(body, f)
  const illuminate = plate(body, f)
  return (brake: boolean, lit: boolean) => {
    lamps(brake, lit)
    illuminate(lit)
  }
}

// Vertical sections of one curved end plate, in the order
// height, leading edge, trailing edge, inner face and outer face.
const PYLON = [
  [0.932, 1.805, 2.045, 0.545, 0.613],
  [0.943, 1.784, 2.067, 0.526, 0.645],
  [0.957, 1.761, 2.078, 0.502, 0.667],
  [0.97, 1.756, 2.078, 0.486, 0.681],
  [0.988, 1.753, 2.084, 0.473, 0.695],
  [1.003, 1.751, 2.086, 0.489, 0.706],
  [1.012, 1.751, 2.088, 0.529, 0.711],
  [1.023, 1.755, 2.091, 0.571, 0.714],
  [1.039, 1.764, 2.097, 0.598, 0.715],
  [1.067, 1.787, 2.106, 0.618, 0.713],
  [1.103, 1.817, 2.122, 0.627, 0.706],
  [1.143, 1.855, 2.143, 0.629, 0.692],
  [1.188, 1.904, 2.159, 0.626, 0.672],
  [1.224, 1.953, 2.168, 0.616, 0.657],
  [1.245, 1.995, 2.169, 0.609, 0.649],
  [1.256, 2.041, 2.164, 0.607, 0.643],
  [1.263, 2.089, 2.151, 0.612, 0.635],
  [1.265, 2.114, 2.133, 0.617, 0.629],
  [1.2655, 2.12, 2.126, 0.621, 0.625],
]
function mount(h: number, t: number, side: number) {
  const a = spline(PYLON, h),
    b = spline(PYLON, h, 2)
  const inner = spline(PYLON, h, 3),
    outer = spline(PYLON, h, 4)
  const rounded = (v: number, power: number) => Math.sign(v) * Math.abs(v) ** power
  const z = (inner + outer) / 2 + 0.5 * (outer - inner) * rounded(Math.sin(t), 0.66)
  const x = (a + b) / 2 + 0.5 * (b - a) * rounded(Math.cos(t), 0.57)
  return V(x, h, side * z)
}
function spoilerBase(spoiler: T.Group, f: Finish) {
  const section = [
    [0, 1.764, -0.003],
    [0.027, 1.77, 0.008],
    [0.115, 1.824, 0.023],
    [0.3, 1.958, 0.039],
    [0.43, 2.051, 0.046],
    [0.478, 2.079, 0.043],
    [0.51, 2.087, 0.036],
    [0.537, 2.086, 0.021],
    [0.558, 2.082, 0.012],
    [0.588, 2.073, 0.005],
    [0.635, 2.068, -0.019],
    [0.716, 2.015, -0.021],
    [0.953, 1.786, -0.016],
    [1, 1.764, -0.003],
  ]
  const base = (u: number, z: number) => {
    const x = spline(section, u) - 0.017 * (z / 0.621) ** 2
    return V(x, crown(x, z) + spline(section, u, 2), z)
  }
  patch(spoiler, 'Full width plinth', f.paint, 92, 58, (u, v) => base(u, 1.221 * (v - 0.5)))
  for (const side of [-1, 1])
    patch(spoiler, 'Plinth return', f.paint, 46, 2, (u, v) =>
      base(0.517 * u, side * 0.6105).lerp(base(1 - 0.483 * u, side * 0.6105), v),
    )
  sweep(spoiler, 'Wing plinth seal', f.dark, 0.00175, (t) => base(0.595, (t - 0.5) * 1.114))
  const stop = mat(0x601118, 0.14, 0.21)
  stop.name = 'High mounted stop lamp'
  stop.emissive.setHex(0xff1306)
  const stripe = (u: number, v: number, d = 0) => {
    const z = (u - 0.5) * 0.431
    const p = base(0.525 - (v - 0.5) * 0.028, z)
    p.x += 0.003 + d
    return p
  }
  patch(spoiler, 'Central stop light', stop, 44, 7, (u, v) => stripe(u, v))
  for (const edge of [0, 1]) {
    sweep(spoiler, 'Stop lamp housing', f.lower, 0.002, (t) => stripe(t, edge), 35)
    sweep(spoiler, 'Stop lamp housing', f.lower, 0.002, (t) => stripe(edge, t), 7)
    sweep(
      spoiler,
      'Plinth joint',
      f.lower,
      0.0012,
      (t) => base(mix(0.406, 0.602, t), 0.24 * (edge ? 1 : -1)),
      36,
    )
  }
  const divider = mat(0x310005, 0.15, 0.33)
  divider.name = 'LED partitions'
  for (let i = 1; i < 39; i++)
    sweep(spoiler, 'Lamp groove', divider, 0.00049, (v) => stripe(i / 39, v, 0.0003), 4)
  return (brake: boolean) => {
    stop.emissiveIntensity = brake ? 3.15 : 0.011
  }
}
export function createWing(spoiler: T.Group, f: Finish) {
  const light = spoilerBase(spoiler, f)
  for (const side of [-1, 1]) {
    patch(
      spoiler,
      '22B wing endplate',
      f.paint,
      56,
      68,
      (u, v) => mount(0.932 + 0.3335 * (1 - (1 - v) ** 1.32), 2 * PI * u, side),
      side > 0,
    )
    for (const y of [0.932, 1.2655])
      patch(spoiler, 'Endplate cap', f.paint, 28, 2, (u, v) =>
        mount(y, u * PI, side).lerp(mount(y, (2 - u) * PI, side), v),
      )
    const screw = mount(1.213, 1.5 * PI, side)
    oval(spoiler, 'Wing pin', f.dark, screw, 0.008, 0.008, 0.005, 16)
    oval(
      spoiler,
      'Adjustment bolt',
      f.chrome,
      screw.clone().add(V(0, 0, -side * 0.004)),
      0.005,
      0.005,
      0.0035,
      14,
    )
  }
  const section = [
    [0, 0, 0],
    [0.027, 0.021, 0.004],
    [0.105, 0.18, 0.009],
    [0.338, 0.695, 0.014],
    [0.466, 0.965, 0.014],
    [0.499, 0.997, 0.013],
    [0.516, 1, 0.007],
    [0.546, 0.977, 0.004],
    [0.717, 0.57, -0.009],
    [0.882, 0.198, -0.013],
    [0.957, 0.038, -0.008],
    [1, 0, 0],
  ]
  const blade = (t: number, z: number) => {
    const r = z / 0.634,
      q = spline(section, t)
    return V(
      1.958 + 0.196 * q + 0.034 * r ** 6 - 0.041 * q * r ** 6,
      1.214 + 0.029 * q + 0.005 * r * r + spline(section, t, 2),
      z,
    )
  }
  patch(spoiler, 'Adjustable aerofoil', f.paint, 68, 37, (u, v) => blade(u, 1.269 * (v - 0.5)))
  for (const side of [1, -1]) {
    sweep(spoiler, 'Aerofoil seat', f.seal, 0.0013, (t) => blade(t, 0.612 * side), 61)
    patch(spoiler, 'Aerofoil end', f.paint, 32, 2, (u, v) =>
      blade(0.516 * u, 0.6345 * side).lerp(blade(1 - 0.484 * u, 0.6345 * side), v),
    )
  }
  return light
}
