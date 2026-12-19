import * as T from 'three'
import {
  V,
  PI,
  smooth,
  mix,
  spline,
  patch,
  sweep,
  mat,
  oval,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { skin, topY, frontEdge, frontRidge } from './body'

const cut = -1.605,
  split = 0.526,
  c = Math.PI / 2

// Longitudinal section through the middle of the polyurethane bumper.
// The oil cooler lives below the horizontal return of the bumper strip.
const profile = [
  [0.128, -1.996],
  [0.136, -2.015],
  [0.143, -2.028],
  [0.158, -2.045],
  [0.172, -2.052],
  [0.208, -2.061],
  [0.275, -2.073],
  [0.323, -2.08],
  [0.336, -2.078],
  [0.341, -2.077],
  [0.345, -2.091],
  [0.351, -2.097],
  [0.381, -2.099],
  [0.455, -2.099],
  [0.492, -2.097],
  [0.501, -2.093],
  [0.508, -2.08],
  [0.513, -2.058],
  [0.518, -2.048],
  [0.526, -2.037],
]
const bodyName = 'CTR bumper',
  topName = 'CTR bow'
const face = (q: number, y: number, s: number, d = 0) => {
  const outer = skin(cut, y, s)
  const x = spline(profile, y)
  const angle = q * c - 0.063 * smooth(0.32, 0.58, q) * smooth(1, 0.695, q) * smooth(split, 0.46, y)
  const a = (1 - Math.cos(angle)) ** 1.53
  return V(
    mix(x, cut, a) + d * Math.cos(angle),
    y,
    outer.z * Math.sin(angle) - s * d * Math.sin(angle),
  )
}
// Continuous front for decal placement. u runs from -1 to 1, y and
// offset are metres. Positive offset lifts the decal outward.
export function bumper(u: number, y: number, offset = 0) {
  return face(Math.abs(u), y, u < 0 ? -1 : 1, -offset)
}
function bonnet(u: number, v: number, s: number) {
  const q = Math.asin(0.445 / skin(cut, split, 1).z) / c
  const start = face(q * u, split, s)
  const edge = frontEdge(s * u)
  return start.lerp(edge, v).add(V(0, -(0.026 - 0.001 * u * u) * v * (1 - v), 0))
}
function logo() {
  const m = mat(0x0d0e10, 0.42, 0.34)
  m.name = 'RUF mark'
  m.map = tex(1024, 320, (ctx) => {
    ctx.fillStyle = '#ffffff'
    ctx.scale(3, 3)
    ctx.translate(5, 4)
    if (typeof Path2D !== 'undefined')
      ctx.fill(
        new Path2D(
          'M0 90L63 0H137C171 0 155 51 114 53L121 65Q120 59 128 49L163 0H197L162 50C143 78 179 78 198 48L232 0H327L311 21H250L242 33H297L282 54H225C191 103 136 107 105 77L74 50L46 90Z M94 21L84 35H108C121 35 129 21 116 21Z',
        ),
        'evenodd',
      )
    else ctx.fillText('RUF', 4, 90, 322)
  })
  m.alphaTest = 0.45
  return m
}
// Parts attached to this skin follow the same curved cross-section as the body.
function valance(
  body: T.Group,
  f: Finish,
  s: number,
  fog: T.Material,
  amber: T.Material,
  recess: T.Material,
) {
  const mirror = s < 0
  // Reuse the same sampling stations above and below lamp openings.
  // This keeps the curved edges watertight where several panels meet.
  const qs = [0, 0.293, 0.417, 0.539, 0.612, 0.864, 1]
  const ys = [0.128, 0.143, 0.171, 0.235, 0.294, 0.338, 0.342, 0.386, 0.461, 0.518, 0.526]
  const grid = (edges: number[], a: number, b: number, density: number) => {
    const samples = [a]
    for (let i = edges.indexOf(a); i < edges.indexOf(b); i++) {
      const n = Math.max(2, Math.ceil((edges[i + 1] - edges[i]) * density))
      for (let j = 1; j <= n; j++) samples.push(mix(edges[i], edges[i + 1], j / n))
    }
    return samples
  }
  const panel = (q0: number, q1: number, y0: number, y1: number, m: T.Material = f.paint) => {
    const x = grid(qs, q0, q1, 88),
      y = grid(ys, y0, y1, 198)
    const nx = x.length - 1,
      ny = y.length - 1
    patch(
      body,
      bodyName,
      m,
      nx,
      ny,
      (u, v) => face(x[Math.round(u * nx)], y[Math.round(v * ny)], s),
      mirror,
    )
  }
  panel(0, 1, 0.128, 0.143, f.dark)
  panel(0, 1, 0.143, 0.171)
  panel(0, 0.293, 0.294, 0.338)
  panel(0.293, 0.417, 0.171, 0.338)
  panel(0.417, 0.612, 0.171, 0.235)
  panel(0.612, 1, 0.171, 0.338)
  panel(0, 1, 0.338, 0.342, f.dark)
  panel(0, 1, 0.342, 0.386)
  panel(0, 0.539, 0.386, 0.461)
  panel(0.864, 1, 0.386, 0.461)
  panel(0, 1, 0.461, 0.518)
  panel(0, 1, 0.518, 0.526, f.seal)
  patch(body, 'Lower lip floor', recess, 56, 2, (u, v) =>
    face(u, 0.128, s).lerp(V(cut, 0.128, skin(cut, 0.128, s).z * u), v),
  )
  // Rounded opening and rolled lip of the center oil cooler.
  const back = (u: number, v: number, k: number) => {
    const y = 0.171 + v * 0.123
    const d = Math.min(y - 0.171, 0.294 - y)
    const r = 0.026
    const bevel = r - Math.sqrt(Math.max(0, r * r - Math.max(0, r - d) ** 2))
    const right = 0.293 - bevel - 0.009 * k
    return face(right * u, y + 0.009 * k * (1 - 2 * v), s, 0.034 * k * k)
  }
  patch(body, 'Oil cooler matrix', recess, 30, 26, (u, v) => back(u, v, 1), mirror)
  patch(
    body,
    bodyName,
    f.paint,
    3,
    37,
    (u, v) => back(1, v, 0).lerp(face(0.293, 0.171 + 0.123 * v, s), u),
    mirror,
  )
  patch(body, bodyName, f.paint, 37, 8, (v, k) => back(1, v, k))
  for (const e of [0, 1]) patch(body, bodyName, f.paint, 26, 7, (u, k) => back(u, e, k))
  for (let i = 0; i < 6; i++) {
    const y = 0.188 + i * 0.0173
    patch(
      body,
      'Cooling louvre',
      f.dark,
      25,
      6,
      (u, v) =>
        face(
          (0.295 - 0.0004 * Math.abs(i - 2.5)) * u,
          y + 0.007 * v,
          s,
          0.018 - 0.004 * Math.sin(PI * v),
        ),
      mirror,
    )
  }
  patch(body, 'Grille frame', recess, 16, 3, (u, v) =>
    face(0.285, 0.184 + 0.104 * u, s, 0.013 + 0.02 * v),
  )
  for (let i = 0; i < 4; i++) {
    patch(
      body,
      'Grille support',
      recess,
      2,
      5,
      (u, v) => face(i * 0.076 + 0.003 * u, 0.182 + 0.101 * v, s, 0.022),
      mirror,
    )
  }
  function fitting(
    name: string,
    m: T.Material,
    q0: number,
    q1: number,
    y0: number,
    y1: number,
    depth: number,
    bulge = 0,
  ) {
    patch(
      body,
      name,
      m,
      38,
      13,
      (u, v) => {
        const d = depth - bulge * Math.sin(PI * u) * Math.sin(PI * v)
        return face(mix(q0, q1, u), mix(y0, y1, v), s, d)
      },
      mirror,
    )
  }
  function surround(q0: number, q1: number, y0: number, y1: number, d: number, m: T.Material) {
    for (const e of [0, 1]) {
      patch(body, 'Light recess', m, 42, 3, (u, v) => face(mix(q0, q1, u), mix(y0, y1, e), s, d * v))
      patch(body, 'Light recess', m, 13, 3, (u, v) => face(mix(q0, q1, e), mix(y0, y1, u), s, d * v))
    }
  }
  // Rectangular auxiliary light behind a deep black reveal.
  surround(0.417, 0.612, 0.235, 0.338, 0.021, recess)
  fitting('Auxiliary housing', f.dark, 0.417, 0.612, 0.235, 0.338, 0.02)
  fitting('Auxiliary reflector', f.chrome, 0.431, 0.598, 0.246, 0.327, 0.017)
  fitting('Fog lamp lens', fog, 0.434, 0.595, 0.249, 0.324, 0.014, 0.004)
  for (const j of [0, 1]) {
    sweep(
      body,
      'Fog lamp gasket',
      f.seal,
      0.0018,
      (t) => face(mix(0.433, 0.597, t), mix(0.248, 0.326, j), s, 0.013),
      22,
    )
    sweep(
      body,
      'Fog lamp gasket',
      f.seal,
      0.0019,
      (t) => face(mix(0.433, 0.597, j), mix(0.248, 0.326, t), s, 0.013),
      10,
    )
  }
  // Two amber cells, separated by a black divider and a narrow gasket.
  surround(0.539, 0.864, 0.386, 0.461, 0.008, f.seal)
  fitting('Side indicator gasket', f.dark, 0.539, 0.864, 0.386, 0.461, 0.007)
  for (const [left, right] of [
    [0.542, 0.697],
    [0.7, 0.861],
  ]) {
    fitting('Turn signal', amber, left, right, 0.389, 0.458, 0.004, 0.0038)
    for (const q of [left + 0.01, right - 0.01]) {
      oval(body, 'Lamp screw', f.dark, face(q, 0.422, s, 0.002), 0.004, 0.004, 0.004, 10)
    }
  }
}
const point = (s: number, z: number, h: number, d: number) =>
  V(-1.847 + 0.446 * h - 0.895 * d + 0.065 * z, 0.678 + h * 0.895 + d * 0.446, s * (0.631 + z))
const circle = (s: number, a: number, r: number, d: number) =>
  point(s, Math.cos(a) * r, Math.sin(a) * r * 1.101, d)
function wing(body: T.Group, f: Finish, s: number) {
  const q = Math.asin(0.445 / skin(cut, split, 1).z) / c

  // Unroll the boundary around the circular headlight aperture and fair
  // the intermediate rings to blend the shoulder into the side panels.
  const n = 184,
    rings = 30
  const edge = (i: number) => {
    if (i < 48) return face(mix(q, 1, i / 48), split, s)
    if (i < 112) return skin(cut, mix(split, 0.813, 1 - (1 - (i - 48) / 64) ** 1.8), s)
    if (i < 151) return frontRidge(s, (151 - i) / 39)
    return bonnet(1, (n - i) / 33, s)
  }
  const surface = Array.from({ length: n }, (_, i) => {
    const end = edge(i)
    const a =
      i < 48
        ? mix(-2.48, -0.674, i / 48)
        : i < 112
          ? mix(-0.674, 1.56, (i - 48) / 64)
          : i < 151
            ? mix(1.56, 3, (i - 112) / 39)
            : mix(3, 2 * PI - 2.48, (i - 151) / 33)
    const p = circle(s, a, 0.129, 0)
    const mid = circle(s, a, 0.173, -0.076)
    if (i >= 48 && i <= 151) {
      mid.x = mix(p.x, end.x, 0.46)
      mid.y = mix(p.y, end.y, 0.59) + 0.011
      mid.z = mix(p.z, end.z, 0.695) + Math.cos(a) * s * 0.018
    }
    if (i < 48) {
      mid.y = mix(split, p.y, 0.32)
      mid.z = mix(p.z, end.z, 0.72)
      mid.x = mix(end.x, p.x, 0.32) - 0.023
    }
    if (i >= 151) {
      mid.x = mix(end.x, p.x, 0.3)
      mid.z = mix(end.z, p.z, 0.39)
      mid.y = mix(end.y, p.y, 0.53)
    }
    return Array.from({ length: rings + 1 }, (_, j) => {
      const v = j / rings
      return p
        .clone()
        .multiplyScalar((1 - v) ** 2)
        .addScaledVector(mid, 2 * (1 - v) * v)
        .addScaledVector(end, v * v)
    })
  })
  const wingMesh = patch(
    body,
    topName,
    f.paint,
    n,
    rings,
    (u, v) => {
      const i = Math.round(u * n) % n,
        j = Math.round(v * rings)
      const w = 1 + 64 * v * (1 - v)
      const p = V(0, 0, 0)
      let total = 0
      for (let k = -Math.floor(w); k <= Math.floor(w); k++) {
        const weight = 1 + Math.cos((PI * k) / w)
        p.addScaledVector(surface[(n + i + k) % n][j], weight)
        total += weight
      }
      return p.divideScalar(total)
    },
    s > 0,
  )
  // Match surface normals at the longitudinal join without changing the
  // panel outline. The shoulder and side have separate parameterizations.
  const normal = wingMesh.geometry.attributes.normal
  const p0 = V(0, 0, 0)
  for (let i = 48; i <= 151; i++) {
    const end = edge(i)
    const tangent = edge(Math.max(i - 0.05, 48))
      .sub(edge(Math.min(151, i + 0.05)))
      .normalize()
    const next =
      i < 112
        ? skin(
            cut + 0.003,
            end.y + ((topY(cut + 0.003) - 0.813) * (end.y - split)) / (0.813 - split),
            s,
          )
        : end
            .clone()
            .add(
              V(
                0.003,
                0.003 * mix(0.19, 0.313, 1 - Math.cos((PI * 0.5 * (i - 112)) / 39)),
                s * 0.003 * mix(0.016, 0.134, (i - 112) / 39),
              ),
            )
    const target = tangent.cross(next.sub(end)).normalize()
    for (let j = rings - 9; j <= rings; j++) {
      const index = i + j * (n + 1)
      p0.fromBufferAttribute(normal, index)
      if (p0.dot(target) < 0) target.negate()
      p0.lerp(target, smooth(rings - 9, rings, j)).normalize()
      normal.setXYZ(index, p0.x, p0.y, p0.z)
    }
  }
  patch(body, topName, f.paint, 44, 20, (u, v) => bonnet(u, v, s), s < 0)
  sweep(body, 'Luggage lid shutline', f.seal, 0.0024, (t) => bonnet(1, t, s), 34)
}
// The flutes are drawn on a planar texture. UVs for the round lenses are
// projected from the local lamp axes, keeping each rib parallel.
function fluted(kind: 'head' | 'amber' | 'fog') {
  const round = kind === 'head',
    amber = kind === 'amber'
  const map = tex(768, round ? 768 : 384, (g) => {
    const h = round ? 768 : 384
    const stops = amber
      ? ['#4e1009', '#b5270b', '#dd4306', '#ff760c', '#fd7c11', '#c33009', '#9a1804', '#450e06']
      : ['#384154', '#a7adb4', '#858d99', '#d0d6d9', '#434a53', '#a7abb1', '#e3eaec', '#57616d']
    const background = g.createLinearGradient(0, 0, 0, h)
    stops.forEach((color, i) => background.addColorStop(i / (stops.length - 1), color))
    g.fillStyle = background
    g.fillRect(0, 0, 768, h)
    g.save()
    g.translate(384, h * 0.5)
    g.scale(round ? 1 : 1.85, 1)
    const lens = g.createRadialGradient(0, 0, 0, 0, 0, h * 0.513)
    ;(amber
      ? ['#e77a24', '#fb7c13ab', '#ee6d1450', '#ff830915', '#56110728', '#dc541a21', '#3b08014c']
      : ['#666c72', '#e5edf28b', '#8e919b60', '#e5f3f214', '#222e3b85', '#f3f3f633', '#010e21ad']
    ).forEach((color, i) => lens.addColorStop(i / 6, color))
    g.globalAlpha = kind === 'fog' ? 0.29 : 1
    g.fillStyle = lens
    g.fillRect(-384, -h / 2, 768, h)
    g.restore()
    if (round) {
      const socket = g.createLinearGradient(0, 321, 0, 453)
      for (const [t, color] of [
        [0, '#3b4551'],
        [0.29, '#f1f2f2'],
        [0.55, '#a1a8ae'],
        [1, '#596274'],
      ] as const)
        socket.addColorStop(t, color)
      g.fillStyle = socket
      g.beginPath()
      g.ellipse(384, 384, 62, 64, 0, 0, 2 * PI)
      g.fill()
      g.fillStyle = '#fefffec7'
      g.fillRect(330, 352, 108, 12)
      g.fillStyle = '#222b3958'
      g.fillRect(347, 395, 74, 8)
    }
    for (let j = 0; j < h;) {
      const dh = amber ? 32 : round ? (j < 194 ? 74 : j < 420 ? 135 : j < 565 ? 53 : 103) : 120
      let x = 0
      while (x < 768) {
        const w = round ? (Math.abs(x - 384) < 184 ? 16 : 24) : amber ? 19 : 37
        const stripe = g.createLinearGradient(x, 0, x + w, 0)
        stripe.addColorStop(0, 'rgba(0,0,10,.49)')
        stripe.addColorStop(0.17, 'rgba(255,252,241,.33)')
        stripe.addColorStop(0.44, 'rgba(255,255,255,.08)')
        stripe.addColorStop(0.73, 'rgba(254,254,247,0)')
        stripe.addColorStop(0.95, 'rgba(8,11,13,.16)')
        g.fillStyle = stripe
        g.fillRect(x, j, w, dh)
        x += w
      }
      g.fillStyle = '#1719235e'
      g.fillRect(0, j, 768, 3)
      g.fillStyle = '#fdfdfd88'
      g.fillRect(0, j + 3, 768, 3)
      j += dh
    }
    if (round) {
      g.strokeStyle = '#f5f9fe99'
      g.lineWidth = 4
      for (const r of [351, 360, 374]) {
        g.beginPath()
        g.arc(384, 384, r, 0, 2 * PI)
        g.stroke()
      }
      g.fillStyle = '#e8eef6bc'
      g.font = 'bold 27px sans-serif'
      g.textAlign = 'center'
      g.fillText('H4', 384, 126)
      g.font = 'bold 19px sans-serif'
      g.fillText('BOSCH', 384, 685)
    }
  })
  const m = mat(amber ? 0xf4ba76 : 0xd7dfe5, amber ? 0.11 : 0.34, amber ? 0.19 : 0.157)
  m.name = 'CTR • ' + kind + ' lens'
  m.map = map
  m.emissiveMap = map
  m.emissive.set(amber ? 0xff5a08 : 0xffe4ad)
  m.emissiveIntensity = amber ? 0.15 : 0.07
  return m
}
function headlamp(
  body: T.Group,
  car: T.Group,
  f: Finish,
  s: number,
  head: T.Material,
  glass: T.Material,
  halo: T.Texture,
) {
  const ring = (inset: number, depth: number, r: number, m: T.Material) => {
    sweep(body, 'Lamp bezel', m, r, (t) => circle(s, t * PI * 2, inset, depth), 66)
  }
  ring(0.128, 0.001, 0.0025, f.seal)
  // Painted metal H4 retaining rim, raised slightly above the wing.
  patch(
    body,
    'Painted retainer',
    f.paint,
    72,
    11,
    (u, v) => {
      const a = v * c
      return circle(s, u * PI * 2, 0.112 + 0.0165 * Math.cos(a), 0.002 + 0.021 * Math.sin(a))
    },
    s > 0,
  )
  ring(0.112, 0.022, 0.0029, f.dark)
  ring(0.109, 0.023, 0.0018, f.chrome)
  const lens = (r: number, d: number, m: T.Material, n: number) => {
    const shell = patch(
      body,
      'H4 glass',
      m,
      78,
      n,
      (u, v) => circle(s, u * PI * 2, v * r, d + 0.024 * (1 - v * v)),
      s > 0,
    )
    const uv = shell.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const a = uv.getX(i) * 2 * PI,
        t = uv.getY(i)
      uv.setXY(i, 0.5 + 0.5 * t * Math.cos(a) * s, 0.5 + 0.5 * t * Math.sin(a))
    }
    return shell
  }
  lens(0.109, 0.0225, head, 13)
  lens(0.109, 0.0242, glass, 13)
  oval(body, 'Retainer screw', f.dark, circle(s, -PI / 2, 0.122, 0.02), 0.004, 0.0032, 0.004, 12)
  const sp = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: 0xffe9bf,
      depthWrite: false,
      blending: T.AdditiveBlending,
      transparent: true,
    }),
  )
  sp.position.copy(point(s, 0, 0, 0.103))
  sp.scale.setScalar(0.657)
  sp.visible = false
  car.add(sp)
  return sp
}
function placard(car: T.Group, f: Finish, black: T.Material) {
  const group = new T.Group()
  group.name = 'Placard'
  group.userData.dynamic = true
  car.add(group)
  const plate = mat(0xf6f5f0, 0.17, 0.34)
  const p = (u: number, v: number, d = 0) =>
    V(-2.11 + d, 0.405 + 0.104 * (v - 0.5), 0.363 * (u - 0.5))
  patch(group, 'Placard frame', f.dark, 5, 3, p)
  for (const e of [0, 1]) {
    patch(group, 'Placard return', f.dark, 6, 1, (u, v) => p(u, e, v * 0.028))
    patch(group, 'Placard return', f.dark, 4, 1, (u, v) => p(e, u, v * 0.028))
  }
  patch(group, 'Placard enamel', plate, 4, 4, (u, v) =>
    p(0.009 + 0.982 * u, 0.027 + 0.946 * v, -0.0012),
  )
  patch(group, 'RUF', black, 6, 3, (u, v) => p(0.222 + 0.556 * u, 0.198 + 0.604 * v, -0.0023))
}
export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const fog = fluted('fog'),
    amber = fluted('amber'),
    head = fluted('head')
  const glass = mat(0xb7c7d6, 0.24, 0.093)
  glass.name = 'H4 • clear cover'
  glass.transparent = true
  glass.opacity = 0.071
  glass.depthWrite = false
  const recess = mat(0x060708, 0.05, 0.92)
  recess.envMapIntensity = 0.07
  const halo = haloTexture(),
    sprites: T.Sprite[] = []
  for (const s of [-1, 1]) {
    valance(body, f, s, fog, amber, recess)
    wing(body, f, s)
    sprites.push(headlamp(body, car, f, s, head, glass, halo))
  }
  const mark = logo()
  placard(car, f, mark)
  const base = mark.clone()
  base.color.set(0xf8f9f9)
  const enamel = mark.clone()
  enamel.color.set(0x202128)
  for (const [m, w, h, y] of [
    [base, 0.158, 0.091, 0.0013],
    [enamel, 0.148, 0.079, 0.0028],
  ] as const) {
    patch(body, 'Bonnet emblem', m, 16, 4, (u, v) =>
      bonnet(Math.abs(u - 0.5) * w, 0.249 + h * (v - 0.5), u < 0.5 ? -1 : 1).add(V(0, y, 0)),
    )
  }
  function frontLights(low: boolean, high: boolean, aux: boolean) {
    head.emissiveIntensity = high ? 6.5 : low ? 2.85 : 0.12
    fog.emissiveIntensity = aux ? 2.86 : 0.22
    for (const sp of sprites) {
      sp.visible = low || high
      sp.material.opacity = high ? 0.84 : 0.47
    }
  }
  function setRace(on: boolean) {
    head.color.set(on ? 0xffbe05 : 0xe0ddd5)
    head.emissive.set(on ? 0xffac02 : 0xffe4ad)
    glass.color.set(on ? 0xffc125 : 0xb7c7d6)
    for (const sp of sprites) sp.material.color.set(on ? 0xffcd24 : 0xffe9bf)
  }
  setRace(false)
  frontLights(false, false, false)
  return { frontLights, setRace }
}
