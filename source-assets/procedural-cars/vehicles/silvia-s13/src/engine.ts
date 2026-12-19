import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish): void {
  const alloy = mat(0xc3c5c9, 0.64, 0.34),
    iron = mat(0x737574, 0.64, 0.42),
    plastic = mat(0x25272a, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xded8be, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xad0715, 0.36, 0.265)
  alloy.name = 'SR20DET • aluminium'
  iron.name = 'Exhaust steel'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'SR20DET • Red Top'
  type Surface = T.Material
  const box = (m: Surface, p: XYZ, d: XYZ, r = 0) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  function cyl(m: Surface, p: XYZ, r: number, h: number, axis: 'X' | 'Y' | 'Z' = 'Y', n = 18, top = r) {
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
  const top = (x: number, y: number, z: number, dx: number, dz: number, m: Surface) =>
    patch(body, m.name, m, 1, 1, (u, v) => V(x + (u - 0.5) * dx, y, z + (0.5 - v) * dz))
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

  function apron() {
    box(dark, [-1.33, 0.19, 0], [1.205, 0.024, 0.965])
    box(paint, [-0.744, 0.498, 0], [0.047, 0.584, 1.348], 0.013)
    box(seal, [-0.74, 0.791, 0], [0.035, 0.019, 1.343], 0.008)
    for (let i = 0; i < 4; i++) {
      const y = 0.707 + i * 0.015
      tube(
        i === 3 ? seal : iron,
        i === 3 ? 0.007 : 0.004,
        [-0.848, 0.563 + i * 0.009, -0.506],
        [-0.786, 0.67, -0.463],
        [-0.779, y, -0.361],
        [-0.779, y, 0.343],
        [-0.796, y - 0.035, 0.37],
        [-0.814, 0.57, 0.39],
      )
    }
    for (const s of [-1, 1]) {
      box(zinc, [-0.778, 0.73, s * 0.205], [0.019, 0.078, 0.018], 0.003)
      const edge = (x: number) => 0.626 + (x + 1.946) * 0.132
      const wheel = (x: number, y: number) => {
        const d = Math.hypot((x + 1.2375) * 0.931, Math.max(0, y - 0.309))
        return Math.exp(-Math.pow(d / 0.349, 16))
      }
      const apronPoint = (u: number, v: number) => {
        const x = -1.94 + 1.21 * u
        const y =
          0.18 +
          (edge(x) - 0.18 - 0.006 - 0.052 * Math.exp(-Math.pow((x + 1.2375) / 0.139, 4))) *
            Math.sin(v * PI * 0.5)
        return V(x, y, s * (0.661 - (0.035 + 0.186 * wheel(x, y)) * Math.pow(1 - v, 0.268)))
      }
      patch(body, 'Pressed steel inner fender', paint, 56, 20, apronPoint)
      patch(body, 'Wheel arch', dark, 56, 20, (u, v) => {
        const p = apronPoint(u, v)
        p.z += 0.006 * s
        return p
      })
      const rail = box(paint, [-1.332, 0.697, s * 0.642], [1.218, 0.022, 0.066], 0.004)
      rail.rotation.z = 0.131
      for (const x of [-1.86, -1.52, -1.191, -0.898]) stud(x, edge(x) + 0.001, s * 0.644)
      box(iron, [-1.336, 0.249, s * 0.377], [1.184, 0.108, 0.109], 0.015)
      const x = -1.2375,
        z = s * 0.55
      cyl(paint, [x, 0.654, z], 0.162, 0.051, 'Y', 32, 0.136).scale.z = 0.747
      cyl(paint, [x, 0.68, z], 0.138, 0.039, 'Y', 32, 0.116).scale.z = 0.825
      box(paint, [x, 0.671, z + s * 0.049], [0.246, 0.056, 0.143], 0.027)
      cyl(iron, [x, 0.699, z], 0.052, 0.004)
      cyl(seal, [x, 0.701, z], 0.046, 0.006)
      cyl(dark, [x, 0.704, z], 0.028, 0.006)
      cyl(zinc, [x, 0.71, z], 0.014, 0.014, 'Y', 6)
      for (let j = 0; j < 3; j++) {
        const a = ((j + 0.5) * 2 * PI) / 3
        stud(x + 0.072 * Math.cos(a), 0.7, z + s * 0.068 * Math.sin(a), 0.009)
      }
      tube(
        seal,
        0.014,
        [-0.773, 0.581, s * 0.414],
        [-0.965, 0.485, s * 0.377],
        [-1.24, 0.45, s * 0.366],
        [-1.536, 0.397, s * 0.412],
        [-1.803, 0.43, s * 0.385],
      )
    }
    // Bracket and reduction housing for the wiper motor.
    box(iron, [-0.785, 0.696, 0.413], [0.041, 0.114, 0.047], 0.012)
    cyl(alloy, [-0.816, 0.693, 0.408], 0.043, 0.037, 'Z')
    cyl(zinc, [-0.816, 0.693, 0.387], 0.022, 0.014, 'Z', 8)
    // Right-hand-drive brake servo, vacuum line and master cylinder.
    cyl(seal, [-0.824, 0.558, -0.44], 0.133, 0.107, 'X', 32)
    cyl(plastic, [-0.842, 0.558, -0.44], 0.141, 0.021, 'X', 32)
    cyl(iron, [-0.941, 0.559, -0.44], 0.034, 0.16, 'X')
    cyl(tank, [-0.934, 0.623, -0.44], 0.041, 0.082, 'Y', 16, 0.047)
    cap(-0.934, 0.67, -0.44, 0.049)
    tube(
      seal,
      0.014,
      [-0.878, 0.637, -0.475],
      [-0.9, 0.703, -0.472],
      [-0.902, 0.717, -0.277],
      [-0.957, 0.66, -0.254],
      [-0.988, 0.615, -0.265],
    )
    for (let i = 0; i < 2; i++) {
      const x = -0.953 - 0.043 * i
      cyl(zinc, [x, 0.562, -0.404], 0.012, 0.028, 'Z', 6)
      tube(
        chrome,
        0.004,
        [x, 0.562, -0.398],
        [x, 0.552, -0.365],
        [x, 0.444, -0.357],
        [-0.84, 0.413, -0.361],
        [-0.781, 0.49, -0.194 + i * 0.027],
      )
    }
    cyl(iron, [-0.816, 0.699, 0.485], 0.036, 0.147, 'Z')
    cyl(seal, [-0.815, 0.699, 0.549], 0.04, 0.017, 'Z')
    tube(
      seal,
      0.008,
      [-0.823, 0.697, 0.552],
      [-0.853, 0.629, 0.529],
      [-0.85, 0.627, 0.364],
      [-0.792, 0.651, 0.268],
    )
    const plate = decal('NISSAN  •  E-PS13', '#939798', '#171e22', 'bold 52px sans-serif')
    patch(body, plate.name, plate, 1, 1, (u, v) =>
      V(-0.768, 0.748 + (v - 0.5) * 0.052, -0.449 + (u - 0.5) * 0.159),
    )
  }

  function sr20() {
    const x = -1.158,
      z = 0.017
    box(iron, [x, 0.365, z], [0.52, 0.287, 0.232], 0.028)
    box(alloy, [x, 0.537, z], [0.548, 0.123, 0.293], 0.019)
    box(dark, [x, 0.593, z], [0.565, 0.016, 0.304], 0.006)
    box(red, [x, 0.607, z], [0.563, 0.021, 0.301], 0.009)
    box(red, [x, 0.632, z], [0.552, 0.061, 0.279], 0.022)
    for (const s of [-1, 1]) {
      box(red, [x, 0.648, z + s * 0.084], [0.529, 0.075, 0.108], 0.036)
      for (let i = 0; i < 5; i++) {
        const a = -1.414 + 0.126 * i
        cyl(red, [a, 0.62, z + s * 0.143], 0.016, 0.028)
        stud(a, 0.634, z + s * 0.143, 0.006)
      }
      cyl(iron, [-1.432, 0.557, z + s * 0.083], 0.058, 0.036, 'X')
      cyl(alloy, [-1.451, 0.556, z + s * 0.083], 0.037, 0.015, 'X')
    }
    box(red, [-1.389, 0.65, z], [0.116, 0.08, 0.281], 0.039)
    box(alloy, [-1.101, 0.679, z], [0.448, 0.017, 0.083], 0.008)
    const lettering = decal('INTERCOOLER  TURBO', '#bcbdbc', '#181a1b', '900 86px sans-serif', 928)
    top(-1.077, 0.6885, z, 0.306, 0.031, lettering)
    for (const s of [-1, 1])
      for (const a of [-1.31, -0.894]) cyl(iron, [a, 0.688, z + s * 0.029], 0.0045, 0.004, 'Y', 6)
    function word(text: string, a: number, b: number, w: number, h: number) {
      const m = decal(text, 'rgba(0,0,0,0)', '#f0f1eb', 'bold 117px Arial, sans-serif', 1024)
      m.alphaTest = 0.4
      top(a, 0.6865, b, w, h, m)
    }
    word('N I S S A N', -1.025, z - 0.075, 0.206, 0.034)
    word('TWIN CAM   16 VALVE', -1.076, z + 0.075, 0.308, 0.027)
    cap(-1.251, 0.692, z - 0.082, 0.035)
    box(plastic, [-1.251, 0.701, z - 0.082], [0.013, 0.013, 0.063], 0.005)
    top(
      -1.251,
      0.708,
      z - 0.082,
      0.011,
      0.022,
      decal('OIL', '#24272b', '#efda18', 'bold 101px Arial', 196),
    )
    cyl(red, [-1.222, 0.639, 0.163], 0.019, 0.046, 'Z')
    tube(
      seal,
      0.013,
      [-1.222, 0.639, 0.18],
      [-1.24, 0.646, 0.204],
      [-1.295, 0.625, 0.232],
      [-1.376, 0.561, 0.244],
    )
    tube(
      seal,
      0.014,
      [-0.916, 0.649, -0.105],
      [-0.88, 0.688, -0.163],
      [-0.854, 0.672, -0.199],
      [-0.841, 0.536, -0.216],
    )
    // Oil dipstick and front cover fasteners.
    tube(zinc, 0.005, [-1.389, 0.388, -0.129], [-1.423, 0.513, -0.159], [-1.41, 0.607, -0.191])
    add(
      body,
      'Dipstick',
      new T.TorusGeometry(0.012, 0.0036, 7, 18),
      yellow,
      -1.41,
      0.619,
      -0.191,
    ).rotation.y = PI / 3
    cyl(alloy, [-1.439, 0.558, z], 0.035, 0.045, 'X')
    cyl(iron, [-1.464, 0.554, z], 0.024, 0.011, 'X')
    for (const b of [z - 0.132, z, z + 0.132]) {
      cyl(red, [-1.433, 0.61, b], 0.015, 0.019)
      stud(-1.433, 0.621, b, 0.006)
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const angle = (i * 2 * PI) / 3
        cyl(
          zinc,
          [-1.461, 0.556 + Math.sin(angle) * 0.027, z + s * 0.083 + Math.cos(angle) * 0.027],
          0.006,
          0.01,
          'X',
          6,
        )
      }
    // Alternator, water pump, crank pulley and accessory belt.
    cyl(alloy, [-1.356, 0.405, -0.17], 0.079, 0.165, 'X', 24)
    for (let i = 0; i < 5; i++) cyl(iron, [-1.387 + i * 0.015, 0.405, -0.17], 0.082, 0.006, 'X')
    for (const [y, b, r] of [
      [0.312, z, 0.079],
      [0.414, -0.011, 0.064],
      [0.405, -0.17, 0.041],
      [0.396, 0.203, 0.055],
    ]) {
      cyl(iron, [-1.445, y, b], r * 0.85, 0.051, 'X')
      cyl(seal, [-1.469, y, b], r, 0.025, 'X', 28)
      cyl(iron, [-1.484, y, b], r * 0.887, 0.009, 'X')
      cyl(zinc, [-1.492, y, b], 0.014, 0.012, 'X', 6)
    }
    for (const a of [-1.466, -1.475])
      tube(
        seal,
        0.007,
        [a, 0.361, -0.17],
        [a, 0.253, -0.029],
        [a, 0.237, 0.047],
        [a, 0.348, 0.226],
        [a, 0.432, 0.242],
        [a, 0.47, 0.032],
        [a, 0.478, -0.004],
        [a, 0.439, -0.195],
        [a, 0.388, -0.211],
        [a, 0.361, -0.17],
      )
  }

  function induction() {
    // Four inlet runners and fuel rail on the right, with a front-mounted throttle.
    cyl(alloy, [-1.163, 0.486, -0.288], 0.077, 0.421, 'X', 24, 0.063)
    box(alloy, [-1.132, 0.493, -0.286], [0.369, 0.104, 0.111], 0.036)
    box(alloy, [-1.172, 0.511, -0.144], [0.462, 0.103, 0.033], 0.01)
    cyl(alloy, [-1.389, 0.513, -0.285], 0.052, 0.085, 'X', 24)
    box(alloy, [-1.426, 0.512, -0.285], [0.013, 0.119, 0.122], 0.016)
    cyl(zinc, [-1.383, 0.54, -0.208], 0.023, 0.055, 'Z')
    cyl(iron, [-1.384, 0.54, -0.182], 0.031, 0.009, 'Z')
    tube(
      iron,
      0.005,
      [-1.412, 0.544, -0.176],
      [-1.384, 0.57, -0.175],
      [-1.202, 0.613, -0.229],
      [-0.9, 0.69, -0.303],
      [-0.784, 0.679, -0.273],
    )
    for (let i = 0; i < 4; i++) {
      const x = -1.326 + 0.105 * i
      tube(
        alloy,
        0.034,
        [x, 0.536, -0.145],
        [x, 0.574, -0.181],
        [x + 0.014, 0.585, -0.234],
        [x + 0.024, 0.546, -0.286],
        [x + 0.024, 0.502, -0.3],
      )
      cyl(alloy, [x + 0.008, 0.582, -0.217], 0.041, 0.018, 'Z')
      cyl(zinc, [x, 0.6, -0.174], 0.018, 0.042)
      box(iron, [x, 0.618, -0.18], [0.037, 0.023, 0.049], 0.007)
      box(plastic, [x, 0.626, -0.202], [0.031, 0.024, 0.021], 0.005)
      tube(seal, 0.006, [x, 0.625, -0.209], [x - 0.008, 0.639, -0.231], [x - 0.023, 0.633, -0.251])
      stud(x + 0.019, 0.614, -0.228, 0.005)
    }
    tube(
      plastic,
      0.012,
      [-1.415, 0.519, -0.368],
      [-1.36, 0.611, -0.299],
      [-1.255, 0.636, -0.254],
      [-1.015, 0.634, -0.25],
      [-0.93, 0.639, -0.222],
      [-0.86, 0.578, -0.24],
    )
    cyl(zinc, [-1.167, 0.622, -0.156], 0.011, 0.45, 'X')
    cyl(chrome, [-1.167, 0.644, -0.156], 0.006, 0.45, 'X')
    for (const a of [-1.322, -1.116, -0.997]) {
      box(alloy, [a, 0.639, -0.156], [0.026, 0.029, 0.022], 0.006)
      stud(a, 0.653, -0.158, 0.005)
    }
    tube(
      seal,
      0.011,
      [-1.387, 0.622, -0.162],
      [-1.435, 0.613, -0.174],
      [-1.483, 0.52, -0.156],
      [-1.449, 0.395, -0.208],
    )
    tube(
      seal,
      0.009,
      [-0.935, 0.622, -0.155],
      [-0.866, 0.622, -0.172],
      [-0.846, 0.52, -0.307],
      [-0.818, 0.328, -0.346],
    )
    // Cast exhaust runners merge over the turbine. Compressor inlet faces forwards.
    box(iron, [-1.15, 0.531, 0.168], [0.457, 0.096, 0.02], 0.009)
    for (let i = 0; i < 4; i++) {
      const x = -1.327 + 0.107 * i
      tube(
        iron,
        0.028,
        [x, 0.519, 0.163],
        [x, 0.507, 0.209],
        [x, 0.492, 0.255],
        [-1.126 + 0.042 * i, 0.474, 0.27],
        [-1.084, 0.427, 0.266],
      )
    }
    cyl(iron, [-1.089, 0.412, 0.273], 0.099, 0.081, 'X', 24)
    cyl(zinc, [-1.152, 0.412, 0.273], 0.039, 0.069, 'X')
    cyl(alloy, [-1.214, 0.412, 0.273], 0.092, 0.079, 'X', 28)
    const scroll = add(
      body,
      'Compressor volute',
      new T.TorusGeometry(0.063, 0.034, 10, 28),
      alloy,
      -1.241,
      0.412,
      0.273,
    )
    scroll.rotation.y = PI / 2
    cyl(alloy, [-1.281, 0.412, 0.273], 0.046, 0.082, 'X')
    tube(
      iron,
      0.039,
      [-1.055, 0.412, 0.273],
      [-0.948, 0.391, 0.259],
      [-0.888, 0.279, 0.245],
      [-0.824, 0.218, 0.209],
      [-0.733, 0.203, 0.191],
    )
    // Rolled heat shield with creases and two retaining bolts.
    const shield = (u: number, v: number) => {
      const a = v * 1.655 - 0.026
      const d = Math.sin(u * PI)
      return V(
        -1.237 + 0.297 * u,
        0.496 + (0.083 + 0.032 * d) * Math.cos(a),
        0.197 + (0.129 + 0.023 * d) * Math.sin(a),
      )
    }
    patch(body, 'Stainless heat shield', alloy, 14, 13, shield)
    for (const t of [0.151, 0.753]) {
      const x = -1.237 + 0.297 * t
      tube(iron, 0.003, ...Array.from({ length: 8 }, (_, i) => shield(t, i / 7).toArray() as XYZ))
      stud(x, 0.579 + 0.032 * Math.sin(t * PI), 0.217)
    }
    cyl(iron, [-1.074, 0.566, 0.264], 0.027, 0.096)
    cyl(zinc, [-1.074, 0.611, 0.264], 0.025, 0.017, 'Y', 8)
    tube(
      chrome,
      0.007,
      [-1.075, 0.618, 0.262],
      [-1.021, 0.661, 0.248],
      [-0.906, 0.679, 0.242],
      [-0.88, 0.714, 0.299],
      [-0.774, 0.69, 0.358],
    )
    tube(
      seal,
      0.012,
      [-0.943, 0.538, 0.171],
      [-0.943, 0.6, 0.197],
      [-0.909, 0.681, 0.231],
      [-1.035, 0.676, 0.277],
      [-1.106, 0.664, 0.263],
      [-1.107, 0.568, 0.271],
    )
    // Air box, meter, intake elbow and breather.
    box(plastic, [-1.566, 0.416, 0.49], [0.281, 0.209, 0.202], 0.029)
    box(seal, [-1.565, 0.516, 0.49], [0.288, 0.022, 0.208], 0.01)
    box(plastic, [-1.565, 0.539, 0.49], [0.274, 0.044, 0.198], 0.02)
    box(plastic, [-1.566, 0.563, 0.49], [0.241, 0.012, 0.169], 0.006)
    for (const a of [-1.67, -1.47])
      for (const b of [0.394, 0.587]) {
        box(iron, [a, 0.523, b], [0.02, 0.039, 0.014], 0.004)
        stud(a, 0.559, b, 0.005)
      }
    const filterTag = decal('NISSAN     AIR   FILTER', '#26282d', '#909298', 'bold 54px Arial')
    top(-1.603, 0.57, 0.525, 0.131, 0.034, filterTag)
    tube(
      plastic,
      0.055,
      [-1.705, 0.423, 0.486],
      [-1.772, 0.392, 0.455],
      [-1.829, 0.318, 0.385],
      [-1.927, 0.312, 0.385],
    )
    tube(
      seal,
      0.045,
      [-1.304, 0.412, 0.273],
      [-1.356, 0.409, 0.275],
      [-1.393, 0.438, 0.308],
      [-1.439, 0.483, 0.379],
      [-1.493, 0.486, 0.442],
    )
    cyl(iron, [-1.314, 0.411, 0.273], 0.049, 0.014, 'X', 22)
    for (let i = 0; i < 6; i++) cyl(plastic, [-1.324 - i * 0.008, 0.411, 0.273], 0.047, 0.004, 'X', 22)
    const maf = cyl(plastic, [-1.432, 0.473, 0.361], 0.057, 0.066, 'Z')
    maf.rotation.y = -0.58
    box(plastic, [-1.427, 0.518, 0.352], [0.068, 0.039, 0.073], 0.009).rotation.y = -0.58
    tube(
      seal,
      0.008,
      [-1.45, 0.529, 0.327],
      [-1.493, 0.509, 0.305],
      [-1.466, 0.39, 0.256],
      [-1.489, 0.343, 0.343],
    )
    tube(
      seal,
      0.015,
      [-1.391, 0.473, 0.322],
      [-1.321, 0.591, 0.343],
      [-1.257, 0.617, 0.324],
      [-1.2, 0.633, 0.303],
      [-1.135, 0.627, 0.276],
      [-1.113, 0.631, 0.207],
      [-1.119, 0.635, 0.151],
    )
    // Compressor to side-mount intercooler. Return runs over the fan to the throttle.
    tube(
      alloy,
      0.033,
      [-1.213, 0.469, 0.23],
      [-1.247, 0.541, 0.232],
      [-1.296, 0.584, 0.232],
      [-1.368, 0.586, 0.232],
    )
    for (let i = 0; i < 4; i++) cyl(alloy, [-1.337 - 0.009 * i, 0.585, 0.232], 0.036, 0.004, 'X')
    tube(
      plastic,
      0.034,
      [-1.354, 0.585, 0.232],
      [-1.402, 0.58, 0.232],
      [-1.464, 0.55, 0.237],
      [-1.602, 0.527, 0.326],
      [-1.719, 0.5, 0.426],
      [-1.849, 0.395, 0.467],
      [-1.905, 0.31, 0.47],
    )
    for (const a of [-1.385, -1.401]) cyl(chrome, [a, 0.58, 0.232], 0.037, 0.008, 'X').rotation.z -= 0.12
    tube(
      plastic,
      0.036,
      [-1.905, 0.31, 0.552],
      [-1.828, 0.456, 0.486],
      [-1.744, 0.574, 0.36],
      [-1.667, 0.636, 0.277],
      [-1.663, 0.634, 0.224],
      [-1.729, 0.61, 0.136],
      [-1.73, 0.608, -0.185],
      [-1.706, 0.602, -0.269],
      [-1.623, 0.577, -0.293],
      [-1.51, 0.53, -0.285],
      [-1.443, 0.514, -0.285],
      [-1.423, 0.513, -0.285],
    )
    cyl(seal, [-1.459, 0.519, -0.285], 0.042, 0.061, 'X').rotation.z -= 0.161
    for (const a of [-1.483, -1.441])
      cyl(chrome, [a, 0.517 - (a + 1.45) * 0.152, -0.285], 0.043, 0.009, 'X').rotation.z -= 0.16
    tube(
      seal,
      0.014,
      [-1.668, 0.588, -0.279],
      [-1.587, 0.61, -0.23],
      [-1.468, 0.611, -0.193],
      [-1.446, 0.58, -0.143],
    )
  }

  function cooling() {
    // Stamped slam panel and latch.
    box(dark, [-1.922, 0.39, 0], [0.038, 0.399, 1.214], 0.009)
    box(paint, [-1.894, 0.571, 0], [0.101, 0.042, 1.314], 0.012)
    box(paint, [-1.886, 0.595, 0], [0.115, 0.033, 0.709], 0.011)
    box(iron, [-1.915, 0.612, 0], [0.055, 0.008, 0.076], 0.004)
    box(dark, [-1.919, 0.616, 0], [0.029, 0.007, 0.042], 0.003)
    for (const s of [-1, 1]) {
      box(paint, [-1.877, 0.594, 0.43 * s], [0.076, 0.026, 0.392], 0.01)
      for (const b of [0.094, 0.286, 0.583]) stud(-1.879, b < 0.36 ? 0.612 : 0.607, s * b, 0.006)
      cyl(dark, [-1.887, 0.608, 0.46 * s], 0.014, 0.006)
      cyl(plastic, [-1.88, 0.61, 0.53 * s], 0.022, 0.021)
    }
    const caution = decal('CAUTION   •   FAN', '#E3BE47', '#382d19', 'bold 61px Arial')
    const ac = decal('R12    A/C', '#27609f', '#fff', 'bold 78px Arial')
    for (const [z, w, m] of [
      [-0.19, 0.121, caution],
      [0.19, 0.097, ac],
    ] as const)
      patch(body, m.name, m, 1, 1, (u, v) => V(-1.891 + (v - 0.5) * 0.031, 0.6125, z + (u - 0.5) * w))
    // Compact side-mount charge cooler feeding the crossover above the fan.
    box(iron, [-1.873, 0.251, 0.514], [0.113, 0.157, 0.184], 0.017)
    for (const z of [0.47, 0.552]) cyl(alloy, [-1.905, 0.321, z], 0.038, 0.032)
    for (let i = 0; i < 8; i++) box(alloy, [-1.816, 0.2 + 0.013 * i, 0.514], [0.012, 0.006, 0.171])
    // Copper/brass radiator, tank and mechanical fan shroud.
    box(iron, [-1.798, 0.406, 0], [0.059, 0.372, 0.712], 0.011)
    box(seal, [-1.79, 0.59, 0], [0.068, 0.055, 0.712], 0.014)
    box(dark, [-1.759, 0.39, -0.021], [0.032, 0.373, 0.615], 0.013)
    cyl(plastic, [-1.69, 0.414, -0.011], 0.194, 0.139, 'X', 36, 0.18)
    cyl(dark, [-1.618, 0.414, -0.011], 0.166, 0.009, 'X', 36)
    for (let j = 0; j < 7; j++) {
      const a = (2 * PI * j) / 7
      const blade = box(
        tank,
        [-1.608, 0.414 + 0.082 * Math.sin(a), -0.011 + 0.082 * Math.cos(a)],
        [0.015, 0.055, 0.143],
        0.007,
      )
      blade.rotation.set(-a, 0, 0.354, 'XYZ')
    }
    cyl(iron, [-1.57, 0.414, -0.011], 0.061, 0.073, 'X')
    cyl(iron, [-1.51, 0.414, -0.011], 0.029, 0.089, 'X')
    for (const s of [-1, 1]) {
      box(plastic, [-1.816, 0.616, s * 0.214], [0.124, 0.014, 0.037], 0.006)
      cyl(seal, [-1.791, 0.622, s * 0.214], 0.024, 0.01)
      stud(-1.791, 0.628, s * 0.214, 0.009)
      stud(-1.864, 0.622, s * 0.214, 0.008)
    }
    cyl(alloy, [-1.79, 0.62, 0], 0.026, 0.025)
    box(chrome, [-1.79, 0.633, 0], [0.022, 0.01, 0.074], 0.004)
    cyl(chrome, [-1.79, 0.636, 0], 0.029, 0.008)
    cyl(yellow, [-1.79, 0.641, 0], 0.022, 0.003)
    box(plastic, [-1.656, 0.595, -0.049], [0.086, 0.019, 0.036], 0.006)
    stud(-1.644, 0.604, -0.049, 0.006)

    tube(
      seal,
      0.008,
      [-1.794, 0.622, 0.022],
      [-1.812, 0.618, 0.139],
      [-1.819, 0.57, 0.297],
      [-1.71, 0.416, 0.313],
    )
    tube(
      seal,
      0.023,
      [-1.796, 0.566, 0.267],
      [-1.727, 0.567, 0.267],
      [-1.599, 0.526, 0.206],
      [-1.526, 0.52, 0.149],
      [-1.436, 0.525, 0.128],
    )
    cyl(iron, [-1.749, 0.567, 0.267], 0.026, 0.012, 'X')
    tube(
      seal,
      0.023,
      [-1.79, 0.265, -0.262],
      [-1.597, 0.259, -0.267],
      [-1.464, 0.291, -0.171],
      [-1.404, 0.337, -0.136],
    )
  }

  function electrical() {
    // Small Japanese battery with removable terminal boot, vent caps and hold-down bar.
    const x = -1.724,
      z = -0.49
    box(iron, [x, 0.369, z], [0.212, 0.05, 0.247], 0.01)
    box(plastic, [x, 0.461, z], [0.187, 0.172, 0.238], 0.009)
    box(dark, [x, 0.546, z], [0.195, 0.026, 0.246], 0.006)
    box(iron, [x, 0.563, z], [0.019, 0.009, 0.259], 0.004).rotation.y = 0.037
    for (const s of [-1, 1]) {
      cyl(zinc, [x, 0.49, z + 0.128 * s], 0.004, 0.173, 'Y', 8)
      stud(x, 0.567, z + 0.128 * s, 0.006)
      const a = x + 0.053,
        b = z + s * 0.079
      cyl(iron, [a, 0.566, b], 0.017, 0.019)
      box(s === 1 ? red : seal, [a, 0.575, b], [0.058, 0.034, 0.047], 0.007)
      if (s === 1)
        for (let j = 0; j < 2; j++)
          box(tank, [a, 0.5925, b], j ? [0.017, 0.001, 0.004] : [0.004, 0.001, 0.017])
    }
    for (let j = 0; j < 6; j++)
      cyl(plastic, [x - 0.021, 0.561, z - 0.088 + j * 0.035], 0.013, 0.006, 'Y', 10)
    const batt = decal('12V     40B19L', '#ffd431', '#16181b', '900 72px Arial')
    patch(body, batt.name, batt, 1, 1, (u, v) =>
      V(x - 0.065 + (v - 0.5) * 0.038, 0.56, z - 0.034 + (u - 0.5) * 0.136),
    )
    tube(
      seal,
      0.01,
      [x + 0.065, 0.57, z + 0.08],
      [-1.621, 0.582, -0.418],
      [-1.599, 0.579, -0.385],
      [-1.603, 0.492, -0.349],
      [-1.569, 0.424, -0.306],
      [-1.434, 0.413, -0.215],
    )
    tube(
      seal,
      0.008,
      [x + 0.064, 0.57, z - 0.08],
      [-1.615, 0.566, -0.592],
      [-1.603, 0.479, -0.584],
      [-1.568, 0.481, -0.561],
    )
    // Expansion bottle, washer neck, fuse panel and steering fluid reservoir.
    box(tank, [-1.518, 0.52, -0.512], [0.159, 0.17, 0.177], 0.042)
    box(tank, [-1.517, 0.519, -0.512], [0.165, 0.013, 0.182], 0.006)
    cyl(tank, [-1.519, 0.607, -0.502], 0.031, 0.019)
    cap(-1.519, 0.62, -0.502, 0.024, yellow)
    tube(
      seal,
      0.007,
      [-1.512, 0.58, -0.432],
      [-1.512, 0.581, -0.392],
      [-1.595, 0.541, -0.378],
      [-1.732, 0.54, -0.347],
      [-1.789, 0.581, -0.326],
      [-1.789, 0.621, -0.263],
      [-1.803, 0.623, -0.022],
    )
    cyl(tank, [-1.583, 0.504, -0.588], 0.023, 0.154)
    cyl(tank, [-1.583, 0.588, -0.588], 0.031, 0.015)
    box(plastic, [-1.369, 0.458, -0.359], [0.252, 0.125, 0.081], 0.013)
    top(
      -1.369,
      0.522,
      -0.359,
      0.204,
      0.046,
      decal('FUSE  &  RELAY', '#191b20', '#d5723f', 'bold 68px Arial'),
    )
    box(plastic, [-1.342, 0.519, 0.48], [0.148, 0.18, 0.144], 0.013)
    box(plastic, [-1.345, 0.609, 0.48], [0.152, 0.043, 0.149], 0.018)
    cyl(iron, [-1.353, 0.486, 0.376], 0.051, 0.144)
    cyl(plastic, [-1.353, 0.554, 0.376], 0.052, 0.032)
    cap(-1.353, 0.576, 0.376, 0.042)
    tube(
      seal,
      0.014,
      [-1.352, 0.459, 0.341],
      [-1.382, 0.43, 0.316],
      [-1.407, 0.358, 0.288],
      [-1.39, 0.363, 0.197],
    )
  }
  apron()
  sr20()
  induction()
  cooling()
  electrical()
}
