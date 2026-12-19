import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, mix, spline, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, seal, dark, chrome }: Finish) {
  const aluminium = mat(0xbec2c9, 0.68, 0.33),
    alloy = mat(0x696e73, 0.59, 0.42)
  const yellow = mat(0xd2ad63, 0.62, 0.34),
    enamel = mat(0xff4609, 0.23, 0.21),
    ivory = mat(0xd8caaf, 0.06, 0.44)
  aluminium.name = 'L20 • cast aluminium'
  enamel.name = 'Twin SU air cleaner'
  yellow.name = 'Yellow zinc'
  alloy.name = 'Oxidised steel'
  ivory.name = 'Reservoir'
  type Surface = T.Material
  const box = (m: Surface, p: XYZ, d: XYZ, r = 0) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  const cylinder = (
    m: Surface,
    p: XYZ,
    r: number,
    h: number,
    axis: 'X' | 'Y' | 'Z' = 'Y',
    segments = 16,
    top = r,
  ) => {
    const part = add(body, m.name, new T.CylinderGeometry(top, r, h, segments), m, ...p)
    if (axis === 'X') part.rotation.z = -PI / 2
    if (axis === 'Z') part.rotation.x = PI / 2
    return part
  }
  const line = (m: Surface, r: number, ...pts: XYZ[]) =>
    trace(
      body,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      7,
      false,
      Math.max(7, pts.length * 3),
    )
  const stud = (x: number, y: number, z: number, r = 0.007) => {
    cylinder(alloy, [x, y, z], r * 1.25, 0.003)
    cylinder(yellow, [x, y + 0.005, z], r, 0.008, 'Y', 6)
  }

  function tray() {
    box(seal, [-1.137, 0.211, 0], [1.323, 0.038, 1.063])
    box(dark, [-0.491, 0.502, 0], [0.04, 0.607, 1.077], 0.01)
    box(paint, [-0.493, 0.792, 0], [0.041, 0.023, 1.066], 0.008)
    const flare = [
      [-1.797, 0.612],
      [-1.4, 0.699],
      [-1.1, 0.74],
      [-0.7, 0.768],
      [-0.48, 0.792],
    ]
    for (const s of [-1, 1]) {
      patch(body, 'Inner apron', paint, 28, 4, (u, v) => {
        const x = mix(-1.797, -0.48, u)
        return V(
          x,
          mix(0.201, spline(flare, x), v),
          s * (0.344 + 0.189 * v - 0.045 * Math.sin(PI * u) - 0.065 * Math.max(0, 1 - 7 * u)),
        )
      })
      patch(body, 'Apron return', paint, 28, 3, (u, v) => {
        const x = mix(-1.797, -0.48, u)
        return V(
          x,
          spline(flare, x) + 0.012 * v,
          s * (mix(0.533 - 0.045 * Math.sin(PI * u), 0.539, v) - 0.065 * Math.max(0, 1 - 7 * u)),
        )
      })
      patch(body, 'Wheel housing liner', seal, 28, 1, (u, v) => {
        const x = mix(-1.797, -0.48, u)
        return V(
          x,
          mix(0.201, spline(flare, x) + 0.012, v),
          s * (0.539 - 0.065 * Math.max(0, 1 - 7 * u)),
        )
      })
      box(paint, [-1.127, 0.278, s * 0.33], [1.312, 0.085, 0.084], 0.021)
      cylinder(paint, [-1.153, 0.46, s * 0.455], 0.152, 0.454, 'Y', 28, 0.088).scale.z = 0.55
      cylinder(paint, [-1.153, 0.686, s * 0.455], 0.081, 0.037, 'Y', 28, 0.07).scale.z = 0.91
      cylinder(seal, [-1.153, 0.707, s * 0.455], 0.031, 0.009)
      cylinder(dark, [-1.153, 0.713, s * 0.455], 0.023, 0.009)
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * PI) / 3 + 0.45
        stud(-1.153 + 0.05 * Math.cos(a), 0.706, s * (0.455 + 0.05 * Math.sin(a)), 0.009)
      }
      line(
        dark,
        0.009,
        [-1.754, 0.471, s * 0.4],
        [-1.41, 0.558, s * 0.407],
        [-1.16, 0.574, s * 0.342],
        [-0.867, 0.551, s * 0.418],
        [-0.521, 0.532, s * 0.378],
      )
      box(seal, [-1.752, 0.398, s * 0.354], [0.072, 0.38, 0.24])
      cylinder(seal, [-1.68, 0.545, s * 0.432], 0.039, 0.159, 'X')
      for (let i = 0; i < 8; i++)
        cylinder(dark, [-1.684 + i * 0.009, 0.545, s * 0.432], 0.042, 0.005, 'X')
    }
    // Upper radiator support, tank, ribs and pressurised filler cap.
    box(paint, [-1.78, 0.602, 0], [0.041, 0.043, 0.94], 0.009)
    box(seal, [-1.68, 0.404, 0], [0.062, 0.365, 0.58])
    for (let i = -25; i <= 25; i++) box(dark, [-1.646, 0.392, i * 0.011], [0.011, 0.317, 0.003])
    box(dark, [-1.679, 0.581, 0], [0.082, 0.064, 0.591], 0.012)
    cylinder(aluminium, [-1.68, 0.618, 0.087], 0.029, 0.016)
    cylinder(yellow, [-1.68, 0.627, 0.087], 0.022, 0.004)
    for (const s of [-1, 1]) {
      stud(-1.777, 0.624, s * 0.226)
      box(alloy, [-1.679, 0.586, s * 0.245], [0.087, 0.061, 0.017], 0.004)
    }
    line(
      seal,
      0.022,
      [-1.676, 0.575, 0.135],
      [-1.59, 0.576, 0.14],
      [-1.48, 0.627, 0.116],
      [-1.365, 0.617, 0.09],
    )
    for (const x of [-1.624, -1.4])
      cylinder(aluminium, [x, x < -1.5 ? 0.575 : 0.624, x < -1.5 ? 0.138 : 0.1], 0.024, 0.011, 'X')
    cylinder(dark, [-1.61, 0.426, 0], 0.149, 0.026, 'X', 32)
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * PI) / 7
      box(
        ivory,
        [-1.579, 0.426 + 0.081 * Math.cos(a), 0.081 * Math.sin(a)],
        [0.018, 0.131, 0.036],
        0.007,
      ).rotation.x = a
    }
    cylinder(alloy, [-1.509, 0.426, 0], 0.039, 0.17, 'X')
    cylinder(dark, [-1.474, 0.427, 0], 0.084, 0.037, 'X', 24)
  }
  function camCover() {
    const lettering = mat(0xffffff, 0.52, 0.31)
    lettering.name = 'NISSAN OHC'
    lettering.map = tex(1024, 128, (c) => {
      c.fillStyle = '#babec1'
      c.fillRect(0, 0, 1024, 128)
      for (let i = 0; i < 128; i++) {
        c.fillStyle = 'rgba(255,255,255,' + (0.02 + 0.095 * Math.sin(i * 7) ** 2) + ')'
        c.fillRect(0, i, 1024, 1)
      }
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = '900 92px Arial, sans-serif'
      c.scale(1.26, 1)
      for (const [dy, color] of [
        [4, '#f6f8fc'],
        [-2, '#505458'],
        [0, '#7b8188'],
      ] as const) {
        c.fillStyle = color
        c.fillText('N I S S A N   O H C', 406, 64 + dy, 780)
      }
    })
    box(alloy, [-1.011, 0.416, -0.021], [0.757, 0.375, 0.227], 0.025)
    box(aluminium, [-1.018, 0.579, -0.026], [0.784, 0.108, 0.242], 0.016)
    box(seal, [-1.025, 0.634, -0.035], [0.78, 0.009, 0.206], 0.005)
    box(aluminium, [-1.025, 0.644, -0.035], [0.783, 0.016, 0.205], 0.006)
    box(aluminium, [-1.025, 0.676, -0.035], [0.765, 0.093, 0.177], 0.032)
    const plate = add(
      body,
      'Cam cover lettering',
      new T.PlaneGeometry(0.351, 0.043),
      lettering,
      -0.882,
      0.723,
      -0.035,
    )
    plate.rotation.x = -PI / 2
    for (const s of [-1, 1]) {
      for (const d of [0.027, 0.039])
        box(aluminium, [-0.947, 0.723, -0.035 + s * d], [0.527, 0.006, 0.006], 0.002)
      for (const x of [-1.326, -1.021, -0.709]) {
        cylinder(aluminium, [x, 0.66, -0.035 + s * 0.091], 0.015, 0.049)
        stud(x, 0.685, -0.035 + s * 0.091)
      }
    }
    cylinder(alloy, [-1.265, 0.724, -0.035], 0.036, 0.01, 'Y', 24)
    cylinder(dark, [-1.265, 0.735, -0.035], 0.034, 0.016, 'Y', 14)
    box(dark, [-1.265, 0.744, -0.035], [0.057, 0.006, 0.012], 0.003)
    cylinder(alloy, [-1.113, 0.722, -0.035], 0.013, 0.023)
    line(
      dark,
      0.011,
      [-1.113, 0.727, -0.035],
      [-1.117, 0.755, -0.027],
      [-1.112, 0.749, 0.087],
      [-1.077, 0.716, 0.144],
      [-0.94, 0.637, 0.284],
    )
    line(
      aluminium,
      0.005,
      [-0.546, 0.633, 0.092],
      [-0.749, 0.627, 0.102],
      [-0.861, 0.657, 0.076],
      [-1.27, 0.652, 0.073],
      [-1.392, 0.636, 0.074],
      [-1.431, 0.632, 0.014],
    )
    for (const x of [-1.27, -0.786]) box(yellow, [x, 0.649, 0.074], [0.014, 0.02, 0.023], 0.002)
  }
  function sparkLeads() {
    cylinder(alloy, [-1.338, 0.479, -0.2], 0.061, 0.128)
    cylinder(dark, [-1.338, 0.545, -0.2], 0.058, 0.044)
    cylinder(alloy, [-1.231, 0.349, -0.179], 0.046, 0.127, 'X')
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3,
        x = -1.291 + 0.106 * i,
        dx = -1.338 + 0.044 * Math.sin(a),
        dz = -0.2 + 0.044 * Math.cos(a)
      cylinder(seal, [x, 0.589, -0.169], 0.012, 0.063, 'Z')
      cylinder(seal, [dx, 0.577, dz], 0.011, 0.033)
      line(
        dark,
        0.0057,
        [dx, 0.584, dz],
        [dx, 0.605 + i * 0.007, dz - 0.013],
        [-1.259, 0.63 + i * 0.006, -0.24 + i * 0.009],
        [x - 0.041, 0.634, -0.224],
        [x, 0.588, -0.193],
      )
    }
    line(
      seal,
      0.005,
      [-1.338, 0.57, -0.2],
      [-1.412, 0.647, -0.19],
      [-1.427, 0.645, -0.003],
      [-1.419, 0.631, 0.3],
      [-1.37, 0.586, 0.4],
    )
    cylinder(dark, [-1.402, 0.572, 0.415], 0.032, 0.148, 'X')
    cylinder(aluminium, [-1.402, 0.572, 0.415], 0.034, 0.044, 'X')
    for (let j = 0; j < 2; j++)
      line(
        seal,
        0.012,
        [-0.482, 0.609 + j * 0.038, -0.125],
        [-0.587, 0.609 + j * 0.04, -0.162],
        [-0.694, 0.43, -0.206 - j * 0.033],
        [-0.968, 0.38, -0.131 - j * 0.03],
      )
  }
  function intake() {
    for (const x of [-1.196, -0.875]) {
      for (const offset of [-0.095, 0, 0.095]) {
        line(
          alloy,
          0.019,
          [x + offset, 0.531, 0.071],
          [x + offset, 0.514, 0.128],
          [x + offset * 0.4, 0.423, 0.159],
          [x, 0.285, 0.137],
        )
        line(
          aluminium,
          0.021,
          [x + offset, 0.588, 0.056],
          [x + offset * 0.8, 0.599, 0.113],
          [x, 0.588, 0.173],
        )
      }
      cylinder(aluminium, [x, 0.575, 0.205], 0.043, 0.172, 'Z')
      cylinder(alloy, [x, 0.597, 0.22], 0.048, 0.041)
      cylinder(aluminium, [x, 0.645, 0.22], 0.044, 0.062, 'Y', 24, 0.033)
      cylinder(chrome, [x, 0.681, 0.22], 0.015, 0.02, 'Y', 8)
      cylinder(alloy, [x + 0.068, 0.559, 0.184], 0.031, 0.077)
      cylinder(aluminium, [x + 0.068, 0.602, 0.184], 0.032, 0.013)
      stud(x + 0.068, 0.609, 0.184)
      line(
        seal,
        0.005,
        [x + 0.068, 0.615, 0.184],
        [x + 0.05, 0.644, 0.147],
        [x, 0.642, 0.136],
        [x, 0.596, 0.161],
      )
      cylinder(yellow, [x, 0.567, 0.167], 0.014, 0.018, 'X')
    }
    cylinder(yellow, [-0.983, 0.568, 0.167], 0.004, 0.655, 'X')
    cylinder(aluminium, [-1.022, 0.596, 0.13], 0.011, 0.62, 'X')
    // The sheet-metal air cleaner has racetrack-shaped rolled edges.
    const shell = (z: number, span: number, r: number, m: Surface) => {
      box(m, [-1.036, 0.561, z], [0.31, 2 * r, span])
      for (const x of [-1.191, -0.881]) cylinder(m, [x, 0.561, z], r, span, 'Z', 32)
    }
    shell(0.28, 0.012, 0.091, enamel)
    shell(0.287, 0.006, 0.091, dark)
    shell(0.326, 0.073, 0.085, enamel)
    shell(0.363, 0.009, 0.071, enamel)
    shell(0.368, 0.009, 0.052, enamel)
    for (const x of [-1.151, -0.921]) {
      cylinder(alloy, [x, 0.561, 0.379], 0.011, 0.015, 'Z')
      box(yellow, [x, 0.561, 0.389], [0.029, 0.005, 0.009], 0.002)
    }
    box(enamel, [-1.355, 0.569, 0.321], [0.237, 0.075, 0.056], 0.014)
    box(enamel, [-1.47, 0.569, 0.321], [0.019, 0.092, 0.067], 0.008)
    box(dark, [-1.481, 0.569, 0.322], [0.007, 0.075, 0.051], 0.003)
  }
  function accessories() {
    box(ivory, [-0.64, 0.536, 0.381], [0.159, 0.16, 0.218], 0.009)
    box(dark, [-0.64, 0.634, 0.381], [0.174, 0.049, 0.231], 0.006)
    box(aluminium, [-0.64, 0.662, 0.381], [0.186, 0.009, 0.016], 0.002)
    for (const s of [-1, 1]) {
      const z = 0.381 + 0.087 * s
      cylinder(alloy, [-0.679, 0.666, z], 0.014, 0.019)
      line(
        s > 0 ? seal : enamel,
        0.007,
        [-0.679, 0.672, z],
        [-0.719, 0.684, z],
        [-0.764, 0.638, z - 0.026],
        [-0.78, 0.51, z - 0.018],
      )
      for (let i = 0; i < 3; i++)
        cylinder(dark, [-0.617, 0.664, 0.381 + s * (0.026 + 0.027 * i)], 0.011, 0.012)
    }
    cylinder(dark, [-0.553, 0.57, -0.305], 0.098, 0.072, 'X', 24)
    cylinder(aluminium, [-0.701, 0.573, -0.305], 0.029, 0.26, 'X')
    for (const [x, z, r] of [
      [-0.658, -0.305, 0.031],
      [-0.758, -0.305, 0.031],
      [-0.59, -0.415, 0.024],
    ]) {
      cylinder(alloy, [x, 0.59, z], r * 0.58, 0.081)
      cylinder(ivory, [x, 0.647, z], r, 0.069, 'Y', 20, r * 1.15)
      cylinder(alloy, [x, 0.686, z], r * 1.19, 0.014, 'Y', 20)
      cylinder(aluminium, [x, 0.694, z], r * 0.86, 0.004)
      line(
        yellow,
        0.003,
        [x, 0.573, z],
        [x, 0.508, z - 0.04],
        [x, 0.429, z - 0.046],
        [-0.503, 0.444, z - 0.04],
      )
    }
    cylinder(ivory, [-1.484, 0.502, -0.34], 0.054, 0.129)
    cylinder(alloy, [-1.484, 0.57, -0.34], 0.036, 0.009)
    cylinder(dark, [-1.484, 0.58, -0.34], 0.032, 0.016)
    line(
      seal,
      0.008,
      [-1.484, 0.575, -0.34],
      [-1.384, 0.62, -0.372],
      [-1.29, 0.61, -0.398],
      [-1.23, 0.552, -0.411],
    )
  }
  tray()
  camCover()
  sparkLeads()
  intake()
  accessories()
}
