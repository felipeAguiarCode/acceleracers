import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  type Finish,
  type XYZ,
  V,
  add,
  mat,
  patch,
  mix,
  trace,
  sweep,
  PI,
  tex,
  spline,
} from './geometry'

function block(g: T.Group, name: string, m: T.Material, p: XYZ, size: XYZ, r = 0.006) {
  const geo = r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size)
  return add(g, name, geo, m, ...p)
}

function group(parent: T.Group, name: string, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.name = name
  g.position.set(x, y, z)
  return g
}

function finish(name: string, color: number, metal = 0.05, rough = 0.52) {
  const m = mat(color, metal, rough)
  m.name = name
  return m
}

// The shell cross sections move forward at the chin and cut in under the nape.
// Height, front point, rear point and half width are all in metres.
function helmet(race: T.Group, f: Finish, red: T.Material, white: T.Material) {
  const g = group(race, 'Helmet', 1.467, 0.479, 0.152)
  g.rotation.set(0, 0.561, 0.196, 'YXZ')
  g.scale.setScalar(1.105)
  block(race, 'Helmet pad', f.dark, [1.471, 0.456, 0.154], [0.259, 0.056, 0.253], 0.027)
  const navy = finish('Helmet • midnight blue', 0x101d55, 0.126, 0.27)
  const lens = finish('Helmet • smoked visor', 0x122139, 0.53, 0.107)
  const stations = [
    [0, 0.145, -0.076, 0.105],
    [0.017, 0.156, -0.095, 0.115],
    [0.049, 0.159, -0.123, 0.129],
    [0.092, 0.144, -0.142, 0.135],
    [0.135, 0.136, -0.148, 0.14],
    [0.18, 0.13, -0.143, 0.137],
    [0.211, 0.118, -0.131, 0.128],
    [0.244, 0.092, -0.11, 0.107],
    [0.269, 0.064, -0.08, 0.077],
    [0.282, 0.037, -0.052, 0.049],
    [0.288, 0.012, -0.026, 0.021],
    [0.289, -0.004, -0.008, 0.002],
  ]
  const surface = (a: number, h: number, d = 0) => {
    const x1 = spline(stations, h, 1),
      x2 = spline(stations, h, 2)
    return V(
      (x1 + x2) / 2 + ((x1 - x2) / 2 + d) * Math.cos(a),
      h,
      (spline(stations, h, 3) + d) * Math.sin(a),
    )
  }
  patch(
    g,
    'Full face shell',
    white,
    64,
    44,
    (u, v) => surface(u * PI * 2, 0.289 * (1 - (1 - v) ** 1.55)),
    true,
  )
  sweep(g, 'Neck roll', f.dark, 0.008, (u) => surface(u * PI * 2, 0.006))
  // The pair of diagonal bands curve up from the chin and meet behind the visor.
  for (const [m, low, high] of [
    [red, 0, 0.023],
    [navy, 0.029, 0.061],
    [red, 0.067, 0.072],
  ] as const) {
    patch(
      g,
      'Helmet stripe',
      m,
      80,
      9,
      (u, v) => {
        const a = PI * 2 * u
        return surface(a, 0.094 - 0.078 * Math.cos(a) + mix(low, high, v), 0.0012)
      },
      true,
    )
  }
  // Invert the cross section at each point on the crown. This keeps the
  // painted stripe widths even as the shell rolls toward the visor.
  const crown = (x: number, z: number) => {
    let lo = 0.205,
      hi = 0.289
    for (let i = 0; i < 15; i++) {
      const mid = (lo + hi) * 0.5
      const a = spline(stations, mid, 1),
        b = spline(stations, mid, 2)
      if (((2 * x - a - b) / (a - b)) ** 2 + (z / spline(stations, mid, 3)) ** 2 > 1) hi = mid
      else lo = mid
    }
    return V(x, lo + 0.00084, z)
  }
  for (const [m, a, b] of [
    [navy, -0.029, -0.001],
    [red, 0.004, 0.025],
    [navy, 0.03, 0.034],
  ] as const) {
    patch(
      g,
      'Crown stripe',
      m,
      48,
      12,
      (u, v) => {
        const x = mix(-0.103, 0.091, u)
        return crown(x, mix(a, b, v) + x * 0.28)
      },
      true,
    )
  }
  const shield = (u: number, v: number, d: number, pad: number) => {
    const a = (2 * u - 1) * (1.55 + pad * 5 - 0.12 * (2 * v - 1) ** 4)
    const t = Math.cos(a)
    return surface(
      a,
      mix(0.119 - 0.023 * t - pad, 0.164 + 0.022 * t + pad, v),
      d + 0.002 * Math.sin(v * PI),
    )
  }
  patch(g, 'Visor seal', f.seal, 48, 14, (u, v) => shield(u, v, 0.003, 0.005), true)
  patch(g, 'Visor', lens, 48, 14, (u, v) => shield(u, v, 0.006, 0), true)
  for (const s of [1, -1]) {
    const a = 1.467 * s
    for (const [m, r, d] of [
      [f.dark, 0.019, 0.009],
      [f.chrome, 0.012, 0.013],
      [navy, 0.006, 0.015],
    ] as const) {
      const p = surface(a, 0.144, d)
      add(
        g,
        'Visor pivot',
        new T.CylinderGeometry(r, r, 0.004, 24).rotateX(PI / 2),
        m,
        ...p.toArray(),
      )
    }
    // Segmented chin vents
    for (let i = 0; i < 3; i++) {
      patch(g, 'Chin vent', f.seal, 4, 2, (u, v) =>
        surface(s * (0.071 + i * 0.108 + 0.072 * u), 0.055 + 0.021 * v, 0.0024),
      )
    }
    patch(g, 'Air intake', navy, 7, 3, (u, v) =>
      surface(s * (0.33 + 0.27 * u), 0.205 + 0.014 * v, 0.0015),
    )
  }
  const label = finish('Helmet • Mitsubishi Racing', 0xffffff)
  label.map = tex(512, 120, (c) => {
    c.fillStyle = '#101e47'
    c.fillRect(0, 0, 512, 120)
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = '900 74px Arial'
    c.fillText('MITSUBISHI', 256, 87)
  })
  patch(g, 'Brow decal', label, 24, 8, (u, v) => surface(0.56 - 1.12 * u, 0.195 + 0.026 * v, 0.0017))
}

function extinguisher(race: T.Group, f: Finish, red: T.Material) {
  const g = group(race, 'Extinguisher', 1.467, 0.502, 0.426)
  g.rotation.set(0, PI, -PI / 2, 'YXZ')
  const brass = finish('Valve • brass', 0xcb9350, 0.61, 0.29)
  const cylinder = (m: T.Material, r: number, h: number, y: number) =>
    add(g, 'Cylinder', new T.CylinderGeometry(r, r, h, 36), m, 0, y, 0)
  const profile = [
    [-0.19, 0.001],
    [-0.19, 0.051],
    [-0.18, 0.061],
    [-0.16, 0.063],
    [0.084, 0.063],
    [0.104, 0.06],
    [0.121, 0.049],
    [0.131, 0.027],
    [0.138, 0.021],
  ]
  add(
    g,
    'Bottle',
    new T.LatheGeometry(
      profile.map(([y, r]) => new T.Vector2(r, y)),
      40,
    ),
    red,
  ).geometry.computeVertexNormals()
  cylinder(f.dark, 0.065, 0.024, -0.182)
  cylinder(brass, 0.021, 0.043, 0.154)
  for (const y of [-0.138, 0.082]) {
    cylinder(f.dark, 0.065, 0.017, y)
    block(g, 'Retaining clip', f.chrome, [-0.065, y, 0], [0.009, 0.025, 0.029])
    block(g, 'Cradle', f.dark, [0.059, y, 0], [0.029, 0.041, 0.127])
  }
  const label = finish('Fire bottle label', 0xffffff)
  label.map = tex(512, 472, (c) => {
    c.fillStyle = '#f8f2d7'
    c.fillRect(0, 0, 512, 472)
    c.fillStyle = '#cc1719'
    c.fillRect(0, 16, 512, 84)
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = '900 66px Arial'
    c.fillText('FIRE • 1 KG', 256, 80)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#161820'
      c.fillRect(46 + i * 150, 134, 120, 101)
      c.fillStyle = 'white'
      c.fillText('ABC'[i], 106 + i * 150, 210)
    }
    c.fillStyle = '#161820'
    for (let i = 0; i < 7; i++) c.fillRect(46, 260 + i * 23, 405 - (i % 3) * 34, 11)
  })
  patch(g, 'Safety label', label, 24, 3, (u, v) =>
    V(-0.0638 * Math.cos((u - 0.5) * 2.36), -0.094 + 0.14 * v, 0.0638 * Math.sin((u - 0.5) * 2.36)),
  )
  for (const s of [-1, 1])
    block(g, 'Squeeze lever', f.dark, [0.014 * s, 0.168, 0.043], [0.009, 0.027, 0.102]).rotation.y =
      0.18 * s
  cylinder(brass, 0.01, 0.033, 0.183)
  add(
    g,
    'Gauge',
    new T.CylinderGeometry(0.016, 0.016, 0.02, 22).rotateZ(PI / 2),
    brass,
    -0.023,
    0.15,
    0,
  )
  add(
    g,
    'Pressure',
    new T.CylinderGeometry(0.012, 0.012, 0.002, 22).rotateZ(PI / 2),
    f.dark,
    -0.034,
    0.15,
    0,
  )
  trace(g, 'Nozzle', f.dark, 0.008, [
    V(0, 0.158, -0.014),
    V(0, 0.137, -0.067),
    V(0, 0.077, -0.082),
    V(0, -0.095, -0.08),
  ])
}

function toolCase(bay: T.Group, f: Finish, red: T.Material) {
  const g = group(bay, 'Mitsubishi tool case', 1.466, 0.425, -0.279)
  const ink = finish('Mitsubishi • service kit', 0xffffff)
  ink.map = tex(768, 296, (c) => {
    c.fillStyle = '#161721'
    c.fillRect(0, 0, 768, 296)
    c.fillStyle = '#eb242a'
    for (let i = 0; i < 3; i++) {
      c.save()
      c.translate(112, 140)
      c.rotate((i * PI * 2) / 3)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(-28, -49)
      c.lineTo(0, -98)
      c.lineTo(28, -49)
      c.fill()
      c.restore()
    }
    c.fillStyle = '#fafafa'
    c.font = '900 81px Arial'
    c.fillText('MITSUBISHI', 225, 144)
    c.fillStyle = '#dee0e4'
    c.font = 'bold 44px Arial'
    c.fillText('M O T O R S', 232, 207)
  })
  block(g, 'Case', red, [0, 0.078, 0], [0.366, 0.154, 0.421], 0.027)
  block(g, 'Seal', f.seal, [0, 0.107, 0], [0.369, 0.007, 0.424], 0.003)
  block(g, 'Lid', red, [0, 0.125, 0], [0.37, 0.049, 0.426], 0.019)
  patch(g, 'Service plate', ink, 1, 1, (u, v) => V(0.103 * (0.5 - v), 0.156, 0.266 * (0.5 - u)))
  for (const s of [-1, 1]) {
    for (const offset of [0.104, 0.129])
      block(g, 'Pressed rib', red, [s * offset, 0.155, 0], [0.013, 0.009, 0.345])
    block(g, 'Latch', f.dark, [0.184, 0.098, s * 0.141], [0.013, 0.073, 0.045])
    block(g, 'Buckle', f.chrome, [0.193, 0.109, s * 0.141], [0.008, 0.037, 0.032])
    block(g, 'Handle mount', f.dark, [0.193, 0.076, s * 0.073], [0.03, 0.024, 0.022])
  }
  block(g, 'Handle', f.seal, [0.207, 0.076, 0], [0.022, 0.025, 0.166])
}
function zipBag(road: T.Group, f: Finish, red: T.Material) {
  const g = group(road, 'Overnight bag', 1.486, 0.425, 0.246)
  g.rotation.y = 0.071
  const fabric = finish('Bag • black canvas', 0x232634, 0.014, 0.812)
  block(g, 'Canvas holdall', fabric, [0, 0.121, 0], [0.34, 0.249, 0.478], 0.061)
  block(g, 'Shoulder pocket', fabric, [0.164, 0.101, 0], [0.063, 0.153, 0.327], 0.029)
  block(g, 'Zip', f.seal, [0.19, 0.153, 0], [0.01, 0.009, 0.282])
  block(g, 'Pull tab', f.chrome, [0.197, 0.139, 0.102], [0.004, 0.038, 0.012])
  block(g, 'Zip', f.seal, [0, 0.244, 0], [0.016, 0.005, 0.376])
  block(g, 'Pull tab', f.chrome, [0, 0.251, -0.142], [0.012, 0.004, 0.042])
  for (const s of [-1, 1]) {
    const x = s * 0.154
    for (const z of [-0.103, 0.103]) {
      const h = z * (x > 0 ? 0.99 : 1)
      trace(
        g,
        'Webbing',
        f.seal,
        0.009,
        [
          V(x * 1.096, 0.021, h),
          V(x * 1.112, 0.162, h),
          V(x, 0.224, h),
          V(x * 0.679, 0.252, h),
          V(x * 0.26, 0.272, h * 0.84),
          V(x * 0.104, 0.312, h * 0.469),
        ],
        7,
        false,
        24,
      )
      if (s > 0) block(g, 'Webbing buckle', f.chrome, [0.173, 0.194, z], [0.008, 0.027, 0.027])
    }
    trace(
      g,
      'Red piping',
      red,
      0.003,
      [
        V(0.117, 0.007, s * 0.215),
        V(0.16, 0.041, s * 0.208),
        V(0.16, 0.192, s * 0.208),
        V(0.114, 0.238, s * 0.205),
        V(-0.114, 0.238, s * 0.205),
        V(-0.16, 0.192, s * 0.208),
        V(-0.16, 0.041, s * 0.208),
        V(-0.117, 0.007, s * 0.215),
      ],
      6,
      true,
    )
  }
  block(g, 'Handle', fabric, [0, 0.316, 0], [0.065, 0.035, 0.133], 0.013)
}

export function createLuggage(
  body: T.Group,
  hatch: T.Group,
  f: Finish,
): { setCargo(race: boolean): void } {
  const bay = group(body, 'Luggage compartment')
  const carpet = finish('Anthracite cargo carpet', 0x363644, 0.019, 0.916)
  carpet.map = tex(256, 256, (c) => {
    const im = c.createImageData(256, 256)
    let seed = 384
    for (let j = 0; j < im.data.length; j += 4) {
      seed = (seed * 16807) % 2147483647
      im.data[j] = im.data[j + 1] = im.data[j + 2] = 182 + (seed % 74)
      im.data[j + 3] = 255
    }
    c.putImageData(im, 0, 0)
  })
  const trim = finish('Cargo trim', 0x21232c, 0.062, 0.622)
  const red = finish('Equipment • racing red', 0xe31d18, 0.119, 0.31)
  const white = finish('Helmet • ivory white', 0xfdfcf4, 0.159, 0.22)
  // Upper perimeter follows the base of the rear glass. The sill dips to fit
  // below the inner skin of the opening tail panel at the back of the car.
  block(bay, 'Cargo floor', carpet, [1.531, 0.403, 0], [0.759, 0.045, 1.191], 0.016)
  block(bay, 'Seat partition', carpet, [1.172, 0.601, 0], [0.045, 0.448, 1.175], 0.017)
  for (const side of [-1, 1]) {
    block(bay, 'Seat lock', trim, [1.195, 0.782, 0.45 * side], [0.022, 0.056, 0.106])
    block(bay, 'Latch tab', f.chrome, [1.209, 0.79, 0.45 * side], [0.009, 0.013, 0.069])
    block(bay, 'Backrest seam', trim, [1.195, 0.655, 0.307 * side], [0.006, 0.342, 0.005], 0)
  }
  block(bay, 'Rear fascia liner', carpet, [1.9, 0.614, 0], [0.077, 0.435, 1.284], 0.014)
  block(bay, 'Threshold', trim, [1.904, 0.828, 0], [0.091, 0.028, 1.271], 0.009)
  for (const s of [-1, 1]) {
    block(bay, 'Wheel housing cover', carpet, [1.522, 0.542, 0.593 * s], [0.77, 0.309, 0.126], 0.041)
    block(bay, 'Quarter trim', trim, [1.522, 0.747, 0.625 * s], [0.77, 0.218, 0.127], 0.026)
    const cap = (u: number, v: number) =>
      V(1.14 + 0.796 * u, 0.823 + 0.029 * Math.sin(u * PI) + 0.018 * v, s * (0.56 + 0.124 * v))
    patch(bay, 'Shoulder trim', trim, 32, 3, cap, s > 0)
    sweep(bay, 'Cargo seal', f.seal, 0.009, (t) => cap(t, 0.595))
    for (let i = 0; i < 16; i++)
      block(
        bay,
        'Sill rib',
        f.dark,
        [1.904, 0.843, s * (0.101 + i * 0.0315)],
        [0.067, 0.004, 0.008],
        0,
      )
    for (let i = 0; i < 7; i++)
      block(bay, 'Vent', f.dark, [1.733, 0.708 + 0.017 * i, s * 0.56], [0.116, 0.008, 0.006], 0)
    for (const x of [1.248, 1.794]) {
      block(bay, 'Hold-down', f.dark, [x, 0.431, s * 0.482], [0.058, 0.017, 0.041])
      trace(
        bay,
        'Tie-down ring',
        f.chrome,
        0.0035,
        [
          V(x - 0.02, 0.437, s * 0.482),
          V(x - 0.014, 0.458, s * 0.482),
          V(x + 0.014, 0.458, s * 0.482),
          V(x + 0.02, 0.437, s * 0.482),
        ],
        6,
        false,
        12,
      )
    }
  }
  block(bay, 'Receiver', f.seal, [1.892, 0.841, 0], [0.066, 0.014, 0.109])
  block(hatch, 'Lock', trim, [1.89, 0.879, 0], [0.053, 0.033, 0.098])
  trace(hatch, 'Striker', f.chrome, 0.005, [
    V(1.89, 0.872, -0.026),
    V(1.89, 0.839, -0.021),
    V(1.89, 0.839, 0.021),
    V(1.89, 0.872, 0.026),
  ])
  toolCase(bay, f, red)
  const road = group(bay, 'Cargo_Road')
  const race = group(bay, 'Cargo_Race')
  zipBag(road, f, red)
  helmet(race, f, red, white)
  extinguisher(race, f, red)
  function setCargo(racing: boolean) {
    race.visible = racing
    road.visible = !racing
  }
  setCargo(false)
  return { setCargo }
}
