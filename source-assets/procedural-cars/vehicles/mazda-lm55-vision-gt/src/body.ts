import * as T from 'three'
import type { Style } from './car'
import { V, PI, Finish, patch, sweep, mat, mix, smooth, oval } from './geometry'
import { group, facets, hinge, label } from './surfaces'
import { LO, HI, hull, NOSE, SCUTTLE, CAB, LID, AFT } from './profile'
import { createLivery, markings, Art } from './livery'
import { shoulders } from './mantle'

function monocoque(body: T.Group, f: Finish, s: number) {
  const { quad, beam, point } = facets(body, s)
  const black = mat(0x0d1016, 0.36, 0.47)
  patch(body, 'Inner sill', black, 107, 8, (u, v) => {
    const x = mix(LO, HI, u),
      p = hull(x, 0.4, s)
    return p.lerp(V(x, 0.099, s * 0.469), v)
  })
  quad(f.carbon, [LO, 0.068, 0], [HI, 0.083, 0], [HI, 0.093, 0.678], [LO, 0.068, 0.672])
  quad(
    f.carbon,
    [-1.141, 0.056, 0.62],
    [1.1, 0.056, 0.62],
    [1.1, 0.056, 1.043],
    [-1.141, 0.056, 1.043],
  )
  quad(
    f.dark,
    [SCUTTLE, 0.12, 0],
    [SCUTTLE, 0.121, 0.47],
    [SCUTTLE, 0.719, 0.47],
    [SCUTTLE, 0.728, 0],
  )
  quad(f.dark, [CAB, 0.125, 0], [CAB, 0.125, 0.462], [CAB, 0.828, 0.464], [CAB, 0.981, 0])
  quad(f.carbon, [AFT, 0.122, 0], [AFT, 0.122, 0.447], [AFT, 0.622, 0.445], [AFT, 0.663, 0])
  for (const [x, z] of [
    [-0.56, 0.48],
    [0.753, 0.529],
  ])
    beam(f.dark, [x, 0.159, z], [x + 0.073, 0.089, 0.913], 0.021)
  const m = point([-0.991, 0.785, 0.886])
  const arm = (v: number) => V(-1.078 + 0.074 * v, 0.683 + 0.12 * v, s * (0.99 - 0.107 * v * v))
  sweep(body, 'Mirror blade', f.paint, 0.011, arm)
  const cap = oval(body, 'Mirror housing', f.paint, m.add(V(0, 0.039, 0)), 0.079, 0.026, 0.116, 22)
  cap.rotation.y = s * -0.171
  const lens = oval(
    body,
    'Mirror',
    f.chrome,
    m.clone().add(V(0.049, 0, 0)),
    0.034,
    0.022,
    0.107,
    20,
  )
  lens.rotation.y = -s * 0.171
}

function suspension(body: T.Group, f: Finish, s: number) {
  const { beam, point, quad } = facets(body, s)
  const brass = mat(0xce903c, 0.73, 0.259),
    alloy = mat(0x7d858b, 0.73, 0.323)
  const black = mat(0x181c21, 0.583, 0.246)
  quad(
    f.carbon,
    [NOSE, 0.318, 0],
    [SCUTTLE, 0.321, 0],
    [SCUTTLE, 0.321, 0.455],
    [NOSE, 0.318, 0.46],
  )
  quad(f.seal, [NOSE, 0.24, 0.461], [NOSE, 0.24, 0], [NOSE, 0.57, 0], [NOSE, 0.55, 0.461])
  const base = point([-1.775, 0.425, 0.09]),
    head = point([-1.291, 0.537, 0.31])
  const angle = head.clone().sub(base).normalize()
  const transverse = angle
    .clone()
    .cross(V(0, 1, 0))
    .normalize()
  const second = transverse.clone().cross(angle)
  const location = (t: number) => base.clone().lerp(head, t)
  const cylinder = (a: number, b: number, r: number, m: T.Material) => {
    const p = location(a),
      q = location(b)
    beam(m, [p.x, p.y, s * p.z], [q.x, q.y, s * q.z], r)
  }
  cylinder(0, 1, 0.013, f.chrome)
  cylinder(0.092, 0.479, 0.029, brass)
  cylinder(0.855, 0.963, 0.034, black)
  for (const t of [0.099, 0.186, 0.741, 0.81]) {
    cylinder(t, t + 0.043, 0.052, black)
    cylinder(t + 0.006, t + 0.013, 0.053, alloy)
  }
  sweep(
    body,
    'Damper spring',
    f.orange,
    0.007,
    (u) =>
      location(0.235 + u * 0.51)
        .addScaledVector(transverse, 0.044 * Math.sin(PI * 17 * u))
        .addScaledVector(second, 0.044 * Math.cos(PI * 17 * u)),
    169,
  )
  for (const p of [base, head]) {
    oval(body, 'Eyelet', black, p, 0.043, 0.042, 0.041, 16)
    beam(alloy, [p.x, p.y - 0.051, p.z * s], [p.x, p.y + 0.049, p.z * s], 0.021)
    beam(f.dark, [p.x, p.y + 0.05, p.z * s], [p.x, p.y + 0.055, p.z * s], 0.011)
    beam(f.dark, [p.x, p.y - 0.026, p.z * s], [p.x, 0.329, p.z * s], 0.021)
  }
  for (const k of [-1, 1]) {
    const x = -1.45 + k * 0.259
    beam(f.carbon, [x, 0.414, 0.271], [-1.45, 0.33, 0.769], 0.018)
    beam(f.chrome, [x, 0.414, 0.271], [x - 0.049 * k, 0.393, 0.381], 0.019)
  }
  beam(brass, [-1.291, 0.537, 0.309], [-1.452, 0.333, 0.71], 0.012)
  beam(f.carbon, [-1.291, 0.537, 0.31], [-1.29, 0.327, 0.209], 0.022)
  beam(f.dark, [-1.112, 0.461, 0.19], [-1.796, 0.386, 0.191], 0.014)
  for (let k = 0; k < 4; k++) {
    const x = -1.424 + k * 0.047
    beam(alloy, [x, 0.402, 0.071], [x, 0.418, 0.071], 0.015)
  }
  beam(f.carbon, [-1.766, 0.398, 0.078], [-1.766, 0.398, 0], 0.022)
}

function greenhouse(cab: T.Group, s: number, f: Finish, paint: Art) {
  const glass = group(cab, 'Glass', true)
  const smoke = f.glass.clone()
  smoke.name = 'LM55 • canopy'
  smoke.opacity = 0.788
  smoke.roughness = 0.092
  smoke.color.setHex(0x0c1320)
  const edge = (v: number) => mix(-0.735, -0.113, smooth(0.51, 1, v)) + 0.041 * (1 - v)
  const p = (u: number, v: number) => hull(mix(SCUTTLE, edge(v), u), v * 0.4, s)
  patch(glass, 'Curved windscreen', smoke, 77, 36, p, s > 0)
  paint.skin(cab, 'Helmet', s, 58, 46, (u, v) => [mix(edge(v), CAB, u), 0.4 * v])
  const visor = (u: number, v: number) =>
    hull(mix(edge(v) - 0.045, edge(v), u), v * 0.4, s).add(V(0, 0.003, s * 0.002))
  patch(cab, 'Screen frit', f.dark, 4, 64, visor, s > 0)
  sweep(cab, 'Glass channel', f.dark, 0.006, (t) => p(1, t))
  sweep(cab, 'Cockpit coaming', f.seal, 0.009, (t) => p(t, 1))
  sweep(cab, 'Screen seal', f.dark, 0.0055, (t) => p(0, t))
  const post = (u: number, v: number) =>
    hull(mix(-1.072, -0.674, u) + 0.026 * v, mix(0.399, 0.216, u), s).add(V(0, 0.0038, 0.0041 * s))
  patch(cab, 'Pillar', f.dark, 39, 4, post)
  sweep(cab, 'Interior pillar', f.dark, 0.009, (t) => post(t, 0.5).add(V(0, -0.012, -s * 0.008)))
  const sideVent = (u: number, v: number) =>
    hull(mix(-0.563, 0.059, u) + 0.046 * v, mix(0.227 + 0.038 * u, 0.287 + 0.024 * u, v), s).add(
      V(0, 0.005, 0.003 * s),
    )
  patch(cab, 'Cabin inlet', f.carbon, 46, 6, sideVent, s > 0)
  for (const t of [0, 0.51, 1])
    sweep(cab, 'Intake strut', f.paint, 0.0038, (u) => sideVent(t, u), 9)
  const { beam } = facets(cab, s)
  beam(f.dark, [-0.451, 1.077, 0.098], [-0.451, 1.239, 0.098], 0.0027, 0.0016)
  oval(cab, 'Antenna collar', f.dark, V(-0.451, 1.068, s * 0.098), 0.013, 0.014, 0.013, 14)
  return glass
}
function fairing(
  body: T.Group,
  bonnet: T.Group,
  cab: T.Group,
  lid: T.Group,
  f: Finish,
  s: number,
  paint: Art,
) {
  for (const [from, to, g] of [
    [LO, NOSE, body],
    [NOSE, SCUTTLE, bonnet],
    [CAB, LID, body],
    [LID, AFT, lid],
    [AFT, HI, body],
  ] as const) {
    paint.skin(g, 'Monocoque', s, Math.max(10, Math.round((to - from) * 72)), 32, (u, v) => [
      mix(from, to, u),
      0.4 * v,
    ])
    for (const x of [from, to])
      if (x !== LO && x !== HI) sweep(g, 'Gap', f.dark, 0.0022, (t) => hull(x, 0.4 * t, s), 41)
    if (g === body) continue
    sweep(g, 'Sealing channel', f.dark, 0.0021, (t) => hull(mix(from, to, t), 0.4, s), 65)
    patch(
      g,
      'Core',
      f.dark,
      41,
      16,
      (u, v) => hull(mix(from, to, u), v * 0.4, s).add(V(0, -0.018, 0)),
      s < 0,
    )
    for (const x of [from, to])
      patch(g, 'Flange', f.carbon, 31, 2, (u, v) => hull(x, 0.4 * u, s).add(V(0, -0.018 * v, 0)))
    patch(g, 'Underskin', f.carbon, 34, 2, (u, v) =>
      hull(mix(from, to, u), 0.4, s).add(V(0, -0.018 * v, 0)),
    )
  }
  for (const x of [-1.753, -1.203, 0.291, 1.444]) {
    const g = x < 0 ? bonnet : lid,
      p = hull(x, 0.349, s)
    oval(g, 'Latch', f.chrome, p, 0.021, 0.004, 0.017, 16)
    oval(g, 'Socket', f.dark, p.clone().add(V(0, 0.003, 0)), 0.012, 0.003, 0.009, 16)
  }
  const component = (u: number, v: number) => {
    const x = mix(-1.782, -1.137, u)
    return hull(x, mix(0.102, 0.141, v) * (0.2 + 0.8 * Math.sin(2.18 * u)), s).add(V(0, 0.003, 0))
  }
  patch(bonnet, 'Hood • flute', f.accent, 43, 5, component, s > 0)
  const ridge = (u: number, t: number) =>
    hull(mix(0.277, 1.346, u), 0.225 + 0.06 * t + 0.032 * u, s).add(V(0, 0.004, 0.004 * s))
  patch(lid, 'Cooling vane', f.dark, 67, 7, ridge, s > 0)
  for (let i = 0; i < 12; i++) {
    const a = 0.028 + i * 0.082
    sweep(lid, 'Cooling slat', f.paint, 0.004, (t) => ridge(a + 0.019 * t, t), 8)
  }
  sweep(
    lid,
    'Valve',
    f.carbon,
    0.009,
    (u) => hull(mix(0.336, 1.466, u), 0.126, s).add(V(0, 0.006, 0)),
    53,
  )
  return greenhouse(cab, s, f, paint)
}
function keel(lid: T.Group, f: Finish, s: number) {
  const fin = (u: number, v: number) => {
    const x = mix(0.255, 1.49, u)
    return V(x, mix(hull(x, 0, s).y - 0.016, mix(1.05, 0.994, u), v), s * 0.012)
  }
  patch(lid, 'Dorsal stabilizer', f.carbon, 81, 8, fin, s < 0)
  sweep(lid, 'Dorsal stripe', f.orange, 0.003, (u) => fin(u, 1))
  for (const t of [0, 1]) patch(lid, 'Edge', f.dark, 6, 8, (u, v) => fin(t, v).multiply(V(1, 1, u)))
  const word = label('SKYACTIV • fin', 1152, 310, (c) => {
    c.fillStyle = '#e5e8ec'
    c.textAlign = 'center'
    c.font = 'bold italic 178px Arial'
    c.fillText('SKYACTIV', 576, 162, 1116)
    c.font = 'italic bold 100px Arial'
    c.fillText('T E C H N O L O G Y', 586, 278, 1064)
  })
  patch(lid, 'Skyactiv', word, 30, 5, (u, v) => {
    const x = mix(0.866, 1.471, s === 1 ? u : 1 - u)
    return V(x, 0.858 + 0.145 * v - 0.041 * (x - 0.866), s * 0.014)
  })
  patch(lid, 'Spine', f.carbon, 52, 3, (u, v) => fin(u, 1).multiply(V(1, 1, v)))
}
export function createBody(body: T.Group, car: T.Group, f: Finish) {
  const cab = hinge(car, 'Canopy', CAB, 1.044)
  const nose = hinge(car, 'FrontCover', NOSE, 0.594)
  const rear = hinge(car, 'RearCover', LID, 1.021)
  const paint = createLivery(f)
  const styles: ((mode: Style) => void)[] = [paint.setStyle]
  const glass: T.Group[] = []
  for (const s of [1, -1]) {
    monocoque(body, f, s)
    styles.push(shoulders(body, f, s, paint))
    suspension(body, f, s)
    glass.push(fairing(body, nose.skin, cab.skin, rear.skin, f, s, paint))
    keel(rear.skin, f, s)
    styles.push(markings(body, nose.skin, rear.skin, cab.skin, f, s))
  }
  sweep(nose.skin, 'Center marker', f.dark, 0.0053, (t) =>
    hull(mix(-1.701, SCUTTLE, t), 0, 1).add(V(0, 0.003, 0)),
  )
  const wiper = (u: number) => hull(mix(SCUTTLE, -0.784, u), 0.014, 1).add(V(0, 0.009, 0))
  sweep(cab.skin, 'Wiper', f.dark, 0.006, wiper, 39)
  oval(cab.skin, 'Wiper head', f.accent, wiper(0.033), 0.025, 0.013, 0.017, 14)
  sweep(nose.skin, 'Telemetry', f.dark, 0.0033, (t) => hull(-1.459, 0, 1).add(V(0, 0.164 * t, 0)))
  return {
    setStyle: (mode: Style) => styles.forEach((fn) => fn(mode)),
    setScreen: (on: boolean) => glass.forEach((g) => (g.visible = on)),
    openFront: (t: number) => {
      nose.axis.rotation.z = t * 1.348
    },
    openCockpit: (t: number) => {
      cab.axis.rotation.z = -0.988 * t
    },
    openEngine: (t: number) => {
      rear.axis.rotation.z = 1.31 * t
    },
  }
}
