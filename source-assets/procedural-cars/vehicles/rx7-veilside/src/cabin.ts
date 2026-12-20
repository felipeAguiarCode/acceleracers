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
  carbon.name = 'VeilSide • carbon weave'
  carbon.map = tile([2, 3], true)
  return carbon
}
const inserts = new WeakMap<Finish, T.MeshStandardMaterial>()
function getInsert(f: Finish) {
  const prev = inserts.get(f)
  if (prev) return prev
  const m = mat(0xe92521, 0.08, 0.572)
  m.name = 'Fortune • Alcantara'
  inserts.set(f, m)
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
  const suede = stock('Bucket bolsters', 0x2b2c31, 0.009, 0.867)
  const carpet = stock('Charcoal carpet', 0x242429, 0.028, 0.884)
  const red = stock('Belt latch', 0xd32e2d, 0.05, 0.404)
  const script = mat(0xfbfbfa, 0.01, 0.68)
  script.name = 'VeilSide • embroidery'
  script.alphaTest = 0.29
  script.map = tex(512, 212, (c) => {
    c.font = 'italic 900 119px Arial,sans-serif'
    c.textAlign = 'center'
    c.fillStyle = '#f7f5ec'
    c.fillText('VeilSide', 256, 111, 496)
    c.fillRect(43, 128, 406, 5)
    c.font = '800 39px Arial,sans-serif'
    c.fillText('F O R T U N E', 256, 185)
  })
  const accent = getInsert(f)
  return {
    ...f,
    vinyl,
    steel,
    metal,
    suede,
    carpet,
    red,
    carbon: carbonTrim(),
    accent,
    script,
  }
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
  [0.87, 0.411, 0.634, 0.247, 0.102],
  [0.98, 0.436, 0.735, 0.244, 0.071],
  [1.023, 0.453, 0.791, 0.208, 0.05],
  [1.091, 0.471, 0.834, 0.17, 0.03],
  [1.173, 0.483, 0.919, 0.137, 0.026],
  [1.246, 0.497, 0.997, 0.131, 0.02],
  [1.278, 0.516, 1.026, 0.114, 0.02],
  [1.31, 0.541, 1.041, 0.082, 0],
]

function bucket(g: T.Group, f: Trim, z: number) {
  const { suede, vinyl, seal, dark } = f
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
    const cross =
      (1 - smooth(0.601, 0.721, a)) * smooth(0.042, 0.105, t) * (1 - smooth(1.238, end, t))
    const ribs = cross * (0.018 - 0.003 * Math.cos((t * PI) / 0.247) ** 14)
    const depth = back ? -0.061 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(1.244, end, t), 1 - smooth(0.04, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  const band = 0.616
  // Separate cushions and carbon bucket with two recessed shoulder slots.
  patch(g, 'Seat cushion', f.accent, 26, 85, (u, v) => face(v * 0.999, (2 * u - 1) * band))
  patch(g, 'Upper seat', suede, 26, 48, (u, v) => face(mix(0.999, end, v), (2 * u - 1) * band))
  patch(g, 'Stitched logo', f.script, 18, 13, (u, v) =>
    face(mix(1.155, 1.24, v), (2 * u - 1) * 0.673).add(V(-0.0035, 0, 0)),
  )
  for (const sign of [-1, 1]) {
    const hole = (u: number, t: number) => {
      const exponent = (n: number) => Math.sign(n) * Math.abs(n) ** 0.53
      const sine = exponent(Math.sin(2 * PI * u))
      const cosine = exponent(Math.cos(2 * PI * u))
      const v = 1.066 + t * 0.044 * sine
      const p = face(v, sign * (0.292 + 0.222 * cosine * t))
      return p.add(V(-0.008 - 0.003 * Math.sin(t * PI), 0, 0))
    }
    patch(g, 'Recessed seat port', seal, 48, 5, (u, v) => hole(u, 0.014 + 0.986 * v))
    sweep(g, 'Seat eyelet', f.steel, 0.006, (u) => hole(u, 1), 54)
    sweep(g, 'Eyelet trim', f.accent, 0.002, (u) => hole(u, 0.836).add(V(-0.004, 0, 0)), 54)
  }
  for (const t of [0.19, 0.235, 0.28, 0.56, 0.64, 0.72, 0.8, 0.88, 0.96]) {
    sweep(g, 'Quilt line', suede, 0.00123, (u) => face(t, (u * 2 - 1) * band), 38)
  }
  patch(g, 'Seat shell', f.carbon, 12, 66, (u, v) => face(v * end, 2 * u - 1, true), true)
  for (const t of [0.247, 0.494, 0.741])
    sweep(g, 'Pleat', suede, 0.00071, (u) => face(t, (u * 2 - 1) * band), 16)
  for (const s of [-1, 1]) {
    patch(g, 'Side bolster', suede, 9, 111, (u, v) => face(end * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Welt', vinyl, 0.00166, (t) => face(end * t, s * band), 76)
    sweep(g, 'Stitching', f.accent, 0.0021, (t) => face(0.068 + 1.232 * t, s * 0.961), 76)
    patch(g, 'Seat side', f.carbon, 5, 111, (u, v) =>
      face(end * v, s)
        .lerp(face(end * v, s, true), u)
        .add(V(0, 0, 0.009 * s * Math.sin(PI * u))),
    )
    const cap = s < 0 ? 0 : end
    patch(g, 'Binding', suede, 25, 3, (u, v) =>
      face(cap, 2 * u - 1).lerp(face(cap, 2 * u - 1, true), v),
    )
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

  const hub = tools(wheel)
  const R = 0.166
  add(wheel, 'Suede wheel', new T.TorusGeometry(R, 0.016, 16, 110), f.suede, 0, 0, 0.026)
  ring(f.accent, [0, 0, 0.03], 0.1508, 0.00134, 108)
  for (const a of [0, PI]) {
    const pad = add(
      wheel,
      'Grip',
      new T.TorusGeometry(R, 0.0177, 14, 30, 0.817),
      f.accent,
      0,
      0,
      0.026,
    )
    pad.rotation.z = a - 0.407
  }
  const tick = add(
    wheel,
    'Centre stripe',
    new T.TorusGeometry(R, 0.01682, 14, 8, 0.059),
    f.accent,
    0,
    0,
    0.026,
  )
  tick.rotation.z = PI / 2 - 0.0295
  // Three tapered perforated aluminium spokes. Rim mouldings cover their tips.
  for (const a of [-0.063, PI + 0.063, -PI / 2]) {
    const arm = new T.Group()
    wheel.add(arm)
    arm.rotation.z = a
    const plate = new T.Shape()
    plate.moveTo(0.023, 0.032)
    plate.lineTo(0.146, 0.018)
    plate.lineTo(0.146, -0.018)
    plate.lineTo(0.023, -0.032)
    plate.closePath()
    for (const [x, r] of [
      [0.071, 0.009],
      [0.095, 0.007],
      [0.116, 0.005],
    ]) {
      const bore = new T.Path()
      bore.absarc(x, 0, r, 0, 2 * PI, true)
      plate.holes.push(bore)
    }
    add(
      arm,
      'Perforated spoke',
      new T.ExtrudeGeometry(plate, {
        depth: 0.005,
        bevelThickness: 0.001,
        bevelSize: 0.001,
        bevelSegments: 2,
        curveSegments: 9,
      }),
      f.metal,
      0,
      0,
      0.021,
    )
    tools(arm).block(dark, [0.145, 0, 0.024], [0.039, 0.05, 0.037], 0.012)
  }
  hub.disk(f.carbon, [0, 0, 0.009], 0.052, 0.049, 48)
  hub.disk(f.steel, [0, 0, 0.035], 0.051, 0.007, 48)
  ring(f.metal, [0, 0, 0.038], 0.05, 0.0025, 48)
  hub.disk(f.dark, [0, 0, 0.038], 0.035, 0.009, 48)
  ring(f.accent, [0, 0, 0.042], 0.035, 0.0013, 40)
  for (let k = 0; k < 6; k++) {
    const x = 0.042 * Math.cos((k * PI) / 3),
      y = 0.042 * Math.sin((k * PI) / 3)
    hub.disk(f.metal, [x, y, 0.04], 0.004, 0.004)
    hub.disk(seal, [x, y, 0.042], 0.002, 0.0015, 6)
  }
  const button = legend(wheel, 'Fortune horn button', [0.05, 0.031], [0, 0, 0.043], (c) => {
    c.font = 'italic 900 241px Arial,sans-serif'
    c.textAlign = 'center'
    c.fillStyle = '#efeee3'
    c.fillText('VS', 251, 209, 459)
  })
  ;(button.material as T.MeshBasicMaterial).alphaTest = 0.27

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
        print(s > 0 ? '<  >' : 'INT   LOW', 255, 68, 77)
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
        print('VeilSide', 31, 32, 10, '#bf3a2e')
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
      block(
        vinyl,
        [-0.482 + j * 0.008, s ? 0.715 : 0.734, s ? 0.312 : -0.319],
        [0.004, 0.003, 0.373],
      )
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
          for (const [i, txt] of ['1', '2', '3', '4', '5'].entries()) {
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
    ['!', -0.093, 0.029, 0.021],
  ] as const) {
    const badge = legend(stack, name, [size, size], [x, y, 0.031], (c) => {
      c.scale(2, 1)
      const { print } = printing(c)
      print(name, 128, 124, name === 'A/C' ? 105 : 186)
    })
    ;(badge.material as T.MeshBasicMaterial).alphaTest = 0.3
  }
  for (const j of [-1, 1])
    block(dark, [0.081 + j * 0.018, 0.012, 0.018], [0.033, 0.013, 0.012], 0.004)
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
  const radio = legend(stack, 'Alpine • head unit', [0.179, 0.064], [0, -0.055, 0.039], (c) => {
    const { print } = printing(c)
    c.fillStyle = '#142428'
    c.fillRect(55, 70, 403, 123)
    c.save()
    c.scale(1, 1.33)
    print('ALPINE', 119, 98, 24, '#e3fbff')
    print('78.7', 246, 99, 61, '#50cfff')
    print('ST   MHz', 387, 97, 25, '#e3fbff')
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
  block(vinyl, [0.461, 0.404, 0], [0.244, 0.071, 0.254], 0.025)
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

// The two independent shoulder straps turn through the seat aperture and
// continue over the shell. Their lock plates ride on the front of each strap.
function raceBelts(g: T.Group, f: Trim) {
  const webbing = mat(0xffffff, 0.013, 0.78)
  webbing.name = 'RENOWN • four point straps'
  webbing.map = tex(256, 1024, (c) => {
    c.fillStyle = '#08b978'
    c.fillRect(0, 0, 256, 1024)
    c.fillStyle = '#098155'
    for (let x = 3; x < 256; x += 4) c.fillRect(x, 0, 1, 1024)
    c.fillStyle = '#2b231c'
    c.fillRect(9, 0, 7, 1024)
    c.fillRect(240, 0, 7, 1024)
    c.fillStyle = '#151617'
    c.fillRect(25, 324, 206, 194)
    c.fillStyle = '#eee'
    c.fillRect(25, 333, 206, 8)
    c.fillRect(25, 500, 206, 8)
    c.save()
    c.translate(126, 421)
    c.rotate(-PI / 2)
    c.font = 'italic 900 78px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('MAZDA', 0, 0, 161)
    c.fillStyle = '#ea202c'
    c.fillRect(-65, 34, 130, 6)
    c.restore()
  })
  const group = new T.Group()
  group.name = 'Four point harness'
  group.userData.dynamic = true
  g.add(group)
  const { block } = tools(group)
  const pts = [
    [0, 0.321, 0.343, 0.024],
    [0.095, 0.325, 0.424, 0.051],
    [0.273, 0.353, 0.565, 0.078],
    [0.511, 0.39, 0.745, 0.064],
    [0.594, 0.414, 0.78, 0.05],
    [0.657, 0.446, 0.808, 0.05],
    [0.706, 0.479, 0.81, 0.05],
    [0.776, 0.545, 0.812, 0.044],
    [0.814, 0.574, 0.801, 0.044],
    [1, 0.69, 0.65, 0.065],
  ]
  for (const z of [-0.369, 0.369]) {
    for (const sign of [-1, 1]) {
      patch(group, 'Webbing', webbing, 9, 55, (u, t) =>
        V(
          spline(pts, t) + 0.0015 * Math.sin(PI * u),
          spline(pts, t, 2),
          z + sign * spline(pts, t, 3) + (u - 0.5) * 0.051,
        ),
      )
      const y = 0.571,
        x = 0.352
      block(f.dark, [x, y, z + sign * 0.078], [0.011, 0.038, 0.062], 0.004, -0.181)
      for (const delta of [-1, 1])
        block(
          f.metal,
          [x - 0.006 + delta * 0.002, y + 0.012 * delta, z + sign * 0.078],
          [0.003, 0.005, 0.053],
          0,
          -0.181,
        )
      patch(group, 'Lap belt', f.dark, 5, 18, (u, v) =>
        V(0.322 - 0.08 * v, 0.35 + 0.088 * v + (u - 0.5) * 0.048, z + v * sign * 0.201),
      )
    }
    oval(group, 'Quick-release', f.steel, V(0.316, 0.356, z), 0.016, 0.038, 0.038, 16)
    oval(group, 'Release button', f.red, V(0.3, 0.356, z), 0.006, 0.024, 0.024, 16)
  }
  return group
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

  block(carpet, [-0.523, 0.469, 0], [0.035, 0.503, 1.316], 0.014)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(dark, [-0.022, 0.24, z(0.65)], [1.277, 0.044, 0.031], 0.013)
    block(seal, [-0.345, 0.223, z(0.369)], [0.42, 0.011, 0.464], 0.005)
    block(carpet, [-0.344, 0.231, z(0.369)], [0.408, 0.006, 0.452], 0.003)
    bucket(seats, trim, z(0.369))
    block(trim.vinyl, [0.795, 0.476, z(0.64)], [0.233, 0.598, 0.073], 0.029)
    block(trim.vinyl, [1.031, 0.635, z(0.64)], [0.394, 0.19, 0.073], 0.035)
    block(trim.suede, [0.906, 0.605, z(0.604)], [0.307, 0.173, 0.035], 0.022)
    block(trim.vinyl, [-0.501, 0.456, z(0.647)], [0.075, 0.482, 0.019], 0.008)
    block(dark, [0.815, 0.748, z(0.635)], [0.315, 0.019, 0.084], 0.008)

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
    block(
      trim.vinyl,
      [-0.446 - i * 0.005, 0.301 + i * 0.013, -0.18],
      [0.005, 0.006, 0.059],
      0.002,
      0.36,
    )
  // Ribbed heel pad set into the driver's carpet.
  block(dark, [-0.255, 0.235, -0.356], [0.169, 0.005, 0.297], 0.002)
  for (let j = 0; j < 21; j++)
    block(carpet, [-0.327 + j * 0.0072, 0.238, -0.356], [0.004, 0.003, 0.278], 0.001)
  const belts = raceBelts(seats, trim)
  function setStyle(style: 'plain' | 'han' | 'renown') {
    trim.accent.color.setHex(style === 'plain' ? 0xc81f29 : style === 'han' ? 0xff5b0b : 0x24242e)
    belts.visible = style === 'renown'
    bottle.visible = style === 'han'
  }

  const dial = dashboard(body, trim)
  const extras = auxiliary(body, trim)
  const setRpm = (rpm: number) => {
    dial(rpm)
    extras(rpm)
  }
  const bottle = canister(body, trim)
  const controls = steering(trim)

  centreStack(body, trim)
  consoleTrim(body, trim)
  setStyle('plain')
  setRpm(850)
  return { setDisplay: setRpm, setStyle, ...controls }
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
  sweep(door, 'Inset piping', getInsert(f), 0.0024, slant)
  patch(door, 'Sculpted Alcantara', getInsert(f), 34, 12, (u, v) => {
    const p = slant(0.124 + 0.695 * u)
    p.y -= 0.107 * v * Math.sin(PI * u) ** 0.44
    p.z = z(0.691 - 0.012 * Math.sin(PI * u))
    return p
  })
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

function auxiliary(body: T.Group, f: Trim) {
  const rack = new T.Group()
  body.add(rack)
  rack.position.set(-0.296, 0.751, 0.025)
  rack.rotation.set(0, PI / 2 + 0.145, 0.212, 'ZXY')
  const { block, disk, ring } = tools(rack)
  block(f.carbon, [0, -0.048, -0.031], [0.253, 0.036, 0.113], 0.015)
  const ins = ['Oil temperature', 'Oil pressure', 'Turbo']
  const needles = ins.map((name, i) => {
    const x = (i - 1) * 0.08
    const r = 0.032
    disk(f.carbon, [x, 0, -0.027], 0.039, 0.075, 40)
    ring(f.metal, [x, 0, 0.012], 0.035, 0.0035, 43)
    const ink = new T.MeshBasicMaterial({ toneMapped: false })
    ink.name = 'Defi • ' + name
    ink.map = tex(384, 384, (c) => {
      c.fillStyle = '#08090e'
      c.fillRect(0, 0, 384, 384)
      c.translate(192, 192)
      c.scale(1.92, 1.92)
      const { radial, print } = printing(c)
      for (let k = 0; k < 25; k++) {
        const a = (k / 24 - 0.5) * PI * 1.42
        radial(
          a,
          k % 4 === 0 ? 74 : 86,
          96,
          k % 4 === 0 ? 3.75 : 2,
          k >= 20 ? '#f83e10' : '#e9ecfb',
        )
        if (k % 4 === 0) {
          const val = [40 + k * 5, k / 4, k / 8 - 1][i]
          print(String(val), 56 * Math.sin(a), -56 * Math.cos(a), 15)
        }
      }
      print('Defi', 0, -26, 17, '#ff7642')
      print(['OIL °C', 'OIL bar', 'TURBO'][i], 0, 39, 15)
      c.fillStyle = '#ff5923'
      c.fillRect(-16, 56, 32, 6)
    })
    add(rack, name, new T.CircleGeometry(r, 52), ink, x, 0, 0.013)
    const object = pointer(rack, name + ' needle', x, 0, 0.014, 0.031)
    disk(f.steel, [x, 0, 0.016], 0.0045, 0.003)
    return object
  })
  return (rpm: number) => {
    const t = Math.min(1, Math.max(0, (rpm - 850) / 7150))
    const a = (k: number) => (0.5 - k) * PI * 1.42
    needles[0].rotation.z = a(0.419)
    needles[1].rotation.z = a(0.273 + 0.594 * t)
    needles[2].rotation.z = a(0.135 + 0.62 * t ** 1.63)
  }
}

function canister(body: T.Group, f: Trim) {
  const g = new T.Group()
  g.name = 'Fortune centre bottle'
  g.userData.dynamic = true
  g.position.set(0.521, 0.519, 0)
  body.add(g)
  const brushed = mat(0xc6ccdb, 0.783, 0.235)
  brushed.name = 'Han • polished bottle'
  const { block } = tools(g)
  const cyl = (m: T.Material, x: number, h: number, r: number) =>
    add(g, 'Bottle', new T.CylinderGeometry(r, r, h, 46).rotateZ(PI / 2), m, x, 0, 0)
  cyl(brushed, 0.009, 0.303, 0.074)
  for (const sign of [-1, 1]) {
    oval(g, 'Bottle end', brushed, V(0.009 + sign * 0.152, 0, 0), 0.045, 0.074, 0.074, 32)
    cyl(f.carbon, 0.009 + sign * 0.105, 0.018, 0.077)
    block(f.dark, [0.009 + sign * 0.105, -0.086, 0], [0.032, 0.042, 0.18], 0.014)
  }
  cyl(f.metal, -0.194, 0.035, 0.022)
  cyl(f.steel, -0.214, 0.015, 0.024)
  const anodized = mat(0x0565bd, 0.55, 0.28)
  anodized.name = 'Bottle valve'
  block(anodized, [-0.233, 0, 0], [0.034, 0.045, 0.051], 0.005)
  add(g, 'Valve', new T.CylinderGeometry(0.026, 0.026, 0.012, 20), f.red, -0.235, 0.032, 0)
  const stamp = legend(g, 'NOS label', [0.131, 0.059], [0.006, 0.075, 0], (c) => {
    c.fillStyle = '#e85812'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#101823'
    c.fillRect(0, 8, 512, 240)
    c.fillStyle = '#ff6d17'
    c.font = 'italic 900 183px Arial,sans-serif'
    c.fillText('NOS', 15, 178, 421)
    c.fill(new Path2D('M402 59L498 59L451 143L440 99Z'))
    c.font = 'bold 26px Arial,sans-serif'
    c.fillStyle = 'white'
    c.fillText('N I T R O U S   O X I D E   S Y S T E M S', 17, 224, 477)
  })
  stamp.rotation.x = -PI / 2
  return g
}
