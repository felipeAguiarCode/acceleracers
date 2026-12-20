import * as T from 'three'
import { V, PI, add, mat, tex, sweep, mix, smooth, patch, trace, type Finish } from './geometry'
import { section } from './profile'
import type { Style } from './car'

const X0 = 1.785,
  WIDTH = 0.688,
  LAMP = 0.588,
  JOIN = 0.613
const faceX = (v: number) => 2.388 - 0.054 * v * v - 0.022 * v ** 8
const faceY = (v: number) => JOIN + 0.002 * v * v
const group = (host: T.Group, name: string, moving = false) => {
  const g = new T.Group()
  if (moving) g.userData.dynamic = true
  g.name = name
  host.add(g)
  return g
}
type Point = T.Vector3
type UV = (u: number, v: number) => Point
function rails(s: number) {
  const seam = (t: number) => section(X0, t, s)
  const slope = Array.from({ length: 161 }, (_, i) =>
    section(X0, i / 160, s)
      .sub(section(X0 - 0.008, i / 160, s))
      .multiplyScalar(1 / 0.008),
  )
  const jet = (t: number) => {
    const i = Math.min(159, Math.floor(t * 160))
    return slope[i].clone().lerp(slope[i + 1], t * 160 - i)
  }
  const shoulder = seam(LAMP)
  const blend = (v: number) => v * (0.195 + 0.805 * v ** 3)
  const corner = (u: number) => {
    const width = mix(shoulder.z, s * WIDTH, blend(u)) - 0.063 * s * u * (1 - u) ** 3
    return V(mix(X0, faceX(1), u * (1.072 - 0.072 * u ** 4)), mix(shoulder.y, faceY(1), u), width)
  }
  // Loft the Kamm tail from the wheel arch into a continuous ribbon of light.
  const top: UV = (u, t) => {
    const a = seam(t * LAMP),
      v = a.z / shoulder.z
    const edge = corner(u)
    const crown = 1 - smooth(0.725, 1.025, t)
    const x = mix(X0, faceX(v), u)
    const nose = 0.1
    const q = Math.max(0, 1 - (1 - u) / nose)
    const roll = 1 - Math.sqrt(Math.max(0, 1 - q * q))
    const lipY = faceY(v) + (0.102 - 0.021 * v * v) * (1 - roll) * crown
    const x1 = mix(x, edge.x, v ** 6)
    const y1 = mix(a.y, lipY, Math.min(1, u / 0.9))
    const y2 = mix(a.y, faceY(1), u)
    const crownY = mix(y2, y1, 1 - t ** 12)
    const tangent = jet(t * LAMP)
    const dx = mix(faceX(v) - X0, (faceX(1) - X0) * 1.072, v ** 6) + 0.016 * PI * crown
    const dy = mix(
      faceY(1) - a.y,
      (faceY(v) + (0.102 - 0.021 * v * v) * crown - a.y) / 0.9,
      1 - t ** 12,
    )
    const weight = u * (1 - u) ** 4.5
    const y = crownY + (tangent.y * dx - dy) * weight + 0.002 * Math.sin(PI * u) * crown
    const z = edge.z * v + (tangent.z * dx + s * 0.118 * v) * weight
    return V(x1 + 0.016 * Math.sin(PI * u) * crown, y, z)
  }
  const rear: UV = (v, t) => {
    const h = 0.319 + 0.014 * v ** 2 + 0.016 * v ** 4 - 0.022 * Math.sin(v * PI) ** 4
    return V(
      faceX(v) - 0.147 * t ** 1.97 - 0.016 * t - 0.029 * Math.sin(v * PI) ** 2 * t ** 3,
      smooth(0, 1, t) * 0.004 + faceY(v) - h * t,
      s * v * (WIDTH + 0.038 * t ** 3),
    )
  }
  const side: UV = (u, t) => {
    const p = seam(mix(LAMP, 0.856, t))
    const a = corner(u)
    const b = rear(1, t)
    const curve = u * u * (3 - 2 * u)
    const gap = mix(p.y - shoulder.y, b.y - faceY(1), curve)
    const deriv = jet(mix(LAMP, 0.856, t))
    const z = mix(p.z - shoulder.z, b.z - s * WIDTH, curve)
    const weight = u * (1 - u) ** 4.5
    const x = a.x + (b.x - faceX(1)) * curve
    const y = a.y + gap + (0.565 * deriv.y + shoulder.y - faceY(1)) * weight
    const w =
      a.z + z + (0.565 * deriv.z + 0.118 * s) * weight - 0.039 * s * Math.sin(PI * u) ** 2 * t ** 4
    return V(x, y, w)
  }
  const finish: UV = (u, v) => {
    const a = seam(mix(0.856, 1, v))
    const p = side(u, 1)
    return V(
      p.x + 0.018 * u * v,
      p.y + (a.y - seam(0.856).y) * (1 - u ** 3) - 0.023 * u * v,
      p.z + (a.z - seam(0.856).z) * (1 - u ** 3) + s * 0.049 * Math.sin(u * PI) * v,
    )
  }
  return { top, corner, side, rear, finish }
}

const START = 0.264,
  END = 0.801
const plateEdge = (t: number) =>
  0.753 - 0.018 * t - 0.05 * t ** 4 - 0.064 * (1 - t) ** 10 - 0.061 * t ** 12
function lid(body: T.Group, cover: T.Group, lip: T.Group, f: Finish, s: number, surface: UV) {
  const outline = (u: number, v: number) => surface(mix(START, END, u), plateEdge(u) * v)
  function skin(parent: T.Group, name: string, fn: UV, nx: number, ny: number) {
    const part = patch(parent, name, f.paint, nx, ny, fn, s > 0)
    // Continue tangent frames over adjacent patches of the panel.
    const a = part.geometry.attributes.normal
    const d = 0.0004
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          v = j / ny
        const dx = fn(Math.min(1, u + d), v).sub(fn(Math.max(0, u - d), v))
        const dz = fn(u, Math.min(1, v + d)).sub(fn(u, Math.max(0, v - d)))
        const n = dz.cross(dx).normalize().multiplyScalar(s)
        if (Math.abs(fn(u, v).z) < 0.00001) n.setZ(0).normalize()
        a.setXYZ(i + j * (nx + 1), n.x, n.y, n.z)
      }
  }
  const boundary = (v: number, k: number) => (v < 0.5 ? 2 * v * k : mix(k, 1, 2 * v - 1))
  const nose = (u: number, v: number) =>
    surface(u * START, mix(v, boundary(v, plateEdge(0)), smooth(0, 1, u)))
  skin(body, 'Fastback', nose, 17, 48)
  skin(
    body,
    'Rear shoulder',
    (u, v) => surface(mix(START, END, u), mix(plateEdge(u), 1, v)),
    44,
    24,
  )
  skin(
    body,
    'Trailing edge',
    (u, v) => surface(mix(END, 1, 1 - (1 - u) ** 2), boundary(v, plateEdge(1))),
    20,
    48,
  )
  skin(cover, 'Active deck blade', outline, 44, 24)
  const underside = (u: number, v: number) => outline(u, v).add(V(0, -0.012, 0))
  const recess = (u: number, v: number) => outline(u, v).add(V(0, -0.076, 0))
  patch(cover, 'Aerofoil core', f.carbon, 21, 13, underside, s < 0)
  patch(body, 'Actuator well', f.dark, 20, 13, recess, s < 0)
  for (const [i, edge] of [
    (t: number) => outline(0, t),
    (t: number) => outline(t, 1),
    (t: number) => outline(1, t),
  ].entries()) {
    patch(
      cover,
      'Spoiler bead',
      f.paint,
      42,
      1,
      (u, v) => edge(u).add(V(0, -v * 0.012, 0)),
      i === 2,
    )
    sweep(cover, 'Spoiler seal', f.dark, 0.00172, edge, 48)
    patch(
      body,
      'Actuator well liner',
      f.carbon,
      42,
      1,
      (u, v) => edge(u).add(V(0, -v * 0.077, 0)),
      i !== 2,
    )
  }
  const point = outline(0.52, 0.51)
  const steel = mat(0x565d65, 0.83, 0.26)
  for (const k of [-1, 1]) {
    const a = point.clone().add(V(0.031 * k, -0.006, 0))
    const b = a.clone().add(V(-0.044, -0.151, 0))
    trace(cover, 'Spoiler ram', steel, 0.009, [a, b], 10, false, 2)
  }
  patch(cover, 'Scissor strut', steel, 6, 4, (u, v) =>
    point.clone().add(V(0.031 * (u * 2 - 1) - 0.044 * v, -0.006 - 0.151 * v, 0)),
  )
  // Thin curved extension follows the aft section of the road car's blade.
  const kick: UV = (u, v) => {
    const h = (1 - u ** 5) * (0.008 + 0.053 * v ** 1.6)
    return outline(0.775 + 0.186 * v, 0.993 * u).add(V(0.024 * v, h, 0))
  }
  patch(lip, 'Touring ducktail', f.carbon, 38, 12, kick, s > 0)
  patch(lip, 'Touring lip edge', f.accent, 38, 1, (u, v) => kick(u, 1).add(V(0, -v * 0.007, 0)))
  patch(lip, 'Touring lip core', f.carbon, 38, 7, (u, v) => kick(u, v).add(V(0, -0.007, 0)), s < 0)
}

function star(body: T.Group, f: Finish, surface: UV) {
  const mark = group(body, 'Rear star')
  const mid = surface(0.133, 0)
  mark.position.copy(mid).add(V(0.0004, 0.002, 0))
  const tangent = surface(0.16, 0).sub(surface(0.11, 0))
  mark.rotation.z = Math.atan2(tangent.y, tangent.x)
  add(mark, 'Enamel', new T.CylinderGeometry(0.057, 0.058, 0.0045, 48), mat(0x34383a, 0.59, 0.22))
  add(
    mark,
    'Star inset',
    new T.CylinderGeometry(0.05, 0.051, 0.004, 48),
    mat(0x97999d, 0.63, 0.25),
    0,
    0.001,
    0,
  )
  add(
    mark,
    'Roundel',
    new T.TorusGeometry(0.054, 0.004, 10, 64),
    f.chrome,
    0,
    0.004,
    0,
  ).rotation.x = PI / 2
  const silver = mat(0xe5e5e5, 0.71, 0.19)
  for (let j = 0; j < 3; j++) {
    const a = (j * 2 * PI) / 3
    const p = (r: number, h: number, delta = 0) =>
      V(-r * Math.cos(a + delta), h, r * Math.sin(a + delta))
    for (const k of [-1, 1]) {
      const w = p(0.009, 0.004, (k * PI) / 3),
        apex = p(0.052, 0.006),
        center = p(0, 0.012)
      patch(
        mark,
        'Star facets',
        k === 1 ? f.chrome : silver,
        1,
        1,
        (u, v) => w.clone().lerp(apex, u).lerp(center, v),
        k > 0,
      )
      patch(mark, 'Star shoulders', f.chrome, 1, 1, (u, v) =>
        w
          .clone()
          .lerp(apex, u)
          .add(V(0, -0.005 * v, 0)),
      )
    }
  }
}

function optics(
  body: T.Group,
  f: Finish,
  s: number,
  corner: (u: number) => Point,
  led: T.MeshStandardMaterial,
) {
  const glass = mat(0xb00414, 0.27, 0.116)
  const hot = mat(0xef1423, 0.14, 0.172)
  hot.emissive.setHex(0xcd0214)
  hot.emissiveIntensity = 0.48
  function line(
    name: string,
    base: (t: number) => Point,
    normal: (t: number) => Point,
    w: (t: number) => number,
  ) {
    // The bezel, lens and luminous core share the same continuous centre line.
    const layers: [T.Material, number, number, number][] = [
      [f.chrome, 1.6, 0.002, 0.003],
      [f.seal, 1.52, 0.004, 0.004],
      [glass, 1.19, 0.008, 0.005],
      [led, 0.859, 0.012, 0.004],
      [hot, 0.143, 0.015, 0.002],
    ]
    for (const [m, h, inset, depth] of layers) {
      patch(
        body,
        name,
        m,
        46,
        7,
        (u, v) => {
          const p = base(u)
          const t = (v - 0.5) * PI
          return p
            .addScaledVector(normal(u), inset + Math.cos(t) * depth)
            .add(V(0, Math.sin(t) * h * w(u), 0))
        },
        name === 'Rear ribbon' ? s > 0 : s < 0,
      )
    }
  }
  const out = (v: number) => V(1, 0, (s * (0.108 * v + 0.176 * v ** 7)) / WIDTH).normalize()
  line(
    'Rear ribbon',
    (v) => V(faceX(v), faceY(v), s * WIDTH * v),
    out,
    (v) => 0.0168 - 0.0028 * v ** 2,
  )
  line(
    'Wraparound lens',
    (u) => corner(0.045 + 0.955 * u),
    (u) => {
      const t = 0.045 + 0.955 * u
      const d = corner(t + 0.0005).sub(corner(t - 0.0005))
      return V(-s * d.z, 0, s * d.x).normalize()
    },
    (u) => (0.011 + 0.003 * u) * Math.sqrt(1 - (1 - u) ** 43),
  )
  const a = corner(0.045)
  trace(
    body,
    'Lens end cap',
    f.dark,
    0.003,
    [a, a.clone().add(V(0.002, 0, s * 0.014))],
    6,
    false,
    1,
  )
}

type XY = [number, number]
function chamfer(points: XY[], ratio: number) {
  return (s: number) => {
    const n = points.length
    const t = ((s + 1) % 1) * n
    const i = Math.floor(t),
      u = t - i
    const [x, y] = points[i]
    const [px, py] = points[(i + n - 1) % n]
    const [nx, ny] = points[(i + 1) % n]
    if (u > 0.48)
      return [
        mix(x, nx, ratio + ((u - 0.48) / 0.52) * (1 - 2 * ratio)),
        mix(y, ny, ratio + ((u - 0.48) / 0.52) * (1 - 2 * ratio)),
      ]
    const step = u / 0.48,
      a = ratio * (1 - step) ** 2,
      b = ratio * step ** 2
    return [x + (px - x) * a + (nx - x) * b, y + (py - y) * a + (ny - y) * b]
  }
}
function pipes(body: T.Group, f: Finish, s: number) {
  const heatshield = mat(0x131414, 0.74, 0.286)
  const nickel = mat(0xb5b1a8, 0.931, 0.244)
  const ceramic = mat(0x020304, 0.15, 0.84)
  const steel = mat(0xe8e7de, 0.812, 0.19)
  const point = (z: number, h: number, depth: number) => {
    const v = z / WIDTH
    return V(faceX(v) - 0.009 * (Math.abs(h) / 0.087) ** 2 + depth, faceY(v) + h, s * z)
  }
  for (const j of [-1, 1]) {
    const bevel = (u: number, v: number) => {
      const z = 0.677 * u
      const h = j * (0.087 - 0.067 * u ** 13) * v
      return point(z, h, 0.005)
    }
    patch(body, 'Silencer surround', heatshield, 65, 5, bevel, j * s > 0)
    sweep(body, 'Exhaust frame', nickel, 0.0035, (u) => bevel(u, 1), 48)
    for (let k = 0; k < 2; k++) {
      // Slight convergence of the four apertures towards the outer shoulders.
      const contour: XY[] =
        k === 0
          ? [
              [0.017, 0.026],
              [0.301 - 0.012 * j, 0.026],
              [0.315 - 0.027 * j, 0.078],
              [0.023, 0.078],
            ]
          : [
              [0.328 - 0.012 * j, 0.026],
              [0.63, 0.026],
              [0.589, 0.068],
              [0.561, 0.075],
              [0.339 - 0.027 * j, 0.078],
            ]
      const rim = chamfer(contour, 0.157)
      const middle = k === 0 ? 0.155 : 0.477
      const ring = (u: number, w: number, h: number, d: number) => {
        const [x, y] = rim(u)
        return point(mix(middle, x, w), j * mix(0.051, y, h), d)
      }
      const collars: [number, number, number, T.Material][] = [
        [1, 1, 0.005, heatshield],
        [1, 1, 0.022, nickel],
        [0.971, 0.922, 0.025, steel],
        [0.914, 0.635, 0.024, f.chrome],
        [0.893, 0.57, 0.021, nickel],
        [0.869, 0.521, 0.009, heatshield],
        [0.862, 0.52, 0.006, ceramic],
      ]
      const n = contour.length * 9
      for (let i = 1; i < collars.length; i++) {
        const [w0, h0, d0] = collars[i - 1]
        const [w1, h1, d1, m] = collars[i]
        patch(
          body,
          'AMG • octet exhaust',
          m,
          n,
          1,
          (u, v) => ring(u, mix(w0, w1, v), mix(h0, h1, v), mix(d0, d1, v)),
          s * j > 0,
        )
      }
      patch(
        body,
        'Ceramic lumen',
        ceramic,
        n,
        3,
        (u, v) => ring(u, 0.862 * v, 0.52 * v, 0.006),
        s * j < 0,
      )
    }
  }
}

function undertray(
  body: T.Group,
  track: T.Group,
  road: T.Group,
  f: Finish,
  s: number,
  rail: ReturnType<typeof rails>,
  lamp: T.MeshStandardMaterial,
) {
  const { rear, finish } = rail
  const edge = (u: number) => rear(u, 1)
  const mid = (v: number) => 0.191 * (1 - smooth(0.182, 0.417, v))
  const floor: UV = (u, v) => {
    const front = V(X0, 0.085, s * 0.91 * v)
    const aft = edge(v).add(V(0.018, -0.023 - mid(v), 0))
    return front
      .lerp(aft, u)
      .add(V(0, -0.073 * Math.sin(PI * u) * smooth(0.2, 0.72, v), s * 0.058 * Math.sin(PI * u) * v))
  }
  patch(body, 'Flat floor', f.carbon, 15, 28, floor, s < 0)
  // The two tunnels turn out under the hips, leaving a low central rain light.
  const flange: UV = (u, v) => edge(u).add(V(0.018 * v, -v * (0.023 + mid(u)), 0))
  patch(body, 'Diffuser • twin venturis', f.carbon, 53, 5, flange, s > 0)
  sweep(body, 'Rim • twin venturis', f.carbon, 0.007, (u) => flange(u, 1), 46)
  sweep(body, 'Diffuser bead', f.dark, 0.005, (u) => flange(u, 0), 48)
  patch(body, 'Tunnel returns', f.carbon, 30, 7, (u, v) => floor(u, 1).lerp(finish(u, 1), v), s > 0)
  patch(body, 'Rear kicker', f.carbon, 36, 4, finish, s > 0)
  sweep(body, 'Rear kicker accent', f.accent, 0.0047, (u) => finish(u, 0), 51)
  sweep(body, 'Rear kicker rim', f.dark, 0.0056, (u) => finish(u, 1), 42)
  const flank = (u: number, v: number) => {
    const p = finish(u, 1)
    return p
      .lerp(rail.side(u, 1 - 0.127 * v), v)
      .add(V(0, 0.016 * Math.sin(v * PI), s * 0.033 * Math.sin(v * PI)))
  }
  patch(track, 'Carbon guide', f.carbon, 22, 8, flank, s > 0)
  sweep(track, 'Guide accent', f.accent, 0.0055, (u) => flank(u, 0.7), 43)
  for (const w of [0.503, 0.73, 0.923]) {
    const p = (u: number, v: number) =>
      floor(0.185 + 0.815 * u, w).add(V(0, -v * (0.012 + 0.107 * u * u) * smooth(0, 0.46, u), 0))
    patch(track, 'Endurance strakes', f.carbon, 20, 2, p, s > 0)
    sweep(track, 'Strake edge', f.accent, 0.0032, (u) => p(u, 1), 22)
    if (w === 0.73) {
      patch(road, 'Touring strakes', f.carbon, 20, 2, (u, v) => p(u, 0.669 * v), s > 0)
      sweep(road, 'Strake edge', f.accent, 0.003, (u) => p(u, 0.669), 19)
    }
  }
  if (s < 0) return
  const plexi = mat(0x15141a, 0.43, 0.22)
  const slot = chamfer(
    [
      [-0.169, 0.263],
      [0.169, 0.263],
      [0.09, 0.123],
      [-0.09, 0.123],
    ],
    0.133,
  )
  const base = (u: number, k: number, d: number) => {
    const [z, y] = slot(u)
    return V(2.276 - (y - 0.123) * 0.137 + d, mix(0.198, y, k), z * k)
  }
  patch(body, 'F1 • housing', plexi, 36, 4, (u, v) => base(u, v, 0))
  patch(body, 'F1 • surround', f.carbon, 36, 2, (u, v) =>
    base(u, 1.18 - 0.18 * v, -0.061 * (1 - v)),
  )
  sweep(body, 'Rear fog bezel', f.dark, 0.008, (u) => base(u, 1, 0.002), 45)
  for (const j of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const y = 0.158 + i * 0.038,
        z = 0.025 * j
      const lens = chamfer(
        [
          [-0.02, 0.014],
          [0.02, 0.014],
          [0.02, -0.014],
          [-0.02, -0.014],
        ],
        0.167,
      )
      patch(body, 'Race stop light', lamp, 28, 4, (u, v) => {
        const [w, h] = lens(u)
        return V(2.285 - 0.137 * (y - 0.123) + 0.005 * (1 - v * v), y + h * v, z + w * v)
      })
    }
}

function wing(parent: T.Group, f: Finish) {
  const blade = (u: number, v: number) => {
    const z = u * 2 - 1
    const camber = Math.sin(PI * v)
    return V(
      2.067 + v * 0.238 + 0.063 * z * z,
      1.023 + 0.042 * v - 0.023 * camber - 0.043 * z * z,
      0.93 * z,
    )
  }
  const back = (u: number, v: number) =>
    blade(u, v).add(V(0, -0.006 - 0.022 * Math.sqrt(Math.abs(Math.sin(v * PI))), 0))
  patch(parent, 'Endurance aerofoil', f.carbon, 45, 18, blade, true)
  patch(parent, 'Endurance aerofoil lower', f.carbon, 45, 18, back)
  const mark = mat(0xf2f5f7, 0.23, 0.29)
  mark.name = 'AMG • track lettering'
  mark.map = tex(512, 96, (ctx) => {
    ctx.fillStyle = '#fff'
    ctx.translate(31, 12)
    ctx.transform(1, 0, -0.365, 1, 0, 0)
    for (let i = 0; i < 5; i++) ctx.fillRect(i * 21, 0, 8 + i * 2, 72)
    ctx.beginPath()
    ctx.moveTo(113, 72)
    ctx.lineTo(131, 0)
    ctx.lineTo(230, 0)
    ctx.lineTo(230, 72)
    ctx.lineTo(207, 72)
    ctx.lineTo(207, 50)
    ctx.lineTo(142, 50)
    ctx.lineTo(136, 72)
    ctx.closePath()
    ctx.moveTo(147, 32)
    ctx.lineTo(207, 32)
    ctx.lineTo(207, 18)
    ctx.lineTo(150, 18)
    ctx.closePath()
    ctx.fill('evenodd')
    ctx.fillRect(244, 0, 113, 18)
    for (const x of [244, 289, 334]) ctx.fillRect(x, 17, 23, 55)
    ctx.fillRect(370, 0, 110, 18)
    ctx.fillRect(370, 17, 23, 38)
    ctx.fillRect(370, 54, 110, 18)
    ctx.fillRect(415, 29, 65, 15)
    ctx.fillRect(457, 41, 23, 14)
  })
  mark.alphaTest = 0.48
  mark.polygonOffset = true
  mark.polygonOffsetFactor = -1
  patch(parent, 'AMG', mark, 23, 13, (u, v) =>
    blade(0.5 + (0.5 - u) * 0.287, 0.764 - 0.407 * v).add(V(0, 0.0016, 0)),
  )
  for (const side of [0, 1]) {
    patch(parent, 'Endurance aerofoil edge', side === 1 ? f.accent : f.dark, 39, 2, (u, v) =>
      blade(u, side).lerp(back(u, side), v),
    )
  }
  sweep(parent, 'Wing stripe', f.accent, 0.003, (u) => blade(u, 0.862).add(V(0, 0.001, 0)), 59)
  for (const s of [-1, 1]) {
    const outline = chamfer(
      [
        [-0.159, -0.072],
        [0.133, -0.059],
        [0.176, 0.056],
        [0.175, 0.101],
        [-0.071, 0.066],
        [-0.149, 0.023],
      ],
      0.112,
    )
    const plate = (u: number, v: number, k = 0) => {
      const [x, y] = outline(u)
      return V(2.233 + v * x, 0.984 + v * y, s * (0.93 + k))
    }
    for (const k of [-0.005, 0.005])
      patch(parent, 'Endplate', f.carbon, 48, 2, (u, v) => plate(u, v, k))
    patch(parent, 'Endplate rim', f.accent, 48, 2, (u, v) => plate(u, 1, mix(-0.005, 0.005, v)))
    for (const i of [-1, 0, 1]) {
      const pos = V(2.263 + 0.024 * i, 1.0, 0.936 * s)
      patch(parent, 'AMG strake', f.accent, 1, 1, (u, v) =>
        pos.clone().add(V(0.011 * u + 0.042 * v - 0.024, 0.074 * v - 0.037, 0)),
      )
    }
    const leg = (u: number, v: number, k = 0) =>
      V(
        2.089 + 0.092 * u + 0.121 * v + 0.024 * Math.sin(v * PI) - 0.037 * u * v,
        0.718 + 0.29 * v + 0.004 * v * u,
        s * (0.301 + k),
      )
    for (const k of [-0.011, 0.011])
      patch(parent, 'AMG pylon', f.carbon, 5, 14, (u, v) => leg(u, v, k))
    for (const i of [0, 1])
      patch(parent, 'AMG pylon edge', f.dark, 2, 15, (u, v) => leg(i, v, mix(-0.011, 0.011, u)))
  }
}

export function createTail(body: T.Group, car: T.Group, f: Finish) {
  const root = group(body, 'Fastback tail')
  const actuator = group(car, 'ActiveSpoiler')
  const cover = group(actuator, 'Spoiler')
  const track = group(root, 'Endurance diffuser', true)
  const road = group(root, 'Touring diffuser', true)
  const touring = group(cover, 'Lip', true)
  const fixed = group(cover, 'EnduranceWing', true)
  const led = mat(0xe20515, 0.16, 0.19)
  const rain = mat(0xc50712, 0.12, 0.24)
  led.emissive.setHex(0xff0810)
  rain.emissive.setHex(0xff240e)
  led.name = 'Rear • continuous light'
  rain.name = 'Rear • rain light'
  const pivot = V(2.11, 0.695, 0)
  cover.position.copy(pivot).negate()
  for (const s of [-1, 1]) {
    const rail = rails(s)
    patch(root, 'Lower flank', f.paint, 39, 40, rail.side, s > 0)
    patch(root, 'Rear fascia', f.paint, 60, 25, rail.rear, s > 0)
    lid(root, cover, touring, f, s, rail.top)
    optics(root, f, s, rail.corner, led)
    pipes(root, f, s)
    undertray(root, track, road, f, s, rail, rain)
    if (s > 0) star(root, f, rail.top)
  }
  wing(fixed, f)
  let style: Style = 'plain',
    show = true
  const setVane = (on: boolean) => {
    show = on
    fixed.visible = show && style === 'petrol'
    touring.visible = show && style === 'red'
  }
  const setStyle = (value: Style) => {
    style = value
    track.visible = style === 'petrol'
    road.visible = style === 'red'
    setVane(show)
  }
  const raiseSpoiler = (t: number) => {
    actuator.position.copy(pivot).add(V(0.04 * t, 0.091 * t, 0))
    actuator.rotation.z = 0.118 * t
  }
  const lights = (low: boolean, brake: boolean, high: boolean, park: boolean) => {
    led.emissiveIntensity = brake ? 4.25 : low || high || park ? 1.96 : 0.49
    rain.emissiveIntensity = brake ? 5.4 : low || high || park ? 1.23 : 0.192
  }
  setStyle('plain')
  lights(false, false, false, false)
  raiseSpoiler(0)
  return { setStyle, lights, raiseSpoiler, setVane }
}
