import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, mix, spline, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, seal, dark, chrome }: Finish) {
  const alloy = mat(0xbbbcbf, 0.62, 0.37),
    iron = mat(0x646365, 0.6, 0.44),
    poly = mat(0x202226, 0.14, 0.4)
  const zinc = mat(0xb09765, 0.69, 0.34),
    tank = mat(0xe2dfc6, 0.1, 0.54),
    yellow = mat(0xf3be1a, 0.17, 0.4)
  alloy.name = '13B • cast aluminium'
  iron.name = 'Rotor plates'
  poly.name = 'Air cleaner housing'
  zinc.name = 'Gold zinc'
  tank.name = 'Fluid reservoir'
  yellow.name = 'Service caps'
  type Surface = T.Material
  const box = (m: Surface, p: XYZ, d: XYZ, r = 0, root = body) =>
    add(root, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  function cyl(m: Surface, p: XYZ, r: number, h: number, axis: 'X' | 'Y' | 'Z' = 'X', n = 20, top = r) {
    const o = add(body, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') o.rotation.z = -PI / 2
    if (axis === 'Z') o.rotation.x = PI / 2
    return o
  }
  function hose(m: Surface, r: number, ...pts: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      r > 0.014 ? 12 : 6,
      false,
      pts.length * 3,
    )
  }
  const post = (x: number, y: number, z: number) => cyl(zinc, [x, y, z], 0.008, 0.009, 'Y', 6)
  const label = (x: number, y: number, z: number, w: number, h: number, m: Surface, root = body) =>
    patch(root, m.name, m, 1, 1, (u, v) => V(x + h * (v - 0.5), y, z + w * (u - 0.5)))

  function compartment() {
    // The abrupt step at the front leaves clearance for the two headlamp buckets.
    const rail = [
      [-1.91, 0.548, 0.42],
      [-1.7, 0.603, 0.42],
      [-1.56, 0.63, 0.42],
      [-1.52, 0.636, 0.423],
      [-1.429, 0.649, 0.496],
      [-1.2, 0.699, 0.533],
      [-0.84, 0.752, 0.557],
      [-0.574, 0.776, 0.579],
    ]
    patch(body, 'Engine tray', seal, 44, 1, (u, v) => {
      const x = mix(-1.908, -0.575, u)
      return V(x, 0.214, (2 * v - 1) * Math.min(spline(rail, x, 2), x < -1.55 ? 0.42 : 0.579))
    })
    box(paint, [-0.583, 0.495, 0], [0.022, 0.556, 1.132], 0.005)
    box(seal, [-0.59, 0.771, 0], [0.029, 0.019, 1.125], 0.005)
    box(dark, [-1.899, 0.374, 0], [0.02, 0.321, 0.836])
    box(paint, [-1.887, 0.53, 0], [0.04, 0.035, 0.837], 0.004)
    box(paint, [-1.677, 0.547, 0], [0.055, 0.04, 0.835], 0.005)
    box(yellow, [-1.678, 0.568, 0], [0.039, 0.003, 0.103])
    for (const s of [-1, 1]) {
      patch(body, 'Inner fender', paint, 58, 9, (u, v) => {
        const x = mix(-1.908, -0.575, u)
        const z = Math.min(spline(rail, x, 2), x < -1.55 ? 0.42 : 0.579)
        return V(
          x,
          mix(0.214, spline(rail, x), v),
          s * (z - 0.086 * (1 - v) - 0.048 * Math.sin(v * Math.PI)),
        )
      })
      patch(body, 'Engine bay flange', paint, 84, 6, (u, v) => {
        const x = mix(-1.908, -0.575, u)
        const z = Math.min(spline(rail, x, 2), x < -1.55 ? 0.42 : 0.579)
        const outer = 0.434 + 0.189 * Math.max(0, (x + 1.636) / 1.054)
        return V(x, spline(rail, x) + 0.008 * v, s * mix(z, outer + 0.004, v))
      })
      box(iron, [-1.249, 0.269, s * 0.313], [1.306, 0.094, 0.07], 0.014)
      cyl(paint, [-1.015, 0.468, s * 0.449], 0.143, 0.4, 'Y', 24, 0.095).scale.z = 0.56
      cyl(paint, [-1.015, 0.662, s * 0.449], 0.087, 0.033, 'Y', 24, 0.073).scale.z = 0.85
      cyl(iron, [-1.015, 0.683, s * 0.449], 0.06, 0.017, 'Y', 28)
      cyl(poly, [-1.015, 0.698, s * 0.449], 0.052, 0.018, 'Y', 28)
      for (let j = 0; j < 3; j++) {
        const a = (j * 2 * PI) / 3
        post(-1.015 + 0.068 * Math.cos(a), 0.683, s * (0.449 + 0.065 * Math.sin(a)))
      }
      for (const x of [-1.887, -1.676]) post(x, x < -1.8 ? 0.549 : 0.569, 0.327 * s)
      hose(
        seal,
        0.01,
        [-0.601, 0.696, 0.41 * s],
        [-0.76, 0.651, 0.467 * s],
        [-0.946, 0.546, 0.342 * s],
        [-1.279, 0.474, 0.371 * s],
        [-1.629, 0.353, 0.309 * s],
      )
    }
    for (let i = 0; i < 3; i++)
      cyl(i === 2 ? dark : iron, [-0.605, 0.669 + 0.022 * i, 0], 0.006, 0.925, 'Z')
    box(tank, [-1.78, 0.408, -0.176], [0.155, 0.177, 0.218], 0.026)
    cyl(iron, [-1.785, 0.507, -0.177], 0.035, 0.036, 'Y')
    cyl(dark, [-1.785, 0.533, -0.177], 0.037, 0.023, 'Y')
    hose(dark, 0.007, [-1.87, 0.523, -0.334], [-1.822, 0.545, -0.283], [-1.785, 0.54, -0.193])
    box(dark, [-1.774, 0.422, 0.162], [0.182, 0.196, 0.238], 0.022)
    box(iron, [-1.807, 0.512, 0], [0.124, 0.03, 0.067], 0.005)
    box(seal, [-1.807, 0.53, 0], [0.042, 0.007, 0.031])
  }

  function rotary() {
    // Two aluminium rotor housings sandwiched between three iron plates.
    for (let i = 0; i < 5; i++) {
      const x = -1.095 + 0.081 * i
      cyl(i % 2 ? alloy : iron, [x, 0.389, 0], 0.157, 0.08, 'X', 28).scale.x = 0.91
      if (i % 2)
        for (const s of [-1, 1]) {
          cyl(iron, [x, 0.426, s * 0.147], 0.015, 0.057, 'Z')
          hose(
            seal,
            0.006,
            [x, 0.426, s * 0.17],
            [x + 0.03, 0.478, s * 0.235],
            [-0.848, 0.574, s * 0.313],
            [-0.742, 0.595, s * 0.398],
          )
        }
    }
    box(iron, [-0.933, 0.531, 0], [0.425, 0.082, 0.263], 0.031)
    for (let j = 0; j < 4; j++) {
      const x = -1.038 + 0.075 * j
      hose(
        alloy,
        0.035,
        [x, 0.505, -0.087],
        [x, 0.596, -0.121],
        [x, 0.63, -0.195],
        [x, 0.6, -0.24],
        [x, 0.478, -0.204],
      )
    }
    cyl(dark, [-1.054, 0.448, -0.254], 0.078, 0.176)
    add(
      body,
      'Turbocharger',
      new T.TorusGeometry(0.071, 0.029, 9, 26),
      iron,
      -1.139,
      0.448,
      -0.254,
    ).rotation.y = PI / 2
    cyl(alloy, [-1.152, 0.448, -0.254], 0.053, 0.054)
    hose(
      dark,
      0.039,
      [-1.14, 0.48, -0.311],
      [-1.12, 0.591, -0.314],
      [-1.091, 0.628, -0.247],
      [-1.089, 0.627, -0.142],
    )
    cyl(chrome, [-1.092, 0.629, -0.216], 0.041, 0.019, 'Z')
    hose(
      poly,
      0.035,
      [-1.176, 0.451, -0.254],
      [-1.291, 0.478, -0.236],
      [-1.322, 0.546, -0.176],
      [-1.471, 0.558, -0.165],
    )
    cyl(chrome, [-1.271, 0.475, -0.241], 0.037, 0.014)
    cyl(iron, [-1.157, 0.381, 0], 0.097, 0.064)
    cyl(iron, [-1.149, 0.545, 0.018], 0.073, 0.139)
    for (const x of [-1.2, -1.106]) cyl(alloy, [x, 0.545, 0.018], 0.078, 0.04, 'X', 32)
    for (let i = 0; i < 20; i++) {
      const a = (2 * PI * i) / 20
      box(
        seal,
        [-1.217, 0.545 + 0.067 * Math.cos(a), 0.018 + 0.067 * Math.sin(a)],
        [0.039, 0.011, 0.009],
        0.004,
      ).rotation.x = a
    }
    cylinderDrive(-1.244, 0.545, 0.018, 0.035)
    cylinderDrive(-1.244, 0.381, 0, 0.07)
    cylinderDrive(-1.244, 0.427, 0.258, 0.071)
    cylinderDrive(-1.244, 0.482, 0.171, 0.038)
    for (const s of [-1, 1]) {
      hose(seal, 0.005, [-1.244, 0.551, 0.018 + 0.035 * s], [-1.244, 0.388, 0.07 * s])
      hose(
        seal,
        0.005,
        [-1.244, 0.381 + 0.068 * s, -0.011 * s],
        [-1.244, 0.427 + 0.068 * s, 0.258 - 0.011 * s],
      )
    }
    box(iron, [-1.124, 0.433, 0.255], [0.156, 0.136, 0.115], 0.023)
    cyl(alloy, [-1.186, 0.427, 0.258], 0.075, 0.074)
    hose(
      iron,
      0.009,
      [-1.155, 0.495, 0.286],
      [-1.069, 0.534, 0.341],
      [-0.741, 0.575, 0.291],
      [-0.614, 0.633, 0.313],
    )
  }
  function cylinderDrive(x: number, y: number, z: number, r: number) {
    cyl(dark, [x + 0.023, y, z], r, 0.073, 'X', 26)
    cyl(iron, [x - 0.015, y, z], r * 0.84, 0.009)
    cyl(zinc, [x - 0.023, y, z], 0.012, 0.011, 'X', 6)
  }

  function intercooler() {
    const frame = new T.Group()
    frame.position.set(-0.946, 0.66, 0.049)
    frame.rotation.z = 0.133
    body.add(frame)
    box(poly, [0, 0, 0], [0.342, 0.076, 0.426], 0.022, frame)
    box(iron, [0, 0.043, 0], [0.371, 0.021, 0.458], 0.01, frame)
    box(alloy, [0, 0.053, 0], [0.362, 0.01, 0.447], 0.005, frame)
    box(alloy, [0, 0.052, 0], [0.331, 0.038, 0.409], 0.017, frame)
    const grid = mat(0xffffff, 0.37, 0.42)
    grid.name = '13B • intercooler fins'
    grid.map = tex(1024, 512, (c) => {
      c.fillStyle = '#15171a'
      c.fillRect(0, 0, 1024, 512)
      c.strokeStyle = '#56595d'
      c.lineWidth = 2
      for (let i = 0; i < 23; i++) {
        const x = i * 45
        c.beginPath()
        c.moveTo(x, 0)
        for (let j = 0; j < 90; j++) c.lineTo(x + (j % 2 ? 43 : 3), j * 6)
        c.stroke()
      }
    })
    label(0.044, 0.0716, 0, 0.378, 0.202, grid, frame)
    for (let j = 0; j < 24; j++)
      box(iron, [0.044, 0.072, (j - 11.5) * 0.01645], [0.202, 0.003, 0.002], 0, frame)
    const script = mat(0xffffff, 0.37, 0.35)
    script.name = '13B INTERCOOLED TURBO II'
    script.map = tex(1024, 256, (c) => {
      c.fillStyle = '#bcbec2'
      c.fillRect(0, 0, 1024, 256)
      c.fillStyle = '#ce0714'
      c.textAlign = 'center'
      c.font = '900 72px Arial, sans-serif'
      c.fillText('13B INTERCOOLED', 512, 83, 949)
      c.translate(110, 0)
      c.transform(1.38, 0, -0.29, 1, 0, 0)
      c.textAlign = 'left'
      c.font = '900 151px Arial, sans-serif'
      c.fillText('TURBO', 42, 224, 522)
      c.lineWidth = 5
      c.strokeStyle = '#c20a13'
      c.font = 'bold 162px serif'
      c.strokeText('II', 575, 224)
    })
    label(-0.101, 0.0716, 0, 0.327, 0.082, script, frame)
    hose(
      poly,
      0.03,
      [-0.935, 0.612, 0.211],
      [-0.953, 0.59, 0.289],
      [-0.993, 0.548, 0.272],
      [-0.97, 0.494, 0.171],
    )
    cyl(iron, [-1.066, 0.58, 0.182], 0.041, 0.076, 'Y')
    cyl(dark, [-1.066, 0.632, 0.182], 0.039, 0.029, 'Y', 16)
  }
  function cooling() {
    box(seal, [-1.6, 0.398, 0], [0.066, 0.289, 0.547], 0.011)
    box(dark, [-1.58, 0.537, 0], [0.079, 0.039, 0.495], 0.012)
    cyl(iron, [-1.575, 0.568, 0.195], 0.025, 0.035, 'Y')
    cyl(alloy, [-1.575, 0.589, 0.195], 0.032, 0.014, 'Y')
    cyl(yellow, [-1.575, 0.597, 0.195], 0.018, 0.004, 'Y')
    cyl(poly, [-1.46, 0.402, 0], 0.177, 0.169, 'X', 36)
    cyl(dark, [-1.374, 0.402, 0], 0.164, 0.011, 'X', 36)
    for (let j = 0; j < 7; j++) {
      const a = (j * 2 * PI) / 7
      box(
        iron,
        [-1.36, 0.402 + 0.088 * Math.cos(a), 0.088 * Math.sin(a)],
        [0.018, 0.141, 0.048],
        0.006,
      ).rotation.x = a
    }
    cyl(iron, [-1.318, 0.402, 0], 0.037, 0.144)
    box(poly, [-1.49, 0.509, -0.301], [0.215, 0.145, 0.184], 0.018)
    for (let i = 0; i < 8; i++)
      box(poly, [-1.49, 0.522, -0.381 + 0.023 * i], [0.225, 0.131, 0.008], 0.003)
    box(dark, [-1.49, 0.587, -0.301], [0.167, 0.012, 0.166], 0.004)
    const logo = mat(0xffffff, 0.16, 0.52)
    logo.name = 'Mazda air cleaner'
    logo.map = tex(256, 128, (c) => {
      c.fillStyle = '#747787'
      c.fillRect(0, 0, 256, 128)
      c.fillStyle = '#15181c'
      c.textAlign = 'center'
      c.font = '900 69px Arial, sans-serif'
      c.fillText('mazda', 128, 85, 240)
    })
    label(-1.49, 0.594, -0.301, 0.157, 0.082, logo)
    for (let i = 0; i < 4; i++)
      box(i === 1 ? iron : poly, [-1.476, 0.545, -0.198 + i * 0.025], [0.152, 0.095, 0.029], 0.009)
    box(poly, [-1.494, 0.558, -0.049], [0.151, 0.088, 0.218], 0.022)
    const elbow = box(poly, [-1.534, 0.553, 0.092], [0.154, 0.089, 0.199], 0.021)
    elbow.rotation.y = -0.565
    box(poly, [-1.614, 0.551, 0.146], [0.151, 0.09, 0.145], 0.014)
    box(seal, [-1.691, 0.553, 0.146], [0.008, 0.07, 0.128], 0.004)
    hose(
      dark,
      0.021,
      [-1.596, 0.506, 0.209],
      [-1.438, 0.47, 0.219],
      [-1.33, 0.34, 0.175],
      [-1.124, 0.309, 0.14],
    )
  }
  function equipment() {
    box(poly, [-1.439, 0.448, 0.311], [0.242, 0.195, 0.2], 0.012)
    box(dark, [-1.439, 0.55, 0.311], [0.25, 0.047, 0.204], 0.005)
    box(iron, [-1.439, 0.577, 0.311], [0.014, 0.009, 0.214], 0.002)
    box(tank, [-1.498, 0.575, 0.327], [0.035, 0.004, 0.131])
    for (const s of [-1, 1]) {
      const x = -1.44 + 0.086 * s
      cyl(alloy, [x, 0.58, 0.251], 0.014, 0.017, 'Y')
      hose(
        seal,
        0.008,
        [x, 0.586, 0.251],
        [x, 0.591, 0.328],
        [x + 0.039 * s, 0.563, 0.369],
        [x + 0.056 * s, 0.423, 0.369],
      )
    }
    cyl(dark, [-0.65, 0.547, -0.353], 0.109, 0.083, 'X', 28)
    cyl(iron, [-0.762, 0.564, -0.353], 0.026, 0.165)
    box(tank, [-0.767, 0.622, -0.356], [0.111, 0.076, 0.074], 0.012)
    cyl(dark, [-0.767, 0.666, -0.356], 0.036, 0.022, 'Y')
    for (let j = 0; j < 3; j++)
      hose(
        iron,
        0.004,
        [-0.78 + j * 0.024, 0.563, -0.342],
        [-0.81 + j * 0.024, 0.48, -0.282],
        [-0.72, 0.46, -0.29 + j * 0.018],
        [-0.637, 0.625, -0.244 + j * 0.022],
      )
    for (let i = 0; i < 2; i++) {
      const x = -0.706 - i * 0.087
      box(dark, [x, 0.633, 0.416], [0.079, 0.061, 0.154], 0.006)
      cyl(iron, [x, 0.631, 0.353], 0.021, 0.059, 'Z')
      hose(
        dark,
        0.009,
        [x, 0.637, 0.339],
        [x, 0.639, 0.297],
        [-0.778, 0.533, 0.258 + i * 0.02],
        [-0.831, 0.425, 0.183],
      )
    }
    box(poly, [-1.201, 0.583, 0.404], [0.078, 0.101, 0.132], 0.009)
    hose(
      seal,
      0.012,
      [-0.599, 0.732, 0.277],
      [-0.722, 0.727, 0.277],
      [-0.927, 0.649, 0.318],
      [-1.182, 0.543, 0.285],
    )
    hose(
      dark,
      0.008,
      [-0.601, 0.705, -0.248],
      [-0.688, 0.722, -0.148],
      [-0.816, 0.664, -0.21],
      [-0.939, 0.578, -0.275],
    )
  }
  compartment()
  rotary()
  intercooler()
  cooling()
  equipment()
}
