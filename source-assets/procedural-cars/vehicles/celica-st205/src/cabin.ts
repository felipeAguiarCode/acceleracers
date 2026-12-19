import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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

function clothMaterial(plain = false) {
  const m = mat(0xffffff, 0.01, 0.84)
  m.name = plain ? 'Indigo cloth' : 'ST205 • diagonal jacquard'
  m.map = tex(512, 512, (c) => {
    let seed = 205
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    c.fillStyle = plain ? '#464458' : '#747483'
    c.fillRect(0, 0, 512, 512)
    const threads = ['#bdbfc4', '#777794', '#366ea1', '#dedfda', '#d5a366', '#98b2c0', '#484e70']
    if (!plain)
      for (let r = 0; r < 64; r++) {
        const y = r * 8
        c.fillStyle = '#414357'
        c.fillRect(0, y + 6, 512, 2)
        for (let i = -1; i <= 20; i++) {
          const x = i * 28 - ((r * 5) % 28)
          c.fillStyle = threads[(i + Math.round(random() * 4) + r + 7) % 7]
          c.fillRect(x, y, 7 + 8 * random(), 5)
          c.fillStyle = '#c6c5c0'
          c.fillRect(x + 16, y + 1, 10, 3)
          c.fillStyle = '#acb9c5'
          c.fillRect(x + 18, y + 4, 4, 1)
        }
      }
    for (let x = -512; x < 512; x += 4) {
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x + 512, 512)
      c.strokeStyle = plain ? '#26283f58' : '#35375152'
      c.stroke()
    }
    for (let i = 0; i < 32000; i++) {
      c.fillStyle = random() < 0.5 ? '#b6b4c124' : '#20213023'
      c.fillRect(Math.floor(random() * 512), Math.floor(random() * 512), 2, 1)
    }
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  m.map.repeat.set(1.18, plain ? 2.6 : 1.83)
  return m
}
function getTrim(f: Finish) {
  const stock = (name: string, color: number, metalness = 0.04, roughness = 0.5) => {
    const m = mat(color, metalness, roughness)
    m.name = name
    return m
  }
  const vinyl = stock('Padded vinyl', 0x282a2f, 0.053, 0.521)
  const steel = stock('Anthracite trim', 0x484a50, 0.26, 0.46)
  const metal = stock('Brushed alloy', 0xb8bbb9, 0.626, 0.31)
  const suede = clothMaterial(true)
  const cloth = clothMaterial()
  const stitch = stock('Contrast stitch', 0x313447, 0.018, 0.65)
  const graphite = stock('Soft touch console', 0x292c30, 0.04, 0.47)
  const carpet = stock('Charcoal carpet', 0x202126, 0.028, 0.884)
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
  [0.87, 0.414, 0.648, 0.245, 0.066],
  [0.955, 0.442, 0.749, 0.256, 0.067],
  [1.002, 0.46, 0.802, 0.256, 0.054],
  [1.042, 0.48, 0.841, 0.236, 0.038],
  [1.063, 0.51, 0.863, 0.195, 0.01],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { cloth, suede, vinyl, seal, dark } = f
  const { block, disk, ring } = tools(g)
  const end = 1.063
  const face = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      y = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3)
    const dx = spline(SEAT, t + 0.002) - spline(SEAT, t - 0.002)
    const dy = spline(SEAT, t + 0.002, 2) - spline(SEAT, t - 0.002, 2)
    const d = Math.hypot(dx, dy),
      a = Math.abs(k)
    const roll = spline(SEAT, t, 4) * (smooth(0.51, 0.86, a) - 0.43 * smooth(0.87, 1, a))
    const ribs =
      (1 - smooth(0.46, 0.65, a)) *
      smooth(0.031, 0.127, t) *
      (1 - smooth(0.95, end, t)) *
      (0.017 - 0.0028 * Math.cos((PI * t) / 0.24) ** 38)
    const depth = back ? -0.069 + 0.023 * a : roll + ribs
    const blend = Math.max(smooth(1.02, end, t), 1 - smooth(0.04, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  const band = (t: number) =>
    mix(0.568, 0.458, smooth(0.422, 0.736, t)) + 0.075 * smooth(0.96, end, t)
  const stripes = [(a: number) => 0.012 - 0.01 * a ** 2, () => 0.484, () => 0.522, () => end]
  for (const side of [0, 1]) {
    for (const [j, start] of stripes.entries()) {
      if (j === stripes.length - 1) continue
      patch(
        g,
        'ST205 sports seat',
        !side && [0, 2].includes(j) ? cloth : suede,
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
  // A separate, two-post height-adjustable head restraint with a convex face.
  for (const s of [-1, 1]) {
    add(
      g,
      'Headrest pin',
      new T.CylinderGeometry(0.0075, 0.0075, 0.115, 12),
      f.metal,
      0.525,
      0.882,
      z + s * 0.079,
    )
    block(dark, [0.525, 0.865, z + s * 0.079], [0.033, 0.011, 0.033], 0.004)
  }
  const head = new T.Group()
  g.add(head)
  head.position.set(0.535, 0.99, z)
  head.rotation.z = -0.136
  const shape = (a: number, v: number) => {
    const k = 2 * v - 1
    const r = (1 - 0.11 * k) * Math.pow(Math.max(0, 1 - k ** 6), 0.22)
    const soft = (n: number) => Math.sign(n) * Math.abs(n) ** 0.792
    return V(0.081 * r * soft(Math.cos(a)) - 0.017 * k * k, 0.109 * k, 0.147 * r * soft(Math.sin(a)))
  }
  patch(head, 'Padded headrest', suede, 48, 30, (u, v) => shape(2 * PI * u, v))
  for (const side of [-1, 1]) {
    sweep(head, 'Headrest welt', f.stitch, 0.0019, (t) => shape(PI + side * 0.939, t), 24)
    sweep(
      head,
      'Headrest welt',
      f.stitch,
      0.0019,
      (t) => shape(PI + side * 0.939 * (2 * t - 1), 0.989),
      24,
    )
  }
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
    sweep(g, 'Seat seam', f.stitch, 0.0012, (t) => face(end * t, s * band(end * t)), 115)
    for (let i = 0; i < 92; i++) {
      const t = 0.025 + i * 0.0111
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
    patch(g, 'Binding', suede, 25, 3, (u, v) =>
      face(cap, 2 * u - 1).lerp(face(cap, 2 * u - 1, true), v),
    )
    block(dark, [0.114, 0.207, z + s * 0.163], [0.472, 0.049, 0.031], 0.005)
    block(dark, [0.247, 0.256, z + s * 0.216], [0.231, 0.073, 0.034], 0.014)
    disk(vinyl, [0.164, 0.258, z + s * 0.234], 0.032, 0.024)
    ring(dark, [0.164, 0.258, z + s * 0.247], 0.023, 0.003, 22)
    disk(vinyl, [0.328, 0.287, z + s * 0.225], 0.058, 0.037)
    disk(dark, [0.328, 0.287, z + s * 0.246], 0.048, 0.011)
    disk(vinyl, [0.328, 0.287, z + s * 0.252], 0.042, 0.008)
    ring(dark, [0.328, 0.287, z + s * 0.256], 0.029, 0.002)
    block(vinyl, [0.311, 0.289, z + s * 0.26], [0.103, 0.021, 0.017], 0.006, 0.371)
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

  // The three-spoke wheel rotates on its own column. The switch stalks stay fixed.
  wheel.userData.dynamic = true
  const leather = mat(0x18181b, 0.014, 0.466)
  leather.name = 'Toyota leather'
  const grip = mat(0xffffff, 0.02, 0.52)
  grip.name = 'Perforated leather'
  grip.map = tex(64, 64, (c) => {
    c.fillStyle = '#1e1f22'
    c.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#343439'
        c.beginPath()
        c.arc(6 + 16 * j, 5 + 16 * i, 2.5, 0, 2 * PI)
        c.fill()
        c.fillStyle = '#07070b'
        c.beginPath()
        c.arc(6 + 16 * j, 4 + 16 * i, 2.5, 0, 2 * PI)
        c.fill()
      }
  })
  grip.map.wrapS = grip.map.wrapT = T.RepeatWrapping
  grip.map.repeat.set(14, 7)
  const rim = (angle: number, amount: number, m: T.Material) => {
    const o = add(
      wheel,
      'Three-spoke wheel',
      new T.TorusGeometry(0.155, 0.0165, 14, Math.ceil(amount * 21), amount),
      m,
      0,
      0,
      0.017,
    )
    o.rotation.z = angle
  }
  rim(0.56, PI - 1.12, leather)
  rim(PI + 0.41, PI - 0.82, leather)
  rim(-0.41, 0.97, grip)
  rim(PI - 0.56, 0.97, grip)
  ring(vinyl, [0, 0, 0.017], 0.139, 0.00125, 98)
  for (const a of [0.052, PI - 0.052, -PI / 2]) {
    const join = new T.Group()
    wheel.add(join)
    join.rotation.z = a
    const pad = tools(join).block
    const lower = a < 0
    pad(leather, [0.111, 0, 0.016], [0.084, 0.05, 0.035], 0.016)
    pad(grip, [0.136, 0, 0.016], [0.039, 0.071, 0.032], 0.013)
    pad(seal, [lower ? 0.105 : 0.088, 0, 0.016], [0.004, 0.052, 0.033], 0.0017)
    if (!lower) {
      const icon = legend(join, 'Horn switch', [0.013, 0.008], [0.106, 0, 0.034], (c) => {
        c.strokeStyle = '#545256'
        c.lineWidth = 17
        c.lineCap = 'round'
        c.stroke(
          new Path2D(
            'M99 168 H175 L302 227 V34 L175 87 H99 Z M360 82 Q387 124 360 163 M416 47 Q479 125 416 205',
          ),
        )
      })
      icon.material.alphaTest = 0.3
    }
  }
  const boss = new T.Shape()
  boss.moveTo(0.088, 0.025)
  boss.bezierCurveTo(0.056, 0.052, 0.023, 0.054, 0, 0.054)
  boss.bezierCurveTo(-0.023, 0.054, -0.056, 0.052, -0.088, 0.025)
  boss.lineTo(-0.088, -0.018)
  boss.bezierCurveTo(-0.042, -0.038, -0.045, -0.064, -0.029, -0.083)
  boss.lineTo(0.029, -0.083)
  boss.bezierCurveTo(0.045, -0.064, 0.042, -0.038, 0.088, -0.018)
  boss.closePath()
  add(
    wheel,
    'Moulded centre',
    new T.ExtrudeGeometry(boss, {
      depth: 0.024,
      bevelSegments: 4,
      bevelThickness: 0.01,
      bevelSize: 0.004,
      curveSegments: 9,
    }),
    vinyl,
  )
  oval(wheel, 'Horn pad', leather, V(0, 0.004, 0.033), 0.067, 0.053, 0.014, 40)
  function emblem(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    m: T.Material,
    depth: number,
  ) {
    sweep(
      wheel,
      'Toyota oval',
      m,
      r,
      (t) => V(x + w * Math.sin(t * 2 * PI), 0.004 + y + h * Math.cos(t * 2 * PI), depth),
      54,
    )
  }
  emblem(0, 0, 0.026, 0.018, 0.0019, seal, 0.046)
  emblem(0, 0, 0.025, 0.017, 0.00135, steel, 0.047)
  emblem(0, 0, 0.007, 0.016, 0.00149, steel, 0.04735)
  emblem(0, 0.007, 0.021, 0.007, 0.00155, steel, 0.04735)
  const horn = legend(wheel, 'Horn pad icon', [0.015, 0.008], [0, -0.038, 0.044], (c) => {
    c.strokeStyle = '#dddcd3'
    c.lineWidth = 17
    c.stroke(
      new Path2D(
        'M99 168 H175 L302 227 V34 L175 87 H99 Z M360 82 Q387 124 360 163 M416 47 Q479 125 416 205',
      ),
    )
  })
  horn.material.alphaTest = 0.35
  const stitches: T.BufferGeometry[] = []
  for (let j = 0; j < 48; j++) {
    const a = (2 * PI * j) / 48
    if (Math.abs(Math.sin(a)) < 0.24 || Math.abs(a - 1.5 * PI) < 0.204) continue
    for (const t of [-1, 1]) {
      const p = (a: number, k: number) =>
        V((0.141 + k * 0.002) * Math.cos(a), (0.141 + k * 0.002) * Math.sin(a), 0.0263 + k * 0.0031)
      stitches.push(new T.TubeGeometry(new T.LineCurve3(p(a, 0), p(a + t * 0.016, 1)), 1, 0.00063, 4))
    }
  }
  add(wheel, 'Rim cross-stitch', mergeGeometries(stitches), f.stitch)
  for (const geometry of stitches) geometry.dispose()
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
    for (const a of [0.56, -0.41]) {
      const seam = new T.Group()
      seam.rotation.z = s > 0 ? a : PI - a
      wheel.add(seam)
      tools(seam).ring(steel, [0.155, 0, 0.017], 0.0164, 0.00088, 16).rotation.y = PI / 2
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
  const m = new T.MeshBasicMaterial({ color: 0xfff7df, toneMapped: false, side: T.DoubleSide })
  m.name = name
  const needle = new T.Shape()
  needle.moveTo(-0.035 * size, -0.12 * size)
  needle.lineTo(0.035 * size, -0.12 * size)
  needle.lineTo(0.015 * size, 0.88 * size)
  needle.lineTo(-0.015 * size, 0.88 * size)
  needle.closePath()
  const o = add(g, name, new T.ShapeGeometry(needle), m, x, y, z)
  o.userData.dynamic = true
  return o
}

// The JDM speedometer stops at 180 km/h. The tachometer reads up to 9,000 rpm.
const sweepAngle = PI * 1.435
const angleFromRpm = (rpm: number) => sweepAngle * (0.5 - Math.min(1, Math.max(0, rpm / 9000)))
function dialArt(name: string) {
  const face = new T.MeshBasicMaterial({ toneMapped: false })
  face.name = name
  face.map = tex(512, 512, (c) => {
    c.translate(256, 256)
    c.scale(2.56, 2.56)
    const { print, radial, pivot } = printing(c)
    const base = c.createRadialGradient(0, 0, 0, 0, 0, 100)
    base.addColorStop(0, '#25242a')
    base.addColorStop(0.8, '#1a191f')
    base.addColorStop(1, '#070608')
    c.fillStyle = base
    c.fillRect(-100, -100, 200, 200)
    const ink = '#f9faf3'
    const needle = '#f7f5ef'
    const tacho = name === 'Tachometer'
    if (tacho || name === 'Speedometer') {
      const start = -sweepAngle / 2
      const n = 45
      for (let i = 0; i <= n; i++) {
        const a = start + (sweepAngle * i) / n
        const red = tacho && i >= 35
        const major = i % 5 === 0
        if (red && i < n) {
          c.strokeStyle = scarlet
          c.lineWidth = 10
          c.beginPath()
          c.arc(0, 0, 92, a - PI / 2 + 0.004, a - PI / 2 + sweepAngle / n - 0.004)
          c.stroke()
        } else if (!red) radial(a, major ? 84 : 91, 99, major ? 2.5 : 1.06, ink)
        if (major) {
          c.save()
          c.translate(70 * Math.sin(a), -70 * Math.cos(a))
          c.scale(1.06, 1)
          print(String((i / 5) * (tacho ? 1 : 20)), 0, 0, tacho ? 17 : 14, ink)
          c.restore()
        }
      }
      if (!tacho) {
        for (const [y, t] of [
          [-24, '001994'],
          [32, '0205'],
        ] as const) {
          c.fillStyle = '#070609'
          c.fillRect(-t.length * 6 - 2, y - 8, 12 * t.length + 4, 17)
          for (const [i, d] of [...t].entries()) {
            const x = 12 * (i - (t.length - 1) * 0.5)
            const tenth = y > 0 && i === 3
            c.fillStyle = tenth ? ink : '#29252a'
            c.fillRect(x - 5.5, y - 7, 11, 15)
            print(d, x, y + 1, 14, tenth ? '#141315' : ink)
          }
        }
        radial(start, -6, 96, 3.55, needle)
      }
      print(tacho ? 'x1000r/min' : 'km/h', -24, 53, 10, ink)
    } else if (name === 'TURBO') {
      c.translate(0, 37)
      for (let i = -4; i <= 4; i++)
        radial(i * 0.24, i % 4 === 0 ? 78 : 92, 104, i % 4 === 0 ? 6 : 3, i === 4 ? scarlet : ink)
      print('−', -59, -28, 23, ink)
      print('+', 59, -28, 23, ink)
      print('TURBO', 0, -45, 18, ink)
    } else {
      const fuel = name === 'Fuel'
      c.translate(0, 43)
      for (let i = -4; i <= 4; i++)
        radial(
          i * 0.229,
          i % 4 === 0 ? 87 : 98,
          110,
          i % 4 === 0 ? 7 : 2.2,
          i === (fuel ? -4 : 4) ? scarlet : ink,
        )
      print(fuel ? 'E' : 'C', -62, -36, 23, ink)
      print(fuel ? 'F' : 'H', 62, -36, 23, ink)
      print(fuel ? 'FUEL' : 'TEMP', 0, -53, 17, ink)
      radial(fuel ? 0.242 : -0.217, -9, 105, 6.4, needle)
      c.scale(2, 2)
    }
    pivot()
  })
  return face
}
function instrumentPanel(parent: T.Group, f: Trim) {
  const pod = new T.Group()
  pod.name = 'ST205 instrument binnacle'
  parent.add(pod)
  pod.position.set(-0.417, 0.711, -0.353)
  pod.rotation.set(0, PI / 2, 0.147, 'ZXY')
  const { disk, ring } = tools(pod)
  const { vinyl, steel, seal, dark } = f
  const rim = (u: number) => {
    const a = 2 * u - 1
    return V(0.199 * a, 0.109 - 0.058 * a * a - 0.131 * a ** 8, 0.067 + 0.019 * a * a)
  }
  const cover = (u: number, v: number) => {
    const p = rim(u)
    p.y -= 0.046 * v * v
    p.z -= 0.23 * v
    return p
  }
  patch(pod, 'Cluster hood', vinyl, 60, 14, cover)
  patch(pod, 'Cluster lining', seal, 60, 4, (u, v) => cover(u, v * 0.443).add(V(0, -0.01, 0)))
  sweep(pod, 'Lipped edge', vinyl, 0.009, rim, 70)
  sweep(pod, 'Instrument seal', dark, 0.003, (t) => rim(t).add(V(0, -0.008, 0.002)), 70)
  patch(pod, 'Cluster surround', f.graphite, 54, 15, (u, v) => {
    const p = rim(u)
    p.y = mix(-0.103, p.y - 0.006, v)
    p.z = -0.002 - 0.003 * (2 * u - 1) ** 4
    return p
  })
  for (const s of [-1, 1]) {
    patch(pod, 'Hood return', steel, 12, 2, (u, v) =>
      cover(s < 0 ? 0 : 1, u).setY(mix(cover(s < 0 ? 0 : 1, u).y, -0.124, v)),
    )
  }
  const dial = (name: string, x: number, y: number, r: number) => {
    disk(seal, [x, y, 0], r + 0.003, 0.014, 54)
    ring(dark, [x, y, 0.008], r + 0.002, 0.0022, 56)
    ring(steel, [x, y, 0.009], r + 0.0007, 0.00084, 56)
    add(pod, name, new T.CircleGeometry(r, 60), dialArt(name), x, y, 0.009)
  }
  dial('Tachometer', -0.093, 0.009, 0.044)
  dial('Speedometer', 0.006, 0.019, 0.052)
  dial('Fuel', 0.091, -0.014, 0.027)
  dial('Coolant', 0.143, -0.018, 0.021)
  dial('TURBO', 0.102, 0.038, 0.021)
  const needle = pointer(pod, 'Tachometer_needle', -0.093, 0.009, 0.013, 0.046)
  const boost = pointer(pod, 'Boost_needle', 0.102, 0.0302, 0.013, 0.024)
  for (const [x, y] of [
    [-0.093, 0.009],
    [0.006, 0.019],
  ]) {
    disk(seal, [x, y, 0.014], 0.0076, 0.004, 28)
    disk(vinyl, [x, y, 0.016], 0.006, 0.002, 28)
  }
  disk(seal, [0.102, 0.0302, 0.015], 0.003, 0.002)
  disk(seal, [0, -0.034, 0.023], 0.0032, 0.041)
  disk(vinyl, [0, -0.034, 0.044], 0.0046, 0.012)
  const indicators = legend(pod, 'Indicator lamps', [0.049, 0.027], [-0.044, 0.058, 0.007], (c) => {
    const { print } = printing(c)
    c.fillStyle = '#444c47'
    for (const s of [-1, 1]) {
      c.save()
      c.translate(256 + 118 * s, 180)
      c.scale(s, 1)
      c.fill(new Path2D('M-60 -14 H0 V-43 L61 0 L0 43 V14 H-60 Z'))
      c.restore()
    }
    print('ABS    ≈D', 256, 54, 61, '#3d3d42')
  })
  indicators.material.alphaTest = 0.21
  return (rpm: number) => {
    needle.rotation.z = angleFromRpm(rpm)
    boost.rotation.z = 0.84 - 1.67 * smooth(1750, 6350, rpm)
  }
}
function dashboard(body: T.Group, f: Trim) {
  const g = new T.Group()
  body.add(g)
  g.position.set(-0.079, -0.032, 0)
  const { vinyl, dark, seal, steel } = f
  const { block } = tools(g)

  // One upper crash pad, separate lower glovebox, outer air registers and centre storage lid.
  const bank = (u: number, v: number) => {
    const z = (2 * u - 1) * 0.69
    const upper = 0.821 + 0.003 * Math.exp(-(((z + 0.36) / 0.22) ** 2)) - 0.026 * (z / 0.697) ** 6
    const inner = smooth(-0.094, -0.154, z) * smooth(-0.624, -0.558, z)
    return V(
      -0.723 +
        0.129 * (z / 0.67) ** 2 +
        v * (0.415 - 0.129 * (z / 0.67) ** 2) +
        (0.042 - 0.181 * inner) * v ** 3,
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
    for (let j = 0; j < 2; j++)
      trim.disk(seal, [-0.429 + 0.129 * j, 0.548, 0.701 * side], 0.009, 0.004)
    const z = s ? 0.266 : -0.266
    block(seal, [-0.526, 0.831, z], [0.029, 0.006, 0.322], 0.002)
    for (const j of [-1, 0, 1]) block(vinyl, [-0.526 + j * 0.008, 0.835, z], [0.003, 0.003, 0.32])
  }
  patch(g, 'Backing panel', vinyl, 86, 12, (u, v) => {
    const p = bank(u, 1)
    p.y -= 0.265 * v
    p.x -= 0.112 * v * v
    return p
  })
  block(dark, [-0.413, 0.535, 0], [0.27, 0.212, 1.362], 0.041)
  block(seal, [-0.269, 0.637, 0], [0.062, 0.023, 1.341], 0.011)
  block(vinyl, [-0.364, 0.626, -0.352], [0.178, 0.067, 0.506], 0.021)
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
  pad(vinyl, [-0.357, 0.071, -0.018], [0.426, 0.157, 0.045], 0.021)
  // Domed passenger dash flows uninterrupted into the central audio stack.
  for (const s of [-1, 1]) {
    const d = s * 0.627
    pad(vinyl, [d, 0.071, -0.034], [0.136, 0.172, 0.123], 0.034)
    louver(outer, f, d, 0.069, 0.023, 0.077, 0.106)
    pad(seal, [d, -0.002, 0.032], [0.072, 0.02, 0.016], 0.004)
    pad(steel, [d, -0.002, 0.042], [0.049, 0.011, 0.008], 0.003)
    const vent = oval(g, 'Demister', seal, V(-0.45, 0.803, s * 0.582), 0.037, 0.02, 0.061)
    vent.rotation.y = -0.768 * s
    for (let j = -2; j <= 2; j++) {
      const slat = block(
        vinyl,
        [-0.45 + 0.009 * j, 0.823 - 0.002 * j ** 2, s * 0.582 + 0.009 * j * s],
        [0.004, 0.011, 0.067],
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
  return instrumentPanel(body, f)
}

function centreStack(g: T.Group, f: Trim) {
  const stack = new T.Group()
  g.add(stack)

  stack.position.set(-0.297, 0.514, 0.009)
  stack.rotation.set(0, PI / 2 + 0.105, 0.202, 'ZXY')
  const { steel, vinyl, seal, dark, metal, graphite } = f
  const { block, disk, ring } = tools(stack)
  const face = (u: number, v: number) => {
    const y = mix(-0.185, 0.286, v)
    const w = 0.126 + 0.023 * smooth(0.3, 0.93, v)
    const x = (2 * u - 1) * w
    return V(x, y - 0.035 * (1 - u) ** 2 * v ** 9, 0.012 + 0.022 * (x / 0.15) ** 4 - 0.03 * v ** 8)
  }
  block(vinyl, [0, 0.019, -0.068], [0.271, 0.432, 0.145], 0.047)
  patch(stack, 'Celica center console', graphite, 42, 42, face)
  for (const i of [0, 1]) {
    for (const edge of [(t: number) => face(i, t), (t: number) => face(t, i)]) {
      sweep(stack, 'Rounded dash lip', vinyl, 0.009, edge)
      patch(stack, 'Rounded dash side', vinyl, 52, 8, (u, v) => edge(u).add(V(0, 0, -0.14 * v)))
    }
  }
  block(seal, [0, 0.24, 0.013], [0.102, 0.026, 0.019], 0.008)
  const hours = legend(stack, 'Digital clock', [0.067, 0.017], [0, 0.24, 0.023], (c) => {
    c.fillStyle = '#0a1617'
    c.fillRect(0, 0, 512, 256)
    printing(c).print('12:05', 256, 136, 154, '#70e5c4')
  })
  hours.material.alphaTest = 0.32
  for (const s of [-1, 1]) {
    louver(stack, f, s * 0.062, 0.178, 0.022, 0.104, 0.059)
    block(dark, [s * 0.044, 0.241, 0.024], [0.009, 0.01, 0.006], 0.002)
  }
  block(seal, [0, 0.074, 0.026], [0.213, 0.126, 0.014], 0.006)
  block(vinyl, [0, 0.074, 0.034], [0.202, 0.119, 0.009], 0.004)
  block(seal, [0, 0.122, 0.039], [0.156, 0.014, 0.004], 0.002)
  block(dark, [0, 0.102, 0.039], [0.191, 0.018, 0.008], 0.002)
  const stereo = legend(stack, 'Toyota radio cassette', [0.185, 0.019], [0, 0.104, 0.044], (c) => {
    c.scale(1, 3)
    const { print } = printing(c)
    print('TOYOTA', 72, 43, 29)
    print('STEREO CASSETTE TUNER', 330, 46, 24, '#b6bfc8')
  })
  stereo.material.alphaTest = 0.32
  const fm = legend(stack, 'FM stereo LCD', [0.119, 0.028], [0, 0.071, 0.043], (c) => {
    c.fillStyle = '#0b171d'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 1.93)
    const { print } = printing(c)
    print('FM1', 58, 42, 40, '#89e4c9')
    print('ST', 62, 92, 32, '#fa9652')
    print('80.0', 253, 68, 106, '#91f2cc')
    print('MHz', 436, 82, 44, '#8cecbd')
  })
  fm.material.alphaTest = 0.32
  for (const s of [-1, 1]) {
    disk(seal, [s * 0.079, 0.071, 0.045], 0.017, 0.009)
    disk(vinyl, [s * 0.079, 0.071, 0.051], 0.014, 0.009)
    ring(steel, [s * 0.079, 0.071, 0.055], 0.013, 0.0013)
    block(metal, [s * 0.079, 0.079, 0.056], [0.0017, 0.005, 0.001])
  }
  for (let i = 0; i < 8; i++)
    block(dark, [(i - 3.5) * 0.023, 0.033, 0.041], [0.021, 0.018, 0.009], 0.002)
  const presets = legend(stack, 'Station keys', [0.184, 0.013], [0, 0.033, 0.046], (c) => {
    c.scale(1, 4)
    for (const [i, t] of ['AM', '1', '2', '3', '4', '5', '6', 'FM'].entries())
      printing(c).print(t, 32 + i * 64, 32, 29)
  })
  presets.material.alphaTest = 0.29
  block(seal, [0, -0.046, 0.027], [0.212, 0.092, 0.014], 0.007)
  block(vinyl, [0, -0.046, 0.034], [0.204, 0.085, 0.009], 0.004)
  for (let j = -3; j <= 3; j++) block(dark, [j * 0.027, -0.021, 0.042], [0.024, 0.018, 0.01], 0.003)
  const controls = legend(stack, 'Air distribution', [0.189, 0.018], [0, -0.021, 0.048], (c) => {
    c.scale(1, 2.5)
    const { print } = printing(c)
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate(36 + i * 73, 52)
      c.strokeStyle = '#eee9d9'
      c.fillStyle = '#eee9d9'
      c.lineWidth = 4
      c.lineCap = 'round'
      c.beginPath()
      c.arc(13, -12, 5, 0, PI * 2)
      c.fill()
      c.stroke(new Path2D('M12 -2L10 8 H1 L-3 17'))
      if (i <= 1) c.fill(new Path2D('M-21 -8H-8V-13L1 -5L-8 2V-3H-21Z'))
      if (i >= 1) c.fill(new Path2D('M-21 4L-15 8L-11 5L-8 15L-20 15L-17 12L-23 8Z'))
      if (i == 3) c.stroke(new Path2D('M-18 -2Q-14 -17 -9 -4 M-8 -5Q-4 -20 -1 -7'))
      c.restore()
    }
    print('≋', 328, 53, 45, '#f7b65f')
    print('↻', 401, 51, 44)
    print('AC', 474, 51, 31)
    c.fillStyle = '#da8829'
    c.fillRect(315, 6, 22, 8)
  })
  controls.material.alphaTest = 0.22
  for (const j of [0, 1, 2, 3]) {
    for (let i = 0; i < 2; i++)
      block(dark, [-0.088 + j * 0.03, -0.044 - i * 0.024, 0.043], [0.026, 0.02, 0.012], 0.002)
  }
  const climat = legend(stack, 'Auto climate control', [0.12, 0.048], [-0.043, -0.055, 0.05], (c) => {
    c.scale(1, 1.24)
    const { print } = printing(c)
    for (const [i, label] of ['AUTO', 'OFF', 'A/C', 'DEF', 'LO', '1', '2', 'HI'].entries())
      print(label, 64 + (i % 4) * 128, i > 3 ? 159 : 55, 38)
  })
  climat.material.alphaTest = 0.27
  disk(seal, [0.056, -0.056, 0.043], 0.026, 0.013)
  disk(vinyl, [0.056, -0.056, 0.051], 0.018, 0.018)
  ring(steel, [0.056, -0.056, 0.061], 0.017, 0.001)
  block(metal, [0.05, -0.044, 0.062], [0.002, 0.008, 0.003], 0.0006, 0.51)
  for (const s of [-1, 1]) {
    const edge = mat(s === 1 ? 0xdf4233 : 0x3698fe)
    add(
      stack,
      'Temperature range',
      new T.TorusGeometry(0.024, 0.0016, 6, 20, 1.62),
      edge,
      0.056,
      -0.056,
      0.051,
    ).rotation.z = s > 0 ? -0.1 : 1.61
  }
  block(vinyl, [0, -0.132, 0.022], [0.231, 0.06, 0.021], 0.009)
  block(seal, [-0.023, -0.131, 0.035], [0.143, 0.031, 0.015], 0.005)
  disk(seal, [0.079, -0.132, 0.039], 0.018, 0.018)
  disk(steel, [0.079, -0.132, 0.049], 0.014, 0.007)
  ring(metal, [0.079, -0.132, 0.047], 0.015, 0.0017)
  block(dark, [-0.023, -0.129, 0.042], [0.133, 0.007, 0.012], 0.003)
}
function consoleTrim(g: T.Group, f: Trim) {
  const { graphite, vinyl, seal, metal, dark, chrome } = f
  const { block } = tools(g)
  block(dark, [0.169, 0.278, 0], [1.102, 0.167, 0.269], 0.04)
  block(vinyl, [-0.278, 0.323, 0], [0.245, 0.115, 0.26], 0.024)
  block(vinyl, [0.139, 0.338, 0], [0.714, 0.109, 0.284], 0.028)
  block(graphite, [0.146, 0.387, 0], [0.617, 0.036, 0.254], 0.016)
  block(vinyl, [0.461, 0.404, 0], [0.213, 0.062, 0.254], 0.025)
  block(seal, [0.208, 0.405, 0.017], [0.196, 0.017, 0.142], 0.008)
  block(vinyl, [0.208, 0.411, 0.017], [0.186, 0.014, 0.133], 0.006)
  block(seal, [0.208, 0.418, 0.017], [0.166, 0.005, 0.109], 0.002)
  block(vinyl, [0.208, 0.42, 0.017], [0.143, 0.004, 0.091], 0.002)
  const lever = new T.Group()
  lever.position.set(-0.035, 0.409, 0.008)
  g.add(lever)
  lever.rotation.x = -PI / 2
  lever.scale.z = 0.888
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
  const knob = mat(0x222229, 0.044, 0.39)
  knob.name = 'Leather 5MT knob'
  const generatrix = [
    [0, 0.014],
    [0.15, 0.021],
    [0.48, 0.0246],
    [0.79, 0.0247],
    [0.925, 0.0228],
    [1, 0.016],
  ]
  patch(lever, knob.name, knob, 42, 22, (u, v) => {
    const radius = spline(generatrix, v)
    return V(radius * Math.cos(PI * 2 * u), radius * Math.sin(PI * 2 * u), 0.124 + 0.065 * v)
  })
  disk(knob, [0, 0, 0.1886], 0.016, 0.0015, 36)
  const shift = legend(lever, '5MT shift pattern', [0.022, 0.022], [0, 0, 0.1898], (c) => {
    c.scale(2, 1)
    const { print } = printing(c)
    const engraving = '#faf9f0'
    for (const [i, t] of ['1', '3', '5', '2', '4', 'R'].entries())
      print(t, 48 + (i % 3) * 79, i > 2 ? 223 : 31, 51, engraving)
    c.fillStyle = engraving
    for (const x of [48, 127, 206]) c.fillRect(x - 4, 65, 8, 125)
    c.fillRect(48, 123, 158, 8)
  })
  shift.rotation.z = PI / 2
  shift.material.alphaTest = 0.36
  const plaque = legend(g, 'Celica GT-FOUR plate', [0.1, 0.028], [0.077, 0.407, 0.022], (c) => {
    c.fillStyle = '#b9b9b7'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#212325'
    c.fillRect(7, 12, 498, 232)
    c.save()
    c.scale(1, 1.8)
    const { print } = printing(c)
    print('C E L I C A', 172, 44, 42)
    print('G T', 395, 50, 40)
    print('S T 2 0 5  •  1 9 9 4', 181, 95, 30)
    c.restore()
    c.fillStyle = '#ed2925'
    c.font = 'italic 900 61px Arial,sans-serif'
    c.fillText('FOUR', 315, 190)
  })
  plaque.rotation.set(-PI / 2, 0, PI / 2, 'XYZ')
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
  g.scale.set(1, 0.913, 0.958)
  g.position.set(0.006, 0.01, 0)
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
      V(
        0.646 + 0.233 * v,
        0.521 - 0.027 * v + 0.006 * Math.sin(PI * 4 * v) ** 2,
        z + 0.31 * (u - 0.5),
      )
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
  seats.position.set(-0.011, 0.012, 0)
  body.add(seats)
  block(carpet, [0.149, 0.195, 0], [1.352, 0.019, 1.326])
  block(carpet, [1.087, 0.195, 0], [0.399, 0.019, 1.114])
  block(carpet, [1.102, 0.513, 0], [0.026, 0.621, 1.145])

  block(carpet, [-0.541, 0.458, 0], [0.035, 0.549, 1.347], 0.014)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(carpet, [-0.648, 0.319, z(0.664)], [0.224, 0.246, 0.025], 0.012)
    block(dark, [-0.678, 0.556, z(0.685)], [0.155, 0.362, 0.029], 0.014)
    block(dark, [-0.022, 0.24, z(0.678)], [1.277, 0.044, 0.085], 0.013)
    sweep(
      body,
      'Inner weatherstrip',
      seal,
      0.012,
      (t) => V(0.379 + 0.155 * (1 - (1 - t) ** 4) - 0.032 * t ** 7, 0.245 + 0.57 * t, z(0.661)),
      34,
    )
    block(seal, [-0.338, 0.209, z(0.353)], [0.37, 0.011, 0.464], 0.005)
    block(carpet, [-0.337, 0.217, z(0.353)], [0.36, 0.006, 0.452], 0.003)
    bucket(seats, trim, z(0.353))
    block(trim.vinyl, [0.832, 0.501, z(0.64)], [0.233, 0.598, 0.073], 0.029)
    block(trim.vinyl, [1.031, 0.71, z(0.64)], [0.394, 0.19, 0.073], 0.035)
    block(trim.carpet, [0.882, 0.702, z(0.595)], [0.432, 0.131, 0.023], 0.011)
    block(trim.vinyl, [0.636, 0.553, z(0.688)], [0.184, 0.621, 0.039], 0.019)
    block(trim.carpet, [0.659, 0.724, z(0.664)], [0.15, 0.144, 0.021], 0.009)
    block(trim.vinyl, [0.627, 0.835, z(0.687)], [0.185, 0.064, 0.07], 0.029)
    block(trim.vinyl, [0.821, 0.847, z(0.676)], [0.293, 0.062, 0.118], 0.03)
    block(trim.vinyl, [1.138, 0.861, z(0.626)], [0.458, 0.067, 0.18], 0.032)
    block(trim.vinyl, [0.746, 0.639, z(0.628)], [0.225, 0.102, 0.118], 0.04)
    block(trim.seal, [0.605, 0.706, z(0.671)], [0.034, 0.213, 0.023], 0.011)
    block(trim.vinyl, [-0.508, 0.365, z(0.664)], [0.058, 0.186, 0.025], 0.009)
    block(dark, [-0.504, 0.379, z(0.678)], [0.046, 0.13, 0.013], 0.006)
    for (let i = 0; i < 6; i++)
      block(trim.vinyl, [-0.504, 0.338 + i * 0.016, z(0.684)], [0.037, 0.006, 0.005], 0.002)
    block(trim.vinyl, [-0.528, 0.342, z(0.649)], [0.043, 0.276, 0.027], 0.012)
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
        trim.vinyl,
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
  block(dark, [-0.255, 0.222, -0.356], [0.169, 0.005, 0.297], 0.002)
  for (let j = 0; j < 21; j++)
    block(carpet, [-0.327 + j * 0.0072, 0.225, -0.356], [0.004, 0.003, 0.278], 0.001)

  rearBench(body, trim)

  const setRpm = dashboard(body, trim)
  const controls = steering(trim)

  centreStack(body, trim)
  const tunnel = new T.Group()
  body.add(tunnel)
  tunnel.position.y = -0.037
  consoleTrim(tunnel, trim)
  controls.column.position.set(-0.175, 0.663, -0.353)
  controls.column.rotation.set(0, PI / 2, 0.272, 'ZXY')
  controls.column.add(controls.wheel)
  body.add(controls.column)
  setRpm(850)
  return {
    setDisplay: setRpm,
    steer: (t: number) => {
      controls.wheel.rotation.z = 3.91 * t
    },
  }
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
  const vinyl = mat(0x292b30, 0.045, 0.52)
  vinyl.name = 'Door upholstery'
  const steel = mat(0x474952, 0.19, 0.456)
  steel.name = 'Inner door handle'
  const insert = clothMaterial(true)
  insert.name = 'Anthracite insert'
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
  patch(door, 'Suede door panel', insert, 48, 20, cheek, s > 0)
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
  block(vinyl, [-0.147, 0.677, z(0.681)], [0.196, 0.091, 0.04], 0.017, 0.045)
  block(seal, [-0.151, 0.677, z(0.661)], [0.124, 0.065, 0.023], 0.011, 0.045)
  block(vinyl, [-0.152, 0.677, z(0.649)], [0.096, 0.035, 0.014], 0.006, 0.045)
  block(dark, [-0.227, 0.675, z(0.662)], [0.013, 0.036, 0.016], 0.002, 0.045)
  block(seal, [0.096, 0.591, z(0.673)], [0.182, 0.011, 0.044], 0.005, 0.078)
  block(steel, [-0.138, 0.578, z(0.674)], [0.214, 0.017, 0.056], 0.005, 0.063)
  for (const j of s < 0 ? [-1, 1] : [0]) {
    block(
      seal,
      [-0.139 + 0.033 * j, 0.585 + j * 0.002, z(0.675)],
      [0.056, 0.016, 0.041],
      0.007,
      0.065,
    )
    block(
      dark,
      [-0.139 + 0.033 * j, 0.593 + j * 0.002, z(0.675)],
      [0.047, 0.016, 0.034],
      0.007,
      0.218,
    )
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
