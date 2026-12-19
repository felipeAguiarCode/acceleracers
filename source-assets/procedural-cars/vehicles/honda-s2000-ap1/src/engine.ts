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
  const iron = finish('AP1 • gunmetal', 0x535358, 0.58, 0.41)
  const zinc = finish('AP1 • plated fasteners', 0xbdaf8c, 0.64, 0.34)
  const alloy = finish('AP1 • cast aluminium', 0xa9abac, 0.6, 0.36)
  const yellow = finish('AP1 • dipstick', 0xffbf00, 0.19, 0.24)
  const rubber = finish('AP1 • rubber lines', 0x1e2024, 0.06, 0.59)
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

function shell(body: T.Group, t: Tools, { paint, seal, dark }: Finish) {
  const { box, cyl, tube, stud, ring, rubber, iron, zinc, alloy } = t
  box(seal, [-0.998, 0.197, 0], [1.17, 0.063, 1.073], 0.021)
  box(seal, [-0.452, 0.487, 0], [0.048, 0.532, 1.078])
  box(paint, [-0.45, 0.727, 0], [0.034, 0.122, 1.079], 0.007)
  box(dark, [-0.445, 0.784, 0], [0.034, 0.019, 1.056], 0.007)
  box(seal, [-1.56, 0.426, 0], [0.033, 0.411, 1.072])
  box(paint, [-1.553, 0.638, 0], [0.059, 0.058, 1.072], 0.008)
  box(iron, [-1.562, 0.661, 0], [0.033, 0.015, 0.129], 0.004)
  for (const s of SIDES) {
    patch(
      body,
      'AP1 • inner fender',
      paint,
      42,
      12,
      (u, v) => V(mix(-1.579, -0.432, u), mix(0.186, 0.691 + 0.095 * u, v), s * mix(0.468, 0.534, v)),
      s < 0,
    )
    box(paint, [-1.18, 0.406, 0.437 * s], [0.685, 0.334, 0.182], 0.047)
    box(paint, [-0.659, 0.431, 0.425 * s], [0.426, 0.304, 0.179], 0.03)
    cyl(paint, [-1.135, 0.561, 0.447 * s], 0.111, 0.195, 'Y', 32, 0.091)
    box(paint, [-1.135, 0.645, 0.45 * s], [0.18, 0.052, 0.141], 0.021)
    ring(paint, [-1.133, 0.669, 0.441 * s], 0.068, 0.006)
    cyl(dark, [-1.133, 0.674, 0.441 * s], 0.039, 0.015)
    cyl(rubber, [-1.133, 0.688, 0.441 * s], 0.031, 0.019, 'Y', 22, 0.025)
    stud(-1.133, 0.699, 0.441 * s, 0.01)
    for (const d of [-1, 1]) stud(-1.133 + 0.051 * d, 0.673, 0.441 * s + 0.024 * d, 0.008)
    tube(
      dark,
      0.009,
      [-1.557, 0.627, 0.489 * s],
      [-1.46, 0.613, 0.501 * s],
      [-1.272, 0.653, 0.506 * s],
      [-1.159, 0.68, 0.51 * s],
      [-1.006, 0.62, 0.491 * s],
      [-0.658, 0.586, 0.49 * s],
      [-0.5, 0.766, 0.481 * s],
    )
    for (const x of [-0.706, -0.557, -0.951, -1.302, -1.454]) stud(x, 0.568, 0.479 * s, 0.006)
    cyl(iron, [-1.549, 0.666, s * 0.354], 0.016, 0.01)
  }
  for (const z of [-0.4, -0.324, -0.072, 0.074, 0.302, 0.4]) stud(-1.551, 0.667, z)
  tube(
    alloy,
    0.011,
    [-0.475, 0.549, -0.399],
    [-0.48, 0.721, -0.395],
    [-0.507, 0.755, -0.328],
    [-0.498, 0.758, 0.192],
    [-0.51, 0.711, 0.236],
    [-0.516, 0.591, 0.244],
  )
  tube(
    rubber,
    0.012,
    [-0.514, 0.588, -0.46],
    [-0.484, 0.771, -0.39],
    [-0.494, 0.768, -0.151],
    [-0.498, 0.778, 0.13],
    [-0.515, 0.757, 0.334],
    [-0.491, 0.646, 0.47],
  )
  for (const z of [-0.317, -0.163, 0.112, 0.297]) cyl(zinc, [-0.492, 0.766, z], 0.016, 0.016, 'Z')
}

function paintCam(body: T.Group, t: Tools, { seal, dark, chrome }: Finish) {
  const { box, cyl, tube, stud, ring, label, finish, zinc, iron, rubber, alloy, yellow } = t
  const red = finish('F20C • wrinkle red valve cover', 0xd9150d, 0.18, 0.424)
  const plate = finish('F20C • spark plug cover', 0x24242a, 0.181, 0.428)
  const casting = finish('F20C • cylinder head', 0x9c978f, 0.56, 0.369)
  const badge = finish('F20C • embossed titanium', 0xc5c1bd, 0.559, 0.34)
  const runners = finish('F20C • intake runners', 0x9a9997, 0.549, 0.442)
  const powder = tex(512, 256, (c) => {
    const image = c.createImageData(512, 256)
    let seed = 1999
    for (let i = 0; i < image.data.length; i += 4) {
      seed = (seed * 48271) % 2147483647
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 210 + (seed % 46)
      image.data[i + 3] = 255
    }
    c.putImageData(image, 0, 0)
  })
  red.map = powder
  plate.map = powder
  box(iron, [-0.822, 0.433, -0.039], [0.511, 0.301, 0.28], 0.026)
  box(seal, [-0.819, 0.541, -0.045], [0.509, 0.024, 0.307], 0.012)
  box(casting, [-0.825, 0.591, -0.045], [0.515, 0.087, 0.305], 0.025)
  box(seal, [-0.821, 0.632, -0.048], [0.508, 0.016, 0.305], 0.01)
  box(red, [-0.819, 0.643, -0.046], [0.517, 0.017, 0.311], 0.008)
  box(red, [-0.819, 0.666, -0.046], [0.499, 0.067, 0.294], 0.026)
  // Squared lower flange and a six-sided profile across the intake and exhaust cams.
  const edge = [
    [-0.194, 0.649],
    [-0.191, 0.685],
    [-0.16, 0.716],
    [-0.151, 0.72],
    [0.047, 0.72],
    [0.089, 0.692],
    [0.096, 0.68],
    [0.096, 0.649],
  ]
  patch(
    body,
    'F20C • casting',
    red,
    24,
    edge.length - 1,
    (u, v) => {
      const [z, y] = edge[Math.round(v * (edge.length - 1))]
      return V(mix(-1.07, -0.568, u), y, z)
    },
    true,
  )
  for (const x of [-1.0685, -0.5695])
    patch(
      body,
      'F20C • timing case',
      red,
      2,
      edge.length - 1,
      (u, v) => {
        const [z, y] = edge[Math.round(v * (edge.length - 1))]
        return V(x, mix(0.644, y, u), z)
      },
      x < -0.8,
    )
  // Black ignition insert runs along the centerline of the cam cover.
  box(plate, [-0.819, 0.723, -0.072], [0.475, 0.011, 0.098], 0.005)
  box(dark, [-0.819, 0.719, -0.072], [0.483, 0.005, 0.103], 0.002)
  const emblem = finish('F20C • Honda badge', 0xf6f4ef, 0.504, 0.343)
  emblem.map = tex(256, 224, (c) => {
    c.strokeStyle = c.fillStyle = '#dedfdf'
    c.lineWidth = 13
    c.beginPath()
    c.roundRect(13, 11, 230, 201, 40)
    c.stroke()
    c.fill(
      new Path2D(
        'M46 30H68Q77 68 89 82Q127 87 167 82Q178 64 187 30H209L194 193H162L156 130Q127 121 99 130L94 193H62Z',
      ),
    )
  })
  emblem.alphaTest = 0.5
  add(
    body,
    emblem.name,
    new T.PlaneGeometry(0.061, 0.055),
    emblem,
    -0.992,
    0.7297,
    -0.07,
  ).rotation.set(-PI * 0.5, PI, 0, 'YXZ')
  const letters = label(
    'F20C • VTEC',
    'VTEC',
    [-0.822, 0.73, -0.088],
    0.191,
    0.047,
    '#dcdbd6',
    '',
    PI,
  )
  const sub = label('F20C • DOHC', 'DOHC', [-0.823, 0.73, -0.046], 0.094, 0.022, '#d3d3d0', '', PI)
  letters.metalness = 0.49
  sub.metalness = 0.509
  for (const x of [-1.035, -0.801, -0.609]) {
    cyl(seal, [x, 0.72, -0.018], 0.012, 0.007)
    stud(x, 0.724, -0.018, 0.006)
  }
  for (const x of [-1.008, -0.847, -0.676]) {
    cyl(seal, [x, 0.707, -0.17], 0.015, 0.01)
    stud(x, 0.71, -0.17, 0.006)
    for (const z of [-0.196, 0.1]) stud(x, 0.649, z, 0.0065)
  }
  cyl(dark, [-0.618, 0.728, 0.017], 0.035, 0.021, 'Y', 14)
  ring(iron, [-0.618, 0.74, 0.017], 0.026, 0.002)
  label('F20C • filler cap', 'OIL', [-0.618, 0.74, 0.017], 0.035, 0.016, '#ffc421', '', -PI / 2)
  box(rubber, [-0.931, 0.722, 0.056], [0.049, 0.019, 0.036], 0.005)
  // Four cast inlet runners feed the tapered short plenum.
  const xs = [-0.981, -0.885, -0.787, -0.689]
  for (const [i, x] of xs.entries()) {
    const end = x + 0.025 * (1.5 - i)
    tube(
      runners,
      0.029,
      [x, 0.563, 0.084],
      [x, 0.544, 0.157],
      [end, 0.576, 0.226],
      [end, 0.63, 0.243],
      [end, 0.653, 0.231],
    )
    tube(
      iron,
      0.021,
      [x, 0.571, -0.182],
      [x, 0.542, -0.224],
      [x + 0.018, 0.47, -0.223],
      [-0.772, 0.36, -0.146],
    )
    cyl(zinc, [x, 0.616, 0.115], 0.012, 0.09)
    box(rubber, [x, 0.647, 0.124], [0.032, 0.031, 0.026], 0.008)
    tube(dark, 0.007, [x, 0.65, 0.134], [x - 0.013, 0.658, 0.145], [x - 0.043, 0.66, 0.147])
  }
  box(plate, [-0.818, 0.68, 0.121], [0.347, 0.036, 0.087], 0.012)
  for (let i = 0; i < 4; i++) box(dark, [-0.818, 0.699, 0.091 + 0.01 * i], [0.3, 0.005, 0.005], 0.002)
  for (const x of [-0.957, -0.688]) stud(x, 0.699, 0.144)
  cyl(zinc, [-0.828, 0.665, 0.152], 0.007, 0.38, 'X')
  cyl(alloy, [-0.842, 0.659, 0.246], 0.046, 0.406, 'X', 32, 0.039)
  box(alloy, [-0.841, 0.665, 0.24], [0.383, 0.081, 0.082], 0.018)
  box(alloy, [-0.839, 0.699, 0.234], [0.179, 0.02, 0.051], 0.007)
  label('F20C • manifold number', 'P C X', [-0.839, 0.7096, 0.234], 0.063, 0.018, '#808080')
  for (const x of [-0.978, -0.702]) {
    box(alloy, [x, 0.671, 0.231], [0.035, 0.078, 0.104], 0.009)
    stud(x, 0.709, 0.264)
    cyl(badge, [x, 0.692, 0.183], 0.01, 0.037, 'Z')
  }
  for (const [x, z] of [
    [-0.715, 0.024],
    [-0.97, 0.05],
  ]) {
    tube(
      rubber,
      0.009,
      [x, 0.693, z],
      [x, 0.738, z],
      [x - 0.012, 0.74, z + 0.033],
      [x + 0.024, 0.725, 0.175],
      [x + 0.016, 0.711, 0.221],
    )
    cyl(chrome, [x - 0.009, 0.74, z + 0.026], 0.011, 0.012, 'Z')
    cyl(alloy, [x, 0.725, z], 0.014, 0.017)
  }
  tube(iron, 0.005, [-0.828, 0.512, 0.17], [-0.829, 0.656, 0.163], [-0.836, 0.698, 0.163])
  cyl(yellow, [-0.836, 0.701, 0.163], 0.015, 0.031)
  box(yellow, [-0.836, 0.718, 0.163], [0.042, 0.017, 0.022], 0.006).rotation.y = 0.28
  cyl(iron, [-1.053, 0.651, 0.25], 0.052, 0.043, 'X')
  box(alloy, [-1.036, 0.661, 0.245], [0.074, 0.089, 0.098], 0.009)
  cyl(iron, [-1.032, 0.656, 0.303], 0.032, 0.027, 'Z')
  cyl(alloy, [-1.032, 0.656, 0.322], 0.026, 0.011, 'Z')
  cyl(zinc, [-1.032, 0.656, 0.328], 0.009, 0.011, 'Z', 6)
  tube(
    rubber,
    0.006,
    [-1.032, 0.683, 0.331],
    [-0.942, 0.702, 0.341],
    [-0.702, 0.748, 0.31],
    [-0.565, 0.742, 0.239],
    [-0.498, 0.681, 0.237],
  )
  box(rubber, [-1.029, 0.709, 0.241], [0.031, 0.025, 0.042], 0.006)
  tube(
    dark,
    0.008,
    [-1.023, 0.708, 0.231],
    [-1.064, 0.708, 0.17],
    [-1.074, 0.727, 0.084],
    [-1.044, 0.733, 0.041],
    [-0.943, 0.717, 0.054],
  )
  // Alternator, pulleys and a ribbed belt.
  cyl(alloy, [-1.066, 0.513, 0.161], 0.074, 0.127, 'X', 24)
  for (let i = 0; i < 17; i++) {
    const a = (i * PI * 2) / 17
    box(
      iron,
      [-1.094, 0.511 + 0.073 * Math.cos(a), 0.161 + 0.073 * Math.sin(a)],
      [0.044, 0.007, 0.012],
      0.002,
    ).rotation.x = a
  }
  for (const [y, z, r] of [
    [0.432, -0.041, 0.081],
    [0.528, 0.161, 0.046],
    [0.531, -0.161, 0.051],
    [0.581, -0.023, 0.039],
  ]) {
    cyl(iron, [-1.105, y, z], r, 0.058, 'X', 26)
    cyl(dark, [-1.129, y, z], r + 0.003, 0.028, 'X', 26)
    cyl(iron, [-1.145, y, z], r * 0.571, 0.013, 'X', 22)
    cyl(zinc, [-1.153, y, z], r * 0.204, 0.017, 'X', 6)
  }
  box(seal, [-1.131, 0.601, -0.082], [0.03, 0.008, 0.15], 0.004).rotation.x = 0.24
  box(seal, [-1.131, 0.59, 0.074], [0.03, 0.008, 0.194], 0.004).rotation.x = -0.234
}

function cooling(body: T.Group, t: Tools, { dark, seal, chrome }: Finish) {
  const { box, cyl, tube, stud, label, finish, zinc, iron, alloy, rubber } = t
  const abs = finish('F20C • molded intake', 0x1d1d20, 0.109, 0.39)
  // Low rectangular cold air box, separate upper and lower shells with spring clips.
  box(dark, [-1.322, 0.488, -0.145], [0.295, 0.214, 0.443], 0.038)
  box(seal, [-1.327, 0.579, -0.143], [0.294, 0.018, 0.451], 0.009)
  box(abs, [-1.325, 0.61, -0.144], [0.292, 0.064, 0.448], 0.021)
  for (let i = 0; i < 7; i++) {
    const x = -1.201 - i * 0.033
    box(abs, [x, 0.643, -0.145], [0.01, 0.011, 0.434], 0.005)
  }
  for (const s of SIDES) {
    box(iron, [-1.477, 0.578, -0.13 + 0.174 * s], [0.014, 0.061, 0.024], 0.004)
    cyl(chrome, [-1.484, 0.591, -0.13 + 0.174 * s], 0.006, 0.026, 'Z')
    stud(-1.203, 0.642, -0.145 + s * 0.172, 0.005)
  }
  label(
    'AP1 • air cleaner',
    'HONDA    /    P C X',
    [-1.445, 0.6424, -0.039],
    0.165,
    0.022,
    '#636468',
    '',
    -PI * 0.5,
  )
  box(rubber, [-1.348, 0.499, 0.124], [0.194, 0.12, 0.346], 0.033)
  box(abs, [-1.359, 0.555, 0.184], [0.16, 0.053, 0.232], 0.024)
  for (let i = 0; i < 4; i++)
    box(abs, [-1.419 + i * 0.039, 0.582, 0.187], [0.008, 0.007, 0.182], 0.002)
  // Curved, ribbed intake boot connecting the filter box to the throttle body.
  const path = new T.CatmullRomCurve3([
    V(-1.332, 0.58, 0.006),
    V(-1.32, 0.59, 0.132),
    V(-1.247, 0.62, 0.224),
    V(-1.164, 0.637, 0.248),
    V(-1.061, 0.651, 0.248),
  ])
  add(body, 'AP1 • air boot', new T.TubeGeometry(path, 24, 0.045, 24, false), abs)
  for (let i = 0; i < 16; i++) {
    const u = 0.174 + i * 0.051,
      p = path.getPointAt(u)
    const band = cyl(
      i === 15 ? alloy : rubber,
      p.toArray(),
      i >= 7 && i <= 11 ? 0.051 : 0.0485,
      i === 15 ? 0.016 : 0.006,
      'Y',
      27,
    )
    band.quaternion.setFromUnitVectors(V(0, 1, 0), path.getTangentAt(u))
  }
  tube(
    rubber,
    0.005,
    [-1.325, 0.605, 0.07],
    [-1.289, 0.607, 0.173],
    [-1.213, 0.625, 0.234],
    [-1.167, 0.641, 0.249],
  )
  // Duct leading up over radiator support, flared at the front.
  const form = (u: number, v: number, y: number) =>
    V(
      mix(-1.544, -1.395, u),
      mix(0.679, 0.65, u * u) - y + 0.008 * Math.sin(PI * v),
      mix(-0.377, -0.33, u) + v * mix(0.196, 0.142, u),
    )
  for (const y of [0, 0.057]) patch(body, 'F20C • duct', abs, 13, 8, (u, v) => form(u, v, y))
  for (const side of [0, 1])
    patch(body, 'AP1 • inlet web', abs, 13, 2, (u, v) => form(u, side, 0.057 * v))
  box(dark, [-1.522, 0.489, 0], [0.041, 0.274, 0.782], 0.016)
  box(abs, [-1.521, 0.616, 0], [0.043, 0.039, 0.781], 0.016)
  cyl(dark, [-1.523, 0.638, 0.174], 0.031, 0.04)
  cyl(alloy, [-1.523, 0.658, 0.174], 0.03, 0.011, 'Y', 24)
  cyl(zinc, [-1.523, 0.664, 0.174], 0.025, 0.005, 'Y', 24)
  label(
    'AP1 • pressure warning',
    'CAUTION',
    [-1.523, 0.667, 0.174],
    0.041,
    0.012,
    '#fff8f1',
    '#dc1c13',
    -PI / 2,
  )
  box(alloy, [-1.521, 0.649, 0.359], [0.068, 0.011, 0.049], 0.005)
  tube(
    abs,
    0.024,
    [-1.512, 0.601, 0.322],
    [-1.428, 0.61, 0.354],
    [-1.261, 0.58, 0.361],
    [-1.091, 0.572, 0.351],
    [-0.964, 0.573, 0.326],
    [-0.805, 0.534, 0.257],
    [-0.758, 0.494, 0.157],
  )
  for (const x of [-1.463, -1.451]) cyl(alloy, [x, 0.609, 0.348], 0.027, 0.009, 'X')
  tube(
    rubber,
    0.013,
    [-1.246, 0.613, 0.248],
    [-1.27, 0.569, 0.307],
    [-1.308, 0.511, 0.311],
    [-1.365, 0.516, 0.192],
  )
}

function systems(body: T.Group, t: Tools, { dark, paint, chrome }: Finish) {
  const { box, cyl, ring, tube, label, stud, finish, zinc, iron, alloy, rubber } = t
  const blue = finish('AP1 • washer cap', 0x067fdf, 0.129, 0.325)
  const nylon = finish('AP1 • reservoirs', 0xe9dfb5, 0.031, 0.396)
  const redTerminal = finish('AP1 • battery terminal', 0xe92415, 0.115, 0.342)
  const amber = finish('AP1 • ABS terminal', 0xd64800, 0.112, 0.314)
  // Passenger-side battery with its tie-down and fuse chart.
  box(dark, [-0.686, 0.607, -0.397], [0.235, 0.194, 0.151], 0.011)
  box(iron, [-0.688, 0.704, -0.397], [0.233, 0.011, 0.158], 0.005)
  box(rubber, [-0.685, 0.713, -0.396], [0.223, 0.014, 0.154], 0.005)
  box(iron, [-0.687, 0.726, -0.393], [0.023, 0.014, 0.185], 0.005)
  for (const s of SIDES) {
    const x = -0.683 + s * 0.091
    stud(-0.687, 0.735, -0.393 + 0.082 * s, 0.006)
    cyl(zinc, [-0.687, 0.643, -0.393 + 0.089 * s], 0.004, 0.179)
    cyl(alloy, [x, 0.727, -0.448], 0.013, 0.019)
    tube(
      dark,
      0.007,
      [x, 0.728, -0.448],
      [x, 0.73, -0.48],
      [x - 0.076, 0.686, -0.49],
      [x - 0.079, 0.653, -0.426],
    )
  }
  box(redTerminal, [-0.778, 0.738, -0.443], [0.044, 0.031, 0.061], 0.007)
  label('AP1 • positive terminal', '+', [-0.778, 0.754, -0.444], 0.019, 0.021, '#ffcbc0', '', -PI / 2)
  label(
    'AP1 • battery',
    '12V  •  45Ah',
    [-0.635, 0.7206, -0.37],
    0.085,
    0.031,
    '#1d1e20',
    '#b7c4c9',
    -PI * 0.5,
  )
  label(
    'AP1 • battery warning',
    'DANGER',
    [-0.723, 0.7206, -0.363],
    0.065,
    0.025,
    '#f0f7fa',
    '#1b6398',
    -PI * 0.5,
  )
  box(dark, [-0.923, 0.608, -0.391], [0.185, 0.147, 0.19], 0.014)
  box(rubber, [-0.923, 0.683, -0.391], [0.172, 0.028, 0.183], 0.01)
  const fuse = finish('AP1 • fuse chart', 0xffffff, 0.089, 0.589)
  fuse.map = tex(448, 384, (c) => {
    c.fillStyle = '#242326'
    c.fillRect(0, 0, 448, 384)
    c.fillStyle = c.strokeStyle = '#c1c1c4'
    c.font = 'bold 19px Arial'
    c.lineWidth = 3
    const labels = [
      'ABS',
      '50A',
      '20A',
      '15A',
      'BATT',
      'H/L',
      'IGN',
      '20A',
      'HEAD',
      'A/C',
      'EPS',
      'ECU',
    ]
    c.fillText('MAIN FUSE   •   100A', 122, 349)
    for (let i = 0; i < 12; i++) {
      const a = i % 4,
        b = Math.floor(i / 4)
      c.strokeRect(23 + a * 101, 34 + 89 * b, 101, 89)
      c.fillText(labels[i], 42 + a * 101, 85 + 89 * b)
    }
  })
  add(
    body,
    'AP1 • fuse chart',
    new T.PlaneGeometry(0.159, 0.13),
    fuse,
    -0.923,
    0.6976,
    -0.391,
  ).rotation.set(-PI / 2, -PI / 2, 0, 'YXZ')
  cyl(nylon, [-0.498, 0.656, -0.455], 0.035, 0.176)
  cyl(blue, [-0.498, 0.75, -0.455], 0.035, 0.015, 'Y', 24)
  box(blue, [-0.509, 0.749, -0.482], [0.018, 0.014, 0.047], 0.007)
  ring(blue, [-0.498, 0.757, -0.455], 0.026, 0.002)
  // Matte metal shield between the exhaust manifold and the battery.
  patch(body, 'F20C • heat shield', iron, 24, 3, (u, v) =>
    V(
      mix(-1.215, -0.512, u),
      mix(0.429, 0.669 + 0.081 * Math.sin(PI * 0.726 * u), v),
      -0.273 + 0.014 * u,
    ),
  )
  for (const x of [-1.093, -1, -0.908, -0.819, -0.723, -0.624])
    cyl(
      alloy,
      [x, 0.632 + 0.081 * Math.sin(PI * 0.726 * ((x + 1.215) / 0.703)), -0.269],
      0.007,
      0.032,
      'Z',
      6,
    )
  tube(
    rubber,
    0.01,
    [-1.092, 0.56, -0.288],
    [-0.952, 0.554, -0.279],
    [-0.714, 0.597, -0.28],
    [-0.582, 0.729, -0.26],
    [-0.542, 0.739, -0.255],
    [-0.47, 0.606, -0.184],
  )
  tube(
    chrome,
    0.005,
    [-0.495, 0.735, -0.201],
    [-0.52, 0.735, -0.213],
    [-0.619, 0.723, -0.224],
    [-0.937, 0.702, -0.229],
    [-1.036, 0.654, -0.222],
    [-1.159, 0.567, -0.189],
  )
  // Main expansion bottle and overflow line.
  box(nylon, [-1.419, 0.526, 0.441], [0.166, 0.165, 0.116], 0.041)
  cyl(nylon, [-1.421, 0.617, 0.444], 0.032, 0.076)
  cyl(nylon, [-1.421, 0.646, 0.444], 0.035, 0.016)
  tube(
    dark,
    0.005,
    [-1.421, 0.649, 0.444],
    [-1.432, 0.682, 0.44],
    [-1.479, 0.684, 0.404],
    [-1.536, 0.65, 0.321],
    [-1.522, 0.641, 0.194],
  )
  box(paint, [-1.331, 0.583, 0.424], [0.024, 0.087, 0.131], 0.008)
  box(dark, [-1.302, 0.609, 0.441], [0.071, 0.069, 0.083], 0.012)
  // Vacuum booster, master cylinder, clutch and the hard lines for the ABS block.
  cyl(dark, [-0.537, 0.629, 0.328], 0.122, 0.097, 'X', 34)
  cyl(iron, [-0.584, 0.629, 0.328], 0.108, 0.017, 'X', 31, 0.111)
  cyl(rubber, [-0.6, 0.629, 0.328], 0.092, 0.031, 'X', 31, 0.11)
  cyl(alloy, [-0.665, 0.629, 0.328], 0.031, 0.145, 'X', 17)
  box(alloy, [-0.688, 0.644, 0.332], [0.111, 0.049, 0.049], 0.009)
  box(nylon, [-0.657, 0.695, 0.328], [0.122, 0.082, 0.076], 0.029)
  cyl(nylon, [-0.624, 0.727, 0.328], 0.038, 0.043)
  cyl(iron, [-0.624, 0.749, 0.328], 0.038, 0.018, 'Y', 24)
  ring(rubber, [-0.624, 0.759, 0.328], 0.027, 0.002)
  label('AP1 • brake cap', 'DOT 3', [-0.624, 0.759, 0.328], 0.04, 0.013, '#b8afa1', '', -PI / 2)
  cyl(nylon, [-0.566, 0.708, 0.444], 0.031, 0.075)
  cyl(rubber, [-0.566, 0.749, 0.444], 0.034, 0.017, 'Y', 22)
  box(rubber, [-0.783, 0.616, 0.456], [0.111, 0.125, 0.085], 0.009)
  box(dark, [-0.915, 0.594, 0.404], [0.162, 0.14, 0.158], 0.013)
  box(iron, [-0.921, 0.648, 0.368], [0.091, 0.095, 0.107], 0.008)
  box(amber, [-0.977, 0.655, 0.424], [0.036, 0.038, 0.038], 0.005)
  for (let i = 0; i < 4; i++) {
    const x = -0.95 + 0.019 * i
    cyl(zinc, [x, 0.707, 0.364], 0.009, 0.024, 'Y', 6)
    tube(
      iron,
      0.003,
      [x, 0.714, 0.364],
      [x, 0.742 - 0.006 * i, 0.35],
      [x + 0.021, 0.754 - 0.006 * i, 0.331],
      [x + 0.065, 0.74 - 0.006 * i, 0.306],
      [x + 0.144, 0.697 - 0.009 * i, 0.292],
      [x + 0.207, 0.639, 0.302 - 0.006 * i],
    )
  }
  for (const z of [0.395, 0.477]) stud(-0.783, 0.679, z, 0.006)
  tube(
    rubber,
    0.011,
    [-0.614, 0.71, 0.294],
    [-0.61, 0.755, 0.266],
    [-0.665, 0.756, 0.239],
    [-0.831, 0.768, 0.272],
    [-0.899, 0.722, 0.29],
    [-0.908, 0.696, 0.294],
  )
}

export function createEngine(body: T.Group, f: Finish) {
  const t = mechanical(body)
  shell(body, t, f)
  const motor = new T.Group()
  motor.name = 'F20C • 2.0 DOHC VTEC'
  motor.rotation.x = -0.039
  motor.position.y = -0.008
  body.add(motor)
  paintCam(motor, mechanical(motor), f)
  cooling(body, t, f)
  systems(body, t, f)
}
