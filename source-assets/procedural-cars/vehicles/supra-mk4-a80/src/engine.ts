import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, bell, mat, mix, patch, PI, spline, tex, trace, V, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  const metal = mat(0xbfc2c4, 0.62, 0.36),
    iron = mat(0x64666a, 0.59, 0.43),
    poly = mat(0x22262a, 0.16, 0.43)
  const enamel = mat(0x295265, 0.603, 0.29),
    brass = mat(0xbaa273, 0.68, 0.36),
    ivory = mat(0xdddbcf, 0.08, 0.52),
    red = mat(0xc21514, 0.12, 0.45)
  metal.name = '2JZ-GTE • aluminium'
  iron.name = 'Turbo housings'
  poly.name = 'Air intake'
  enamel.name = 'VVT-i cam cover'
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

  const rubber = mat(0x242427, 0.045, 0.63)
  rubber.name = 'Induction hoses'
  const graphite = mat(0x363839, 0.34, 0.53)
  graphite.name = 'Vacuum fittings'
  const copper = mat(0xc9763e, 0.65, 0.33)
  copper.name = 'Alternator windings'
  const yellow = mat(0xffc528, 0.24, 0.54)
  yellow.name = 'Dipstick'
  const glass = mat(0x538276, 0.21, 0.49)
  glass.name = 'Injector bodies'
  const cast = mat(0xb7b4aa, 0.56, 0.47)
  cast.name = 'Intake plenum'
  const duct = mat(0x353638, 0.081, 0.412)
  duct.name = 'Radiator snorkel'
  function cap(x: number, y: number, z: number, r: number, m: Surface = poly) {
    cyl(seal, [x, y - 0.009, z], r * 0.88, 0.018)
    cyl(m, [x, y, z], r, 0.009, 'Y', 30)
    cyl(m, [x, y + 0.006, z], r * 0.806, 0.008)
    for (let i = 0; i < 15; i++) {
      const a = (2 * PI * i) / 15
      cyl(m, [x + Math.cos(a) * r * 0.94, y, z + Math.sin(a) * r * 0.94], 0.003, 0.012, 'Y', 6)
    }
  }
  function sleeve(m: Surface, center: XYZ, r: number, w: number, d: XYZ) {
    const o = cyl(m, center, r, w, 'Y', 26)
    o.quaternion.setFromUnitVectors(V(0, 1, 0), V(...d).normalize())
    return o
  }
  function cuff(center: XYZ, r: number, d: XYZ) {
    sleeve(metal, center, r, 0.013, d)
    const [x, y, z] = center
    const a = V(...d)
      .normalize()
      .cross(V(0, 1, 0))
      .normalize()
    sleeve(iron, [x, y + r, z], 0.005, 0.024, [a.x, a.y, a.z])
    bolt(x, y + r, z, 0.0027)
  }
  function sticker(name: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const m = mat(0xffffff, 0.085, 0.49)
    m.name = name
    m.map = tex(w, h, draw)
    return m
  }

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
    // Wiper tray and the firewall pad run behind the cable loom.
    box(rubber, [-0.737, 0.722, 0], [0.012, 0.11, 1.014], 0.004)
    box(graphite, [-0.728, 0.767, 0], [0.066, 0.022, 1.259], 0.006)
    for (const j of [-1, 1]) {
      box(poly, [-0.754, 0.721, 0.459 * j], [0.035, 0.066, 0.066], 0.007)
      cyl(rubber, [-0.753, 0.724, 0.462 * j], 0.037, 0.023, 'X')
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

    // The late VVT-i cover has a wider nose around the inlet cam phaser.
    for (const s of [-1, 1]) {
      box(cast, [0.006, 0.003, s * 0.089], [0.716, 0.091, 0.101], 0.037, cover)
      box(iron, [0.006, -0.018, s * 0.138], [0.688, 0.018, 0.017], 0.007, cover)
      for (let i = 0; i < 6; i++) {
        const x = -0.272 + i * 0.104
        cyl(metal, [x, 0.01, s * 0.139], 0.012, 0.023, 'Y', 12, 0.011, cover)
        cyl(brass, [x, 0.023, s * 0.139], 0.007, 0.006, 'Y', 6, 0.007, cover)
      }
    }
    box(enamel, [0.004, 0.029, 0], [0.693, 0.073, 0.165], 0.016, cover)
    box(seal, [0.03, 0.064, 0], [0.613, 0.006, 0.071], 0.003, cover)
    box(enamel, [0.03, 0.064, 0], [0.61, 0.014, 0.06], 0.006, cover)
    for (const s of [-1, 1])
      for (const x of [-0.257, -0.024, 0.223]) {
        cyl(iron, [x, 0.065, s * 0.058], 0.011, 0.003, 'Y', 18, 0.011, cover)
        cyl(seal, [x, 0.0664, s * 0.058], 0.009, 0.002, 'Y', 15, 0.009, cover)
        cyl(metal, [x, 0.067, s * 0.058], 0.0056, 0.002, 'Y', 6, 0.0056, cover)
        cyl(iron, [x, 0.0685, s * 0.058], 0.0029, 0.001, 'Y', 6, 0.0029, cover)
      }

    // The same outline is sampled for the top fillet, shell, lower gasket and flange.
    const profile = new T.Shape()
    profile.moveTo(-0.262, -0.126)
    profile.quadraticCurveTo(-0.271, -0.155, -0.293, -0.155)
    profile.lineTo(-0.394, -0.155)
    profile.quadraticCurveTo(-0.413, -0.155, -0.413, -0.13)
    profile.lineTo(-0.413, 0.002)
    profile.bezierCurveTo(-0.413, 0.042, -0.451, 0.041, -0.453, 0.078)
    profile.quadraticCurveTo(-0.454, 0.102, -0.425, 0.132)
    profile.lineTo(-0.409, 0.148)
    profile.quadraticCurveTo(-0.401, 0.159, -0.385, 0.159)
    profile.lineTo(-0.292, 0.159)
    profile.quadraticCurveTo(-0.262, 0.156, -0.26, 0.139)
    profile.lineTo(-0.26, -0.126)
    profile.closePath()
    const shell = (m: Surface, base: number, w: number, edge: number, thickness: number) => {
      const shape = new T.ExtrudeGeometry(profile, {
        depth: w,
        bevelEnabled: true,
        bevelSize: edge,
        bevelThickness: thickness,
        bevelSegments: 4,
        curveSegments: 7,
      })
      shape.rotateX(PI / 2)
      add(cover, 'Timing case', shape, m, 0, base, 0)
    }
    shell(enamel, 0.058, 0.083, 0.004, 0.008)
    shell(enamel, -0.027, 0.012, 0.006, 0.002)
    shell(seal, -0.041, 0.028, 0.005, 0.003)
    box(poly, [-0.361, -0.111, 0], [0.1, 0.119, 0.293], 0.022, cover)
    const latch = box(graphite, [-0.448, -0.035, 0.106], [0.014, 0.042, 0.016], 0.004, cover)
    latch.rotation.y = 0.46
    box(enamel, [-0.254, 0.041, 0.111], [0.063, 0.04, 0.102], 0.009, cover)
    cyl(seal, [-0.257, 0.039, 0.16], 0.017, 0.028, 'Z', 16, 0.017, cover)
    box(ivory, [-0.257, 0.039, 0.178], [0.023, 0.023, 0.017], 0.004, cover)
    tube(
      dark,
      0.006,
      [-1.42, 0.677, 0.184],
      [-1.464, 0.668, 0.186],
      [-1.515, 0.65, 0.174],
      [-1.537, 0.6, 0.11],
    )
    tube(red, 0.0018, [-1.42, 0.681, 0.188], [-1.459, 0.674, 0.19], [-1.484, 0.668, 0.184])
    cyl(iron, [-0.105, 0.05, 0.096], 0.036, 0.022, 'Y', 32, 0.036, cover)
    cyl(seal, [-0.105, 0.064, 0.096], 0.033, 0.008, 'Y', 32, 0.033, cover)
    cyl(poly, [-0.105, 0.07, 0.096], 0.031, 0.011, 'Y', 30, 0.031, cover)
    box(dark, [-0.105, 0.084, 0.096], [0.011, 0.024, 0.056], 0.004, cover)
    for (const [dx, rx, rz] of [
      [0, 0.021, 0.03],
      [0, 0.018, 0.006],
      [0.008, 0.007, 0.026],
    ]) {
      const points = Array.from({ length: 36 }, (_, j) =>
        V(-0.3 + dx + rx * Math.cos((PI * j) / 18), 0.0688, rz * Math.sin((PI * j) / 18)),
      )
      trace(cover, 'Toyota emblem', metal, 0.00155, points, 6, true, 36)
    }
    const marking = sticker('3000 VVT-i TWIN CAM 24 TWIN TURBO', 2048, 176, (c) => {
      c.fillStyle = '#173642'
      c.fillRect(0, 0, 2048, 176)
      c.textBaseline = 'middle'
      for (const [dy, color] of [
        [6, '#020406'],
        [-2, '#f1f6fa'],
        [0, '#c8d0d4'],
      ] as const) {
        c.fillStyle = color
        c.font = 'bold 147px Arial, sans-serif'
        c.fillText('3000', 13, 95 + dy, 378)
        c.font = 'bold 140px Arial, sans-serif'
        c.fillText('VVT-i', 429, 95 + dy, 376)
        c.font = 'bold 93px Arial, sans-serif'
        c.fillText('TWIN CAM 24', 857, 95 + dy, 585)
        c.fillText('TWIN TURBO', 1486, 95 + dy, 546)
      }
    })
    patch(cover, marking.name, marking, 1, 1, (u, v) => V(-0.266 + 0.588 * u, 0.0716, (0.5 - v) * 0.05))
    patch(cover, 'Timing identification', badge('2JZ-GTE', '#292929', '#c0c2bb'), 1, 1, (u, v) =>
      V(-0.4174, -0.009 + 0.017 * v, -0.074 + (u - 0.5) * 0.089),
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

    // Pressure sensors, actuators and the paired wastegate vacuum circuits.
    for (const x of [-1.298, -0.991]) {
      cyl(iron, [x, 0.642, -0.236], 0.036, 0.043)
      cyl(cast, [x, 0.665, -0.236], 0.033, 0.012, 'Y', 24, 0.019)
      cyl(metal, [x, 0.674, -0.236], 0.009, 0.013)
      tube(
        rubber,
        0.0057,
        [x, 0.683, -0.236],
        [x + 0.011, 0.708, -0.232],
        [x + 0.06, 0.702, -0.176],
        [x + 0.065, 0.573, -0.165],
      )
      box(graphite, [x - 0.04, 0.598, -0.199], [0.038, 0.049, 0.062], 0.009)
      bolt(x - 0.04, 0.624, -0.192, 0.005)
    }
    tube(
      rubber,
      0.033,
      [-0.946, 0.625, -0.295],
      [-0.901, 0.652, -0.266],
      [-0.892, 0.674, -0.225],
      [-0.887, 0.667, -0.184],
      [-0.881, 0.657, -0.168],
    )
    tube(
      iron,
      0.016,
      [-1.397, 0.648, -0.255],
      [-1.38, 0.67, -0.236],
      [-1.346, 0.674, -0.236],
      [-1.296, 0.672, -0.236],
    )
    tube(
      graphite,
      0.0195,
      [-1.365, 0.637, -0.305],
      [-1.38, 0.633, -0.338],
      [-1.348, 0.611, -0.369],
      [-1.312, 0.574, -0.376],
    )
    for (const z of [-0.28, -0.292]) {
      tube(
        iron,
        0.0048,
        [-1.351, 0.633, z],
        [-1.364, 0.68, z],
        [-1.339, 0.708, z + 0.06],
        [-1.297, 0.705, z + 0.067],
        [-1.124, 0.705, z + 0.067],
        [-1.085, 0.683, z + 0.073],
        [-0.943, 0.691, z + 0.073],
        [-0.916, 0.695, z + 0.069],
      )
    }
    tube(
      poly,
      0.007,
      [-1.35, 0.647, -0.325],
      [-1.33, 0.687, -0.335],
      [-1.269, 0.699, -0.294],
      [-1.221, 0.704, -0.259],
      [-1.117, 0.695, -0.213],
      [-1.076, 0.681, -0.21],
    )
    for (const x of [-1.256, -1.122, -0.957])
      box(metal, [x, 0.705, -0.218], [0.008, 0.015, 0.037], 0.003)
    tube(
      poly,
      0.018,
      [-1.249, 0.617, -0.247],
      [-1.162, 0.625, -0.28],
      [-1.163, 0.643, -0.32],
      [-1.196, 0.585, -0.375],
    )
    cyl(iron, [-1.151, 0.64, -0.273], 0.043, 0.056, 'X')
    cyl(rubber, [-1.152, 0.64, -0.273], 0.04, 0.075, 'X')
    for (let j = 0; j < 8; j++) cyl(poly, [-1.188 + 0.01 * j, 0.64, -0.273], 0.042, 0.005, 'X')
    cuff([-1.197, 0.64, -0.273], 0.043, [1, 0, 0])
    cuff([-1.107, 0.64, -0.273], 0.043, [1, 0, 0])
    cuff([-1.518, 0.599, -0.341], 0.045, [0.9, 0.31, 0.59])
    cuff([-0.924, 0.628, -0.291], 0.053, [0.55, 0.124, 0.81])
    cuff([-1.345, 0.499, -0.381], 0.053, [0.91, 0.68, 0.052])
    box(graphite, [-1.59, 0.556, -0.44], [0.034, 0.008, 0.078], 0.003)
    for (let k = 0; k < 4; k++) {
      box(graphite, [-1.69 + k * 0.046, 0.556, -0.405], [0.011, 0.009, 0.123], 0.003)
    }
    box(iron, [-1.674, 0.546, -0.488], [0.018, 0.025, 0.018], 0.003)
    box(iron, [-1.603, 0.546, -0.488], [0.018, 0.025, 0.018], 0.003)

    // Bellmouth leaning down towards the front crossmember.
    const snorkel = [
      [-1.956, 0.573, -0.121, 0.149, 0.022],
      [-1.909, 0.597, -0.117, 0.142, 0.031],
      [-1.85, 0.624, -0.145, 0.116, 0.058],
      [-1.818, 0.633, -0.179, 0.086, 0.069],
      [-1.783, 0.637, -0.212, 0.065, 0.059],
      [-1.758, 0.644, -0.245, 0.045, 0.042],
    ]
    const round = (x: number) => Math.sign(x) * Math.abs(x) ** 0.36
    const skin = (t: number, v: number) => {
      const x = mix(-1.956, -1.758, t)
      const k = (i: number) => spline(snorkel, x, i)
      const y = round(Math.cos(2 * PI * v)),
        z = round(Math.sin(2 * PI * v))
      return V(x, k(1) - k(4) * (1 - y), k(2) + k(3) * z)
    }
    patch(body, 'Airbox inlet', duct, 38, 48, skin)
    patch(body, 'Snorkel mouth', seal, 42, 3, (u, v) => skin(0, u).lerp(V(-1.955, 0.551, -0.121), v))
    patch(body, 'Airbox riser', duct, 42, 3, (u, v) => skin(1, u).lerp(V(-1.754, 0.605, -0.211), v))
    for (const x of [-1.857, -1.754]) {
      bolt(x, 0.599, -0.255, 0.006)
    }
    box(duct, [-1.721, 0.569, -0.3], [0.129, 0.071, 0.237], 0.015).rotation.y = -0.24
    box(graphite, [-1.743, 0.595, -0.346], [0.127, 0.02, 0.014], 0.004).rotation.y = -0.24
    box(graphite, [-1.712, 0.601, -0.225], [0.146, 0.023, 0.014], 0.004).rotation.y = -0.24
    label(badge('DENSO', '#464c52', '#c2c5c5'), -1.721, 0.605, -0.293, 0.066, 0.019)
  }

  function plenum() {
    const manifold = cyl(cast, [-1.125, 0.624, 0.26], 0.065, 0.55, 'X', 32, 0.052)
    manifold.scale.x = 1.11
    box(cast, [-1.126, 0.631, 0.267], [0.512, 0.104, 0.097], 0.029)
    box(cast, [-1.101, 0.684, 0.256], [0.471, 0.025, 0.048], 0.007)
    for (let k = 0; k < 6; k++) {
      const x = -1.334 + k * 0.091
      tube(cast, 0.0245, [x, 0.639, 0.271], [x, 0.615, 0.316], [x, 0.575, 0.322], [x, 0.527, 0.285])
      box(cast, [x, 0.664, 0.222], [0.032, 0.026, 0.066], 0.008)
      cyl(iron, [x, 0.662, 0.196], 0.011, 0.032, 'Z')
      const m = k % 3 === 0 ? glass : poly
      box(m, [x, 0.66, 0.18], [0.025, 0.021, 0.027], 0.004)
      tube(seal, 0.005, [x, 0.661, 0.173], [x, 0.652, 0.157], [x + 0.025, 0.634, 0.153])
    }
    cyl(cast, [-0.848, 0.625, 0.26], 0.054, 0.022, 'X', 28)
    cyl(cast, [-1.449, 0.618, 0.259], 0.052, 0.136, 'X', 28)
    box(cast, [-1.379, 0.63, 0.26], [0.035, 0.122, 0.123], 0.009)
    box(iron, [-1.36, 0.625, 0.26], [0.009, 0.117, 0.118], 0.011)
    box(cast, [-1.445, 0.652, 0.259], [0.116, 0.044, 0.082], 0.014)
    box(cast, [-1.433, 0.618, 0.309], [0.143, 0.087, 0.077], 0.01)
    cyl(iron, [-1.43, 0.627, 0.262], 0.031, 0.198, 'Z')
    cyl(dark, [-1.436, 0.623, 0.176], 0.038, 0.043, 'Z')
    for (let i = 0; i < 5; i++) cyl(graphite, [-1.436, 0.623, 0.158 + 0.004 * i], 0.039, 0.002, 'Z')
    box(graphite, [-1.435, 0.617, 0.359], [0.146, 0.093, 0.031], 0.012)
    for (const side of [-1, 1]) {
      bolt(-1.382, 0.691, 0.26 + side * 0.045, 0.005)
      for (const x of [-1.478, -1.399]) cyl(brass, [x, 0.646, 0.375], 0.005, 0.008, 'Z', 6)
    }
    const name = badge('ETCS-i', '#e2e3e6', '#181c1e', 87)
    patch(body, name.name, name, 1, 1, (u, v) =>
      V(-1.485 + 0.083 * u, 0.6745, 0.259 + (0.5 - v) * 0.027),
    )
    const fabric = mat(0xffffff, 0.1, 0.67)
    fabric.name = 'Braided charge hose'
    fabric.map = tex(160, 160, (c) => {
      c.fillStyle = '#292f33'
      c.fillRect(0, 0, 160, 160)
      for (let d = -160; d <= 320; d += 16) {
        for (const k of [-1, 1]) {
          c.beginPath()
          c.strokeStyle = k > 0 ? '#34383a' : '#1d2124'
          c.lineWidth = 5
          c.moveTo(0, d)
          c.lineTo(160, d + 160 * k)
          c.stroke()
        }
      }
    })
    fabric.map.wrapS = fabric.map.wrapT = T.RepeatWrapping
    fabric.map.repeat.set(9, 6)
    tube(
      fabric,
      0.052,
      [-1.493, 0.618, 0.259],
      [-1.549, 0.616, 0.259],
      [-1.637, 0.573, 0.259],
      [-1.691, 0.479, 0.237],
      [-1.714, 0.333, 0.164],
    )
    cuff([-1.512, 0.618, 0.259], 0.055, [1, 0.04, 0])
    for (let i = 0; i < 12; i++)
      box(
        iron,
        [
          -1.511,
          0.618 + 0.0547 * Math.cos(i * 0.077 - 0.43),
          0.259 + 0.0547 * Math.sin(i * 0.077 - 0.43),
        ],
        [0.008, 0.002, 0.0018],
      )
    for (let i = 0; i < 3; i++) bolt(-0.894 - i * 0.173, 0.696, 0.261, 0.005)

    tube(
      rubber,
      0.016,
      [-0.887, 0.68, 0.26],
      [-0.877, 0.714, 0.255],
      [-0.816, 0.74, 0.231],
      [-0.807, 0.748, 0.147],
      [-0.795, 0.742, 0.111],
      [-0.792, 0.719, 0.075],
    )
    cuff([-0.865, 0.724, 0.249], 0.0175, [0.76, 0.36, -0.41])
    tube(
      iron,
      0.007,
      [-1.262, 0.642, 0.208],
      [-1.294, 0.673, 0.183],
      [-1.276, 0.667, 0.16],
      [-1.067, 0.667, 0.152],
      [-1.021, 0.653, 0.158],
    )
    box(graphite, [-1.295, 0.648, 0.319], [0.089, 0.039, 0.047], 0.004)
    tube(
      dark,
      0.009,
      [-1.318, 0.652, 0.324],
      [-1.371, 0.659, 0.337],
      [-1.452, 0.534, 0.368],
      [-1.462, 0.486, 0.412],
    )
    cyl(iron, [-1.153, 0.546, 0.355], 0.005, 0.29)
    add(
      body,
      'Oil level hoop',
      new T.TorusGeometry(0.015, 0.004, 7, 21),
      yellow,
      -1.153,
      0.701,
      0.353,
    ).rotation.y = 0.45
    // Throttle cable crosses over the back, then follows the injector rail.
    const points: XYZ[] = [
      [-0.82, 0.621, -0.479],
      [-0.833, 0.711, -0.38],
      [-0.883, 0.766, -0.158],
      [-0.898, 0.773, 0.041],
      [-0.936, 0.719, 0.164],
      [-1.006, 0.659, 0.184],
      [-1.235, 0.676, 0.176],
      [-1.435, 0.662, 0.176],
    ]
    tube(rubber, 0.0056, ...points)
    for (let i = 0; i < 2; i++)
      sleeve(metal, [-0.852, 0.734, -0.312 + i * 0.014], 0.008, 0.012, [0.19, 0.21, -0.885])
    box(graphite, [-1.239, 0.675, 0.177], [0.019, 0.019, 0.025], 0.003)
    bolt(-1.239, 0.684, 0.177, 0.004)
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

  function battery() {
    box(iron, [-1.6, 0.318, 0.426], [0.296, 0.023, 0.215], 0.006)
    box(seal, [-1.604, 0.433, 0.422], [0.249, 0.216, 0.196], 0.009)
    box(graphite, [-1.602, 0.553, 0.422], [0.256, 0.034, 0.2], 0.005)
    box(poly, [-1.603, 0.541, 0.423], [0.258, 0.012, 0.206], 0.004)
    for (const s of [-1, 1]) {
      const z = 0.422 + s * 0.072
      const x = -1.513
      box(poly, [x, 0.566, z], [0.052, 0.018, 0.053], 0.005)
      cyl(cast, [x, 0.577, z], 0.014, 0.023)
      cyl(brass, [x, 0.589, z], 0.017, 0.012)
      cyl(metal, [x, 0.595, z], 0.009, 0.009)
      box(brass, [x + 0.014, 0.584, z], [0.018, 0.016, 0.026], 0.004)
      const cable = s === 1 ? seal : red
      tube(
        cable,
        0.007,
        [x, 0.584, z],
        [x + 0.048, 0.587, z + s * 0.011],
        [-1.423, 0.548, z + s * 0.033],
        [-1.368, 0.516, 0.493],
      )
      if (s === -1) box(red, [x, 0.6, z], [0.042, 0.021, 0.051], 0.006)
      bolt(-1.602, 0.587, 0.422 + s * 0.102, 0.005)
      cyl(iron, [-1.602, 0.448, 0.422 + 0.104 * s], 0.005, 0.285)
      box(poly, [-1.553, 0.573, 0.422 + 0.042 * s], [0.088, 0.009, 0.023], 0.004)
    }
    for (let k = 0; k < 6; k++) cyl(poly, [-1.564, 0.575, 0.357 + 0.026 * k], 0.01, 0.009, 'Y', 14)
    const print = sticker('Battery decals', 640, 304, (c) => {
      c.fillStyle = '#eceded'
      c.fillRect(0, 0, 640, 304)
      c.fillStyle = '#263748'
      c.fillRect(0, 0, 640, 38)
      c.fillStyle = '#be1923'
      c.fillRect(0, 38, 640, 13)
      c.fillStyle = 'white'
      c.font = 'bold 30px Arial'
      c.fillText('TOYOTA   •   MAINTENANCE FREE', 14, 30)
      c.fillStyle = '#1e2a37'
      c.font = 'bold 40px Arial'
      c.fillText('12 V', 422, 99)
      c.font = 'bold 25px Arial'
      c.fillText('75D23L', 422, 134)
      c.font = 'bold 28px Arial'
      c.fillText('DANGER', 14, 82)
      for (let i = 0; i < 52; i++) c.fillRect(24 + 4 * i, 94, (i % 3) + 1, 39)
      for (let i = 0; i < 9; i++) c.fillRect(21, 144 + i * 15, 245 - (i % 3) * 9, 6)
      for (let i = 0; i < 4; i++) {
        c.beginPath()
        c.fillStyle = ['#196ca2', '#b92928', '#1862ad', '#f9c62a'][i]
        c.arc(373 + 68 * i, 177, 26, 0, 2 * PI)
        c.fill()
        c.strokeStyle = 'white'
        c.lineWidth = 5
        c.moveTo(360 + i * 68, 164)
        c.lineTo(386 + i * 68, 190)
        c.stroke()
        c.fillStyle = '#25323e'
        c.fillRect(374, 217 + 15 * i, 212, 6)
      }
    })
    label(print, -1.667, 0.571, 0.422, 0.179, 0.104)
    box(iron, [-1.602, 0.582, 0.422], [0.019, 0.01, 0.219], 0.002)
    box(poly, [-1.601, 0.587, 0.422], [0.02, 0.01, 0.157], 0.003)
    label(badge('Pb  •  12V', '#1b2028', '#f6ce4f'), -1.514, 0.571, 0.422, 0.053, 0.017)
    // Fuse and relay service information under the bonnet.
    box(poly, [-1.394, 0.56, 0.464], [0.141, 0.136, 0.164], 0.013)
    box(seal, [-1.394, 0.621, 0.464], [0.151, 0.018, 0.168], 0.005)
    box(duct, [-1.394, 0.641, 0.464], [0.15, 0.031, 0.173], 0.008)
    for (const s of [-1, 1]) box(iron, [-1.394, 0.627, 0.464 + s * 0.084], [0.033, 0.016, 0.015], 0.003)
    const fuse = sticker('Fuse map', 480, 360, (c) => {
      c.fillStyle = '#303337'
      c.fillRect(0, 0, 480, 360)
      c.fillStyle = '#a0a09f'
      c.strokeStyle = '#8e9091'
      c.lineWidth = 3
      c.font = 'bold 25px Arial'
      c.fillText('RELAY  •  FUSE', 14, 34)
      const labels = [
        'EFI',
        'TRAC',
        'HORN',
        'ABS',
        'H-LP',
        'FAN',
        'AM2',
        'DOME',
        'ALT',
        'ECU',
        'TAIL',
        'RAD',
      ]
      c.font = 'bold 18px Arial'
      c.textAlign = 'center'
      labels.forEach((t, i) => {
        const x = 13 + 114 * (i % 4),
          y = 51 + 73 * Math.floor(i / 4)
        c.strokeRect(x, y, 105, 64)
        c.fillText(t, x + 52, y + 29)
        c.fillText(10 + (i % 4) * 5 + 'A', x + 52, y + 53)
      })
      for (let i = 0; i < 10; i++) c.strokeRect(15 + 45 * i, 288, 35, 49)
    })
    label(fuse, -1.394, 0.6571, 0.464, 0.12, 0.094)
  }
  function cooling() {
    tube(
      rubber,
      0.024,
      [-1.879, 0.54, 0.148],
      [-1.82, 0.578, 0.148],
      [-1.774, 0.595, 0.136],
      [-1.715, 0.602, 0.069],
      [-1.702, 0.594, -0.105],
      [-1.673, 0.588, -0.152],
    )
    tube(cast, 0.022, [-1.673, 0.588, -0.152], [-1.618, 0.584, -0.182], [-1.545, 0.552, -0.172])
    cuff([-1.822, 0.577, 0.148], 0.026, [0.85, 0.49, 0.013])
    cuff([-1.663, 0.589, -0.158], 0.025, [0.814, 0, -0.47])
    box(seal, [-1.931, 0.521, 0], [0.054, 0.104, 0.61], 0.007)
    box(graphite, [-1.945, 0.555, 0], [0.063, 0.048, 0.619], 0.005)
    for (let k = 0; k < 54; k++) {
      box(poly, [-1.916, 0.572, -0.273 + 0.0103 * k], [0.029, 0.01, 0.004], 0.0016)
    }
    for (const s of [-1, 1]) {
      box(iron, [-1.922, 0.579, s * 0.261], [0.113, 0.013, 0.044], 0.006)
      cyl(seal, [-1.884, 0.586, s * 0.261], 0.027, 0.012)
      bolt(-1.884, 0.592, s * 0.261, 0.006)
      bolt(-1.958, 0.585, s * 0.261, 0.006)
      box(iron, [-2.004, 0.56, s * 0.131], [0.037, 0.009, 0.048], 0.004)
      bolt(-2.004, 0.566, s * 0.131, 0.004)
      for (let j = 0; j < 2; j++) cyl(poly, [-1.944, 0.58, s * (0.108 + 0.137 * j)], 0.008, 0.008)
    }
    const hot = sticker('Radiator warnings', 256, 256, (c) => {
      c.fillStyle = '#a5a6a7'
      c.fillRect(0, 0, 256, 256)
      c.lineWidth = 9
      c.beginPath()
      c.arc(128, 128, 118, 0, 2 * PI)
      c.fillStyle = '#ffcd23'
      c.fill()
      c.clip()
      c.strokeStyle = '#2b2921'
      c.stroke()
      c.fillStyle = '#282522'
      c.font = 'bold 35px Arial'
      c.textAlign = 'center'
      c.fillText('CAUTION', 128, 69)
      c.fillRect(0, 78, 256, 8)
      c.font = 'bold 48px Arial'
      c.fillText('HOT', 128, 135)
      c.font = 'bold 19px Arial'
      c.fillText('NEVER OPEN', 128, 162)
      c.fillText('WHEN HOT', 128, 183)
      c.fillRect(0, 194, 256, 4)
      c.fillText('1.1', 128, 221)
    })
    cyl(cast, [-1.895, 0.595, 0.198], 0.029, 0.013, 'Y', 42)
    box(cast, [-1.895, 0.594, 0.198], [0.025, 0.01, 0.079], 0.004)
    const disk = add(body, hot.name, new T.CircleGeometry(0.027, 38), hot, -1.895, 0.602, 0.198)
    disk.rotation.set(-PI / 2, -PI / 2, 0, 'YXZ')
    label(badge('CAUTION FAN', '#131617', '#ffce22'), -1.88, 0.578, 0.087, 0.064, 0.027)
    tube(
      poly,
      0.005,
      [-1.895, 0.579, 0.198],
      [-1.927, 0.587, 0.201],
      [-1.93, 0.587, 0.283],
      [-1.86, 0.473, 0.344],
      [-1.771, 0.388, 0.423],
    )
    // Coolant overflow and washer neck.
    cyl(ivory, [-1.719, 0.459, 0.531], 0.023, 0.194)
    cyl(ivory, [-1.719, 0.556, 0.531], 0.03, 0.011)
    cap(-1.719, 0.565, 0.531, 0.028, poly)
    label(badge('WASHER', '#b8babc', '#22262b', 86), -1.719, 0.5755, 0.531, 0.041, 0.014)
  }

  function electrics() {
    const x = -1.596,
      y = 0.459,
      z = 0.211
    cyl(iron, [x, y, z], 0.073, 0.147, 'X', 24)
    cyl(copper, [x - 0.015, y, z], 0.079, 0.096, 'X', 26)
    for (const d of [-1, 1]) cyl(cast, [x + d * 0.056, y, z], 0.086, 0.021, 'X', 28)
    for (let k = 0; k < 20; k++) {
      const a = (k * PI) / 10
      const rib = box(
        cast,
        [x, y + 0.084 * Math.cos(a), z + 0.084 * Math.sin(a)],
        [0.102, 0.011, 0.01],
        0.003,
      )
      rib.rotation.x = a
    }
    cyl(iron, [x - 0.086, y, z], 0.04, 0.029, 'X', 22)
    tube(
      seal,
      0.013,
      [x - 0.09, y, z],
      [x - 0.09, 0.341, 0.1],
      [x - 0.084, 0.306, -0.074],
      [x - 0.084, 0.441, -0.247],
      [x - 0.084, 0.486, -0.227],
      [x - 0.09, 0.477, 0.207],
    )
    tube(
      poly,
      0.014,
      [-0.746, 0.685, 0.503],
      [-0.793, 0.697, 0.489],
      [-0.82, 0.705, 0.581],
      [-0.902, 0.707, 0.569],
      [-1.121, 0.668, 0.54],
      [-1.218, 0.645, 0.55],
      [-1.37, 0.568, 0.503],
    )
    for (const u of [-0.894, -0.863, -0.825]) {
      tube(
        iron,
        0.004,
        [u, 0.596, 0.465],
        [u - 0.013, 0.669, 0.456],
        [u - 0.026, 0.68, 0.427],
        [u - 0.032, 0.68, 0.389],
        [u - 0.04, 0.58, 0.347],
      )
    }
    box(poly, [-1.18, 0.669, 0.549], [0.101, 0.025, 0.051], 0.007)
    box(duct, [-1.163, 0.692, 0.549], [0.066, 0.025, 0.043], 0.004)
    for (let i = 0; i < 3; i++) {
      box(graphite, [-1.203 + 0.017 * i, 0.706, 0.549], [0.006, 0.008, 0.046], 0.001)
      tube(
        [yellow, copper, glass][i],
        0.0024,
        [-1.189 + i * 0.011, 0.701, 0.532],
        [-1.198 + i * 0.011, 0.691, 0.519],
        [-1.251 + i * 0.011, 0.658, 0.544],
      )
    }
    label(badge('DENSO', '#222627', '#d1c49a'), -1.15, 0.7055, 0.549, 0.03, 0.014)
    const cable: XYZ[] = [
      [-0.782, 0.626, 0.496],
      [-0.754, 0.738, 0.344],
      [-0.743, 0.719, 0.179],
      [-0.752, 0.71, -0.112],
      [-0.751, 0.701, -0.254],
      [-0.788, 0.681, -0.496],
    ]
    tube(seal, 0.017, ...cable)
    for (let i = 0; i < 6; i++) cyl(graphite, [-0.751, 0.712, 0.235 - 0.034 * i], 0.019, 0.012, 'Z')
    box(poly, [-0.805, 0.682, -0.253], [0.093, 0.061, 0.057], 0.009)
    box(metal, [-0.85, 0.704, -0.256], [0.041, 0.013, 0.057], 0.002)
    for (const j of [-1, 1]) bolt(-0.846, 0.713, -0.256 + 0.019 * j, 0.005)
    for (let i = 0; i < 3; i++) {
      const dz = 0.012 * i
      tube(
        rubber,
        0.004,
        [-0.867, 0.62, -0.439 - dz],
        [-0.826, 0.676, -0.417 - dz],
        [-0.829, 0.698, -0.312 - dz],
        [-0.854, 0.709, -0.277 - dz],
        [-0.843, 0.698, -0.271],
      )
      tube(
        iron,
        0.0035,
        [-0.918, 0.655, -0.279 - dz],
        [-0.936, 0.697, -0.272 - dz],
        [-0.879, 0.717, -0.261 - dz],
        [-0.865, 0.717, -0.237 - dz],
        [-0.848, 0.705, -0.248 - dz],
      )
    }
    cap(-0.91, 0.696, -0.425, 0.033)
    cyl(iron, [-1.028, 0.561, -0.49], 0.036, 0.057, 'X', 25)
    cyl(rubber, [-1.062, 0.561, -0.49], 0.032, 0.02, 'X', 28)
    cyl(brass, [-1.074, 0.561, -0.49], 0.01, 0.012, 'X', 6)
    box(iron, [-0.998, 0.552, -0.504], [0.073, 0.037, 0.097], 0.008)
    tube(
      rubber,
      0.006,
      [-1.023, 0.59, -0.49],
      [-1.03, 0.614, -0.481],
      [-1.013, 0.623, -0.454],
      [-0.987, 0.634, -0.447],
    )
    box(cast, [-0.864, 0.606, 0.448], [0.122, 0.015, 0.112], 0.003)
    for (const dx of [-0.896, -0.843]) for (const z of [0.402, 0.463]) bolt(dx, 0.614, z, 0.006)
    box(poly, [-0.855, 0.533, 0.519], [0.063, 0.097, 0.035], 0.007)
    box(graphite, [-0.858, 0.59, 0.52], [0.056, 0.02, 0.036], 0.004)
    tube(
      seal,
      0.014,
      [-0.854, 0.599, 0.518],
      [-0.826, 0.628, 0.54],
      [-0.826, 0.681, 0.569],
      [-0.882, 0.704, 0.578],
    )
    for (let i = 0; i < 4; i++)
      sleeve(graphite, [-0.825, 0.648 + 0.011 * i, 0.552 + 0.005 * i], 0.0165, 0.004, [0.1, 0.86, 0.36])
    tube(
      poly,
      0.013,
      [-1.506, 0.467, -0.334],
      [-1.407, 0.563, -0.394],
      [-1.337, 0.548, -0.423],
      [-1.292, 0.568, -0.484],
    )
    tube(
      graphite,
      0.008,
      [-1.427, 0.637, -0.482],
      [-1.45, 0.658, -0.452],
      [-1.452, 0.634, -0.421],
      [-1.426, 0.554, -0.432],
      [-1.421, 0.506, -0.432],
    )
    label(badge('EFI', '#9d9ea0', '#212327'), -1.419, 0.6525, -0.481, 0.048, 0.019)

    for (const j of [1, -1]) {
      const z = 0.489 * j
      cyl(graphite, [-1.218, 0.705, z], 0.046, 0.009, 'Y', 32, 0.042)
      cyl(poly, [-1.218, 0.713, z], 0.031, 0.009, 'Y', 26, 0.027)
      cyl(iron, [-1.218, 0.717, z], 0.013, 0.008, 'Y', 18)
      cyl(brass, [-1.218, 0.723, z], 0.01, 0.009, 'Y', 6)
      cyl(iron, [-1.218, 0.729, z], 0.005, 0.005)
      for (const x of [-1.474, -1.369, -1.108, -0.965]) {
        const y = 0.698 + (x + 1.275) * 0.113
        const a = z + j * 0.069
        box(paint, [x, y - 0.065, a], [0.062, 0.121, 0.05], 0.017)
        cyl(paint, [x, y - 0.006, a], 0.021, 0.01, 'Y', 18, 0.016)
        bolt(x, y, a, 0.005)
      }
      tube(
        graphite,
        0.006,
        [-1.156, 0.625, z],
        [-1.05, 0.646, z],
        [-0.993, 0.664, z - 0.024 * j],
        [-0.829, 0.691, z - 0.076 * j],
        [-0.79, 0.712, z - 0.136 * j],
        [-0.742, 0.719, z - 0.117 * j],
      )
    }
    box(duct, [-1.409, 0.586, -0.481], [0.101, 0.106, 0.097], 0.009)
    box(poly, [-1.409, 0.641, -0.481], [0.108, 0.022, 0.101], 0.006)
    box(seal, [-1.313, 0.538, -0.478], [0.065, 0.066, 0.071], 0.005)
    tube(rubber, 0.015, [-1.409, 0.546, -0.476], [-1.516, 0.488, -0.417], [-1.632, 0.537, -0.358])
    cap(-1.268, 0.688, 0.399, 0.037)
    tube(
      rubber,
      0.011,
      [-1.28, 0.643, 0.361],
      [-1.326, 0.608, 0.37],
      [-1.355, 0.527, 0.369],
      [-1.389, 0.502, 0.383],
    )
  }

  compartment()
  cooling()
  battery()
  electrics()
  straightSix()
  plenum()
  sequentialTurbo()
  accessories()
}
