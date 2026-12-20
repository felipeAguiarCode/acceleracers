import * as T from 'three'
import { V, XYZ, Finish, spline, patch, mat, oval, mix, sweep, PI, smooth, clamp } from './geometry'
import { group, facets, wordmark, ribbon, hinge, addCrest } from './surfaces'
import type { Style } from './car'
import { rearPods } from './pods'

// Longitudinal sections of the central fuselage. Stations contain the
// crown height, shoulder width and shoulder height (in metres).
const sections = [
  [-2.32, 0.41, 0.019, 0.406],
  [-2.22, 0.451, 0.156, 0.423],
  [-2.047, 0.553, 0.329, 0.447],
  [-1.873, 0.638, 0.39, 0.493],
  [-1.44, 0.786, 0.506, 0.549],
  [-1.11, 0.887, 0.558, 0.603],
  [-0.677, 0.997, 0.594, 0.678],
  [-0.402, 1.045, 0.608, 0.711],
  [-0.154, 1.057, 0.616, 0.751],
  [0.056, 1.056, 0.625, 0.783],
  [0.406, 1.043, 0.597, 0.813],
  [0.674, 1.027, 0.57, 0.825],
  [1.17, 0.988, 0.543, 0.823],
  [1.765, 0.922, 0.51, 0.73],
]
const cut = -1.782,
  glassEnd = 0.067,
  bay = 0.585,
  tail = 1.765
function profile(s: number, x: number, u: number) {
  const y = spline(sections, x, 1),
    w = spline(sections, x, 2),
    edge = spline(sections, x, 3)
  const crest = 0.33 + 0.238 * smooth(-1.11, 0.47, x)
  const front = smooth(-1.87, -0.75, x) * (1 - smooth(-0.24, 0.82, x))
  const topBand = (u: number) => y - (0.012 + 0.024 * front) * (u / crest) ** 2
  const phase = clamp((u - crest) / (1 - crest))
  const h =
    u < crest ? topBand(u) : mix(topBand(crest), edge, phase * (1 - 0.153 * front * (1 - phase)))
  return V(x, h, s * w * u)
}
function topSkin(g: T.Group, f: Finish, s: number) {
  const upper = group(g, 'Windscreen', true)
  const racing = group(g, 'Canopy • racing', true)
  const glazing = f.glass.clone()
  glazing.name = 'Vetro • canopy'
  glazing.opacity = 0.688
  glazing.color.setHex(0x101c27)
  const corner = (t: number) => cut - 0.176 * (1 - t) ** 1.28
  const shell = (u: number, t: number) => profile(s, mix(corner(t), glassEnd, u), t)
  patch(upper, 'Windshield', glazing, 107, 43, shell, s > 0)
  const shift = (v: T.Vector3, n = 0.003) => v.add(V(0, n, s * n * 0.417))
  const cap = (x: number, t: number) => shift(profile(s, x, t))
  const inner = (x: number) =>
    smooth(-1.03, -0.747, x) ** 0.49 * (0.3 - 0.125 * smooth(-0.673, 0.012, x))
  const outer = (x: number) =>
    mix(0.016, 0.558, smooth(-1.27, -0.286, x) ** 0.579) + 0.439 * clamp((x + 0.458) / 0.525)
  const roof = (u: number, t: number) => {
    const x = mix(-1.27, glassEnd, u)
    return cap(x, mix(inner(x), Math.min(1, outer(x)), t))
  }
  patch(g, 'Roof surround', f.paint, 105, 14, roof, s > 0)
  const corners = [
    (t: number) => shell(0, t),
    (t: number) => shell(t, 1),
    (t: number) => shell(1, t),
    (t: number) => roof(t, 0),
    (t: number) => roof(t, 1),
  ]
  for (const fn of corners) sweep(g, 'Glass edging', f.seal, 0.0047, fn, 72)
  const spar = (u: number, v: number) => cap(mix(-0.927, -0.646, u) + 0.057 * v, mix(1, 0.511, u))
  patch(g, 'A post', f.carbon, 27, 5, spar)
  sweep(g, 'A post • inside', f.dark, 0.012, (u) => spar(u, 0.5).add(V(0, -0.015, -0.012 * s)))
  sweep(g, 'Sill • inside', f.dark, 0.015, (u) => shell(u, 1).add(V(0, -0.013, -0.007 * s)))
  sweep(g, 'Perimeter', f.accent, 0.0043, (u) =>
    shell(0.32 + 0.68 * u, 1).add(V(0, -0.006, 0.005 * s)),
  )
  for (const i of [0, 1])
    ribbon(
      racing,
      i ? f.orange : f.accent,
      roof,
      () => (i ? 0.388 : 0.075),
      () => (i ? 0.49 : 0.355),
      0.0044,
      s,
    )
  return { upper, racing }
}
function haunch(body: T.Group, lid: T.Group, f: Finish, s: number) {
  const racing = group(lid, 'Bonnet • racing', true)
  const start = group(body, 'Dorsal trim', true)
  const mid = (u: number, t: number) => profile(s, mix(glassEnd, bay, u), t)
  const vent = (x: number) => 0.177 + 0.146 * smooth(0.035, 0.54, x)
  patch(body, 'Roof spine', f.paint, 36, 23, mid, s > 0)
  const glass = f.glass.clone()
  glass.name = 'Vetro • engine'
  glass.opacity = 0.51
  glass.color.setHex(0x131720)
  const dark = mat(0x0d151b, 0.315, 0.142)
  const midBand = (u: number, v: number) => {
    const x = mix(glassEnd, bay, u)
    return profile(s, x, v * vent(x)).add(V(0, 0.003, 0))
  }
  patch(body, 'Shield', dark, 36, 11, midBand, s > 0)
  const lidPanel = (u: number, v: number) => profile(s, mix(bay, tail, u), v)
  const inner = (u: number) => 0.323 * (1 - 0.047 * u) * (1 - 0.151 * smooth(0.77, 1, u))
  const roof = (u: number, v: number) => lidPanel(u, inner(u) * v)
  const bodyStrip = (u: number, v: number) => lidPanel(u, mix(inner(u), 0.565, v))
  const shell = (u: number, v: number) => lidPanel(u, mix(0.565, 1, v))
  patch(lid, 'Motor lens', glass, 55, 15, roof, s > 0)
  patch(lid, 'Rails', f.paint, 69, 12, bodyStrip, s > 0)
  patch(lid, 'Bonnet', f.paint, 69, 22, shell, s > 0)
  for (const x of [bay, tail]) sweep(lid, 'Deck gap', f.seal, 0.004, (v) => profile(s, x, v))
  sweep(lid, 'Motor bezel', f.dark, 0.009, (u) => roof(u, 1))
  sweep(lid, 'Deck crease', f.paint, 0.002, (u) => shell(u, 0))
  for (let i = 0; i < 5; i++) {
    const x = 1.384 + 0.068 * i
    patch(
      lid,
      'Carbon louver',
      f.carbon,
      17,
      5,
      (u, v) =>
        profile(s, x + 0.058 * v - 0.015 * u, u * 0.432).add(V(0, 0.025 * (1 - v) + 0.006, 0)),
      s > 0,
    )
  }
  const opening = (u: number, t: number) => {
    const x = mix(0.16, 1.56, u)
    const k = clamp((x - 0.16) / 0.24) * clamp((1.56 - x) / 0.19)
    return profile(s, x, mix(0.649 - 0.027 * k, 0.649 + 0.243 * k, t)).add(V(0, 0.004, s * 0.004))
  }
  // The black trapezoidal intakes follow the seam between back and engine cover.
  function inlet(g: T.Group, x0: number, x1: number) {
    const fn = (u: number, t: number) => opening((mix(x0, x1, u) - 0.16) / 1.4, t)
    patch(g, 'Cooling duct', dark, 61, 6, fn, s > 0)
    for (const t of [0, 1]) sweep(g, 'Lip', f.carbon, 0.004, (u) => fn(u, t))
  }
  inlet(body, 0.16, bay)
  inlet(lid, bay, 1.56)
  for (let j = 0; j < 3; j++) {
    const u = (1.224 + 0.058 * j - bay) / (tail - bay)
    sweep(lid, 'Gills', f.carbon, 0.006, (t) =>
      lidPanel(u - 0.047 * t, 0.675 + 0.161 * t).add(V(0, 0.006, s * 0.009)),
    )
  }
  sweep(body, 'Cabin base', f.accent, 0.004, (t) => mid(t, 1))
  for (const t of [0, 1]) {
    const a = t ? 0.389 : 0.08,
      b = t ? 0.494 : 0.357
    ribbon(
      racing,
      t ? f.orange : f.accent,
      bodyStrip,
      () => a,
      () => b,
      0.003,
      s,
    )
    const ramp = (u: number, v: number) => {
      const x = mix(glassEnd, bay, u)
      return profile(s, x, mix(vent(x), mix(0.984, 0.565, u), v))
    }
    ribbon(
      start,
      t ? f.orange : f.accent,
      ramp,
      () => a,
      () => b,
      0.003,
      s,
    )
  }
  // Aperture frame and inner wheelhouse.
  const { beam, quad, panel } = facets(body, s)
  beam(f.dark, [bay, 0.862, 0.487], [tail, 0.796, 0.483], 0.019)
  quad(f.dark, [bay, 0.21, 0.483], [tail, 0.22, 0.484], [tail, 0.821, 0.485], [bay, 0.889, 0.486])
  panel(f.carbon, [
    [bay, 0.855, 0.486],
    [bay, 0.888, 0.481],
    [tail, 0.817, 0.488],
    [tail, 0.736, 0.484],
  ])
  patch(body, 'Duct wall', f.dark, 74, 4, (u, v) => {
    const p = profile(s, mix(bay, tail, u), 1)
    return p.clone().lerp(V(p.x, 0.609, s * 0.487), v)
  })
  for (const x of [bay, tail])
    quad(f.dark, [x, 0.152, 0], [x, 0.152, 0.49], [x, 0.78, 0.49], [x, 0.855, 0])
  return [racing, start]
}
function skirt(body: T.Group, f: Finish, s: number) {
  const { beam, quad, panel, point } = facets(body, s)
  const edition = group(body, 'Rocker • race', true)
  const sport = group(body, 'Rocker • stealth', true)
  // Central cell with a low sill, a second glazed panel and an unbroken beltline.
  const keel = (u: number, v: number) => {
    const x = mix(cut, tail, u),
      p = profile(s, x, 1)
    const shoulder = p.y - 0.029
    const edge = 0.34 + 0.076 * smooth(-0.94, -0.17, x) + 0.012 * smooth(-1.27, -1.54, x)
    const w = p.z - 0.008 * s
    return V(x, mix(shoulder, edge, v), mix(w, s * 0.466, v))
  }
  const line = (x: number) => profile(s, x, 1)
  const carbon = (u: number, v: number) => line(mix(cut, tail, u)).lerp(keel(u, 0), v)
  patch(body, 'Edge • carbon', f.carbon, 128, 4, carbon)
  sweep(
    body,
    'Belt • piping',
    f.accent,
    0.0035,
    (u) => carbon(u, 0.51).add(V(0, 0, 0.005 * s)),
    114,
  )
  const lower = (u: number, v: number) => {
    const p = keel(u, 1)
    return p.clone().lerp(V(p.x, 0.092, s * mix(0.306, 0.483, smooth(cut, -0.76, p.x))), v)
  }
  patch(body, 'Tub', f.carbon, 73, 8, lower)
  const sidelight = f.glass.clone()
  sidelight.name = 'Vetro • side'
  sidelight.opacity = 0.962
  sidelight.color.setHex(0x08131d)
  for (const [a, b, m] of [
    [cut, -1.073, f.carbon],
    [-1.073, 0.066, sidelight],
    [0.066, tail, f.carbon],
  ] as const) {
    patch(body, 'Lower glass', m, 61, 13, (u, v) => keel((mix(a, b, u) - cut) / (tail - cut), v))
  }
  const a: XYZ = [-1.046, 0.291, 0.604],
    b: XYZ = [-0.469, 0.391, 0.609],
    c: XYZ = [0.063, 0.751, 0.622]
  const d: XYZ = [1.22, 0.804, 0.541],
    e: XYZ = [-0.164, 0.326, 0.701]
  const p: XYZ = [-1.084, 0.126, 0.791],
    q: XYZ = [-0.317, 0.135, 0.807],
    r: XYZ = [0.023, 0.195, 0.842]
  const spine = (u: number, v: number) => {
    const x = mix(0.067, 1.26, u)
    const l = line(x).add(V(0, -0.018, 0.002 * s))
    const k = point(b).lerp(point(e), smooth(0, 0.35, u))
    k.lerp(point(d), u ** 1.64)
    return l.lerp(k, v).add(V(0, 0.017 * Math.sin(v * PI), 0.014 * s * Math.sin(v * PI)))
  }
  patch(body, 'Flying buttress', f.paint, 74, 19, spine)
  panel(f.paint, [b, e, [-0.216, 0.275, 0.652], [-1.04, 0.209, 0.608], a], 0.0024)
  panel(f.paint, [c, b, e, [0.448, 0.641, 0.684], [0.582, 0.791, 0.58]])
  panel(f.carbon, [
    [-0.746, 0.365, 0.508],
    [-1.05, 0.505, 0.571],
    [-1.163, 0.601, 0.567],
    [-0.462, 0.43, 0.527],
    [-0.398, 0.384, 0.574],
  ])
  panel(f.dark, [
    [0.086, 0.336, 0.7],
    [-0.209, 0.28, 0.688],
    [-0.318, 0.133, 0.806],
    [-1.08, 0.131, 0.801],
    [-1.1, 0.118, 0.683],
    [0.132, 0.116, 0.616],
  ])
  quad(
    f.paint,
    [-1.093, 0.271, 0.613],
    [-0.207, 0.283, 0.68],
    [-0.266, 0.176, 0.781],
    [-1.068, 0.193, 0.718],
  )
  quad(
    f.carbon,
    [-0.218, 0.281, 0.679],
    [-0.087, 0.351, 0.716],
    [0.124, 0.235, 0.844],
    [-0.282, 0.158, 0.802],
  )
  panel(f.carbon, [
    [0.11, 0.221, 0.787],
    [0.454, 0.195, 0.858],
    [0.709, 0.182, 0.938],
    [0.72, 0.091, 0.946],
    [0.047, 0.129, 0.829],
  ])
  quad(f.paint, a, b, e, [-1.057, 0.25, 0.613])
  for (const [lo, hi] of [
    [e, d],
    [a, b],
    [c, b],
  ])
    beam(f.dark, lo, hi, 0.0054)
  quad(
    f.carbon,
    [-1.14, 0.102, 0.49],
    [-0.097, 0.096, 0.491],
    [-0.123, 0.12, 0.846],
    [-1.126, 0.106, 0.822],
  )
  const pa: XYZ = [-1.096, 0.106, 0.834],
    pb: XYZ = [-0.31, 0.105, 0.84],
    pc: XYZ = [0.056, 0.189, 0.89]
  panel(f.carbon, [pa, pb, pc, r, q, p], 0.0035)
  quad(f.paint, [-1.069, 0.258, 0.611], [-0.217, 0.257, 0.684], q, p, -0.014)
  panel(f.paint, [[-0.217, 0.257, 0.684], e, r, q], 0.0035)
  panel(f.paint, [[-0.217, 0.257, 0.684], [-0.119, 0.289, 0.721], e])
  panel(f.dark, [e, r, [0.099, 0.186, 0.756], [0.835, 0.51, 0.615], d])
  panel(f.carbon, [a, [-1.051, 0.49, 0.751], [-0.833, 0.467, 0.509], [-0.743, 0.363, 0.498]])
  for (const [i, j] of [
    [pa, pb],
    [pb, pc],
  ])
    beam(f.orange, i, j, 0.0048)
  const mark = wordmark('Script', 'Lamborghini', '#f0e1cc')
  const uri = (u: number, v: number) =>
    point(p)
      .lerp(point(q), 0.043 + 0.421 * (s > 0 ? u : 1 - u))
      .add(V(0, 0.012 + 0.064 * v + 0.004 * u, -s * 0.084 * v))
  patch(body, 'Signature', mark, 23, 4, uri)
  // Compact side cameras on rising stalks.
  beam(f.carbon, [-0.63, 0.641, 0.594], [-0.578, 0.697, 0.733], 0.012)
  const pod = oval(body, 'Camera', f.dark, point([-0.558, 0.694, 0.74]), 0.117, 0.024, 0.024, 22)
  pod.rotation.z = 0.111
  oval(body, 'Lens', f.chrome, point([-0.452, 0.706, 0.74]), 0.008, 0.013, 0.013, 14)
  const badge = wordmark('Squadra Corse', 'SQUADRA CORSE', '#f6f9e9')
  const flag = facets(edition, s)
  flag.quad(
    f.accent,
    [-1.08, 0.151, 0.81],
    [-0.26, 0.153, 0.824],
    [-0.155, 0.212, 0.745],
    [-1.079, 0.222, 0.732],
  )
  patch(edition, 'Race team', badge, 21, 3, (u, v) =>
    V(mix(-0.838, -0.314, s === 1 ? u : 1 - u), 0.159 + 0.051 * v, s * (0.826 - 0.057 * v)),
  )
  const sr = facets(sport, s)
  for (let i = 0; i < 3; i++) {
    const x = -0.515 + 0.083 * i
    sr.panel(
      f.carbon,
      [
        [x, 0.164, 0.792],
        [x + 0.044, 0.164, 0.792],
        [x + 0.131, 0.262, 0.664],
        [x + 0.088, 0.262, 0.664],
      ],
      0.002,
    )
  }
  return [edition, sport]
}
function nose(body: T.Group, front: T.Group, f: Finish, s: number) {
  const { point, panel, beam, quad } = facets(body, s)
  const race = group(front, 'Nose • Corsa', true)
  const cover = (u: number, t: number) =>
    profile(s, mix(-2.32, cut - 0.176 * (1 - t) ** 1.28, u), t)
  patch(front, 'Arrow nose', f.paint, 42, 27, cover, s > 0)
  patch(front, 'Nose return', f.carbon, 42, 27, (u, v) => cover(u, v).add(V(0, -0.013, 0)), s < 0)
  const edge = (u: number, v: number) => {
    const p = cover(u, 1)
    return p.lerp(V(p.x - 0.001, p.y * 0.7, s * Math.abs(p.z * 0.77)), v)
  }
  patch(front, 'Blade', f.paint, 45, 6, edge)
  patch(front, 'Keel', f.carbon, 35, 4, (u, v) => edge(u, 1).multiply(V(1, 1, v)))
  patch(front, 'Vent • lower', f.carbon, 27, 3, (u, v) =>
    cover(1, u).lerp(edge(1, 1).multiply(V(1, 1, u)), v),
  )
  for (const k of [0, 1]) sweep(front, 'Sponson', k ? f.carbon : f.paint, 0.0037, (u) => edge(u, k))
  panel(f.dark, [
    [cut, 0.275, 0.306],
    [cut, 0.481, 0.366],
    [cut, 0.332, 0.023],
  ])
  // Pushrods, lower wishbones and inset coil-overs.
  for (const x of [-1.667, -1.25])
    for (const h of [0.218, 0.443]) {
      beam(f.carbon, [x, h, 0.282], [-1.47, h - 0.021, 0.792], 0.027, 0.023)
      beam(f.chrome, [x, h, 0.327], [mix(x, -1.47, 0.24), h - 0.006, 0.417], 0.031)
    }
  quad(
    f.carbon,
    [-1.867, 0.217, 0.117],
    [-1.04, 0.213, 0.324],
    [-1.071, 0.103, 0.753],
    [-1.919, 0.113, 0.396],
  )
  quad(f.dark, [-1.9, 0.169, 0], [-1.04, 0.134, 0], [-1.04, 0.134, 0.444], [-1.849, 0.17, 0.298])
  panel(
    f.carbon,
    [
      [-2.098, 0.108, 0],
      [-1.916, 0.269, 0],
      [-1.77, 0.264, 0.221],
      [-1.769, 0.12, 0.405],
    ],
    0.003,
  )
  quad(
    f.dark,
    [-1.914, 0.273, 0.008],
    [-1.816, 0.363, 0.232],
    [-1.777, 0.167, 0.286],
    [-1.926, 0.157, 0],
  )
  beam(f.carbon, [-1.881, 0.261, 0.165], [-1.513, 0.482, 0.702], 0.018)
  beam(f.chrome, [-1.727, 0.297, 0.28], [-1.388, 0.335, 0.731], 0.009)
  panel(
    f.carbon,
    [
      [-2.202, 0.119, 0.008],
      [-1.963, 0.288, 0.008],
      [-1.748, 0.291, 0.013],
      [-1.667, 0.1, 0.018],
    ],
    0.002,
  )
  beam(f.accent, [-2.202, 0.119, 0.008], [-1.963, 0.288, 0.008], 0.0031)
  const lo = point([-1.524, 0.151, 0.163]),
    hi = point([-1.756, 0.408, 0.344])
  const dir = hi.clone().sub(lo).normalize()
  // Inboard spring pack beneath the nose cap.
  const springBase: XYZ = [-2.061, 0.146, 0.064]
  const springHat: XYZ = [-1.831, 0.356, 0.262]
  const foot = point(springBase),
    head = point(springHat)
  const axis = head.clone().sub(foot).normalize()
  const axis2 = axis
    .clone()
    .cross(V(0, 0, 1))
    .normalize()
  const axis3 = axis.clone().cross(axis2)
  const pt = (t: number) => foot.clone().lerp(head, t)
  const cyl = (a: number, b: number, r: number, m: T.Material) => {
    const x = pt(a),
      y = pt(b)
    beam(m, [x.x, x.y, s * x.z], [y.x, y.y, s * y.z], r)
  }
  cyl(0.001, 0.994, 0.011, f.chrome)
  cyl(0.014, 0.39, 0.021, f.accent)
  cyl(0.792, 0.988, 0.023, f.dark)
  for (const t of [0.064, 0.774, 0.138, 0.695]) {
    cyl(t, t + 0.05, 0.044, f.dark)
    cyl(t + 0.01, t + 0.021, 0.045, f.chrome)
  }
  sweep(
    body,
    'Inboard spring',
    f.orange,
    0.0052,
    (t) =>
      pt(0.167 + 0.541 * t)
        .addScaledVector(axis2, 0.035 * Math.cos(16 * PI * t))
        .addScaledVector(axis3, 0.035 * Math.sin(16 * PI * t)),
    135,
  )
  for (const x of [springBase, springHat]) {
    const p = point(x)
    oval(body, 'Bell crank', f.dark, p, 0.032, 0.032, 0.032, 14)
    beam(f.chrome, [x[0], x[1], x[2] - 0.038], [x[0], x[1], x[2] + 0.038], 0.014)
  }
  beam(f.carbon, [-2.061, 0.146, 0.064], [-1.792, 0.099, 0.313], 0.013)
  beam(f.accent, [-1.831, 0.356, 0.262], [-1.51, 0.269, 0.742], 0.012)
  const radius = dir
    .clone()
    .cross(V(0, 0, 1))
    .normalize()
    .multiplyScalar(0.036)
  const second = dir.clone().cross(radius)
  const coil = (u: number) =>
    lo
      .clone()
      .lerp(hi, u)
      .addScaledVector(radius, Math.cos(u * PI * 19))
      .addScaledVector(second, Math.sin(u * PI * 19))
  sweep(body, 'Damper', f.orange, 0.006, coil, 139)
  beam(f.chrome, [-1.524, 0.151, 0.163], [-1.756, 0.408, 0.344], 0.021)
  beam(f.carbon, [-1.84, 0.264, 0.22], [-1.47, 0.369, 0.734], 0.016)
  beam(f.accent, [-1.778, 0.243, 0.204], [-1.37, 0.416, 0.722], 0.01)
  quad(
    f.carbon,
    [-1.865, 0.214, 0.087],
    [-1.463, 0.114, 0.22],
    [-1.29, 0.385, 0.32],
    [-1.795, 0.356, 0.312],
  )
  quad(
    f.dark,
    [-1.898, 0.216, 0],
    [-1.525, 0.133, 0],
    [-1.524, 0.152, 0.163],
    [-1.87, 0.214, 0.206],
  )
  // Floating vanes on the sides of the nose house a pair of exposed struts.
  const fn = (u: number, v: number) => {
    const x = mix(-2.055, -1.028, u) + v * 0.082
    const z = mix(0.305, 0.453, v) + 0.189 * u - 0.022 * u * v
    return V(x, mix(0.473, 0.699, u) + 0.046 * v - 0.038 * u ** 2 + Math.sin(v * PI) * 0.022, z * s)
  }
  patch(body, 'Nose rail', f.paint, 33, 8, fn, s > 0)
  for (const v of [0, 1])
    patch(body, 'Channel', f.carbon, 33, 3, (u, t) =>
      fn(u, v).add(V(0, -t * 0.079, -t * 0.028 * s)),
    )
  patch(body, 'Damper well', f.seal, 24, 8, (u, v) =>
    fn(0.136 + 0.755 * u, 0.098 + 0.668 * v).add(V(0, 0.004, 0)),
  )
  for (const [t, u, m, r] of [
    [0.214, 0.646, f.chrome, 0.008],
    [0.256, 0.386, f.accent, 0.015],
    [0.628, 0.824, f.dark, 0.012],
  ] as const)
    sweep(body, 'Torsion bar', m, r, (v) => fn(mix(t, u, v), 0.46).add(V(0, 0.013, 0)), 24)
  panel(f.carbon, [
    [-1.91, 0.206, 0],
    [-1.92, 0.218, 0.211],
    [-1.738, 0.447, 0.195],
    [-1.71, 0.508, 0],
  ])
  for (const k of [0, 1])
    ribbon(
      race,
      k ? f.orange : f.accent,
      cover,
      () => (k ? 0.68 : 0.458),
      () => (k ? 0.757 : 0.65),
      0.003,
      s,
    )
  return race
}
export function createBody(body: T.Group, car: T.Group, f: Finish) {
  const cab = hinge(car, 'Canopy', glassEnd, 1.034)
  const cover = hinge(car, 'FrontCover', -2.036, 0.497)
  const engine = hinge(car, 'RearCover', bay, 0.981)
  const trims: ((mode: Style) => void)[] = []
  const windows: T.Group[] = []
  const lift = group(body, 'Front • service stays', true)
  const arms: ((t: number) => void)[] = []
  for (const s of [-1, 1]) {
    const { beam } = facets(lift, s)
    for (const [x, y, z, dy] of [
      [-1.872, 0.212, 0.201, -0.023],
      [-1.989, 0.143, 0.135, -0.105],
    ]) {
      const foot = V(x, y, s * z)
      const bar = beam(f.dark, [0, 0, 0], [0, 0.266, 0], 0.011)
      const hydraulic = beam(f.chrome, [0, 0, 0], [0, 0.266, 0], 0.006)
      const eye = oval(lift, 'Ball', f.accent, foot, 0.017, 0.017, 0.017, 14)
      arms.push((t) => {
        lift.visible = !!t
        const end = V(0.044, dy, s * z)
          .applyAxisAngle(V(0, 0, 1), 0.73 * t)
          .add(cover.axis.position)
        const diff = end.clone().sub(foot)
        for (const [m, amt, span] of [
          [bar, 0.237, 0.474],
          [hydraulic, 0.731, 0.539],
        ] as const) {
          m.position.copy(foot).lerp(end, amt)
          m.scale.y = (diff.length() * span) / 0.266
          m.quaternion.setFromUnitVectors(V(0, 1, 0), diff.clone().normalize())
        }
        eye.position.copy(end)
      })
    }
  }

  for (const s of [-1, 1]) {
    const top = topSkin(cab.skin, f, s)
    windows.push(top.upper)
    const deck = haunch(body, engine.skin, f, s)
    const [race, sport] = skirt(body, f, s)
    const noseTrim = nose(body, cover.skin, f, s)
    trims.push(rearPods(body, f, s), (mode) => {
      for (const g of [race, noseTrim, ...deck, top.racing]) g.visible = mode === 'corsa'
      sport.visible = mode === 'arancio'
    })
    const { beam, quad } = facets(body, s)
    beam(f.chrome, [0.072, 1.017, 0.149], [0.072, 1.017, 0.211], 0.014)
    beam(f.carbon, [0.058, 0.978, 0.181], [0.18, 0.745, 0.462], 0.018)
    for (const x of [0.637, 1.317]) {
      beam(f.accent, [x, 0.581, 0.425], [x, 0.476, 0.71], 0.024)
      beam(f.dark, [x, 0.595, 0.442], [x, 0.483, 0.705], 0.017)
    }
    quad(f.carbon, [cut, 0.091, 0], [tail, 0.088, 0], [tail, 0.077, 0.481], [cut, 0.091, 0.447])
  }
  addCrest(cover.skin, -2.225, 0.46, 0.417)
  return {
    setStyle: (mode: Style) => trims.forEach((fn) => fn(mode)),
    setScreen: (on: boolean) => windows.forEach((g) => (g.visible = on)),
    openCockpit: (t: number) => {
      cab.axis.rotation.z = -1.032 * t
    },
    openFront: (t: number) => {
      cover.axis.rotation.z = 0.73 * t
      cover.axis.position.set(-2.036 - 0.42 * t, 0.497 + 0.34 * t, 0)
      arms.forEach((fn) => fn(t))
    },
    openEngine: (t: number) => {
      engine.axis.rotation.z = 1.452 * t
    },
  }
}
