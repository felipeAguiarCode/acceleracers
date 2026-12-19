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

function tile(repeats: [number, number], carbon = false) {
  const t = tex(256, 256, (c) => {
    let seed = 1308
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const twill = ((Math.floor(x / 8) - Math.floor(y / 8)) & 3) < 2
        const k = twill ? x : y
        const fiber = (k % 8) * 0.41
        const base = carbon
          ? (twill ? 44 : 23) + 8 * Math.sin(fiber) + 4 * Math.sin(k * 4)
          : 48 + 11 * Math.cos((x * PI) / 2) * Math.sin((y * PI) / 2)
        const tone = Math.round(base + rand() * 11)
        c.fillStyle = 'rgb(' + tone + ',' + (tone + 2) + ',' + (tone + (carbon ? 5 : 9)) + ')'
        c.fillRect(x, y, 1, 1)
      }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(...repeats)
  return t
}
function carbonTrim() {
  const carbon = mat(0xffffff, 0.305, 0.313)
  carbon.name = 'Bathurst R carbon trim'
  carbon.map = tile([2, 3], true)
  return carbon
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
  const suede = stock('Bucket bolsters', 0x2b2c31, 0.009, 0.867)
  const cloth = stock('Seat inserts', 0xffffff, 0.008, 0.9)
  cloth.map = tile([1, 3.6])
  const carpet = stock('Charcoal carpet', 0x242429, 0.028, 0.884)
  const red = stock('Belt latch', 0xd32e2d, 0.05, 0.404)
  return { ...f, vinyl, steel, metal, suede, cloth, carpet, red, carbon: carbonTrim() }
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
  [0.87, 0.411, 0.634, 0.228, 0.083],
  [0.98, 0.436, 0.735, 0.213, 0.062],
  [1.023, 0.453, 0.791, 0.185, 0.057],
  [1.091, 0.471, 0.834, 0.152, 0.047],
  [1.173, 0.483, 0.919, 0.137, 0.026],
  [1.246, 0.497, 0.997, 0.131, 0.02],
  [1.278, 0.516, 1.026, 0.114, 0.02],
  [1.31, 0.541, 1.041, 0.082, 0],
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
  const band = 0.616
  patch(g, 'Patterned cloth', cloth, 18, 111, (u, v) => face(v * end, (2 * u - 1) * band))
  patch(g, 'Seat shell', suede, 12, 66, (u, v) => face(v * end, 2 * u - 1, true), true)
  for (const t of [0.247, 0.494, 0.741])
    sweep(g, 'Pleat', suede, 0.00071, (u) => face(t, (u * 2 - 1) * band), 16)
  for (const s of [-1, 1]) {
    patch(g, 'Side bolster', suede, 9, 111, (u, v) => face(end * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Welt', vinyl, 0.00166, (t) => face(end * t, s * band), 76)
    sweep(g, 'Stitching', cloth, 0.0014, (t) => face(0.068 + 1.232 * t, s * 0.961), 76)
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

  // Nardi three-spoke with airbag, stitched leather rim and Mazda wing emblem.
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
  hub.disk(dark, [0, 0.006, 0.037], 0.05, 0.005, 54)
  ring(steel, [0, 0.006, 0.04], 0.048, 0.001, 54)
  hub.disk(vinyl, [0, 0.006, 0.041], 0.046, 0.002, 54)
  oval(wheel, 'Horn boss', seal, V(0, 0.006, 0.042), 0.032, 0.025, 0.007, 40)
  sweep(
    wheel,
    'Wing ring',
    f.metal,
    0.0021,
    (t) => V(0.03 * Math.cos(t * PI * 2), 0.006 + 0.022 * Math.sin(PI * 2 * t), 0.047),
    66,
  )
  for (const s of [-1, 1]) {
    patch(wheel, 'Mazda wing', f.metal, 20, 4, (u, v) =>
      V(
        s * u * 0.027,
        0.006 +
          0.011 * u -
          0.008 * (1 - u) ** 5 -
          (0.007 + 0.003 * Math.sin(PI * u)) * (1 - 0.42 * u) * v,
        0.05 + 0.002 * Math.sin(v * PI),
      ),
    )
    oval(wheel, 'Horn pad rivet', steel, V(0.036 * s, 0.006, 0.042), 0.003, 0.003, 0.002, 14)
  }
  const pad = legend(wheel, 'Airbag script', [0.039, 0.014], [0, -0.062, 0.0365], (c) => {
    const { print } = printing(c)
    print('S R S', 256, 73, 105, '#969698')
    print('A I R B A G', 256, 194, 72, '#787c85')
  })
  ;(pad.material as T.MeshBasicMaterial).alphaTest = 0.3
  hub.block(steel, [0, -0.13, 0.041], [0.017, 0.018, 0.003], 0.001)
  hub.block(dark, [0, -0.13, 0.043], [0.013, 0.014, 0.002], 0.0009)
  const nardi = legend(wheel, 'Nardi badge', [0.011, 0.011], [0, -0.13, 0.0445], (c) => {
    c.fillStyle = '#165f91'
    c.fillRect(0, 0, 512, 256)
    const { print } = printing(c)
    print('N', 256, 123, 221)
  })
  ;(nardi.material as T.MeshBasicMaterial).alphaTest = 0.31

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

const sweepAngle = PI * 1.5
const angleFromRpm = (rpm: number) => PI - (sweepAngle * Math.min(9000, Math.max(0, rpm))) / 9000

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
      const start = rpm ? -PI : -0.777 * PI
      const range = rpm ? sweepAngle : 1.414 * PI
      if (rpm) {
        c.strokeStyle = '#cd3536'
        c.lineWidth = 16
        c.beginPath()
        c.arc(0, 0, 89, start - PI / 2 + (range * 8) / 9, 0)
        c.stroke()
      }
      for (let j = 0; j <= 45; j++) {
        const a = start + (range * j) / 45
        radial(a, j % 5 ? 86 : 78, 97, j % 5 ? 1.38 : 2.76, rpm && j > 40 ? '#f7e7e3' : ink)
        if (j % 5 === 0)
          print(
            String((j / 5) * (rpm ? 1 : 20)),
            64 * Math.sin(a),
            -64 * Math.cos(a),
            rpm ? 17 : 14,
            ink,
          )
      }
      print(rpm ? '×1000r/min' : 'km/h', 0, -36, rpm ? 9 : 10, ink)
      if (!rpm) {
        c.fillStyle = '#19171a'
        c.fillRect(-44, 32, 88, 23)
        print('0 5 1 3 0 8', 0, 45, 13, '#fd7948')
        radial(start, -15, 83, 2.85, scarlet)
      } else {
        print('RE', 35, 33, 9, '#bf3a2e')
      }
    } else {
      const boost = name === 'Boost',
        fuel = name === 'Fuel'
      const mark = fuel ? 1 : -1
      const a = (mark * PI) / 2
      const span = boost ? 2.055 : 1.58
      for (let k = 0; k < 9; k++) {
        const at = a + (k / 8 - 0.5) * span
        const major = k % 4 === 0
        radial(at, major ? 72 : 83, 97, major ? 5.5 : 2.8, ink)
      }
      if (boost) {
        print('+10', -31, -43, 16, ink)
        print('0', -51, 0, 18, ink)
        print('−10', -29, 45, 16, ink)
        print('×10 kPa', 21, -26, 15, ink)
        print('BOOST', 19, 34, 15, ink)
      } else {
        print(fuel ? 'F' : 'H', mark * 37, -40, 20, ink)
        print(fuel ? 'E' : 'C', mark * 37, 40, 20, ink)
        print(fuel ? 'FUEL' : 'TEMP', -mark * 20, -26, 15, ink)
      }
      radial(a + (fuel ? -0.33 : -0.68), -18, 89, 5.4, scarlet)
    }
    pivot()
  })
  return face
}

function instrumentPanel(parent: T.Group, f: Trim) {
  const pod = new T.Group()
  pod.name = 'Instrument binnacle'
  parent.add(pod)
  pod.position.set(-0.261, 0.645, -0.369)
  pod.rotation.set(0, PI / 2, 0.164, 'ZXY')
  const { block, disk, ring } = tools(pod)
  const { vinyl, dark, steel, metal, seal } = f
  const rim = (u: number) => {
    const a = u * 2 - 1
    return V(0.238 * a, 0.087 - 0.058 * a * a - 0.088 * a ** 8 - 0.01 * a, 0.042 + 0.007 * a * a)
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
  patch(pod, 'Sculpted fascia', dark, 64, 8, (u, v) => {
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
  dial('Tachometer', 0, 0.007, 0.062)
  dial('Speedometer', 0.129, -0.007, 0.055)
  dial('Fuel', -0.168, -0.014, 0.032)
  dial('Boost', -0.099, 0.026, 0.028)
  dial('Coolant', -0.097, -0.043, 0.028)
  const needle = pointer(pod, 'Tachometer needle', 0, 0.007, 0.012, 0.066)
  disk(seal, [0, 0.007, 0.014], 0.007, 0.003, 32)
  disk(steel, [0, 0.007, 0.016], 0.005, 0.002, 28)
  for (const s of [-1, 1]) {
    const arrow = legend(pod, 'Turn telltale', [0.014, 0.007], [s * 0.076, 0.054, 0.002], (c) => {
      c.fillStyle = '#224334'
      c.beginPath()
      c.moveTo(0, 48)
      c.lineTo(291, 48)
      c.lineTo(291, 0)
      c.lineTo(511, 127)
      c.lineTo(291, 255)
      c.lineTo(291, 207)
      c.lineTo(0, 207)
      c.fill()
    })
    ;(arrow.material as T.MeshBasicMaterial).alphaTest = 0.4
    if (s === -1) arrow.rotation.z = PI
    block(seal, [0.165 * s, -0.071, 0.002], [0.084, 0.016, 0.008], 0.004)
    for (let j = 0; j < 5; j++)
      block(vinyl, [0.165 * s + 0.015 * (j - 2), -0.071, 0.007], [0.012, 0.01, 0.002])
  }
  return (rpm: number) => {
    needle.rotation.z = angleFromRpm(rpm)
  }
}
function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, steel } = f
  const { block } = tools(g)
  block(vinyl, [-0.424, 0.59, 0], [0.23, 0.219, 1.378], 0.046)
  block(dark, [-0.397, 0.478, 0], [0.241, 0.177, 1.361], 0.046)
  const bank = (u: number, v: number) => {
    const z = (2 * u - 1) * 0.694
    const high = 0.704 + 0.026 * Math.exp(-(((z + 0.37) / 0.24) ** 2)) - 0.014 * (z / 0.7) ** 6
    return V(
      -0.534 + 0.241 * v + (0.067 - 0.125 * smooth(-0.04, -0.161, z)) * v ** 4,
      high + 0.01 * Math.sin(v * PI) - 0.083 * v ** 6,
      z,
    )
  }
  patch(g, 'Padded cowl', vinyl, 76, 27, bank)
  for (const s of [0, 1]) {
    patch(g, 'Cowl edge', vinyl, 24, 4, (u, v) =>
      bank(s, u).lerp(V(-0.36, 0.548, s ? 0.686 : -0.686), v),
    )
    block(seal, [-0.482, s ? 0.712 : 0.731, s ? 0.312 : -0.319], [0.029, 0.006, 0.38], 0.003)
    for (const j of [-1, 0, 1])
      block(vinyl, [-0.482 + j * 0.008, s ? 0.715 : 0.734, s ? 0.312 : -0.319], [0.004, 0.003, 0.373])
  }
  patch(g, 'Knee panel', vinyl, 74, 8, (u, v) => {
    const p = bank(u, 1)
    p.y -= 0.228 * v
    p.x -= 0.058 * v ** 2
    return p
  })
  const box = new T.Group()
  g.add(box)
  box.position.set(-0.226, 0.574, 0.413)
  box.rotation.set(0, PI / 2, 0.16, 'ZXY')
  const pad = tools(box).block
  pad(vinyl, [0, 0, -0.057], [0.565, 0.228, 0.139], 0.055)
  pad(seal, [0, -0.035, 0.012], [0.402, 0.113, 0.012], 0.006)
  pad(vinyl, [0, -0.035, 0.02], [0.394, 0.105, 0.016], 0.008)
  pad(dark, [0, 0.001, 0.029], [0.076, 0.027, 0.008], 0.004)
  pad(steel, [0, -0.001, 0.034], [0.056, 0.012, 0.007], 0.003)
  pad(vinyl, [0.016, 0.077, 0.007], [0.388, 0.083, 0.032], 0.015)
  louver(box, f, -0.245, 0.014, 0.016, 0.047, 0.11)
  const ac = new T.Group()
  g.add(ac)
  ac.position.set(-0.213, 0.657, 0.038)
  ac.rotation.set(0, PI / 2 + 0.155, 0.347, 'ZXY')
  const bb = tools(ac).block
  bb(vinyl, [0, 0, -0.047], [0.256, 0.084, 0.124], 0.031)
  for (const side of [-1, 1]) louver(ac, f, 0.051 * side, 0, 0.013, 0.089, 0.041)
  const lab = legend(box, 'Passenger airbag', [0.055, 0.011], [0.157, 0.056, 0.0235], (c) => {
    const { print } = printing(c)
    print('SRS AIRBAG', 256, 134, 76, '#a5a5a6')
  })
  ;(lab.material as T.MeshBasicMaterial).alphaTest = 0.33
  block(vinyl, [-0.244, 0.482, -0.364], [0.147, 0.095, 0.612], 0.023)
  block(steel, [-0.168, 0.491, -0.586], [0.012, 0.036, 0.054], 0.005)
  return instrumentPanel(g, f)
}

function centreStack(g: T.Group, f: Trim) {
  const stack = new T.Group()
  g.add(stack)
  stack.position.set(-0.182, 0.506, 0.012)
  stack.rotation.set(0, PI / 2 + 0.116, 0.244, 'ZXY')
  const { steel, vinyl, seal, dark, red, metal, carbon } = f
  const { block, disk, ring } = tools(stack)
  const shape = (u: number, v: number) => {
    const left = -0.135 + 0.056 * v ** 6
    const right = 0.139 + 0.018 * v
    return V(
      mix(left, right, u),
      -0.168 + 0.257 * v + (0.016 + 0.04 * u) * v ** 4,
      0.012 - 0.009 * (u - 0.5) ** 2,
    )
  }
  patch(stack, 'Twill centre panel', carbon, 20, 38, shape)
  for (const side of [0, 1]) {
    const edge = (u: number) => shape(side, u)
    sweep(stack, 'Console binding', vinyl, 0.0085, edge)
    patch(stack, 'Console shell', vinyl, 38, 7, (u, v) => edge(u).add(V(0, 0, -0.175 * v)))
    patch(stack, 'Fascia dome', vinyl, 27, 7, (u, v) => shape(u, side).add(V(0, 0, -0.175 * v)))
  }
  sweep(stack, 'Stack brow', vinyl, 0.008, (t) => shape(t, 1))
  const y = 0.062
  for (const side of [-1, 1]) {
    const cy = y + 0.007 * side
    const x = 0.024 + 0.061 * side
    const size = 0.036
    disk(seal, [x, cy, 0.016], size + 0.005, 0.01, 44)
    ring(steel, [x, cy, 0.021], size + 0.003, 0.0022, 42)
    const panel = legend(
      stack,
      side < 0 ? 'Temperature dial' : 'Air distribution',
      [size * 2, size * 2],
      [x, cy, 0.022],
      (c) => {
        c.translate(256, 128)
        c.scale(2.5, 1.25)
        const { print } = printing(c)
        c.fillStyle = '#101217'
        c.beginPath()
        c.arc(0, 0, 99, 0, 2 * PI)
        c.fill()
        if (side < 0) {
          for (let j = 0; j < 30; j++) {
            const a = -PI * 1.26 + j * 0.16
            c.beginPath()
            c.lineWidth = 15
            c.strokeStyle = j < 15 ? '#4096cf' : '#c7332e'
            c.arc(0, 0, 84, a, a + 0.14)
            c.stroke()
          }
        } else {
          for (const [i, txt] of ['↖', '↑', '⇳', '⇣', '↺'].entries()) {
            const a = (i - 2) * 0.96
            print(txt, 74 * Math.sin(a), -74 * Math.cos(a), 26)
          }
        }
      },
    )
    ;(panel.material as T.MeshBasicMaterial).alphaTest = 0.2
    disk(vinyl, [x, cy, 0.027], 0.022, 0.011)
    ring(steel, [x, cy, 0.033], 0.021, 0.0013, 26)
    const a = side < 0 ? 0.022 : -1.081
    block(dark, [x, cy, 0.036], [0.048, 0.011, 0.008], 0.004, a)
    block(metal, [x, cy, 0.041], [0.043, 0.004, 0.002], 0.001, a)
  }
  disk(dark, [0.024, 0.083, 0.017], 0.015, 0.015)
  disk(steel, [0.024, 0.083, 0.023], 0.012, 0.005)
  disk(seal, [-0.093, 0.029, 0.019], 0.019, 0.014)
  disk(red, [-0.093, 0.029, 0.025], 0.016, 0.009, 32)
  disk(steel, [0.024, 0.016, 0.018], 0.019, 0.013)
  disk(vinyl, [0.024, 0.016, 0.026], 0.017, 0.011)
  block(dark, [0.023, 0.016, 0.033], [0.038, 0.014, 0.01], 0.004, 0.37)
  block(metal, [0.023, 0.016, 0.039], [0.024, 0.003, 0.002], 0.001, 0.37)
  for (const [name, x, y, size] of [
    ['A/C', 0.024, 0.083, 0.015],
    ['△', -0.093, 0.029, 0.021],
  ] as const) {
    const badge = legend(stack, name, [size, size], [x, y, 0.031], (c) => {
      c.scale(2, 1)
      const { print } = printing(c)
      print(name, 128, 124, name === 'A/C' ? 105 : 186)
    })
    ;(badge.material as T.MeshBasicMaterial).alphaTest = 0.3
  }
  for (const j of [-1, 1]) block(dark, [0.081 + j * 0.018, 0.012, 0.018], [0.033, 0.013, 0.012], 0.004)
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
    c.fillStyle = '#142428'
    c.fillRect(55, 70, 403, 123)
    c.save()
    c.scale(1, 1.33)
    print('FM1', 105, 98, 28, '#ffbd5e')
    print('78.7', 243, 99, 65, '#ffba63')
    print('ST   MHz', 387, 97, 27, '#ffbd5e')
    c.restore()
    for (let j = 0; j < 7; j++) {
      print(['AM', 'FM', 'TAPE', 'CD', 'TUNE', 'SCAN', 'CLK'][j], 49 + 68.5 * j, 11, 14)
      print(String(j + 1), 76 + 60 * j, 240, 18)
    }
  })
  ;(radio.material as T.MeshBasicMaterial).alphaTest = 0.35
}
function consoleTrim(g: T.Group, f: Trim) {
  const { carbon, vinyl, seal, metal, dark, steel, chrome } = f
  const { block } = tools(g)
  block(dark, [0.169, 0.278, 0], [1.102, 0.167, 0.269], 0.04)
  block(vinyl, [0.139, 0.338, 0], [0.714, 0.109, 0.284], 0.028)
  block(carbon, [0.146, 0.387, 0], [0.617, 0.036, 0.254], 0.016)
  block(vinyl, [0.461, 0.404, 0], [0.213, 0.062, 0.254], 0.025)
  block(seal, [0.253, 0.404, 0.002], [0.172, 0.011, 0.144], 0.005)
  block(carbon, [0.253, 0.411, 0.002], [0.164, 0.008, 0.135], 0.004)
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
  lever.position.set(-0.022, 0.409, 0.031)
  g.add(lever)
  lever.rotation.x = -PI / 2
  const { disk, ring } = tools(lever)
  disk(seal, [0, 0, 0], 0.091, 0.012, 54)
  ring(metal, [0, 0, 0.008], 0.084, 0.0056, 62)
  patch(lever, 'Leather gaiter', vinyl, 60, 20, (u, v) => {
    const a = 2 * PI * u
    const r = 0.082 - 0.067 * v + 0.012 * Math.sin(PI * v) * Math.cos(5 * a + v * 3.5)
    return V(
      r * Math.cos(a),
      r * Math.sin(a),
      v * 0.06 + 0.008 * Math.sin(v * PI * 3.4) * Math.sin(PI * v),
    )
  })
  disk(metal, [0, 0, 0.065], 0.021, 0.019, 34)
  disk(carbon, [0, 0, 0.103], 0.02, 0.073, 38)
  ring(chrome, [0, 0, 0.139], 0.017, 0.002, 42)
  disk(metal, [0, 0, 0.14], 0.017, 0.003, 42)
  const shift = legend(lever, '5MT shift pattern', [0.019, 0.019], [0, 0, 0.142], (c) => {
    c.scale(2, 1)
    const { print } = printing(c)
    for (const [i, t] of ['1', '3', '5', '2', '4', 'R'].entries())
      print(t, 48 + (i % 3) * 79, i > 2 ? 223 : 31, 49, '#262831')
    c.fillStyle = '#262831'
    for (const x of [48, 127, 206]) c.fillRect(x - 4, 65, 8, 125)
    c.fillRect(48, 123, 158, 8)
  })
  shift.rotation.z = PI / 2
  ;(shift.material as T.MeshBasicMaterial).alphaTest = 0.4
  const brake = new T.Group()
  brake.position.set(0.197, 0.386, -0.087)
  brake.rotation.z = 0.983
  g.add(brake)
  for (const [y, r, h, m] of [
    [0.051, 0.019, 0.128, dark],
    [0.127, 0.022, 0.018, metal],
    [0.184, 0.021, 0.101, carbon],
    [0.237, 0.019, 0.008, metal],
    [0.247, 0.009, 0.017, chrome],
  ] as const)
    add(brake, 'Handbrake', new T.CylinderGeometry(r, r, h, 28), m, 0, y, 0)
  patch(g, 'Lever boot', vinyl, 36, 10, (u, v) => {
    const a = u * 2 * PI
    return V(
      0.184 + 0.096 * (1 - v * 0.67) * Math.cos(a) - v * 0.072,
      0.407 + v * 0.046,
      0.031 * (1 - 0.38 * v) * Math.sin(a) - 0.088,
    )
  })
}

function rearBench(body: T.Group, f: Trim) {
  const g = new T.Group()
  body.add(g)
  g.scale.set(1.079, 0.83, 0.97)
  g.position.set(0.101, 0.021, 0)
  const { cloth, suede, dark, vinyl, seal, carpet, red } = f
  const { block } = tools(g)
  block(carpet, [0.834, 0.326, 0], [0.377, 0.148, 1.181], 0.026)
  block(suede, [0.852, 0.424, 0], [0.417, 0.091, 1.105], 0.037, -0.095)
  block(vinyl, [1.026, 0.685, 0], [0.122, 0.455, 1.081], 0.023, -0.17)
  block(cloth, [0.95, 0.656, 0], [0.136, 0.464, 0.208], 0.039, -0.23)
  for (const side of [-1, 1]) {
    const z = 0.312 * side
    block(cloth, [0.793, 0.448, z], [0.359, 0.103, 0.447], 0.045, -0.112)
    block(cloth, [0.944, 0.683, z], [0.131, 0.475, 0.464], 0.047, -0.226)
    block(suede, [0.956, 0.931, z], [0.14, 0.101, 0.334], 0.041, -0.205)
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
  seats.position.set(0.095, 0.019, 0)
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
    block(trim.suede, [0.906, 0.605, z(0.604)], [0.307, 0.173, 0.035], 0.022)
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
    block(dark, [-0.424, 0.308, z], [0.015, height, width], 0.005, 0.235)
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
  rearBench(body, trim)

  const setRpm = dashboard(body, trim)
  const controls = steering(trim)

  centreStack(body, trim)
  consoleTrim(body, trim)
  setRpm(850)
  return { setDisplay: setRpm, ...controls }
}

export function createDoorTrim(door: T.Group, f: Finish, s: number) {
  const z = (a: number) => a * s
  const { block, disk, ring, line } = tools(door)
  const { seal, dark, chrome } = f
  const vinyl = mat(0x2e2e36, 0.045, 0.52)
  vinyl.name = 'Door upholstery'
  const carbon = carbonTrim()
  const curve = [
    [0, -0.501, 0.179],
    [0.028, -0.526, 0.336],
    [0.099, -0.541, 0.492],
    [0.254, -0.55, 0.626],
    [0.51, -0.555, 0.724],
    [0.801, -0.543, 0.76],
    [0.93, -0.514, 0.754],
    [1, -0.484, 0.727],
  ]
  const face = (u: number, v: number) => {
    const x = mix(spline(curve, v) + 0.018, spline(curve, v, 2) - 0.018, u)
    const y = mix(0.224, 0.755 + 0.066 * u, v)
    return V(x, y, z(0.71 + 0.019 * (1 - v) ** 8 - 0.012 * Math.sin(PI * v) * Math.sin(PI * u)))
  }
  patch(door, 'Door lining', vinyl, 32, 65, face, s > 0)
  for (const j of [0, 1])
    for (const edge of [(t: number) => face(j, t), (t: number) => face(t, j)]) {
      patch(door, 'Trim return', vinyl, 58, 2, (u, v) => edge(u).setZ(mix(edge(u).z, z(0.747), v)))
      sweep(door, 'Vinyl piping', dark, 0.003, edge, 58)
    }
  sweep(door, 'Window inner seal', dark, 0.009, (t) => face(t, 1).add(V(0, 0.006, z(0.008))), 42)
  const slant = (t: number) =>
    V(-0.354 + 0.995 * t, 0.544 + 0.047 * t + 0.076 * Math.sin(PI * t), z(0.701 - 0.011 * t))
  sweep(door, 'Inset piping', dark, 0.0024, slant)
  const pull = (u: number, v: number) => {
    const x = mix(-0.366 + 0.09 * (1 - v), 0.54 - 0.038 * (2 * v - 1) ** 6, u)
    const y = 0.361 + 0.122 * v + 0.143 * smooth(0.5, 1, u)
    return V(x, y, z(0.695 - 0.022 * Math.sin(PI * v) - 0.012 * v))
  }
  patch(door, 'Armrest', vinyl, 54, 14, pull, s > 0)
  for (const j of [0, 1]) {
    patch(door, 'Armrest cap', vinyl, 54, 3, (u, v) => pull(u, j).add(V(0, 0, z(0.032 * v))))
    patch(door, 'Armrest side', vinyl, 12, 3, (u, v) => pull(j, u).add(V(0, 0, z(0.032 * v))))
  }
  line(
    dark,
    0.024,
    [
      [0.39, 0.556, z(0.679)],
      [0.402, 0.575, z(0.677)],
      [0.434, 0.643, z(0.681)],
      [0.485, 0.673, z(0.69)],
      [0.53, 0.646, z(0.699)],
    ],
    30,
  )
  block(seal, [0.381, 0.57, z(0.654)], [0.03, 0.047, 0.01], 0.005, -0.38)
  block(chrome, [0.381, 0.57, z(0.648)], [0.019, 0.037, 0.006], 0.003, -0.38)
  block(carbon, [-0.074, 0.491, z(0.687)], [0.382, 0.042, 0.057], 0.018, 0.023)
  block(seal, [-0.007, 0.508, z(0.682)], [0.163, 0.021, 0.04], 0.01, 0.023)
  for (const j of s < 0 ? [-1, 1] : [0]) {
    block(seal, [-0.177 + j * 0.024, 0.51, z(0.683)], [0.042, 0.022, 0.028], 0.009)
    block(vinyl, [-0.177 + j * 0.024, 0.519, z(0.683)], [0.032, 0.02, 0.021], 0.009, 0.22)
  }
  const sideVent = new T.Group()
  sideVent.position.set(-0.347, 0.6, z(0.703))
  sideVent.rotation.set(0, s > 0 ? PI + 0.09 : -0.09, -0.18 * s, 'ZXY')
  door.add(sideVent)
  const local = tools(sideVent)
  local.block(carbon, [0, 0, 0.014], [0.159, 0.215, 0.033], 0.015)
  louver(sideVent, { ...f, vinyl, steel: dark }, 0, 0.038, 0.033, 0.097, 0.102)
  local.disk(dark, [0, -0.056, 0.036], 0.031, 0.013, 40)
  local.ring(vinyl, [0, -0.056, 0.044], 0.024, 0.0025)
  local.disk(vinyl, [0, -0.056, 0.047], 0.015, 0.006, 38)
  disk(dark, [0.422, 0.371, z(0.698)], 0.073, 0.017, 40)
  ring(seal, [0.422, 0.371, z(0.686)], 0.072, 0.005, 42)
  for (let j = -9; j <= 9; j++)
    block(
      vinyl,
      [0.422, 0.371 + j * 0.007, z(0.687)],
      [2 * Math.sqrt(0.066 ** 2 - (j * 0.007) ** 2), 0.0035, 0.005],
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
