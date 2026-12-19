import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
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

function stiMark(c: CanvasRenderingContext2D, x: number, y: number, w: number, color = '#e70a66') {
  c.save()
  c.translate(x, y)
  c.scale(w / 100, w / 100)
  c.transform(1, 0, -0.238, 1, 0, 0)
  c.translate(-50, -19)
  c.fillStyle = color
  const path = new Path2D(
    'M 72 5 L 12 5 Q 1 5 1 14 Q 1 25 12 25 H 37 Q 41 25 41 28 Q 41 31 37 31 H 1 V 37 H 38 Q 49 37 49 27 Q 49 18 39 18 H 13 Q 9 18 9 15 Q 9 12 13 12 H 53 V 37 H 61 V 12 H 72 Z M 65 15 H 73 V 37 H 65 Z M 75 15 H 83 V 37 H 75 Z M 76 4 H 85 L 84 12 H 75 Z',
  )
  c.scale(1.14, 1)
  c.fill(path)
  c.restore()
}
function clothMaterial() {
  const m = mat(0xffffff, 0.013, 0.886)
  m.name = 'Seat inserts'
  m.map = tex(256, 256, (c) => {
    let seed = 2212
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        seed = (seed * 16807) % 2147483647
        const k = Math.round(
          (15 * seed) / 2147483647 +
            3 * Math.sin(0.098 * x + 0.5 * Math.sin(0.294 * y)) * Math.sin(0.098 * y) +
            6 * ((x + 2 * y) % 3),
        )
        c.fillStyle = 'rgb(' + (k + 2) + ',' + (76 + k) + ',' + (148 + k) + ')'
        c.fillRect(x, y, 1, 1)
      }
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  m.map.repeat.set(1.25, 3)
  return m
}
function getTrim(f: Finish) {
  const stock = (name: string, color: number, metalness = 0.04, roughness = 0.5) => {
    const m = mat(color, metalness, roughness)
    m.name = name
    return m
  }
  const vinyl = stock('Padded vinyl', 0x2a2b30, 0.053, 0.521)
  const steel = stock('Anthracite trim', 0x484a50, 0.26, 0.46)
  const metal = stock('Brushed alloy', 0xb8bbb9, 0.626, 0.31)
  const suede = stock('Bucket bolsters', 0x2e3035, 0.009, 0.867)
  const cloth = clothMaterial()
  const stitch = stock('Cherry red stitch', 0xa41d2d, 0.018, 0.65)
  const graphite = stock('Graphite console trim', 0x5d6166, 0.36, 0.462)
  const carpet = stock('Charcoal carpet', 0x242429, 0.028, 0.884)
  const red = stock('Belt latch', 0xd32e2d, 0.05, 0.404)
  return { ...f, vinyl, steel, metal, suede, cloth, carpet, red, stitch, graphite }
}
type Trim = ReturnType<typeof getTrim>
const SEAT = [
  [0, -0.066, 0.221, 0.186, 0.006],
  [0.052, -0.087, 0.28, 0.207, 0.012],
  [0.101, -0.061, 0.302, 0.226, 0.023],
  [0.15, -0.011, 0.311, 0.231, 0.034],
  [0.25, 0.086, 0.287, 0.233, 0.055],
  [0.358, 0.192, 0.26, 0.231, 0.062],
  [0.467, 0.286, 0.257, 0.227, 0.043],
  [0.52, 0.331, 0.286, 0.222, 0.066],
  [0.59, 0.351, 0.355, 0.224, 0.098],
  [0.682, 0.367, 0.442, 0.227, 0.11],
  [0.77, 0.385, 0.536, 0.226, 0.094],
  [0.87, 0.416, 0.648, 0.224, 0.084],
  [0.98, 0.449, 0.778, 0.235, 0.074],
  [1.011, 0.46, 0.821, 0.24, 0.073],
  [1.049, 0.475, 0.861, 0.216, 0.068],
  [1.098, 0.49, 0.908, 0.165, 0.046],
  [1.168, 0.516, 0.999, 0.135, 0.026],
  [1.246, 0.543, 1.099, 0.129, 0.022],
  [1.287, 0.565, 1.128, 0.098, 0.012],
  [1.31, 0.596, 1.138, 0.058, 0.002],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { cloth, suede, vinyl, seal, dark } = f
  const { block, disk, ring } = tools(g)
  const end = 1.31
  const face = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      y = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3)
    const dx = spline(SEAT, t + 0.002) - spline(SEAT, t - 0.002)
    const dy = spline(SEAT, t + 0.002, 2) - spline(SEAT, t - 0.002, 2)
    const d = Math.hypot(dx, dy),
      a = Math.abs(k)
    const roll = spline(SEAT, t, 4) * (smooth(0.577, 0.885, a) - 0.378 * smooth(0.883, 1, a))
    const cross = (1 - smooth(0.601, 0.721, a)) * smooth(0.042, 0.105, t) * (1 - smooth(1.238, end, t))
    const ribs = cross * (0.018 - 0.003 * Math.cos((t * PI) / 0.247) ** 14)
    const depth = back ? -0.061 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(1.244, end, t), 1 - smooth(0.04, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  // Continuous fabric patch with a cut-through harness opening and a folded border.
  const band = (t: number) => mix(0.589, 0.469, smooth(0.46, 0.86, t))
  const low = (a: number) => 1.137 - 0.022 * a * a - 0.011 * a ** 8
  const high = (a: number) => 1.204 - 0.051 * a * a - 0.049 * a ** 8
  const stripes = [
    (a: number) => 0.059 - a ** 2 * 0.017,
    () => 0.472,
    () => 0.553,
    (a: number) => 0.855 - 0.021 * a * a,
    (a: number) => 0.939 - 0.006 * a * a,
    low,
    high,
    () => end,
  ]
  for (const side of [0, 1]) {
    for (const [j, start] of stripes.entries()) {
      if ([5, 7].includes(j)) continue
      patch(
        g,
        'Twin-tone seat fabric',
        !side && [0, 2, 4].includes(j) ? cloth : suede,
        32,
        Math.ceil((stripes[j + 1](0) - start(0)) * 108),
        (u, v) => {
          const a = 2 * u - 1,
            t = mix(start(a), stripes[j + 1](a), v)
          return face(t, a * band(t), !!side)
        },
        !!side,
      )
    }
    patch(
      g,
      'Cushion end',
      suede,
      32,
      6,
      (u, v) => {
        const a = 2 * u - 1,
          t = stripes[0](a) * v
        return face(t, a * band(t), !!side)
      },
      !!side,
    )
  }
  for (const curve of [low, high]) {
    const edge = (u: number, back = false) => {
      const a = 2 * u - 1,
        t = curve(a)
      return face(t, a * band(t), back)
    }
    patch(g, 'Harness pass-through', dark, 32, 3, (u, v) => edge(u).lerp(edge(u, true), v))
    sweep(g, 'Harness beading', dark, 0.0046, (t) => edge(t), 36)
  }
  const logo = legend(
    g,
    'STI embroidery',
    [0.064, 0.026],
    [-0.002 + face(0.891, 0).x, face(0.891, 0).y, z],
    (c) => stiMark(c, 256, 128, 450, '#f33b60'),
  )
  logo.material.alphaTest = 0.35
  logo.rotation.set(0, -PI / 2, -0.232, 'ZXY')
  for (const s of [-1, 1]) {
    for (const b of [false, true]) {
      patch(
        g,
        'Side bolster',
        suede,
        13,
        125,
        (u, v) => face(end * v, s * mix(band(end * v), 1, u), b),
        b !== s < 0,
      )
    }
    sweep(g, 'Seat seam', vinyl, 0.0015, (t) => face(end * t, s * band(end * t)), 115)
    for (let i = 0; i < 92; i++) {
      const t = 0.069 + i * 0.01115
      const seam = (a: number) => face(a, s * (band(a) + 0.016))
      const p = seam(t),
        q = seam(t + 0.006)
      trace(g, 'Contrast stitching', f.stitch, 0.00081, [p, q], 4, false, 1)
    }
    patch(g, 'Seat side', suede, 5, 111, (u, v) =>
      face(end * v, s)
        .lerp(face(end * v, s, true), u)
        .add(V(0, 0, 0.009 * s * Math.sin(PI * u))),
    )
    const cap = s < 0 ? 0 : end
    patch(g, 'Binding', suede, 25, 3, (u, v) => face(cap, 2 * u - 1).lerp(face(cap, 2 * u - 1, true), v))
    block(dark, [0.114, 0.207, z + s * 0.163], [0.472, 0.049, 0.031], 0.005)
    block(dark, [0.247, 0.256, z + s * 0.216], [0.231, 0.073, 0.034], 0.014)
    disk(vinyl, [0.164, 0.258, z + s * 0.234], 0.032, 0.024)
    ring(dark, [0.164, 0.258, z + s * 0.247], 0.023, 0.003, 22)
    disk(vinyl, [0.328, 0.287, z + s * 0.215], 0.058, 0.027)
    block(vinyl, [0.311, 0.289, z + s * 0.235], [0.103, 0.021, 0.017], 0.006, 0.371)
  }
  block(seal, [0.118, 0.226, z], [0.421, 0.071, 0.392], 0.024)
}
function steering(f: Trim) {
  const { vinyl, dark, steel, seal } = f
  const wheel = new T.Group()
  const column = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { disk, line } = tools(column)
  const { ring } = tools(wheel)
  disk(seal, [0, 0, -0.135], 0.057, 0.272, 32)
  for (let j = 0; j < 6; j++) disk(vinyl, [0, 0, -0.093 + j * 0.007], 0.058, 0.005)

  // Three-spoke Nardi. The column and switches stay fixed as the rim turns.
  const hub = tools(wheel)
  add(wheel, 'Leather rim', new T.TorusGeometry(0.168, 0.0167, 14, 95), dark, 0, 0, 0.022)
  ring(vinyl, [0, 0, 0.022], 0.1515, 0.0013, 92)
  for (const a of [0.056, PI - 0.056, -PI / 2]) {
    const join = new T.Group()
    wheel.add(join)
    join.rotation.z = a
    const pad = tools(join).block
    pad(dark, [0.127, 0, 0.021], [0.082, 0.051, 0.036], 0.016)
    pad(dark, [0.152, 0, 0.021], [0.028, 0.069, 0.034], 0.012)
    pad(seal, [0.108, 0, 0.021], [0.005, 0.05, 0.035], 0.0024)
  }
  const airbag = new T.Shape()
  airbag.moveTo(0.102, 0.029)
  airbag.bezierCurveTo(0.085, 0.033, 0.056, 0.073, 0, 0.073)
  airbag.bezierCurveTo(-0.056, 0.073, -0.085, 0.033, -0.102, 0.029)
  airbag.lineTo(-0.102, -0.014)
  airbag.bezierCurveTo(-0.055, -0.035, -0.042, -0.081, -0.026, -0.106)
  airbag.lineTo(0.026, -0.106)
  airbag.bezierCurveTo(0.042, -0.081, 0.055, -0.035, 0.102, -0.014)
  airbag.closePath()
  add(
    wheel,
    'SRS cover',
    new T.ExtrudeGeometry(airbag, {
      depth: 0.023,
      bevelSegments: 4,
      bevelThickness: 0.013,
      bevelSize: 0.005,
      curveSegments: 11,
    }),
    vinyl,
  )
  hub.disk(dark, [0, 0.006, 0.037], 0.041, 0.007, 48)
  ring(steel, [0, 0.006, 0.041], 0.039, 0.002, 50)
  ring(f.metal, [0, 0.006, 0.042], 0.034, 0.0008, 56)
  hub.disk(seal, [0, 0.006, 0.041], 0.033, 0.004, 52)
  const sti = legend(wheel, 'STI horn emblem', [0.053, 0.035], [0, 0.006, 0.044], (c) => {
    const { print } = printing(c)
    c.scale(1, 1.4)
    stiMark(c, 256, 101, 338, '#f11e6a')
    print('NARDI', 256, 26, 32, '#b8bcbe')
  })
  sti.material.alphaTest = 0.28
  const nardi = legend(wheel, 'Nardi badge', [0.029, 0.008], [0, -0.127, 0.04], (c) => {
    const { print } = printing(c)
    print('N A R D I', 256, 126, 95, '#a8a7a4')
  })
  nardi.material.alphaTest = 0.27
  for (let j = 0; j < 155; j++) {
    const a = (2 * PI * j) / 155
    if (Math.abs(Math.sin(a)) < 0.24 || Math.abs(a - 1.5 * PI) < 0.204) continue
    for (const t of [-1, 1]) {
      const p = (a: number, k: number) =>
        V((0.154 + k * 0.002) * Math.cos(a), (0.154 + k * 0.002) * Math.sin(a), 0.0318 + k * 0.003)
      trace(wheel, 'Rim cross-stitch', f.stitch, 0.00063, [p(a, 0), p(a + t * 0.016, 1)], 4, false, 1)
    }
  }
  for (const s of [-1, 1]) {
    line(
      dark,
      0.007,
      [
        [s * 0.033, 0.015, -0.11],
        [s * 0.168, 0.049, -0.076],
      ],
      1,
    )
    line(
      vinyl,
      0.014,
      [
        [s * 0.121, 0.043, -0.084],
        [s * 0.182, 0.053, -0.072],
      ],
      1,
    )
    const cap = tools(column)
    const barrel = cap.disk(vinyl, [s * 0.181, 0.053, -0.072], 0.014, 0.007)
    barrel.rotation.y = s * PI * 0.438
    barrel.rotation.x = -0.161
    const lever = legend(
      column,
      s > 0 ? 'Headlights' : 'Wipers',
      [0.044, 0.015],
      [s * 0.153, 0.048, -0.062],
      (c) => {
        const { print } = printing(c)
        print(s > 0 ? '◁  ↔  ▷' : 'INT   LOW', 255, 68, 77)
        print(s > 0 ? 'OFF     ON' : 'OFF   HIGH', 255, 181, 72)
      },
    )
    ;(lever.material as T.MeshBasicMaterial).alphaTest = 0.25
    lever.rotation.set(0, -s * 0.199, s * 0.16, 'ZXY')
    for (const a of [0.383, 1.862]) {
      const seam = new T.Group()
      seam.rotation.z = s > 0 ? a : PI - a
      wheel.add(seam)
      tools(seam).ring(steel, [0.169, 0, 0.021], 0.015, 0.00088, 16).rotation.x = PI / 2
    }
  }
  return { column, wheel }
}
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
  const m = new T.MeshBasicMaterial({ color: 0xff432c, toneMapped: false, side: T.DoubleSide })
  m.name = name
  const needle = new T.Shape()
  needle.moveTo(-0.035 * size, -0.12 * size)
  needle.lineTo(0.035 * size, -0.12 * size)
  needle.lineTo(0.015 * size, 0.88 * size)
  needle.lineTo(-0.015 * size, 0.88 * size)
  needle.closePath()
  return add(g, name, new T.ShapeGeometry(needle), m, x, y, z)
}

const sweepAngle = PI * 1.59
const angleFromRpm = (rpm: number) => PI * 0.795 - (sweepAngle * Math.min(9000, Math.max(0, rpm))) / 9000

function dialArt(name: string) {
  const face = new T.MeshBasicMaterial({ toneMapped: false, color: 0xe0e0e8 })
  face.name = name
  face.map = tex(512, 512, (c) => {
    c.translate(256, 256)
    c.scale(2.56, 2.56)
    const { print, radial, pivot } = printing(c)
    const base = c.createRadialGradient(0, 0, 0, 0, 0, 100)
    base.addColorStop(0, '#fffbef')
    base.addColorStop(0.78, '#f3eee6')
    base.addColorStop(1, '#bbb8ae')
    c.fillStyle = base
    c.fillRect(-100, -100, 200, 200)
    const ink = '#1b1e26'
    if (name === 'Tachometer' || name === 'Speedometer') {
      const rpm = name === 'Tachometer'
      const start = -0.795 * PI
      const range = sweepAngle
      for (let i = 0; i <= 45; i++) {
        const a = start + (range * i) / 45,
          major = i % 5 === 0
        const hue = rpm && i >= 39 ? '#c12c2e' : ink
        radial(a, major ? 82 : 90, 99, major ? 2.9 : 1.36, hue)
        if (major) {
          c.save()
          c.translate(70 * Math.sin(a), -70 * Math.cos(a))
          c.transform(1, 0, -0.21, 1, 0, 0)
          print(String((i / 5) * (rpm ? 1 : 20)), 0, 0, rpm ? 17 : 14, hue)
          c.restore()
        }
      }
      c.fillStyle = '#21212a'
      c.beginPath()
      const w = rpm ? 29 : 18
      c.roundRect(-w, -38, 2 * w, 11, 5)
      c.fill()
      print(rpm ? '×1000r/min' : 'km/h', 0, -32.5, 8.7, silver)
      if (!rpm) {
        c.fillStyle = '#817f6e'
        c.fillRect(-42, 32, 84, 23)
        print('0 2 2 1 2 0', 0, 45, 13, '#222625')
        radial(start, -7, 93, 2.68, scarlet)
      } else {
        for (let i = 0; i <= 12; i++) radial(start + range * (0.866 + 0.011 * i), 55, 61, 1.8, '#b2242d')
        c.fillStyle = '#1a1c22'
        c.beginPath()
        c.moveTo(-59, 82)
        c.lineTo(-32, 50)
        c.lineTo(32, 50)
        c.lineTo(59, 82)
        c.lineTo(59, 101)
        c.lineTo(-59, 101)
        c.fill()
        stiMark(c, 0, 40, 35)
      }
    } else {
      const fuel = name === 'Fuel'
      c.translate(24, 30)
      for (let j = 0; j < 9; j++)
        radial(-1.627 + j * 0.192, j % 4 === 0 ? 89 : 99, 110, j % 4 === 0 ? 6 : 3, ink)
      print(fuel ? 'F' : 'H', 0, -85, 27, ink)
      print(fuel ? 'E' : 'C', -68, 1, 27, ink)
      print(fuel ? 'FUEL' : 'TEMP', -29, -44, 16, ink)
      radial(fuel ? -0.466 : -0.99, -11, 105, 6, scarlet)
      c.scale(2.5, 2.5)
    }
    pivot()
  })
  return face
}

function instrumentPanel(parent: T.Group, f: Trim) {
  const pod = new T.Group()
  pod.name = 'Instrument binnacle'
  parent.add(pod)
  pod.position.set(-0.34, 0.768, -0.359)
  pod.rotation.set(0, PI / 2, 0.164, 'ZXY')
  const { block, disk, ring } = tools(pod)
  const { vinyl, dark, steel, metal, seal } = f
  const rim = (u: number) => {
    const a = u * 2 - 1
    return V(0.217 * a, 0.105 - 0.03 * a * a - 0.16 * a ** 10, 0.042 + 0.007 * a * a)
  }
  const cover = (u: number, v: number) => {
    const p = rim(u)
    p.y -= 0.051 * v * v
    p.z -= 0.194 * v
    return p
  }
  patch(pod, 'Instrument hood', vinyl, 60, 12, cover)
  patch(pod, 'Binnacle lining', seal, 60, 4, (u, v) => cover(u, v * 0.42).add(V(0, -0.009, 0)))
  sweep(pod, 'Lipped edge', vinyl, 0.008, (t) => rim(t), 62)
  sweep(pod, 'Instrument seal', dark, 0.0028, (t) => rim(t).add(V(0, -0.008, 0.001)), 62)
  patch(pod, 'Sculpted fascia', steel, 64, 8, (u, v) => {
    const p = rim(u)
    p.y = mix(-0.134, p.y - 0.004, v)
    p.z = -0.003 - 0.003 * (2 * u - 1) ** 4
    return p
  })
  for (const s of [-1, 1])
    patch(pod, 'Hood return', steel, 10, 2, (u, v) =>
      cover(s < 0 ? 0 : 1, u).setY(mix(cover(s < 0 ? 0 : 1, u).y, -0.129, v)),
    )
  const dial = (name: string, x: number, y: number, r: number) => {
    disk(seal, [x, y, 0], r + 0.007, 0.016, 52)
    ring(steel, [x, y, 0.008], r + 0.003, 0.0035, 52)
    ring(metal, [x, y, 0.009], r + 0.0015, 0.0015, 54)
    add(pod, name, new T.CircleGeometry(r, 60), dialArt(name), x, y, 0.009)
  }
  dial('Tachometer', 0, 0.01, 0.054)
  dial('Speedometer', 0.106, 0.003, 0.044)
  dial('Fuel', -0.131, 0.007, 0.019)
  dial('Coolant', -0.083, 0.007, 0.019)
  const needle = pointer(pod, 'Tachometer needle', 0, 0.01, 0.012, 0.054)
  disk(seal, [0, 0.01, 0.014], 0.008, 0.004, 34)
  disk(vinyl, [0, 0.01, 0.016], 0.007, 0.002, 32)
  disk(dark, [0.067, -0.038, 0.019], 0.0034, 0.04)
  disk(vinyl, [0.067, -0.038, 0.036], 0.0042, 0.016)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++)
      disk(dark, [s * (0.055 + 0.019 * i), 0.07 - 0.004 * i, 0.004], 0.007, 0.006)
  }
  block(dark, [-0.116, -0.035, 0.002], [0.104, 0.022, 0.01], 0.004)
  const centerDiff = legend(pod, 'DCCD indicator', [0.093, 0.012], [-0.116, -0.035, 0.008], (c) => {
    const { print } = printing(c)
    c.scale(1, 1.9)
    print('DCCD', 62, 68, 39, '#b3afa3')
    print('FREE', 179, 68, 38, '#c8d3cc')
    print('LOCK', 438, 68, 38, '#b3afa3')
    for (let j = 0; j < 6; j++) {
      c.fillStyle = j === 0 ? '#77e07a' : '#37423d'
      c.fillRect(237 + j * 22, 42, 14, 51)
    }
  })
  centerDiff.material.alphaTest = 0.27
  return (rpm: number) => {
    needle.rotation.z = angleFromRpm(rpm)
  }
}
function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, steel } = f
  const { block } = tools(g)

  // One upper crash pad, separate lower glovebox, outer air registers and centre storage lid.
  const bank = (u: number, v: number) => {
    const z = (2 * u - 1) * 0.69
    const upper = 0.821 + 0.019 * Math.exp(-(((z + 0.36) / 0.22) ** 2)) - 0.026 * (z / 0.697) ** 6
    const inner = smooth(-0.094, -0.154, z) * smooth(-0.624, -0.558, z)
    return V(
      -0.665 +
        0.129 * (z / 0.67) ** 2 +
        v * (0.357 - 0.129 * (z / 0.67) ** 2) +
        (0.042 - 0.147 * inner) * v ** 3,
      upper + 0.011 * Math.sin(v * PI) - 0.108 * v ** 7,
      z,
    )
  }
  patch(g, 'Padded cowl', vinyl, 86, 30, bank)
  for (const s of [0, 1]) {
    patch(g, 'Cowl edge', vinyl, 28, 9, (u, v) => {
      const p = bank(s, u)
      return V(p.x, mix(p.y, 0.51, v), p.z)
    })
    const side = s ? 1 : -1
    block(vinyl, [-0.41, 0.567, 0.673 * side], [0.283, 0.243, 0.037], 0.016)
    block(dark, [-0.368, 0.544, 0.693 * side], [0.213, 0.16, 0.013], 0.006)
    const trim = tools(g)
    for (let j = 0; j < 2; j++) trim.disk(seal, [-0.429 + 0.129 * j, 0.548, 0.701 * side], 0.009, 0.004)
    const z = s ? 0.266 : -0.266
    block(seal, [-0.526, s ? 0.829 : 0.848, z], [0.029, 0.006, 0.322], 0.002)
    for (const j of [-1, 0, 1])
      block(vinyl, [-0.526 + j * 0.008, s ? 0.833 : 0.852, z], [0.003, 0.003, 0.32])
  }
  patch(g, 'Backing panel', vinyl, 86, 12, (u, v) => {
    const p = bank(u, 1)
    p.y -= 0.265 * v
    p.x -= 0.112 * v * v
    return p
  })
  block(dark, [-0.413, 0.535, 0], [0.27, 0.212, 1.362], 0.041)
  block(seal, [-0.269, 0.637, 0], [0.062, 0.023, 1.341], 0.011)
  block(vinyl, [-0.364, 0.656, -0.352], [0.178, 0.094, 0.506], 0.021)
  block(seal, [-0.588, 0.624, 0], [0.085, 0.329, 1.345], 0.029)
  const outer = new T.Group()
  outer.position.set(-0.265, 0.642, 0)
  outer.rotation.set(0, PI / 2, 0.134, 'ZXY')
  g.add(outer)
  const pad = tools(outer).block
  pad(dark, [-0.365, -0.105, 0], [0.455, 0.162, 0.058], 0.023)
  pad(seal, [-0.365, -0.102, 0.029], [0.424, 0.147, 0.008], 0.004)
  pad(vinyl, [-0.365, -0.103, 0.031], [0.417, 0.14, 0.011], 0.005)
  pad(dark, [-0.365, -0.068, 0.04], [0.081, 0.041, 0.012], 0.006)
  pad(steel, [-0.365, -0.063, 0.046], [0.069, 0.018, 0.006], 0.002)
  pad(seal, [-0.368, 0.082, 0.006], [0.406, 0.15, 0.032], 0.016)
  pad(vinyl, [-0.368, 0.082, 0.015], [0.4, 0.146, 0.034], 0.017)
  pad(dark, [-0.368, 0.065, 0.036], [0.07, 0.046, 0.009], 0.004)
  pad(steel, [-0.368, 0.065, 0.04], [0.055, 0.034, 0.005], 0.003)
  for (const s of [-1, 1]) {
    const d = s * 0.627
    pad(vinyl, [d, 0.071, -0.034], [0.136, 0.172, 0.123], 0.034)
    louver(outer, f, d, 0.065, 0.023, 0.086, 0.058)
    const vent = oval(g, 'Demister', seal, V(-0.389, 0.805, s * 0.582), 0.04, 0.008, 0.058)
    vent.rotation.y = -0.768 * s
    for (let j = -2; j <= 2; j++) {
      const slat = block(
        vinyl,
        [-0.389 + 0.011 * j, 0.811, s * 0.582 + 0.011 * j * s],
        [0.004, 0.005, 0.073],
      )
      slat.rotation.y = -0.768 * s
    }
  }
  pad(dark, [0.398, -0.107, 0.004], [0.554, 0.176, 0.077], 0.028)
  pad(seal, [0.574, -0.062, 0.042], [0.148, 0.058, 0.01], 0.004)
  for (let j = 0; j < 4; j++) {
    pad(vinyl, [0.522 + j * 0.035, -0.062, 0.05], [0.031, 0.049, 0.015], 0.004)
    if (j % 2 === 1) pad(steel, [0.522 + j * 0.035, -0.057, 0.059], [0.018, 0.009, 0.004], 0.001)
  }

  const key = tools(outer)
  key.disk(seal, [0.467, -0.067, 0.042], 0.026, 0.016, 35)
  key.disk(steel, [0.467, -0.067, 0.053], 0.022, 0.008, 32)
  key.disk(f.metal, [0.467, -0.067, 0.058], 0.014, 0.003, 28)
  pad(dark, [0.467, -0.067, 0.06], [0.016, 0.002, 0.002], 0.001, 0.114)
  const legends = legend(outer, 'Mirror switches', [0.113, 0.012], [0.594, -0.071, 0.059], (c) => {
    c.scale(1, 1.8)
    printing(c).print('MIRROR             FOG', 256, 67, 42, '#c1c5ce')
  })
  legends.material.alphaTest = 0.29
  return instrumentPanel(g, f)
}

function centreStack(g: T.Group, f: Trim) {
  const stack = new T.Group()
  g.add(stack)

  stack.position.set(-0.223, 0.522, 0)
  stack.rotation.set(0, PI / 2, 0.112, 'ZXY')
  const { steel, vinyl, seal, dark, red, metal, graphite } = f
  const { block, disk, ring } = tools(stack)
  block(vinyl, [0, 0.193, -0.068], [0.279, 0.228, 0.158], 0.038)
  block(seal, [0, 0.25, 0.006], [0.254, 0.09, 0.017], 0.008)
  block(vinyl, [0, 0.251, 0.011], [0.25, 0.085, 0.017], 0.008)
  block(dark, [0, 0.227, 0.02], [0.074, 0.027, 0.012], 0.005)
  block(seal, [0, 0.225, 0.026], [0.06, 0.016, 0.005], 0.002)
  for (const s of [-1, 1]) louver(stack, f, 0.061 * s, 0.156, 0.008, 0.106, 0.06)
  block(seal, [0, 0.094, 0.015], [0.244, 0.029, 0.023], 0.006)
  block(vinyl, [-0.046, 0.094, 0.026], [0.14, 0.022, 0.008], 0.004)
  block(dark, [0.049, 0.094, 0.027], [0.042, 0.022, 0.008], 0.003)
  block(red, [0.094, 0.094, 0.026], [0.039, 0.022, 0.009], 0.004)
  const hazard = legend(stack, 'Hazard switch', [0.026, 0.015], [0.094, 0.094, 0.031], (c) => {
    printing(c).print('△', 256, 125, 203)
  })
  hazard.material.alphaTest = 0.35
  block(dark, [0, -0.043, -0.069], [0.273, 0.299, 0.154], 0.028)
  block(graphite, [0, -0.039, 0.002], [0.247, 0.254, 0.025], 0.012)
  block(vinyl, [0, 0.035, 0.015], [0.212, 0.087, 0.01], 0.005)
  for (const j of [-1, 0, 1]) {
    const x = 0.066 * j,
      cy = 0.038
    disk(seal, [x, cy, 0.021], 0.031, 0.008, 40)
    const panel = legend(
      stack,
      ['Fan', 'Temperature dial', 'Air distribution'][j + 1],
      [0.061, 0.061],
      [x, cy, 0.026],
      (c) => {
        c.translate(256, 128)
        c.scale(2.5, 1.25)
        const { print, radial } = printing(c)
        c.fillStyle = '#212329'
        c.beginPath()
        c.arc(0, 0, 99, 0, 2 * PI)
        c.fill()
        if (!j) {
          for (let k = 0; k < 28; k++) {
            const a = -1.16 * PI + k * 0.155
            c.beginPath()
            c.lineWidth = 14
            c.strokeStyle = k < 14 ? '#41a0dc' : '#ee3128'
            c.arc(0, 0, 83, a, a + 0.145)
            c.stroke()
          }
        } else {
          for (const [k, txt] of (j < 0
            ? ['0', '1', '2', '3', '4']
            : ['↖', '↑', '⇳', '⇣', '↺']
          ).entries()) {
            const a = (k - 2) * 0.866
            print(txt, 79 * Math.sin(a), -79 * Math.cos(a), 22)
            radial(a, 55, 60, 3)
          }
        }
      },
    )
    panel.material.alphaTest = 0.23
    disk(vinyl, [x, cy, 0.03], 0.019, 0.009)
    ring(steel, [x, cy, 0.036], 0.018, 0.0015)
    const tilt = [-0.214, 0.024, -0.913][j + 1]
    block(dark, [x, cy, 0.038], [0.04, 0.01, 0.008], 0.004, tilt)
    block(
      metal,
      [x - 0.015 * Math.cos(tilt), cy - 0.015 * Math.sin(tilt), 0.043],
      [0.006, 0.003, 0.002],
      0.001,
      tilt,
    )
  }
  for (let i = 0; i < 4; i++)
    block(dark, [-0.063 + i * 0.042, 0.001, 0.022], [0.039, 0.012, 0.008], 0.004)
  const ac = legend(stack, 'Air conditioning', [0.17, 0.01], [0, 0.001, 0.027], (c) => {
    c.scale(1, 2.45)
    printing(c).print('A/C          ↺        AUTO        OFF', 256, 51, 30)
  })
  ac.material.alphaTest = 0.3
  block(vinyl, [0, -0.15, 0.016], [0.199, 0.045, 0.013], 0.006)
  block(dark, [0.025, -0.149, 0.024], [0.133, 0.03, 0.012], 0.005)
  ring(steel, [-0.068, -0.148, 0.023], 0.017, 0.0027)
  disk(dark, [-0.068, -0.148, 0.027], 0.014, 0.015)
  block(seal, [0, -0.064, 0.018], [0.212, 0.12, 0.011], 0.005)
  block(vinyl, [0, -0.064, 0.025], [0.201, 0.108, 0.011], 0.004)
  block(seal, [0, -0.057, 0.031], [0.149, 0.031, 0.007], 0.002)
  block(seal, [0, -0.104, 0.032], [0.105, 0.023, 0.008], 0.003)
  block(dark, [0, -0.104, 0.037], [0.098, 0.005, 0.006], 0.002)
  for (let j = -3; j <= 3; j++) {
    block(dark, [j * 0.021, -0.083, 0.034], [0.019, 0.013, 0.009], 0.002)
    block(steel, [j * 0.024, -0.025, 0.034], [0.022, 0.011, 0.008], 0.002)
  }
  for (const s of [-1, 1]) {
    disk(seal, [0.078 * s, -0.099, 0.036], 0.016, 0.014, 32)
    ring(steel, [0.078 * s, -0.099, 0.043], 0.014, 0.0015)
    block(metal, [0.078 * s, -0.091, 0.045], [0.002, 0.005, 0.002])
    block(steel, [0.086 * s, -0.057, 0.036], [0.012, 0.021, 0.011], 0.003)
  }
  const radio = legend(stack, 'FM tuner', [0.179, 0.064], [0, -0.055, 0.039], (c) => {
    const { print } = printing(c)
    c.fillStyle = '#162926'
    c.fillRect(55, 70, 403, 123)
    c.save()
    c.scale(1, 1.33)
    print('FM1', 105, 98, 28, '#84c297')
    print('82.2', 243, 99, 65, '#a0d9bd')
    print('ST   MHz', 387, 97, 27, '#84c297')
    c.restore()
    for (let j = 0; j < 7; j++) {
      print(['AM', 'FM', 'TAPE', 'CD', 'TUNE', 'SCAN', 'CLK'][j], 49 + 68.5 * j, 11, 14)
      print(String(j + 1), 76 + 60 * j, 240, 18)
    }
  })
  ;(radio.material as T.MeshBasicMaterial).alphaTest = 0.35
}
function consoleTrim(g: T.Group, f: Trim) {
  const { graphite, vinyl, seal, metal, dark, steel, chrome } = f
  const { block } = tools(g)
  block(dark, [0.169, 0.278, 0], [1.102, 0.167, 0.269], 0.04)
  block(vinyl, [-0.278, 0.35, 0], [0.245, 0.115, 0.26], 0.024)
  block(vinyl, [0.139, 0.338, 0], [0.714, 0.109, 0.284], 0.028)
  block(graphite, [0.146, 0.387, 0], [0.617, 0.036, 0.254], 0.016)
  block(vinyl, [0.461, 0.404, 0], [0.213, 0.062, 0.254], 0.025)
  block(seal, [0.253, 0.404, 0.002], [0.172, 0.011, 0.144], 0.005)
  block(graphite, [0.253, 0.411, 0.002], [0.164, 0.008, 0.135], 0.004)
  block(seal, [0.2, 0.416, 0.002], [0.025, 0.004, 0.061], 0.002)
  for (const j of [-1, 0, 1]) {
    block(seal, [0.125, 0.405, 0.032 + 0.047 * j], [0.061, 0.007, 0.039], 0.003)
    block(vinyl, [0.125, 0.411, 0.032 + 0.047 * j], [0.054, 0.009, 0.033], 0.004)
    block(steel, [0.113, 0.416, 0.032 + 0.047 * j], [0.003, 0.002, 0.017])
  }
  for (const x of [0.214, 0.284]) {
    block(seal, [x, 0.405, 0.095], [0.061, 0.007, 0.027], 0.003)
    block(vinyl, [x, 0.409, 0.095], [0.042, 0.015, 0.018], 0.005, -0.095)
  }
  const lever = new T.Group()
  lever.position.set(-0.015, 0.409, 0.026)
  g.add(lever)
  lever.rotation.x = -PI / 2
  const { disk, ring } = tools(lever)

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
  disk(metal, [0, 0, 0.093], 0.018, 0.008, 34)
  disk(dark, [0, 0, 0.115], 0.018, 0.04, 38)
  const knob = (a: number, v: number) => {
    const r = 0.016 + 0.014 * Math.sin(0.69 * PI * v) ** 2
    return V(r * Math.cos(a), r * Math.sin(a), 0.108 + 0.062 * v)
  }
  patch(lever, 'Leather gear knob', vinyl, 48, 15, (u, v) => knob(u * PI * 2, v))
  for (const a of [0.13, -0.13, PI + 0.13, PI - 0.13]) {
    sweep(lever, 'Red thread', f.stitch, 0.001, (v) => knob(a, v))
  }
  disk(vinyl, [0, 0, 0.17], 0.025, 0.003, 40)
  ring(chrome, [0, 0, 0.172], 0.02, 0.001, 42)
  disk(dark, [0, 0, 0.172], 0.018, 0.003, 42)
  const shift = legend(lever, '5MT shift pattern', [0.022, 0.022], [0, 0, 0.174], (c) => {
    c.scale(2, 1)
    const { print } = printing(c)
    for (const [i, t] of ['1', '3', '5', '2', '4', 'R'].entries())
      print(t, 48 + (i % 3) * 79, i > 2 ? 223 : 31, 49)
    c.fillStyle = silver
    for (const x of [48, 127, 206]) c.fillRect(x - 4, 65, 8, 125)
    c.fillRect(48, 123, 158, 8)
  })
  shift.rotation.z = PI / 2
  shift.material.alphaTest = 0.36
  const plaque = legend(g, '22B build plate', [0.108, 0.032], [-0.141, 0.411, 0], (c) => {
    c.fillStyle = '#b5b4ae'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#17244b'
    c.fillRect(9, 12, 494, 232)
    const { print } = printing(c)
    print('IMPREZA', 256, 60, 47)
    print('22B', 108, 171, 89)
    stiMark(c, 254, 174, 144)
    print('VERSION', 409, 177, 33)
  })
  plaque.rotation.set(-PI / 2, 0, PI / 2, 'XYZ')
  const diff = legend(g, 'DCCD wheel markings', [0.072, 0.029], [0.201, 0.419, 0.035], (c) => {
    printing(c).print('FREE      ››      LOCK', 256, 130, 45)
  })
  diff.material.alphaTest = 0.28
  diff.rotation.set(-PI / 2, 0, PI / 2, 'XYZ')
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
  g.scale.set(1.05, 0.977, 0.958)
  g.position.set(0.085, 0.022, 0)
  const { cloth, suede, dark, vinyl, seal, carpet, red } = f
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
      V(0.646 + 0.233 * v, 0.521 - 0.027 * v + 0.006 * Math.sin(PI * 4 * v) ** 2, z + 0.31 * (u - 0.5))
    const back = (u: number, v: number) =>
      V(0.821 + 0.09 * v - 0.007 * Math.sin(PI * 5 * v) ** 2, 0.494 + 0.366 * v, z + 0.31 * (u - 0.5))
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

export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { carpet, red, dark, seal, steel } = trim
  const { block, line } = tools(body)

  const seats = new T.Group()
  seats.position.set(0.026, 0.037, 0)
  body.add(seats)
  block(carpet, [0.149, 0.195, 0], [1.352, 0.019, 1.326])
  block(carpet, [1.087, 0.195, 0], [0.399, 0.019, 1.114])
  block(carpet, [1.285, 0.513, 0], [0.026, 0.621, 1.145])

  block(carpet, [-0.523, 0.469, 0], [0.035, 0.503, 1.316], 0.014)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(dark, [-0.022, 0.24, z(0.65)], [1.277, 0.044, 0.031], 0.013)
    block(seal, [-0.345, 0.223, z(0.369)], [0.42, 0.011, 0.464], 0.005)
    block(carpet, [-0.344, 0.231, z(0.369)], [0.408, 0.006, 0.452], 0.003)
    bucket(seats, trim, z(0.369))
    block(trim.vinyl, [0.832, 0.501, z(0.64)], [0.233, 0.598, 0.073], 0.029)
    block(trim.vinyl, [1.031, 0.71, z(0.64)], [0.394, 0.19, 0.073], 0.035)
    block(trim.cloth, [0.882, 0.702, z(0.595)], [0.432, 0.131, 0.023], 0.011)
    block(trim.vinyl, [0.636, 0.553, z(0.688)], [0.184, 0.621, 0.039], 0.019)
    block(trim.cloth, [0.659, 0.724, z(0.664)], [0.15, 0.144, 0.021], 0.009)
    block(trim.vinyl, [0.627, 0.835, z(0.687)], [0.185, 0.064, 0.07], 0.029)
    block(trim.vinyl, [0.821, 0.847, z(0.676)], [0.293, 0.062, 0.118], 0.03)
    block(trim.vinyl, [1.138, 0.861, z(0.626)], [0.458, 0.067, 0.18], 0.032)
    block(trim.vinyl, [0.746, 0.639, z(0.628)], [0.225, 0.102, 0.118], 0.04)
    block(trim.seal, [0.605, 0.706, z(0.671)], [0.034, 0.213, 0.023], 0.011)
    block(trim.vinyl, [-0.501, 0.456, z(0.647)], [0.075, 0.482, 0.019], 0.008)
    block(dark, [0.873, 0.804, z(0.635)], [0.315, 0.019, 0.084], 0.008)

    patch(body, 'Belt', seal, 2, 18, (u, v) =>
      V(
        0.791 - 0.31 * v ** 1.85,
        0.81 - 0.58 * v,
        z(0.634 + 0.049 * (u - 0.5) + 0.034 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.8, 0.809, z(0.62)], [0.059, 0.055, 0.154], 0.012)
    block(steel, [0.767, 0.808, z(0.622)], [0.009, 0.014, 0.078], 0.003)
    block(dark, [0.425, 0.264, z(0.647)], [0.058, 0.087, 0.078], 0.008)
    block(steel, [0.281, 0.394, z(0.129)], [0.031, 0.115, 0.019], 0.003, -0.3)
    block(dark, [0.298, 0.453, z(0.129)], [0.044, 0.062, 0.028], 0.006, -0.3)
    block(red, [0.308, 0.485, z(0.129)], [0.034, 0.01, 0.023], 0.003, -0.3)
  }
  for (const k of [-1, 0, 1]) {
    const z = -0.369 + k * 0.094,
      gas = k === -1
    const height = gas ? 0.111 : 0.072,
      width = gas ? 0.045 : 0.06
    line(dark, 0.008, [
      [-0.43, 0.309, z],
      [-0.48, 0.409, z],
      [-0.431, 0.541, z],
    ])
    block(trim.metal, [-0.424, 0.308, z], [0.015, height, width], 0.005, 0.235)
    for (const i of gas ? [-3, -2, -1, 0, 1, 2, 3] : [-2, -1, 0, 1, 2])
      block(
        steel,
        [-0.416 - i * 0.00345, 0.309 + i * 0.014, z],
        [0.004, 0.004, width - 0.01],
        0.002,
        0.235,
      )
  }
  block(dark, [-0.459, 0.298, -0.18], [0.027, 0.145, 0.063], 0.011, 0.36)
  for (let i = -4; i <= 4; i++)
    block(trim.vinyl, [-0.446 - i * 0.005, 0.301 + i * 0.013, -0.18], [0.005, 0.006, 0.059], 0.002, 0.36)
  // Ribbed heel pad set into the driver's carpet.
  block(dark, [-0.255, 0.235, -0.356], [0.169, 0.005, 0.297], 0.002)
  for (let j = 0; j < 21; j++)
    block(carpet, [-0.327 + j * 0.0072, 0.238, -0.356], [0.004, 0.003, 0.278], 0.001)

  block(carpet, [1.328, 0.903, 0], [0.367, 0.048, 1.334], 0.02)
  for (const s of [-1, 1]) {
    const gr = tools(body)
    gr.disk(trim.vinyl, [1.319, 0.93, 0.424 * s], 0.086, 0.011, 36).rotation.x = PI / 2
    for (let i = -8; i <= 8; i++) {
      const d = 0.009 * i
      block(dark, [1.319 + d, 0.936, 0.424 * s], [0.004, 0.003, 2 * Math.sqrt(0.08 ** 2 - d * d)])
    }
  }
  rearBench(body, trim)

  const setRpm = dashboard(body, trim)
  const controls = steering(trim)

  centreStack(body, trim)
  consoleTrim(body, trim)
  setRpm(850)
  return { setDisplay: setRpm, ...controls }
}

export function createDoorTrim(
  door: T.Group,
  f: Finish,
  s: number,
  doorSurface: (u: number, v: number, s: number) => T.Vector3,
) {
  const z = (a: number) => a * s

  const { block, disk, ring } = tools(door)
  const { seal, dark, chrome } = f
  const vinyl = mat(0x30323a, 0.045, 0.52)
  vinyl.name = 'Door upholstery'
  const steel = mat(0x474952, 0.19, 0.456)
  steel.name = 'Inner door handle'
  const insert = clothMaterial()
  insert.name = 'Blue door insert'
  const face = (u: number, v: number) => {
    const p = doorSurface(u, v, s)
    p.x += 0.018 * (1 - 2 * u)
    p.y -= 0.028 * v ** 8
    p.z = z(0.714 + 0.02 * (1 - v) ** 8 - 0.009 * Math.sin(PI * v) * Math.sin(PI * u))
    return p
  }
  patch(door, 'Door lining', vinyl, 36, 68, face, s > 0)
  for (const j of [0, 1])
    for (const edge of [(t: number) => face(j, t), (t: number) => face(t, j)]) {
      patch(door, 'Trim return', vinyl, 60, 2, (u, v) => edge(u).setZ(mix(edge(u).z, z(0.745), v)))
      sweep(door, 'Vinyl piping', dark, 0.003, edge, 60)
    }
  sweep(door, 'Window inner seal', dark, 0.009, (t) => face(t, 1).add(V(0, 0.006, z(0.008))), 42)
  const cheek = (u: number, v: number) => {
    const x = mix(
      -0.277 + 0.038 * (2 * v - 1) ** 4,
      0.441 - 0.114 * (1 - v) ** 2 - 0.038 * (2 * v - 1) ** 4,
      u,
    )
    const y = 0.593 + 0.161 * v + 0.041 * u + 0.005 * Math.sin(PI * u)
    const round = Math.sin(v * PI) ** 0.6 * Math.sin(u * PI) ** 0.55
    return V(x, y, z(0.7 - 0.018 * round))
  }
  patch(door, 'Blue suede door panel', insert, 48, 20, cheek, s > 0)
  for (const k of [0, 1])
    for (const edge of [(t: number) => cheek(k, t), (t: number) => cheek(t, k)]) {
      sweep(door, 'Door binding', dark, 0.0041, edge)
      patch(door, 'Lining seal', vinyl, 32, 3, (u, v) => edge(u).add(V(0, 0, z(0.02 * v))))
    }
  const pull = (u: number, v: number) =>
    V(
      mix(-0.292 + 0.028 * (2 * v - 1) ** 4, 0.338 - 0.054 * (2 * v - 1) ** 6, u),
      0.461 + 0.099 * v + 0.046 * u + 0.012 * (2 * u - 1) ** 2,
      z(0.64 + 0.022 * (1 - v) ** 2),
    )
  patch(door, 'Armrest', dark, 42, 16, pull, s > 0)
  for (const j of [0, 1]) {
    patch(door, 'Armrest cap', dark, 44, 4, (u, v) => pull(u, j).add(V(0, 0, z(0.08 * v))))
    patch(door, 'Armrest side', dark, 18, 4, (u, v) => pull(j, u).add(V(0, 0, z(0.08 * v))))
  }
  block(steel, [-0.147, 0.677, z(0.679)], [0.196, 0.091, 0.036], 0.017, 0.045)
  block(seal, [-0.151, 0.677, z(0.661)], [0.124, 0.065, 0.023], 0.011, 0.045)
  block(vinyl, [-0.152, 0.677, z(0.649)], [0.096, 0.035, 0.014], 0.006, 0.045)
  block(dark, [-0.234, 0.675, z(0.66)], [0.013, 0.036, 0.01], 0.002, 0.045)
  block(seal, [0.096, 0.591, z(0.673)], [0.182, 0.011, 0.044], 0.005, 0.078)
  block(steel, [-0.138, 0.578, z(0.674)], [0.214, 0.017, 0.056], 0.005, 0.063)
  for (const j of s < 0 ? [-1, 1] : [0]) {
    block(seal, [-0.139 + 0.033 * j, 0.585 + j * 0.002, z(0.675)], [0.056, 0.016, 0.041], 0.007, 0.065)
    block(dark, [-0.139 + 0.033 * j, 0.593 + j * 0.002, z(0.675)], [0.047, 0.016, 0.034], 0.007, 0.218)
  }
  block(dark, [0.082, 0.408, z(0.687)], [0.537, 0.159, 0.044], 0.019, 0.036)
  block(seal, [0.082, 0.477, z(0.683)], [0.492, 0.011, 0.029], 0.005, 0.036)
  disk(dark, [-0.368, 0.42, z(0.698)], 0.088, 0.03, 52)
  ring(seal, [-0.368, 0.42, z(0.681)], 0.084, 0.003, 52)
  for (let j = -11; j <= 11; j++)
    block(
      vinyl,
      [-0.368, 0.42 + j * 0.0066, z(0.683)],
      [2 * Math.sqrt(0.08 ** 2 - (j * 0.0066) ** 2), 0.003, 0.005],
    )
  const latch = new T.Group()
  latch.position.copy(face(1, 0.47)).add(V(0.002, 0, z(0.018)))
  latch.rotation.set(0, PI / 2, -0.185, 'ZXY')
  door.add(latch)
  const hardware = tools(latch)
  hardware.block(dark, [0, 0, 0.004], [0.029, 0.052, 0.009], 0.004)
  hardware.block(seal, [0, 0, 0.009], [0.022, 0.019, 0.006], 0.003)
  hardware.block(chrome, [0, 0, 0.012], [0.017, 0.006, 0.004], 0.001, -0.24)
  for (const j of [-1, 1]) hardware.disk(chrome, [0, 0.017 * j, 0.011], 0.0025, 0.002)
}
