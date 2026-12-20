import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, spline, mix, mat, patch, type Finish, type XYZ } from './geometry'

export function createEngine(frame: T.Group, { paint, dark, seal, chrome }: Finish): void {
  const body = new T.Group()
  body.name = 'GDB • EJ207'
  // The bay is measured in engine-local coordinates. Its rear bulkhead lines up
  // with the cowl and the turret centres with the front crossmember.
  body.scale.set(0.914, 1.036, 1)
  body.position.set(-0.205, 0.001, 0)
  frame.add(body)
  const alloy = mat(0xc0bfb9, 0.5, 0.34),
    iron = mat(0x737574, 0.64, 0.42),
    plastic = mat(0x2d2e31, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xded8be, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xd31925, 0.23, 0.452)
  alloy.name = 'EJ207 • cast aluminium'
  iron.name = 'EJ207 • opposed heads'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'STI • red intake manifold'
  const blue = mat(0x1940aa, 0.09, 0.33)
  blue.name = 'STI • silicone couplers'
  const cherry = mat(0xe91647, 0.39, 0.31)
  cherry.name = 'STI • cherry mounts'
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
  graphite.name = 'STI • tower brace'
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

  function drive(y: number, z: number, r: number) {
    const x = -1.756
    cyl(plastic, [x + 0.009, y, z], r, 0.048, 'X', 24)
    cyl(iron, [x - 0.019, y, z], r * 0.86, 0.011, 'X', 24)
    cyl(seal, [x - 0.025, y, z], r * 0.68, 0.008, 'X', 24)
    cyl(alloy, [x - 0.031, y, z], r * 0.427, 0.009, 'X')
    cyl(zinc, [x - 0.039, y, z], 0.01, 0.012, 'X', 6)
  }
  function alternator() {
    // Vented alternator with copper windings and individual cast ribs.
    const x = -1.64,
      y = 0.588,
      z = 0.032
    cyl(iron, [x, y, z], 0.07, 0.153, 'X', 29)
    cyl(copper, [x - 0.015, y, z], 0.071, 0.077, 'X', 29)
    for (let k = 0; k < 8; k++)
      cyl(k % 3 ? copper : rubber, [x - 0.058 + 0.01 * k, y, z], 0.072, 0.0028, 'X', 30)
    for (const d of [-0.073, 0.033, 0.064]) cyl(alloy, [x + d, y, z], 0.081, 0.017, 'X', 28)
    cyl(iron, [x - 0.09, y, z], 0.053, 0.03, 'X')
    for (let j = 0; j < 24; j++) {
      const a = (j * PI) / 12
      box(
        alloy,
        [x - 0.015, y + 0.075 * Math.cos(a), z + 0.075 * Math.sin(a)],
        [0.115, 0.011, 0.008],
        0.003,
      ).rotation.x = a
      tube(
        alloy,
        0.0037,
        [x - 0.067, y + 0.08 * Math.cos(a), z + 0.08 * Math.sin(a)],
        [x - 0.091, y + 0.063 * Math.cos(a), z + 0.063 * Math.sin(a)],
        [x - 0.102, y + 0.044 * Math.cos(a), z + 0.044 * Math.sin(a)],
      )
      if (j % 5 === 0)
        cyl(
          zinc,
          [x - 0.089, y + 0.073 * Math.cos(a), z + 0.073 * Math.sin(a)],
          0.005,
          0.018,
          'X',
          6,
        )
    }
    box(plastic, [x + 0.072, y + 0.071, z + 0.011], [0.05, 0.026, 0.043], 0.005)

    tube(
      rubber,
      0.01,
      [-1.572, 0.663, 0.047],
      [-1.611, 0.676, 0.104],
      [-1.621, 0.64, 0.254],
      [-1.68, 0.605, 0.344],
      [-1.685, 0.652, 0.395],
    )
    drive(0.37, 0, 0.082)
    drive(y, z, 0.034)
    for (const side of [-1, 1]) {
      const z = side * 0.18
      drive(0.537, z, 0.069)
      cyl(iron, [-1.643, 0.537, z], 0.072, 0.17, 'X')
      cyl(alloy, [-1.651, 0.537, z], 0.077, 0.083, 'X')
      cyl(chrome, [-1.626, 0.537, z], 0.078, 0.009, 'X')
      for (const d of [-1, 1]) {
        box(alloy, [-1.704, 0.561, z + d * 0.07], [0.041, 0.11, 0.023], 0.009)
        stud(-1.703, 0.617, z + d * 0.07)
      }
      for (const x of [-1.763, -1.749]) {
        tube(seal, 0.008, [x, 0.299, side * 0.043], [x, 0.503, side * 0.241])
        tube(seal, 0.008, [x, 0.605, z], [x, 0.622, 0.032])
      }
    }
    const fairing = [
      [-0.269, 0.565],
      [-0.229, 0.62],
      [-0.167, 0.638],
      [-0.106, 0.639],
      [-0.078, 0.67],
      [0.013, 0.677],
      [0.094, 0.644],
      [0.181, 0.642],
      [0.231, 0.61],
      [0.253, 0.569],
    ]
    patch(body, 'Accessory belt cover', plastic, 61, 16, (u, v) => {
      const z = mix(-0.269, 0.253, u)
      return V(
        -1.738 - 0.065 * Math.sin(PI * 0.5 * v),
        spline(fairing, z) - 0.078 * (1 - Math.cos(PI * 0.5 * v)),
        z,
      )
    })
    for (const z of [-0.169, -0.052, 0.155]) stud(-1.748, spline(fairing, z) - 0.001, z)
  }
  const sti = decal('STI   SUBARU TECNICA', '#24272e', '#f0f2f9', 'italic bold 80px Arial', 512, 80)
  const serial = decal('CBA-GDB', '#c8c9c8', '#28272c', 'bold 82px Arial', 256, 128)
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
      // Front MacPherson turret, circular seat and gusseted brace mount.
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
    label(-0.87, 0.807, 0.145, 0.147, 0.022, sti)
    label(-1.934, 0.628, -0.066, 0.071, 0.035, serial)
    cyl(rubber, [-0.837, 0.552, -0.411], 0.127, 0.125, 'X', 32)
    cyl(iron, [-0.942, 0.576, -0.411], 0.048, 0.131, 'X')
    box(tank, [-0.958, 0.667, -0.411], [0.085, 0.103, 0.09], 0.016)
    cap(-0.958, 0.726, -0.411, 0.037, yellow)
    cyl(iron, [-0.869, 0.643, -0.284], 0.031, 0.11)
    cap(-0.869, 0.71, -0.284, 0.03, yellow)
    cyl(plastic, [-0.969, 0.586, 0.396], 0.057, 0.146)
    for (let i = 0; i < 3; i++) {
      const d = 0.024 * i
      tube(
        rail,
        0.004,
        [-0.95 + d, 0.584, -0.414],
        [-0.97 + d, 0.595, -0.546],
        [-0.897 + d, 0.663, -0.547],
        [-0.797 + d, 0.717, -0.466],
      )
      tube(
        rubber,
        0.006,
        [-0.977 + d, 0.651, 0.401],
        [-0.988 + d, 0.699, 0.388],
        [-1.091, 0.696 + d * 0.6, 0.34],
        [-1.302, 0.651 + d * 0.6, 0.312],
      )
    }
  }

  function boxer() {
    // Opposed heads and split crankcase ahead of the front differential.
    box(iron, [-1.449, 0.273, 0], [0.337, 0.133, 0.267], 0.031)
    box(rubber, [-1.447, 0.223, 0], [0.326, 0.048, 0.25], 0.016)
    cyl(iron, [-1.206, 0.364, 0], 0.154, 0.251, 'X', 32, 0.111)
    cyl(iron, [-0.919, 0.366, 0], 0.11, 0.381, 'X')
    cyl(alloy, [-1.27, 0.364, 0], 0.163, 0.036, 'X', 32)
    box(red, [-1.666, 0.381, 0], [0.09, 0.237, 0.588], 0.023)
    for (const s of [-1, 1]) {
      const stagger = 0.019 * s
      box(alloy, [-1.455 + stagger, 0.382, s * 0.114], [0.314, 0.235, 0.224], 0.018)
      box(iron, [-1.455 + stagger, 0.382, s * 0.233], [0.315, 0.241, 0.021], 0.011)
      box(alloy, [-1.455 + stagger, 0.382, s * 0.284], [0.332, 0.237, 0.115], 0.02)
      box(graphite, [-1.455 + stagger, 0.382, s * 0.35], [0.304, 0.223, 0.057], 0.03)
      for (const y of [0.303, 0.457]) {
        box(alloy, [-1.455 + stagger, y, s * 0.34], [0.312, 0.083, 0.083], 0.028)
        cyl(red, [-1.669, y, 0.254 * s], 0.078, 0.089, 'X', 28)
        cyl(red, [-1.714, y, 0.254 * s], 0.065, 0.01, 'X', 28, 0.074)
        cyl(red, [-1.721, y, 0.254 * s], 0.037, 0.012, 'X', 28, 0.05)
        cyl(iron, [-1.726, y + s * 0.055, 0.306 * s], 0.007, 0.012, 'X', 6)
      }
      for (let i = 0; i < 5; i++) {
        const x = -1.567 + stagger + i * 0.055
        box(iron, [x, 0.501, s * 0.137], [0.009, 0.015, 0.165], 0.004)
        box(rail, [x, 0.5, s * 0.293], [0.01, 0.014, 0.092], 0.005)
      }
      // Two runners per bank. The paired runners run over the fuel rails.
      cyl(rail, [-1.439, 0.557, s * 0.288], 0.013, 0.278, 'X')
      box(red, [-1.438 + stagger, 0.522, s * 0.223], [0.25, 0.048, 0.089], 0.015)
      for (const side of [-1, 1]) {
        const x = -1.436 + stagger + side * 0.074
        const u = -1.39 + side * 0.048
        const w = side < 0 ? 0.666 : 0.684
        tube(
          red,
          0.033,
          [x, 0.491, s * 0.225],
          [x, 0.551, s * 0.218],
          [x, 0.619, s * 0.209],
          [x, w - 0.009, s * 0.172],
          [u, w, s * 0.118],
          [u, 0.658, s * 0.063],
          [u, 0.647, s * 0.039],
        )
        tube(
          red,
          0.004,
          [x, 0.536, s * 0.255],
          [x, 0.599, s * 0.248],
          [x, w + 0.009, s * 0.197],
          [u, w + 0.031, s * 0.127],
          [u, 0.687, s * 0.078],
        )
        cyl(plastic, [x, 0.535, s * 0.274], 0.017, 0.055)
        cyl(rail, [x, 0.556, s * 0.274], 0.015, 0.018)
        box(rubber, [x - 0.016, 0.561, s * 0.3], [0.038, 0.028, 0.043], 0.005)
        cyl(rubber, [x, 0.395, s * 0.377], 0.025, 0.043, 'Z')
        tube(
          iron,
          0.024,
          [x, 0.278, s * 0.256],
          [x, 0.209, s * 0.256],
          [x + 0.023, 0.195, s * 0.191],
          [x + 0.048, 0.204, s * 0.142],
        )
      }
      tube(
        plastic,
        0.008,
        [-1.576, 0.532, s * 0.305],
        [-1.535, 0.581, s * 0.309],
        [-1.378, 0.582, s * 0.31],
        [-1.283, 0.553, s * 0.29],
        [-1.235, 0.492, s * 0.26],
      )
      tube(
        iron,
        0.006,
        [-1.573, 0.57, s * 0.268],
        [-1.546, 0.556, s * 0.285],
        [-1.267, 0.556, s * 0.285],
        [-1.226, 0.619, s * 0.286],
      )
      for (const x of [-1.551, -1.466, -1.315]) stud(x + stagger, 0.546, s * 0.242)
    }
    box(red, [-1.377, 0.64, 0], [0.19, 0.121, 0.195], 0.046)
    box(red, [-1.434, 0.655, 0], [0.086, 0.107, 0.224], 0.027)
    // Coil-on-plug ignition leaves the top of the red plenum exposed.
    for (const s of [-1, 1]) {
      for (const dx of [-0.074, 0.074]) {
        const x = -1.436 + 0.019 * s + dx
        box(plastic, [x, 0.391, 0.396 * s], [0.063, 0.064, 0.039], 0.009)
        box(dark, [x, 0.42, 0.4 * s], [0.028, 0.033, 0.023], 0.004)
        tube(
          rubber,
          0.0058,
          [x, 0.423, 0.403 * s],
          [x, 0.484, 0.395 * s],
          [x - 0.013, 0.543, 0.335 * s],
          [x, 0.575, 0.301 * s],
        )
        box(zinc, [x + 0.008, 0.423, 0.404 * s], [0.004, 0.017, 0.028], 0.002)
        cyl(alloy, [x, 0.39, 0.419 * s], 0.007, 0.005, 'Z', 6)
      }
      tube(
        rail,
        0.007,
        [-1.54, 0.624, 0.235 * s],
        [-1.506, 0.689, 0.203 * s],
        [-1.477, 0.709, 0.1 * s],
        [-1.461, 0.71, 0.058 * s],
      )
      box(red, [-1.428, 0.699, 0.081 * s], [0.126, 0.017, 0.027], 0.005)
      for (const x of [-1.48, -1.37]) stud(x, 0.707, 0.081 * s, 0.005)
    }
    box(red, [-1.439, 0.703, 0], [0.094, 0.019, 0.153], 0.007)
    for (const z of [-0.062, -0.054, 0.054, 0.062])
      box(red, [-1.437, 0.715, z], [0.079, 0.008, 0.004], 0.001)
    const intakeBadge = decal('EJ207', '#282933', '#d5d7e0', 'italic bold 84px Arial')
    box(alloy, [-1.435, 0.715, 0], [0.038, 0.011, 0.096], 0.003)
    label(-1.435, 0.721, 0, 0.09, 0.032, intakeBadge)
    // The front breather runs between the plenum and alternator.
    tube(
      plastic,
      0.013,
      [-1.57, 0.659, -0.206],
      [-1.535, 0.703, -0.152],
      [-1.508, 0.711, 0],
      [-1.532, 0.702, 0.155],
      [-1.557, 0.629, 0.244],
    )
    for (const side of [-1, 1]) {
      cyl(iron, [-1.51, 0.711, 0.04 * side], 0.014, 0.012, 'Z', 22)
      cyl(rubber, [-1.511, 0.711, 0.071 * side], 0.015, 0.029, 'Z', 22)
    }
    cyl(alloy, [-1.292, 0.677, 0], 0.05, 0.114, 'X', 25)
    box(alloy, [-1.326, 0.677, 0], [0.014, 0.091, 0.116], 0.006)
    cyl(blue, [-1.252, 0.68, 0], 0.044, 0.118, 'X', 24)
    for (const i of [-1, 1]) {
      cyl(chrome, [-1.25 + i * 0.036, 0.68, 0], 0.046, 0.012, 'X', 24)
      box(iron, [-1.25 + i * 0.036, 0.727, 0.001], [0.021, 0.013, 0.029], 0.005)
      stud(-1.328, 0.722, 0.043 * i)
    }
    cyl(zinc, [-1.291, 0.68, -0.067], 0.028, 0.039, 'Z', 20)
    for (let j = 0; j < 5; j++) cyl(iron, [-1.291, 0.68, -0.06 - 0.004 * j], 0.029, 0.0015, 'Z', 24)
    cyl(rail, [-1.291, 0.68, -0.088], 0.021, 0.013, 'Z', 20)
    cyl(iron, [-1.291, 0.68, -0.096], 0.009, 0.011, 'Z', 6)
    tube(
      rubber,
      0.004,
      [-1.29, 0.708, -0.078],
      [-1.282, 0.715, -0.148],
      [-1.267, 0.714, -0.206],
      [-1.238, 0.708, -0.263],
      [-1.109, 0.699, -0.348],
      [-0.994, 0.661, -0.334],
      [-0.814, 0.593, -0.295],
    )
    // Belt driven power steering pump and hoses.
    box(iron, [-1.625, 0.624, -0.179], [0.118, 0.088, 0.119], 0.016)
    box(plastic, [-1.633, 0.659, -0.185], [0.104, 0.059, 0.098], 0.009)
    cap(-1.637, 0.697, -0.185, 0.033, zinc)
    for (const a of [-1, 1]) {
      stud(-1.638 + a * 0.043, 0.688, -0.221, 0.004)
      tube(
        rubber,
        0.008,
        [-1.599, 0.617, -0.178 + a * 0.029],
        [-1.598, 0.666, -0.111 + a * 0.02],
        [-1.556, 0.678, -0.066 + a * 0.022],
        [-1.517, 0.611, -0.037 + a * 0.02],
        [-1.571, 0.506, -0.037 + a * 0.019],
      )
    }
    // Oil filler and dipstick above the passenger cam cover.
    cyl(rubber, [-1.548, 0.543, 0.335], 0.028, 0.161)
    cap(-1.548, 0.632, 0.335, 0.038, yellow)
    for (let i = 0; i < 10; i++) {
      const a = PI * 0.2 * i
      cyl(
        yellow,
        [-1.548 + 0.037 * Math.sin(a), 0.634, 0.335 + 0.037 * Math.cos(a)],
        0.006,
        0.011,
        'Y',
        8,
      )
    }
    box(yellow, [-1.548, 0.64, 0.335], [0.021, 0.012, 0.059], 0.004)
    tube(iron, 0.006, [-1.58, 0.291, 0.26], [-1.599, 0.451, 0.289], [-1.617, 0.608, 0.306])
    box(yellow, [-1.617, 0.619, 0.306], [0.038, 0.019, 0.021], 0.007)
    tube(
      alloy,
      0.012,
      [-1.7, 0.558, 0.206],
      [-1.677, 0.633, 0.227],
      [-1.628, 0.661, 0.245],
      [-1.619, 0.664, 0.311],
      [-1.651, 0.672, 0.36],
    )
    tube(
      rubber,
      0.014,
      [-1.651, 0.672, 0.36],
      [-1.726, 0.652, 0.352],
      [-1.817, 0.583, 0.326],
      [-1.871, 0.517, 0.317],
    )
    for (const z of [0.253, 0.288, 0.315]) cyl(chrome, [-1.62, 0.663, z], 0.014, 0.017, 'Z')
  }
  function turbocharger() {
    const x = -1.091,
      y = 0.536,
      z = -0.251
    cyl(iron, [x, y, z], 0.036, 0.204, 'X')
    for (const i of [-1, 1]) {
      const scroll = i < 0 ? turbo : iron
      const middle = x + 0.069 * i
      add(
        body,
        'Turbine volute',
        new T.TorusGeometry(0.061, 0.028, 9, 29),
        scroll,
        middle,
        y,
        z,
      ).rotation.y = PI / 2
      cyl(scroll, [middle, y, z], 0.048, 0.066, 'X')
    }
    tube(
      iron,
      0.035,
      [-1.542, 0.215, 0.166],
      [-1.515, 0.213, 0.002],
      [-1.43, 0.211, -0.172],
      [-1.283, 0.232, -0.232],
      [-1.101, 0.303, -0.259],
      [-1.019, 0.409, -0.296],
      [-1.019, 0.522, -0.31],
    )
    tube(
      iron,
      0.043,
      [-1.026, y, z],
      [-0.935, 0.488, z],
      [-0.864, 0.344, -0.228],
      [-0.773, 0.233, -0.161],
    )
    tube(
      turbo,
      0.031,
      [-1.171, 0.509, -0.31],
      [-1.16, 0.601, -0.307],
      [-1.127, 0.615, -0.256],
      [-1.074, 0.638, -0.173],
    )
    tube(
      rubber,
      0.042,
      [-1.148, 0.536, -0.251],
      [-1.209, 0.562, -0.248],
      [-1.282, 0.618, -0.235],
      [-1.318, 0.648, -0.264],
      [-1.363, 0.641, -0.304],
      [-1.437, 0.618, -0.335],
      [-1.552, 0.627, -0.36],
      [-1.69, 0.626, -0.413],
    )
    for (let i = 0; i < 11; i++) {
      const rib = cyl(
        rubber,
        [-1.548 - 0.01 * i, 0.627, -0.36 - 0.00385 * i],
        0.046,
        0.005,
        'X',
        24,
      )
      rib.rotation.order = 'YXZ'
      rib.rotation.y = -0.37
    }
    for (const x of [-1.667, -1.539]) {
      const band = cyl(rail, [x, 0.627, -0.36 + 0.38 * (x + 1.548)], 0.047, 0.013, 'X', 24)
      band.rotation.order = 'YXZ'
      band.rotation.y = -0.365
    }
    cyl(alloy, [-1.132, 0.607, -0.303], 0.023, 0.086, 'X')
    tube(
      rubber,
      0.008,
      [-1.253, 0.525, -0.231],
      [-1.136, 0.608, -0.277],
      [-1.13, 0.613, -0.335],
      [-1.278, 0.625, -0.385],
    )
  }
  function intercooler() {
    // Air-to-air top mount directly below the scoop. Fin packs sit below the two pressed end tanks.
    const core = mat(0xffffff, 0.45, 0.49)
    core.name = 'STI • top mount intercooler'
    core.map = tex(1024, 512, (c) => {
      c.fillStyle = '#aeafb0'
      c.fillRect(0, 0, 1024, 512)
      for (let i = 0; i < 31; i++) {
        const x = i * 33.03
        c.fillStyle = '#2b2c2e'
        c.fillRect(x, 0, 4, 512)
        c.fillStyle = '#c8c8c2'
        c.fillRect(x + 4, 0, 4, 512)
        for (let y = 0; y < 512; y += 6) {
          c.fillStyle = '#46494a'
          c.fillRect(x + 8, y, 25, 2)
          c.fillStyle = '#9e9e98'
          c.fillRect(x + 8, y + 2, 25, 2)
        }
      }
      // Ink follows the extruded fins rather than floating on a solid label.
      c.save()
      c.translate(512, 250)
      c.transform(1, 0, -0.31, 1, 0, 0)
      c.fillStyle = '#ac1239'
      c.globalAlpha = 0.88
      c.fill(
        new Path2D(
          'M-56 -85H-214Q-271 -85 -271 -35V-18Q-271 15 -228 15H-138V46H-267V89H-121Q-77 89 -77 47V7Q-77 -24 -112 -24H-209V-43H-56Z',
        ),
      )
      c.fill(new Path2D('M-40 -85H140V-42H82V89H18V-42H-40Z'))
      c.fillRect(161, -85, 68, 174)
      c.fillRect(-266, 106, 495, 7)
      c.restore()
      for (let i = 0; i < 31; i++) {
        const x = i * 33.03
        c.fillStyle = '#0407147a'
        c.fillRect(x, 0, 6, 512)
        for (let y = 0; y < 512; y += 6) {
          c.fillStyle = '#15171b38'
          c.fillRect(x + 8, y, 25, 2)
        }
      }
    })
    box(iron, [-1.07, 0.683, 0], [0.217, 0.081, 0.467], 0.008)
    label(-1.07, 0.724, 0, 0.441, 0.21, core)
    for (let i = -15; i <= 15; i++) {
      const z = i * 0.014216
      box(rail, [-1.07, 0.7243, z], [0.214, 0.0021, 0.0013])
      for (const s of [-1, 1]) {
        box(alloy, [-1.07 + 0.102 * s, 0.732, z], [0.013, 0.013, 0.0055])
        box(iron, [-1.07 + 0.1 * s, 0.737, z], [0.008, 0.003, 0.003])
      }
    }
    for (const s of [-1, 1]) {
      const x = -1.07 + 0.122 * s
      box(alloy, [x, 0.684, 0], [0.049, 0.114, 0.452], 0.016)
      box(rail, [x - 0.019 * s, 0.69, 0], [0.008, 0.094, 0.442], 0.003)
      for (const j of [-1, 1]) {
        box(alloy, [x + s * 0.022, 0.69, j * 0.128], [0.01, 0.027, 0.09], 0.005)
        box(iron, [x + s * 0.026, 0.69, j * 0.128], [0.003, 0.017, 0.079], 0.004)
      }
      box(rail, [-1.07, 0.688, s * 0.231], [0.284, 0.07, 0.019], 0.009)
      box(alloy, [-1.07, 0.73, s * 0.231], [0.289, 0.017, 0.031], 0.006)
      for (const k of [-1, 1]) {
        const a = -1.07 + k * 0.121
        cyl(iron, [a, 0.74, s * 0.23], 0.007, 0.003)
        cyl(dark, [a, 0.742, s * 0.23], 0.004, 0.004, 'Y', 6)
      }
      box(alloy, [-1.042, 0.637, s * 0.268], [0.054, 0.021, 0.104], 0.006)
      cyl(rubber, [-1.042, 0.636, s * 0.303], 0.029, 0.049)
      stud(-1.042, 0.666, s * 0.303)
      tube(
        iron,
        0.013,
        [-1.042, 0.623, 0.303 * s],
        [-1.062, 0.576, 0.298 * s],
        [-1.183, 0.501, 0.253 * s],
      )
    }
    const marking = decal('SUBARU    STI', '#333339', '#eceae7', 'italic bold 98px Arial')
    label(-0.946, 0.7418, 0, 0.103, 0.022, marking)
    // Recirculating bypass valve with a turned alloy body, spring cap and return line.
    box(rail, [-1.201, 0.703, 0.179], [0.021, 0.072, 0.088], 0.005)
    cyl(alloy, [-1.232, 0.703, 0.179], 0.037, 0.064, 'X', 32)
    for (const x of [-1.252, -1.245, -1.232]) cyl(iron, [x, 0.703, 0.179], 0.038, 0.003, 'X', 30)
    cyl(alloy, [-1.243, 0.722, 0.179], 0.031, 0.043, 'Y', 26, 0.023)
    cyl(blue, [-1.243, 0.745, 0.179], 0.021, 0.009, 'Y', 26)
    cyl(rail, [-1.243, 0.754, 0.179], 0.009, 0.011, 'Y', 6)
    tube(
      rubber,
      0.004,
      [-1.243, 0.756, 0.179],
      [-1.265, 0.752, 0.158],
      [-1.298, 0.742, 0.094],
      [-1.322, 0.73, 0.057],
    )
    tube(
      rubber,
      0.025,
      [-1.204, 0.685, 0.173],
      [-1.246, 0.681, 0.207],
      [-1.252, 0.666, 0.27],
      [-1.184, 0.631, 0.27],
      [-1.068, 0.561, 0.228],
    )

    tube(
      rubber,
      0.016,
      [-1.207, 0.675, -0.099],
      [-1.241, 0.681, -0.135],
      [-1.257, 0.675, -0.185],
      [-1.234, 0.647, -0.218],
    )
  }

  function baySides() {
    // Passenger side fuse and relay centre alongside the washer bottle.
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
    box(tank, [-1.455, 0.546, 0.44], [0.244, 0.236, 0.156], 0.035)
    box(tank, [-1.438, 0.608, 0.426], [0.206, 0.148, 0.171], 0.039)
    box(tank, [-1.427, 0.578, 0.435], [0.272, 0.01, 0.188], 0.005)
    for (const z of [0.393, 0.484]) {
      box(tank, [-1.331, 0.657, z], [0.083, 0.027, 0.032], 0.009).rotation.z = 0.42
      stud(-1.304, 0.683, z)
    }
    cyl(tank, [-1.404, 0.679, 0.397], 0.04, 0.045)
    cap(-1.404, 0.702, 0.397, 0.039, yellow)
    box(yellow, [-1.445, 0.703, 0.397], [0.022, 0.008, 0.026], 0.004)
    tube(
      tank,
      0.011,
      [-1.406, 0.692, 0.415],
      [-1.46, 0.675, 0.434],
      [-1.55, 0.653, 0.468],
      [-1.555, 0.604, 0.483],
    )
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
    cyl(tank, [-1.872, 0.517, 0.561], 0.024, 0.202)
    cap(-1.872, 0.626, 0.561, 0.029, yellow)
    tube(rubber, 0.01, [-1.874, 0.484, 0.57], [-1.903, 0.449, 0.535], [-1.907, 0.425, 0.452])
    // Intake snorkel and airflow meter to the driver's side.
    box(plastic, [-1.698, 0.526, -0.515], [0.264, 0.185, 0.208], 0.025)
    box(rubber, [-1.698, 0.592, -0.513], [0.273, 0.016, 0.216], 0.006)
    box(airbox, [-1.698, 0.622, -0.511], [0.263, 0.065, 0.214], 0.026)
    box(airbox, [-1.671, 0.646, -0.511], [0.172, 0.038, 0.137], 0.018)
    for (let j = 0; j < 6; j++) {
      const x = -1.738 + 0.025 * j
      box(airbox, [x, 0.664, -0.511], [0.006, 0.01, 0.114], 0.003)
    }
    cyl(rubber, [-1.703, 0.608, -0.419], 0.062, 0.105, 'Z')
    cyl(iron, [-1.696, 0.617, -0.401], 0.061, 0.008, 'Z')
    box(plastic, [-1.708, 0.66, -0.41], [0.072, 0.033, 0.057], 0.008)
    for (const z of [-0.433, -0.39]) stud(-1.705, 0.677, z, 0.004)
    for (const i of [-1, 1]) {
      box(iron, [-1.698 + 0.129 * i, 0.598, -0.486], [0.014, 0.049, 0.021], 0.004)
    }
    box(plastic, [-1.529, 0.607, -0.483], [0.131, 0.137, 0.137], 0.012)
    box(airbox, [-1.529, 0.68, -0.483], [0.14, 0.022, 0.142], 0.009)
    box(plastic, [-1.534, 0.691, -0.492], [0.099, 0.003, 0.089], 0.001)
    tube(
      rubber,
      0.012,
      [-1.69, 0.662, -0.433],
      [-1.682, 0.671, -0.47],
      [-1.634, 0.675, -0.584],
      [-1.571, 0.687, -0.579],
      [-1.391, 0.7, -0.595],
      [-1.358, 0.671, -0.497],
      [-1.361, 0.597, -0.454],
    )
    tube(
      rubber,
      0.007,
      [-1.518, 0.639, -0.431],
      [-1.478, 0.68, -0.417],
      [-1.351, 0.651, -0.421],
      [-1.338, 0.647, -0.35],
      [-1.266, 0.649, -0.272],
      [-1.29, 0.605, -0.25],
    )
    tube(
      rubber,
      0.011,
      [-1.374, 0.594, -0.313],
      [-1.374, 0.655, -0.326],
      [-1.43, 0.643, -0.341],
      [-1.441, 0.68, -0.431],
      [-1.484, 0.698, -0.513],
      [-1.526, 0.647, -0.559],
    )
    box(airbox, [-1.855, 0.575, -0.511], [0.163, 0.09, 0.121], 0.025)
    box(airbox, [-1.882, 0.575, -0.51], [0.087, 0.062, 0.181], 0.017)
    // Coolant expansion header tank and swirl pot.
    box(turbo, [-1.482, 0.6, -0.275], [0.117, 0.139, 0.128], 0.011)
    box(rail, [-1.482, 0.671, -0.275], [0.126, 0.012, 0.137], 0.006)
    for (const i of [-1, 1]) {
      for (const s of [-1, 1]) stud(-1.482 + 0.051 * i, 0.677, -0.275 + 0.057 * s, 0.005)
    }
    cap(-1.477, 0.699, -0.295, 0.031, alloy)
    box(rail, [-1.477, 0.692, -0.295], [0.033, 0.014, 0.079], 0.006)
    cyl(zinc, [-1.477, 0.707, -0.295], 0.024, 0.002, 'Y', 28)
    tube(
      rubber,
      0.011,
      [-1.548, 0.657, -0.272],
      [-1.6, 0.669, -0.274],
      [-1.736, 0.641, -0.282],
      [-1.774, 0.601, -0.224],
      [-1.828, 0.561, -0.219],
    )
    tube(
      rubber,
      0.009,
      [-1.457, 0.683, -0.266],
      [-1.425, 0.684, -0.258],
      [-1.397, 0.664, -0.245],
      [-1.407, 0.62, -0.248],
    )
  }

  function routing() {
    cyl(zinc, [-1.486, 0.633, 0.205], 0.011, 0.017, 'Z', 6)
    box(rail, [-1.486, 0.616, 0.205], [0.024, 0.03, 0.028], 0.005)
    const caution = mat(0xffffff, 0.12, 0.494)
    caution.name = 'Radiator warnings'
    caution.map = tex(256, 256, (c) => {
      c.fillStyle = '#ffbe35'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#1e1219'
      c.textAlign = 'center'
      c.font = 'bold 29px Arial'
      c.fillText('CAUTION', 128, 64)
      c.font = 'bold 19px Arial'
      c.fillText('NEVER OPEN', 128, 97)
      c.fillText('WHEN HOT', 128, 120)
      c.fillRect(28, 134, 200, 4)
      c.font = 'bold 46px Arial'
      c.fillText('0.9', 128, 197)
    })
    add(
      body,
      'Coolant cap marking',
      new T.CircleGeometry(0.0238, 32),
      caution,
      -1.477,
      0.7086,
      -0.295,
    ).rotation.set(-PI / 2, -PI / 2, 0, 'YXZ')
    tube(
      rubber,
      0.012,
      [-1.519, 0.54, 0.086],
      [-1.584, 0.558, 0.107],
      [-1.558, 0.585, 0.172],
      [-1.519, 0.582, 0.267],
      [-1.563, 0.568, 0.294],
    )
    tube(
      iron,
      0.006,
      [-1.516, 0.517, -0.174],
      [-1.549, 0.614, -0.175],
      [-1.541, 0.639, -0.121],
      [-1.53, 0.624, 0.085],
      [-1.53, 0.541, 0.145],
    )
    tube(
      rail,
      0.007,
      [-1.667, 0.598, 0.188],
      [-1.584, 0.638, 0.219],
      [-1.531, 0.637, 0.218],
      [-1.485, 0.634, 0.202],
      [-1.464, 0.608, 0.203],
    )
    tube(
      plastic,
      0.014,
      [-1.628, 0.594, 0.201],
      [-1.567, 0.623, 0.191],
      [-1.555, 0.614, 0.081],
      [-1.553, 0.625, 0.014],
      [-1.559, 0.593, -0.092],
      [-1.601, 0.597, -0.123],
    )
    for (const z of [-0.027, 0.063, 0.114]) {
      cyl(rubber, [-1.553, 0.619, z], 0.017, 0.013, 'Z')
    }
    // Vacuum and heater lines rest against the firewall.
    for (const s of [-1, 1]) {
      tube(
        rubber,
        0.016,
        [-0.773, 0.729, 0.264 * s],
        [-0.83, 0.715, 0.265 * s],
        [-0.917, 0.692, 0.291 * s],
        [-0.987, 0.593, 0.284 * s],
        [-1.073, 0.581, 0.217 * s],
      )
      tube(
        iron,
        0.006,
        [-0.774, 0.719, 0.468 * s],
        [-0.844, 0.714, 0.497 * s],
        [-0.895, 0.691, 0.537 * s],
        [-0.967, 0.616, 0.557 * s],
        [-1.002, 0.596, 0.491 * s],
      )
      tube(
        rubber,
        0.009,
        [-0.925, 0.581, 0.389 * s],
        [-0.948, 0.669, 0.351 * s],
        [-1.009, 0.697, 0.346 * s],
        [-1.167, 0.681, 0.326 * s],
        [-1.275, 0.648, 0.355 * s],
        [-1.298, 0.594, 0.375 * s],
        [-1.297, 0.492, 0.349 * s],
      )
      box(iron, [-1.299, 0.577, 0.367 * s], [0.035, 0.065, 0.038], 0.008)
      box(dark, [-1.299, 0.609, 0.371 * s], [0.042, 0.041, 0.043], 0.007)
      stud(-1.298, 0.631, 0.371 * s)
    }

    box(plastic, [-1.375, 0.689, -0.315], [0.051, 0.014, 0.017], 0.004)
    for (const x of [-1.389, -1.362])
      cyl(rubber, [x, 0.69, -0.314], 0.011, 0.017, 'Z').rotation.x += 0.55
    for (const s of [-1, 1]) {
      if (s > 0)
        cyl(rail, [-1.225, 0.686, s * 0.182], 0.028, 0.011, 'X').rotation.set(
          0,
          0.65 * s,
          -PI / 2,
          'YXZ',
        )
      tube(
        rubber,
        0.007,
        [-1.213, 0.594, 0.288 * s],
        [-1.193, 0.637, 0.303 * s],
        [-1.11, 0.68, 0.341 * s],
        [-1.033, 0.673, 0.359 * s],
        [-0.985, 0.588, 0.394 * s],
      )
    }
    box(rail, [-1.26, 0.678, 0.119], [0.042, 0.072, 0.043], 0.003)
    box(iron, [-1.26, 0.718, 0.119], [0.033, 0.014, 0.039], 0.003)
    stud(-1.261, 0.725, 0.129)
    tube(
      rubber,
      0.006,
      [-1.26, 0.69, 0.14],
      [-1.291, 0.725, 0.144],
      [-1.339, 0.734, 0.121],
      [-1.392, 0.708, 0.052],
    )
    cyl(alloy, [-1.259, 0.674, 0.095], 0.017, 0.025, 'Z')
    cyl(zinc, [-1.259, 0.674, 0.083], 0.017, 0.016, 'Z', 6)
    tube(rubber, 0.013, [-1.243, 0.677, 0.123], [-1.209, 0.672, 0.102], [-1.197, 0.645, 0.104])
    tube(
      plastic,
      0.011,
      [-1.267, 0.667, 0.134],
      [-1.304, 0.679, 0.191],
      [-1.307, 0.69, 0.261],
      [-1.276, 0.65, 0.299],
      [-1.246, 0.588, 0.305],
      [-1.202, 0.535, 0.24],
    )
    for (const z of [0.256, 0.281])
      cyl(rail, [-1.303, 0.682, z], 0.013, 0.011, 'Z').rotation.x += 0.34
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
  function intakeGuide() {
    const inlet = mat(0x1a2028, 0.19, 0.475)
    inlet.name = 'GDB • intake snorkel'
    // Flared bellmouth over the top support tapers into the air cleaner.
    function mouth(u: number, v: number) {
      const t = v * v * (3 - 2 * v)
      const x = -1.976 + 0.199 * v - 0.02 * (1 - u * u) * (1 - v)
      const z = -0.276 - 0.234 * t + (0.135 - 0.083 * t) * u
      const y = 0.645 + 0.044 * Math.sin(PI * v) - 0.023 * t + 0.004 * (1 - u * u)
      return V(x, y, z)
    }
    const shape = (u: number, v: number, side: number) => {
      const p = mouth(u * 2 - 1, v)
      p.y += (0.015 + 0.009 * v) * side
      return p
    }
    for (const s of [-1, 1]) {
      patch(body, 'Cold air duct', inlet, 15, 33, (u, v) => shape(u, v, s))
      patch(body, 'Snorkel wall', inlet, 31, 3, (u, v) => shape((s + 1) / 2, u, 2 * v - 1))
      const flap = mouth(s, 0.06)
      box(inlet, [flap.x, 0.65, flap.z + 0.013 * s], [0.043, 0.016, 0.048], 0.005)
      stud(flap.x, 0.659, flap.z + 0.018 * s, 0.005)
    }
    patch(body, 'Intake throat', seal, 24, 6, (u, v) => shape(u, 0.076, 2 * v - 1))
    for (const u of [0.08, 0.35, 0.65, 0.92]) {
      patch(body, 'Inlet vanes', plastic, 2, 8, (i, j) =>
        shape(u + 0.012 * (i - 0.5), 0, 2 * j - 1),
      )
    }
    for (const v of [0.058, 0.16]) {
      const pts = Array.from({ length: 17 }, (_, j) => shape(j / 16, v, 1))
      trace(body, 'Moulded rib', plastic, 0.002, pts, 6, false, 20)
    }
    // Factory routing clips, service decals and radiator cap.
    box(rail, [-1.855, 0.64, 0.123], [0.03, 0.017, 0.07], 0.006)
    cap(-1.855, 0.658, 0.123, 0.028, alloy)
    const brand = decal('STI', '#151a20', '#ec1553', 'italic 900 101px Arial', 256, 128)
    box(graphite, [-1.853, 0.667, 0.123], [0.018, 0.003, 0.035], 0.001)
    label(-1.853, 0.669, 0.123, 0.034, 0.017, brand)
    const beltBadge = decal('SUBARU  BOXER', '#21242a', '#e7e9ef', 'bold 87px Arial')
    box(plastic, [-1.77, 0.677, 0.006], [0.065, 0.011, 0.137], 0.005)
    label(-1.77, 0.683, 0.006, 0.124, 0.028, beltBadge)
    for (const z of [-0.059, 0.069]) stud(-1.753, 0.682, z, 0.004)
    // Pressure and temperature switch wiring on the driver's side.
    for (const s of [-1, 1]) {
      const x = -1.183 + 0.021 * s
      tube(
        rubber,
        0.005,
        [x, 0.614, -0.428],
        [x - 0.087, 0.678, -0.359],
        [-1.414, 0.715 + 0.014 * s, -0.371],
        [-1.455, 0.675, -0.392],
      )
      box(iron, [-1.317, 0.707 + 0.013 * s, -0.365], [0.009, 0.014, 0.015], 0.002)
    }
  }
  function serviceDetails() {
    const serviceCap = (x: number, y: number, z: number, r: number) => {
      for (let i = 0; i < 14; ++i) {
        const angle = (i * 2 * PI) / 14
        cyl(yellow, [x + r * Math.cos(angle), y, z + r * Math.sin(angle)], 0.0037, 0.011, 'Y', 6)
      }
    }
    serviceCap(-0.958, 0.726, -0.411, 0.0365)
    serviceCap(-1.404, 0.702, 0.397, 0.0385)
    serviceCap(-1.872, 0.626, 0.561, 0.0285)
    const symbol = mat(0xffffff, 0.1, 0.4)
    symbol.name = 'Washer fluid'
    symbol.map = tex(256, 256, (c) => {
      c.fillStyle = '#ffcf06'
      c.fillRect(0, 0, 256, 256)
      c.lineWidth = 13
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.strokeStyle = '#362e22'
      c.stroke(
        new Path2D(
          'M24 108 Q128 42 232 108L196 193Q128 154 60 193ZM128 170L86 87M128 170L170 87M128 124L128 66M128 44L128 34M78 64L69 50M178 64L186 50',
        ),
      )
    })
    add(
      body,
      'Washer cap',
      new T.CircleGeometry(0.028, 28),
      symbol,
      -1.404,
      0.711,
      0.397,
    ).rotation.set(-PI / 2, -PI / 2, 0, 'YXZ')
    // External expansion tank and ECU grounding straps.
    for (const s of [-1, 1]) {
      const z = 0.51 * s
      const xp = -1.27
      box(rail, [xp, 0.719, z + s * 0.039], [0.047, 0.007, 0.034], 0.003).rotation.y = 0.32 * s
      stud(xp, 0.726, z + s * 0.039, 0.006)
      tube(
        graphite,
        0.006,
        [xp, 0.724, z + s * 0.038],
        [-1.321, 0.721, 0.551 * s],
        [-1.316, 0.699, 0.465 * s],
        [-1.295, 0.687, 0.389 * s],
        [-1.32, 0.639, 0.366 * s],
      )
      cyl(alloy, [-1.3, 0.69, 0.413 * s], 0.008, 0.014, 'Z', 16)
    }
    // Radiator seal and painted closure join the headlight mounting shelves.
    for (const s of [-1, 1]) {
      box(paint, [-1.945, 0.612, 0.489 * s], [0.071, 0.023, 0.205], 0.009)
      stud(-1.96, 0.623, 0.543 * s, 0.008)
      stud(-1.96, 0.623, 0.414 * s, 0.006)
      box(rubber, [-1.98, 0.605, 0.461 * s], [0.023, 0.021, 0.232], 0.006)
    }
    box(seal, [-1.99, 0.624, 0], [0.019, 0.019, 0.707], 0.004)
    for (const s of [-1, 1]) {
      box(iron, [-1.949, 0.612, 0.363 * s], [0.066, 0.019, 0.044], 0.004)
      box(dark, [-1.958, 0.623, 0.363 * s], [0.031, 0.007, 0.015], 0.003)
    }
  }
  shell()
  boxer()
  alternator()
  turbocharger()
  intercooler()
  baySides()
  radiator()
  routing()
  intakeGuide()
  serviceDetails()
}
