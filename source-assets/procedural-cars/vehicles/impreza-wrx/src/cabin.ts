import * as T from 'three'
import { doorSurface } from './body'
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

// Angular stitched emblem drawn once per detail texture. Its coordinates lie in a 230 × 69 box.
function sti(c: CanvasRenderingContext2D, x: number, y: number, width: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(width / 230, width / 230)
  c.transform(1, 0, -0.29, 1, -115, -34)
  c.fillStyle = color
  c.translate(10, 0)
  c.fill(
    new Path2D(
      'M94 0H23Q4 0 4 16V27Q4 41 20 41H64Q69 41 69 46Q69 51 64 51H0V69H73Q93 69 93 54V40Q93 25 77 25H33Q28 25 28 21Q28 17 33 17H94ZM99 0H187V18H157V69H130V18H99ZM193 0H220V18H193ZM193 24H220V69H193Z',
    ),
  )
  c.restore()
}
function meter(
  g: T.Group,
  trim: Trim,
  name: string,
  pos: XYZ,
  r: number,
  labels: string[],
  unit: string,
  normal: number,
  live = false,
) {
  const { disk, ring } = tools(g)
  const [x, y, z] = pos,
    big = r > 0.044,
    rev = name === 'Tachometer',
    small = name === 'Fuel' || name === 'Coolant'
  const start = small ? -1.28 : -2.26,
    span = small ? 2.56 : 4.52
  const arc = (t: number) => start + span * Math.min(1, Math.max(0, t))
  const paint = mat(0xffffff, 0.025, 0.48)
  paint.name = 'Instrument • ' + name
  paint.map = tex(512, 512, (c) => {
    const white = big || small ? '#ff5447' : '#ffefdc'
    const shade = c.createLinearGradient(0, 0, 0, 512)
    shade.addColorStop(0, '#0c0d10')
    shade.addColorStop(0.65, '#22262c')
    shade.addColorStop(1, '#12151a')
    c.fillStyle = shade
    c.fillRect(0, 0, 512, 512)
    function print(t: string, x: number, y: number, size: number, col = white) {
      c.font = 'italic 600 ' + size + 'px Arial,sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = col
      c.fillText(t, x, y)
    }
    c.translate(256, 256)
    const n = labels.length - 1,
      step = big ? 5 : small ? 2 : 4
    if (rev) {
      c.strokeStyle = '#fc4310'
      c.lineWidth = 23
      c.beginPath()
      c.arc(0, 0, 216, arc(8 / 9) - PI / 2, arc(1) - PI / 2)
      c.stroke()
    }
    for (let i = 0; i <= n * step; i++) {
      const a = arc(i / (n * step)),
        major = i % step === 0
      const distance = big ? 169 : 158
      c.save()
      c.rotate(a)
      c.fillStyle = white
      c.fillRect(
        major ? -3.4 : -1.9,
        -231,
        major ? 6.8 : 3.8,
        big ? (major ? 32 : 13) : major ? 37 : 18,
      )
      c.restore()
      if (major)
        print(
          labels[i / step],
          distance * Math.sin(a),
          -distance * Math.cos(a),
          big ? (rev ? 36 : 31) : 46,
        )
    }
    if (name === 'Speedometer') {
      c.fillStyle = '#3b130f'
      c.fillRect(-110, 93, 220, 53)
      print('026056', 0, 121, 36)
    }
    if (rev) {
      sti(c, 0, -81, 116, '#ff5448')
      c.fillStyle = '#ff4031'
      c.beginPath()
      c.arc(0, 132, 13, 0, PI * 2)
      c.fill()
      print('REV', 0, 166, 20)
    }
    print(unit, 0, big ? 61 : 88, big ? (rev ? 22 : 26) : small ? 39 : 42)
  })
  paint.emissiveMap = paint.map
  paint.emissive.setHex(0xb4afb1)
  disk(trim.seal, [x, y, z], r + 0.002, 0.007, 48)
  ring(trim.metal, [x, y, z + 0.004], r + 0.0005, 0.0016, 48)
  add(g, name + ' scale', new T.CircleGeometry(r, 64), paint, x, y, z + 0.004)
  const pivot = new T.Group()
  pivot.name = name + '_needle'
  pivot.position.set(x, y, z + 0.0055)
  pivot.userData.dynamic = live
  g.add(pivot)
  const hand = mat(0xff3618, 0.08, 0.25)
  hand.name = 'Vermilion pointer'
  hand.emissive.setHex(0x990e02)
  const length = r * 0.897
  patch(pivot, 'Hand', hand, 2, 2, (u, v) =>
    V((u - 0.5) * mix(0.0037, 0.00125, v), length * v, 0.0001),
  )
  disk(
    trim.dark,
    [pivot.position.x, pivot.position.y, z + 0.0065],
    big ? 0.007 : 0.0035,
    0.0045,
    22,
  )
  const set = (amount: number) => {
    pivot.rotation.z = -arc(amount)
  }
  set(normal)
  return set
}

function gauges() {
  const marks = mat(0xffffff, 0.051, 0.463)
  marks.name = 'Gauge markings'
  marks.map = tex(1024, 256, (c) => {
    const white = '#eeeef4',
      radio = '#ff5238'
    c.fillStyle = '#12141a'
    c.fillRect(0, 0, 1024, 256)
    const print = (t: string, x: number, y: number, n: number, col = white) => {
      c.fillStyle = col
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold ' + n + 'px Arial, sans-serif'
      c.fillText(t, x, y)
    }
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate(i * 256 + 128, 128)
      if (i === 0) {
        print('1   3   5', 0, -62, 43)
        print('2   4   6', 0, 61, 43)
        print('R', 99, 62, 31, '#ff3a21')
        c.fillRect(96, 0, 5, 32)
        c.fillRect(59, -3, 42, 6)
        c.fillStyle = white
        for (const x of [-59, 0, 59]) c.fillRect(x - 3, -32, 6, 64)
        c.fillRect(-59, -3, 118, 6)
      } else if (i === 1) {
        c.clearRect(-128, -128, 256, 256)
        sti(c, 0, -20, 168, '#fc3761')
        print('SRS AIRBAG', 0, 94, 24, '#acacb0')
      } else if (i === 2) {
        c.fillStyle = '#0e1924'
        c.fillRect(-128, -128, 256, 256)
        c.scale(0.467, 1)
        print('FM   81.3    ST', 0, 0, 69, radio)
      } else {
        c.fillStyle = '#131920'
        c.fillRect(-128, -128, 256, 256)
        c.scale(0.48, 1)
        print('SUBARU • 6CD', 0, 0, 66, '#dadeee')
      }
      c.restore()
    }
  })
  marks.alphaTest = 0.3
  return marks
}

function mark(g: T.Group, m: T.Material, index: number, geo: T.BufferGeometry, p: XYZ) {
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + index - 4) / 4)
  return add(g, 'Markings', geo, m, ...p)
}

const interior = new WeakMap<Finish, ReturnType<typeof makeTrim>>()
function getTrim(f: Finish) {
  let upholstery = interior.get(f)
  if (!upholstery) {
    upholstery = makeTrim(f)
    interior.set(f, upholstery)
  }
  return upholstery
}
function makeTrim(f: Finish) {
  const vinyl = mat(0x21232b, 0.054, 0.508)
  vinyl.name = 'Dash vinyl'
  const steel = mat(0x42444a, 0.525, 0.378)
  steel.name = 'Console graphite'
  const metal = mat(0x858990, 0.643, 0.314)
  metal.name = 'Alloy pedals'
  const suede = mat(0x484952, 0.017, 0.874)
  suede.name = 'STI • Ultrasuede'
  suede.map = tex(512, 512, (c) => {
    c.fillStyle = '#e0e2e5'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 512; i += 8) {
      for (let j = 0; j < 512; j += 12) {
        const x = i + (Math.floor(j / 12) % 2) * 4
        c.fillStyle = (i / 8 + Math.floor(j / 12)) % 12 === 0 ? '#ffffff' : '#bababd'
        c.fillRect(x, j, 3, 7)
        c.fillStyle = '#555662'
        c.fillRect(x + 3, j, 2, 7)
      }
    }
  })
  suede.map.wrapS = suede.map.wrapT = T.RepeatWrapping
  suede.map.repeat.set(1.25, 2.3)
  const eye = mat(0xb41623, 0.21, 0.33)
  eye.name = 'STI • harness guide'
  const label = mat(0xffffff, 0.023, 0.67)
  label.name = 'STI • embroidered badge'
  label.alphaTest = 0.34
  const cloth = mat(0xffffff, 0.01, 0.803)
  cloth.name = 'Woven cloth'
  cloth.map = tex(512, 512, (c) => {
    c.fillStyle = '#dadce4'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#f3f3f5'
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 64; i++) c.fillRect(8 * i + 4 * (j % 2), 4 * j, 2, 2)
  })
  cloth.map.wrapS = cloth.map.wrapT = T.RepeatWrapping
  cloth.map.repeat.set(1, 2)
  const red = mat(0xaa1b20, 0.05, 0.588)
  red.name = 'Cabin stitching'
  const carpet = mat(0x212225, 0.019, 0.94)
  carpet.name = 'Carpet'
  return { ...f, vinyl, metal, steel, suede, cloth, red, carpet, eye, label, marks: gauges() }
}
type Trim = ReturnType<typeof getTrim>

// Distance along upholstery, X, height, half width and side support.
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
  const { block, disk, ring } = tools(g)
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
    face(1.223 + 0.066 * v, (u - 0.5) * 1.44).add(V(-0.0008, 0, 0)),
  )
  const start = 0.958,
    finish = 1.152
  const band = 0.6
  for (const s of [-1, 1]) {
    patch(g, 'Bolster', cloth, 8, 104, (u, v) => face(start * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Insert welt', red, 0.0011, (t) => face(mix(0.25, start, t), band * s), 70)
    sweep(g, 'Seam thread', red, 0.002, (t) => face(mix(0.108, 0.952, t), 0.949 * s), 84)
    const cap = s < 0 ? 0 : end
    patch(g, 'Upholstery edge', cloth, 4, 112, (u, v) =>
      face(end * v, s)
        .lerp(face(end * v, s, true), u)
        .add(V(0, 0, 0.009 * s * Math.sin(PI * u))),
    )
    patch(g, 'Seat cap', cloth, 20, 3, (u, v) =>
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
        patch(g, 'Shoulder', cloth, 64, 9, (u, v) => slot(u, v, back))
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
  patch(g, 'Seat cushion', suede, 18, 26, (u, v) => face(0.25 * v, band * (2 * u - 1)))
  patch(g, 'Suede insert', suede, 18, 78, (u, v) =>
    face(0.25 + (start - 0.25) * v, band * (2 * u - 1)),
  )
  for (const t of [0.25, 0.503, 0.685, 0.867, 0.958])
    sweep(g, 'Rib stitching', vinyl, 0.00145, (u) => face(t, (u * 2 - 1) * band), 16)
  patch(g, 'Seat shell', cloth, 8, 53, (u, v) => face(start * v, 2 * u - 1, true), true)
  for (const back of [false, true])
    patch(g, 'Headrest', cloth, 16, 28, (u, v) => face(mix(finish, end, v), 2 * u - 1, back), back)
  block(seal, [0.149, 0.264, z], [0.411, 0.082, 0.39], 0.024)
}

function steering(g: T.Group, f: Trim) {
  const { dark, seal, steel, red, vinyl, marks, metal } = f
  const fixed = new T.Group(),
    wheel = new T.Group()
  fixed.position.set(-0.069, 0.719, -0.361)
  fixed.rotation.set(0, PI / 2, 0.276, 'ZXY')
  g.add(fixed)
  fixed.add(wheel)
  wheel.name = 'Steering wheel'
  fixed.name = 'Steering column'
  fixed.userData.dynamic = true
  wheel.userData.dynamic = true
  const { disk } = tools(wheel)
  const { line, block } = tools(fixed)
  disk(seal, [0, 0, -0.12], 0.045, 0.239, 32)
  for (let k = 0; k < 6; k++) disk(vinyl, [0, 0, -0.078 + 0.009 * k], 0.052, 0.005)
  add(wheel, 'Leather rim', new T.TorusGeometry(0.17, 0.017, 16, 88), vinyl, 0, 0, 0.022)
  const stitches: number[] = []
  const p = (a: number, r: number) => V(Math.cos(a) * r, Math.sin(a) * r, 0.031)
  const m = new T.Matrix4()
  for (let k = 0; k < 128; k++) {
    const a = (k * 2 * PI) / 128
    const start = p(a, 0.155)
    const end = p(a + 0.029, 0.157)
    const axis = end.clone().sub(start)
    m.makeRotationFromQuaternion(
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.clone().normalize()),
    )
    m.setPosition(start.lerp(end, 0.5))
    const thread = new T.CylinderGeometry(0.001, 0.001, axis.length(), 5, 1, true)
      .applyMatrix4(m)
      .toNonIndexed()
    stitches.push(...thread.getAttribute('position').array)
    thread.dispose()
  }
  const seam = new T.BufferGeometry()
  seam.setAttribute('position', new T.Float32BufferAttribute(stitches, 3))
  seam.computeVertexNormals()
  seam.setAttribute(
    'uv',
    new T.Float32BufferAttribute(new Float32Array((stitches.length / 3) * 2), 2),
  )
  add(wheel, 'Cross-stitched leather', seam, red)

  for (const angle of [-0.095, PI + 0.095, -PI / 2]) {
    const arm = new T.Group()
    arm.rotation.z = angle
    wheel.add(arm)
    const { block: pad } = tools(arm)
    const lower = angle === -PI / 2
    pad(vinyl, [0.108, 0, 0.012], [0.125, 0.058, 0.034], 0.013)
    pad(vinyl, [0.152, 0, 0.021], [0.034, lower ? 0.041 : 0.067, 0.035], 0.014)
    const plate = (u: number, v: number) =>
      V(
        0.065 + 0.092 * v,
        (u - 0.5) * mix(0.071, 0.037, v),
        0.032 + 0.009 * v + 0.002 * Math.sin(PI * u),
      )
    patch(arm, 'Silver spoke', metal, 9, 16, plate)
    if (lower) {
      pad(steel, [0.135, 0, 0.04], [0.013, 0.026, 0.002], 0.001)
      for (const j of [-1, 0, 1]) pad(dark, [0.135, 0.007 * j, 0.0415], [0.009, 0.002, 0.001])
    } else {
      pad(dark, [0.13, 0, 0.04], [0.017, 0.028, 0.004], 0.001)
      const cancel = angle < 0 ? 1 : -1
      for (const j of [-1, 0, 1])
        pad(steel, [0.13 + cancel * 0.001, 0.007 * j, 0.042], [0.01, 0.002, 0.001])
      oval(
        wheel,
        'Thumb rest',
        vinyl,
        V(Math.cos(angle) * 0.154, 0.045, 0.023),
        0.017,
        0.038,
        0.016,
        24,
      )
    }
  }
  const horn = mat(0x25252c, 0.087, 0.48)
  horn.name = 'MOMO • horn pad'
  const { ring } = tools(wheel)
  disk(seal, [0, 0, 0.018], 0.087, 0.048, 64)
  ring(metal, [0, 0, 0.041], 0.083, 0.0027, 64)
  disk(horn, [0, 0, 0.042], 0.081, 0.016, 64)
  ring(horn, [0, 0, 0.048], 0.074, 0.007, 64)
  disk(seal, [0, 0.009, 0.052], 0.036, 0.006, 64)
  ring(steel, [0, 0.009, 0.054], 0.036, 0.0018, 64)
  mark(wheel, marks, 5, new T.PlaneGeometry(0.081, 0.094), [0, 0.001, 0.0565])
  for (const s of [-1, 1]) {
    line(
      dark,
      0.006,
      [
        [s * 0.038, 0.019, -0.089],
        [s * 0.134, 0.051, -0.071],
      ],
      1,
    )
    line(
      vinyl,
      0.013,
      [
        [s * 0.115, 0.045, -0.074],
        [s * 0.151, 0.057, -0.068],
      ],
      1,
    )
    for (const i of [-1, 1])
      block(steel, [s * 0.13 + i * 0.006, 0.05, -0.058], [0.002, 0.009, 0.002])
  }
  return (turn: number) => {
    wheel.rotation.z = turn * 1.38
  }
}

function instrumentPanel(g: T.Group, f: Trim) {
  const { vinyl, dark } = f
  const pod = new T.Group()
  pod.position.set(-0.228, 0.799, -0.361)
  pod.rotation.set(0, PI / 2, 0.176, 'ZXY')
  g.add(pod)
  const { block } = tools(pod)
  const arch = (u: number) => {
    const a = 2 * u - 1
    return V(0.227 * a, 0.114 - 0.029 * a * a - 0.088 * a ** 5 * a, 0)
  }
  patch(pod, 'Gauge hood', vinyl, 48, 14, (u, v) => {
    const p = arch(u)
    p.y -= 0.101 * v ** 1.53
    p.z = 0.064 - 0.239 * v
    return p
  })
  const weave = mat(0xffffff, 0.37, 0.5)
  weave.name = 'Instrument surround • twill'
  weave.map = tex(1024, 512, (c) => {
    c.fillStyle = '#18191d'
    c.fillRect(0, 0, 1024, 512)
    for (let j = 0; j < 512; j += 6)
      for (let i = 0; i < 1024; i += 20) {
        c.fillStyle = '#343538'
        c.fillRect(i + ((j / 6) % 4) * 5 - 10, j, 9, 5)
      }
  })
  patch(pod, 'Gauge panel', weave, 48, 2, (u, v) => {
    const p = arch(u)
    p.y = mix(-0.079, p.y - 0.009, v)
    return p
  })
  patch(pod, 'Hood liner', dark, 48, 1, (u, v) => {
    const p = arch(u)
    return V(p.x, p.y - 0.012, 0.064 * v)
  })
  sweep(pod, 'Rolled dash', vinyl, 0.008, (u) => arch(u).add(V(0, -0.006, 0.064)), 48)
  for (const s of [-1, 1]) {
    patch(pod, 'Hood cheek', vinyl, 14, 1, (u, v) =>
      V(s * 0.227, mix(-0.108, 0.001 - 0.101 * u ** 1.53, v), 0.064 - 0.239 * u),
    )
    block(vinyl, [0.218 * s, -0.037, 0.026], [0.028, 0.084, 0.087], 0.011)
  }
  block(vinyl, [0, -0.076, 0.019], [0.446, 0.031, 0.08], 0.013)

  // The main cluster groups coolant and fuel on the left, with the oversized tach in the middle.
  const tach = meter(
    pod,
    f,
    'Tachometer',
    [0, 0.014, 0.009],
    0.0695,
    ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
    '×1000 r/min',
    0.092,
    true,
  )
  meter(
    pod,
    f,
    'Speedometer',
    [0.13, 0.003, 0.009],
    0.054,
    ['0', '20', '40', '60', '80', '100', '120', '140', '160', '180'],
    'km/h',
    0,
  )
  const { disk, ring } = tools(pod)
  disk(dark, [-0.13, 0.003, 0.009], 0.054, 0.004, 64)
  ring(f.metal, [-0.13, 0.003, 0.011], 0.054, 0.0016, 64)
  meter(pod, f, 'Coolant', [-0.13, 0.0275, 0.012], 0.0217, ['C', '', 'H'], 'TEMP', 0.47)
  meter(pod, f, 'Fuel', [-0.13, -0.0215, 0.012], 0.0217, ['E', '½', 'F'], 'FUEL', 0.648)
  const dccd = mat(0xffffff, 0.044, 0.38)
  dccd.name = 'DCCD • indicator'
  dccd.map = tex(192, 160, (c) => {
    c.fillStyle = '#120d0b'
    c.fillRect(0, 0, 192, 160)
    c.font = 'bold 36px Arial'
    c.fillStyle = '#fc5345'
    c.textAlign = 'center'
    c.fillText('DCCD', 96, 42)
    c.fillStyle = '#45f49f'
    c.fillText('AUTO', 96, 147)
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i < 3 ? '#45db93' : '#164438'
      c.fillRect(12 + i * 29, 96 - i * 6, 21, 10 + i * 6)
    }
  })
  dccd.emissiveMap = dccd.map
  dccd.emissive.setHex(0x878787)
  add(pod, 'DCCD', new T.PlaneGeometry(0.041, 0.028), dccd, -0.081, -0.04, 0.018)
  const warning = mat(0x5c1210, 0.06, 0.45)
  warning.name = 'STI • shift light'
  warning.emissive.setHex(0xff1a06)
  disk(warning, [0, -0.0218, 0.013], 0.0038, 0.001)
  return (rpm: number) => {
    tach(rpm / 9000)
    warning.emissiveIntensity = smooth(7100, 7750, rpm) * 3
  }
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal, steel } = f
  const { block } = tools(g)
  block(vinyl, [-0.455, 0.743, 0], [0.324, 0.212, 1.433], 0.04)
  block(vinyl, [-0.438, 0.828, 0], [0.343, 0.076, 1.445], 0.03)
  block(dark, [-0.436, 0.588, 0], [0.22, 0.133, 1.371], 0.029)
  block(dark, [-0.283, 0.781, 0.379], [0.066, 0.121, 0.447], 0.024)
  block(vinyl, [-0.279, 0.78, 0.379], [0.063, 0.113, 0.437], 0.023)
  const passenger = mat(0x53565e)
  passenger.name = 'Airbag stamp'
  passenger.alphaTest = 0.47
  passenger.map = tex(256, 64, (c) => {
    c.font = 'bold 36px Arial, sans-serif'
    c.fillStyle = 'white'
    c.fillText('SRS AIRBAG', 12, 45)
  })
  add(g, 'SRS', new T.PlaneGeometry(0.085, 0.021), passenger, -0.246, 0.78, 0.515).rotation.y =
    PI / 2
  block(dark, [-0.299, 0.657, 0.389], [0.051, 0.18, 0.468], 0.02)
  block(vinyl, [-0.275, 0.657, 0.388], [0.024, 0.158, 0.439], 0.011)
  block(seal, [-0.262, 0.704, 0.391], [0.012, 0.039, 0.105], 0.005)
  block(dark, [-0.255, 0.703, 0.391], [0.008, 0.029, 0.081], 0.004)
  block(steel, [-0.249, 0.713, 0.391], [0.003, 0.003, 0.071])
  for (const side of [-1, 1]) {
    const z = side * 0.665
    block(seal, [-0.556, 0.866, side * 0.324], [0.041, 0.003, 0.43])
    for (let k = -1; k <= 1; k++)
      block(vinyl, [-0.551 + 0.009 * k, 0.867, 0.324 * side], [0.005, 0.003, 0.422])
    block(vinyl, [-0.328, 0.758, z], [0.137, 0.196, 0.118], 0.019)
    block(steel, [-0.259, 0.762, z], [0.011, 0.151, 0.088], 0.005)
    block(seal, [-0.253, 0.763, z], [0.01, 0.145, 0.082], 0.005)
    for (let k = -4; k <= 4; k++)
      block(vinyl, [-0.247, 0.765 + k * 0.014, z], [0.013, 0.006, 0.078], 0.002)
    block(metal, [-0.237, 0.767, z], [0.005, 0.006, 0.019])
    block(dark, [-0.25, 0.667, z], [0.014, 0.022, 0.068], 0.004)
  }

  const badge = mat(0xfffbfc, 0.09, 0.31)
  badge.name = 'STI • console badge'
  badge.alphaTest = 0.21
  badge.map = tex(320, 120, (c) => sti(c, 160, 60, 295, '#ff2552'))
  block(steel, [-0.254, 0.75, 0.377], [0.017, 0.042, 0.456], 0.008)
  block(metal, [-0.245, 0.755, 0.377], [0.005, 0.015, 0.451], 0.002)
  block(dark, [-0.239, 0.75, 0.238], [0.01, 0.033, 0.084], 0.004)
  add(g, 'Dash emblem', new T.PlaneGeometry(0.072, 0.026), badge, -0.232, 0.75, 0.238).rotation.y =
    PI / 2
  return instrumentPanel(g, f)
}

function centreStack(g: T.Group, f: Trim) {
  const stack = new T.Group()
  g.add(stack)
  stack.position.set(-0.214, 0.628, 0)
  stack.rotation.set(0, PI / 2 + 0.082, 0.275, 'ZXY')
  const { block, disk, ring } = tools(stack)
  const { steel, vinyl, metal, seal, dark, red, marks } = f
  block(vinyl, [0, 0, -0.061], [0.27, 0.457, 0.158], 0.021)
  const silver = mat(0xb1b3ba, 0.47, 0.31)
  silver.name = 'STI • silver centre stack'
  block(silver, [0, 0, 0.019], [0.251, 0.436, 0.011], 0.005)
  // Air vents and climate control display.
  for (const s of [-1, 1]) {
    block(seal, [0.07 * s, 0.164, 0.026], [0.084, 0.066, 0.009], 0.004)
    for (let k = -2; k <= 2; k++)
      block(vinyl, [0.07 * s, 0.164 + k * 0.012, 0.033], [0.08, 0.005, 0.014])
    for (let k = -1; k <= 1; k++)
      block(dark, [0.07 * s + 0.019 * k, 0.164, 0.038], [0.004, 0.062, 0.008])
    block(metal, [0.07 * s, 0.164, 0.043], [0.018, 0.006, 0.007])
  }
  const keys = mat(0xffffff, 0.04, 0.5)
  keys.alphaTest = 0.45
  keys.name = 'Center console legends'
  keys.map = tex(1024, 256, (c) => {
    c.font = 'bold 34px Arial, sans-serif'
    c.fillStyle = '#eceff4'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    ;['OFF', 'AUTO', 'A/C', 'FAN', 'MODE', 'DEF', 'REC'].forEach((t, i) =>
      c.fillText(t, 512 + (i - 3) * 146, 201, 110),
    )
    c.fillStyle = '#a7e7cf'
    c.font = 'bold 90px monospace'
    c.fillText('20:06', 260, 65)
    c.beginPath()
    c.moveTo(768, 19)
    c.lineTo(823, 105)
    c.lineTo(713, 105)
    c.closePath()
    c.strokeStyle = '#fff1f1'
    c.lineWidth = 12
    c.stroke()
  })
  function legend(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    b: number,
    r: number,
    t: number,
  ) {
    const geo = new T.PlaneGeometry(w, h)
    const uv = geo.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, mix(l, r, uv.getX(i)), mix(b, t, uv.getY(i)))
    add(stack, 'Legend', geo, keys, x, y, z)
  }
  block(dark, [0, 0.18, 0.034], [0.051, 0.027, 0.02], 0.004)
  legend(0, 0.18, 0.045, 0.065, 0.019, 0, 0.5, 0.5, 1)
  block(dark, [0, 0.146, 0.032], [0.048, 0.029, 0.017], 0.002)
  const hazard = mat(0xb50f18)
  block(hazard, [0, 0.146, 0.042], [0.032, 0.024, 0.009], 0.004)
  legend(0, 0.146, 0.047, 0.028, 0.018, 0.63, 0.5, 0.87, 1)

  block(dark, [0, 0.05, 0.032], [0.218, 0.119, 0.022], 0.008)
  block(seal, [0, 0.094, 0.045], [0.17, 0.009, 0.008], 0.002)
  mark(stack, marks, 7, new T.PlaneGeometry(0.129, 0.018), [0, 0.071, 0.046])
  mark(stack, marks, 6, new T.PlaneGeometry(0.124, 0.024), [0, 0.045, 0.046])
  for (const s of [-1, 1]) {
    disk(vinyl, [0.084 * s, 0.056, 0.054], 0.021, 0.029)
    ring(metal, [0.084 * s, 0.056, 0.067], 0.019, 0.0025)
    block(f.red, [0.084 * s, 0.069, 0.069], [0.003, 0.007, 0.002])
  }
  for (let i = -3; i <= 3; i++) {
    block(steel, [0.027 * i, 0.014, 0.047], [0.024, 0.017, 0.009], 0.002)
    block(metal, [0.027 * i, 0.014, 0.052], [0.011, 0.002, 0.001])
  }
  block(dark, [0, -0.072, 0.032], [0.218, 0.105, 0.021], 0.006)
  for (const s of [-1, 0, 1]) {
    const x = 0.069 * s
    disk(seal, [x, -0.067, 0.044], 0.031, 0.016, 48)
    ring(silver, [x, -0.067, 0.052], 0.025, 0.003, 48)
    disk(vinyl, [x, -0.067, 0.056], 0.022, 0.016, 32)
    for (let i = 0; i <= 14; i++) {
      const a = mix(-2.27, 2.27, i / 14)
      const t = block(
        i < 7 && s === -1 ? f.suede : red,
        [x + 0.028 * Math.sin(a), -0.067 - 0.028 * Math.cos(a), 0.054],
        [0.0027, 0.003, 0.002],
      )
      t.rotation.z = a
    }
    block(metal, [x, -0.054, 0.065], [0.0027, 0.014, 0.002], 0.001)
  }
  legend(0, -0.108, 0.044, 0.198, 0.015, 0, 0, 1, 0.5)
  block(dark, [0, -0.164, 0.03], [0.209, 0.06, 0.015], 0.006)
  block(seal, [0, -0.165, 0.039], [0.186, 0.044, 0.006], 0.003)
  // Triple Defi pod above the original console. Oil pressure and boost track the engine.
  const pod = new T.Group()
  pod.position.set(-0.338, 0.914, 0)
  pod.rotation.set(0, PI / 2 + 0.086, 0.161, 'ZXY')
  g.add(pod)
  const { block: slab, disk: cup, ring: rim } = tools(pod)
  slab(vinyl, [0, -0.043, -0.057], [0.284, 0.054, 0.164], 0.021)
  for (const s of [-1, 0, 1]) {
    const x = 0.083 * s
    cup(vinyl, [x, 0, -0.044], 0.043, 0.097, 48)
    cup(seal, [x, 0, 0.006], 0.041, 0.006, 48)
    rim(steel, [x, 0, 0.009], 0.0384, 0.0027, 48)
  }
  meter(
    pod,
    f,
    'Oil temperature',
    [-0.083, 0, 0.009],
    0.0359,
    ['50', '70', '90', '110', '130'],
    'OIL °C',
    0.42,
  )
  const oil = meter(
    pod,
    f,
    'Oil pressure',
    [0, 0, 0.009],
    0.0359,
    ['0', '2', '4', '6', '8'],
    'OIL BAR',
    0.4,
    true,
  )
  const boost = meter(
    pod,
    f,
    'Boost',
    [0.083, 0, 0.009],
    0.0359,
    ['−1', '0', '1', '2'],
    'BOOST',
    0.22,
    true,
  )
  return (pressure: number, bar: number) => {
    oil(pressure / 8)
    boost((bar + 1) / 3)
  }
}

function consoleTrim(g: T.Group, f: Trim) {
  const { vinyl, dark, metal, chrome, steel, seal, red, marks } = f
  const { block, line } = tools(g)
  block(dark, [0.174, 0.274, 0], [1.197, 0.172, 0.224], 0.039)
  block(vinyl, [0.089, 0.367, 0], [0.829, 0.116, 0.221], 0.022)
  block(steel, [-0.031, 0.426, 0], [0.324, 0.033, 0.212], 0.016)
  block(vinyl, [-0.029, 0.441, 0], [0.317, 0.009, 0.202], 0.004)
  block(seal, [-0.036, 0.448, 0.016], [0.201, 0.011, 0.128], 0.005)
  const lever = new T.Group()
  g.add(lever)
  lever.position.set(-0.036, 0.45, 0.015)
  lever.rotation.x = -PI / 2
  const { ring, disk } = tools(lever)
  patch(lever, 'Shift gaiter', vinyl, 38, 23, (u, v) => {
    const a = u * PI * 2
    const r = 0.058 - 0.044 * v + 0.004 * Math.cos(18 * v + Math.cos(3 * a))
    const rounded = (x: number) => Math.sign(x) * Math.abs(x) ** mix(0.51, 1, v)
    return V(rounded(Math.cos(a)) * r * mix(1.511, 1, v), rounded(Math.sin(a)) * r, 0.11 * v)
  })
  disk(seal, [0, 0, 0.116], 0.018, 0.039)
  ring(chrome, [0, 0, 0.114], 0.022, 0.003, 28)
  oval(lever, 'Six-speed knob', vinyl, V(0, 0, 0.159), 0.028, 0.028, 0.041, 26)
  disk(metal, [0, 0, 0.194], 0.018, 0.009)
  mark(lever, marks, 4, new T.CircleGeometry(0.017, 32), [0, 0, 0.199]).rotation.z = PI / 2
  block(dark, [0.171, 0.425, 0], [0.078, 0.026, 0.179], 0.008)
  block(vinyl, [0.169, 0.44, 0], [0.06, 0.008, 0.153], 0.003)
  block(dark, [0.35, 0.432, 0], [0.271, 0.065, 0.198], 0.021)
  block(vinyl, [0.349, 0.461, 0], [0.268, 0.059, 0.202], 0.023)
  for (const s of [-1, 1])
    line(
      red,
      0.0015,
      [
        [0.231, 0.486, 0.088 * s],
        [0.464, 0.486, 0.088 * s],
      ],
      1,
    )
  block(seal, [0.142, 0.375, -0.119], [0.223, 0.059, 0.061], 0.014)
  line(dark, 0.017, [
    [0.19, 0.39, -0.126],
    [0.085, 0.475, -0.127],
    [0.037, 0.5, -0.122],
  ])
  line(
    vinyl,
    0.019,
    [
      [0.037, 0.5, -0.122],
      [-0.063, 0.558, -0.115],
    ],
    1,
  )
  line(
    red,
    0.0016,
    [
      [0.039, 0.515, -0.132],
      [-0.058, 0.571, -0.127],
    ],
    1,
  )
  line(
    chrome,
    0.008,
    [
      [-0.063, 0.558, -0.115],
      [-0.081, 0.569, -0.114],
    ],
    1,
  )
}

function rearBench(g: T.Group, f: Trim) {
  const { cloth, suede, dark, vinyl, seal, carpet, red } = f
  const { block } = tools(g)
  block(carpet, [0.834, 0.299, 0], [0.377, 0.202, 1.181], 0.026)
  block(suede, [0.852, 0.424, 0], [0.417, 0.091, 1.105], 0.037, -0.095)
  block(vinyl, [1.026, 0.685, 0], [0.122, 0.455, 1.081], 0.023, -0.17)
  block(cloth, [0.95, 0.656, 0], [0.136, 0.464, 0.208], 0.039, -0.23)
  for (const side of [-1, 1]) {
    const z = 0.312 * side
    block(cloth, [0.793, 0.448, z], [0.359, 0.103, 0.447], 0.045, -0.112)
    block(cloth, [0.944, 0.683, z], [0.131, 0.475, 0.464], 0.047, -0.226)
    block(cloth, [1.01, 0.965, z], [0.163, 0.176, 0.293], 0.062, -0.205)
    block(suede, [0.947, 0.954, z], [0.057, 0.132, 0.204], 0.027, -0.201)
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
    patch(g, 'Rear cushion', suede, 5, 33, cushion)
    patch(g, 'Rear backrest', suede, 5, 33, back)
    for (const k of [0, 1]) {
      patch(g, 'Binding', suede, 33, 2, (u, v) => cushion(k, u).add(V(0, -0.031 * v, 0)))
      patch(g, 'Binding', suede, 33, 2, (u, v) => back(k, u).add(V(0.027 * v, 0, 0)))
      sweep(g, 'Piping', dark, 0.002, (u) => back(k, u), 32)
      sweep(g, 'Piping', dark, 0.002, (u) => cushion(k, u), 32)
    }
    block(seal, [0.772, 0.517, z - 0.167 * side], [0.046, 0.053, 0.036], 0.007)
    block(red, [0.772, 0.542, z - 0.167 * side], [0.038, 0.009, 0.027], 0.003)
    block(vinyl, [0.926, 0.58, side * 0.585], [0.237, 0.649, 0.097], 0.026)
    block(dark, [0.994, 0.912, side * 0.586], [0.24, 0.036, 0.154], 0.015)
    patch(g, 'Rear seatbelt', seal, 3, 13, (u, v) =>
      V(
        0.804 + 0.101 * v - 0.019 * Math.sin(v * PI),
        0.509 + 0.421 * v,
        side * (0.142 + 0.36 * v + 0.043 * (u - 0.5)),
      ),
    )
    block(f.steel, [0.904, 0.933, side * 0.511], [0.018, 0.025, 0.056], 0.006)
    block(cloth, [0.834, 0.426, z + side * 0.267], [0.251, 0.122, 0.081], 0.032, -0.08)
  }
}

// The two independent shoulder straps turn through the seat aperture and
// continue over the shell. Their lock plates ride on the front of each strap.
function raceBelts(g: T.Group, f: Trim) {
  const webbing = mat(0xffffff, 0.013, 0.78)
  webbing.name = 'Sparco • shoulder straps'
  webbing.map = tex(256, 1024, (c) => {
    c.fillStyle = '#ffc107'
    c.fillRect(0, 0, 256, 1024)
    c.fillStyle = '#dc9303'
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
    c.fillText('sparco', 0, 0, 162)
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
    [0.594, 0.409, 0.806, 0.05],
    [0.657, 0.43, 0.838, 0.041],
    [0.706, 0.473, 0.854, 0.038],
    [0.776, 0.546, 0.854, 0.038],
    [0.814, 0.563, 0.825, 0.044],
    [1, 0.541, 0.658, 0.065],
  ]
  for (const z of [-0.361, 0.361]) {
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
  const { carpet, red, dark, seal, metal, steel } = trim
  const { block, line } = tools(body)
  const seats = new T.Group(),
    dash = new T.Group()
  body.add(seats, dash)
  seats.position.set(-0.183, 0.056, 0)
  dash.position.set(-0.17, 0.062, 0)
  block(carpet, [0.092, 0.222, 0], [1.685, 0.019, 1.44])
  block(carpet, [-0.738, 0.521, 0], [0.034, 0.597, 1.37], 0.013)
  block(trim.vinyl, [-0.77, 0.89, 0], [0.156, 0.075, 1.435], 0.021)
  block(trim.dark, [-0.677, 0.905, 0], [0.12, 0.028, 1.407], 0.012)
  block(trim.dark, [-0.004, 0.265, 0], [0.79, 0.06, 0.224], 0.015)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(dark, [0.052, 0.254, z(0.716)], [1.47, 0.064, 0.035], 0.013)
    block(seal, [-0.449, 0.235, z(0.37)], [0.42, 0.011, 0.464], 0.005)
    block(carpet, [-0.447, 0.241, z(0.37)], [0.408, 0.006, 0.452], 0.003)
    block(seal, [0.443, 0.235, z(0.35)], [0.335, 0.011, 0.481], 0.005)
    block(carpet, [0.442, 0.24, z(0.35)], [0.325, 0.006, 0.471], 0.002)
    for (const rail of [-1, 1])
      block(dark, [-0.027, 0.258, z(0.361 + 0.156 * rail)], [0.478, 0.057, 0.049], 0.008)
    bucket(seats, trim, z(0.361))

    patch(body, 'Belt', seal, 3, 20, (u, v) =>
      V(
        0.222 - 0.033 * v + 0.047 * (u - 0.5),
        1.081 - 0.788 * v,
        z(0.695 - 0.071 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.222, 1.069, z(0.706)], [0.057, 0.043, 0.075], 0.012)
    block(steel, [0.221, 1.068, z(0.665)], [0.051, 0.011, 0.014], 0.002)
    block(dark, [0.19, 0.291, z(0.699)], [0.048, 0.077, 0.048], 0.008)
    block(steel, [0.064, 0.414, z(0.129)], [0.031, 0.115, 0.019], 0.003, -0.3)
    block(dark, [0.081, 0.473, z(0.129)], [0.044, 0.062, 0.028], 0.006, -0.3)
    block(red, [0.091, 0.505, z(0.129)], [0.034, 0.01, 0.023], 0.003, -0.3)
  }
  for (const k of [-1, 0, 1]) {
    const z = -0.349 + k * 0.094,
      gas = k === -1
    const height = gas ? 0.111 : 0.072,
      width = gas ? 0.045 : 0.06
    line(dark, 0.008, [
      [-0.61, 0.36, z],
      [-0.66, 0.46, z],
      [-0.611, 0.592, z],
    ])
    block(metal, [-0.604, 0.359, z], [0.015, height, width], 0.005, 0.235)
    for (const i of [-1, 0, 1])
      for (const j of [-1, 1])
        block(
          seal,
          [-0.596 - i * 0.004, 0.36 + i * 0.019, z + j * 0.012],
          [0.004, 0.01, 0.009],
          0.002,
          0.235,
        )
  }
  const belts = raceBelts(seats, trim)
  rearBench(body, trim)
  const setCluster = dashboard(dash, trim)
  const steer = steering(dash, trim)
  const setBoost = centreStack(dash, trim)
  consoleTrim(dash, trim)
  function setDisplay(
    rpm: number,
    oilBar = 1.6 + rpm / 2100,
    boostBar = -0.61 + 1.41 * smooth(800, 6400, rpm),
  ) {
    setCluster(rpm)
    setBoost(oilBar, boostBar)
  }

  const badges = ['#ff3060', '#ff670d', '#ffdf28'].map((color, i) =>
    tex(640, 256, (c) => {
      sti(c, 320, 98, 407, color)
      c.fillStyle = i === 0 ? '#dfebff' : '#fff'
      c.textAlign = 'center'
      c.font = 'bold 37px Arial,sans-serif'
      c.fillText(
        i === 2 ? 'SUBARU WORLD RALLY TEAM' : 'SUBARU TECNICA INTERNATIONAL',
        320,
        226,
        594,
      )
    }),
  )
  function setStyle(style: 'plain' | 'han' | 'rally', _paint: number) {
    const han = style === 'han',
      race = style === 'rally'
    belts.visible = race
    trim.cloth.color.setHex(han ? 0x232229 : race ? 0x171927 : 0x292b32)
    trim.suede.color.setHex(han ? 0xff6710 : race ? 0x15369f : 0x124abc)
    trim.red.color.setHex(race ? 0xffcb14 : han ? 0xff6710 : 0xe51a4a)
    trim.eye.color.setHex(race ? 0x969aa7 : han ? 0x30313a : 0x13151b)
    trim.label.map = badges[race ? 2 : han ? 1 : 0]
    trim.label.needsUpdate = true
  }
  setDisplay(850)
  setStyle('plain', 0)
  return { setDisplay, steer, setStyle }
}

export function createDoorTrim(door: T.Group, f: Finish, s: number, rear = false) {
  const parent = new T.Group()
  parent.name = rear ? 'Rear door trim' : 'Front door trim'
  parent.position.set(rear ? 0.573 : -0.286, rear ? 0.043 : 0.026, 0)
  parent.scale.x = rear ? 0.463 : 0.708
  door.add(parent)
  const { seal, dark, chrome } = f
  const { block, line, disk, ring } = tools(parent)
  const { vinyl, suede: cloth, red } = getTrim(f)
  const z = (a: number) => s * a
  // Project the lining onto the actual stamping, including the rear wheel cutout.
  const inner = (u: number, v: number) => {
    const p = doorSurface(u, v, s, rear)
    const transition = Math.min(1, 12 * Math.min(u, v, 1 - u, 1 - v))
    p.z = z(0.759 - 0.007 * smooth(0, 0.92, transition))
    return p
  }
  patch(door, 'Fitted door liner', vinyl, 35, 57, inner, s > 0)
  const cap = (u: number, v: number) => {
    const p = inner(u, 1)
    p.y -= 0.057 * v + 0.002
    p.z -= s * 0.019 * Math.sin(PI * v)
    return p
  }
  patch(door, 'Upper door cap', vinyl, 34, 14, cap, s > 0)
  sweep(door, 'Lower window seal', seal, 0.0042, (t) => cap(t, 0.043), 42)
  sweep(door, 'Trim piping', dark, 0.002, (t) => cap(t, 0.94), 42)
  const sill = (u: number, v: number) => {
    const p = inner(u, 0.008 + 0.036 * v)
    p.z -= s * 0.004 * Math.sin(PI * v)
    return p
  }
  patch(door, 'Kick plate', dark, 32, 5, sill, s > 0)
  if (rear) {
    const flute = (u: number, v: number) => {
      const p = inner(mix(0.81, 0.97, u), mix(0.44, 0.78, v))
      p.z -= s * 0.005 * Math.sin(PI * u) * Math.sin(PI * v)
      return p
    }
    patch(door, 'Rear trim relief', vinyl, 17, 27, flute, s > 0)
    sweep(door, 'Rear trim line', dark, 0.002, (t) => flute(0.96, t), 23)
  }
  block(vinyl, [0.039, 0.832, z(0.755)], [1.163, 0.101, 0.049], 0.019, 0.019)
  block(seal, [0.039, 0.875, z(0.768)], [1.162, 0.021, 0.023], 0.008, 0.011)
  const insert = (u: number, v: number) => {
    const flare = Math.sin(PI * u)
    return V(
      mix(-0.397 + 0.05 * v, 0.603 + 0.019 * v, u),
      mix(0.557 + 0.04 * u, 0.748 + 0.056 * u + 0.023 * flare, v),
      z(0.744 - 0.018 * flare * Math.sin(PI * v)),
    )
  }
  patch(parent, 'Door fabric', cloth, 32, 12, insert, s > 0)
  sweep(parent, 'Door piping', red, 0.0015, (u) => insert(u, 1))
  sweep(parent, 'Door trim', vinyl, 0.0045, (u) => insert(u, 1).add(V(0, 0.006, 0)))

  block(dark, [0.067, 0.576, z(0.71)], [0.956, 0.082, 0.09], 0.019, 0.044)
  block(vinyl, [0.089, 0.598, z(0.699)], [0.926, 0.066, 0.087], 0.018, 0.044)
  block(dark, [-0.216, 0.621, z(0.701)], [0.216, 0.021, 0.066], 0.008, 0.041)
  for (let i = 0; i < (s < 0 && !rear ? 3 : 1); i++) {
    block(vinyl, [-0.278 + i * 0.063, 0.634, z(0.699)], [0.046, 0.016, 0.041], 0.004, 0.057)
    block(chrome, [-0.264 + i * 0.063, 0.642, z(0.699)], [0.004, 0.002, 0.022], 0.001)
  }
  line(vinyl, 0.032, [
    [-0.389, 0.572, z(0.71)],
    [-0.444, 0.65, z(0.689)],
    [-0.478, 0.777, z(0.712)],
    [-0.479, 0.811, z(0.745)],
  ])
  block(seal, [-0.316, 0.798, z(0.729)], [0.198, 0.071, 0.041], 0.017)
  block(chrome, [-0.315, 0.796, z(0.701)], [0.123, 0.018, 0.025], 0.007, 0.051)
  block(vinyl, [-0.373, 0.801, z(0.697)], [0.025, 0.041, 0.029], 0.008)
  block(dark, [0.033, 0.421, z(0.716)], [0.812, 0.156, 0.061], 0.021, 0.024)
  block(seal, [0.051, 0.488, z(0.714)], [0.773, 0.031, 0.041], 0.009)
  block(vinyl, [0.048, 0.425, z(0.687)], [0.815, 0.152, 0.036], 0.015, 0.024)
  disk(dark, [-0.493, 0.452, z(0.72)], 0.109, 0.065, 44)
  disk(seal, [-0.493, 0.452, z(0.684)], 0.094, 0.012, 44)
  ring(vinyl, [-0.493, 0.452, z(0.681)], 0.097, 0.005, 44)
  for (let j = -10; j <= 10; j++) {
    const h = j * 0.0085
    block(vinyl, [-0.493, 0.452 + h, z(0.677)], [2 * Math.sqrt(0.092 ** 2 - h * h), 0.004, 0.003])
  }
}
