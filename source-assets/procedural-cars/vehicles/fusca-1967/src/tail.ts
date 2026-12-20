import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  clamp,
  mat,
  mix,
  oval,
  patch,
  smooth,
  spline,
  sweep,
  tex,
  trace,
  PI,
  type Finish,
} from './geometry'
import { shoulder, flank } from './profile'
import { plateMaterial } from './front'
import type { Style } from './car'

const REAR_GLASS = 1.391,
  HINGE = 1.543,
  LIP = 1.963,
  VALANCE = 1.976
const crown = [
  [REAR_GLASS, 1.119],
  [1.473, 1.06],
  [HINGE, 0.998],
  [1.647, 0.912],
  [1.745, 0.812],
  [1.825, 0.709],
  [1.868, 0.639],
  [1.933, 0.495],
  [LIP, 0.412],
  [VALANCE, 0.384],
]
const opening = [
  [HINGE, 0.35],
  [1.552, 0.383],
  [1.569, 0.398],
  [1.637, 0.396],
  [1.737, 0.375],
  [1.82, 0.342],
  [1.894, 0.29],
  [1.94, 0.24],
  [1.957, 0.201],
  [LIP, 0.155],
]
const width = (x: number) => flank(x, shoulder(x))
// Ease the sharp transition from the descending deck to each quarter panel.
function roll(x: number, y: number, z: number, margin: number) {
  const w = smooth(REAR_GLASS, 1.434, x) * smooth(1.942, 1.87, x) * clamp(1 - margin / 0.032) ** 2
  return V(x, y - 0.00575 * w, z - Math.sign(z) * 0.0056 * w)
}
function profile(x: number, z: number, d = 0) {
  const u = z / width(x),
    h = spline(crown, x)
  const y = mix(h, shoulder(x), u * u)
  return roll(x, y, z, width(x) - Math.abs(z)).add(V(d * 0.716, d * 0.705, 0))
}
function openingZ(x: number) {
  return spline(opening, x)
}
function slab(
  g: T.Group,
  name: string,
  m: T.Material,
  p: T.Vector3,
  l: number,
  h: number,
  w: number,
  r = 0.005,
) {
  return add(g, name, new RoundedBoxGeometry(l, h, w, 2, r), m, p.x, p.y, p.z)
}
type Edge = (t: number) => T.Vector3

function grille(g: T.Group, f: Finish) {
  // Punched cooling slots. The channels open into a recessed dark plenum.
  const pitch = 0.0162
  const zmax = pitch * 24.5
  const top = 1.422,
    bottom = 1.507
  for (const [a, b] of [
    [REAR_GLASS, top],
    [bottom, HINGE],
  ]) {
    patch(g, 'Deck skin', f.paint, 98, 9, (u, v) => {
      const x = mix(a, b, v)
      return profile(x, (2 * u - 1) * width(x))
    })
  }
  for (const sign of [-1, 1]) {
    patch(
      g,
      'Deck skin',
      f.paint,
      16,
      14,
      (u, v) => {
        const x = mix(top, bottom, v)
        return profile(x, sign * mix(zmax, width(x), u))
      },
      sign < 0,
    )
  }
  patch(g, 'Vent plenum', f.seal, 52, 9, (u, v) =>
    profile(mix(top - 0.02, bottom + 0.026, v), (u - 0.5) * 0.84, -0.017),
  )
  const shadow = mat(0x14171a, 0.18, 0.44)
  for (let i = -24; i <= 24; i++) {
    const z = i * pitch
    const channel = (side: number, t: number, depth: number) => {
      const angle = (t - 0.5) * PI
      const d = 0.0057 * Math.sqrt(Math.max(0, 1 - Math.sin(angle) ** 26))
      const x = mix(top, bottom, 0.5 + 0.5 * Math.sin(angle))
      return profile(x, z + side * d, depth)
    }
    for (const s of [-1, 1]) {
      patch(
        g,
        'Deck skin',
        f.paint,
        3,
        16,
        (u, v) => {
          const p = channel(s, v, 0)
          const lip =
            0.001 * (Math.cos((u - 0.58) * PI) - 0.24) * smooth(0, 0.09, v) * smooth(1, 0.91, v)
          return profile(p.x, mix(p.z, z + s * pitch * 0.5, u), lip)
        },
        s < 0,
      )
      patch(
        g,
        'Vent return',
        shadow,
        1,
        16,
        (u, v) => channel(s, v, mix(-0.0004, -0.018, u)),
        s > 0,
      )
    }
  }
  for (const x of [1.416, 1.514]) {
    sweep(g, 'Intake pressing', f.paint, 0.0021, (t) => profile(x, 0.828 * (t - 0.5), 0.0012), 56)
  }
}
function bodyPanels(g: T.Group, f: Finish) {
  grille(g, f)
  const well = mat(0x121216, 0.23, 0.66)
  for (const s of [-1, 1]) {
    patch(
      g,
      'Rear quarter return',
      f.paint,
      86,
      43,
      (u, v) => {
        const x = mix(REAR_GLASS, VALANCE, u)
        const min = 0.219 + 0.373 * (1 - smooth(1.398, 1.583, x))
        const y = mix(min, shoulder(x), 1 - (1 - v) ** 1.47)
        return roll(x, y, s * flank(x, y), shoulder(x) - y)
      },
      s === -1,
    )
    patch(
      g,
      'Deck skin',
      f.paint,
      17,
      82,
      (u, v) => {
        const x = mix(HINGE, LIP, v)
        return profile(x, s * mix(openingZ(x), width(x), u))
      },
      s < 0,
    )
    const edge = (u: number) => {
      const x = mix(HINGE, LIP, u)
      return profile(x, s * openingZ(x))
    }
    patch(g, 'Deck shut face', f.paint, 90, 5, (u, v) =>
      edge(u).add(V(-0.018 * v, -0.011 * v, s * 0.006 * v)),
    )
    patch(g, 'Engine surround', well, 90, 7, (u, v) =>
      edge(u).add(V(-0.017 - 0.092 * v, -0.011 - 0.021 * v, s * 0.003)),
    )
    sweep(g, 'Deck seal', f.seal, 0.005, (u) => edge(u).add(V(-0.011, -0.006, 0)), 90)
    patch(g, 'Hinge pocket', well, 14, 5, (u, v) =>
      profile(HINGE, s * 0.354 * u).add(V(-0.082 * v, -0.041 * v, 0)),
    )
    slab(g, 'Rear hinge bracket', f.dark, V(1.51, 0.953, s * 0.259), 0.053, 0.033, 0.034)
    add(
      g,
      'Pivot pin',
      new T.CylinderGeometry(0.009, 0.009, 0.052, 16),
      f.chrome,
      1.519,
      0.955,
      s * 0.259,
    ).rotation.x = PI / 2
  }
  patch(g, 'Deck skin', f.paint, 54, 7, (u, v) => {
    const x = mix(LIP, VALANCE, v)
    return profile(x, (2 * u - 1) * width(x))
  })
  patch(g, 'Rear apron', f.paint, 68, 25, (u, v) => {
    const y = mix(0.219, 0.384, v),
      z = (2 * u - 1) * flank(VALANCE, y)
    return V(VALANCE - 0.058 * (1 - v) ** 1.5 * (1 - (2 * u - 1) ** 2), y, z)
  })
  patch(g, 'Engine sill', well, 34, 2, (u, v) => V(mix(1.838, LIP, v), 0.407, (u - 0.5) * 0.493))
}

function engineDoor(g: T.Group, f: Finish, polished: T.Material) {
  const shell = (u: number, v: number) => {
    const x = mix(HINGE, LIP, v)
    return profile(x, (2 * u - 1) * openingZ(x))
  }
  patch(g, 'Deck skin', f.paint, 66, 89, shell)
  const inside = mat(0x252628, 0.29, 0.58)
  patch(g, 'Lid lining', inside, 38, 35, (u, v) => shell(u, v).add(V(-0.006, -0.005, 0)))
  const edgeTrim = (fn: Edge) => {
    sweep(g, 'Body gap', f.seal, 0.0029, fn, 78)
    patch(g, 'Hem', f.paint, 78, 3, (u, v) => fn(u).add(V(-0.007 * v, -0.005 * v, 0)))
  }
  for (const i of [0, 1]) {
    edgeTrim((t) => shell(i, t))
    edgeTrim((t) => shell(t, i))
    const s = i ? -1 : 1
    sweep(g, 'Engine lid brace', f.dark, 0.011, (t) =>
      shell(0.5 + s * (0.357 - 0.14 * t), 0.03 + t * 0.94).add(V(-0.014, -0.011, 0)),
    )
    trace(g, 'Hinge', polished, 0.008, [
      V(HINGE, 0.963, s * 0.259),
      V(1.578, 0.917, s * 0.256),
      V(1.631, 0.889, s * 0.178),
    ])
  }
  sweep(
    g,
    'Internal stiffener',
    f.dark,
    0.009,
    (t) => shell(0.164 + t * 0.672, 0.21).add(V(-0.014, -0.011, 0)),
    32,
  )
  // Lower pressed reinforcement follows the contour of the license panel.
  for (const s of [-1, 1]) {
    const curve = [
      [0, 1.932, 0],
      [0.68, 1.932, 0.175],
      [0.79, 1.928, 0.204],
      [0.88, 1.92, 0.219],
      [1, 1.894, 0.224],
    ]
    patch(
      g,
      'Deck skin',
      f.paint,
      44,
      10,
      (u, v) => {
        const a = spline(curve, u, 1)
        const b = spline(curve, u, 2)
        const t = (v - 0.5) * 0.01
        const angle = smooth(0.7, 1, u) * PI * 0.5
        return profile(
          a + t * Math.cos(angle),
          s * (b + t * Math.sin(angle)),
          0.0021 * Math.sin(PI * v) * smooth(1, 0.9, u) - 0.0003,
        )
      },
      s < 0,
    )
  }
  oval(g, 'Latch escutcheon', f.seal, V(1.961, 0.437, 0), 0.011, 0.031, 0.019, 24)
  oval(g, 'Chrome push lock', polished, V(1.969, 0.438, 0), 0.014, 0.023, 0.016, 28)
  slab(g, 'Lever', polished, V(1.986, 0.426, 0), 0.016, 0.053, 0.012).rotation.z = -0.376
  slab(g, 'Barrel slot', f.seal, V(1.983, 0.445, 0), 0.003, 0.014, 0.003)
}
// Cast letters follow the sheet metal, including the arc across the back.
function badge(g: T.Group) {
  const glyphs = [
    ['0,10 2,10 4,2.5 6,10 8,10 5.1,0 2.9,0'],
    [
      '0,2 0,8 2,10 6,10 8,8 8,2 6,0 2,0',
      '2,2.7 2.8,1.8 5.2,1.8 6,2.7 6,7.3 5.2,8.2 2.8,8.2 2,7.3',
    ],
    ['0,10 2,10 2,1.8 7.5,1.8 7.5,0 0,0'],
    ['0,10 2,10 2,5.8 5.8,10 8,10 4.5,5.9 8.4,0 6,0 3,4.5 2,3.3 2,0 0,0'],
    [
      '8,7.1 6,7.1 5.7,8.2 2.6,8.2 2,7.5 2,6.4 6.5,5.3 8,4 8,1.5 6.5,0 1.5,0 0,1.5 0,2.9 2,2.9 2.4,1.8 5.6,1.8 6,2.1 6,3.5 1.6,4.7 0,6 0,8.4 1.5,10 6.5,10 8,8.5',
    ],
    ['0,10 1.9,10 2.8,3.5 4.1,10 5.9,10 7.2,3.5 8,10 10,10 8.3,0 6.3,0 5,6 3.7,0 1.7,0'],
    ['0,0 3,10 5,10 8,0 6,0 5.45,2 2.55,2 2,0', '3,3.7 5,3.7 4,7.45'],
    [
      '8,7 6,7 5.4,8.2 2.6,8.2 2,7.4 2,2.6 2.6,1.8 5.5,1.8 6,2.4 6,4 4.1,4 4.1,5.6 8,5.6 8,1.5 6.5,0 1.5,0 0,1.5 0,8.4 1.5,10 6.5,10 8,8.5',
    ],
    ['0,10 7.5,10 7.5,8.2 2,8.2 2,5.95 6.8,5.95 6.8,4.1 2,4.1 2,1.8 7.5,1.8 7.5,0 0,0'],
    ['0,0 0,10 2,10 6,3.6 6,10 8,10 8,0 6,0 2,6.4 2,0'],
  ]
  let offset = 0
  const shapes = glyphs.map(([outline, hole], i) => {
    const points = (path: string) =>
      path.split(' ').map((p) => {
        const [x, y] = p.split(',').map(Number)
        return new T.Vector2(offset + x + 0.17 * y, y)
      })
    const shape = new T.Shape(points(outline))
    if (hole) shape.holes.push(new T.Path(points(hole)))
    offset += i === 5 ? 11.8 : 9.7
    return shape
  })
  function casting(depth: number, bevelSize: number, base: number) {
    const geo = new T.ExtrudeGeometry(shapes, {
      depth,
      bevelSize,
      bevelThickness: bevelSize,
      bevelSegments: 2,
    })
    const pos = geo.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / 98,
        v = pos.getY(i) / 10
      const p = profile(
        1.762 - 0.063 * u - 0.015 * v,
        0.294 - 0.216 * u + 0.007 * v,
        base + pos.getZ(i) * 0.002,
      )
      pos.setXYZ(i, p.x, p.y, p.z)
    }
    geo.computeVertexNormals()
    return geo
  }
  const emblem = new T.Group()
  emblem.name = 'Volkswagen • die cast script'
  emblem.userData.dynamic = true
  g.add(emblem)
  const nickel = mat(0xf9f5eb, 0.8, 0.145)
  nickel.name = 'Volkswagen • raised script'
  const shadow = mat(0x14151a, 0.31, 0.5)
  add(emblem, 'Mounting gasket', casting(0.74, 0.25, -0.00012), shadow)
  add(emblem, 'Raised lettering', casting(1.12, 0.135, 0.00128), nickel)
  return emblem
}

function stampedPlate(style: Style) {
  const plate = plateMaterial(style)
  if (!plate.map) return plate
  const img = plate.map.image as HTMLCanvasElement
  plate.bumpMap = tex(512, 256, (c) => {
    c.filter = 'grayscale(1) blur(1.1px)'
    c.drawImage(img, 0, 0, 512, 256)
  })
  plate.bumpMap.colorSpace = T.NoColorSpace
  plate.bumpScale = 0.0013
  plate.roughness = 0.322
  return plate
}
function license(g: T.Group, f: Finish, polished: T.Material) {
  const p = new T.Group()
  p.name = 'License holder'
  p.position.set(1.906, 0.596, 0)
  p.rotation.z = 0.436
  g.add(p)
  slab(p, 'License gasket', f.dark, V(-0.012, 0, 0), 0.031, 0.165, 0.328, 0.008)
  slab(p, 'License rim', polished, V(-0.002, 0, 0), 0.013, 0.164, 0.326, 0.005)
  const m = {
    plain: stampedPlate('plain'),
    rally: stampedPlate('rally'),
    black: stampedPlate('black'),
  }
  const plate = add(p, 'Rear plate', new T.PlaneGeometry(0.316, 0.158), m.plain, 0.0054)
  plate.rotation.y = PI / 2
  plate.userData.dynamic = true
  // Polished fasteners, slotted heads and rubber-backed steel washers.
  const zinc = mat(0xd2cbbd, 0.84, 0.22)
  for (const side of [-1, 1]) {
    for (const row of [-1, 1]) {
      const y = 0.063 * row,
        z = 0.104 * side
      add(
        p,
        'Plate washer',
        new T.CylinderGeometry(0.0062, 0.0062, 0.0015, 24),
        f.dark,
        0.006,
        y,
        z,
      ).rotation.z = -PI / 2
      add(
        p,
        'Plate bolt',
        new T.CylinderGeometry(0.0048, 0.0048, 0.0038, 6),
        zinc,
        0.008,
        y,
        z,
      ).rotation.z = -PI / 2
      slab(p, 'Screw slot', f.dark, V(0.0101, y, z), 0.0006, 0.001, 0.006, 0.0003).rotation.x =
        side * row * 0.49
    }
    for (const a of [-1, 1]) {
      const end = 0.155 * a
      trace(
        p,
        'Rolled plate trim',
        polished,
        0.0018,
        [
          V(0.004, 0.08 * side, 0),
          V(0.004, 0.08 * side, end * 0.96),
          V(0.004, 0.08 * side, end),
          V(0.004, 0.078 * side, end + 0.004 * a),
          V(0.004, 0.074 * side, end + 0.005 * a),
          V(0.004, 0.068 * side, end + 0.005 * a),
          V(0.004, 0, end + 0.005 * a),
        ],
        8,
        false,
        28,
      )
    }
  }
  const lens = mat(0xfff0d4, 0.17, 0.312)
  lens.emissive.setHex(0xffc874)
  lens.emissiveIntensity = 0.274
  slab(g, 'Plate lamp glass', lens, V(1.88, 0.675, 0), 0.014, 0.006, 0.215, 0.002)
  for (let i = -23; i <= 23; i++) {
    slab(g, 'Lens fluting', lens, V(1.88, 0.672, i * 0.0045), 0.011, 0.002, 0.002, 0.001)
  }
  // Hooded license lamp, stretched across the crown and folded under the lip.
  const housing = (u: number, v: number) => {
    const z = u * 2 - 1,
      h = Math.sqrt(Math.max(0.001, 1 - z * z))
    const x0 = 1.802 + 0.029 * z * z
    const x = mix(x0, 1.899 - 0.027 * z * z, v)
    const base = profile(x0, 0.17 * z)
    const tip = 0.68 + 0.029 * h
    const y = mix(base.y + 0.0013, tip, v) + 0.018 * Math.sin(PI * v) * h
    return V(x, y, 0.17 * z)
  }
  patch(g, 'License light hood', f.paint, 60, 34, housing)
  patch(g, 'License lamp lip', f.paint, 60, 6, (u, v) => {
    const a = housing(u, 1)
    return a.lerp(V(a.x - 0.004, 0.678, a.z), v)
  })
  patch(g, 'Lamp underside', f.dark, 32, 3, (u, v) =>
    V(mix(1.825, 1.895 - 0.027 * (2 * u - 1) ** 2, v), 0.677, 0.17 * (2 * u - 1)),
  )
  for (const i of [0, 1]) {
    patch(g, 'Housing corners', f.paint, 35, 3, (u, v) => {
      const pt = housing(i, u)
      return pt.lerp(profile(pt.x, pt.z), v)
    })
  }
  sweep(g, 'License lamp seal', f.dark, 0.0018, (t) => {
    const p = housing(t, 1)
    return V(p.x - 0.004, 0.677, p.z)
  })
  sweep(g, 'Beaded edge', f.paint, 0.00185, (t) => housing(t, 1))
  sweep(g, 'License lamp reveal', f.dark, 0.0014, (t) => housing(t, 0))
  for (const sign of [1, -1]) {
    const p = housing(0.5 + sign * 0.374, 0.68)
    oval(g, 'Lamp screw', polished, p, 0.005, 0.004, 0.005, 14)
  }
  return (style: Style) => {
    plate.material = m[style]
  }
}
function silencer(g: T.Group, f: Finish, polished: T.Material) {
  const metal = mat(0x494a50, 0.58, 0.5)
  const soot = mat(0x2b2724, 0.38, 0.67)
  add(
    g,
    'Muffler',
    new T.CylinderGeometry(0.088, 0.088, 0.605, 32),
    metal,
    1.756,
    0.313,
  ).rotation.x = PI / 2
  for (const s of [-1, 1]) {
    const z = s * 0.188
    add(
      g,
      'Exhaust tip',
      new T.CylinderGeometry(0.022, 0.022, 0.294, 32, 1, true),
      polished,
      1.903,
      0.208,
      z,
    ).rotation.z = -PI / 2
    add(
      g,
      'Inner exhaust',
      new T.CylinderGeometry(0.0193, 0.0193, 0.2, 32, 1, true),
      soot,
      1.949,
      0.208,
      z,
    ).rotation.z = -PI / 2
    add(g, 'Baffle', new T.CircleGeometry(0.0194, 28), f.seal, 1.973, 0.208, z).rotation.y = PI / 2
    add(
      g,
      'Rolled tip',
      new T.TorusGeometry(0.0204, 0.0023, 8, 32),
      f.chrome,
      2.05,
      0.208,
      z,
    ).rotation.y = PI / 2
    trace(g, 'Tailpipe bend', metal, 0.023, [
      V(1.806, 0.208, z),
      V(1.759, 0.211, z),
      V(1.727, 0.241, z),
      V(1.73, 0.294, z),
    ])
    add(
      g,
      'Muffler ring',
      new T.CylinderGeometry(0.09, 0.09, 0.011, 28),
      f.dark,
      1.756,
      0.313,
      0.294 * s,
    ).rotation.x = PI / 2
  }
}
function bumper(g: T.Group, f: Finish, m: T.Material) {
  const blade = (t: number, v: number) => {
    const q = Math.abs(t),
      a = 0.753 * t
    const x = 2.021 - 0.116 * q * q - 0.064 * q ** 10
    const z = a
    const y = 0.33 + 0.027 * q ** 3
    const alpha = Math.atan((0.232 * q + 0.76 * q ** 9) / 0.774)
    const h = 2 * v - 1
    const lip = 0.011 - 0.011 * h * h - 0.012 * h ** 14
    return V(x + lip * Math.cos(alpha), y + h * 0.0505, z + lip * Math.sin(alpha) * Math.sign(t))
  }
  patch(g, 'Rear blade', m, 160, 32, (u, v) => blade(2 * u - 1, v))
  for (const v of [0, 1]) {
    sweep(g, 'Blade brightwork', m, 0.0028, (t) => blade(2 * t - 1, v), 98)
  }
  const reflector = mat(0xe6e5d6, 0.42, 0.27)
  reflector.map = tex(384, 192, (c) => {
    const sheen = c.createLinearGradient(0, 0, 0, 192)
    sheen.addColorStop(0, '#78766f')
    sheen.addColorStop(0.36, '#f6f3de')
    sheen.addColorStop(0.52, '#e0d4bf')
    sheen.addColorStop(0.6, '#85888e')
    sheen.addColorStop(1, '#fdfbea')
    c.fillStyle = sheen
    c.fillRect(0, 0, 384, 192)
    for (let i = 0; i < 192; i += 7) {
      c.fillStyle = 'rgba(255,255,255,.52)'
      c.fillRect(0, i, 384, 2)
      c.fillStyle = 'rgba(34,28,25,.21)'
      c.fillRect(0, i + 4, 384, 2)
    }
  })
  for (const s of [-1, 1]) {
    const guard = V(2.002, 0.363, s * 0.449)
    const end = blade(s, 0.55)
    trace(
      g,
      'Towel rail',
      m,
      0.015,
      [
        V(2.012, 0.356, 0.18 * s),
        V(2.015, 0.434, 0.199 * s),
        V(2.012, 0.476, 0.235 * s),
        V(2.002, 0.485, 0.334 * s),
        V(1.979, 0.497, 0.457 * s),
        V(1.933, 0.503, 0.579 * s),
        V(1.876, 0.513, 0.671 * s),
        V(1.837, 0.492, 0.702 * s),
        V(1.816, 0.435, 0.721 * s),
        V(end.x - 0.012, 0.37, end.z * 0.985),
      ],
      16,
      false,
      48,
    )
    slab(
      g,
      'Rail attachment',
      m,
      V(1.833, 0.369, 0.743 * s),
      0.04,
      0.054,
      0.028,
      0.011,
    ).rotation.y = -s * 0.56
    sweep(g, 'Blade end brightwork', m, 0.003, (v) => blade(s, v), 19)
    const smoothTusk = (u: number, v: number) => {
      const phi = u * 2 * PI,
        h = 2 * v - 1
      const rounded = Math.sqrt(1 - 0.993 * h ** 12)
      const p = V(
        0.045 * Math.cos(phi) * rounded - 0.017 * h * h - 0.007 * h,
        0.147 * h,
        0.037 * Math.sin(phi) * rounded,
      )
      return p.applyAxisAngle(V(0, 1, 0), -0.204 * s).add(guard)
    }
    patch(g, 'Overrider', m, 28, 48, smoothTusk)
    for (const v of [0, 1]) {
      oval(g, 'Guard crown', m, smoothTusk(0.5, v), 0.004, 0.001, 0.004, 12)
    }
    for (const r of [0.49, 0.857]) {
      const p = blade(s * r, 0.414)
      const washer = add(
        g,
        'Bumper washer',
        new T.TorusGeometry(0.0087, 0.00096, 8, 22),
        f.dark,
        p.x,
        p.y,
        p.z,
      )
      washer.rotation.y = PI / 2 - s * r * 0.36
      oval(g, 'Guard bolt', m, p, 0.0048, 0.009, 0.009, 16)
    }
    slab(
      g,
      'Rear bumper strut',
      f.dark,
      V(1.914, 0.32, s * 0.423),
      0.174,
      0.036,
      0.041,
    ).rotation.y = -s * 0.16
    slab(g, 'Reverse bracket', f.dark, V(1.951, 0.411, s * 0.346), 0.036, 0.081, 0.111)
    slab(g, 'Reverse lamp bezel', m, V(1.974, 0.426, s * 0.346), 0.047, 0.071, 0.119, 0.014)
    slab(g, 'Reverse lamp seal', f.seal, V(1.993, 0.426, s * 0.346), 0.017, 0.059, 0.108, 0.006)
    slab(g, 'Reverse lamp glass', reflector, V(2.002, 0.426, s * 0.346), 0.014, 0.054, 0.103, 0.006)
    for (let i = -8; i <= 8; i++) {
      slab(
        g,
        'Glass prism',
        reflector,
        V(2.009, 0.426, s * 0.346 + i * 0.0055),
        0.002,
        0.044,
        0.0027,
        0.0009,
      )
    }
  }
}
export function createTail(body: T.Group, car: T.Group, f: Finish) {
  const polished = mat(0xf1eee6, 0.955, 0.126)
  polished.name = 'Beetle • rear bumper and trim'
  const pivot = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(HINGE, 0.996, 0)
  const g = new T.Group()
  g.name = 'Engine cover'
  g.position.copy(pivot.position).negate()
  pivot.add(g)
  car.add(pivot)
  bodyPanels(body, f)
  engineDoor(g, f, polished)
  const script = badge(g)
  const setPlate = license(g, f, polished)
  bumper(body, f, polished)
  silencer(body, f, polished)
  function setStyle(style: Style) {
    script.visible = style !== 'rally'
    setPlate(style)
    polished.color.setHex(style === 'black' ? 0x41454a : 0xf1eee6)
    polished.metalness = style === 'black' ? 0.735 : 0.955
    polished.roughness = style === 'black' ? 0.211 : 0.126
  }
  const openHood = (t: number) => {
    pivot.rotation.z = 1.37 * clamp(t)
  }
  setStyle('plain')
  return { openHood, setStyle }
}
