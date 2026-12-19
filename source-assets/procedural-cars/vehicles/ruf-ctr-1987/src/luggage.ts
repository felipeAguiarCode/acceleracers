import * as T from 'three'
import { V, add, PI, mix, patch, tex, type Finish, type XYZ } from './geometry'
import { mechanical, monogram } from './engine'

export function createLuggage(body: T.Group, { dark, seal, paint, chrome }: Finish) {
  const { box, cyl, stud, tube, ring, rubber, iron, zinc, alloy, logo, finish } = mechanical(body)
  const felt = finish('CTR • charcoal felt', 0x2f3031, 0.02, 0.812)
  const leather = finish('CTR • tool roll', 0x242121, 0.045, 0.47)
  const red = finish('CTR • spare wheel', 0xc92d1f, 0.29, 0.316)
  const amber = finish('CTR • amber screwdriver handles', 0xc16318, 0.11, 0.246)
  const linen = finish('CTR • linen stitch', 0xcdb48e, 0.055, 0.59)
  const steel = finish('CTR • spanners', 0xc1c5c3, 0.72, 0.31)
  const sides = [-1, 1]
  patch(body, 'CTR • front bulkhead lip', dark, 26, 1, (u, v) => {
    const w = 2 * u - 1
    return V(-0.664 + 0.011 * v, 0.812 + 0.016 * (1 - w * w) - 0.093 * v, 0.557 * w)
  })
  box(seal, [-1.139, 0.291, 0], [0.996, 0.057, 1.024], 0.02)
  box(felt, [-1.612, 0.446, 0], [0.032, 0.282, 0.977])
  box(dark, [-0.653, 0.525, 0], [0.037, 0.478, 1.116])
  box(felt, [-1.261, 0.348, 0], [0.672, 0.071, 0.931], 0.028)
  box(felt, [-0.859, 0.456, 0], [0.351, 0.286, 0.97], 0.052)
  for (const s of sides) {
    patch(
      body,
      'Wheel well carpet',
      felt,
      14,
      9,
      (u, v) =>
        V(mix(-1.593, -0.655, u), mix(0.303, mix(0.578, 0.759, u), v), s * mix(0.448, 0.522, u)),
      s < 0,
    )
    box(dark, [-1.276, 0.437, s * 0.446], [0.564, 0.185, 0.04], 0.019)
    box(felt, [-1.276, 0.545, s * 0.452], [0.549, 0.052, 0.049], 0.021)
    tube(
      rubber,
      0.01,
      [-0.819, 0.59, s * 0.487],
      [-0.933, 0.561, s * 0.473],
      [-1.239, 0.57, s * 0.451],
      [-1.415, 0.565, s * 0.443],
      [-1.521, 0.48, s * 0.443],
    )
    for (const x of [-1.443, -1.162]) stud(x, 0.57, s * 0.456, 0.005)
    // Conventional front strut top mount.
    cyl(paint, [-0.873, 0.591, s * 0.394], 0.105, 0.104, 'Y', 28, 0.089)
    cyl(iron, [-0.873, 0.643, s * 0.394], 0.063, 0.012, 'Y', 30)
    cyl(rubber, [-0.873, 0.65, s * 0.394], 0.036, 0.018)
    stud(-0.873, 0.661, 0.394 * s, 0.017)
    for (let i = 0; i < 3; i++)
      stud(
        -0.873 + 0.05 * Math.cos((2 * PI * i) / 3),
        0.649,
        s * 0.394 + 0.05 * Math.sin((2 * PI * i) / 3),
        0.008,
      )
    box(iron, [-0.773, 0.648, 0.402 * s], [0.083, 0.054, 0.056], 0.01)
    cyl(alloy, [-0.778, 0.658, s * 0.343], 0.016, 0.099, 'Z')
    cyl(zinc, [-0.778, 0.658, s * 0.297], 0.019, 0.025, 'Z', 6)
  }
  cyl(iron, [-0.778, 0.658, 0], 0.015, 0.677, 'Z')
  const strutLogo = logo('CTR • strut brace', '#f1d89a')
  patch(body, 'Strut brace', strutLogo, 2, 8, (u, v) =>
    V(
      -0.778 + 0.0155 * Math.sin((v - 0.5) * 1.98 - 0.488),
      0.658 + 0.0155 * Math.cos((v - 0.5) * 1.98 - 0.488),
      mix(-0.041, 0.041, u),
    ),
  )

  function spare() {
    const centerX = -1.309,
      centerZ = -0.178
    const p = (y: number, r = 0, a = 0): XYZ => [
      centerX + r * Math.cos(a),
      y,
      centerZ + r * Math.sin(a),
    ]
    function lathe(m: T.Material, profile: number[][]) {
      add(
        body,
        m.name,
        new T.LatheGeometry(
          profile.map(([r, y]) => new T.Vector2(r, y)),
          88,
        ),
        m,
        centerX,
        0,
        centerZ,
      )
    }
    const rim = (m: T.Material, y: number, r: number, h: number) => {
      const o = add(body, m.name, new T.TorusGeometry(r, h, 7, 88), m, centerX, y, centerZ)
      o.rotation.x = PI / 2
    }
    // Collapsed space saver with moulded shoulders, tread bars and pressed-steel centre.
    lathe(rubber, [
      [0.173, 0.386],
      [0.22, 0.386],
      [0.23, 0.391],
      [0.237, 0.399],
      [0.243, 0.42],
      [0.243, 0.48],
      [0.239, 0.497],
      [0.235, 0.51],
      [0.223, 0.518],
      [0.208, 0.521],
      [0.185, 0.518],
      [0.173, 0.51],
      [0.173, 0.386],
    ])
    for (const [y, r] of [
      [0.517, 0.197],
      [0.52, 0.221],
      [0.502, 0.237],
      [0.396, 0.234],
      [0.437, 0.243],
      [0.463, 0.243],
    ])
      rim(dark, y, r, 0.0018)
    for (let i = 0; i < 85; i++) {
      const a = (i * 2 * PI) / 85
      box(dark, p(0.456, 0.243, a), [0.004, 0.094, 0.012]).rotation.set(0.162, -a, 0, 'YXZ')
      box(rubber, p(0.509, 0.233, a), [0.013, 0.004, 0.009]).rotation.set(0, -a, -0.526, 'YXZ')
    }
    lathe(red, [
      [0.035, 0.478],
      [0.084, 0.478],
      [0.129, 0.457],
      [0.145, 0.462],
      [0.163, 0.497],
      [0.167, 0.504],
      [0.172, 0.509],
      [0.179, 0.512],
      [0.183, 0.507],
      [0.183, 0.389],
      [0.032, 0.391],
      [0.035, 0.478],
    ])
    rim(red, 0.511, 0.175, 0.0064)
    rim(red, 0.478, 0.083, 0.003)
    rim(red, 0.462, 0.143, 0.004)
    rim(red, 0.457, 0.129, 0.002)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      cyl(dark, p(0.466, 0.121, a), 0.015, 0.008, 'Y', 18, 0.014)
      cyl(seal, p(0.47, 0.121, a), 0.012, 0.002)
    }
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * PI) / 5
      cyl(iron, p(0.479, 0.065, a), 0.011, 0.004)
      cyl(seal, p(0.482, 0.065, a), 0.008, 0.004)
    }
    cyl(dark, p(0.482), 0.04, 0.007)
    cyl(alloy, p(0.487), 0.034, 0.009)
    cyl(zinc, p(0.498), 0.009, 0.019, 'Y', 6)
    for (const s of sides)
      box(iron, [centerX, 0.504, centerZ + 0.018 * s], [0.012, 0.023, 0.029], 0.004).rotation.x =
        -s * 0.25
    cyl(rubber, p(0.507, 0.159, 0.424), 0.005, 0.03)
    cyl(zinc, p(0.525, 0.159, 0.424), 0.006, 0.009)
    const info = finish('Emergency spare • label', 0xffffff, 0.067, 0.59)
    info.map = tex(768, 114, (c) => {
      c.fillStyle = '#f1ebce'
      c.fillRect(0, 0, 768, 114)
      c.fillStyle = '#151517'
      c.font = 'bold 58px sans-serif'
      c.textAlign = 'center'
      c.fillText('COLLAPSIBLE TIRE', 384, 62)
      c.font = 'bold 31px monospace'
      c.fillText('FALTREIFEN  •  TEMPORARY USE ONLY', 384, 99)
    })
    patch(body, 'Spare • label', info, 37, 4, (u, v) => {
      const r = 0.2 + 0.021 * v
      return V(...p(0.5237, r, 0.934 * (u - 0.5)))
    })
  }
  spare()

  function tools() {
    const x = -1.308,
      z = 0.248
    box(felt, [x, 0.434, z], [0.531, 0.14, 0.386], 0.025)
    box(leather, [x, 0.512, z], [0.483, 0.027, 0.366], 0.013)
    box(dark, [x, 0.525, z], [0.449, 0.013, 0.337], 0.006)
    cyl(leather, [x + 0.207, 0.55, z], 0.034, 0.338, 'Z', 24)
    for (const k of sides) {
      cyl(iron, [x + 0.207, 0.55, z + k * 0.169], 0.031, 0.004, 'Z')
      cyl(leather, [x + 0.207, 0.55, z + k * 0.173], 0.024, 0.006, 'Z')
      cyl(dark, [x + 0.207, 0.55, z + k * 0.177], 0.016, 0.005, 'Z')
      cyl(leather, [x + 0.207, 0.55, z + k * 0.121], 0.035, 0.024, 'Z')
      box(zinc, [x + 0.207, 0.585, z + k * 0.121], [0.019, 0.005, 0.022], 0.002)
      for (let j = 0; j < 31; j++)
        box(linen, [x - 0.225 + j * 0.015, 0.526, z + k * 0.176], [0.0075, 0.0015, 0.001])
    }
    for (let i = 0; i < 4; i++) {
      const r = 0.009 + i * 0.0031,
        w = 0.009 + i * 0.0019,
        offset = 0.107 + 0.041 * i,
        h = 0.036 + 0.022 * i
      const y = 0.543
      // Open jaw on one end and a box ring on the other.
      box(steel, [x + h * 0.5 - 0.026, y, offset], [0.146 + h, 0.009, w], 0.003)
      box(iron, [x + 0.021, y + 0.0048, offset], [0.08, 0.001, w * 0.5])
      ring(steel, [x - 0.11, y, offset], r, 0.0036)
      const head = x + 0.049 + h
      for (const s of sides) {
        box(
          steel,
          [head - 0.004, y, offset + s * r * 0.45],
          [r * 1.5, 0.009, r * 0.49],
          0.002,
        ).rotation.y = -s * 0.67
        box(
          steel,
          [head + r * 0.89, y, offset + s * r * 0.85],
          [r * 1.15, 0.009, r * 0.52],
          0.002,
        ).rotation.y = 0.064
      }
      cyl(steel, [head - r * 0.5, y, offset], r * 0.72, 0.009)
    }
    for (let i = 0; i < 2; i++) {
      const a = 0.32 + i * 0.044,
        px = x + 0.084 - i * 0.038
      cyl(steel, [x - 0.024, 0.544, a], 0.0045, 0.234, 'X')
      cyl(amber, [px, 0.544, a], 0.015, 0.107, 'X', 9)
      cyl(amber, [px + 0.055, 0.544, a], 0.015, 0.014, 'X', 9, 0.009)
      cyl(amber, [px - 0.053, 0.544, a], 0.017, 0.009, 'X', 12)
      cyl(zinc, [px - 0.064, 0.544, a], 0.008, 0.016, 'X')
      for (let j = 0; j < 8; j++)
        cyl(
          amber,
          [px, 0.544 + 0.014 * Math.cos((j * PI) / 4), a + 0.014 * Math.sin((j * PI) / 4)],
          0.003,
          0.088,
          'X',
          6,
        )
    }
    tube(
      steel,
      0.007,
      [x - 0.12, 0.539, 0.399],
      [x + 0.103, 0.539, 0.399],
      [x + 0.126, 0.539, 0.395],
      [x + 0.128, 0.54, 0.368],
      [x + 0.128, 0.54, 0.331],
    )
    cyl(chrome, [x + 0.128, 0.54, 0.308], 0.012, 0.051, 'Z', 8)
    cyl(iron, [x + 0.128, 0.54, 0.281], 0.008, 0.004, 'Z', 8)
    cyl(steel, [x, 0.543, 0.28], 0.009, 0.197, 'X')
    cyl(zinc, [x + 0.116, 0.543, 0.28], 0.014, 0.047, 'X', 8)
    for (let i = 0; i < 8; i++) {
      const a = i * 0.041 + 0.106
      box(leather, [x - 0.074, 0.548, a], [0.111, 0.04, 0.043], 0.012)
      box(iron, [x - 0.024, 0.566, a], [0.005, 0.004, 0.034], 0.002)
    }
    for (let i = 0; i < 7; i++) {
      const a = 0.1265 + i * 0.041
      for (let j = 0; j < 8; j++) box(iron, [x - 0.114 + j * 0.011, 0.557, a], [0.006, 0.002, 0.0018])
    }
    box(leather, [x - 0.171, 0.54, z], [0.093, 0.027, 0.33], 0.013)
    const maker = logo('RUF • tool roll', '#d7ae63')
    patch(body, 'RUF', maker, 1, 1, (u, v) =>
      V(x - 0.171 + 0.039 * (v - 0.5), 0.554, z + 0.101 * (u - 0.5)),
    )
    for (const k of sides) stud(x - 0.17, 0.553, z + k * 0.133, 0.005)
  }
  tools()

  // Owners' manual in its black leather folio alongside the orange air compressor.
  box(leather, [-0.926, 0.61, 0.117], [0.169, 0.032, 0.297], 0.015)
  box(linen, [-0.922, 0.625, 0.117], [0.151, 0.007, 0.281], 0.003)
  box(leather, [-0.924, 0.631, 0.117], [0.169, 0.006, 0.297], 0.003)
  for (let i = 0; i < 22; i++)
    box(linen, [-0.999, 0.634, 0.117 - 0.132 + i * 0.0125], [0.0015, 0.001, 0.0055])
  const book = finish('CTR • owner’s manual', 0xffffff, 0.174, 0.43)
  book.alphaTest = 0.21
  book.map = tex(768, 420, (c) => {
    monogram(c, 178, 117, 209, '#f4d272')
    c.fillStyle = '#edd69c'
    c.font = 'bold italic 100px sans-serif'
    c.fillText('CTR', 467, 157)
    c.fillRect(76, 207, 623, 5)
    c.font = 'bold 49px sans-serif'
    c.fillText('BETRIEBSANLEITUNG', 75, 303)
    c.font = '31px monospace'
    c.fillText('RUF AUTOMOBILE  /  PFAFFENHAUSEN', 76, 357)
  })
  patch(body, 'CTR • manual cover', book, 1, 1, (u, v) =>
    V(-0.924 + 0.137 * (v - 0.5), 0.6346, 0.123 + 0.25 * (u - 0.5)),
  )
  const orange = finish('Compressor • orange ABS', 0xe9711a, 0.054, 0.384)
  box(orange, [-0.923, 0.625, -0.169], [0.166, 0.086, 0.21], 0.012)
  box(leather, [-0.923, 0.612, -0.169], [0.167, 0.007, 0.211], 0.003)
  for (let i = 0; i < 10; i++) {
    box(dark, [-0.951 + i * 0.009, 0.668, -0.122], [0.004, 0.001, 0.051])
  }
  cyl(dark, [-0.917, 0.672, -0.208], 0.037, 0.012)
  cyl(linen, [-0.917, 0.679, -0.208], 0.034, 0.004)
  for (let i = 0; i < 15; i++) {
    const a = PI * 0.75 + (i * PI * 1.5) / 14
    box(
      iron,
      [-0.917 + 0.026 * Math.cos(a), 0.682, -0.208 + 0.026 * Math.sin(a)],
      [0.008, 0.001, 0.0017],
    ).rotation.y = -a
  }
  box(red, [-0.925, 0.683, -0.215], [0.026, 0.0015, 0.0027]).rotation.y = -0.701
  cyl(iron, [-0.917, 0.685, -0.208], 0.003, 0.002)
  tube(
    rubber,
    0.006,
    [-0.887, 0.605, -0.268],
    [-0.918, 0.609, -0.293],
    [-1.014, 0.608, -0.29],
    [-1.028, 0.61, -0.183],
    [-1.011, 0.608, -0.096],
  )
}
