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
  alloy.name = 'Mazda • bright satin'
  const vinyl = mat(0x242429, 0.075, 0.794)
  vinyl.name = 'Alcantara'
  const led = mat(0xff6012, 0.34, 0.245)
  led.name = 'Mazda • ambient light'
  led.emissiveIntensity = 0.885
  const leather = mat(0x191a1e, 0.138, 0.582)
  leather.name = 'Anthracite leather'
  const belt = mat(0x1d2128, 0.01, 0.742)
  belt.name = 'Mazda • webbing'
  const red = mat(0xd71c19, 0.129, 0.4)
  red.name = 'Mazda • stitching'
  const label = lettering('mazda')
  const ceramic = mat(0xe6e5db, 0.271, 0.292)
  ceramic.name = 'LM55 • pearl inlay'
  const trim = mat(0xdad9d6, 0.15, 0.499)
  trim.name = 'LM55 • steering wrap'
  const marking = lettering('MAZDASPEED')
  marking.name = 'Mazda • harness label'
  const setStyle = (style: Style) => {
    const cup = style === 'renown',
      gt = style === 'soul'
    bed.color.setHex(cup ? 0x22262a : gt ? 0x302125 : 0x26272b)
    cloth.color.setHex(cup ? 0x1e2120 : gt ? 0x1e1b1d : 0x35363b)
    led.color.setHex(cup ? 0xff8f23 : gt ? 0xff592e : 0x5ffdfd)
    led.emissive.copy(led.color)
    red.color.setHex(cup ? 0xfb4a03 : gt ? 0xc59256 : 0xbb0f18)
    belt.color.setHex(cup ? 0x106040 : gt ? 0xa50018 : 0x141721)
    ceramic.color.setHex(cup ? 0xdf5505 : gt ? 0x940917 : 0xe8e9ed)
    trim.color.setHex(cup ? 0x21231f : gt ? 0x291e23 : 0xe4dfd3)
    label.color.setHex(cup ? 0xff7921 : gt ? 0xffce9e : 0xe9eaf1)
    marking.color.setHex(cup ? 0xffebc8 : gt ? 0xf3dcaa : 0xafb4bc)
    display.set(style)
  }
  setStyle('plain')
  return {
    ...f,
    ceramic,
    trim,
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
    const ribs = cross * (0.009 - 0.002 * Math.cos(((t - 0.503) * PI) / 0.091) ** 8)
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

// The shoulder bolsters, anti-sub strap and knee roll belong to the same
// moulded shell. Its frame follows the slope of the outer carbon tub.
function seat(g: T.Group, f: Trim) {
  const shell = new T.Group()
  g.add(shell)
  shell.name = 'LM55 • bucket'
  shell.scale.set(1.062, 0.785, 1.014)
  shell.position.set(-0.47, 0.002, 0)
  bucket(shell, f, 0)
  const { block } = tools(g)
  for (const sign of [1, -1]) {
    const z = 0.137 * sign
    const rest = block(f.cloth, [0.007, 0.811, z], [0.163, 0.109, 0.067], 0.023)
    rest.rotation.y = -0.223 * sign
    const surround = block(f.suede, [0.022, 0.817, z + 0.027 * sign], [0.207, 0.148, 0.045], 0.014)
    surround.rotation.y = -0.152 * sign
    block(f.suede, [-0.235, 0.14, 0.207 * sign], [0.56, 0.03, 0.038], 0.008)
    block(f.eye, [-0.235, 0.156, 0.207 * sign], [0.545, 0.007, 0.029], 0.002)
  }
}

// Thin oval medallion with a separate polished rib for the winged M.
function badge(hub: T.Group, f: Trim) {
  const { disk, rim } = tools(hub)
  disk(f.seal, [0, 0, 0.035], 0.045, 0.014)
  rim(f.eye, [0, 0, 0.043], 0.046, 0.0018)
  disk(f.suede, [0, 0, 0.044], 0.038, 0.004)
  const arc = (t: number) => V(0.032 * Math.sin(2 * PI * t), 0.025 * Math.cos(2 * PI * t), 0.047)
  sweep(hub, 'Mazda • ellipse', f.alloy, 0.0024, arc, 51)
  for (const s of [-1, 1]) {
    const ridge = (t: number) => V(0.0303 * t * s, -0.01 + 0.023 * t ** 0.57, 0.048 + 0.001 * t)
    sweep(hub, 'Mazda • wing', f.alloy, 0.0022, ridge, 25)
    patch(hub, 'Wing bevel', f.alloy, 20, 4, (u, v) =>
      ridge(u).add(V(0, v * (0.0047 * Math.sin(PI * u) + 0.001), -0.002 * v)),
    )
  }
}

function steering(g: T.Group, f: Trim) {
  const frame = local(g, 'LM55 • steering column', [-0.656, 0.625, 0], 0.223)
  const shaft = tools(frame)
  shaft.disk(f.suede, [0, 0, -0.101], 0.058, 0.215)
  for (let i = 0; i < 5; i++)
    shaft.disk(i === 3 ? f.eye : f.dark, [0, 0, -0.061 - i * 0.006], 0.064, 0.003)
  shaft.disk(f.eye, [0, 0, -0.054], 0.064, 0.013)
  for (const s of [-1, 1]) {
    const port = shaft.disk(f.led, [0.06 * s, 0.015, -0.092], 0.005, 0.067, 13)
    port.rotation.y = s * 0.028
  }
  const hub = new T.Group()
  hub.name = 'LM55 • wheel'
  hub.userData.dynamic = true
  frame.add(hub)
  const { block, disk, rim, facet } = tools(hub)
  badge(hub, f)
  disk(f.suede, [0, 0, -0.005], 0.053, 0.088)
  disk(f.eye, [0, 0, 0.032], 0.054, 0.003)
  for (let i = 0; i < 6; i++) {
    const t = (i * PI) / 3
    const x = 0.05 * Math.sin(t),
      y = 0.05 * Math.cos(t)
    disk(f.alloy, [x, y, 0.036], 0.0024, 0.003, 8)
    disk(f.seal, [x, y, 0.0379], 0.0012, 0.001, 6)
  }
  // Closed rim with a gently flattened crown and a thumb rest at each side.
  const track = new T.CatmullRomCurve3(
    [
      [0, 0.108],
      [0.077, 0.107],
      [0.114, 0.098],
      [0.137, 0.076],
      [0.145, 0.036],
      [0.144, -0.043],
      [0.132, -0.08],
      [0.109, -0.103],
      [0.063, -0.114],
      [0, -0.115],
      [-0.063, -0.114],
      [-0.109, -0.103],
      [-0.132, -0.08],
      [-0.144, -0.043],
      [-0.145, 0.036],
      [-0.137, 0.076],
      [-0.114, 0.098],
      [-0.077, 0.107],
    ].map(([x, y]) => V(x, y, 0.002 + 0.008 * (x / 0.145) ** 2)),
    true,
  )
  const rw = (u: number, v: number, off = 0) => {
    const p = track.getPointAt(u),
      t = track.getTangentAt(u)
    const held = smooth(0.08, 0.134, Math.abs(p.x))
    const thumb = held * Math.exp(-(((p.y - 0.037) / 0.021) ** 2))
    const r = 0.0145 + held * 0.005 + 0.005 * thumb + off
    const h = 0.019 + held * 0.004 + off
    const c = Math.sign(Math.cos(v * 2 * PI)) * Math.abs(Math.cos(v * 2 * PI)) ** 0.732
    const s = Math.sign(Math.sin(v * 2 * PI)) * Math.abs(Math.sin(v * 2 * PI)) ** 0.732
    return p.add(V(-t.y * r * c, t.x * r * c, h * s))
  }
  patch(hub, 'Nappa wheel', f.trim, 112, 20, rw)
  for (const a of [0.219, 0.244])
    sweep(hub, 'Rim stitch', f.vinyl, 0.00061, (t) => rw(t, a, 0.00031), 125)
  for (const t of [0.0023, 0.9963])
    patch(hub, 'TDC band', f.red, 2, 22, (u, v) => rw(t + 0.0017 * u, v, 0.0006))
  for (const s of [1, -1]) {
    const side = (u: number) => (s > 0 ? u : 1 - u)
    patch(hub, 'Tactile insert', f.leather, 24, 14, (u, v) =>
      rw(side(0.203 + 0.103 * u), 0.389 + 0.38 * v, 0.00075),
    )
    sweep(hub, 'Thumb grip', f.dark, 0.0013, (u) => rw(side(0.203 + 0.103 * u), 0.391, 0.0015), 19)
    const reflect = (pts: number[][]) => pts.map(([x, y]) => [x * s, y])
    const spar = [
      [0.022, 0.03],
      [0.087, 0.042],
      [0.135, 0.025],
      [0.138, -0.022],
      [0.104, -0.043],
      [0.065, -0.033],
      [0.036, -0.038],
    ]
    facet(f.suede, reflect(spar), 0.002, 0.026, 0.004)
    facet(
      f.eye,
      reflect([
        [0.033, -0.017],
        [0.038, -0.037],
        [0.111, -0.094],
        [0.133, -0.065],
        [0.128, -0.019],
        [0.113, -0.034],
        [0.094, -0.057],
      ]),
      0.001,
      0.012,
      0.002,
    )
    facet(
      f.suede,
      reflect([
        [0.02, -0.042],
        [0.053, -0.026],
        [0.095, -0.107],
        [0.043, -0.105],
      ]),
      0,
      0.017,
      0.004,
    )
    facet(
      f.suede,
      reflect([
        [0.092, 0.017],
        [0.113, 0.003],
        [0.122, 0.073],
        [0.095, 0.095],
        [0.072, 0.039],
      ]),
      -0.043,
      0.006,
      0.003,
    )
    facet(
      f.eye,
      reflect([
        [0.116, 0.075],
        [0.123, 0.042],
        [0.112, 0.019],
        [0.108, 0.084],
      ]),
      -0.039,
      0.003,
      0.001,
    )
    block(f.dark, [s * 0.086, 0, -0.025], [0.043, 0.026, 0.053], 0.004)
    const shiftText = lettering(s > 0 ? '+' : '−')
    add(hub, 'Paddle', new T.PlaneGeometry(0.017, 0.017), shiftText, 0.103 * s, 0.063, -0.034)
    const cap = facet(
      f.eye,
      reflect([
        [0.061, 0.032],
        [0.079, 0.043],
        [0.122, 0.03],
        [0.123, -0.025],
        [0.109, -0.036],
        [0.065, -0.027],
      ]),
      0.018,
      0.008,
      0.003,
    )
    cap.name = 'LM55 • switch plate'
    for (const [j, [xx, yy]] of [
      [0.083, 0.021],
      [0.107, 0.012],
      [0.081, -0.009],
    ].entries()) {
      const x = xx * s
      disk(f.seal, [x, yy, 0.025], 0.011, 0.008)
      disk(j === 0 ? f.red : f.dark, [x, yy, 0.031], 0.008, 0.006)
      rim(j === 0 ? f.eye : f.alloy, [x, yy, 0.032], 0.0088, 0.0009)
      const decal = lettering([s > 0 ? 'P' : 'R', s > 0 ? 'B' : 'L', s > 0 ? '−' : '+'][j])
      decal.emissive.setHex(0x839191)
      add(hub, 'Button cap', new T.PlaneGeometry(0.01, 0.011), decal, x, yy, 0.0342)
    }
    disk(f.dark, [0.111 * s, -0.019, 0.026], 0.014, 0.009)
    disk(f.eye, [0.111 * s, -0.019, 0.033], 0.012, 0.009, 15)
    rim(f.red, [0.111 * s, -0.019, 0.038], 0.0093, 0.001, 20)
    block(f.alloy, [0.111 * s, -0.016, 0.039], [0.0022, 0.011, 0.002])
    for (let j = 0; j < 9; j++) {
      const a = (2 * PI * j) / 9
      disk(
        f.dark,
        [s * 0.111 + 0.0107 * Math.cos(a), -0.019 + 0.0107 * Math.sin(a), 0.036],
        0.0013,
        0.003,
        7,
      )
    }
  }
  block(f.suede, [0, -0.076, 0.005], [0.102, 0.045, 0.033], 0.009)
  block(f.eye, [0, -0.076, 0.023], [0.094, 0.033, 0.006], 0.003)
  block(f.seal, [0, -0.076, 0.025], [0.09, 0.03, 0.005], 0.003)
  add(hub, 'Mode screen', new T.PlaneGeometry(0.085, 0.024), f.screen, 0, -0.076, 0.028)
  block(f.seal, [0, 0.107, 0.014], [0.11, 0.024, 0.024], 0.01)
  block(f.eye, [0, 0.107, 0.024], [0.098, 0.015, 0.008], 0.003)
  block(f.dark, [0, 0.107, 0.028], [0.094, 0.012, 0.004], 0.002)
  for (let i = 0; i < 12; i++)
    block(f.shift[i], [(i - 5.5) * 0.0075, 0.107, 0.031], [0.0059, 0.0038, 0.003], 0.0007)
  return (angle: number) => {
    hub.rotation.z = angle * 0.776
  }
}

function instruments(g: T.Group, f: Trim) {
  const frame = local(g, 'Laminated instrument lens', [-0.804, 0.832, 0], 0.077)
  const hud = patch(frame, 'Light projection', f.hud, 35, 6, (u, v) => {
    const s = u * 2 - 1
    return V(0.154 * s, 0.077 * (v - 0.5), 0.014 * s * s)
  })
  hud.renderOrder = 3
  const { block } = tools(g)
  const tray = (u: number, v: number) => {
    const d = Math.abs(2 * v - 1)
    return V(
      -1.045 + 0.286 * u + 0.036 * d,
      0.712 - 0.028 * u - 0.024 * d * d + (0.006 + 0.009 * d ** 2) * Math.sin(PI * u),
      0.393 * (2 * v - 1),
    )
  }
  patch(g, 'Carbon IP', f.suede, 14, 21, tray)
  patch(g, 'Dash roll', f.suede, 32, 9, (u, v) => {
    const p = tray(1, u)
    return p.add(V(0.017 * Math.sin(PI * v), -0.077 * v, 0))
  })
  patch(g, 'Lower dash', f.leather, 9, 15, (u, v) => tray(u, v).add(V(0, -0.077, 0)))
  const top = (u: number, v: number) => {
    const x = mix(-1.016, -0.73, u)
    const z = (v * 2 - 1) * mix(0.069, 0.123, u)
    const t = Math.abs(v * 2 - 1)
    return V(x, 0.706 + 0.033 * Math.sin(0.9 * PI * u) - 0.017 * u - 0.064 * t * t, z)
  }
  patch(g, 'Ceramic hood', f.ceramic, 23, 24, top)
  patch(g, 'Projector module', f.seal, 23, 11, (u, v) =>
    top(1, u).add(V(0.006 * Math.sin(PI * v), -0.106 * v, 0)),
  )
  for (const s of [1, -1]) {
    sweep(g, 'Hood lip', f.eye, 0.002, (v) => top(v, s > 0 ? 1 : 0))
    block(f.dark, [-0.821, 0.56, 0.193 * s], [0.192, 0.166, 0.281], 0.033)
    for (let i = 0; i < 7; i++)
      block(f.eye, [-0.721, 0.57, 0.223 * s + 0.017 * (i - 3)], [0.006, 0.058, 0.005], 0.002)
  }
  const lens = (u: number, v: number) => top(0.26 + 0.35 * u, 0.217 + 0.566 * v).add(V(0, 0.002, 0))
  patch(g, 'Head-up projector', f.dark, 16, 14, lens)
  sweep(g, 'Laser', f.led, 0.00115, (t) => lens(0.521, t).add(V(0, 0.0007, 0)), 31)
}

function tub(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.leather, [-0.437, 0.138, 0], [1.219, 0.021, 0.773], 0.006)
  block(f.suede, [0.147, 0.397, 0], [0.049, 0.528, 0.722], 0.012)
  block(f.vinyl, [0.147, 0.777, 0], [0.054, 0.269, 0.424], 0.014)
  block(f.seal, [-1.027, 0.439, 0], [0.042, 0.54, 0.647], 0.013)
  for (const s of [-1, 1]) {
    const h = (u: number, v: number) => {
      const x = mix(-1.028, 0.146, u)
      const cap = 0.66 + 0.068 * smooth(0.26, 0.65, u)
      const z = 0.404 - 0.071 * (2 * u - 1) ** 4
      return V(x, mix(0.152, cap, v), s * (z - 0.009 * Math.cos(2 * PI * v)))
    }
    patch(g, 'Tub lining', f.suede, 28, 8, h)
    const cut = (u: number, v: number) => {
      const a = 0.627 - 0.064 * Math.sin(PI * u)
      return h(u, mix(a, 0.963, v)).add(V(0, 0, -s * (0.014 + 0.047 * Math.sin(PI * v) ** 0.8)))
    }
    patch(g, 'Monocoque trim', f.ceramic, 29, 12, cut)
    for (const v of [0, 1]) sweep(g, 'Pinstripe', f.eye, 0.003, (t) => cut(t, v))
    const rest = (u: number, v: number) => {
      const x = mix(-0.885, 0.105, u)
      const y = 0.367 + 0.163 * (u * 2 - 1) ** 2
      return V(x, y + 0.066 * v, s * (0.277 + 0.132 * v))
    }
    patch(g, 'Console', f.suede, 24, 3, rest)
    patch(g, 'Console return', f.vinyl, 26, 3, (u, v) =>
      rest(u, 0).add(V(0, -0.152 * v, -s * 0.025 * v)),
    )
    sweep(g, 'Armrest welt', f.alloy, 0.0024, (t) => rest(t, 0.046), 49)
    for (let j = 0; j < 3; j++) {
      const [u0, v0] = [
        [0.642, 0.175],
        [0.685, 0.175],
        [0.662, 0.399],
      ][j]
      patch(g, 'Check', j === 0 ? f.red : j === 1 ? f.seal : f.eye, 6, 5, (u, v) =>
        cut(u0 + 0.043 * u + 0.011 * v, v0 + 0.22 * v).add(V(0, 0, -s * 0.002)),
      )
    }
    // Suspended bank of toggles and a knurled bias control.
    const bank = local(g, 'Ancillary controls', [-0.411, 0.416, 0.327 * s], PI / 2 + 0.055)
    const b = tools(bank)
    b.block(f.eye, [0, 0, 0], [0.073, 0.212, 0.035], 0.007)
    b.block(f.suede, [0, 0, 0.016], [0.065, 0.207, 0.018], 0.006)
    for (let i = 0; i < 4; i++) {
      const y = i * 0.033 - 0.085
      b.block(f.seal, [0, y, 0.023], [0.047, 0.028, 0.012], 0.004)
      b.block(i === 3 ? f.red : f.eye, [0, y + 0.001, 0.031], [0.036, 0.017, 0.008], 0.003)
      b.block(f.led, [0, y + 0.004, 0.035], [0.022, 0.0017, 0.002], 0.0004)
    }
    b.disk(f.dark, [0, 0.065, 0.026], 0.029, 0.005)
    b.disk(f.eye, [0, 0.065, 0.041], 0.023, 0.024, 20)
    b.rim(f.led, [0, 0.065, 0.054], 0.019, 0.0013)
    b.disk(f.dark, [0, 0.065, 0.054], 0.015, 0.003, 20)
    b.block(f.alloy, [0, 0.073, 0.056], [0.0017, 0.012, 0.002])
    block(f.dark, [-0.826, 0.36, s * 0.251], [0.268, 0.271, 0.076], 0.032)
    block(f.vinyl, [-0.842, 0.159, s * 0.119], [0.368, 0.021, 0.211], 0.009)
    oval(g, 'Knee rest', f.leather, V(-0.706, 0.488, 0.215 * s), 0.166, 0.11, 0.036, 22)
  }
  const p = local(g, 'Pedal box', [-0.953, 0.278, 0], 0.321)
  const lower = tools(p)
  for (const s of [1, -1]) {
    const x = 0.074 * s
    lower.block(f.seal, [x, 0.024, -0.043], [0.036, 0.172, 0.073], 0.006)
    lower.block(f.alloy, [x, 0.007, 0], [s > 0 ? 0.067 : 0.074, 0.133, 0.015], 0.007)
    lower.block(f.leather, [x, 0.007, 0.009], [s > 0 ? 0.057 : 0.064, 0.12, 0.005], 0.002)
    for (let j = -1; j <= 1; j++)
      lower.block(f.eye, [x + 0.015 * j, 0.007, 0.012], [0.006, 0.099, 0.002])
  }
}

export function createCabin(body: T.Group, f: Finish) {
  const cockpit = new T.Group()
  body.add(cockpit)
  cockpit.name = 'Mazda LM55 • cockpit'
  const trim = panelTrim(f)
  tub(cockpit, trim)
  instruments(cockpit, trim)
  seat(cockpit, trim)
  const steer = steering(cockpit, trim)
  return { steer, setStyle: trim.setStyle, setRPM: trim.setRPM }
}
