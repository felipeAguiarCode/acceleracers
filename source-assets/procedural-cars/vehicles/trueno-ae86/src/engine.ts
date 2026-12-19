import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish): void {
  const alloy = mat(0xcbcaca, 0.5, 0.34),
    iron = mat(0x737574, 0.64, 0.42),
    plastic = mat(0x25272a, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xded8be, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xad0715, 0.36, 0.265)
  alloy.name = '4A-GE • cast aluminium'
  iron.name = 'Exhaust steel'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'Positive terminal'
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
    box(dark, [-1.187, 0.193, 0], [0.94, 0.025, 1.016])
    box(dark, [-1.754, 0.193, 0], [0.205, 0.025, 0.72])
    box(paint, [-0.726, 0.499, 0], [0.074, 0.594, 1.228], 0.014)
    box(seal, [-0.748, 0.793, 0], [0.029, 0.019, 1.221], 0.006)
    for (let i = 0; i < 4; i++) {
      const y = 0.701 + i * 0.014
      tube(
        i === 3 ? seal : iron,
        i === 3 ? 0.007 : 0.004,
        [-0.848, 0.563 + i * 0.009, -0.506],
        [-0.786, 0.67, -0.463],
        [-0.779, y, -0.34],
        [-0.779, y + 0.013, -0.237],
        [-0.779, y + 0.009, 0.211],
        [-0.779, y, 0.343],
        [-0.796, y - 0.035, 0.37],
        [-0.814, 0.57, 0.39],
      )
    }
    for (const s of [-1, 1]) {
      box(zinc, [-0.778, 0.73, s * 0.205], [0.019, 0.078, 0.018], 0.003)
      const edge = (x: number) => 0.617 + (x + 1.86) * 0.152
      const wheel = (x: number, y: number) => {
        const d = Math.hypot((x + 1.2) * 0.931, Math.max(0, y - 0.294))
        return Math.exp(-Math.pow(d / 0.34, 16))
      }
      const apronPoint = (u: number, v: number) => {
        const x = -1.665 + 0.936 * u
        const y =
          0.18 +
          (edge(x) - 0.18 - 0.006 - 0.052 * Math.exp(-Math.pow((x + 1.2) / 0.139, 4))) *
            Math.sin(v * PI * 0.5)
        return V(x, y, s * (0.612 - (0.035 + 0.164 * wheel(x, y)) * Math.pow(1 - v, 0.268)))
      }
      patch(body, 'Pressed steel inner fender', paint, 56, 20, apronPoint)
      patch(body, 'Wheel arch', dark, 56, 20, (u, v) => {
        const p = apronPoint(u, v)
        p.z += 0.006 * s
        return p
      })

      const rail = box(paint, [-1.196, edge(-1.196), s * 0.589], [0.942, 0.016, 0.056], 0.004)
      rail.rotation.z = 0.151
      for (const x of [-1.63, -1.444, -1.014, -0.825]) stud(x, edge(x) + 0.008, s * 0.59, 0.005)
      box(iron, [-1.287, 0.255, s * 0.3], [1.112, 0.102, 0.105], 0.013)
      box(paint, [-1.653, 0.393, s * 0.483], [0.022, 0.39, 0.257], 0.009)
      box(paint, [-1.751, 0.412, s * 0.352], [0.195, 0.405, 0.022], 0.009)
      const x = -1.2,
        z = s * 0.52
      cyl(paint, [x, 0.63, z], 0.151, 0.088, 'Y', 32, 0.127).scale.z = 0.643
      cyl(paint, [x, 0.674, z], 0.128, 0.041, 'Y', 32, 0.11).scale.z = 0.723
      box(paint, [x, 0.648, z + s * 0.032], [0.229, 0.075, 0.125], 0.027)
      cyl(iron, [x, 0.695, z], 0.052, 0.004)
      cyl(seal, [x, 0.698, z], 0.046, 0.006)
      cyl(dark, [x, 0.701, z], 0.028, 0.006)
      cyl(zinc, [x, 0.707, z], 0.014, 0.014, 'Y', 6)
      for (let j = 0; j < 3; j++) {
        const a = ((j + 0.5) * 2 * PI) / 3
        stud(x + 0.072 * Math.cos(a), 0.695, z + s * 0.068 * Math.sin(a), 0.009)
      }
      tube(
        seal,
        0.014,
        [-0.773, 0.581, s * 0.414],
        [-0.965, 0.485, s * 0.377],
        [-1.24, 0.45, s * 0.366],
        [-1.536, 0.397, s * 0.412],
        [-1.656, 0.43, s * 0.352],
      )
    }
    // Wrapped engine harness and the two coolant lines through the bulkhead.
    box(plastic, [-0.77, 0.763, 0.017], [0.02, 0.047, 0.195], 0.012)
    for (const s of [-1, 1]) {
      cyl(iron, [-0.784, 0.765, 0.017 + s * 0.078], 0.005, 0.004, 'X', 6)
      const z = 0.019 + s * 0.036
      cyl(seal, [-0.771, 0.616, z], 0.031, 0.02, 'X')
      tube(
        plastic,
        0.015,
        [-0.766, 0.616, z],
        [-0.825, 0.617, z],
        [-0.889, 0.559, z + 0.04],
        [-0.937, 0.501, z + 0.051],
      )
      cyl(zinc, [-0.804, 0.617, z], 0.017, 0.012, 'X')
    }
    tube(
      plastic,
      0.013,
      [-0.78, 0.754, 0.048],
      [-0.804, 0.706, 0.043],
      [-0.796, 0.701, -0.163],
      [-0.835, 0.669, -0.289],
      [-0.936, 0.515, -0.347],
      [-1.152, 0.51, -0.376],
      [-1.402, 0.451, -0.411],
    )
    for (const z of [-0.145, -0.083, 0.014]) {
      cyl(seal, [-0.8, 0.704, z], 0.017, 0.012, 'Z')
    }
    tube(
      yellow,
      0.004,
      [-0.812, 0.697, -0.097],
      [-0.817, 0.693, -0.161],
      [-0.863, 0.644, -0.202],
      [-0.958, 0.604, -0.2],
    )
    const throttle = box(plastic, [-0.859, 0.714, -0.152], [0.058, 0.031, 0.04], 0.005)
    throttle.rotation.y = 0.34
    cyl(zinc, [-0.914, 0.7, -0.18], 0.01, 0.034, 'X')
    // Bracket and reduction housing for the wiper motor.
    box(iron, [-0.785, 0.696, 0.413], [0.041, 0.114, 0.047], 0.012)
    cyl(alloy, [-0.816, 0.693, 0.408], 0.043, 0.037, 'Z')
    cyl(zinc, [-0.816, 0.693, 0.387], 0.022, 0.014, 'Z', 8)
    cyl(iron, [-0.816, 0.699, 0.501], 0.039, 0.021, 'Z')
    // Right-hand-drive brake servo, vacuum line and master cylinder.
    cyl(seal, [-0.824, 0.558, -0.44], 0.133, 0.107, 'X', 32)
    cyl(plastic, [-0.842, 0.558, -0.44], 0.141, 0.021, 'X', 32)
    cyl(iron, [-0.941, 0.559, -0.44], 0.034, 0.16, 'X')
    cyl(tank, [-0.934, 0.623, -0.44], 0.041, 0.082, 'Y', 16, 0.047)
    cap(-0.934, 0.67, -0.44, 0.049)
    cyl(zinc, [-0.901, 0.559, -0.44], 0.042, 0.013, 'X')
    box(iron, [-1.103, 0.619, -0.411], [0.072, 0.021, 0.048], 0.004)
    box(plastic, [-1.103, 0.642, -0.411], [0.057, 0.031, 0.033], 0.005)
    tube(
      seal,
      0.006,
      [-0.938, 0.661, -0.479],
      [-0.971, 0.639, -0.487],
      [-1.024, 0.642, -0.429],
      [-1.097, 0.641, -0.413],
      [-1.132, 0.611, -0.408],
      [-1.214, 0.486, -0.37],
    )
    cyl(tank, [-0.905, 0.711, -0.345], 0.017, 0.049, 'Z')
    tube(
      zinc,
      0.004,
      [-1.386, 0.506, -0.448],
      [-1.354, 0.529, -0.478],
      [-1.339, 0.591, -0.504],
      [-1.335, 0.643, -0.444],
      [-1.296, 0.636, -0.392],
      [-1.138, 0.553, -0.372],
      [-1.061, 0.424, -0.363],
    )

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
    const plate = decal('TOYOTA  •  E-AE86', '#939798', '#171e22', 'bold 52px sans-serif')
    patch(body, plate.name, plate, 1, 1, (u, v) =>
      V(-0.768, 0.748 + (v - 0.5) * 0.052, -0.449 + (u - 0.5) * 0.159),
    )
  }

  // Twin-cam cylinder head. The plug wells are on the engine centreline,
  // with an individual cam housing and a separate rubber gasket on either side.
  const cylinders = [-1.31, -1.21, -1.11, -1.01]
  const lead = mat(0x1e5fd8, 0.06, 0.37)
  lead.name = 'High tension cable'
  function lettering(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    text: string,
    color: string,
  ) {
    const ink = decal(text, 'rgba(0,0,0,0)', color, '900 112px Arial', 512)
    ink.alphaTest = 0.3
    ink.metalness = 0.31
    top(x, y, z, w, h, ink)
  }
  function fourAG() {
    const x = -1.155,
      z = 0
    box(iron, [x, 0.368, z], [0.505, 0.257, 0.218], 0.028)
    box(seal, [x, 0.239, z], [0.499, 0.018, 0.234], 0.006)
    box(plastic, [x, 0.219, z], [0.485, 0.048, 0.219], 0.015)
    cyl(iron, [-0.838, 0.365, 0], 0.163, 0.196, 'X', 28, 0.12)
    cyl(iron, [-0.907, 0.363, 0], 0.16, 0.028, 'X', 28)
    box(alloy, [x, 0.539, z], [0.488, 0.113, 0.284], 0.019)
    for (const y of [0.49, 0.58]) box(iron, [x, y, z], [0.493, 0.008, 0.292], 0.004)
    box(plastic, [x, 0.615, z], [0.473, 0.072, 0.096], 0.008)
    for (const s of [-1, 1]) {
      const b = 0.089 * s
      box(seal, [x, 0.598, b], [0.477, 0.013, 0.111], 0.006)
      box(alloy, [x, 0.612, b], [0.473, 0.021, 0.109], 0.008)
      box(alloy, [x, 0.634, b], [0.466, 0.061, 0.098], 0.021)
      for (const a of [-1.359, -1.257, -1.158, -1.057, -0.948]) {
        cyl(alloy, [a, 0.636, 0.133 * s], 0.013, 0.035)
        stud(a, 0.653, 0.133 * s, 0.006)
      }
      for (const a of [-1.352, -1.158, -0.956]) {
        cyl(alloy, [a, 0.638, s * 0.052], 0.013, 0.052)
        stud(a, 0.664, s * 0.052, 0.006)
      }
      // The round ends of the cam sprocket cover emerge above the belt case.
      cyl(plastic, [-1.409, 0.594, s * 0.072], 0.08, 0.052, 'X', 32)
      cyl(iron, [-1.382, 0.594, s * 0.072], 0.078, 0.005, 'X', 32)
      box(plastic, [-1.414, 0.546, s * 0.083], [0.038, 0.102, 0.088], 0.01)
    }
    lettering(-1.208, 0.6651, -0.089, 0.147, 0.044, 'TWIN CAM', '#111519')
    lettering(-1.051, 0.6651, -0.089, 0.163, 0.044, '16 VALVE', '#1161b8')
    lettering(-1.175, 0.6651, 0.09, 0.208, 0.046, 'TOYOTA', '#12161e')
    lettering(-1.01, 0.6651, 0.09, 0.113, 0.043, '1600', '#12161e')
    cap(-1.346, 0.676, -0.088, 0.035)
    for (let j = 0; j < 10; j++) {
      const a = (PI * j) / 5
      cyl(
        plastic,
        [-1.346 + 0.033 * Math.sin(a), 0.676, -0.088 + 0.033 * Math.cos(a)],
        0.005,
        0.012,
        'Y',
        7,
      )
    }
    box(plastic, [-1.346, 0.686, -0.088], [0.013, 0.008, 0.053], 0.004).rotation.y = 0.44
    box(plastic, [-1.406, 0.492, 0], [0.036, 0.197, 0.166], 0.015)
    box(plastic, [-1.41, 0.595, 0], [0.055, 0.131, 0.177], 0.018)
    const stripe = decal('4A-GE', '#111318', '#f3f2ed', 'italic bold 98px Arial')
    patch(body, stripe.name, stripe, 1, 1, (u, v) =>
      V(-1.438, 0.59 + (v - 0.5) * 0.031, 0.016 + (u - 0.5) * 0.112),
    )
    for (const b of [-0.126, 0.126]) {
      cyl(iron, [-1.438, 0.615, b], 0.009, 0.007, 'X')
      cyl(zinc, [-1.442, 0.615, b], 0.006, 0.008, 'X', 6)
    }
    // Distributor driven from the exhaust side of the head.
    cyl(iron, [-1.319, 0.57, 0.155], 0.047, 0.088, 'Z')
    cyl(plastic, [-1.319, 0.57, 0.208], 0.058, 0.062, 'Z', 18)
    cyl(seal, [-1.319, 0.57, 0.238], 0.055, 0.012, 'Z')
    for (let j = 0; j < 4; j++) {
      const a = cylinders[j],
        b = 0.012 * (3 - j),
        h = 0.557 + 0.032 * (j % 2),
        offset = -1.34 + 0.043 * Math.floor(j / 2)
      box(seal, [a, 0.651, 0], [0.071, 0.005, 0.073], 0.005)
      cyl(dark, [a, 0.657, 0], 0.028, 0.008, 'Y', 20)
      cyl(plastic, [a, 0.664, 0], 0.022, 0.012, 'Y', 20)
      cyl(iron, [a, 0.668, 0], 0.0145, 0.007)
      cyl(plastic, [a, 0.68, 0], 0.013, 0.019)
      cyl(plastic, [offset, h, 0.256], 0.013, 0.037, 'Z')
      tube(
        lead,
        0.0057,
        [a, 0.684, 0],
        [a - 0.006, 0.69, 0.033],
        [a - 0.015, 0.683, 0.096],
        [a - 0.057 + j * 0.002, 0.685, 0.139 + b],
        [-1.381 + j * 0.024, 0.681, 0.211 + b],
        [offset - 0.016, 0.647, 0.279 + b],
        [offset, h, 0.309 - 0.011 * (j % 2)],
        [offset, h, 0.265],
      )
    }
    box(plastic, [-1.184, 0.685, 0.165], [0.012, 0.018, 0.029], 0.004)
    box(plastic, [-1.279, 0.683, 0.199], [0.012, 0.018, 0.042], 0.004)
    const clip = box(plastic, [-1.342, 0.669, 0.254], [0.093, 0.017, 0.013], 0.004)
    clip.rotation.y = 0.48
    box(iron, [-0.797, 0.636, 0.294], [0.088, 0.082, 0.037], 0.01)
    cyl(zinc, [-0.856, 0.635, 0.294], 0.041, 0.019, 'X')
    tube(
      plastic,
      0.008,
      [-0.85, 0.665, 0.293],
      [-0.863, 0.708, 0.291],
      [-0.81, 0.725, 0.237],
      [-0.76, 0.711, 0.226],
    )
    cyl(iron, [-0.862, 0.635, 0.294], 0.039, 0.108, 'X')
    cyl(plastic, [-0.927, 0.635, 0.294], 0.032, 0.046, 'X')
    tube(
      lead,
      0.0057,
      [-1.321, 0.574, 0.234],
      [-1.316, 0.546, 0.299],
      [-1.228, 0.591, 0.321],
      [-1.112, 0.666, 0.296],
      [-1.018, 0.651, 0.292],
      [-0.937, 0.635, 0.294],
    )
    // Nylon retainer at the front of the distributor loom.
    tube(
      seal,
      0.006,
      [-1.408, 0.598, 0.156],
      [-1.422, 0.639, 0.139],
      [-1.423, 0.679, 0.071],
      [-1.421, 0.667, 0],
      [-1.423, 0.679, -0.068],
      [-1.417, 0.648, -0.136],
      [-1.362, 0.591, -0.17],
    )
    for (const b of [-0.094, 0.094]) cyl(iron, [-1.422, 0.673, b], 0.009, 0.012, 'Z')
    // Water bypass line and dipstick.
    cyl(alloy, [-1.424, 0.526, 0.127], 0.028, 0.061, 'X')
    tube(
      iron,
      0.006,
      [-1.361, 0.354, 0.113],
      [-1.422, 0.411, 0.143],
      [-1.432, 0.52, 0.179],
      [-1.431, 0.587, 0.176],
    )
    cyl(yellow, [-1.431, 0.58, 0.176], 0.011, 0.024)
    add(
      body,
      'Dipstick',
      new T.TorusGeometry(0.012, 0.0044, 7, 14),
      yellow,
      -1.431,
      0.6,
      0.176,
    ).rotation.y = 1.16
    cyl(iron, [-1.345, 0.396, 0.203], 0.067, 0.18, 'X', 20)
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
    // Two inlet ports per cylinder, a T-VIS butterfly plate, the rail and four injectors.
    box(iron, [-1.153, 0.542, -0.158], [0.424, 0.081, 0.033], 0.01)
    for (const a of cylinders) {
      for (const offset of [-0.021, 0.021]) {
        const q = a + offset
        tube(
          alloy,
          0.021,
          [q, 0.545, -0.157],
          [q, 0.529, -0.203],
          [q, 0.497, -0.251],
          [q, 0.509, -0.31],
          [q, 0.586, -0.293],
        )
        cyl(iron, [q, 0.541, -0.18], 0.024, 0.011, 'Z')
      }
      cyl(zinc, [a, 0.572, -0.186], 0.012, 0.061, 'Y', 10).rotation.x = -0.43
      box(plastic, [a, 0.593, -0.208], [0.027, 0.03, 0.028], 0.006)
      tube(seal, 0.005, [a, 0.59, -0.21], [a, 0.619, -0.213], [a + 0.047, 0.614, -0.203])
    }
    cyl(zinc, [-1.156, 0.607, -0.177], 0.011, 0.445, 'X', 10)
    cyl(iron, [-0.943, 0.607, -0.177], 0.021, 0.032, 'Y', 14)
    tube(
      seal,
      0.006,
      [-0.943, 0.618, -0.177],
      [-0.956, 0.669, -0.189],
      [-0.979, 0.674, -0.223],
      [-0.979, 0.634, -0.266],
    )
    tube(
      seal,
      0.009,
      [-1.355, 0.603, -0.177],
      [-1.373, 0.601, -0.148],
      [-1.293, 0.514, -0.211],
      [-1.04, 0.426, -0.31],
      [-0.802, 0.472, -0.344],
    )
    // Longitudinal plenum with its cast identification plate.
    cyl(alloy, [-1.108, 0.609, -0.285], 0.074, 0.367, 'X', 32, 0.058)
    box(alloy, [-1.111, 0.614, -0.285], [0.371, 0.124, 0.118], 0.041)
    box(alloy, [-1.119, 0.667, -0.285], [0.264, 0.025, 0.068], 0.009)
    box(alloy, [-1.057, 0.68, -0.285], [0.116, 0.007, 0.043], 0.003)
    top(
      -1.057,
      0.684,
      -0.285,
      0.102,
      0.034,
      decal('T-VIS', '#363e48', '#f4f3ec', 'italic bold 106px Arial'),
    )
    box(alloy, [-1.287, 0.608, -0.285], [0.021, 0.126, 0.129], 0.015)
    cyl(alloy, [-1.331, 0.61, -0.285], 0.058, 0.086, 'X', 24)
    for (const s of [-1, 1]) {
      cyl(alloy, [-1.306, 0.651, -0.285 + s * 0.044], 0.012, 0.047, 'X')
      stud(-1.306, 0.661, -0.285 + s * 0.044)
    }
    cyl(zinc, [-1.338, 0.611, -0.219], 0.034, 0.028, 'Z')
    cyl(iron, [-1.338, 0.611, -0.204], 0.031, 0.013, 'Z')
    cyl(zinc, [-1.338, 0.611, -0.195], 0.008, 0.014, 'Z', 6)
    tube(
      seal,
      0.006,
      [-1.365, 0.614, -0.194],
      [-1.337, 0.647, -0.194],
      [-1.156, 0.638, -0.208],
      [-0.925, 0.697, -0.198],
      [-0.818, 0.748, -0.119],
      [-0.757, 0.747, -0.084],
    )
    tube(
      plastic,
      0.012,
      [-1.207, 0.63, -0.111],
      [-1.205, 0.649, -0.179],
      [-1.217, 0.644, -0.221],
      [-1.217, 0.636, -0.249],
    )
    tube(
      plastic,
      0.01,
      [-0.949, 0.639, -0.098],
      [-0.88, 0.656, -0.105],
      [-0.881, 0.66, -0.244],
      [-0.955, 0.636, -0.247],
    )
    // The bare throttle cable meets the housing just above the rocker cover.
    const support = box(iron, [-1.261, 0.63, -0.194], [0.01, 0.038, 0.047], 0.003)
    support.rotation.x = -0.21
    cyl(zinc, [-1.245, 0.645, -0.197], 0.008, 0.038, 'X', 6)
    tube(
      iron,
      0.004,
      [-1.331, 0.655, -0.293],
      [-1.287, 0.672, -0.293],
      [-1.265, 0.688, -0.311],
      [-1.246, 0.68, -0.359],
      [-1.244, 0.626, -0.374],
      [-1.324, 0.571, -0.354],
    )
    for (const b of [-0.253, -0.314]) {
      cyl(zinc, [-1.316, 0.655, b], 0.009, 0.028, 'Y', 6)
      tube(
        iron,
        0.005,
        [-1.316, 0.666, b],
        [-1.342, 0.669, b],
        [-1.358, 0.641, b - 0.012],
        [-1.357, 0.611, b - 0.014],
      )
    }
    // Air cleaner, intake bellows, and flat snorkel above the clutch fan.
    box(plastic, [-1.535, 0.466, -0.459], [0.239, 0.212, 0.248], 0.022)
    box(seal, [-1.535, 0.529, -0.459], [0.247, 0.013, 0.258], 0.006)
    box(plastic, [-1.535, 0.569, -0.459], [0.235, 0.068, 0.242], 0.029)
    for (let j = 0; j < 7; j++) {
      box(plastic, [-1.527, 0.604, -0.493 + 0.019 * j], [0.156, 0.013, 0.009], 0.004)
    }
    for (const a of [-1.621, -1.449])
      for (const b of [-0.583, -0.335]) box(zinc, [a, 0.535, b], [0.018, 0.043, 0.011], 0.004)
    tube(
      plastic,
      0.047,
      [-1.348, 0.61, -0.285],
      [-1.445, 0.61, -0.285],
      [-1.509, 0.569, -0.321],
      [-1.533, 0.521, -0.4],
    )
    for (let j = 0; j < 7; j++) {
      const ring = cyl(
        j === 0 || j === 6 ? iron : seal,
        [-1.372 - j * 0.012, 0.61, -0.285],
        0.051,
        j === 0 || j === 6 ? 0.009 : 0.006,
        'X',
        24,
      )
      ring.rotation.y = -j * 0.016
    }
    box(plastic, [-1.593, 0.622, -0.124], [0.133, 0.053, 0.685], 0.022)
    box(plastic, [-1.595, 0.595, -0.507], [0.109, 0.061, 0.166], 0.02)
    box(plastic, [-1.595, 0.612, -0.387], [0.117, 0.052, 0.151], 0.017).rotation.x = -0.15
    box(dark, [-1.593, 0.63, 0.212], [0.13, 0.029, 0.016], 0.007)
    for (const b of [-0.299, 0.132]) {
      box(iron, [-1.671, 0.619, b], [0.043, 0.015, 0.028], 0.005)
      stud(-1.679, 0.627, b, 0.006)
    }

    // Cast exhaust branches under the formed heat shield.
    for (let j = 0; j < 4; j++) {
      const a = cylinders[j]
      tube(
        iron,
        0.024,
        [a, 0.532, 0.131],
        [a, 0.528, 0.18],
        [a + 0.016, 0.477, 0.224],
        [a + 0.04, 0.397, 0.246],
        [-1.007 + j * 0.038, 0.309, 0.233],
        [-0.911 + j * 0.017, 0.254, 0.219],
      )
    }
    tube(iron, 0.046, [-0.955, 0.277, 0.219], [-0.843, 0.243, 0.212], [-0.741, 0.219, 0.169])
    const shield = mat(0x95918a, 0.36, 0.51)
    shield.name = 'Exhaust manifold heat shield'
    patch(body, shield.name, shield, 14, 10, (u, v) => {
      const a = v * PI * 0.51
      return V(
        -1.272 + 0.33 * u + 0.042 * v,
        0.578 - 0.111 * (1 - Math.cos(a)),
        0.143 + (0.134 - 0.018 * Math.pow(2 * u - 1, 4)) * Math.sin(a),
      )
    })
    for (const a of [-1.207, -1.117, -1.027]) {
      tube(
        shield,
        0.006,
        [a, 0.575, 0.183],
        [a + 0.01, 0.55, 0.229],
        [a + 0.019, 0.52, 0.259],
        [a + 0.027, 0.478, 0.277],
      )
      stud(a, 0.575, 0.18, 0.008)
    }
  }

  function cooling() {
    // Stamped slam panel and latch.
    box(dark, [-1.838, 0.39, 0], [0.037, 0.401, 0.723], 0.009)
    box(paint, [-1.823, 0.589, 0], [0.069, 0.046, 0.722], 0.01)
    box(iron, [-1.827, 0.612, 0], [0.055, 0.008, 0.076], 0.004)
    box(dark, [-1.827, 0.616, 0], [0.029, 0.007, 0.042], 0.003)
    for (const s of [-1, 1]) {
      for (const b of [0.064, 0.184, 0.295]) stud(-1.833, 0.612, s * b, 0.006)
      cyl(seal, [-1.823, 0.614, s * 0.332], 0.014, 0.01)
    }
    const caution = decal('CAUTION   •   FAN', '#E3BE47', '#382d19', 'bold 61px Arial')
    const ac = decal('R12    A/C', '#27609f', '#fff', 'bold 78px Arial')
    for (const [z, w, m] of [
      [-0.122, 0.092, caution],
      [0.122, 0.097, ac],
    ] as const)
      patch(body, m.name, m, 1, 1, (u, v) => V(-1.822 + (v - 0.5) * 0.031, 0.6125, z + (u - 0.5) * w))
    tube(
      iron,
      0.004,
      [-1.839, 0.615, -0.018],
      [-1.839, 0.627, 0.005],
      [-1.834, 0.628, 0.027],
      [-1.831, 0.618, 0.031],
    )
    // Copper/brass radiator, tank and mechanical fan shroud.
    box(iron, [-1.733, 0.406, 0], [0.059, 0.372, 0.712], 0.011)
    box(seal, [-1.725, 0.59, 0], [0.068, 0.055, 0.712], 0.014)
    box(dark, [-1.694, 0.39, -0.021], [0.032, 0.373, 0.615], 0.013)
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
      box(plastic, [-1.779, 0.616, s * 0.214], [0.14, 0.014, 0.037], 0.006)
      cyl(seal, [-1.726, 0.622, s * 0.214], 0.024, 0.01)
      stud(-1.726, 0.628, s * 0.214, 0.009)
      stud(-1.799, 0.622, s * 0.214, 0.008)
    }
    cyl(alloy, [-1.725, 0.62, 0], 0.026, 0.025)
    box(chrome, [-1.725, 0.633, 0], [0.022, 0.01, 0.074], 0.004)
    cyl(chrome, [-1.725, 0.636, 0], 0.029, 0.008)
    cyl(yellow, [-1.725, 0.641, 0], 0.022, 0.003)
    for (let j = 0; j < 10; j++) {
      for (const s of [-1, 1])
        box(plastic, [-1.725, 0.613, (0.043 + j * 0.031) * s], [0.061, 0.011, 0.006], 0.003)
    }
    const pressure = decal('0.9', '#facc15', '#382502', '900 110px Arial', 200)
    patch(body, pressure.name, pressure, 1, 1, (u, v) =>
      V(-1.725 + (v - 0.5) * 0.019, 0.643, (u - 0.5) * 0.029),
    )
    box(plastic, [-1.656, 0.595, -0.049], [0.086, 0.019, 0.036], 0.006)
    stud(-1.644, 0.604, -0.049, 0.006)

    tube(
      seal,
      0.008,
      [-1.729, 0.622, 0.022],
      [-1.747, 0.618, 0.139],
      [-1.754, 0.57, 0.297],
      [-1.645, 0.416, 0.313],
    )
    tube(
      seal,
      0.023,
      [-1.731, 0.566, 0.267],
      [-1.662, 0.567, 0.267],
      [-1.599, 0.526, 0.206],
      [-1.526, 0.52, 0.149],
      [-1.436, 0.525, 0.128],
    )
    cyl(iron, [-1.684, 0.567, 0.267], 0.026, 0.012, 'X')
    tube(
      seal,
      0.023,
      [-1.725, 0.265, -0.262],
      [-1.597, 0.259, -0.267],
      [-1.464, 0.291, -0.171],
      [-1.404, 0.337, -0.136],
    )
  }

  function electrical() {
    // Small Japanese battery with removable terminal boot, vent caps and hold-down bar.
    const x = -1.541,
      z = 0.473
    box(iron, [x, 0.409, z], [0.212, 0.05, 0.247], 0.01)
    box(plastic, [x, 0.501, z], [0.187, 0.172, 0.238], 0.009)
    box(dark, [x, 0.586, z], [0.195, 0.026, 0.246], 0.006)
    box(iron, [x, 0.603, z], [0.019, 0.009, 0.259], 0.004).rotation.y = 0.037
    for (const s of [-1, 1]) {
      cyl(zinc, [x, 0.53, z + 0.128 * s], 0.004, 0.173, 'Y', 8)
      stud(x, 0.607, z + 0.128 * s, 0.006)
      const a = x + 0.053,
        b = z + s * 0.079
      cyl(iron, [a, 0.606, b], 0.017, 0.019)
      box(s === -1 ? red : seal, [a, 0.615, b], [0.058, 0.034, 0.047], 0.007)
      if (s === -1)
        for (let j = 0; j < 2; j++)
          box(tank, [a, 0.6325, b], j ? [0.017, 0.001, 0.004] : [0.004, 0.001, 0.017])
    }
    for (let j = 0; j < 6; j++)
      cyl(plastic, [x - 0.021, 0.601, z - 0.088 + j * 0.035], 0.013, 0.006, 'Y', 10)
    const batt = decal('12V     40B19L', '#ffd431', '#16181b', '900 72px Arial')
    patch(body, batt.name, batt, 1, 1, (u, v) =>
      V(x - 0.06 + (v - 0.5) * 0.038, 0.6, z - 0.034 + (u - 0.5) * 0.136),
    )
    tube(
      seal,
      0.009,
      [x + 0.063, 0.619, z - 0.081],
      [-1.426, 0.611, 0.372],
      [-1.401, 0.493, 0.331],
      [-1.347, 0.411, 0.245],
    )
    box(seal, [-1.426, 0.607, 0.546], [0.025, 0.013, 0.044], 0.004)
    stud(-1.426, 0.614, 0.548, 0.006)
    tube(
      seal,
      0.008,
      [x + 0.063, 0.619, z + 0.081],
      [-1.433, 0.603, 0.551],
      [-1.407, 0.591, 0.53],
      [-1.396, 0.472, 0.496],
      [-1.414, 0.401, 0.462],
    )
    // Washer tank beside the wiper motor, power steering fluid and fuse box.
    box(tank, [-0.965, 0.572, 0.461], [0.148, 0.201, 0.167], 0.04)
    box(tank, [-0.965, 0.606, 0.461], [0.152, 0.014, 0.171], 0.007)
    box(iron, [-0.958, 0.59, 0.373], [0.024, 0.1, 0.012], 0.005)
    tube(
      iron,
      0.006,
      [-0.958, 0.628, 0.379],
      [-0.958, 0.629, 0.364],
      [-0.987, 0.612, 0.359],
      [-1.018, 0.582, 0.368],
      [-1.067, 0.56, 0.423],
    )
    cyl(tank, [-0.962, 0.675, 0.45], 0.028, 0.024)
    cap(-0.962, 0.691, 0.45, 0.035, tank)
    tube(
      seal,
      0.006,
      [-0.971, 0.557, 0.39],
      [-0.956, 0.593, 0.359],
      [-0.839, 0.605, 0.346],
      [-0.812, 0.753, 0.315],
      [-0.765, 0.757, 0.295],
    )
    box(plastic, [-1.49, 0.536, 0.304], [0.169, 0.117, 0.068], 0.011)
    top(
      -1.49,
      0.595,
      0.304,
      0.146,
      0.042,
      decal('FUSE  &  RELAY', '#191b20', '#e2d5bb', 'bold 68px Arial'),
    )
    cyl(iron, [-1.344, 0.539, 0.383], 0.052, 0.166)
    cyl(plastic, [-1.344, 0.619, 0.383], 0.057, 0.047)
    cap(-1.344, 0.652, 0.383, 0.039)
    tube(
      seal,
      0.017,
      [-1.344, 0.506, 0.384],
      [-1.397, 0.411, 0.35],
      [-1.443, 0.386, 0.292],
      [-1.386, 0.393, 0.24],
    )
    tube(
      seal,
      0.014,
      [-1.344, 0.598, 0.41],
      [-1.405, 0.591, 0.395],
      [-1.424, 0.546, 0.369],
      [-1.432, 0.512, 0.322],
      [-1.42, 0.407, 0.226],
    )
    cyl(zinc, [-1.388, 0.597, 0.403], 0.017, 0.013, 'X')
    box(tank, [-1.562, 0.387, 0.225], [0.126, 0.148, 0.105], 0.013)
    cap(-1.567, 0.474, 0.227, 0.026, yellow)
    tube(
      seal,
      0.006,
      [-1.567, 0.472, 0.227],
      [-1.601, 0.471, 0.268],
      [-1.661, 0.455, 0.312],
      [-1.645, 0.416, 0.313],
    )
  }
  apron()
  fourAG()
  induction()
  cooling()
  electrical()
}
