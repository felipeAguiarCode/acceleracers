import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, spline, mix, mat, patch, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish): void {
  const alloy = mat(0xc0bfb9, 0.5, 0.34),
    iron = mat(0x737574, 0.64, 0.42),
    plastic = mat(0x2d2e31, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xded8be, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xad0715, 0.36, 0.265)
  alloy.name = '13B-REW • cast aluminium'
  iron.name = 'Rotor plates'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'Wiring insulation'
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

  const graphite = mat(0x9f1822, 0.417, 0.251)
  graphite.name = 'VeilSide • tower mounts'
  const airbox = mat(0x36383c, 0.064, 0.519)
  airbox.name = 'Air cleaner housing'
  const turbo = mat(0x96918a, 0.57, 0.32)
  turbo.name = 'Sequential turbo pair'
  const abs = mat(0x9e9d96, 0.61, 0.44)
  abs.name = 'Hydraulic block'
  const rubber = mat(0x17181a, 0.06, 0.58)
  rubber.name = 'Induction hoses'
  const copper = mat(0x864637, 0.6, 0.39)
  copper.name = 'Alternator windings'
  const wheelWell = mat(0x252422, 0.04, 0.74)
  wheelWell.name = 'Heat liner'

  const polished = mat(0xdedee5, 0.799, 0.201)
  polished.name = 'Fortune • polished charge pipes'
  const blue = mat(0x1040c8, 0.143, 0.372)
  blue.name = 'Silicone couplers'
  const anodized = mat(0xdc1926, 0.406, 0.26)
  anodized.name = 'Anodized plugs'
  const carbon = mat(0xffffff, 0.339, 0.364)
  carbon.name = 'Carbon cooling panel'
  carbon.map = tex(128, 128, (c) => {
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 32; j++) {
        c.fillStyle = (i + j) % 4 < 2 ? '#15181e' : '#3e4148'
        c.fillRect(i * 4, j * 4, 4, 4)
      }
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
  carbon.map.repeat.set(19, 19)
  const vsPlaque = mat(0xffffff, 0.22, 0.375)
  vsPlaque.name = 'VeilSide • rotary plate'
  vsPlaque.map = tex(768, 168, (c) => {
    c.fillStyle = '#0b0d12'
    c.fillRect(0, 0, 768, 168)
    c.fillStyle = '#ec2032'
    c.fillRect(17, 12, 9, 144)
    c.fillRect(33, 12, 14, 144)
    c.fillRect(56, 12, 24, 144)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.font = 'italic 900 131px Arial'
    c.fillText('VeilSide', 409, 130, 559)
    c.fillStyle = '#e61823'
    c.fillRect(704, 12, 45, 144)
  })
  function compartment() {
    box(seal, [-1.046, 0.184, 0], [0.962, 0.038, 1.014])
    box(seal, [-1.684, 0.184, 0], [0.33, 0.038, 0.746])
    box(paint, [-0.573, 0.442, 0], [0.032, 0.544, 1.249], 0.009)
    box(dark, [-0.583, 0.712, 0], [0.037, 0.021, 1.207], 0.009)
    box(dark, [-1.823, 0.321, 0], [0.031, 0.29, 0.731])
    box(paint, [-1.798, 0.479, 0], [0.087, 0.035, 0.738], 0.009)
    for (const s of [-1, 1]) {
      const apron = (u: number, v: number) => {
        const x = mix(-1.529, -0.571, u)
        const height = spline(
          [
            [-1.529, 0.568],
            [-1.215, 0.629],
            [-0.88, 0.671],
            [-0.571, 0.692],
          ],
          x,
        )
        const y = mix(0.17, height, Math.sin(v * PI * 0.5))
        const d = Math.hypot((x + 1.212) * 0.92, Math.max(0, y - 0.314))
        const slope = 0.104 + 0.063 * Math.exp(-((d / 0.34) ** 6))
        return V(x, y, s * (0.615 - slope * (1 - v) ** 0.37))
      }
      patch(body, 'Inner fender pressing', paint, 58, 18, apron)
      patch(body, 'Wheel well', wheelWell, 57, 17, (u, v) => apron(u, v).add(V(0, 0, 0.007 * s)))
      patch(body, 'Hood sill', paint, 49, 6, (u, v) =>
        apron(u, 1).add(V(0, 0.001 + 0.002 * v, s * (0.014 - 0.049 * v))),
      )
      for (const t of [0.053, 0.127, 0.64, 0.928]) {
        const p = apron(t, 1)
        stud(p.x, p.y + 0.004, s * 0.59, 0.006)
      }
      box(iron, [-1.183, 0.242, s * 0.278], [1.223, 0.084, 0.111], 0.01)
      box(paint, [-1.511, 0.361, s * 0.481], [0.032, 0.372, 0.27], 0.012)
      box(paint, [-1.669, 0.339, s * 0.352], [0.33, 0.337, 0.041], 0.009)
      const rail = box(paint, [-1.673, 0.521, s * 0.345], [0.329, 0.027, 0.061], 0.005)
      rail.rotation.z = 0.211
      for (const x of [-1.774, -1.549]) {
        cyl(seal, [x, 0.555 + 0.211 * (x + 1.6), s * 0.346], 0.012, 0.012)
        cyl(iron, [x, 0.562 + 0.211 * (x + 1.6), s * 0.346], 0.008, 0.005, 'Y', 6)
      }
      // Strut tower and flange, stamped out of the curved wheel house.
      const z = 0.469 * s,
        x = -1.103
      cyl(paint, [x, 0.431, z], 0.166, 0.365, 'Y', 30, 0.127).scale.z = 0.786
      cyl(paint, [x, 0.593, z], 0.134, 0.072, 'Y', 30, 0.091).scale.z = 0.899
      box(paint, [x, 0.56, 0.56 * s], [0.226, 0.127, 0.114], 0.029)
      for (const i of [-1, 1]) {
        tube(
          paint,
          0.016,
          [x + 0.07 * i, 0.612, s * 0.483],
          [x + 0.101 * i, 0.613, s * 0.519],
          [x + 0.11 * i, 0.615, s * 0.58],
        )
      }
      tube(
        rubber,
        0.011,
        [-0.624, 0.424, s * 0.497],
        [-0.843, 0.419, s * 0.413],
        [-1.11, 0.42, s * 0.316],
        [-1.423, 0.412, s * 0.41],
        [-1.557, 0.384, s * 0.314],
      )
      cyl(graphite, [x, 0.629, z], 0.089, 0.013, 'Y', 28)
      cyl(paint, [x, 0.637, z], 0.061, 0.008, 'Y', 28)
      cap(x, 0.647, z, 0.034, polished)
      cyl(anodized, [x, 0.657, z], 0.021, 0.009, 'Y', 16, 0.018)
      cyl(seal, [x, 0.662, z], 0.009, 0.002, 'Y', 6)
      for (let i = 0; i < 3; i++) {
        const a = ((i - 0.25) * 2 * PI) / 3
        stud(x + 0.072 * Math.cos(a), 0.637, z + 0.071 * s * Math.sin(a), 0.008)
      }
      tube(
        graphite,
        0.014,
        [x - 0.013, 0.627, z],
        [x - 0.044, 0.629, s * 0.434],
        [x - 0.047, 0.641, s * 0.372],
        [x - 0.031, 0.649, s * 0.313],
      )
      box(iron, [x - 0.031, 0.641, s * 0.318], [0.058, 0.022, 0.034], 0.005)
      stud(x - 0.033, 0.654, s * 0.315, 0.009)
      // Headlamp washer reservoirs tucked behind each lamp bucket.
      cyl(tank, [-1.467, 0.434, s * 0.496], 0.042, 0.209)
      cap(-1.467, 0.54, s * 0.496, 0.04)
      tube(
        tank,
        0.012,
        [-1.47, 0.519, s * 0.496],
        [-1.466, 0.552, s * 0.533],
        [-1.448, 0.551, s * 0.595],
      )
      stud(-1.448, 0.562, s * 0.592)
    }
    const plate = decal('MAZDA   •   FD3S', '#8e8a84', '#101113', 'bold 56px Arial')
    patch(body, plate.name, plate, 1, 1, (u, v) =>
      V(-0.59, 0.663 + 0.051 * (v - 0.5), -0.352 + 0.159 * (u - 0.5)),
    )
    for (let j = 0; j < 5; j++) {
      const y = 0.593 + 0.014 * j
      tube(
        j === 3 ? rubber : iron,
        j === 3 ? 0.006 : 0.004,
        [-0.743, 0.552, -0.484],
        [-0.635, y, -0.416],
        [-0.619, y, -0.187],
        [-0.607, y + 0.006, 0.033],
        [-0.617, y, 0.368],
        [-0.715, 0.484, 0.426],
      )
    }
    for (const z of [-0.247, 0.182]) {
      box(dark, [-0.628, 0.625, z], [0.018, 0.088, 0.013], 0.003)
      cyl(zinc, [-0.64, 0.651, z], 0.006, 0.007, 'X', 6)
    }
    tube(
      rubber,
      0.017,
      [-0.627, 0.546, -0.373],
      [-0.645, 0.674, -0.257],
      [-0.649, 0.67, -0.144],
      [-0.645, 0.649, 0.057],
      [-0.649, 0.666, 0.282],
      [-0.767, 0.657, 0.395],
      [-0.817, 0.463, 0.429],
    )
  }
  function strutBar() {
    // A pierced, boxed steel brace. The holes pass through both faces.
    const section = new T.Shape()
    section.moveTo(-0.318, 0)
    section.lineTo(-0.256, -0.025)
    section.lineTo(-0.229, -0.034)
    section.lineTo(0.229, -0.034)
    section.lineTo(0.256, -0.025)
    section.lineTo(0.318, 0)
    section.lineTo(0.298, 0.009)
    section.lineTo(0.228, 0.033)
    section.lineTo(-0.228, 0.033)
    section.lineTo(-0.298, 0.009)
    section.closePath()
    for (const s of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const hole = new T.Path()
        hole.absarc(s * (0.081 + 0.044 * j), 0, 0.011, 0, 2 * PI, true)
        section.holes.push(hole)
      }
    const plate = new T.ExtrudeGeometry(section, {
      depth: 0.009,
      bevelEnabled: true,
      bevelSize: 0.001,
      bevelThickness: 0.001,
      bevelSegments: 1,
      curveSegments: 7,
    })
    const strip = add(body, 'Perforated strut brace', plate, polished, -1.13, 0.652, 0)
    strip.rotation.set(-PI / 2, -PI / 2, 0, 'YXZ')
    for (const s of [-1, 1]) {
      box(iron, [-1.13 + 0.031 * s, 0.651, 0], [0.008, 0.016, 0.465], 0.004)
      tube(
        graphite,
        0.014,
        [-1.13, 0.651, s * 0.242],
        [-1.129, 0.65, s * 0.284],
        [-1.134, 0.645, s * 0.32],
      )
    }
    box(seal, [-1.13, 0.661, 0], [0.039, 0.003, 0.138], 0.001)
    label(-1.13, 0.663, 0, 0.135, 0.035, vsPlaque)
  }
  function electrics() {
    // RHD brake booster, master cylinder and vacuum pipe.
    cyl(rubber, [-0.675, 0.499, -0.369], 0.138, 0.126, 'X', 36)
    cyl(plastic, [-0.664, 0.499, -0.369], 0.144, 0.027, 'X', 36)
    cyl(iron, [-0.814, 0.501, -0.369], 0.032, 0.162, 'X')
    cyl(zinc, [-0.74, 0.501, -0.369], 0.048, 0.02, 'X', 18, 0.04)
    cyl(tank, [-0.819, 0.566, -0.369], 0.053, 0.102, 'Y', 14, 0.049)
    cap(-0.819, 0.621, -0.369, 0.047)
    for (const j of [0, 1]) {
      const x = -0.799 - 0.046 * j
      cyl(zinc, [x, 0.501, -0.409], 0.014, 0.026, 'Z', 6)
      tube(
        iron,
        0.004,
        [x, 0.501, -0.412],
        [x, 0.515, -0.466],
        [x + 0.106, 0.551, -0.498],
        [-0.639, 0.644, -0.452],
        [-0.622, 0.612, -0.34 + j * 0.024],
      )
    }
    tube(
      rubber,
      0.009,
      [-0.718, 0.59, -0.312],
      [-0.714, 0.646, -0.289],
      [-0.741, 0.668, -0.208],
      [-0.797, 0.64, -0.176],
      [-0.838, 0.589, -0.153],
    )
    // ABS lines run forward from the module on the passenger side.
    const x = -0.797,
      z = 0.4
    box(abs, [x, 0.56, z], [0.136, 0.124, 0.122], 0.013)
    box(dark, [x, 0.545, 0.37], [0.139, 0.136, 0.049], 0.007)
    cyl(plastic, [x, 0.524, 0.491], 0.064, 0.082, 'Z')
    for (let i = 0; i < 3; i++) {
      const d = z - 0.016 + i * 0.029
      cyl(zinc, [x - 0.069, 0.58, d], 0.011, 0.024, 'X', 6)
      cyl(iron, [x - 0.085, 0.58, d], 0.008, 0.009, 'X')
      tube(
        iron,
        0.0046,
        [x - 0.084, 0.58, d],
        [x - 0.102, 0.59, d],
        [x - 0.105, 0.658, d - 0.006],
        [x + 0.068, 0.664 + 0.004 * i, d],
        [x + 0.114, 0.643, d + 0.024],
        [x + 0.164, 0.587, d + 0.014],
      )
    }
    tube(
      rubber,
      0.009,
      [-0.643, 0.65, 0.459],
      [-0.701, 0.596, 0.54],
      [-0.841, 0.501, 0.532],
      [-0.95, 0.492, 0.387],
      [-1.146, 0.522, 0.304],
    )
    cyl(iron, [-0.64, 0.594, 0.474], 0.041, 0.149, 'Z')
    cyl(dark, [-0.64, 0.594, 0.552], 0.045, 0.029, 'Z')
    box(plastic, [-0.64, 0.585, 0.414], [0.067, 0.099, 0.03], 0.005)
    // Harness clips, vacuum lines and heater takeoffs inside the scuttle.
    for (const z of [-0.138, 0.115, 0.282]) {
      cyl(seal, [-0.649, 0.669, z], 0.019, 0.014, 'Z')
      cyl(iron, [-0.601, 0.572, z], 0.025, 0.021, 'X')
      tube(
        rubber,
        0.013,
        [-0.591, 0.572, z],
        [-0.652, 0.571, z],
        [-0.703, 0.548, z + 0.047],
        [-0.759, 0.377, z + 0.014],
      )
    }
    tube(
      iron,
      0.012,
      [-0.612, 0.567, -0.167],
      [-0.629, 0.626, -0.163],
      [-0.661, 0.627, -0.141],
      [-0.684, 0.563, -0.134],
      [-0.708, 0.489, -0.13],
    )
    const diag = box(plastic, [-0.666, 0.58, 0.225], [0.082, 0.063, 0.121], 0.011)
    diag.rotation.z = 0.116
    for (const offset of [-0.025, 0, 0.025]) {
      cyl(iron, [-0.721, 0.55, 0.224 + offset], 0.008, 0.04, 'X')
      tube(
        rubber,
        0.006,
        [-0.734, 0.55, 0.224 + offset],
        [-0.766, 0.493, 0.215 + offset],
        [-0.805, 0.457, 0.192 + offset],
      )
    }
    for (let i = 0; i < 3; i++) {
      const x = -0.78 + i * 0.031
      tube(
        rubber,
        0.007,
        [x, 0.551, -0.17],
        [x - 0.01, 0.611, -0.208],
        [x - 0.041, 0.616, -0.227],
        [x - 0.067, 0.593, -0.203],
      )
    }
    tube(
      rubber,
      0.016,
      [-0.641, 0.569, 0.382],
      [-0.719, 0.612, 0.317],
      [-0.835, 0.591, 0.298],
      [-0.932, 0.559, 0.331],
      [-1.066, 0.5, 0.33],
    )
    tube(
      iron,
      0.004,
      [-0.61, 0.618, 0.043],
      [-0.634, 0.634, 0.143],
      [-0.669, 0.632, 0.208],
      [-0.771, 0.591, 0.263],
    )
  }

  function drive(y: number, z: number, r: number) {
    const x = -1.269
    cyl(plastic, [x + 0.009, y, z], r, 0.048, 'X', 24)
    cyl(iron, [x - 0.019, y, z], r * 0.86, 0.011, 'X', 24)
    cyl(seal, [x - 0.025, y, z], r * 0.68, 0.008, 'X', 24)
    cyl(alloy, [x - 0.031, y, z], r * 0.427, 0.009, 'X')
    cyl(zinc, [x - 0.039, y, z], 0.01, 0.012, 'X', 6)
  }
  function rotary() {
    // Slender trochoid cases alternate with the three darker side plates.
    box(iron, [-0.94, 0.231, 0], [0.478, 0.114, 0.276], 0.034)
    for (const i of [-2, -1, 0, 1, 2]) {
      const housing = i % 2 !== 0,
        x = -0.935 + 0.094 * i
      const depth = housing ? 0.116 : 0.072
      const profile = (u: number, v: number) => {
        const a = u * 2 * PI
        return V(
          x + (v - 0.5) * depth,
          0.379 + 0.151 * Math.cos(a) + 0.018 * Math.cos(3 * a),
          0.191 * Math.sin(a) + 0.017 * Math.sin(3 * a),
        )
      }
      patch(body, 'Rotor housing', housing ? alloy : iron, 46, 1, profile)
      for (const side of [0, 1]) {
        patch(body, 'End plate', iron, 46, 1, (u, t) => {
          const p = profile(u, side)
          return p.lerp(V(p.x, 0.379, 0), t)
        })
      }
      if (housing)
        for (const z of [-1, 1]) {
          for (const k of [-1, 0, 1])
            box(iron, [x, 0.375 + 0.037 * k, z * 0.169], [0.089, 0.007, 0.013], 0.002)
        }
    }
    for (const s of [-1, 1]) {
      box(iron, [-0.969, 0.336, 0.215 * s], [0.147, 0.134, 0.202], 0.018)
      cyl(rubber, [-0.979, 0.285, 0.249 * s], 0.053, 0.057)
      cyl(iron, [-0.944, 0.527, s * 0.097], 0.011, 0.402, 'X')
      cyl(iron, [-1.254, 0.469, s * 0.14], 0.023, 0.048, 'X')
      box(plastic, [-1.364, 0.384, s * 0.338], [0.167, 0.061, 0.076], 0.007)
      for (const d of [-0.033, 0.033]) {
        const x = -1.353 + d
        tube(
          rubber,
          0.012,
          [x, 0.516, s * 0.497],
          [x - 0.024, 0.521, s * 0.515],
          [x - 0.033, 0.482, s * 0.513],
          [x - 0.032, 0.43, s * 0.457],
          [x - 0.059, 0.412, s * 0.406],
        )
        box(airbox, [x, 0.508, s * 0.493], [0.031, 0.04, 0.032], 0.005)
      }
      tube(
        iron,
        0.005,
        [-1.49, 0.449, s * 0.469],
        [-1.453, 0.507, s * 0.393],
        [-1.383, 0.508, s * 0.333],
        [-1.318, 0.487, s * 0.301],
        [-1.219, 0.444, s * 0.313],
      )
      for (let i = 0; i < 4; i++)
        tube(
          rubber,
          0.006,
          [-1.07 + 0.077 * i, 0.375, 0.124],
          [-1.04 + 0.082 * i, 0.454, 0.195],
          [-1.01 + 0.052 * i, 0.515, 0.174],
          [-0.89, 0.557, 0.122],
        )
    }
    cyl(iron, [-1.194, 0.398, 0], 0.13, 0.107, 'X')
    cyl(rubber, [-0.943, 0.54, 0], 0.058, 0.361, 'X')
    box(iron, [-0.883, 0.536, -0.027], [0.323, 0.087, 0.151], 0.021)
    // Vented alternator with copper windings and individual cast ribs.
    const x = -1.16,
      y = 0.53,
      z = 0.068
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
      red,
      0.005,
      [x + 0.065, y + 0.07, z + 0.012],
      [-1.105, 0.596, 0.131],
      [-1.137, 0.539, 0.186],
      [-1.272, 0.453, 0.242],
    )
    tube(
      rubber,
      0.006,
      [x + 0.055, y + 0.079, z + 0.012],
      [-1.108, 0.603, 0.139],
      [-1.143, 0.541, 0.185],
      [-1.22, 0.469, 0.22],
    )
    drive(0.373, 0, 0.073)
    drive(y, z, 0.034)
    drive(0.387, 0.226, 0.068)
    drive(0.288, 0.114, 0.041)
    cyl(iron, [-1.159, 0.387, 0.227], 0.074, 0.153, 'X')
    cyl(alloy, [-1.168, 0.387, 0.227], 0.077, 0.073, 'X')
    for (const d of [0, 0.011])
      for (const yz of [
        [
          [0.555, 0.094],
          [0.416, 0.287],
        ],
        [
          [0.394, -0.07],
          [0.542, 0.036],
        ],
        [
          [0.329, -0.058],
          [0.256, 0.091],
        ],
        [
          [0.255, 0.14],
          [0.329, 0.259],
        ],
      ])
        tube(seal, 0.006, [-1.264 + d, yz[0][0], yz[0][1]], [-1.264 + d, yz[1][0], yz[1][1]])
  }
  function turbochargers() {
    for (const x of [-0.804, -1.039]) {
      const z = -0.216,
        y = 0.431
      cyl(iron, [x, y, z], 0.064, 0.157, 'X')
      for (const side of [-1, 1]) {
        const housing = side < 0 ? turbo : iron
        const center = x + 0.054 * side
        add(
          body,
          'Turbo scroll',
          new T.TorusGeometry(0.059, 0.027, 9, 29),
          housing,
          center,
          y,
          z,
        ).rotation.y = PI / 2
        cyl(housing, [center, y, z], 0.044, 0.063, 'X')
      }
      tube(iron, 0.03, [x + 0.043, 0.386, -0.113], [x + 0.047, 0.36, z], [x + 0.056, 0.423, z])
      tube(
        alloy,
        0.031,
        [x - 0.047, 0.44, z - 0.046],
        [x - 0.052, 0.54, z - 0.033],
        [x - 0.054, 0.552, z + 0.043],
        [x - 0.068, 0.569, -0.128],
      )
      cyl(zinc, [x, 0.511, -0.228], 0.022, 0.076, 'X')
      tube(iron, 0.004, [x, 0.515, z], [x - 0.099, 0.512, z - 0.041], [x - 0.134, 0.468, z - 0.067])
    }
    tube(
      iron,
      0.041,
      [-1.041, 0.385, -0.242],
      [-0.907, 0.326, -0.257],
      [-0.746, 0.347, -0.237],
      [-0.676, 0.278, -0.187],
      [-0.578, 0.239, -0.144],
    )
    // Cold feed pipe, crossover and lower hot pipe to the intercooler.
    tube(
      iron,
      0.043,
      [-0.857, 0.433, -0.237],
      [-0.91, 0.499, -0.284],
      [-0.959, 0.58, -0.265],
      [-1.049, 0.57, -0.251],
    )
    tube(rubber, 0.043, [-1.088, 0.44, -0.221], [-1.176, 0.462, -0.211], [-1.185, 0.549, -0.25])
    tube(
      polished,
      0.042,
      [-1.415, 0.516, -0.248],
      [-1.298, 0.534, -0.248],
      [-1.049, 0.57, -0.251],
      [-0.942, 0.583, -0.245],
      [-0.853, 0.583, -0.203],
    )
    for (const x of [-1.29, -1.008]) {
      const y = 0.53 + 0.142 * (x + 1.33)
      cyl(blue, [x, y, -0.249], 0.048, 0.101, 'X', 32).rotation.z += 0.142
      for (const sign of [-1, 1]) {
        const t = 0.036 * sign
        cyl(polished, [x + t, y + 0.142 * t, -0.249], 0.0495, 0.012, 'X', 32).rotation.z += 0.142
        cyl(alloy, [x + t, y + 0.142 * t + 0.049, -0.249], 0.006, 0.027, 'Z')
      }
    }
    for (const x of [-1.35, -1.216, -0.967])
      cyl(
        x < -1.24 ? polished : iron,
        [x, 0.53 + 0.142 * (x + 1.33), -0.248],
        0.045,
        0.015,
        'X',
      ).rotation.z += 0.142
    tube(
      rubber,
      0.022,
      [-1.434, 0.512, -0.162],
      [-1.266, 0.543, -0.158],
      [-1.028, 0.571, -0.18],
      [-0.909, 0.59, -0.178],
      [-0.839, 0.576, -0.125],
    )
    tube(
      plastic,
      0.022,
      [-1.377, 0.47, -0.123],
      [-1.269, 0.526, -0.131],
      [-1.14, 0.474, -0.136],
      [-1.043, 0.489, -0.114],
    )
    for (const z of [-0.159, -0.251])
      cyl(chrome, [-1.369, 0.525, z], z < -0.2 ? 0.045 : 0.025, 0.012, 'X').rotation.z += 0.142
    tube(
      alloy,
      0.041,
      [-0.862, 0.546, -0.138],
      [-1.054, 0.568, -0.161],
      [-1.118, 0.583, -0.141],
      [-1.215, 0.569, -0.076],
      [-1.289, 0.548, -0.048],
    )
    tube(
      polished,
      0.042,
      [-1.283, 0.55, -0.048],
      [-1.349, 0.527, -0.041],
      [-1.39, 0.465, -0.037],
      [-1.429, 0.363, -0.026],
      [-1.538, 0.355, 0.002],
    )
    cyl(blue, [-1.305, 0.538, -0.043], 0.047, 0.09, 'X', 32).rotation.z += 0.32
    for (const sign of [-1, 1])
      cyl(
        polished,
        [-1.305 + sign * 0.029, 0.538 + sign * 0.009, -0.043],
        0.05,
        0.013,
        'X',
        32,
      ).rotation.z += 0.32
    cyl(chrome, [-1.291, 0.547, -0.046], 0.047, 0.024, 'X', 25).rotation.z += 0.32
    cyl(iron, [-1.304, 0.543, -0.043], 0.046, 0.009, 'X', 22).rotation.z += 0.32
  }
  function plenum() {
    // The FD's upper casting has a broad central runner between two raised outer scrolls.
    box(alloy, [-0.868, 0.6, -0.005], [0.247, 0.08, 0.282], 0.039)
    box(alloy, [-0.873, 0.602, 0.074], [0.138, 0.085, 0.116], 0.032)
    for (const s of [-1, 1]) {
      const x = -0.869 + s * 0.101
      tube(
        alloy,
        0.038,
        [x, 0.489, -0.131],
        [x, 0.581, -0.151],
        [x, 0.624, -0.117],
        [x, 0.628, -0.015],
        [x, 0.625, 0.03],
        [-0.869 + s * 0.062, 0.609, 0.081],
        [-0.869 + s * 0.053, 0.608, 0.115],
      )
      tube(
        turbo,
        0.006,
        [x, 0.568, -0.188],
        [x, 0.61, -0.174],
        [x, 0.647, -0.14],
        [x, 0.663, -0.101],
        [x, 0.664, 0.008],
      )
    }
    box(alloy, [-0.87, 0.625, -0.013], [0.095, 0.079, 0.131], 0.035)
    box(alloy, [-0.866, 0.648, -0.018], [0.067, 0.04, 0.107], 0.015)
    label(
      -0.866,
      0.6685,
      -0.018,
      0.083,
      0.029,
      decal('13B-REW', '#991b25', '#fefcf0', 'bold italic 112px Arial'),
    )
    box(alloy, [-0.87, 0.625, -0.122], [0.032, 0.038, 0.112], 0.014)
    stud(-0.87, 0.643, -0.148, 0.007)
    box(alloy, [-0.86, 0.575, -0.116], [0.243, 0.078, 0.092], 0.027)
    for (const x of [-0.776, -0.953]) {
      box(alloy, [x, 0.528, -0.145], [0.03, 0.016, 0.098], 0.005)
      stud(x, 0.537, -0.177)
    }
    // Throttle body, cable quadrant, butterfly return spring and oil filler.
    for (const z of [0.127, 0.198]) {
      box(turbo, [-0.868, 0.602, z], [0.151, 0.098, 0.015], 0.008)
      for (const d of [-1, 1])
        for (const i of [-1, 1]) {
          cyl(zinc, [-0.868 + d * 0.063, 0.603 + i * 0.039, z - 0.007], 0.007, 0.031, 'Z', 6)
        }
    }
    box(alloy, [-0.868, 0.602, 0.167], [0.124, 0.088, 0.068], 0.031)
    cyl(iron, [-0.956, 0.601, 0.156], 0.029, 0.059, 'X')
    cyl(zinc, [-0.988, 0.601, 0.156], 0.022, 0.008, 'X')
    cyl(dark, [-0.994, 0.601, 0.156], 0.011, 0.008, 'X')
    cyl(alloy, [-1, 0.601, 0.156], 0.006, 0.008, 'X', 6)
    for (let i = 0; i < 7; i++)
      cyl(chrome, [-0.981 + i * 0.004, 0.601, 0.156], 0.031, 0.0016, 'X', 18)
    box(plastic, [-1.011, 0.596, -0.014], [0.052, 0.036, 0.196], 0.01)
    tube(
      rubber,
      0.006,
      [-0.751, 0.541, -0.418],
      [-0.821, 0.598, -0.404],
      [-0.972, 0.628, -0.291],
      [-1.014, 0.62, -0.152],
      [-1.016, 0.618, 0.027],
      [-0.977, 0.631, 0.165],
    )
    tube(iron, 0.004, [-1.016, 0.62, 0.087], [-0.968, 0.636, 0.142], [-0.947, 0.605, 0.172])
    for (const z of [-0.171, 0.102]) {
      cyl(zinc, [-1.014, 0.621, z], 0.008, 0.039, 'Z', 6)
    }
    cyl(iron, [-1.021, 0.552, 0.166], 0.029, 0.082)
    cap(-1.021, 0.596, 0.166, 0.042, anodized)
    box(polished, [-1.021, 0.609, 0.166], [0.057, 0.009, 0.019], 0.004).rotation.y = 0.32
    // The return from the intercooler curves around the alternator.
    tube(
      polished,
      0.046,
      [-0.864, 0.598, 0.193],
      [-0.889, 0.593, 0.243],
      [-0.951, 0.585, 0.272],
      [-1.135, 0.568, 0.256],
      [-1.26, 0.541, 0.194],
      [-1.297, 0.529, 0.162],
    )
    tube(
      polished,
      0.047,
      [-1.287, 0.53, 0.17],
      [-1.377, 0.505, 0.097],
      [-1.436, 0.497, 0.064],
      [-1.533, 0.469, 0.047],
    )
    const rib = (x: number, y: number, z: number, m: Surface, t: number, a: number) => {
      cyl(m, [x, y, z], 0.051, t, 'X', 24).quaternion.setFromUnitVectors(
        V(0, 1, 0),
        V(1, 0.254, a).normalize(),
      )
    }
    rib(-1.282, 0.535, 0.177, chrome, 0.017, 0.81)
    for (const x of [-1.324, -1.175]) {
      const y = x < -1.26 ? 0.521 : 0.561
      const z = x < -1.26 ? 0.143 : 0.24
      const angle = x < -1.26 ? 0.78 : 0.441
      rib(x, y, z, blue, 0.094, angle)
      for (const sign of [-1, 1]) {
        const t = 0.028 * sign
        const clampBand = cyl(polished, [x + t, y + 0.23 * t, z + angle * t], 0.053, 0.012, 'X', 32)
        clampBand.quaternion.setFromUnitVectors(V(0, 1, 0), V(1, 0.23, angle).normalize())
        cyl(alloy, [x + t, y + 0.23 * t + 0.052, z + angle * t], 0.006, 0.025, 'Z')
      }
    }
    rib(-1.473, 0.488, 0.053, alloy, 0.015, 0.174)
    rib(-1.489, 0.484, 0.051, iron, 0.008, 0.164)
  }

  function coolant() {
    const warning = mat(0xffffff, 0.16, 0.41)
    warning.name = 'Radiator warnings'
    warning.map = tex(256, 256, (c) => {
      c.fillStyle = '#ffd228'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#131316'
      c.textAlign = 'center'
      c.font = 'bold 31px Arial'
      c.fillText('CAUTION', 128, 72)
      c.font = 'bold 20px Arial'
      c.fillText('NEVER OPEN', 128, 106)
      c.fillText('WHEN HOT', 128, 130)
      c.fillRect(30, 150, 196, 6)
      c.font = 'bold 34px Arial'
      c.fillText('0.9', 128, 195)
    })
    for (const [x, y, z] of [
      [-1.294, 0.581, -0.128],
      [-1.489, 0.541, 0.126],
    ]) {
      cyl(x < -1.4 ? plastic : alloy, [x, y - 0.078, z], 0.026, 0.125)
      cap(x, y, z, 0.032, x < -1.4 ? rubber : alloy)
      cyl(yellow, [x, y + 0.008, z], 0.023, 0.001, 'Y', 24)
      box(alloy, [x, y - 0.008, z], [0.016, 0.012, 0.074], 0.005)
      const pressureLabel = add(
        body,
        'Pressure cap label',
        new T.CircleGeometry(0.023, 32),
        warning,
        x,
        y + 0.009,
        z,
      )
      pressureLabel.rotation.set(-PI / 2, -PI / 2, 0, 'YXZ')
    }
    tube(alloy, 0.012, [-1.287, 0.556, -0.13], [-1.306, 0.556, -0.117], [-1.354, 0.544, -0.106])
    tube(
      rubber,
      0.011,
      [-1.351, 0.545, -0.107],
      [-1.412, 0.512, -0.1],
      [-1.446, 0.487, -0.07],
      [-1.537, 0.451, -0.074],
    )
    tube(
      iron,
      0.005,
      [-1.483, 0.507, 0.129],
      [-1.433, 0.528, 0.172],
      [-1.432, 0.514, 0.263],
      [-1.368, 0.42, 0.337],
    )
    tube(plastic, 0.012, [-1.216, 0.452, 0.268], [-1.185, 0.462, 0.281], [-1.203, 0.544, 0.331])
    cyl(tank, [-1.204, 0.536, 0.33], 0.023, 0.048)
    cap(-1.204, 0.564, 0.33, 0.027)
    // Black-painted intercooler end tank and charge radiator core.
    box(iron, [-1.489, 0.367, 0.027], [0.054, 0.212, 0.232], 0.005)
    for (let i = 0; i < 17; i++)
      box(plastic, [-1.46, 0.363, -0.07 + 0.012 * i], [0.009, 0.175, 0.006], 0.002)
    tube(rubber, 0.034, [-1.548, 0.42, 0.045], [-1.512, 0.47, 0.056], [-1.474, 0.484, 0.055])
    box(rubber, [-1.568, 0.347, 0], [0.102, 0.239, 0.657], 0.009)
    box(airbox, [-1.537, 0.467, 0.032], [0.066, 0.079, 0.267], 0.011)
    for (let i = 0; i < 5; i++)
      box(plastic, [-1.537, 0.488, -0.082 + 0.058 * i], [0.071, 0.042, 0.007], 0.003)
    for (const s of [-1, 1]) {
      const z = s * 0.158
      cyl(seal, [-1.499, 0.335, z], 0.13, 0.047, 'X', 27)
      cyl(iron, [-1.472, 0.335, z], 0.041, 0.042, 'X')
      for (let i = 0; i < 7; i++) {
        const a = (2 * PI * i) / 7
        const blade = box(
          plastic,
          [-1.467, 0.335 + 0.071 * Math.cos(a), z + 0.071 * Math.sin(a)],
          [0.012, 0.109, 0.036],
          0.006,
        )
        blade.rotation.set(a, 0.458, 0)
      }
    }
  }

  function fuseLid(x: number, y: number, z: number, w: number, h: number) {
    const layout = mat(0xffffff, 0.04, 0.486)
    layout.name = 'Fuse map'
    layout.map = tex(224, 448, (c) => {
      c.fillStyle = '#232426'
      c.fillRect(0, 0, 224, 448)
      c.fillStyle = c.strokeStyle = '#acac9e'
      c.lineWidth = 4
      c.textAlign = 'center'
      c.font = 'bold 28px Arial'
      for (let i = 0; i < 5; i++) {
        c.strokeRect(15, 10 + 85 * i, 194, 85)
        c.fillText(
          ['MAIN    60A', 'FAN     40A', 'ABS     60A', 'HEAD   45A', 'EGI      30A'][i],
          112,
          65 + 85 * i,
        )
      }
    })
    box(plastic, [x, y - 0.04, z], [h + 0.017, 0.08, w + 0.014], 0.008)
    label(x, y + 0.001, z, w, h, layout)
  }

  function filterPod() {
    // The pleats are actual tapered ridges so highlights follow the light.
    const mesh = mat(0xe21c29, 0.091, 0.482)
    mesh.name = 'Pleated performance filter'
    const x = -1.413,
      z = -0.248,
      y = 0.505
    const bands = 52
    const pleat = (a: number, t: number) => {
      const radius = mix(0.087, 0.068, t) + 0.005 * Math.cos(bands * a)
      return V(x - 0.143 * t, y - 0.038 * t + radius * Math.cos(a), z + radius * Math.sin(a))
    }
    patch(body, 'Conical air filter', mesh, bands * 3, 5, (u, v) => pleat(2 * PI * u, v))
    for (const t of [0, 1]) {
      const r = mix(0.094, 0.076, t)
      cyl(seal, [x - 0.143 * t, y - 0.038 * t, z], r, 0.018, 'X', 52)
      cyl(polished, [x - 0.143 * t, y - 0.038 * t, z], r + 0.001, 0.012, 'X', 52)
    }
    for (let i = 0; i < 18; i++) {
      const a = (2 * PI * i) / 18
      const pts: XYZ[] = []
      for (let j = 0; j < 5; j++) {
        const t = j / 4
        const r = mix(0.093, 0.074, t)
        pts.push([x - 0.143 * t, y - 0.038 * t + r * Math.cos(a), z + r * Math.sin(a)])
      }
      tube(iron, 0.0014, ...pts)
    }
    cyl(iron, [x - 0.154, y - 0.038, z], 0.058, 0.009, 'X', 36)
    cyl(polished, [x - 0.16, y - 0.038, z], 0.029, 0.006, 'X', 16)
    cyl(anodized, [x - 0.164, y - 0.038, z], 0.011, 0.007, 'X', 6)
    tube(chrome, 0.004, [x, 0.441, -0.31], [x - 0.02, 0.4, -0.333], [x - 0.05, 0.372, -0.333])
  }

  function ancillaries() {
    box(seal, [-1.487, 0.367, 0.263], [0.232, 0.234, 0.168], 0.013)
    box(dark, [-1.494, 0.464, 0.242], [0.154, 0.027, 0.122], 0.007)
    cyl(zinc, [-1.566, 0.471, 0.308], 0.017, 0.034)
    cyl(iron, [-1.411, 0.471, 0.308], 0.017, 0.034)
    box(red, [-1.566, 0.477, 0.308], [0.042, 0.03, 0.042], 0.003)
    box(plastic, [-1.482, 0.479, 0.267], [0.247, 0.061, 0.161], 0.014)
    box(airbox, [-1.487, 0.514, 0.257], [0.224, 0.041, 0.17], 0.009)
    box(airbox, [-1.541, 0.527, 0.256], [0.082, 0.019, 0.153], 0.007).rotation.z = -0.1
    cyl(plastic, [-1.475, 0.534, 0.242], 0.006, 0.003)
    box(airbox, [-1.452, 0.51, 0.252], [0.087, 0.038, 0.216], 0.006)
    fuseLid(-1.394, 0.497, 0.347, 0.037, 0.13)
    fuseLid(-1.232, 0.562, 0.401, 0.064, 0.149)
    tube(
      red,
      0.005,
      [-1.462, 0.451, 0.33],
      [-1.383, 0.471, 0.361],
      [-1.29, 0.463, 0.349],
      [-1.247, 0.466, 0.374],
    )
    tube(rubber, 0.007, [-1.406, 0.457, 0.329], [-1.363, 0.454, 0.244], [-1.209, 0.474, 0.269])
    for (const s of [-1, 1]) {
      const z = 0.449 * s
      box(iron, [-1.318, 0.416, z], [0.152, 0.077, 0.123], 0.01)
      for (let j = 0; j < 3; j++) {
        const x = -1.288 - j * 0.052
        box(plastic, [x, 0.487, z], [0.043, 0.083, 0.067], 0.004)
        box(airbox, [x, 0.51, z + 0.041 * s], [0.031, 0.034, 0.028], 0.004)
        tube(
          rubber,
          0.009,
          [x, 0.507, z + 0.048 * s],
          [x + 0.014, 0.485, z + 0.07 * s],
          [x + 0.02, 0.436, z + 0.066 * s],
          [-1.416, 0.411, 0.39 * s],
        )
      }
    }
    filterPod()
    box(iron, [-1.487, 0.535, 0.253], [0.188, 0.01, 0.118], 0.003)
    box(seal, [-1.487, 0.541, 0.253], [0.18, 0.004, 0.111], 0.002)
    for (const sign of [-1, 1]) {
      cyl(sign === 1 ? anodized : iron, [-1.548, 0.55, 0.251 + sign * 0.034], 0.016, 0.017, 'Y', 18)
      cyl(zinc, [-1.548, 0.56, 0.251 + sign * 0.034], 0.008, 0.006, 'Y', 6)
    }
    label(
      -1.457,
      0.544,
      0.251,
      0.095,
      0.044,
      decal('12V  •  AGM', '#18191b', '#efc53a', 'bold 77px Arial'),
    )
    // Wide shroud over the cross-flow radiator, with an open notch for the latch.
    const perimeter = [
      [-1.832, 0.083],
      [-1.832, 0.154],
      [-1.815, 0.182],
      [-1.596, 0.182],
      [-1.58, 0.171],
      [-1.58, -0.279],
      [-1.601, -0.302],
      [-1.678, -0.302],
      [-1.761, -0.268],
      [-1.822, -0.26],
      [-1.836, -0.209],
      [-1.836, -0.036],
      [-1.762, -0.036],
      [-1.749, -0.024],
      [-1.749, -0.008],
      [-1.762, 0.008],
      [-1.78, 0.008],
      [-1.78, 0.073],
      [-1.832, 0.073],
    ]
    const shape = new T.Shape(perimeter.map(([x, z]) => new T.Vector2(x + 1.704, -z)))
    const tray = new T.ExtrudeGeometry(shape, {
      depth: 0.081,
      steps: 1,
      bevelEnabled: true,
      bevelSize: 0.007,
      bevelThickness: 0.008,
      bevelSegments: 3,
    })
    const obj = add(body, 'Radiator intake shroud', tray, carbon, -1.693, 0.431, 0)
    obj.rotation.set(-PI / 2, 0, 0.155, 'ZXY')
    const surface = (x: number) => 0.523 + 0.156 * (x + 1.693)
    const x = -1.677
    box(iron, [x, surface(x), -0.054], [0.066, 0.005, 0.257], 0.002).rotation.z = 0.155
    patch(body, 'Laser-cut VeilSide panel', vsPlaque, 2, 2, (u, v) => {
      const t = x + 0.054 * (v - 0.5)
      return V(t, surface(t) + 0.0037, -0.054 + 0.238 * (u - 0.5))
    })
    for (const z of [-0.244, 0.14]) {
      for (let i = 0; i < 4; i++) {
        const t = -1.738 + 0.034 * i
        box(seal, [t, surface(t), z], [0.019, 0.003, 0.054], 0.001).rotation.z = 0.155
        box(iron, [t + 0.008, surface(t) + 0.001, z], [0.004, 0.004, 0.055], 0.001).rotation.z =
          0.155
      }
    }
    box(iron, [-1.8, 0.485, 0.026], [0.047, 0.03, 0.068], 0.009)
    box(seal, [-1.8, 0.499, 0.026], [0.027, 0.006, 0.021], 0.002)
    for (const z of [0.049, 0.001]) stud(-1.8, 0.499, z, 0.006)
    cyl(chrome, [-1.793, 0.505, 0.024], 0.004, 0.03, 'Z')
    cyl(alloy, [-1.723, 0.411, 0.274], 0.041, 0.164)
    tube(iron, 0.014, [-1.803, 0.412, 0.274], [-1.761, 0.471, 0.274], [-1.75, 0.476, 0.274])
    box(airbox, [-1.774, 0.481, 0.267], [0.053, 0.025, 0.056], 0.007)
    box(alloy, [-1.718, 0.496, 0.277], [0.049, 0.019, 0.069], 0.004)
    stud(-1.718, 0.505, 0.255)
    tube(
      chrome,
      0.006,
      [-1.72, 0.494, 0.299],
      [-1.704, 0.511, 0.317],
      [-1.653, 0.501, 0.323],
      [-1.637, 0.389, 0.293],
    )
    tube(
      rubber,
      0.009,
      [-1.704, 0.499, 0.27],
      [-1.677, 0.521, 0.311],
      [-1.629, 0.478, 0.317],
      [-1.664, 0.308, 0.301],
    )
  }
  compartment()
  strutBar()
  electrics()
  rotary()
  turbochargers()
  plenum()
  coolant()
  ancillaries()
}
