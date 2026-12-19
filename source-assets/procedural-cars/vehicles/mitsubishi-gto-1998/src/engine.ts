import * as T from 'three'
import { brow } from './bumper'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, bell, mat, mix, patch, PI, spline, tex, trace, V, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  const metal = mat(0xbfc2c4, 0.62, 0.36),
    iron = mat(0x727477, 0.59, 0.43),
    poly = mat(0x22262a, 0.16, 0.43)
  const enamel = mat(0x28282a, 0.24, 0.388),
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
  // A fine cast surface across the aluminium plenum, and the rougher
  // stippled black paint used on the two rocker covers.
  function powdered(name: string, base: number, rough: number) {
    const coat = mat(base, 0.497, rough)
    coat.name = name
    let seed = 723
    coat.map = tex(256, 256, (c) => {
      const pixels = c.createImageData(256, 256)
      for (let i = 0; i < pixels.data.length; i += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const a = 180 + (seed >>> 26)
        pixels.data[i] = a
        pixels.data[i + 1] = a
        pixels.data[i + 2] = a
        pixels.data[i + 3] = 255
      }
      c.putImageData(pixels, 0, 0)
    })
    coat.map.wrapS = coat.map.wrapT = T.RepeatWrapping
    return coat
  }
  const aluminium = powdered('Cast aluminium plenum', 0xdedbd7, 0.427)
  const plugs = powdered('Ignition shield', 0x686869, 0.39)
  const rubber = mat(0x35363a, 0.12, 0.57)
  rubber.name = 'Reinforced rubber hoses'
  const blue = mat(0x145980, 0.2, 0.36)
  blue.name = 'Throttle sensors'
  const lead = mat(0x414045, 0.13, 0.55)
  lead.name = 'Ignition leads'
  const recess = mat(0x22252a, 0.295, 0.518)
  recess.name = 'Recessed bolts'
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
    patch(body, 'Radiator deflector', paint, 100, 9, (u, v) => {
      const z = 0.641 * (2 * u - 1)
      const [x, h] = brow(Math.abs(z))
      return V(mix(x + 0.003, -1.878, v), mix(h - 0.056, 0.583, v) + 0.009 * Math.sin(v * PI), z)
    })
    // Radiator crossmember, rubber buffers, fan warnings and the latch.
    box(poly, [-1.911, 0.601, 0], [0.069, 0.029, 0.872], 0.011)
    box(dark, [-1.921, 0.617, 0], [0.018, 0.006, 0.818], 0.003)
    box(iron, [-2.153, 0.582, 0], [0.058, 0.012, 0.164], 0.005)
    box(seal, [-2.153, 0.589, 0], [0.036, 0.005, 0.062], 0.002)
    for (const s of [-1, 1]) {
      box(dark, [-2.107, 0.59, 0.068 * s], [0.116, 0.013, 0.024], 0.004)
      box(iron, [-2.058, 0.584, 0.068 * s], [0.033, 0.009, 0.024], 0.004)
      bolt(-2.057, 0.599, s * 0.068, 0.006)
      bolt(-2.153, 0.588, s * 0.064)
      for (const offset of [0.22, 0.402]) bolt(-2.136, 0.574, s * offset, 0.005)
      box(dark, [-1.842, 0.583, s * 0.476], [0.114, 0.057, 0.185], 0.007)
      box(poly, [-1.926, 0.591, s * 0.484], [0.116, 0.024, 0.178], 0.007)
      box(dark, [-1.191, 0.69, s * 0.588], [0.051, 0.031, 0.064], 0.007)
      bolt(-1.191, 0.706, s * 0.61)
      cyl(seal, [-2.048, 0.59, s * 0.371], 0.019, 0.019)
      cyl(poly, [-2.048, 0.604, s * 0.371], 0.015, 0.01)
      cyl(dark, [-1.917, 0.619, s * 0.365], 0.036, 0.014)
      bolt(-1.917, 0.626, s * 0.365)
      cyl(iron, [-1.918, 0.621, s * 0.396], 0.01, 0.01)
      for (let j = 0; j < 2; j++) bolt(-1.192 + 0.082 * s, 0.721, 0.585 * s - j * 0.008 * s, 0.004)
      box(iron, [-1.192 + 0.082 * s, 0.713, 0.584 * s], [0.056, 0.012, 0.037], 0.005)
      for (let j = 0; j < 3; j++) {
        for (const dx of [-0.004, 0.004]) {
          box(
            poly,
            [-1.798 + dx, 0.594, s * (0.071 + j * 0.086)],
            [0.087, 0.007, 0.008],
            0.001,
          ).rotation.z = 0.17
        }
      }
    }
    const caution = mat(0xffffff, 0.07, 0.4)
    caution.name = 'Cooling fan caution'
    caution.map = tex(448, 160, (c) => {
      c.fillStyle = '#f6bc23'
      c.fillRect(0, 0, 448, 160)
      c.fillStyle = '#141618'
      c.font = 'bold 54px sans-serif'
      c.fillText('⚠  CAUTION', 12, 59, 422)
      c.font = 'bold 31px sans-serif'
      c.fillText('ELECTRIC COOLING FAN', 15, 102, 415)
      c.fillText('KEEP HANDS CLEAR', 15, 141, 415)
    })
    for (const z of [-0.199, -0.089]) {
      box(poly, [-1.787, 0.594, z], [0.047, 0.028, 0.099], 0.005)
      label(caution, -1.787, 0.6085, z, 0.084, 0.031)
    }
    box(recess, [-2.09, 0.585, 0], [0.119, 0.021, 0.153], 0.006)
    box(dark, [-2.143, 0.596, 0.008], [0.025, 0.019, 0.062], 0.003)
    box(iron, [-2.082, 0.584, 0.04], [0.009, 0.015, 0.062], 0.003)
    tube(
      iron,
      0.005,
      [-2.144, 0.603, 0.013],
      [-2.14, 0.605, 0.035],
      [-2.106, 0.596, 0.025],
      [-2.084, 0.591, 0.021],
    )
    for (let j = 0; j < 22; j++) {
      const x = -2.145 + 0.0036 * j
      const y = 0.602 - 0.0002 * j
      cyl(brass, [x, y, 0.008], 0.005, 0.0026, 'X', 8)
      cyl(iron, [x, y, 0.008], 0.004, 0.005, 'X', 8)
    }
    label(badge('R134a   •   HFC', '#181c1c', '#f9f7e6', 72), -2.034, 0.599, -0.229, 0.115, 0.031)
    box(paint, [-2.034, 0.592, -0.229], [0.043, 0.013, 0.126], 0.004)
    label(badge('6G72', '#eceae7', '#191c20', 106), -1.909, 0.6175, 0.193, 0.071, 0.021)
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
    box(plugs, [0, 0.037, 0], [0.086, 0.013, 0.403], 0.004, bank)
    for (let i = 0; i < 4; i++) {
      const z = -0.17 + 0.115 * i
      box(dark, [0, 0.043, z], [0.082, 0.011, 0.057], 0.005, bank)
      box(plugs, [0, 0.048, z], [0.078, 0.009, 0.048], 0.004, bank)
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
      c.clearRect(0, 0, 1024, 128)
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
    print.alphaTest = 0.5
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
    const barcode = mat(0xffffff, 0.02, 0.55)
    barcode.name = 'Timing cover label'
    barcode.map = tex(128, 512, (c) => {
      c.fillStyle = '#dedfdc'
      c.fillRect(0, 0, 128, 512)
      c.fillStyle = '#121212'
      for (let i = 0; i < 59; i++) c.fillRect(15, 12 + 7 * i, 98, 2 + ((i * i) % 5))
      c.font = 'bold 39px Arial'
      c.fillText('6G72', 10, 487, 109)
    })
    mark(barcode, 0.051, 0.0676, 0.244, 0.018, 0.07)
    for (let j = 0; j < 4; j++) {
      const x = -1.519 + j * 0.048
      tube(
        lead,
        0.006,
        [x, 0.617 + 0.02 * j, -0.133],
        [x - 0.016, 0.64 + 0.009 * j, -0.175],
        [-1.372, 0.633 - 0.011 * j, -0.198],
        [-1.248, 0.664 - 0.01 * j, -0.144],
      )
      cyl(lead, [x, 0.612 + 0.017 * j, -0.151], 0.012, 0.039, 'Z', 14)
      cyl(dark, [x, 0.612 + 0.017 * j, -0.14], 0.015, 0.005, 'Z', 16)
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
    // The transverse plenum feeds six runners, joined at the stud bosses.
    const cross = (a: number) => Math.sign(a) * Math.abs(a) ** 0.657
    for (let j = 0; j < 6; j++) {
      const z = -0.086 + 0.052 * j
      const path = new T.CatmullRomCurve3([
        V(-1.051, 0.693, z),
        V(-1.125, 0.706, z),
        V(-1.229, 0.704, z + 0.006),
        V(-1.284, 0.686, z + 0.011),
        V(-1.303, 0.649, z + 0.011),
        V(-1.281, 0.551, z + 0.011),
      ])
      patch(body, 'V6 induction runner', aluminium, 24, 38, (u, t) => {
        const a = u * 2 * PI
        const d = path.getTangent(t)
        return path
          .getPoint(t)
          .add(
            V(d.y, -d.x, 0)
              .normalize()
              .multiplyScalar(0.033 * cross(Math.sin(a))),
          )
          .add(V(0, 0, 0.0263 * cross(Math.cos(a))))
      })
      cyl(iron, [-1.328, 0.618, z + 0.012], 0.012, 0.05)
      cyl(brass, [-1.328, 0.646, z + 0.012], 0.008, 0.013)
    }
    box(aluminium, [-1.06, 0.688, 0.047], [0.115, 0.113, 0.326], 0.033)
    box(aluminium, [-1.052, 0.738, 0.044], [0.087, 0.024, 0.327], 0.005)
    const turboName = mat(0xffffff, 0.496, 0.396)
    turboName.name = 'ECI MULTI • TWIN TURBO'
    turboName.map = tex(1024, 210, (c) => {
      c.fillStyle = '#9e9e9d'
      c.fillRect(0, 0, 1024, 210)
      c.strokeStyle = '#d4d4d2'
      c.lineWidth = 6
      c.strokeRect(5, 5, 1014, 200)
      c.strokeRect(19, 49, 304, 121)
      for (const d of [5, -2, 0]) {
        c.fillStyle = d > 0 ? '#474649' : d === 0 ? '#c4c3c2' : '#f9f8f3'
        c.font = 'italic 900 98px Arial,sans-serif'
        c.fillText('ECI', 28, 141 + d, 125)
        c.font = 'bold 51px Arial,sans-serif'
        c.fillText('MULTI', 164, 131 + d, 145)
        c.font = 'italic 900 102px Arial,sans-serif'
        c.fillText('TWIN TURBO', 345, 106 + d, 648)
        c.font = 'bold 75px Arial,sans-serif'
        c.fillText('I N T E R C O O L E R', 346, 183 + d, 640)
      }
    })
    label(turboName, -1.052, 0.7506, 0.044, 0.314, 0.065)
    for (const v of [-0.003, 0.101]) {
      cyl(aluminium, [-1.241, 0.689, v], 0.017, 0.087)
      cyl(recess, [-1.241, 0.735, v], 0.01, 0.009, 'Y', 6)
      cyl(brass, [-1.241, 0.741, v], 0.006, 0.004, 'Y', 6)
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
        rubber,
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
      rubber,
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
      rubber,
      0.027,
      [
        [-1.642, 0.562, -0.045],
        [-1.64, 0.549, -0.134],
        [-1.671, 0.505, -0.213],
        [-1.717, 0.364, -0.407],
      ],
      [0.574],
    )
    const clean = mat(0xffffff, 0.09, 0.5)
    clean.name = 'Airbox specification'
    clean.map = tex(512, 224, (c) => {
      c.fillStyle = '#d5d7d3'
      c.fillRect(0, 0, 512, 224)
      c.fillStyle = '#2b3033'
      c.font = '900 38px Arial'
      c.fillText('6G72   ECI-MULTI', 17, 48)
      c.fillRect(14, 59, 484, 3)
      c.font = 'bold 23px Arial'
      c.fillText('MITSUBISHI MOTORS CORPORATION', 17, 94)
      for (let i = 0; i < 6; i++) c.fillRect(17, 111 + 17 * i, i === 5 ? 278 : 470, 8)
    })
    patch(body, 'Air cleaner schedule', clean, 12, 8, (u, v) => {
      const z = mix(-0.517, -0.412, u),
        t = (z + 0.546) / 0.217
      const h = 0.6 + 0.029 * t + 0.008 * Math.sin(PI * (0.5 + ((v - 0.5) * 0.058) / (0.2 - 0.082 * t)))
      return V(-1.402 + 0.058 * (v - 0.5), h, z)
    })
    // Coolant filler neck with warning cap, upper hose and crossover.
    cyl(iron, [-1.272, 0.626, -0.155], 0.02, 0.132)
    cyl(metal, [-1.272, 0.693, -0.155], 0.028, 0.012)
    box(metal, [-1.272, 0.696, -0.155], [0.015, 0.008, 0.076], 0.004)
    cyl(dark, [-1.272, 0.701, -0.155], 0.022, 0.004)
    const hot = mat(0xffffff, 0.14, 0.365)
    hot.name = 'Radiator pressure cap'
    hot.alphaTest = 0.5
    hot.map = tex(256, 256, (c) => {
      c.fillStyle = '#fdc42b'
      c.beginPath()
      c.arc(128, 128, 124, 0, 2 * PI)
      c.fill()
      c.textAlign = 'center'
      c.fillStyle = '#141414'
      c.font = '900 45px sans-serif'
      c.fillText('1.1', 128, 67)
      c.font = 'bold 37px sans-serif'
      c.fillText('CAUTION', 128, 116)
      c.font = '900 30px sans-serif'
      c.fillText('HOT  •  熱', 128, 156)
      c.font = 'bold 24px sans-serif'
      c.fillText('DANGER', 128, 192)
    })
    label(hot, -1.272, 0.704, -0.155, 0.042, 0.042)

    tube(
      dark,
      0.005,
      [-1.266, 0.683, -0.161],
      [-1.203, 0.686, -0.179],
      [-1.17, 0.62, -0.214],
      [-1.2, 0.522, -0.223],
    )
    hose(
      rubber,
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
  function ancillarySystems() {
    // Three-position vacuum solenoid block on the throttle-body flange.
    box(metal, [-1.154, 0.684, -0.139], [0.121, 0.049, 0.062], 0.004)
    for (let i = 0; i < 3; i++) {
      const x = -1.125 - i * 0.034
      box(iron, [x, 0.716, -0.138], [0.028, 0.046, 0.046], 0.004)
      box(recess, [x, 0.731, -0.153], [0.022, 0.018, 0.03], 0.003)
      box(blue, [x, 0.731, -0.174], [0.023, 0.018, 0.019], 0.003)
      box(poly, [x, 0.731, -0.188], [0.022, 0.015, 0.013], 0.003)
      tube(
        lead,
        0.004,
        [x, 0.732, -0.189],
        [x, 0.72, -0.214],
        [x + 0.062, 0.723, -0.211],
        [x + 0.103, 0.713, -0.19],
      )
      bolt(x, 0.738, -0.124, 0.004)
    }
    for (let i = 0; i < 3; i++) {
      const x = -1.11 - i * 0.053
      tube(
        poly,
        0.004,
        [x, 0.712, 0.2],
        [x, 0.726, 0.231],
        [x - 0.041, 0.705, 0.27],
        [x - 0.106, 0.633, 0.286],
      )
      cyl(brass, [x, 0.714, 0.21], 0.006, 0.018, 'Z', 10)
    }
    // A restrained accelerator cable crosses the casting, under the hood insulation.
    tube(
      poly,
      0.0056,
      [-0.74, 0.71, 0.105],
      [-0.837, 0.748, 0.281],
      [-1.025, 0.743, 0.354],
      [-1.17, 0.729, 0.299],
      [-1.21, 0.754, 0.148],
      [-1.225, 0.751, 0.002],
      [-1.295, 0.741, -0.181],
      [-1.327, 0.699, -0.334],
      [-1.271, 0.673, -0.458],
      [-1.089, 0.698, -0.523],
      [-0.935, 0.71, -0.362],
      [-0.776, 0.722, -0.25],
    )
    for (const z of [-0.003, 0.101]) {
      const x = -1.223 + z * 0.09
      box(dark, [x, 0.751, z], [0.023, 0.017, 0.01], 0.002)
      box(iron, [x - 0.009, 0.74, z], [0.026, 0.007, 0.008])
    }
    for (const z of [-0.06, 0.044, 0.148]) {
      box(iron, [-1.345, 0.657, z], [0.029, 0.035, 0.039], 0.004)
      box(poly, [-1.367, 0.656, z], [0.026, 0.019, 0.021], 0.004)
      box(brass, [-1.363, 0.668, z], [0.004, 0.004, 0.019])
      tube(
        lead,
        0.004,
        [-1.373, 0.654, z],
        [-1.37, 0.678, z - 0.013],
        [-1.346, 0.684, z - 0.027],
        [-1.326, 0.672, z - 0.025],
      )
    }
    // Compressor pressure relief, vacuum reference, and feed.
    cyl(iron, [-1.398, 0.578, -0.216], 0.021, 0.076)
    cyl(poly, [-1.398, 0.62, -0.216], 0.032, 0.021, 'Y', 24, 0.025)
    cyl(iron, [-1.398, 0.634, -0.216], 0.019, 0.008)
    tube(
      lead,
      0.004,
      [-1.398, 0.638, -0.216],
      [-1.356, 0.679, -0.204],
      [-1.306, 0.699, -0.191],
      [-1.228, 0.718, -0.194],
      [-1.192, 0.726, -0.181],
    )
    tube(
      rubber,
      0.012,
      [-1.392, 0.601, -0.225],
      [-1.477, 0.599, -0.207],
      [-1.538, 0.592, -0.209],
      [-1.594, 0.581, -0.257],
      [-1.597, 0.54, -0.301],
    )
    hose(
      rubber,
      0.022,
      [
        [-1.694, 0.568, 0.019],
        [-1.698, 0.584, 0.078],
        [-1.66, 0.577, 0.215],
        [-1.613, 0.555, 0.328],
        [-1.562, 0.521, 0.393],
      ],
      [0.102, 0.642],
    )
    box(metal, [-1.655, 0.532, 0.043], [0.126, 0.042, 0.282], 0.017)
    // Small expansion bottle tucked below the front left light shelf.
    box(ivory, [-1.761, 0.499, -0.311], [0.153, 0.158, 0.08], 0.02)
    cyl(ivory, [-1.738, 0.588, -0.318], 0.026, 0.037)
    cyl(ivory, [-1.738, 0.608, -0.318], 0.03, 0.013)
    tube(
      lead,
      0.006,
      [-1.736, 0.614, -0.319],
      [-1.711, 0.626, -0.338],
      [-1.68, 0.596, -0.333],
      [-1.619, 0.602, -0.284],
      [-1.59, 0.602, -0.194],
      [-1.539, 0.66, -0.187],
      [-1.392, 0.681, -0.192],
      [-1.272, 0.692, -0.175],
    )
    tube(
      seal,
      0.009,
      [-1.892, 0.61, -0.412],
      [-1.824, 0.614, -0.411],
      [-1.758, 0.616, -0.344],
      [-1.74, 0.613, -0.326],
    )
    for (let i = 0; i < 4; i++) {
      const d = 0.012 * i
      tube(
        iron,
        0.003,
        [-1.622, 0.57, -0.525 - d],
        [-1.517, 0.622, -0.531 - d],
        [-1.275, 0.647, -0.531 - d],
        [-1.236, 0.624, -0.485 - d],
        [-1.237, 0.497, -0.389 - d],
      )
      box(poly, [-1.395, 0.643, -0.539 - d], [0.015, 0.026, 0.013])
    }
    // Reinforced hard line and high-pressure service port.
    hose(
      metal,
      0.009,
      [
        [-0.958, 0.577, 0.445],
        [-1.044, 0.716, 0.441],
        [-1.093, 0.73, 0.432],
        [-1.17, 0.715, 0.36],
        [-1.251, 0.686, 0.39],
        [-1.283, 0.672, 0.485],
        [-1.39, 0.636, 0.564],
        [-1.573, 0.55, 0.537],
      ],
      [0.819],
    )
    cyl(metal, [-1.311, 0.672, 0.515], 0.009, 0.043)
    cyl(blue, [-1.311, 0.699, 0.515], 0.012, 0.014, 'Y', 12)
    for (let j = 0; j < 2; j++) {
      const dx = 0.036 * j
      box(poly, [-1.564 + dx, 0.607, 0.436], [0.024, 0.036, 0.028], 0.005)
      tube(
        rubber,
        0.005,
        [-1.573 + dx, 0.614, 0.434],
        [-1.55 + dx, 0.616, 0.437],
        [-1.511 + dx, 0.601, 0.46],
        [-1.458 + dx, 0.581, 0.484],
      )
    }
  }
  function electrics() {
    const diagram = mat(0xffffff, 0.18, 0.34)
    diagram.name = 'Relay diagram'
    diagram.map = tex(512, 512, (c) => {
      c.fillStyle = '#171e28'
      c.fillRect(0, 0, 512, 512)
      c.strokeStyle = c.fillStyle = '#b0d0e3'
      c.lineWidth = 4
      c.strokeRect(8, 8, 496, 496)
      c.font = 'bold 28px sans-serif'
      c.fillText('FUSE', 18, 46)
      c.fillText('RELAY', 304, 46)
      c.strokeRect(294, 10, 1, 492)
      c.font = 'bold 19px sans-serif'
      const circuits = [
        'ROOM',
        'HORN',
        'RADIO',
        'A/C',
        'TAIL',
        'ABS',
        'ECI',
        'HEAD',
        'STOP',
        'FAN',
        'FOG',
        'IGN',
        'DOOR',
        'LAMP',
        'TURN',
      ]
      for (let i = 0; i < circuits.length; i++) {
        const j = i % 5
        const x = 18 + 90 * Math.floor(i / 5),
          y = 61 + 88 * j
        c.strokeRect(x, y, 84, 81)
        c.fillText(circuits[i], x + 6, y + 25)
        c.fillText(['15A', '20A', '10A', '25A', '30A'][j], x + 6, y + 65)
        c.fillRect(x + 4, y + 32, 76, 3)
      }
      c.font = 'bold 16px sans-serif'
      for (let i = 0; i < 8; i++) {
        const x = 306 + (i % 2) * 96,
          y = 61 + 108 * Math.floor(i / 2)
        c.strokeRect(x, y, 91, 103)
        c.fillText(circuits[4 + i], x + 9, y + 80)
        c.fillRect(x + 18, y + 22, 22, 6)
        c.fillRect(x + 29, y + 44, 22, 6)
        c.fillRect(x + 62, y + 27, 6, 19)
      }
    })
    box(dark, [-1.608, 0.508, -0.434], [0.164, 0.171, 0.185], 0.009)
    box(poly, [-1.609, 0.602, -0.432], [0.17, 0.021, 0.193], 0.006)
    box(poly, [-1.716, 0.559, -0.379], [0.078, 0.105, 0.077], 0.007)
    const relay = mat(0xffffff, 0.06, 0.431)
    relay.name = 'Fuse schedule'
    relay.map = tex(256, 256, (c) => {
      c.fillStyle = '#2c3541'
      c.fillRect(0, 0, 256, 256)
      c.strokeStyle = c.fillStyle = '#c5d4df'
      c.lineWidth = 4
      c.font = 'bold 23px sans-serif'
      c.strokeRect(6, 6, 244, 244)
      for (let i = 0; i < 3; i++) {
        const x = 19 + 75 * i
        c.strokeRect(x, 20, 66, 143)
        c.fillText(['4WS', 'ECS', 'ABS'][i], x + 7, 82)
        c.fillText(['30A', '10A', '50A'][i], x + 7, 114)
      }
      c.fillText('FUSIBLE     LINK', 31, 216)
    })
    label(relay, -1.716, 0.612, -0.379, 0.067, 0.067)
    for (let i = 0; i < 4; i++) box(iron, [-1.6, 0.59, -0.533 + i * 0.004], [0.038, 0.012, 0.003])
    label(diagram, -1.608, 0.613, -0.432, 0.157, 0.136)
    box(seal, [-0.918, 0.542, -0.329], [0.248, 0.199, 0.167], 0.006)
    box(poly, [-0.918, 0.647, -0.327], [0.253, 0.027, 0.172], 0.003)
    const battery = mat(0xffffff, 0.067, 0.43)
    battery.name = 'Battery service marks'
    battery.map = tex(384, 256, (c) => {
      c.fillStyle = '#f1eee7'
      c.fillRect(0, 0, 384, 256)
      c.fillStyle = '#193a62'
      c.fillRect(0, 0, 384, 96)
      c.fillStyle = '#fafafa'
      c.font = '900 66px Arial'
      c.fillText('65D23L', 11, 71)
      c.font = 'bold 42px Arial'
      c.fillText('12 V', 277, 64)
      c.fillStyle = '#2c323b'
      c.font = 'bold 21px Arial'
      c.fillText('MAINTENANCE FREE BATTERY', 11, 123)
      for (let j = 0; j < 8; j++) c.fillRect(11, 137 + j * 13, 360 - 19 * (j % 3), 6)
    })
    label(battery, -0.855, 0.661, -0.353, 0.096, 0.067)
    label(badge('CAUTION', '#131317', '#f5f5f3', 90), -0.99, 0.661, -0.36, 0.072, 0.031)
    for (let i = 0; i < 6; i++) {
      const x = -1.01 + 0.038 * i
      cyl(dark, [x, 0.663, -0.39], 0.011, 0.006, 'Y', 16)
      box(rubber, [x, 0.666, -0.39], [0.014, 0.002, 0.002])
    }
    label(badge('DANGER', '#101110', '#ffb316', 90), -1.016, 0.661, -0.355, 0.071, 0.015)
    tube(
      dark,
      0.006,
      [-1.021, 0.68, -0.298],
      [-1.048, 0.695, -0.341],
      [-1.22, 0.684, -0.382],
      [-1.287, 0.673, -0.441],
      [-1.464, 0.651, -0.516],
      [-1.555, 0.614, -0.519],
    )
    for (const x of [-1.091, -1.255])
      cyl(yellow, [x, 0.689, x > -1.21 ? -0.35 : -0.403], 0.007, 0.016, 'X', 10)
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
  ancillarySystems()
  electrics()
}
