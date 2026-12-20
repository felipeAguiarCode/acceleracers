import type { Style } from './car'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  patch,
  PI,
  spline,
  sweep,
  tex,
  trace,
  V,
  type XYZ,
  type Finish,
} from './geometry'

function tools(g: T.Group) {
  function block(m: T.Material, c: XYZ, size: XYZ, r = 0, tilt = 0) {
    const geo = r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size)
    const o = add(g, 'Trim', geo, m, ...c)
    o.rotation.z = tilt
    return o
  }
  function line(m: T.Material, r: number, pts: XYZ[], n = 9) {
    return trace(
      g,
      'Details',
      m,
      r,
      pts.map((p) => V(...p)),
      6,
      false,
      n,
    )
  }
  function disk(m: T.Material, c: XYZ, r: number, depth: number, steps = 20) {
    return add(g, 'Dial', new T.CylinderGeometry(r, r, depth, steps).rotateX(PI / 2), m, ...c)
  }
  function ring(m: T.Material, c: XYZ, r: number, tube: number, n = 32) {
    return add(g, 'Rim', new T.TorusGeometry(r, tube, 6, n), m, ...c)
  }
  return { block, line, disk, ring }
}

const silver = '#f9f3dc',
  scarlet = '#ff442c'
function printing(c: CanvasRenderingContext2D) {
  const print = (t: string, x: number, y: number, n: number, col = silver) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = col
    c.font = 'bold ' + n + 'px Arial, sans-serif'
    c.fillText(t, x, y)
  }
  const radial = (angle: number, start: number, end: number, width: number, color = silver) => {
    c.save()
    c.rotate(angle)
    c.fillStyle = color
    c.fillRect(-width / 2, -end, width, end - start)
    c.restore()
  }
  const pivot = () => {
    c.fillStyle = '#30303a'
    c.beginPath()
    c.arc(0, 0, 10, 0, 2 * PI)
    c.fill()
  }
  return { print, radial, pivot }
}

function legend(
  g: T.Group,
  name: string,
  size: [number, number],
  pos: XYZ,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = name
  m.map = tex(512, 256, draw)
  return add(g, name, new T.PlaneGeometry(...size), m, ...pos)
}

function getTrim(f: Finish) {
  const named = (name: string, color: number, metalness = 0.05, roughness = 0.66) => {
    const m = mat(color, metalness, roughness)
    m.name = name
    return m
  }
  const vinyl = named('Graphite dashboard', 0x3b3e42),
    steel = named('Stone gray trim', 0x63676b),
    metal = named('Brushed aluminum', 0xbec2c4, 0.72, 0.31),
    cloth = named('Fiat • jacquard', 0xc2c0bf, 0.012, 0.88),
    bolster = named('Seat bolsters', 0x44484d, 0.02, 0.87),
    red = named('Seat belt latch', 0xd92219),
    stitch = named('Edge binding', 0x9498a3),
    carpet = named('Rubber mat', 0x222425, 0.02, 0.86)
  cloth.map = tex(256, 256, (c) => {
    c.fillStyle = '#898c90'
    c.fillRect(0, 0, 256, 256)
    for (let y = 0; y < 256; y += 3) {
      c.fillStyle = '#ffffff24'
      c.fillRect(0, y, 256, 1)
    }
    for (let i = -1; i < 9; i++)
      for (let j = -1; j < 9; j++) {
        c.save()
        c.translate(i * 32 + (j % 2) * 16, j * 32)
        c.transform(1, 0, -0.39, 1, 0, 0)
        c.fillStyle = '#d5d5d8'
        c.fillRect(0, 2, 6, 17)
        c.fillStyle = '#55565e'
        c.fillRect(7, 5, 4, 16)
        c.fillStyle = '#aaaeb1'
        c.fillRect(14, 9, 3, 15)
        c.restore()
      }
  })
  cloth.map.wrapS = cloth.map.wrapT = T.RepeatWrapping
  cloth.map.repeat.set(1.3, 2.3)
  return { ...f, vinyl, steel, metal, cloth, bolster, red, stitch, carpet, graphite: vinyl }
}
type Trim = ReturnType<typeof getTrim>
function louver(
  g: T.Group,
  f: Pick<Trim, 'vinyl' | 'seal' | 'steel' | 'dark'>,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) {
  const { block } = tools(g)
  block(f.vinyl, [x, y, z], [w + 0.012, h + 0.012, 0.022], 0.009)
  block(f.seal, [x, y, z + 0.01], [w, h, 0.014], 0.006)
  const n = Math.floor(h / 0.009)
  for (let i = 1; i < n; i++)
    block(f.vinyl, [x, y + h * (i / n - 0.5), z + 0.019], [w - 0.006, 0.0036, 0.009])
  for (const s of [-1, 1]) block(f.dark, [x + s * 0.29 * w, y, z + 0.016], [0.002, h, 0.008])
  block(f.steel, [x, y, z + 0.025], [0.017, 0.006, 0.007], 0.002)
}

function pointer(g: T.Group, name: string, x: number, y: number, z: number, size: number) {
  // A unique material prevents the batcher from welding this pointer to the dial.
  const m = new T.MeshBasicMaterial({ color: 0xeb3515, toneMapped: false, side: T.DoubleSide })
  m.name = name
  const needle = new T.Shape()
  needle.moveTo(-0.035 * size, -0.12 * size)
  needle.lineTo(0.035 * size, -0.12 * size)
  needle.lineTo(0.015 * size, 0.88 * size)
  needle.lineTo(-0.015 * size, 0.88 * size)
  needle.closePath()
  return add(g, name, new T.ShapeGeometry(needle), m, x, y, z)
}

function consoleTrim(g: T.Group, f: Trim) {
  const { graphite, vinyl, seal, metal, dark, chrome } = f
  const { block } = tools(g)
  block(dark, [0.169, 0.278, 0], [1.102, 0.167, 0.269], 0.04)
  block(vinyl, [-0.278, 0.323, 0], [0.245, 0.115, 0.26], 0.024)
  block(vinyl, [0.139, 0.338, 0], [0.714, 0.109, 0.284], 0.028)
  block(graphite, [0.146, 0.387, 0], [0.617, 0.036, 0.254], 0.016)
  block(vinyl, [0.461, 0.372, 0], [0.213, 0.062, 0.254], 0.025)
  block(seal, [0.208, 0.405, 0.017], [0.196, 0.017, 0.142], 0.008)
  block(vinyl, [0.208, 0.411, 0.017], [0.186, 0.014, 0.133], 0.006)
  block(seal, [0.208, 0.418, 0.017], [0.166, 0.005, 0.109], 0.002)
  block(vinyl, [0.208, 0.42, 0.017], [0.143, 0.004, 0.091], 0.002)
  const lever = new T.Group()
  lever.position.set(-0.035, 0.409, 0.008)
  g.add(lever)
  lever.rotation.x = -PI / 2
  lever.scale.z = 1.173
  const { disk } = tools(lever)

  const frame = tools(lever).block
  frame(seal, [0, 0, 0], [0.158, 0.186, 0.017], 0.008)
  frame(graphite, [0, 0, 0.009], [0.15, 0.177, 0.013], 0.006)
  frame(seal, [0, 0, 0.016], [0.135, 0.163, 0.012], 0.005)
  patch(lever, 'Leather gaiter', vinyl, 56, 20, (u, v) => {
    const a = 2 * PI * u
    const r = 0.068 - 0.054 * v + 0.008 * Math.sin(PI * v) * Math.cos(5 * a + 2 * v)
    return V(
      r * Math.cos(a),
      r * 1.14 * Math.sin(a),
      0.019 + v * 0.076 + 0.009 * Math.sin(PI * v * 3.4) * Math.sin(v * PI),
    )
  })
  for (const a of [0, PI / 2, PI, (3 * PI) / 2]) {
    sweep(lever, 'Shift boot stitch', f.stitch, 0.00095, (v) => {
      const r = 0.068 - 0.054 * v + 0.008 * Math.sin(PI * v) * Math.cos(5 * a + 2 * v)
      return V(
        r * Math.cos(a),
        r * 1.14 * Math.sin(a),
        0.019 + v * 0.076 + 0.009 * Math.sin(PI * v * 3.4) * Math.sin(v * PI),
      )
    })
  }
  disk(metal, [0, 0, 0.093], 0.018, 0.008, 32)
  disk(chrome, [0, 0, 0.11], 0.007, 0.037, 32)
  const rubber = mat(0x1f2023, 0.095, 0.476)
  rubber.name = 'Rubber gear knob'
  const generatrix = [
    [0, 0.014],
    [0.15, 0.021],
    [0.48, 0.0246],
    [0.79, 0.0247],
    [0.925, 0.0228],
    [1, 0.016],
  ]
  patch(lever, rubber.name, rubber, 42, 22, (u, v) => {
    const radius = spline(generatrix, v)
    return V(radius * Math.cos(PI * 2 * u), radius * Math.sin(PI * 2 * u), 0.124 + 0.065 * v)
  })
  disk(rubber, [0, 0, 0.1886], 0.016, 0.0015, 36)
  const shift = legend(lever, '5MT shift pattern', [0.022, 0.022], [0, 0, 0.1898], (c) => {
    c.scale(2, 1)
    const { print } = printing(c)
    const engraving = '#dfdfdf'
    for (const [i, t] of ['1', '3', '5', '2', '4', 'R'].entries())
      print(t, 48 + (i % 3) * 79, i > 2 ? 223 : 31, 51, engraving)
    c.fillStyle = engraving
    for (const x of [48, 127, 206]) c.fillRect(x - 4, 65, 8, 125)
    c.fillRect(48, 123, 158, 8)
  })
  shift.rotation.z = -PI / 2
  shift.material.alphaTest = 0.36
  const brake = new T.Group()
  brake.position.set(0.246, 0.373, -0.087)
  brake.rotation.z = 0.983
  g.add(brake)
  for (const [y, r, h, m] of [
    [0.051, 0.019, 0.128, dark],
    [0.127, 0.022, 0.018, metal],
    [0.184, 0.021, 0.101, dark],
    [0.237, 0.019, 0.008, metal],
    [0.247, 0.009, 0.017, chrome],
  ] as const)
    add(brake, 'Handbrake', new T.CylinderGeometry(r, r, h, 28), m, 0, y, 0)
  patch(g, 'Lever boot', vinyl, 36, 10, (u, v) => {
    const a = u * 2 * PI
    return V(
      0.218 + 0.096 * (1 - v * 0.67) * Math.cos(a) - v * 0.072,
      0.407 + v * 0.046,
      0.031 * (1 - 0.38 * v) * Math.sin(a) - 0.088,
    )
  })
}

function rearBench(body: T.Group, f: Trim) {
  const g = new T.Group()
  body.add(g)
  g.scale.set(1, 1, 0.937)
  g.position.set(0.134, 0.052, 0)
  const { cloth, bolster: suede, dark, vinyl, seal, carpet, red } = f
  const { block } = tools(g)
  block(carpet, [0.834, 0.326, 0], [0.377, 0.148, 1.181], 0.026)
  block(suede, [0.852, 0.424, 0], [0.417, 0.091, 1.105], 0.037, -0.095)
  block(vinyl, [1.026, 0.685, 0], [0.122, 0.455, 1.081], 0.023, -0.17)
  block(suede, [0.95, 0.656, 0], [0.136, 0.464, 0.208], 0.039, -0.23)
  for (const side of [-1, 1]) {
    const z = 0.312 * side
    block(suede, [0.793, 0.448, z], [0.359, 0.103, 0.447], 0.045, -0.112)
    block(suede, [0.944, 0.683, z], [0.131, 0.475, 0.464], 0.047, -0.226)
    block(cloth, [0.956, 0.931, z], [0.14, 0.101, 0.334], 0.041, -0.205)
    const cushion = (u: number, v: number) =>
      V(
        0.646 + 0.233 * v,
        0.521 - 0.027 * v + 0.006 * Math.sin(PI * 4 * v) ** 2,
        z + 0.31 * (u - 0.5),
      )
    const back = (u: number, v: number) =>
      V(
        0.821 + 0.09 * v - 0.007 * Math.sin(PI * 5 * v) ** 2,
        0.494 + 0.366 * v,
        z + 0.31 * (u - 0.5),
      )
    patch(g, 'Rear cushion', cloth, 5, 33, cushion)
    patch(g, 'Rear backrest', cloth, 5, 33, back)
    for (const k of [0, 1]) {
      patch(g, 'Binding', suede, 33, 2, (u, v) => cushion(k, u).add(V(0, -0.031 * v, 0)))
      patch(g, 'Binding', suede, 4, 1, (u, v) => cushion(u, k).add(V(0, -v * 0.042, 0)))
      patch(g, 'Binding', suede, 4, 1, (u, v) => back(u, k).add(V(v * 0.032, 0, 0)))
      patch(g, 'Binding', suede, 33, 2, (u, v) => back(k, u).add(V(0.027 * v, 0, 0)))
      sweep(g, 'Piping', dark, 0.002, (u) => back(k, u), 32)
      sweep(g, 'Piping', dark, 0.002, (u) => cushion(k, u), 32)
    }
    block(seal, [0.772, 0.517, z - 0.167 * side], [0.046, 0.053, 0.036], 0.007)
    block(red, [0.772, 0.542, z - 0.167 * side], [0.038, 0.009, 0.027], 0.003)
    block(vinyl, [0.926, 0.676, side * 0.548], [0.237, 0.449, 0.059], 0.017)
    block(dark, [0.944, 0.91, side * 0.586], [0.286, 0.037, 0.184], 0.015)
  }
}

// A single high back with the headrest formed by the upholstery itself.
function frontSeat(g: T.Group, f: Trim, z: number) {
  const { block, line, disk } = tools(g)
  const { seal, bolster, cloth, vinyl, stitch } = f
  const sections = [
    [0, 0.395, 0.111, 0.156, 0.16],
    [0.035, 0.411, 0.131, 0.196, 0.204],
    [0.093, 0.427, 0.149, 0.209, 0.224],
    [0.24, 0.442, 0.16, 0.235, 0.233],
    [0.35, 0.478, 0.153, 0.225, 0.226],
    [0.41, 0.494, 0.14, 0.203, 0.205],
    [0.47, 0.5, 0.115, 0.165, 0.178],
    [0.51, 0.506, 0.091, 0.143, 0.154],
    [0.55, 0.528, 0.078, 0.128, 0.135],
    [0.655, 0.55, 0.073, 0.119, 0.124],
    [0.68, 0.565, 0.071, 0.106, 0.108],
    [0.697, 0.594, 0.062, 0.058, 0.078],
    [0.7, 0.621, 0.055, 0.042, 0.052],
  ]
  const side = (v: number, k: number, back = false) => {
    const h = v * 0.7,
      center = spline(sections, h, 1)
    const w = spline(sections, h, 4)
    const y = 0.446 + h - 0.018 * k ** 6
    const a = 0.024 * Math.sin((h / 0.7) * Math.PI) ** 2
    const x = back
      ? center + 0.105 - 0.017 * k * k
      : center - a * k ** 4 - 0.015 * Math.sin(h * 7) + 0.026 * k ** 14
    return V(x, y, z + w * k)
  }
  const panel = (u: number, v: number) => side(v, (2 * u - 1) * 0.61)
  patch(g, 'Woven seat back', cloth, 20, 64, panel)
  patch(g, 'Backrest shell', bolster, 24, 64, (u, v) => side(v, 2 * u - 1, true), true)
  for (const s of [-1, 1]) {
    patch(g, 'Outer bolster', bolster, 12, 64, (u, v) => side(v, s * (0.61 + 0.39 * u)), s === -1)
    patch(g, 'Fold', bolster, 4, 64, (u, v) => side(v, s).lerp(side(v, s, true), u), s === -1)
    patch(
      g,
      'Binding',
      bolster,
      27,
      2,
      (u, v) => side(s > 0 ? 1 : 0, u * 2 - 1).lerp(side(s > 0 ? 1 : 0, u * 2 - 1, true), v),
      s === 1,
    )
    sweep(g, 'Seam', stitch, 0.0014, (t) => side(t, s * 0.61), 48)
    sweep(g, 'Seam', vinyl, 0.0016, (t) => side(t, s), 48)
    block(seal, [0.282, 0.296, z + s * 0.151], [0.5, 0.047, 0.036], 0.009)
    block(f.steel, [0.285, 0.33, z + s * 0.151], [0.404, 0.062, 0.028], 0.01)
    block(bolster, [0.249, 0.426, z + s * 0.168], [0.467, 0.139, 0.115], 0.045, -0.093)
    block(vinyl, [0.432, 0.426, z + s * 0.218], [0.123, 0.123, 0.037], 0.017, -0.1)
    disk(seal, [0.443, 0.436, z + s * 0.243], 0.042, 0.022)
    disk(vinyl, [0.443, 0.436, z + s * 0.254], 0.035, 0.016)
    line(stitch, 0.0017, [
      [0.025, 0.494, z + s * 0.125],
      [0.083, 0.516, z + s * 0.125],
      [0.223, 0.502, z + s * 0.125],
      [0.372, 0.49, z + s * 0.125],
    ])
  }
  block(bolster, [0.232, 0.407, z], [0.467, 0.154, 0.371], 0.042, -0.077)
  const cushion = (u: number, v: number) =>
    V(
      0.029 + 0.392 * v,
      0.504 - 0.031 * v + 0.005 * Math.sin(PI * 5 * v) ** 2,
      z + 0.269 * (u - 0.5),
    )
  patch(g, 'Woven seat base', cloth, 10, 32, cushion)
  for (const s of [0, 1]) {
    patch(g, 'Binding', bolster, 10, 1, (u, v) => cushion(u, s).add(V(0, -v * 0.046, 0)))
    patch(g, 'Binding', bolster, 32, 1, (u, v) => cushion(s, u).add(V(0, -v * 0.03, 0)))
  }
  const sign = Math.sign(z)
  block(f.dark, [0.473, 0.853, z + sign * 0.196], [0.021, 0.058, 0.022], 0.008, -0.25)
  block(f.steel, [0.477, 0.868, z + sign * 0.21], [0.016, 0.022, 0.022], 0.005, -0.25)
  block(f.dark, [0.35, 0.461, z - sign * 0.253], [0.049, 0.075, 0.033], 0.009, -0.287)
  block(f.red, [0.36, 0.499, z - sign * 0.253], [0.036, 0.01, 0.024], 0.003, -0.287)
}

function steering(g: T.Group, f: Trim, merge: (g: T.Group) => void) {
  const hub = new T.Group()
  hub.position.set(-0.127, 0.739, 0.341)
  hub.rotation.set(0, PI / 2, 0.316, 'ZXY')
  g.add(hub)
  const { block, disk, line } = tools(hub)
  const { vinyl, dark, seal, metal, steel } = f
  disk(seal, [0, 0, -0.085], 0.047, 0.166)
  block(dark, [0, 0, -0.133], [0.136, 0.101, 0.152], 0.028)
  block(f.red, [0, 0.054, -0.107], [0.026, 0.014, 0.022], 0.004)
  for (const s of [-1, 1]) {
    line(dark, 0.009, [
      [s * 0.038, 0.003, -0.077],
      [s * 0.098, 0.013, -0.064],
      [s * 0.143, 0.029, -0.049],
    ])
    const tip = disk(dark, [s * 0.153, 0.03, -0.047], 0.015, 0.071)
    tip.rotation.y = PI / 2
    for (const i of [-1, 1])
      disk(steel, [s * (0.169 + i * 0.009), 0.03, -0.047], 0.0155, 0.0023).rotation.y = PI / 2
  }
  const wheel = new T.Group()
  wheel.name = 'Volante Mille'
  hub.add(wheel)
  const w = tools(wheel)
  const rubber = mat(0x1e2022, 0.04, 0.57)
  rubber.name = 'Textured steering wheel'
  w.ring(rubber, [0, 0, 0.007], 0.17, 0.0167, 96)
  for (const s of [-1, 1]) {
    w.block(rubber, [s * 0.101, 0.003, -0.004], [0.139, 0.043, 0.042], 0.018, s * 0.073)
    w.block(rubber, [s * 0.077, -0.059, -0.005], [0.153, 0.046, 0.042], 0.018, -s * 0.73)
    w.block(vinyl, [s * 0.104, 0.004, 0.017], [0.042, 0.021, 0.009], 0.004, s * 0.073)
    w.block(dark, [s * 0.103, 0.005, 0.022], [0.038, 0.017, 0.004], 0.003, s * 0.073)
    for (let i = -1; i <= 1; i++)
      w.block(vinyl, [s * 0.103 + i * 0.006, 0.005, 0.025], [0.002, 0.013, 0.002])
  }
  w.block(rubber, [0, -0.016, 0.002], [0.173, 0.129, 0.066], 0.032)
  w.block(dark, [0, -0.014, 0.025], [0.158, 0.111, 0.029], 0.013)
  w.block(vinyl, [0, -0.014, 0.03], [0.146, 0.101, 0.029], 0.014)
  w.disk(seal, [0, -0.006, 0.045], 0.029, 0.004, 40)
  w.ring(metal, [0, -0.006, 0.048], 0.025, 0.0024, 48)
  legend(wheel, 'FIAT • 2010', [0.047, 0.047], [0, -0.006, 0.049], (c) => {
    c.scale(2, 1)
    const grad = c.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, '#ed2127')
    grad.addColorStop(0.65, '#870a12')
    grad.addColorStop(1, '#ae1714')
    c.fillStyle = grad
    c.beginPath()
    c.arc(128, 128, 127, 0, PI * 2)
    c.fill()
    c.fillStyle = 'silver'
    c.fill(
      new Path2D(
        'M49 61H98V76H70L71 99H93V116H72L75 194H59Z M103 61H122L123 194H106Z M130 61H158L169 194H152L149 129H142L141 194H125ZM142 76V114H148L146 76Z M162 61H211L209 76H197L188 194H171L177 76H164Z',
      ),
      'evenodd',
    )
  }).material.alphaTest = 0.35
  merge(wheel)
  wheel.userData.dynamic = true
  return (radians: number) => {
    wheel.rotation.z = radians
  }
}

function instruments(g: T.Group, f: Trim) {
  const { block, disk, ring } = tools(g)
  block(f.vinyl, [-0.341, 0.109, 0.031], [0.355, 0.18, 0.169], 0.044)
  block(f.dark, [-0.341, 0.104, 0.11], [0.336, 0.151, 0.035], 0.017)
  block(f.seal, [-0.341, 0.104, 0.125], [0.321, 0.135, 0.012], 0.006)
  for (const s of [-1, 1]) {
    const x = -0.341 + s * 0.116
    disk(f.steel, [x, 0.108, 0.13], 0.043, 0.005, 48)
    ring(f.metal, [x, 0.108, 0.135], 0.043, 0.0014, 48)
    legend(g, s < 0 ? 'Fuel' : 'Economy gauge', [0.082, 0.082], [x, 0.108, 0.136], (c) => {
      c.scale(2, 1)
      c.translate(128, 128)
      c.fillStyle = '#ebebeb'
      c.beginPath()
      c.arc(0, 0, 128, 0, 2 * PI)
      c.fill()
      const { print, radial } = printing(c)
      for (let i = 0; i < 41; i++)
        radial(
          (i - 20) * 0.054,
          88,
          110,
          8,
          s < 0 ? (i < 6 ? scarlet : '#383a3f') : i < 17 ? '#23a446' : i < 26 ? '#fcb53f' : scarlet,
        )
      for (let i = -2; i <= 2; i++) radial(i * 0.54, 67, 108, 5, '#20252b')
      print(s < 0 ? '1/2' : 'ECO', 0, -48, 23, '#333')
      print(s < 0 ? 'FLEX' : 'ECONOMY', 0, 53, 24, '#31343b')
      if (s < 0) {
        print('E', -89, -17, 25, '#222')
        print('F', 89, -17, 25, '#222')
      }
    }).material.alphaTest = 0.35
    disk(f.seal, [x, 0.108, 0.14], 0.005, 0.003)
  }
  const econ = pointer(g, 'Econometer needle', -0.225, 0.108, 0.138, 0.041)
  econ.userData.dynamic = true
  pointer(g, 'Fuel level', -0.457, 0.108, 0.138, 0.041).rotation.z = -0.57
  disk(f.seal, [-0.341, 0.107, 0.13], 0.067, 0.008, 64)
  ring(f.steel, [-0.341, 0.107, 0.136], 0.064, 0.0025, 60)
  legend(g, 'Velocímetro • Uno Mille', [0.126, 0.126], [-0.341, 0.107, 0.136], (c) => {
    c.scale(2, 1)
    c.translate(128, 128)
    c.fillStyle = '#f1f0ee'
    c.beginPath()
    c.arc(0, 0, 127, 0, PI * 2)
    c.fill()
    const { print, radial } = printing(c)
    for (let j = 0; j <= 40; j++) {
      const t = (j - 20) * 0.111
      radial(t, j % 4 ? 111 : 103, 122, j % 4 ? 1.6 : 3.5, '#25292a')
      if (!(j % 4)) print(String(j * 5), Math.sin(t) * 88, -Math.cos(t) * 88, 17, '#20252b')
    }
    print('km/h', 0, -38, 14, '#181a1e')
    c.fillStyle = '#2e322e'
    c.fillRect(-51, 53, 102, 36)
    c.fillStyle = '#a7bf79'
    c.fillRect(-48, 56, 96, 30)
    print('170510', 0, 72, 23, '#213220')
  }).material.alphaTest = 0.3
  pointer(g, 'Road speed', -0.341, 0.107, 0.138, 0.063).rotation.z = 2.22
  disk(f.dark, [-0.341, 0.107, 0.14], 0.008, 0.004)
  const pod = new T.Group()
  pod.name = 'Conta-giros auxiliar'
  pod.position.set(-0.375, 0.91, 0.102)
  pod.rotation.set(0, PI / 2, 0.226, 'ZXY')
  // Parent here has already been rotated, so attach directly to the body.
  g.parent!.add(pod)
  const p = tools(pod)
  p.block(f.dark, [0, -0.075, -0.026], [0.058, 0.094, 0.041], 0.009)
  p.disk(f.vinyl, [0, 0, -0.014], 0.061, 0.066, 64)
  p.ring(f.metal, [0, 0, 0.018], 0.058, 0.003, 64)
  p.ring(f.dark, [0, 0, 0.021], 0.053, 0.003, 64)
  const dial = new T.MeshBasicMaterial({ toneMapped: false })
  dial.name = 'FIRE • RPM'
  dial.map = tex(768, 768, (c) => {
    c.translate(384, 384)
    c.fillStyle = '#191e24'
    c.fillRect(-384, -384, 768, 768)
    const { print, radial } = printing(c)
    for (let j = 0; j <= 80; j++) {
      const t = (j - 40) * 0.055
      const hot = j >= 64
      if (hot) radial(t, 302, 361, 22, '#db3819')
      radial(t, j % 10 === 0 ? 283 : j % 5 === 0 ? 308 : 332, 362, j % 10 === 0 ? 9 : 4, silver)
      if (j % 10 === 0)
        print(
          String(j / 10),
          Math.sin(t) * 247,
          -Math.cos(t) * 247,
          64,
          j > 60 ? '#ff7046' : '#fffdf4',
        )
    }
    c.transform(1, 0, -0.17, 1, 20, 0)
    print('FIRE', 0, 118, 53, '#f9e8de')
    c.transform(1, 0, 0.17, 1, -20, 0)
    print('x 1000 rpm', 0, 173, 30, '#c3bdbb')
    print('1.0  FLEX', 0, 284, 23, '#9fa9ad')
  })
  add(pod, 'Conta-giros', new T.CircleGeometry(0.0526, 64), dial, 0, 0, 0.021)
  const needle = pointer(pod, 'Tachometer needle', 0, 0, 0.023, 0.052)
  needle.userData.dynamic = true
  p.disk(f.seal, [0, 0, 0.025], 0.006, 0.003)
  p.disk(f.steel, [0, 0, 0.028], 0.004, 0.003)
  const lamp = new T.MeshBasicMaterial({ color: 0x361613, toneMapped: false })
  lamp.name = 'Luz de giro'
  p.disk(f.dark, [0, -0.033, 0.022], 0.004, 0.002)
  p.disk(lamp, [0, -0.033, 0.024], 0.003, 0.001)
  return (rpm: number) => {
    econ.rotation.z = 0.905 - (rpm - 900) * 0.000328
    needle.rotation.z = 2.2 - rpm * 0.00055
    lamp.color.setHex(rpm >= 6200 ? 0xff4e22 : 0x381b1d)
  }
}

function dashboard(root: T.Group, f: Trim) {
  const g = new T.Group()
  root.add(g)
  g.position.set(-0.405, 0.687, 0)
  g.rotation.y = PI / 2
  const { block, disk, ring } = tools(g)
  const { vinyl, steel, seal, dark, metal } = f
  // Recessed shelf along the passenger side, with a thick lip at the front.
  block(vinyl, [0, -0.011, -0.108], [1.333, 0.281, 0.244], 0.022)
  block(steel, [0, 0.099, -0.075], [1.343, 0.052, 0.337], 0.02)
  block(vinyl, [0, 0.117, -0.075], [1.343, 0.023, 0.329], 0.01)
  block(vinyl, [0.388, -0.108, 0.025], [0.511, 0.101, 0.185], 0.017)
  block(dark, [0.388, -0.09, 0.104], [0.49, 0.062, 0.039], 0.014)
  block(steel, [0.388, -0.098, 0.122], [0.485, 0.053, 0.013], 0.006)
  block(vinyl, [0.392, -0.028, 0.06], [0.498, 0.052, 0.13], 0.014)
  block(steel, [0.394, -0.007, 0.123], [0.5, 0.038, 0.019], 0.008)
  block(seal, [0.39, 0.046, 0.022], [0.47, 0.084, 0.033], 0.008)
  block(vinyl, [0.39, 0.014, 0.062], [0.477, 0.009, 0.087], 0.004)
  block(vinyl, [0.604, 0.045, 0.052], [0.102, 0.108, 0.097], 0.016)
  block(vinyl, [-0.406, -0.03, 0.023], [0.488, 0.228, 0.159], 0.013)
  block(vinyl, [-0.57, 0.047, 0.048], [0.154, 0.117, 0.129], 0.009)
  for (const s of [-1, 1]) {
    louver(g, f, 0.605 * s, 0.059, 0.099, 0.082, 0.058)
    block(f.seal, [0.606 * s, 0.004, 0.104], [0.053, 0.015, 0.027], 0.004)
    block(f.steel, [0.614 * s, 0.004, 0.119], [0.018, 0.009, 0.009], 0.003)
    for (const row of [0, 1, 2]) {
      block(f.dark, [0.365 * s, 0.129, -0.158 + 0.011 * row], [0.316, 0.004, 0.006], 0.002)
    }
    for (const i of [0, 1, 2, 3, 4]) {
      block(f.dark, [(0.569 + i * 0.011) * s, 0.129, -0.092], [0.006, 0.003, 0.097], 0.0015)
    }
  }
  block(f.steel, [-0.587, -0.058, 0.107], [0.105, 0.016, 0.01], 0.004)
  for (let i = 0; i < 3; i++) {
    const x = -0.622 + i * 0.037
    block(seal, [x, -0.025, 0.105], [0.034, 0.037, 0.024], 0.004)
    block(vinyl, [x, -0.025, 0.117], [0.028, 0.033, 0.012], 0.005)
    block(steel, [x, -0.023, 0.124], [0.016, 0.003, 0.002])
  }
  // Rectangular center stack, paired air outlets, mechanical controls, radio.
  block(vinyl, [0, -0.016, 0.021], [0.313, 0.294, 0.203], 0.029)
  block(steel, [0, -0.006, 0.117], [0.28, 0.259, 0.036], 0.014)
  block(dark, [0, -0.006, 0.135], [0.259, 0.241, 0.017], 0.008)
  for (const s of [-1, 1]) louver(g, f, s * 0.067, 0.078, 0.142, 0.112, 0.058)
  block(steel, [0, 0.027, 0.145], [0.248, 0.022, 0.016], 0.005)
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.0353
    block(i === 3 ? f.red : vinyl, [x, 0.027, 0.151], [0.032, 0.019, 0.014], 0.003)
    if (i === 3)
      legend(g, 'Hazard', [0.015, 0.014], [x, 0.027, 0.1585], (c) => {
        c.lineWidth = 25
        c.strokeStyle = 'white'
        c.stroke(new Path2D('M256 28L42 228H470Z'))
      }).material.alphaTest = 0.3
    else block(steel, [x, 0.026, 0.158], [0.012, 0.003, 0.001])
  }
  for (const x of [-0.077, 0, 0.077]) {
    const y = -0.023
    disk(seal, [x, y, 0.144], 0.034, 0.006, 32)
    legend(g, 'Climate panel', [0.073, 0.069], [x, y, 0.148], (c) => {
      c.scale(2, 1)
      c.translate(128, 128)
      const { radial, print } = printing(c)
      for (let i = 0; i < 15; i++) {
        const t = (i - 7) * 0.322
        if (!x) radial(t, 85, 119, 18, i < 7 ? '#54adff' : i > 7 ? '#ff4833' : '#fff')
        else if (i % 3 === 0) {
          if (x < 0) print(String(i / 3), Math.sin(t) * 101, -Math.cos(t) * 101, 32)
          else {
            c.save()
            c.translate(Math.sin(t) * 101, -Math.cos(t) * 101)
            c.rotate((i / 3 - 1) * 0.71)
            c.fillStyle = silver
            c.fill(new Path2D('M-12 -3H1V-10L14 0L1 10V3H-12Z'))
            c.restore()
          }
        }
      }
    }).material.alphaTest = 0.25
    disk(steel, [x, y, 0.156], 0.022, 0.017, 24)
    disk(vinyl, [x, y, 0.164], 0.019, 0.011, 24)
    block(steel, [x, y, 0.17], [0.01, 0.037, 0.011], 0.003)
    block(metal, [x, y + 0.014, 0.176], [0.003, 0.007, 0.002])
  }
  block(seal, [0, -0.099, 0.145], [0.196, 0.062, 0.025], 0.004)
  block(vinyl, [0, -0.099, 0.153], [0.191, 0.057, 0.014], 0.004)
  disk(steel, [-0.071, -0.098, 0.165], 0.019, 0.017, 32)
  ring(metal, [-0.071, -0.098, 0.175], 0.017, 0.0014, 32)
  disk(dark, [-0.071, -0.098, 0.175], 0.015, 0.004, 32)
  legend(g, 'Radio FM', [0.121, 0.025], [0.022, -0.09, 0.161], (c) => {
    c.fillStyle = '#122724'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 2.32)
    printing(c).print('FM  89.1 MHz', 256, 57, 60, '#87e1bb')
  })
  for (let i = 0; i < 7; i++)
    block(steel, [-0.034 + i * 0.018, -0.115, 0.161], [0.015, 0.007, 0.005], 0.0015)
  block(vinyl, [0, -0.175, 0.037], [0.281, 0.105, 0.173], 0.012)
  block(dark, [-0.025, -0.169, 0.118], [0.187, 0.041, 0.02], 0.006)
  block(seal, [-0.026, -0.169, 0.128], [0.177, 0.028, 0.01], 0.004)
  disk(dark, [0.099, -0.168, 0.128], 0.017, 0.016)
  ring(steel, [0.099, -0.168, 0.139], 0.014, 0.002)
  return instruments(g, f)
}

// Site equipment sits on the passenger side and moves with the style selection.
function serviceKit(g: T.Group, f: Trim, fiber: boolean) {
  const { disk, line, block } = tools(g)
  const yellow = mat(0xffbd08, 0.08, 0.385)
  yellow.name = 'Safety yellow'
  const shell = mat(0xe8e8e2, 0.13, 0.31)
  shell.name = 'High visibility white'
  const kit = fiber ? yellow : f.red
  const face = new T.Group()
  g.add(face)
  face.position.set(-0.317, 0.84, -0.282)
  face.rotation.set(0, PI / 2, 0.22, 'ZXY')
  const gadget = tools(face)
  gadget.block(f.dark, [0, -0.012, -0.017], [0.047, 0.068, 0.045], 0.009)
  gadget.block(f.seal, [0, 0.046, -0.007], [0.173, 0.109, 0.032], 0.012)
  gadget.block(kit, [0, 0.046, 0.009], [0.162, 0.097, 0.009], 0.004)
  legend(
    face,
    fiber ? 'Rota de instalação' : 'Rádio de pista',
    [0.153, 0.088],
    [0, 0.046, 0.014],
    (c) => {
      const { print } = printing(c)
      c.fillStyle = fiber ? '#14202f' : '#1a1d20'
      c.fillRect(0, 0, 512, 256)
      if (fiber) {
        c.save()
        c.translate(320, 129)
        c.rotate(0.25)
        for (let i = -5; i < 6; i++) {
          c.fillStyle = '#465567'
          c.fillRect(i * 73, -250, 7, 490)
          c.fillRect(-480, i * 59, 870, 7)
        }
        c.fillStyle = '#07313e'
        c.fillRect(-27, -230, 48, 460)
        c.strokeStyle = '#eeb91e'
        c.lineWidth = 12
        c.stroke(new Path2D('M-142 26L-142 -56H-72V-116L146 -116V-58'))
        c.restore()
        c.fillStyle = '#ffe54e'
        c.beginPath()
        c.arc(309, 102, 12, 0, PI * 2)
        c.fill()
        c.fillStyle = '#14202f'
        c.fillRect(0, 206, 512, 50)
        print('ROTA  08', 110, 230, 29, '#ffe54e')
        print('350 m', 413, 230, 28, '#fff')
      } else {
        c.fillStyle = '#e33221'
        c.fillRect(0, 0, 512, 59)
        print('APOIO DE PISTA', 256, 32, 35, '#fff')
        print('CANAL 04', 256, 139, 77, '#f1f0dd')
        for (let i = 0; i < 20; i++) {
          c.fillStyle = i < 13 ? '#3ee284' : '#35434c'
          c.fillRect(53 + i * 20, 208, 15, 23)
        }
      }
    },
  )
  if (fiber) {
    const hat = new T.Group()
    hat.name = 'Capacete de obra'
    hat.position.set(0.267, 0.503, -0.346)
    hat.rotation.set(0, 0.246, -0.061)
    g.add(hat)
    const hardHat = (a: number, b: number) =>
      V(0.138 * Math.cos(a) * Math.cos(b), 0.139 * Math.sin(b), 0.106 * Math.sin(a) * Math.cos(b))
    patch(hat, 'Casco', yellow, 44, 23, (u, v) => hardHat(2 * PI * u, v * PI * 0.499))
    for (const z of [-0.025, 0.025]) {
      sweep(
        hat,
        'Nervura',
        yellow,
        0.008,
        (v) => V(0.132 * Math.cos(PI * v), 0.139 * Math.sin(PI * v), z),
        23,
      )
    }
    const frontLip = tools(hat).disk(yellow, [-0.087, 0.002, 0], 0.107, 0.012, 32)
    frontLip.scale.set(0.856, 1, 1)
    frontLip.rotation.x = -PI / 2
    const brim = tools(hat).disk(yellow, [0, 0, 0], 0.128, 0.013, 40)
    brim.scale.set(1.19, 0.91, 1)
    brim.rotation.x = -PI / 2
    const marker = tools(hat).disk(f.dark, [-0.132, 0.038, 0], 0.025, 0.005, 30)
    marker.rotation.set(0, -PI / 2, -0.38, 'ZXY')
    tools(hat).block(shell, [-0.138, 0.041, 0], [0.005, 0.023, 0.006], 0.002, -0.38)
    tools(hat).block(shell, [-0.138, 0.041, 0], [0.005, 0.006, 0.022], 0.002, -0.38)
  } else {
    block(f.red, [0.235, 0.572, -0.347], [0.255, 0.141, 0.321], 0.033, -0.053)
    block(f.dark, [0.235, 0.583, -0.347], [0.26, 0.01, 0.327], 0.005, -0.053)
    block(shell, [0.23, 0.643, -0.347], [0.031, 0.008, 0.133], 0.003, -0.053)
    block(shell, [0.23, 0.645, -0.347], [0.133, 0.008, 0.031], 0.003, -0.053)
    block(shell, [0.105, 0.558, -0.347], [0.008, 0.063, 0.019], 0.002, -0.053)
    block(shell, [0.105, 0.558, -0.347], [0.008, 0.019, 0.063], 0.002, -0.053)
    for (const s of [-1, 1])
      block(f.steel, [0.1, 0.568, -0.347 + s * 0.09], [0.023, 0.046, 0.045], 0.005)
    line(f.dark, 0.009, [
      [0.178, 0.57, -0.182],
      [0.194, 0.57, -0.137],
      [0.286, 0.57, -0.137],
      [0.309, 0.57, -0.18],
    ])
    disk(f.seal, [-0.146, 0.285, -0.33], 0.038, 0.231)
    disk(f.red, [-0.146, 0.285, -0.33], 0.039, 0.227)
    for (const z of [-0.406, -0.256]) disk(f.dark, [-0.146, 0.285, z], 0.042, 0.017)
    disk(f.metal, [-0.146, 0.285, -0.2], 0.018, 0.045)
    block(f.red, [-0.146, 0.304, -0.18], [0.02, 0.018, 0.078], 0.006)
  }
}

export function createCabin(body: T.Group, finish: Finish, merge: (g: T.Group) => void) {
  const f = getTrim(finish)
  const g = new T.Group()
  g.name = 'Habitáculo'
  body.add(g)
  const { block, line } = tools(g)
  const { carpet, dark, vinyl, seal, steel } = f
  block(carpet, [0.265, 0.234, 0], [1.778, 0.018, 1.33])
  block(carpet, [1.092, 0.37, 0], [0.32, 0.262, 1.026], 0.024)
  block(carpet, [-0.609, 0.464, 0], [0.043, 0.452, 1.323], 0.011)
  for (const s of [-1, 1]) {
    block(seal, [-0.262, 0.249, s * 0.332], [0.491, 0.012, 0.467], 0.005)
    for (let i = 0; i < 21; i++)
      block(carpet, [-0.456 + i * 0.018, 0.257, s * 0.332], [0.009, 0.006, 0.415], 0.002)
    block(vinyl, [0.013, 0.26, s * 0.653], [1.232, 0.048, 0.057], 0.012)
    block(dark, [0.958, 0.656, s * 0.649], [0.657, 0.392, 0.074], 0.026)
    block(vinyl, [0.836, 0.709, s * 0.616], [0.361, 0.132, 0.045], 0.017)
    block(f.bolster, [0.88, 0.839, s * 0.652], [0.481, 0.045, 0.123], 0.016)
    block(dark, [0.645, 1.167, s * 0.617], [0.065, 0.047, 0.041], 0.006)
    block(steel, [0.643, 1.153, s * 0.598], [0.048, 0.015, 0.014], 0.004)
    block(dark, [0.476, 0.294, s * 0.622], [0.056, 0.084, 0.041], 0.01)
    patch(g, 'Cinto', seal, 2, 22, (u, v) =>
      V(
        0.643 - 0.16 * v ** 1.7 + 0.046 * (u - 0.5),
        1.149 - 0.855 * v,
        s * (0.601 + 0.036 * Math.sin(PI * v)),
      ),
    )
    frontSeat(g, f, s * 0.347)
  }
  for (const k of [-1, 0, 1]) {
    const z = 0.341 + k * 0.096
    const width = k < 0 ? 0.045 : 0.06
    const h = k < 0 ? 0.111 : 0.074
    line(dark, 0.009, [
      [-0.435, 0.355, z],
      [-0.477, 0.449, z],
      [-0.443, 0.599, z],
    ])
    block(seal, [-0.429, 0.352, z], [0.014, h, width], 0.006, 0.25)
    for (let i = -2; i < 3; i++)
      block(
        vinyl,
        [-0.42 - 0.003 * i, 0.352 + i * 0.013, z],
        [0.005, 0.004, width - 0.009],
        0.001,
        0.25,
      )
  }
  // Rear-view mirror and its day/night lever.
  block(dark, [-0.165, 1.342, 0], [0.025, 0.061, 0.043], 0.009, -0.762)
  line(dark, 0.01, [
    [-0.161, 1.334, 0],
    [-0.12, 1.307, 0],
    [-0.085, 1.288, 0],
  ])
  const mirror = new T.Group()
  mirror.position.set(-0.078, 1.285, 0)
  mirror.rotation.set(0, PI / 2 - 0.129, -0.041, 'ZXY')
  g.add(mirror)
  tools(mirror).block(dark, [0, 0, 0], [0.221, 0.064, 0.029], 0.013)
  const reflection = mat(0x9fadb8, 0.89, 0.156)
  reflection.name = 'Espelho interno'
  tools(mirror).block(reflection, [0, 0, 0.015], [0.207, 0.05, 0.006], 0.003)
  tools(mirror).block(vinyl, [0, -0.034, -0.004], [0.042, 0.01, 0.024], 0.004)
  rearBench(g, f)
  const floor = new T.Group()
  floor.position.set(0.024, -0.062, 0)
  floor.scale.set(0.929, 1, 0.735)
  g.add(floor)
  consoleTrim(floor, f)
  const steer = steering(g, f, merge)
  const setDisplay = dashboard(g, f)
  const variants = [true, false].map((fiber) => {
    const kit = new T.Group()
    kit.name = fiber ? 'Equipe de fibra' : 'Apoio de pista'
    g.add(kit)
    serviceKit(kit, f, fiber)
    merge(kit)
    kit.userData.dynamic = true
    return kit
  })
  function setStyle(style: Style) {
    variants[0].visible = style === 'fiber'
    variants[1].visible = style === 'rescue'
    f.cloth.color.setHex(style === 'fiber' ? 0x6997c8 : style === 'rescue' ? 0xf34636 : 0xccccce)
    f.stitch.color.setHex(style === 'fiber' ? 0xfabc11 : style === 'rescue' ? 0xf32b1e : 0x96999a)
    f.bolster.color.setHex(style === 'fiber' ? 0x1d324b : style === 'rescue' ? 0x24252a : 0x404449)
  }
  setStyle('plain')
  setDisplay(900)
  return { setStyle, setDisplay, steer }
}
