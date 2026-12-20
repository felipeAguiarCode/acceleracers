import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  PI,
  add,
  trace,
  tex,
  mat,
  patch,
  spline,
  mix,
  bell,
  type Finish,
  type XYZ,
} from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  const alloy = mat(0xc3c5c9, 0.64, 0.34),
    iron = mat(0x737574, 0.64, 0.42),
    plastic = mat(0x25272a, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xded8be, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xc11d21, 0.2, 0.34)
  const camCover = mat(0x20232b, 0.38, 0.34)
  const casting = mat(0x41434a, 0.4, 0.47)
  const grip = mat(0x12151c, 0.15, 0.71)
  camCover.name = 'RB26DETT • satin black'
  casting.name = 'RB26 • graphite casting'
  grip.name = 'GT-R • coolant hoses'

  alloy.name = 'RB26 • alloy'
  iron.name = 'Exhaust steel'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'GT-R • high current leads'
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
  // The kingpin projects slightly aft of the axle at the suspension top mount.
  const MOUNT_X = -1.36 + 0.067
  const MOUNT_Z = 0.491
  function shell() {
    const rail = [
      [-2.001, 0.653, 0.574],
      [-1.845, 0.707, 0.6],
      [-1.48, 0.762, 0.601],
      [-1.22, 0.785, 0.616],
      [-0.91, 0.8, 0.647],
      [-0.642, 0.822, 0.675],
    ]
    box(dark, [-0.656, 0.517, 0], [0.032, 0.592, 1.325], 0.012)
    box(paint, [-0.673, 0.723, 0], [0.016, 0.19, 1.321], 0.006)
    box(seal, [-0.663, 0.823, 0], [0.032, 0.021, 1.312], 0.005)
    box(seal, [-1.379, 0.229, 0], [1.47, 0.018, 0.929])
    box(dark, [-2.018, 0.443, 0], [0.025, 0.424, 1.127])
    box(paint, [-1.996, 0.639, 0], [0.078, 0.045, 1.215], 0.009)
    box(paint, [-1.939, 0.652, 0], [0.065, 0.034, 1.21], 0.006)
    box(iron, [-1.996, 0.665, 0], [0.073, 0.009, 0.094])
    box(seal, [-1.997, 0.672, 0], [0.027, 0.006, 0.055], 0.002)
    box(yellow, [-1.94, 0.67, 0], [0.041, 0.004, 0.102])
    for (const s of [-1, 1]) {
      patch(body, 'Wheel housing', seal, 52, 4, (u, v) => {
        const x = mix(-2.001, -0.655, u)
        return V(x, mix(0.221, spline(rail, x), v), s * Math.min(0.608, spline(rail, x, 2)))
      })
      patch(body, 'Inner wing', paint, 56, 10, (u, v) => {
        const x = mix(-2.001, -0.655, u)
        const side = spline(rail, x, 2),
          w = bell(x, -1.36, 0.345)
        return V(
          x,
          mix(0.221, spline(rail, x), v),
          s * mix(0.445, side, v) - s * w * (1 - v) * (0.043 + 0.163 * v),
        )
      })
      box(iron, [-1.354, 0.302, s * 0.368], [1.36, 0.112, 0.119], 0.014)
      for (let i = 0; i < 3; i++) stud(-1.998, 0.661, s * (0.146 + i * 0.137))
      cyl(paint, [MOUNT_X, 0.521, s * MOUNT_Z], 0.175, 0.405, 'Y', 26, 0.128).scale.z = 0.675
      cyl(paint, [MOUNT_X, 0.725, s * MOUNT_Z], 0.121, 0.035, 'Y', 24, 0.093).scale.z = 0.83
      cyl(dark, [MOUNT_X, 0.746, s * MOUNT_Z], 0.042, 0.01)
      tube(
        seal,
        0.013,
        [-0.67, 0.657, s * 0.453],
        [-0.79, 0.532, s * 0.541],
        [-1.165, 0.551, s * 0.337],
        [-1.419, 0.509, s * 0.365],
        [-1.695, 0.45, s * 0.398],
        [-1.931, 0.39, s * 0.338],
      )
    }
    for (let i = 0; i < 4; i++) {
      const y = 0.704 + i * 0.023
      tube(
        i % 2 ? iron : zinc,
        0.0045,
        [-0.826, 0.605, -0.308],
        [-0.754, y - 0.038, -0.337],
        [-0.718, y, -0.283],
        [-0.716, y, 0.234],
        [-0.756, y, 0.355],
        [-0.803, 0.661, 0.413],
      )
    }
    for (const s of [-1, 1]) box(zinc, [-0.72, 0.737, s * 0.187], [0.022, 0.083, 0.018], 0.003)
  }
  function longBlock() {
    const z = 0.037
    box(iron, [-1.238, 0.405, z], [0.809, 0.331, 0.226], 0.037)
    box(alloy, [-1.238, 0.594, z], [0.807, 0.119, 0.288], 0.015)
    box(dark, [-1.231, 0.647, z], [0.827, 0.02, 0.316], 0.008)
    box(camCover, [-1.237, 0.688, z], [0.806, 0.082, 0.307], 0.027)
    for (const s of [-1, 1]) {
      const cam = z + 0.091 * s
      box(camCover, [-1.224, 0.704, cam], [0.739, 0.074, 0.104], 0.034)
      box(camCover, [-1.192, 0.733, cam], [0.526, 0.026, 0.091], 0.013)
      for (let j = 0; j < 5; j++) stud(-1.535 + 0.15 * j, 0.731, cam + s * 0.042, 0.005)
      tube(
        seal,
        0.008,
        [-0.974, 0.732, cam],
        [-0.89, 0.764, cam],
        [-0.839, 0.749, cam + 0.069 * s],
        [-0.708, 0.663, cam + 0.095 * s],
      )
    }
    box(iron, [-1.244, 0.73, z], [0.659, 0.017, 0.061], 0.005)
    const badge = mat(0xffffff, 0.39, 0.34)
    badge.name = 'NISSAN TWIN CAM 24 VALVE'
    badge.map = tex(2048, 192, (c) => {
      const foil = c.createLinearGradient(0, 0, 0, 192)
      foil.addColorStop(0, '#a6a9ae')
      foil.addColorStop(0.19, '#e9e9ef')
      foil.addColorStop(0.94, '#bec2ce')
      foil.addColorStop(1, '#7e8087')
      c.fillStyle = foil
      c.fillRect(0, 0, 2048, 192)
      c.textBaseline = 'middle'
      c.fillStyle = '#101015'
      c.font = '900 156px Arial,sans-serif'
      c.fillText('NISSAN', 34, 110, 626)
      c.fillStyle = '#b50e20'
      c.font = '900 133px Arial,sans-serif'
      c.fillText('TWIN CAM 24 VALVE', 710, 106, 1298)
    })
    top(-1.308, 0.739, z, 0.522, 0.053, badge)
    // Pairs of recessed, socket-head cam cover screws.
    for (const x of [-1.562, -1.337, -1.129, -0.883]) {
      for (const side of [-1, 1]) {
        cyl(camCover, [x, 0.729, z + 0.034 * side], 0.012, 0.009)
        cyl(grip, [x, 0.734, z + 0.034 * side], 0.005, 0.003, 'Y', 6)
      }
    }
    cyl(alloy, [-1.541, 0.744, -0.054], 0.038, 0.011)
    cyl(dark, [-1.541, 0.753, -0.054], 0.036, 0.017, 'Y', 14)
    box(plastic, [-1.541, 0.765, -0.054], [0.016, 0.008, 0.064], 0.003)
    box(seal, [-1.645, 0.632, z], [0.023, 0.223, 0.306], 0.01)
    box(camCover, [-1.688, 0.631, z], [0.093, 0.226, 0.315], 0.031)
    const rb = decal('RB26', '#20232b', '#7d808a', '900 118px Arial, sans-serif')
    patch(body, 'Cam cover casting', rb, 1, 1, (u, v) =>
      V(-1.735, 0.655 + 0.033 * v, -0.079 + 0.132 * u),
    )
    cyl(alloy, [-1.743, 0.634, 0.108], 0.057, 0.031, 'X', 32)
    cyl(iron, [-1.759, 0.634, 0.108], 0.045, 0.009, 'X', 28)
    cyl(chrome, [-1.765, 0.634, 0.108], 0.041, 0.009, 'X', 28)
    cyl(alloy, [-1.77, 0.634, 0.108], 0.029, 0.007, 'X', 24)
    cyl(iron, [-1.774, 0.634, 0.108], 0.011, 0.004, 'X', 12)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      const rib = box(
        alloy,
        [-1.761, 0.634 + 0.047 * Math.cos(a), 0.108 + 0.047 * Math.sin(a)],
        [0.014, 0.016, 0.007],
        0.002,
      )
      rib.rotation.x = a
    }
    // Cast timing belt cover around both cam gears.
    for (const s of [-1, 1]) {
      cyl(camCover, [-1.68, 0.669, z + 0.078 * s], 0.077, 0.106, 'X', 38)
      cyl(iron, [-1.735, 0.652, z + 0.142 * s], 0.012, 0.005, 'X', 14)
    }
    for (const s of [-1, 1]) cyl(alloy, [-1.735, 0.695, z + s * 0.122], 0.008, 0.007, 'X', 6)
    cyl(iron, [-1.7, 0.412, z], 0.101, 0.105, 'X')
    cyl(dark, [-1.759, 0.412, z], 0.091, 0.019, 'X')
    cyl(iron, [-1.774, 0.412, z], 0.051, 0.015, 'X')
    tube(
      plastic,
      0.012,
      [-0.923, 0.728, -0.058],
      [-0.936, 0.772, -0.053],
      [-0.962, 0.773, 0.037],
      [-0.948, 0.771, 0.139],
      [-0.91, 0.681, 0.2],
    )
    for (const dz of [-0.004, 0.124]) cyl(chrome, [-0.955, 0.773, dz], 0.013, 0.014, 'Z')
  }
  function induction() {
    const plenum = cyl(casting, [-1.223, 0.601, -0.275], 0.069, 0.609, 'X', 26, 0.056)
    plenum.scale.x = 1.13
    cyl(casting, [-0.903, 0.601, -0.275], 0.061, 0.047, 'X', 22, 0.04)
    cyl(casting, [-1.553, 0.601, -0.275], 0.052, 0.088, 'X', 24, 0.069)
    cyl(dark, [-1.605, 0.601, -0.275], 0.057, 0.065, 'X')
    cyl(chrome, [-1.58, 0.601, -0.275], 0.06, 0.014, 'X')
    tube(
      plastic,
      0.052,
      [-1.631, 0.601, -0.275],
      [-1.696, 0.568, -0.283],
      [-1.705, 0.465, -0.303],
      [-1.805, 0.39, -0.299],
    )
    cyl(zinc, [-1.23, 0.656, -0.181], 0.009, 0.631, 'X')
    cyl(alloy, [-1.18, 0.695, -0.226], 0.008, 0.509, 'X')
    for (let i = 0; i < 3; i++) {
      const x = -1.404 + 0.204 * i
      box(alloy, [x, 0.681, -0.218], [0.032, 0.035, 0.062], 0.005)
      stud(x, 0.699, -0.232)
      const ring = add(
        body,
        'Throttle linkage',
        new T.TorusGeometry(0.019, 0.004, 8, 22),
        iron,
        x,
        0.679,
        -0.207,
      )
      ring.rotation.y = PI / 2
      cyl(iron, [x, 0.674, -0.202], 0.012, 0.041, 'X')
    }
    tube(
      dark,
      0.006,
      [-1.427, 0.696, -0.226],
      [-1.45, 0.699, -0.235],
      [-1.412, 0.698, -0.323],
      [-1.241, 0.705, -0.34],
      [-0.909, 0.746, -0.282],
      [-0.722, 0.766, -0.213],
    )
    for (let i = 0; i < 6; i++) {
      const x = -1.492 + i * 0.098
      tube(alloy, 0.029, [x, 0.568, -0.079], [x, 0.573, -0.18], [x, 0.584, -0.257])
      cyl(iron, [x, 0.58, -0.2], 0.033, 0.019, 'Z')
      cyl(iron, [x, 0.629, -0.187], 0.014, 0.066)
      cyl(iron, [x, 0.654, -0.187], 0.011, 0.013)
      tube(dark, 0.005, [x, 0.653, -0.187], [x - 0.016, 0.68, -0.157], [x - 0.037, 0.645, -0.137])
      const slot = i < 3 ? 0 : 1,
        tx = -1.36 + slot * 0.302
      tube(iron, 0.024, [x, 0.509, 0.136], [x, 0.492, 0.222], [tx, 0.447, 0.235])
    }
    cyl(plastic, [-1.229, 0.639, -0.138], 0.013, 0.689, 'X')
    tube(
      iron,
      0.008,
      [-1.186, 0.616, -0.173],
      [-1.177, 0.668, -0.249],
      [-0.981, 0.668, -0.277],
      [-0.842, 0.637, -0.255],
    )
    tube(
      dark,
      0.013,
      [-1.474, 0.619, -0.307],
      [-1.471, 0.622, -0.374],
      [-1.172, 0.551, -0.362],
      [-0.778, 0.613, -0.436],
    )
  }
  function turbochargers() {
    for (const x of [-1.36, -1.058]) {
      cyl(iron, [x, 0.458, 0.272], 0.072, 0.182, 'X')
      cyl(dark, [x + 0.068, 0.458, 0.272], 0.081, 0.065, 'X')
      add(
        body,
        'Compressor scroll',
        new T.TorusGeometry(0.063, 0.024, 8, 24),
        alloy,
        x - 0.072,
        0.458,
        0.272,
      ).rotation.y = PI / 2
      cyl(alloy, [x - 0.076, 0.458, 0.272], 0.045, 0.093, 'X')
      tube(iron, 0.026, [x, 0.486, 0.303], [x, 0.566, 0.327], [x, 0.585, 0.298], [x, 0.622, 0.246])
    }
    tube(
      alloy,
      0.047,
      [-0.899, 0.648, 0.228],
      [-1.056, 0.684, 0.237],
      [-1.353, 0.686, 0.237],
      [-1.492, 0.677, 0.253],
      [-1.613, 0.585, 0.347],
    )
    cyl(dark, [-0.909, 0.643, 0.231], 0.052, 0.132, 'X')
    cyl(chrome, [-0.977, 0.643, 0.231], 0.055, 0.013, 'X')
    for (const x of [-1.486, -0.996]) {
      const collar = cyl(
        chrome,
        [x, x < -1.3 ? 0.677 : 0.67, x < -1.3 ? 0.251 : 0.232],
        0.05,
        0.016,
        'X',
        30,
      )
      collar.rotation.z += x < -1.3 ? 0.15 : 0.28
      box(iron, [x, 0.721, 0.25], [0.021, 0.014, 0.032], 0.003)
    }
    // Return hose and twin airflow meters exit behind the air filter.
    tube(
      grip,
      0.039,
      [-1.667, 0.649, 0.372],
      [-1.502, 0.666, 0.359],
      [-1.427, 0.606, 0.332],
      [-1.382, 0.472, 0.281],
    )
    for (let i = 0; i < 6; i++)
      cyl(plastic, [-1.553 + i * 0.012, 0.659 - i * 0.003, 0.355], 0.043, 0.006, 'X')
    box(grip, [-1.572, 0.699, 0.359], [0.079, 0.039, 0.066], 0.007)
    box(casting, [-1.572, 0.719, 0.359], [0.068, 0.004, 0.049], 0.002)
    tube(
      grip,
      0.007,
      [-1.569, 0.699, 0.39],
      [-1.558, 0.704, 0.419],
      [-1.516, 0.7, 0.433],
      [-1.384, 0.633, 0.406],
    )
    box(alloy, [-1.269, 0.73, 0.237], [0.232, 0.013, 0.037], 0.004)
    top(
      -1.269,
      0.737,
      0.237,
      0.223,
      0.031,
      decal('TWIN TURBO', '#ad0a1b', '#ffffff', '900 106px Arial, sans-serif'),
    )
    tube(
      plastic,
      0.05,
      [-1.105, 0.451, 0.277],
      [-1.208, 0.548, 0.354],
      [-1.326, 0.587, 0.363],
      [-1.532, 0.562, 0.413],
    )
    for (let j = 0; j < 5; j++) cyl(dark, [-1.302 - 0.015 * j, 0.585, 0.366], 0.055, 0.009, 'X')
    box(plastic, [-1.699, 0.541, 0.359], [0.341, 0.221, 0.259], 0.038)
    box(dark, [-1.698, 0.64, 0.357], [0.318, 0.046, 0.251], 0.018)
    box(plastic, [-1.713, 0.671, 0.343], [0.266, 0.041, 0.202], 0.018)
    for (let j = 0; j < 7; j++)
      box(plastic, [-1.618 - 0.025 * j, 0.691, 0.382], [0.009, 0.01, 0.101], 0.003)
    top(
      -1.615,
      0.693,
      0.292,
      0.069,
      0.038,
      decal('RB 26', '#a3101a', '#fefefe', 'bold 88px Arial', 212, 130),
    )
    for (const side of [-1, 1])
      for (const x of [-1.642, -1.792]) {
        box(iron, [x, 0.661, 0.357 + 0.117 * side], [0.028, 0.014, 0.023], 0.004)
        box(alloy, [x, 0.663, 0.357 + 0.125 * side], [0.017, 0.018, 0.013], 0.003)
      }
    top(
      -1.724,
      0.693,
      0.292,
      0.136,
      0.039,
      decal('NISSAN', '#eeeeef', '#35363a', 'bold 86px Arial, sans-serif'),
    )
    box(plastic, [-1.863, 0.598, 0.242], [0.193, 0.125, 0.262], 0.023)
    box(seal, [-1.961, 0.614, 0.242], [0.014, 0.075, 0.221], 0.007)
    box(dark, [-1.942, 0.665, 0.242], [0.045, 0.023, 0.25], 0.005)
    cyl(iron, [-0.81, 0.598, 0.345], 0.052, 0.18)
    cyl(alloy, [-0.81, 0.696, 0.345], 0.051, 0.024)
    tube(
      dark,
      0.014,
      [-0.817, 0.704, 0.345],
      [-0.809, 0.751, 0.33],
      [-0.791, 0.749, 0.238],
      [-0.924, 0.681, 0.238],
    )
  }
  function accessories() {
    box(dark, [-1.892, 0.441, -0.023], [0.09, 0.376, 0.556], 0.012)
    cyl(plastic, [-1.838, 0.445, -0.027], 0.183, 0.105, 'X', 36)
    box(plastic, [-1.88, 0.627, -0.104], [0.097, 0.066, 0.379], 0.016)
    cyl(alloy, [-1.882, 0.664, 0.016], 0.029, 0.015)
    cyl(grip, [-1.882, 0.674, 0.016], 0.023, 0.006)
    cyl(red, [-1.882, 0.678, 0.016], 0.014, 0.004)
    patch(
      body,
      'Cap label',
      decal('0.9', '#b80813', '#fafafa', '900 122px Arial', 260, 182),
      1,
      1,
      (u, v) => V(-1.882 + 0.013 * (v - 0.5), 0.681, 0.016 + 0.023 * (u - 0.5)),
    )
    for (const z of [-0.01, 0.042]) box(iron, [-1.882, 0.666, z], [0.027, 0.009, 0.021], 0.004)
    tube(
      dark,
      0.024,
      [-1.899, 0.621, -0.208],
      [-1.783, 0.628, -0.196],
      [-1.747, 0.601, -0.113],
      [-1.612, 0.548, -0.08],
    )
    // On the BCNR33 the battery sits behind the cabin. The right front
    // corner houses the long relay box, washer bottle and filler neck.
    box(tank, [-1.82, 0.532, -0.501], [0.193, 0.201, 0.148], 0.021)
    cyl(tank, [-1.862, 0.643, -0.531], 0.032, 0.043)
    cyl(yellow, [-1.862, 0.667, -0.531], 0.028, 0.016, 'Y', 27)
    box(tank, [-1.688, 0.576, 0.523], [0.304, 0.186, 0.089], 0.025)
    cyl(tank, [-1.587, 0.669, 0.522], 0.035, 0.04)
    cyl(tank, [-1.587, 0.699, 0.522], 0.041, 0.022, 'Y', 34)
    tube(
      grip,
      0.007,
      [-1.578, 0.667, 0.509],
      [-1.539, 0.675, 0.487],
      [-1.528, 0.672, 0.42],
      [-1.644, 0.658, 0.477],
      [-1.939, 0.67, 0.438],
      [-1.935, 0.669, 0.042],
      [-1.889, 0.662, 0.016],
    )
    box(tank, [-1.808, 0.628, -0.496], [0.149, 0.034, 0.118], 0.016)
    box(yellow, [-1.862, 0.667, -0.506], [0.016, 0.009, 0.043], 0.004)
    tube(
      grip,
      0.005,
      [-1.867, 0.641, -0.456],
      [-1.81, 0.658, -0.432],
      [-1.715, 0.654, -0.501],
      [-1.623, 0.642, -0.548],
      [-1.411, 0.579, -0.521],
    )
    const fuseX = -1.588
    const fuseZ = -0.454
    box(dark, [fuseX, 0.565, fuseZ], [0.288, 0.207, 0.168], 0.013)
    box(casting, [fuseX, 0.65, fuseZ], [0.301, 0.012, 0.179], 0.005)
    box(plastic, [fuseX, 0.671, fuseZ], [0.298, 0.039, 0.177], 0.009)
    for (const s of [-1, 1]) {
      const x = fuseX + 0.123 * s
      box(grip, [x, 0.672, fuseZ], [0.016, 0.04, 0.169], 0.003)
      box(plastic, [x, 0.665, -0.358], [0.032, 0.049, 0.023], 0.005)
      box(iron, [x, 0.67, -0.346], [0.024, 0.015, 0.006])
    }
    const fuse = mat(0xffffff, 0.08, 0.57)
    fuse.name = 'GT-R fuse box'
    fuse.map = tex(512, 320, (c) => {
      c.fillStyle = '#1d2026'
      c.fillRect(0, 0, 512, 320)
      c.strokeStyle = c.fillStyle = '#cccdd1'
      c.lineWidth = 3
      c.strokeRect(5, 5, 502, 310)
      c.font = 'bold 28px Arial, sans-serif'
      c.fillText('FUSE   &   RELAY', 18, 40)
      c.fillText('NISSAN', 385, 40)
      c.fillRect(5, 51, 502, 3)
      const circuits = ['HORN', 'HEAD L', 'HEAD R', 'FOG', 'FAN', 'IGN', 'ABS', 'ALT']
      c.font = 'bold 21px Arial, sans-serif'
      c.textAlign = 'center'
      circuits.forEach((name, i) => {
        const x = 20 + (i % 4) * 120
        const y = 70 + 120 * Math.floor(i / 4)
        c.strokeRect(x, y, 104, 99)
        c.fillText(name, x + 52, y + 33)
        c.strokeRect(x + 22, y + 46, 60, 34)
        for (let j = 0; j < 3; j++) c.fillRect(x + 33 + j * 16, y + 54, 5, 18)
      })
    })
    top(fuseX, 0.691, fuseZ, 0.217, 0.137, fuse)
    box(casting, [-1.801, 0.601, -0.373], [0.107, 0.121, 0.088], 0.011)
    box(red, [-1.806, 0.665, -0.378], [0.081, 0.028, 0.061], 0.006)
    box(red, [-1.806, 0.68, -0.378], [0.028, 0.005, 0.008])
    box(red, [-1.806, 0.68, -0.378], [0.008, 0.005, 0.028])
    tube(
      red,
      0.009,
      [-1.793, 0.658, -0.347],
      [-1.745, 0.667, -0.336],
      [-1.687, 0.666, -0.336],
      [-1.595, 0.607, -0.382],
    )
    tube(
      grip,
      0.012,
      [-1.75, 0.561, -0.379],
      [-1.658, 0.523, -0.333],
      [-1.463, 0.601, -0.361],
      [-1.296, 0.572, -0.39],
      [-1.068, 0.548, -0.472],
    )
    cyl(dark, [-0.721, 0.574, -0.379], 0.105, 0.099, 'X', 28)
    cyl(iron, [-0.846, 0.597, -0.381], 0.026, 0.185, 'X')
    box(tank, [-0.867, 0.662, -0.38], [0.089, 0.083, 0.076], 0.014)
    cyl(grip, [-0.867, 0.708, -0.38], 0.037, 0.021)
    cyl(plastic, [-0.867, 0.721, -0.38], 0.027, 0.005)
    cyl(zinc, [-0.867, 0.726, -0.38], 0.014, 0.003)
    tube(
      seal,
      0.008,
      [-0.869, 0.653, -0.381],
      [-0.909, 0.652, -0.42],
      [-0.941, 0.671, -0.465],
      [-0.892, 0.726, -0.48],
      [-0.745, 0.736, -0.508],
    )
    for (let j = 0; j < 3; j++)
      tube(
        iron,
        0.004,
        [-0.891 + 0.03 * j, 0.591, -0.38],
        [-0.916 + 0.024 * j, 0.55, -0.285],
        [-0.805, 0.659, -0.277 + j * 0.027],
        [-0.682, 0.712, -0.272 + j * 0.024],
      )
  }
  function firewallHardware() {
    // Japanese type plate with separate punched fields and rivets.
    const id = mat(0xffffff, 0.28, 0.35)
    id.name = 'BCNR33 • chassis plate'
    id.map = tex(640, 412, (c) => {
      c.fillStyle = '#1757a2'
      c.fillRect(0, 0, 640, 412)
      c.fillStyle = '#e4edf4'
      c.font = '900 42px Arial'
      c.fillText('NISSAN MOTOR CO., LTD.', 60, 55, 530)
      const fields = [
        ['MODEL', 'E-BCNR33'],
        ['CHASSIS', 'BCNR33  /  GT-R'],
        ['ENGINE', 'RB26DETT    2568 cc'],
        ['TRANS.', 'FS5R30A   RC41'],
        ['PLANT', 'MURAYAMA    JAPAN'],
      ]
      fields.forEach(([key, value], i) => {
        const y = 85 + i * 61
        c.fillStyle = '#dce9f7'
        c.font = 'bold 28px Arial'
        c.fillText(key, 44, y + 32)
        c.fillRect(210, y, 390, 43)
        c.fillStyle = '#10213b'
        c.fillText(value, 225, y + 33)
      })
    })
    box(iron, [-0.698, 0.757, -0.427], [0.04, 0.104, 0.159], 0.003).rotation.z = -0.2
    patch(body, 'Blue ID plate', id, 2, 2, (u, v) =>
      V(-0.732 + 0.022 * v, 0.706 + 0.102 * v, -0.427 + 0.153 * (u - 0.5)),
    )
    for (const z of [-0.495, -0.359]) cyl(alloy, [-0.721, 0.763, z], 0.004, 0.012, 'X', 12)
    for (const side of [-1, 1]) {
      const z = 0.55 * side
      tube(
        grip,
        0.013,
        [-0.68, 0.711, z],
        [-0.766, 0.749, z],
        [-0.92, 0.739, z],
        [-1.031, 0.731, z],
        [-1.088, 0.666, z],
        [-1.173, 0.607, 0.536 * side],
      )
      for (const x of [-0.781, -0.984]) cyl(iron, [x, 0.74, z], 0.016, 0.01, 'X')
      tube(
        iron,
        0.004,
        [-0.693, 0.757, z],
        [-0.781, 0.767, z],
        [-0.991, 0.765, z],
        [-1.044, 0.743, z],
        [-1.14, 0.743, side * 0.488],
      )
      tube(
        dark,
        0.011,
        [-0.717, 0.686, z],
        [-0.851, 0.696, z - 0.04 * side],
        [-0.916, 0.674, z - 0.103 * side],
        [-0.962, 0.613, z - 0.143 * side],
      )
    }
    // Alloy ABS modulator, unions and bent hardlines.
    box(iron, [-0.885, 0.623, 0.477], [0.182, 0.194, 0.129], 0.014)
    box(alloy, [-0.885, 0.729, 0.477], [0.169, 0.038, 0.124], 0.011)
    cyl(casting, [-0.882, 0.638, 0.439], 0.067, 0.162, 'X')
    for (let i = 0; i < 3; i++) {
      const x = -0.939 + 0.054 * i
      for (const s of [-1, 1]) {
        const z = 0.477 + 0.036 * s
        cyl(zinc, [x, 0.753, z], 0.015, 0.028, 'Y', 6)
        cyl(iron, [x, 0.762, z], 0.007, 0.023)
        tube(
          iron,
          0.0039,
          [x, 0.764, z],
          [x, 0.785, z + 0.014 * s],
          [x + 0.027, 0.79, z + 0.049 * s],
          [x + 0.053, 0.772, z + 0.062 * s],
          [-0.727, 0.648 + i * 0.026, z + 0.028 * s],
        )
      }
    }
    cyl(grip, [-0.808, 0.657, -0.206], 0.027, 0.091)
    cyl(tank, [-0.808, 0.726, -0.206], 0.029, 0.071)
    cyl(zinc, [-0.808, 0.764, -0.206], 0.032, 0.014)
    tube(
      red,
      0.005,
      [-0.729, 0.684, 0.276],
      [-0.777, 0.76, 0.264],
      [-0.879, 0.765, 0.243],
      [-0.923, 0.717, 0.25],
      [-0.937, 0.697, 0.281],
    )
    tube(
      red,
      0.004,
      [-1.661, 0.64, -0.333],
      [-1.591, 0.661, -0.376],
      [-1.484, 0.661, -0.382],
      [-1.368, 0.657, -0.39],
      [-1.273, 0.577, -0.323],
    )
    // Upper radiator tie-downs with rubber isolators.
    for (const s of [-1, 1]) {
      const z = 0.179 * s
      box(casting, [-1.94, 0.675, z], [0.117, 0.015, 0.039], 0.006)
      cyl(grip, [-1.896, 0.682, z], 0.021, 0.013)
      stud(-1.896, 0.685, z, 0.006)
      stud(-1.969, 0.683, z, 0.007)
    }
    const label = decal('CAUTION   |   FAN', '#ffb716', '#171712', 'bold 103px Arial')
    patch(body, 'Fan warning', label, 1, 1, (u, v) =>
      V(-1.941 + (v - 0.5) * 0.036, 0.673, (u - 0.5) * 0.097),
    )
    tube(
      grip,
      0.017,
      [-1.512, 0.607, -0.291],
      [-1.487, 0.642, -0.23],
      [-1.433, 0.66, -0.188],
      [-1.369, 0.631, -0.141],
    )
    // Lipped return along the inner fender tops. Closing panels prevent
    // stray daylight leaking into the engine bay when viewed from above.
    for (const s of [-1, 1]) {
      const shelves = [
        [-2.035, 0.635, 0.546],
        [-1.85, 0.678, 0.57],
        [-1.35, 0.735, 0.555],
        [-1.02, 0.796, 0.562],
        [-0.68, 0.821, 0.577],
      ]
      patch(body, 'Engine bay flange', paint, 50, 8, (u, v) => {
        const x = mix(-2.025, -0.69, u)
        return V(x, spline(shelves, x) + 0.012 * v, s * mix(spline(shelves, x, 2), 0.663, v))
      })
      for (let i = 0; i < 6; i++) {
        const x = -1.866 + i * 0.197
        stud(x, spline(shelves, x) + 0.006, s * 0.621, 0.005)
      }
      patch(body, 'Lower rail', seal, 20, 3, (u, v) =>
        V(mix(-2.04, -0.66, u), 0.237, s * (0.382 + v * 0.288)),
      )
    }
  }
  function ductAndPlumbing() {
    // The scoop flares across the upper tie bar before feeding the airbox.
    const duct = mat(0x26272a, 0.101, 0.52)
    duct.name = 'BCNR33 • inlet snorkel'
    const section = [
      [-2.001, 0.67, 0.328, 0.129],
      [-1.981, 0.673, 0.328, 0.128],
      [-1.935, 0.674, 0.325, 0.124],
      [-1.894, 0.677, 0.306, 0.102],
      [-1.865, 0.675, 0.298, 0.097],
      [-1.816, 0.645, 0.302, 0.095],
    ]
    const inlet = (u: number, v: number) => {
      const x = mix(-2.001, -1.816, v)
      const cross = (q: number) => Math.sign(q) * Math.abs(q) ** 0.394
      const y = spline(section, x) + (0.017 + 0.009 * v) * cross(Math.sin(2 * PI * u))
      const z = spline(section, x, 2) + spline(section, x, 3) * cross(Math.cos(2 * PI * u))
      return V(x, y, z)
    }
    patch(body, duct.name, duct, 32, 20, inlet, true)
    box(seal, [-1.996, 0.67, 0.328], [0.006, 0.032, 0.25], 0.003)
    trace(
      body,
      'Intake lip',
      grip,
      0.004,
      Array.from({ length: 44 }, (_, i) => inlet(i / 44, 0)),
      6,
      true,
      44,
    )
    for (let i = 0; i < 4; i++) {
      box(duct, [-2.001, 0.669, 0.241 + i * 0.058], [0.013, 0.031, 0.004], 0.001)
    }
    const cap = decal('COOLANT', '#ffda1a', '#1d1514', 'bold 105px Arial, sans-serif')
    cyl(yellow, [-1.587, 0.709, 0.522], 0.036, 0.01, 'Y', 24)
    patch(body, cap.name, cap, 1, 1, (u, v) =>
      V(-1.587 + 0.018 * (v - 0.5), 0.715, 0.522 + 0.053 * (u - 0.5)),
    )
    // Return line to the front hard pipe, offset from the dipstick and clamps.
    tube(
      grip,
      0.009,
      [-1.118, 0.666, -0.135],
      [-1.17, 0.704, -0.146],
      [-1.323, 0.707, -0.145],
      [-1.443, 0.691, -0.149],
      [-1.512, 0.585, -0.123],
    )
    for (const x of [-1.187, -1.314]) {
      cyl(zinc, [x, 0.705, -0.145], 0.011, 0.013, 'X', 12)
    }
    tube(
      zinc,
      0.005,
      [-1.405, 0.534, -0.111],
      [-1.432, 0.587, -0.157],
      [-1.483, 0.659, -0.178],
      [-1.494, 0.692, -0.187],
    )
    add(
      body,
      'Dipstick pull',
      new T.TorusGeometry(0.014, 0.0045, 6, 18),
      yellow,
      -1.494,
      0.707,
      -0.187,
    ).rotation.y = PI / 2
    // P-clips, boots and the charging circuit loom on the exhaust side.
    tube(
      grip,
      0.012,
      [-1.027, 0.628, 0.275],
      [-1.076, 0.673, 0.334],
      [-1.162, 0.706, 0.336],
      [-1.384, 0.705, 0.318],
      [-1.521, 0.696, 0.32],
      [-1.653, 0.599, 0.313],
    )
    for (let i = 0; i < 9; i++) {
      const ring = cyl(
        i === 0 || i === 8 ? iron : plastic,
        [-1.184 - 0.021 * i, 0.707, 0.335 - 0.0018 * i],
        0.014,
        0.007,
        'X',
        12,
      )
      ring.rotation.y = -0.084
    }
    const label = decal('R134a   |   A/C', '#dce2e7', '#151e27', 'bold 83px Arial, sans-serif')
    patch(body, label.name, label, 1, 1, (u, v) =>
      V(-1.996 + 0.031 * (v - 0.5), 0.664, -0.34 + 0.105 * (u - 0.5)),
    )
    for (const s of [-1, 1]) {
      const z = 0.515 * s
      cyl(grip, [-1.991, 0.669, z], 0.021, 0.017, 'Y', 20)
      cyl(plastic, [-1.991, 0.681, z], 0.018, 0.008, 'Y', 18)
      cyl(iron, [-1.991, 0.685, z], 0.006, 0.004, 'Y', 8)
    }
    // Service decal and two retaining clips above the bulkhead.
    const sticker = decal('RB26DETT   •   E-BCNR33', '#ededdb', '#111317', 'bold 95px Arial')
    patch(body, sticker.name, sticker, 1, 1, (u, v) =>
      V(-0.682, 0.766 + v * 0.04, 0.189 + 0.157 * u),
    )
    for (const z of [0.16, 0.368]) cyl(grip, [-0.685, 0.789, z], 0.009, 0.009, 'X', 10)
  }
  function brace() {
    const brace = mat(0xcfd2d8, 0.745, 0.283)
    brace.name = 'BCNR33 • tower brace'
    // Flattened silver bar with swept, lowered feet at the spring turrets.
    const section = [
      [0, -1.038, 0.806, 0.04],
      [0.225, -1.038, 0.806, 0.04],
      [0.279, -1.054, 0.803, 0.038],
      [0.327, -1.099, 0.79, 0.035],
      [0.4, -1.193, 0.771, 0.046],
      [0.458, -1.256, 0.757, 0.052],
    ]
    patch(body, brace.name, brace, 28, 96, (u, v) => {
      const a = 2 * PI * u
      const z = (v - 0.5) * 0.916
      const cross = (q: number) => Math.sign(q) * Math.pow(Math.abs(q), 0.63)
      return V(
        spline(section, Math.abs(z)) + spline(section, Math.abs(z), 3) * cross(Math.cos(a)),
        spline(section, Math.abs(z), 2) + 0.014 * cross(Math.sin(a)),
        z,
      )
    })
    for (const s of [-1, 1]) {
      const z = MOUNT_Z * s
      cyl(brace, [MOUNT_X, 0.753, z], 0.09, 0.021, 'Y', 36, 0.086)
      cyl(iron, [MOUNT_X, 0.765, z], 0.05, 0.009, 'Y', 32)
      cyl(grip, [MOUNT_X, 0.771, z], 0.041, 0.011, 'Y', 32)
      cyl(zinc, [MOUNT_X, 0.778, z], 0.022, 0.009, 'Y', 20)
      stud(MOUNT_X, 0.784, z, 0.009)
      for (let i = 0; i < 3; i++) {
        const a = (PI * 2 * i) / 3 + 0.27
        stud(MOUNT_X + 0.067 * Math.cos(a), 0.766, z + s * 0.067 * Math.sin(a), 0.008)
      }
      const gusset = box(brace, [-1.199, 0.765, s * 0.417], [0.119, 0.025, 0.095], 0.012)
      gusset.rotation.y = s * 0.595
      gusset.rotation.z = 0.1
      cyl(iron, [-1.16, 0.781, s * 0.385], 0.015, 0.009)
      cyl(chrome, [-1.16, 0.789, s * 0.385], 0.009, 0.01, 'Y', 6)
      for (const offset of [-0.025, 0.025]) {
        tube(
          brace,
          0.003,
          [-1.038 + offset, 0.818, s * 0.169],
          [-1.038 + offset, 0.818, s * 0.222],
          [-1.057 + offset, 0.814, s * 0.282],
          [-1.12 + offset, 0.799, s * 0.346],
          [-1.196 + offset, 0.777, s * 0.408],
        )
      }
    }
    box(iron, [-1.038, 0.819, 0], [0.055, 0.009, 0.322], 0.004)
    const badge = mat(0xffffff, 0.16, 0.301)
    badge.name = 'SKYLINE GT-R • brace badge'
    badge.map = tex(1024, 144, (c) => {
      c.fillStyle = '#14151b'
      c.fillRect(0, 0, 1024, 144)
      c.lineWidth = 5
      c.strokeStyle = c.fillStyle = '#ebedef'
      c.strokeRect(6, 6, 1012, 132)
      c.font = 'bold 86px Arial, sans-serif'
      c.fillText('S K Y L I N E', 61, 103, 569)
      c.font = 'italic 900 89px Arial, sans-serif'
      c.fillText('GT', 665, 104, 128)
      c.font = 'italic 900 139px Arial, sans-serif'
      c.save()
      c.translate(816, 119)
      c.scale(1.43, 1)
      c.lineWidth = 8
      c.strokeText('R', 0, 0)
      c.fillStyle = '#e31529'
      c.fillText('R', 0, 0)
      c.restore()
    })
    patch(body, badge.name, badge, 1, 1, (u, v) =>
      V(-1.038 + (v - 0.5) * 0.044, 0.824, (u - 0.5) * 0.308),
    )
  }
  shell()
  longBlock()
  induction()
  turbochargers()
  accessories()
  firewallHardware()
  ductAndPlumbing()
  brace()
}
