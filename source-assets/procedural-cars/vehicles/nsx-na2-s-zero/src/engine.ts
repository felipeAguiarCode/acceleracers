import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  const alloy = mat(0xc1c3c6, 0.66, 0.33),
    iron = mat(0x6b6e70, 0.59, 0.43),
    wrinkle = mat(0x232528, 0.18, 0.53)
  const zinc = mat(0xb59c60, 0.68, 0.32),
    white = mat(0xe3dfce, 0.04, 0.42),
    yellow = mat(0xe4ad08, 0.11, 0.42)
  alloy.name = 'C32B • cast aluminium'
  iron.name = 'C32B • steel'
  wrinkle.name = 'Crinkle black'
  zinc.name = 'Plated fittings'
  white.name = 'Expansion tank'
  yellow.name = 'Service yellow'
  const satin = mat(0x899098, 0.77, 0.26)
  satin.name = 'C32B • fasteners and stainless manifold'
  const red = mat(0xb91517, 0.14, 0.47)
  red.name = 'Terminal caps'
  type Surface = T.Material
  const box = (m: Surface, p: XYZ, d: XYZ, r = 0) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  function cyl(
    m: Surface,
    p: XYZ,
    r: number,
    h: number,
    axis: 'X' | 'Y' | 'Z' = 'Y',
    n = 20,
    top = r,
  ) {
    const o = add(body, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') o.rotation.z = -PI / 2
    if (axis === 'Z') o.rotation.x = PI / 2
    return o
  }
  function hose(m: Surface, r: number, ...points: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      points.map((p) => V(...p)),
      r > 0.016 ? 12 : 6,
      false,
      points.length * 3,
    )
  }
  function stud(x: number, y: number, z: number, r = 0.007) {
    cyl(iron, [x, y, z], r * 1.36, 0.004)
    cyl(zinc, [x, y + 0.005, z], r, 0.008, 'Y', 6)
  }
  function label(
    name: string,
    [x, y, z]: XYZ,
    width: number,
    height: number,
    draw: (c: CanvasRenderingContext2D) => void,
    round = false,
  ) {
    const m = mat(0xffffff, 0.19, 0.44)
    m.name = name
    m.map = tex(512, 256, draw)
    if (round) m.alphaTest = 0.5
    patch(body, name, m, 1, 1, (u, v) => V(x + (0.5 - v) * height, y, z + (0.5 - u) * width))
  }
  // Orient each crimp fitting along the local tangent of its tube.
  function cable(m: Surface, r: number, points: XYZ[], clamps: number[]) {
    const curve = new T.CatmullRomCurve3(points.map((p) => V(...p)))
    add(body, m.name, new T.TubeGeometry(curve, points.length * 4, r, 8), m)
    for (const t of clamps) {
      const p = curve.getPoint(t)
      const band = cyl(satin, [p.x, p.y, p.z], r * 1.21, 0.012, 'Y', 12)
      band.quaternion.setFromUnitVectors(V(0, 1, 0), curve.getTangent(t))
    }
  }
  function compartment() {
    box(seal, [0.996, 0.242, 0], [0.996, 0.023, 1.148])
    box(dark, [0.506, 0.523, 0], [0.016, 0.584, 1.154])
    box(paint, [0.521, 0.664, 0], [0.015, 0.284, 1.141], 0.004)
    box(seal, [0.515, 0.809, 0], [0.032, 0.021, 1.153], 0.005)
    box(dark, [1.486, 0.526, 0], [0.017, 0.591, 1.154])
    box(paint, [1.476, 0.739, 0], [0.019, 0.146, 1.14], 0.004)
    box(seal, [1.477, 0.818, 0], [0.033, 0.023, 1.157], 0.005)
    for (const s of [-1, 1]) {
      box(dark, [0.996, 0.522, s * 0.571], [0.988, 0.577, 0.017])
      box(paint, [0.996, 0.727, s * 0.561], [0.948, 0.153, 0.014], 0.005)
      box(seal, [0.996, 0.807, s * 0.558], [0.974, 0.024, 0.043], 0.007)
      box(dark, [1.031, 0.382, s * 0.482], [0.881, 0.107, 0.163], 0.017)
      box(paint, [0.592, 0.642, s * 0.446], [0.139, 0.095, 0.036], 0.008).rotation.z = -0.365
      cyl(dark, [1.264, 0.537, s * 0.505], 0.091, 0.367, 'Y', 24, 0.078).scale.z = 0.741
      cyl(iron, [1.264, 0.723, s * 0.505], 0.061, 0.02)
      cyl(seal, [1.264, 0.738, s * 0.505], 0.042, 0.017)
      box(iron, [1.253, 0.751, s * 0.478], [0.065, 0.014, 0.15], 0.006)
      stud(1.253, 0.762, s * 0.516)
      stud(1.253, 0.762, s * 0.443)
      hose(
        dark,
        0.012,
        [0.541, 0.634, 0.435 * s],
        [0.724, 0.536, 0.516 * s],
        [1.044, 0.487, 0.497 * s],
        [1.363, 0.561, 0.383 * s],
        [1.471, 0.634, 0.359 * s],
      )
    }
    // Rear strut brace and the bay's original transverse bulkhead.
    cyl(satin, [1.253, 0.758, 0], 0.015, 0.864, 'Z', 24)
    for (const s of [-1, 1]) {
      cyl(iron, [1.253, 0.758, 0.421 * s], 0.0175, 0.029, 'Z', 18)
      cyl(alloy, [1.253, 0.758, 0.409 * s], 0.018, 0.004, 'Z', 18)
      cyl(satin, [1.253, 0.758, 0.441 * s], 0.017, 0.021, 'Z', 6)
      for (const z of [0.443, 0.516]) {
        cyl(dark, [1.253, 0.769, s * z], 0.0035, 0.005, 'Y', 6)
      }
    }
    for (const z of [-0.413, 0.336, 0.102, -0.055]) {
      box(iron, [0.534, 0.78, z], [0.008, 0.019, 0.03], 0.003)
      cyl(satin, [0.541, 0.78, z], 0.006, 0.012, 'X', 6)
    }
    const decal = mat(0xffffff, 0.1, 0.47)
    decal.name = 'Honda NA2 • C32B'
    decal.map = tex(512, 160, (c) => {
      c.fillStyle = '#f2efdf'
      c.fillRect(0, 0, 512, 160)
      c.fillStyle = '#262627'
      c.font = 'bold 26px sans-serif'
      c.fillText('HONDA    MOTOR    CO., LTD.', 16, 33)
      c.fillRect(16, 42, 478, 4)
      c.font = 'bold 21px monospace'
      c.fillText('E-NA2      C32B     3179 cm³    6MT', 16, 71)
      c.fillText('HONDA NSX                       1997', 16, 101)
      for (let i = 0; i < 95; i++) c.fillRect(16 + 5 * i, 112, 1 + (((i * i + i * 7) % 5) % 3), 38)
    })
    patch(body, 'Identification plate', decal, 1, 1, (u, v) =>
      V(0.53, 0.685 + 0.081 * v, -0.08 - u * 0.228),
    )
    box(yellow, [0.531, 0.672, -0.223], [0.003, 0.018, 0.116])
    box(iron, [0.548, 0.707, -0.423], [0.032, 0.065, 0.093], 0.005)
    for (let j = 0; j < 11; j++) box(alloy, [0.569, 0.707, -0.462 + 0.008 * j], [0.025, 0.057, 0.003])
  }
  function sixCylinder() {
    const center = -0.126
    box(iron, [0.981, 0.356, center], [0.335, 0.183, 0.413], 0.029)
    cyl(iron, [0.981, 0.446, center], 0.114, 0.476, 'Z', 26)
    for (const s of [-1, 1]) {
      const z = center + s * 0.012
      for (let j = -1; j <= 1; j++) {
        const dz = z + j * 0.107
        const sleeve = cyl(alloy, [0.981 + s * 0.095, 0.513, dz], 0.054, 0.236, 'Y', 16)
        sleeve.rotation.z = -s * 0.526
        hose(
          satin,
          0.023,
          [0.981 + s * 0.194, 0.562, dz],
          [0.981 + s * 0.248, 0.53, dz],
          [0.981 + s * 0.281, 0.432, dz],
          [0.981 + s * 0.236, 0.297, z + j * 0.035],
        )
        hose(
          wrinkle,
          0.036,
          [0.981 + s * 0.071, 0.744, dz],
          [0.981 + s * 0.105, 0.709, dz],
          [0.981 + s * 0.118, 0.641, dz],
          [0.981 + s * 0.161, 0.625, dz],
        )
      }
      cyl(satin, [0.981 + s * 0.237, 0.303, z], 0.048, 0.086)
      hose(
        satin,
        0.038,
        [0.981 + s * 0.237, 0.308, z],
        [0.981 + s * 0.267, 0.265, z],
        [1.125 + s * 0.03, 0.244, z + 0.218 * s],
        [1.475, 0.227, s * 0.276],
      )
      box(alloy, [0.981 + s * 0.163, 0.595, z], [0.161, 0.109, 0.393], 0.021)
      box(seal, [0.981 + s * 0.17, 0.646, z], [0.15, 0.016, 0.387], 0.006)
      box(wrinkle, [0.981 + s * 0.17, 0.688, z], [0.149, 0.083, 0.393], 0.017)
      const plate = 0.981 + s * 0.177
      box(iron, [plate, 0.73, z], [0.074, 0.019, 0.337], 0.006)
      for (let i = 0; i < 5; i++) {
        box(alloy, [plate - 0.024 + i * 0.012, 0.741, z], [0.004, 0.003, 0.322])
      }
      for (const t of [-1, 1]) {
        stud(plate, 0.743, z + 0.137 * t)
        stud(plate + 0.057 * s, 0.728, z + 0.17 * t, 0.006)
      }
      for (const x of [plate - 0.057, plate + 0.057]) {
        for (const dz of [-0.087, 0.087]) stud(x, 0.73, z + dz, 0.005)
      }
    }
    // Timing covers and lubrication fittings on the forward bank.
    cyl(dark, [0.753, 0.741, -0.224], 0.035, 0.033, 'Y', 14)
    cyl(iron, [0.753, 0.754, -0.224], 0.029, 0.007, 'Y', 24)
    box(wrinkle, [0.753, 0.76, -0.224], [0.021, 0.007, 0.055], 0.003).rotation.y = 0.49
    box(iron, [0.979, 0.399, 0.156], [0.317, 0.226, 0.211], 0.058)
    cyl(iron, [1.028, 0.438, 0.267], 0.097, 0.146, 'Z')
    for (let i = 0; i < 7; i++) cyl(alloy, [1.028, 0.438, 0.208 + i * 0.018], 0.101, 0.006, 'Z')
    cyl(dark, [1.152, 0.41, 0.347], 0.027, 0.377, 'Z')
    cyl(dark, [1.152, 0.41, -0.41], 0.027, 0.248, 'Z')
    box(wrinkle, [1.328, 0.677, -0.111], [0.13, 0.036, 0.338], 0.008)
    for (let i = 0; i < 3; i++) {
      const z = -0.111 + (i - 1) * 0.111
      for (let j = 0; j < 5; j++)
        box(seal, [1.294 + 0.016 * j, 0.695, z], [0.008, 0.003, 0.076], 0.001)
    }
    stud(1.328, 0.695, -0.167)
    stud(1.328, 0.695, -0.055)
    hose(
      yellow,
      0.004,
      [1.167, 0.662, -0.307],
      [1.164, 0.723, -0.309],
      [1.142, 0.733, -0.312],
      [1.142, 0.713, -0.314],
      [1.167, 0.706, -0.314],
    )
  }
  function plenum() {
    box(wrinkle, [0.979, 0.725, -0.12], [0.206, 0.143, 0.345], 0.029)
    for (const x of [0.881, 1.077]) {
      for (const z of [-0.262, -0.18, -0.06, 0.022]) {
        cyl(iron, [x, 0.77, z], 0.014, 0.043)
        stud(x, 0.792, z, 0.0065)
      }
    }
    box(iron, [0.979, 0.792, -0.12], [0.173, 0.019, 0.327], 0.009)
    box(alloy, [0.979, 0.799, -0.12], [0.164, 0.017, 0.317], 0.008)
    const cover = mat(0xffffff, 0.42, 0.34)
    cover.name = 'HONDA DOHC VTEC'
    cover.map = tex(1024, 512, (c) => {
      const shade = c.createLinearGradient(0, 0, 0, 512)
      shade.addColorStop(0, '#a3a7ab')
      shade.addColorStop(0.45, '#d1d4d7')
      shade.addColorStop(1, '#b2b6bd')
      c.fillStyle = shade
      c.fillRect(0, 0, 1024, 512)
      c.textAlign = 'center'
      c.font = '900 49px Arial, sans-serif'
      c.fillStyle = '#303238'
      c.fillText('HONDA MOTOR CO.', 512, 302)
      c.fillStyle = '#edf1f8'
      c.fillText('HONDA MOTOR CO.', 512, 296)
      c.save()
      c.translate(512, 0)
      c.scale(1.66, 1)
      c.font = '900 111px Arial, sans-serif'
      for (const [dy, ink] of [
        [10, '#292929'],
        [-4, '#6e6f72'],
        [0, '#ffffff'],
      ] as const) {
        c.fillStyle = ink
        c.fillText('DOHC  VTEC', 0, 438 + dy, 544)
      }
      c.restore()
    })
    patch(body, 'Plenum plaque', cover, 1, 1, (u, v) =>
      V(0.979 + (0.5 - v) * 0.149, 0.808, -0.12 + (0.5 - u) * 0.299),
    )
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = 0.916 + i * 0.011
        box(alloy, [x, 0.809, -0.12 + s * 0.09], [0.004, 0.004, 0.114], 0.001)
      }
      cyl(dark, [0.988, 0.81, -0.12 + s * 0.136], 0.01, 0.005)
      cyl(iron, [0.988, 0.813, -0.12 + s * 0.136], 0.005, 0.004, 'Y', 6)
      cyl(seal, [0.988, 0.815, -0.12 + s * 0.136], 0.0027, 0.003, 'Y', 6)
    }
    // Cast H with bright rolled perimeter, in a fixed red ceramic insert.
    const badge = mat(0xb70b12, 0.22, 0.34)
    badge.name = 'Honda red enamel'
    box(alloy, [0.944, 0.811, -0.12], [0.054, 0.007, 0.061], 0.003)
    box(badge, [0.944, 0.815, -0.12], [0.047, 0.004, 0.053], 0.002)
    for (const s of [-1, 1]) {
      box(alloy, [0.944, 0.819, -0.12 + s * 0.013], [0.041, 0.004, 0.007], 0.001).rotation.y =
        s * 0.081
    }
    box(alloy, [0.945, 0.819, -0.12], [0.007, 0.004, 0.029], 0.001)
  }
  function alternator() {
    const x = 1.005,
      y = 0.712
    cyl(iron, [x, y, -0.37], 0.074, 0.132, 'Z', 28)
    const copper = mat(0x713d22, 0.69, 0.41)
    copper.name = 'Alternator windings'
    cyl(copper, [x, y, -0.37], 0.078, 0.102, 'Z', 32)
    for (let i = 0; i < 7; i++) cyl(copper, [x, y, -0.39 + i * 0.0066], 0.08, 0.004, 'Z', 32)
    for (let i = 0; i < 5; i++) {
      const a = (2 * PI * i) / 5
      cyl(iron, [x + 0.081 * Math.cos(a), y + 0.081 * Math.sin(a), -0.37], 0.006, 0.123, 'Z', 10)
    }
    for (const s of [-1, 1]) {
      const z = -0.37 + s * 0.041
      cyl(alloy, [x, y, z], 0.083, 0.038, 'Z', 32)
      for (let i = 0; i < 27; i++) {
        const a = (i * 2 * PI) / 27
        const slot = box(
          dark,
          [x + 0.082 * Math.cos(a), y + 0.082 * Math.sin(a), z],
          [0.005, 0.012, 0.033],
          0.002,
        )
        slot.rotation.z = a
      }
    }
    cyl(iron, [x, y, -0.439], 0.055, 0.018, 'Z')
    cyl(satin, [x, y, -0.474], 0.041, 0.005, 'Z')
    cyl(dark, [x, y, -0.458], 0.037, 0.03, 'Z')
    cyl(zinc, [x, y, -0.479], 0.014, 0.019, 'Z', 6)
    cyl(iron, [0.978, 0.443, -0.451], 0.079, 0.032, 'Z')
    for (const s of [-1, 1]) {
      hose(seal, 0.007, [x + s * 0.036, y, -0.458], [0.978 + s * 0.079, 0.445, -0.458])
    }
    box(iron, [x, 0.595, -0.362], [0.097, 0.126, 0.088], 0.011)
    hose(
      seal,
      0.012,
      [0.945, 0.741, -0.341],
      [0.897, 0.767, -0.361],
      [0.772, 0.742, -0.412],
      [0.661, 0.708, -0.465],
      [0.558, 0.704, -0.431],
    )
    hose(
      dark,
      0.008,
      [0.865, 0.748, -0.035],
      [0.882, 0.773, -0.193],
      [0.845, 0.779, -0.326],
      [0.815, 0.737, -0.497],
      [0.906, 0.628, -0.521],
    )
    cyl(alloy, [0.844, 0.779, -0.33], 0.01, 0.017, 'Z')
    box(red, [0.933, 0.758, -0.334], [0.038, 0.032, 0.039], 0.009)
    box(wrinkle, [0.92, 0.759, -0.341], [0.016, 0.02, 0.031], 0.003)
    cable(
      dark,
      0.009,
      [
        [0.935, 0.754, -0.344],
        [0.91, 0.761, -0.427],
        [0.827, 0.731, -0.481],
        [0.772, 0.609, -0.482],
      ],
      [0.25, 0.58],
    )
  }
  function induction() {
    // Ribbed filter housing, flexible bellows and throttle actuator.
    box(dark, [0.997, 0.573, 0.432], [0.374, 0.153, 0.234], 0.021)
    box(iron, [0.997, 0.643, 0.432], [0.382, 0.015, 0.244], 0.004)
    box(wrinkle, [0.997, 0.682, 0.432], [0.377, 0.089, 0.236], 0.029)
    for (let j = 0; j < 12; j++)
      box(dark, [1.025, 0.727, 0.351 + 0.0145 * j], [0.247, 0.008, 0.006], 0.003)
    label('Intake resonator label', [0.861, 0.727, 0.433], 0.125, 0.041, (c) => {
      c.fillStyle = '#242327'
      c.fillRect(0, 0, 512, 256)
      c.fillStyle = '#74757c'
      c.font = '900 116px Arial'
      c.textAlign = 'center'
      c.fillText('HONDA', 256, 174)
    })
    for (const x of [0.851, 1.138]) {
      for (const z of [0.332, 0.532]) {
        cyl(wrinkle, [x, 0.703, z], 0.014, 0.044)
        stud(x, 0.724, z, 0.006)
      }
      box(iron, [x, 0.646, 0.309], [0.024, 0.033, 0.012], 0.004)
      stud(x, 0.666, 0.309, 0.005)
    }
    cyl(seal, [1.051, 0.65, 0.277], 0.057, 0.165, 'Z', 24)
    for (let j = 0; j < 7; j++) cyl(wrinkle, [1.051, 0.65, 0.209 + j * 0.013], 0.061, 0.007, 'Z', 24)
    for (const z of [0.191, 0.301]) {
      cyl(chrome, [1.051, 0.65, z], 0.062, 0.012, 'Z', 24)
      cyl(satin, [1.051, 0.711, z], 0.006, 0.034, 'X', 12)
      cyl(zinc, [1.071, 0.711, z], 0.008, 0.008, 'X', 6)
    }
    cyl(alloy, [1.051, 0.65, 0.132], 0.063, 0.115, 'Z', 24)
    box(alloy, [1.035, 0.684, 0.116], [0.12, 0.065, 0.116], 0.017)
    cyl(iron, [0.982, 0.721, 0.113], 0.021, 0.11, 'Z')
    for (let i = 0; i < 7; i++) cyl(dark, [0.982, 0.721, 0.103 + i * 0.008], 0.024, 0.005, 'Z')
    box(wrinkle, [0.983, 0.648, 0.061], [0.141, 0.112, 0.095], 0.021)
    hose(
      dark,
      0.007,
      [0.985, 0.738, 0.095],
      [0.948, 0.751, 0.045],
      [0.842, 0.774, 0.051],
      [0.788, 0.762, 0.039],
      [0.717, 0.712, -0.026],
    )
    box(iron, [0.939, 0.583, 0.26], [0.098, 0.058, 0.089], 0.01)
    cyl(satin, [0.94, 0.617, 0.26], 0.029, 0.012, 'Y', 14)
    cyl(iron, [0.94, 0.63, 0.26], 0.017, 0.019, 'Y', 8)
    cable(
      iron,
      0.006,
      [
        [0.94, 0.634, 0.26],
        [0.935, 0.679, 0.261],
        [0.875, 0.685, 0.265],
        [0.817, 0.664, 0.267],
        [0.811, 0.606, 0.24],
        [0.878, 0.538, 0.2],
      ],
      [0.19, 0.86],
    )
    cyl(dark, [0.85, 0.595, 0.177], 0.043, 0.079, 'Y', 18)
    cyl(satin, [0.85, 0.637, 0.177], 0.044, 0.01, 'Y', 18)
    stud(0.85, 0.645, 0.177, 0.012)
    cyl(alloy, [1.079, 0.717, 0.14], 0.021, 0.025)
    cyl(iron, [1.079, 0.728, 0.14], 0.017, 0.004)
    stud(1.079, 0.73, 0.14, 0.005)
    box(wrinkle, [1.136, 0.68, 0.103], [0.074, 0.059, 0.052], 0.009)
    box(iron, [1.175, 0.68, 0.104], [0.016, 0.045, 0.043], 0.003)
    cable(
      seal,
      0.007,
      [
        [1.177, 0.676, 0.105],
        [1.209, 0.683, 0.11],
        [1.225, 0.684, 0.173],
        [1.284, 0.665, 0.243],
        [1.408, 0.639, 0.254],
      ],
      [0.17, 0.56],
    )
    for (const z of [0.077, 0.165]) {
      for (const x of [1.003, 1.082]) stud(x, 0.715, z, 0.005)
    }
  }
  function cooling() {
    box(white, [0.697, 0.691, 0.202], [0.228, 0.153, 0.168], 0.036)
    box(white, [0.656, 0.695, 0.158], [0.129, 0.15, 0.137], 0.041).rotation.y = 0.417
    box(white, [0.697, 0.684, 0.204], [0.233, 0.015, 0.182], 0.007)
    cyl(iron, [0.717, 0.77, 0.213], 0.032, 0.019)
    cyl(dark, [0.717, 0.782, 0.213], 0.026, 0.011)
    cyl(yellow, [0.717, 0.788, 0.213], 0.018, 0.004)
    label(
      'Coolant pressure cap',
      [0.717, 0.7905, 0.213],
      0.039,
      0.039,
      (c) => {
        c.fillStyle = '#ffcc04'
        c.beginPath()
        c.ellipse(256, 128, 254, 127, 0, 0, 2 * PI)
        c.fill()
        c.fillStyle = '#212225'
        c.fillRect(51, 78, 410, 78)
        c.textAlign = 'center'
        c.font = 'bold 48px Arial'
        c.fillText('1.1', 256, 205)
        c.fillStyle = '#faf6e5'
        c.fillText('CAUTION', 256, 132)
      },
      true,
    )
    hose(
      alloy,
      0.015,
      [0.654, 0.678, 0.129],
      [0.652, 0.679, 0.063],
      [0.672, 0.653, 0.004],
      [0.708, 0.619, -0.027],
    )
    hose(
      wrinkle,
      0.009,
      [0.767, 0.734, 0.222],
      [0.84, 0.732, 0.235],
      [0.9, 0.696, 0.184],
      [0.947, 0.621, 0.174],
    )
    hose(
      dark,
      0.009,
      [0.709, 0.746, 0.276],
      [0.765, 0.732, 0.285],
      [0.853, 0.71, 0.207],
      [0.894, 0.659, 0.186],
      [0.865, 0.523, 0.114],
    )
    cable(
      seal,
      0.006,
      [
        [0.693, 0.768, 0.213],
        [0.61, 0.781, 0.219],
        [0.545, 0.743, 0.281],
        [0.53, 0.693, 0.307],
      ],
      [0.1, 0.85],
    )
    box(dark, [0.675, 0.626, 0.372], [0.161, 0.106, 0.128], 0.014)
    box(wrinkle, [0.675, 0.683, 0.372], [0.167, 0.019, 0.132], 0.005)
    label('Fuse and relay map', [0.675, 0.693, 0.372], 0.103, 0.127, (c) => {
      c.fillStyle = '#323136'
      c.fillRect(0, 0, 512, 256)
      c.fillStyle = '#c0bdb1'
      c.font = 'bold 23px Arial'
      c.fillText('RELAY BOX     /     NSX', 25, 28)
      c.strokeStyle = '#a5a5a9'
      c.lineWidth = 4
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) {
          c.strokeRect(23 + 119 * i, 44 + 66 * j, 104, 56)
          c.fillText(String(5 * (2 + ((j + i) % 5))) + ' A', 45 + 119 * i, 81 + 66 * j)
        }
    })
    hose(
      seal,
      0.009,
      [0.597, 0.649, 0.395],
      [0.568, 0.669, 0.479],
      [0.623, 0.713, 0.513],
      [0.803, 0.593, 0.497],
    )
    hose(
      dark,
      0.015,
      [0.654, 0.56, -0.183],
      [0.642, 0.612, -0.311],
      [0.719, 0.661, -0.445],
      [0.926, 0.576, -0.485],
      [1.114, 0.512, -0.472],
    )
  }
  function fuelAndHarness() {
    // Plated fuel lines on the rear bulkhead and the two three-injector rails.
    for (const s of [-1, 1]) {
      const x = 0.981 + s * 0.114
      cyl(satin, [x, 0.751, -0.123], 0.009, 0.354, 'Z', 10)
      for (const z of [-0.23, -0.123, -0.016]) {
        cyl(zinc, [x, 0.738, z], 0.014, 0.025, 'Y', 6)
        box(dark, [x + s * 0.014, 0.738, z], [0.028, 0.019, 0.027], 0.003)
        hose(
          seal,
          0.004,
          [x + s * 0.023, 0.738, z],
          [x + s * 0.031, 0.748, z + 0.016],
          [x + s * 0.039, 0.717, z + 0.038],
        )
      }
      cyl(zinc, [x, 0.751, -0.301], 0.014, 0.018, 'Z', 6)
      cyl(zinc, [x, 0.751, 0.054], 0.014, 0.018, 'Z', 6)
      cable(
        wrinkle,
        0.008,
        [
          [x, 0.751, -0.3],
          [x + 0.007 * s, 0.746, -0.327],
          [x + 0.038 * s, 0.692, -0.353],
          [x + 0.063 * s, 0.641, -0.41],
          [1.014, 0.574, -0.516],
        ],
        [0.29, 0.66],
      )
    }
    for (const dz of [0, 0.018]) {
      cable(
        iron,
        0.005,
        [
          [0.529, 0.723, -0.025 + dz],
          [0.575, 0.722, -0.023 + dz],
          [0.59 + dz, 0.713, -0.113],
          [0.59 + dz, 0.694, -0.317],
          [0.642, 0.687, -0.381 - dz],
          [0.747, 0.631, -0.398 - dz],
        ],
        [0.16, 0.53, 0.72],
      )
    }
    cyl(iron, [0.665, 0.669, -0.313], 0.039, 0.111)
    cyl(satin, [0.665, 0.717, -0.313], 0.042, 0.006)
    cyl(zinc, [0.665, 0.728, -0.313], 0.013, 0.016, 'Y', 6)
    cable(
      seal,
      0.009,
      [
        [0.665, 0.733, -0.313],
        [0.679, 0.747, -0.346],
        [0.776, 0.759, -0.372],
        [0.844, 0.753, -0.351],
        [0.867, 0.751, -0.3],
      ],
      [0.19, 0.84],
    )
    cable(
      iron,
      0.007,
      [
        [0.867, 0.751, 0.054],
        [0.875, 0.752, 0.082],
        [0.903, 0.751, 0.104],
        [0.961, 0.754, 0.102],
        [1.017, 0.749, 0.076],
        [1.095, 0.751, 0.054],
      ],
      [0.21, 0.68],
    )
    // Molded plugs, loom, header and a two-piece heat shield.
    for (const s of [-1, 1]) {
      const z = s * 0.367
      box(wrinkle, [1.369, 0.638, z], [0.134, 0.068, 0.143], 0.014)
      box(satin, [1.375, 0.663, z], [0.029, 0.03, 0.155], 0.007)
      box(iron, [1.31, 0.655, z], [0.035, 0.032, 0.068], 0.005)
      stud(1.375, 0.678, z, 0.008)
      cable(
        dark,
        0.015,
        [
          [1.303, 0.655, z],
          [1.251, 0.664, z],
          [1.174, 0.634, z * 0.86],
          [1.176, 0.623, z * 0.55],
          [1.145, 0.605, z * 0.37],
        ],
        [0.22, 0.72],
      )
      cable(
        seal,
        0.01,
        [
          [1.391, 0.647, z],
          [1.436, 0.705, z * 0.78],
          [1.427, 0.71, z * 0.61],
          [1.42, 0.688, z * 0.49],
          [1.362, 0.675, z * 0.42],
        ],
        [0.56, 0.82],
      )
      box(satin, [1.399, 0.611, 0.058 * s], [0.063, 0.025, 0.195], 0.005).rotation.z = 0.227
    }
    cable(
      wrinkle,
      0.012,
      [
        [0.547, 0.712, 0.441],
        [0.554, 0.722, 0.244],
        [0.564, 0.704, 0.067],
        [0.57, 0.658, -0.212],
        [0.608, 0.634, -0.403],
        [0.702, 0.577, -0.491],
      ],
      [0.26, 0.49, 0.72],
    )
    cable(
      seal,
      0.013,
      [
        [0.853, 0.637, 0.235],
        [0.874, 0.706, 0.233],
        [0.908, 0.724, 0.234],
        [0.931, 0.729, 0.187],
        [0.977, 0.689, 0.162],
      ],
      [0.33, 0.68],
    )
    for (const x of [0.591, 0.794, 1.011, 1.239, 1.411]) {
      for (const z of [-0.555, 0.555]) {
        cyl(iron, [x, 0.819, z], 0.008, 0.004, 'Y', 12)
        cyl(seal, [x, 0.821, z], 0.004, 0.003, 'Y', 6)
      }
    }
  }
  function maintenanceLid() {
    const screen = new T.Group()
    screen.name = 'Maintenance_screen'
    screen.userData.dynamic = true
    body.add(screen)
    // The glass hatch and hydraulic stays sit above this independent part.
    // A cutout weave preserves depth testing against the engine in both Three and glTF.
    const mesh = mat(0xffffff, 0.41, 0.49)
    mesh.name = 'Expanded diamond mesh'
    mesh.map = tex(256, 256, (c) => {
      const gap = 32
      for (const s of [-1, 1]) {
        for (let i = -8; i <= 16; i++) {
          const x = i * gap
          c.beginPath()
          c.moveTo(x, 0)
          c.lineTo(x + s * 256, 256)
          c.lineWidth = 4.2
          c.strokeStyle = '#11161b'
          c.stroke()
          c.lineWidth = 1.3
          c.strokeStyle = s > 0 ? '#585c62' : '#393d43'
          c.stroke()
        }
      }
    })
    mesh.map.wrapT = mesh.map.wrapS = T.RepeatWrapping
    mesh.alphaTest = 0.46
    const net = patch(screen, 'Protective diamond screen', mesh, 1, 1, (u, v) =>
      V(0.59 + v * 0.753, 0.837, (u - 0.5) * 0.936),
    )
    const uv = net.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5.25, uv.getY(i) * 6.5)
    function frame(
      x: number,
      z: number,
      w: number,
      d: number,
      h = 0.021,
      y = 0.831,
      m: T.Material = wrinkle,
    ) {
      add(screen, 'Molded lid surround', new RoundedBoxGeometry(w, h, d, 1, 0.005), m, x, y, z)
    }
    for (const s of [-1, 1]) {
      frame(0.982, 0.508 * s, 0.907, 0.088)
      frame(0.965, 0.47 * s, 0.775, 0.015, 0.009, 0.842, dark)
      frame(0.988, 0.517 * s, 0.504, 0.033, 0.01, 0.84, dark)
      frame(0.988, 0.517 * s, 0.472, 0.021, 0.006, 0.844, seal)
      frame(0.564, 0.304 * s, 0.043, 0.086, 0.013, 0.844, dark)
      frame(1.39, 0.303 * s, 0.054, 0.102, 0.013, 0.844, dark)
      for (const x of [0.568, 1.39]) {
        const z = s * (x < 1 ? 0.304 : 0.303)
        add(
          screen,
          'Quarter-turn fastener',
          new T.CylinderGeometry(0.014, 0.015, 0.005, 16),
          iron,
          x,
          0.853,
          z,
        )
        add(screen, 'Quick release', new T.BoxGeometry(0.005, 0.007, 0.024), dark, x, 0.857, z)
      }
    }
    frame(0.56, 0, 0.069, 0.93)
    frame(1.387, 0, 0.097, 0.93)
    frame(0.588, 0, 0.015, 0.943, 0.009, 0.842, dark)
    frame(1.346, 0, 0.015, 0.943, 0.009, 0.842, dark)
    frame(1.393, 0, 0.044, 0.184, 0.009, 0.844, dark)
    frame(1.393, 0, 0.03, 0.165, 0.005, 0.848, seal)
    frame(1.394, 0, 0.015, 0.143, 0.012, 0.852, iron)
    return (on: boolean) => {
      screen.visible = on
    }
  }
  compartment()
  sixCylinder()
  plenum()
  alternator()
  induction()
  cooling()
  fuelAndHarness()
  return { setScreen: maintenanceLid() }
}
