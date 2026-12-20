import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, V, PI, tex, trace, patch, type Finish } from './geometry'
import { deck } from './profile'
import type { Style } from './car'

function finishes(f: Finish) {
  const steel = mat(0x9ca8b0, 0.81, 0.267),
    machined = mat(0x596671, 0.745, 0.308)
  const brass = mat(0xd89747, 0.69, 0.325),
    coil = mat(0xff6a00, 0.24, 0.21)
  const braid = mat(0xbac5c8, 0.62, 0.412),
    label = mat(0xf3f5ff, 0.26, 0.33)
  braid.map = tex(256, 32, (ctx) => {
    ctx.fillStyle = '#363a44'
    ctx.fillRect(0, 0, 256, 32)
    for (const s of [-1, 1])
      for (let x = -48; x <= 320; x += 6) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x + s * 32, 32)
        ctx.strokeStyle = s < 0 ? '#adb1af' : '#777b81'
        ctx.lineWidth = 1.7
        ctx.stroke()
      }
  })
  braid.map.wrapS = braid.map.wrapT = T.RepeatWrapping
  braid.map.repeat.set(3, 1)
  label.map = tex(576, 208, (c) => {
    c.fillStyle = '#121a24'
    c.fillRect(0, 0, 576, 208)
    c.fillStyle = '#f5f7fa'
    c.font = 'bold 60px Arial'
    c.textAlign = 'center'
    c.fillText('A L P I N E', 288, 86)
    c.fillStyle = '#eb5a0d'
    c.fillRect(52, 108, 476, 6)
    c.fillStyle = '#ccd7e1'
    c.font = '27px monospace'
    c.fillText('DIEPPE   /   AVGT    2015', 288, 165)
  })
  steel.name = 'Suspension • titanium'
  machined.name = 'Machined pivots'
  coil.name = 'Inboard springs'
  brass.name = 'Compression adjusters'
  braid.name = 'Steel braided hydraulic hose'
  label.name = 'Chassis plaque'
  return { ...f, steel, machined, brass, coil, braid, label }
}
type Parts = ReturnType<typeof finishes>
type Point = T.Vector3

function beam(
  parent: T.Group,
  name: string,
  m: T.Material,
  a: Point,
  b: Point,
  r: number,
  sides = 14,
  r2 = r,
) {
  const delta = b.clone().sub(a)
  const o = add(parent, name, new T.CylinderGeometry(r2, r, delta.length(), sides), m)
  o.position.copy(a).lerp(b, 0.5)
  o.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize())
  return o
}
function box(
  g: T.Group,
  name: string,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.009,
) {
  return add(g, name, new RoundedBoxGeometry(w, h, d, 1, r), m, x, y, z)
}
function head(g: T.Group, p: Parts, a: Point, axis: Point, r: number) {
  const at = (t: number) => a.clone().addScaledVector(axis, r * t)
  beam(g, 'Washer', p.dark, at(-0.13), at(0.13), 1.28 * r)
  beam(g, 'Hex fastener', p.steel, at(0.11), at(0.64), r, 6)
  beam(g, 'Allen recess', p.seal, at(0.64), at(0.665), r * 0.456, 6)
}
function joint(g: T.Group, p: Parts, at: Point, r: number) {
  const axis = V(1, 0, 0),
    q = at.clone().addScaledVector(axis, r)
  beam(g, 'Spherical bearing', p.machined, at.clone().addScaledVector(axis, -r), q, r)
  head(g, p, q, axis, r * 0.586)
  head(g, p, at.clone().addScaledVector(axis, -r), V(-1, 0, 0), r * 0.586)
}
function tie(g: T.Group, p: Parts, a: Point, b: Point, r: number, m: T.Material) {
  const at = (t: number) => a.clone().lerp(b, t)
  beam(g, 'Tie rod', m, a, b, r)
  for (const t of [0, 1]) {
    const d = t ? -1 : 1
    beam(g, 'Rod end', p.steel, at(t), at(t + d * 0.164), r * 1.11, 12)
    beam(g, 'Thread lock', p.brass, at(t + d * 0.105), at(t + d * 0.15), r * 1.35, 6)
  }
}

// The paired pushrod rockers compress the dampers lengthwise under the bonnet.
// A short lead-in and lead-out seat the spring wire against each collar.
function coilover(g: T.Group, p: Parts, s: number) {
  const z = s * 0.235
  const support = (x: number) => deck(x, z) - 0.058
  const start = V(-1.777, support(-1.777), z)
  const end = V(-1.553, support(-1.553), z)
  const a = end.clone().sub(start),
    len = a.length(),
    axis = a.normalize()
  const up = V(-axis.y, axis.x, 0),
    cross = V(0, 0, 1)
  const at = (t: number) => start.clone().lerp(end, t)
  const sleeve = (name: string, m: T.Material, x: number, b: number, r: number, n = 24) =>
    beam(g, name, m, at(x), at(b), r, n)
  sleeve('Remote damper', p.dark, -0.074, 0.625, 0.022)
  sleeve('Nitride piston rod', p.chrome, 0.61, 1.305, 0.0135)
  sleeve('Damper ring', p.brass, 0.54, 0.56, 0.023)
  sleeve('Rod seal', p.steel, 0.614, 0.651, 0.024)
  for (const i of [0, 1]) {
    const d = i ? -1 : 1
    sleeve('Spring seat', p.machined, i - 0.035 * d, i + 0.037 * d, 0.047, 32)
    sleeve('Spring retainer', p.brass, i + 0.009 * d, i + 0.026 * d, 0.0479, 32)
    sleeve('Bump stop', p.seal, i + 0.037 * d, i + 0.085 * d, 0.031)
    for (let k = 0; k < 14; k++) {
      const angle = (k * 2 * PI) / 14
      const o = at(i)
        .addScaledVector(up, 0.047 * Math.cos(angle))
        .addScaledVector(cross, 0.047 * Math.sin(angle))
      beam(g, 'Preload notch', p.dark, o.clone().addScaledVector(axis, -0.005), o, 0.0028, 6)
    }
  }
  const path = Array.from({ length: 225 }, (_, i) => {
    const t = i / 224,
      theta = t * PI * 16 + 0.25
    const axial = (t - 0.053 * Math.sin(2 * PI * t)) * (len - 0.029) + 0.0145
    return start
      .clone()
      .addScaledVector(axis, axial)
      .addScaledVector(up, 0.039 * Math.cos(theta))
      .addScaledVector(cross, 0.039 * Math.sin(theta))
  })
  trace(g, 'Powder-coated helical spring', p.coil, 0.00735, path, 10, false, 224)
  const fixed = at(-0.052)
  box(g, 'Forward pick-up', p.machined, -1.782, fixed.y - 0.059, z, 0.038, 0.134, 0.089, 0.008)
  const v = V(0, 0, s)
  beam(
    g,
    'Damper anchorage',
    p.steel,
    fixed.clone().addScaledVector(v, -0.052),
    fixed.clone().addScaledVector(v, 0.052),
    0.012,
    12,
  )
  head(g, p, fixed.clone().addScaledVector(v, 0.052), v, 0.013)
  const rocker = at(1.302)
  const fulcrum = V(-1.459, 0.546, z)
  const foot = V(-1.401, 0.571, z)
  for (const lateral of [-0.021, 0.021]) {
    const at = (q: Point) => q.clone().addScaledVector(v, lateral)
    const tri = [at(rocker), at(fulcrum), at(foot)]
    for (let i = 0; i < 3; i++)
      beam(g, 'Bellcrank web', p.machined, tri[i], tri[(i + 1) % 3], 0.012, 10)
  }
  for (const q of [fulcrum, foot, rocker]) {
    beam(
      g,
      'Rocker pivot',
      p.steel,
      q.clone().addScaledVector(v, -0.032),
      q.clone().addScaledVector(v, 0.032),
      0.014,
      14,
    )
    head(g, p, q.clone().addScaledVector(v, 0.033), v, 0.0105)
  }
  box(g, 'Carbon pivot tower', p.carbon, fulcrum.x, 0.431, z, 0.074, 0.218, 0.082, 0.01)
  tie(g, p, foot, V(-1.356, 0.211, 0.651 * s), 0.0125, p.steel)
  const feed = V(-1.726, support(-1.726) - 0.062, 0.312 * s)
  const bottle = V(-1.39, 0.496, 0.38 * s)
  const mount = V(-1.308, 0.492, 0.271 * s)
  const stud = V(-1.431, 0.495, 0.389 * s)
  beam(g, 'Compression valve', p.brass, bottle, stud, 0.016, 6)
  beam(g, 'Feed hose port', p.machined, stud, stud.clone().add(V(-0.012, 0, 0)), 0.011)
  box(g, 'Reservoir carrier', p.carbon, -1.331, 0.493, 0.305 * s, 0.145, 0.035, 0.112, 0.011)
  beam(g, 'Reservoir bracket', p.steel, mount, V(-1.268, 0.531, 0.155 * s), 0.011, 10)
  head(g, p, mount.clone().add(V(0, 0.017, 0)), V(0, 1, 0), 0.008)
  const bleed = bottle.clone().add(V(0.061, 0.023, 0))
  beam(g, 'Bleed collar', p.brass, bleed, bleed.clone().add(V(0, 0.016, 0)), 0.013, 6)
  head(g, p, bleed.clone().add(V(0, 0.016, 0)), V(0, 1, 0), 0.008)

  trace(
    g,
    'Rebound hose',
    p.braid,
    0.0063,
    [
      at(0.14),
      feed,
      V(-1.628, 0.532, 0.391 * s),
      V(-1.55, 0.492, 0.435 * s),
      V(-1.489, 0.494, 0.395 * s),
      stud,
    ],
    8,
    false,
    46,
  )
  beam(
    g,
    'Gas reservoir',
    p.dark,
    bottle.clone().add(V(-0.035, 0, 0)),
    bottle.clone().add(V(0.127, 0, 0)),
    0.031,
    22,
  )
  for (const d of [-0.031, 0.004, 0.092, 0.121])
    beam(
      g,
      'Reservoir band',
      Math.abs(d) < 0.094 ? p.steel : p.brass,
      bottle.clone().add(V(d, 0, 0)),
      bottle.clone().add(V(d + 0.01, 0, 0)),
      0.032,
      22,
    )
}
function wishbones(g: T.Group, p: Parts, s: number) {
  const v = (x: number, y: number, z: number) => V(x, y, s * z)
  const toWheel = V(0, 0, s)
  const upper = v(-1.344, 0.436, 0.641),
    lower = v(-1.326, 0.207, 0.658)
  beam(g, 'Upright', p.machined, lower, upper, 0.024, 12, 0.022)
  const hub = v(-1.327, 0.352, 0.627)
  for (const [r, a, b, m] of [
    [0.082, 0, 0.022, p.machined],
    [0.06, 0.022, 0.054, p.dark],
    [0.043, 0.054, 0.086, p.steel],
  ] as const)
    beam(
      g,
      'Stub axle',
      m,
      hub.clone().addScaledVector(toWheel, a),
      hub.clone().addScaledVector(toWheel, b),
      r,
      24,
    )
  for (const [j, outlet] of [lower, upper].entries()) {
    joint(g, p, outlet, 0.023)
    for (const x of [-1.584, -1.263]) {
      const socket = v(x, j ? 0.405 : 0.176, j ? 0.28 : 0.291)
      const to = outlet.clone().sub(socket).normalize()
      const along = V(to.z, 0, -to.x).normalize()
      const vertical = along.clone().cross(to)
      const start = socket.clone().lerp(outlet, 0.045)
      const end = socket.clone().lerp(outlet, 0.934)
      patch(g, 'Carbon wishbone', p.carbon, 8, 16, (u, t) => {
        const theta = 2 * PI * t
        return start
          .clone()
          .lerp(end, u)
          .addScaledVector(along, (0.031 - 0.009 * u) * Math.cos(theta))
          .addScaledVector(vertical, 0.013 * Math.sin(theta))
      })
      beam(g, 'Rod bearing', p.machined, socket, outlet, 0.009, 10)
      joint(g, p, socket, 0.025)
      box(
        g,
        'Inboard clevis',
        p.machined,
        socket.x,
        socket.y,
        socket.z - 0.048 * s,
        0.066,
        0.058,
        0.094,
      )
    }
  }
  const lever = v(-1.423, 0.311, 0.656)
  beam(g, 'Steering arm', p.machined, hub, lever, 0.022)
  tie(g, p, v(-1.526, 0.309, 0.378), lever, 0.011, p.chrome)
  joint(g, p, lever, 0.016)
  for (let k = 0; k < 9; k++) {
    const z = 0.302 + k * 0.011
    beam(
      g,
      'Steering rack gaiter',
      p.seal,
      v(-1.526, 0.309, z),
      v(-1.526, 0.309, z + 0.008),
      0.033 - k * 0.0019,
      12,
    )
  }
  trace(
    g,
    'Front brake line',
    p.braid,
    0.005,
    [
      v(-1.232, 0.376, 0.261),
      v(-1.259, 0.481, 0.362),
      v(-1.236, 0.463, 0.51),
      v(-1.239, 0.414, 0.612),
      v(-1.292, 0.362, 0.661),
    ],
    8,
    false,
    38,
  )
  const bar = v(-1.718, 0.225, 0.36),
    tip = v(-1.533, 0.228, 0.512)
  beam(g, 'Anti-roll crank', p.steel, bar, tip, 0.013)
  box(g, 'Roll bar mount', p.machined, -1.719, 0.207, 0.313 * s, 0.057, 0.11, 0.048, 0.008)
  head(g, p, v(-1.719, 0.262, 0.313), V(0, 1, 0), 0.009)

  tie(g, p, tip, v(-1.444, 0.429, 0.515), 0.008, p.dark)
  joint(g, p, tip, 0.013)
}

export function createSuspension(body: T.Group, f: Finish) {
  const g = new T.Group()
  g.name = 'Front pushrod assembly'
  body.add(g)
  const p = finishes(f)
  box(g, 'Structural tray', p.carbon, -1.516, 0.139, 0, 0.558, 0.036, 1.116)
  box(g, 'Crossmember', p.dark, -1.542, 0.236, 0, 0.499, 0.176, 0.468, 0.032)
  box(g, 'Toe bulkhead', p.carbon, -1.251, 0.385, 0, 0.046, 0.51, 0.571, 0.022)
  box(g, 'Forward crash structure', p.carbon, -1.765, 0.314, 0, 0.07, 0.349, 0.614, 0.014)
  beam(g, 'Rack housing', p.machined, V(-1.526, 0.309, -0.403), V(-1.526, 0.309, 0.403), 0.024)
  beam(g, 'Anti-roll bar', p.dark, V(-1.718, 0.225, -0.373), V(-1.718, 0.225, 0.373), 0.018)
  box(g, 'Nose spine', p.carbon, -1.502, 0.427, 0, 0.495, 0.242, 0.251, 0.03)
  box(g, 'Access cover', p.machined, -1.565, 0.558, 0, 0.299, 0.027, 0.223, 0.012)
  box(g, 'Electronics enclosure', p.carbon, -1.566, 0.574, 0, 0.28, 0.014, 0.198, 0.006)
  patch(g, 'Chassis data plate', p.label, 2, 2, (u, v) =>
    V(-1.65 + 0.064 * v, 0.582, 0.088 * (2 * u - 1)),
  )
  for (let i = 0; i < 6; i++) {
    const x = -1.539 + i * 0.015
    box(g, 'Controller cooling ribs', p.machined, x, 0.582, 0, 0.008, 0.009, 0.158, 0.003)
  }
  for (const s of [-1, 1]) {
    const z = 0.185 * s
    box(g, 'Damper shelf', p.carbon, -1.502, 0.365, z, 0.53, 0.086, 0.178, 0.017)
    beam(g, 'Frame strut', p.carbon, V(-1.722, 0.401, z), V(-1.786, 0.544, 0.235 * s), 0.019)
    beam(
      g,
      'Tower brace',
      p.carbon,
      V(-1.456, 0.512, 0.238 * s),
      V(-1.257, 0.585, 0.172 * s),
      0.018,
    )
    beam(
      g,
      'Bulkhead gusset',
      p.carbon,
      V(-1.256, 0.151, 0.286 * s),
      V(-1.264, 0.539, 0.186 * s),
      0.017,
    )
    for (const x of [-1.7, -1.43]) head(g, p, V(x, 0.572, 0.095 * s), V(0, 1, 0), 0.008)
    coilover(g, p, s)
    wishbones(g, p, s)
  }
  return {
    setStyle(style: Style) {
      const noir = style === 'noir'
      p.coil.color.setHex(noir ? 0xe99e49 : style === 'gulf' ? 0xff5707 : 0xff7207)
      p.coil.emissive.setHex(noir ? 0x402309 : 0x5e2003)
      p.brass.color.setHex(noir ? 0xe6bb74 : style === 'gulf' ? 0x245484 : 0xd99743)
    },
  }
}
