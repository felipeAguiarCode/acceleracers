import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, mat, patch, sweep, trace, mix, PI, type Finish } from './geometry'
import { screenBase, WALL, BREAK, HALF } from './shape'
import { arc, segment, loft, bead, shift } from './surfaces'
import { edge, spandrel } from './body'
import { sash, pane, createDoors } from './doors'
import { bonnet } from './hood'

const windshield = (u: number, t: number) => {
  const a = screenBase(u)
  const b = V(-0.405 + 0.168 * u * u, 1.084 - 0.043 * u * u, 0.568 * u)
  return a
    .lerp(b, t)
    .add(
      V(
        -0.043 * Math.sin(PI * t),
        (0.045 - 0.019 * u * u) * Math.sin(PI * t),
        0.022 * u * Math.sin(PI * t),
      ),
    )
}
const roof = (u: number, t: number) => {
  const start = windshield(u, 1),
    end = bonnet(WALL, u)
  return start.lerp(end, t).add(V(0, 0.043 * Math.sin(PI * t), -0.019 * u * Math.sin(PI * t)))
}
function front(g: T.Group, f: Finish) {
  const gl = f.glass.clone()
  gl.name = 'Windscreen'
  gl.opacity = 0.569
  patch(g, 'Windscreen', gl, 90, 48, (u, v) => windshield(2 * u - 1, v)).renderOrder = 3
  patch(g, 'Roof', f.paint, 64, 40, (u, v) => roof(2 * u - 1, v))
  patch(g, 'Headliner', f.dark, 44, 24, (u, v) => roof(2 * u - 1, v).add(V(0, -0.023, 0)), true)
  for (const i of [0, 1]) {
    sweep(g, 'Glass seal', f.seal, 0.007, (u) => windshield(u * 2 - 1, i), 88)
    patch(g, 'Screen border', f.seal, 78, 6, (u, v) =>
      windshield(2 * u - 1, i === 0 ? v * 0.042 : 1 - v * 0.023).add(V(0, -0.001, 0)),
    )
  }
  const blade = (t: number) => windshield(mix(-0.68, 0.54, t), 0.035 + 0.05 * t).add(V(0, 0.011, 0))
  trace(g, 'Pantograph', f.dark, 0.008, [
    windshield(0.14, 0.015),
    blade(0.515).add(V(0, 0.016, 0)),
    blade(0.443),
  ])
  sweep(g, 'Single wiper', f.seal, 0.0056, blade)
  loft(
    g,
    'Scuttle',
    f.seal,
    (t) => screenBase(2 * t - 1),
    (t) => V(-0.935, 0.749, (2 * t - 1) * 0.758),
    60,
  )
  loft(
    g,
    'Toe board',
    f.dark,
    (t) => V(-0.94, 0.748, (2 * t - 1) * 0.742),
    (t) => V(-0.924, 0.201, (2 * t - 1) * 0.742),
  )
  const shell = add(
    g,
    'Mirror shell',
    new RoundedBoxGeometry(0.037, 0.071, 0.212, 4, 0.017),
    f.dark,
    -0.505,
    1.007,
    0,
  )
  shell.rotation.y = 0.164
  const chrome = mat(0x8899a8, 0.99, 0.074)
  chrome.name = 'Mirror surface'
  const mirror = add(
    g,
    'Interior mirror',
    new RoundedBoxGeometry(0.004, 0.056, 0.196, 2, 0.002),
    chrome,
    -0.486,
    1.007,
    -0.002,
  )
  mirror.rotation.y = 0.164
  trace(g, 'Rear view stem', f.dark, 0.009, [
    windshield(0, 0.793).add(V(0.009, -0.004, 0)),
    V(-0.567, 1.011, 0),
    V(-0.513, 1.007, 0),
  ])
  const back = f.glass.clone()
  back.name = 'Rear cabin glass'
  back.side = T.DoubleSide
  patch(g, 'Rear glass', back, 20, 10, (u, v) => V(0.551, 0.762 + 0.294 * v, (u - 0.5) * 1.28))
  for (const y of [0.782, 1.051])
    sweep(g, 'Rear window seal', f.dark, 0.017, (u) => V(0.549, y, (u - 0.5) * 1.295))
}
function pillars(g: T.Group, f: Finish, s: number) {
  const corner = 0.622
  const frame = (u: number) => sash(u, s)
  const strip = (u: number, v: number) => {
    const p = frame(u * corner).lerp(windshield(s, u), v)
    p.y += 0.006 * Math.sin(PI * v) * u
    return p
  }
  patch(g, 'A pillar', f.paint, 67, 12, strip, s < 0)
  sweep(g, 'A pillar inner', f.dark, 0.021, (t) => strip(t, 0.62).add(V(0, -0.022, -s * 0.002)), 64)
  sweep(g, 'Roof gasket', f.seal, 0.009, frame, 80)
  sweep(g, 'A pillar seal', f.dark, 0.007, (t) => windshield(s, t))
  const start = (u: number) => sash(mix(corner, 1, u), s)
  const header = (u: number) => roof(s, u)
  loft(g, 'Top rail', f.paint, start, header, 64, 12, s < 0)
  sweep(g, 'Roof return', f.dark, 0.019, (u) => start(u).add(V(0.008, 0.003, -s * 0.014)))
  // Triangular side intake folded between the glass and the flying buttress.
  const rim = spandrel(s),
    blade = edge(s)
  const upper = (u: number) => bonnet(mix(WALL, BREAK, u), s)
  const outer = (u: number) => rim(mix(0.256, BREAK, u))
  const rail = (u: number) =>
    u < 0.18
      ? pane(1, u / 0.18, s)
      : u < 0.282
        ? start(1).lerp(header(1), (u - 0.18) / 0.102)
        : upper((u - 0.282) / 0.718)
  const tip = V(0.771, 0.98, 0.724 * s)
  const lower = outer(0.273)
  const leading = (t: number) => pane(1, t, s)
  const trailing = (u: number) => lower.clone().lerp(tip, u)
  const ceiling = (u: number) =>
    u < 0.48 ? start(1).lerp(header(1), u / 0.48) : header(1).lerp(tip, (u - 0.48) / 0.52)
  const wall = (t: number, v: number) => {
    const p = leading(t).lerp(trailing(t), v)
    const bottom = outer(0.273 * v),
      top = ceiling(v)
    const a = leading(0).lerp(trailing(0), v)
    const b = leading(1).lerp(trailing(1), v)
    p.addScaledVector(bottom.sub(a), 1 - t).addScaledVector(top.sub(b), t)
    p.z -= s * 0.039 * t * v * (1 - v) * 3
    return p
  }
  patch(g, 'Sail', f.paint, 23, 35, wall)
  patch(g, 'Cooling gill', f.seal, 17, 9, (u, v) =>
    wall(0.117 + v * 0.85, 0.718 + 0.284 * u).add(V(0, 0, s * 0.0015)),
  )
  sweep(g, 'Pillar gasket', f.dark, 0.012, leading)
  const high = (u: number) =>
    u < 0.235 ? segment(header(1), tip)(u / 0.235) : tip.clone().lerp(upper(1), (u - 0.235) / 0.765)
  loft(g, 'Sail upper', f.paint, high, upper, 79, 8)
  loft(
    g,
    'Buttress',
    f.paint,
    (u) => outer(0.273 + 0.727 * u),
    (u) => high(0.235 + 0.765 * u),
    68,
    17,
  )
  const leadingBlade = (t: number) => blade(mix(0.353, BREAK, t))
  const pressed = (u: number, v: number) => {
    const p = leadingBlade(u).lerp(outer(u), v)
    p.addScaledVector(
      arc(
        [
          [0, 0.353, 0.787, s * 0.944],
          [0.611, 0.293, 0.849, s * 0.82],
          [1, 0.256, 0.86, s * 0.777],
        ],
        1,
      )(v).sub(leadingBlade(0).lerp(outer(0), v)),
      (1 - u) ** 6,
    )
    return p
  }
  patch(g, 'Quarter shoulder', f.paint, 85, 12, pressed, s < 0)
  bead(g, f, (t) => pressed(0, t), s)
  const end = upper(1)
  loft(
    g,
    'Rear channel',
    f.carbon,
    (t) => segment(end, outer(1))(t),
    (u) => segment(end, outer(1))(u).add(V(0, -0.038, 0)),
  )
  loft(g, 'Strake underside', f.seal, outer, shift(outer, 0, -0.063, 0))
  loft(g, 'Rear quarter inner', f.seal, upper, shift(upper, 0, -0.252, 0))
  loft(
    g,
    'Coaxial vent',
    f.dark,
    (t) => rail(0.209 + 0.073 * t),
    (t) => rail(0.209 + 0.073 * t).add(V(-0.044, -0.197, 0)),
  )
  // A strip of carbon and enamel on top of the intake follows the side graphics.
  sweep(g, 'Blade edge', f.carbon, 0.004, leadingBlade, 94)
  const post = V(0.53, 0.776, s * HALF)
  loft(g, 'B pillar', f.dark, leading, (t) => post.clone().add(V(0, 0.246 * t, 0)))
}
function scoop(g: T.Group, f: Finish) {
  const edge = (t: number, q: number) => {
    const p = roof(q * (0.159 + 0.091 * t), 0.481 + t * 0.519)
    p.y += 0.052 * (1 - 0.74 * Math.pow(Math.abs(q), 2.6)) + 0.008 * t
    return p
  }
  patch(g, 'Ram intake', f.paint, 50, 26, (u, v) => edge(v, 2 * u - 1))
  for (const s of [-1, 1])
    loft(
      g,
      'Scoop edge',
      f.paint,
      (t) => edge(t, s),
      (t) => roof(s * (0.159 + 0.091 * t), 0.481 + t * 0.519),
    )
  loft(
    g,
    'Air scoop opening',
    f.seal,
    (u) => edge(0, 2 * u - 1),
    (u) => roof((2 * u - 1) * 0.159, 0.481),
  )
  sweep(g, 'Scoop edge', f.carbon, 0.003, (u) => edge(0, 2 * u - 1))
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  front(body, f)
  for (const s of [-1, 1]) pillars(body, f, s)
  scoop(body, f)
  return createDoors(body, car, f, merge)
}
