import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, trace, tex, V, PI, patch, spline, mix, type Finish, type XYZ } from './geometry'

type Surface = T.Material
type Bank = -1 | 1

/** F140B, inboard push-rod suspension and transaxle. */
export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  function finish(name: string, color: number, metalness: number, roughness: number) {
    const material = mat(color, metalness, roughness)
    material.name = name
    return material
  }
  const cast = finish('F140B • cast aluminium', 0xbbbbb7, 0.52, 0.405)
  const alloy = finish('Machined alloy', 0xe6e4dc, 0.67, 0.305)
  const iron = finish('Transaxle', 0x565658, 0.64, 0.445)
  const graphite = finish('Engine rails', 0x202127, 0.35, 0.388)
  const red = finish('Red cam covers', 0xd50b10, 0.17, 0.53)
  const cord = finish('Anodised joints', 0xd32918, 0.04, 0.43)
  const rubber = finish('Intake bellows', 0x1d1e22, 0.058, 0.58)
  const brass = finish('Brass unions', 0xc89953, 0.716, 0.271)
  const jets = finish('Magnesium housing', 0x8d867c, 0.63, 0.428)
  const bare = finish('Braided hoses', 0xb3ab96, 0.721, 0.331)
  const filter = finish('Filter panel', 0x242629, 0.231, 0.412)
  const marked = finish('Yellow service marks', 0xf9b712, 0.31, 0.346)
  const banks: Bank[] = [-1, 1]
  const block = (m: Surface, p: XYZ, d: XYZ, r = 0, steps = 1) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...d, steps, r) : new T.BoxGeometry(...d), m, ...p)
  function pin(
    m: Surface,
    p: XYZ,
    r: number,
    h: number,
    axis: 'X' | 'Y' | 'Z' = 'Y',
    segments = 14,
    end = r,
  ) {
    const mesh = add(body, m.name, new T.CylinderGeometry(end, r, h, segments), m, ...p)
    if (axis === 'X') mesh.rotation.z = -PI / 2
    if (axis === 'Z') mesh.rotation.x = PI / 2
    return mesh
  }
  function rod(m: Surface, r: number, a: XYZ, b: XYZ, segments = 10) {
    const u = V(...a),
      v = V(...b),
      center = u.clone().lerp(v, 0.5)
    const part = pin(m, center.toArray(), r, u.distanceTo(v), 'Y', segments)
    part.quaternion.setFromUnitVectors(V(0, 1, 0), v.sub(u).normalize())
    return part
  }
  function line(m: Surface, r: number, ...points: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      points.map((p) => V(...p)),
      r > 0.021 ? 16 : r > 0.009 ? 10 : 6,
      false,
      points.length * 3,
    )
  }
  function bolt(x: number, y: number, z: number, r = 0.0058, m: Surface = chrome) {
    pin(iron, [x, y + 0.001, z], r * 1.36, 0.002, 'Y', 10)
    pin(m, [x, y + 0.0045, z], r, 0.0056, 'Y', 6)
  }
  function decal(name: string, draw: (c: CanvasRenderingContext2D) => void, w = 512, h = 128) {
    const m = finish(name, 0xffffff, 0.083, 0.45)
    m.map = tex(w, h, draw)
    m.alphaTest = 0.44
    return m
  }
  function print(m: Surface, p: XYZ, w: number, h: number, angle: number) {
    const panel = new T.PlaneGeometry(w, h).rotateX(-PI / 2).rotateY(angle)
    return add(body, m.name, panel, m, ...p)
  }

  const carbon = finish('Carbon fibre plenum', 0xffffff, 0.38, 0.219)
  const weave = tex(256, 256, (c) => {
    c.fillStyle = '#1d2024'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 32; j++) {
        const k = (i + j) % 4 < 2,
          xx = i * 8,
          yy = j * 8
        const grad = c.createLinearGradient(xx, yy, xx + (k ? 0 : 8), yy + (k ? 8 : 0))
        grad.addColorStop(0, k ? '#33343a' : '#232328')
        grad.addColorStop(0.5, k ? '#46474b' : '#313337')
        grad.addColorStop(1, k ? '#25282b' : '#1e2022')
        c.fillStyle = grad
        c.fillRect(xx, yy, k ? 8 : 7, k ? 7 : 8)
      }
  })
  weave.wrapS = weave.wrapT = T.RepeatWrapping
  weave.repeat.set(5, 12)
  carbon.map = weave
  const fabric = carbon.clone()
  fabric.name = 'Woven intake ducts'
  fabric.map = weave.clone()
  fabric.map.repeat.set(3, 2)
  const spring = finish('Rear coil springs', 0x101118, 0.48, 0.169)
  const damper = finish('Damper reservoirs', 0xf6c752, 0.602, 0.276)
  const exhaust = finish('Titanium exhaust', 0xae8165, 0.78, 0.254)
  const gold = finish('Thermal sleeves', 0xd4b185, 0.68, 0.32)
  const clampMat = finish('Steel bands', 0xcbc9c3, 0.76, 0.271)
  const idPlate = decal('Maranello • F140B', (c) => {
    c.fillStyle = '#18181b'
    c.fillRect(0, 0, 512, 128)
    c.strokeStyle = '#c8bfa9'
    c.lineWidth = 5
    c.strokeRect(5, 5, 502, 118)
    c.fillStyle = '#ddd9c9'
    c.font = 'bold 67px Georgia,serif'
    c.fillText('Ferrari', 17, 69)
    c.font = 'bold 47px monospace'
    c.fillText('F140B', 316, 68)
    c.font = 'bold 33px sans-serif'
    c.fillText('MARANELLO     •     ITALIA', 18, 106, 468)
  })
  const badge = decal('Ferrari • cast script', (c) => {
    c.fillStyle = '#fffaf0'
    c.font = 'bold 124px "Times New Roman",serif'
    c.textAlign = 'center'
    c.fillText('Ferrari', 257, 112, 480)
    c.fillRect(75, 29, 363, 9)
  })
  const label = decal('Service plate', (c) => {
    c.fillStyle = '#e1e1d8'
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#28282b'
    c.font = 'bold 36px Arial'
    c.fillText('FERRARI', 8, 39)
    c.font = 'bold 32px monospace'
    c.fillText('F 140 B', 342, 39)
    for (let i = 0; i < 110; i++) c.fillRect(8 + i * 4.5, 56, (i % 3) + 1.1, 58)
  })

  function headers(s: Bank) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, z * s]
    for (let i = 0; i < 6; i++) {
      const x = 0.708 + 0.102 * i + 0.009 * s,
        track = 0.448 - 0.026 * (i % 3),
        h = i < 3 ? 0.356 : 0.286
      pin(jets, at(x, 0.479, 0.337), 0.036, 0.024, 'Z')
      line(
        exhaust,
        0.023,
        at(x, 0.479, 0.338),
        at(x, 0.476, 0.39),
        at(x + 0.017, 0.433, track),
        at(x + 0.091, h, track + 0.014),
        at(x + 0.195, h - 0.024, track),
        at(1.363, h, track),
        at(1.407, h, 0.409),
      )
    }
    for (const y of [0.295, 0.356]) {
      pin(exhaust, at(1.334, y, 0.408), 0.052, 0.123, 'X', 18, 0.033)
      line(exhaust, 0.033, at(1.38, y, 0.408), at(1.453, y, 0.403), at(1.477, 0.331, 0.389))
    }
    line(
      exhaust,
      0.05,
      at(1.43, 0.334, 0.394),
      at(1.489, 0.334, 0.389),
      at(1.606, 0.332, 0.365),
      at(1.775, 0.332, 0.365),
      at(1.802, 0.324, 0.412),
      at(1.8, 0.317, 0.526),
    )
    pin(exhaust, at(1.69, 0.334, 0.362), 0.089, 0.325, 'X', 28)
    pin(gold, at(1.69, 0.334, 0.362), 0.093, 0.309, 'X', 28)
    for (const x of [1.545, 1.626, 1.743, 1.831])
      pin(clampMat, at(x, 0.334, 0.362), 0.095, 0.008, 'X', 28)
    rod(clampMat, 0.0034, at(1.546, 0.424, 0.355), at(1.834, 0.424, 0.355))
    block(iron, at(1.686, 0.245, 0.36), [0.292, 0.017, 0.137], 0.007)
    pin(jets, at(1.542, 0.414, 0.332), 0.012, 0.036, 'Y', 6)
    line(
      rubber,
      0.0045,
      at(1.542, 0.432, 0.332),
      at(1.532, 0.466, 0.33),
      at(1.483, 0.468, 0.297),
      at(1.469, 0.438, 0.22),
    )
  }

  function transaxle() {
    pin(iron, [1.415, 0.349, 0], 0.155, 0.445, 'X', 26, 0.137)
    block(jets, [1.368, 0.428, 0], [0.395, 0.243, 0.304], 0.046, 2)
    block(iron, [1.425, 0.544, 0], [0.244, 0.153, 0.582], 0.062, 2)
    block(jets, [1.416, 0.61, 0], [0.171, 0.053, 0.607], 0.024, 2)
    for (let i = 0; i < 3; i++) block(iron, [1.372 + i * 0.033, 0.64, 0], [0.006, 0.009, 0.55], 0.0018)
    for (const s of banks) {
      for (const x of [1.363, 1.475]) {
        pin(iron, [x, 0.616, 0.274 * s], 0.035, 0.053, 'Y', 14)
        bolt(x, 0.641, 0.274 * s, 0.009)
        bolt(x, 0.633, 0.157 * s, 0.006)
      }
      for (const x of [1.257, 1.553, 1.613, 1.82]) {
        rod(iron, 0.015, [x, 0.387, 0.102 * s], [1.327, 0.291, 0.58 * s])
      }
      pin(cast, [1.29, 0.35, 0.361 * s], 0.035, 0.411, 'Z')
      pin(graphite, [1.29, 0.35, 0.22 * s], 0.062, 0.084, 'Z')
      for (let i = 0; i < 4; i++)
        pin(dark, [1.29, 0.35, (0.244 + i * 0.012) * s], 0.055 - i * 0.004, 0.007, 'Z')
      rod(iron, 0.015, [1.475, 0.61, 0.258 * s], [1.792, 0.508, 0.41 * s])
    }
    block(iron, [1.647, 0.359, 0], [0.383, 0.273, 0.263], 0.056, 2)
    pin(jets, [1.652, 0.4, 0], 0.118, 0.373, 'X', 20, 0.109)
    for (let i = 0; i < 7; i++) {
      const x = 1.549 + i * 0.042
      pin(jets, [x, 0.394, 0], 0.13, 0.009, 'X', 22)
      for (const s of banks) {
        block(jets, [x, 0.359, 0.119 * s], [0.011, 0.186, 0.044], 0.004)
        bolt(x, 0.446, 0.121 * s, 0.007)
      }
    }
    for (let i = -2; i <= 2; i++) {
      const theta = i * 0.485
      rod(
        iron,
        0.006,
        [1.515, 0.396 + 0.126 * Math.cos(theta), 0.124 * Math.sin(theta)],
        [1.814, 0.396 + 0.126 * Math.cos(theta), 0.124 * Math.sin(theta)],
      )
    }
    pin(iron, [1.814, 0.389, 0], 0.11, 0.034, 'X', 18, 0.088)
    pin(jets, [1.821, 0.389, 0], 0.076, 0.041, 'X', 18, 0.071)
    pin(brass, [1.839, 0.386, 0], 0.039, 0.021, 'X', 8)
    for (const s of banks) {
      rod(iron, 0.015, [1.753, 0.445, 0.083 * s], [1.709, 0.375, 0.305 * s])
      rod(jets, 0.013, [1.711, 0.431, 0.12 * s], [1.709, 0.375, 0.305 * s])
      pin(clampMat, [1.744, 0.526, 0.101 * s], 0.019, 0.037, 'Z')
      pin(cord, [1.744, 0.526, 0.123 * s], 0.018, 0.009, 'Z')
      bolt(1.744, 0.548, 0.091 * s, 0.009)
    }
    block(cast, [1.744, 0.533, 0], [0.048, 0.017, 0.197], 0.007)
    block(graphite, [1.744, 0.543, 0], [0.023, 0.005, 0.089], 0.002)
    pin(brass, [1.626, 0.528, 0.072], 0.016, 0.039, 'Y', 6)
    bolt(1.626, 0.548, 0.072, 0.007)
  }

  const shield = finish('Quilted heat shield', 0xffffff, 0.53, 0.33)
  shield.map = tex(64, 64, (c) => {
    c.fillStyle = '#54575a'
    c.fillRect(0, 0, 64, 64)
    const g = c.createLinearGradient(0, 0, 56, 56)
    g.addColorStop(0, '#f7f5ee')
    g.addColorStop(0.3, '#d0cfcb')
    g.addColorStop(0.7, '#aaa9a7')
    g.addColorStop(1, '#6f757d')
    c.fillStyle = g
    c.fillRect(0, 0, 62, 62)
    c.fillStyle = '#e3e3dd'
    c.fillRect(0, 0, 64, 4)
  })
  shield.map.wrapS = shield.map.wrapT = T.RepeatWrapping
  shield.map.repeat.set(140, 57)
  shield.map.anisotropy = 6
  const steel = finish('Rear stays', 0x17181e, 0.422, 0.201)
  const reservoir = finish('Oil system', 0x262931, 0.51, 0.335)
  const fuelLine = finish('Fuel rail', 0x69676b, 0.631, 0.326)
  const titanium = finish('Damper body', 0xe0dfdb, 0.57, 0.261)
  const linkMat = finish('Duct clamps', 0x34353a, 0.4, 0.34)
  const bronze = finish('Bronze anodising', 0x804842, 0.73, 0.325)

  function shell() {
    block(seal, [1.211, 0.148, 0], [1.294, 0.023, 1.214])
    block(graphite, [0.557, 0.441, 0], [0.021, 0.592, 1.466])
    patch(
      body,
      'Firewall',
      shield,
      3,
      3,
      (u, v) => V(0.568, mix(0.145, 0.736, v), mix(-0.729, 0.729, u)),
      true,
    )
    block(steel, [0.558, 0.729, 0], [0.026, 0.012, 1.46], 0.003)
    block(iron, [1.846, 0.342, 0], [0.019, 0.414, 1.21])
    rod(steel, 0.021, [1.812, 0.411, -0.566], [1.812, 0.411, 0.566])
    block(steel, [0.573, 0.965, 0], [0.034, 0.048, 1.166], 0.009)
    for (const s of banks) {
      rod(steel, 0.024, [0.575, 0.745, 0.698 * s], [0.574, 0.966, 0.559 * s])
      rod(linkMat, 0.017, [0.572, 0.982, 0.558 * s], [0.572, 1.059, 0.514 * s])
    }
    for (const s of banks) {
      const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
      block(fabric, at(1.196, 0.43, 0.6), [1.26, 0.55, 0.026], 0.01)
      const transition = [
        [0.568, 0.737],
        [0.716, 0.732],
        [1.156, 0.687],
        [1.57, 0.658],
        [1.755, 0.628],
        [1.848, 0.555],
      ]
      patch(
        body,
        'Composite sidewall',
        carbon,
        36,
        3,
        (u, v) => {
          const x = mix(0.566, 1.852, u)
          return V(x, mix(0.152, spline(transition, x), v), s * (0.582 + 0.012 * v))
        },
        s > 0,
      )
      line(graphite, 0.011, ...transition.map(([x, y]) => at(x, y, 0.592)))
      block(paint, at(0.619, 0.728, 0.599), [0.098, 0.026, 0.031], 0.007)
      // The airbox and the bodywork hide the two control modules.
      block(iron, at(0.642, 0.603, 0.346), [0.126, 0.116, 0.221], 0.011)
      block(filter, at(0.642, 0.667, 0.346), [0.136, 0.016, 0.239], 0.006)
      for (let i = 0; i < 8; i++)
        block(graphite, at(0.592 + 0.014 * i, 0.682, 0.348), [0.005, 0.018, 0.225], 0.002)
      for (let i = 0; i < 3; i++) {
        const x = 0.606 + 0.022 * i
        line(
          steel,
          0.007,
          at(x, 0.663, 0.234),
          at(x, 0.673, 0.205),
          at(x, 0.666, 0.166),
          at(0.683, 0.634, 0.131 + i * 0.015),
        )
      }
      // Carbon longitudinal channels. Their polished edge reads through the engine glass.
      for (const z of [0.389, 0.449]) {
        block(fabric, at(1.162, 0.533, z), [1.15, 0.045, 0.048], 0.007)
        rod(steel, 0.012, at(0.596, 0.551, z), at(1.764, 0.551, z))
      }
      block(iron, at(1.408, 0.407, 0.468), [0.582, 0.153, 0.226], 0.036, 2)
      block(fabric, at(1.421, 0.548, 0.507), [0.586, 0.209, 0.164], 0.05, 3)
      block(steel, at(1.421, 0.573, 0.491), [0.573, 0.177, 0.174], 0.048, 2)
      block(fabric, at(1.436, 0.595, 0.494), [0.56, 0.144, 0.176], 0.054, 3)
      for (const x of [1.2, 1.605]) {
        for (const z of [0.426, 0.565]) bolt(x, 0.634, s * z, 0.005)
      }
      print(s === 1 ? idPlate : label, at(1.374, 0.668, 0.495), 0.116, 0.032, s === 1 ? 0 : PI)
      line(
        steel,
        0.009,
        at(0.721, 0.628, 0.582),
        at(1.214, 0.659, 0.581),
        at(1.519, 0.664, 0.562),
        at(1.672, 0.598, 0.572),
        at(1.722, 0.464, 0.523),
      )
      for (let i = 0; i < 4; i++) {
        const z = 0.406 + 0.028 * i
        line(
          i === 1 ? cord : rubber,
          0.004,
          at(0.661, 0.562, z),
          at(0.67, 0.565, z),
          at(0.717, 0.62, z),
          at(0.717, 0.666, z),
        )
      }
      block(graphite, at(0.635, 0.594, 0.535), [0.131, 0.238, 0.119], 0.023, 2)
      pin(filter, at(0.655, 0.723, 0.536), 0.036, 0.04)
      pin(steel, at(0.655, 0.746, 0.536), 0.039, 0.014, 'Y', 16)
      pin(dark, at(0.655, 0.756, 0.536), 0.031, 0.009, 'Y', 10)
      line(
        rubber,
        0.014,
        at(0.66, 0.616, 0.554),
        at(0.691, 0.687, 0.472),
        at(0.688, 0.713, 0.405),
        at(0.809, 0.681, 0.35),
      )
      for (const x of [0.636, 1.629]) {
        const z = x < 1 ? 0.295 : 0.477
        const y = x < 1 ? 0.947 : 0.654
        block(iron, at(x, y, z), [0.046, 0.026, 0.048], 0.007)
        pin(clampMat, at(x, y, z), 0.016, 0.053, 'Z')
        bolt(x, y + 0.013, z * s, 0.008)
      }
      const apex = at(0.636, 0.947, 0.295)
      const base = at(1.629, 0.654, 0.477)
      rod(steel, 0.0145, apex, base, 20)
      rod(graphite, 0.019, apex, at(0.679, 0.934, 0.303), 18)
      rod(graphite, 0.019, base, at(1.566, 0.673, 0.465), 18)
      rod(iron, 0.014, at(0.575, 0.96, 0.288), apex)
      block(iron, at(0.573, 0.958, 0.287), [0.031, 0.067, 0.076], 0.007)
      for (const y of [0.937, 0.981]) {
        for (const z of [0.265, 0.31]) pin(alloy, at(0.591, y, z), 0.005, 0.009, 'X', 6)
      }
      rod(iron, 0.016, at(1.67, 0.477, 0.474), base)
      rod(iron, 0.009, at(1.589, 0.531, 0.424), base)
      rod(steel, 0.019, at(0.612, 0.179, 0.553), at(1.759, 0.433, 0.574))
    }
  }

  function powerUnit() {
    block(iron, [0.977, 0.344, 0], [0.678, 0.36, 0.339], 0.059, 2)
    block(jets, [0.958, 0.264, 0], [0.65, 0.158, 0.394], 0.019)
    pin(iron, [1.246, 0.347, 0], 0.176, 0.178, 'X', 26, 0.156)
    pin(cast, [1.243, 0.347, 0], 0.186, 0.021, 'X', 26, 0.172)
    for (const s of banks) {
      const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
      const x = 0.957 + 0.009 * s
      const camAngle = 0.435
      block(iron, at(x, 0.416, 0.174), [0.644, 0.236, 0.205], 0.031).rotation.x = s * 0.562
      block(cast, at(x, 0.489, 0.221), [0.624, 0.149, 0.176], 0.028).rotation.x = s * 0.473
      block(seal, at(x, 0.539, 0.25), [0.638, 0.061, 0.191], 0.019).rotation.x = camAngle * s
      block(red, at(x, 0.56, 0.251), [0.625, 0.064, 0.196], 0.03, 2).rotation.x = camAngle * s
      for (const z of [0.201, 0.307]) {
        const y = 0.558 - (z - 0.246) * 0.454
        pin(red, at(x, y, z), 0.054, 0.628, 'X', 24)
        pin(iron, at(x + 0.315, y, z), 0.032, 0.015, 'X', 18)
        pin(cast, at(x + 0.325, y, z), 0.018, 0.011, 'X', 18)
      }
      // The cam bank script sits on a raised carbon ignition cover.
      block(dark, at(x, 0.597, 0.267), [0.615, 0.048, 0.093], 0.015, 2).rotation.x = camAngle * s
      block(fabric, at(x, 0.612, 0.271), [0.604, 0.042, 0.089], 0.015, 2).rotation.x = camAngle * s
      for (const d of [-1, 1]) {
        const normal = 0.638 - d * 0.014
        rod(
          steel,
          0.0023,
          at(x - 0.28, normal, 0.281 + d * 0.03),
          at(x + 0.28, normal, 0.281 + d * 0.03),
        )
        for (const a of [-1, 1])
          bolt(x + a * 0.274, normal - 0.001, s * (0.281 + d * 0.03), 0.0045, iron)
      }
      const name = print(badge, at(x + 0.105, 0.638, 0.281), 0.212, 0.052, s > 0 ? 0 : PI)
      name.rotation.x = camAngle * s
      pin(bronze, at(x, 0.651, 0.157), 0.015, 0.618, 'X')
      pin(fuelLine, at(x, 0.67, 0.168), 0.014, 0.602, 'X', 6)
      for (let i = 0; i < 6; i++) {
        const column = x + 0.102 * (i - 2.5)
        // Six individual inlet ports and ignition leads per bank.
        line(
          fabric,
          0.033,
          at(column, 0.537, 0.211),
          at(column, 0.591, 0.161),
          at(column, 0.662, 0.133),
          at(column, 0.698, 0.114),
        )
        pin(alloy, at(column, 0.637, 0.138), 0.036, 0.009, 'Y', 16)
        pin(brass, at(column, 0.635, 0.18), 0.012, 0.033, 'Y', 6)
        pin(rubber, at(column, 0.622, 0.208), 0.015, 0.024)
        pin(steel, at(column, 0.637, 0.208), 0.011, 0.014, 'Y', 14)
        pin(clampMat, at(column, 0.645, 0.208), 0.004, 0.005, 'Y', 6)
        bolt(column - 0.029, 0.636, 0.197 * s, 0.0039)
        bolt(column + 0.02, 0.56, 0.338 * s, 0.0041)
        line(
          dark,
          0.004,
          at(column, 0.637, 0.21),
          at(column - 0.02, 0.641, 0.19),
          at(column - 0.02, 0.67, 0.175),
          at(column - 0.027, 0.679, 0.145),
        )
        const depth = 0.013 * (i % 2)
        line(
          steel,
          0.0042,
          at(column, 0.57, 0.342),
          at(column + 0.026, 0.56, 0.356 + depth),
          at(1.243, 0.511, 0.377 + depth),
          at(1.361, 0.521, 0.392 + depth),
        )
      }
      line(
        rubber,
        0.009,
        at(x - 0.265, 0.63, 0.204),
        at(x - 0.322, 0.629, 0.227),
        at(x - 0.322, 0.575, 0.309),
        at(x - 0.224, 0.564, 0.352),
      )
      line(
        steel,
        0.008,
        at(1.249, 0.658, 0.17),
        at(1.313, 0.644, 0.172),
        at(1.338, 0.621, 0.195),
        at(1.346, 0.591, 0.229),
      )
      pin(brass, at(1.28, 0.649, 0.171), 0.013, 0.024, 'X', 6)
    }
  }

  function plenum() {
    // Rounded rectangular cross-sections with two shoulders stamped into the carbon.
    const section = [
      [0.614, 0.064, 0.667, 0.774],
      [0.629, 0.103, 0.664, 0.798],
      [0.686, 0.137, 0.658, 0.814],
      [0.825, 0.156, 0.659, 0.823],
      [0.936, 0.167, 0.655, 0.825],
      [1.043, 0.159, 0.658, 0.821],
      [1.175, 0.142, 0.657, 0.816],
      [1.235, 0.125, 0.659, 0.814],
      [1.285, 0.105, 0.669, 0.804],
      [1.307, 0.081, 0.68, 0.788],
      [1.316, 0.043, 0.69, 0.766],
    ]
    const power = (a: number, b: number) => Math.sign(a) * Math.abs(a) ** b
    const shape = (x: number, a: number) => {
      const edge = spline(section, x, 1)
      const base = spline(section, x, 2)
      const high = spline(section, x, 3)
      const z = power(Math.sin(a), 0.414)
      const vertical = power(Math.cos(a), 0.48)
      return V(x, mix(base, high, 0.5 + 0.5 * vertical), z * edge)
    }
    const skin = (u: number, v: number) => shape(mix(0.614, 1.316, u), v * PI * 2)
    patch(body, 'Variable inlet plenum', carbon, 68, 60, skin, true)
    for (const end of [0, 1]) {
      patch(
        body,
        'End cap',
        fabric,
        30,
        4,
        (u, v) => skin(end, u * 0.5).lerp(skin(end, 1 - u * 0.5), v),
        Boolean(end),
      )
    }
    function raised(x: number, z: number) {
      const width = spline(section, x, 1)
      return shape(x, Math.asin(power(Math.max(-1, Math.min(1, z / width)), 1 / 0.414)))
    }
    const web = (u: number, v: number) => {
      const x = mix(0.622, 1.308, u)
      const z = (2 * v - 1) * 0.05
      return raised(x, z).add(V(0, 0.0024 - 0.004 * (2 * v - 1) ** 14, 0))
    }
    patch(body, 'Moulded centre web', carbon, 55, 15, web, true)
    for (const s of banks) {
      const pts = [0.625, 0.649, 0.711, 0.886, 0.995, 1.124, 1.182, 1.248, 1.283, 1.301, 1.311].map(
        (x) => raised(x, s * 0.05),
      )
      trace(body, 'Carbon web edge', linkMat, 0.00135, pts, 7, false, 40)
    }
    for (const x of [0.686, 1.211]) {
      const pts = Array.from({ length: 25 }, (_, i) => shape(x, (PI * (i - 12)) / 12))
      trace(body, 'Moulding joint', steel, 0.00155, pts, 6, true, 56)
    }
    const emblem = decal(
      'Silver Cavallino',
      (c) => {
        c.scale(3.3, 3.3)
        drawHorse(c)
      },
      500,
      664,
    )
    patch(body, 'Prancing horse', emblem, 10, 10, (u, v) => {
      const x = 0.938 + 0.103 * (0.5 - v)
      return raised(x, 0.077 * (0.5 - u)).add(V(0, 0.0035, 0))
    })
    // The dry-sump reservoir carries forward into the intake's support shroud.
    const bridge = (u: number, v: number) => {
      const x = mix(1.208, 1.465, u)
      const fi = PI * 2 * v
      return V(
        x,
        0.688 - 0.013 * u + 0.034 * power(Math.cos(fi), 0.53),
        (0.15 - 0.081 * u) * power(Math.sin(fi), 0.498),
      )
    }
    patch(body, 'Carbon oil bridge', fabric, 17, 40, bridge, true)
    for (const s of banks) {
      line(
        steel,
        0.007,
        [0.855, 0.698, 0.183 * s],
        [1.117, 0.695, 0.185 * s],
        [1.258, 0.696, 0.156 * s],
        [1.407, 0.688, 0.086 * s],
        [1.453, 0.679, 0.072 * s],
      )
      const joint = rod(linkMat, 0.0115, [1.335, 0.692, 0.121 * s], [1.37, 0.69, 0.105 * s])
      joint.name = 'Breather fitting'
      rod(steel, 0.014, [1.238, 0.591, 0.185 * s], [1.282, 0.522, 0.201 * s])
    }
  }
  function airFeeds(s: Bank) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
    const x = 0.9,
      y = 0.708
    const collar = (z: number, length: number, r: number, m: Surface) =>
      pin(m, at(x, y, z), r, length, 'Z', 24)
    collar(0.172, 0.061, 0.068, fabric)
    collar(0.197, 0.018, 0.07, linkMat)
    collar(0.211, 0.017, 0.071, clampMat)
    collar(0.229, 0.029, 0.066, rubber)
    collar(0.241, 0.013, 0.069, clampMat)
    collar(0.271, 0.057, 0.064, cast)
    collar(0.297, 0.012, 0.067, alloy)
    for (let k = 0; k < 6; k++) {
      const angle = (2 * PI * k) / 6
      const q = x + Math.cos(angle) * 0.064
      const v = y + Math.sin(angle) * 0.064
      pin(cast, at(q, v, 0.265), 0.005, 0.048, 'Z', 9)
      pin(iron, at(q, v, 0.291), 0.006, 0.006, 'Z', 6)
    }
    collar(0.359, 0.122, 0.055, rubber)
    for (let k = 0; k < 8; k++) collar(0.31 + k * 0.012, 0.0058, 0.061, linkMat)
    collar(0.411, 0.013, 0.057, clampMat)
    collar(0.44, 0.055, 0.054, filter)
    collar(0.467, 0.014, 0.058, dark)
    pin(fuelLine, at(x + 0.063, y, 0.269), 0.034, 0.044, 'X', 20)
    pin(steel, at(x + 0.086, y, 0.269), 0.031, 0.013, 'X', 20)
    pin(linkMat, at(x + 0.094, y, 0.269), 0.02, 0.006, 'X', 18)
    pin(iron, at(x + 0.099, y, 0.269), 0.008, 0.004, 'X', 9)
    line(
      steel,
      0.006,
      at(x + 0.088, y - 0.01, 0.156),
      at(x + 0.109, y - 0.01, 0.204),
      at(x + 0.109, y - 0.01, 0.283),
      at(x + 0.094, y - 0.009, 0.32),
      at(x + 0.035, y - 0.013, 0.332),
    )
    block(steel, at(x + 0.041, y - 0.018, 0.332), [0.022, 0.024, 0.021], 0.005)
    pin(cast, at(x + 0.041, y - 0.004, 0.332), 0.004, 0.009)
    pin(linkMat, at(x, y + 0.06, 0.431), 0.021, 0.031, 'Y', 8)
    pin(steel, at(x, y + 0.076, 0.431), 0.016, 0.006)
    line(
      graphite,
      0.006,
      at(x, y + 0.062, 0.431),
      at(x - 0.051, y + 0.065, 0.434),
      at(x - 0.07, 0.72, 0.438),
      at(0.763, 0.677, 0.447),
    )
    // Side air filters with angled outer faces and mounting lugs for the deck lifts.
    block(rubber, at(0.944, 0.626, 0.526), [0.382, 0.145, 0.169], 0.026, 2)
    block(steel, at(0.942, 0.656, 0.527), [0.393, 0.021, 0.172], 0.01)
    patch(
      body,
      'Airbox roof',
      reservoir,
      22,
      8,
      (u, v) => {
        const x = mix(0.748, 1.137, u)
        const top = spline(
          [
            [0.748, 0.655],
            [0.759, 0.685],
            [0.824, 0.741],
            [0.846, 0.746],
            [0.954, 0.758],
            [1.049, 0.742],
            [1.071, 0.735],
            [1.126, 0.677],
            [1.137, 0.656],
          ],
          x,
        )
        return V(x, top - 0.017 * v, v * s * 0.153 + s * 0.454)
      },
      s > 0,
    )
    for (const edge of [0, 1]) {
      patch(
        body,
        'Airbox enclosure',
        reservoir,
        22,
        3,
        (u, v) => {
          const x = mix(0.748, 1.137, u)
          const top = spline(
            [
              [0.748, 0.655],
              [0.759, 0.685],
              [0.824, 0.741],
              [0.846, 0.746],
              [0.954, 0.758],
              [1.049, 0.742],
              [1.071, 0.735],
              [1.126, 0.677],
              [1.137, 0.656],
            ],
            x,
          )
          return V(x, mix(0.647, top - 0.017 * edge, v), (0.454 + 0.153 * edge) * s)
        },
        edge === 1,
      )
    }
    block(iron, at(0.985, 0.729, 0.514), [0.041, 0.067, 0.047], 0.008)
    pin(steel, at(0.985, 0.754, 0.514), 0.012, 0.051, 'Z')
    for (const q of [0.763, 1.116]) {
      block(steel, at(q, 0.635, 0.44), [0.021, 0.086, 0.029], 0.009)
      bolt(q, 0.676, s * 0.439, 0.006)
    }
  }
  function lubrication() {
    pin(iron, [1.457, 0.594, 0], 0.09, 0.161, 'Y', 30)
    pin(reservoir, [1.457, 0.682, 0], 0.084, 0.047, 'Y', 30)
    pin(fabric, [1.457, 0.704, 0], 0.081, 0.021, 'Y', 32)
    pin(linkMat, [1.457, 0.715, 0], 0.051, 0.008, 'Y', 30)
    pin(titanium, [1.457, 0.731, 0], 0.045, 0.024, 'Y', 32)
    pin(alloy, [1.457, 0.743, 0], 0.042, 0.005, 'Y', 32)
    for (let i = 0; i < 21; i++) {
      const a = (i * PI * 2) / 21
      pin(alloy, [1.457 + 0.043 * Math.cos(a), 0.731, 0.043 * Math.sin(a)], 0.004, 0.017, 'Y', 7)
    }
    const oil = decal('Ferrari oil cap', (c) => {
      c.fillStyle = '#17181c'
      c.font = 'bold 92px serif'
      c.fillText('Ferrari', 54, 89, 430)
      c.fillRect(59, 24, 325, 6)
    })
    print(oil, [1.457, 0.746, 0], 0.051, 0.016, PI / 2)
    for (const s of banks) {
      const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
      pin(iron, at(1.458, 0.614, 0.091), 0.019, 0.031, 'Z', 9)
      pin(chrome, at(1.458, 0.614, 0.111), 0.016, 0.021, 'Z', 6)
      pin(linkMat, at(1.458, 0.614, 0.127), 0.014, 0.012, 'Z', 8)
      line(
        iron,
        0.013,
        at(1.458, 0.614, 0.12),
        at(1.456, 0.617, 0.176),
        at(1.422, 0.6, 0.214),
        at(1.338, 0.588, 0.219),
      )
      line(
        steel,
        0.009,
        at(1.443, 0.623, 0.067),
        at(1.389, 0.655, 0.126),
        at(1.33, 0.647, 0.165),
        at(1.288, 0.626, 0.164),
      )
      pin(clampMat, at(1.333, 0.646, 0.162), 0.011, 0.019, 'X', 7)
      line(
        rubber,
        0.007,
        at(1.314, 0.623, 0.24),
        at(1.379, 0.632, 0.269),
        at(1.447, 0.634, 0.333),
        at(1.575, 0.598, 0.366),
      )
      rod(steel, 0.018, at(1.534, 0.531, 0.12), at(1.51, 0.572, 0.31))
      rod(steel, 0.011, at(1.33, 0.598, 0.222), at(1.314, 0.64, 0.124))
    }
    pin(fuelLine, [1.451, 0.657, -0.082], 0.021, 0.032, 'Z', 8)
    line(
      fuelLine,
      0.018,
      [1.451, 0.657, -0.085],
      [1.474, 0.66, -0.135],
      [1.507, 0.655, -0.182],
      [1.504, 0.655, -0.22],
    )
    pin(clampMat, [1.504, 0.655, -0.213], 0.025, 0.036, 'Z', 8)
    line(
      bare,
      0.018,
      [1.504, 0.655, -0.218],
      [1.512, 0.657, -0.257],
      [1.523, 0.673, -0.317],
      [1.509, 0.687, -0.438],
      [1.433, 0.69, -0.557],
      [1.314, 0.683, -0.585],
      [1.265, 0.654, -0.581],
    )
    line(
      rubber,
      0.015,
      [1.277, 0.649, -0.57],
      [1.306, 0.691, -0.558],
      [1.354, 0.693, -0.567],
      [1.405, 0.687, -0.558],
    )
    for (const z of [0.226, 0.236, 0.246]) pin(clampMat, [1.506, 0.659, -z], 0.021, 0.004, 'Z', 16)
    for (const z of [0.254, 0.269, 0.284, 0.299, 0.314, 0.329, 0.344, 0.359, 0.374, 0.389]) {
      const k = (z - 0.254) / 0.135
      pin(titanium, [1.512 + 0.011 * Math.sin(2.7 * k), 0.659 + 0.026 * k, -z], 0.0188, 0.002, 'Z', 16)
    }
    line(
      bare,
      0.014,
      [1.401, 0.664, -0.059],
      [1.47, 0.656, -0.189],
      [1.48, 0.662, -0.316],
      [1.473, 0.68, -0.461],
      [1.416, 0.684, -0.525],
      [1.271, 0.678, -0.552],
      [1.241, 0.612, -0.561],
    )
    pin(linkMat, [1.521, 0.67, -0.296], 0.022, 0.015, 'Z', 16)
    pin(linkMat, [1.479, 0.661, -0.294], 0.017, 0.014, 'Z', 16)
    pin(marked, [1.314, 0.624, 0.144], 0.014, 0.03, 'Y', 8)
    pin(iron, [1.314, 0.636, 0.144], 0.005, 0.003, 'Y', 6)
  }

  function linkage(s: Bank) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
    const x = 1.618,
      y = 0.605
    const hub = (z: number, r: number, w: number, m: Surface, n = 20) =>
      pin(m, at(x, y, z), r, w, 'Z', n)
    // Rocker, pushrod, inboard spring, shock and remote canister.
    hub(0.248, 0.03, 0.353, chrome)
    hub(0.176, 0.039, 0.211, titanium)
    hub(0.089, 0.033, 0.058, cast)
    hub(0.133, 0.041, 0.013, clampMat)
    hub(0.244, 0.042, 0.011, clampMat)
    hub(0.278, 0.044, 0.043, graphite)
    hub(0.435, 0.037, 0.052, bronze)
    hub(0.461, 0.031, 0.051, alloy)
    for (const z of [0.276, 0.445]) {
      hub(z, 0.057, 0.009, iron)
      hub(z + 0.006, 0.056, 0.005, chrome)
    }
    const helix = []
    for (let i = 0; i <= 106; i++) {
      const t = i / 106
      const winding = t * 14 * PI
      helix.push(
        V(x + 0.046 * Math.cos(winding), y + 0.046 * Math.sin(winding), s * (0.285 + 0.151 * t)),
      )
    }
    trace(body, 'Helical spring', spring, 0.0086, helix, 8, false, 106)
    block(iron, at(x, 0.539, 0.313), [0.144, 0.033, 0.471], 0.009)
    block(iron, at(x, 0.56, 0.069), [0.1, 0.071, 0.044], 0.011)
    pin(jets, at(x, 0.605, 0.067), 0.025, 0.111, 'X')
    pin(chrome, at(x + 0.057, 0.605, 0.067), 0.014, 0.009, 'X', 6)
    for (const z of [0.023, 0.093]) {
      block(cast, at(x, 0.594, z), [0.094, 0.064, 0.014], 0.006)
      bolt(x - 0.024, 0.626, z * s, 0.007)
    }
    block(graphite, at(x, 0.555, 0.509), [0.094, 0.08, 0.053], 0.019)
    pin(cast, at(x, y, 0.493), 0.034, 0.107, 'X')
    pin(iron, at(x + 0.057, y, 0.493), 0.018, 0.012, 'X')
    pin(clampMat, at(x + 0.065, y, 0.493), 0.011, 0.01, 'X', 6)
    rod(iron, 0.016, at(1.607, 0.605, 0.492), at(1.309, 0.266, 0.581))
    rod(steel, 0.019, at(1.669, 0.549, 0.513), at(1.35, 0.422, 0.581))
    rod(alloy, 0.013, at(1.612, 0.468, 0.194), at(1.324, 0.431, 0.571))
    rod(steel, 0.023, at(1.679, 0.399, 0.249), at(1.627, 0.541, 0.45))
    rod(iron, 0.018, at(1.542, 0.466, 0.211), at(1.635, 0.555, 0.508))
    const can = (z: number, r: number, l: number, m: Surface, n = 20) =>
      pin(m, at(1.763, 0.576, z), r, l, 'Z', n)
    can(0.209, 0.032, 0.143, damper)
    can(0.122, 0.022, 0.046, graphite)
    can(0.109, 0.014, 0.027, clampMat, 8)
    for (let i = 0; i < 16; i++) {
      const a = (PI * 2 * i) / 16
      pin(
        damper,
        at(1.763 + 0.031 * Math.sin(a), 0.576 + 0.031 * Math.cos(a), 0.21),
        0.003,
        0.131,
        'Z',
        6,
      )
    }
    for (const z of [0.159, 0.255]) {
      can(z, 0.035, 0.013, clampMat)
      block(iron, at(1.763, 0.537, z), [0.082, 0.021, 0.019], 0.006)
      bolt(1.793, 0.547, s * z, 0.004)
    }
    rod(clampMat, 0.018, at(1.763, 0.494, 0.271), at(1.652, 0.524, 0.282))
    pin(brass, at(1.618, 0.648, 0.125), 0.009, 0.015, 'Y', 6)
    line(
      bare,
      0.004,
      at(1.763, 0.576, 0.106),
      at(1.758, 0.576, 0.058),
      at(1.736, 0.586, 0.025),
      at(1.699, 0.619, 0.016),
      at(1.646, 0.661, 0.044),
      at(1.618, 0.661, 0.094),
      at(1.618, 0.656, 0.125),
    )
    block(graphite, at(1.745, 0.494, 0.42), [0.088, 0.132, 0.197], 0.024)
    block(filter, at(1.745, 0.562, 0.42), [0.091, 0.012, 0.194], 0.004)
    for (let i = 0; i < 6; i++) block(iron, at(1.744, 0.568, 0.346 + 0.01 * i), [0.063, 0.004, 0.005])
    bolt(1.74, 0.568, s * 0.472, 0.007)
    line(
      steel,
      0.014,
      at(1.8, 0.344, 0.55),
      at(1.802, 0.491, 0.562),
      at(1.726, 0.517, 0.551),
      at(1.638, 0.478, 0.534),
    )
    line(
      rubber,
      0.012,
      at(1.745, 0.551, 0.3),
      at(1.737, 0.568, 0.311),
      at(1.701, 0.593, 0.312),
      at(1.67, 0.577, 0.277),
    )
  }

  shell()
  powerUnit()
  plenum()
  transaxle()
  for (const s of banks) {
    headers(s)
    airFeeds(s)
    linkage(s)
  }
  lubrication()
}

function drawHorse(c: CanvasRenderingContext2D) {
  const silhouette = new Path2D(`
    M36 19 L33 7 43 14 47 5 49 15 Q64 17 71 13
    L64 20 80 22 70 25 Q72 30 82 34 L75 35 85 46 78 44
    Q79 58 88 69 Q95 79 100 97 Q116 104 120 122
    C137 115 111 84 125 60 Q124 75 130 79 Q133 68 138 61
    Q133 75 141 92 L144 85 Q152 113 122 130
    C130 148 108 151 112 160 L124 167 Q132 170 127 178
    L121 184 117 194 108 192 111 185 117 182 120 174
    L99 166 Q98 161 101 156 L91 149 82 155 89 169 78 172
    Q64 169 54 174 L48 183 38 182 43 173 49 173 59 165
    L78 163 66 151 76 138 Q74 127 79 118
    Q71 106 60 100 L51 94 39 114 Q36 117 31 113 L19 94
    L12 99 5 96 11 85 24 86 36 102 43 86 Q40 82 41 78
    L26 81 15 66 8 70 2 67 6 58 18 57 31 70
    L47 64 Q53 52 49 42 L36 47 29 46 19 54 11 53 7 45
    L16 39 22 30 31 24 27 24 31 20 25 19 Z`)
  c.fillStyle = '#eeeeeb'
  c.fill(silhouette)
  c.fillStyle = '#62646c'
  c.fill(
    new Path2D(`
    M26 32 L37 27 34 31Z M10 47 L16 45 13 49Z
    M41 39 Q61 24 61 57 Q57 34 41 39Z
    M54 74 Q74 57 65 90 Q68 65 54 74Z
    M76 105 Q89 113 87 124 L81 115 Z M87 125 Q101 107 113 130 Q103 116 87 125 Z
    M105 141 L98 157 101 143 Z`),
  )
}
