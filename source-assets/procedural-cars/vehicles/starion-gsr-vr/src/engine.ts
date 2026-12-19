import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, mix, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { dark, seal, chrome }: Finish): void {
  const alloy = mat(0xaba9a4, 0.5, 0.34),
    iron = mat(0x636464, 0.64, 0.42),
    plastic = mat(0x272829, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xcac5b5, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xd31817, 0.23, 0.54)
  alloy.name = 'G54B • cast aluminium'
  iron.name = 'Cylinder barrels'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'Battery terminal cover'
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
  const label = (x: number, y: number, z: number, w: number, h: number, m: Surface) =>
    patch(body, m.name, m, 1, 1, (u, v) => V(x + h * (v - 0.5), y, z + w * (u - 0.5)))
  const decal = (
    name: string,
    background: string,
    foreground: string,
    font: string,
    w = 512,
    h = 128,
  ) => {
    const m = mat(0xffffff, 0.15, 0.43)
    m.name = name
    m.map = tex(w, h, (c) => {
      c.fillStyle = background
      c.fillRect(0, 0, w, h)
      c.fillStyle = foreground
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = font
      c.fillText(name, w / 2, h * 0.54, w * 0.928)
    })
    return m
  }

  const cap = (x: number, y: number, z: number, r: number, m: Surface = plastic) => {
    cyl(seal, [x, y - 0.009, z], r * 0.97, 0.016)
    cyl(m, [x, y, z], r, 0.011, 'Y', 24)
    cyl(m, [x, y + 0.006, z], r * 0.78, 0.004)
  }

  function finish(name: string, color: number, metal: number, rough: number) {
    const m = mat(color, metal, rough)
    m.name = name
    return m
  }
  const rubber = finish('EPDM hoses', 0x191a1c, 0.03, 0.56)
  const manifold = finish('Intake runners', 0x949799, 0.49, 0.36)
  function ring(m: Surface, p: XYZ, r: number, t: number, axis = 'Y') {
    const part = add(body, m.name, new T.TorusGeometry(r, t, 6, 24), m, ...p)
    if (axis === 'Y') part.rotation.x = PI * 0.5
    if (axis === 'X') part.rotation.y = PI * 0.5
    return part
  }

  const bodywork = finish('G54B • black ceramic', 0x202228, 0.34, 0.39)
  const rocker = finish('G54B • cam cover', 0xbebbb4, 0.63, 0.376)
  const shield = finish('G54B • manifold heat shield', 0xb2a698, 0.59, 0.407)
  const hot = finish('TC05 turbocharger', 0x724539, 0.77, 0.437)
  const charcoal = finish('Pressed engine bay panels', 0x393b40, 0.69, 0.367)
  const lead = finish('High tension leads', 0xbb1e25, 0.09, 0.417)
  const blue = finish('Starion • strut brace', 0x1c80d8, 0.594, 0.275)
  const alloyEdge = finish('Machined edges', 0xd2d5d2, 0.702, 0.285)
  const serial = decal(
    'MITSUBISHI  •  A187A  /  G54B',
    '#bec5c7',
    '#1b222a',
    'bold 56px monospace',
    740,
    96,
  )
  const warning = decal('CAUTION  •  FAN', '#ffbf27', '#23190e', '900 85px Arial')
  const oil = decal('OIL', '#17191c', '#e6dec5', 'bold 128px Arial')
  const fuse = decal('FUSIBLE  LINK', '#1a1a20', '#deddd9', 'bold 72px Arial')
  const volts = decal('12V   55Ah     −   +', '#0e1316', '#f2f2f2', 'bold 81px Arial')
  const cyclone = decal('CYCLONE', '#cac5bc', '#ca1217', 'italic 900 114px Arial')
  const turbo = decal('ECI  TURBO', '#12171b', '#f0eeeb', 'bold italic 98px Arial')
  const type = decal('INTERCOOLED', '#18191e', '#f6f8f8', 'bold 96px Arial')
  function clampHose(p: XYZ, r: number, axis: 'X' | 'Z') {
    cyl(alloyEdge, p, r + 0.0016, 0.012, axis, 22)
    const [x, y, z] = p
    cyl(zinc, [x, y + r + 0.002, z], 0.004, 0.018, axis === 'Z' ? 'X' : 'Z', 8)
  }
  // A short corrugated hose follows a bent centre line. Each convolution is perpendicular to its tangent.
  function flex(r: number, count: number, ...pts: XYZ[]) {
    const curve = new T.CatmullRomCurve3(pts.map((p) => V(...p)))
    tube(rubber, r, ...pts)
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const p = curve.getPointAt(t)
      const rib = ring(i === 0 || i === count - 1 ? iron : plastic, [p.x, p.y, p.z], r, 0.00255, 'Z')
      rib.quaternion.setFromUnitVectors(V(0, 0, 1), curve.getTangentAt(t))
    }
  }
  function bay() {
    box(seal, [-1.284, 0.202, 0], [1.112, 0.054, 1.095])
    box(dark, [-0.749, 0.488, 0], [0.041, 0.53, 1.095], 0.016)
    box(charcoal, [-0.755, 0.747, 0], [0.05, 0.024, 1.098], 0.006)
    label(-0.759, 0.7596, -0.17, 0.21, 0.034, serial)
    box(charcoal, [-1.809, 0.399, 0], [0.051, 0.403, 1.102], 0.009)
    box(charcoal, [-1.806, 0.594, 0], [0.062, 0.027, 1.104], 0.005)
    box(iron, [-1.81, 0.604, 0], [0.053, 0.013, 0.14], 0.005)
    box(seal, [-1.816, 0.611, 0], [0.024, 0.002, 0.054], 0.001)
    for (const s of [-1, 1]) {
      const x = -1.2175,
        z = 0.435 * s
      box(charcoal, [-1.286, 0.385, 0.528 * s], [1.07, 0.396, 0.05], 0.018)
      patch(body, 'Apron', charcoal, 25, 7, (u, v) =>
        V(mix(-1.831, -0.731, u), 0.563 + 0.157 * u + v * 0.04, 0.49 * s + v * 0.064 * s),
      )
      box(charcoal, [-1.257, 0.465, 0.47 * s], [0.51, 0.241, 0.128], 0.043)
      cyl(charcoal, [x, 0.465, z], 0.118, 0.348, 'Y', 28, 0.089)
      cyl(charcoal, [x, 0.64, z], 0.092, 0.022, 'Y', 30, 0.078)
      ring(iron, [x, 0.649, z], 0.079, 0.0036)
      cyl(blue, [x, 0.654, z], 0.076, 0.009, 'Y', 30)
      cyl(dark, [x, 0.662, z], 0.059, 0.013, 'Y', 24, 0.051)
      cyl(rubber, [x, 0.679, z], 0.043, 0.027, 'Y', 24, 0.038)
      cyl(iron, [x, 0.695, z], 0.029, 0.009, 'Y', 20)
      cyl(chrome, [x, 0.702, z], 0.011, 0.009, 'Y', 6)
      for (let j = 0; j < 3; j++) {
        const a = PI * (0.19 + (2 * j) / 3)
        stud(x + 0.064 * Math.cos(a), 0.663, z + s * 0.064 * Math.sin(a))
      }
      tube(
        blue,
        0.014,
        [x - 0.03, 0.658, z - s * 0.049],
        [-1.199, 0.676, z - s * 0.076],
        [-1.132, 0.692, 0.298 * s],
        [-0.967, 0.713, 0.183 * s],
        [-0.91, 0.719, 0],
      )
      tube(
        blue,
        0.013,
        [x + 0.06, 0.661, z],
        [-1.131, 0.683, z - s * 0.012],
        [-1.073, 0.7, s * 0.345],
        [-0.967, 0.713, 0.183 * s],
      )
      stud(-1.802, 0.605, s * 0.114, 0.005)
      for (let k = 0; k < 3; k++) {
        const n = k * 0.011
        tube(
          iron,
          0.0035,
          [-1.474, 0.397, 0.484 * s],
          [-1.368, 0.548, (0.51 + n) * s],
          [-1.236, 0.605, (0.51 + n) * s],
          [-1.044, 0.621, (0.511 + n) * s],
          [-0.823, 0.659, (0.393 + n) * s],
          [-0.771, 0.649 + n, 0.158 * s],
        )
      }
    }
    tube(
      blue,
      0.012,
      [-0.967, 0.713, -0.183],
      [-0.933, 0.725, -0.064],
      [-0.933, 0.725, 0.064],
      [-0.967, 0.713, 0.183],
    )
    cyl(iron, [-0.933, 0.725, 0], 0.016, 0.111, 'Z')
    for (const s of [-1, 1]) cyl(chrome, [-0.933, 0.725, 0.064 * s], 0.016, 0.016, 'Z', 6)
    for (let i = 0; i < 3; i++) {
      tube(
        i === 2 ? alloy : rubber,
        0.005 + i * 0.0009,
        [-0.839, 0.566, 0.482],
        [-0.79, 0.632, 0.442],
        [-0.779, 0.68 + i * 0.014, 0.277],
        [-0.78, 0.678 + i * 0.014, -0.24],
        [-0.824, 0.63, -0.427],
      )
    }
    for (const z of [-0.237, -0.084, 0.117, 0.208])
      box(iron, [-0.788, 0.694, z], [0.024, 0.052, 0.012], 0.004)
    cyl(iron, [-0.821, 0.7, 0.342], 0.045, 0.082, 'Z')
    cyl(dark, [-0.821, 0.7, 0.302], 0.047, 0.094, 'Z')
    box(tank, [-0.799, 0.683, 0.42], [0.048, 0.056, 0.069], 0.007)
  }
  function engine() {
    box(iron, [-1.192, 0.368, 0], [0.546, 0.293, 0.244], 0.027)
    box(manifold, [-1.19, 0.519, 0], [0.553, 0.084, 0.237], 0.013)
    for (let j = 0; j < 4; j++) {
      const x = -1.389 + 0.129 * j
      cyl(iron, [x, 0.433, 0], 0.081, 0.225)
      for (const s of [1, -1]) {
        stud(x, 0.56, 0.105 * s, 0.006)
        tube(
          s === 1 ? manifold : hot,
          0.026,
          [x, 0.515, 0.104 * s],
          [x, 0.526, 0.149 * s],
          [x + 0.025, 0.528, 0.19 * s],
          [-1.205, 0.515, 0.237 * s],
        )
      }
    }
    box(seal, [-1.192, 0.564, 0], [0.543, 0.01, 0.211], 0.008)
    box(rocker, [-1.192, 0.575, 0], [0.539, 0.017, 0.209], 0.007)
    box(rocker, [-1.192, 0.606, 0], [0.534, 0.078, 0.196], 0.031)
    box(rocker, [-1.113, 0.644, 0], [0.38, 0.015, 0.161], 0.006)
    box(rocker, [-1.426, 0.621, 0], [0.077, 0.059, 0.104], 0.018)
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.009
      const end = i === 0 || Math.abs(i) === 3 ? -0.963 : -0.993
      const start = Math.abs(i) === 3 || i === -2 ? -1.407 : -1.395
      box(alloyEdge, [(start + end) / 2, 0.65, z], [end - start, 0.012, 0.004], 0.002)
    }
    for (const x of [-1.385, -0.996]) {
      cyl(iron, [x, 0.659, 0], 0.016, 0.012)
      cyl(chrome, [x, 0.67, 0], 0.01, 0.014, 'Y', 6)
    }
    for (const x of [-1.429, -1.26, -1.084, -0.947]) {
      for (const s of [-1, 1]) stud(x, 0.58, s * 0.091, 0.0046)
    }
    cyl(alloy, [-1.299, 0.664, 0.022], 0.039, 0.027)
    cap(-1.299, 0.682, 0.022, 0.042, dark)
    label(-1.299, 0.6911, 0.022, 0.047, 0.022, oil)
    patch(body, 'CYCLONE', cyclone, 1, 1, (u, v) =>
      V(-1.332 - 0.148 * (u - 0.5), 0.652, -0.054 + 0.029 * (v - 0.5)),
    )
    box(rocker, [-1.333, 0.645, -0.054], [0.157, 0.013, 0.034], 0.004)
    // Timing cover, wet sump, pulleys and auxiliary belt.
    cyl(rocker, [-1.462, 0.566, 0], 0.075, 0.03, 'X', 32)
    cyl(iron, [-1.484, 0.566, 0], 0.03, 0.018, 'X')
    cyl(zinc, [-1.495, 0.566, 0], 0.014, 0.009, 'X', 6)
    for (const [y, z, r] of [
      [0.35, 0, 0.084],
      [0.469, -0.139, 0.037],
      [0.407, 0.164, 0.061],
      [0.461, 0, 0.042],
    ]) {
      cyl(iron, [-1.476, y, z], r, 0.049, 'X', 24)
      cyl(seal, [-1.502, y, z], r * 0.959, 0.021, 'X', 24)
      cyl(alloy, [-1.516, y, z], r * 0.81, 0.01, 'X')
      cyl(zinc, [-1.529, y, z], r * 0.29, 0.015, 'X', 6)
    }
    cyl(iron, [-1.36, 0.469, -0.139], 0.068, 0.172, 'X', 24)
    for (let k = 0; k < 14; k++) {
      const t = (k * PI) / 7
      box(
        alloy,
        [-1.407, 0.469 + 0.068 * Math.cos(t), -0.139 + 0.068 * Math.sin(t)],
        [0.082, 0.014, 0.009],
        0.002,
      ).rotation.x = t
    }
    trace(
      body,
      'Auxiliary drive belt',
      rubber,
      0.009,
      [
        V(-1.502, 0.268, 0),
        V(-1.502, 0.365, 0.201),
        V(-1.502, 0.454, 0.194),
        V(-1.502, 0.504, 0),
        V(-1.502, 0.5, -0.149),
        V(-1.502, 0.449, -0.173),
      ],
      8,
      true,
      40,
    )
    // Distributor on the intake side. The four leads curl around the chain cover to the plugs.
    cyl(iron, [-1.433, 0.558, 0.122], 0.047, 0.076)
    cyl(dark, [-1.433, 0.603, 0.122], 0.05, 0.052)
    cyl(rubber, [-1.433, 0.641, 0.122], 0.014, 0.034)
    tube(
      rubber,
      0.005,
      [-1.433, 0.653, 0.122],
      [-1.428, 0.675, 0.175],
      [-1.261, 0.577, 0.243],
      [-1.122, 0.498, 0.38],
      [-1.099, 0.61, 0.392],
    )
    for (let i = 0; i < 4; i++) {
      const a = PI * (i / 2 + 0.168),
        xp = -1.433 + 0.031 * Math.cos(a),
        zp = 0.122 + 0.031 * Math.sin(a)
      const z = -0.129 - 0.01 * i,
        h = 0.61 - 0.012 * i,
        x = -1.399 + 0.129 * i
      cyl(rubber, [xp, 0.637, zp], 0.01, 0.022)
      tube(
        lead,
        0.0052,
        [xp, 0.648, zp],
        [xp - 0.017, 0.663, zp],
        [-1.504 + 0.004 * i, 0.62, 0.089],
        [-1.52, h, -0.019],
        [-1.48, h, z + 0.018],
        [-1.424, h, z],
        [x - 0.023, h + 0.017, z],
        [x, 0.561, -0.119],
      )
      cyl(rubber, [x, 0.56, -0.117], 0.011, 0.044)
    }
    for (const z of [0.052, -0.067]) box(plastic, [-1.51, 0.592, z], [0.022, 0.059, 0.013], 0.004)
    ring(yellow, [-1.36, 0.634, 0.223], 0.012, 0.003, 'X')
    tube(iron, 0.003, [-1.36, 0.623, 0.223], [-1.356, 0.503, 0.191], [-1.33, 0.317, 0.106])
  }
  function induction() {
    // Exhaust on the driver's side, charge pipe over the front of the cylinder head to the injection mixer.
    cyl(hot, [-1.165, 0.512, -0.225], 0.083, 0.1, 'X', 24)
    ring(hot, [-1.159, 0.52, -0.225], 0.056, 0.031, 'X')
    cyl(iron, [-1.224, 0.523, -0.237], 0.047, 0.052, 'X', 12)
    cyl(alloy, [-1.27, 0.53, -0.237], 0.061, 0.061, 'X', 24)
    ring(manifold, [-1.269, 0.53, -0.237], 0.045, 0.026, 'X')
    cyl(alloy, [-1.311, 0.53, -0.237], 0.042, 0.039, 'X', 24)
    tube(
      hot,
      0.042,
      [-1.119, 0.516, -0.226],
      [-1.037, 0.463, -0.239],
      [-0.98, 0.37, -0.239],
      [-0.837, 0.281, -0.251],
    )
    box(shield, [-1.111, 0.596, -0.231], [0.271, 0.031, 0.155], 0.014)
    box(shield, [-1.114, 0.542, -0.298], [0.266, 0.112, 0.011], 0.005)
    for (const x of [-1.194, -1.092, -1.01]) {
      box(shield, [x, 0.61, -0.231], [0.021, 0.01, 0.125], 0.003)
      stud(x, 0.613, -0.265, 0.0055)
    }
    cyl(iron, [-1.158, 0.629, -0.237], 0.013, 0.044, 'Y', 6)
    tube(
      rubber,
      0.005,
      [-1.158, 0.651, -0.237],
      [-1.134, 0.667, -0.256],
      [-1.011, 0.664, -0.258],
      [-0.817, 0.553, -0.143],
    )
    const air = finish('G54B • cylindrical air cleaner', 0x22252b, 0.418, 0.386)
    cyl(air, [-1.544, 0.455, -0.401], 0.11, 0.205, 'X', 32)
    for (const x of [-1.634, -1.457, -1.442]) {
      ring(steel, [x, 0.455, -0.401], 0.108, 0.005, 'X')
    }
    cyl(air, [-1.421, 0.455, -0.401], 0.103, 0.041, 'X', 28, 0.069)
    cyl(plastic, [-1.385, 0.455, -0.401], 0.069, 0.051, 'X', 28, 0.045)
    for (const z of [-0.464, -0.341]) {
      box(chrome, [-1.45, 0.549, z], [0.043, 0.008, 0.009], 0.003)
      box(iron, [-1.424, 0.542, z], [0.015, 0.027, 0.014], 0.003)
    }
    flex(
      0.04,
      13,
      [-1.366, 0.455, -0.401],
      [-1.326, 0.46, -0.369],
      [-1.318, 0.506, -0.299],
      [-1.323, 0.531, -0.236],
    )
    tube(
      rubber,
      0.029,
      [-1.268, 0.579, -0.243],
      [-1.369, 0.577, -0.319],
      [-1.545, 0.589, -0.305],
      [-1.607, 0.519, -0.296],
      [-1.658, 0.318, -0.248],
      [-1.779, 0.287, -0.237],
    )
    clampHose([-1.451, 0.584, -0.313], 0.029, 'X')
    tube(
      rubber,
      0.033,
      [-1.793, 0.281, -0.146],
      [-1.646, 0.328, -0.182],
      [-1.598, 0.489, -0.196],
      [-1.49, 0.595, -0.199],
      [-1.36, 0.626, -0.201],
    )
    flex(
      0.034,
      17,
      [-1.363, 0.625, -0.201],
      [-1.301, 0.628, -0.196],
      [-1.246, 0.633, -0.187],
      [-1.207, 0.638, -0.175],
    )
    tube(
      bodywork,
      0.034,
      [-1.218, 0.638, -0.177],
      [-1.146, 0.676, -0.141],
      [-1.098, 0.69, -0.109],
      [-1.089, 0.691, -0.039],
      [-1.089, 0.691, 0.133],
      [-1.089, 0.691, 0.165],
    )
    box(bodywork, [-1.089, 0.718, 0.018], [0.051, 0.018, 0.204], 0.006)
    label(-1.089, 0.7276, 0.018, 0.185, 0.038, turbo)
    clampHose([-1.089, 0.691, 0.129], 0.035, 'Z')
    // Throttle body, dual injectors, vacuum lines and four intake runners.
    box(manifold, [-1.159, 0.512, 0.206], [0.343, 0.126, 0.122], 0.024)
    cyl(alloy, [-1.083, 0.592, 0.201], 0.067, 0.135, 'Y', 24)
    cyl(iron, [-1.083, 0.663, 0.201], 0.068, 0.016, 'Y', 24)
    box(dark, [-1.083, 0.686, 0.201], [0.124, 0.06, 0.108], 0.019)
    label(-1.081, 0.7166, 0.205, 0.073, 0.019, type)
    cyl(iron, [-1.083, 0.603, 0.287], 0.046, 0.05, 'Z')
    cyl(zinc, [-1.083, 0.603, 0.318], 0.033, 0.014, 'Z')
    for (const s of [-1, 1]) {
      const x = -1.083 + s * 0.038
      cyl(zinc, [x, 0.649, 0.249], 0.016, 0.057)
      cyl(s > 0 ? red : seal, [x, 0.678, 0.249], 0.018, 0.022)
      tube(
        rubber,
        0.005,
        [x, 0.685, 0.25],
        [x, 0.691, 0.302],
        [x - 0.064, 0.64, 0.332],
        [-1.041, 0.532, 0.314],
        [-0.801, 0.548, 0.316],
      )
      tube(
        iron,
        0.004,
        [x, 0.568, 0.244],
        [x, 0.584, 0.287],
        [x + 0.033, 0.569, 0.323],
        [-1.261 + s * 0.037, 0.54, 0.346],
      )
    }
    tube(
      rubber,
      0.013,
      [-1.035, 0.664, 0.121],
      [-0.987, 0.686, 0.104],
      [-0.916, 0.668, 0.109],
      [-0.828, 0.654, 0.084],
    )
    tube(
      iron,
      0.006,
      [-1.422, 0.638, -0.038],
      [-1.429, 0.66, -0.095],
      [-1.338, 0.657, -0.134],
      [-1.219, 0.672, -0.153],
      [-0.981, 0.667, -0.187],
      [-0.838, 0.681, -0.112],
    )
    tube(
      rubber,
      0.011,
      [-0.943, 0.638, -0.017],
      [-0.909, 0.681, -0.023],
      [-0.915, 0.681, -0.142],
      [-1.182, 0.606, -0.332],
      [-1.386, 0.554, -0.398],
    )
    for (let i = 0; i < 4; i++)
      tube(
        i % 2 ? rubber : iron,
        0.004,
        [-1.152, 0.531 + i * 0.009, 0.261],
        [-1.226, 0.595 + i * 0.008, 0.292],
        [-1.313, 0.59 + i * 0.009, 0.29],
        [-1.438, 0.408, 0.305],
      )
  }
  function cooling() {
    box(iron, [-1.729, 0.404, 0], [0.053, 0.336, 0.712], 0.009)
    for (let i = 0; i < 38; i++) box(dark, [-1.696, 0.401, -0.335 + i * 0.018], [0.017, 0.295, 0.008])
    for (const z of [-0.157, 0.157]) {
      cyl(plastic, [-1.677, 0.403, z], 0.146, 0.025, 'X', 32)
      ring(iron, [-1.664, 0.403, z], 0.139, 0.008, 'X')
      cyl(iron, [-1.638, 0.403, z], 0.044, 0.078, 'X', 24)
      for (let i = 0; i < 7; i++) {
        const a = (i * PI * 2) / 7
        box(
          dark,
          [-1.648, 0.403 + 0.086 * Math.cos(a), z + 0.086 * Math.sin(a)],
          [0.017, 0.109, 0.024],
          0.006,
        ).rotation.x = a + 0.29
      }
    }
    box(plastic, [-1.729, 0.566, 0], [0.064, 0.055, 0.714], 0.013)
    for (let i = 0; i < 23; i++)
      box(charcoal, [-1.73, 0.588, -0.33 + i * 0.03], [0.059, 0.019, 0.013], 0.003)
    cyl(iron, [-1.723, 0.605, -0.052], 0.031, 0.022, 'Y', 24)
    box(alloyEdge, [-1.723, 0.615, -0.052], [0.029, 0.007, 0.076], 0.003).rotation.y = 0.216
    cyl(alloyEdge, [-1.723, 0.619, -0.052], 0.027, 0.006, 'Y', 24)
    cyl(yellow, [-1.723, 0.623, -0.052], 0.021, 0.004, 'Y', 24)
    label(-1.722, 0.6251, -0.052, 0.033, 0.012, warning)
    label(-1.805, 0.608, -0.213, 0.103, 0.027, warning)
    tube(
      rubber,
      0.031,
      [-1.732, 0.551, 0.134],
      [-1.629, 0.553, 0.146],
      [-1.577, 0.586, 0.192],
      [-1.527, 0.595, 0.218],
      [-1.447, 0.584, 0.224],
      [-1.399, 0.556, 0.191],
      [-1.384, 0.534, 0.122],
    )
    clampHose([-1.663, 0.553, 0.141], 0.031, 'X')
    clampHose([-1.49, 0.594, 0.227], 0.031, 'X')
    tube(
      rubber,
      0.007,
      [-1.724, 0.599, -0.048],
      [-1.761, 0.599, -0.014],
      [-1.766, 0.6, 0.206],
      [-1.723, 0.545, 0.406],
      [-1.638, 0.521, 0.488],
    )
    box(tank, [-1.656, 0.445, 0.447], [0.076, 0.172, 0.145], 0.019)
    cap(-1.656, 0.54, 0.43, 0.034, dark)
  }
  const steel = finish('Plated hardware', 0x9b9fa2, 0.684, 0.309)
  function electrical() {
    const x = -1.481,
      z = 0.397
    box(plastic, [x, 0.419, z], [0.231, 0.226, 0.193], 0.008)
    box(seal, [x, 0.532, z], [0.237, 0.027, 0.201], 0.006)
    box(plastic, [x, 0.551, z], [0.225, 0.02, 0.183], 0.008)
    label(x - 0.059, 0.5616, z, 0.147, 0.038, volts)
    for (let i = 0; i < 6; i++) {
      const h = 0.357 + i * 0.027
      cyl(dark, [x + 0.046, 0.564, h], 0.011, 0.007)
      box(rubber, [x + 0.046, 0.568, h], [0.003, 0.0014, 0.016])
    }
    box(iron, [x, 0.568, z], [0.017, 0.008, 0.215])
    for (const s of [1, -1]) {
      const zz = z + 0.106 * s
      cyl(iron, [x, 0.506, zz], 0.004, 0.163)
      stud(x, 0.571, zz, 0.005)
      cyl(zinc, [x + 0.09, 0.568, z + s * 0.068], 0.013, 0.023)
      if (s > 0) box(red, [x + 0.082, 0.584, z + 0.068], [0.056, 0.025, 0.054], 0.004)
      tube(
        s > 0 ? red : rubber,
        0.009,
        [x + 0.089, 0.577, z + s * 0.068],
        [-1.346, 0.592, z + s * 0.066],
        [-1.32, 0.579, z + s * 0.063],
        [-1.295, 0.455, z + s * 0.081],
      )
    }
    box(plastic, [-1.08, 0.56, 0.452], [0.104, 0.179, 0.133], 0.009)
    label(-1.08, 0.65, 0.432, 0.083, 0.019, fuse)
    box(iron, [-1.056, 0.589, 0.435], [0.027, 0.013, 0.145])
    cyl(plastic, [-0.944, 0.553, 0.403], 0.061, 0.172)
    cap(-0.944, 0.644, 0.403, 0.059)
    tube(
      rubber,
      0.014,
      [-0.94, 0.576, 0.41],
      [-0.925, 0.62, 0.36],
      [-0.984, 0.641, 0.309],
      [-1.14, 0.558, 0.329],
      [-1.251, 0.372, 0.327],
    )
    cyl(iron, [-0.84, 0.54, -0.318], 0.108, 0.105, 'X', 28)
    cyl(rubber, [-0.89, 0.54, -0.318], 0.102, 0.026, 'X', 28)
    cyl(alloy, [-0.992, 0.551, -0.318], 0.033, 0.208, 'X')
    cyl(tank, [-1.012, 0.61, -0.313], 0.041, 0.097)
    cap(-1.012, 0.667, -0.313, 0.047, tank)
    cyl(steel, [-0.885, 0.599, -0.455], 0.041, 0.091)
    cap(-0.885, 0.649, -0.455, 0.04, dark)
    for (let i = 0; i < 4; i++) {
      const k = i * 0.012
      tube(
        iron,
        0.0035,
        [-1.052 + k, 0.545, -0.313],
        [-1.06 + k, 0.531, -0.39],
        [-1.009 + k, 0.486, -0.431],
        [-0.847 + k, 0.507, -0.411],
        [-0.752, 0.645 + k, -0.412],
      )
    }
    box(iron, [-1.349, 0.509, -0.458], [0.072, 0.085, 0.1], 0.011)
    cyl(zinc, [-1.352, 0.551, -0.462], 0.038, 0.083, 'Z')
    for (const z of [-0.495, -0.429]) cyl(dark, [-1.352, 0.551, z], 0.039, 0.012, 'Z')
    const loom = finish('Control harness', 0x16181c, 0.16, 0.469)
    for (const s of [-1, 1]) {
      tube(
        loom,
        0.014,
        [-1.695, 0.559, 0.503 * s],
        [-1.43, 0.556, 0.52 * s],
        [-1.326, 0.609, 0.53 * s],
        [-1.05, 0.656, 0.522 * s],
        [-0.835, 0.671, 0.509 * s],
        [-0.772, 0.676, 0.288 * s],
      )
      for (let i = 0; i < 6; i++) stud(-1.746 + 0.177 * i, 0.607 + 0.025 * i, 0.539 * s, 0.004)
    }
  }

  function detail() {
    // The factory intake uses a cylindrical airbox with a conical outlet.
    const service = decal('AIR CLEANER', '#172332', '#fbce39', 'bold 78px Arial')
    box(airPlate, [-1.554, 0.562, -0.407], [0.073, 0.009, 0.111], 0.004)
    label(-1.557, 0.567, -0.407, 0.103, 0.023, service)
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.13) * PI) / 3
      cyl(
        alloy,
        [-1.638, 0.455 + 0.097 * Math.sin(a), -0.401 + 0.097 * Math.cos(a)],
        0.005,
        0.036,
        'X',
        6,
      )
    }
    tube(
      rubber,
      0.021,
      [-1.641, 0.467, -0.418],
      [-1.68, 0.472, -0.407],
      [-1.699, 0.446, -0.383],
      [-1.701, 0.303, -0.393],
    )
    tube(
      rubber,
      0.007,
      [-1.474, 0.553, -0.442],
      [-1.449, 0.577, -0.447],
      [-1.36, 0.611, -0.427],
      [-1.313, 0.652, -0.346],
      [-1.229, 0.654, -0.304],
      [-1.083, 0.581, -0.205],
    )
    for (const x of [-1.596, -1.485]) {
      for (const z of [-0.349, -0.452]) {
        stud(x, 0.553, z, 0.0039)
      }
    }
    // Oil sender, vacuum hoses, crankcase ventilation and fuel return.
    cyl(iron, [-1.228, 0.571, 0.222], 0.037, 0.04)
    cyl(alloy, [-1.228, 0.596, 0.222], 0.026, 0.012)
    cyl(zinc, [-1.228, 0.609, 0.222], 0.008, 0.019, 'Y', 6)
    tube(
      rubber,
      0.006,
      [-1.228, 0.616, 0.222],
      [-1.213, 0.645, 0.216],
      [-1.151, 0.667, 0.18],
      [-1.089, 0.669, 0.177],
    )
    tube(
      iron,
      0.004,
      [-0.961, 0.527, 0.24],
      [-1.021, 0.593, 0.285],
      [-1.202, 0.598, 0.302],
      [-1.246, 0.603, 0.284],
      [-1.26, 0.553, 0.202],
    )
    for (let i = 0; i < 4; i++) {
      const x = -1.218 + i * 0.021
      ring(iron, [x, 0.59, 0.3], 0.013, 0.0027, 'X')
    }
    tube(
      rubber,
      0.009,
      [-1.213, 0.552, 0.281],
      [-1.24, 0.611, 0.305],
      [-1.156, 0.642, 0.352],
      [-0.941, 0.651, 0.348],
      [-0.772, 0.69, 0.29],
    )
    tube(
      iron,
      0.004,
      [-1.423, 0.586, 0.196],
      [-1.385, 0.612, 0.198],
      [-1.323, 0.595, 0.215],
      [-1.185, 0.581, 0.247],
    )
    tube(
      rubber,
      0.005,
      [-1.216, 0.555, 0.239],
      [-1.309, 0.608, 0.279],
      [-1.421, 0.577, 0.286],
      [-1.614, 0.509, 0.256],
      [-1.686, 0.445, 0.23],
    )
    // Relay towers and plugs next to the battery.
    for (let i = 0; i < 3; i++) {
      const z = 0.35 + i * 0.039
      box(dark, [-1.336, 0.56, z], [0.051, 0.065, 0.035], 0.003)
      box(i === 1 ? red : plastic, [-1.336, 0.595, z], [0.039, 0.01, 0.029], 0.003)
      tube(
        i === 1 ? lead : rubber,
        0.004,
        [-1.333, 0.599, z],
        [-1.337, 0.623, z + 0.012],
        [-1.328, 0.638, z + 0.035],
        [-1.332, 0.595, 0.49],
      )
    }
    box(iron, [-1.334, 0.567, 0.406], [0.045, 0.01, 0.157])
    // Electrical cable looms over the radiator and on the inner bulkhead.
    tube(
      rubber,
      0.006,
      [-1.602, 0.535, -0.481],
      [-1.652, 0.55, -0.452],
      [-1.708, 0.588, -0.359],
      [-1.768, 0.594, -0.241],
      [-1.756, 0.593, -0.074],
      [-1.724, 0.605, -0.052],
    )
    tube(
      iron,
      0.004,
      [-0.82, 0.538, -0.443],
      [-0.804, 0.592, -0.482],
      [-0.797, 0.685, -0.454],
      [-0.781, 0.712, -0.29],
      [-0.788, 0.717, 0.108],
      [-0.822, 0.691, 0.196],
    )
    for (const z of [-0.28, -0.095, 0.086, 0.226]) {
      box(steel, [-0.797, 0.705, z], [0.015, 0.036, 0.02], 0.002)
      stud(-0.796, 0.724, z, 0.004)
    }
    const filter = decal('FUEL FILTER', '#242932', '#f0f0eb', 'bold 80px Arial')
    label(-0.943, 0.654, 0.402, 0.073, 0.019, filter)
  }
  const airPlate = finish('Air cleaner service plate', 0x202938, 0.5, 0.4)
  bay()
  engine()
  induction()
  cooling()
  electrical()
  detail()
}
