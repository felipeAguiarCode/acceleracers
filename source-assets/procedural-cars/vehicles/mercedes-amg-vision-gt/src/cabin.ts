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
  type Finish,
  type XYZ,
} from './geometry'

import { lettering, carbonTrim, quilt, telemetry } from './display'
import type { Style } from './car'

const Z = 0.37

function panelTrim(f: Finish) {
  const display = telemetry()
  const bed = quilt()
  const cloth = mat(0x9d1019, 0.08, 0.521)
  cloth.name = 'Nappa • bolster'
  const eye = mat(0x434755, 0.779, 0.29)
  eye.name = 'Brushed steel'
  const alloy = mat(0xc7c8ce, 0.878, 0.302)
  alloy.name = 'AMG • bright satin'
  const vinyl = mat(0x242429, 0.075, 0.794)
  vinyl.name = 'Alcantara'
  const led = mat(0xff6012, 0.34, 0.245)
  led.name = 'AMG • ambient light'
  led.emissiveIntensity = 0.885
  const leather = mat(0x191a1e, 0.138, 0.582)
  leather.name = 'Anthracite leather'
  const belt = mat(0x262932, 0.01, 0.742)
  belt.name = 'AMG • webbing'
  const red = mat(0xd71c19, 0.129, 0.4)
  red.name = 'AMG • stitching'
  const label = lettering('AMG')
  const marking = lettering('AMG')
  marking.name = 'AMG • harness label'
  const setStyle = (style: Style) => {
    const track = style === 'petrol',
      saddle = style === 'red'
    bed.color.setHex(track ? 0x30333b : saddle ? 0xeacc9d : 0xd82323)
    cloth.color.setHex(track ? 0x181b1e : saddle ? 0xc7a076 : 0xb01119)
    led.color.setHex(track ? 0x18faee : saddle ? 0xf1bf62 : 0xfd7319)
    led.emissive.copy(led.color)
    red.color.setHex(track ? 0x0bccc9 : saddle ? 0x643721 : 0xe45132)
    label.color.setHex(saddle ? 0x511413 : 0xeeeeee)
    belt.color.setHex(track ? 0x00978f : saddle ? 0x563430 : 0x222427)
    display.set(style)
  }
  setStyle('plain')
  return {
    ...f,
    bed,
    cloth,
    eye,
    alloy,
    vinyl,
    led,
    leather,
    belt,
    red,
    label,
    marking,
    setStyle,
    screen: display.screen,
    suede: carbonTrim(),
  }
}
type Trim = ReturnType<typeof panelTrim>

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
const SEAT = [
  [0, -0.044, 0.268, 0.183, 0],
  [0.058, -0.076, 0.318, 0.216, 0.004],
  [0.103, -0.047, 0.357, 0.226, 0.014],
  [0.217, 0.068, 0.356, 0.23, 0.047],
  [0.318, 0.166, 0.33, 0.23, 0.077],
  [0.427, 0.273, 0.308, 0.229, 0.074],
  [0.486, 0.332, 0.316, 0.225, 0.069],
  [0.543, 0.369, 0.363, 0.221, 0.086],
  [0.692, 0.383, 0.511, 0.222, 0.111],
  [0.827, 0.41, 0.638, 0.214, 0.097],
  [0.92, 0.436, 0.731, 0.216, 0.079],
  [1, 0.45, 0.809, 0.238, 0.05],
  [1.055, 0.461, 0.862, 0.24, 0.029],
  [1.118, 0.471, 0.923, 0.207, 0.022],
  [1.16, 0.477, 0.964, 0.154, 0.012],
  [1.22, 0.486, 1.023, 0.12, 0.003],
  [1.324, 0.504, 1.125, 0.109, 0],
  [1.356, 0.516, 1.155, 0.071, 0],
  [1.369, 0.53, 1.16, 0.043, 0],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { cloth, suede, red, seal, vinyl, dark } = f
  const { block, disk, rim: ring } = tools(g)
  const end = 1.369
  const face = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      y = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3)
    const dx = spline(SEAT, t + 0.003) - spline(SEAT, t - 0.003)
    const dy = spline(SEAT, t + 0.003, 2) - spline(SEAT, t - 0.003, 2)
    const d = Math.hypot(dx, dy)
    const a = Math.abs(k)
    const roll = spline(SEAT, t, 4) * (smooth(0.537, 0.858, a) - 0.411 * smooth(0.865, 1, a))
    const cross =
      (1 - smooth(0.521, 0.605, a)) * smooth(0.254, 0.282, t) * (1 - smooth(0.922, 0.95, t))
    const ribs = cross * (0.009 - 0.002 * Math.cos(((t - 0.503) * PI) / 0.091) ** 8)
    const depth = back ? -0.062 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(0.905, 1.04, t), 1 - smooth(0.05, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  patch(g, 'Headrest embroidery', f.label, 18, 10, (u, v) =>
    face(1.232 + 0.05 * v, (u - 0.5) * 1.28).add(V(-0.0008, 0, 0)),
  )
  const start = 0.958,
    finish = 1.152
  const band = 0.53
  for (const s of [-1, 1]) {
    patch(g, 'Bolster', cloth, 8, 73, (u, v) => face(start * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Insert welt', red, 0.0011, (t) => face(mix(0.25, start, t), band * s), 70)
    sweep(g, 'Seam thread', red, 0.002, (t) => face(mix(0.108, 0.952, t), 0.949 * s), 84)
    const cap = s < 0 ? 0 : end
    patch(g, 'Upholstery edge', suede, 4, 81, (u, v) =>
      face(end * v, s)
        .lerp(face(end * v, s, true), u)
        .add(V(0, 0, 0.009 * s * Math.sin(PI * u))),
    )
    patch(g, 'Seat cap', suede, 20, 3, (u, v) =>
      face(cap, 2 * u - 1).lerp(face(cap, 2 * u - 1, true), v),
    )
    // One central harness pass-through is cut into the integral headrest.
    if (s > 0) {
      const slot = (u: number, v: number, back = false) => {
        const a = 2 * PI * u,
          dx = Math.cos(a),
          dy = Math.sin(a)
        const q = Math.max(Math.abs(dx), Math.abs(dy))
        const round = (n: number) => Math.sign(n) * Math.abs(n) ** 0.46
        const k = 0.373 * round(dx)
        const t = 1.056 + 0.034 * round(dy) - 0.006 * Math.abs(dx)
        const p = face(mix(t, mix(start, finish, 0.5 + (0.5 * dy) / q), v), mix(k, dx / q, v), back)
        return p
      }
      for (const back of [false, true]) {
        patch(g, 'Shoulder', back ? suede : cloth, 48, 7, (u, v) => slot(u, v, back))
        sweep(g, 'Slot trim', back ? dark : f.eye, 0.0068, (u) => slot(u, 0, back), 56)
      }
      patch(g, 'Belt eye', f.eye, 64, 3, (u, v) => slot(u, 0).lerp(slot(u, 0, true), v))
    }
    block(dark, [0.157, 0.239, z + s * 0.156], [0.469, 0.047, 0.036], 0.005)
    block(dark, [0.295, 0.315, z + s * 0.219], [0.175, 0.075, 0.028], 0.013)
    disk(vinyl, [0.234, 0.303, z + s * 0.239], 0.037, 0.023)
    ring(dark, [0.234, 0.303, z + s * 0.251], 0.025, 0.003, 24)
    disk(dark, [0.361, 0.345, z + s * 0.221], 0.057, 0.019)
    block(vinyl, [0.371, 0.369, z + s * 0.233], [0.069, 0.018, 0.011], 0.006, 0.621)
  }
  patch(g, 'Seat cushion', cloth, 18, 26, (u, v) => face(0.25 * v, band * (2 * u - 1)))
  patch(g, 'Quilted insert', f.bed, 14, 66, (u, v) =>
    face(0.25 + (start - 0.25) * v, band * (2 * u - 1)),
  )
  for (const t of [0.25, 0.503, 0.685, 0.867, 0.958])
    sweep(g, 'Rib stitching', vinyl, 0.00145, (u) => face(t, (u * 2 - 1) * band), 16)
  patch(g, 'Seat shell', suede, 8, 53, (u, v) => face(start * v, 2 * u - 1, true), true)
  for (const back of [false, true])
    patch(
      g,
      'Headrest',
      back ? suede : cloth,
      16,
      28,
      (u, v) => face(mix(finish, end, v), 2 * u - 1, back),
      back,
    )
  block(seal, [0.149, 0.218, z], [0.431, 0.144, 0.39], 0.024)
  const beltCurve = [
    [0, 0.226, 0.404, 0.035],
    [0.15, 0.29, 0.413, 0.061],
    [0.34, 0.327, 0.52, 0.074],
    [0.75, 0.377, 0.766, 0.081],
    [0.935, 0.391, 0.843, 0.056],
    [1, 0.483, 0.857, 0.047],
  ]
  for (const s of [-1, 1]) {
    const web = (u: number, v: number, d = 0) =>
      V(
        spline(beltCurve, v) - 0.004 * Math.sin(PI * u) - d,
        spline(beltCurve, v, 2),
        s * spline(beltCurve, v, 3) + 0.057 * (u - 0.5),
      )
    patch(g, 'Seat belt', f.belt, 4, 32, web)
    for (const e of [0, 1]) sweep(g, 'Rolled selvage', f.vinyl, 0.0014, (t) => web(e, t), 24)
    const buckle = local(g, 'Harness adjuster', [0.312, 0.504, 0.072 * s])
    buckle.rotation.set(0, -PI / 2, -0.26, 'ZXY')
    tools(buckle).block(f.eye, [0, 0, 0], [0.07, 0.046, 0.006], 0.003)
    tools(buckle).block(f.belt, [0, 0, 0.003], [0.057, 0.022, 0.005], 0.002)
    patch(g, 'Harness marking', f.marking, 12, 3, (u, v) =>
      web(0.869 - v * 0.738, 0.483 + u * 0.232, 0.0019),
    )
    const lap = (u: number, v: number) =>
      V(
        mix(0.226, 0.243, v) + 0.047 * (u - 0.5),
        0.4 + 0.045 * Math.sin(PI * v) - 0.064 * smooth(0.6, 1, v),
        s * mix(0.035, 0.237, v),
      )
    patch(g, 'Lap belt', f.belt, 4, 17, lap)
  }
  const latch = local(g, 'Belt lock', [0.22, 0.406, 0])
  latch.rotation.set(-PI / 2, 0, 0)
  const t = tools(latch)
  t.disk(f.dark, [0, 0, 0], 0.052, 0.023)
  t.disk(f.eye, [0, 0, 0.014], 0.041, 0.011)
  t.disk(f.seal, [0, 0, 0.022], 0.031, 0.009)
  t.block(f.red, [0, 0, 0.03], [0.065, 0.017, 0.012], 0.005, 0.35)
}

function seats(g: T.Group, f: Trim) {
  for (const sign of [1, -1]) {
    const frame = new T.Group()
    frame.name = sign > 0 ? 'Driver bucket' : 'Passenger bucket'
    frame.position.set(0.322, 0.026, Z * sign)
    frame.scale.set(0.861, 0.813, 0.955)
    g.add(frame)
    bucket(frame, f, 0)
  }
}
function star(parent: T.Group, f: Trim) {
  const { disk, rim } = tools(parent)
  disk(f.seal, [0, 0, 0.022], 0.033, 0.004, 48)
  rim(f.alloy, [0, 0, 0.025], 0.032, 0.0016, 52)
  for (let j = 0; j < 3; j++) {
    const a = (2 * PI * j) / 3,
      tip = V(Math.sin(a) * 0.032, Math.cos(a) * 0.032, 0.0254)
    const root = V(0, 0, 0.0296)
    for (const s of [1, -1]) {
      const p = V(Math.sin(a + (PI * s) / 3) * 0.0066, Math.cos(a + (PI * s) / 3) * 0.0066, 0.025)
      patch(
        parent,
        'Steering hub • star',
        s > 0 ? f.chrome : f.alloy,
        2,
        2,
        (u, v) => root.clone().lerp(p, u).lerp(tip, v),
        s > 0,
      )
    }
  }
}

function steering(parent: T.Group, f: Trim) {
  const column = local(parent, 'AMG • column', [0.146, 0.566, Z], 0.314)
  const base = tools(column)
  base.disk(f.seal, [0, 0, -0.141], 0.052, 0.243, 36)
  for (let i = 0; i < 5; i++) base.disk(f.eye, [0, 0, -0.061 - 0.009 * i], 0.054, 0.005, 36)
  base.disk(f.alloy, [0, 0, -0.05], 0.052, 0.01, 32)
  const w = new T.Group()
  w.name = 'AMG • control yoke'
  w.userData.dynamic = true
  column.add(w)
  const { disk, rim, facet } = tools(w)
  disk(f.suede, [0, 0, -0.022], 0.073, 0.048, 48)
  rim(f.eye, [0, 0, 0.003], 0.067, 0.005, 44)
  disk(f.leather, [0, 0, 0.004], 0.064, 0.014, 48)
  disk(f.alloy, [0, 0, 0.012], 0.053, 0.014, 48)
  rim(f.chrome, [0, 0, 0.018], 0.052, 0.0018, 44)
  star(w, f)
  // Each grip sweeps through the horizontal spokes. Its section swells to suit the driver's palm.
  for (const s of [-1, 1]) {
    const knots = [
      [0.043, 0.026, -0.013],
      [0.087, 0.051, -0.011],
      [0.117, 0.068, -0.009],
      [0.141, 0.075, -0.004],
      [0.154, 0.063, 0.004],
      [0.159, 0.03, 0.01],
      [0.161, -0.014, 0.014],
      [0.154, -0.061, 0.009],
      [0.141, -0.085, 0.003],
      [0.123, -0.09, -0.003],
      [0.084, -0.063, -0.012],
      [0.043, -0.034, -0.014],
    ]
    const curve = new T.CatmullRomCurve3(knots.map(([x, y, z]) => V(x * s, y, z)))
    const section = (u: number, v: number, d = 0) => {
      const p = curve.getPointAt(u)
      const tangent = curve.getTangentAt(u)
      const grip = smooth(0.14, 0.335, u) * smooth(0.868, 0.713, u)
      const r = 0.012 + 0.008 * grip + d
      const a = 2 * PI * v
      const nx = -s * tangent.y,
        ny = s * tangent.x
      return p.add(
        V(nx * r * Math.cos(a), ny * r * Math.cos(a), (0.011 + 0.014 * grip + d) * Math.sin(a)),
      )
    }
    patch(w, 'Leather wrap', f.leather, 74, 16, section, s > 0)
    for (const v of [0.305, 0.331])
      sweep(w, 'Lacing', f.red, 0.00056, (t) => section(0.045 + 0.892 * t, v, 0.00035), 57)
    for (const v of [0.009, 0.496])
      sweep(w, 'Grip inlay', f.eye, 0.00128, (t) => section(0.078 + 0.845 * t, v, 0.00032), 44)
    for (const u of [0.286, 0.72])
      patch(
        w,
        'Grip collar',
        f.eye,
        4,
        21,
        (t, v) => section(u + 0.012 * (t - 0.5), v, 0.00056),
        s > 0,
      )
    const paddleShape = [
      [0.081, 0.087],
      [0.11, 0.094],
      [0.122, 0.084],
      [0.114, 0.053],
      [0.114, -0.069],
      [0.099, -0.08],
      [0.079, -0.06],
      [0.075, 0.018],
    ]
    facet(
      f.eye,
      paddleShape.map(([x, y]) => [x * s, y]),
      -0.046,
      0.007,
      0.003,
      'Magnesium paddle',
    )
    for (const m of [0, 1])
      if (!m || s > 0)
        tools(w).block(
          f.alloy,
          [0.1 * s, 0.08, -0.041],
          m ? [0.002, 0.015, 0.001] : [0.015, 0.002, 0.001],
        )
    facet(
      f.suede,
      [
        [0.043, 0.024],
        [0.066, 0.046],
        [0.09, 0.05],
        [0.071, 0.018],
        [0.059, -0.022],
        [0.087, -0.061],
        [0.067, -0.062],
        [0.034, -0.025],
      ].map(([x, y]) => [x * s, y]),
      -0.019,
      0.025,
    )
    const button = (x: number, y: number, depth: number, light: boolean) => {
      disk(f.dark, [x * s, y, depth], 0.0132, 0.014)
      disk(f.alloy, [x * s, y, depth + 0.008], 0.0117, 0.006)
      disk(f.seal, [x * s, y, depth + 0.012], 0.0099, 0.006)
      disk(light ? f.led : f.red, [x * s, y, depth + 0.016], 0.0063, 0.004)
      rim(f.chrome, [x * s, y, depth + 0.017], 0.0074, 0.0007, 18)
    }
    button(0.136, 0.071, 0.014, true)
    button(0.065, 0.043, 0.006, false)
    button(0.066, -0.047, 0.005, true)
    for (let i = 0; i < 7; i++)
      tools(w).block(
        f.leather,
        [s * 0.098, i * 0.012 - 0.035, -0.041],
        [0.021, 0.004, 0.004],
        0.001,
      )
    for (const i of [-1, 1]) disk(f.eye, [s * 0.033, i * 0.038, 0.021], 0.0021, 0.002, 6)
  }
  return (angle: number) => {
    w.rotation.z = angle * 0.345
  }
}
function instruments(g: T.Group, f: Trim) {
  const hud = local(g, 'Floating cluster', [0.012, 0.729, Z], 0.293)
  // A faceted visor shields the thin luminous display from the windscreen.
  const shield = [
    [-0.137, 0.008],
    [-0.105, 0.05],
    [0.105, 0.05],
    [0.137, 0.008],
    [0.132, -0.009],
    [0.093, -0.04],
    [0.046, -0.04],
    [0.029, -0.05],
    [-0.029, -0.05],
    [-0.046, -0.04],
    [-0.093, -0.04],
    [-0.132, -0.009],
  ]
  const { facet, block } = tools(hud)
  facet(f.eye, shield, -0.009, 0.005, 0.002, 'Cluster enclosure')
  facet(f.dark, shield, -0.004, 0.005, 0.001, 'Digital fascia')
  add(hud, 'Telemetry', new T.PlaneGeometry(0.269, 0.10577), f.screen, 0, 0, 0.0006)
  block(f.suede, [0, -0.062, -0.036], [0.082, 0.066, 0.073], 0.013)
  for (const side of [1, -1]) {
    const pos = 0.064 * side
    block(f.alloy, [pos, -0.047, -0.024], [0.022, 0.013, 0.035], 0.005)
    block(f.eye, [pos, -0.073, -0.05], [0.019, 0.069, 0.019], 0.005)
    const hub = tools(hud)
    hub.disk(f.eye, [pos, -0.047, -0.006], 0.0046, 0.003, 12)
    hub.disk(f.seal, [pos, -0.047, -0.004], 0.0028, 0.001, 6)
  }
}
function pedals(g: T.Group, f: Trim) {
  const mount = local(g, 'Pedal box', [-0.224, 0.269, Z], 0.32)
  const { block, disk } = tools(mount)
  for (const s of [-1, 1]) {
    const x = s * 0.064,
      width = s < 0 ? 0.097 : 0.06,
      height = s < 0 ? 0.093 : 0.152
    block(f.eye, [x, -0.047, -0.043], [0.032, 0.155, 0.065], 0.006)
    block(f.dark, [x, 0, -0.011], [width, height, 0.023], 0.007)
    block(f.alloy, [x, 0, 0.003], [width - 0.006, height - 0.006, 0.007], 0.003)
    for (let i = -1; i <= 1; i++)
      block(
        f.seal,
        s > 0 ? [x + 0.013 * i, 0, 0.007] : [x, 0.022 * i, 0.007],
        s > 0 ? [0.0047, height - 0.018, 0.003] : [width - 0.018, 0.005, 0.003],
      )
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        disk(
          f.eye,
          [x + i * (width * 0.5 - 0.008), j * (height * 0.5 - 0.009), 0.007],
          0.0028,
          0.002,
          8,
        )
  }
  const foot = tools(g)
  foot.block(f.suede, [-0.035, 0.153, Z], [0.552, 0.013, 0.366], 0.006)
  for (let i = 0; i < 9; i++)
    foot.block(f.leather, [-0.165 + 0.033 * i, 0.164, Z], [0.014, 0.008, 0.289], 0.002)
}
function vents(g: T.Group, f: Trim) {
  const cluster = local(g, 'AMG • turbine vents', [0.021, 0.632, 0], 0.168)
  const { facet } = tools(cluster)
  const profile = [
    [0, 0.056],
    [0.132, 0.056],
    [0.163, 0.048],
    [0.18, 0.033],
    [0.203, 0],
    [0.18, -0.033],
    [0.163, -0.048],
    [0.132, -0.056],
    [0, -0.056],
  ]
  facet(
    f.eye,
    [
      ...profile,
      ...profile
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ],
    -0.024,
    0.043,
    0.003,
    'Vent bezel',
  )
  const core = profile.map(([x, y]) => [x * 0.98, y * 0.948])
  facet(
    f.seal,
    [
      ...core,
      ...core
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ],
    -0.001,
    0.003,
    0.001,
    'Vent backing',
  )
  for (const offset of [-1, 1])
    for (const direction of [1, -1])
      for (const near of [false, true]) {
        const edge = near
          ? [
              [0.009, 0.007],
              [0.086, 0.007],
              [0.086, 0.045],
              [0.009, 0.045],
            ]
          : [
              [0.099, 0.007],
              [0.187, 0.007],
              [0.169, 0.031],
              [0.148, 0.043],
              [0.099, 0.045],
            ]
        const opening = edge.map(([x, y]) => [x * direction, offset * y])
        const centre = near ? 0.047 : 0.136
        const frame = (ratio: number) =>
          opening.map(([x, y]) => [
            mix(centre * direction, x, ratio),
            mix(0.026 * offset, y, ratio),
          ])
        facet(f.alloy, opening, 0.002, 0.012, 0.003, 'Outlet')
        facet(f.led, frame(0.88), 0.008, 0.004, 0.002, 'Illuminated perimeter')
        facet(f.seal, frame(0.745), 0.011, 0.005, 0.001, 'Duct aperture')
        const lane = (near ? 0.047 : 0.135) * direction
        for (const t of [0, 1]) {
          tools(cluster).block(
            f.eye,
            [lane, 0.025 * offset + 0.008 * (t - 0.5), 0.014],
            [near ? 0.056 : 0.051, 0.0018, 0.003],
          )
        }
      }
}
function dash(g: T.Group, f: Trim) {
  // The dashboard is a pair of tapered airfoils. The two pieces converge at the central outlet.
  const wing = (s: number, t: number, a: number, offset = 0) => {
    const sin = Math.sin(a),
      cos = Math.cos(a)
    const lift = 0.023 * Math.sin(PI * t) + 0.034 * t ** 3
    const depth = 0.223 - 0.091 * t ** 3
    const cx = -0.203 + 0.042 * t + 0.033 * t ** 3
    const y = 0.596 + lift + (0.11 - 0.041 * t ** 2 + offset) * sin - 0.013 * cos
    const x = cx + (depth + offset) * Math.sign(cos) * Math.abs(cos) ** 0.673
    return V(x, y, s * t * 0.728)
  }
  for (const s of [-1, 1]) {
    patch(g, 'Floating wing', f.suede, 46, 28, (u, v) => wing(s, u, v * PI * 2), s < 0)
    patch(g, 'Wing cap', f.eye, 28, 2, (u, v) =>
      wing(s, 1, u * 2 * PI).lerp(V(-0.123, 0.653, 0.728 * s), v),
    )
    patch(g, 'Saddle trim', f.cloth, 34, 12, (u, v) => wing(s, u, mix(-0.92, -0.075, v), 0.002))
    sweep(g, 'Light pipe', f.led, 0.0021, (t) => wing(s, t, -0.11, 0.004), 44)
    sweep(g, 'Topstitch', f.red, 0.001, (t) => wing(s, t, 0.48, 0.001), 38)
    sweep(g, 'Satin reveal', f.alloy, 0.003, (t) => wing(s, t, -0.902, 0.003), 38)
  }
  const { block } = tools(g)
  block(f.leather, [-0.268, 0.658, 0], [0.241, 0.14, 1.205], 0.066)
  block(f.seal, [-0.327, 0.408, 0], [0.075, 0.529, 1.356], 0.029)
  for (const s of [-1, 1]) {
    const vent = local(g, 'Outboard air outlet', [0.029, 0.624, s * 0.635], 0.178)
    const { disk, rim, block } = tools(vent)
    disk(f.leather, [0, 0, -0.027], 0.054, 0.068, 32)
    rim(f.alloy, [0, 0, 0.007], 0.049, 0.006)
    disk(f.seal, [0, 0, 0.007], 0.042, 0.006, 32)
    rim(f.led, [0, 0, 0.009], 0.04, 0.0015)
    for (let j = 0; j < 6; j++) {
      const a = (PI * j) / 3
      block(f.eye, [0.02 * Math.cos(a), 0.02 * Math.sin(a), 0.014], [0.038, 0.0038, 0.012], 0, a)
    }
    disk(f.alloy, [0, 0, 0.011], 0.008, 0.016, 12)
  }
  const plaque = local(g, 'Co-driver badging', [0.038, 0.624, -0.388], 0.13)
  tools(plaque).block(f.dark, [0, 0, -0.008], [0.167, 0.041, 0.021], 0.008)
  add(plaque, 'Embossed lettering', new T.PlaneGeometry(0.138, 0.034), f.label, 0, 0, 0.0035)
  vents(g, f)
}
function tunnel(g: T.Group, f: Trim) {
  const levels = [
    [-0.305, 0.598, 0.16],
    [-0.118, 0.574, 0.142],
    [0.021, 0.545, 0.123],
    [0.092, 0.495, 0.115],
    [0.169, 0.414, 0.112],
    [0.255, 0.36, 0.107],
    [0.335, 0.351, 0.106],
    [0.463, 0.382, 0.107],
    [0.574, 0.395, 0.104],
    [0.893, 0.405, 0.121],
  ]
  const top = (x: number) => spline(levels, x)
  const surface = (u: number, v: number) => {
    const x = mix(-0.305, 0.893, u)
    const a = v * PI
    const power = (t: number) => Math.sign(t) * Math.abs(t) ** 0.395
    return V(
      x,
      0.14 + (top(x) - 0.14) * power(Math.sin(a)),
      spline(levels, x, 2) * power(Math.cos(a)),
    )
  }
  patch(g, 'Transmission bridge', f.suede, 56, 30, surface)
  for (const v of [0.138, 0.862]) {
    sweep(g, 'Console piping', f.alloy, 0.003, (t) => surface(t, v), 44)
    sweep(g, 'Saddle thread', f.red, 0.0012, (t) => surface(t, v + 0.026), 44)
  }
  const { block } = tools(g)
  block(f.seal, [0.658, 0.366, 0], [0.446, 0.079, 0.204], 0.034)
  block(f.leather, [0.668, 0.404, 0], [0.431, 0.061, 0.196], 0.028)
  for (const s of [-1, 1])
    sweep(g, 'Armrest stitching', f.red, 0.0012, (u) => V(0.497 + u * 0.34, 0.434, s * 0.071), 16)
  for (const [i, label] of ['START', 'DRIVE', 'RIDE'].entries()) {
    const x = 0.071 + 0.088 * i
    const y = top(x)
    const tilt = Math.atan2(0.012, top(x - 0.006) - top(x + 0.006))
    const knob = local(g, 'Console control • ' + label, [x, y, 0], tilt)
    const { disk, rim } = tools(knob)
    disk(f.leather, [0, 0, -0.012], 0.049, 0.071, 32)
    disk(f.alloy, [0, 0, 0.019], 0.045, 0.023, 36)
    disk(f.eye, [0, 0, 0.031], 0.042, 0.01, 36)
    disk(f.seal, [0, 0, 0.038], 0.037, 0.006, 36)
    rim(f.led, [0, 0, 0.043], 0.035, 0.0023)
    rim(f.chrome, [0, 0, 0.04], 0.039, 0.0018)
    add(knob, 'Drive control', new T.PlaneGeometry(0.055, 0.01375), lettering(label), 0, 0, 0.0415)
  }
}
function cell(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.seal, [0.324, 0.124, 0], [1.377, 0.031, 1.375], 0.011)
  block(f.leather, [0.964, 0.455, 0], [0.131, 0.646, 1.35], 0.038)
  block(f.dark, [1, 0.829, 0], [0.179, 0.147, 1.123], 0.051)
  for (const s of [-1, 1]) {
    block(f.leather, [0.217, 0.215, 0.663 * s], [0.905, 0.171, 0.053], 0.021)
    block(f.dark, [0.201, 0.307, 0.654 * s], [0.742, 0.047, 0.05], 0.02)
    block(f.suede, [0.201, 0.312, 0.646 * s], [0.515, 0.053, 0.041], 0.016)
    block(f.eye, [0.201, 0.339, 0.646 * s], [0.268, 0.003, 0.027], 0.001)
  }
  for (const s of [-1, 1]) {
    block(f.suede, [0.354, 0.176, 0.667 * s], [1.266, 0.073, 0.041], 0.015)
    block(f.leather, [-0.142, 0.395, 0.677 * s], [0.432, 0.534, 0.036], 0.016)
    block(f.leather, [0.858, 0.391, 0.652 * s], [0.243, 0.498, 0.076], 0.028)
    const rail = local(g, 'Seatbelt pretensioner', [0.746, 0.268, 0.622 * s], 0.189)
    tools(rail).block(f.dark, [0, 0, 0], [0.041, 0.154, 0.068], 0.01)
    tools(rail).block(f.red, [0, 0.074, 0.006], [0.031, 0.012, 0.041], 0.005)
    block(f.suede, [0.499, 0.159, Z * s], [0.473, 0.039, 0.401], 0.014)
  }
}
export function createCabin(body: T.Group, f: Finish) {
  const trim = panelTrim(f)
  const cabin = new T.Group()
  cabin.name = 'AMG • cockpit'
  body.add(cabin)
  cell(cabin, trim)
  seats(cabin, trim)
  dash(cabin, trim)
  pedals(cabin, trim)
  tunnel(cabin, trim)
  instruments(cabin, trim)
  const steer = steering(cabin, trim)
  return { steer, setStyle: trim.setStyle }
}
