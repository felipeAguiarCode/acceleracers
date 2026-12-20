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

import { lettering, carbonTrim, perforated, telemetry } from './display'
import type { Style } from './car'

function panelTrim(f: Finish) {
  const display = telemetry()
  const bed = perforated()
  const cloth = mat(0x454c52, 0.08, 0.521)
  cloth.name = 'Nappa • bolster'
  const eye = mat(0x434755, 0.779, 0.29)
  eye.name = 'Brushed steel'
  const alloy = mat(0xc7c8ce, 0.878, 0.302)
  alloy.name = 'Lamborghini • bright satin'
  const vinyl = mat(0x242429, 0.075, 0.794)
  vinyl.name = 'Alcantara'
  const led = mat(0xff6012, 0.34, 0.245)
  led.name = 'Lamborghini • ambient light'
  led.emissiveIntensity = 0.885
  const leather = mat(0x191a1e, 0.138, 0.582)
  leather.name = 'Anthracite leather'
  const belt = mat(0x1d2128, 0.01, 0.742)
  belt.name = 'Lamborghini • webbing'
  const red = mat(0xd71c19, 0.129, 0.4)
  red.name = 'Lamborghini • stitching'
  const label = lettering('Lamborghini')
  const marking = lettering('SQUADRA CORSE')
  marking.name = 'Lamborghini • harness label'
  const setStyle = (style: Style) => {
    const track = style === 'corsa',
      orange = style === 'arancio'
    bed.color.setHex(track ? 0xa2a6a9 : orange ? 0x4d4f54 : 0x434746)
    cloth.color.setHex(track ? 0x25262b : orange ? 0x26252a : 0x252b27)
    led.color.setHex(track ? 0xc7ff14 : orange ? 0xfd5010 : 0xffbf6a)
    led.emissive.copy(led.color)
    red.color.setHex(track ? 0xb3ed00 : orange ? 0xfa3906 : 0xb4864f)
    label.color.setHex(track ? 0xbff800 : orange ? 0xff7140 : 0xdab982)
    marking.color.setHex(track ? 0x13151a : 0xf4f6ff)
    belt.color.setHex(track ? 0xc5f710 : orange ? 0xd4360a : 0x4c5147)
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
    setRPM: display.setRPM,
    shift: display.shift,
    screen: display.screen,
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
    const ribs = cross * (0.009 - 0.002 * Math.cos(((t - 0.503) * PI) / 0.091) ** 8)
    const depth = back ? -0.062 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(0.905, 1.04, t), 1 - smooth(0.05, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  patch(g, 'Headrest embroidery', f.label, 18, 10, (u, v) =>
    face(1.223 + 0.061 * v, (u - 0.5) * 1.68).add(V(-0.0008, 0, 0)),
  )
  const start = 0.958,
    finish = 1.152
  const band = 0.584
  for (const s of [-1, 1]) {
    patch(g, 'Bolster', cloth, 8, 73, (u, v) => face(start * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Insert welt', red, 0.0016, (t) => face(mix(0.25, start, t), band * s), 70)
    sweep(g, 'Seam thread', red, 0.002, (t) => face(mix(0.108, 0.952, t), 0.949 * s), 84)
    // Contrasting Y-shaped insert wrapping the driver's shoulders.
    const segment = (u: number, v: number) => {
      const a = mix(0.585, 0.997, v)
      const w = mix(0.566, 0.918, smooth(0.006, 0.99, v)) - 0.086 * (1 - v)
      return face(a, s * (w + (u - 0.5) * 0.038)).add(V(-0.002, 0, 0))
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

// The shoulder bolsters, anti-sub strap and knee roll belong to the same
// moulded shell. Its frame follows the slope of the outer carbon tub.
function seat(g: T.Group, f: Trim) {
  const base = new T.Group()
  base.name = 'V12 • central racing seat'
  g.add(base)
  base.scale.set(1.162, 0.776, 1.042)
  base.position.set(-0.155, 0.014, 0)
  bucket(base, f, 0)
  const { block } = tools(g)
  for (const s of [-1, 1]) {
    const z = 0.207 * s
    block(f.suede, [0.169, 0.172, z], [0.565, 0.043, 0.038], 0.009)
    block(f.eye, [0.169, 0.192, z], [0.538, 0.009, 0.021], 0.003)
    const pads = (u: number, v: number) =>
      V(-0.061 + 0.26 * u, 0.308 + 0.045 * u + 0.014 * Math.sin(PI * v), s * (0.253 + 0.024 * v))
    patch(g, 'Side support', f.leather, 20, 7, pads)
    sweep(g, 'Side stitching', f.red, 0.0014, (t) => pads(t, 0.78), 18)
  }
}

function steering(g: T.Group, f: Trim) {
  const mount = local(g, 'Control shaft', [-0.435, 0.618, 0], 0.22)
  const shaft = tools(mount)
  shaft.disk(f.seal, [0, 0, -0.117], 0.049, 0.24)
  for (let i = 0; i < 7; i++) shaft.disk(f.eye, [0, 0, -0.058 - i * 0.007], 0.054, 0.003)
  shaft.disk(f.alloy, [0, 0, -0.043], 0.054, 0.014)
  const yoke = new T.Group()
  yoke.name = 'V12 • integrated yoke'
  yoke.userData.dynamic = true
  mount.add(yoke)
  const { block, disk, rim, facet } = tools(yoke)
  const pod = [
    [-0.094, 0.029],
    [-0.074, 0.056],
    [-0.043, 0.066],
    [0.043, 0.066],
    [0.074, 0.056],
    [0.094, 0.029],
    [0.042, -0.066],
    [0.031, -0.074],
    [-0.031, -0.074],
    [-0.042, -0.066],
  ]
  facet(f.suede, pod, -0.005, 0.059, 0.005)
  facet(
    f.eye,
    pod.map(([x, y]) => [x * 0.977, y * 0.944]),
    0.026,
    0.004,
    0.002,
  )
  facet(
    f.seal,
    pod.map(([x, y]) => [x * 0.941, y * 0.904]),
    0.029,
    0.003,
    0.001,
  )
  const glass = (u: number, v: number) => {
    const a = u * 2 - 1
    const width = mix(0.036, 0.079, Math.min(1, v / 0.811)) - 0.013 * smooth(0.773, 1, v)
    return V(
      a * width,
      mix(-0.057, 0.055, v) - Math.pow(a, 6) * 0.007 * v ** 4,
      0.032 + 0.003 * a * a,
    )
  }
  patch(yoke, 'Wheel display', f.screen, 34, 21, glass)
  for (const t of [0, 1]) {
    sweep(yoke, 'Integrated screen seal', f.eye, 0.0013, (u) => glass(t, u), 23)
    sweep(yoke, 'Bezel cap', f.eye, 0.0013, (u) => glass(u, t), 20)
  }
  const outline = [
    [-0.099, -0.112],
    [-0.062, -0.119],
    [0.062, -0.119],
    [0.099, -0.112],
    [0.073, -0.094],
    [-0.073, -0.094],
  ]
  facet(f.suede, outline, -0.001, 0.021, 0.004)
  facet(
    f.eye,
    [
      [-0.052, -0.105],
      [0.052, -0.105],
      [0.028, -0.058],
      [-0.028, -0.058],
    ],
    0,
    0.027,
    0.004,
  )
  block(f.seal, [0, -0.09, 0.016], [0.06, 0.025, 0.011], 0.004)
  block(f.red, [0, -0.089, 0.024], [0.024, 0.014, 0.006], 0.002)
  for (const s of [1, -1]) {
    disk(f.alloy, [s * 0.021, -0.089, 0.022], 0.005, 0.004, 10)
    const connector = [
      [0.046, 0.021],
      [0.11, 0.047],
      [0.146, 0.042],
      [0.152, -0.003],
      [0.077, -0.026],
    ]
    facet(
      f.suede,
      connector.map(([x, y]) => [x * s, y]),
      0,
      0.026,
      0.005,
    )
    const paddle = [
      [0.107, -0.037],
      [0.102, 0.075],
      [0.138, 0.097],
      [0.148, 0.044],
      [0.138, -0.056],
    ]
    facet(
      f.alloy,
      paddle.map(([x, y]) => [x * s, y]),
      -0.054,
      0.004,
      0.0025,
    )
    facet(
      f.dark,
      paddle.map(([x, y]) => [(x * 0.91 + 0.01) * s, y * 0.89]),
      -0.05,
      0.004,
      0.001,
    )
    block(f.eye, [0.088 * s, 0.018, -0.052], [0.071, 0.023, 0.012], 0.004)
    const cap = lettering(s === 1 ? '+' : '−')
    add(yoke, 'Shift paddle', new T.PlaneGeometry(0.018, 0.018), cap, 0.124 * s, 0.07, -0.047)
    const curve = [
      [0.066, -0.108, -0.002],
      [0.101, -0.105, 0.004],
      [0.126, -0.087, 0.011],
      [0.142, -0.052, 0.017],
      [0.147, -0.014, 0.02],
      [0.144, 0.026, 0.019],
      [0.133, 0.056, 0.016],
      [0.114, 0.076, 0.009],
      [0.105, 0.089, 0.002],
    ].map(([x, y, z]) => V(s * x, y, z))
    const path = new T.CatmullRomCurve3(curve)
    const grip = (u: number, v: number, k = 0) => {
      const c = path.getPointAt(u)
      const t = path.getTangentAt(u)
      const w = 0.014 + 0.006 * Math.sin(PI * u) + 0.003 * Math.exp(-(((u - 0.722) / 0.082) ** 2))
      const a = 2 * PI * v
      const rnd = (a: number) => Math.sign(a) * Math.abs(a) ** 0.812
      return c.add(
        V(
          t.y * s * (w + k) * rnd(Math.cos(a)),
          -t.x * s * (w + k) * rnd(Math.cos(a)),
          (w + 0.004 + k) * rnd(Math.sin(a)),
        ),
      )
    }
    patch(yoke, 'Alcantara grips', f.leather, 60, 20, grip)
    for (const u of [0, 1]) {
      patch(yoke, 'End caps', f.eye, 24, 2, (a, b) => grip(u, a).lerp(path.getPointAt(u), b))
    }
    patch(yoke, 'Thumb rest', f.eye, 13, 18, (a, b) => grip(0.82 + 0.167 * a, b, 0.00069))
    for (const a of [0.161, 0.179])
      sweep(yoke, 'Grip stitching', f.red, 0.00069, (t) => grip(0.047 + 0.78 * t, a, 0.0006), 46)
    sweep(yoke, 'Grip status', f.led, 0.0012, (t) => grip(0.824 + 0.172 * t, 0.17, 0.001), 12)
    const outline = [
      [0.092, 0.028],
      [0.101, 0.04],
      [0.125, 0.039],
      [0.132, 0.029],
      [0.124, 0.015],
      [0.094, 0.014],
    ]
    facet(
      f.alloy,
      outline.map(([x, y]) => [x * s, y]),
      0.037,
      0.006,
      0.002,
    )
    facet(
      f.seal,
      outline.map(([x, y]) => [(x * 0.89 + 0.012) * s, y * 0.865 + 0.003]),
      0.041,
      0.006,
      0.001,
    )
    disk(f.dark, [0.112 * s, 0.026, 0.044], 0.011, 0.011, 20)
    rim(f.led, [0.112 * s, 0.026, 0.05], 0.0087, 0.00095)
    disk(f.eye, [0.112 * s, 0.026, 0.05], 0.007, 0.003, 10)
    const printed = lettering(s === 1 ? 'R' : 'P')
    printed.emissive.setHex(0x8da1ac)
    add(
      yoke,
      'Wheel selector',
      new T.PlaneGeometry(0.011, 0.009),
      printed,
      0.112 * s,
      0.026,
      0.0521,
    )
    block(f.dark, [0.115 * s, 0.026, 0.025], [0.03, 0.021, 0.025], 0.004)
    for (let j = 0; j < 3; j++) {
      const px = (0.089 + j * 0.012) * s,
        py = 0.004 - 0.002 * j
      disk(f.seal, [px, py, 0.019], 0.0054, 0.011, 14)
      disk(j === 0 ? f.red : j === 1 ? f.dark : f.alloy, [px, py, 0.025], 0.0043, 0.006, 14)
    }
    const dial = [0.079 * s, -0.024, 0.019] as XYZ
    block(f.dark, [dial[0], dial[1], 0.004], [0.029, 0.031, 0.024], 0.008)
    disk(f.dark, dial, 0.013, 0.019, 22)
    disk(f.eye, [dial[0], dial[1], 0.029], 0.011, 0.005, 24)
    rim(f.red, [dial[0], dial[1], 0.032], 0.009, 0.0014, 18)
    block(f.alloy, [dial[0], dial[1] + 0.005, 0.033], [0.002, 0.009, 0.002])
    for (let j = 0; j < 10; j++) {
      const a = (j * PI) / 5
      disk(
        f.eye,
        [dial[0] + 0.012 * Math.cos(a), dial[1] + 0.012 * Math.sin(a), 0.023],
        0.0015,
        0.008,
        7,
      )
    }
  }
  block(f.seal, [0, 0.067, 0.012], [0.112, 0.011, 0.018], 0.003)
  for (let i = -7; i <= 7; i++)
    block(
      f.shift[7 - Math.abs(i)],
      [0.007 * i, 0.07 - 0.001 * Math.max(0, Math.abs(i) - 5), 0.021],
      [0.0055, 0.0041, 0.007],
      0.0006,
    )
  return (angle: number) => {
    yoke.rotation.z = angle * 0.458
  }
}

function instruments(g: T.Group, f: Trim) {
  const frame = local(g, 'Holographic rev band', [-0.56, 0.747, 0], 0.087)
  const optic = (u: number, v: number) => {
    const t = u * 2 - 1
    return V(0.209 * t, (v - 0.5) * 0.098 - 0.011 * t * t, 0.045 * t * t)
  }
  const hud = patch(frame, 'Projection', f.hud, 40, 8, optic)
  hud.renderOrder = 3
  const { block } = tools(g)
  block(f.seal, [-0.632, 0.632, 0], [0.045, 0.015, 0.173], 0.005, -0.12)
  block(f.led, [-0.624, 0.638, 0], [0.014, 0.002, 0.156])
  const tray = local(g, 'Dash unit', [-0.692, 0.54, 0], 0.234)
  const t = tools(tray)
  t.facet(
    f.suede,
    [
      [-0.33, -0.13],
      [-0.311, 0.012],
      [-0.135, 0.056],
      [0, 0.086],
      [0.135, 0.056],
      [0.311, 0.012],
      [0.33, -0.13],
      [0.174, -0.095],
      [0.096, -0.03],
      [-0.096, -0.03],
      [-0.174, -0.095],
    ],
    0,
    0.095,
    0.009,
  )
  t.facet(
    f.leather,
    [
      [-0.159, 0.045],
      [0, 0.083],
      [0.159, 0.045],
      [0.08, -0.051],
      [-0.08, -0.051],
    ],
    0.049,
    0.051,
    0.008,
  )
  for (const s of [1, -1]) {
    t.facet(
      f.dark,
      [
        [0.148, -0.009],
        [0.169, 0.018],
        [0.279, -0.012],
        [0.301, -0.044],
        [0.184, -0.071],
      ].map(([x, y]) => [x * s, y]),
      0.06,
      0.016,
      0.004,
    )
    for (let i = 0; i < 7; i++) {
      t.block(
        f.eye,
        [s * (0.18 + 0.014 * i), -0.026 - 0.001 * i, 0.069],
        [0.003, 0.029 + 0.002 * i, 0.009],
        0.001,
        0.45 * s,
      )
    }
    t.block(f.led, [0.216 * s, 0.022, 0.06], [0.143, 0.002, 0.004], 0.0009, -0.26 * s)
  }
}

function tub(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.vinyl, [-0.219, 0.154, 0], [1.567, 0.02, 0.721], 0.008)
  block(f.leather, [0.54, 0.404, 0], [0.073, 0.497, 0.705], 0.035)
  block(f.suede, [0.527, 0.755, 0], [0.066, 0.243, 0.396], 0.031)
  block(f.seal, [-0.949, 0.325, 0], [0.054, 0.358, 0.602], 0.009)
  for (const s of [1, -1]) {
    block(f.dark, [0.471, 0.506, s * 0.222], [0.09, 0.281, 0.154], 0.029)
    // Longitudinal rail with a faceted, floating cantilever over each thigh.
    const section = [
      [-0.893, 0.514, 0.158, 0.05],
      [-0.721, 0.588, 0.215, 0.082],
      [-0.493, 0.569, 0.284, 0.076],
      [-0.361, 0.55, 0.311, 0.07],
      [-0.215, 0.492, 0.32, 0.066],
      [-0.135, 0.442, 0.329, 0.069],
      [0.128, 0.392, 0.335, 0.081],
      [0.297, 0.407, 0.338, 0.076],
      [0.499, 0.495, 0.309, 0.083],
    ]
    const profile = [
      [0, 0.014],
      [0.13, 0.025],
      [0.8, 0.025],
      [1, 0.006],
      [1, -0.076],
      [0.32, -0.094],
      [0, -0.047],
      [0, 0.014],
    ]
    const rail = (u: number, k: number) => {
      const x = mix(-0.893, 0.499, u)
      const [w, y] = profile[k]
      return V(x, spline(section, x) + y, s * (spline(section, x, 2) + spline(section, x, 3) * w))
    }
    for (let i = 0; i < 7; i++) {
      patch(
        g,
        'Carbon flying buttress',
        i === 0 ? f.eye : i === 4 ? f.dark : f.suede,
        72,
        2,
        (u, v) => rail(u, i).lerp(rail(u, i + 1), v),
      )
    }
    sweep(g, 'Ambient light', f.led, 0.00187, (t) => rail(t, 1), 65)
    sweep(g, 'Alloy edging', f.alloy, 0.00251, (t) => rail(t, 2), 66)
    const lining = (u: number, v: number) => {
      const x = mix(-0.916, 0.511, u)
      return V(x, 0.158 + v * 0.31, s * (0.369 + 0.028 * v - 0.088 * (2 * u - 1) ** 4))
    }
    patch(g, 'Cockpit side lining', f.leather, 38, 11, lining)
    patch(g, 'Wrapped side cushion', f.cloth, 32, 9, (u, v) =>
      lining(0.324 + 0.476 * u, 0.27 + 0.4 * v).add(V(0, 0, -s * 0.009)),
    )
    sweep(g, 'Ambient channel', f.red, 0.00135, (t) =>
      lining(0.324 + 0.476 * t, 0.675).add(V(0, 0, -s * 0.008)),
    )
    const panel = local(g, 'Side controls', [-0.248, 0.512, s * 0.34], PI / 2 + 0.371)
    const toolsOnSide = tools(panel)
    toolsOnSide.block(f.eye, [0, 0, 0], [0.054, 0.182, 0.023], 0.009)
    toolsOnSide.block(f.seal, [0, 0, 0.009], [0.049, 0.171, 0.012], 0.003)
    for (let i = 0; i < 4; i++) {
      const y = 0.054 - i * 0.036
      toolsOnSide.block(i === 3 ? f.red : f.leather, [0, y, 0.019], [0.037, 0.029, 0.009], 0.004)
      toolsOnSide.block(f.led, [0, y - 0.009, 0.024], [0.021, 0.002, 0.002])
      toolsOnSide.block(f.eye, [0, y + 0.006, 0.024], [0.026, 0.009, 0.004])
    }
    const toggle = local(g, 'Mode dial', [-0.052, 0.458, s * 0.357], PI / 2 + 0.17)
    const tl = tools(toggle)
    tl.disk(f.dark, [0, 0, -0.008], 0.026, 0.025)
    tl.disk(f.eye, [0, 0, 0.01], 0.022, 0.014)
    tl.rim(f.led, [0, 0, 0.017], 0.017, 0.0011)
    tl.disk(f.seal, [0, 0, 0.017], 0.013, 0.004)
    tl.block(f.alloy, [0, 0.009, 0.019], [0.002, 0.008, 0.002])
    for (let j = 0; j < 5; j++)
      block(f.dark, [-0.834 + j * 0.049, 0.184, s * 0.098], [0.025, 0.006, 0.172], 0.002)
  }
  for (const s of [-1, 1]) {
    block(f.leather, [-0.844, 0.338, s * 0.216], [0.209, 0.353, 0.064], 0.013)
    block(f.vinyl, [-0.632, 0.17, s * 0.102], [0.612, 0.024, 0.191], 0.006)
    const rail = (u: number, v: number) =>
      V(-0.619 + 0.293 * u, 0.555 - u * 0.085 + 0.024 * v, s * (0.216 - 0.128 * u + 0.031 * v))
    patch(g, 'Knee shield', f.suede, 14, 3, rail)
    sweep(g, 'Knee shield trim', f.eye, 0.003, (t) => rail(t, 0))
  }
  const foot = local(g, 'Pedal box', [-0.788, 0.263, 0], 0.391)
  const tl = tools(foot)
  for (const s of [1, -1]) {
    const x = s * 0.077
    tl.block(f.seal, [x, 0, -0.056], [0.039, 0.153, 0.091], 0.004)
    tl.block(f.alloy, [x, 0, 0], [s > 0 ? 0.062 : 0.081, 0.136, 0.018], 0.009)
    tl.block(f.dark, [x, 0, 0.008], [s > 0 ? 0.052 : 0.071, 0.123, 0.005], 0.002)
    for (let j = -1; j <= 1; j++) tl.block(f.eye, [x + j * 0.015, 0, 0.011], [0.007, 0.099, 0.003])
  }
}

export function createCabin(body: T.Group, f: Finish) {
  const g = new T.Group()
  g.name = 'V12 • single-seater cockpit'
  body.add(g)
  const trim = panelTrim(f)
  tub(g, trim)
  instruments(g, trim)
  seat(g, trim)
  const steer = steering(g, trim)
  return { steer, setStyle: trim.setStyle, setRPM: trim.setRPM }
}
