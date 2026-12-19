import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, spline, mix, bell, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  const alloy = mat(0xc3c5c9, 0.64, 0.34),
    iron = mat(0x737574, 0.64, 0.42),
    plastic = mat(0x25272a, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xded8be, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xad0715, 0.36, 0.265)
  alloy.name = 'RB26 • alloy'
  iron.name = 'Exhaust steel'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'RB26DETT • candy red'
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
  function shell() {
    const rail = [
      [-2.001, 0.689, 0.498],
      [-1.845, 0.73, 0.545],
      [-1.48, 0.762, 0.601],
      [-1.22, 0.785, 0.616],
      [-0.91, 0.8, 0.647],
      [-0.642, 0.822, 0.675],
    ]
    box(dark, [-0.656, 0.517, 0], [0.032, 0.592, 1.325], 0.012)
    box(paint, [-0.673, 0.723, 0], [0.016, 0.19, 1.321], 0.006)
    box(seal, [-0.663, 0.823, 0], [0.032, 0.021, 1.332], 0.005)
    box(seal, [-1.379, 0.229, 0], [1.47, 0.018, 0.929])
    box(dark, [-2.035, 0.449, 0], [0.025, 0.444, 0.982])
    box(paint, [-2.012, 0.656, 0], [0.078, 0.045, 0.989], 0.009)
    box(paint, [-1.939, 0.652, 0], [0.065, 0.034, 1.009], 0.006)
    box(iron, [-2.009, 0.68, 0], [0.073, 0.009, 0.094])
    box(seal, [-2.01, 0.685, 0], [0.027, 0.006, 0.055], 0.002)
    box(yellow, [-1.94, 0.67, 0], [0.041, 0.004, 0.102])
    for (const s of [-1, 1]) {
      patch(body, 'Wheel housing', seal, 52, 4, (u, v) => {
        const x = mix(-2.001, -0.655, u)
        return V(x, mix(0.221, spline(rail, x), v), s * Math.min(0.608, spline(rail, x, 2)))
      })
      patch(body, 'Inner wing', paint, 56, 10, (u, v) => {
        const x = mix(-2.001, -0.655, u)
        const side = spline(rail, x, 2),
          w = bell(x, -1.3325, 0.33)
        return V(
          x,
          mix(0.221, spline(rail, x), v),
          s * mix(0.445, side, v) - s * w * (1 - v) * (0.043 + 0.163 * v),
        )
      })
      box(iron, [-1.354, 0.302, s * 0.368], [1.36, 0.112, 0.119], 0.014)
      for (let i = 0; i < 3; i++) stud(-2.012, 0.679, s * (0.146 + i * 0.137))
      cyl(paint, [-1.238, 0.521, s * 0.491], 0.175, 0.405, 'Y', 26, 0.128).scale.z = 0.675
      cyl(paint, [-1.238, 0.725, s * 0.491], 0.121, 0.035, 'Y', 24, 0.093).scale.z = 0.83
      cyl(dark, [-1.238, 0.746, s * 0.491], 0.042, 0.01)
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
    for (let i = 0; i < 4; i++)
      cyl(i % 2 ? iron : dark, [-0.688, 0.705 + i * 0.02, 0], 0.005, 0.978, 'Z')
    for (const s of [-1, 1]) box(zinc, [-0.692, 0.737, s * 0.238], [0.022, 0.083, 0.018], 0.003)
  }
  function longBlock() {
    const z = 0.037
    box(iron, [-1.238, 0.405, z], [0.809, 0.331, 0.226], 0.037)
    box(alloy, [-1.238, 0.594, z], [0.807, 0.119, 0.288], 0.015)
    box(dark, [-1.231, 0.647, z], [0.827, 0.02, 0.316], 0.008)
    box(red, [-1.237, 0.688, z], [0.806, 0.082, 0.307], 0.027)
    for (const s of [-1, 1]) {
      const cam = z + 0.091 * s
      box(red, [-1.224, 0.704, cam], [0.739, 0.074, 0.104], 0.034)
      box(red, [-1.192, 0.733, cam], [0.526, 0.026, 0.091], 0.013)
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
    const badge = mat(0xffffff, 0.13, 0.36)
    badge.name = 'SKYLINE GT-R'
    badge.map = tex(2048, 192, (c) => {
      c.fillStyle = '#10151a'
      c.fillRect(0, 0, 2048, 192)
      c.fillStyle = '#e8e9ea'
      c.textBaseline = 'middle'
      c.font = 'bold 98px Arial, sans-serif'
      c.fillText('S K Y L I N E', 57, 102, 675)
      c.save()
      c.translate(731, 108)
      c.scale(1.48, 1)
      c.font = 'italic 900 166px Arial, sans-serif'
      c.fillText('GT', 0, 0)
      c.fillStyle = '#ff2931'
      c.fillText('R', 240, 0)
      c.restore()
      c.font = '900 86px Arial, sans-serif'
      c.fillText('NISSAN', 1665, 102, 327)
    })
    top(-1.244, 0.739, z, 0.648, 0.054, badge)
    cyl(alloy, [-1.541, 0.744, -0.054], 0.038, 0.011)
    cyl(dark, [-1.541, 0.753, -0.054], 0.036, 0.017, 'Y', 14)
    box(plastic, [-1.541, 0.765, -0.054], [0.016, 0.008, 0.064], 0.003)
    box(seal, [-1.645, 0.632, z], [0.023, 0.223, 0.306], 0.01)
    box(red, [-1.688, 0.631, z], [0.093, 0.226, 0.315], 0.031)
    const rb = decal('RB26', '#a60714', '#ed5861', '900 110px Arial, sans-serif')
    patch(body, 'Cam cover casting', rb, 1, 1, (u, v) =>
      V(-1.735, 0.665 + 0.041 * v, -0.076 + 0.134 * u),
    )
    cyl(iron, [-1.743, 0.634, 0.108], 0.05, 0.029, 'X')
    cyl(dark, [-1.772, 0.634, 0.108], 0.042, 0.042, 'X')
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
    const plenum = cyl(alloy, [-1.223, 0.601, -0.275], 0.069, 0.609, 'X', 26, 0.056)
    plenum.scale.x = 1.13
    cyl(alloy, [-0.903, 0.601, -0.275], 0.061, 0.047, 'X', 22, 0.04)
    cyl(alloy, [-1.553, 0.601, -0.275], 0.052, 0.088, 'X', 24, 0.069)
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
    for (let i = 0; i < 6; i++) {
      const x = -1.492 + i * 0.098
      tube(alloy, 0.029, [x, 0.568, -0.079], [x, 0.573, -0.18], [x, 0.584, -0.257])
      cyl(iron, [x, 0.58, -0.2], 0.033, 0.019, 'Z')
      cyl(iron, [x, 0.629, -0.187], 0.014, 0.066)
      cyl(red, [x, 0.654, -0.187], 0.011, 0.013)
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
    box(alloy, [-1.269, 0.73, 0.237], [0.232, 0.013, 0.037], 0.004)
    top(
      -1.269,
      0.737,
      0.237,
      0.223,
      0.031,
      decal('TWIN TURBO', '#ae111b', '#ffffff', 'bold 104px Arial, sans-serif'),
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
    cyl(red, [-1.882, 0.674, 0.016], 0.023, 0.006)
    tube(
      dark,
      0.024,
      [-1.899, 0.621, -0.208],
      [-1.783, 0.628, -0.196],
      [-1.747, 0.601, -0.113],
      [-1.612, 0.548, -0.08],
    )
    box(tank, [-1.815, 0.508, -0.408], [0.18, 0.203, 0.166], 0.028)
    box(tank, [-1.828, 0.499, -0.334], [0.156, 0.191, 0.083], 0.03)
    cyl(yellow, [-1.795, 0.616, -0.39], 0.039, 0.024, 'Y', 24)
    box(dark, [-1.605, 0.537, -0.45], [0.211, 0.211, 0.144], 0.016)
    box(plastic, [-1.605, 0.645, -0.45], [0.211, 0.034, 0.154], 0.009)
    const fuse = mat(0xffffff, 0.12, 0.49)
    fuse.name = 'GT-R fuse box'
    fuse.map = tex(256, 256, (c) => {
      c.fillStyle = '#181a21'
      c.fillRect(0, 0, 256, 256)
      c.strokeStyle = '#ccccd5'
      c.lineWidth = 4
      c.strokeRect(7, 7, 242, 242)
      c.font = 'bold 27px Arial, sans-serif'
      c.fillStyle = '#ddd'
      c.fillText('FUSE     GT-R', 26, 43)
      for (let i = 0; i < 5; i++) c.fillRect(23, 61 + i * 13, 208 - (i % 2) * 66, 4)
      c.strokeRect(30, 154, 68, 62)
      c.strokeRect(137, 154, 68, 62)
    })
    patch(body, fuse.name, fuse, 1, 1, (u, v) =>
      V(-1.605 + (v - 0.5) * 0.181, 0.663, -0.45 + (u - 0.5) * 0.131),
    )
    cyl(dark, [-0.721, 0.574, -0.379], 0.105, 0.099, 'X', 28)
    cyl(iron, [-0.846, 0.597, -0.381], 0.026, 0.185, 'X')
    box(tank, [-0.867, 0.662, -0.38], [0.089, 0.083, 0.076], 0.014)
    cyl(yellow, [-0.867, 0.708, -0.38], 0.036, 0.021)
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
  function brace() {
    cyl(alloy, [-1.121, 0.792, 0], 0.018, 0.554, 'Z', 24)
    for (const s of [-1, 1]) {
      tube(
        alloy,
        0.018,
        [-1.121, 0.792, s * 0.267],
        [-1.129, 0.79, s * 0.317],
        [-1.167, 0.782, s * 0.394],
      )
      const mount = box(alloy, [-1.18, 0.767, 0.419 * s], [0.074, 0.023, 0.178], 0.009)
      mount.rotation.y = -s * 0.648
      cyl(alloy, [-1.238, 0.753, s * 0.491], 0.081, 0.018, 'Y', 24)
      cyl(dark, [-1.238, 0.764, s * 0.491], 0.042, 0.01)
      cyl(zinc, [-1.238, 0.772, s * 0.491], 0.024, 0.011)
      stud(-1.238, 0.779, s * 0.491, 0.01)
      for (let i = 0; i < 3; i++) {
        const a = (PI * 2 * i) / 3 + 0.27
        stud(-1.238 + 0.064 * Math.cos(a), 0.764, s * (0.491 + 0.064 * Math.sin(a)))
      }
      cyl(iron, [-1.121, 0.792, 0.121 * s], 0.02, 0.021, 'Z', 8)
    }
    box(iron, [-1.121, 0.807, 0], [0.037, 0.009, 0.219], 0.003)
    const name = decal('NISSAN SKYLINE GT-R', '#d3d4d8', '#222329', 'bold 96px Arial, sans-serif')
    patch(body, name.name, name, 1, 1, (u, v) => V(-1.121 + (v - 0.5) * 0.031, 0.812, (u - 0.5) * 0.209))
  }
  shell()
  longBlock()
  induction()
  turbochargers()
  accessories()
  brace()
}
