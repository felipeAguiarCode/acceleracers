import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, type Finish, type XYZ, mat, V, PI, trace } from './geometry'
import { group, label } from './surfaces'

// Illustrative forward hybrid package. All coordinates are relative to the chassis.
export function createMotors(body: T.Group, f: Finish) {
  const g = group(body, 'Peugeot • front electric drive')
  const alloy = mat(0xc2cbd3, 0.76, 0.31),
    gun = mat(0x414853, 0.62, 0.36)
  const blue = mat(0x087de6, 0.48, 0.26),
    hv = mat(0xff6208, 0.15, 0.34)
  alloy.name = 'HYbrid • machined aluminium'
  gun.name = 'HYbrid • graphite casing'
  blue.name = 'HYbrid • anodised blue'
  hv.name = 'HYbrid • high-voltage orange'
  function block(m: T.Material, p: XYZ, size: XYZ, radius = 0) {
    const geo = radius ? new RoundedBoxGeometry(...size, 1, radius) : new T.BoxGeometry(...size)
    return add(g, m.name, geo, m, ...p)
  }
  function post(m: T.Material, p: XYZ, r: number, h: number, n = 12) {
    return add(g, m.name, new T.CylinderGeometry(r, r, h, n), m, ...p)
  }
  function fastener(x: number, y: number, z: number) {
    post(f.seal, [x, y + 0.001, z], 0.01, 0.002)
    post(alloy, [x, y + 0.004, z], 0.0078, 0.005, 6)
    post(f.dark, [x, y + 0.0066, z], 0.0034, 0.0004, 6)
  }
  function print(m: T.Material, p: XYZ, w: number, h: number) {
    const mesh = add(g, m.name, new T.PlaneGeometry(w, h), m, ...p)
    mesh.rotation.set(-PI / 2, PI / 2, 0, 'YXZ')
  }
  const logo = label('PEUGEOT SPORT • inverter', 1024, 384, (c) => {
    c.fillStyle = '#12181f'
    c.fillRect(0, 0, 1024, 384)
    c.fillStyle = '#ecf2fd'
    c.textAlign = 'center'
    c.font = 'bold 126px Arial'
    c.save()
    c.translate(512, 148)
    c.scale(1.32, 1)
    for (let i = 0; i < 7; i++) c.fillText('PEUGEOT'[i], (i - 3) * 101, 0)
    c.restore()
    c.font = 'italic 900 80px Arial'
    c.fillText('SPORT', 793, 241)
    c.save()
    c.transform(1, 0, -0.45, 1, 0, 0)
    for (const [i, color] of ['#0065ff', '#f8faff', '#ef2231'].entries()) {
      c.fillStyle = color
      c.fillRect(187 + i * 58, 181, 48, 61)
    }
    c.restore()
    c.fillStyle = '#edf6ff'
    c.fillRect(252, 210, 375, 5)
    c.fillStyle = '#60baff'
    c.font = 'bold 48px Arial'
    c.fillText('H Y b r i d    /    L 7 5 0 R', 512, 337)
  })
  const hazard = label('HYbrid • warning', 256, 224, (c) => {
    c.fillStyle = '#ffcc14'
    c.beginPath()
    c.moveTo(128, 4)
    c.lineTo(252, 220)
    c.lineTo(4, 220)
    c.closePath()
    c.fill()
    c.strokeStyle = '#090b0e'
    c.lineWidth = 10
    c.stroke()
    c.fillStyle = '#090b0e'
    c.fill(new Path2D('M124 57H160L131 118H158L108 193L121 135H98Z'))
  })

  // Flat undertray, two transverse motor housings and central reduction stage.
  block(f.seal, [-1.243, 0.177, 0], [1.063, 0.03, 0.858])
  block(f.carbon, [-1.752, 0.281, 0], [0.043, 0.199, 0.852])
  block(f.dark, [-0.737, 0.287, 0], [0.046, 0.203, 0.852])
  block(gun, [-1.431, 0.303, 0], [0.334, 0.264, 0.153], 0.048)
  block(f.dark, [-1.43, 0.432, 0], [0.178, 0.019, 0.121], 0.009)
  print(hazard, [-1.43, 0.442, 0], 0.083, 0.073)
  block(f.dark, [-1.667, 0.288, 0], [0.121, 0.192, 0.746], 0.019)
  for (let i = 0; i < 33; i++) block(gun, [-1.666, 0.377, 0.021 * (i - 16)], [0.107, 0.028, 0.009])
  // Inverter and removable lid with recessed identity plate.
  block(gun, [-1.063, 0.316, 0], [0.381, 0.245, 0.511], 0.032)
  block(f.seal, [-1.063, 0.425, 0], [0.384, 0.011, 0.515], 0.004)
  block(alloy, [-1.063, 0.438, 0], [0.38, 0.016, 0.512], 0.007)
  block(blue, [-1.063, 0.449, 0], [0.33, 0.012, 0.458], 0.006)
  block(f.dark, [-1.063, 0.456, 0], [0.321, 0.015, 0.445], 0.007)
  block(gun, [-1.063, 0.463, 0], [0.172, 0.009, 0.382], 0.004)
  print(logo, [-1.063, 0.468, 0], 0.359, 0.135)
  for (const s of [-1, 1]) {
    const axle = (z: number, r: number, len: number, m: T.Material) => {
      post(m, [-1.432, 0.308, s * z], r, len, 32).rotation.x = PI / 2
    }
    axle(0.227, 0.119, 0.318, gun)
    axle(0.084, 0.141, 0.025, alloy)
    axle(0.108, 0.133, 0.021, blue)
    for (let i = 0; i < 13; i++) axle(0.132 + i * 0.015, 0.132, 0.008, alloy)
    axle(0.335, 0.136, 0.021, blue)
    axle(0.359, 0.139, 0.025, gun)
    axle(0.378, 0.128, 0.013, alloy)
    axle(0.398, 0.087, 0.06, f.dark)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      post(
        alloy,
        [-1.432 + 0.126 * Math.cos(a), 0.308 + 0.126 * Math.sin(a), s * 0.368],
        0.008,
        0.033,
        6,
      ).rotation.x = PI / 2
    }
    for (let j = 0; j < 4; j++)
      block(gun, [-1.063 + s * (0.097 + j * 0.015), 0.465, 0], [0.007, 0.012, 0.346])
    for (const x of [-1.227, -1.063, -0.899]) fastener(x, 0.446, s * 0.238)
    for (const x of [-1.207, -0.919]) fastener(x, 0.4635, s * 0.203)

    // Three AC phases per side, with crimp collars and strain relief.
    for (let j = 0; j < 3; j++) {
      const z = s * (0.11 + j * 0.043),
        end = s * (0.156 + j * 0.057)
      post(f.dark, [-1.357, 0.423, end], 0.019, 0.047, 6)
      post(alloy, [-1.357, 0.445, end], 0.015, 0.009)
      post(f.dark, [-1.241, 0.439, z], 0.0185, 0.033, 6)
      post(gun, [-1.241, 0.457, z], 0.015, 0.01)
      trace(
        g,
        'Phase lead',
        hv,
        0.0104,
        [
          V(-1.241, 0.455, z),
          V(-1.251, 0.474, z),
          V(-1.295, 0.479, (end + z) * 0.5),
          V(-1.346, 0.471, end),
          V(-1.357, 0.447, end),
        ],
        8,
        false,
        14,
      )
    }
    // Inboard coolant spine, trunk lines and high-voltage junction.
    block(f.dark, [-1.056, 0.287, s * 0.331], [0.381, 0.193, 0.132], 0.014)
    block(blue, [-1.067, 0.384, s * 0.331], [0.324, 0.029, 0.113], 0.013)
    for (let i = 0; i < 11; i++)
      block(gun, [-1.187 + i * 0.024, 0.403, s * 0.331], [0.012, 0.016, 0.102])
    for (const x of [-1.212, -0.922]) fastener(x, 0.399, s * 0.331)
    trace(
      g,
      'Coolant hose',
      f.dark,
      0.016,
      [
        V(-1.679, 0.36, s * 0.332),
        V(-1.638, 0.422, s * 0.376),
        V(-1.523, 0.446, s * 0.382),
        V(-1.354, 0.447, s * 0.382),
        V(-1.241, 0.395, s * 0.38),
        V(-1.212, 0.344, s * 0.351),
      ],
      10,
    )
    for (const x of [-1.556, -1.327]) {
      post(blue, [x, 0.445, s * 0.382], 0.021, 0.033).rotation.z = PI / 2
      post(alloy, [x, 0.445, s * 0.382], 0.022, 0.01).rotation.z = PI / 2
    }
    block(gun, [-0.812, 0.29, s * 0.106], [0.094, 0.202, 0.208], 0.016)
    block(f.dark, [-0.812, 0.387, s * 0.101], [0.077, 0.021, 0.178], 0.009)
    for (const z of [0.056, 0.134]) {
      post(alloy, [-0.812, 0.407, s * z], 0.023, 0.024, 6)
      post(f.dark, [-0.812, 0.419, s * z], 0.019, 0.021)
      trace(
        g,
        'DC supply',
        hv,
        0.013,
        [
          V(-0.812, 0.422, s * z),
          V(-0.812, 0.457, s * (z + 0.026)),
          V(-0.819, 0.458, s * (z + 0.136)),
          V(-0.823, 0.416, s * (z + 0.194)),
          V(-0.828, 0.337, s * (z + 0.204)),
        ],
        9,
      )
      post(blue, [-0.828, 0.338, s * (z + 0.204)], 0.021, 0.046, 6)
      post(gun, [-0.828, 0.266, s * (z + 0.204)], 0.033, 0.13)
    }
  }
}
