import * as T from 'three'
import { V, add, mat, mix, patch, smooth, sweep, oval, tex, type Finish } from './geometry'
import { BREAK, doorFront, tailJoin } from './shape'
import { loft, arc, segment, station, shift, cut, facet, rear, sill, tricolor, bead } from './surfaces'

// The floating buttress leaves a deep open air path above the rear fender.
export const edge = (s: number) =>
  station(
    [
      [0.353, 0.787, 0.944],
      [0.61, 0.824, 0.948],
      [1.04, 0.883, 0.902],
      [1.398, 0.901, 0.847],
      [BREAK, 0.867, 0.86],
    ],
    s,
  )
export const spandrel = (s: number) =>
  station(
    [
      [0.256, 0.86, 0.777],
      [0.652, 0.898, 0.79],
      [1.149, 0.909, 0.756],
      [1.39, 0.87, 0.702],
      [BREAK, 0.787, 0.712],
    ],
    s,
  )
const shoulder = (s: number) =>
  arc(
    [
      [0, 0.405, 0.292, 0.976],
      [0.143, 0.562, 0.541, 0.992],
      [0.265, 0.688, 0.72, 0.998],
      [0.317, 0.774, 0.767, 0.999],
      [0.53, 1.123, 0.844, 0.979],
      [0.7, 1.36, 0.855, 0.979],
      [0.9, 1.611, 0.844, 0.97],
      [1, 1.762, 0.824, 0.967],
    ],
    s,
  )
const opening = (s: number) =>
  arc(
    [
      [0, 0.94, 0.26, 1.03],
      [0.141, 0.941, 0.505, 1.034],
      [0.214, 0.953, 0.587, 1.036],
      [0.278, 1.025, 0.631, 1.036],
      [0.42, 1.158, 0.703, 1.036],
      [0.54, 1.304, 0.74, 1.036],
      [0.67, 1.461, 0.734, 1.036],
      [0.754, 1.56, 0.699, 1.036],
      [0.821, 1.649, 0.613, 1.035],
      [0.897, 1.716, 0.521, 1.028],
      [1, 1.762, 0.348, 1.015],
    ],
    s,
  )
function wheelhouse(g: T.Group, f: Finish, s: number) {
  const arch = opening(s),
    lip = shoulder(s)
  const outer = (t: number, r: number) => {
    const a = arch(t),
      b = lip(t)
    const p = a.lerp(b, r)
    const right = tailJoin(mix(0.914, 0.59, r), s)
    const k = smooth(0.75, 1, t)
    p.y += k * (right.y - mix(0.348, 0.824, r))
    p.z += k * (right.z - mix(1.015, 0.967, r) * s)
    p.z += s * (0.005 + 0.013 * smooth(0.19, 0.445, t)) * 4 * r * (1 - r) * (1 - k)
    return p
  }
  patch(g, 'Rear wheel fairing', f.paint, 128, 47, outer, s < 0)
  sweep(g, 'Arch return', f.paint, 0.0038, arch, 94)
  loft(g, 'Fender hem', f.paint, arch, shift(arch, 0, 0, -s * 0.009), 101)
  const inner = (u: number) => arch(u).setZ(0.664 * s)
  loft(g, 'Wheelwell', f.seal, shift(arch, 0, 0, -s * 0.008), inner, 95)
  loft(g, 'Wheel tub', f.seal, inner, (u) => inner(u).setY(0.17), 64)
  loft(
    g,
    'Side blade',
    f.carbon,
    (u) => tailJoin(0.914 + 0.086 * u, s),
    (u) => V(1.755, 0.348 - 0.195 * u, s * 1.014),
    9,
  )
  const ledge = (t: number) => lip(mix(0.265, 1, t))
  const crown = station(
    [
      [0.688, 0.72, 0.998],
      [0.78, 0.783, 0.953],
      [1.15, 0.867, 0.852],
      [1.44, 0.884, 0.845],
      [1.762, 0.867, 0.86],
    ],
    s,
  )
  const ridge = (u: number) => crown(ledge(u).x)
  // Small air scoop on the crown of the wheel shroud.
  const fairing = (t: number, r: number) => {
    const p = ledge(t).lerp(ridge(t), r)
    p.y += 0.031 * Math.sin(Math.PI * r) * smooth(0.02, 0.355, t) * smooth(1, 0.77, t)
    return p
  }
  patch(g, 'Rear wheel crown', f.paint, 91, 27, fairing, s < 0)
  const scoop = (u: number, v: number) => {
    const t = 0.345 + u * 0.336
    const p = fairing(t, 0.502 + (0.052 + u * 0.25) * (v * 2 - 1))
    p.y += 0.004 + 0.039 * u * (1 - 0.34 * (2 * v - 1) ** 4)
    return p
  }
  patch(g, 'Brake intake', f.paint, 27, 19, scoop)
  for (const k of [0, 1])
    loft(
      g,
      'Intake cheek',
      f.paint,
      (u) => scoop(u, k),
      (u) => fairing(0.345 + u * 0.336, 0.502 + (0.052 + u * 0.25) * (2 * k - 1)),
      26,
    )
  loft(
    g,
    'Intake',
    f.seal,
    (u) => scoop(1, u),
    (u) => fairing(0.681, 0.502 + 0.302 * (2 * u - 1)),
  )
  sweep(g, 'Vent lip', f.carbon, 0.003, (u) => scoop(1, u))
  loft(g, 'Cooler duct', f.carbon, ridge, (t) => edge(s)(ridge(t).x).add(V(0, -0.022, 0)), 94, 12)
  const light = mat(0xbe0715, 0.39, 0.21)
  light.name = 'Rear side reflector'
  const lamp = (u: number, v: number) =>
    outer(0.818 + 0.126 * u, 0.251 + 0.078 * v + 0.235 * u).add(V(0, 0, 0.003 * s))
  patch(g, 'Rear side reflector', light, 28, 4, lamp)
  for (const j of [0, 1]) sweep(g, 'Reflector seal', f.seal, 0.0015, (u) => lamp(u, j))
  const script = mat(0xffffff, 0.29, 0.32)
  script.name = 'LP 750-4'
  script.map = tex(512, 80, (c) => {
    c.fillStyle = '#bdc2ca'
    c.fillRect(0, 0, 512, 80)
    c.textAlign = 'center'
    c.fillStyle = '#1a1d24'
    c.font = 'italic 900 58px Arial'
    c.fillText('LP 750-4', 256, 61)
  })
  patch(g, 'Series tag', script, 14, 4, (u, v) =>
    outer(0.14 + 0.022 * v - 0.027 * u * s, 0.276 - s * u * 0.288).add(V(0, 0, 0.004 * s)),
  )
}

function duct(g: T.Group, f: Finish, s: number) {
  const lead = (t: number) => rear(0.82 * t, s)
  const rearLip = shoulder(s),
    fin = edge(s)
  const shape = arc(
    [
      [0, 0.069, 0.285, 0.942],
      [0.105, 0.118, 0.298, 0.962],
      [0.212, 0.167, 0.364, 0.971],
      [0.605, 0.365, 0.664, 0.966],
      [0.688, 0.423, 0.728, 0.961],
      [0.753, 0.555, 0.792, 0.944],
      [0.91, 0.952, 0.855, 0.918],
      [1, 1.202, 0.887, 0.877],
    ],
    s,
  )
  const outer = arc(
    [
      [0, 0.125, 0.265, 0.986],
      [0.116, 0.179, 0.301, 1.003],
      [0.224, 0.245, 0.398, 1.004],
      [0.62, 0.437, 0.674, 1.002],
      [0.724, 0.538, 0.745, 0.988],
      [0.795, 0.702, 0.796, 0.977],
      [1, 1.202, 0.878, 0.888],
    ],
    s,
  )
  const top = (u: number) => fin(mix(0.353, 1.202, u))
  const outline = (u: number) => (u < 0.703 ? lead(u / 0.703) : top((u - 0.703) / 0.297))
  loft(g, 'Air duct surround', f.carbon, outline, shape, 106, 6)
  loft(g, 'Intake lip', f.carbon, shape, outer, 93, 8)
  const stripeA = mat(0x007c47, 0.21, 0.285)
  stripeA.name = 'Verde'
  const stripeB = mat(0xf4f3e8, 0.214, 0.287)
  stripeB.name = 'Bianco'
  tricolor(g, 'Tricolore', [stripeA, stripeB, f.red], (t, v) =>
    shape(t)
      .lerp(outer(t), (0.127 + 0.54 * v) * (1 - smooth(0.718, 1, t)))
      .add(V(0, 0.0015, 0.0027 * s)),
  )
  const wall = shift(outer, 0.038, -0.039, -s * 0.198)
  loft(g, 'Air inlet', f.seal, outer, wall, 86, 7)
  const back = (u: number) =>
    u < 0.784
      ? rearLip((0.265 * u) / 0.784)
      : fin(mix(0.688, 1.202, (u - 0.784) / 0.216)).add(V(0, -0.022, 0))
  loft(g, 'Rear brake passage', f.seal, back, wall, 86, 12)
  // Recessed grille at the back of each airbox.
  for (let j = 0; j < 14; j++) {
    const t = 0.081 + j * 0.044
    sweep(
      g,
      'Duct vanes',
      f.dark,
      0.0033,
      (u) =>
        back(t)
          .lerp(wall(t), u)
          .add(V(0.001, 0.003, 0.004 * s)),
      11,
    )
  }
  const a = rear(0.82, s)
  loft(
    g,
    'Lower sail',
    f.carbon,
    (t) => fin(mix(a.x, BREAK, t)),
    (t) => fin(mix(a.x, BREAK, t)).add(V(0, -0.024, 0)),
    65,
  )
}
function lower(g: T.Group, f: Finish, s: number) {
  const M = (x: number, y: number, z: number) => V(x, y, s * z)
  const shoe = station(
    [
      [-0.97, 0.113, 1.005],
      [-0.652, 0.117, 1.004],
      [0.234, 0.122, 1.003],
      [0.752, 0.117, 1.02],
      [0.946, 0.117, 1.035],
    ],
    s,
  )
  const foot = cut(shoe, -0.97, 0.946)
  loft(g, 'Carbon sill', f.carbon, foot, shift(foot, 0, -0.029, 0), 67)
  loft(g, 'Floor', f.carbon, shift(foot, 0, -0.027, 0), shift(foot, 0, -0.012, -s * 0.419), 61)
  sweep(g, 'Scarlet lip', f.red, 0.0048, (t) => foot(t).add(V(0, -0.01, 0.001 * s)), 84)
  const crease = arc(
    [
      [0, -0.967, 0.21, 0.986],
      [0.13, -0.791, 0.22, 0.954],
      [0.4, -0.28, 0.196, 0.931],
      [0.68, 0.351, 0.208, 0.955],
      [0.73, 0.405, 0.292, 0.976],
      [1, 0.94, 0.26, 1.03],
    ],
    s,
  )
  const edgeA = (u: number) => sill(u, s)
  const top = (u: number) =>
    u < 0.13
      ? crease(u)
      : u < 0.567
        ? edgeA((u - 0.13) / 0.437)
        : u < 0.73
          ? segment(edgeA(1), crease(0.73))((u - 0.567) / 0.163)
          : crease(u)
  loft(g, 'Sill spine', f.carbon, top, crease, 121, 8)
  patch(g, 'Rocker', f.carbon, 126, 16, (u, v) => {
    const p = crease(u),
      q = shoe(p.x)
    return p.lerp(q, v).add(V(0, 0, -0.027 * Math.sin(v * Math.PI) * s))
  })
  facet(g, 'Brake slot', f.seal, s, [
    [0.685, 0.123, 1.02],
    [0.742, 0.204, 1.022],
    [0.769, 0.225, 1.023],
    [0.924, 0.238, 1.033],
    [0.933, 0.124, 1.038],
  ])
  for (let i = 0; i < 6; i++)
    sweep(
      g,
      'Brake channel',
      f.dark,
      0.003,
      (t) => M(0.75 + t * 0.169, 0.137 + i * 0.014, 0.998 + 0.033 * t),
      7,
    )
  const jamb = (t: number) => V(mix(-0.789, 0.403, t), 0.293, s * 0.757)
  loft(g, 'Scissor sill', f.paint, edgeA, jamb)
  loft(g, 'Monocoque', f.dark, jamb, shift(jamb, 0, -0.142, 0))
  loft(
    g,
    'Inner sill',
    f.carbon,
    (t) => doorFront(t, s),
    (t) => doorFront(t, s).setZ(s * 0.729),
  )
  loft(
    g,
    'Door striker',
    f.carbon,
    (t) => rear(t, s),
    (t) => rear(t, s).setZ(s * 0.729),
  )
  bead(g, f, edgeA, s)
  const plate = mat(0xffffff, 0.54, 0.315)
  plate.name = 'Veneno sill plate'
  plate.map = tex(1024, 124, (c) => {
    c.fillStyle = '#181b20'
    c.fillRect(0, 0, 1024, 124)
    c.fillStyle = '#edeef4'
    c.font = 'italic 900 85px Arial'
    c.textAlign = 'center'
    c.fillText('V E N E N O', 512, 92)
  })
  patch(g, 'Scuff', plate, 48, 5, (u, v) => {
    const t = s > 0 ? 0.337 + 0.517 * u : 0.854 - 0.517 * u
    return edgeA(t)
      .lerp(jamb(t), 0.57 + v * 0.341)
      .add(V(0, 0.003, 0))
  })
  oval(g, 'Striker', f.chrome, M(0.267, 0.57, 0.86), 0.014, 0.019, 0.018)
}
export function createBody(body: T.Group, f: Finish) {
  add(body, 'Flat floor', new T.BoxGeometry(3.844, 0.046, 1.333), f.carbon, -0.006, 0.119)
  add(body, 'Cockpit', new T.BoxGeometry(1.613, 0.05, 1.507), f.dark, -0.257, 0.131)
  add(body, 'Bulkhead', new T.BoxGeometry(0.059, 0.664, 1.417), f.dark, 0.525, 0.463)
  add(body, 'Toe board', new T.BoxGeometry(0.088, 0.566, 1.549), f.seal, -0.982, 0.432)
  for (const s of [-1, 1]) {
    duct(body, f, s)
    wheelhouse(body, f, s)
    lower(body, f, s)
  }
}
