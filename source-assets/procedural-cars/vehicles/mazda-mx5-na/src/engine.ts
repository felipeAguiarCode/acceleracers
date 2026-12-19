import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, mix, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

// Tools shared between the two compartments. Distances in metres.
export function mechanical(body: T.Group) {
  function finish(name: string, color: number, metal: number, rough: number) {
    const m = mat(color, metal, rough)
    m.name = name
    return m
  }
  const iron = finish('NA • gunmetal', 0x535358, 0.58, 0.41)
  const zinc = finish('NA • plated fasteners', 0xbdaf8c, 0.64, 0.34)
  const alloy = finish('NA • cast aluminium', 0xa9abac, 0.6, 0.36)
  const yellow = finish('NA • dipstick', 0xffbf00, 0.19, 0.24)
  const rubber = finish('NA • rubber lines', 0x1e2024, 0.06, 0.59)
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
  function ring(m: Surface, p: XYZ, r: number, t: number, axis = 'Y') {
    const part = add(body, m.name, new T.TorusGeometry(r, t, 6, 24), m, ...p)
    if (axis === 'Y') part.rotation.x = PI * 0.5
    if (axis === 'X') part.rotation.y = PI * 0.5
    return part
  }

  function label(
    name: string,
    text: string,
    p: XYZ,
    w: number,
    h: number,
    ink = '#1a1a1c',
    back = '',
    rotation = 0,
  ) {
    const m = finish(name, 0xffffff, 0.19, 0.41)
    m.map = tex(768, 128, (c) => {
      if (back) {
        c.fillStyle = back
        c.fillRect(0, 0, 768, 128)
      }
      c.font = 'bold 110px Arial, sans-serif'
      c.textAlign = 'center'
      c.fillStyle = ink
      c.translate(384, 0)
      c.scale(717 / c.measureText(text).width, 1)
      c.fillText(text, 0, 103)
    })
    m.alphaTest = 0.35
    const tag = add(body, name, new T.PlaneGeometry(w, h), m, ...p)
    tag.rotation.set(-PI / 2, rotation, 0, 'YXZ')
    return m
  }
  return { box, cyl, tube, ring, stud, finish, iron, zinc, alloy, yellow, rubber, label }
}

type Tools = ReturnType<typeof mechanical>
const SIDES = [-1, 1]

// The wheelhouses narrow the lower tray, leaving the two suspension towers in view.
function bay(body: T.Group, t: Tools, { seal, dark, paint }: Finish) {
  const { box, cyl, tube, stud, ring, iron, zinc, rubber, alloy } = t
  box(seal, [-0.952, 0.207, 0], [1.032, 0.031, 1.002])
  box(dark, [-0.468, 0.43, 0], [0.047, 0.456, 0.99])
  box(paint, [-0.468, 0.681, 0], [0.041, 0.122, 0.996], 0.011)
  box(dark, [-0.469, 0.741, 0], [0.042, 0.013, 0.951], 0.006)
  box(seal, [-1.451, 0.414, 0], [0.025, 0.41, 1.008])
  // Scuttle and brake pipes
  for (let i = 0; i < 3; i++)
    tube(
      i === 0 ? rubber : alloy,
      0.003,
      [-0.581, 0.565, -0.359],
      [-0.494, 0.677, -0.324],
      [-0.498, 0.69 + 0.008 * i, -0.219],
      [-0.499, 0.697 + 0.008 * i, 0.222],
      [-0.522, 0.681, 0.324],
      [-0.594, 0.618, 0.35 + 0.008 * i],
    )
  for (const z of [-0.317, -0.198, 0.03, 0.193, 0.303])
    box(iron, [-0.5, 0.698, z], [0.011, 0.035, 0.012], 0.004)
  for (const s of SIDES) {
    patch(
      body,
      'NA • inner wing',
      paint,
      26,
      8,
      (u, v) => {
        const x = mix(-1.472, -0.441, u)
        return V(x, mix(0.199, 0.641 + 0.099 * u, v), s * (0.46 + 0.019 * v))
      },
      s < 0,
    )
    patch(
      body,
      'NA • upper seam',
      paint,
      26,
      4,
      (u, v) =>
        V(mix(-1.472, -0.441, u), 0.641 + 0.099 * u - 0.007 * (1 - v), s * (0.477 + 0.035 * v)),
      s > 0,
    )
    box(paint, [-1.13, 0.384, 0.426 * s], [0.597, 0.32, 0.145], 0.049)
    box(paint, [-0.651, 0.391, 0.421 * s], [0.33, 0.294, 0.129], 0.044)
    cyl(paint, [-1.067, 0.52, 0.399 * s], 0.127, 0.175, 'Y', 30, 0.086)
    cyl(paint, [-1.067, 0.604, 0.399 * s], 0.08, 0.026, 'Y', 30)
    ring(paint, [-1.067, 0.616, 0.399 * s], 0.073, 0.006)
    cyl(iron, [-1.067, 0.62, 0.399 * s], 0.035, 0.012, 'Y', 24)
    cyl(rubber, [-1.067, 0.627, 0.399 * s], 0.031, 0.013, 'Y', 24, 0.023)
    stud(-1.067, 0.635, 0.399 * s, 0.011)
    for (const d of [-1, 1]) stud(-1.067 + 0.047 * d, 0.619, 0.399 * s + 0.019 * d, 0.008)
    tube(
      rubber,
      0.009,
      [-1.426, 0.53, 0.423 * s],
      [-1.329, 0.555, 0.466 * s],
      [-1.103, 0.593, 0.46 * s],
      [-0.853, 0.567, 0.431 * s],
      [-0.658, 0.583, 0.427 * s],
      [-0.512, 0.596, 0.432 * s],
    )
    for (const x of [-1.27, -1.202]) cyl(zinc, [x, 0.567, s * 0.46], 0.011, 0.008, 'X')
    box(iron, [-1.225, 0.388, s * 0.361], [0.341, 0.115, 0.069], 0.015)
  }
  // Brake booster, master cylinder and clutch
  cyl(rubber, [-0.516, 0.6, 0.33], 0.094, 0.084, 'X', 30)
  cyl(dark, [-0.558, 0.6, 0.33], 0.087, 0.018, 'X', 28, 0.067)
  cyl(alloy, [-0.615, 0.6, 0.33], 0.022, 0.154, 'X')
  box(iron, [-0.66, 0.593, 0.33], [0.076, 0.047, 0.041], 0.008)
  for (let i = 0; i < 2; i++) {
    cyl(zinc, [-0.671 + 0.029 * i, 0.592, 0.305], 0.007, 0.028, 'Z', 6)
    tube(
      alloy,
      0.0025,
      [-0.671 + 0.029 * i, 0.592, 0.301],
      [-0.67, 0.592, 0.255],
      [-0.63, 0.583, 0.228],
      [-0.6, 0.577, 0.194 + 0.012 * i],
      [-0.51, 0.667, 0.229 + 0.013 * i],
    )
  }
}

function motor(body: T.Group, t: Tools, { seal, chrome, dark }: Finish) {
  const { box, cyl, tube, label, stud, finish, ring, rubber, iron, zinc, alloy, yellow } = t
  const head = finish('B6-ZE • cam cover', 0xc6c3b9, 0.48, 0.393)
  const red = finish('B6-ZE • ignition leads', 0xe10b0b, 0.08, 0.34)
  const heat = finish('NA • exhaust heat shield', 0x978d7a, 0.49, 0.49)
  const injector = finish('NA • injector connectors', 0x398576, 0.08, 0.44)
  const centers = [-1.049, -0.941, -0.833, -0.725]
  box(iron, [-0.888, 0.388, 0], [0.522, 0.327, 0.228], 0.031)
  box(dark, [-0.884, 0.485, 0], [0.461, 0.052, 0.252], 0.006)
  box(alloy, [-0.886, 0.547, 0], [0.476, 0.089, 0.257], 0.015)
  box(dark, [-0.886, 0.59, 0], [0.466, 0.01, 0.252], 0.004)
  box(head, [-0.886, 0.609, 0], [0.467, 0.034, 0.256], 0.008)
  box(iron, [-0.88, 0.625, 0], [0.383, 0.007, 0.063], 0.003)
  box(rubber, [-1.129, 0.502, 0], [0.076, 0.234, 0.241], 0.029)
  for (const s of SIDES) {
    // Two longitudinal cam lobes bridge the plug well.
    box(head, [-0.883, 0.626, 0.077 * s], [0.46, 0.066, 0.089], 0.029)
    cyl(head, [-0.891, 0.618, 0.077 * s], 0.044, 0.447, 'X', 24)
    box(head, [-0.882, 0.653, 0.077 * s], [0.407, 0.021, 0.054], 0.008)
    cyl(iron, [-0.636, 0.616, 0.077 * s], 0.043, 0.053, 'X')
    cyl(head, [-1.132, 0.608, 0.077 * s], 0.044, 0.053, 'X', 24, 0.045)
    cyl(alloy, [-1.159, 0.608, 0.077 * s], 0.035, 0.009, 'X', 24, 0.035)
    for (const x of [-1.093, -0.983, -0.887, -0.771, -0.676]) {
      cyl(head, [x, 0.613, s * 0.122], 0.013, 0.048)
      stud(x, 0.636, s * 0.122, 0.0063)
    }
    stud(-1.144, 0.573, s * 0.119, 0.006)
    stud(-0.674, 0.628, s * 0.02, 0.006)
    stud(-1.09, 0.628, s * 0.02, 0.006)
  }
  box(head, [-1.114, 0.632, 0], [0.057, 0.067, 0.265], 0.021)
  box(head, [-0.666, 0.632, 0], [0.029, 0.062, 0.177], 0.013)
  cyl(head, [-1.021, 0.656, 0.077], 0.034, 0.023, 'Y', 24)
  cyl(rubber, [-1.021, 0.674, 0.077], 0.031, 0.014, 'Y', 14)
  ring(iron, [-1.021, 0.683, 0.077], 0.023, 0.0018)
  box(dark, [-1.021, 0.686, 0.077], [0.044, 0.007, 0.013], 0.004)
  label(
    'B6-ZE • raised cast letters',
    'DOHC 16-VALVE',
    [-0.887, 0.664, -0.077],
    0.271,
    0.034,
    '#4d4842',
  )
  label('B6-ZE • Mazda script', 'mazda', [-0.856, 0.664, 0.077], 0.144, 0.042, '#4d4842')
  // Coil pack mounted on the bulkhead side of the head.
  box(dark, [-0.59, 0.602, 0], [0.085, 0.081, 0.191], 0.013)
  for (const s of SIDES) box(iron, [-0.595, 0.625, s * 0.048], [0.087, 0.02, 0.09], 0.005)
  for (const [i, x] of centers.entries()) {
    const z = i * 0.009 - 0.0135,
      lane = ([1, 3, 0, 2][i] - 0.5) * 0.036 - 0.036
    cyl(iron, [x, 0.631, 0], 0.021, 0.01)
    cyl(dark, [x, 0.643, 0], 0.017, 0.021)
    cyl(rubber, [x, 0.656, 0], 0.012, 0.009)
    cyl(dark, [-0.596, 0.646, lane], 0.014, 0.036)
    cyl(rubber, [-0.596, 0.664, lane], 0.012, 0.009)
    const y = 0.658 + 0.002 * i
    tube(
      red,
      0.00425,
      [x, 0.654, 0],
      [x + 0.01, y + 0.007, z * 0.38],
      [x + 0.049, y, z],
      [(x - 0.668) / 2, y, z],
      [-0.664, 0.677 + (i === 2 ? 0.011 : 0), z],
      [-0.634, 0.692 - (i % 2) * 0.008, lane * 0.71],
      [-0.598, 0.683, lane],
      [-0.596, 0.66, lane],
    )
    // Aluminium intake tubes and throttle rail on the passenger side
    tube(alloy, 0.025, [x, 0.525, -0.104], [x, 0.559, -0.176], [x, 0.594, -0.254], [x, 0.605, -0.212])
    cyl(iron, [x, 0.541, -0.133], 0.027, 0.015, 'Z')
    cyl(zinc, [x, 0.569, -0.173], 0.01, 0.051)
    box(injector, [x, 0.584, -0.18], [0.019, 0.025, 0.025], 0.004)
    tube(rubber, 0.004, [x, 0.584, -0.177], [x - 0.011, 0.608, -0.176], [x + 0.023, 0.601, -0.151])
    tube(
      heat,
      0.023,
      [x, 0.526, 0.118],
      [x, 0.516, 0.182],
      [(x - 0.85) / 2, 0.431, 0.235],
      [-0.794, 0.325, 0.23],
    )
  }
  box(iron, [-0.788, 0.658, 0], [0.015, 0.008, 0.043], 0.003)
  box(iron, [-0.893, 0.655, -0.007], [0.015, 0.008, 0.034], 0.003)
  cyl(alloy, [-0.873, 0.595, -0.208], 0.044, 0.469, 'X', 28)
  box(alloy, [-0.878, 0.568, -0.217], [0.384, 0.075, 0.056], 0.017)
  cyl(zinc, [-0.892, 0.601, -0.15], 0.008, 0.456, 'X')
  cyl(rubber, [-0.883, 0.588, -0.162], 0.009, 0.464, 'X')
  for (const x of [-0.779, -0.974]) {
    cyl(iron, [x, 0.595, -0.208], 0.046, 0.013, 'X', 24)
    box(alloy, [x, 0.625, -0.201], [0.022, 0.027, 0.108], 0.007)
    stud(x, 0.635, -0.172, 0.006)
  }
  cyl(iron, [-1.129, 0.595, -0.208], 0.044, 0.063, 'X', 24)
  box(alloy, [-1.127, 0.588, -0.196], [0.064, 0.064, 0.126], 0.006)
  cyl(zinc, [-1.133, 0.618, -0.255], 0.022, 0.027)
  cyl(iron, [-1.133, 0.633, -0.255], 0.013, 0.003)
  // Exhaust shroud and raised caution mark
  patch(
    body,
    'B6-ZE • heat shroud',
    heat,
    23,
    21,
    (u, v) => {
      const angle = 1.36 * 0.5 * PI * v
      const trim = Math.sin(PI * u)
      return V(
        mix(-1.063, -0.683, u),
        0.491 + (0.103 + 0.02 * trim) * Math.cos(angle),
        0.122 + (0.092 + 0.029 * trim) * Math.sin(angle),
      )
    },
    true,
  )
  box(heat, [-0.882, 0.592, 0.193], [0.068, 0.012, 0.065], 0.009).rotation.x = 0.55
  for (let i = 0; i < 3; i++) {
    const x = -0.9 + i * 0.018
    tube(
      iron,
      0.002,
      [x, 0.589, 0.217],
      [x + 0.004, 0.598, 0.205],
      [x - 0.004, 0.601, 0.193],
      [x, 0.609, 0.181],
    )
  }
  for (const x of [-1.011, -0.892, -0.729]) stud(x, 0.594, 0.14, 0.007)
  // Yellow oil dipstick and plumbed cam ventilation line.
  tube(zinc, 0.004, [-0.687, 0.431, 0.138], [-0.703, 0.578, 0.126], [-0.708, 0.643, 0.13])
  ring(yellow, [-0.708, 0.658, 0.13], 0.013, 0.0045, 'Z')
  cyl(yellow, [-0.708, 0.64, 0.13], 0.006, 0.022)
  tube(
    chrome,
    0.005,
    [-1.007, 0.626, 0.117],
    [-1.025, 0.622, 0.144],
    [-1.15, 0.598, 0.153],
    [-1.186, 0.601, 0.122],
    [-1.183, 0.594, -0.019],
    [-1.18, 0.578, -0.082],
    [-1.224, 0.564, -0.126],
  )
  tube(rubber, 0.008, [-0.853, 0.635, -0.119], [-0.848, 0.659, -0.152], [-0.896, 0.627, -0.198])
  for (const x of [-1.153, -1.161]) cyl(dark, [x, 0.598, 0.153], 0.01, 0.006, 'X')
  // Front crank pulley and ribbed belt
  for (const [y, z, r] of [
    [0.348, 0, 0.087],
    [0.454, -0.173, 0.048],
    [0.469, 0.169, 0.046],
  ]) {
    cyl(alloy, [-1.154, y, z], r * 1.24, 0.088, 'X')
    cyl(iron, [-1.197, y, z], r, 0.026, 'X')
    cyl(seal, [-1.202, y, z], r + 0.003, 0.014, 'X')
    cyl(zinc, [-1.216, y, z], r * 0.29, 0.016, 'X', 6)
  }
  box(dark, [-1.202, 0.51, 0], [0.015, 0.007, 0.355]).rotation.x = -0.047
}
function ancillaries(t: Tools, { seal, dark, chrome }: Finish) {
  const { box, cyl, tube, ring, label, stud, finish, zinc, iron, alloy, rubber, yellow } = t
  const nylon = finish('NA • expansion tank', 0xd8d5b5, 0.016, 0.362)
  const green = finish('NA • wash bottle', 0xb0d2c0, 0.016, 0.395)
  const blue = finish('NA • cable band', 0x117fb5, 0.16, 0.42)
  const duct = finish('NA • air inlet', 0x25262a, 0.13, 0.336)
  // Stock cast metering chamber over the fluted black air box.
  box(dark, [-0.959, 0.475, 0.306], [0.326, 0.139, 0.195], 0.018)
  box(seal, [-0.959, 0.543, 0.302], [0.342, 0.009, 0.208], 0.005)
  box(duct, [-0.955, 0.57, 0.305], [0.323, 0.05, 0.197], 0.013)
  for (let i = 0; i < 13; i++)
    box(rubber, [-1.094 + 0.023 * i, 0.597, 0.302], [0.009, 0.013, 0.191], 0.004)
  for (const x of [-1.071, -0.876, -0.822]) {
    box(zinc, [x, 0.546, 0.402], [0.017, 0.05, 0.009], 0.004)
    box(iron, [x, 0.551, 0.408], [0.023, 0.011, 0.005], 0.002)
  }
  box(alloy, [-0.984, 0.61, 0.29], [0.155, 0.05, 0.135], 0.012)
  cyl(alloy, [-1.029, 0.611, 0.29], 0.062, 0.051, 'Y', 31)
  cyl(iron, [-1.029, 0.639, 0.29], 0.048, 0.006, 'Y', 31)
  box(iron, [-0.986, 0.639, 0.269], [0.102, 0.011, 0.063], 0.006)
  cyl(duct, [-1.029, 0.643, 0.29], 0.044, 0.009, 'Y', 31)
  box(duct, [-0.986, 0.644, 0.267], [0.1, 0.009, 0.052], 0.003)
  box(seal, [-0.971, 0.639, 0.212], [0.083, 0.028, 0.027], 0.004)
  label('NA • fuel injection', 'E G I', [-1.031, 0.649, 0.29], 0.049, 0.018, '#8a8a7d')
  tube(
    rubber,
    0.009,
    [-0.956, 0.64, 0.209],
    [-0.88, 0.634, 0.222],
    [-0.822, 0.623, 0.265],
    [-0.797, 0.613, 0.333],
    [-0.796, 0.592, 0.417],
    [-0.721, 0.552, 0.441],
  )
  cyl(alloy, [-1.098, 0.59, 0.288], 0.044, 0.082, 'X', 24)
  tube(
    duct,
    0.041,
    [-1.115, 0.59, 0.288],
    [-1.19, 0.584, 0.288],
    [-1.253, 0.57, 0.285],
    [-1.286, 0.558, 0.247],
    [-1.293, 0.544, 0.158],
    [-1.293, 0.54, 0.084],
  )
  cyl(chrome, [-1.154, 0.587, 0.288], 0.042, 0.016, 'X', 32)
  cyl(zinc, [-1.154, 0.626, 0.313], 0.006, 0.025, 'Z', 12)
  // Bellows and resonator across the front of the transverse radiator.
  cyl(dark, [-1.293, 0.54, -0.003], 0.035, 0.356, 'Z', 25)
  for (let i = 0; i < 9; i++) cyl(duct, [-1.293, 0.54, 0.053 + 0.01 * i], 0.039, 0.006, 'Z', 26)
  box(dark, [-1.283, 0.49, -0.033], [0.076, 0.1, 0.172], 0.016)
  tube(
    duct,
    0.034,
    [-1.293, 0.54, -0.131],
    [-1.288, 0.547, -0.175],
    [-1.247, 0.563, -0.208],
    [-1.177, 0.596, -0.208],
    [-1.14, 0.595, -0.208],
  )
  cyl(chrome, [-1.169, 0.595, -0.208], 0.038, 0.014, 'X', 24)
  box(alloy, [-1.17, 0.634, -0.198], [0.012, 0.012, 0.027], 0.005)
  tube(
    rubber,
    0.011,
    [-1.131, 0.586, -0.164],
    [-1.145, 0.601, -0.144],
    [-1.247, 0.561, -0.128],
    [-1.263, 0.54, -0.103],
  )
  // Thermal bypass, radiator fans and cap.
  box(dark, [-1.412, 0.427, 0], [0.049, 0.337, 0.71], 0.015)
  box(duct, [-1.404, 0.569, 0], [0.059, 0.07, 0.737], 0.013)
  for (const s of SIDES) {
    cyl(seal, [-1.364, 0.409, 0.151 * s], 0.147, 0.073, 'X', 32)
    cyl(iron, [-1.329, 0.409, 0.151 * s], 0.071, 0.041, 'X', 24)
    for (let j = 0; j < 6; j++) {
      const a = (PI * j) / 3
      box(
        dark,
        [-1.316, 0.409 + 0.093 * Math.cos(a), 0.151 * s + 0.093 * Math.sin(a)],
        [0.021, 0.117, 0.027],
        0.008,
      ).rotation.x = a
    }
    box(iron, [-1.407, 0.606, s * 0.307], [0.095, 0.012, 0.055], 0.006)
    stud(-1.418, 0.613, 0.307 * s, 0.01)
  }
  tube(
    duct,
    0.023,
    [-1.391, 0.563, -0.191],
    [-1.359, 0.576, -0.191],
    [-1.302, 0.603, -0.163],
    [-1.256, 0.603, -0.069],
    [-1.217, 0.579, -0.022],
    [-1.18, 0.538, -0.019],
  )
  cyl(alloy, [-1.181, 0.539, -0.02], 0.036, 0.066, 'X')
  cyl(chrome, [-1.359, 0.576, -0.191], 0.025, 0.015, 'X', 24)
  cyl(rubber, [-1.408, 0.613, -0.21], 0.031, 0.037)
  cyl(alloy, [-1.408, 0.634, -0.21], 0.029, 0.011)
  box(alloy, [-1.408, 0.634, -0.21], [0.029, 0.013, 0.072], 0.005)
  cyl(zinc, [-1.408, 0.641, -0.21], 0.015, 0.003)
  label(
    'NA • radiator caution',
    'WARNING   •   FAN',
    [-1.404, 0.6047, 0.154],
    0.123,
    0.035,
    '#170e0a',
    '#ffbb1a',
    -PI / 2,
  )
  label(
    'NA • radiator specification',
    'MX-5   /   B6',
    [-1.404, 0.6047, 0.052],
    0.068,
    0.035,
    '#191619',
    '#e4e0cf',
    -PI / 2,
  )
  // Coolant expansion and screen wash bottles, oil separator, reservoirs.
  box(nylon, [-1.298, 0.482, -0.398], [0.178, 0.212, 0.123], 0.023)
  cyl(yellow, [-1.296, 0.594, -0.412], 0.025, 0.022)
  tube(
    rubber,
    0.006,
    [-1.407, 0.612, -0.231],
    [-1.39, 0.602, -0.326],
    [-1.35, 0.62, -0.398],
    [-1.296, 0.621, -0.412],
    [-1.296, 0.602, -0.412],
  )
  box(green, [-0.79, 0.538, -0.354], [0.158, 0.148, 0.147], 0.026)
  box(nylon, [-0.79, 0.592, -0.354], [0.16, 0.059, 0.149], 0.023)
  cyl(nylon, [-0.741, 0.641, -0.383], 0.031, 0.069)
  cyl(nylon, [-0.741, 0.676, -0.383], 0.036, 0.014)
  cyl(rubber, [-1.19, 0.48, -0.321], 0.048, 0.169)
  cyl(iron, [-1.19, 0.57, -0.321], 0.049, 0.015)
  cyl(dark, [-1.19, 0.58, -0.321], 0.043, 0.013)
  for (const d of [-1, 1])
    tube(
      rubber,
      0.007,
      [-1.19, 0.577, -0.321 + d * 0.021],
      [-1.18, 0.616, -0.321 + d * 0.021],
      [-1.06, 0.607, -0.314 + d * 0.013],
      [-0.99, 0.582, -0.324 + d * 0.015],
      [-0.933, 0.574, -0.327 + d * 0.017],
    )
  cyl(nylon, [-0.645, 0.647, 0.33], 0.034, 0.061, 'Y', 24)
  cyl(rubber, [-0.645, 0.68, 0.33], 0.036, 0.019, 'Y', 26)
  ring(duct, [-0.645, 0.69, 0.33], 0.029, 0.002)
  cyl(green, [-0.563, 0.652, 0.433], 0.027, 0.067)
  cyl(dark, [-0.563, 0.69, 0.433], 0.028, 0.013)
  // Fuse panel, diagnostics connector and harnesses.
  box(duct, [-0.603, 0.566, -0.379], [0.173, 0.161, 0.112], 0.014)
  box(dark, [-0.603, 0.644, -0.379], [0.17, 0.023, 0.118], 0.009)
  label(
    'NA • fuse chart',
    'MAIN   •   FUSE     80 A',
    [-0.603, 0.6564, -0.379],
    0.145,
    0.041,
    '#ddddcf',
    '#3e4245',
  )
  for (let i = 0; i < 3; i++) box(iron, [-0.603, 0.656, -0.415 + i * 0.008], [0.131, 0.0017, 0.003])
  box(duct, [-0.942, 0.587, -0.408], [0.078, 0.08, 0.099], 0.013)
  for (const s of SIDES)
    tube(
      rubber,
      0.008,
      [-0.614, 0.57, -0.427 + s * 0.012],
      [-0.735, 0.63, -0.449 + s * 0.01],
      [-0.875, 0.621, -0.459 + s * 0.009],
      [-0.934, 0.601, -0.432 + s * 0.013],
    )
  tube(
    duct,
    0.009,
    [-1.043, 0.56, 0.446],
    [-0.95, 0.601, 0.436],
    [-0.889, 0.642, 0.411],
    [-0.835, 0.659, 0.428],
    [-0.799, 0.652, 0.466],
  )
  cyl(blue, [-0.922, 0.625, 0.421], 0.015, 0.023, 'X')
  box(iron, [-1.28, 0.545, 0.414], [0.074, 0.09, 0.045], 0.008)
  cyl(zinc, [-1.28, 0.599, 0.414], 0.022, 0.021, 'Y', 18)
}

export function createEngine(body: T.Group, f: Finish) {
  const t = mechanical(body)
  bay(body, t, f)
  const block = new T.Group()
  block.position.y = -0.009
  block.name = 'B6-ZE • 1.6 DOHC'
  body.add(block)
  motor(block, mechanical(block), f)
  ancillaries(t, f)
}
