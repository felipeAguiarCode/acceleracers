import * as T from 'three'
import {
  V,
  PI,
  add,
  mat,
  patch,
  sweep,
  spline,
  oval,
  tex,
  mix,
  smooth,
  haloTexture,
  type Finish,
} from './geometry'
import { tailJoin } from './shape'

type Pt = T.Vector3
type MapPoint = (u: number, v: number) => Pt
type Row = (t: number) => Pt
type Paint = T.Material
type Group = T.Group
type Profile = number[][]
const line =
  (a: Pt, b: Pt): Row =>
  (t) =>
    a.clone().lerp(b, t)
const P = (g: Group, m: Paint, fn: MapPoint, n = 14, k = 4) => {
  return patch(g, m.name || 'Rear trim', m, n, k, fn)
}
function bridge(g: Group, m: Paint, a: Row, b: Row, n = 14, k = 3) {
  return P(g, m, (u, v) => a(u).lerp(b(u), v), n, k)
}
function quad(g: Group, m: Paint, a: Pt, b: Pt, c: Pt, d: Pt) {
  return bridge(g, m, line(a, b), line(d, c), 5, 4)
}
function edge(g: Group, m: Paint, w: number, fn: Row, n = 14) {
  return sweep(g, m.name || 'Detail', m, w, fn, n)
}
function coat(n: string, h: number, metal: number, r: number) {
  const m = mat(h, metal, r)
  m.name = n
  return m
}
// A thin stamped plate. The callback maps local in-plane coordinates and depth to the folded body.
function plate(
  g: Group,
  m: Paint,
  outline: Profile,
  point: (a: number, b: number, d: number) => Pt,
  depth = 0.008,
  round = 0.0015,
  holes: Profile[] = [],
) {
  const loop = (pts: Profile) => new T.Shape(pts.map(([u, v]) => new T.Vector2(u, v)))
  const shape = loop(outline)
  shape.holes.push(...holes.map(loop))
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: round > 0,
    bevelSize: round,
    bevelThickness: round,
    bevelSegments: 2,
    curveSegments: 8,
  })
  const v = geo.attributes.position
  for (let i = 0; i < v.count; i++) {
    const p = point(v.getX(i), v.getY(i), v.getZ(i))
    v.setXYZ(i, p.x, p.y, p.z)
  }
  geo.computeVertexNormals()
  return add(g, m.name, geo, m)
}
const faceX = (z: number) => 2.304 - 0.212 * z * z
const face = (z: number, y: number, s: number, offset = 0) => V(faceX(z) + offset, y, z * s)
const shoulder = (z: number) => (z < 0.642 ? 0.772 + 0.0005 * z : 0.772321 + (z - 0.642) * 0.258)
const rim = (z: number, s: number) => face(z, shoulder(z), s)
const outer = (t: number, s: number) => {
  const z = 0.86 + 0.035 * t + 0.007 * Math.sin(PI * t)
  return face(z, 0.813 - 0.198 * t, s, 0.003 * Math.sin(PI * t))
}
const flank = (t: number, s: number) => {
  // Point on the trailing edge of the pointed outer diffuser strake.
  const z = mix(0.895, 1.003, t)
  return V(mix(faceX(0.895), 2.302, t), mix(0.615, 0.438, t), s * z)
}

function quarters(g: Group, f: Finish, s: number) {
  const join = (u: number) => tailJoin(u, s)
  const crown = (q: number) => {
    if (q <= 0.31) return rim((0.642 * q) / 0.31, s)
    if (q <= 0.385) return rim(mix(0.642, 0.719, (q - 0.31) / 0.075), s)
    if (q <= 0.5) return rim(mix(0.719, 0.816, (q - 0.385) / 0.115), s)
    if (q <= 0.59) return rim(0.816, s).lerp(outer(0, s), (q - 0.5) / 0.09)
    if (q <= 0.7) return outer((0.474 * (q - 0.59)) / 0.11, s)
    if (q <= 0.81) return outer(0.474 + (0.526 * (q - 0.7)) / 0.11, s)
    return join(0.914)
  }
  const shell = (q: number, t: number) => {
    const p = join(q).lerp(crown(q), t)
    const arc = Math.sin(t * PI)
    p.y += arc * (0.007 + 0.018 * smooth(0.34, 0.5, q)) * (1 - smooth(0.59, 0.8, q))
    p.z += s * 0.024 * arc * smooth(0.48, 0.65, q) * (1 - smooth(0.73, 0.81, q))
    return p
  }
  // Lead three sections into the centreline and the two open hot-air extractor ducts.
  const sections = [0, 0.072, 0.31, 0.385, 0.5, 0.59, 0.7, 0.81]
  for (let i = 0; i < sections.length - 1; i++) {
    const [a, b] = [sections[i], sections[i + 1]]
    const m = i <= 1 ? f.carbon : f.paint
    P(g, m, (u, v) => shell(mix(a, b, u), v), 18, 13)
  }
  // The two triangular deck panels converge on the dorsal blade.
  const deck = (u: number, t: number) => {
    const p = join(0.284 * u).lerp(V(2.319 - 0.018 * u, 0.854 - 0.018 * u, 0.042 * s * u), t)
    p.y += 0.004 + 0.012 * Math.sin(t * PI) * (1 - u)
    return p
  }
  P(g, f.paint, deck, 18, 22)
  bridge(
    g,
    f.carbon,
    (u) => deck(u, 0),
    (u) => deck(u, 0).add(V(0.001, -0.018, 0)),
    18,
    1,
  )
  const sidewall = (t: number) => deck(1, t)
  bridge(g, f.carbon, sidewall, (t) => sidewall(t).add(V(-0.016, -0.028 * t - 0.002, 0)), 27, 2)
  edge(g, f.paint, 0.003, sidewall, 31)
  edge(g, f.seal, 0.0027, (u) => deck(u, 0.023), 21)
  // Gearbox cooling outlets under the dark triangular shoulder of each panel.
  for (const [t0, t1, a] of [
    [0.093, 0.326, 0.221],
    [0.362, 0.592, 0.157],
    [0.628, 0.93, 0.081],
  ]) {
    const lip = (t: number, b: number, drop = 0) => {
      const p = shell(mix(a + 0.049 * (1 - b), 0.296, t), mix(t0, t1 - 0.046 * (2 * t - 1) ** 2, b))
      const side = 1 - 0.58 * (2 * t - 1) ** 6
      p.y += 0.001 + 0.054 * b * side * (1 - drop)
      p.x += 0.009 * b * side - 0.011 * drop
      // Taper the inner ends to the splayed sides of the deck.
      const z0 = 0.611 - 1.037 * (p.x - 1.762)
      p.z = s * mix(z0, 0.621, t)
      return p
    }
    P(g, f.carbon, lip, 24, 8)
    for (const j of [0, 1])
      bridge(
        g,
        f.carbon,
        (t) => lip(j, t),
        (t) => lip(j, t, 1),
        13,
        1,
      )
    edge(g, f.dark, 0.0042, (t) => lip(t, 1), 27)
    bridge(
      g,
      f.seal,
      (t) => lip(t, 1),
      (t) => lip(t, 1, 1),
      27,
    )
    edge(g, f.carbon, 0.0038, (t) => lip(t, 1, 1))
  }
  // Triangular buttress at the corner of the painted bodywork.
  const rimside = (t: number) => join(0.81 + 0.104 * t)
  bridge(g, f.paint, rimside, (t) => outer(1, s).lerp(join(0.914), t), 17, 12)
  const a = join(0.914),
    b = outer(1, s),
    c = flank(1, s)
  quad(g, f.carbon, a, b, c, c)
  const toe = V(2.106, 0.182, 1.004 * s)
  quad(g, f.carbon, join(1), a, c, toe)
  edge(g, f.red, 0.0064, line(join(1), toe))
  edge(g, f.carbon, 0.0057, line(a, b))
  const stop = V(2.102, 0.182, 0.967 * s)
  quad(g, f.dark, c, toe, stop, V(c.x, c.y, 0.972 * s))
  // Dark inner faces keep the extraction channel separate from the wheel well.
  quad(
    g,
    f.seal,
    V(1.764, 0.122, 0.704 * s),
    V(1.764, 0.154, 0.998 * s),
    V(1.764, 0.496, 0.996 * s),
    V(1.764, 0.497, 0.707 * s),
  )
  quad(g, f.carbon, stop, toe, join(1), V(1.765, 0.144, 0.967 * s))
  // Horizontal corner fences.
  for (const j of [0, 1]) {
    const y = 0.218 + j * 0.126
    const x = 2.1 + 0.106 * j
    const outerZ = 0.989 - j * 0.01
    const p = (u: number, v: number) =>
      V(mix(1.765, x + 0.012 * v, u), y - 0.023 * (1 - u) + 0.017 * v, s * mix(0.702, outerZ, v))
    P(g, f.carbon, p, 13, 5)
    edge(g, f.dark, 0.0065, (t) => p(1, t))
    bridge(
      g,
      f.dark,
      (t) => p(1, t),
      (t) => p(1, t).add(V(-0.033, -0.042, 0)),
      10,
      1,
    )
  }
}

function lettering(g: Group, f: Finish) {
  const line1 = (w: number, y: number, z: number) => V(faceX(z) + w, y, z)
  const graphite = coat('Rear badge plaque', 0x17191d, 0.45, 0.238)
  const sign = coat('Lamborghini rear script', 0xffffff, 0.51, 0.206)
  sign.transparent = true
  sign.alphaTest = 0.37
  sign.map = tex(1152, 192, (c) => {
    c.clearRect(0, 0, 1152, 192)
    c.fillStyle = '#eeeeea'
    c.strokeStyle = '#fafafe'
    c.lineJoin = 'round'
    c.lineCap = 'round'
    // Hand traced connected script at a fixed aspect ratio, independent of host fonts.
    c.setTransform(5, 0, -2.12, 4.98, 55, 23)
    c.lineWidth = 2.88
    c.beginPath()
    const glyphs: { [key: string]: [number, string] } = {
      L: [28, 'M8 18 C-8 23 1 30 9 23 C14 17 16 3 25 2 C34 1 27 15 16 16 M2 25 C10 20 15 34 27 17'],
      a: [14, 'M12 15 C13 9 1 12 1 20 C1 26 6 24 12 14 Q5 32 16 18'],
      m: [24, 'M-1 20 L5 12 L2 23 Q10 8 12 13 L10 23 C16 11 21 9 19 16 C15 26 20 25 26 17'],
      b: [14, 'M-1 21 C4 14 14 2 10 2 C7 1 -2 23 4 23 C12 24 16 11 11 12 C8 12 10 21 16 16'],
      o: [14, 'M10 12 C5 10 -3 23 4 23 C10 24 16 11 10 12 C7 13 9 20 16 17'],
      r: [14, 'M-1 20 L5 13 C9 8 3 8 3 12 Q3 15 10 13 C3 26 11 24 15 17'],
      g: [15, 'M12 15 C13 9 1 12 1 20 C1 27 8 22 12 13 C9 22 8 34 1 32 C-4 28 10 24 17 17'],
      h: [17, 'M-1 21 C4 14 14 2 10 2 C7 1 3 15 1 23 Q14 4 12 17 Q8 30 18 17'],
      i: [9, 'M-1 20 L5 12 C0 23 3 27 10 17 M7 8 L7.5 7.5'],
      n: [17, 'M-1 20 L5 12 L1 23 Q14 4 12 17 Q8 30 18 17'],
    }
    for (const letter of 'Lamborghini') {
      const [advance, d] = glyphs[letter]
      c.stroke(new Path2D(d))
      c.translate(advance, 0)
    }
  })
  plate(
    g,
    graphite,
    [
      [-0.151, 0.662],
      [-0.131, 0.764],
      [0.131, 0.764],
      [0.151, 0.662],
    ],
    (z, y, d) => line1(0.002 + d, y, z),
    0.015,
  )
  P(g, sign, (u, v) => line1(0.021, 0.696 + 0.055 * v, (0.5 - u) * 0.236), 32, 3)
  oval(g, 'Reverse camera', f.dark, V(2.327, 0.677, 0), 0.012, 0.011, 0.018)
  oval(g, 'Camera optic', f.seal, V(2.336, 0.677, 0), 0.006, 0.008, 0.008)
}

// Each light is set inside an intake that expands near the corner.
function lights(g: Group, f: Finish) {
  const body = coat('Smoked tail housings', 0x100c10, 0.34, 0.19)
  const luminous = coat('Veneno Y tail lamps', 0xe0060b, 0.195, 0.245)
  const pipe = coat('Rubine light guide', 0x820210, 0.32, 0.148)
  const outline = coat('Titanium lens surround', 0x7c7f84, 0.694, 0.237)
  luminous.emissive.setHex(0xff1005)
  pipe.emissive.setHex(0xef0003)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1a08,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
  for (const s of [1, -1]) {
    const t0 = (z: number) => face(z, 0.693, s)
    const q0 = (z: number) => face(z, 0.634 + 0.008 * z, s, -0.03)
    bridge(
      g,
      body,
      (t) => rim(t * 0.642, s),
      (t) => t0(t * 0.642),
      42,
    )
    bridge(
      g,
      f.carbon,
      (t) => t0(t * 0.642),
      (t) => q0(t * 0.642),
      42,
    )
    const root = t0(0.642)
    const bend = face(0.824, 0.586, s)
    const end = outer(1, s)
    quad(g, body, rim(0.642, s), rim(0.816, s), bend, root)
    bridge(
      g,
      body,
      (t) => outer(t, s),
      (t) => rim(0.816, s).lerp(bend, t),
      25,
    )
    quad(g, f.carbon, root, bend, end, q0(0.642))
    const corner = flank(1, s)
    const throat = V(2.09, 0.355, s * 0.882)
    quad(g, f.carbon, q0(0.642), end, corner, throat)
    quad(g, f.carbon, V(2.118, 0.144, s * 0.937), throat, corner, V(2.106, 0.182, 1.004 * s))
    // Bright louvers line the triangular cutouts.
    for (let j = 1; j < 6; j++) {
      const z = 0.681 + j * 0.031
      const h = mix(0.739, 0.625, j / 5),
        top = mix(0.747, 0.801, j / 5)
      edge(g, outline, 0.0017, (t) => face(z + 0.013 * t, mix(h, top, t), s, 0.003), 5)
    }
    edge(g, outline, 0.0047, (t) => outer(t, s), 24)
    edge(g, outline, 0.0055, (t) => rim(0.642 + 0.174 * t, s))
    edge(g, outline, 0.0044, line(rim(0.816, s), outer(0, s)))
    edge(g, outline, 0.0045, line(end, bend))
    edge(g, outline, 0.0037, line(bend, root))
    edge(g, outline, 0.0024, (t) => face(0.137 + 0.505 * t, 0.693, s, 0.0044))
    edge(g, outline, 0.0024, (t) => face(0.137 + 0.505 * t, 0.759, s, 0.0044))
    const guides = [
      [0.148, 0.725, 0.647, 0.728, 0.0095],
      [0.645, 0.728, 0.816, 0.794, 0.0081],
      [0.645, 0.727, 0.817, 0.602, 0.0081],
    ]
    for (const [a, b, c, d, r] of guides) {
      const pt = (t: number, sag: number) => face(mix(a, c, t), mix(b, d, t), s, sag)
      const start = a < 0.2 ? 0.108 : 0.0
      edge(g, outline, r + 0.0082, (t) => pt(t, 0.004), 35)
      edge(g, pipe, r + 0.0054, (t) => pt(mix(start * 0.54, 1, t), 0.007), 34)
      edge(g, luminous, r, (t) => pt(mix(start, 1, t), 0.014), 22)
      if (a < 0.2)
        for (let i = 0; i < 5; i++)
          oval(g, 'Reverse LED', f.chrome, pt(0.009 + i * 0.021, 0.019), 0.004, 0.0065, 0.0047, 12)
    }
    for (const z of [0.354, 0.64, 0.744]) {
      const halo = new T.Sprite(glow)
      halo.name = 'Rear light halo'
      halo.scale.set(0.34, 0.19, 1)
      halo.position.copy(face(z, 0.725, s, 0.048))
      g.add(halo)
    }
  }
  const apply = (brake: boolean, on: boolean) => {
    luminous.emissiveIntensity = brake ? 4.12 : on ? 1.58 : 0.338
    pipe.emissiveIntensity = brake ? 1.48 : on ? 0.45 : 0.095
    glow.opacity = brake ? 0.49 : on ? 0.167 : 0.006
  }
  apply(false, false)
  return apply
}

function truss(g: Group, f: Finish) {
  const iron = coat('Rear truss', 0x6d7076, 0.659, 0.303)
  const z = 0.321
  const shell = [
    [-0.425, 0.469],
    [-z, 0.615],
    [-0.28, 0.633],
    [0.28, 0.633],
    [z, 0.615],
    [0.425, 0.469],
    [0.327, 0.438],
    [-0.327, 0.438],
  ]
  const holes = [
    [
      [0, 0.613],
      [0.092, 0.484],
      [0.084, 0.476],
      [-0.084, 0.476],
      [-0.092, 0.484],
    ],
  ]
  for (const s of [-1, 1]) {
    holes.push([
      [0.056 * s, 0.616],
      [0.26 * s, 0.616],
      [0.27 * s, 0.601],
      [0.178 * s, 0.477],
      [0.157 * s, 0.477],
      [0.052 * s, 0.596],
    ])
    holes.push([
      [0.228 * s, 0.494],
      [0.298 * s, 0.575],
      [0.31 * s, 0.575],
      [0.368 * s, 0.494],
    ])
  }
  plate(g, iron, shell, (x, y, d) => V(2.198 + d - 0.093 * x * x, y, x), 0.044, 0.0065, holes)
  plate(g, f.seal, shell, (x, y, d) => V(2.081 + d, y, x))
  const cooling = coat('Gearbox cooler', 0x313338, 0.53, 0.392)
  for (let i = 0; i < 9; i++) {
    const y = 0.471 + i * 0.018
    edge(g, cooling, 0.00355, (t) => V(2.119, y, 0.674 * (t - 0.5)), 5)
  }
  for (const s of [-1, 1]) {
    edge(
      g,
      cooling,
      0.022,
      (t) => V(2.138 + 0.018 * Math.sin(t * PI), 0.427 + 0.21 * t, (0.171 - 0.024 * t) * s),
      11,
    )
    edge(g, iron, 0.017, (t) => V(2.107 + 0.043 * t, 0.515 + 0.118 * t, (0.028 + 0.002 * t) * s), 8)
  }

  // Recessed radiators and open hexagonal metal grids.
  const screen = coat('Expanded metal', 0x80838a, 0.585, 0.314)
  const back = coat('Rear radiator', 0x292c2f, 0.32, 0.44)
  const offset = (z: number, y: number) => 2.215 - 0.234 * z * z + 0.071 * (y - 0.494)
  for (const s of [1, -1]) {
    const q = (z: number, y: number, d = 0) => V(offset(z, y) + d, y, s * z)
    const layer = (z: number, y: number, d: number) => q(z, y, d - 0.027)
    const grille = [
      [0.248, 0.652],
      [0.643, 0.646],
      [0.905, 0.384],
      [0.858, 0.218],
      [0.536, 0.286],
      [0.278, 0.432],
    ]
    plate(g, f.seal, grille, layer)
    // Form the perforations directly as short tapered hexagonal tubes.
    const pos: number[] = [],
      normals: number[] = [],
      uv: number[] = []
    const tri = (a: Pt, b: Pt, c: Pt) => {
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
      for (const v of [a, b, c]) {
        pos.push(v.x, v.y, v.z)
        normals.push(n.x, n.y, n.z)
        uv.push(v.z, v.y)
      }
    }
    for (let j = 0; j < 13; j++) {
      const y = 0.349 + 0.021 * j
      for (let i = 0; i < 18; i++) {
        const z = 0.293 + 0.034 * (i + 0.5 * (j % 2))
        if (y < 0.42 && z < 0.712) continue
        if (z < 0.332 + (0.588 - y) * 0.55 || z > 1.257 - y - 0.012 || z > 0.854) continue
        const pt = (i: number, r: number, d: number) => {
          const t = (PI * i) / 3
          return q(z + 0.017 * r * Math.cos(t), y + 0.0137 * r * Math.sin(t), d)
        }
        for (let k = 0; k < 6; k++) {
          const a = pt(k, 1.19, 0),
            b = pt(k + 1, 1.19, 0),
            c = pt(k + 1, 0.975, 0),
            d = pt(k, 0.975, 0)
          tri(a, b, c)
          tri(c, d, a)
          const e = pt(k + 1, 0.972, -0.008),
            h = pt(k, 0.972, -0.008)
          tri(d, c, e)
          tri(e, h, d)
        }
      }
    }
    const mesh = new T.BufferGeometry()
    mesh.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    mesh.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    add(g, screen.name, mesh, screen)
    for (let j = 0; j < 10; j++) {
      const y = 0.452 + j * 0.018
      edge(g, back, 0.002, (t) => q(0.387 + t * 0.298, y, -0.012), 10)
    }
    bridge(
      g,
      f.carbon,
      (t) => face(0.642 * t, 0.634 + 0.008 * 0.642 * t, s, -0.03),
      (t) => q(0.649 * t, 0.612, -0.006),
      34,
    )
  }
}

const OUTLINE = [
  [0, 2.455, 0.454],
  [0.051, 2.452, 0.454],
  [0.302, 2.437, 0.454],
  [0.325, 2.431, 0.455],
  [0.398, 2.404, 0.488],
  [0.422, 2.398, 0.493],
  [0.623, 2.377, 0.493],
  [0.656, 2.365, 0.488],
  [0.695, 2.335, 0.455],
  [0.724, 2.304, 0.419],
  [0.733, 2.287, 0.393],
]
const diffuser = (z: number, s: number) => V(spline(OUTLINE, z), spline(OUTLINE, z, 2), s * z)
function diffuserTray(g: Group, f: Finish, s: number) {
  const lip = (u: number) => diffuser(0.733 * u, s)
  const root = (u: number) => V(1.728, 0.125 - 0.008 * u, 0.722 * s * u)
  const ramp = (u: number, v: number) => {
    const p = root(u).lerp(lip(u), v)
    p.y -= 0.072 * Math.sin(v * PI)
    return p
  }
  P(g, f.carbon, ramp, 68, 14)
  const ply = (u: number) => lip(u).add(V(-0.032, -0.043, 0))
  bridge(g, f.dark, ply, lip, 89)
  edge(g, f.red, 0.0046, lip, 94)
  // Diffuser topside and the exposed carbon keystone.
  const arch = (t: number) =>
    V(2.211 - 0.112 * t * t, 0.469 + 0.025 * smooth(0.49, 0.57, t), s * 0.733 * t)
  P(g, f.carbon, (u, v) => lip(u).lerp(arch(u), v), 78, 10)
  const hook = V(2.076, 0.126, 0.753 * s)
  const drop = (t: number) =>
    lip(1)
      .lerp(hook, t)
      .add(V(0.021 * Math.sin(t * PI), 0, 0))
  bridge(g, f.carbon, drop, (t) => ramp(1, 1 - t), 32, 13)
  bridge(g, f.carbon, drop, (t) => arch(1).lerp(V(1.836, 0.134, 0.749 * s), t), 32)
  edge(g, f.red, 0.0046, drop)
  for (const a of [0.305, 0.48]) {
    const upper = (t: number) => ramp(a / 0.733, mix(0.067, 0.874, t))
    const lower = (t: number) => V(mix(1.764, 2.128, t), 0.108, t * 0.011 * s + s * a)
    bridge(g, f.carbon, upper, lower, 28, 8)
    const strip = (t: number) => upper(1).lerp(lower(1), t)
    edge(g, f.red, 0.0047, strip)
    edge(g, f.dark, 0.0064, lower)
  }
}

function exhausts(g: Group, f: Finish) {
  const titanium = coat('Titanium exhaust tips', 0xaba8a0, 0.869, 0.239)
  const bronze = coat('Heat tint', 0xcebc99, 0.624, 0.282)
  const black = coat('Exhaust bore', 0x050406, 0.035, 0.983)
  // The outlets follow the aft rake of the vertical centre divider.
  const x = (y: number) => 2.176 + 0.621 * (y - 0.124)
  const q = (z: number, y: number, d = 0) => V(x(y) + d, y, z)
  const tower = [
    [-0.083, 0.121],
    [-0.112, 0.342],
    [-0.107, 0.371],
    [-0.061, 0.423],
    [0.061, 0.423],
    [0.107, 0.371],
    [0.112, 0.342],
    [0.083, 0.121],
  ]
  plate(g, f.carbon, tower, (z, y, d) => q(z, y, d - 0.13), 0.129, 0.004)
  for (const s of [1, -1]) {
    quad(
      g,
      f.carbon,
      q(0.083 * s, 0.121),
      q(0.112 * s, 0.342),
      V(1.801, 0.249, 0.113 * s),
      V(1.758, 0.127, 0.084 * s),
    )
    for (const y of [0.208, 0.311]) {
      const ring = (r: number, d: number) => {
        return (u: number) => {
          const t = u * PI * 2
          const power = (k: number) => Math.sign(k) * Math.abs(k) ** 0.35
          const z = 0.043 + 0.033 * power(Math.cos(t)) * r
          const h = y + 0.046 * power(Math.sin(t)) * r - 0.007 * power(Math.cos(t)) * r
          return q(s * (z + 0.024 * (h - 0.22)), h, d)
        }
      }
      const a = ring(1, 0.002),
        b = ring(0.988, 0.023),
        c = ring(0.846, 0.025)
      bridge(g, titanium, a, b, 42, 2)
      bridge(g, bronze, b, c, 42, 1)
      bridge(g, black, c, ring(0.764, 0.003), 42, 1)
      bridge(g, black, ring(0.765, 0.003), ring(0.0001, 0.003), 42, 1)
      edge(g, titanium, 0.0022, b, 43)
    }
  }
  edge(g, f.seal, 0.004, line(q(0, 0.124, 0.002), q(0, 0.395, 0.004)))
}

function sharkFin(g: Group, f: Finish) {
  const housing = coat('Dorsal blade insert', 0x0e1014, 0.406, 0.27)
  const brakeStrip = coat('Vertical stop lamp', 0x9e0104, 0.341, 0.172)
  brakeStrip.emissive.setHex(0xff0b02)
  // Taper into the mounting blade. The moving portion ends ahead of this section.
  const wall = (u: number, v: number, s: number) => {
    const a = V(
      1.762,
      mix(0.866 - (0.051 * mix(0.073, 0.011, v)) / 0.655, 1.157, v),
      s * mix(0.073, 0.011, v),
    )
    const b = V(mix(2.315, 2.387, v), mix(0.871, 1.15, v), s * mix(0.028, 0.014, v))
    const p = a.lerp(b, u)
    p.z += s * 0.017 * u * (1 - u) * v
    return p
  }
  // The front face of the fixed fin becomes visible when the engine lid is off.
  P(g, f.carbon, (u, v) => wall(0.003, v, 2 * u - 1), 5, 13)
  for (const s of [1, -1]) {
    P(g, f.paint, (u, v) => wall(u, v, s), 31, 9)
    edge(g, f.paint, 0.00211, (t) => wall(t, 1, s))
    bridge(
      g,
      f.carbon,
      (t) => wall(t, 0, s),
      (t) => V(mix(1.762, 2.289, t), mix(0.851, 0.759, t), s * mix(0.077, 0.029, t)),
      23,
    )
    const rib = (u: number, v: number) =>
      wall(0.135 + 0.411 * u, 0.727 + 0.066 * v, s).add(
        V(0.019 * u, 0.009 * v, s * (0.069 * Math.sin(PI * u) ** 0.715 + 0.002)),
      )
    P(g, housing, rib, 35, 4)
    for (const i of [0, 1]) {
      bridge(
        g,
        f.carbon,
        (t) => rib(t, i),
        (t) => wall(0.135 + 0.411 * t, 0.727 + 0.066 * i, s),
        44,
      )
    }
  }
  bridge(
    g,
    f.paint,
    (t) => wall(t, 1, 1),
    (t) => wall(t, 1, -1),
    35,
  )
  bridge(
    g,
    f.seal,
    (t) => wall(1, t, 1),
    (t) => wall(1, t, -1),
  )
  bridge(
    g,
    f.carbon,
    (t) => wall(1, 0, t * 2 - 1),
    (t) => V(2.289, 0.759, 0.029 * (t * 2 - 1)),
  )
  for (let i = 0; i < 15; i++) {
    const p = wall(1, 0.113 + 0.057 * i, 0)
    oval(g, 'Brake diode', brakeStrip, p.add(V(0.003, 0, 0)), 0.0059, 0.0052, 0.0106, 12)
  }
  return (brake: boolean, light: boolean) => {
    brakeStrip.emissiveIntensity = brake ? 3.49 : light ? 0.53 : 0.098
  }
}

function anniversary(g: Group, f: Finish, s: number) {
  const surround = coat('Anniversary badge', 0x878889, 0.53, 0.31)
  const pt = (u: number, v: number) => {
    const a = tailJoin(0.914, s),
      b = outer(1, s),
      c = flank(1, s)
    const nb = 0.038 + 0.148 * v - 0.015 * u,
      nc = 0.59 + 0.218 * u - 0.097 * v
    return a
      .multiplyScalar(1 - nb - nc)
      .addScaledVector(b, nb)
      .addScaledVector(c, nc)
      .add(V(0, 0, 0.003 * s))
  }
  const mark = coat('50th anniversary signature', 0xffffff, 0.31, 0.32)
  mark.map = tex(320, 92, (c) => {
    c.fillStyle = '#18191b'
    c.fillRect(0, 0, 320, 92)
    c.fillStyle = '#d9dbe0'
    c.font = 'italic 900 83px Arial'
    c.textAlign = 'center'
    c.fillText('50', 160, 75, 204)
    c.strokeStyle = '#ec1930'
    c.lineWidth = 10
    c.beginPath()
    c.moveTo(92, 73)
    c.lineTo(262, 22)
    c.stroke()
  })
  P(g, surround, pt, 12, 2)
  const sign = (t: number, v: number) => pt(s > 0 ? t : 1 - t, 0.08 + v * 0.84).add(V(0, 0, s * 0.001))
  P(g, mark, sign, 12, 2)
  for (const j of [0, 1]) edge(g, f.seal, 0.002, (t) => pt(t, j))
}
export function createTail(body: Group, f: Finish) {
  for (const s of [1, -1]) {
    quarters(body, f, s)
    diffuserTray(body, f, s)
    anniversary(body, f, s)
  }
  const lamps = lights(body, f)
  const high = sharkFin(body, f)
  lettering(body, f)
  truss(body, f)
  exhausts(body, f)
  const apply = (brake: boolean, on: boolean) => {
    lamps(brake, on)
    high(brake, on)
  }
  apply(false, false)
  return apply
}

function platePoint(x: number, y: number, d: number, s: number) {
  const z = 0.862 + 0.123 * smooth(0.823, 1.001, y) + d
  return V(x, y, z * s)
}
function endPlate(g: Group, f: Finish, s: number) {
  // Fully ruled sidewall so that the lower part folds back onto the quarter.
  const pivot = coat('Wing pivots', 0x393c42, 0.76, 0.232)
  const outer = (x: number, y: number, d = 0) => platePoint(x, y, d, s)
  const outside = [
    [1.778, 0.86, 0.86],
    [1.793, 0.852, 0.884],
    [2.041, 0.823, 1.122],
    [2.059, 0.824, 1.126],
    [2.259, 0.94, 1.125],
    [2.278, 0.971, 1.122],
    [2.336, 1.071, 1.077],
    [2.339, 1.075, 1.076],
  ]
  for (let i = 1; i < outside.length; i++) {
    const a = outside[i - 1],
      b = outside[i]
    const panel = (u: number, v: number, d: number) => {
      const y = mix(mix(a[1], b[1], u), mix(a[2], b[2], u), v)
      return outer(mix(a[0], b[0], u), y, d)
    }
    for (const d of [-0.008, 0.005]) P(g, f.carbon, (u, v) => panel(u, v, d), 6, 17)
    for (const e of [0, 1]) {
      bridge(
        g,
        f.carbon,
        (t) => panel(t, e, -0.008),
        (t) => panel(t, e, 0.005),
        12,
      )
      edge(g, f.dark, 0.0026, (t) => panel(t, e, 0.005))
    }
  }
  const bolt = (x: number, y: number, r: number) => {
    const p = outer(x, y, 0.005)
    oval(g, 'Wing sockets', f.seal, p, r, r, 0.007, 16)
    oval(g, 'Wing hardware', pivot, p.clone().add(V(0, 0, 0.007 * s)), r * 0.63, r * 0.63, 0.003, 14)
    oval(g, 'Torx', f.dark, p.clone().add(V(0, 0, 0.009 * s)), r * 0.27, r * 0.27, 0.002, 8)
  }
  for (let j = 0; j < 4; j++) bolt(1.837 + 0.063 * j, 0.865 - 0.0083 * j, 0.0068)
  bolt(2.076, 1.061, 0.016)
  for (let j = 0; j < 3; j++) bolt(2.172 + 0.013 * j, 1.049 + 0.008 * j, 0.009)
  const legend = coat('Incidence scale', 0xffffff, 0.17, 0.34)
  legend.transparent = true
  legend.alphaTest = 0.285
  legend.map = tex(400, 290, (c) => {
    c.fillStyle = '#afafb4'
    c.strokeStyle = '#b3b8bf'
    c.lineWidth = 3
    c.font = 'italic 500 30px Arial'
    c.textAlign = 'right'
    for (const [i, label] of ['CORSA', 'SPORT', 'STRADA'].entries()) {
      const y = 65 + i * 68
      c.fillText(label, 326, y - 7)
      c.beginPath()
      c.moveTo(325, y)
      c.lineTo(149 - i * 20, y)
      c.lineTo(120 - i * 28, 100 + i * 31)
      c.stroke()
    }
  })
  P(g, legend, (u, v) => outer(2.155 + 0.13 * (s > 0 ? u : 1 - u), 1.005 + 0.088 * v, 0.009), 8, 8)
}
function wingSection(z: number, u: number, s: number, bottom: boolean) {
  const k = smooth(0.207, 0.391, z)
  const setback = 0.123 * k - 0.123 * smooth(0.4, 0.98, z)
  const tip = 0.074 * smooth(0.443, 0.98, z)
  const x = mix(2.021 - 0.031 * k + tip, 2.355 - setback - 0.091 * smooth(0.44, 0.97, z), u)
  const y = mix(1.017, 1.105, u) + 0.011 * smooth(0.23, 0.33, z) - 0.023 * smooth(0.33, 0.992, z)
  const lift = -0.017 * Math.sin(u * PI)
  const thickness = 0.022 * Math.pow(Math.max(0, Math.sin(PI * u)), 0.54) * (1.17 - 0.526 * u)
  return V(x, y + lift + (bottom ? -1 : 1) * (0.0035 + thickness), s * z)
}
export function createWing(g: Group, f: Finish) {
  const fiber = coat('Aerofoil carbon', 0x373b42, 0.529, 0.31)
  for (const s of [-1, 1]) {
    endPlate(g, f, s)
    const profile = (t: number, u: number, bottom = false) => wingSection(0.981 * t, u, s, bottom)
    for (const lower of [false, true]) P(g, fiber, (u, v) => profile(u, v, lower), 53, 15)
    for (const j of [0, 1])
      bridge(
        g,
        j ? f.red : f.carbon,
        (t) => profile(t, j, true),
        (t) => profile(t, j, false),
        73,
      )
    edge(g, f.red, 0.0045, (t) => profile(t, 1), 79)
    edge(g, f.carbon, 0.0031, (t) => profile(t, 0), 79)
    bridge(
      g,
      f.carbon,
      (u) => profile(1, u, true),
      (u) => profile(1, u, false),
      23,
    )
  }
}
