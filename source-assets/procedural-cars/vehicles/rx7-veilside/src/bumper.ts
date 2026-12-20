import * as T from 'three'
import { V, PI, add, mat, patch, sweep, smooth, spline, mix, tex, type Finish } from './geometry'

// The lower joint of the two lamp pods and the leading edge of the hood.
const BROW = [
  [0, -2.054, 0.514],
  [0.227, -2.049, 0.512],
  [0.363, -2.036, 0.499],
  [0.451, -2.03, 0.475],
  [0.566, -2.011, 0.468],
  [0.682, -1.98, 0.478],
  [0.776, -1.934, 0.494],
  [0.863, -1.865, 0.508],
  [0.915, -1.795, 0.5],
  [0.934, -1.751, 0.492],
  [0.942, -1.705, 0.484],
  [0.944, -1.669, 0.477],
]
export function brow(z: number, s: number) {
  return V(spline(BROW, z), spline(BROW, z, 2), s * z)
}

const SIDE = [
  [0.115, 0.9],
  [0.133, 0.93],
  [0.153, 0.934],
  [0.16, 0.93],
  [0.176, 0.918],
  [0.212, 0.914],
  [0.268, 0.921],
  [0.34, 0.936],
  [0.4, 0.943],
  [0.477, 0.944],
  [0.512, 0.94],
]
const HEIGHT = [
  [0.115, -2.208],
  [0.119, -2.234],
  [0.126, -2.239],
  [0.136, -2.236],
  [0.141, -2.22],
  [0.15, -2.201],
  [0.165, -2.18],
  [0.196, -2.17],
  [0.26, -2.152],
  [0.335, -2.147],
  [0.384, -2.16],
  [0.405, -2.157],
  [0.443, -2.131],
  [0.476, -2.103],
  [0.514, -2.054],
]
// An independent plan curve keeps lateral cuts regular near the bumper returns.
const PLAN = [
  [-0.22, 0.019, -0.217],
  [0, 0, 0],
  [0.22, 0.019, 0.217],
  [0.37, 0.042, 0.363],
  [0.49, 0.076, 0.476],
  [0.58, 0.121, 0.571],
  [0.717, 0.231, 0.72],
  [0.814, 0.348, 0.817],
  [0.876, 0.487, 0.891],
  [0.936, 0.702, 0.932],
  [0.974, 0.891, 0.943],
  [1, 1, 0.944],
]
function skin(u: number, y: number, s: number) {
  const z = Math.min(0.944, spline(PLAN, u, 2))
  const top = brow(z, s)
  const h = y + (top.y - 0.514) * ((y - 0.115) / 0.399) ** 3
  const arc = spline(PLAN, u)
  const cap = smooth(0.35, 0.514, y)
  const side = smooth(0.655, 1, u) * (1 - cap * smooth(0.421, 0.494, h))
  const w = z + (spline(SIDE, h) - 0.944) * side
  const flare = smooth(0.37, 0.64, u) * smooth(0.921, 0.69, u)
  const lip = flare * smooth(0.27, 0.15, y)
  const cheek =
    smooth(0.46, 0.548, u) * smooth(0.704, 0.59, u) * Math.sin((PI * (y - 0.115)) / 0.399)
  const x =
    mix(spline(HEIGHT, y), -1.669, arc) +
    (top.x - mix(-2.054, -1.669, arc)) * cap -
    0.041 * lip -
    0.036 * cheek
  return V(x, h - lip * 0.018, s * w)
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
    c.fillStyle = '#21262b'
    c.fillRect(0, 0, 512, 160)
    for (let i = 0; i < 512; i += 7) {
      c.fillStyle = '#515860'
      c.fillRect(i, 0, 2, 160)
      c.fillStyle = '#9a9eaa'
      c.fillRect(i, 0, 1, 160)
    }
    for (let j = 4; j < 160; j += 12) {
      c.fillStyle = '#ababab'
      c.fillRect(0, j, 512, 1.7)
      c.fillStyle = '#0b0d10'
      c.fillRect(0, j + 2, 512, 2)
    }
  })

  const marker = mat(0xc36411, 0.44, 0.15)
  marker.name = 'Fortune • amber marker'
  marker.emissive.setHex(0xff841f)
  return { recess, depth, grille, marker }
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
  bounds: [0, 0.518, 0.144, 0.422],
  center: [0, 0.273],
  rim: [
    [-0.305, -0.145, 0.159],
    [0, 0, 0.159],
    [0.31, 0.148, 0.159],
    [0.75, 0.367, 0.163],
    [0.955, 0.459, 0.17],
    [1, 0.475, 0.181],
    [1.125, 0.475, 0.207],
    [1.57, 0.436, 0.322],
    [1.797, 0.421, 0.364],
    [2, 0.403, 0.38],
    [2.127, 0.358, 0.38],
    [2.57, 0.186, 0.378],
    [3, 0, 0.376],
    [3.37, -0.186, 0.378],
  ],
}
const BRAKE: Opening = {
  bounds: [0.518, 0.91, 0.144, 0.422],
  center: [0.703, 0.282],
  rim: [
    [0, 0.614, 0.18],
    [0.11, 0.642, 0.171],
    [0.58, 0.769, 0.175],
    [0.878, 0.826, 0.195],
    [1, 0.843, 0.213],
    [1.215, 0.85, 0.25],
    [1.69, 0.856, 0.329],
    [1.911, 0.851, 0.373],
    [2, 0.837, 0.382],
    [2.198, 0.798, 0.38],
    [2.56, 0.711, 0.358],
    [2.874, 0.647, 0.336],
    [3, 0.63, 0.327],
    [3.181, 0.62, 0.304],
    [3.833, 0.604, 0.205],
    [4, 0.614, 0.18],
  ],
}
function border(o: Opening, t: number) {
  const [left, right, low, high] = o.bounds
  const u = t < 1 ? t : t < 2 ? 1 : t < 3 ? 3 - t : 0
  const v = t < 1 ? 0 : t < 2 ? t - 1 : t < 3 ? 1 : 4 - t
  return [mix(left, right, u), mix(low, high, v)]
}
function rim(o: Opening, t: number) {
  return [spline(o.rim, t), spline(o.rim, t, 2)]
}
function offset(p: T.Vector3, s: number, d: number) {
  const side = smooth(0.27, 0.85, Math.abs(p.z))
  const up = smooth(0.345, 0.487, p.y)
  return p.add(V((1 - 0.18 * side - 0.14 * up) * d, -0.49 * up * d, -s * side * 0.37 * d))
}
function aperture(g: T.Group, f: Finish, s: number, o: Opening) {
  const edge = o === CENTER ? 0.016 : 0.012
  const skinAt = (t: number, v: number) => {
    const [a, b] = border(o, t)
    const [u, y] = rim(o, t)
    const dist = Math.hypot(u - a, y - b)
    const k = Math.min(0.834, edge / dist)
    // Roll the paint into the opening on a circular fillet.
    const q =
      v < 0.67 ? mix(0, 1 - k, v / 0.67) : 1 - k + k * Math.sin((0.5 * PI * (v - 0.67)) / 0.33)
    const depth = edge * (v < 0.67 ? 0 : 1 - Math.cos((0.5 * PI * (v - 0.67)) / 0.33))
    return offset(skin(mix(a, u, q), mix(b, y, q), s), s, depth)
  }
  const n = o === CENTER ? 3 : 4
  const nx = n * 40,
    ny = 30
  const mesh = patch(
    g,
    'Rounded intake surround',
    f.paint,
    nx,
    ny,
    (u, v) => skinAt(n * u, v),
    s < 0,
  )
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
  const band = (a: number, b: number, c: number, d: number, material: T.Material, n: number) => {
    patch(
      g,
      'Fortune bumper',
      material,
      40,
      n,
      (u, v) => skin(mix(a, b, u), mix(c, d, v), s),
      s < 0,
    )
  }
  for (const [a, b] of [
    [0, 0.518],
    [0.518, 0.91],
    [0.91, 1],
  ]) {
    band(a, b, 0.115, 0.144, f.lower, 15)
    if (a === 0.91) band(a, b, 0.144, 0.422, f.paint, 39)
    band(a, b, 0.422, 0.514, f.paint, 26)
  }
  // The end of the carbon foil climbs to the matching side sill.
  patch(g, 'Corner splitter', f.lower, 30, 9, (u, v) => {
    const p = skin(mix(0.91, 1, u), mix(0.144, 0.16, v), s)
    return p.add(V(-0.002, 0, 0.001 * s))
  })
  patch(g, 'Air dam underside', f.lower, 128, 6, (u, v) => {
    const p = skin(u, 0.115, s)
    return p.lerp(V(-1.669, 0.115, p.z), v)
  })
  sweep(g, 'Spoiler beading', f.dark, 0.002, (t) => skin(t, 0.144, s), 132)
  sweep(g, 'Lip bead', f.dark, 0.002, (t) => skin(t, 0.121, s), 136)
  // Small elliptical amber lamps recessed into the upper bumper reveal.
}
function duct(g: T.Group, f: Finish, s: number, o: Opening, m: Materials) {
  const lip = aperture(g, f, s, o)
  const central = o === CENTER
  const n = central ? 3 : 4
  const wall = (t: number, d: number) => {
    const a = lip(t)
    const b = central
      ? V(-1.994, 0.268 + 0.88 * (a.y - 0.268), a.z * 0.927)
      : V(-1.771, 0.275 + 0.75 * (a.y - 0.275), a.z * 0.728 + s * 0.176)
    return a.lerp(b, d)
  }
  const boundary = central ? 0.183 : 0.223
  for (const [from, to, material] of [
    [0, boundary, m.recess],
    [boundary, 1, m.depth],
  ] as const) {
    patch(
      g,
      'Moulded duct wall',
      material,
      40 * n,
      8,
      (u, v) => wall(u * n, mix(from, to, v)),
      s < 0,
    )
  }
  if (central) {
    patch(
      g,
      'Front mount intercooler',
      m.grille,
      6,
      6,
      (u, v) => V(-1.993, 0.151 + 0.244 * v, u * 0.477 * s),
      s < 0,
    )
    for (let i = 0; i < 14; i++) {
      const y = 0.168 + i * 0.0158
      add(
        g,
        'Extruded cooling bar',
        new T.BoxGeometry(0.012, 0.0039, 0.458),
        f.chrome,
        -1.997,
        y,
        0.229 * s,
      )
    }
    const support = mat(0x555c69, 0.65, 0.42)
    for (const z of [0.341, 0.395]) {
      add(
        g,
        'Intercooler tank band',
        new T.BoxGeometry(0.011, 0.249, 0.019),
        support,
        -2.006,
        0.27,
        s * z,
      )
    }
    // Angled V-struts at the two outside edges of the central duct.
    patch(
      g,
      'Vane',
      f.lower,
      18,
      14,
      (u, v) => {
        const z = mix(0.396, 0.314, v) + 0.018 * Math.sin(PI * v)
        return V(-2.103 + 0.091 * u + 0.011 * v, 0.155 + 0.221 * v, s * (z - 0.038 * u))
      },
      s < 0,
    )
  } else {
    const mesh = mat(0x11141a, 0.11, 0.69)
    mesh.name = 'Fortune • side grille'
    mesh.map = tex(512, 216, (c) => {
      c.fillStyle = '#2c2d32'
      c.fillRect(0, 0, 512, 216)
      c.lineWidth = 1.4
      c.strokeStyle = '#eeeef4'
      for (let k = -128; k < 628; k += 13) {
        c.beginPath()
        c.moveTo(k, 0)
        c.lineTo(k + 125, 216)
        c.moveTo(k, 0)
        c.lineTo(k - 125, 216)
        c.stroke()
      }
    })
    patch(
      g,
      'Brake duct mesh',
      mesh,
      6,
      8,
      (u, v) => V(-1.769, 0.158 + 0.246 * v, s * (0.56 + 0.312 * u)),
      s < 0,
    )
    // Body-coloured flying fin bridges the intake.
    const vane = (u: number, v: number) => {
      const t = PI * 2 * v
      const q = skin(mix(0.581, 0.868, u), 0.236 + 0.054 * u - 0.019 * Math.sin(PI * u), s)
      return q.add(
        V(
          0.041 - 0.035 * Math.cos(t) + 0.023 * u,
          0.006 - 0.008 * Math.cos(t) + 0.009 * Math.sin(t),
          -s * 0.014,
        ),
      )
    }
    patch(g, 'Brake vane', f.paint, 48, 22, vane, s < 0)
    const point = (u: number, v: number, d: number) =>
      skin(0.703 + u * 0.045, 0.424 + 0.012 * u + 0.008 * v, s).add(V(-d, 0, s * d * 0.46))
    patch(g, 'Marker seal', f.seal, 28, 6, (u, v) =>
      point(2.08 * (u - 0.5), 2.35 * (v - 0.5), 0.0016),
    )
    patch(g, 'Marker lamp', m.marker, 28, 6, (u, v) => point(2 * (u - 0.5), 2 * (v - 0.5), 0.0033))
    for (let j = -10; j <= 10; j++)
      sweep(
        g,
        'Indicator rib',
        m.marker,
        0.00077,
        (t) => point(j * 0.093, 1.83 * (t - 0.5), 0.004),
        4,
      )
  }
}
function script(g: T.Group) {
  const m = mat(0xffffff, 0.28, 0.264)
  m.name = 'VeilSide • grille badge'
  m.map = tex(768, 174, (c) => {
    c.fillStyle = '#080b11'
    c.fillRect(0, 0, 768, 174)
    c.strokeStyle = '#a0adb4'
    c.lineWidth = 9
    c.strokeRect(3, 3, 762, 168)
    c.fillStyle = '#fafcff'
    c.font = 'bold italic 164px Georgia,serif'
    c.translate(385, 138)
    c.transform(1, 0, -0.14, 1, 0, 0)
    c.textAlign = 'center'
    c.fillText('VeilSide', 0, 0, 704)
    c.fillRect(-310, 5, 614, 3)
  })
  patch(g, 'Fortune nameplate', m, 8, 3, (u, v) => V(-2.044, 0.244 + 0.065 * v, 0.282 * (u - 0.5)))
}
export function createBumper(body: T.Group, f: Finish) {
  const m = materials(f)
  for (const s of [-1, 1]) {
    cover(body, f, s)
    duct(body, f, s, CENTER, m)
    duct(body, f, s, BRAKE, m)
  }
  script(body)
  return (low: boolean, high = false, fog = false) => {
    m.marker.emissiveIntensity = fog ? 1.04 : low || high ? 0.22 : 0.036
  }
}
