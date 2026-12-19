import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, trace, tex, V, PI, type Finish, type XYZ } from './geometry'

type Surface = T.Material
type Axis = 'X' | 'Y' | 'Z'

/** Transverse 4A-GZE. Viewed from the open engine bay, X runs left to right
 *  and Z runs from the firewall to the latch. All dimensions are metres. */
export function createEngine(parent: T.Group, { paint, dark, seal, chrome }: Finish) {
  const body = new T.Group()
  body.name = 'AW11 • 4A-GZE'
  body.position.x = 0.576
  body.rotation.y = PI / 2
  parent.add(body)
  const finish = (name: string, color: number, metalness: number, roughness: number) => {
    const m = mat(color, metalness, roughness)
    m.name = name
    return m
  }
  const cast = finish('4A-GZE • cast aluminium', 0xaba9a4, 0.504, 0.419)
  const alloy = finish('Satin cam covers', 0xd0cdc4, 0.59, 0.366)
  const iron = finish('E51 transaxle', 0x59595b, 0.61, 0.456)
  const graphite = finish('Cam belt guard', 0x25232a, 0.21, 0.367)
  const red = finish('Ignition leads', 0xdf1f17, 0.1, 0.384)
  const oxide = finish('Baked red enamel', 0xb81313, 0.36, 0.325)
  const rubber = finish('Braided rubber hose', 0x181a1d, 0.09, 0.55)
  const pipe = finish('Charge pipe', 0x22242a, 0.55, 0.289)
  const brass = finish('Zinc plated fasteners', 0xc49a58, 0.663, 0.348)
  const clamp = finish('Stainless hose clamps', 0xd2d1c9, 0.72, 0.273)
  const white = finish('Coolant reservoir', 0xe4d6af, 0.07, 0.49)
  const cable = finish('Braided line', 0x495159, 0.22, 0.454)
  const coupler = finish('SC12 • cast housing', 0x8e8c84, 0.561, 0.469)
  const heat = finish('Manifold heat shield', 0x807b72, 0.65, 0.384)
  const spark = finish('Spark plug channel', 0x111013, 0.3, 0.59)
  const boots = finish('Plug boots', 0xc0231e, 0.06, 0.561)
  const gold = finish('Dipstick', 0xf8aa0a, 0.17, 0.345)
  const cooler = finish('Intercooler • aluminium', 0xa7a7a7, 0.63, 0.399)
  const transmission = finish('Gear selector', 0x64676e, 0.425, 0.473)
  const battery = finish('Battery case', 0x202b41, 0.149, 0.336)
  function block(m: Surface, p: XYZ, d: XYZ, r = 0, detail = 1) {
    return add(
      body,
      m.name,
      r ? new RoundedBoxGeometry(...d, detail, r) : new T.BoxGeometry(...d),
      m,
      ...p,
    )
  }
  function pin(m: Surface, p: XYZ, r: number, h: number, axis: Axis = 'Y', n = 14, end = r) {
    const mesh = add(body, m.name, new T.CylinderGeometry(end, r, h, n), m, ...p)
    if (axis === 'X') mesh.rotation.z = -PI / 2
    if (axis === 'Z') mesh.rotation.x = PI / 2
    return mesh
  }
  function round(m: Surface, p: XYZ, r: number, wire: number, axis: Axis = 'Y', n = 24) {
    const o = add(body, m.name, new T.TorusGeometry(r, wire, 6, n), m, ...p)
    if (axis === 'X') o.rotation.y = PI / 2
    if (axis === 'Y') o.rotation.x = PI / 2
    return o
  }
  function rod(m: Surface, r: number, a: XYZ, b: XYZ, n = 8) {
    const u = V(...a),
      v = V(...b),
      center = u.clone().lerp(v, 0.5)
    const tube = pin(m, center.toArray(), r, u.distanceTo(v), 'Y', n)
    tube.quaternion.setFromUnitVectors(V(0, 1, 0), v.sub(u).normalize())
    return tube
  }
  function line(m: Surface, r: number, ...points: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      points.map((p) => V(...p)),
      r >= 0.02 ? 16 : r > 0.007 ? 9 : 6,
      false,
      points.length * 3,
    )
  }
  function bolt(x: number, y: number, z: number, r = 0.0055, m: Surface = chrome) {
    pin(iron, [x, y + 0.001, z], r * 1.43, 0.002, 'Y', 10)
    pin(m, [x, y + 0.0045, z], r, 0.0056, 'Y', 6)
  }
  function decal(
    name: string,
    p: XYZ,
    w: number,
    h: number,
    draw: (c: CanvasRenderingContext2D) => void,
    px = 512,
    py = 128,
  ) {
    const m = finish(name, 0xffffff, 0.09, 0.49)
    m.map = tex(px, py, draw)
    m.alphaTest = 0.46
    return add(body, name, new T.PlaneGeometry(w, h).rotateX(-PI / 2), m, ...p)
  }
  function label(
    c: CanvasRenderingContext2D,
    caption: string,
    x: number,
    y: number,
    w: number,
    h: number,
    col = '#14171a',
    italic = false,
  ) {
    c.save()
    c.fillStyle = col
    c.font = (italic ? 'italic ' : '') + 'bold 80px Arial,sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.translate(x, y + 3)
    c.scale(w / c.measureText(caption).width, h / 65)
    c.fillText(caption, 0, 0)
    c.restore()
  }

  function bay() {
    block(seal, [0, 0.144, 0.366], [1.195, 0.014, 0.727])
    block(dark, [0, 0.445, 0.007], [1.188, 0.58, 0.014])
    block(dark, [0, 0.461, 0.723], [1.196, 0.612, 0.014])
    for (const z of [0.025, 0.705]) {
      block(graphite, [0, 0.693, z], [1.166, 0.046, 0.028], 0.007)
    }
    block(iron, [0, 0.264, 0.568], [1.157, 0.125, 0.096], 0.019)
    block(iron, [0, 0.23, 0.142], [1.182, 0.084, 0.097], 0.019)
    block(heat, [0.093, 0.464, 0.021], [0.481, 0.379, 0.014], 0.005)
    for (let i = 0; i < 9; i++)
      block(iron, [-0.091 + 0.046 * i, 0.49, 0.03], [0.013, 0.281, 0.015], 0.005)
    for (const s of [-1, 1]) {
      block(dark, [s * 0.593, 0.448, 0.365], [0.017, 0.59, 0.705])
      block(seal, [s * 0.515, 0.417, 0.48], [0.135, 0.516, 0.328], 0.056)
      block(iron, [s * 0.508, 0.37, 0.633], [0.152, 0.261, 0.11], 0.021)
      pin(graphite, [s * 0.534, 0.555, 0.504], 0.064, 0.265, 'Y', 24, 0.062)
      pin(paint, [s * 0.534, 0.681, 0.504], 0.079, 0.047, 'Y', 24, 0.078)
      pin(paint, [s * 0.534, 0.719, 0.504], 0.089, 0.035, 'Y', 24, 0.081)
      pin(graphite, [s * 0.534, 0.738, 0.504], 0.056, 0.009, 'Y', 24)
      pin(oxide, [s * 0.534, 0.744, 0.504], 0.051, 0.01, 'Y', 28, 0.045)
      pin(dark, [s * 0.534, 0.752, 0.504], 0.023, 0.015, 'Y', 20)
      round(oxide, [s * 0.534, 0.761, 0.504], 0.022, 0.005)
      pin(brass, [s * 0.534, 0.764, 0.504], 0.012, 0.01, 'Y', 6)
      pin(chrome, [s * 0.534, 0.771, 0.504], 0.006, 0.008)
      for (let i = 0; i < 3; i++) {
        const angle = (i * 2 * PI) / 3 + PI
        bolt(s * (0.534 + 0.066 * Math.cos(angle)), 0.737, 0.504 + 0.066 * Math.sin(angle), 0.008, brass)
      }
      pin(iron, [s * 0.392, 0.318, 0.469], 0.021, 0.381, 'X', 14)
      for (let i = 0; i < 7; i++)
        pin(rubber, [s * (0.451 + 0.009 * i), 0.318, 0.469], 0.032 + i * 0.002, 0.007, 'X', 16)
      block(paint, [s * 0.532, 0.584, 0.685], [0.112, 0.229, 0.052], 0.012)
      block(dark, [s * 0.545, 0.704, 0.029], [0.086, 0.063, 0.028], 0.006)
      line(
        cable,
        0.009,
        [s * 0.506, 0.613, 0.054],
        [s * 0.57, 0.673, 0.055],
        [s * 0.576, 0.69, 0.28],
        [s * 0.573, 0.705, 0.399],
      )
    }
    block(paint, [-0.048, 0.739, 0.706], [0.145, 0.102, 0.047], 0.009)
    block(seal, [-0.048, 0.774, 0.684], [0.105, 0.044, 0.018], 0.006)
    block(iron, [-0.048, 0.793, 0.686], [0.058, 0.019, 0.023], 0.004)
    block(seal, [-0.048, 0.804, 0.686], [0.019, 0.012, 0.026], 0.003)
    for (const x of [-0.09, -0.006]) bolt(x, 0.79, 0.7)
  }

  function transaxle() {
    block(iron, [0.133, 0.363, 0.256], [0.397, 0.329, 0.249], 0.021)
    block(dark, [0.13, 0.196, 0.249], [0.337, 0.095, 0.231], 0.019)
    for (const x of [-0.001, 0.085, 0.171, 0.257]) {
      pin(iron, [x, 0.403, 0.25], 0.057, 0.22, 'Y', 14)
      block(heat, [x, 0.394, 0.125], [0.034, 0.272, 0.049], 0.012)
      line(
        heat,
        0.021,
        [x, 0.544, 0.161],
        [x, 0.531, 0.085],
        [x * 0.84, 0.428, 0.071],
        [x * 0.63, 0.323, 0.089],
        [0.046, 0.264, 0.124],
      )
    }
    block(cast, [0.136, 0.54, 0.258], [0.398, 0.114, 0.246], 0.012)
    block(iron, [0.136, 0.592, 0.252], [0.404, 0.014, 0.242], 0.004)
    pin(iron, [-0.156, 0.328, 0.282], 0.136, 0.204, 'X', 22, 0.177)
    pin(iron, [-0.336, 0.333, 0.282], 0.103, 0.171, 'X', 18, 0.131)
    for (let i = 0; i < 9; i++)
      pin(coupler, [-0.406 + 0.041 * i, 0.331, 0.283], 0.112 + 0.0081 * i, 0.007, 'X', 18)
    pin(iron, [-0.128, 0.321, 0.448], 0.083, 0.307, 'X', 16)
    block(transmission, [-0.231, 0.494, 0.343], [0.083, 0.072, 0.061], 0.009)
    for (const x of [-0.256, -0.205]) {
      pin(alloy, [x, 0.536, 0.343], 0.007, 0.048)
      line(
        cable,
        0.006,
        [x, 0.555, 0.343],
        [x, 0.507, 0.467],
        [x + 0.099, 0.41, 0.589],
        [x + 0.188, 0.399, 0.672],
        [x + 0.23, 0.334, 0.686],
      )
    }
    pin(iron, [0.367, 0.32, 0.252], 0.069, 0.062, 'X', 24)
    pin(iron, [0.367, 0.378, 0.518], 0.047, 0.062, 'X', 24)
    for (const x of [0.366, 0.389]) {
      line(
        rubber,
        0.009,
        [x, 0.282, 0.201],
        [x, 0.36, 0.191],
        [x, 0.652, 0.198],
        [x, 0.653, 0.321],
        [x, 0.389, 0.556],
        [x, 0.346, 0.517],
        [x, 0.252, 0.249],
      )
    }
    block(graphite, [0.352, 0.504, 0.251], [0.047, 0.282, 0.215], 0.019)
    for (const z of [0.191, 0.311]) {
      pin(graphite, [0.354, 0.617, z], 0.062, 0.06, 'X', 27)
      pin(iron, [0.327, 0.617, z], 0.054, 0.012, 'X', 24)
      pin(dark, [0.385, 0.617, z], 0.043, 0.006, 'X', 24)
    }
    block(rubber, [0.354, 0.663, 0.251], [0.065, 0.04, 0.144], 0.012)
    for (const x of [0.337, 0.37]) block(iron, [x, 0.679, 0.25], [0.006, 0.01, 0.132], 0.002)
  }

  function intakeHead() {
    block(cast, [0.135, 0.613, 0.253], [0.395, 0.044, 0.229], 0.008)
    block(spark, [0.136, 0.644, 0.252], [0.395, 0.053, 0.083], 0.011)
    for (const z of [0.187, 0.317]) {
      block(spark, [0.136, 0.637, z], [0.398, 0.024, 0.102], 0.007)
      block(alloy, [0.136, 0.674, z], [0.389, 0.066, 0.088], 0.012, 2)
      block(cast, [0.136, 0.666, z], [0.394, 0.024, 0.095], 0.007)
      for (const x of [-0.034, 0.073, 0.182, 0.301]) {
        pin(alloy, [x, 0.661, z], 0.044, 0.024, 'X', 18)
        pin(cast, [x, 0.706, z + 0.026], 0.009, 0.003, 'Y', 16)
        pin(iron, [x, 0.708, z + 0.026], 0.006, 0.003, 'Y', 6)
      }
      for (const x of [-0.051, 0.038, 0.224, 0.313]) {
        const edgeZ = z + (z > 0.252 ? 0.041 : -0.041)
        pin(alloy, [x, 0.669, edgeZ], 0.015, 0.043, 'Y', 18)
        bolt(x, 0.691, edgeZ, 0.0085)
      }
    }
    decal('Twin cam • super charger', [0.155, 0.7085, 0.185], 0.151, 0.046, (c) => {
      label(c, 'TWIN CAM 16', 245, 27, 369, 42)
      label(c, 'SUPER CHARGER', 256, 91, 492, 49, '#c92c20')
    })
    decal('TOYOTA cam script', [0.165, 0.7086, 0.313], 0.142, 0.031, (c) => {
      label(c, 'TOYOTA', 256, 60, 481, 96)
    })
    pin(graphite, [0.303, 0.711, 0.313], 0.034, 0.019, 'Y', 14)
    pin(rubber, [0.303, 0.721, 0.313], 0.03, 0.011, 'Y', 10)
    for (let j = 0; j < 10; j++) {
      const a = 0.2 * PI * j
      pin(
        rubber,
        [0.303 + 0.032 * Math.cos(a), 0.717, 0.313 + 0.032 * Math.sin(a)],
        0.006,
        0.019,
        'Y',
        8,
      )
    }
    decal('4A-GZE oil cap', [0.303, 0.728, 0.313], 0.046, 0.026, (c) => {
      c.strokeStyle = '#ededdd'
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(228, 24)
      c.lineTo(273, 24)
      c.lineTo(273, 34)
      c.lineTo(341, 23)
      c.lineTo(302, 48)
      c.lineTo(280, 60)
      c.lineTo(196, 60)
      c.lineTo(195, 36)
      c.lineTo(228, 36)
      c.closePath()
      c.stroke()
      label(c, 'ENGINE OIL', 256, 90, 353, 32, '#faf7e8')
    })
    const tag = decal('4A-GZE service label', [0.241, 0.679, 0.363], 0.066, 0.029, (c) => {
      c.fillStyle = '#f1edcc'
      c.fillRect(0, 0, 512, 128)
      c.fillStyle = '#0c232f'
      c.fillRect(14, 12, 484, 40)
      label(c, '4A-GZE', 256, 29, 300, 31, '#dcebf3')
      for (let i = 0; i < 5; i++) c.fillRect(18, 58 + i * 13, 461 - 19 * (i % 3), 6)
    })
    tag.rotateX(PI / 2)
    pin(iron, [0.228, 0.622, 0.093], 0.042, 0.097, 'X', 21)
    pin(spark, [0.283, 0.651, 0.094], 0.05, 0.071, 'Y', 18)
    for (let i = 0; i < 4; i++) {
      const x = 0.002 + i * 0.08
      pin(spark, [x, 0.674, 0.252], 0.026, 0.025, 'Y', 18)
      pin(boots, [x, 0.69, 0.252], 0.019, 0.019, 'Y', 18)
      pin(red, [x, 0.701, 0.252], 0.009, 0.024, 'Y', 14)
      const capX = 0.257 + i * 0.018
      const capZ = 0.089 + 0.011 * (i % 2)
      pin(boots, [capX, 0.694, capZ], 0.008, 0.038, 'Y', 12)
      line(
        red,
        0.0045,
        [x, 0.704, 0.252],
        [x + 0.024, 0.716, 0.256],
        [0.188 + i * 0.021, 0.725 + 0.007 * i, 0.253],
        [0.233 + i * 0.019, 0.751 + 0.003 * i, 0.228],
        [capX - 0.016, 0.775 + 0.002 * i, 0.157],
        [capX, 0.731, capZ],
        [capX, 0.704, capZ],
      )
    }
    line(
      red,
      0.0042,
      [0.294, 0.699, 0.089],
      [0.318, 0.735, 0.102],
      [0.411, 0.715, 0.155],
      [0.449, 0.677, 0.197],
      [0.451, 0.63, 0.172],
      [0.47, 0.605, 0.158],
    )
    block(graphite, [0.267, 0.769, 0.158], [0.074, 0.012, 0.008], 0.002).rotation.y = 0.077
    line(
      iron,
      0.009,
      [-0.028, 0.552, 0.422],
      [0.042, 0.553, 0.413],
      [0.201, 0.553, 0.413],
      [0.266, 0.565, 0.395],
      [0.287, 0.578, 0.375],
    )
    for (let i = 0; i < 5; i++) {
      const x = 0.003 + i * 0.068
      pin(iron, [x, 0.602, 0.387], 0.017, 0.047, 'Z', 14)
      bolt(x, 0.619, 0.387)
      pin(brass, [x, 0.602, 0.413], 0.012, 0.01, 'Z', 6)
      line(rubber, 0.006, [x, 0.601, 0.416], [x - 0.012, 0.577, 0.422], [x - 0.026, 0.553, 0.422])
      pin(iron, [x, 0.602, 0.419], 0.008, 0.005, 'Z', 12)
      if (i > 0) block(cast, [x - 0.035, 0.558, 0.385], [0.025, 0.086, 0.027], 0.006)
    }
    for (const x of [-0.037, 0.277]) {
      rod(iron, 0.006, [x, 0.626, 0.356], [x, 0.563, 0.421])
      rod(brass, 0.008, [x, 0.59, 0.383], [x, 0.579, 0.402])
    }
  }

  function intercooler() {
    const center = -0.294
    const grid = finish('Intercooler • diamond screen', 0xaaaaae, 0.24, 0.513)
    grid.map = tex(512, 512, (c) => {
      c.fillStyle = '#15161a'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 512; i += 8) {
        c.fillStyle = '#232428'
        c.fillRect(i, 0, 3, 512)
        c.fillStyle = '#303034'
        c.fillRect(i + 2, 0, 1, 512)
      }
      for (let i = -512; i < 1024; i += 28)
        for (const side of [-1, 1]) {
          c.beginPath()
          c.moveTo(i, 0)
          c.lineTo(i + 512 * side, 512)
          c.strokeStyle = '#101113'
          c.lineWidth = 6
          c.stroke()
          c.strokeStyle = side === 1 ? '#989792' : '#777674'
          c.lineWidth = 3
          c.stroke()
        }
    })
    grid.map.wrapS = grid.map.wrapT = T.RepeatWrapping
    grid.map.repeat.set(2.42, 2.41)
    block(iron, [center, 0.699, 0.381], [0.381, 0.072, 0.363], 0.008)
    block(heat, [center, 0.734, 0.385], [0.362, 0.014, 0.332], 0.004)
    for (let i = 0; i < 22; i++) {
      const x = -0.467 + 0.0164 * i
      block(cooler, [x, 0.687, 0.387], [0.007, 0.074, 0.328], 0.002)
    }
    block(grid, [center, 0.749, 0.378], [0.344, 0.007, 0.317])
    for (const x of [-0.476, -0.112]) {
      block(cooler, [x, 0.715, 0.369], [0.022, 0.082, 0.413], 0.008)
      block(alloy, [x, 0.743, 0.388], [0.014, 0.024, 0.353], 0.004)
      for (const z of [0.235, 0.536]) bolt(x, 0.757, z, 0.004)
    }
    for (const z of [0.183, 0.571]) {
      pin(cooler, [center, 0.702, z], 0.053, 0.373, 'X', 24)
      for (let i = 0; i < 23; i++) {
        const x = -0.475 + 0.0164 * i
        pin(cooler, [x, 0.702, z], 0.055, 0.006, 'X', 20)
      }
      block(cooler, [center, 0.748, z], [0.389, 0.022, 0.025], 0.003)
    }
    block(cast, [center, 0.748, 0.192], [0.385, 0.027, 0.059], 0.006)
    block(iron, [center, 0.761, 0.19], [0.322, 0.005, 0.038], 0.002)
    block(alloy, [center, 0.764, 0.19], [0.319, 0.003, 0.035], 0.001)
    decal('INTERCOOLER', [center, 0.766, 0.19], 0.245, 0.021, (c) => {
      label(c, 'INTERCOOLER', 256, 61, 501, 89, '#303035', true)
    })
    for (const sx of [-0.461, -0.127]) {
      block(graphite, [sx, 0.692, 0.635], [0.041, 0.013, 0.079], 0.004)
      pin(iron, [sx, 0.688, 0.65], 0.018, 0.122)
      bolt(sx, 0.75, 0.65, 0.009)
      rod(iron, 0.011, [sx, 0.674, 0.632], [sx, 0.384, 0.64])
    }
    // Intercooler outlet and throttle coupler.
    pin(iron, [-0.107, 0.703, 0.183], 0.038, 0.068, 'X', 22)
    pin(rubber, [-0.061, 0.703, 0.183], 0.038, 0.078, 'X', 24)
    line(
      pipe,
      0.031,
      [-0.053, 0.703, 0.183],
      [-0.016, 0.715, 0.183],
      [0.0, 0.747, 0.189],
      [0.021, 0.757, 0.21],
      [0.033, 0.762, 0.261],
      [0.045, 0.757, 0.331],
      [0.059, 0.739, 0.369],
      [0.059, 0.693, 0.396],
      [0.059, 0.647, 0.407],
    )
    for (const x of [-0.088, -0.034]) {
      pin(clamp, [x, 0.703, 0.183], 0.039, 0.013, 'X', 24)
      block(iron, [x, 0.741, 0.18], [0.011, 0.011, 0.018], 0.002)
      pin(brass, [x, 0.745, 0.181], 0.004, 0.024, 'Z')
    }
    pin(rubber, [0.059, 0.655, 0.404], 0.037, 0.063, 'Y', 22)
    for (const y of [0.632, 0.679]) {
      pin(clamp, [0.059, y, 0.404], 0.038, 0.012, 'Y', 24)
      block(iron, [0.095, y, 0.403], [0.012, 0.014, 0.02], 0.003)
      pin(brass, [0.1, y, 0.403], 0.005, 0.022, 'Z')
    }
    pin(cast, [0.06, 0.585, 0.404], 0.035, 0.095, 'Y', 18)
    block(graphite, [0.06, 0.686, 0.405], [0.033, 0.019, 0.074], 0.004)
    pin(clamp, [0.059, 0.707, 0.39], 0.036, 0.009, 'Y', 22).rotation.x = -0.224
    line(
      iron,
      0.005,
      [0.012, 0.609, 0.429],
      [0.006, 0.646, 0.442],
      [0.038, 0.642, 0.455],
      [0.028, 0.607, 0.452],
    )
    pin(brass, [0.001, 0.638, 0.442], 0.009, 0.015, 'X', 6)
    line(
      cable,
      0.007,
      [-0.043, 0.722, 0.205],
      [-0.072, 0.75, 0.14],
      [-0.083, 0.694, 0.075],
      [-0.101, 0.608, 0.086],
      [-0.035, 0.606, 0.149],
    )
    line(
      rubber,
      0.009,
      [-0.027, 0.704, 0.185],
      [-0.049, 0.697, 0.218],
      [-0.074, 0.633, 0.264],
      [-0.105, 0.604, 0.263],
      [-0.125, 0.604, 0.325],
    )

    // SC12 above the belt-driven pulley, mounted aft of the block.
    block(coupler, [0.107, 0.451, 0.493], [0.231, 0.155, 0.17], 0.031, 2)
    for (const z of [0.455, 0.52]) {
      pin(coupler, [0.127, 0.45, z], 0.063, 0.249, 'X', 18)
      pin(iron, [0.258, 0.45, z], 0.055, 0.027, 'X', 18)
      for (const x of [0.041, 0.062, 0.083, 0.104, 0.125, 0.146, 0.167, 0.188, 0.209])
        pin(cast, [x, 0.45, z], 0.065, 0.006, 'X', 16)
    }
    pin(iron, [0.271, 0.438, 0.487], 0.052, 0.127, 'X', 16)
    pin(iron, [0.345, 0.438, 0.487], 0.061, 0.045, 'X', 22)
    for (let i = 0; i < 5; i++) pin(spark, [0.33 + i * 0.006, 0.438, 0.487], 0.062, 0.004, 'X', 22)
    pin(alloy, [0.37, 0.438, 0.487], 0.028, 0.018, 'X')
    line(
      rubber,
      0.032,
      [-0.132, 0.699, 0.571],
      [-0.078, 0.685, 0.568],
      [-0.046, 0.666, 0.546],
      [-0.048, 0.643, 0.508],
      [-0.077, 0.612, 0.494],
      [-0.073, 0.596, 0.493],
    )
    pin(iron, [-0.095, 0.696, 0.57], 0.036, 0.027, 'X', 20)
    pin(graphite, [-0.047, 0.61, 0.494], 0.042, 0.121, 'X', 20)
    for (let i = 0; i < 8; i++) pin(rubber, [-0.089 + i * 0.008, 0.61, 0.494], 0.044, 0.005, 'X', 20)
    line(
      cast,
      0.033,
      [-0.016, 0.61, 0.494],
      [0.045, 0.61, 0.494],
      [0.095, 0.61, 0.494],
      [0.128, 0.594, 0.494],
      [0.139, 0.569, 0.494],
      [0.138, 0.535, 0.494],
      [0.124, 0.496, 0.494],
    )
    for (const x of [0.004, 0.026]) {
      pin(clamp, [x, 0.61, 0.494], 0.039, 0.008, 'X', 20)
      pin(brass, [x, 0.65, 0.492], 0.006, 0.018, 'Z')
    }
    line(
      cast,
      0.012,
      [0.092, 0.612, 0.492],
      [0.102, 0.647, 0.49],
      [0.101, 0.662, 0.472],
      [0.107, 0.663, 0.447],
      [0.109, 0.655, 0.417],
    )
    line(
      rubber,
      0.011,
      [0.106, 0.658, 0.456],
      [0.189, 0.664, 0.447],
      [0.228, 0.652, 0.401],
      [0.246, 0.675, 0.382],
      [0.248, 0.676, 0.352],
    )
    line(
      rubber,
      0.009,
      [0.119, 0.601, 0.506],
      [0.193, 0.599, 0.521],
      [0.233, 0.576, 0.542],
      [0.266, 0.555, 0.528],
      [0.282, 0.521, 0.497],
    )
    for (const x of [0.002, 0.166, 0.183]) {
      block(cast, [x, 0.545, 0.516], [0.023, 0.048, 0.069], 0.006)
      bolt(x, 0.57, 0.529, 0.007, brass)
    }
    block(rubber, [0.165, 0.568, 0.549], [0.036, 0.016, 0.018], 0.003)
    line(
      cable,
      0.006,
      [0.172, 0.569, 0.544],
      [0.146, 0.598, 0.566],
      [0.138, 0.584, 0.618],
      [0.173, 0.542, 0.625],
      [0.267, 0.517, 0.581],
    )
    line(
      rubber,
      0.007,
      [0.279, 0.421, 0.486],
      [0.23, 0.484, 0.561],
      [0.229, 0.514, 0.606],
      [0.268, 0.536, 0.593],
      [0.307, 0.48, 0.549],
    )
    line(
      iron,
      0.014,
      [0.122, 0.578, 0.511],
      [0.158, 0.561, 0.569],
      [0.187, 0.492, 0.589],
      [0.233, 0.484, 0.591],
    )
    pin(brass, [0.186, 0.511, 0.582], 0.014, 0.014, 'Y', 6)
    pin(iron, [0.134, 0.548, 0.616], 0.036, 0.018, 'Z', 20)
    pin(cast, [0.134, 0.548, 0.628], 0.024, 0.013, 'Z', 18)
    pin(brass, [0.134, 0.548, 0.64], 0.011, 0.012, 'Z', 6)
    block(graphite, [0.157, 0.548, 0.596], [0.087, 0.028, 0.039], 0.009)
    block(rubber, [0.129, 0.534, 0.558], [0.023, 0.02, 0.11], 0.006)
    block(alloy, [0.168, 0.529, 0.616], [0.062, 0.007, 0.012], 0.002).rotation.z = -0.5
    for (let i = 0; i < 8; i++) round(iron, [0.187 + 0.004 * i, 0.534, 0.622], 0.011, 0.002, 'X', 10)
    line(
      cable,
      0.004,
      [0.117, 0.517, 0.618],
      [0.167, 0.524, 0.623],
      [0.19, 0.534, 0.624],
      [0.244, 0.536, 0.635],
      [0.284, 0.541, 0.65],
      [0.314, 0.497, 0.654],
      [0.35, 0.399, 0.523],
    )
    for (const x of [0.311, 0.397]) {
      rod(iron, 0.009, [x, 0.257, 0.367], [x, 0.423, 0.598])
      pin(coupler, [x, 0.455, 0.581], 0.041, 0.055, 'X', 18)
    }
  }

  function electrics() {
    block(battery, [-0.314, 0.55, 0.102], [0.232, 0.164, 0.157], 0.012)
    block(spark, [-0.314, 0.633, 0.102], [0.244, 0.022, 0.171], 0.005)
    for (let n = 0; n < 6; n++) {
      const x = -0.409 + 0.037 * n
      pin(battery, [x, 0.649, 0.108], 0.015, 0.012, 'Y', 10)
      block(iron, [x, 0.655, 0.108], [0.018, 0.003, 0.003])
    }
    block(iron, [-0.318, 0.658, 0.108], [0.015, 0.009, 0.171], 0.002)
    for (const z of [0.033, 0.181]) bolt(-0.318, 0.663, z, 0.005, brass)
    for (const x of [-0.404, -0.225]) {
      pin(iron, [x, 0.653, 0.061], 0.015, 0.021, 'Y', 16)
      pin(clamp, [x, 0.661, 0.061], 0.01, 0.021, 'Y', 12)
      bolt(x, 0.672, 0.061, 0.007, brass)
    }
    block(red, [-0.22, 0.668, 0.064], [0.05, 0.037, 0.048], 0.004)
    line(
      boots,
      0.007,
      [-0.215, 0.672, 0.064],
      [-0.188, 0.678, 0.04],
      [-0.178, 0.62, 0.046],
      [-0.204, 0.46, 0.064],
      [-0.153, 0.387, 0.182],
    )
    line(
      spark,
      0.007,
      [-0.404, 0.668, 0.061],
      [-0.47, 0.677, 0.047],
      [-0.551, 0.663, 0.047],
      [-0.566, 0.64, 0.223],
    )
    block(graphite, [-0.516, 0.655, 0.16], [0.108, 0.073, 0.235], 0.009)
    decal(
      'Fuse box plan',
      [-0.516, 0.6925, 0.16],
      0.091,
      0.214,
      (c) => {
        c.fillStyle = '#152221'
        c.fillRect(0, 0, 240, 528)
        label(c, 'FUSE & RELAY', 120, 32, 192, 22, '#afbdaf')
        c.strokeStyle = '#afbdaf'
        c.lineWidth = 2
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 7; j++) {
            c.strokeRect(14 + 72 * i, 60 + 63 * j, 64, 53)
            label(
              c,
              String(5 * (1 + ((i + j + 1) % 5))) + 'A',
              47 + 72 * i,
              87 + 63 * j,
              48,
              19,
              '#afbdaf',
            )
          }
      },
      240,
      528,
    )
    decal('Battery caution', [-0.275, 0.648, 0.056], 0.054, 0.032, (c) => {
      c.fillStyle = '#f9cd12'
      c.fillRect(0, 0, 512, 128)
      label(c, 'CAUTION', 256, 25, 255, 41)
      for (let i = 0; i < 4; i++) c.fillRect(49, 58 + 14 * i, 412 - 67 * (i % 3), 6)
    })
    block(rubber, [0.469, 0.622, 0.168], [0.054, 0.036, 0.039], 0.005)
    pin(oxide, [0.45, 0.64, 0.179], 0.008, 0.013)
    block(iron, [0.472, 0.544, 0.128], [0.105, 0.135, 0.163], 0.014)
    pin(rubber, [0.47, 0.626, 0.12], 0.043, 0.049)
    pin(brass, [0.47, 0.652, 0.12], 0.042, 0.011)
    pin(iron, [0.47, 0.661, 0.12], 0.021, 0.015)
    block(iron, [0.544, 0.56, 0.24], [0.058, 0.147, 0.09], 0.01)
    for (let i = 0; i < 4; i++) {
      const x = 0.516 + 0.014 * i
      pin(brass, [x, 0.639, 0.249], 0.006, 0.026, 'Y', 6)
      line(
        cable,
        0.004,
        [x, 0.651, 0.249],
        [x - 0.006, 0.686, 0.25],
        [x - 0.028, 0.711, 0.205],
        [x - 0.045, 0.685, 0.162],
        [x - 0.046, 0.598, 0.069],
      )
    }
  }

  function coolant() {
    const reservoir = block(white, [0.434, 0.568, 0.642], [0.214, 0.124, 0.133], 0.026, 2)
    reservoir.rotation.y = 0.087
    block(white, [0.405, 0.649, 0.658], [0.018, 0.048, 0.117], 0.003)
    pin(white, [0.433, 0.641, 0.639], 0.041, 0.038)
    pin(rubber, [0.433, 0.662, 0.639], 0.038, 0.019, 'Y', 12)
    decal('Coolant cap', [0.433, 0.673, 0.639], 0.055, 0.02, (c) =>
      label(c, 'COOLANT', 256, 59, 494, 76, '#d5d0cc'),
    )
    pin(iron, [0.446, 0.706, 0.385], 0.039, 0.054, 'Y', 12)
    pin(clamp, [0.446, 0.734, 0.385], 0.039, 0.008, 'Y', 18)
    block(clamp, [0.446, 0.733, 0.385], [0.091, 0.011, 0.023], 0.004)
    pin(brass, [0.446, 0.741, 0.385], 0.028, 0.008, 'Y', 18)
    decal(
      'Radiator pressure label',
      [0.446, 0.746, 0.385],
      0.056,
      0.056,
      (c) => {
        c.fillStyle = '#ffd51c'
        c.beginPath()
        c.arc(128, 128, 126, 0, 2 * PI)
        c.fill()
        c.fillStyle = '#0d1014'
        c.fillRect(17, 68, 222, 46)
        label(c, 'CAUTION', 128, 91, 184, 30, '#ffd51c')
        label(c, '0.9', 128, 144, 87, 41)
        label(c, 'TOYOTA', 128, 204, 131, 24)
      },
      256,
      256,
    )
    line(
      rubber,
      0.016,
      [0.446, 0.696, 0.385],
      [0.514, 0.678, 0.394],
      [0.561, 0.642, 0.354],
      [0.555, 0.521, 0.301],
      [0.536, 0.425, 0.24],
    )
    line(
      rubber,
      0.018,
      [0.446, 0.699, 0.385],
      [0.409, 0.687, 0.393],
      [0.356, 0.638, 0.404],
      [0.351, 0.608, 0.487],
      [0.389, 0.531, 0.542],
      [0.479, 0.428, 0.51],
    )
    line(
      rubber,
      0.008,
      [0.439, 0.704, 0.377],
      [0.412, 0.729, 0.413],
      [0.383, 0.727, 0.475],
      [0.393, 0.678, 0.583],
      [0.432, 0.671, 0.638],
      [0.481, 0.661, 0.692],
      [0.546, 0.645, 0.703],
    )
    line(
      graphite,
      0.013,
      [0.478, 0.677, 0.361],
      [0.485, 0.65, 0.289],
      [0.484, 0.656, 0.187],
      [0.45, 0.695, 0.103],
      [0.385, 0.674, 0.081],
      [0.317, 0.628, 0.094],
    )
    line(
      clamp,
      0.01,
      [0.401, 0.691, 0.127],
      [0.4, 0.699, 0.251],
      [0.415, 0.681, 0.283],
      [0.393, 0.651, 0.37],
      [0.343, 0.635, 0.456],
    )
    pin(clamp, [0.425, 0.696, 0.39], 0.021, 0.01, 'X', 14)
    pin(clamp, [0.387, 0.669, 0.394], 0.02, 0.01, 'X', 14).rotation.z += 0.566
    const hose: XYZ[] = [
      [0.51, 0.573, 0.197],
      [0.509, 0.653, 0.244],
      [0.486, 0.685, 0.298],
      [0.419, 0.706, 0.339],
      [0.345, 0.687, 0.411],
      [0.295, 0.615, 0.542],
      [0.278, 0.567, 0.648],
      [0.221, 0.555, 0.678],
      [0.11, 0.542, 0.666],
      [-0.049, 0.519, 0.668],
      [-0.166, 0.463, 0.651],
    ]
    line(rubber, 0.014, ...hose)
    for (const j of [2, 5, 7]) {
      const p = V(...hose[j]),
        a = V(...hose[j + 1])
          .sub(V(...hose[j - 1]))
          .normalize()
      rod(
        clamp,
        0.016,
        p.clone().addScaledVector(a, -0.006).toArray(),
        p.clone().addScaledVector(a, 0.006).toArray(),
      )
    }
    line(gold, 0.003, [0.383, 0.495, 0.512], [0.384, 0.57, 0.492], [0.384, 0.607, 0.492])
    round(gold, [0.384, 0.612, 0.492], 0.014, 0.003, 'Z').rotation.x = -0.59
    for (let i = 0; i < 3; i++) {
      const x = -0.15 + i * 0.029
      line(
        cable,
        0.007,
        [x, 0.641, 0.054],
        [x, 0.695, 0.069],
        [x - 0.016, 0.681, 0.144],
        [x - 0.023, 0.587, 0.268],
        [x - 0.068, 0.552, 0.341],
        [x - 0.085, 0.47, 0.36],
      )
      pin(brass, [x, 0.647, 0.059], 0.011, 0.02, 'Y', 6)
    }
    pin(brass, [-0.118, 0.667, 0.055], 0.033, 0.033, 'X', 16)
    pin(cast, [-0.121, 0.667, 0.055], 0.037, 0.008, 'X', 16)
    block(iron, [-0.109, 0.641, 0.044], [0.072, 0.021, 0.069], 0.004)
    line(
      rubber,
      0.009,
      [-0.088, 0.665, 0.055],
      [-0.061, 0.698, 0.056],
      [-0.043, 0.691, 0.086],
      [-0.027, 0.617, 0.151],
    )
    line(
      clamp,
      0.006,
      [0.194, 0.565, 0.378],
      [0.227, 0.601, 0.466],
      [0.249, 0.588, 0.517],
      [0.281, 0.513, 0.526],
      [0.381, 0.427, 0.571],
    )
    pin(iron, [0.213, 0.607, 0.452], 0.015, 0.038, 'X', 12)
    for (let i = 0; i < 3; i++) {
      const x = 0.172 + i * 0.022
      line(
        spark,
        0.005,
        [x, 0.6, 0.381],
        [x + 0.002, 0.621, 0.395],
        [x - 0.032, 0.632, 0.443],
        [x - 0.051, 0.611, 0.522],
        [x - 0.069, 0.582, 0.553],
        [x - 0.07, 0.526, 0.561],
      )
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.536 + i * 0.013
      line(
        rubber,
        0.004,
        [0.063, y, 0.403],
        [0.055, y, 0.45],
        [-0.017, y, 0.482],
        [-0.096, y, 0.487],
        [-0.221, y, 0.523],
        [-0.376, y, 0.521],
      )
    }
  }

  bay()
  transaxle()
  intakeHead()
  intercooler()
  electrics()
  coolant()
}
