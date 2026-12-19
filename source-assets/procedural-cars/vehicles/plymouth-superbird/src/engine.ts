import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  bell,
  mat,
  mix,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  tex,
  trace,
  V,
  type Finish,
  type XYZ,
} from './geometry'

type Axis = 'X' | 'Y' | 'Z'
type Metal = T.MeshStandardMaterial

function finish(name: string, tone: number, metal: number, rough: number) {
  const m = mat(tone, metal, rough)
  m.name = name
  return m
}

function kit(body: T.Group) {
  const box = (m: Metal, p: XYZ, size: XYZ, r = 0) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size), m, ...p)
  function cyl(m: Metal, p: XYZ, r: number, h: number, axis: Axis = 'Y', n = 18, top = r) {
    const o = add(body, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') o.rotation.z = -PI / 2
    if (axis === 'Z') o.rotation.x = PI / 2
    return o
  }
  function hose(m: Metal, r: number, ...pts: XYZ[]) {
    const steps = r > 0.02 ? 12 : r > 0.006 ? 8 : 6
    return trace(
      body,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      steps,
      false,
      pts.length === 2 ? 1 : pts.length * 4,
    )
  }
  function torus(m: Metal, p: XYZ, r: number, t: number, axis: Axis = 'Y') {
    const o = add(body, m.name, new T.TorusGeometry(r, t, 6, r > 0.039 ? 38 : 18), m, ...p)
    if (axis === 'Y') o.rotation.x = PI / 2
    if (axis === 'X') o.rotation.y = PI / 2
    return o
  }
  function sticker(m: Metal, p: XYZ, width: number, length: number) {
    return patch(body, m.name, m, 1, 1, (u, v) =>
      V(p[0] + (v - 0.5) * length, p[1], p[2] + (u - 0.5) * width),
    )
  }
  return { box, cyl, hose, torus, sticker }
}

function tag(name: string, bg: string, ink: string, label: string, second?: string) {
  const m = finish(name, 0xffffff, 0.095, 0.38)
  m.map = tex(512, 176, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 176)
    c.strokeStyle = ink
    c.lineWidth = 5
    c.strokeRect(8, 8, 496, 160)
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 103px Arial'
    c.fillText(label, 256, second ? 67 : 92, 461)
    if (second) {
      c.font = '600 38px Arial'
      c.fillText(second, 256, 136, 453)
    }
  })
  return m
}

// Form raised beads in the stamping around a rounded rectangular air cleaner.
function lidGraphic() {
  const lettering = finish('426 HEMI stencil', 0xffffff, 0.22, 0.345)
  lettering.map = tex(1536, 362, (c) => {
    c.fillStyle = '#171414'
    const H = 'M10 12H146V115H226V12H362V350H226V244H146V350H10Z'
    const E = 'M376 12H710V100H509V134H670V220H509V258H710V350H376Z'
    const M = 'M724 12H880L975 142L1067 12H1223V350H1077V177L975 308L870 177V350H724Z'
    c.save()
    c.scale(1.105, 1)
    for (const path of [H, E, M, 'M1238 12H1376V350H1238Z']) c.fill(new Path2D(path))
    // Knock out the 426 in the H, as on the production engine lid.
    c.globalCompositeOperation = 'destination-out'
    c.font = '900 122px Arial Black,Arial,sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('426', 185, 184, 302)
    c.restore()
  })
  lettering.transparent = true
  lettering.alphaTest = 0.4
  return lettering
}
function screenMetal() {
  const mesh = finish('Perforated filter band', 0xffffff, 0.45, 0.395)
  mesh.map = tex(1536, 88, (c) => {
    c.fillStyle = '#1d1c1b'
    c.fillRect(0, 0, 1536, 88)
    for (let i = -1; i <= 59; i++)
      for (let j = 0; j < 3; j++) {
        const cx = 26 * i + 13 * (j % 2),
          cy = 29 * j + 15
        const shade = c.createLinearGradient(0, cy - 13, 0, cy + 13)
        shade.addColorStop(0, '#747578')
        shade.addColorStop(0.36, '#c0c3c6')
        shade.addColorStop(0.74, '#eeeeea')
        shade.addColorStop(1, '#8a8d8e')
        c.lineWidth = 7
        c.strokeStyle = shade
        c.beginPath()
        c.ellipse(cx, cy, 10, 12, 0, 0, 2 * PI)
        c.stroke()
      }
  })
  mesh.map.wrapS = T.RepeatWrapping
  mesh.map.repeat.x = 2
  return mesh
}
function induction(body: T.Group, orange: Metal, base: Metal, chrome: Metal, seal: Metal) {
  const { cyl, hose } = kit(body)
  const center = -1.324
  const section = (u: number, y: number, k: number) => {
    const shape = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.699)
    return V(
      center + 0.248 * k * shape(Math.cos(2 * PI * u)),
      y,
      0.218 * k * shape(Math.sin(2 * PI * u)),
    )
  }
  function shell(m: Metal, profile: number[][]) {
    const rows = profile.length - 1
    patch(
      body,
      m.name,
      m,
      96,
      rows,
      (u, v) => {
        const [k, y] = profile[Math.round(v * rows)]
        return section(u, y, k)
      },
      true,
    )
  }
  shell(base, [
    [0.0001, 0.65],
    [0.37, 0.652],
    [0.495, 0.667],
    [0.7, 0.676],
    [1.025, 0.679],
    [1.063, 0.686],
    [1.073, 0.689],
    [1.073, 0.694],
    [1.065, 0.697],
    [0.987, 0.695],
    [0.935, 0.7],
  ])
  shell(orange, [
    [0.893, 0.697],
    [0.962, 0.696],
    [0.981, 0.697],
    [0.988, 0.7],
    [0.988, 0.706],
    [0.976, 0.707],
  ])
  shell(screenMetal(), [
    [0.97, 0.705],
    [0.97, 0.749],
  ])
  shell(chrome, [
    [0.97, 0.705],
    [0.977, 0.7055],
    [0.977, 0.708],
    [0.97, 0.709],
  ])
  shell(seal, [
    [0.971, 0.743],
    [0.99, 0.746],
    [0.99, 0.751],
    [0.97, 0.753],
  ])
  shell(orange, [
    [0.953, 0.748],
    [0.991, 0.747],
    [1, 0.749],
    [1, 0.756],
    [0.993, 0.758],
    [0.875, 0.758],
    [0.862, 0.759],
    [0.84, 0.764],
    [0.797, 0.775],
    [0.781, 0.777],
    [0.74, 0.779],
    [0.49, 0.781],
    [0.38, 0.782],
    [0.19, 0.782],
    [0.01, 0.782],
    [0.0001, 0.782],
  ])
  const label = lidGraphic()
  patch(body, label.name, label, 48, 12, (u, v) => {
    const dx = Math.abs(2 * u - 1)
    return V(center + 0.018 + 0.068 * v - 0.011 * dx * dx, 0.7845 - 0.00255 * dx ** 2, 0.323 * (u - 0.5))
  })
  for (const side of [-1, 1]) {
    const x = center + 0.115 * side
    cyl(orange, [x, 0.782, 0], 0.036, 0.006, 'Y', 30, 0.021)
    cyl(chrome, [x, 0.786, 0], 0.012, 0.003)
    cyl(chrome, [x, 0.79, 0], 0.0043, 0.01, 'Y', 8)
    for (const s of [-1, 1]) {
      hose(
        chrome,
        0.003,
        [x, 0.79, 0],
        [x + 0.003 * s, 0.792, s * 0.009],
        [x + 0.006 * s, 0.794, s * 0.013],
        [x + 0.006 * s, 0.7915, s * 0.017],
        [x + 0.002 * s, 0.789, s * 0.008],
      )
    }
  }
  const warning = tag(
    'Air cleaner service decal',
    '#ffc04a',
    '#9c2013',
    'NOTICE',
    'SERVICE AT REGULAR INTERVALS',
  )
  patch(body, warning.name, warning, 6, 6, (u, v) =>
    V(center + 0.101 + 0.02 * v, 0.7828 - 0.0009 * v, 0.08 * (u - 0.5) - 0.086),
  )
}

export function createEngine(body: T.Group, { paint, chrome, seal, dark }: Finish): void {
  const { box, cyl, hose, torus, sticker } = kit(body)
  const block = finish('HEMI orange block', 0xdb3a11, 0.226, 0.396)
  const hemi = finish('Street HEMI orange', 0xf14210, 0.19, 0.277)
  const black = finish('Crinkle black valve covers', 0x252429, 0.214, 0.57)
  const plastic = finish('Air cleaner housing', 0x151619, 0.28, 0.328)
  const hoseRubber = finish('Radiator hoses', 0x222327, 0.028, 0.62)
  const radiator = finish('Radiator tank', 0x16191e, 0.4, 0.293)
  const fan = finish('Fan shroud', 0x24262a, 0.216, 0.392)
  const steel = finish('Pressed steel', 0x929493, 0.625, 0.339)
  const cast = finish('Cast aluminium', 0xb3b5b3, 0.426, 0.389)
  const castIron = finish('Exhaust manifolds', 0x666060, 0.512, 0.61)
  const brass = finish('Cadmium plating', 0xc8ab73, 0.609, 0.343)
  const loom = finish('Spark plug leads', 0x2c2d31, 0.08, 0.418)
  const belt = finish('Drive belt', 0x111114, 0.08, 0.689)
  const cable = finish('Positive battery cable', 0xbd281e, 0.096, 0.525)
  const bronze = finish('Fuel supply', 0x9f7557, 0.54, 0.38)
  const battery = finish('Mopar battery', 0x1e1e20, 0.132, 0.339)
  const red = finish('Red vent caps', 0xd81918, 0.105, 0.345)
  const jar = finish('Washer fluid reservoir', 0xe9e4d1, 0.02, 0.48)
  const blackSteel = finish('Brake booster', 0x171819, 0.305, 0.274)
  const springs = finish('Hinge springs', 0xa68771, 0.5, 0.364)
  const cyan = finish('Service wiring', 0x365c7f, 0.106, 0.498)
  const horn = finish('Purple horn', 0x533676, 0.214, 0.453)
  function bolt(x: number, y: number, z: number, r = 0.007, m: Metal = steel) {
    cyl(dark, [x, y, z], r * 1.34, 0.002, 'Y', 10)
    cyl(m, [x, y + 0.0043, z], r, 0.0073, 'Y', 6)
  }

  // Painted radiator support and wheel aprons. The wheelhouse rises under the shock tower.
  box(seal, [-1.48, 0.262, 0], [1.297, 0.03, 1.14])
  box(paint, [-0.83, 0.53, 0], [0.037, 0.526, 1.244], 0.009)
  box(paint, [-0.855, 0.78, 0], [0.062, 0.035, 1.25], 0.013)
  box(dark, [-0.861, 0.792, 0], [0.016, 0.012, 1.204], 0.005)
  box(paint, [-2.101, 0.473, 0], [0.068, 0.4, 1.226], 0.014)
  box(paint, [-2.097, 0.682, 0], [0.077, 0.028, 1.277], 0.009)
  box(paint, [-2.078, 0.697, 0], [0.012, 0.009, 1.207], 0.004)
  for (const s of [-1, 1]) {
    box(dark, [-1.47, 0.322, 0.438 * s], [1.264, 0.118, 0.109], 0.005)
    const lip = (u: number, v: number) => {
      const x = mix(-2.12, -0.826, u)
      return V(x, 0.683 + 0.108 * u + 0.012 * Math.sin(PI * u) - v * 0.016, (0.636 - 0.059 * v) * s)
    }
    patch(body, 'Apron rail', paint, 42, 5, lip, s > 0)
    patch(body, 'Folded edge', paint, 42, 2, (u, v) => lip(u, 0).add(V(0, -v * 0.015, 0)))
    const wall = (u: number, v: number) => {
      const crest = lip(u, 1)
      const wheel = bell(crest.x, -1.47, 0.306)
      const flare = smooth(0.694, 0.594, crest.y - v * (crest.y - 0.271))
      const z =
        0.578 -
        0.056 * wheel * flare -
        0.021 * bell(crest.x, -1.39, 0.117) -
        0.008 * smooth(0.77, 0.37, 1 - v)
      return V(crest.x, mix(crest.y, 0.269, v), s * z)
    }
    patch(body, 'Inner wheel arch', paint, 73, 33, wall, s < 0)
    for (const d of [-0.025, 0.022])
      sweep(body, 'Pressed channel', paint, 0.008, (t) => wall(0.52 + d, t * 0.71))
    sweep(body, 'Chassis rib', paint, 0.014, (t) => wall(0.198 + 0.562 * t, 0.57), 47)
    for (let j = 0; j < 6; j++) {
      const p = lip(0.078 + 0.163 * j, 0.38)
      bolt(p.x, p.y, p.z, 0.008, paint)
    }
    for (const x of [-2.095, -2.119]) bolt(x, 0.696, 0.529 * s, 0.008, paint)
    for (const z of [0.191, 0.265, 0.39]) bolt(-2.103, 0.696, z * s, 0.0067, steel)
    const shock = [-1.443, 0.62, 0.483 * s] as XYZ
    cyl(paint, shock, 0.059, 0.079, 'Y', 22, 0.033)
    box(paint, [-1.443, 0.57, 0.491 * s], [0.145, 0.092, 0.094], 0.018)
    cyl(dark, [-1.443, 0.664, 0.483 * s], 0.027, 0.017)
    bolt(-1.443, 0.675, 0.483 * s, 0.014)
    box(paint, [-1.002, 0.705, 0.564 * s], [0.282, 0.047, 0.027], 0.012).rotation.z = 0.209
    for (const x of [-1.092, -0.893])
      cyl(steel, [x, 0.705 + (x + 0.999) * 0.23, 0.551 * s], 0.012, 0.025, 'Z', 6)
    sweep(
      body,
      'Hinge return spring',
      springs,
      0.003,
      (t) => {
        const a = PI * 58 * t
        return V(
          -1.162 + 0.217 * t,
          0.703 + 0.043 * t + 0.015 * Math.sin(a),
          s * (0.558 + 0.015 * Math.cos(a)),
        )
      },
      240,
    )
    hose(
      springs,
      0.003,
      [-1.162, 0.703, 0.573 * s],
      [-1.18, 0.704, 0.571 * s],
      [-1.176, 0.686, 0.565 * s],
      [-1.137, 0.679, 0.561 * s],
    )
    hose(
      springs,
      0.003,
      [-0.945, 0.746, 0.573 * s],
      [-0.912, 0.75, 0.572 * s],
      [-0.902, 0.721, 0.56 * s],
    )
    // Part of the upper front bulkhead is recessed behind the radiator.
    box(seal, [-2.083, 0.61, s * 0.425], [0.051, 0.118, 0.109], 0.008)
  }
  const latch = finish('Hood catch', 0x44434a, 0.55, 0.39)
  box(latch, [-2.098, 0.702, 0], [0.053, 0.014, 0.135], 0.004)
  box(seal, [-2.099, 0.711, 0], [0.026, 0.006, 0.046], 0.003)
  for (const side of [-1, 1]) bolt(-2.098, 0.709, 0.05 * side, 0.008, chrome)
  sticker(
    tag('Coolant decal', '#fbd746', '#252525', 'CAUTION', 'FAN'),
    [-2.108, 0.6968, 0.33],
    0.104,
    0.032,
  )
  sticker(
    tag('Build tag', '#aaa58e', '#18191c', 'RM23  R0A', '426   4 SPEED   1970'),
    [-2.109, 0.6967, -0.456],
    0.093,
    0.036,
  )

  // The longitudinal engine has two broad canted heads with four through-cover plug tubes each.
  const baseX = -1.331
  box(block, [baseX, 0.397, 0], [0.633, 0.218, 0.372], 0.026)
  box(block, [baseX, 0.304, 0], [0.648, 0.083, 0.293], 0.019)
  box(steel, [-1.008, 0.388, 0], [0.301, 0.255, 0.303], 0.047)
  cyl(block, [-1.671, 0.384, 0], 0.129, 0.071, 'X', 27)
  cyl(block, [-1.694, 0.506, 0], 0.086, 0.064, 'X', 22)
  for (const s of [-1, 1]) {
    const head = new T.Group()
    head.position.set(baseX, 0.549, 0.264 * s)
    head.rotation.x = -s * 0.391
    body.add(head)
    const local = kit(head)
    local.box(block, [0, -0.139, -0.036 * s], [0.591, 0.175, 0.193], 0.028)
    local.box(castIron, [0, -0.108, -0.013 * s], [0.599, 0.015, 0.214], 0.006)
    local.box(block, [0, -0.076, 0], [0.598, 0.061, 0.21], 0.009)
    local.box(seal, [0, -0.048, 0], [0.605, 0.012, 0.218], 0.006)
    local.box(black, [0, -0.04, 0], [0.609, 0.017, 0.224], 0.005)
    local.box(black, [0, 0.006, 0], [0.591, 0.106, 0.206], 0.029)
    local.box(black, [0, 0.03, 0], [0.56, 0.065, 0.18], 0.029)
    for (const k of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.13
        local.cyl(steel, [x, -0.026, 0.104 * k], 0.006, 0.011, 'Y', 6)
        local.cyl(black, [x, -0.036, 0.104 * k], 0.011, 0.009)
      }
      local.box(black, [0, 0.055, 0.065 * k], [0.527, 0.013, 0.012], 0.005)
      for (const x of [-0.102, 0.122])
        local.box(black, [x, 0.058, 0.068 * k], [0.043, 0.015, 0.019], 0.004)
    }
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.127
      local.cyl(black, [x, 0.062, 0], 0.031, 0.012)
      local.cyl(steel, [x, 0.068, 0], 0.023, 0.003)
      local.cyl(seal, [x, 0.071, 0], 0.02, 0.005)
      local.cyl(loom, [x, 0.081, 0], 0.013, 0.022)
      const exit: XYZ = [baseX + x, 0.632, s * 0.228]
      const side = 0.326 + s * 0.002 + j * 0.0063
      const forward = -1.621 - 0.013 * j
      const turn: XYZ = [forward, 0.614, s * (0.258 - 0.017 * j)]
      hose(
        loom,
        0.00445,
        exit,
        [baseX + x, 0.652, 0.231 * s],
        [baseX + x - 0.006, 0.659, s * 0.266],
        [baseX + x - 0.035, 0.621, s * side],
        [baseX + x - 0.072, 0.604, s * side],
        [mix(forward, baseX + x - 0.08, 0.43), 0.595, s * side],
        [forward + 0.044, 0.59, s * (side - 0.009)],
        [forward + 0.004, 0.597, s * 0.302],
        turn,
      )
      // Wires pass over the timing cover, then converge on a distributor offset to the right.
      const phase = (PI / 4) * (j + (s < 0 ? 4 : 0)) + 0.243
      const xPin = -1.727 + 0.034 * Math.cos(phase)
      const zPin = -0.176 + 0.034 * Math.sin(phase)
      const end: XYZ = [xPin, 0.622, zPin]
      if (s > 0) {
        hose(
          loom,
          0.0045,
          turn,
          [forward - 0.01, 0.626, 0.193],
          [forward - 0.013, 0.634, 0.108],
          [forward - 0.027, 0.65, -0.022],
          [xPin, 0.655, zPin + 0.021],
          end,
        )
      } else {
        hose(
          loom,
          0.0044,
          turn,
          [forward - 0.018, 0.618, -0.234 - 0.008 * j],
          [xPin + 0.013, 0.64, zPin - 0.017],
          end,
        )
      }
      // Cast exhaust runners and the two rows of intake ports under the air cleaner.
      hose(
        castIron,
        0.027,
        [baseX + x, 0.415, 0.33 * s],
        [baseX + x, 0.39, 0.383 * s],
        [baseX + x + 0.056, 0.342, 0.394 * s],
        [baseX + x + 0.115, 0.331, 0.369 * s],
      )
      hose(
        block,
        0.031,
        [baseX + x, 0.516, 0.206 * s],
        [baseX + x, 0.536, 0.157 * s],
        [baseX + x * 0.61, 0.573, 0.071 * s],
        [baseX + x * 0.59, 0.599, 0],
      )
      local.cyl(black, [x, 0.057, -0.062 * s], 0.012, 0.023)
      local.cyl(steel, [x, 0.069, -0.062 * s], 0.007, 0.008, 'Y', 6)
    }
    for (const x of [-1.493, -1.566]) {
      box(brass, [x, 0.598, 0.337 * s], [0.011, 0.023, 0.042], 0.003).rotation.x = -s * 0.24
    }
    cyl(castIron, [-1.262, 0.329, 0.37 * s], 0.035, 0.603, 'X', 20)
    hose(
      castIron,
      0.033,
      [-1.027, 0.329, 0.371 * s],
      [-0.985, 0.31, 0.357 * s],
      [-0.918, 0.291, 0.291 * s],
      [-0.848, 0.286, 0.26 * s],
    )
    for (const x of [-1.581, -0.989]) cyl(steel, [x, 0.329, 0.37 * s], 0.039, 0.013, 'X', 18)
  }
  // Oil filler and crankcase vent.
  cyl(black, [-1.426, 0.587, -0.336], 0.033, 0.088)
  cyl(chrome, [-1.426, 0.637, -0.336], 0.033, 0.016, 'Y', 30)
  cyl(red, [-1.426, 0.646, -0.336], 0.025, 0.005, 'Y', 30)
  torus(steel, [-1.426, 0.649, -0.336], 0.026, 0.0025)
  box(chrome, [-1.426, 0.65, -0.336], [0.012, 0.005, 0.061], 0.003)
  cyl(black, [-1.114, 0.623, -0.318], 0.029, 0.082)
  cyl(blackSteel, [-1.114, 0.671, -0.318], 0.039, 0.045, 'Y', 24)
  cyl(steel, [-1.114, 0.695, -0.318], 0.031, 0.004, 'Y', 24)
  hose(
    hoseRubber,
    0.009,
    [-1.114, 0.679, -0.323],
    [-1.093, 0.681, -0.292],
    [-1.091, 0.684, -0.234],
    [-1.103, 0.685, -0.192],
  )
  hose(steel, 0.004, [-1.619, 0.415, 0.31], [-1.669, 0.507, 0.344], [-1.66, 0.622, 0.368])
  torus(brass, [-1.66, 0.638, 0.368], 0.016, 0.004, 'X')
  // Two four-barrels with feed lines and throttle linkage.
  for (const s of [-1, 1]) {
    const x = baseX + s * 0.124
    box(block, [x, 0.589, 0], [0.219, 0.038, 0.245], 0.007)
    box(brass, [x, 0.622, 0], [0.196, 0.057, 0.201], 0.009)
    cyl(steel, [x, 0.662, 0], 0.09, 0.034, 'Y', 24)
    for (const k of [-1, 1]) {
      box(brass, [x + 0.021, 0.634, k * 0.104], [0.113, 0.042, 0.041], 0.008)
      cyl(steel, [x - 0.043, 0.626, k * 0.131], 0.025, 0.022, 'Z', 18)
      cyl(brass, [x - 0.043, 0.626, k * 0.15], 0.009, 0.021, 'Z', 6)
    }
    hose(steel, 0.004, [x, 0.621, -0.106], [x, 0.636, -0.155], [x - 0.036, 0.643, -0.182])
  }
  hose(
    bronze,
    0.006,
    [-1.14, 0.601, -0.138],
    [-1.162, 0.642, -0.172],
    [-1.389, 0.642, -0.177],
    [-1.57, 0.641, -0.175],
    [-1.617, 0.638, -0.108],
    [-1.654, 0.633, -0.079],
    [-1.68, 0.544, -0.044],
    [-1.762, 0.489, -0.096],
    [-1.718, 0.44, -0.135],
  )
  cyl(cast, [-1.712, 0.415, -0.134], 0.033, 0.053, 'Y', 22)
  cyl(brass, [-1.718, 0.443, -0.135], 0.011, 0.018, 'Y', 6)
  box(block, [-1.676, 0.415, -0.134], [0.079, 0.031, 0.045], 0.004)
  hose(
    brass,
    0.0038,
    [-0.877, 0.701, 0.155],
    [-0.978, 0.666, 0.136],
    [-1.117, 0.62, 0.147],
    [-1.365, 0.641, 0.129],
    [-1.524, 0.621, 0.148],
  )
  induction(body, hemi, plastic, chrome, seal)

  // Distributor cap, coil, fuel filter, battery terminals and alternator.
  cyl(cast, [-1.727, 0.514, -0.176], 0.038, 0.079)
  cyl(plastic, [-1.727, 0.557, -0.176], 0.049, 0.067, 'Y', 25)
  cyl(blackSteel, [-1.727, 0.573, -0.176], 0.052, 0.008, 'Y', 28)
  for (let i = 0; i < 8; i++) {
    const t = (PI / 4) * i + 0.243
    cyl(loom, [-1.727 + 0.034 * Math.cos(t), 0.603, -0.176 + 0.034 * Math.sin(t)], 0.011, 0.039)
  }
  cyl(loom, [-1.727, 0.604, -0.176], 0.011, 0.047)
  cyl(blackSteel, [-1.712, 0.564, 0.112], 0.032, 0.151, 'Z')
  cyl(cast, [-1.712, 0.564, 0.129], 0.034, 0.026, 'Z')
  cyl(seal, [-1.712, 0.564, 0.023], 0.017, 0.033, 'Z')
  hose(
    loom,
    0.0046,
    [-1.727, 0.622, -0.176],
    [-1.744, 0.653, -0.115],
    [-1.758, 0.648, -0.089],
    [-1.743, 0.581, -0.026],
    [-1.718, 0.562, 0.011],
  )
  box(steel, [-1.668, 0.541, 0.139], [0.103, 0.013, 0.09], 0.004)
  const altX = -1.746
  const altZ = -0.307
  cyl(cast, [altX, 0.483, altZ], 0.072, 0.116, 'X', 30)
  for (const dx of [-0.039, 0.024, 0.04]) {
    cyl(steel, [altX + dx, 0.483, altZ], 0.074, 0.006, 'X', 27)
  }
  for (let i = 0; i < 22; i++) {
    const a = (i * 2 * PI) / 22
    const y = 0.483 + 0.072 * Math.sin(a),
      z = altZ + 0.072 * Math.cos(a)
    box(i % 2 ? dark : cast, [altX - 0.009, y, z], [0.049, 0.007, 0.01], 0.002).rotation.x = -a
    cyl(
      dark,
      [altX - 0.059, 0.483 + 0.051 * Math.sin(a), altZ + 0.051 * Math.cos(a)],
      0.006,
      0.005,
      'X',
      8,
    )
  }
  hose(
    cable,
    0.0055,
    [-1.693, 0.5, -0.323],
    [-1.621, 0.506, -0.361],
    [-1.636, 0.512, -0.413],
    [-1.711, 0.441, -0.451],
  )
  const pulleys: XYZ[] = [
    [-1.837, 0.377, 0],
    [-1.837, 0.483, -0.307],
    [-1.837, 0.495, 0.196],
  ]
  for (const [i, p] of pulleys.entries()) {
    const r = [0.086, 0.039, 0.065][i]
    cyl(castIron, [p[0] + 0.063, p[1], p[2]], 0.021, 0.151, 'X')
    cyl(fan, p, r, 0.036, 'X', 30)
    cyl(steel, p, r + 0.003, 0.013, 'X', 30)
    for (const dx of [-0.01, 0.01]) cyl(belt, [p[0] + dx, p[1], p[2]], r + 0.002, 0.009, 'X', 30)
    cyl(brass, [p[0] - 0.027, p[1], p[2]], 0.017, 0.022, 'X', 6)
  }
  for (const x of [-1.846, -1.828]) {
    const edge = (a: number, b: number, y: number, z: number) => {
      const l = pulleys[a],
        r = pulleys[b]
      const left = [0.086, 0.039, 0.065][a],
        right = [0.086, 0.039, 0.065][b]
      hose(belt, 0.005, [x, l[1] + left * y, l[2] + left * z], [x, r[1] + right * y, r[2] + right * z])
    }
    edge(0, 1, -0.875, -0.49)
    edge(1, 2, 0.999, -0.026)
    edge(2, 0, -0.716, 0.698)
  }
  cyl(blackSteel, [-1.739, 0.492, 0.203], 0.073, 0.117, 'X')
  cyl(dark, [-1.747, 0.562, 0.226], 0.039, 0.067)
  cyl(steel, [-1.747, 0.598, 0.226], 0.038, 0.012)
  hose(
    hoseRubber,
    0.009,
    [-1.745, 0.549, 0.226],
    [-1.741, 0.538, 0.314],
    [-1.717, 0.393, 0.319],
    [-1.369, 0.289, 0.28],
  )

  // A fan inside a circular shroud sits behind the black, ribbed top tank.
  const core = finish('Copper radiator fins', 0xffffff, 0.32, 0.572)
  core.map = tex(512, 256, (c) => {
    c.fillStyle = '#16181c'
    c.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 512; i += 4) {
      c.fillStyle = '#333132'
      c.fillRect(i, 0, 1, 256)
    }
    for (let y = 0; y < 256; y += 5) {
      c.fillStyle = '#242323'
      c.fillRect(0, y, 512, 1)
    }
  })
  box(core, [-2.023, 0.466, 0], [0.063, 0.346, 0.723])
  box(radiator, [-2.014, 0.666, 0], [0.096, 0.069, 0.782], 0.024)
  box(radiator, [-2.033, 0.61, 0], [0.087, 0.055, 0.759], 0.006)
  for (let j = -10; j <= 10; j++) {
    box(radiator, [-2.014, 0.673, j * 0.034], [0.091, 0.055, 0.014], 0.01)
  }
  for (const s of [-1, 1]) {
    box(radiator, [-2.02, 0.493, s * 0.377], [0.067, 0.342, 0.026], 0.006)
    for (const y of [0.414, 0.607]) cyl(steel, [-1.982, y, 0.38 * s], 0.009, 0.02, 'X', 6)
  }
  cyl(radiator, [-2.008, 0.708, 0.016], 0.032, 0.023)
  cyl(cast, [-2.008, 0.721, 0.016], 0.036, 0.009, 'Y', 32)
  box(cast, [-2.008, 0.723, 0.016], [0.019, 0.007, 0.091], 0.003)
  cyl(steel, [-2.008, 0.728, 0.016], 0.025, 0.004, 'Y', 31)
  torus(cast, [-2.008, 0.731, 0.016], 0.023, 0.0015)
  bolt(-2.008, 0.732, 0.016, 0.009, chrome)
  hose(
    hoseRubber,
    0.005,
    [-2.015, 0.712, 0.041],
    [-2.002, 0.696, 0.156],
    [-2.001, 0.692, 0.256],
    [-2.014, 0.672, 0.365],
    [-2.031, 0.31, 0.412],
  )
  cyl(dark, [-1.902, 0.48, 0], 0.039, 0.185, 'X')
  for (let i = 0; i < 7; i++) {
    const angle = (2 * PI * i) / 7
    const blade = box(
      steel,
      [-1.919, 0.48 + Math.cos(angle) * 0.111, Math.sin(angle) * 0.111],
      [0.012, 0.148, 0.067],
      0.005,
    )
    blade.rotation.set(angle, 0.512, 0.02, 'XYZ')
  }
  torus(fan, [-1.887, 0.48, 0], 0.199, 0.007, 'X')
  patch(body, 'Fan ring', fan, 62, 5, (u, v) =>
    V(
      -1.887 - 0.115 * v,
      0.48 + (0.199 + v * 0.007) * Math.sin(PI * 2 * u),
      (0.199 + v * 0.007) * Math.cos(PI * 2 * u),
    ),
  )
  hose(
    hoseRubber,
    0.025,
    [-1.692, 0.526, -0.054],
    [-1.723, 0.567, -0.079],
    [-1.762, 0.622, -0.157],
    [-1.799, 0.674, -0.199],
    [-1.865, 0.685, -0.208],
    [-1.942, 0.672, -0.208],
    [-1.995, 0.667, -0.208],
  )
  cyl(steel, [-1.958, 0.668, -0.208], 0.026, 0.011, 'X')
  cyl(steel, [-1.711, 0.554, -0.07], 0.027, 0.011, 'X').rotation.z = -0.668
  bolt(-1.962, 0.693, -0.208, 0.0045)
  const hoseMark = tag('Radiator hose stencil', '#222327', '#cbcdc6', 'RAD  UP', '2863  185 EB')
  sticker(hoseMark, [-1.899, 0.7056, -0.208], 0.022, 0.013)
  for (const i of [-1, 1]) {
    const x = 0.017 * i
    const z = 0.011 * i
    hose(
      hoseRubber,
      0.0125,
      [-0.843, 0.681, -0.232 + z],
      [-0.966, 0.695, -0.236 + z],
      [-1.111, 0.711, -0.39 + z],
      [-1.338, 0.722, -0.419 + z],
      [-1.613, 0.675, -0.381 + z],
      [-1.765 + x, 0.642, -0.366 + z],
      [-1.809 + x, 0.632, -0.289 + z],
      [-1.806 + x, 0.608, -0.188 + z],
      [-1.726, 0.523, -0.063 + z],
    )
    cyl(steel, [-0.924, 0.685, -0.234 + z], 0.014, 0.013, 'X')
  }
  box(blackSteel, [-1.225, 0.704, -0.426], [0.061, 0.047, 0.071], 0.008)
  box(steel, [-1.518, 0.713, -0.394], [0.021, 0.009, 0.068], 0.004)
  box(steel, [-1.518, 0.68, -0.425], [0.018, 0.067, 0.009], 0.003)
  box(steel, [-1.518, 0.65, -0.457], [0.018, 0.01, 0.069], 0.003)
  for (const s of [-1, 1]) bolt(-1.518, 0.714, -0.394 + 0.026 * s, 0.0045)

  // Two secondary hose clamps and the thermostat neck beside the upper coolant hose.
  cyl(cast, [-1.697, 0.524, -0.056], 0.032, 0.055, 'X')
  const clampBand = (x: number, y: number, z: number, angle: number) => {
    const band = cyl(steel, [x, y, z], 0.014, 0.011, 'X', 20)
    band.rotation.y = angle
  }
  for (const s of [-1, 1]) clampBand(-1.034, 0.704, -0.299 + s * 0.011, 0.504)

  // B-body electricals on the driver side. The six vent caps straddle a black hold-down.
  box(steel, [-1.872, 0.393, 0.461], [0.312, 0.018, 0.192], 0.006)
  box(battery, [-1.874, 0.493, 0.461], [0.296, 0.188, 0.172], 0.008)
  box(dark, [-1.874, 0.573, 0.461], [0.302, 0.017, 0.175], 0.003)
  box(battery, [-1.874, 0.588, 0.461], [0.287, 0.015, 0.164], 0.004)
  for (let i = 0; i < 6; i++) {
    const x = -1.874 + (i - 2.5) * 0.041 + Math.sign(i - 2.5) * 0.014
    cyl(red, [x, 0.603, 0.458], 0.015, 0.014)
    cyl(red, [x, 0.611, 0.458], 0.011, 0.004, 'Y', 17)
    box(red, [x, 0.614, 0.458], [0.006, 0.002, 0.024])
  }
  for (const s of [-1, 1]) {
    cyl(cast, [-1.874 + 0.117 * s, 0.604, 0.405], 0.012, 0.026, 'Y', 14, 0.01)
    torus(steel, [-1.874 + 0.117 * s, 0.612, 0.405], 0.013, 0.004)
    bolt(-1.874 + 0.117 * s, 0.615, 0.405, 0.0067, steel)
    box(dark, [-1.874, 0.502, 0.462 + 0.092 * s], [0.013, 0.214, 0.012])
    bolt(-1.874, 0.611, 0.462 + 0.092 * s, 0.0062, steel)
  }
  box(dark, [-1.874, 0.605, 0.462], [0.018, 0.014, 0.198], 0.005)
  const logo = tag('Mopar battery label', '#15181c', '#62c968', 'MOPAR', 'ORIGINAL EQUIPMENT')
  patch(
    body,
    logo.name,
    logo,
    1,
    1,
    (u, v) => V(-1.874 + (u - 0.5) * 0.181, 0.506 + (v - 0.5) * 0.081, 0.3746),
    true,
  )
  sticker(
    tag('Battery label', '#dcdacb', '#2a2423', 'DANGER', 'CORROSIVE  •  12 V'),
    [-1.927, 0.5964, 0.513],
    0.05,
    0.018,
  )
  hose(
    cable,
    0.008,
    [-1.757, 0.614, 0.405],
    [-1.713, 0.633, 0.424],
    [-1.679, 0.607, 0.439],
    [-1.674, 0.527, 0.416],
    [-1.458, 0.392, 0.341],
  )
  hose(
    cable,
    0.004,
    [-1.758, 0.616, 0.406],
    [-1.691, 0.648, 0.45],
    [-1.644, 0.636, 0.473],
    [-1.49, 0.62, 0.448],
    [-1.286, 0.606, 0.47],
    [-1.047, 0.656, 0.548],
    [-0.87, 0.676, 0.526],
  )
  hose(
    hoseRubber,
    0.008,
    [-1.992, 0.614, 0.405],
    [-2.011, 0.625, 0.398],
    [-2.027, 0.595, 0.382],
    [-2.031, 0.455, 0.397],
  )
  const bottleX = -1.691
  box(jar, [bottleX, 0.57, -0.478], [0.218, 0.139, 0.118], 0.022).rotation.z = 0.046
  box(jar, [bottleX, 0.616, -0.478], [0.222, 0.023, 0.122], 0.011)
  cyl(hoseRubber, [-1.644, 0.65, -0.496], 0.026, 0.016)
  cyl(plastic, [-1.644, 0.659, -0.496], 0.021, 0.006)
  box(plastic, [-1.644, 0.659, -0.517], [0.009, 0.004, 0.027])
  hose(
    steel,
    0.003,
    [-1.754, 0.57, -0.521],
    [-1.771, 0.591, -0.545],
    [-1.864, 0.61, -0.545],
    [-1.891, 0.588, -0.528],
  )
  cyl(horn, [-1.966, 0.528, -0.508], 0.065, 0.068, 'Y', 30, 0.071)
  cyl(steel, [-1.966, 0.564, -0.508], 0.059, 0.006, 'Y', 28)
  cyl(horn, [-1.966, 0.569, -0.508], 0.043, 0.009)
  for (let i = 0; i < 6; i++)
    bolt(-1.966 + 0.06 * Math.sin((i * PI) / 3), 0.566, -0.508 + 0.06 * Math.cos((i * PI) / 3), 0.004)
  bolt(-1.966, 0.578, -0.508, 0.012, brass)
  hose(
    cyan,
    0.004,
    [-1.946, 0.568, -0.531],
    [-1.924, 0.577, -0.54],
    [-1.86, 0.503, -0.551],
    [-1.848, 0.487, -0.534],
  )

  box(steel, [-1.689, 0.524, -0.47], [0.218, 0.017, 0.131], 0.008)
  box(steel, [-1.683, 0.523, -0.528], [0.231, 0.047, 0.007])
  box(steel, [-1.804, 0.536, -0.478], [0.012, 0.084, 0.116], 0.005)
  hose(
    hoseRubber,
    0.003,
    [-1.639, 0.61, -0.49],
    [-1.586, 0.631, -0.515],
    [-1.574, 0.681, -0.548],
    [-1.193, 0.713, -0.546],
    [-0.894, 0.718, -0.493],
  )
  for (const j of [-1, 1]) {
    box(dark, [-1.384, 0.444, 0.418 * j], [0.23, 0.029, 0.085], 0.005)
    hose(
      castIron,
      0.013,
      [-1.228, 0.422, 0.41 * j],
      [-1.222, 0.454, 0.473 * j],
      [-1.087, 0.48, 0.516 * j],
      [-0.873, 0.531, 0.533 * j],
    )
  }
  // Firewall accessories and hydraulic lines.
  const booster: XYZ = [-0.921, 0.62, 0.391]
  cyl(blackSteel, booster, 0.119, 0.114, 'X', 42)
  torus(blackSteel, [-0.921, 0.62, 0.391], 0.118, 0.005, 'X')
  cyl(blackSteel, [-0.997, 0.62, 0.391], 0.067, 0.046, 'X', 31, 0.091)
  cyl(steel, [-1.033, 0.62, 0.391], 0.037, 0.05, 'X')
  box(blackSteel, [-1.108, 0.63, 0.39], [0.173, 0.077, 0.079], 0.023)
  box(blackSteel, [-1.112, 0.676, 0.39], [0.166, 0.057, 0.081], 0.017)
  box(steel, [-1.112, 0.704, 0.39], [0.17, 0.008, 0.085], 0.004)
  box(blackSteel, [-1.112, 0.709, 0.39], [0.164, 0.012, 0.081], 0.005)
  for (const x of [-1.147, -1.077]) {
    box(blackSteel, [x, 0.715, 0.39], [0.062, 0.018, 0.071], 0.008)
    hose(
      steel,
      0.0025,
      [x, 0.683, 0.348],
      [x, 0.719, 0.346],
      [x, 0.725, 0.374],
      [x, 0.725, 0.424],
      [x, 0.704, 0.434],
      [x, 0.681, 0.431],
    )
    cyl(brass, [x, 0.624, 0.433], 0.008, 0.019, 'Z', 6)
    hose(
      steel,
      0.0027,
      [x, 0.624, 0.438],
      [x, 0.622, 0.462],
      [x + 0.006, 0.585, 0.471],
      [x + 0.012, 0.411, 0.423],
      [x + 0.027, 0.369, 0.394],
    )
  }
  hose(
    hoseRubber,
    0.01,
    [-0.977, 0.689, 0.343],
    [-1.036, 0.709, 0.317],
    [-1.056, 0.716, 0.22],
    [-1.055, 0.687, 0.068],
    [-1.144, 0.618, 0.047],
  )
  cyl(steel, [-0.976, 0.69, 0.342], 0.018, 0.034, 'X')
  cyl(blackSteel, [-0.995, 0.69, 0.342], 0.015, 0.019, 'X')
  cyl(cast, [-0.894, 0.731, 0.042], 0.055, 0.077, 'X', 26)
  cyl(steel, [-0.932, 0.731, 0.042], 0.044, 0.009, 'X', 24)
  cyl(castIron, [-0.941, 0.731, 0.042], 0.031, 0.011, 'X')
  cyl(brass, [-0.893, 0.723, 0.136], 0.031, 0.121, 'Z', 22)
  torus(steel, [-0.893, 0.723, 0.174], 0.031, 0.003, 'Z')
  box(blackSteel, [-0.877, 0.727, -0.138], [0.055, 0.098, 0.108], 0.014)
  const serial = tag('Voltage regulator', '#13191e', '#e7ddb1', 'ELECTRONIC', 'VOLTAGE REGULATOR')
  patch(body, serial.name, serial, 1, 1, (u, v) =>
    V(-0.906, 0.73 + 0.042 * (v - 0.5), -0.138 + 0.099 * (u - 0.5)),
  )
  box(jar, [-0.877, 0.724, -0.277], [0.024, 0.024, 0.092], 0.006)
  box(blackSteel, [-0.878, 0.711, 0.242], [0.033, 0.044, 0.053], 0.006)
  for (const z of [-0.303, -0.25, -0.178, -0.105, 0.03, 0.216, 0.255])
    cyl(steel, [-0.905, 0.728, z], 0.006, 0.017, 'X', 6)
  for (const s of [-1, 1]) {
    const profile = [
      [-1.74, 0.648, 0.535],
      [-1.606, 0.695, 0.543],
      [-1.45, 0.702, 0.542],
      [-1.218, 0.699, 0.548],
      [-1.019, 0.692, 0.541],
      [-0.918, 0.711, 0.493],
      [-0.866, 0.776, 0.461],
    ]
    const route = (t: number) => {
      const x = mix(-1.74, -0.866, t)
      return V(x, spline(profile, x), s * spline(profile, x, 2))
    }
    if (s < 0) {
      hose(
        hoseRubber,
        0.009,
        [-1.74, 0.648, -0.535],
        [-1.803, 0.624, -0.536],
        [-1.842, 0.529, -0.534],
        [-1.848, 0.487, -0.534],
      )
    } else {
      hose(hoseRubber, 0.009, [-1.74, 0.648, 0.535], [-1.765, 0.622, 0.536], [-1.784, 0.542, 0.538])
    }
    sweep(body, 'Body harness', hoseRubber, 0.009, route, 53)
    sweep(body, 'Service loom', cyan, 0.003, (t) => route(t).add(V(-0.001, 0.009, -0.003 * s)), 37)
    for (const u of [0.17, 0.467, 0.73]) {
      const p = route(u)
      box(steel, [p.x, p.y + 0.007, p.z + s * 0.014], [0.014, 0.015, 0.058], 0.004)
    }
  }
  hose(
    hoseRubber,
    0.007,
    [-0.865, 0.773, -0.461],
    [-0.865, 0.775, -0.298],
    [-0.865, 0.778, 0.198],
    [-0.865, 0.778, 0.462],
  )
  hose(
    cyan,
    0.0035,
    [-0.875, 0.779, -0.362],
    [-0.894, 0.774, -0.324],
    [-0.917, 0.752, -0.312],
    [-0.905, 0.732, -0.303],
  )
  hose(
    cyan,
    0.0035,
    [-0.883, 0.724, -0.25],
    [-0.9, 0.689, -0.239],
    [-0.926, 0.683, -0.201],
    [-0.915, 0.698, -0.169],
  )
  hose(
    loom,
    0.006,
    [-0.889, 0.689, 0.22],
    [-0.918, 0.675, 0.197],
    [-0.92, 0.679, 0.146],
    [-0.94, 0.698, 0.013],
  )
  for (let i = -2; i <= 2; i++) box(steel, [-0.864, 0.777, 0.212 * i], [0.009, 0.017, 0.014])
}
