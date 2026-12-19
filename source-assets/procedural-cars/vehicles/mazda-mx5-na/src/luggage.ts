import * as T from 'three'
import { V, PI, mix, patch, tex, type Finish, type XYZ } from './geometry'
import { mechanical } from './engine'

export function createLuggage(body: T.Group, { dark, seal, paint, chrome }: Finish) {
  const { box, cyl, stud, tube, ring, rubber, iron, zinc, alloy, label, finish } = mechanical(body)
  const felt = finish('NA • luggage carpet', 0x303137, 0.032, 0.858)
  const vinyl = finish('NA • space saver cover', 0x1f2025, 0.04, 0.44)
  const hide = finish('NA • saddle duffel', 0x9c4c24, 0.026, 0.549)
  const leather = finish('NA • Havana leather straps', 0x422417, 0.014, 0.451)
  const linen = finish('NA • linen stitch', 0xd39c61, 0.037, 0.469)
  const brass = finish('NA • brushed brass', 0xd09747, 0.674, 0.334)
  const blue = finish('NA • jack crank', 0x156991, 0.195, 0.365)
  const sides = [-1, 1]
  felt.map = tex(512, 384, (c) => {
    const p = c.createImageData(512, 384)
    let seed = 1989
    for (let i = 0; i < p.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647
      p.data[i] = p.data[i + 1] = p.data[i + 2] = 181 + (seed % 75)
      p.data[i + 3] = 255
    }
    c.putImageData(p, 0, 0)
  })
  box(seal, [1.454, 0.339, 0], [0.716, 0.067, 1.039], 0.022)
  box(felt, [1.45, 0.391, 0], [0.7, 0.064, 0.986], 0.024)
  box(felt, [1.122, 0.559, 0], [0.031, 0.445, 0.996])
  box(felt, [1.78, 0.491, 0], [0.054, 0.373, 1.006], 0.019)
  box(rubber, [1.786, 0.632, 0], [0.074, 0.031, 1.023], 0.013)
  box(paint, [1.782, 0.644, 0], [0.057, 0.015, 1.019], 0.005)
  box(dark, [1.764, 0.656, 0], [0.027, 0.012, 0.986], 0.005)
  box(iron, [1.782, 0.657, 0], [0.053, 0.016, 0.076], 0.006)
  box(seal, [1.783, 0.666, 0], [0.033, 0.005, 0.042], 0.002)
  for (const s of sides) {
    patch(
      body,
      'NA • luggage flank',
      felt,
      21,
      8,
      (u, v) => V(mix(1.106, 1.806, u), mix(0.361, 0.766 - 0.032 * u, v), s * (0.462 + 0.03 * v)),
      s < 0,
    )
    box(felt, [1.262, 0.462, 0.419 * s], [0.285, 0.217, 0.123], 0.032)
    box(felt, [1.689, 0.472, 0.437 * s], [0.16, 0.201, 0.106], 0.027)
    stud(1.785, 0.664, 0.029 * s, 0.004)
    for (const x of [1.16, 1.325, 1.486, 1.656]) {
      cyl(rubber, [x, 0.666, 0.482 * s], 0.01, 0.012, 'Z')
      cyl(dark, [x, 0.666, 0.476 * s], 0.007, 0.009, 'Z')
    }
    tube(
      rubber,
      0.007,
      [1.131, 0.764, 0.48 * s],
      [1.305, 0.768, 0.486 * s],
      [1.562, 0.758, 0.49 * s],
      [1.721, 0.678, 0.487 * s],
      [1.767, 0.66, 0.463 * s],
      [1.769, 0.656, 0.389 * s],
    )
    tube(
      chrome,
      0.005,
      [1.718, 0.485, 0.339 * s],
      [1.716, 0.501, 0.355 * s],
      [1.716, 0.501, 0.376 * s],
      [1.718, 0.485, 0.389 * s],
    )
  }
  // Covered space saver on the right. A corrugated skirt suggests stretched vinyl.
  function spare() {
    const x = 1.355,
      z = -0.242
    const point = (a: number, y: number, r: number): XYZ => [
      x + r * Math.cos(a),
      y,
      z + r * Math.sin(a),
    ]
    const profile = [
      [0.135, 0.442],
      [0.179, 0.442],
      [0.198, 0.447],
      [0.205, 0.46],
      [0.211, 0.492],
      [0.211, 0.537],
      [0.207, 0.567],
      [0.2, 0.579],
      [0.182, 0.586],
      [0.158, 0.587],
      [0.139, 0.579],
      [0.128, 0.573],
      [0.125, 0.564],
      [0.131, 0.543],
      [0.135, 0.442],
    ]
    patch(
      body,
      'NA • spare cover',
      vinyl,
      160,
      profile.length - 1,
      (a, t) => {
        const [r, y] = profile[Math.round(t * (profile.length - 1))]
        const w = 2 * PI * a
        const ripple =
          0.0026 *
          (Math.sin(w * 31 + y * 41) + 0.47 * Math.cos(w * 57 - y * 32)) *
          Math.max(0, (r - 0.149) / 0.062)
        return V(...point(w, y + 0.3 * ripple, r + ripple))
      },
      true,
    )
    ring(rubber, [x, 0.553, z], 0.21, 0.003)
    cyl(dark, [x, 0.497, z], 0.136, 0.088, 'Y', 48)
    cyl(iron, [x, 0.527, z], 0.111, 0.033, 'Y', 44, 0.096)
    ring(rubber, [x, 0.547, z], 0.122, 0.005)
    ring(iron, [x, 0.541, z], 0.078, 0.004)
    for (let i = 0; i < 9; i++) {
      const a = (2 * i * PI) / 9
      cyl(seal, point(a, 0.544, 0.083), 0.011, 0.004, 'Y', 12)
    }
    for (let i = 0; i < 4; i++) cyl(dark, point(i * PI * 0.5, 0.545, 0.046), 0.009, 0.003)
    cyl(iron, [x, 0.547, z], 0.034, 0.013)
    cyl(alloy, [x, 0.558, z], 0.026, 0.01)
    cyl(zinc, [x, 0.57, z], 0.009, 0.014, 'Y', 6)
    for (const s of sides)
      box(iron, [x, 0.573, z + s * 0.017], [0.01, 0.019, 0.025], 0.004).rotation.x = -0.42 * s
    box(rubber, [x, 0.578, z - 0.073], [0.331, 0.013, 0.036], 0.005)
    label(
      'NA • spare tag',
      'TOP   ▲',
      [x, 0.587, z - 0.075],
      0.059,
      0.028,
      '#181617',
      '#e7bb49',
      PI * 0.5,
    )
  }
  spare()
  tube(
    blue,
    0.006,
    [1.144, 0.648, 0.414],
    [1.146, 0.648, 0.369],
    [1.146, 0.691, 0.357],
    [1.146, 0.693, 0.245],
    [1.146, 0.693, 0.058],
    [1.145, 0.692, 0.041],
    [1.147, 0.676, 0.028],
  )
  for (const z of [0.091, 0.283]) box(felt, [1.146, 0.693, z], [0.025, 0.025, 0.023], 0.003)
  for (const z of [-0.348, -0.172, 0.011, 0.358]) cyl(iron, [1.139, 0.734, z], 0.008, 0.008, 'X')
  // Period weekender, with piping, twin handles and hand stitched straps.
  function duffel() {
    const x = 1.405,
      z = 0.197
    box(hide, [x, 0.541, z], [0.311, 0.23, 0.391], 0.062)
    box(leather, [x, 0.449, z], [0.303, 0.049, 0.383], 0.022)
    box(leather, [x, 0.658, z], [0.025, 0.009, 0.309], 0.004)
    box(brass, [x, 0.663, z], [0.007, 0.003, 0.294], 0.001)
    box(brass, [x, 0.668, z + 0.128], [0.016, 0.006, 0.029], 0.003)
    for (const s of sides) {
      const end = z + s * 0.169
      tube(
        leather,
        0.004,
        [x - 0.121, 0.465, end],
        [x - 0.13, 0.51, end],
        [x - 0.124, 0.602, end],
        [x - 0.084, 0.631, end],
        [x, 0.64, end],
        [x + 0.084, 0.631, end],
        [x + 0.124, 0.602, end],
        [x + 0.13, 0.51, end],
        [x + 0.121, 0.465, end],
      )
      box(leather, [x, 0.54, end + 0.026 * s], [0.063, 0.095, 0.011], 0.005)
      box(brass, [x, 0.541, end + 0.035 * s], [0.045, 0.028, 0.013], 0.004)
      for (const d of sides) {
        const a = x + d * 0.082
        box(leather, [a, 0.541, end + 0.026 * s], [0.031, 0.165, 0.014], 0.006)
        box(leather, [a, 0.65, z], [0.031, 0.018, 0.317], 0.006)
        tube(
          leather,
          0.014,
          [a, 0.649, end - 0.024 * s],
          [a, 0.639, end + 0.012 * s],
          [a, 0.607, end + 0.026 * s],
          [a, 0.578, end + 0.027 * s],
        )
        for (const n of sides)
          tube(
            linen,
            0.0008,
            [a + n * 0.012, 0.659, z],
            [a + n * 0.012, 0.659, end - 0.018 * s],
            [a + n * 0.012, 0.648, end + 0.012 * s],
            [a + n * 0.012, 0.604, end + 0.029 * s],
          )
        cyl(brass, [a, 0.663, z + 0.102 * s], 0.007, 0.007)
        ring(brass, [a, 0.677, z + 0.106 * s], 0.014, 0.0028, 'X')
      }
      tube(
        leather,
        0.009,
        [x - 0.081, 0.68, z + 0.106 * s],
        [x - 0.066, 0.699, z + 0.076 * s],
        [x - 0.042, 0.7, z + 0.051 * s],
        [x, 0.699, z + 0.048 * s],
        [x + 0.042, 0.7, z + 0.051 * s],
        [x + 0.066, 0.699, z + 0.076 * s],
        [x + 0.081, 0.68, z + 0.106 * s],
      )
      cyl(leather, [x, 0.7, z + 0.05 * s], 0.013, 0.082, 'X')
      for (const d of sides) cyl(linen, [x + 0.037 * d, 0.7, z + 0.05 * s], 0.0136, 0.002, 'X', 16)
    }
    box(leather, [x + 0.149, 0.538, z], [0.02, 0.077, 0.119], 0.009)
    box(brass, [x + 0.161, 0.538, z], [0.007, 0.043, 0.087], 0.003)
  }
  duffel()
  // Pocket atlas and its cloth-bound spine.
  box(felt, [1.653, 0.471, -0.165], [0.202, 0.095, 0.362], 0.026)
  box(dark, [1.668, 0.537, -0.165], [0.134, 0.041, 0.222], 0.004)
  box(linen, [1.669, 0.543, -0.165], [0.129, 0.032, 0.219], 0.003)
  const map = finish('NA • road atlas', 0xffffff, 0.052, 0.523)
  map.map = tex(720, 470, (c) => {
    c.fillStyle = '#eddfbe'
    c.fillRect(0, 0, 720, 470)
    c.fillStyle = '#cf3725'
    c.fillRect(0, 0, 720, 79)
    c.textAlign = 'center'
    c.fillStyle = '#fff6e5'
    c.font = 'bold 49px Arial'
    c.fillText('ROADSTER    •    1990', 360, 57)
    c.font = 'bold italic 153px Arial'
    c.fillStyle = '#22333e'
    c.fillText('MX-5', 363, 228)
    c.beginPath()
    c.arc(172, 368, 81, Math.PI, 2 * PI)
    c.fillStyle = '#cb2e2b'
    c.fill()
    c.fillStyle = '#274452'
    c.fill(new Path2D('M0 391L72 358L138 377L259 287L315 324L450 253L580 343L651 316L720 369V470H0Z'))
    c.fillStyle = '#ebdfb9'
    c.font = 'bold 48px Arial'
    c.fillText('TOURING  ATLAS', 362, 438)
    c.fillStyle = '#222d37'
    c.fillRect(0, 0, 28, 470)
  })
  patch(body, 'NA • atlas cover', map, 1, 1, (u, v) =>
    V(mix(1.735, 1.601, v), 0.561, mix(-0.054, -0.276, u)),
  )
}
