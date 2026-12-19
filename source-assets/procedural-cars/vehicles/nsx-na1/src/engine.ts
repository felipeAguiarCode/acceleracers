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
  alloy.name = 'C30A • aluminium'
  iron.name = 'C30A • steel'
  wrinkle.name = 'Crinkle black'
  zinc.name = 'Plated fittings'
  white.name = 'Expansion tank'
  yellow.name = 'Service yellow'
  type Surface = T.Material
  const box = (m: Surface, p: XYZ, d: XYZ, r = 0) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  function cyl(m: Surface, p: XYZ, r: number, h: number, axis: 'X' | 'Y' | 'Z' = 'Y', n = 20, top = r) {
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
    cyl(iron, [1.253, 0.758, 0], 0.014, 0.864, 'Z', 24)
    const decal = mat(0xffffff, 0.1, 0.47)
    decal.name = 'C30A service labels'
    decal.map = tex(512, 160, (c) => {
      c.fillStyle = '#f2efdf'
      c.fillRect(0, 0, 512, 160)
      c.fillStyle = '#262627'
      c.font = 'bold 26px sans-serif'
      c.fillText('HONDA    |    C30A    •    3.0', 18, 33)
      for (let i = 0; i < 7; i++) {
        c.fillRect(18, 45 + i * 15, i === 4 ? 154 : 205, 6)
        c.fillRect(253, 45 + i * 15, i === 2 ? 178 : 237, 6)
      }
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
          iron,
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
      box(alloy, [0.981 + s * 0.163, 0.595, z], [0.161, 0.109, 0.393], 0.021)
      box(seal, [0.981 + s * 0.17, 0.646, z], [0.15, 0.016, 0.387], 0.006)
      box(wrinkle, [0.981 + s * 0.17, 0.688, z], [0.149, 0.083, 0.393], 0.017)
      const plate = 0.981 + s * 0.177
      box(s < 0 ? iron : wrinkle, [plate, 0.73, z], [0.074, 0.019, 0.337], 0.006)
      for (let i = 0; i < 5; i++) {
        box(s < 0 ? alloy : seal, [plate - 0.024 + i * 0.012, 0.741, z], [0.004, 0.003, 0.322])
      }
      for (const t of [-1, 1]) {
        stud(plate, 0.743, z + 0.137 * t)
        stud(plate + 0.057 * s, 0.728, z + 0.17 * t, 0.006)
      }
    }
    // Timing covers and lubrication fittings on the forward bank.
    cyl(dark, [0.753, 0.741, -0.224], 0.035, 0.033, 'Y', 14)
    box(wrinkle, [0.753, 0.76, -0.224], [0.021, 0.007, 0.055], 0.003).rotation.y = 0.49
    box(iron, [0.979, 0.399, 0.156], [0.317, 0.226, 0.211], 0.058)
    cyl(iron, [1.028, 0.438, 0.267], 0.097, 0.146, 'Z')
    for (let i = 0; i < 7; i++) cyl(alloy, [1.028, 0.438, 0.208 + i * 0.018], 0.101, 0.006, 'Z')
    cyl(dark, [1.152, 0.41, 0.347], 0.027, 0.377, 'Z')
    cyl(dark, [1.152, 0.41, -0.41], 0.027, 0.248, 'Z')
    box(wrinkle, [1.328, 0.677, -0.111], [0.13, 0.036, 0.338], 0.008)
    for (let i = 0; i < 3; i++) {
      const z = -0.111 + (i - 1) * 0.111
      for (let j = 0; j < 5; j++) box(seal, [1.294 + 0.016 * j, 0.695, z], [0.008, 0.003, 0.076], 0.001)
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
      c.font = 'bold 43px Arial, sans-serif'
      c.fillStyle = '#56595e'
      c.fillText('HONDA MOTOR CO.', 512, 286)
      c.save()
      c.translate(512, 0)
      c.scale(1.66, 1)
      c.font = '900 107px Arial, sans-serif'
      for (const [dy, ink] of [
        [8, '#515356'],
        [-4, '#868889'],
        [0, '#ffffff'],
      ] as const) {
        c.fillStyle = ink
        c.fillText('DOHC  VTEC', 0, 408 + dy, 544)
      }
      c.restore()
    })
    patch(body, 'Plenum plaque', cover, 1, 1, (u, v) =>
      V(0.979 + (0.5 - v) * 0.149, 0.808, -0.12 + (0.5 - u) * 0.299),
    )
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = 0.92 + i * 0.013
        box(alloy, [x, 0.809, -0.12 + s * 0.09], [0.004, 0.004, 0.114], 0.001)
      }
      cyl(dark, [0.993, 0.81, -0.12 + s * 0.136], 0.01, 0.005)
      cyl(iron, [0.993, 0.813, -0.12 + s * 0.136], 0.005, 0.004, 'Y', 6)
    }
    // Cast H with bright rolled perimeter, in a fixed red ceramic insert.
    const badge = mat(0xb70b12, 0.22, 0.34)
    badge.name = 'Honda red enamel'
    box(alloy, [0.944, 0.811, -0.12], [0.054, 0.007, 0.061], 0.003)
    box(badge, [0.944, 0.815, -0.12], [0.047, 0.004, 0.053], 0.002)
    for (const s of [-1, 1]) {
      box(alloy, [0.944, 0.819, -0.12 + s * 0.013], [0.041, 0.004, 0.007], 0.001).rotation.y = s * 0.081
    }
    box(alloy, [0.945, 0.819, -0.12], [0.007, 0.004, 0.029], 0.001)
  }
  function alternator() {
    const x = 1.005,
      y = 0.712
    cyl(iron, [x, y, -0.37], 0.074, 0.132, 'Z', 28)
    cyl(alloy, [x, y, -0.37], 0.081, 0.102, 'Z', 32)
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
  }
  function induction() {
    box(dark, [0.985, 0.573, 0.437], [0.326, 0.153, 0.224], 0.021)
    box(iron, [0.985, 0.643, 0.437], [0.336, 0.015, 0.23], 0.004)
    box(wrinkle, [0.978, 0.682, 0.437], [0.331, 0.076, 0.226], 0.029)
    for (let j = 0; j < 12; j++)
      box(wrinkle, [0.982, 0.719, 0.357 + 0.0145 * j], [0.271, 0.008, 0.007], 0.003)
    for (const x of [0.867, 1.065]) {
      box(iron, [x, 0.646, 0.328], [0.024, 0.033, 0.012], 0.004)
      stud(x, 0.666, 0.329, 0.005)
    }
    cyl(seal, [1.051, 0.65, 0.277], 0.057, 0.165, 'Z', 24)
    for (let j = 0; j < 9; j++) cyl(wrinkle, [1.051, 0.65, 0.209 + j * 0.013], 0.061, 0.007, 'Z', 24)
    for (const z of [0.191, 0.329]) cyl(chrome, [1.051, 0.65, z], 0.062, 0.011, 'Z', 24)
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
    stud(1.062, 0.717, 0.095)
    cyl(alloy, [1.079, 0.717, 0.14], 0.021, 0.025)
  }
  function cooling() {
    box(white, [0.697, 0.691, 0.202], [0.228, 0.153, 0.168], 0.036)
    box(white, [0.656, 0.695, 0.158], [0.129, 0.15, 0.137], 0.041).rotation.y = 0.417
    box(white, [0.697, 0.684, 0.204], [0.233, 0.015, 0.182], 0.007)
    cyl(iron, [0.717, 0.77, 0.213], 0.032, 0.019)
    cyl(dark, [0.717, 0.782, 0.213], 0.026, 0.011)
    cyl(yellow, [0.717, 0.788, 0.213], 0.018, 0.004)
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
    hose(seal, 0.006, [0.693, 0.768, 0.213], [0.61, 0.781, 0.219], [0.547, 0.743, 0.281])
    box(dark, [0.675, 0.626, 0.372], [0.161, 0.106, 0.128], 0.014)
    box(wrinkle, [0.675, 0.683, 0.372], [0.167, 0.019, 0.132], 0.005)
    for (let i = 0; i < 7; i++) box(iron, [0.63 + 0.013 * i, 0.694, 0.372], [0.003, 0.003, 0.082])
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
  compartment()
  sixCylinder()
  plenum()
  alternator()
  induction()
  cooling()
}
