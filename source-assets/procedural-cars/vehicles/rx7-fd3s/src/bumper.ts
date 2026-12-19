import * as T from 'three'
import {
  V,
  PI,
  add,
  mat,
  patch,
  oval,
  sweep,
  smooth,
  spline,
  mix,
  tex,
  haloTexture,
  type Finish,
} from './geometry'

// Each row specifies the join directly under the retractable lamp covers.
const BROW = [
  [0, -1.92, 0.547],
  [0.3, -1.918, 0.547],
  [0.503, -1.911, 0.546],
  [0.654, -1.894, 0.54],
  [0.771, -1.855, 0.536],
  [0.85, -1.811, 0.525],
  [0.94, -1.746, 0.5],
  [1, -1.669, 0.477],
]
export function brow(u: number, s: number) {
  return V(spline(BROW, u), spline(BROW, u, 2), s * 0.834 * u)
}

const SIDE = [
  [0.115, 0.79],
  [0.133, 0.82],
  [0.153, 0.824],
  [0.16, 0.82],
  [0.176, 0.808],
  [0.212, 0.804],
  [0.268, 0.811],
  [0.34, 0.826],
  [0.4, 0.833],
  [0.477, 0.834],
  [0.512, 0.83],
]
// Lip, impact beam and the upper curve into the leading edge of the hood.
const HEIGHT = [
  [0.115, -2.043],
  [0.121, -2.072],
  [0.128, -2.08],
  [0.146, -2.076],
  [0.155, -2.066],
  [0.16, -2.05],
  [0.169, -2.045],
  [0.178, -2.048],
  [0.2, -2.055],
  [0.244, -2.067],
  [0.305, -2.078],
  [0.344, -2.0835],
  [0.363, -2.084],
  [0.393, -2.079],
  [0.433, -2.062],
  [0.477, -2.029],
  [0.514, -1.983],
  [0.547, -1.92],
]
const PLAN = [
  [-0.22, 0.019, -0.222],
  [0, 0, 0],
  [0.22, 0.019, 0.222],
  [0.35, 0.054, 0.354],
  [0.47, 0.106, 0.476],
  [0.608, 0.194, 0.612],
  [0.704, 0.301, 0.706],
  [0.764, 0.407, 0.76],
  [0.818, 0.532, 0.8],
  [0.88, 0.705, 0.825],
  [0.947, 0.865, 0.833],
  [1, 1, 0.834],
]
// The first coordinate is distance along the plan, not projected width.
// It remains regular where the bumper curves into the front wing.
function skin(u: number, y: number, s: number) {
  const z = spline(PLAN, u, 2) / 0.834
  const top = brow(z, s)
  const t = smooth(0.354, 0.547, y)
  const side = smooth(0.55, 1, u)
  const h = y + (top.y - 0.547) * ((y - 0.115) / 0.432) ** 3
  const arc = spline(PLAN, u, 1)
  const x = mix(spline(HEIGHT, y), -1.669, arc) + (top.x - mix(-1.92, -1.669, arc)) * t
  const w = 0.834 + (spline(SIDE, h) - 0.834) * side
  const haunch = smooth(0.475, 0.718, u) * smooth(0.975, 0.792, u)
  const spoiler = smooth(0.174, 0.154, y) * smooth(0.115, 0.135, y)
  return V(x - 0.021 * haunch * spoiler, h, s * w * z)
}

function materials(f: Finish) {
  const recess = f.paint.clone()
  recess.name = 'Painted inlet'
  // The same paint with baked occlusion extending into the opening.
  recess.color = f.paint.color
  recess.roughness = 0.415
  recess.clearcoat = 0.06
  recess.map = tex(8, 96, (c) => {
    const light = c.createLinearGradient(0, 96, 0, 0)
    light.addColorStop(0, '#eeeeee')
    light.addColorStop(0.32, '#c2c2c2')
    light.addColorStop(1, '#606060')
    c.fillStyle = light
    c.fillRect(0, 0, 8, 96)
  })
  const depth = mat(0x020305, 0.27, 0.951)
  depth.name = 'Brake duct liner'
  const grille = mat(0xffffff, 0.29, 0.58)
  grille.name = 'Intercooler fins'
  grille.map = tex(512, 160, (c) => {
    c.fillStyle = '#030407'
    c.fillRect(0, 0, 512, 160)
    for (let i = 0; i < 512; i += 7) {
      c.fillStyle = '#14171c'
      c.fillRect(i, 0, 2, 160)
      c.fillStyle = '#202229'
      c.fillRect(i, 0, 1, 160)
    }
    for (let j = 4; j < 160; j += 12) {
      c.fillStyle = '#191c22'
      c.fillRect(0, j, 512, 1.7)
      c.fillStyle = '#0b0d10'
      c.fillRect(0, j + 2, 512, 2)
    }
  })
  const metal = mat(0xd5d8df, 0.847, 0.18)
  metal.name = 'Mazda nose emblem'
  const shell = mat(0x333c4b, 0.623, 0.244)
  shell.name = 'Position lamp housings'
  const glass = new T.MeshPhysicalMaterial({
    color: 0xa2adba,
    metalness: 0.28,
    roughness: 0.145,
    clearcoat: 0.82,
    clearcoatRoughness: 0.096,
    transparent: true,
    opacity: 0.214,
    side: T.DoubleSide,
    depthWrite: false,
  })
  glass.name = 'Turn signal covers'
  glass.forceSinglePass = true
  const amber = mat(0x9d2607, 0.416, 0.245)
  amber.name = 'Amber turn signal'
  amber.emissive.setHex(0xff4506)
  const position = mat(0xa1bbce, 0.576, 0.175)
  position.name = 'Front marker lamp'
  position.emissive.setHex(0xffe7c6)
  const fog = mat(0xc4cacc, 0.444, 0.151)
  fog.name = 'Round fog lamps'
  fog.emissive.setHex(0xffdf9d)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffdda0,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  return { recess, depth, grille, metal, shell, glass, amber, position, fog, glow }
}
type Materials = ReturnType<typeof materials>

// A rectangular chart around each cut-out. Traversal starts at the
// bottom left and turns counterclockwise in the bumper's local coordinates.
type Opening = {
  bounds: [number, number, number, number]
  center: [number, number]
  rim: number[][]
}
const CENTER: Opening = {
  bounds: [0, 0.398, 0.172, 0.349],
  center: [0, 0.254],
  rim: [
    [-0.255, -0.105, 0.183],
    [0, 0, 0.181],
    [0.27, 0.105, 0.183],
    [0.404, 0.155, 0.184],
    [0.566, 0.216, 0.187],
    [0.806, 0.279, 0.196],
    [1, 0.303, 0.208],
    [1.186, 0.32, 0.231],
    [1.572, 0.338, 0.284],
    [1.852, 0.344, 0.315],
    [2, 0.339, 0.326],
    [2.073, 0.317, 0.33],
    [2.42, 0.211, 0.325],
    [2.765, 0.088, 0.324],
    [3, 0, 0.324],
    [3.235, -0.088, 0.324],
  ],
}
const FOG: Opening = {
  bounds: [0.398, 0.79, 0.172, 0.349],
  center: [0.567, 0.269],
  rim: [
    [0, 0.444, 0.215],
    [0.092, 0.468, 0.209],
    [0.31, 0.533, 0.209],
    [0.564, 0.61, 0.214],
    [0.852, 0.657, 0.223],
    [1, 0.68, 0.237],
    [1.294, 0.694, 0.255],
    [1.728, 0.708, 0.292],
    [1.893, 0.71, 0.316],
    [2, 0.706, 0.329],
    [2.113, 0.69, 0.333],
    [2.481, 0.597, 0.325],
    [2.804, 0.51, 0.312],
    [3, 0.473, 0.305],
    [3.203, 0.462, 0.294],
    [3.536, 0.448, 0.263],
    [3.853, 0.439, 0.228],
    [4, 0.444, 0.215],
  ],
}
const MARKER: Opening = {
  bounds: [0.398, 0.79, 0.349, 0.547],
  center: [0.582, 0.422],
  rim: [
    [0, 0.448, 0.373],
    [0.108, 0.466, 0.37],
    [0.368, 0.532, 0.373],
    [0.71, 0.62, 0.378],
    [1, 0.668, 0.384],
    [1.22, 0.688, 0.394],
    [1.51, 0.709, 0.422],
    [1.786, 0.723, 0.456],
    [1.899, 0.722, 0.469],
    [2, 0.714, 0.475],
    [2.185, 0.681, 0.478],
    [2.532, 0.597, 0.473],
    [2.82, 0.542, 0.465],
    [3, 0.508, 0.454],
    [3.244, 0.479, 0.433],
    [3.58, 0.454, 0.401],
    [3.861, 0.445, 0.38],
    [4, 0.448, 0.373],
  ],
}

function border(o: Opening, t: number) {
  const [left, right, low, high] = o.bounds
  const u = t < 1 ? t : t < 2 ? 1 : t < 3 ? 3 - t : 0
  const v = t < 1 ? 0 : t < 2 ? t - 1 : t < 3 ? 1 : 4 - t
  return [mix(left, right, u), mix(low, high, v)]
}
function rim(o: Opening, t: number) {
  return [spline(o.rim, t) * (o === CENTER ? 0.96 : 1), spline(o.rim, t, 2)]
}
function offset(p: T.Vector3, s: number, d: number) {
  const side = smooth(0.27, 0.85, Math.abs(p.z))
  const up = smooth(0.32, 0.52, p.y)
  return p.add(V((1 - 0.18 * side - 0.14 * up) * d, -0.49 * up * d, -s * side * 0.37 * d))
}
function aperture(g: T.Group, f: Finish, s: number, o: Opening) {
  const edge = o === MARKER ? 0.005 : 0.011
  const skinAt = (t: number, v: number) => {
    const [a, b] = border(o, t)
    const [u, y] = rim(o, t)
    const dist = Math.hypot(u - a, y - b)
    const k = Math.min(0.834, edge / dist)
    // Roll the paint into the opening on a circular fillet.
    const q = v < 0.67 ? mix(0, 1 - k, v / 0.67) : 1 - k + k * Math.sin((0.5 * PI * (v - 0.67)) / 0.33)
    const depth = edge * (v < 0.67 ? 0 : 1 - Math.cos((0.5 * PI * (v - 0.67)) / 0.33))
    return offset(skin(mix(a, u, q), mix(b, y, q), s), s, depth)
  }
  const n = o === CENTER ? 3 : 4
  const nx = n * 40,
    ny = 30
  const mesh = patch(g, 'Rounded intake surround', f.paint, nx, ny, (u, v) => skinAt(n * u, v), s < 0)
  if (n === 4) {
    // Merge normals at the radial patch's UV cut to preserve highlights.
    const normals = mesh.geometry.getAttribute('normal')
    for (let j = 0; j <= ny; j++) {
      const i = j * (nx + 1)
      const normal = V(0, 0, 0)
        .fromBufferAttribute(normals, i)
        .add(V(0, 0, 0).fromBufferAttribute(normals, i + nx))
        .normalize()
      normals.setXYZ(i, normal.x, normal.y, normal.z)
      normals.setXYZ(i + nx, normal.x, normal.y, normal.z)
    }
  }
  return (t: number) => skinAt(t, 1)
}
function cover(g: T.Group, f: Finish, s: number) {
  const rectangle = (
    a: number,
    b: number,
    c: number,
    d: number,
    w: number,
    h: number,
    m: T.Material,
  ) => {
    patch(g, 'Urethane bumper', m, w, h, (u, v) => skin(mix(a, b, u), mix(c, d, v), s), s < 0)
  }
  for (const [a, b] of [
    [0, 0.398],
    [0.398, 0.79],
    [0.79, 1],
  ]) {
    rectangle(a, b, 0.115, 0.16, 40, 19, f.lower)
    rectangle(a, b, 0.16, 0.172, 40, 6, f.paint)
    if (a !== 0.398) rectangle(a, b, 0.349, 0.547, 40, 40, f.paint)
    if (a === 0.79) rectangle(a, b, 0.172, 0.349, 40, 40, f.paint)
  }
  patch(g, 'Air dam underside', f.lower, 120, 5, (u, v) => {
    const p = skin(u, 0.115, s)
    return p.lerp(V(-1.669, 0.115, p.z), v)
  })
  sweep(g, 'Lip seal', f.seal, 0.002, (t) => skin(t, 0.16, s), 120)
  sweep(g, 'Lip bead', f.dark, 0.002, (t) => skin(t, 0.123, s), 120)
}

function airDuct(g: T.Group, f: Finish, s: number, opening: Opening, m: Materials) {
  const center = opening === CENTER
  const lip = aperture(g, f, s, opening)
  const wall = (t: number, d: number) => {
    const a = lip(t)
    const b = center
      ? V(-1.878, 0.252 + 0.83 * (a.y - 0.252), a.z * 0.88)
      : V(-1.82, 0.269 + 0.932 * (a.y - 0.269), a.z * 0.792 + s * 0.115)
    return a.lerp(b, d)
  }
  const n = center ? 3 : 4
  const join = center ? 0.175 : 0.49
  for (const [a, b, mat] of [
    [0, join, m.recess],
    [join, 1, m.depth],
  ] as const) {
    patch(g, 'Duct return', mat, n * 40, 6, (u, v) => wall(n * u, mix(a, b, v)), s < 0)
  }
  if (center) {
    patch(g, 'Intercooler', m.grille, 2, 2, (u, v) => V(-1.877, 0.18 + v * 0.16, 0.332 * s * u), s < 0)
    for (const y of [0.221, 0.284]) {
      sweep(g, 'Cooling tubes', f.dark, 0.003, (t) => V(-1.897, y, s * (0.303 * t)), 18)
    }
    for (const z of [0.063, 0.206]) {
      add(g, 'Core support', new T.BoxGeometry(0.013, 0.15, 0.008), f.dark, -1.898, 0.251, s * z)
    }
    // Paired moulded indexing tabs at the bottom of the central opening.
    patch(
      g,
      'Intake guide',
      f.paint,
      20,
      9,
      (u, v) => {
        const a = u * 2 - 1
        const y = 0.18 + 0.025 * Math.exp(-((a / 0.37) ** 2)) * (1 - v)
        const p = skin(0.158 + a * 0.021, 0.185, s)
        p.x += 0.006 + 0.036 * v
        p.y = y
        return p
      },
      s < 0,
    )
  } else {
    patch(g, 'Fog light backing', m.depth, 8, 6, (u, v) =>
      V(-1.819, 0.2 + v * 0.152, s * (0.435 + 0.272 * u)),
    )
    fogLamp(g, f, s, m)
  }
}

function fogLamp(g: T.Group, f: Finish, s: number, m: Materials) {
  const lamp = new T.Group()
  lamp.name = 'Fog lamp'
  g.add(lamp)
  lamp.position.set(-1.946, 0.263, s * 0.531)
  lamp.rotation.y = s * 0.024
  const r = 0.043
  const ring = (q: number, v: number, x: number) => {
    const a = q * PI * 2
    return V(x, r * v * Math.sin(a), r * v * Math.cos(a))
  }
  const dish = (u: number, v: number) => ring(u, 0.074 + 0.926 * v, 0.04 * (1 - v * v))
  const lens = (u: number, v: number) => ring(u, v, -0.0034 - 0.01 * (1 - v * v))
  add(
    lamp,
    'Rear casing',
    new T.CylinderGeometry(0.047, 0.047, 0.096, 38).rotateZ(PI / 2),
    f.dark,
    0.088,
  )
  patch(lamp, 'Reflector shell', f.dark, 44, 3, (u, v) => ring(u, 1.037, 0.048 * v))
  add(lamp, 'Lamp mount', new T.BoxGeometry(0.046, 0.103, 0.022), f.seal, 0.081, 0, -s * 0.022)
  patch(lamp, 'Faceted reflector', m.metal, 48, 8, dish)
  for (let j = 0; j < 17; j++) {
    sweep(
      lamp,
      'Reflector facets',
      m.fog,
      0.00087,
      (t) => dish(j / 17, 0.32 + 0.662 * t).add(V(-0.0004, 0, 0)),
      8,
    )
  }
  sweep(lamp, 'Fog lamp clamp', m.metal, 0.0037, (t) => ring(t, 0.965, -0.0032), 52)
  sweep(lamp, 'Fog lamp seal', f.seal, 0.003, (t) => ring(t, 1.088, 0.0008), 52)
  patch(lamp, 'Fog lamp glass', m.glass, 48, 9, lens)
  oval(lamp, 'Halogen bulb', m.fog, V(0.008, 0, 0), 0.014, 0.016, 0.016, 24)
  for (let j = -4; j <= 4; j++) {
    const h = j / 5.2
    sweep(
      lamp,
      'Lens flute',
      m.fog,
      0.00047,
      (t) => {
        const v = Math.sqrt(1 - h * h) * (2 * t - 1)
        return V(-0.0032 - 0.01 * (1 - h * h - v * v), v * r, h * r)
      },
      12,
    )
  }
  const flare = new T.Sprite(m.glow)
  flare.position.x = -0.028
  flare.scale.set(0.295, 0.275, 1)
  lamp.add(flare)
}

function marker(g: T.Group, f: Finish, s: number, m: Materials) {
  const o = MARKER
  const lip = aperture(g, f, s, o)
  function section(t: number, r: number, d: number) {
    const [u, y] = rim(o, t)
    const p = skin(mix(o.center[0], u, r), mix(o.center[1], y, r), s)
    return offset(p, s, d)
  }
  patch(g, 'Smoked lamp backing', m.shell, 160, 6, (u, v) => section(4 * u, v, 0.062))
  patch(g, 'Lamp well', m.shell, 160, 5, (u, v) => lip(4 * u).lerp(section(4 * u, 1, 0.062), v))
  sweep(g, 'Black lens gasket', f.seal, 0.0035, (t) => lip(4 * t), 160)
  sweep(g, 'Metalized lens edge', m.metal, 0.00163, (t) => section(4 * t, 0.962, 0.008), 160)
  patch(
    g,
    'Turn signal lens',
    m.glass,
    160,
    16,
    (u, v) => section(4 * u, v, 0.004 - 0.009 * (1 - v * v)),
    s < 0,
  )
  for (const [i, u, y, r] of [
    [0, 0.531, 0.41, 0.032],
    [1, 0.634, 0.428, 0.038],
  ]) {
    const lamp = i ? m.amber : m.position
    const circle = (t: number, q: number, d: number) => {
      const a = t * 2 * PI
      return offset(skin(u + q * r * Math.cos(a), y + r * q * Math.sin(a), s), s, d)
    }
    patch(g, 'Reflector bell', m.metal, 40, 8, (t, v) =>
      circle(t, 0.281 + 0.719 * v, 0.06 - 0.042 * v * v),
    )
    patch(g, 'Reflector surround', m.shell, 40, 6, (t, v) => circle(t, 1.05, 0.018 + 0.044 * v))
    sweep(g, 'Projector rim', i ? m.shell : m.metal, 0.0024, (t) => circle(t, 1, 0.016), 48)
    sweep(g, 'Projector bezel', f.dark, 0.0019, (t) => circle(t, 1.09, 0.017), 48)
    patch(g, i ? 'Amber diffuser' : 'Position bulb', lamp, 38, 9, (u, v) =>
      circle(u, v * (i ? 0.954 : 0.759), 0.012 + 0.012 * v * v),
    )
    for (let j = 0; j < 12; j++) {
      sweep(
        g,
        'Reflector ribs',
        m.metal,
        0.0007,
        (v) => circle(j / 12, 0.82 + 0.168 * v, 0.032 - 0.015 * v),
        3,
      )
    }
    if (i === 1) {
      sweep(g, 'Amber crown', m.amber, 0.00156, (t) => circle(t, 0.756, 0.017), 36)
      sweep(g, 'Lamp cap', m.amber, 0.0018, (t) => circle(t, 0.31, 0.011), 32)
      for (let j = 0; j < 11; j++) {
        const z = 0.73 * Math.cos((j * PI) / 10)
        sweep(
          g,
          'Indicator flute',
          lamp,
          0.00067,
          (t) => {
            const h = (2 * t - 1) * Math.sqrt(0.799 - z * z)
            return circle(Math.atan2(h, z) / (2 * PI), Math.hypot(z, h), 0.011 + 0.012 * (z * z + h * h))
          },
          7,
        )
      }
    } else {
      sweep(g, 'Pilot bulb ring', m.metal, 0.0017, (t) => circle(t, 0.456, 0.012), 32)
      oval(g, 'Pilot beam', m.position, circle(0, 0, 0.011), 0.009, 0.009, 0.009, 18)
    }
  }
}

function emblem(g: T.Group, f: Finish, m: Materials) {
  const y = 0.494
  const h = 0.021
  const crest = new T.Group()
  crest.name = 'Mazda wings'
  g.add(crest)
  crest.position.copy(skin(0, y, 1)).add(V(-0.004, 0.003, 0))
  const span = skin(0, y + 0.005, 1).sub(skin(0, y - 0.005, 1))
  crest.rotation.z = -Math.atan2(span.x, span.y)
  const signed = (v: number) => Math.sign(v) * Math.abs(v) ** 0.841
  function ring(t: number, v: number, x: number) {
    const a = t * PI * 2
    return V(x, h * signed(Math.sin(a)) * v, 0.039 * signed(Math.cos(a)) * v)
  }
  sweep(crest, 'Badge backing', f.dark, 0.0037, (t) => ring(t, 1, 0.001), 60)
  sweep(crest, 'Chrome ellipse', m.metal, 0.0036, (t) => ring(t, 1, -0.0015), 60)
  for (const side of [-1, 1]) {
    const wing = (u: number, v: number) => {
      const a = 0.0098 * (1 - (1 - u) ** 0.8) - 0.0027 * (1 - u) ** 5 + 0.0018 * Math.sin(u * 2 * PI)
      const height = 0.011 * (1 - u ** 1.6) + 0.002
      return V(-0.002 - 0.0023 * Math.sin(PI * v), a - (1 - v) * height, side * u * 0.036)
    }
    patch(crest, 'Wing blade', m.metal, 26, 9, wing)
    sweep(crest, 'Upper wing edge', m.metal, 0.0012, (t) => wing(t, 1), 26)
    sweep(crest, 'Lower wing edge', m.metal, 0.0013, (t) => wing(t, 0), 26)
  }
}

export function createBumper(body: T.Group, f: Finish) {
  const m = materials(f)
  for (const s of [-1, 1]) {
    cover(body, f, s)
    airDuct(body, f, s, CENTER, m)
    airDuct(body, f, s, FOG, m)
    marker(body, f, s, m)
  }
  emblem(body, f, m)
  return (lit: boolean) => {
    m.position.emissiveIntensity = lit ? 1.34 : 0.074
    m.amber.emissiveIntensity = lit ? 0.112 : 0.038
    m.fog.emissiveIntensity = lit ? 1.86 : 0.016
    m.glow.opacity = lit ? 0.42 : 0
  }
}
