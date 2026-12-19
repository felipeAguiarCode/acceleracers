import * as T from 'three'
import { brow } from './bumper'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, bell, mat, mix, patch, PI, spline, tex, trace, V, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  const metal = mat(0xbfc2c4, 0.62, 0.36),
    iron = mat(0x727477, 0.59, 0.43),
    poly = mat(0x22262a, 0.16, 0.43)
  const enamel = mat(0x2c2f35, 0.3, 0.28),
    brass = mat(0xbaa273, 0.68, 0.36),
    ivory = mat(0xdddbcf, 0.08, 0.52),
    red = mat(0xc21514, 0.12, 0.45)
  metal.name = '6G72 • aluminium'
  iron.name = 'Turbo housings'
  poly.name = 'Air intake'
  enamel.name = 'Graphite cam cover'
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
      [-1.89, 0.612, 0.533],
      [-1.78, 0.631, 0.563],
      [-1.54, 0.673, 0.59],
      [-1.23, 0.717, 0.617],
      [-0.94, 0.745, 0.651],
      [-0.68, 0.765, 0.682],
    ]
    box(seal, [-1.271, 0.23, 0], [1.16, 0.02, 1.059])
    box(dark, [-0.773, 0.471, 0], [0.088, 0.484, 1.047], 0.015)
    box(poly, [-0.806, 0.64, 0.12], [0.063, 0.128, 0.474], 0.012)
    box(seal, [-1.893, 0.235, 0], [0.286, 0.026, 0.631])
    box(seal, [-1.951, 0.386, 0], [0.039, 0.295, 0.626])
    box(paint, [-1.993, 0.527, 0], [0.061, 0.065, 0.635], 0.009)
    box(dark, [-0.696, 0.49, 0], [0.035, 0.538, 1.337], 0.008)
    box(paint, [-0.72, 0.693, 0], [0.027, 0.148, 1.321], 0.005)
    box(seal, [-0.703, 0.763, 0], [0.041, 0.022, 1.34], 0.005)
    for (const s of [-1, 1]) {
      box(dark, [-1.872, 0.386, s * 0.313], [0.239, 0.311, 0.021])
      box(dark, [-1.86, 0.419, s * 0.423], [0.018, 0.383, 0.22], 0.004)
      box(paint, [-1.862, 0.608, s * 0.421], [0.037, 0.034, 0.234], 0.005)
      box(iron, [-1.226, 0.281, s * 0.39], [1.021, 0.094, 0.114], 0.013)
      patch(body, 'Wheelhouse liner', seal, 40, 3, (u, v) => {
        const x = mix(-1.89, -0.679, u)
        return V(x, mix(0.225, spline(rail, x), v), s * Math.min(0.628, spline(rail, x, 2)))
      })
      patch(body, 'Inner fender', paint, 42, 9, (u, v) => {
        const x = mix(-1.89, -0.679, u)
        const arch = bell(x, -1.235, 0.254)
        return V(
          x,
          mix(0.225, spline(rail, x), v),
          s * (mix(0.476, spline(rail, x, 2), v) - arch * (1 - v) * (0.061 + 0.23 * v)),
        )
      })
      patch(body, 'Apron flange', paint, 42, 1, (u, v) => {
        const x = mix(-1.89, -0.679, u)
        return V(x, spline(rail, x) - 0.019 * v, s * (spline(rail, x, 2) - 0.036 * v))
      })
      cyl(paint, [-1.191, 0.461, s * 0.489], 0.163, 0.41, 'Y', 26, 0.106).scale.z = 0.731
      cyl(paint, [-1.191, 0.664, s * 0.489], 0.101, 0.044, 'Y', 26, 0.079)
      cyl(iron, [-1.191, 0.689, s * 0.489], 0.069, 0.01, 'Y', 26)
      cyl(dark, [-1.191, 0.699, s * 0.489], 0.05, 0.014, 'Y', 26)
      cyl(poly, [-1.191, 0.708, s * 0.489], 0.034, 0.011, 'Y', 26, 0.021)
      for (let j = 0; j < 3; j++) {
        const a = (PI * 2 * j) / 3 + 0.39
        bolt(-1.191 + 0.072 * Math.cos(a), 0.688, s * (0.489 + 0.072 * Math.sin(a)))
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
      bolt(-1.993, 0.56, s * 0.222)
      bolt(-1.862, 0.626, s * 0.485)
    }

    for (const s of [-1, 1]) {
      box(seal, [-1.732, 0.398, s * 0.401], [0.159, 0.31, 0.217], 0.019)
      box(dark, [-1.811, 0.55, s * 0.399], [0.098, 0.071, 0.239], 0.013)
      box(paint, [-1.892, 0.594, s * 0.395], [0.076, 0.025, 0.161], 0.01)
      cyl(dark, [-1.889, 0.611, s * 0.342], 0.027, 0.019)
      bolt(-1.889, 0.622, s * 0.342)
      box(iron, [-1.63, 0.412, s * 0.405], [0.144, 0.218, 0.179], 0.018)
      box(poly, [-1.472, 0.444, s * 0.418], [0.227, 0.139, 0.201], 0.015)
      box(paint, [-0.948, 0.433, s * 0.443], [0.282, 0.19, 0.22], 0.019)
      box(iron, [-0.767, 0.697, s * 0.414], [0.024, 0.069, 0.145], 0.008)
      tube(
        dark,
        0.009,
        [-0.779, 0.713, s * 0.431],
        [-0.784, 0.738, s * 0.241],
        [-0.862, 0.719, s * 0.181],
        [-0.968, 0.661, s * 0.158],
      )
    }
    for (let i = 0; i < 3; i++)
      cyl(i === 0 ? iron : dark, [-0.746, 0.693 + i * 0.024, 0], 0.006, 0.978, 'Z')
    for (const s of [-1, 1]) box(brass, [-0.746, 0.717, s * 0.38], [0.018, 0.071, 0.014])
  }

  const yellow = mat(0xffbb26, 0.14, 0.41)
  yellow.name = 'Warning yellow'
  function cooling() {
    box(seal, [-1.851, 0.404, 0], [0.056, 0.318, 0.754])
    box(poly, [-1.855, 0.566, 0], [0.061, 0.035, 0.754], 0.009)
    for (const side of [-1, 1]) {
      const z = side * 0.178
      cyl(dark, [-1.796, 0.403, z], 0.163, 0.073, 'X', 32)
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4
        box(
          iron,
          [-1.757, 0.403 + 0.083 * Math.cos(a), z + 0.083 * Math.sin(a)],
          [0.012, 0.12, 0.041],
        ).rotation.x = a
      }
      cyl(poly, [-1.748, 0.403, z], 0.052, 0.031, 'X')
      box(iron, [-1.877, 0.595, z * 1.62], [0.102, 0.013, 0.051], 0.006)
      bolt(-1.899, 0.602, z * 1.62)
    }
    box(paint, [-1.922, 0.568, 0], [0.082, 0.063, 0.827], 0.006)
    // Contoured radiator deflector closes the apron up to the headlight carriers.
    patch(body, 'Radiator deflector', poly, 100, 9, (u, v) => {
      const z = 0.641 * (2 * u - 1)
      const [x, h] = brow(Math.abs(z))
      return V(mix(x + 0.003, -1.878, v), mix(h - 0.056, 0.583, v) + 0.009 * Math.sin(v * PI), z)
    })
    box(iron, [-2.153, 0.582, 0], [0.058, 0.012, 0.128], 0.005)
    box(seal, [-2.153, 0.589, 0], [0.022, 0.005, 0.062], 0.002)
    for (const s of [-1, 1]) {
      bolt(-2.153, 0.588, s * 0.05)
      box(dark, [-2.035, 0.592, s * 0.249], [0.068, 0.018, 0.36], 0.008)
      for (let j = 0; j < 6; j++) {
        box(enamel, [-2.035, 0.601, s * (0.259 + j * 0.026)], [0.052, 0.004, 0.008], 0.002)
      }
      for (const offset of [0.197, 0.402]) bolt(-2.143, 0.579, s * offset, 0.005)
      box(dark, [-1.842, 0.583, s * 0.476], [0.114, 0.057, 0.185], 0.007)
      box(poly, [-1.926, 0.591, s * 0.484], [0.116, 0.024, 0.178], 0.007)
      box(dark, [-1.191, 0.69, s * 0.588], [0.051, 0.031, 0.064], 0.007)
      bolt(-1.191, 0.706, s * 0.61)
    }
    label(badge('6G72', '#eceae7', '#191c20', 106), -2.035, 0.6016, -0.159, 0.113, 0.037)
    label(badge('WARNING', '#1a1c21', '#febc17', 106), -2.035, 0.6016, 0.159, 0.114, 0.037)

    label(badge('CAUTION', '#2a1714', '#ffa71d', 87), -1.922, 0.601, 0.189, 0.103, 0.03)
    for (let i = 0; i < 4; i++) bolt(-1.919, 0.599, [-0.392, -0.121, 0.095, 0.394][i], 0.006)
  }
  function brake() {
    cyl(dark, [-0.806, 0.565, -0.475], 0.098, 0.121, 'X', 28)
    cyl(iron, [-0.921, 0.572, -0.475], 0.024, 0.123, 'X')
    box(ivory, [-0.914, 0.633, -0.472], [0.079, 0.083, 0.067], 0.015)
    cyl(poly, [-0.914, 0.684, -0.472], 0.034, 0.022, 'Y', 16)
    for (let i = 0; i < 3; i++) {
      tube(
        iron,
        0.004,
        [-0.942 + i * 0.025, 0.57, -0.466],
        [-0.929 + i * 0.025, 0.534, -0.346],
        [-0.803, 0.573, -0.304 + i * 0.022],
        [-0.737, 0.693, -0.261 + i * 0.018],
      )
    }
    cyl(ivory, [-0.85, 0.636, -0.554], 0.029, 0.11)
    cyl(seal, [-0.85, 0.694, -0.554], 0.032, 0.027, 'Y', 14)
    tube(dark, 0.012, [-0.832, 0.63, -0.469], [-0.827, 0.689, -0.336], [-0.993, 0.673, -0.262])
  }
  // A turbine on each bank, with exhaust runners converging at the turbine inlet.
  function turbo(s: number) {
    const x = -1.283 + s * 0.352,
      z = s * 0.068 - 0.053
    cyl(iron, [x, 0.465, z - 0.058], 0.081, 0.097, 'Z', 22)
    cyl(seal, [x, 0.465, z], 0.053, 0.082, 'Z')
    add(
      body,
      'Compressor housing',
      new T.TorusGeometry(0.061, 0.025, 10, 24),
      metal,
      x,
      0.465,
      z + 0.068,
    )
    cyl(metal, [x, 0.465, z + 0.068], 0.048, 0.112, 'Z')
    for (let i = -1; i <= 1; i++) {
      tube(
        iron,
        0.023,
        [x - s * 0.129, 0.501, z + i * 0.123 - 0.059],
        [x - s * 0.062, 0.534, z + i * 0.091 - 0.068],
        [x - s * 0.035, 0.496, z + 0.019 * i - 0.069],
      )
    }
    tube(
      iron,
      0.041,
      [x, 0.428, z - 0.055],
      [x + s * 0.048, 0.399, z - 0.114],
      [x + s * 0.041, 0.308, z - 0.14],
      [x, 0.253, z - 0.141],
    )
    cyl(iron, [x, 0.524, z + 0.011], 0.026, 0.084, 'Z')
    tube(
      brass,
      0.005,
      [x, 0.532, z + 0.014],
      [x + 0.037 * s, 0.512, z + 0.032],
      [x + 0.053 * s, 0.482, z - 0.064],
    )
    tube(
      metal,
      0.033,
      [x + 0.048 * s, 0.479, z + 0.072],
      [x + 0.059 * s, 0.534, z + 0.068],
      [x, 0.563, z + 0.074],
    )
  }
  function v6() {
    box(iron, [-1.281, 0.383, 0.04], [0.311, 0.278, 0.396], 0.039)
    box(seal, [-1.285, 0.257, 0.04], [0.269, 0.082, 0.371], 0.027)
    cyl(iron, [-1.253, 0.38, -0.242], 0.123, 0.213, 'Z', 23, 0.092)
    cyl(metal, [-1.254, 0.38, -0.17], 0.136, 0.031, 'Z')
    for (const s of [-1, 1]) {
      box(metal, [-1.284 + s * 0.137, 0.478, 0.067], [0.206, 0.197, 0.427], 0.025).rotation.z = -s * 0.53
      box(iron, [-1.284 + s * 0.16, 0.537, 0.068], [0.245, 0.103, 0.44], 0.013).rotation.z = -s * 0.34
      cyl(metal, [-1.285 + s * 0.051, 0.357, 0.286], 0.091, 0.086, 'Z')
      box(seal, [-1.282 + s * 0.106, 0.465, 0.309], [0.235, 0.281, 0.062], 0.026).rotation.z = -s * 0.375
      for (const x of [0.095, 0.233]) {
        cyl(poly, [-1.282 + s * x, 0.545, 0.304], 0.077, 0.071, 'Z', 26)
        cyl(enamel, [-1.282 + s * x, 0.545, 0.341], 0.072, 0.009, 'Z', 26)
      }
      turbo(s)
    }
    box(enamel, [-1.104, 0.605, 0.064], [0.2, 0.057, 0.413], 0.014).rotation.z = -0.25
    const bank = new T.Group()
    bank.position.set(-1.451, 0.596, 0.063)
    bank.rotation.z = 0.356
    body.add(bank)
    const mark = (material: Surface, x: number, y: number, z: number, w: number, h: number) =>
      patch(bank, material.name, material, 1, 1, (u, v) => V(x + (v - 0.5) * h, y, z + (u - 0.5) * w))
    box(seal, [0, -0.033, 0], [0.232, 0.022, 0.428], 0.008, bank)
    box(enamel, [0, 0.006, 0], [0.225, 0.066, 0.42], 0.019, bank)
    for (const d of [-1, 1]) {
      box(enamel, [0.072 * d, 0.021, 0], [0.071, 0.064, 0.416], 0.023, bank)
      box(enamel, [0.072 * d, 0.047, 0], [0.048, 0.015, 0.268], 0.005, bank)
      for (let i = 0; i < 4; i++) {
        const z = -0.168 + 0.112 * i
        cyl(iron, [0.104 * d, 0.035, z], 0.012, 0.027, 'Y', 10, 0.012, bank)
        cyl(brass, [0.104 * d, 0.051, z], 0.007, 0.006, 'Y', 6, 0.007, bank)
      }
    }
    box(iron, [0, 0.037, 0], [0.086, 0.013, 0.403], 0.004, bank)
    for (let i = 0; i < 4; i++) {
      const z = -0.17 + 0.115 * i
      box(dark, [0, 0.043, z], [0.082, 0.011, 0.057], 0.005, bank)
      box(enamel, [0, 0.048, z], [0.078, 0.009, 0.048], 0.004, bank)
      for (const s of [-1, 1]) {
        cyl(iron, [0.032 * s, 0.053, z], 0.011, 0.006, 'Y', 12, 0.011, bank)
        cyl(seal, [0.032 * s, 0.056, z], 0.006, 0.004, 'Y', 6, 0.006, bank)
      }
    }
    for (const [x, z] of [
      [0.081, 0.015],
      [-0.057, -0.106],
      [-0.057, 0.136],
    ]) {
      cyl(iron, [x, 0.013, z], 0.012, 0.096, 'Z', 13, 0.012, bank)
    }
    const print = mat(0xffffff, 0.22, 0.35)
    print.name = 'MITSUBISHI • 6G72'
    print.map = tex(1024, 128, (c) => {
      c.fillStyle = '#23262c'
      c.fillRect(0, 0, 1024, 128)
      c.fillStyle = '#f5f6f8'
      for (let i = 0; i < 3; i++) {
        c.save()
        c.translate(69, 75)
        c.rotate((i * PI * 2) / 3)
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(-18, -31.2)
        c.lineTo(0, -62.4)
        c.lineTo(18, -31.2)
        c.fill()
        c.restore()
      }
      c.font = '900 113px Arial, sans-serif'
      c.textAlign = 'left'
      c.fillText('M I T S U B I S H I', 162, 106, 850)
    })
    mark(print, 0.072, 0.055, 0, 0.222, 0.035)
    mark(badge('V6   DOHC 24V', '#f7f8fa', '#23262c', 87), -0.072, 0.055, -0.021, 0.188, 0.033)
    cyl(iron, [-0.072, 0.049, 0.121], 0.035, 0.023, 'Y', 22, 0.035, bank)
    cyl(dark, [-0.072, 0.067, 0.121], 0.032, 0.02, 'Y', 14, 0.032, bank)
    for (let i = 0; i < 12; i++) {
      const a = (PI * i) / 6
      cyl(
        poly,
        [-0.072 + 0.031 * Math.cos(a), 0.068, 0.121 + 0.031 * Math.sin(a)],
        0.0035,
        0.014,
        'Y',
        7,
        0.0035,
        bank,
      )
    }
    mark(badge('O I L', '#eeeeeb', '#12151a', 112), -0.069, 0.0776, 0.121, 0.032, 0.014)
    // Black belt shroud stands proud of the rocker cover.
    box(poly, [0, 0.014, 0.245], [0.258, 0.092, 0.063], 0.021, bank)
    box(enamel, [0, 0.058, 0.244], [0.221, 0.018, 0.051], 0.008, bank)
    for (let j = 0; j < 3; j++) {
      const x = -1.515 + j * 0.055
      tube(
        dark,
        0.007,
        [x, 0.617 + 0.02 * j, -0.133],
        [x - 0.016, 0.64 + 0.009 * j, -0.175],
        [-1.372, 0.633 - 0.011 * j, -0.198],
        [-1.248, 0.664 - 0.01 * j, -0.144],
      )
      cyl(poly, [x, 0.612 + 0.019 * j, -0.151], 0.014, 0.041, 'Z', 14)
    }
    // Oil dipstick and stamped heat shield.
    tube(brass, 0.004, [-1.638, 0.426, 0.096], [-1.601, 0.533, 0.102], [-1.596, 0.574, 0.1])
    add(
      body,
      'Dipstick',
      new T.TorusGeometry(0.014, 0.003, 6, 16),
      yellow,
      -1.596,
      0.588,
      0.1,
    ).rotation.y = PI / 2
    box(iron, [-1.644, 0.536, -0.08], [0.138, 0.043, 0.231], 0.02)
    cyl(iron, [-1.639, 0.45, 0.227], 0.082, 0.157, 'Z', 26)
    for (const z of [0.165, 0.185, 0.228, 0.248, 0.269])
      cyl(metal, [-1.639, 0.45, z], 0.085, 0.009, 'Z', 24)
    cyl(dark, [-1.639, 0.45, 0.318], 0.034, 0.049, 'Z')
    box(iron, [-1.608, 0.49, 0.233], [0.086, 0.102, 0.157], 0.009)
    for (const z of [0.174, 0.29]) bolt(-1.608, 0.541, z)
    tube(
      dark,
      0.011,
      [-1.601, 0.523, 0.182],
      [-1.701, 0.541, 0.183],
      [-1.754, 0.537, 0.227],
      [-1.779, 0.451, 0.306],
    )
  }

  function manifold() {
    // Six independent intake runners flow into a common transverse collector.
    for (let j = 0; j < 6; j++) {
      const z = -0.086 + 0.052 * j
      tube(
        metal,
        0.0265,
        [-1.051, 0.693, z],
        [-1.125, 0.706, z],
        [-1.229, 0.703, z + 0.006],
        [-1.284, 0.686, z + 0.011],
        [-1.303, 0.649, z + 0.011],
        [-1.281, 0.551, z + 0.011],
      )
      cyl(iron, [-1.328, 0.618, z + 0.012], 0.012, 0.05)
      cyl(brass, [-1.328, 0.646, z + 0.012], 0.008, 0.013)
    }
    box(metal, [-1.055, 0.688, 0.047], [0.101, 0.117, 0.326], 0.04)
    box(metal, [-1.052, 0.744, 0.044], [0.067, 0.018, 0.335], 0.006)
    box(iron, [-1.052, 0.753, 0.044], [0.053, 0.004, 0.324], 0.002)
    const turboName = mat(0xffffff, 0.51, 0.37)
    turboName.name = 'ECI MULTI • TWIN TURBO'
    turboName.map = tex(1024, 128, (c) => {
      c.fillStyle = '#a6a4a2'
      c.fillRect(0, 0, 1024, 128)
      c.strokeStyle = '#e1e1e0'
      c.lineWidth = 7
      c.strokeRect(6, 6, 1012, 116)
      c.strokeRect(18, 16, 260, 96)
      for (const dy of [4, 0]) {
        c.fillStyle = dy ? '#404040' : '#f7f7f4'
        c.font = 'italic 900 82px Arial, sans-serif'
        c.fillText('ECI', 28, 94 + dy, 121)
        c.font = 'bold 46px Arial, sans-serif'
        c.fillText('MULTI', 157, 84 + dy, 104)
        c.font = 'italic 900 102px Arial, sans-serif'
        c.fillText('TWIN TURBO', 289, 102 + dy, 705)
      }
    })
    label(turboName, -1.052, 0.7555, 0.044, 0.314, 0.046)
    for (const v of [-0.009, 0.095]) {
      cyl(iron, [-1.242, 0.702, v], 0.009, 0.028)
      bolt(-1.242, 0.718, v, 0.006)
    }
    box(poly, [-1.317, 0.667, 0.055], [0.032, 0.026, 0.32], 0.005)
    cyl(iron, [-1.344, 0.644, 0.052], 0.008, 0.366, 'Z', 12)
    for (const z of [-0.098, 0.053, 0.19]) bolt(-1.316, 0.681, z, 0.005)
    cyl(metal, [-1.057, 0.685, -0.16], 0.046, 0.105, 'Z')
    box(iron, [-1.057, 0.688, -0.129], [0.097, 0.099, 0.02], 0.006)
    box(iron, [-1.057, 0.687, -0.184], [0.094, 0.094, 0.015], 0.005)
    cyl(dark, [-1.096, 0.684, -0.156], 0.025, 0.053, 'X')
    cyl(brass, [-1.125, 0.684, -0.156], 0.012, 0.017, 'X')
    tube(
      dark,
      0.005,
      [-1.124, 0.692, -0.156],
      [-1.129, 0.738, -0.159],
      [-1.055, 0.758, -0.182],
      [-0.958, 0.721, -0.152],
      [-0.761, 0.692, -0.213],
    )
    for (let i = 0; i < 3; i++) {
      const x = -1.066 + i * 0.035
      tube(
        seal,
        0.006,
        [x, 0.716, 0.189],
        [x, 0.716, 0.264],
        [x - 0.097, 0.686, 0.385],
        [x - 0.146, 0.643, 0.399],
      )
    }
  }
  function hose(m: Surface, r: number, coords: XYZ[], clamps: number[]) {
    const curve = new T.CatmullRomCurve3(coords.map((v) => V(...v)))
    add(body, m.name, new T.TubeGeometry(curve, coords.length * 4, r, 14, false), m)
    for (const t of clamps) {
      const p = curve.getPoint(t)
      const o = cyl(chrome, [p.x, p.y, p.z], r + 0.002, 0.013)
      o.quaternion.setFromUnitVectors(V(0, 1, 0), curve.getTangent(t))
      const a = V(0, 1, 0).applyQuaternion(o.quaternion)
      const d = V(0, 1, 0).addScaledVector(a, -a.y)
      if (d.lengthSq() < 0.15) d.set(0, 0, 1)
      p.addScaledVector(d.normalize(), r + 0.001)
      const tab = box(iron, [p.x, p.y, p.z], [0.017, 0.013, 0.009])
      tab.quaternion.copy(o.quaternion)
    }
  }
  function plumbing() {
    // The Y-pipe feeds the throttle body from both sides of the front valance.
    hose(
      poly,
      0.041,
      [
        [-1.057, 0.685, -0.202],
        [-1.091, 0.686, -0.252],
        [-1.177, 0.67, -0.274],
        [-1.269, 0.658, -0.274],
        [-1.342, 0.639, -0.283],
      ],
      [0.035],
    )
    for (let i = 0; i < 5; i++) {
      const z = -0.289 + i * 0.008
      tube(
        enamel,
        0.0022,
        [-1.231, 0.709, z],
        [-1.273, 0.701, z],
        [-1.328, 0.684, z],
        [-1.376, 0.652, z],
      )
    }
    for (const s of [-1, 1]) {
      const z = -0.278 + s * 0.034
      hose(
        poly,
        0.029,
        [
          [-1.296, 0.65, -0.278],
          [-1.373, 0.623, z],
          [-1.471, 0.568, z],
          [-1.572, 0.525, z],
          [-1.659, 0.499, z + s * 0.037],
        ],
        [0.256],
      )
    }
    hose(
      metal,
      0.029,
      [
        [-1.637, 0.508, -0.343],
        [-1.677, 0.47, -0.403],
        [-1.707, 0.382, -0.411],
        [-1.818, 0.343, -0.417],
      ],
      [],
    )
    hose(
      metal,
      0.029,
      [
        [-1.639, 0.508, -0.214],
        [-1.693, 0.489, -0.123],
        [-1.695, 0.49, 0.096],
        [-1.706, 0.441, 0.339],
        [-1.778, 0.387, 0.418],
      ],
      [],
    )
    // Air cleaner, meter and the two compressor suction branches.
    box(dark, [-1.393, 0.504, -0.456], [0.216, 0.172, 0.2], 0.025)
    box(poly, [-1.401, 0.588, -0.456], [0.228, 0.028, 0.204], 0.01)
    patch(body, 'Air filter housing', poly, 24, 8, (u, v) => {
      const z = mix(-0.546, -0.329, u)
      return V(-1.402 + (v - 0.5) * (0.2 - 0.082 * u), 0.599 + 0.029 * u + 0.008 * Math.sin(v * PI), z)
    })
    for (const s of [-1, 1]) {
      box(brass, [-1.405 + 0.109 * s, 0.597, -0.468], [0.018, 0.018, 0.023], 0.004)
      box(iron, [-1.415 + 0.081 * s, 0.589, -0.552], [0.022, 0.027, 0.011], 0.002)
    }
    box(dark, [-1.391, 0.577, -0.359], [0.116, 0.103, 0.088], 0.01)
    box(enamel, [-1.393, 0.632, -0.376], [0.074, 0.023, 0.061], 0.006)
    label(badge('E5T', '#13171c', '#d5d6d4'), -1.393, 0.644, -0.371, 0.04, 0.019)
    tube(dark, 0.042, [-1.392, 0.571, -0.349], [-1.348, 0.504, -0.271], [-1.221, 0.486, -0.225])
    tube(poly, 0.034, [-1.332, 0.489, -0.276], [-1.498, 0.439, -0.22], [-1.631, 0.465, -0.051])
    tube(poly, 0.034, [-1.322, 0.489, -0.265], [-1.017, 0.427, -0.225], [-0.931, 0.465, 0.117])
    hose(
      poly,
      0.025,
      [
        [-0.93, 0.562, 0.081],
        [-0.918, 0.614, 0.214],
        [-1.05, 0.667, 0.312],
        [-1.288, 0.669, 0.376],
        [-1.496, 0.577, 0.375],
        [-1.705, 0.479, 0.382],
      ],
      [0.494, 0.764],
    )
    hose(
      metal,
      0.027,
      [
        [-1.642, 0.562, -0.045],
        [-1.64, 0.549, -0.134],
        [-1.671, 0.505, -0.213],
        [-1.717, 0.364, -0.407],
      ],
      [0.574],
    )
    // Coolant filler neck with warning cap, upper hose and crossover.
    cyl(iron, [-1.272, 0.626, -0.155], 0.02, 0.132)
    cyl(metal, [-1.272, 0.693, -0.155], 0.028, 0.012)
    box(metal, [-1.272, 0.696, -0.155], [0.015, 0.008, 0.076], 0.004)
    cyl(dark, [-1.272, 0.701, -0.155], 0.022, 0.004)
    label(badge('HOT', '#212121', '#f8c225', 108), -1.272, 0.704, -0.155, 0.034, 0.012)
    tube(
      dark,
      0.005,
      [-1.266, 0.683, -0.161],
      [-1.203, 0.686, -0.179],
      [-1.17, 0.62, -0.214],
      [-1.2, 0.522, -0.223],
    )
    hose(
      poly,
      0.023,
      [
        [-1.857, 0.534, 0.124],
        [-1.791, 0.555, 0.126],
        [-1.741, 0.577, 0.112],
        [-1.704, 0.583, 0.011],
        [-1.671, 0.571, -0.045],
        [-1.592, 0.553, -0.05],
      ],
      [0.184, 0.784],
    )
    hose(
      iron,
      0.019,
      [
        [-1.836, 0.521, -0.142],
        [-1.741, 0.575, -0.144],
        [-1.659, 0.59, -0.202],
        [-1.564, 0.562, -0.228],
      ],
      [0.233],
    )
    tube(
      seal,
      0.011,
      [-1.38, 0.536, 0.29],
      [-1.5, 0.509, 0.357],
      [-1.593, 0.559, 0.348],
      [-1.723, 0.558, 0.217],
      [-1.781, 0.524, 0.123],
    )
    cyl(iron, [-1.511, 0.485, 0.378], 0.061, 0.077, 'Z', 25)
    cyl(metal, [-1.511, 0.485, 0.418], 0.043, 0.021, 'Z')
    for (let i = 0; i < 6; i++) cyl(poly, [-1.511, 0.485, 0.352 + 0.011 * i], 0.062, 0.004, 'Z', 18)
    box(enamel, [-1.403, 0.579, 0.478], [0.137, 0.094, 0.114], 0.015)
    box(iron, [-1.403, 0.627, 0.478], [0.125, 0.014, 0.102], 0.005)
    box(poly, [-1.581, 0.523, 0.461], [0.127, 0.097, 0.105], 0.009)
    box(enamel, [-1.58, 0.582, 0.462], [0.123, 0.025, 0.102], 0.007)
    hose(
      metal,
      0.014,
      [
        [-1.801, 0.483, 0.343],
        [-1.708, 0.51, 0.307],
        [-1.613, 0.56, 0.376],
        [-1.533, 0.579, 0.434],
        [-1.493, 0.602, 0.527],
        [-1.385, 0.589, 0.54],
        [-1.343, 0.567, 0.49],
      ],
      [0.239],
    )
    label(badge('E C I', '#272525', '#bcbabb'), -1.403, 0.635, 0.478, 0.079, 0.026)
    for (const a of [-1, 1]) bolt(-1.403 + a * 0.042, 0.636, 0.48, 0.005)
    for (const u of [-1, 1]) box(brass, [-1.579, 0.59, 0.462 + u * 0.048], [0.022, 0.016, 0.009])
    for (let i = 0; i < 2; i++) {
      const k = i * 0.019
      tube(
        iron,
        0.005,
        [-1.721, 0.557, -0.486 - k],
        [-1.578, 0.627, -0.544 - k],
        [-1.361, 0.659, -0.549 - k],
        [-0.975, 0.553, -0.532 - k],
        [-0.742, 0.663, -0.372 - k],
      )
    }
  }
  function electrics() {
    const diagram = mat(0xffffff, 0.18, 0.34)
    diagram.name = 'Relay diagram'
    diagram.map = tex(512, 512, (c) => {
      c.fillStyle = '#171e28'
      c.fillRect(0, 0, 512, 512)
      c.strokeStyle = c.fillStyle = '#95c8ee'
      c.lineWidth = 4
      c.strokeRect(8, 8, 496, 496)
      c.font = 'bold 28px sans-serif'
      c.fillText('FUSE  /  RELAY', 27, 42)
      for (let j = 0; j < 5; j++) {
        for (let i = 0; i < 5; i++) {
          const x = 23 + i * 94,
            y = 57 + 87 * j
          c.strokeRect(x, y, 86, 76)
          c.fillText(['15A', '20A', '10A', 'A/C', '30A'][(i + j) % 5], x + 14, y + 51)
        }
      }
    })
    box(dark, [-1.608, 0.508, -0.434], [0.164, 0.171, 0.185], 0.009)
    box(poly, [-1.609, 0.602, -0.432], [0.17, 0.021, 0.193], 0.006)
    label(diagram, -1.608, 0.613, -0.432, 0.157, 0.136)
    box(seal, [-0.918, 0.542, -0.329], [0.248, 0.199, 0.167], 0.006)
    box(poly, [-0.918, 0.647, -0.327], [0.253, 0.027, 0.172], 0.003)
    label(badge('12V   65D23L', '#141412', '#f5f5f2', 80), -0.855, 0.661, -0.353, 0.087, 0.036)
    label(badge('CAUTION', '#131317', '#f5f5f3', 90), -0.99, 0.661, -0.36, 0.072, 0.031)
    for (let i = 0; i < 6; i++) cyl(dark, [-1.01 + 0.038 * i, 0.662, -0.324], 0.014, 0.005, 'Y', 16)
    box(iron, [-0.915, 0.67, -0.327], [0.028, 0.012, 0.199], 0.002)
    for (const s of [-1, 1]) {
      bolt(-0.915, 0.675, -0.327 + 0.093 * s, 0.007)
      const x = -0.913 + s * 0.106
      cyl(metal, [x, 0.672, -0.297], 0.014, 0.023)
      const a = s < 0 ? red : dark
      tube(a, 0.009, [x, 0.684, -0.297], [x + s * 0.032, 0.683, -0.297], [x + s * 0.074, 0.637, -0.352])
      tube(
        seal,
        0.009,
        [x + s * 0.074, 0.637, -0.352],
        [x + s * 0.136, 0.529, -0.339],
        [x + s * 0.134, 0.468, -0.411],
      )
      if (s < 0) {
        cyl(red, [x, 0.685, -0.297], 0.023, 0.025)
        box(red, [x - 0.022, 0.683, -0.297], [0.037, 0.023, 0.031], 0.008)
        box(ivory, [x, 0.698, -0.297], [0.022, 0.002, 0.005])
        box(ivory, [x, 0.698, -0.297], [0.005, 0.002, 0.022])
      }
    }
    box(ivory, [-0.939, 0.565, 0.464], [0.125, 0.141, 0.125], 0.018)
    cyl(ivory, [-0.941, 0.64, 0.459], 0.044, 0.038)
    cyl(poly, [-0.941, 0.664, 0.459], 0.046, 0.022, 'Y', 18)
    box(seal, [-0.941, 0.678, 0.459], [0.014, 0.014, 0.073], 0.003)
    tube(
      poly,
      0.011,
      [-0.925, 0.613, 0.416],
      [-0.898, 0.637, 0.354],
      [-1.076, 0.689, 0.324],
      [-1.105, 0.588, 0.274],
    )
    for (let i = 0; i < 2; i++) {
      tube(
        dark,
        0.009,
        [-0.755, 0.719 - i * 0.024, -0.235],
        [-0.831, 0.735 - i * 0.03, -0.119],
        [-0.947, 0.744 - i * 0.029, 0.198],
        [-1.108, 0.684 - i * 0.019, 0.287],
        [-1.227, 0.671 - i * 0.021, 0.257],
      )
    }
  }
  compartment()
  cooling()
  brake()
  v6()
  manifold()
  plumbing()
  electrics()
}
