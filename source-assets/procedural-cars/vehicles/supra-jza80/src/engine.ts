import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, bell, mat, mix, patch, PI, spline, tex, trace, V, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  const metal = mat(0xbfc2c4, 0.62, 0.36),
    iron = mat(0x64666a, 0.59, 0.43),
    poly = mat(0x22262a, 0.16, 0.43)
  const enamel = mat(0x15191e, 0.3, 0.28),
    brass = mat(0xbaa273, 0.68, 0.36),
    ivory = mat(0xdddbcf, 0.08, 0.52),
    red = mat(0xc21514, 0.12, 0.45)
  metal.name = '2JZ-GTE • aluminium'
  iron.name = 'Turbo housings'
  poly.name = 'Air intake'
  enamel.name = 'Black cam cover'
  brass.name = 'Plated fasteners'
  ivory.name = 'Brake fluid reservoir'
  red.name = 'Service red'
  type Surface = T.Material
  const box = (m: Surface, p: XYZ, d: XYZ, r = 0, root = body) =>
    add(root, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  function cyl(
    m: Surface,
    p: XYZ,
    r: number,
    h: number,
    axis: 'X' | 'Y' | 'Z' = 'Y',
    n = 20,
    top = r,
    root = body,
  ) {
    const o = add(root, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') o.rotation.z = -PI / 2
    if (axis === 'Z') o.rotation.x = PI / 2
    return o
  }
  function tube(m: Surface, r: number, ...pts: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      pts.map((a) => V(...a)),
      r > 0.015 ? 12 : 6,
      false,
      pts.length * 3,
    )
  }
  function bolt(x: number, y: number, z: number, r = 0.007) {
    cyl(iron, [x, y, z], r * 1.35, 0.003)
    cyl(brass, [x, y + 0.005, z], r, 0.008, 'Y', 6)
  }
  function badge(name: string, ink: string, paper: string, scale = 76) {
    const material = mat(0xffffff, 0.18, 0.38)
    material.name = name
    material.map = tex(512, 128, (c) => {
      c.fillStyle = paper
      c.fillRect(0, 0, 512, 128)
      c.fillStyle = ink
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = '900 ' + scale + 'px Arial, sans-serif'
      c.fillText(name, 256, 69, 472)
    })
    return material
  }
  const label = (m: Surface, x: number, y: number, z: number, w: number, h: number) =>
    patch(body, m.name, m, 1, 1, (u, v) => V(x + (v - 0.5) * h, y, z + (u - 0.5) * w))

  function compartment() {
    const rail = [
      [-1.759, 0.64, 0.542],
      [-1.73, 0.644, 0.563],
      [-1.54, 0.685, 0.59],
      [-1.27, 0.724, 0.617],
      [-0.94, 0.748, 0.651],
      [-0.68, 0.776, 0.682],
    ]
    box(seal, [-1.219, 0.23, 0], [1.075, 0.02, 1.059])
    box(seal, [-1.893, 0.235, 0], [0.286, 0.026, 0.631])
    box(seal, [-1.951, 0.386, 0], [0.039, 0.295, 0.626])
    box(paint, [-2.005, 0.527, 0], [0.061, 0.065, 0.635], 0.009)
    box(dark, [-0.696, 0.49, 0], [0.035, 0.538, 1.337], 0.008)
    box(paint, [-0.72, 0.702, 0], [0.027, 0.148, 1.321], 0.005)
    box(seal, [-0.703, 0.771, 0], [0.041, 0.022, 1.34], 0.005)
    for (const s of [-1, 1]) {
      box(dark, [-1.872, 0.386, s * 0.313], [0.239, 0.311, 0.021])
      box(dark, [-1.75, 0.419, s * 0.423], [0.018, 0.383, 0.22], 0.004)
      box(paint, [-1.741, 0.608, s * 0.421], [0.037, 0.034, 0.234], 0.005)
      box(iron, [-1.226, 0.281, s * 0.39], [1.021, 0.108, 0.114], 0.013)
      patch(body, 'Wheelhouse liner', seal, 40, 3, (u, v) => {
        const x = mix(-1.759, -0.679, u)
        return V(x, mix(0.225, spline(rail, x), v), s * Math.min(0.628, spline(rail, x, 2)))
      })
      patch(body, 'Inner fender', paint, 42, 9, (u, v) => {
        const x = mix(-1.759, -0.679, u)
        const arch = bell(x, -1.275, 0.254)
        return V(
          x,
          mix(0.225, spline(rail, x), v),
          s * (mix(0.476, spline(rail, x, 2), v) - arch * (1 - v) * (0.061 + 0.23 * v)),
        )
      })
      patch(body, 'Apron flange', paint, 42, 1, (u, v) => {
        const x = mix(-1.759, -0.679, u)
        return V(x, spline(rail, x) - 0.019 * v, s * (spline(rail, x, 2) - 0.036 * v))
      })
      cyl(paint, [-1.218, 0.461, s * 0.489], 0.163, 0.41, 'Y', 26, 0.106).scale.z = 0.731
      cyl(paint, [-1.218, 0.664, s * 0.489], 0.101, 0.044, 'Y', 26, 0.079)
      cyl(iron, [-1.218, 0.689, s * 0.489], 0.069, 0.01, 'Y', 26)
      cyl(dark, [-1.218, 0.699, s * 0.489], 0.05, 0.014, 'Y', 26)
      cyl(poly, [-1.218, 0.708, s * 0.489], 0.034, 0.011, 'Y', 26, 0.021)
      for (let j = 0; j < 3; j++) {
        const a = (PI * 2 * j) / 3 + 0.39
        bolt(-1.218 + 0.072 * Math.cos(a), 0.688, s * (0.489 + 0.072 * Math.sin(a)))
      }
      tube(
        seal,
        0.012,
        [-0.727, 0.671, s * 0.486],
        [-0.871, 0.55, s * 0.536],
        [-1.214, 0.472, s * 0.351],
        [-1.496, 0.453, s * 0.468],
        [-1.693, 0.366, s * 0.444],
      )
      bolt(-2.004, 0.56, s * 0.222)
      bolt(-1.74, 0.626, s * 0.485)
    }
    box(iron, [-2.004, 0.562, 0], [0.045, 0.008, 0.121])
    box(seal, [-2.004, 0.568, 0], [0.027, 0.006, 0.053])
    for (let i = 0; i < 3; i++)
      cyl(i === 0 ? iron : dark, [-0.746, 0.693 + i * 0.024, 0], 0.006, 0.978, 'Z')
    for (const s of [-1, 1]) box(brass, [-0.746, 0.717, s * 0.38], [0.018, 0.071, 0.014])
  }

  function straightSix() {
    box(iron, [-1.179, 0.406, 0], [0.749, 0.326, 0.246], 0.03)
    box(metal, [-1.179, 0.569, 0], [0.756, 0.121, 0.302], 0.018)
    cyl(iron, [-1.576, 0.393, 0], 0.104, 0.094, 'X', 28)
    cyl(dark, [-1.636, 0.393, 0], 0.094, 0.036, 'X', 28)
    cyl(iron, [-1.659, 0.393, 0], 0.058, 0.017, 'X')
    cyl(brass, [-1.675, 0.393, 0], 0.021, 0.018, 'X', 6)
    for (let i = 0; i < 6; i++) {
      const x = -1.425 + 0.1 * i
      tube(metal, 0.027, [x, 0.538, 0.12], [x, 0.524, 0.185], [x, 0.566, 0.243], [x, 0.621, 0.26])
      cyl(iron, [x, 0.554, 0.164], 0.012, 0.049)
      cyl(brass, [x, 0.58, 0.164], 0.01, 0.01)
      const center = i < 3 ? -1.318 : -1.018
      tube(
        iron,
        0.023,
        [x, 0.518, -0.115],
        [x, 0.518, -0.181],
        [center + 0.32 * (x - center), 0.435, -0.236],
      )
      tube(
        dark,
        0.004,
        [x, 0.578, 0.164],
        [x + 0.013, 0.623, 0.162],
        [x + 0.056, 0.635, 0.148],
        [x + 0.067, 0.629, 0.136],
      )
    }
    cyl(iron, [-1.18, 0.624, 0.146], 0.009, 0.661, 'X')
    // The timing case sits lower than the back of the head.
    const cover = new T.Group()
    cover.position.set(-1.166, 0.661, 0)
    cover.rotation.z = 0.074
    body.add(cover)
    box(seal, [0, -0.045, 0], [0.761, 0.017, 0.277], 0.007, cover)
    box(iron, [0, -0.02, 0], [0.748, 0.052, 0.27], 0.013, cover)
    for (const s of [-1, 1]) {
      box(metal, [0.014, 0.007, s * 0.085], [0.713, 0.068, 0.082], 0.025, cover)
      box(dark, [0.024, 0.039, s * 0.079], [0.642, 0.007, 0.035], 0.003, cover)
      for (let j = 0; j < 3; j++) {
        const x = -0.268 + j * 0.265
        box(enamel, [x, 0.046, s * 0.067], [0.062, 0.024, 0.072], 0.01, cover)
        cyl(metal, [x, 0.06, s * 0.083], 0.009, 0.007, 'Y', 12, 0.009, cover)
        cyl(iron, [x, 0.064, s * 0.083], 0.004, 0.002, 'Y', 6, 0.004, cover)
      }
    }
    box(enamel, [0.016, 0.025, 0], [0.684, 0.072, 0.129], 0.021, cover)
    box(enamel, [0.293, 0.035, 0], [0.132, 0.049, 0.153], 0.019, cover)
    box(enamel, [-0.36, -0.04, 0], [0.122, 0.192, 0.317], 0.035, cover)
    for (const y of [-0.087, -0.073, -0.059])
      box(poly, [-0.361, y, 0], [0.13, 0.006, 0.327], 0.002, cover)
    box(poly, [-0.276, 0.052, 0], [0.112, 0.018, 0.179], 0.007, cover)
    cyl(iron, [-0.213, 0.052, 0.099], 0.032, 0.02, 'Y', 24, 0.032, cover)
    cyl(dark, [-0.213, 0.066, 0.099], 0.029, 0.016, 'Y', 16, 0.029, cover)
    box(poly, [-0.213, 0.076, 0.099], [0.013, 0.007, 0.055], 0.003, cover)
    // Three raised ovals and lettering on the black spark plug cover.
    for (const [dx, rx, rz] of [
      [0, 0.023, 0.036],
      [0, 0.019, 0.008],
      [0.009, 0.008, 0.031],
    ]) {
      const points = Array.from({ length: 36 }, (_, j) =>
        V(-0.28 + dx + rx * Math.cos((PI * j) / 18), 0.064, rz * Math.sin((PI * j) / 18)),
      )
      trace(cover, 'Toyota emblem', metal, 0.0019, points, 6, true, 36)
    }
    const marking = mat(0xffffff, 0.38, 0.36)
    marking.name = 'TOYOTA • 3000 TWIN CAM 24 VALVE'
    marking.map = tex(2048, 256, (c) => {
      c.fillStyle = '#161a20'
      c.fillRect(0, 0, 2048, 256)
      c.textBaseline = 'middle'
      for (const [dy, color] of [
        [6, '#020406'],
        [0, '#e5e6e9'],
      ] as const) {
        c.fillStyle = color
        c.font = 'bold 162px Arial, sans-serif'
        c.fillText('3000', 24, 137 + dy, 418)
        c.font = 'bold 93px Arial, sans-serif'
        c.fillText('TWIN CAM 24 VALVE', 491, 138 + dy, 985)
        c.font = '900 109px Arial, sans-serif'
        c.fillText('TOYOTA', 1577, 137 + dy, 439)
      }
    })
    patch(cover, marking.name, marking, 1, 1, (u, v) => V(-0.233 + 0.483 * u, 0.0617, (0.5 - v) * 0.062))
    patch(cover, 'Timing identification', badge('2JZ-GTE', '#bfc0c1', '#15181d'), 1, 1, (u, v) =>
      V(-0.357 + 0.026 * (v - 0.5), 0.057, (u - 0.5) * 0.103),
    )
  }

  function sequentialTurbo() {
    for (const x of [-1.317, -1.017]) {
      cyl(iron, [x, 0.457, -0.25], 0.084, 0.158, 'X', 26)
      cyl(poly, [x + 0.059, 0.457, -0.25], 0.086, 0.039, 'X', 26)
      add(
        body,
        'Compressor volute',
        new T.TorusGeometry(0.066, 0.026, 9, 28),
        metal,
        x - 0.061,
        0.457,
        -0.25,
      ).rotation.y = PI / 2
      cyl(metal, [x - 0.09, 0.457, -0.25], 0.048, 0.095, 'X')
      tube(iron, 0.031, [x - 0.062, 0.489, -0.301], [x - 0.05, 0.55, -0.288], [x, 0.609, -0.249])
      cyl(iron, [x, 0.583, -0.312], 0.031, 0.086, 'X')
    }
    tube(
      metal,
      0.039,
      [-0.884, 0.636, -0.233],
      [-1.095, 0.639, -0.252],
      [-1.333, 0.636, -0.231],
      [-1.47, 0.619, -0.281],
      [-1.533, 0.588, -0.357],
    )
    tube(
      metal,
      0.03,
      [-1.452, 0.62, -0.288],
      [-1.404, 0.629, -0.309],
      [-1.298, 0.653, -0.302],
      [-1.253, 0.634, -0.248],
    )
    tube(
      poly,
      0.054,
      [-0.896, 0.614, -0.232],
      [-0.993, 0.63, -0.325],
      [-1.144, 0.571, -0.354],
      [-1.366, 0.484, -0.386],
      [-1.514, 0.445, -0.426],
    )
    for (let j = 0; j < 4; j++)
      cyl(dark, [-1.068 - 0.014 * j, 0.613 - 0.005 * j, -0.345], 0.057, 0.006, 'X').rotation.z += 0.365
    tube(
      dark,
      0.043,
      [-1.514, 0.597, -0.334],
      [-1.566, 0.581, -0.41],
      [-1.566, 0.547, -0.505],
      [-1.622, 0.483, -0.503],
    )
    cyl(chrome, [-1.524, 0.593, -0.353], 0.046, 0.014, 'Z').rotation.y = 0.643
    for (let j = 0; j < 3; j++)
      tube(
        dark,
        0.005,
        [-0.858, 0.619, -0.139 - j * 0.016],
        [-0.966, 0.685, -0.182 - j * 0.012],
        [-1.267, 0.678, -0.186 - j * 0.014],
        [-1.344, 0.633, -0.248 - j * 0.012],
        [-1.387, 0.638, -0.275 - j * 0.012],
      )
    box(dark, [-1.629, 0.453, -0.416], [0.219, 0.162, 0.196], 0.024)
    box(poly, [-1.632, 0.531, -0.418], [0.208, 0.042, 0.183], 0.013)
    box(poly, [-1.649, 0.536, -0.28], [0.145, 0.094, 0.2], 0.017)
    box(poly, [-1.753, 0.55, -0.156], [0.232, 0.098, 0.246], 0.022).rotation.y = 0.201
    box(poly, [-1.854, 0.542, -0.14], [0.156, 0.077, 0.241], 0.017)
    box(seal, [-1.934, 0.55, -0.14], [0.008, 0.041, 0.22], 0.004)
    label(badge('DENSO', '#333435', '#dfdfdb'), -1.697, 0.601, -0.193, 0.072, 0.02)
  }

  function plenum() {
    const manifold = cyl(metal, [-1.125, 0.624, 0.26], 0.068, 0.55, 'X', 26, 0.054)
    manifold.scale.x = 1.13
    box(metal, [-1.133, 0.677, 0.26], [0.516, 0.039, 0.077], 0.016)
    for (const s of [-1, 1]) box(metal, [-1.123, 0.695, 0.26 + s * 0.034], [0.469, 0.006, 0.007], 0.002)
    cyl(iron, [-0.84, 0.625, 0.26], 0.056, 0.021, 'X')
    cyl(metal, [-1.449, 0.618, 0.259], 0.052, 0.136, 'X', 24)
    box(metal, [-1.39, 0.623, 0.258], [0.079, 0.116, 0.157], 0.009)
    cyl(iron, [-1.388, 0.627, 0.268], 0.035, 0.21, 'Z')
    cyl(dark, [-1.389, 0.627, 0.177], 0.039, 0.046, 'Z')
    cyl(poly, [-1.447, 0.608, 0.354], 0.033, 0.083, 'Z')
    label(badge('TRACTION CONTROL', '#eef0f1', '#17181b'), -1.38, 0.7, 0.26, 0.088, 0.027)
    tube(
      poly,
      0.052,
      [-1.521, 0.619, 0.259],
      [-1.619, 0.576, 0.258],
      [-1.688, 0.48, 0.237],
      [-1.714, 0.333, 0.164],
    )
    cyl(chrome, [-1.521, 0.619, 0.259], 0.055, 0.014, 'X').rotation.z += 0.306
    tube(
      iron,
      0.009,
      [-1.214, 0.683, 0.293],
      [-1.029, 0.704, 0.305],
      [-0.892, 0.688, 0.299],
      [-0.845, 0.614, 0.222],
    )
    for (let i = 0; i < 3; i++) bolt(-0.918 - i * 0.186, 0.695, 0.259, 0.006)
    tube(
      dark,
      0.006,
      [-0.762, 0.635, -0.428],
      [-0.886, 0.684, -0.287],
      [-0.921, 0.751, -0.117],
      [-0.931, 0.755, 0.089],
      [-1.004, 0.723, 0.166],
      [-1.388, 0.664, 0.185],
    )
  }

  function accessories() {
    box(seal, [-1.894, 0.406, 0], [0.058, 0.293, 0.602])
    cyl(poly, [-1.799, 0.406, 0], 0.158, 0.142, 'X', 32)
    cyl(dark, [-1.722, 0.406, 0], 0.147, 0.013, 'X', 32)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      box(
        ivory,
        [-1.708, 0.406 + 0.08 * Math.cos(a), 0.08 * Math.sin(a)],
        [0.011, 0.129, 0.047],
        0.005,
      ).rotation.x = a
    }
    cyl(iron, [-1.686, 0.406, 0], 0.036, 0.079, 'X')
    box(dark, [-1.892, 0.552, 0], [0.083, 0.049, 0.601], 0.011)
    cyl(metal, [-1.895, 0.584, 0.198], 0.031, 0.019)
    cyl(red, [-1.895, 0.595, 0.198], 0.022, 0.005)
    tube(
      poly,
      0.022,
      [-1.888, 0.545, 0.138],
      [-1.797, 0.581, 0.134],
      [-1.747, 0.579, 0.058],
      [-1.726, 0.578, -0.129],
      [-1.59, 0.53, -0.153],
    )
    box(dark, [-1.609, 0.428, 0.437], [0.237, 0.195, 0.189], 0.009)
    box(poly, [-1.609, 0.533, 0.437], [0.246, 0.029, 0.201], 0.004)
    label(badge('TOYOTA', '#ffffff', '#b91b1f'), -1.65, 0.549, 0.446, 0.12, 0.042)
    box(iron, [-1.602, 0.553, 0.437], [0.022, 0.01, 0.213], 0.002)
    for (const s of [-1, 1]) {
      cyl(metal, [-1.528, 0.558, 0.437 + s * 0.068], 0.014, 0.025)
      tube(
        seal,
        0.008,
        [-1.528, 0.568, 0.437 + s * 0.068],
        [-1.474, 0.577, 0.437 + s * 0.086],
        [-1.38, 0.525, 0.44 + s * 0.087],
      )
      bolt(-1.603, 0.557, 0.437 + s * 0.096)
    }
    box(dark, [-1.383, 0.536, 0.486], [0.162, 0.153, 0.148], 0.012)
    box(poly, [-1.383, 0.613, 0.486], [0.166, 0.027, 0.155], 0.007)
    cyl(iron, [-1.268, 0.588, 0.399], 0.04, 0.142)
    cyl(metal, [-1.268, 0.662, 0.399], 0.046, 0.009)
    cyl(dark, [-1.268, 0.675, 0.399], 0.035, 0.021, 'Y', 16)
    cyl(dark, [-0.801, 0.569, -0.426], 0.112, 0.115, 'X', 28)
    cyl(iron, [-0.922, 0.577, -0.426], 0.025, 0.137, 'X')
    box(ivory, [-0.911, 0.635, -0.425], [0.091, 0.081, 0.069], 0.011)
    cyl(poly, [-0.911, 0.686, -0.425], 0.034, 0.024, 'Y', 16)
    for (let i = 0; i < 3; i++)
      tube(
        iron,
        0.004,
        [-0.94 + i * 0.025, 0.58, -0.427],
        [-0.927 + i * 0.025, 0.543, -0.349],
        [-0.803, 0.573, -0.307 + i * 0.022],
        [-0.737, 0.691, -0.262 + i * 0.018],
      )
    box(iron, [-0.864, 0.541, 0.444], [0.121, 0.124, 0.155], 0.009)
    cyl(dark, [-0.868, 0.54, 0.424], 0.048, 0.152, 'X')
    for (let i = 0; i < 5; i++)
      tube(
        iron,
        0.004,
        [-0.909 + i * 0.02, 0.589, 0.429],
        [-0.894 + i * 0.02, 0.656, 0.486],
        [-0.833 + i * 0.02, 0.658, 0.529],
        [-0.743, 0.546, 0.511 - i * 0.018],
      )
    box(poly, [-1.005, 0.572, 0.509], [0.086, 0.081, 0.124], 0.009)
  }
  compartment()
  straightSix()
  plenum()
  sequentialTurbo()
  accessories()
}
