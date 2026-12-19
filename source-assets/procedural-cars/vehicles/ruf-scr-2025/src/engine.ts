import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, mix, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

function monogram(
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
  const iron = finish('SCR • gunmetal', 0x535358, 0.58, 0.41)
  const zinc = finish('SCR • plated fasteners', 0xbdaf8c, 0.64, 0.34)
  const alloy = finish('SCR • cast aluminium', 0xa9abac, 0.6, 0.36)
  const yellow = finish('SCR • coil spring', 0xfbae07, 0.38, 0.34)
  const rubber = finish('SCR • rubber lines', 0x1e2024, 0.06, 0.59)
  const carbon = finish('SCR • carbon twill', 0xffffff, 0.37, 0.267)
  carbon.map = tex(1024, 1024, (c) => {
    c.fillStyle = '#191d21'
    c.fillRect(0, 0, 1024, 1024)
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 128; i++) {
        const horiz = (i + j) % 4 < 2
        for (let t = 0; t < 4; t++) {
          c.fillStyle = horiz
            ? ['#34373a', '#494e56', '#3b4248', '#232529'][t]
            : ['#16191e', '#252930', '#22252c', '#1f2128'][t]
          if (horiz) c.fillRect(i * 8, j * 8 + t * 2, 8, 2)
          else c.fillRect(i * 8 + t * 2, j * 8, 2, 8)
        }
      }
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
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

  function pushrod(x: number, y: number, s: number, d: number) {
    const z = 0.302 * s
    cyl(iron, [x, y, z], 0.022, 0.377, 'Z')
    cyl(alloy, [x, y, 0.29 * s], 0.029, 0.168, 'Z')
    for (const k of [-1, 1]) {
      cyl(rubber, [x, y, z + 0.09 * k], 0.046, 0.02, 'Z')
      cyl(zinc, [x, y, z + 0.097 * k], 0.048, 0.009, 'Z')
      cyl(iron, [x, y, z + 0.145 * k], 0.025, 0.049, 'Z')
    }
    trace(
      body,
      'SCR • horizontal pushrod damper',
      yellow,
      0.0068,
      Array.from({ length: 116 }, (_, i) => {
        const a = (PI * 14 * i) / 115
        return V(x + 0.042 * Math.cos(a), y + 0.042 * Math.sin(a), z - 0.084 + (0.168 * i) / 115)
      }),
      7,
      false,
      115,
    )
    box(iron, [x, y, s * 0.465], [0.089, 0.084, 0.05], 0.012)
    stud(x, y + 0.043, s * 0.465, 0.016)
    tube(
      alloy,
      0.015,
      [x, y, 0.465 * s],
      [x + 0.09 * d, y - 0.086, 0.48 * s],
      [x + 0.113 * d, y - 0.208, 0.528 * s],
    )
    tube(
      rubber,
      0.008,
      [x, y, 0.141 * s],
      [x + 0.035 * d, y + 0.037, 0.12 * s],
      [x + 0.063 * d, y + 0.025, 0.084 * s],
      [x + 0.063 * d, y - 0.121, 0.071 * s],
    )
    box(iron, [x, y - 0.027, 0.126 * s], [0.078, 0.124, 0.052], 0.017)
    stud(x, y + 0.036, 0.126 * s, 0.011)
  }
  return {
    iron,
    zinc,
    alloy,
    yellow,
    rubber,
    carbon,
    logo,
    finish,
    box,
    cyl,
    tube,
    stud,
    ring,
    pushrod,
  }
}

export function createEngine(body: T.Group, { dark, seal, chrome, paint }: Finish) {
  const { iron, zinc, alloy, rubber, carbon, logo, finish, box, cyl, tube, stud, ring, pushrod } =
    mechanical(body)
  const blue = finish('Coolant cap', 0x0884c5, 0.24, 0.41)
  const red = finish('Oil dipstick', 0xbb151b, 0.19, 0.34)
  const copper = finish('Copper windings', 0x9b491f, 0.52, 0.32)
  const ivory = finish('Oil filler', 0xccc6ac, 0.07, 0.51)
  const sides = [-1, 1]

  // The tub sits behind the rear axle and wraps under the rear slam panel.
  box(seal, [1.547, 0.241, 0], [0.837, 0.043, 1.071], 0.018)
  box(dark, [1.158, 0.606, 0], [0.046, 0.686, 1.073])
  box(seal, [1.949, 0.426, 0], [0.032, 0.354, 1.061])
  patch(body, 'SCR • bulkhead lip', dark, 28, 1, (u, v) => {
    const w = 2 * u - 1
    return V(1.191 - 0.012 * v, 1.007 + 0.021 * (1 - w * w) - 0.095 * v, 0.515 * w)
  })
  // The forward face of the rear panel sits beneath the licence-plate recess.
  box(dark, [1.939, 0.541, 0], [0.059, 0.035, 1.04], 0.01)
  for (const s of sides) {
    patch(
      body,
      'Carbon tub • rear',
      dark,
      1,
      3,
      (u, v) => V(mix(1.149, 1.953, u), mix(0.246, 0.94 - 0.351 * u, v), s * 0.526),
      s < 0,
    )
    box(rubber, [1.514, 0.351, 0.511 * s], [0.721, 0.219, 0.052], 0.012)
    pushrod(1.217, 0.825, s, 1)
    tube(
      iron,
      0.015,
      [1.163, 0.905, 0.066 * s],
      [1.245, 0.886, 0.252 * s],
      [1.255, 0.87, 0.455 * s],
      [1.372, 0.603, 0.515 * s],
    )
    box(iron, [1.455, 0.396, 0.222 * s], [0.489, 0.217, 0.322], 0.036)
    box(dark, [1.455, 0.428, 0.383 * s], [0.488, 0.209, 0.069], 0.024)
    for (let j = 0; j < 5; j++) box(iron, [1.438, 0.417 + j * 0.022, 0.41 * s], [0.414, 0.008, 0.024])
    tube(
      rubber,
      0.023,
      [1.329, 0.352, 0.397 * s],
      [1.419, 0.577, 0.471 * s],
      [1.641, 0.589, 0.457 * s],
      [1.73, 0.482, 0.384 * s],
      [1.844, 0.425, 0.298 * s],
    )
    tube(
      rubber,
      0.013,
      [1.665, 0.46, 0.341 * s],
      [1.633, 0.56, 0.402 * s],
      [1.604, 0.612, 0.416 * s],
      [1.503, 0.639, 0.474 * s],
      [1.486, 0.704, 0.525 * s],
    )
    tube(
      iron,
      0.021,
      [1.755, 0.357, 0.255 * s],
      [1.77, 0.453, 0.272 * s],
      [1.712, 0.535, 0.281 * s],
      [1.617, 0.535, 0.275 * s],
    )
    for (const x of [1.647, 1.672]) {
      cyl(chrome, [x, 0.535, 0.278 * s], 0.024, 0.009, 'X')
    }
    // Three curved intake runners per bank with collars, injectors and a common rail.
    for (let i = 0; i < 3; i++) {
      const x = 1.298 + 0.136 * i
      const runner = tube(
        carbon,
        0.043,
        [x - 0.033 - i * 0.033, 0.769, 0.214 * s],
        [x - 0.013 - i * 0.018, 0.727, 0.284 * s],
        [x, 0.658, 0.322 * s],
        [x, 0.586, 0.336 * s],
        [x, 0.517, 0.331 * s],
      )
      const uv = runner.geometry.getAttribute('uv')
      for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) * 0.55, uv.getY(n) * 0.46)
      cyl(alloy, [x, 0.539, 0.333 * s], 0.048, 0.029)
      cyl(iron, [x, 0.52, 0.333 * s], 0.056, 0.012)
      box(alloy, [x, 0.508, 0.337 * s], [0.116, 0.01, 0.153], 0.004)
      for (const k of [-1, 1]) stud(x + 0.047 * k, 0.515, 0.382 * s, 0.005)
      cyl(zinc, [x, 0.544, 0.263 * s], 0.012, 0.058)
      box(dark, [x, 0.567, 0.252 * s], [0.032, 0.029, 0.034], 0.004)
      tube(
        rubber,
        0.006,
        [x, 0.566, 0.26 * s],
        [x + 0.017, 0.582, 0.23 * s],
        [x + 0.044, 0.562, 0.204 * s],
        [x + 0.07, 0.49, 0.197 * s],
      )
      tube(
        copper,
        0.003,
        [x + 0.01, 0.562, 0.26 * s],
        [x + 0.03, 0.584, 0.23 * s],
        [x + 0.056, 0.56, 0.204 * s],
        [x + 0.083, 0.49, 0.197 * s],
      )
    }
    cyl(alloy, [1.433, 0.546, 0.252 * s], 0.014, 0.426, 'X')
    cyl(iron, [1.448, 0.536, 0.417 * s], 0.011, 0.414, 'X')
    tube(
      rubber,
      0.011,
      [1.28, 0.53, 0.414 * s],
      [1.435, 0.558, 0.414 * s],
      [1.562, 0.546, 0.397 * s],
      [1.658, 0.521, 0.357 * s],
      [1.732, 0.386, 0.305 * s],
    )
    tube(
      iron,
      0.016,
      [1.64, 0.528, 0.249 * s],
      [1.61, 0.596, 0.208 * s],
      [1.552, 0.62, 0.19 * s],
      [1.358, 0.622, 0.158 * s],
    )
    box(iron, [1.812, 0.407, 0.284 * s], [0.22, 0.144, 0.232], 0.034)
    for (let j = 0; j < 6; j++) box(alloy, [1.75 + 0.022 * j, 0.478, s * 0.277], [0.008, 0.01, 0.153])
  }
  box(iron, [1.36, 0.388, 0], [0.39, 0.253, 0.415], 0.035)
  box(rubber, [1.264, 0.637, 0.441], [0.107, 0.238, 0.112], 0.016)
  cyl(blue, [1.264, 0.766, 0.441], 0.044, 0.025)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    box(
      blue,
      [1.264 + 0.043 * Math.cos(a), 0.766, 0.441 + 0.043 * Math.sin(a)],
      [0.013, 0.029, 0.021],
      0.004,
    ).rotation.y = -a
  }
  cyl(ivory, [1.329, 0.645, -0.427], 0.051, 0.156)
  cyl(rubber, [1.329, 0.732, -0.427], 0.055, 0.035, 'Y', 14, 0.047)
  ring(iron, [1.329, 0.742, -0.427], 0.044, 0.004)
  stud(1.329, 0.75, -0.427, 0.005)
  ring(red, [1.511, 0.679, -0.384], 0.026, 0.0055, 'X').rotation.z = 0.57
  tube(zinc, 0.005, [1.511, 0.659, -0.384], [1.486, 0.588, -0.395], [1.5, 0.48, -0.374])

  // Moulded, shallow saddle on the plenum clears the belt-driven alternator.
  const intake = add(
    body,
    '4.0 • moulded carbon plenum',
    new RoundedBoxGeometry(0.266, 0.15, 0.657, 5, 0.061),
    carbon,
    1.392,
    0.767,
    0,
  )
  const p = intake.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    p.setXYZ(
      i,
      x + 0.022 * (1 - (z / 0.329) ** 2),
      y - 0.056 * x + 0.069 * Math.exp(-((z / 0.149) ** 2)) * (0.6 - y * 5.3),
      z * (1 + x * 0.255),
    )
  }
  p.needsUpdate = true
  intake.geometry.computeVertexNormals()
  cyl(carbon, [1.267, 0.778, 0], 0.076, 0.224, 'X', 36, 0.056)
  for (const x of [1.19, 1.207]) cyl(iron, [x, 0.779, 0], 0.078, 0.01, 'X')
  patch(body, 'RUF • intake', logo('RUF • intake stamp', '#a7a8a5'), 6, 6, (u, v) => {
    const z = 0.035 - 0.07 * u,
      x = 0.061 - 0.026 * v
    return V(
      1.392 + x + 0.022 * (1 - (z / 0.329) ** 2),
      0.8428 - 0.056 * x + 0.069 * Math.exp(-((z / 0.149) ** 2)) * 0.2025,
      z,
    )
  })

  // A lower service loop follows the rear frame around the six intake ports.
  for (const s of sides) {
    box(iron, [1.739, 0.467, 0.215 * s], [0.17, 0.068, 0.125], 0.009)
    tube(
      rubber,
      0.022,
      [1.64, 0.491, 0.23 * s],
      [1.674, 0.538, 0.175 * s],
      [1.715, 0.537, 0.147 * s],
      [1.801, 0.49, 0.184 * s],
      [1.912, 0.431, 0.154 * s],
    )
    tube(
      alloy,
      0.013,
      [1.641, 0.375, 0.274 * s],
      [1.695, 0.453, 0.334 * s],
      [1.788, 0.482, 0.347 * s],
      [1.82, 0.49, 0.408 * s],
      [1.874, 0.523, 0.49 * s],
    )
    for (const z of [0.245, 0.304]) stud(1.804, 0.476, z * s, 0.009)
    for (const q of [0, 0.013, 0.026]) {
      tube(
        dark,
        0.006,
        [1.652, 0.472, 0.375 * s],
        [1.75, 0.553, 0.445 * s],
        [1.883, 0.483, (0.355 - q) * s],
        [1.824, 0.443, (0.146 - q) * s],
        [1.73, 0.341, 0.083 * s],
      )
    }
    tube(
      iron,
      0.023,
      [1.446, 0.481, 0.156 * s],
      [1.521, 0.543, 0.148 * s],
      [1.551, 0.607, 0.109 * s],
      [1.536, 0.643, 0.081 * s],
    )
  }
  const beltDrive = new T.Group()
  beltDrive.name = 'SCR • alternator and belt'
  body.add(beltDrive)
  const start = body.children.length
  const ay = 0.575
  box(paint, [1.57, 0.468, 0], [0.068, 0.247, 0.383], 0.032)
  cyl(paint, [1.568, ay, 0], 0.151, 0.077, 'X', 48)
  cyl(alloy, [1.616, ay, 0], 0.143, 0.033, 'X', 48)
  cyl(carbon, [1.662, ay, 0], 0.141, 0.069, 'X', 48)
  cyl(iron, [1.698, ay, 0], 0.126, 0.007, 'X', 48)
  cyl(seal, [1.701, ay, 0], 0.121, 0.009, 'X', 48)
  cyl(copper, [1.705, ay, 0], 0.101, 0.007, 'X', 36)
  cyl(alloy, [1.711, ay, 0], 0.076, 0.036, 'X', 36)
  for (const r of [0.119, 0.087, 0.064, 0.05]) ring(alloy, [1.728, ay, 0], r, 0.004, 'X')
  for (let j = 0; j < 36; j++) {
    const a = (j * PI) / 18
    const at = (x: number, r: number): XYZ => [x, ay + r * Math.cos(a), r * Math.sin(a)]
    box(alloy, at(1.719, 0.097), [0.022, 0.049, 0.006]).rotation.x = a + 0.16
    if (j % 6 === 0) {
      box(alloy, at(1.728, 0.079), [0.014, 0.086, 0.012]).rotation.x = a
      cyl(zinc, at(1.741, 0.072), 0.008, 0.013, 'X', 6)
      cyl(iron, at(1.662, 0.139), 0.01, 0.069, 'X')
      cyl(alloy, at(1.702, 0.139), 0.006, 0.013, 'X', 6)
    }
  }
  const pulley = (y: number, z: number, r: number) => {
    cyl(iron, [1.752, y, z], r, 0.079, 'X', 36)
    cyl(rubber, [1.77, y, z], r + 0.003, 0.041, 'X', 36)
    cyl(alloy, [1.795, y, z], r * 0.66, 0.013, 'X', 24)
    cyl(iron, [1.803, y, z], r * 0.49, 0.008, 'X', 24)
    cyl(zinc, [1.812, y, z], 0.012, 0.016, 'X', 6)
  }
  pulley(ay, 0, 0.041)
  pulley(0.348, 0, 0.078)
  for (const s of sides) {
    box(rubber, [1.77, 0.462, 0.062 * s], [0.039, 0.233, 0.006]).rotation.x = -s * 0.16
    box(iron, [1.706, 0.438, 0.151 * s], [0.051, 0.109, 0.062], 0.016)
    pulley(0.429, s * 0.132, 0.039)
  }

  beltDrive.add(...body.children.slice(start))
  beltDrive.position.set(-0.106, 0.032, 0)
}
