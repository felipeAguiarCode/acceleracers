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
  alloy.name = '3A-U • cast aluminium'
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
        const x = -1.806 + 1.077 * u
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

      const rail = box(paint, [-1.266, edge(-1.266), s * 0.589], [1.064, 0.016, 0.056], 0.004)
      rail.rotation.z = 0.151
      for (const x of [-1.63, -1.444, -1.014, -0.825]) stud(x, edge(x) + 0.008, s * 0.59, 0.005)
      box(iron, [-1.287, 0.255, s * 0.3], [1.112, 0.102, 0.105], 0.013)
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
    tube(
      seal,
      0.006,
      [-0.86, 0.714, -0.167],
      [-0.912, 0.7, -0.18],
      [-0.953, 0.662, -0.192],
      [-1.145, 0.605, -0.208],
    )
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
    const plate = decal('TOYOTA  •  E-AE85', '#939798', '#171e22', 'bold 52px sans-serif')
    patch(body, plate.name, plate, 1, 1, (u, v) =>
      V(-0.768, 0.748 + (v - 0.5) * 0.052, -0.449 + (u - 0.5) * 0.159),
    )
  }

  // Front to rear on the longitudinal engine. The head has one cam, a row of
  // external plug leads and a shared inlet / exhaust side below the carb.
  const cylinders = [-1.308, -1.209, -1.11, -1.011]
  const lead = mat(0x165dc3, 0.04, 0.415),
    cast = mat(0xb4ae9c, 0.5, 0.415),
    stamp = mat(0x2a2b2b, 0.53, 0.31)
  const gold = mat(0xa3814e, 0.56, 0.397),
    carb = mat(0x989994, 0.493, 0.395)
  lead.name = '3A-U • high tension leads'
  cast.name = 'SOHC rocker cover'
  stamp.name = 'Stamped air cleaner'
  gold.name = 'Carburetor linkage'
  carb.name = 'Twin-barrel carburetor'
  function ring(m: Surface, x: number, y: number, z: number, r: number, section: number) {
    const result = add(body, m.name, new T.TorusGeometry(r, section, 7, 56), m, x, y, z)
    result.rotation.x = PI / 2
    return result
  }
  function sticker(x: number, y: number, z: number, w: number, h: number, m: Surface) {
    patch(body, m.name, m, 1, 1, (u, v) => V(x + h * (v - 0.5), y, z + w * (u - 0.5)))
  }
  function threeAU() {
    const x = -1.156
    box(iron, [x, 0.367, 0.008], [0.496, 0.26, 0.204], 0.017)
    box(seal, [x, 0.239, 0.008], [0.499, 0.018, 0.211], 0.006)
    box(plastic, [x, 0.219, 0.008], [0.482, 0.048, 0.205], 0.015)
    cyl(iron, [-0.838, 0.365, 0], 0.163, 0.196, 'X', 28, 0.12)
    cyl(iron, [-0.907, 0.363, 0], 0.16, 0.028, 'X', 28)
    for (const sign of [-1, 1]) {
      for (const a of cylinders) cyl(iron, [a, 0.39, 0.008 + sign * 0.084], 0.033, 0.184, 'Y', 12)
      const support = box(iron, [-1.192, 0.342, 0.21 * sign], [0.09, 0.05, 0.237], 0.013)
      support.rotation.x = 0.353 * sign
      cyl(seal, [-1.192, 0.312, 0.284 * sign], 0.044, 0.043)
      stud(-1.192, 0.333, 0.284 * sign)
    }
    box(alloy, [x, 0.538, 0.025], [0.485, 0.112, 0.2], 0.013)
    for (const y of [0.491, 0.584]) box(iron, [x, y, 0.025], [0.489, 0.007, 0.206], 0.003)
    // One elongated alloy cover over a dark perimeter gasket.
    const center = 0.044
    box(seal, [x, 0.595, center], [0.467, 0.012, 0.163], 0.006)
    box(cast, [x, 0.605, center], [0.467, 0.017, 0.161], 0.008)
    box(cast, [x, 0.627, center], [0.461, 0.086, 0.151], 0.027)
    box(cast, [x, 0.652, center], [0.445, 0.041, 0.131], 0.019)
    box(cast, [-1.162, 0.636, center], [0.02, 0.088, 0.153], 0.009)
    for (const a of [-1.318, -1.162, -0.982]) {
      cyl(cast, [a, 0.673, center], 0.02, 0.012, 'Y', 24)
      cyl(seal, [a, 0.68, center], 0.015, 0.005)
      stud(a, 0.683, center, 0.008)
    }
    for (const a of [-1.335, -1.252, -1.146, -1.038, -0.961]) {
      cyl(cast, [a, 0.591, 0.123], 0.014, 0.042)
      stud(a, 0.611, 0.123, 0.006)
    }
    cap(-1.26, 0.686, 0.064, 0.034, stamp)
    for (let i = 0; i < 12; i++) {
      const angle = (i * PI) / 6
      cyl(
        stamp,
        [-1.26 + 0.032 * Math.sin(angle), 0.686, 0.064 + 0.032 * Math.cos(angle)],
        0.004,
        0.012,
        'Y',
        9,
      )
    }
    const code = decal('3A', '#13458a', '#f3f2e4', 'bold 96px Arial', 156, 128)
    patch(body, code.name, code, 1, 1, (u, v) =>
      V(-1.321 + (u - 0.5) * 0.059, 0.634 + (v - 0.5) * 0.039, 0.1202),
    )
    const mark = mat(0xffffff, 0.16, 0.41)
    mark.name = '3A-U • 1500'
    mark.map = tex(512, 192, (c) => {
      c.fillStyle = '#b34732'
      c.fillRect(0, 0, 512, 192)
      c.fillStyle = '#fbddbe'
      c.fillRect(8, 8, 496, 176)
      c.fillStyle = '#9d3425'
      c.fillRect(13, 13, 486, 166)
      c.textAlign = 'center'
      c.fillStyle = '#fff2cf'
      c.font = 'bold 62px sans-serif'
      c.fillText('TOYOTA', 256, 73)
      c.font = '900 88px sans-serif'
      c.fillText('3A-U  1500', 256, 157, 433)
    })
    top(-1.035, 0.673, 0.065, 0.077, 0.035, mark)
    // Cam belt shroud with a single pressed dome and two shoulder mounts.
    box(plastic, [-1.41, 0.498, 0.036], [0.043, 0.219, 0.129], 0.013)
    box(iron, [-1.409, 0.579, 0.036], [0.045, 0.07, 0.19], 0.014)
    for (const s of [-1, 1]) {
      const b = 0.036 + 0.086 * s
      cyl(plastic, [-1.411, 0.6, b], 0.015, 0.044, 'X')
      cyl(zinc, [-1.437, 0.6, b], 0.009, 0.011, 'X', 6)
    }
    cyl(stamp, [-1.411, 0.597, 0.036], 0.079, 0.053, 'X', 42)
    cyl(plastic, [-1.438, 0.597, 0.036], 0.077, 0.007, 'X', 42, 0.075)
    cyl(stamp, [-1.447, 0.597, 0.036], 0.049, 0.013, 'X', 42, 0.058)
    cyl(stamp, [-1.456, 0.597, 0.036], 0.035, 0.006, 'X', 42, 0.049)
    const service = decal('TIMING  BELT', '#efe9d9', '#373c3c', 'bold 63px Arial')
    patch(body, service.name, service, 18, 1, (u, v) => {
      const angle = (u - 0.5) * 1.16
      return V(
        -1.414 + (v - 0.5) * 0.027,
        0.597 + 0.0796 * Math.cos(angle),
        0.036 + 0.0796 * Math.sin(angle),
      )
    })
    // Positive ventilation and breather to the air cleaner.
    cyl(plastic, [-1.109, 0.671, 0.023], 0.017, 0.023)
    cyl(zinc, [-1.109, 0.684, 0.023], 0.015, 0.005)
    tube(
      plastic,
      0.011,
      [-1.109, 0.681, 0.023],
      [-1.11, 0.698, 0.018],
      [-1.114, 0.701, -0.019],
      [-1.116, 0.687, -0.057],
    )
    cyl(iron, [-1.112, 0.7, 0.001], 0.013, 0.008, 'Z')
    // A flush yellow dipstick, with the water outlet just inboard.
    cyl(alloy, [-1.401, 0.526, -0.058], 0.028, 0.068, 'X')
    tube(
      iron,
      0.006,
      [-1.316, 0.355, 0.11],
      [-1.311, 0.445, 0.151],
      [-1.338, 0.53, 0.177],
      [-1.34, 0.597, 0.18],
    )
    cyl(yellow, [-1.34, 0.593, 0.18], 0.009, 0.027)
    add(
      body,
      'Dipstick',
      new T.TorusGeometry(0.012, 0.004, 7, 16),
      yellow,
      -1.34,
      0.617,
      0.18,
    ).rotation.y = 1.15
  }

  function distributor() {
    const dx = -0.971
    cyl(iron, [dx, 0.552, 0.142], 0.047, 0.082, 'Z')
    cyl(plastic, [dx, 0.552, 0.19], 0.058, 0.055, 'Z', 12)
    cyl(seal, [dx, 0.552, 0.22], 0.056, 0.012, 'Z')
    for (let j = 0; j < 4; j++) {
      const a = cylinders[j]
      const h = 0.536 + 0.037 * (j % 2),
        offset = dx - 0.021 + 0.043 * Math.floor(j / 2)
      const reach = 0.296 - 0.014 * j
      cyl(zinc, [a, 0.557, 0.13], 0.015, 0.02, 'Z', 6)
      cyl(tank, [a, 0.557, 0.149], 0.01, 0.023, 'Z')
      cyl(seal, [a, 0.56, 0.171], 0.014, 0.043, 'Z')
      cyl(plastic, [a, 0.56, 0.194], 0.012, 0.015, 'Z')
      cyl(plastic, [offset, h, 0.242], 0.013, 0.037, 'Z')
      tube(
        lead,
        0.0053,
        [a, 0.56, 0.197],
        [a - 0.004, 0.567, 0.22],
        [a + 0.007, 0.592, 0.243],
        [a + 0.026, 0.607, reach - 0.008],
        [a + 0.066, 0.606, reach],
        [offset + 0.019, 0.604, reach],
        [offset, 0.578, reach - 0.005],
        [offset, h, 0.255],
      )
    }
    for (const [a, w] of [
      [-1.188, 0.014],
      [-1.091, 0.028],
      [-0.997, 0.045],
    ]) {
      box(plastic, [a, 0.606, 0.303 - w / 2], [0.012, 0.019, w], 0.003)
    }
    // Support for the loom between the second and third plug.
    tube(
      iron,
      0.0037,
      [-1.146, 0.611, 0.122],
      [-1.146, 0.602, 0.221],
      [-1.138, 0.599, 0.241],
      [-1.092, 0.599, 0.291],
    )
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
    cyl(plastic, [-0.925, 0.635, 0.294], 0.032, 0.041, 'X')
    tube(
      lead,
      0.0057,
      [dx, 0.552, 0.225],
      [-0.956, 0.563, 0.292],
      [-0.919, 0.59, 0.318],
      [-0.955, 0.635, 0.303],
      [-0.94, 0.635, 0.294],
    )
    const advance = mat(0x474340, 0.37, 0.437)
    advance.name = 'Vacuum advance'
    cyl(advance, [-0.97, 0.601, 0.177], 0.036, 0.033, 'Y', 28, 0.031)
    cyl(gold, [-0.97, 0.619, 0.177], 0.032, 0.005)
    cyl(iron, [-0.97, 0.628, 0.177], 0.024, 0.014, 'Y', 24, 0.013)
    tube(
      seal,
      0.005,
      [-0.97, 0.634, 0.177],
      [-0.971, 0.65, 0.177],
      [-0.932, 0.663, 0.172],
      [-0.885, 0.656, 0.101],
      [-0.884, 0.651, -0.032],
      [-0.947, 0.62, -0.18],
      [-1.132, 0.573, -0.232],
    )
    // Ignition module secured to the right inner wing.
    box(iron, [-1.278, 0.578, 0.442], [0.151, 0.032, 0.121], 0.009)
    box(plastic, [-1.293, 0.612, 0.436], [0.105, 0.048, 0.094], 0.013)
    for (const a of [-1.337, -1.246]) stud(a, 0.597, 0.39)
    box(seal, [-1.296, 0.628, 0.392], [0.053, 0.018, 0.048], 0.003)
    tube(
      plastic,
      0.009,
      [-1.291, 0.627, 0.393],
      [-1.294, 0.629, 0.353],
      [-1.249, 0.544, 0.339],
      [-1.195, 0.459, 0.367],
    )
    for (let j = 0; j < 5; j++) {
      const b = 0.409 + 0.014 * j
      box(iron, [-1.293, 0.637, b], [0.066, 0.002, 0.004])
    }
  }
  function alternator() {
    // The alternator occupies the open side below the plug wires.
    const y = 0.477,
      z = 0.206
    cyl(iron, [-1.337, y, z], 0.072, 0.138, 'X', 34)
    for (const a of [-1.292, -1.381, -1.4]) cyl(alloy, [a, y, z], 0.078, 0.018, 'X', 32)
    for (let i = 0; i < 14; i++) {
      const angle = (2 * PI * i) / 14,
        c = Math.cos(angle),
        s = Math.sin(angle)
      box(alloy, [-1.34, y + 0.072 * c, z + 0.072 * s], [0.101, 0.013, 0.017], 0.004).rotation.x = angle
      box(alloy, [-1.414, y + 0.047 * c, z + 0.047 * s], [0.014, 0.048, 0.011], 0.003).rotation.x =
        angle - 0.21
    }
    const bracket = box(iron, [-1.397, 0.554, 0.16], [0.021, 0.025, 0.193], 0.009)
    bracket.rotation.x = 1.17
    for (const [h, b] of [
      [0.59, 0.076],
      [0.529, 0.219],
    ]) {
      cyl(zinc, [-1.416, h, b], 0.011, 0.034, 'X', 6)
    }
    const drive = [
      [0.312, 0, 0.077],
      [0.438, -0.011, 0.061],
      [y, z, 0.041],
    ]
    for (const [h, b, r] of drive) {
      cyl(iron, [-1.431, h, b], r * 0.81, 0.067, 'X')
      cyl(seal, [-1.468, h, b], r, 0.021, 'X', 34)
      cyl(alloy, [-1.481, h, b], r * 0.888, 0.008, 'X')
      cyl(iron, [-1.489, h, b], 0.019, 0.011, 'X')
      cyl(zinc, [-1.496, h, b], 0.013, 0.012, 'X', 6)
    }
    for (const a of [-1.463, -1.473]) {
      const route = [
        [-0.059, 0.25],
        [-0.077, 0.319],
        [-0.072, 0.43],
        [-0.054, 0.481],
        [-0.012, 0.499],
        [0.208, 0.518],
        [0.246, 0.489],
        [0.235, 0.45],
        [0.049, 0.252],
        [0.002, 0.235],
      ]
      trace(
        body,
        'Accessory belt',
        seal,
        0.006,
        route.map(([b, h]) => V(a, h, b)),
        6,
        true,
        52,
      )
    }
  }
  function carburettor() {
    // Inlet runners converge at the downdraught manifold. The exhaust
    // gathers beneath these on the same side of the cylinder head.
    box(iron, [-1.154, 0.535, -0.09], [0.434, 0.077, 0.036], 0.009)
    for (let j = 0; j < 4; j++) {
      const a = cylinders[j],
        pn = (j - 1.5) * 0.027
      tube(
        iron,
        0.021,
        [a, 0.512, -0.103],
        [a, 0.481, -0.146],
        [a - 0.011, 0.445, -0.184],
        [-1.151 + pn, 0.362, -0.207],
        [-1.031 + pn, 0.288, -0.216],
      )
      tube(
        alloy,
        0.022,
        [a, 0.553, -0.095],
        [a, 0.551, -0.121],
        [a, 0.539, -0.158],
        [-1.153 + pn, 0.523, -0.198],
      )
      cyl(zinc, [a, 0.564, -0.114], 0.006, 0.023, 'Z', 6)
    }
    const shroud = mat(0x9b9689, 0.43, 0.51)
    shroud.name = 'Exhaust heat shield'
    patch(body, shroud.name, shroud, 20, 18, (u, v) => {
      const angle = v * PI * 0.505
      return V(
        -1.341 + 0.389 * u + 0.019 * v,
        0.507 - 0.113 * (1 - Math.cos(angle)),
        -0.132 - (0.095 - 0.019 * Math.pow(2 * u - 1, 4)) * Math.sin(angle),
      )
    })
    tube(iron, 0.041, [-1.045, 0.294, -0.204], [-0.923, 0.237, -0.196], [-0.707, 0.233, -0.167])
    tube(
      iron,
      0.016,
      [-1.261, 0.472, -0.209],
      [-1.291, 0.501, -0.219],
      [-1.366, 0.51, -0.273],
      [-1.383, 0.545, -0.314],
      [-1.38, 0.627, -0.346],
    )
    // Carb body, two throats, vacuum capsule and throttle spindle.
    const cx = -1.153,
      cz = -0.199
    box(iron, [cx, 0.531, cz], [0.137, 0.014, 0.11], 0.006)
    box(carb, [cx, 0.553, cz], [0.117, 0.047, 0.095], 0.009)
    for (const j of [-1, 1]) {
      const a = cx + 0.028 * j
      cyl(carb, [a, 0.582, cz], 0.028, 0.078)
      cyl(gold, [a, 0.589, cz], 0.029, 0.009)
      cyl(carb, [a, 0.619, cz], 0.032, 0.013)
      for (const s of [-1, 1]) stud(a + 0.02 * j, 0.574, cz + 0.04 * s, 0.004)
    }
    box(gold, [cx, 0.587, cz - 0.056], [0.096, 0.041, 0.035], 0.006)
    cyl(iron, [cx - 0.056, 0.555, cz - 0.077], 0.019, 0.046, 'Z')
    cyl(gold, [cx - 0.056, 0.555, cz - 0.098], 0.021, 0.009, 'Z')
    cyl(zinc, [cx - 0.056, 0.555, cz - 0.107], 0.009, 0.015, 'Z', 6)
    const rod = box(zinc, [-1.199, 0.575, -0.281], [0.041, 0.008, 0.009], 0.002)
    rod.rotation.z = 0.497
    cyl(gold, [-1.181, 0.585, -0.282], 0.009, 0.011, 'Z', 6)
    tube(
      seal,
      0.004,
      [-1.181, 0.585, -0.282],
      [-1.116, 0.601, -0.294],
      [-1.03, 0.597, -0.291],
      [-0.954, 0.647, -0.253],
      [-0.873, 0.714, -0.168],
    )
    const bracket = box(iron, [-1.116, 0.577, -0.294], [0.012, 0.061, 0.021], 0.003)
    bracket.rotation.x = -0.177
    cyl(zinc, [-1.111, 0.601, -0.294], 0.009, 0.038, 'X', 6)
    // Float bowl, filter and supply line.
    box(carb, [-1.237, 0.571, -0.21], [0.062, 0.076, 0.104], 0.012)
    box(iron, [-1.237, 0.6, -0.21], [0.063, 0.005, 0.114], 0.002)
    cyl(gold, [-1.273, 0.578, -0.224], 0.01, 0.027, 'X', 6)
    tube(
      plastic,
      0.006,
      [-1.27, 0.578, -0.225],
      [-1.334, 0.59, -0.231],
      [-1.386, 0.532, -0.249],
      [-1.35, 0.513, -0.332],
      [-1.256, 0.497, -0.38],
      [-1.061, 0.545, -0.368],
      [-0.816, 0.471, -0.339],
    )
    cyl(tank, [-1.252, 0.501, -0.378], 0.021, 0.064, 'X')
    cyl(gold, [-1.241, 0.501, -0.378], 0.023, 0.011, 'X')
    // Age-appropriate vacuum and emissions hoses.
    const green = mat(0x3a8c59, 0.065, 0.417)
    green.name = 'Vacuum line bands'
    tube(
      seal,
      0.008,
      [-0.988, 0.615, -0.265],
      [-0.989, 0.583, -0.267],
      [-1.036, 0.555, -0.241],
      [-1.077, 0.561, -0.234],
      [-1.149, 0.553, -0.229],
    )
    tube(
      iron,
      0.006,
      [-1.196, 0.537, -0.255],
      [-1.204, 0.56, -0.29],
      [-1.206, 0.568, -0.342],
      [-1.212, 0.599, -0.386],
      [-1.272, 0.603, -0.407],
      [-1.285, 0.563, -0.444],
    )
    box(plastic, [-1.386, 0.54, -0.344], [0.035, 0.04, 0.047], 0.006)
    box(iron, [-1.386, 0.521, -0.361], [0.041, 0.014, 0.072], 0.004)
    cyl(zinc, [-1.386, 0.551, -0.344], 0.01, 0.024, 'X', 6)
    for (const [j, m] of [green, zinc, red].entries()) {
      const v = j * 0.012
      tube(
        seal,
        0.004,
        [-1.233, 0.553, -0.25],
        [-1.25, 0.569, -0.299 - v],
        [-1.273, 0.587, -0.36 - v],
        [-1.355, 0.563, -0.36 - v],
        [-1.386, 0.54, -0.332 - v],
      )
      cyl(m, [-1.295, 0.584, -0.36 - v], 0.0059, 0.013, 'X')
    }
    tube(
      seal,
      0.009,
      [-1.079, 0.677, -0.329],
      [-1.031, 0.674, -0.392],
      [-1.044, 0.622, -0.432],
      [-1.082, 0.599, -0.464],
      [-1.147, 0.587, -0.398],
    )
    tube(
      plastic,
      0.017,
      [-0.788, 0.73, -0.09],
      [-0.844, 0.744, -0.108],
      [-0.891, 0.747, -0.184],
      [-0.898, 0.74, -0.262],
      [-0.942, 0.716, -0.297],
      [-0.994, 0.677, -0.282],
    )
    for (const b of [-0.164, -0.231]) cyl(iron, [-0.891, 0.745, b], 0.019, 0.013, 'Z')
    cyl(tank, [-0.895, 0.744, -0.205], 0.021, 0.023, 'Z')
    tube(
      seal,
      0.007,
      [-0.888, 0.746, -0.199],
      [-0.855, 0.748, -0.331],
      [-0.85, 0.742, -0.421],
      [-0.892, 0.714, -0.492],
      [-0.944, 0.621, -0.494],
    )
    cyl(zinc, [-0.855, 0.748, -0.361], 0.009, 0.022, 'Z', 6)
  }

  function airCleaner() {
    // Spun pan over the carburettor. Each of the eight pressed hollows
    // eases into the outer shoulder, so the ribs pick up a soft highlight.
    const x = -1.149,
      z = -0.199
    cyl(stamp, [x, 0.633, z], 0.149, 0.032, 'Y', 64, 0.175)
    cyl(stamp, [x, 0.665, z], 0.175, 0.058, 'Y', 64, 0.179)
    cyl(seal, [x, 0.694, z], 0.181, 0.008, 'Y', 64)
    ring(stamp, x, 0.692, z, 0.18, 0.0035)
    ring(stamp, x, 0.701, z, 0.18, 0.0037)
    cyl(stamp, [x, 0.698, z], 0.181, 0.006, 'Y', 64)
    const ease = (t: number) => {
      const v = Math.min(1, Math.max(0, t))
      return v * v * (3 - 2 * v)
    }
    const profile = (angle: number, r: number) => {
      const rise = ease((0.176 - r) / 0.039)
      const sides = Math.abs(Math.sin(4 * angle)) * r
      const hollow =
        ease((sides - 0.022) / 0.025) * ease((r - 0.054) / 0.014) * ease((0.126 - r) / 0.012)
      const button = ease((0.055 - r) / 0.012) * 0.005 + ease((0.032 - r) / 0.009) * 0.004
      return 0.702 + 0.017 * rise - 0.009 * hollow + button
    }
    patch(body, stamp.name, stamp, 160, 46, (u, v) => {
      const angle = 2 * PI * u,
        r = 0.009 + 0.17 * v
      return V(x + r * Math.cos(angle), profile(angle, r), z + r * Math.sin(angle))
    })
    ring(stamp, x, 0.723, z, 0.041, 0.002)
    ring(stamp, x, 0.71, z, 0.157, 0.0023)
    cyl(iron, [x, 0.728, z], 0.024, 0.004)
    cyl(zinc, [x, 0.731, z], 0.017, 0.003)
    cyl(iron, [x, 0.737, z], 0.009, 0.013, 'Y', 8)
    cyl(chrome, [x, 0.745, z], 0.004, 0.01, 'Y', 10)
    // Central wing nut.
    for (const sign of [-1, 1]) {
      const ear = box(zinc, [x + 0.007 * sign, 0.742, z + 0.012 * sign], [0.005, 0.012, 0.022], 0.002)
      ear.rotation.set(-0.59 * sign, 0.507, 0, 'YXZ')
    }
    // Four spring clips around the rim.
    for (const angle of [0.49, 2.084, 2.864, 4.107, 5.133]) {
      const point = (r: number, h: number): XYZ => [x + Math.cos(angle) * r, h, z + Math.sin(angle) * r]
      box(iron, point(0.177, 0.659), [0.012, 0.019, 0.02], 0.003).rotation.y = -angle
      box(zinc, point(0.184, 0.687), [0.006, 0.032, 0.012], 0.002).rotation.y = -angle
      box(zinc, point(0.178, 0.705), [0.015, 0.006, 0.012], 0.002).rotation.y = -angle
      const base = point(0.185, 0.677)
      const clasp = add(body, 'Spring catch', new T.TorusGeometry(0.008, 0.0017, 6, 12), zinc, ...base)
      clasp.rotation.y = PI / 2 - angle
    }
    // Hot/cold air selector parallel to the incoming air stream.
    const snorkel = box(stamp, [-1.352, 0.636, -0.333], [0.204, 0.056, 0.097], 0.017)
    snorkel.rotation.set(0, -0.634, 0.287, 'YXZ')
    const control = box(plastic, [-1.36, 0.664, -0.341], [0.109, 0.017, 0.073], 0.008)
    control.rotation.set(0, -0.634, 0.287, 'YXZ')
    cyl(iron, [-1.358, 0.67, -0.337], 0.032, 0.029, 'Y', 28, 0.021)
    cyl(stamp, [-1.358, 0.688, -0.337], 0.023, 0.009)
    for (const j of [-1, 1]) {
      const clamp = box(
        iron,
        [-1.353 + 0.067 * j, 0.638 + 0.021 * j, -0.331 + 0.05 * j],
        [0.01, 0.061, 0.1],
        0.004,
      )
      clamp.rotation.set(0, -0.634, 0.287, 'YXZ')
      stud(-1.348 + 0.068 * j, 0.669 + 0.021 * j, -0.333 + 0.05 * j, 0.005)
    }
    tube(
      seal,
      0.004,
      [-1.357, 0.684, -0.348],
      [-1.324, 0.682, -0.341],
      [-1.298, 0.679, -0.303],
      [-1.32, 0.658, -0.246],
      [-1.361, 0.651, -0.236],
    )
    // Thermostatic vacuum dome just ahead of the cleaner.
    box(iron, [-1.345, 0.627, -0.176], [0.056, 0.012, 0.078], 0.005)
    cyl(zinc, [-1.345, 0.643, -0.177], 0.029, 0.024, 'Y', 24, 0.024)
    cyl(iron, [-1.345, 0.652, -0.177], 0.026, 0.005)
    cyl(zinc, [-1.345, 0.659, -0.177], 0.022, 0.01, 'Y', 24, 0.014)
    cyl(iron, [-1.345, 0.666, -0.177], 0.009, 0.004)
    tube(
      seal,
      0.004,
      [-1.346, 0.65, -0.177],
      [-1.365, 0.65, -0.217],
      [-1.363, 0.649, -0.247],
      [-1.294, 0.621, -0.235],
      [-1.26, 0.599, -0.225],
    )
    const hose = new T.CatmullRomCurve3([
      V(-1.389, 0.619, -0.364),
      V(-1.441, 0.595, -0.38),
      V(-1.495, 0.573, -0.36),
      V(-1.575, 0.556, -0.353),
      V(-1.657, 0.547, -0.354),
      V(-1.716, 0.513, -0.353),
    ])
    add(body, 'Air hose', new T.TubeGeometry(hose, 30, 0.038, 24, false), plastic)
    const ribs = mat(0x191919, 0.11, 0.402)
    ribs.name = 'Corrugated intake hose'
    for (let i = 0; i < 21; i++) {
      const f = 0.192 + 0.031 * i
      const p = hose.getPointAt(f),
        t = hose.getTangentAt(f)
      const rib = cyl(i === 0 || i === 20 ? iron : ribs, [p.x, p.y, p.z], 0.042, 0.0055, 'Y', 24)
      rib.quaternion.setFromUnitVectors(V(0, 1, 0), t)
    }
  }

  function radiator() {
    // Copper/brass radiator, tank and mechanical fan shroud.
    for (const s of [-1, 1]) {
      box(paint, [-1.724, 0.39, 0.454 * s], [0.027, 0.362, 0.233], 0.01)
      box(iron, [-1.718, 0.574, 0.548 * s], [0.031, 0.028, 0.049], 0.006)
      stud(-1.718, 0.588, 0.549 * s)
    }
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
      box(plastic, [-1.764, 0.618, s * 0.214], [0.14, 0.014, 0.037], 0.006)
      cyl(seal, [-1.726, 0.622, s * 0.214], 0.024, 0.01)
      stud(-1.726, 0.628, s * 0.214, 0.009)
      stud(-1.799, 0.652, s * 0.214, 0.005)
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
  }
  function supportPanel() {
    // One-piece upper crossmember just behind the fixed headlamps.
    const x = -1.806
    box(dark, [-1.834, 0.394, 0], [0.029, 0.386, 0.729], 0.007)
    box(paint, [x, 0.638, 0], [0.067, 0.029, 1.26], 0.009)
    box(paint, [-1.831, 0.608, 0], [0.011, 0.044, 1.226], 0.004)
    box(paint, [-1.778, 0.631, 0], [0.022, 0.02, 1.246], 0.004)
    box(iron, [x, 0.65, 0], [0.049, 0.009, 0.086], 0.004)
    box(dark, [x, 0.655, 0], [0.024, 0.003, 0.039], 0.001)
    for (const s of [-1, 1]) {
      box(paint, [-1.779, 0.484, 0.319 * s], [0.03, 0.299, 0.056], 0.008)
      box(paint, [-1.778, 0.466, 0.59 * s], [0.042, 0.342, 0.061], 0.008)
      for (const b of [0.06, 0.18, 0.311, 0.389, 0.524]) {
        cyl(iron, [x, 0.653, b * s], 0.008, 0.002)
        cyl(zinc, [x, 0.655, b * s], 0.005, 0.004, 'Y', 6)
      }
      cyl(seal, [x, 0.652, 0.58 * s], 0.014, 0.011)
      for (const b of [0.099, 0.161, 0.245, 0.344, 0.452, 0.488, 0.55]) {
        cyl(dark, [x - 0.013, 0.653, b * s], 0.006, 0.001)
      }
      for (const z of [0.11, 0.288, 0.461])
        box(paint, [x + 0.017, 0.653, s * z], [0.01, 0.004, 0.084], 0.002)
    }
    const tag = decal('CAUTION   •   FAN', '#E3BE47', '#382d19', 'bold 61px Arial')
    const ac = decal('R12    A/C', '#27609f', '#fff', 'bold 78px Arial')
    sticker(x - 0.003, 0.655, -0.123, 0.081, 0.027, tag)
    sticker(x - 0.003, 0.655, 0.126, 0.082, 0.027, ac)
  }
  function coolantCircuit() {
    // Both heater hoses and the radiator outlet meet the thermostat neck.
    tube(
      seal,
      0.021,
      [-1.722, 0.56, -0.226],
      [-1.641, 0.563, -0.228],
      [-1.578, 0.583, -0.242],
      [-1.504, 0.59, -0.231],
      [-1.469, 0.579, -0.194],
      [-1.464, 0.566, -0.128],
      [-1.456, 0.535, -0.073],
      [-1.417, 0.527, -0.058],
    )
    cyl(iron, [-1.684, 0.562, -0.226], 0.024, 0.012, 'X')
    cyl(iron, [-1.467, 0.572, -0.159], 0.024, 0.012, 'Z')
    cyl(alloy, [-1.59, 0.581, -0.239], 0.024, 0.039, 'X')
    const sensor = mat(0x2e8b91, 0.23, 0.412)
    sensor.name = 'Coolant sender'
    cyl(zinc, [-1.59, 0.606, -0.239], 0.015, 0.021, 'Y', 6)
    box(sensor, [-1.59, 0.62, -0.239], [0.026, 0.02, 0.022], 0.004)
    tube(
      seal,
      0.004,
      [-1.59, 0.62, -0.239],
      [-1.541, 0.617, -0.259],
      [-1.468, 0.584, -0.259],
      [-1.433, 0.552, -0.252],
      [-1.365, 0.514, -0.226],
      [-1.337, 0.572, -0.222],
      [-1.268, 0.573, -0.221],
    )
    tube(
      seal,
      0.023,
      [-1.724, 0.27, 0.267],
      [-1.592, 0.255, 0.282],
      [-1.473, 0.321, 0.167],
      [-1.41, 0.346, 0.113],
    )
    cyl(zinc, [-1.647, 0.568, -0.23], 0.022, 0.011, 'X')
    const header = box(plastic, [-1.516, 0.583, -0.04], [0.054, 0.037, 0.053], 0.007)
    header.rotation.y = 0.31
    tube(
      iron,
      0.015,
      [-1.386, 0.49, -0.057],
      [-1.413, 0.498, -0.083],
      [-1.477, 0.545, -0.062],
      [-1.515, 0.58, -0.04],
    )
    stud(-1.516, 0.601, -0.04, 0.007)
    tube(
      plastic,
      0.008,
      [-1.517, 0.587, -0.059],
      [-1.512, 0.604, -0.11],
      [-1.46, 0.609, -0.156],
      [-1.408, 0.605, -0.179],
      [-1.29, 0.565, -0.201],
    )
    // Single moulded combination washer and coolant reservoir.
    const cx = -1.572,
      cz = -0.481
    box(tank, [cx, 0.497, cz], [0.265, 0.202, 0.155], 0.039)
    box(tank, [cx, 0.555, cz], [0.272, 0.013, 0.162], 0.006)
    for (const sign of [-1, 1]) {
      const a = cx + sign * 0.063,
        b = cz - sign * 0.019
      box(tank, [a, 0.581, cz], [0.129, 0.047, 0.146], 0.021)
      cyl(tank, [a, 0.609, b], 0.033, 0.026)
      cap(a, 0.624, b, 0.034, tank)
      box(tank, [a - 0.031, 0.628, b], [0.018, 0.007, 0.025], 0.003)
    }
    tube(
      plastic,
      0.007,
      [-1.725, 0.617, -0.021],
      [-1.718, 0.624, -0.148],
      [-1.702, 0.624, -0.299],
      [-1.677, 0.628, -0.402],
      [-1.635, 0.623, -0.456],
    )
    tube(
      plastic,
      0.005,
      [-1.563, 0.592, -0.549],
      [-1.429, 0.619, -0.524],
      [-1.367, 0.626, -0.489],
      [-1.324, 0.608, -0.433],
      [-1.296, 0.562, -0.421],
    )
    const washer = mat(0xffffff, 0.16, 0.498)
    washer.name = 'Washer cap marking'
    washer.alphaTest = 0.4
    washer.map = tex(128, 128, (c) => {
      c.strokeStyle = '#606058'
      c.lineWidth = 7
      c.beginPath()
      c.moveTo(25, 110)
      c.lineTo(7, 70)
      c.quadraticCurveTo(64, 30, 121, 70)
      c.lineTo(103, 110)
      c.quadraticCurveTo(64, 87, 25, 110)
      c.stroke()
      for (const i of [-1, 1]) {
        c.beginPath()
        c.moveTo(64, 84)
        c.quadraticCurveTo(65, 36, 65 + i * 34, 27)
        c.stroke()
      }
    })
    sticker(cx + 0.063, 0.633, cz - 0.019, 0.036, 0.036, washer)
    sticker(
      cx - 0.063,
      0.633,
      cz + 0.019,
      0.037,
      0.014,
      decal('COOLANT', '#ccc5af', '#464641', 'bold 90px Arial'),
    )
    tube(
      plastic,
      0.011,
      [-0.783, 0.628, 0.157],
      [-0.847, 0.623, 0.183],
      [-1.006, 0.569, 0.377],
      [-1.222, 0.545, 0.374],
      [-1.488, 0.428, 0.283],
    )
    cyl(zinc, [-0.814, 0.629, 0.166], 0.013, 0.017, 'X')
  }
  function electrics() {
    const x = -1.541,
      z = 0.461
    // Period wet cell battery with separate lead posts, six vent caps
    // and an angled steel strap anchored to the steel battery tray.
    box(iron, [x, 0.409, z], [0.212, 0.05, 0.247], 0.01)
    box(tank, [x, 0.501, z], [0.187, 0.172, 0.238], 0.009)
    box(dark, [x, 0.586, z], [0.195, 0.026, 0.246], 0.006)
    box(iron, [x, 0.604, z], [0.021, 0.011, 0.26], 0.004).rotation.y = 0.047
    for (const s of [-1, 1]) {
      cyl(zinc, [x, 0.53, z + 0.128 * s], 0.004, 0.173, 'Y', 8)
      stud(x, 0.61, z + 0.128 * s, 0.006)
      const a = x + 0.057,
        b = z + s * 0.086
      cyl(iron, [a, 0.606, b], 0.016, 0.018)
      cyl(zinc, [a, 0.614, b], 0.018, 0.008)
      cyl(iron, [a, 0.62, b], 0.011, 0.006)
      box(gold, [a + 0.014, 0.613, b], [0.028, 0.009, 0.019], 0.002)
      cyl(zinc, [a + 0.024, 0.621, b], 0.006, 0.011, 'Y', 6)
      if (s === -1) {
        box(red, [a, 0.625, b], [0.052, 0.031, 0.045], 0.007)
        for (const d of [
          [0.016, 0.001, 0.003],
          [0.003, 0.001, 0.016],
        ] as XYZ[])
          box(tank, [a, 0.641, b], d)
      }
    }
    for (let j = 0; j < 6; j++) {
      const b = z - 0.087 + j * 0.035
      cyl(plastic, [x - 0.022, 0.601, b], 0.013, 0.006, 'Y', 12)
      box(dark, [x - 0.022, 0.6045, b], [0.003, 0.0015, 0.016]).rotation.y = 0.38 * j
    }
    const batt = decal('12V     40B19L', '#f9c835', '#111318', '900 69px Arial')
    sticker(x - 0.063, 0.6, z - 0.042, 0.121, 0.034, batt)
    sticker(
      x - 0.063,
      0.6,
      z + 0.064,
      0.081,
      0.034,
      decal('DANGER', '#a70927', '#f4f3ed', 'bold 83px Arial'),
    )
    box(iron, [-1.426, 0.543, 0.549], [0.026, 0.116, 0.037], 0.009)
    box(paint, [-1.433, 0.573, 0.576], [0.056, 0.052, 0.069], 0.007)
    tube(
      seal,
      0.009,
      [x + 0.064, 0.619, z - 0.084],
      [-1.427, 0.612, 0.35],
      [-1.397, 0.485, 0.328],
      [-1.356, 0.433, 0.252],
    )
    box(seal, [-1.426, 0.607, 0.546], [0.025, 0.013, 0.044], 0.004)
    stud(-1.426, 0.614, 0.548, 0.006)
    tube(
      seal,
      0.008,
      [x + 0.067, 0.615, z + 0.085],
      [-1.433, 0.603, 0.551],
      [-1.407, 0.591, 0.53],
      [-1.396, 0.472, 0.496],
      [-1.414, 0.401, 0.462],
    )
    box(plastic, [-1.505, 0.528, 0.287], [0.17, 0.131, 0.051], 0.009)
    top(
      -1.505,
      0.594,
      0.287,
      0.145,
      0.041,
      decal('FUSE  &  RELAY', '#14171b', '#dad4c4', 'bold 68px Arial'),
    )
    // Small fusible-link holder and main loom near the strut tower.
    box(plastic, [-1.375, 0.584, 0.524], [0.105, 0.077, 0.083], 0.009)
    box(dark, [-1.375, 0.624, 0.524], [0.109, 0.011, 0.086], 0.005)
    for (const b of [0.499, 0.524, 0.549]) {
      box(iron, [-1.396, 0.631, b], [0.038, 0.001, 0.016]).rotation.y = -0.04
      box(plastic, [-1.396, 0.632, b], [0.031, 0.001, 0.01])
    }
    tube(
      seal,
      0.012,
      [-1.378, 0.576, 0.489],
      [-1.394, 0.571, 0.449],
      [-1.359, 0.555, 0.385],
      [-1.359, 0.466, 0.309],
    )
    const line = (i: number) => {
      const c = 0.322 + 0.042 * i
      cyl(iron, [-0.773, 0.636, c], 0.018, 0.025, 'X')
      tube(
        alloy,
        0.008,
        [-0.776, 0.637, c],
        [-0.835, 0.622, c],
        [-0.846, 0.584, c + 0.001],
        [-0.844, 0.541, c + 0.029],
        [-1.024, 0.548, c + 0.035],
      )
      cyl(zinc, [-0.798, 0.638, c], 0.013, 0.022, 'X', 6)
      tube(
        plastic,
        0.012,
        [-1.02, 0.548, c + 0.035],
        [-1.088, 0.556, c + 0.024],
        [-1.192, 0.546, c + 0.017],
        [-1.404, 0.473, c - 0.031],
        [-1.603, 0.386, c - 0.037],
      )
      cyl(iron, [-1.026, 0.548, c + 0.035], 0.014, 0.027, 'X')
    }
    line(0)
    line(1)
  }
  apron()
  supportPanel()
  threeAU()
  distributor()
  alternator()
  carburettor()
  airCleaner()
  radiator()
  coolantCircuit()
  electrics()
}
