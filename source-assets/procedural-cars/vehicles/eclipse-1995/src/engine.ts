import type { Style } from './car'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, spline, mix, mat, patch, type Finish, type XYZ } from './geometry'

export function createEngine(frame: T.Group, { paint, dark, seal }: Finish) {
  const body = new T.Group()
  body.name = 'DSM • Eclipse GS-T'
  // The bay is measured in engine-local coordinates. Its rear bulkhead lines up
  // with the cowl and the turret centres with the front crossmember.
  body.scale.set(0.862, 0.977, 0.925)
  body.position.set(-0.251, 0, 0)
  frame.add(body)
  const alloy = mat(0xc0bfb9, 0.5, 0.34),
    iron = mat(0x737574, 0.64, 0.42),
    plastic = mat(0x2d2e31, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xded8be, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xd31925, 0.23, 0.452)
  alloy.name = '4G63T • cast aluminium'
  iron.name = '4G63T • block'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'DSM • red plenum'
  const blue = mat(0x1940aa, 0.09, 0.33)
  blue.name = 'DSM • silicone couplers'
  const cherry = mat(0xad1118, 0.39, 0.31)
  cherry.name = 'DSM • strut mounts'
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
  const label = (x: number, y: number, z: number, w: number, h: number, m: Surface) =>
    patch(body, m.name, m, 1, 1, (u, v) => V(x + h * (v - 0.5), y, z + w * (u - 0.5)))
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

  const graphite = mat(0x31363b, 0.57, 0.3)
  graphite.name = 'Eclipse • front suspension brace'
  const airbox = mat(0x36383c, 0.064, 0.519)
  airbox.name = 'Air cleaner housing'
  const turbo = mat(0x96918a, 0.57, 0.32)
  turbo.name = 'Turbocharger'
  const rail = mat(0x9e9d96, 0.61, 0.44)
  rail.name = 'Fuel rails'
  const rubber = mat(0x17181a, 0.06, 0.58)
  rubber.name = 'Induction hoses'
  const copper = mat(0x864637, 0.6, 0.39)
  copper.name = 'Alternator windings'
  const wheelWell = mat(0x252422, 0.04, 0.74)
  wheelWell.name = 'Heat liner'

  const braceLabel = decal(
    'MITSUBISHI  MOTORS',
    '#24272e',
    '#f0f2f9',
    'italic bold 80px Arial',
    512,
    80,
  )
  const serial = decal('4G63T', '#c8c9c8', '#28272c', 'bold 82px Arial', 256, 128)
  const warning = decal('CAUTION    HOT', '#ffd43a', '#101012', 'bold 83px Arial')
  const wire = mat(0xb22236, 0.05, 0.37)
  wire.name = 'Battery terminal insulator'
  function shell() {
    box(seal, [-1.316, 0.193, 0], [1.18, 0.045, 1.08])
    box(paint, [-0.742, 0.493, 0], [0.023, 0.605, 1.362])
    box(wheelWell, [-0.761, 0.501, 0], [0.025, 0.546, 1.232], 0.007)
    box(rubber, [-0.767, 0.789, 0], [0.041, 0.036, 1.334], 0.009)
    for (const s of [-1, 1]) {
      const apron = (u: number, v: number) => {
        const x = mix(-1.927, -0.736, u)
        const top = spline(
          [
            [-1.927, 0.606],
            [-1.646, 0.68],
            [-1.312, 0.732],
            [-0.73, 0.782],
          ],
          x,
        )
        const y = mix(0.189, top, Math.sin(PI * 0.5 * v))
        const arch = Math.exp(
          -((Math.hypot((x + 1.26) * 0.93, Math.max(0, y - 0.31)) / 0.398) ** 8),
        )
        return V(x, y, s * (0.636 - 0.135 * arch + 0.068 * v ** 12))
      }
      patch(body, 'Inner wheel aprons', paint, 63, 23, apron)
      patch(body, 'Underseal', wheelWell, 63, 23, (u, v) => apron(u, v).add(V(0, 0, 0.006 * s)))
      patch(body, 'Bonnet flanges', paint, 63, 2, (u, v) =>
        apron(u, 1).add(V(0, 0.003 * v, -0.067 * s * v)),
      )
      box(paint, [-1.336, 0.257, s * 0.399], [1.252, 0.12, 0.089], 0.015)
      for (const u of [0.085, 0.277, 0.506, 0.828, 0.916]) {
        const p = apron(u, 1)
        stud(p.x, p.y + 0.003, 0.654 * s, 0.006)
      }
      for (let i = 0; i < 4; i++) {
        const y = 0.692 + 0.014 * i
        tube(
          i === 1 ? iron : rubber,
          i === 3 ? 0.008 : 0.005,
          [-0.954, y - 0.153, 0.415 * s],
          [-0.878, y - 0.017, 0.395 * s],
          [-0.796, y, 0.343 * s],
          [-0.798, y, 0.207 * s],
          [-0.812, y, 0],
        )
      }
      // Front spring turret, circular seat and gusseted brace mount.
      const x = -1.183,
        z = 0.514 * s
      cyl(paint, [x, 0.49, z], 0.174, 0.414, 'Y', 32, 0.132).scale.z = 0.82
      cyl(paint, [x, 0.689, z], 0.145, 0.069, 'Y', 32, 0.092)
      box(paint, [x, 0.657, s * 0.606], [0.243, 0.121, 0.127], 0.044)
      cyl(cherry, [x, 0.727, z], 0.101, 0.009, 'Y', 32)
      cyl(iron, [x, 0.733, z], 0.075, 0.009, 'Y', 32)
      cyl(rubber, [x, 0.743, z], 0.067, 0.017, 'Y', 32, 0.053)
      cap(x, 0.748, z, 0.027)
      for (let j = 0; j < 3; j++) {
        const angle = PI * ((j * 2) / 3 + 0.13)
        stud(x + 0.084 * Math.cos(angle), 0.732, z + 0.084 * s * Math.sin(angle), 0.007)
      }
      for (const k of [-1, 1]) {
        tube(
          rail,
          0.014,
          [x + k * 0.073, 0.73, z - 0.044 * s],
          [x + k * 0.064, 0.744, z - 0.08 * s],
          [x + k * 0.047, 0.755, z - 0.102 * s],
        )
        cyl(zinc, [x + k * 0.052, 0.754, z - 0.103 * s], 0.012, 0.019, 'X', 6)
      }
      cyl(alloy, [x, 0.754, z - 0.103 * s], 0.02, 0.088, 'X')
      tube(
        graphite,
        0.015,
        [x, 0.754, z - 0.101 * s],
        [-1.122, 0.764, 0.371 * s],
        [-0.88, 0.788, 0.296 * s],
        [-0.868, 0.788, 0.251 * s],
      )
      tube(
        graphite,
        0.012,
        [x, 0.754, z - 0.101 * s],
        [-1.08, 0.759, 0.415 * s],
        [-0.903, 0.774, 0.414 * s],
        [-0.803, 0.757, 0.431 * s],
      )
      cyl(rail, [-0.881, 0.788, 0.289 * s], 0.017, 0.067, 'Z')
      box(iron, [-0.807, 0.764, 0.426 * s], [0.035, 0.017, 0.094], 0.007)
      stud(-0.81, 0.775, 0.414 * s)
    }
    cyl(alloy, [-0.87, 0.788, 0], 0.017, 0.567, 'Z', 25)
    box(graphite, [-0.87, 0.801, 0.145], [0.025, 0.011, 0.153], 0.003)
    label(-0.87, 0.807, 0.145, 0.147, 0.022, braceLabel)
    label(-1.934, 0.628, -0.066, 0.071, 0.035, serial)
    cyl(rubber, [-0.837, 0.552, 0.411], 0.127, 0.125, 'X', 32)
    cyl(iron, [-0.942, 0.576, 0.411], 0.048, 0.131, 'X')
    box(tank, [-0.958, 0.667, 0.411], [0.085, 0.103, 0.09], 0.016)
    cap(-0.958, 0.726, 0.411, 0.037, yellow)
    cyl(iron, [-0.869, 0.643, 0.284], 0.031, 0.11)
    cap(-0.869, 0.71, 0.284, 0.03, yellow)
    cyl(plastic, [-0.969, 0.586, -0.396], 0.057, 0.146)
    for (let i = 0; i < 3; i++) {
      const d = 0.024 * i
      tube(
        rail,
        0.004,
        [-0.95 + d, 0.584, 0.414],
        [-0.97 + d, 0.595, 0.546],
        [-0.897 + d, 0.663, 0.547],
        [-0.797 + d, 0.717, 0.466],
      )
      tube(
        rubber,
        0.006,
        [-0.977 + d, 0.651, -0.401],
        [-0.988 + d, 0.699, -0.388],
        [-1.091, 0.696 + d * 0.6, -0.34],
        [-1.302, 0.651 + d * 0.6, -0.312],
      )
    }
  }

  function radiator() {
    box(rubber, [-1.848, 0.417, 0], [0.057, 0.391, 0.749], 0.007)
    box(plastic, [-1.855, 0.609, 0], [0.075, 0.045, 0.734], 0.012)
    for (let i = -7; i <= 7; i++) {
      box(plastic, [-1.855, 0.628, i * 0.044], [0.065, 0.011, 0.011], 0.004)
    }
    for (const s of [-1, 1]) {
      const z = s * 0.168
      cyl(seal, [-1.813, 0.411, z], 0.161, 0.026, 'X', 30)
      cyl(plastic, [-1.792, 0.411, z], 0.053, 0.027, 'X')
      for (let i = 0; i < 7; i++) {
        const a = (i * PI * 2) / 7
        box(
          plastic,
          [-1.801, 0.411 + 0.098 * Math.cos(a), z + 0.098 * Math.sin(a)],
          [0.013, 0.106, 0.054],
          0.006,
        ).rotation.x = a
      }
      box(paint, [-1.909, 0.58, s * 0.49], [0.106, 0.059, 0.257], 0.011)
      box(graphite, [-1.896, 0.627, s * 0.231], [0.133, 0.024, 0.036], 0.008).rotation.z = 0.08
      stud(-1.93, 0.638, s * 0.231, 0.008)
      cyl(rubber, [-1.855, 0.639, s * 0.231], 0.021, 0.012)
      cyl(iron, [-1.855, 0.647, s * 0.231], 0.011, 0.011)
    }
    box(paint, [-1.936, 0.595, 0], [0.092, 0.061, 0.767], 0.01)
    box(iron, [-1.936, 0.623, 0], [0.087, 0.008, 0.724], 0.003)
    for (const z of [-0.327, -0.285, -0.197, -0.016, 0.068, 0.189, 0.281, 0.327]) {
      stud(-1.936, 0.626, z, 0.006)
    }
    label(-1.933, 0.628, 0.132, 0.087, 0.035, warning)
    box(plastic, [-1.856, 0.633, -0.025], [0.061, 0.004, 0.12], 0.001)
    label(-1.856, 0.6358, -0.025, 0.106, 0.035, warning)
    box(paint, [-1.979, 0.618, 0], [0.056, 0.045, 0.679], 0.006)
    box(dark, [-1.979, 0.639, 0], [0.053, 0.012, 0.074], 0.004)
    box(seal, [-1.979, 0.645, 0], [0.024, 0.007, 0.039], 0.004)
    tube(
      rail,
      0.004,
      [-1.971, 0.642, -0.024],
      [-1.963, 0.661, -0.011],
      [-1.984, 0.659, 0.011],
      [-2.001, 0.646, 0.024],
    )
    tube(
      rubber,
      0.022,
      [-1.841, 0.587, -0.182],
      [-1.791, 0.638, -0.17],
      [-1.713, 0.664, -0.113],
      [-1.621, 0.659, -0.115],
      [-1.556, 0.568, -0.108],
    )
    cyl(iron, [-1.657, 0.662, -0.114], 0.024, 0.014, 'X', 22)
    tube(
      rubber,
      0.011,
      [-1.942, 0.62, 0.303],
      [-1.944, 0.64, 0.312],
      [-1.895, 0.642, 0.344],
      [-1.861, 0.592, 0.353],
    )
  }
  function baySides() {
    // Driver side fuse and relay centre alongside the washer bottle.
    box(airbox, [-1.475, 0.568, 0.563], [0.253, 0.156, 0.123], 0.021)
    box(dark, [-1.475, 0.652, 0.555], [0.264, 0.036, 0.116], 0.008)
    box(plastic, [-1.475, 0.669, 0.555], [0.237, 0.008, 0.098], 0.003)
    const fuse = mat(0xffffff, 0.15, 0.43)
    fuse.name = 'Fuse map'
    fuse.map = tex(192, 480, (c) => {
      c.fillStyle = '#23262a'
      c.fillRect(0, 0, 192, 480)
      c.fillStyle = c.strokeStyle = '#999792'
      c.lineWidth = 3
      c.textAlign = 'center'
      c.font = 'bold 22px Arial'
      for (let i = 0; i < 6; i++) {
        c.strokeRect(9, 13 + 75 * i, 174, 75)
        c.fillText(
          ['MAIN   80A', 'FAN   20A', 'SRS   15A', 'HEAD   15A', 'EGI   30A', 'A/C   10A'][i],
          96,
          58 + i * 75,
        )
      }
    })
    label(-1.475, 0.6735, 0.555, 0.076, 0.204, fuse)
    for (const i of [-1, 1]) {
      box(airbox, [-1.475 + i * 0.131, 0.631, 0.551], [0.017, 0.044, 0.032], 0.003)
    }
    box(tank, [-1.455, 0.546, 0.446], [0.244, 0.236, 0.122], 0.035)
    box(tank, [-1.438, 0.608, 0.444], [0.206, 0.148, 0.111], 0.039)
    box(tank, [-1.427, 0.578, 0.445], [0.272, 0.01, 0.124], 0.005)
    for (const z of [0.438, 0.501]) {
      box(tank, [-1.331, 0.657, z], [0.083, 0.027, 0.032], 0.009).rotation.z = 0.42
      stud(-1.304, 0.683, z)
    }
    cyl(tank, [-1.404, 0.679, 0.44], 0.04, 0.045)
    cap(-1.404, 0.702, 0.44, 0.039, yellow)
    box(yellow, [-1.445, 0.703, 0.44], [0.022, 0.008, 0.026], 0.004)
    tube(
      tank,
      0.011,
      [-1.406, 0.692, 0.415],
      [-1.46, 0.675, 0.434],
      [-1.55, 0.653, 0.468],
      [-1.555, 0.604, 0.483],
    )

    // The tie-down, clamps, battery and terminals move as a single assembly.
    const anchor = body.children.length
    // Battery tray, terminal clamps, cable boots and tie-down.
    const battery = mat(0x9da8ac, 0.06, 0.38)
    battery.name = 'Battery case'
    box(dark, [-1.743, 0.39, 0.494], [0.219, 0.029, 0.291], 0.01)
    box(battery, [-1.743, 0.507, 0.494], [0.19, 0.211, 0.263], 0.012)
    for (let j = -2; j <= 2; j++)
      box(graphite, [-1.838, 0.522, 0.49 + 0.048 * j], [0.003, 0.164, 0.003])
    box(plastic, [-1.743, 0.617, 0.494], [0.196, 0.038, 0.268], 0.005)
    box(seal, [-1.755, 0.639, 0.494], [0.132, 0.012, 0.25], 0.005)
    for (const s of [-1, 1]) {
      const z = 0.494 + 0.099 * s
      cyl(rail, [-1.676, 0.646, z], 0.019, 0.029)
      cyl(zinc, [-1.676, 0.656, z], 0.024, 0.009)
      cyl(iron, [-1.676, 0.664, z], 0.014, 0.009, 'Y', 6)
      tube(
        rubber,
        0.012,
        [-1.675, 0.653, z],
        [-1.642, 0.652, z],
        [-1.62, 0.632, z - 0.018],
        [-1.621, 0.554, z - 0.022],
      )
      cyl(iron, [-1.743 + s * 0.101, 0.536, 0.494], 0.004, 0.27)
      box(graphite, [-1.743 + 0.094 * s, 0.644, 0.494], [0.033, 0.014, 0.04], 0.006)
      stud(-1.743 + 0.101 * s, 0.652, 0.494, 0.006)
    }
    box(wire, [-1.672, 0.654, 0.395], [0.064, 0.035, 0.052], 0.008)
    box(wire, [-1.641, 0.652, 0.395], [0.026, 0.029, 0.034], 0.007)
    box(graphite, [-1.743, 0.652, 0.494], [0.196, 0.012, 0.031], 0.005)
    const cellLabel = mat(0xffffff, 0.08, 0.36)
    cellLabel.name = 'Battery decals'
    cellLabel.map = tex(352, 440, (c) => {
      c.fillStyle = '#202326'
      c.fillRect(0, 0, 352, 440)
      c.textAlign = 'center'
      c.fillStyle = '#ad1437'
      c.fillRect(0, 0, 352, 134)
      c.fillStyle = 'white'
      c.font = 'italic bold 77px Arial'
      c.fillText('75D23L', 176, 78)
      c.font = 'bold 24px Arial'
      c.fillText('12V        LEAD ACID', 176, 114)
      c.fillStyle = '#ffdf14'
      c.fillRect(0, 140, 352, 120)
      c.fillStyle = '#141419'
      c.font = 'bold 32px Arial'
      c.fillText('DANGER', 176, 183)
      c.font = '24px Arial'
      c.fillText('EXPLOSIVE GASES', 176, 228)
      c.fillStyle = '#eeeeee'
      c.fillRect(0, 267, 352, 56)
      for (let j = 0; j < 5; j++) {
        c.fillStyle = ['#ec3024', '#ec3024', '#1550b1', '#f6b824', '#ec3024'][j]
        c.beginPath()
        c.arc(39 + j * 68, 296, 24, 0, PI * 2)
        c.fill()
        c.fillStyle = 'white'
        c.font = 'bold 41px Arial'
        c.fillText('!', 39 + j * 68, 312)
      }
      for (let j = 0; j < 17; j++) c.fillRect(15 + 19 * j, 337, 3 + ((j * 5) % 11), 89)
    })
    label(-1.757, 0.6457, 0.436, 0.069, 0.088, cellLabel)
    label(-1.782, 0.6457, 0.555, 0.074, 0.025, warning)
    for (let j = 0; j < 3; j++) cyl(airbox, [-1.724, 0.646, 0.531 + j * 0.028], 0.009, 0.005)

    for (const node of body.children.slice(anchor)) {
      node.position.x += 0.819
      node.position.y += 0.054
      node.position.z -= 0.942
    }
    const trayMark = body.children
      .slice(anchor)
      .filter((o) => o.name === 'Battery decals' || o.name === 'CAUTION    HOT')
    for (const m of trayMark) m.position.set(0.819, 0.054, -0.942)
  }
  function material(name: string, color: number, metal: number, rough: number) {
    const m = mat(color, metal, rough)
    m.name = name
    return m
  }
  const brushed = material('DSM • polished charge pipes', 0xc0cbda, 0.78, 0.222)
  const timing = material('4G63T • timing sprockets', 0xb17b37, 0.76, 0.287)
  const rockers = material('4G63T • valve cover', 0x86878c, 0.45, 0.317)
  const compressor = material('T25 • cold side', 0xb7ad9c, 0.69, 0.31)
  const header = material('4G63T • exhaust manifold', 0xab8061, 0.737, 0.294)
  const cartridge = material('Turbo • heat blanket', 0x64636a, 0.48, 0.45)
  const harness = material('Plug leads', 0x153694, 0.13, 0.32)
  const fins = material('Conical filter • pleats', 0x92213b, 0.16, 0.491)
  function ring(
    m: Surface,
    p: XYZ,
    r: number,
    q: number,
    axis: 'X' | 'Y' | 'Z' = 'Y',
    segments = 32,
  ) {
    const part = add(body, m.name, new T.TorusGeometry(r, q, 7, segments), m, ...p)
    if (axis === 'Y') part.rotation.x = PI / 2
    if (axis === 'X') part.rotation.y = PI / 2
    return part
  }
  function collar(axis: 'X' | 'Y' | 'Z', p: XYZ, r: number, len: number) {
    cyl(blue, p, r + 0.003, len, axis, 32)
    for (const n of [-1, 1]) {
      const loc: XYZ = [...p]
      loc[axis === 'X' ? 0 : axis === 'Y' ? 1 : 2] += n * (len / 2 - 0.009)
      cyl(brushed, loc, r + 0.004, 0.009, axis, 32)
      loc[axis === 'Y' ? 2 : 1] += r + 0.006
      cyl(zinc, loc, 0.003, 0.012, axis === 'Z' ? 'X' : 'Z', 8)
    }
  }
  function timingGear(x: number) {
    const y = 0.689,
      z = 0.334
    cyl(rubber, [x, y, z - 0.006], 0.067, 0.039, 'Z', 48)
    cyl(timing, [x, y, z], 0.065, 0.033, 'Z', 48)
    cyl(graphite, [x, y, z + 0.018], 0.057, 0.004, 'Z', 48)
    ring(timing, [x, y, z + 0.022], 0.062, 0.004, 'Z')
    for (let j = 0; j < 34; j++) {
      const a = (2 * PI * j) / 34
      box(
        rubber,
        [x + 0.068 * Math.sin(a), y + 0.068 * Math.cos(a), z],
        [0.004, 0.003, 0.035],
        0.001,
      ).rotation.z = -a
    }
    for (let j = 0; j < 7; j++) {
      const a = (2 * PI * j) / 7
      box(
        timing,
        [x + 0.032 * Math.sin(a), y + 0.032 * Math.cos(a), z + 0.024],
        [0.013, 0.067, 0.008],
        0.002,
      ).rotation.z = -a
      cyl(iron, [x + 0.036 * Math.sin(a), y + 0.036 * Math.cos(a), z + 0.03], 0.005, 0.009, 'Z', 6)
    }
    cyl(timing, [x, y, z + 0.023], 0.021, 0.014, 'Z')
    cyl(alloy, [x, y, z + 0.034], 0.013, 0.012, 'Z', 6)
  }
  const inscriptions: T.MeshStandardMaterial[] = []
  function inlineFour() {
    const x = -1.328,
      z = 0.074
    box(iron, [x, 0.396, z], [0.258, 0.342, 0.467], 0.027)
    box(alloy, [x, 0.575, z], [0.319, 0.137, 0.463], 0.022)
    box(graphite, [x, 0.647, z], [0.298, 0.024, 0.467], 0.012)
    box(rockers, [x, 0.675, z], [0.293, 0.048, 0.463], 0.017)
    // Longitudinal plug well between the cast twin-cam housings.
    for (const d of [-1, 1]) {
      const row = x + d * 0.087
      box(rockers, [row, 0.711, z], [0.111, 0.082, 0.455], 0.023)
      box(rockers, [row, 0.734, z], [0.086, 0.04, 0.448], 0.012)
      for (const dx of [-0.032, 0.032]) {
        box(rockers, [row + dx, 0.752, z], [0.005, 0.005, 0.424], 0.002)
        for (const j of [-0.201, -0.101, 0.009, 0.105, 0.201]) {
          const at = row + dx * 1.37
          cyl(rockers, [at, 0.743, z + j], 0.012, 0.017)
          stud(at, 0.751, z + j, 0.0054)
        }
      }
      cyl(rockers, [row, 0.684, 0.307], 0.058, 0.022, 'Z')
      timingGear(x + d * 0.072)
    }
    box(rubber, [x, 0.758, 0.333], [0.15, 0.006, 0.039], 0.002)
    const oilCap = decal('OIL', '#171817', '#ded8b4', 'bold 71px Arial', 180, 80)
    const capX = x - 0.084,
      capZ = 0.229
    cyl(rockers, [capX, 0.756, capZ], 0.044, 0.018, 'Y', 34)
    cap(capX, 0.774, capZ, 0.037)
    for (let i = 0; i < 15; i++) {
      const a = (i * 2 * PI) / 15
      cyl(
        dark,
        [capX + 0.034 * Math.sin(a), 0.775, capZ + 0.034 * Math.cos(a)],
        0.005,
        0.015,
        'Y',
        9,
      )
    }
    label(capX, 0.783, capZ, 0.046, 0.018, oilCap)
    const legend = (name: string, size: number) => {
      const m = material(name, 0xffffff, 0.12, 0.326)
      m.map = tex(1024, 136, (c) => {
        c.shadowColor = '#121416'
        c.shadowBlur = 1
        c.shadowOffsetY = 5
        c.textBaseline = 'middle'
        c.textAlign = 'center'
        c.font = 'bold 122px Arial'
        c.fillStyle = '#fff'
        c.fillText(name, 512, 70, size)
      })
      m.alphaTest = 0.4
      inscriptions.push(m)
      return m
    }
    label(x + 0.087, 0.7547, 0.075, 0.376, 0.044, legend('DOHC 2000', 1000))
    label(x - 0.087, 0.7547, 0.029, 0.261, 0.039, legend('16 VALVE', 1000))
    const plug = material('Mitsubishi • spark plug shield', 0xf4f4f4, 0.28, 0.278)
    plug.map = tex(1024, 172, (c) => {
      c.fillStyle = '#191b20'
      c.fillRect(0, 0, 1024, 172)
      c.save()
      c.translate(99, 74)
      c.fillStyle = '#e12523'
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(-19, -32)
        c.lineTo(0, -64)
        c.lineTo(19, -32)
        c.closePath()
        c.fill()
        c.rotate((2 * PI) / 3)
      }
      c.restore()
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillStyle = '#e6e9ec'
      c.font = '900 89px Arial'
      c.fillText('MITSUBISHI', 577, 78, 748)
      c.fillStyle = '#b8bec1'
      c.fillRect(48, 144, 920, 4)
    })
    box(seal, [x, 0.711, z], [0.074, 0.018, 0.396], 0.009)
    box(rubber, [x, 0.719, z], [0.063, 0.014, 0.388], 0.004)
    label(x, 0.7265, z, 0.332, 0.052, plug)
    for (const d of [-1, 1]) stud(x, 0.727, z + 0.182 * d, 0.005)
    for (let i = 0; i < 4; i++) {
      const a = x - 0.021 + i * 0.014
      tube(
        harness,
        0.0054,
        [a, 0.719, -0.093],
        [a, 0.732, -0.133],
        [a + 0.027, 0.699, -0.172],
        [a + 0.085, 0.671, -0.188],
        [a + 0.174, 0.634, -0.165],
      )
      cyl(seal, [a + 0.174, 0.622, -0.165], 0.012, 0.031)
    }
    box(alloy, [x - 0.024, 0.404, -0.256], [0.369, 0.222, 0.207], 0.043)
    cyl(iron, [x, 0.412, -0.141], 0.176, 0.124, 'Z', 38)
    for (let i = 0; i < 5; i++) {
      box(iron, [x - 0.093 + i * 0.041, 0.516, -0.265], [0.012, 0.012, 0.147], 0.004)
      stud(x - 0.093 + i * 0.041, 0.521, -0.203, 0.005)
    }
    cyl(iron, [x, 0.365, 0.331], 0.076, 0.051, 'Z', 30)
    cyl(alloy, [x, 0.365, 0.352], 0.051, 0.025, 'Z', 26)
    for (const d of [-1, 1]) {
      const track = box(rubber, [x + 0.106 * d, 0.518, 0.338], [0.009, 0.371, 0.032], 0.002)
      track.rotation.z = -d * 0.165
    }
    tube(
      iron,
      0.014,
      [x - 0.136, 0.482, 0.195],
      [x - 0.152, 0.576, 0.211],
      [x - 0.174, 0.631, 0.214],
      [x - 0.181, 0.679, 0.219],
    )
    ring(yellow, [x - 0.181, 0.699, 0.219], 0.016, 0.005, 'X', 20)
  }
  function induction() {
    const intake = -1.035
    const throttle = -0.198
    cyl(alloy, [intake, 0.673, 0.066], 0.071, 0.435, 'Z', 34, 0.062)
    box(alloy, [intake, 0.721, 0.055], [0.111, 0.044, 0.382], 0.02)
    for (let k = 0; k < 7; k++)
      box(alloy, [intake + 0.011 * k - 0.033, 0.744, 0.06], [0.004, 0.007, 0.368], 0.0016)
    for (let i = 0; i < 4; i++) {
      const z = -0.075 + i * 0.098
      tube(
        alloy,
        0.035,
        [-1.193, 0.593, z],
        [-1.129, 0.609, z],
        [-1.093, 0.649, z],
        [intake, 0.669, z],
      )
      cyl(rail, [-1.159, 0.604, z], 0.041, 0.014, 'X', 22)
      cyl(rubber, [-1.158, 0.664, z], 0.012, 0.06)
      cyl(red, [-1.158, 0.671, z], 0.014, 0.014)
      box(plastic, [-1.135, 0.667, z], [0.037, 0.019, 0.018], 0.002)
      tube(
        rubber,
        0.004,
        [-1.135, 0.669, z],
        [-1.117, 0.688, z - 0.014],
        [-1.105, 0.684, z - 0.023],
      )
    }
    cyl(brushed, [-1.156, 0.699, 0.079], 0.012, 0.44, 'Z', 12)
    for (const z of [-0.109, 0.072, 0.263]) stud(-1.156, 0.709, z, 0.007)
    cyl(rail, [intake, 0.68, throttle], 0.054, 0.147, 'Z', 26)
    box(turbo, [intake, 0.683, -0.158], [0.127, 0.112, 0.022], 0.009)
    cyl(zinc, [-1.064, 0.728, -0.205], 0.026, 0.03, 'X')
    tube(
      rubber,
      0.006,
      [-1.079, 0.723, -0.207],
      [-1.122, 0.748, -0.196],
      [-1.151, 0.744, -0.13],
      [-1.134, 0.696, -0.103],
    )
    // Intercooler return with silicone couplers, bead rolls and vacuum-operated bypass.
    tube(
      brushed,
      0.038,
      [-1.03, 0.68, -0.217],
      [-1.043, 0.679, -0.265],
      [-1.172, 0.685, -0.331],
      [-1.39, 0.694, -0.33],
      [-1.571, 0.664, -0.312],
      [-1.694, 0.611, -0.307],
      [-1.735, 0.428, -0.302],
      [-1.817, 0.389, -0.304],
      [-1.936, 0.41, -0.291],
    )
    collar('Z', [intake, 0.68, -0.239], 0.039, 0.059)
    collar('X', [-1.351, 0.692, -0.331], 0.038, 0.069)
    collar('X', [-1.553, 0.667, -0.314], 0.038, 0.052)
    const valve: XYZ = [-1.199, 0.728, -0.326]
    cyl(steel, valve, 0.028, 0.067)
    cyl(blue, [-1.199, 0.767, -0.326], 0.039, 0.014, 'Y', 32, 0.03)
    cap(-1.199, 0.775, -0.326, 0.021, graphite)
    tube(
      rubber,
      0.005,
      [-1.199, 0.781, -0.326],
      [-1.189, 0.788, -0.309],
      [-1.13, 0.755, -0.259],
      [-1.087, 0.729, -0.216],
    )
    tube(
      rubber,
      0.015,
      [-1.199, 0.733, -0.326],
      [-1.217, 0.717, -0.386],
      [-1.284, 0.641, -0.387],
      [-1.474, 0.57, -0.33],
      [-1.6, 0.551, -0.21],
    )
    tube(
      rubber,
      0.013,
      [-1.266, 0.714, -0.122],
      [-1.266, 0.721, -0.201],
      [-1.282, 0.639, -0.247],
      [-1.472, 0.546, -0.26],
      [-1.601, 0.544, -0.216],
    )
  }
  const steel = material('DSM • Bypass valve', 0xd4c8b9, 0.72, 0.255)
  function hotSide() {
    const tx = -1.655,
      y = 0.526
    // Four visible primaries feed a single compact turbine ahead of the block.
    box(iron, [-1.493, 0.577, 0.075], [0.031, 0.105, 0.395], 0.009)
    for (let i = 0; i < 4; i++) {
      const z = -0.075 + 0.1 * i
      const a = i - 1.5
      const portZ = 0.042 * a + 0.029
      tube(
        header,
        0.022,
        [-1.481, 0.577, z],
        [-1.525, 0.59, z],
        [-1.565, 0.62, z - 0.004],
        [-1.629, 0.652 - 0.008 * i, z - 0.021],
        [-1.683, 0.647 - 0.013 * i, 0.066 * a + 0.039],
        [-1.685, 0.605, portZ],
        [tx, 0.575, portZ],
      )
      cyl(header, [-1.513, 0.586, z], 0.029, 0.01, 'X', 22)
      cyl(header, [-1.499, 0.623, z + 0.037], 0.01, 0.024, 'X', 8)
      for (const off of [-0.004, 0.004]) ring(iron, [-1.545 + off, 0.604, z], 0.0222, 0.002, 'X')
    }
    cyl(turbo, [tx, y, -0.021], 0.05, 0.225, 'Z', 28)
    ring(cartridge, [tx, y, 0.035], 0.062, 0.032, 'Z')
    cyl(iron, [tx, y, 0.047], 0.073, 0.067, 'Z', 30)
    cyl(turbo, [tx, y, 0.105], 0.051, 0.076, 'Z')
    cyl(zinc, [tx, y, 0.119], 0.054, 0.009, 'Z')
    tube(
      header,
      0.046,
      [tx, y, 0.127],
      [-1.673, 0.509, 0.165],
      [-1.681, 0.404, 0.167],
      [-1.644, 0.292, 0.179],
      [-1.401, 0.263, 0.163],
    )
    ring(compressor, [tx, y, -0.101], 0.071, 0.031, 'Z', 36)
    cyl(compressor, [tx, y, -0.094], 0.079, 0.054, 'Z', 32)
    cyl(brushed, [tx, y, -0.143], 0.046, 0.044, 'Z', 28, 0.071)
    ring(iron, [tx, y, -0.071], 0.085, 0.006, 'Z')
    tube(
      brushed,
      0.032,
      [tx - 0.055, 0.555, -0.1],
      [-1.751, 0.569, -0.092],
      [-1.764, 0.477, -0.096],
      [-1.746, 0.324, -0.116],
      [-1.85, 0.274, -0.127],
      [-1.925, 0.271, -0.133],
    )
    tube(
      rubber,
      0.043,
      [tx, y, -0.149],
      [tx - 0.013, y, -0.193],
      [-1.623, y, -0.267],
      [-1.593, y + 0.012, -0.362],
      [-1.592, 0.554, -0.43],
    )
    collar('Z', [-1.658, 0.526, -0.173], 0.043, 0.045)
    for (let i = 0; i < 7; i++) {
      cyl(
        plastic,
        [-1.607 + i * 0.002, 0.531 + i * 0.001, -0.306 - 0.011 * i],
        0.046,
        0.006,
        'Z',
        28,
      )
    }
    const filter: XYZ = [-1.626, 0.572, -0.502]
    cyl(fins, filter, 0.091, 0.168, 'Z', 48, 0.071)
    for (let i = 0; i < 52; i++) {
      const a = (i * 2 * PI) / 52
      tube(
        red,
        0.0026,
        [filter[0] + 0.09 * Math.sin(a), filter[1] + 0.09 * Math.cos(a), -0.586],
        [filter[0] + 0.07 * Math.sin(a), filter[1] + 0.07 * Math.cos(a), -0.418],
      )
    }
    for (const [z, r] of [
      [-0.585, 0.094],
      [-0.42, 0.074],
    ])
      cyl(iron, [filter[0], filter[1], z], r, 0.013, 'Z', 36)
    cyl(brushed, [filter[0], filter[1], -0.4], 0.06, 0.048, 'Z', 28)
    box(rail, [-1.627, 0.632, -0.396], [0.067, 0.026, 0.047], 0.006)
    for (const d of [-1, 1]) stud(-1.627 + 0.021 * d, 0.644, -0.396, 0.004)
    tube(
      rubber,
      0.006,
      [-1.631, 0.642, -0.396],
      [-1.59, 0.658, -0.395],
      [-1.522, 0.667, -0.437],
      [-1.456, 0.665, -0.584],
      [-1.223, 0.685, -0.595],
      [-1.13, 0.662, -0.552],
    )
    const boost = decal('TURBO', '#171f2e', '#fff', 'italic bold 88px Arial')
    box(iron, [-1.552, 0.604, -0.22], [0.079, 0.047, 0.105], 0.009)
    label(-1.552, 0.628, -0.22, 0.081, 0.031, boost)
  }
  function accessories() {
    // Cast alternator with cooling slots and visible windings.
    const x = -1.601,
      y = 0.481,
      z = 0.311
    cyl(copper, [x, y, z], 0.069, 0.097, 'Z', 36)
    for (let j = 0; j < 22; j++) {
      const a = (PI * j) / 11
      box(
        alloy,
        [x + 0.072 * Math.sin(a), y + 0.072 * Math.cos(a), z],
        [0.008, 0.008, 0.099],
        0.002,
      ).rotation.z = -a
    }
    for (const d of [-1, 1]) cyl(alloy, [x, y, z + d * 0.051], 0.078, 0.015, 'Z', 36)
    cyl(iron, [x, y, z + 0.072], 0.047, 0.049, 'Z')
    cyl(alloy, [x, y, z + 0.098], 0.013, 0.013, 'Z', 6)
    for (const offset of [-0.04, 0.04])
      box(
        rubber,
        [x + 0.137, y - 0.052 + offset, z + 0.068],
        [0.298, 0.009, 0.023],
        0.002,
      ).rotation.z = -0.388
    box(plastic, [-1.603, 0.535, 0.274], [0.069, 0.041, 0.049], 0.006)
    for (const d of [-1, 1]) stud(-1.603 + 0.023 * d, 0.556, 0.274, 0.004)
    const tankX = -1.705,
      tankZ = 0.461
    box(tank, [tankX, 0.517, tankZ], [0.163, 0.235, 0.119], 0.024)
    cyl(tank, [tankX, 0.638, tankZ], 0.037, 0.038, 'Y', 25)
    cap(tankX, 0.661, tankZ, 0.039, yellow)
    box(yellow, [tankX, 0.663, tankZ + 0.036], [0.017, 0.006, 0.036], 0.002)
    tube(
      rubber,
      0.011,
      [tankX, 0.629, tankZ],
      [-1.774, 0.609, 0.455],
      [-1.842, 0.629, 0.406],
      [-1.866, 0.596, 0.344],
    )
    cyl(plastic, [-1.735, 0.561, 0.572], 0.053, 0.139)
    cap(-1.735, 0.635, 0.572, 0.049)
    label(-1.735, 0.644, 0.572, 0.066, 0.029, decal('P/S', '#17171a', '#edecef', 'bold 78px Arial'))
    for (const d of [-1, 1]) {
      tube(
        rubber,
        0.009,
        [-1.735, 0.577, 0.572 + d * 0.013],
        [-1.662, 0.574, 0.559 + d * 0.014],
        [-1.639, 0.582, 0.518 + d * 0.011],
        [-1.624, 0.53, 0.432 + d * 0.014],
        [-1.594, 0.418, 0.368 + d * 0.02],
      )
    }
    box(airbox, [-1.417, 0.547, -0.498], [0.148, 0.181, 0.194], 0.018)
    box(plastic, [-1.417, 0.641, -0.498], [0.156, 0.018, 0.206], 0.009)
    for (let i = 0; i < 8; i++)
      box(graphite, [-1.417, 0.652, -0.577 + i * 0.022], [0.121, 0.008, 0.008], 0.003)
    label(
      -1.417,
      0.657,
      -0.496,
      0.115,
      0.038,
      decal('RELAY', '#202428', '#b0b4bedf', 'bold 86px Arial'),
    )
    const hosePos: XYZ = [-1.458, 0.663, -0.202]
    cyl(turbo, hosePos, 0.032, 0.091)
    cap(-1.458, 0.713, -0.202, 0.031, alloy)
    cyl(yellow, [-1.458, 0.723, -0.202], 0.022, 0.005)
    label(-1.458, 0.726, -0.202, 0.039, 0.012, warning)
    tube(
      rubber,
      0.021,
      [-1.458, 0.67, -0.202],
      [-1.488, 0.676, -0.173],
      [-1.576, 0.674, -0.128],
      [-1.719, 0.664, -0.113],
    )
    ring(alloy, [-1.583, 0.673, -0.125], 0.022, 0.003, 'X')
    tube(
      rubber,
      0.016,
      [-1.511, 0.629, 0.253],
      [-1.557, 0.628, 0.274],
      [-1.568, 0.615, 0.394],
      [-1.595, 0.609, 0.512],
      [-1.521, 0.578, 0.571],
    )
    tube(
      rubber,
      0.009,
      [-1.011, 0.696, 0.284],
      [-0.98, 0.673, 0.329],
      [-1.082, 0.661, 0.367],
      [-1.207, 0.652, 0.369],
      [-1.32, 0.669, 0.451],
    )
  }
  function peripherals() {
    // Intake saddle, electrical feed and brackets for the air-flow sensor.
    box(graphite, [-1.638, 0.464, -0.499], [0.239, 0.014, 0.197], 0.006)
    for (const s of [-1, 1]) {
      const x = -1.638 + s * 0.105
      stud(x, 0.476, -0.511)
      tube(iron, 0.008, [x, 0.46, -0.478], [x, 0.406, -0.445], [x, 0.333, -0.399])
    }
    box(rail, [-1.606, 0.561, -0.384], [0.081, 0.056, 0.049], 0.006)
    tube(
      rubber,
      0.012,
      [-1.629, 0.648, -0.388],
      [-1.581, 0.651, -0.422],
      [-1.564, 0.633, -0.502],
      [-1.542, 0.643, -0.582],
      [-1.471, 0.648, -0.577],
      [-1.447, 0.59, -0.559],
    )
    tube(
      seal,
      0.013,
      [-1.474, 0.411, -0.58],
      [-1.489, 0.55, -0.573],
      [-1.509, 0.623, -0.529],
      [-1.496, 0.627, -0.445],
      [-1.475, 0.6, -0.422],
    )
    // Clamp rings at the intercooler connections below the radiator.
    for (const [x, y, z, r] of [
      [-1.936, 0.41, -0.291, 0.038],
      [-1.925, 0.271, -0.133, 0.032],
    ]) {
      cyl(iron, [x, y, z], r + 0.004, 0.04, 'X')
      ring(brushed, [x + 0.017, y, z], r + 0.003, 0.002, 'X')
      cyl(seal, [x - 0.018, y, z], r, 0.009, 'X')
    }
    // Low-pressure hoses and the insulated loom behind the inlet plenum.
    for (let i = 0; i < 3; i++) {
      const delta = 0.017 * i
      tube(
        plastic,
        0.006,
        [-1.04, 0.704, 0.194 + delta],
        [-0.981, 0.705, 0.198 + delta],
        [-0.94, 0.661, 0.162 + delta],
        [-0.937, 0.65, 0.075 + delta],
        [-0.829, 0.617, 0.088 + delta],
        [-0.76, 0.614, 0.067 + delta],
      )
      tube(
        rubber,
        0.006,
        [-0.923, 0.641, -0.374 + delta],
        [-0.877, 0.677, -0.351 + delta],
        [-0.817, 0.718, -0.243 + delta],
        [-0.77, 0.714, -0.189 + delta],
      )
    }
    tube(
      rail,
      0.007,
      [-1.69, 0.537, 0.107],
      [-1.717, 0.605, 0.158],
      [-1.674, 0.628, 0.22],
      [-1.591, 0.604, 0.236],
      [-1.54, 0.568, 0.234],
      [-1.512, 0.533, 0.212],
      [-1.46, 0.526, 0.205],
    )
    cyl(zinc, [-1.706, 0.589, 0.146], 0.012, 0.026, 'Y', 6)
    tube(
      graphite,
      0.012,
      [-1.439, 0.576, 0.244],
      [-1.563, 0.59, 0.31],
      [-1.648, 0.573, 0.4],
      [-1.689, 0.624, 0.398],
      [-1.695, 0.632, 0.45],
    )
    tube(
      rubber,
      0.016,
      [-1.744, 0.589, 0.517],
      [-1.759, 0.637, 0.391],
      [-1.795, 0.626, 0.291],
      [-1.752, 0.586, 0.196],
      [-1.738, 0.539, 0.181],
    )
    for (const z of [0.335, 0.368, 0.398]) ring(iron, [-1.784, 0.636, z], 0.017, 0.003, 'Z', 16)
  }
  shell()
  peripherals()
  radiator()
  baySides()
  inlineFour()
  induction()
  hotSide()
  accessories()
  return (style: Style) => {
    const stock = style === 'plain'
    rockers.color.setHex(stock ? 0x898e96 : style === 'brian' ? 0x104bc2 : 0xcc151e)
    harness.color.setHex(stock ? 0x242327 : style === 'brian' ? 0x1074dc : 0xe52620)
    blue.color.setHex(stock ? 0x28272a : style === 'brian' ? 0x1141cf : 0xba1722)
    for (const m of inscriptions) m.color.setHex(stock ? 0x2a2b2d : 0xf8f8fa)
    rockers.roughness = stock ? 0.508 : 0.296
  }
}
