import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  oval,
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

import { lettering, carbonTrim, perforated, projection, telemetry } from './display'
import type { Style } from './car'

function panelTrim(f: Finish) {
  const display = telemetry()
  const guide = projection()
  const bed = perforated()
  const cloth = mat(0x454c52, 0.08, 0.521)
  cloth.name = 'Nappa • bolster'
  const eye = mat(0x434755, 0.779, 0.29)
  eye.name = 'Brushed steel'
  const alloy = mat(0xc7c8ce, 0.878, 0.302)
  alloy.name = 'Peugeot • bright satin'
  const vinyl = mat(0x242429, 0.075, 0.794)
  vinyl.name = 'Alcantara'
  const led = mat(0xff6012, 0.34, 0.245)
  led.name = 'Peugeot • ambient light'
  led.emissiveIntensity = 0.885
  const leather = mat(0x191a1e, 0.138, 0.582)
  leather.name = 'Anthracite leather'
  const belt = mat(0x1d2128, 0.01, 0.742)
  belt.name = 'Peugeot • webbing'
  const red = mat(0xd71c19, 0.129, 0.4)
  red.name = 'Peugeot • stitching'
  const label = lettering('P E U G E O T')
  const marking = lettering('PEUGEOT SPORT')
  marking.name = 'Peugeot • harness label'
  const base = mat(0x14171c, 0.17, 0.46)
  const metal = mat(0xd5d8dd, 0.7, 0.265)
  const shell = mat(0xa30a19, 0.19, 0.422)
  shell.name = 'Peugeot • anodised red'
  const grip = perforated()
  grip.name = 'Peugeot • grip'
  grip.map!.repeat.set(6, 2)
  grip.color.setHex(0x24262d)
  const plaque = lettering('P E U G E O T')
  plaque.name = 'Peugeot • yoke'
  const setStyle = (style: Style) => {
    const racing = style === 'heritage',
      lime = style === 'krypto'
    bed.name = 'Peugeot • seat'
    bed.color.setHex(racing ? 0x182354 : lime ? 0x313339 : 0xa40613)
    cloth.color.setHex(racing ? 0x143177 : lime ? 0x141616 : 0xba0715)
    shell.color.setHex(racing ? 0x184fc5 : lime ? 0xbbef01 : 0xd91121)
    red.color.setHex(racing ? 0xf7bf0f : lime ? 0xc2fb00 : 0xf81c2e)
    belt.color.setHex(racing ? 0xe71917 : lime ? 0xc7f50d : 0x161a21)
    led.color.setHex(racing ? 0x55adff : lime ? 0xc7f72c : 0xfb1326)
    led.emissive.copy(led.color)
    guide.emissive.copy(led.color)
    label.color.setHex(0xe7e9ed)
    marking.color.setHex(lime ? 0x171c0a : 0xf6f7f9)
    display.set(style)
  }
  setStyle('plain')
  return {
    ...f,
    metal,
    grip,
    base,
    shell,
    plaque,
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
    setRPM: display.setRPM,
    guide,
    hud: display.hud,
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
  function rim(m: T.Material, c: XYZ, r: number, d: number, n = 24) {
    return add(g, 'Rim', new T.TorusGeometry(r, d, 6, n), m, ...c)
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
  [0.103, -0.047, 0.357, 0.223, 0.037],
  [0.217, 0.068, 0.356, 0.225, 0.093],
  [0.318, 0.166, 0.33, 0.217, 0.125],
  [0.427, 0.273, 0.308, 0.222, 0.139],
  [0.486, 0.332, 0.316, 0.225, 0.069],
  [0.543, 0.369, 0.363, 0.221, 0.086],
  [0.692, 0.383, 0.511, 0.222, 0.111],
  [0.827, 0.41, 0.638, 0.214, 0.097],
  [0.92, 0.436, 0.731, 0.237, 0.126],
  [1, 0.45, 0.809, 0.263, 0.081],
  [1.055, 0.461, 0.862, 0.269, 0.065],
  [1.118, 0.471, 0.923, 0.236, 0.028],
  [1.16, 0.477, 0.964, 0.154, 0.012],
  [1.22, 0.486, 1.023, 0.12, 0.003],
  [1.324, 0.504, 1.125, 0.118, 0.022],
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
    const ribs = cross * (0.013 - 0.005 * Math.cos(((t - 0.503) * PI) / 0.091) ** 8)
    const depth = back ? -0.062 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(0.905, 1.04, t), 1 - smooth(0.05, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  patch(g, 'Headrest embroidery', f.label, 18, 10, (u, v) =>
    face(1.217 + 0.071 * v, (u - 0.5) * 1.42).add(V(-0.002, 0, 0)),
  )
  const start = 0.958,
    finish = 1.152
  const band = 0.584
  for (const s of [-1, 1]) {
    patch(g, 'Bolster', cloth, 8, 73, (u, v) => face(start * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Insert welt', red, 0.0016, (t) => face(mix(0.25, start, t), band * s), 70)
    sweep(g, 'Seam thread', red, 0.002, (t) => face(mix(0.108, 0.952, t), 0.949 * s), 84)
    // Narrow welts follow the shoulder bolsters.
    const segment = (u: number, v: number) => {
      const a = mix(0.585, 0.997, v)
      const w = mix(0.727, 0.734, smooth(0.006, 0.99, v)) - 0.086 * (1 - v)
      return face(a, s * (w + (u - 0.5) * 0.021)).add(V(-0.002, 0, 0))
    }
    patch(g, 'Harness wing', red, 4, 38, segment)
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
      web(0.869 - v * 0.738, 0.407 + u * 0.368, 0.0019),
    )
    const lap = (u: number, v: number) =>
      V(
        mix(0.226, 0.243, v) + 0.058 * (u - 0.5),
        0.4 + 0.069 * Math.sin(PI * v) - 0.046 * smooth(0.61, 1, v),
        s * mix(0.035, 0.237, v),
      )
    patch(g, 'Lap belt', f.belt, 4, 17, lap)
    const sub = (u: number, v: number) =>
      V(
        mix(0.207, 0.072, v),
        0.411 - 0.043 * v - 0.11 * v ** 5,
        s * mix(0.018, 0.054, v) + 0.031 * (u - 0.5),
      )
    patch(g, 'Anti-sub strap', f.belt, 5, 21, sub)
    for (const a of [0, 1]) {
      sweep(g, 'Woven edge', f.dark, 0.001, (t) => sub(a, t), 21)
      sweep(g, 'Webbing edge', f.dark, 0.001, (t) => lap(a, t), 22)
    }
    for (const k of [0, 1, 2])
      sweep(
        g,
        'Reinforcing stitch',
        f.red,
        0.0009,
        (t) => web(0.14 + k * 0.36, 0.815 + t * 0.064, 0.0014),
        10,
      )
    for (const side of [0, 1])
      sweep(
        g,
        'X stitch',
        f.red,
        0.00089,
        (t) => web(0.14 + 0.72 * Math.abs(t - side), 0.815 + t * 0.064, 0.0014),
        9,
      )
  }
  const latch = local(g, 'Belt lock', [0.22, 0.406, 0])
  latch.rotation.set(-PI / 2, 0, 0)
  const t = tools(latch)
  t.disk(f.dark, [0, 0, 0], 0.052, 0.023)
  t.disk(f.eye, [0, 0, 0.014], 0.041, 0.011)
  t.disk(f.seal, [0, 0, 0.022], 0.031, 0.009)
  t.block(f.red, [0, 0, 0.03], [0.065, 0.017, 0.012], 0.005, 0.35)
  t.rim(f.alloy, [0, 0, 0.029], 0.035, 0.0025)
}

// The seat, anti-sub straps and rear uprights share one reclined shell.
function seat(g: T.Group, f: Trim) {
  const a = new T.Group()
  a.name = 'Peugeot • monocoque'
  g.add(a)
  a.scale.set(1.121, 0.825, 0.952)
  a.position.set(0.069, 0.004, 0)
  bucket(a, f, 0)
  const { block } = tools(g)
  for (const s of [-1, 1]) {
    const outer = block(f.suede, [0.57, 0.852, 0.149 * s], [0.216, 0.129, 0.05], 0.018)
    outer.rotation.y = -0.18 * s
    const rest = block(f.cloth, [0.554, 0.844, 0.134 * s], [0.196, 0.103, 0.069], 0.023)
    rest.rotation.y = -0.18 * s
    block(f.dark, [0.332, 0.154, s * 0.194], [0.622, 0.042, 0.042], 0.012)
    block(f.metal, [0.318, 0.172, s * 0.194], [0.572, 0.006, 0.026], 0.002)
    const spar = (u: number, t: number) => {
      const b = Math.sin(0.5 * PI * u)
      return V(
        0.49 + 0.18 * b + 0.016 * t,
        0.819 + 0.14 * b + 0.009 * Math.sin(t * PI),
        s * (0.16 * Math.cos((u * PI) / 2) + 0.012 * t),
      )
    }
    patch(g, 'Head support', f.vinyl, 26, 6, spar)
    sweep(g, 'Head support piping', f.red, 0.002, (t) => spar(t, 1), 24)
  }
  const fin = local(g, 'Head fairing', [0.707, 0.769, 0])
  tools(fin).block(f.leather, [0, 0, 0], [0.34, 0.365, 0.09], 0.036)
}
function steering(g: T.Group, f: Trim) {
  const base = local(g, 'Drive by wire', [-0.047, 0.529, 0], 0.421)
  const stem = tools(base)
  stem.block(f.suede, [0, 0, -0.147], [0.153, 0.091, 0.21], 0.026)
  stem.disk(f.base, [0, 0, -0.049], 0.06, 0.077)
  for (let i = 0; i < 4; i++)
    stem.rim(i === 0 ? f.alloy : f.eye, [0, 0, -0.029 - 0.008 * i], 0.058, 0.0025)
  const hub = new T.Group()
  hub.name = 'Peugeot • steering'
  hub.userData.dynamic = true
  base.add(hub)
  const { block, facet, disk, rim } = tools(hub)
  const plate = [
    [-0.115, 0.054],
    [-0.077, 0.052],
    [-0.053, 0.036],
    [0.054, 0.036],
    [0.077, 0.052],
    [0.115, 0.054],
    [0.102, 0.022],
    [0.055, 0.007],
    [-0.055, 0.007],
    [-0.102, 0.022],
  ]
  facet(
    f.suede,
    [
      [-0.117, 0.055],
      [-0.06, 0.051],
      [0.06, 0.051],
      [0.117, 0.055],
      [0.125, -0.029],
      [0.048, -0.003],
      [-0.048, -0.003],
      [-0.125, -0.029],
    ],
    -0.009,
    0.031,
    0.004,
  )
  facet(f.metal, plate, 0.013, 0.045, 0.003)
  const engraving = block(f.base, [0, 0.023, 0.039], [0.118, 0.022, 0.004], 0.002)
  engraving.name = 'Brand plaque'
  add(hub, 'Metal lettering', new T.PlaneGeometry(0.106, 0.016), f.plaque, 0, 0.023, 0.0412)
  const profile = [
    [0.054, 0.038],
    [0.076, 0.054],
    [0.117, 0.058],
    [0.139, 0.047],
    [0.151, 0.021],
    [0.151, -0.045],
    [0.137, -0.074],
    [0.12, -0.085],
    [0.07, -0.074],
    [0.059, -0.048],
    [0.061, -0.018],
    [0.082, -0.037],
    [0.111, -0.044],
    [0.12, -0.029],
    [0.12, 0.009],
    [0.106, 0.02],
    [0.07, 0.013],
  ]
  const labels = [lettering('−'), lettering('+')]
  for (const s of [-1, 1]) {
    const mirror = (pts: number[][]) => pts.map(([x, y]) => [s * x, y])
    facet(f.leather, mirror(profile), 0.021, 0.034, 0.006, 'Racing grip')
    facet(f.suede, mirror(profile), -0.007, 0.014, 0.004, 'Yoke spine')
    const switchplate = mirror([
      [0.068, 0.023],
      [0.11, 0.026],
      [0.125, 0.015],
      [0.124, -0.042],
      [0.096, -0.049],
      [0.066, -0.027],
    ])
    facet(f.shell, switchplate, 0.025, 0.016, 0.002, 'Rocker panel')
    facet(
      f.dark,
      mirror([
        [0.078, 0.009],
        [0.104, 0.009],
        [0.11, 0],
        [0.104, -0.036],
        [0.074, -0.021],
      ]),
      0.034,
      0.011,
      0.0013,
    )
    const x = s * 0.084
    disk(f.seal, [x, -0.006, 0.043], 0.018, 0.008)
    disk(f.eye, [x, -0.006, 0.052], 0.016, 0.013)
    rim(f.metal, [x, -0.006, 0.059], 0.0123, 0.0013)
    disk(f.red, [x, -0.006, 0.06], 0.0116, 0.008)
    add(
      hub,
      'Regeneration level',
      new T.PlaneGeometry(0.014, 0.014),
      labels[s < 0 ? 0 : 1],
      x,
      -0.006,
      0.0647,
    )
    for (let i = 0; i < 8; i++) {
      const a = (i * 2 * PI) / 8
      block(
        f.dark,
        [x + 0.015 * Math.sin(a), -0.006 + 0.015 * Math.cos(a), 0.052],
        [0.002, 0.0038, 0.009],
        0.0005,
        -a,
      )
    }
    for (const i of [0, 1, 2])
      block(
        i === 0 ? f.led : f.metal,
        [0.058 * s, -0.011 - 0.008 * i, 0.042],
        [0.008, 0.002, 0.002],
      )
    facet(
      f.alloy,
      mirror([
        [0.108, 0.064],
        [0.142, 0.061],
        [0.145, -0.06],
        [0.117, -0.049],
      ]),
      -0.029,
      0.014,
      0.004,
      'Shift paddle',
    )
    const rail = (u: number, v: number) => {
      const a = 2 * PI * v
      const radius = 0.016 + 0.006 * Math.sin(PI * u)
      return V(
        s * (0.137 + 0.003 * Math.sin(u * PI) + radius * Math.cos(a)),
        mix(0.028, -0.056, u),
        0.025 + 0.021 * Math.sin(a),
      )
    }
    patch(hub, 'Perforated contact', f.grip, 16, 23, rail, s > 0)
    sweep(hub, 'Contrast seam', f.red, 0.0014, (t) => rail(t, 0.138), 19)
  }
  return (input: number) => {
    hub.rotation.z = input
  }
}

function arm(g: T.Group, f: Trim, s: number) {
  // A brushed Y-section ties the steering pod into the instrument projectors.
  const bridge = (u: number, t: number) => {
    const a = 2 * PI * t
    return V(
      -0.536 + 0.16 * u,
      0.511 + 0.083 * u + 0.031 * Math.sin(a),
      s * (0.136 + 0.042 * u + 0.042 * Math.cos(a)),
    )
  }
  patch(g, 'Projector anchor', f.suede, 8, 22, bridge, s < 0)
  sweep(g, 'Anchor pinstripe', f.shell, 0.0027, (u) => bridge(u, 0.422), 12)
  const curve = [
    [0, -0.087, 0.562, 0.023, 0.109],
    [0.18, -0.142, 0.531, 0.062, 0.069],
    [0.45, -0.224, 0.532, 0.107, 0.053],
    [0.63, -0.274, 0.562, 0.139, 0.045],
    [0.79, -0.325, 0.594, 0.155, 0.043],
    [1, -0.393, 0.619, 0.173, 0.069],
  ]
  const beam = (u: number, t: number, h = 0) => {
    const y = spline(curve, u, 2)
    return V(
      spline(curve, u),
      y + 0.014 * Math.sin(PI * t) + h,
      s * (spline(curve, u, 3) + spline(curve, u, 4) * (t - 0.5)),
    )
  }
  patch(g, 'Brushed aluminium', f.metal, 32, 10, (u, v) => beam(u, v))
  for (const k of [0, 1]) {
    patch(g, 'Forearm • side', f.suede, 31, 5, (u, v) => beam(u, k, -0.076 * v))
    sweep(g, 'Light guide', f.led, 0.0021, (u) => beam(u, k, -0.004), 29)
  }
  patch(g, 'Forearm • return', f.suede, 23, 8, (u, v) => beam(u, v, -0.076))
  const optical = local(g, 'Path guidance', [-0.36, 0.691, s * 0.215], -0.34)
  const arrow = patch(optical, 'Indicator', f.guide, 2, 3, (u, v) =>
    V((u - 0.5) * 0.054 - s * 0.062 * (v - 0.5), 0.103 * (v - 0.5), 0),
  )
  arrow.renderOrder = 4
  const lens = local(g, 'Collimator', [-0.386, 0.62, s * 0.178])
  lens.rotation.set(-PI / 2, 0, -0.256, 'ZXY')
  const { disk, rim, block } = tools(lens)
  disk(f.eye, [0, 0, -0.016], 0.057, 0.04, 36)
  disk(f.base, [0, 0, 0.005], 0.05, 0.012, 36)
  rim(f.alloy, [0, 0, 0.014], 0.049, 0.004, 38)
  rim(f.shell, [0, 0, 0.014], 0.039, 0.003, 38)
  disk(f.seal, [0, 0, 0.012], 0.036, 0.007)
  rim(f.led, [0, 0, 0.016], 0.032, 0.0017, 35)
  oval(lens, 'Lens', f.vinyl, V(0, 0, 0.016), 0.027, 0.027, 0.003, 20)
  for (let k = 0; k < 36; k++) {
    const a = (k * 2 * PI) / 36
    block(
      k % 4 ? f.dark : f.red,
      [0.043 * Math.cos(a), 0.043 * Math.sin(a), 0.015],
      [0.005, 0.001, 0.001],
      0,
      a,
    )
  }
}
function trimPanel(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.dark, [0.054, 0.146, 0], [1.267, 0.024, 0.595], 0.008)
  block(f.dark, [-0.552, 0.383, 0], [0.082, 0.437, 0.499], 0.027)
  const edge = lettering('P E U G E O T')
  edge.name = 'Peugeot • sill plates'
  edge.color.setHex(0x191b24)
  const lift = lettering('◀  LIFT HERE')
  for (const s of [-1, 1]) {
    arm(g, f, s)
    const scuff = (u: number, v: number) => {
      const x = mix(-0.569, 0.757, u)
      const bend = 0.286 + 0.069 * Math.sin(PI * u)
      const y = 0.634 + 0.025 * Math.cos(2 * PI * u)
      return V(x, y + 0.011 * Math.sin(PI * v), s * (bend - 0.072 * (1 - v)))
    }
    patch(g, 'Side • upper', f.suede, 44, 5, scuff)
    const wall = (u: number, v: number) =>
      scuff(u, 0)
        .lerp(V(mix(-0.569, 0.757, u), 0.13, s * 0.257), v)
        .add(V(0, 0, s * 0.039 * Math.sin(v * PI)))
    patch(g, 'Side • wall', f.vinyl, 40, 15, wall)
    const pad = (u: number, v: number) => {
      const a = mix(0.056, 0.685, u) + 0.056 * Math.sin(PI * v)
      const t = 0.081 + 0.721 * v
      return wall(a, t).add(
        V(0, 0, -s * (0.005 + 0.027 * Math.sin(v * PI) ** 0.63 * Math.sin(u * PI) ** 0.87)),
      )
    }
    patch(g, 'Elbow pad', f.suede, 30, 18, pad)
    sweep(g, 'Side welt', f.eye, 0.003, (t) => pad(t, 0.089), 29)
    for (let i = 0; i < 3; i++) {
      sweep(
        g,
        'Slit',
        f.dark,
        0.005,
        (t) => pad(0.34 + 0.049 * i - 0.091 * t, 0.204 + t * 0.267),
        16,
      )
    }
    patch(g, 'Sill trim', f.eye, 26, 5, (u, v) =>
      scuff(0.119 + 0.548 * u, 0.42 + 0.533 * v).add(V(0, 0.002, 0)),
    )
    patch(g, 'Sill plate', edge, 26, 4, (u, v) =>
      scuff(0.19 + 0.267 * (s < 0 ? 1 - u : u), 0.635 + s * (0.5 - v) * 0.38).add(V(0, 0.003, 0)),
    )
    patch(g, 'Release label', lift, 26, 4, (u, v) =>
      scuff(0.441 + 0.103 * (s < 0 ? 1 - u : u), 0.199 + s * (0.5 - v) * 0.258).add(V(0, 0.002, 0)),
    )
    sweep(g, 'Ambient strip', f.led, 0.0025, (u) => scuff(0.16 + 0.55 * u, 0), 40)
    const slot = scuff(0.58, 0.206)
    block(f.seal, slot.toArray(), [0.072, 0.012, 0.023], 0.004)
    block(f.red, slot.add(V(0.012, 0.007, 0)).toArray(), [0.011, 0.008, 0.019], 0.002)
    const foot = local(g, 'Pedal box', [-0.463, 0.284, s * 0.075], 0.22)
    const pedal = tools(foot)
    pedal.block(f.eye, [0, -0.041, -0.029], [0.026, 0.174, 0.022], 0.006)
    pedal.block(f.metal, [0, 0, 0], [0.073, 0.111, 0.013], 0.005)
    for (let k = 0; k < 5; k++)
      for (let j = 0; j < 3; j++)
        pedal.disk(f.vinyl, [(j - 1) * 0.021, (k - 2) * 0.019, 0.007], 0.005, 0.002, 10)
  }
  const hud = local(g, 'i-Cockpit • projector', [-0.28, 0.763, 0], 0.233)
  const glass = patch(hud, 'Projected telemetry', f.hud, 32, 5, (u, v) => {
    const a = 2 * u - 1
    return V(0.176 * a, (v - 0.5) * 0.131 - 0.009 * a * a, 0.018 * a * a)
  })
  glass.renderOrder = 5
}
export function createCabin(body: T.Group, f: Finish) {
  const cockpit = new T.Group()
  cockpit.name = 'Peugeot • i-Cockpit'
  body.add(cockpit)
  const trim = panelTrim(f)
  trimPanel(cockpit, trim)
  seat(cockpit, trim)
  const steer = steering(cockpit, trim)
  return { steer, setRPM: trim.setRPM, setStyle: trim.setStyle }
}
