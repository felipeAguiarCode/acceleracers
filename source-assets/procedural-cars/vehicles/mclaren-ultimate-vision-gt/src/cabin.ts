import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  bell,
  tex,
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

import { yokeMap, carbonTrim, perforated, telemetry } from './display'
import type { Style } from './car'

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

function panelTrim(f: Finish) {
  const display = telemetry()
  function trim(name: string, c: number, m = 0.15, r = 0.42) {
    const a = mat(c, m, r)
    a.name = 'McLaren • ' + name
    return a
  }
  const vinyl = trim('vinyl', 0x101214, 0.06, 0.53)
  const cloth = trim('Alcantara', 0x333637, 0.14, 0.73)
  const eye = trim('titanium', 0x5d636e, 0.88, 0.284)
  const alloy = trim('machined aluminum', 0xb6bec9, 0.86, 0.229)
  const rail = trim('ceramic inlay', 0xedeae7, 0.24, 0.332)
  const pipe = trim('piping', 0xe67101, 0.12, 0.346)
  const light = trim('light guide', 0x70baff, 0.1, 0.3)
  light.emissiveIntensity = 1.38
  const red = trim('ignition', 0xe5100c, 0.21, 0.24)
  red.emissive.setHex(0xb00006)
  red.emissiveIntensity = 0.25
  const green = trim('mode', 0x10a161)
  const yellow = trim('flash', 0xd2d724)
  const grip = perforated()
  grip.color.setHex(0x282c32)
  grip.name = 'McLaren • grip'
  grip.map!.repeat.set(12, 4)
  const cushion = perforated()
  cushion.name = 'McLaren • saddle'
  cushion.map!.repeat.set(24, 9)
  const suede = carbonTrim()
  const plate = suede.clone()
  plate.name = 'McLaren • control plate'
  plate.map = suede.map!.clone()
  plate.map.repeat.set(20, 20)
  plate.map.needsUpdate = true
  const setStyle = (style: Style) => {
    const sport = style === 'gulf',
      track = style === 'noir'
    pipe.color.setHex(sport ? 0xf64d06 : track ? 0xfb0e26 : 0xfe8705)
    rail.color.setHex(sport ? 0x81c6ef : track ? 0x314ac5 : 0xf0efef)
    light.color.setHex(sport ? 0x58d3ff : track ? 0xed1534 : 0x707dff)
    light.emissive.copy(light.color)
    cushion.color.setHex(sport ? 0x284361 : track ? 0x1b1e26 : 0x41454c)
    cloth.color.setHex(sport ? 0x182b39 : track ? 0x21181c : 0x2a2d31)
    display.set(style)
  }
  setStyle('plain')
  return {
    ...f,
    vinyl,
    cloth,
    eye,
    alloy,
    rail,
    pipe,
    light,
    red,
    green,
    yellow,
    grip,
    cushion,
    suede,
    plate,
    setStyle,
    hud: display.hud,
    setRPM: display.setRPM,
  }
}

function steering(g: T.Group, f: Trim) {
  const base = local(g, 'Column', [-1.242, 0.493, 0], 0.305)
  const shaft = tools(base)
  shaft.block(f.suede, [0, 0, -0.179], [0.107, 0.105, 0.232], 0.044)
  shaft.block(f.rail, [0, 0.049, -0.176], [0.046, 0.008, 0.234], 0.003)
  shaft.block(f.vinyl, [0, 0.053, -0.176], [0.023, 0.003, 0.234], 0.001)
  shaft.block(f.light, [0, 0.056, -0.176], [0.011, 0.003, 0.234], 0.001)
  shaft.disk(f.dark, [0, 0, -0.061], 0.053, 0.022)
  shaft.disk(f.red, [0, 0, -0.048], 0.055, 0.017)
  shaft.rim(f.eye, [0, 0, -0.055], 0.053, 0.0025, 40)
  shaft.rim(f.alloy, [0, 0, -0.036], 0.048, 0.0018, 40)
  const hub = new T.Group()
  hub.name = 'McLaren • steering'
  hub.userData.dynamic = true
  base.add(hub)
  const { disk, block, rim, facet } = tools(hub)
  disk(f.suede, [0, 0, -0.025], 0.051, 0.036)
  const outline = [
    [0, -0.093],
    [0.081, -0.093],
    [0.11, -0.081],
    [0.105, -0.064],
    [0.092, -0.051],
    [0.092, -0.031],
    [0.099, -0.022],
    [0.126, -0.014],
    [0.132, 0.013],
    [0.109, 0.021],
    [0.102, 0.028],
    [0.102, 0.045],
    [0.112, 0.052],
    [0.126, 0.061],
    [0.131, 0.093],
    [0.094, 0.103],
    [0.081, 0.102],
    [0.058, 0.068],
    [0.049, 0.063],
    [0, 0.063],
  ]
  const outlineFull = [
    ...outline,
    ...outline
      .slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x, y]),
  ]
  facet(f.eye, outlineFull, -0.004, 0.022, 0.004)
  facet(f.plate, outlineFull, 0.009, 0.009, 0.0024)
  const saddle = [
    [0, 0.059],
    [0.066, 0.059],
    [0.064, 0.024],
    [0.058, 0.012],
    [0.043, 0.004],
    [0, 0.001],
  ]
  facet(
    f.suede,
    [
      ...saddle,
      ...saddle
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ],
    0.018,
    0.012,
    0.003,
  )
  add(hub, 'Station marks', new T.PlaneGeometry(0.256, 0.256), yokeMap(), 0, 0, 0.0161)
  const face = (x: number, y: number, z: number, r: number, m: T.Material) => {
    disk(f.dark, [x, y, z], r + 0.003, 0.005, 24)
    rim(f.eye, [x, y, z + 0.0026], r + 0.0014, 0.0014)
    disk(m, [x, y, z + 0.0044], r, 0.004, 24)
    oval(hub, 'Dome', m, V(x, y, z + 0.0062), r, r, 0.002, 14)
  }
  const socket = (x: number, y: number) => {
    disk(f.alloy, [x, y, 0.0167], 0.0038, 0.0028, 12)
    disk(f.dark, [x, y, 0.0183], 0.00165, 0.00056, 6)
  }
  for (const s of [-1, 1]) {
    const x = 0.03 * s,
      y = 0.032
    disk(f.seal, [x, y, 0.025], 0.027, 0.006, 32)
    rim(f.alloy, [x, y, 0.031], 0.0233, 0.002, 34)
    disk(f.vinyl, [x, y, 0.03], 0.0215, 0.006, 36)
    add(hub, 'Mode dial', new T.PlaneGeometry(0.048, 0.044), dialMap(s), x, y, 0.0333)
    const angle = -0.32 * s
    block(f.alloy, [x, y, 0.037], [0.007, 0.023, 0.008], 0.002, angle)
    block(f.eye, [x, y, 0.041], [0.006, 0.019, 0.003], 0.001, angle)
    block(f.rail, [x + 0.003 * s, y + 0.009, 0.043], [0.002, 0.004, 0.001], 0, angle)
    face(0.101 * s, 0.079, 0.017, 0.0083, f.green)
    face(0.073 * s, 0.011, 0.017, 0.0063, s < 0 ? f.yellow : f.green)
    face(0.075 * s, -0.006, 0.017, 0.0058, s > 0 ? f.red : f.dark)
    if (s < 0) disk(f.alloy, [-0.075, -0.006, 0.029], 0.0028, 0.015, 11).rotation.x = 0.58
    face(0.025 * s, -0.016, 0.017, 0.0078, f.vinyl)
    socket(0.098 * s, -0.006)
    socket(0.077 * s, -0.079)
    const mirrored = (pts: number[][]) => pts.map(([a, b]) => [a * s, b])
    facet(
      f.eye,
      mirrored([
        [0.079, 0.022],
        [0.083, 0.077],
        [0.125, 0.072],
        [0.126, 0.035],
        [0.098, 0.002],
        [0.08, -0.008],
      ]),
      -0.042,
      0.007,
    )
    facet(
      f.alloy,
      mirrored([
        [0.097, 0.037],
        [0.101, 0.066],
        [0.119, 0.062],
        [0.117, 0.029],
        [0.109, 0.022],
      ]),
      -0.036,
      0.004,
    )
    block(f.vinyl, [0.081 * s, 0.018, -0.025], [0.021, 0.021, 0.034], 0.004)
    block(f.eye, [0.114 * s, 0.002, 0.001], [0.048, 0.028, 0.028], 0.008)
    const path = new T.CatmullRomCurve3(
      [
        [0.092, 0.081, 0],
        [0.125, 0.078, 0.002],
        [0.143, 0.052, 0.007],
        [0.149, 0.007, 0.011],
        [0.146, -0.039, 0.005],
        [0.129, -0.07, -0.002],
        [0.095, -0.078, -0.003],
      ].map(([a, b, c]) => V(a * s, b, c)),
    )
    const grip = (u: number, v: number) => {
      const p = path.getPointAt(u),
        t = path.getTangentAt(u)
      const w = 0.016 + 0.005 * bell(u, 0.38, 0.12) + 0.002 * bell(u, 0.64, 0.14)
      const a = w * Math.cos(v * 2 * PI)
      return p.add(V(-t.y * a, t.x * a, 0.023 * Math.sin(v * 2 * PI)))
    }
    patch(hub, 'Grip', f.grip, 56, 20, grip)
    sweep(hub, 'Seam', f.vinyl, 0.001, (t) => grip(t, 0.386), 36)
    sweep(hub, 'Bonding stitch', f.pipe, 0.00055, (t) => grip(t, 0.408), 37)
  }
  face(0.055, -0.054, 0.018, 0.014, f.red)
  rim(f.red, [0.055, -0.054, 0.026], 0.014, 0.0012)
  face(-0.055, -0.054, 0.018, 0.012, f.vinyl)
  face(-0.031, -0.067, 0.018, 0.007, f.vinyl)
  const starter = mat(0x420302, 0.07, 0.6)
  starter.name = 'McLaren • ignition label'
  starter.alphaTest = 0.33
  starter.map = tex(128, 128, (c) => {
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.font = '700 25px Arial'
    c.fillText('START', 64, 60)
    c.fillText('STOP', 64, 89)
  })
  add(hub, 'Start stop', new T.PlaneGeometry(0.024, 0.024), starter, 0.055, -0.054, 0.0264)
  return (angle: number) => {
    hub.rotation.z = angle * 0.812
  }
}

function dialMap(s: number) {
  const m = mat(0xdde2ea, 0.12, 0.39)
  m.alphaTest = 0.46
  m.name = s < 0 ? 'Handling' : 'Powertrain'
  m.map = tex(192, 176, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '700 23px Arial'
    c.fillStyle = '#fff'
    c.fillText(s < 0 ? 'H' : 'P', 96, 30)
    c.font = '700 18px Arial'
    for (const [x, y, t] of [
      [-54, 16, 'N'],
      [0, 58, 'S'],
      [54, 16, 'T'],
    ] as const)
      c.fillText(t, 96 + x, 88 + y)
  })
  return m
}

// Prone pilot support. At each station, the width and rise of the flanks
// vary independently of the longitudinal chest-to-pelvis contour.
const BACKBONE = [
  [-0.817, 0.333, 0.062, 0.014],
  [-0.779, 0.395, 0.111, 0.039],
  [-0.724, 0.457, 0.146, 0.072],
  [-0.615, 0.488, 0.159, 0.067],
  [-0.489, 0.485, 0.158, 0.063],
  [-0.355, 0.466, 0.128, 0.035],
  [-0.204, 0.447, 0.095, 0.008],
  [-0.068, 0.442, 0.095, 0.019],
  [0.046, 0.463, 0.114, 0.022],
  [0.216, 0.535, 0.139, 0.047],
  [0.336, 0.629, 0.143, 0.057],
  [0.394, 0.638, 0.119, 0.045],
  [0.424, 0.58, 0.105, 0.035],
]
function saddle(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const edge = (u: number, v: number, undercut = 0) => {
    const x = u * 1.241 - 0.817
    const w = spline(BACKBONE, x, 2)
    const a = Math.abs(v)
    const roll = spline(BACKBONE, x, 3) * smooth(0.408, 0.915, a) - 0.024 * smooth(0.915, 1, a)
    const ribs =
      0.0014 * Math.cos((PI * x) / 0.043) ** 16 * smooth(0.01, 0.258, u) * smooth(0.75, 0.43, u)
    const y = spline(BACKBONE, x, 1) + roll - ribs
    return V(x, mix(y, 0.205, undercut), w * v * (1 - 0.32 * undercut))
  }
  patch(g, 'Prone platform', f.vinyl, 88, 22, (u, v) => edge(u, 2 * v - 1), true)
  // Individual ribs rise from the central support, allowing the pad to
  // compress around the driver's sternum without a hard edge.
  const pad = (a: number, b: number, h: number) => (u: number, v: number) => {
    const t = mix(a, b, u)
    const k = (v - 0.5) * 1.424
    const crown = Math.pow(Math.max(0, Math.sin(PI * u) * Math.sin(PI * v)), 0.543)
    return edge(t, k).add(V(0, 0.002 + h * crown, 0))
  }
  for (let i = 0; i < 6; i++) {
    const t = 0.051 + i * 0.065
    patch(g, 'Ribbed chest cushion', f.cushion, 9, 18, pad(t, t + 0.061, 0.019), true)
  }
  for (let i = 0; i < 5; i++) {
    const t = 0.451 + i * 0.068
    patch(g, 'Waist cushion', f.cushion, 9, 18, pad(t, t + 0.064, 0.012), true)
  }
  const hip = pad(0.793, 0.983, 0.023)
  patch(g, 'Hip support', f.cushion, 22, 21, hip, true)
  patch(g, 'Upper cushion', f.cushion, 7, 19, pad(0.003, 0.046, 0.014), true)

  for (const s of [-1, 1]) {
    const end = s > 0 ? 1 : 0
    const latch = local(g, 'Lateral belt lock', [-0.286, 0.36, 0.166 * s], 1.132)
    const gear = tools(latch)
    gear.block(f.vinyl, [0, 0, -0.022], [0.068, 0.151, 0.089], 0.011)
    gear.block(f.eye, [0, 0, 0.022], [0.055, 0.134, 0.013], 0.008)
    gear.block(f.seal, [0, 0.027, 0.027], [0.043, 0.051, 0.017], 0.005)
    gear.block(f.red, [0, 0.021, 0.035], [0.034, 0.03, 0.007], 0.003)
    gear.block(f.rail, [0, 0.022, 0.039], [0.023, 0.003, 0.002])
    gear.disk(f.seal, [0, -0.032, 0.031], 0.021, 0.007)
    gear.disk(f.alloy, [0, -0.032, 0.037], 0.016, 0.013, 18)
    gear.disk(f.vinyl, [0, -0.032, 0.043], 0.012, 0.005)
    gear.rim(f.pipe, [0, -0.032, 0.044], 0.012, 0.001)
    gear.block(f.rail, [0.004, -0.026, 0.046], [0.002, 0.009, 0.001], 0, -0.595)
    block(f.eye, [-0.286, 0.261, 0.155 * s], [0.121, 0.148, 0.056], 0.012)
    const feeder = (u: number, v: number) => {
      const x = mix(-0.66, -0.331, u)
      return V(
        x,
        0.293 + 0.032 * Math.sin(PI * u) + v * 0.033,
        s * (0.239 - 0.06 * u + 0.009 * Math.sin(PI * v)),
      )
    }
    patch(g, 'Safety webbing', f.vinyl, 28, 5, feeder)
    for (const v of [0.145, 0.868])
      sweep(g, 'Web binding', f.pipe, 0.00092, (u) => feeder(u, v), 24)
    block(f.eye, [-0.647, 0.304, 0.218 * s], [0.061, 0.079, 0.062], 0.012)
    block(f.dark, [-0.631, 0.315, 0.241 * s], [0.036, 0.051, 0.03], 0.004)

    patch(g, 'Frame cap', f.suede, 17, 5, (u, v) => edge(end, 2 * u - 1, v))
    patch(g, 'Central carbon shell', f.suede, 59, 5, (u, v) => edge(u, s, v), s < 0)
    sweep(g, 'Cushion welt', f.pipe, 0.0019, (t) => edge(t, s * 0.72), 65)
    sweep(g, 'Saddle trim', f.rail, 0.0044, (t) => edge(t, s, 0.086), 65)
    patch(
      g,
      'Chest bolster',
      f.cloth,
      74,
      5,
      (u, v) => edge(0.011 + u * 0.98, s * mix(0.72, 0.997, v)).add(V(0, 0.002, 0)),
      s > 0,
    )
    const leg = (u: number, v: number) => {
      const x = mix(-0.299, 0.45, u)
      const peak = bell(x, 0.264, 0.211)
      const z = s * (0.217 - 0.043 * peak + 0.066 * v)
      const y = 0.254 + 0.065 * peak + 0.027 * v * v + 0.085 * (2 * u - 1) ** 4
      return V(x, y, z)
    }
    patch(g, 'Knee pad', f.cushion, 32, 12, (u, v) => leg(u, v * 2 - 1), s > 0)
    for (const side of [-1, 1]) {
      patch(g, 'Knee flange', f.vinyl, 26, 5, (u, v) =>
        leg(u, side).lerp(V(mix(-0.299, 0.45, u), 0.177, s * (0.19 + 0.048 * side)), v),
      )
      patch(g, 'Knee ends', f.vinyl, 16, 4, (u, v) =>
        leg(0.5 + side * 0.5, 2 * u - 1).add(V(0, -v * 0.22, 0)),
      )
      sweep(g, 'Knee piping', f.pipe, 0.0016, (t) => leg(t, side), 26)
    }
    const rail = (u: number, v: number) => {
      const x = mix(-1.567, -0.71, u)
      const y = 0.214 + 0.199 * (1 - smooth(-1.56, -1.17, x))
      const w = 0.036 + 0.008 * bell(x, -0.71, 0.138)
      return V(x, y + 0.003 * Math.sin(PI * v), s * (w + v * 0.015))
    }
    patch(g, 'Forward rails', f.rail, 39, 5, rail, s > 0)
    patch(g, 'Footwell', f.suede, 39, 9, (u, v) =>
      rail(u, 0.5).add(V(0, -0.006 + 0.087 * v ** 3, s * mix(-0.046, 0.178, v))),
    )
    patch(g, 'Rail shadow', f.vinyl, 39, 3, (u, v) => rail(u, 1).add(V(0, -v * 0.008, 0)))
    sweep(g, 'Stiffener', f.eye, 0.007, (t) => rail(t, 0.065).add(V(0, -0.008, 0)), 41)
    for (let i = 0; i < 4; i++) {
      const x = -0.693 + 0.278 * i,
        z = 0.109 * s
      block(f.eye, [x, 0.214, z], [0.049, 0.057, 0.115], 0.009)
      block(f.alloy, [x, 0.238, z * 1.295], [0.031, 0.014, 0.029], 0.004)
      oval(g, 'Fastener', f.vinyl, V(x, 0.246, z * 1.295), 0.008, 0.003, 0.008, 9)
    }
  }
  const label = mat(0xffffff, 0.25, 0.39)
  label.alphaTest = 0.4
  label.name = 'McLaren • saddle badge'
  label.map = tex(512, 128, (c) => {
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = 'italic 900 98px Arial'
    c.fillText('McLaren', 256, 96, 476)
  })
  patch(g, 'Embroidered badge', label, 24, 10, (u, v) =>
    hip(0.493 + v * 0.164, 0.519 + 0.895 * (u - 0.5)).add(V(0, 0.002, 0)),
  )
}

function frame(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.seal, [-0.553, 0.183, 0], [2.037, 0.022, 0.53], 0.008)
  block(f.suede, [0.427, 0.316, 0], [0.031, 0.289, 0.513], 0.011)
  block(f.suede, [-1.535, 0.329, 0], [0.055, 0.309, 0.456], 0.018)
  block(f.vinyl, [-1.537, 0.474, 0], [0.081, 0.043, 0.328], 0.021)
  for (const s of [-1, 1]) {
    const skin = (u: number, v: number) => {
      const x = mix(-1.538, 0.44, u)
      const z = 0.218 + 0.14 * Math.sin(u * PI) ** 0.77
      const y = 0.194 + v * (0.25 + 0.022 * Math.sin(PI * u))
      return V(x, y, s * (z - 0.035 * Math.cos(v * PI) - 0.052 * smooth(0.03, 0.51, v)))
    }
    patch(g, 'Sidewall', f.suede, 48, 12, skin)
    const edge = (u: number, v: number) =>
      skin(u, 0.916 + 0.081 * v).add(V(0, 0, -s * (0.012 + 0.003 * Math.cos(v * PI))))
    patch(g, 'Coaming', f.cloth, 47, 6, edge)
    sweep(g, 'Highlight', f.rail, 0.003, (t) => edge(t, 0.105), 46)
    const bar = local(g, 'Isolator', [-1.413, 0.427, 0.237 * s], 0.153)
    const { disk, rim, facet } = tools(bar)
    disk(f.seal, [0, 0, -0.019], 0.023, 0.043)
    disk(f.eye, [0, 0, 0.005], 0.018, 0.014)
    disk(f.red, [0, 0, 0.014], 0.01, 0.011)
    rim(f.alloy, [0, 0, 0.011], 0.014, 0.002)
    facet(
      f.red,
      [
        [0.006, 0.014],
        [-0.004, 0.014],
        [-0.017, -0.006],
        [-0.014, -0.039],
        [0.009, -0.038],
        [0.013, -0.016],
      ],
      0.018,
      0.008,
      0.002,
    )
    const side = (u: number, v: number) => {
      const x = -1.116 + u * 1.359
      const r = 0.262 + 0.036 * Math.sin(PI * u)
      return V(x, 0.27 + 0.118 * (2 * u - 1) ** 2 + 0.014 * v, s * (r + 0.047 * (v - 0.5)))
    }
    patch(g, 'Arm rest', f.cloth, 31, 5, side)
    patch(g, 'Stitched insert', f.pipe, 33, 3, (u, v) =>
      side(u, 0.034 + 0.089 * v).add(V(0, 0.001, 0)),
    )
    patch(g, 'Scuff panel', f.suede, 31, 5, (u, v) =>
      side(u, 0).add(V(0, -0.106 * v, -s * 0.037 * v)),
    )
    for (let i = 0; i < 6; i++) {
      const x = -1.468 + 0.026 * i
      block(f.eye, [x, 0.316, 0.189 * s], [0.008, 0.008, 0.096], 0.003, -0.127)
    }
  }
  const lens = local(g, 'Head-up display', [-1.283, 0.678, 0], 0.294)
  const screen = patch(lens, 'Tachometer projection', f.hud, 34, 5, (u, v) => {
    const a = 2 * u - 1
    return V(0.128 * a, 0.096 * (v - 0.5) - 0.006 * a * a, 0.015 * a * a)
  })
  screen.renderOrder = 3
}

export function createCabin(body: T.Group, f: Finish) {
  const cockpit = new T.Group()
  cockpit.name = 'McLaren • cockpit'
  body.add(cockpit)
  const trim = panelTrim(f)
  frame(cockpit, trim)
  saddle(cockpit, trim)
  const steer = steering(cockpit, trim)
  return { steer, setRPM: trim.setRPM, setStyle: trim.setStyle }
}
