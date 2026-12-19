import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, mix, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

export function monogram(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  tint = '#ebd28b',
) {
  c.save()
  c.translate(x, y)
  c.transform(width / 104, 0, (-0.24 * width) / 104, width / 104, 0, 0)
  c.translate(-52, -16)
  c.fillStyle = tint
  c.fill(
    new Path2D(
      'M0 0H29Q36 0 36 7V12Q36 18 29 19L36 32H24L17 20H11V32H0ZM11 7V14H22Q25 14 25 10Q25 7 22 7Z M38 0H49V22Q49 25 52 25H58Q61 25 61 22V0H72V24Q72 32 64 32H46Q38 32 38 24Z M74 0H104V7H85V13H102V20H85V32H74Z',
    ),
    'evenodd',
  )
  c.restore()
}

// Tools shared between the two compartments. Distances in metres.
export function mechanical(body: T.Group) {
  function finish(name: string, color: number, metal: number, rough: number) {
    const m = mat(color, metal, rough)
    m.name = name
    return m
  }
  const iron = finish('CTR • gunmetal', 0x535358, 0.58, 0.41)
  const zinc = finish('CTR • plated fasteners', 0xbdaf8c, 0.64, 0.34)
  const alloy = finish('CTR • cast aluminium', 0xa9abac, 0.6, 0.36)
  const yellow = finish('CTR • air filter housing', 0xffbf00, 0.19, 0.24)
  const rubber = finish('CTR • rubber lines', 0x1e2024, 0.06, 0.59)
  function logo(name: string, tint: string) {
    const m = finish(name, 0xffffff, 0.45, 0.32)
    m.map = tex(512, 192, (c) => monogram(c, 256, 96, 462, tint))
    m.alphaTest = 0.4
    return m
  }
  type Surface = T.Material
  const box = (m: Surface, p: XYZ, d: XYZ, r = 0) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  function cyl(
    m: Surface,
    p: XYZ,
    r: number,
    h: number,
    axis: 'X' | 'Y' | 'Z' = 'Y',
    n = 18,
    top = r,
  ) {
    const obj = add(body, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') obj.rotation.z = -PI / 2
    if (axis === 'Z') obj.rotation.x = PI / 2
    return obj
  }
  function tube(m: Surface, r: number, ...pts: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      r > 0.02 ? 12 : 7,
      false,
      pts.length * 3,
    )
  }
  function stud(x: number, y: number, z: number, r = 0.007) {
    cyl(iron, [x, y, z], r * 1.36, 0.004)
    cyl(zinc, [x, y + 0.005, z], r, 0.008, 'Y', 6)
  }
  function ring(m: Surface, p: XYZ, r: number, t: number, axis = 'Y') {
    const part = add(body, m.name, new T.TorusGeometry(r, t, 6, 24), m, ...p)
    if (axis === 'Y') part.rotation.x = PI * 0.5
    if (axis === 'X') part.rotation.y = PI * 0.5
    return part
  }

  return { box, cyl, tube, ring, stud, finish, iron, zinc, alloy, yellow, rubber, logo }
}

// Each bank of the rear-mounted boxer feeds a turbo and its own side-mounted cooler.
export function createEngine(body: T.Group, { dark, seal, chrome, paint }: Finish) {
  const { box, cyl, tube, ring, stud, finish, iron, zinc, alloy, yellow, rubber } = mechanical(body)
  const inlet = finish('CTR • stove-enamelled runners', 0x17191b, 0.35, 0.214)
  const brass = finish('CTR • fuel fittings', 0xc4984f, 0.58, 0.334)
  const teal = finish('CTR • injector plugs', 0x42c8a8, 0.25, 0.402)
  const magnesium = finish('CTR • fan blades', 0xc2c0a9, 0.62, 0.41)
  const turbine = finish('KKK • turbine casting', 0x684536, 0.62, 0.408)
  const filter = finish('CTR • paper filter', 0xba5718, 0.1, 0.68)
  const sides = [-1, 1]
  // The tub sits behind the rear axle and wraps under the rear slam panel.
  box(seal, [1.547, 0.241, 0], [0.837, 0.043, 1.071], 0.018)
  box(dark, [1.158, 0.606, 0], [0.046, 0.686, 1.073])
  box(seal, [1.949, 0.357, 0], [0.032, 0.29, 1.061])
  patch(body, 'CTR • bulkhead lip', dark, 28, 1, (u, v) => {
    const w = 2 * u - 1
    return V(1.191 - 0.012 * v, 1.007 + 0.021 * (1 - w * w) - 0.095 * v, 0.515 * w)
  })
  // The forward face of the rear panel sits beneath the licence-plate recess.
  box(dark, [1.939, 0.482, 0], [0.059, 0.035, 0.969], 0.01)
  for (const s of sides) {
    patch(
      body,
      'Wheel housing • rear',
      dark,
      1,
      3,
      (u, v) => V(mix(1.149, 1.953, u), mix(0.246, 0.94 - 0.351 * u, v), s * 0.526),
      s < 0,
    )
    box(rubber, [1.514, 0.351, 0.511 * s], [0.721, 0.219, 0.052], 0.012)
    box(paint, [1.448, 0.54, s * 0.493], [0.548, 0.48, 0.031], 0.015)
  }
  box(iron, [1.41, 0.381, 0], [0.428, 0.233, 0.291], 0.045)
  box(yellow, [1.384, 0.534, 0], [0.336, 0.176, 0.59], 0.053)
  box(inlet, [1.329, 0.684, 0], [0.186, 0.107, 0.408], 0.043)
  cyl(inlet, [1.397, 0.713, 0], 0.046, 0.391, 'Z', 28)
  for (const s of sides) {
    const z = (q: number) => s * q
    // Air-cooled cylinders and the stagger between opposite banks.
    box(iron, [1.424, 0.42, z(0.318)], [0.412, 0.18, 0.08], 0.018)
    box(dark, [1.424, 0.421, z(0.36)], [0.395, 0.144, 0.044], 0.015)
    for (let i = 0; i < 3; i++) {
      const x = 1.276 + i * 0.122 + s * 0.013
      cyl(iron, [x, 0.386, z(0.205)], 0.061, 0.192, 'Z')
      for (let n = 0; n < 7; n++) box(alloy, [x, 0.382, z(0.14 + 0.019 * n)], [0.119, 0.143, 0.008])
      box(yellow, [x, 0.519, z(0.257)], [0.127, 0.034, 0.139], 0.014)
      // Individual painted intake runners, fuel rail, wiring loom, and exhaust primaries.
      const r = x + (i - 1) * 0.006
      tube(
        inlet,
        0.031,
        [r, 0.49, z(0.261)],
        [r, 0.548, z(0.261)],
        [r - 0.01, 0.673, z(0.256)],
        [r - 0.019, 0.713, z(0.226)],
        [1.374 + 0.053 * (i - 1), 0.706, z(0.177)],
        [1.373, 0.694, z(0.091)],
      )
      cyl(iron, [r, 0.548, z(0.261)], 0.033, 0.01)
      for (const k of sides) stud(r + 0.036 * k, 0.539, z(0.276), 0.005)
      tube(
        turbine,
        0.021,
        [x, 0.341, z(0.265)],
        [x, 0.298, z(0.265)],
        [1.47, 0.287, z(0.25 - 0.02 * i)],
        [1.665, 0.291, z(0.235)],
        [1.731, 0.369, z(0.24)],
      )
      cyl(iron, [r, 0.564, z(0.308)], 0.016, 0.047)
      cyl(brass, [r, 0.603, z(0.308)], 0.013, 0.048)
      cyl(teal, [r, 0.617, z(0.308)], 0.016, 0.013)
      box(teal, [r + 0.008, 0.631, z(0.311)], [0.017, 0.023, 0.022], 0.003)
      tube(
        rubber,
        0.004,
        [r + 0.008, 0.64, z(0.312)],
        [r + 0.016, 0.65, z(0.333)],
        [r + 0.025, 0.62, z(0.366)],
        [1.558, 0.553, z(0.356)],
        [1.645, 0.421, z(0.33)],
      )
    }
    cyl(brass, [1.402, 0.648, z(0.324)], 0.011, 0.391, 'X', 8)
    cyl(zinc, [1.45, 0.655, z(0.329)], 0.007, 0.304, 'X')
    box(iron, [1.576, 0.633, z(0.323)], [0.021, 0.074, 0.024], 0.005)
    stud(1.577, 0.672, z(0.323))
    cyl(zinc, [1.455, 0.682, z(0.347)], 0.024, 0.045)
    cyl(alloy, [1.455, 0.709, z(0.347)], 0.017, 0.013)
    tube(
      rubber,
      0.007,
      [1.455, 0.713, z(0.347)],
      [1.43, 0.73, z(0.342)],
      [1.391, 0.729, z(0.295)],
      [1.353, 0.677, z(0.26)],
    )

    // Twin turbocharger housings beneath the charge tubes.
    cyl(turbine, [1.723, 0.389, z(0.245)], 0.083, 0.058, 'Z', 32)
    ring(turbine, [1.723, 0.389, z(0.22)], 0.055, 0.027, 'Z')
    cyl(iron, [1.723, 0.389, z(0.292)], 0.036, 0.093, 'Z')
    cyl(alloy, [1.723, 0.389, z(0.329)], 0.074, 0.043, 'Z', 32)
    ring(alloy, [1.723, 0.389, z(0.355)], 0.058, 0.027, 'Z')
    cyl(iron, [1.723, 0.389, z(0.377)], 0.044, 0.054, 'Z', 28)
    tube(
      turbine,
      0.032,
      [1.723, 0.389, z(0.21)],
      [1.757, 0.388, z(0.149)],
      [1.843, 0.356, z(0.133)],
      [1.902, 0.297, z(0.205)],
    )
    tube(
      iron,
      0.023,
      [1.693, 0.425, z(0.277)],
      [1.664, 0.494, z(0.259)],
      [1.568, 0.511, z(0.295)],
      [1.526, 0.475, z(0.317)],
    )
    tube(
      inlet,
      0.031,
      [1.714, 0.445, z(0.341)],
      [1.782, 0.461, z(0.371)],
      [1.803, 0.514, z(0.425)],
      [1.726, 0.601, z(0.458)],
      [1.622, 0.62, z(0.458)],
    )
    for (const x of [1.669, 1.698]) cyl(alloy, [x, 0.617, z(0.458)], 0.035, 0.01, 'X')
    tube(
      rubber,
      0.04,
      [1.723, 0.389, z(0.389)],
      [1.698, 0.394, z(0.443)],
      [1.57, 0.458, z(0.438)],
      [1.298, 0.466, z(0.436)],
      [1.223, 0.582, z(0.39)],
      [1.259, 0.773, z(0.373)],
      [1.282, 0.838, z(0.339)],
      [1.282, 0.839, z(0.271)],
    )
    for (const q of [0.283, 0.307]) cyl(iron, [1.282, 0.838, z(q)], 0.047, 0.017, 'Z')

    // Vertical intercooler core and end tanks. The tilt exposes the inboard fins.
    const core = new T.Group()
    core.name = 'CTR • side intercooler'
    const start = body.children.length
    box(rubber, [0, 0, 0], [0.356, 0.226, 0.038], 0.008)
    box(iron, [0, 0, -s * 0.021], [0.294, 0.202, 0.012])
    for (let j = 0; j < 23; j++) {
      box(alloy, [-0.139 + j * 0.0126, 0, -s * 0.029], [0.008, 0.197, 0.009])
    }
    for (let j = 0; j < 24; j++)
      box(iron, [0, -0.093 + j * 0.0081, -s * 0.032], [0.283, 0.002, 0.003])
    for (const k of sides) {
      box(inlet, [k * 0.171, 0, 0], [0.048, 0.234, 0.073], 0.008)
      box(rubber, [0, k * 0.104, -s * 0.017], [0.321, 0.016, 0.031], 0.002)
      for (const h of sides) cyl(zinc, [k * 0.173, 0.074 * h, -s * 0.04], 0.007, 0.01, 'Z', 6)
    }
    core.add(...body.children.slice(start))
    core.position.set(1.442, 0.621, z(0.464))
    core.rotation.x = s * 0.199
    body.add(core)
    tube(
      inlet,
      0.035,
      [1.266, 0.686, z(0.45)],
      [1.245, 0.706, z(0.397)],
      [1.249, 0.732, z(0.302)],
      [1.248, 0.737, z(0.207)],
      [1.279, 0.728, z(0.15)],
      [1.339, 0.71, z(0.107)],
    )
    for (const q of [0.251, 0.28, 0.371])
      cyl(alloy, [1.249, q > 0.34 ? 0.717 : 0.732, z(q)], 0.038, 0.011, 'Z')
    tube(
      iron,
      0.007,
      [1.58, 0.637, z(0.322)],
      [1.522, 0.7, z(0.326)],
      [1.415, 0.734, z(0.281)],
      [1.242, 0.811, z(0.279)],
    )
    tube(
      rubber,
      0.01,
      [1.157, 0.895, z(0.364)],
      [1.225, 0.889, z(0.398)],
      [1.271, 0.81, z(0.436)],
      [1.362, 0.789, z(0.426)],
      [1.415, 0.648, z(0.339)],
    )
  }

  for (const q of [-0.039, -0.069]) cyl(zinc, [1.397, 0.713, q], 0.048, 0.013, 'Z')
  // Elliptical filter canister, yellow flared bellmouth and recessed accordion filter.
  const can = cyl(yellow, [1.282, 0.844, 0], 0.077, 0.549, 'Z', 56)
  can.scale.set(1.203, 1, 0.923)
  for (const s of sides) {
    const end = cyl(yellow, [1.282, 0.844, 0.272 * s], 0.079, 0.009, 'Z', 56)
    end.scale.set(1.203, 1, 0.923)
    cyl(inlet, [1.282, 0.844, 0.294 * s], 0.05, 0.027, 'Z')
  }
  const badge = finish('CTR • stencil', 0xffffff, 0.103, 0.3)
  badge.map = tex(800, 240, (c) => {
    c.scale(4, 4)
    c.fillStyle = '#131015'
    c.fill(
      new Path2D(
        'M72 4H37Q27 4 22 11L2 44Q-3 55 10 55H43L51 43H39Q33 43 36 39L48 20Q51 16 57 16H65Z M76 4H146L140 14Q124 15 113 31L97 55H63L87 18Q88 16 84 16H69Z M150 4H200L194 14Q175 16 164 33L149 55H114Z',
      ),
    )
  })
  badge.alphaTest = 0.4
  patch(body, 'CTR', badge, 2, 22, (u, v) => {
    const a = mix(0.08, 1.11, v)
    return V(1.282 + 0.0934 * Math.cos(a), 0.844 + 0.0718 * Math.sin(a), mix(0.113, -0.113, u))
  })
  function mouth(a: number, t: number) {
    const b = a * 2 * PI
    const cap = 0.021 + 0.006 * t * t
    return V(
      1.316 + 0.127 * t,
      0.803 + 0.007 * t + cap * Math.sin(b),
      (0.19 + 0.01 * t) * Math.sign(Math.cos(b)) + cap * Math.cos(b),
    )
  }
  patch(body, 'Ram air inlet', yellow, 80, 15, (u, v) => mouth(u + 0.00625, v))
  for (const s of sides) cyl(yellow, [1.443, 0.81 + s * 0.027, 0], 0.0017, 0.4, 'Z', 8)
  box(seal, [1.405, 0.808, 0], [0.009, 0.042, 0.406], 0.004)
  for (let i = 0; i < 85; i++) box(filter, [1.411, 0.8083, (i - 42) * 0.0046], [0.005, 0.04, 0.002])

  // Cast fan shroud, retaining straps and eleven individually curved magnesium vanes.
  const ay = 0.614
  cyl(yellow, [1.472, ay, 0], 0.149, 0.127, 'X', 56)
  cyl(iron, [1.55, ay, 0], 0.151, 0.084, 'X', 56)
  cyl(seal, [1.593, ay, 0], 0.144, 0.005, 'X', 56)
  for (const x of [1.49, 1.576]) ring(iron, [x, ay, 0], 0.152, 0.006, 'X')
  const hoop = add(body, 'Fan ring', new T.TorusGeometry(0.149, 0.009, 9, 56), iron, 1.605, ay, 0)
  hoop.rotation.y = PI / 2
  for (const s of sides) {
    box(rubber, [1.532, 0.759, 0.069 * s], [0.149, 0.016, 0.029], 0.005).rotation.x = s * 0.448
    stud(1.501, 0.768, 0.069 * s, 0.006)
    tube(
      rubber,
      0.01,
      [1.5, 0.616, 0.219 * s],
      [1.514, 0.721, 0.121 * s],
      [1.536, 0.777, 0.055 * s],
      [1.54, 0.775, 0],
    )
  }
  for (let i = 0; i < 11; i++) {
    const blade = (u: number, v: number, offset: number) => {
      const r = mix(0.063, 0.142, u),
        a = 2 * PI * (i / 11) + 0.141 * u + mix(-0.23, 0.195, v) - 0.064 * Math.sin(v * PI) + offset
      return V(1.645 - 0.021 * v - 0.014 * u, ay + Math.sin(a) * r, Math.cos(a) * r)
    }
    for (const a of [0, 0.034])
      patch(body, 'CTR • fan vane', magnesium, 5, 7, (u, v) => blade(u, v, a), a === 0)
    for (const k of [0, 1])
      patch(body, 'CTR • vane edge', magnesium, 5, 1, (u, v) => blade(u, k, 0.034 * v))
  }
  cyl(magnesium, [1.618, ay, 0], 0.082, 0.046, 'X', 36, 0.076)
  ring(magnesium, [1.641, ay, 0], 0.07, 0.005, 'X')
  for (let i = 0; i < 10; i++) {
    const a = (PI * i) / 5
    cyl(
      i % 2 ? zinc : dark,
      [1.644, ay + 0.059 * Math.cos(a), 0.059 * Math.sin(a)],
      i % 2 ? 0.004 : 0.007,
      0.006,
      'X',
      12,
    )
  }
  for (const [y, r] of [
    [ay, 0.042],
    [0.384, 0.077],
  ]) {
    cyl(zinc, [1.655, y, 0], r, 0.03, 'X', 32)
    cyl(rubber, [1.668, y, 0], r + 0.001, 0.02, 'X', 32)
    cyl(alloy, [1.682, y, 0], r * 0.986, 0.009, 'X', 32)
    cyl(iron, [1.688, y, 0], r * 0.79, 0.013, 'X', 32)
    cyl(zinc, [1.694, y, 0], r * 0.61, 0.006, 'X', 32)
    cyl(dark, [1.705, y, 0], 0.014, 0.024, 'X', 6)
  }
  for (const s of sides)
    box(rubber, [1.668, 0.499, 0.06 * s], [0.02, 0.231, 0.006]).rotation.x = -s * 0.15
  cyl(iron, [1.591, 0.384, 0], 0.091, 0.114, 'X', 36)
  cyl(iron, [1.542, ay, 0], 0.059, 0.178, 'X', 36)
  // Short flexible oil returns and zinc hose clamps along the back of the engine.
  for (const s of sides) {
    const p = (x: number, y: number, z: number): XYZ => [x, y, s * z]
    tube(
      rubber,
      0.013,
      p(1.58, 0.422, 0.294),
      p(1.655, 0.476, 0.285),
      p(1.725, 0.508, 0.234),
      p(1.787, 0.462, 0.187),
      p(1.802, 0.392, 0.146),
      p(1.856, 0.364, 0.076),
    )
    tube(
      rubber,
      0.01,
      p(1.574, 0.509, 0.241),
      p(1.626, 0.573, 0.245),
      p(1.693, 0.545, 0.296),
      p(1.724, 0.472, 0.329),
      p(1.726, 0.399, 0.343),
    )
    for (const q of [0.23, 0.308]) {
      const x = q < 0.3 ? 1.766 : 1.781
      cyl(alloy, p(x, 0.533, q), 0.018, 0.012, 'Z')
      cyl(zinc, p(x, 0.544, q), 0.005, 0.018, 'Y', 6)
    }
    cyl(iron, p(1.778, 0.41, 0.333), 0.053, 0.12, 'X')
    cyl(iron, p(1.782, 0.446, 0.342), 0.029, 0.051, 'Y')
    tube(
      rubber,
      0.012,
      p(1.815, 0.339, 0.274),
      p(1.849, 0.434, 0.35),
      p(1.853, 0.489, 0.393),
      p(1.825, 0.488, 0.436),
      p(1.724, 0.489, 0.457),
    )
  }
  // Distributor, insulated leads and period firewall coil.
  cyl(dark, [1.642, 0.49, 0.22], 0.063, 0.144, 'Y', 24)
  cyl(iron, [1.642, 0.504, 0.22], 0.065, 0.011)
  for (let i = 0; i < 6; i++) {
    const a = (PI * i) / 3,
      x = 1.642 + 0.04 * Math.cos(a),
      z = 0.22 + 0.04 * Math.sin(a),
      s = i < 3 ? 1 : -1
    cyl(rubber, [x, 0.571, z], 0.012, 0.042)
    tube(
      rubber,
      0.0055,
      [x, 0.587, z],
      [x - 0.053, 0.63, z],
      [1.521, 0.576, 0.361],
      [1.312, 0.624, 0.382],
      [1.222, 0.68, 0.365],
      [1.21, 0.628, s * 0.362],
      [1.262 + 0.13 * (i % 3), 0.533, s * 0.355],
    )
  }
  cyl(iron, [1.28, 0.823, 0.451], 0.036, 0.153, 'X')
  cyl(filter, [1.359, 0.823, 0.451], 0.031, 0.016, 'X')
  tube(
    rubber,
    0.008,
    [1.36, 0.822, 0.451],
    [1.411, 0.817, 0.446],
    [1.54, 0.683, 0.394],
    [1.67, 0.635, 0.308],
    [1.642, 0.592, 0.22],
    [1.642, 0.554, 0.22],
  )
  for (const s of sides) {
    tube(
      rubber,
      0.016,
      [1.531, 0.41, s * 0.231],
      [1.624, 0.408, s * 0.142],
      [1.7, 0.492, s * 0.17],
      [1.764, 0.534, s * 0.227],
      [1.781, 0.523, s * 0.316],
      [1.798, 0.459, s * 0.383],
    )
    tube(
      iron,
      0.011,
      [1.565, 0.434, s * 0.298],
      [1.676, 0.547, s * 0.349],
      [1.818, 0.449, s * 0.347],
      [1.896, 0.422, s * 0.417],
      [1.931, 0.428, s * 0.448],
    )
    box(iron, [1.822, 0.376, s * 0.391], [0.135, 0.078, 0.175], 0.013)
    for (let j = 0; j < 6; j++)
      box(alloy, [1.801 + j * 0.013, 0.414, s * 0.406], [0.006, 0.005, 0.104])
    box(dark, [1.815, 0.332, s * 0.124], [0.099, 0.087, 0.155], 0.015)
    tube(
      iron,
      0.013,
      [1.596, 0.464, s * 0.105],
      [1.686, 0.389, s * 0.106],
      [1.825, 0.391, s * 0.121],
      [1.893, 0.46, s * 0.177],
      [1.935, 0.459, s * 0.207],
    )
  }
  // The latch and information plates sit just inside the rear panel.
  box(paint, [1.954, 0.517, 0], [0.112, 0.042, 0.976], 0.012)
  box(dark, [1.99, 0.449, 0], [0.018, 0.143, 1.029], 0.005)
  cyl(chrome, [1.954, 0.54, 0], 0.029, 0.005, 'Y', 28)
  cyl(iron, [1.954, 0.545, 0], 0.023, 0.008, 'Y', 28)
  cyl(seal, [1.954, 0.55, 0], 0.015, 0.004)
  for (const s of sides) stud(1.954, 0.54, s * 0.051, 0.005)
  const plate = (offset: number, title: string, info: string) => {
    const m = finish(title, 0xffffff, 0.385, 0.396)
    m.map = tex(512, 224, (c) => {
      c.fillStyle = '#e1d59f'
      c.fillRect(0, 0, 512, 224)
      c.strokeStyle = '#352a21'
      c.lineWidth = 4
      c.strokeRect(7, 7, 498, 210)
      monogram(c, 94, 53, 125, '#231d17')
      c.fillStyle = '#231d17'
      c.font = 'bold 24px sans-serif'
      c.fillText('RUF AUTOMOBILE', 216, 49)
      c.font = '20px sans-serif'
      c.fillText('PFAFFENHAUSEN', 216, 74)
      c.font = 'bold 32px sans-serif'
      c.fillText(title, 27, 132, 453)
      c.font = 'bold 28px monospace'
      c.fillText(info, 27, 185, 449)
    })
    patch(body, 'RUF • service plate', m, 1, 1, (u, v) =>
      V(1.954 - 0.056 * (v - 0.5), 0.5386, offset + 0.121 * (0.5 - u)),
    )
  }
  plate(0.32, 'MOTOR', '3 367 cm³   •   CTR')
  plate(0.165, 'ZÜNDFOLGE', '1 – 6 – 2 – 4 – 3 – 5')
  plate(-0.165, 'BI-TURBO', 'RUF CTR   •   1987')
  plate(-0.32, 'KRAFTSTOFF', 'SUPER PLUS')
}
