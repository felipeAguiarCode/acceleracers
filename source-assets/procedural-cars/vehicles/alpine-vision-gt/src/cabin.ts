import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  mat,
  mix,
  patch,
  PI,
  spline,
  smooth,
  sweep,
  tex,
  trace,
  type Finish,
  type XYZ,
} from './geometry'
import { aperture, deck } from './profile'
import { logo, wordmark } from './brand'
import { carbonTrim, letteringMap, monitor, quilt, telemetry, webbing } from './display'
import type { Style } from './car'

// Local cabin coordinates put the centre of the driver's body at z=0.
const Z = -0.348
function metal(col: number, name: string, gloss = 0.29) {
  const material = mat(col, 0.72, gloss)
  material.name = name
  return material
}
function cockpitMaterials(f: Finish) {
  const electronic = telemetry()
  const blue = mat(0x1a6cb4, 0.27, 0.37)
  blue.name = 'Yoke stitch'
  const lamp = (c: number, intensity: number) => {
    const led = mat(c, 0.08, 0.22)
    led.name = 'Shift light'
    led.emissive.set(c)
    led.emissiveIntensity = intensity
    return led
  }
  const badge = mat(0xfaffff, 0.43, 0.26)
  badge.alphaTest = 0.4
  badge.name = 'Alpine • steering wheel'
  badge.map = tex(384, 242, (c) => logo(c, 192, 121, 303, '#fafcff'))
  const mark = mat(0xffffff, 0.05, 0.5)
  mark.name = 'Harness embroidery'
  mark.alphaTest = 0.26
  mark.map = tex(512, 176, (c) => wordmark(c, 256, 88, 454, '#ffffff'))
  const suede = mat(0x23252a, 0.07, 0.831)
  suede.name = 'Nubuck'
  const weave = webbing()
  const stitch = quilt()
  const update = (style: Style) => {
    electronic.set(style)
    const dark = style === 'noir',
      endurance = style === 'gulf'
    suede.color.setHex(dark ? 0x352620 : endurance ? 0x152138 : 0x22232a)
    weave.color.setHex(dark ? 0xc48342 : endurance ? 0xff6313 : 0xed4914)
    blue.color.setHex(dark ? 0xc19968 : endurance ? 0x58b7da : 0x427699)
    stitch.color.setHex(dark ? 0x613527 : endurance ? 0x32455c : 0x353943)
    badge.color.setHex(dark ? 0xfbd8a6 : 0xfaffff)
  }
  update('plain')
  return {
    ...f,
    display: electronic.screen,
    aux: monitor(),
    metal: metal(0xadafbc, 'Pedal alloy'),
    smoke: metal(0x525660, 'Gunmetal'),
    cloth: carbonTrim(),
    red: lamp(0xd12514, 0.21),
    led: lamp(0x1395c8, 1),
    suede,
    stitch,
    weave,
    badge,
    blue,
    mark,
    warning: letteringMap('DO NOT WALK', true),
    radio: letteringMap('RADIO'),
    pit: letteringMap('PIT'),
    update,
  }
}
type Trim = ReturnType<typeof cockpitMaterials>

function tools(g: T.Group) {
  function block(m: T.Material, c: XYZ, size: XYZ, r = 0, angle = 0) {
    const geo = r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size)
    const o = add(g, 'Trim', geo, m, ...c)
    o.rotation.z = angle
    return o
  }
  function disk(m: T.Material, c: XYZ, r: number, d: number, n = 22) {
    return add(g, 'Switch', new T.CylinderGeometry(r, r, d, n).rotateX(PI / 2), m, ...c)
  }
  function rim(m: T.Material, c: XYZ, r: number, d: number, n = 28) {
    return add(g, 'Rim', new T.TorusGeometry(r, d, 8, n), m, ...c)
  }
  function facet(
    m: T.Material,
    pts: number[][],
    z: number,
    d: number,
    bevel = 0.002,
    name = 'Yoke',
  ) {
    const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)))
    const geo = new T.ExtrudeGeometry(shape, {
      depth: d,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
    })
    geo.translate(0, 0, z - d * 0.5)
    return add(g, name, geo, m)
  }
  return { block, disk, rim, facet }
}
function local(parent: T.Group, name: string, c: XYZ, angle = 0) {
  const g = new T.Group()
  parent.add(g)
  g.name = name
  g.position.set(...c)
  g.rotation.set(0, PI / 2, angle, 'ZXY')
  return g
}
function yoke(tub: T.Group, f: Trim) {
  const g = local(tub, 'Steering column', [-0.785, 0.561, 0], 0.33)
  const fixed = tools(g)
  fixed.disk(f.dark, [0, 0, -0.117], 0.038, 0.239)
  for (let i = 0; i < 6; i++) fixed.disk(f.smoke, [0, 0, -0.041 - 0.009 * i], 0.041, 0.005)
  fixed.disk(f.metal, [0, 0, -0.028], 0.037, 0.011)
  const w = new T.Group()
  w.name = 'Butterfly steering wheel'
  w.userData.dynamic = true
  g.add(w)
  const { facet, block, rim, disk } = tools(w)
  const profile = [
    [0, 0.086],
    [0.079, 0.083],
    [0.111, 0.078],
    [0.129, 0.068],
    [0.136, 0.049],
    [0.137, 0.006],
    [0.134, -0.036],
    [0.124, -0.065],
    [0.106, -0.074],
    [0.072, -0.08],
    [0.031, -0.057],
    [0.03, -0.038],
    [0.05, -0.016],
  ]
  // The grips are sectioned along one continuous horseshoe spline.
  const rimCurve = new T.CatmullRomCurve3([
    ...profile
      .slice(1)
      .reverse()
      .map(([x, y]) => V(-x, y, 0)),
    ...profile.map(([x, y]) => V(x, y, 0)),
  ])
  const surface = (u: number, v: number, offset = 0) => {
    const p = rimCurve.getPointAt(u)
    const t = rimCurve.getTangentAt(u)
    const side = 1 - smooth(0.023, 0.077, p.y)
    const angle = 2 * PI * v
    const r = 0.0115 + 0.006 * side + offset
    const k = r * Math.cos(angle)
    return V(
      p.x - t.y * k,
      p.y + t.x * k,
      -0.004 + (0.015 + side * 0.006 + offset) * Math.sin(angle),
    )
  }
  patch(w, 'Alcantara grips', f.suede, 144, 18, (u, v) => surface(u, v))
  for (const t of [0.115, 0.384])
    sweep(w, 'Double stitch', f.blue, 0.00059, (u) => surface(u, t, 0.0002), 128)
  for (const s of [-1, 1]) {
    const mirror = (u: number) => (s < 0 ? u : 1 - u)
    let low = 0.18,
      high = 0.37
    for (let i = 0; i < 12; i++) {
      const mid = (low + high) * 0.5
      if (rimCurve.getPointAt(mid).y < 0.019) low = mid
      else high = mid
    }
    patch(w, 'Aluminium grip collar', f.metal, 10, 20, (u, v) =>
      surface(mirror(low + (u - 0.5) * 0.025), v, 0.0012),
    )
    const paddle = [
      [0.074, 0.064],
      [0.098, 0.07],
      [0.113, 0.064],
      [0.106, 0.036],
      [0.103, -0.019],
      [0.095, -0.058],
      [0.079, -0.061],
      [0.067, -0.018],
      [0.071, 0.034],
    ]
    facet(
      f.smoke,
      paddle.map(([x, y]) => [s * x, y]),
      -0.041,
      0.007,
      0.0028,
      'Shift paddle',
    )
    facet(
      f.metal,
      [
        [0.064, -0.012],
        [0.092, -0.028],
        [0.088, -0.059],
        [0.071, -0.063],
      ].map(([x, y]) => [s * x, y]),
      -0.023,
      0.006,
      0.003,
      'Trigger',
    )
    block(f.dark, [s * 0.06, 0.012, -0.009], [0.066, 0.033, 0.018], 0.006)
    block(f.smoke, [s * 0.079, 0.016, 0.003], [0.004, 0.023, 0.006], 0.002)
    const x = s * 0.107
    facet(
      f.cloth,
      [
        [0.084, 0.071],
        [0.13, 0.058],
        [0.128, 0.034],
        [0.102, 0.039],
      ].map(([x, y]) => [s * x, y]),
      0,
      0.011,
    )
    disk(f.dark, [x, 0.051, 0.006], 0.0115, 0.016)
    rim(f.metal, [x, 0.051, 0.014], 0.009, 0.001)
    disk(s > 0 ? f.red : f.orange, [x, 0.051, 0.0165], 0.0077, 0.005)
    add(
      w,
      'Radio and limiter',
      new T.PlaneGeometry(0.013, 0.005),
      s > 0 ? f.radio : f.pit,
      x,
      0.051,
      0.0192,
    )
  }
  const cap = [
    [0, 0.041],
    [0.046, 0.04],
    [0.061, 0.031],
    [0.069, 0.013],
    [0.031, -0.022],
    [0.021, -0.037],
    [-0.021, -0.037],
    [-0.031, -0.022],
    [-0.069, 0.013],
    [-0.061, 0.031],
    [-0.046, 0.04],
  ]
  facet(f.dark, cap, 0, 0.027, 0.0038)
  facet(
    f.smoke,
    cap.map(([x, y]) => [x * 0.914, y * 0.901]),
    0.016,
    0.002,
    0.0015,
  )
  const face = facet(
    f.cloth,
    cap.map(([x, y]) => [x * 0.866, y * 0.845]),
    0.019,
    0.001,
    0.001,
  )
  // Re-centre the factory extrusion UV scale in metres.
  const uv = face.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 8 + 0.5, uv.getY(i) * 8 + 0.5)
  add(w, 'Enameled Alpine A', new T.PlaneGeometry(0.065, 0.041), f.badge, 0, 0.008, 0.0207)
  facet(
    f.metal,
    [
      [-0.064, 0.067],
      [0.064, 0.067],
      [0.057, 0.058],
      [-0.057, 0.058],
    ],
    0,
    0.016,
    0.0018,
  )
  for (let j = -5; j <= 5; j++) {
    disk(f.seal, [0.0105 * j, 0.0625, 0.009], 0.0029, 0.003, 14)
    disk(j < -2 ? f.led : j > 3 ? f.red : f.smoke, [0.0105 * j, 0.0625, 0.011], 0.0022, 0.002, 14)
  }
  return (angle: number) => {
    w.rotation.z = angle * 0.239
  }
}

// Distance along the driver's back, X, elevation, half-width, lateral support.
const SEAT = [
  [0, -0.596, 0.21, 0.118, 0.006],
  [0.045, -0.566, 0.258, 0.14, 0.021],
  [0.099, -0.521, 0.266, 0.158, 0.046],
  [0.196, -0.425, 0.234, 0.166, 0.063],
  [0.34, -0.296, 0.197, 0.173, 0.057],
  [0.451, -0.184, 0.2, 0.186, 0.06],
  [0.498, -0.148, 0.229, 0.188, 0.077],
  [0.55, -0.127, 0.282, 0.188, 0.095],
  [0.69, -0.101, 0.413, 0.19, 0.079],
  [0.783, -0.083, 0.502, 0.204, 0.052],
  [0.861, -0.051, 0.574, 0.205, 0.043],
  [0.903, -0.039, 0.61, 0.195, 0.034],
  [0.955, -0.032, 0.663, 0.165, 0.035],
  [0.995, -0.029, 0.695, 0.118, 0.026],
  [1.014, -0.022, 0.699, 0.094, 0.023],
]
function seat(g: T.Group, f: Trim) {
  const shape = (t: number, k: number, offset = 0) => {
    const x = spline(SEAT, t)
    const y = spline(SEAT, t, 2)
    const a = Math.abs(k)
    const margin = smooth(0.411, 0.565, t)
    const bend = spline(SEAT, t, 4) * (smooth(0.47, 0.894, a) - 0.34 * smooth(0.882, 1, a))
    const bump = bend + offset
    return V(
      x - Math.sin(margin * PI * 0.5) * bump,
      y + Math.cos(margin * PI * 0.5) * bump,
      k * spline(SEAT, t, 3),
    )
  }
  patch(g, 'Bucket quilt', f.stitch, 26, 62, (u, v) => shape(v * 1.014, 1.187 * (u - 0.5)))
  patch(g, 'Seat back', f.carbon, 34, 48, (u, v) => shape(v * 1.014, 2 * u - 1, -0.039))
  for (const s of [1, -1]) {
    patch(g, 'Side bolster', f.suede, 15, 63, (u, v) => shape(v * 1.014, s * mix(0.5935, 1, u)))
    patch(g, 'Shell sides', f.cloth, 9, 63, (u, v) =>
      shape(v * 1.014, s, -0.039 * u).add(V(0, 0, s * 0.007 * Math.sin(PI * u))),
    )
    patch(g, 'Seat crown', f.suede, 24, 5, (u, v) =>
      shape(s < 0 ? 0 : 1.014, 2 * u - 1, -0.039 * v),
    )
    sweep(g, 'Seat piping', f.blue, 0.0014, (t) => shape(t * 1.014, s * 0.583, 0.001), 68)
    sweep(g, 'Seat rim', f.dark, 0.0031, (t) => shape(t * 1.014, s * 0.95, 0.001), 68)
  }
  const { block } = tools(g)
  for (const s of [1, -1]) {
    const pass = local(g, 'Harness pass-through', [-0.058, 0.632, s * 0.079])
    // Orient the pass-through against the seat back.
    pass.rotation.set(0, -PI / 2, -0.128, 'ZXY')
    tools(pass).block(f.dark, [0, 0, 0], [0.086, 0.036, 0.02], 0.009)
    tools(pass).block(f.smoke, [0, 0, 0.011], [0.078, 0.028, 0.005], 0.005)
    tools(pass).block(f.seal, [0, 0, 0.015], [0.071, 0.018, 0.006], 0.003)
    const tapeCurve = [
      [0, -0.298, 0.26, 0.021],
      [0.115, -0.215, 0.27, 0.049],
      [0.255, -0.166, 0.298, 0.059],
      [0.454, -0.141, 0.386, 0.068],
      [0.68, -0.113, 0.481, 0.081],
      [0.852, -0.102, 0.568, 0.084],
      [0.975, -0.088, 0.62, 0.078],
      [1, -0.065, 0.632, 0.078],
    ]
    const tape = (u: number, v: number, d = 0) => {
      const width = mix(0.031, 0.047, smooth(0, 0.18, v))
      const offset = 0.005 * Math.sin(PI * u) + d
      return V(
        spline(tapeCurve, v) - offset,
        spline(tapeCurve, v, 2) + offset * 0.56,
        s * spline(tapeCurve, v, 3) + width * (u - 0.5),
      )
    }
    patch(g, 'Webbing', f.weave, 10, 55, tape)
    for (const i of [0, 1]) sweep(g, 'Rolled edge', f.weave, 0.0012, (t) => tape(i, t), 34)
    patch(g, 'Harness badge', f.mark, 14, 6, (u, v) =>
      tape(0.784 - 0.568 * v, 0.512 + 0.293 * u, 0.0016),
    )
    const latch = local(g, 'Harness adjuster', [-0.158, 0.338, s * 0.066])
    latch.rotation.set(0, -PI / 2, -0.224, 'ZXY')
    const hardware = tools(latch)
    for (const side of [-1, 1]) {
      hardware.block(f.smoke, [side * 0.025, 0, 0], [0.005, 0.029, 0.009], 0.002)
      hardware.block(f.metal, [0, side * 0.013, 0.004], [0.055, 0.004, 0.005], 0.001)
    }
    for (const shoulder of [false, true]) {
      const a = V(-0.309, 0.254, s * 0.024)
      const b = shoulder ? V(-0.305, 0.294, s * 0.205) : V(-0.449, 0.199, s * 0.059)
      patch(g, 'Lap webbing', f.weave, 8, 18, (u, v) => {
        const q = a.clone().lerp(b, v)
        q[shoulder ? 'x' : 'z'] += (u - 0.5) * 0.041
        q.y += 0.025 * Math.sin(PI * v) + 0.002 * Math.sin(PI * u)
        if (shoulder) q.y -= 0.113 * smooth(0.69, 1, v)
        return q
      })
    }
    block(f.dark, [-0.414, 0.24, 0.049 * s], [0.029, 0.015, 0.064], 0.004, -0.253)
    block(f.smoke, [-0.41, 0.248, 0.049 * s], [0.007, 0.008, 0.058], 0.003, -0.253)
    block(f.seal, [-0.411, 0.25, 0.049 * s], [0.011, 0.005, 0.047], 0.001, -0.253)
    block(f.dark, [-0.312, 0.178, 0.182 * s], [0.063, 0.061, 0.045], 0.012)
    block(f.smoke, [-0.309, 0.203, 0.186 * s], [0.057, 0.018, 0.028], 0.005)
    block(f.metal, [-0.3, 0.26, 0.032 * s], [0.025, 0.007, 0.034], 0.002)
  }
  block(f.suede, [-0.392, 0.184, 0], [0.387, 0.058, 0.303], 0.023)
  const buckle = local(g, 'Quick release cam', [-0.307, 0.267, 0])
  buckle.rotation.set(-PI * 0.5, 0, 0)
  const cam = tools(buckle)
  cam.disk(f.dark, [0, 0, 0], 0.041, 0.018, 10)
  cam.rim(f.smoke, [0, 0, 0.009], 0.032, 0.004)
  cam.disk(f.metal, [0, 0, 0.012], 0.025, 0.009)
  cam.disk(f.dark, [0, 0, 0.016], 0.022, 0.006)
  cam.block(f.red, [0, 0, 0.022], [0.051, 0.014, 0.01], 0.003, 0.36)
}
function instruments(g: T.Group, f: Trim) {
  const d = local(g, 'Instrument binnacle', [-1.012, 0.676, 0], 0.362)
  const at = tools(d)
  at.block(f.cloth, [0, -0.018, -0.04], [0.259, 0.144, 0.115], 0.022)
  at.block(f.smoke, [0, 0, 0.019], [0.235, 0.085, 0.009], 0.004)
  at.block(f.seal, [0, 0, 0.023], [0.228, 0.078, 0.004], 0.003)
  add(d, 'Gear and telemetry', new T.PlaneGeometry(0.219, 0.075), f.display, 0, 0, 0.026)
  for (const s of [-1, 1]) at.disk(f.metal, [s * 0.118, -0.056, 0.017], 0.003, 0.005, 8)
  const panel = new T.Group()
  panel.name = 'Diagnostic display'
  panel.position.set(-0.762, 0.554, 0.217)
  panel.rotation.set(0, PI - 0.27, 0)
  g.add(panel)
  tools(g).block(f.dark, [-0.756, 0.554, 0.237], [0.145, 0.078, 0.032], 0.006)
  const side = tools(panel)
  side.block(f.dark, [0, 0, 0], [0.146, 0.085, 0.014], 0.006)
  side.block(f.smoke, [0, 0, 0.009], [0.139, 0.075, 0.006], 0.004)
  add(panel, 'Tyre pressure monitor', new T.PlaneGeometry(0.132, 0.066), f.aux, 0, 0, 0.013)
  const aux = new T.Group()
  aux.position.set(-0.681, 0.529, -0.219)
  aux.rotation.set(0, 0.161, 0)
  g.add(aux)
  tools(g).block(f.seal, [-0.681, 0.529, -0.231], [0.056, 0.11, 0.026], 0.004)
  const { disk, block, rim } = tools(aux)
  block(f.smoke, [0, 0, 0], [0.053, 0.114, 0.009], 0.006, -0.061)
  for (let i = 0; i < 3; i++) {
    const y = 0.031 * (1 - i)
    disk(f.seal, [0, y, 0.006], 0.011, 0.008, 6)
    disk(f.metal, [0, y, 0.012], 0.009, 0.006, 12)
    disk(f.dark, [0, y, 0.014], 0.005, 0.004)
    if (i < 2) {
      const pos = V(0, y, 0.015)
      trace(
        aux,
        'Toggle',
        f.metal,
        0.0033,
        [pos, V(0, y + 0.013 * (1 - 2 * i), 0.029)],
        12,
        false,
        1,
      )
    } else disk(f.red, [0, y, 0.018], 0.006, 0.006)
    rim(f.metal, [0, y, 0.014], 0.006, 0.0012, 14)
  }
  for (const x of [-0.018, 0.018])
    for (const y of [-0.048, 0.048]) disk(f.metal, [x, y, 0.005], 0.0024, 0.004, 8)
  const pedal = local(g, 'Adjustable pedals', [-1.09, 0.264, 0], 0.23)
  const base = tools(pedal)
  for (const s of [-1, 1]) {
    const x = s * 0.064
    base.block(f.dark, [x, -0.06, -0.036], [0.023, 0.151, 0.041], 0.005)
    const w = s > 0 ? 0.058 : 0.091,
      h = s > 0 ? 0.137 : 0.091
    base.block(f.smoke, [x, 0, 0], [w, h, 0.031], 0.006)
    base.block(f.metal, [x, 0, 0.017], [w - 0.009, h - 0.007, 0.005], 0.002)
    const nx = s > 0 ? 3 : 5,
      ny = s > 0 ? 8 : 5
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        base.disk(
          f.seal,
          [x + (i - (nx - 1) * 0.5) * 0.015, (j - (ny - 1) * 0.5) * 0.015, 0.02],
          0.0038,
          0.0018,
          10,
        )
  }
}

function monocoque(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.seal, [-0.575, 0.146, 0], [1.428, 0.035, 0.498], 0.012)
  block(f.carbon, [-0.832, 0.164, 0], [0.543, 0.013, 0.28], 0.005)
  block(f.dark, [-0.907, 0.172, 0], [0.235, 0.014, 0.238], 0.006)
  for (let i = 0; i < 8; i++) {
    block(f.suede, [-1.013 + i * 0.03, 0.181, 0], [0.019, 0.009, 0.216], 0.003)
  }
  for (const s of [-1, 1]) {
    block(f.smoke, [-0.879, 0.171, 0.13 * s], [0.389, 0.018, 0.01], 0.003)
    block(f.dark, [-1.107, 0.166, 0.061 * s], [0.133, 0.047, 0.029], 0.005)
    for (const x of [-1.037, -0.764])
      add(
        g,
        'Heel plate fastener',
        new T.CylinderGeometry(0.004, 0.004, 0.004, 6),
        f.metal,
        x,
        0.181,
        0.13 * s,
      )
    block(f.carbon, [-0.665, 0.17, 0.167 * s], [0.371, 0.024, 0.039], 0.008)
  }
  block(f.dark, [0.081, 0.435, 0], [0.064, 0.54, 0.463], 0.019)
  block(f.dark, [-1.21, 0.424, 0], [0.061, 0.528, 0.493], 0.021)
  const sides = [
    [-1.225, 0.012],
    [-1.125, 0.158],
    [-1.02, 0.214],
    [-0.767, 0.247],
    [-0.647, 0.245],
    [-0.43, 0.245],
    [-0.134, 0.232],
    [0.013, 0.214],
  ]
  // The upper return follows the opening, while the lower tub remains wide at the seat rails.
  const wall = (x: number, t: number, s: number) => {
    const z = s * aperture(x)
    const width = spline(sides, x)
    const inset = 0.024 * smooth(0.3, 0.387, t) * smooth(0.55, 0.455, t)
    const side = s * mix(width, Math.abs(z), smooth(0.807 + 0.081 * smooth(-0.35, -0.052, x), 1, t))
    return V(x, mix(0.144, deck(x, Z + z) - 0.003, t), side - s * inset)
  }
  for (const s of [-1, 1]) {
    const panel = patch(
      g,
      'Carbon tub',
      f.cloth,
      99,
      38,
      (u, t) => wall(mix(-1.225, 0.013, u), t, s),
      s > 0,
    )
    const uv = panel.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 11, uv.getY(i) * 5.4)
    sweep(g, 'Reinforced lip', f.dark, 0.0075, (t) => wall(mix(-1.225, 0.013, t), 0.986, s), 94)
    sweep(g, 'Sill seam', f.seal, 0.003, (t) => wall(mix(-1.138, -0.082, t), 0.446, s), 55)
    patch(g, 'Sill label', f.warning, 38, 7, (u, v) => {
      const p = wall(-0.658 - 0.236 * s * (u - 0.5), 0.457 + 0.034 * v, s)
      p.z -= s * 0.0026
      return p
    })
    // End closures between the side return and the fore and aft bulkheads.
    for (const x of [-1.225, 0.013]) {
      patch(g, 'Bulkhead lining', f.dark, 6, 22, (u, t) => {
        const p = wall(x, t, s)
        p.z *= u
        return p
      })
    }
  }
}
export function createCabin(body: T.Group, f: Finish) {
  const materials = cockpitMaterials(f)
  const cabin = new T.Group()
  cabin.name = 'Right-hand monoposto'
  cabin.position.z = Z
  body.add(cabin)
  monocoque(cabin, materials)
  seat(cabin, materials)
  instruments(cabin, materials)
  const steer = yoke(cabin, materials)
  return { steer, setStyle: materials.update }
}
