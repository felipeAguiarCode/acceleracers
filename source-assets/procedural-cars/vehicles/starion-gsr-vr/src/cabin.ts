import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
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
  scarlet = '#ff6636'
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
  const m = mat(0xffffff, 0.019, plain ? 0.57 : 0.797)
  m.name = plain ? 'Starion • charcoal velour' : 'Starion • burgundy tweed'
  m.map = tex(384, 384, (c) => {
    let seed = 187
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    c.fillStyle = plain ? '#2c292b' : '#6b3442'
    c.fillRect(0, 0, 384, 384)
    if (!plain) {
      for (let n = 0; n < 384; n += 6)
        for (let k = 0; k < 384; k += 6) {
          const r = ((n + k) / 6) % 8
          const v = Math.floor((n - k + 384) / 6) % 8
          c.fillStyle =
            r === 0 || v === 0
              ? '#d65946'
              : r === 3 || v === 3
                ? '#343039'
                : (r + v) % 4
                  ? '#7a3542'
                  : '#a25d54'
          c.fillRect(n, k, 4, 5)
          c.fillStyle = r % 3 ? '#1a1219' : '#7a192e'
          c.fillRect(n + 4, k + 1, 1, 4)
        }
      for (let i = 0; i <= 384; i += 96) {
        c.fillStyle = '#191724bf'
        c.fillRect(i - 2, 0, 4, 384)
        c.fillStyle = '#c7303c'
        c.fillRect(i + 4, 0, 2, 384)
      }
    }
    for (let j = 0; j < 46000; j++) {
      c.fillStyle = random() < 0.36 ? '#a79d9723' : '#04060a44'
      c.fillRect(Math.floor(random() * 384), Math.floor(random() * 384), 1, 1)
    }
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  m.map.repeat.set(1, plain ? 2.1 : 1.9)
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
  const stitch = stock('Contrast stitch', 0x7f3639, 0.018, 0.65)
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
      (0.017 - 0.0064 * Math.cos((PI * t) / 0.115) ** 12)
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
        'GSR-VR bucket',
        !side && [0, 2].includes(j) ? cloth : suede,
        21,
        Math.ceil((stripes[j + 1](0) - start(0)) * 87),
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
    return V(0.081 * r * soft(Math.cos(a)) - 0.017 * k * k, 0.1 * k, 0.152 * r * soft(Math.sin(a)))
  }
  patch(head, 'Padded headrest', suede, 37, 23, (u, v) => shape(2 * PI * u, v))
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
        9,
        87,
        (u, v) => face(end * v, s * mix(band(end * v), 1, u), b),
        b !== s < 0,
      )
    }
    sweep(g, 'Seat seam', f.stitch, 0.0012, (t) => face(end * t, s * band(end * t)), 84)
    for (let i = 0; i < 92; i++) {
      const t = 0.025 + i * 0.0111
      const seam = (a: number) => face(a, s * (band(a) + 0.016))
      const p = seam(t),
        q = seam(t + 0.006)
      trace(g, 'Contrast stitching', f.stitch, 0.00081, [p, q], 4, false, 1)
    }
    patch(g, 'Seat side', suede, 4, 76, (u, v) =>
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

  // The four-spoke wheel rotates on its own column. The switch stalks stay fixed.
  wheel.userData.dynamic = true
  const leather = mat(0x18181b, 0.014, 0.466)
  leather.name = 'Mitsubishi • leather rim'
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
      'Four-spoke wheel',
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

  for (const s of [-1, 1]) {
    for (const i of [0, 1]) {
      const upper = i === 0
      const pad = tools(wheel).block
      pad(
        leather,
        [s * (upper ? 0.118 : 0.1), upper ? 0.035 : -0.088, 0.016],
        [upper ? 0.095 : 0.102, 0.037, 0.029],
        0.011,
        upper ? 0.014 * s : -0.654 * s,
      )
      pad(
        seal,
        [s * (upper ? 0.084 : 0.069), upper ? 0.035 : -0.064, 0.016],
        [0.0035, 0.036, 0.03],
        0.0016,
        upper ? 0.014 * s : -0.654 * s,
      )
      if (upper) pad(leather, [s * 0.139, 0.049, 0.016], [0.03, 0.023, 0.027], 0.009, -s * 0.31)
    }
  }
  const shape = new T.Shape()
  shape.moveTo(-0.08, 0.054)
  shape.lineTo(0.08, 0.054)
  shape.lineTo(0.08, 0.018)
  shape.bezierCurveTo(0.042, 0.012, 0.046, -0.044, 0.076, -0.048)
  shape.lineTo(0.056, -0.078)
  shape.quadraticCurveTo(0, -0.041, -0.056, -0.078)
  shape.lineTo(-0.076, -0.048)
  shape.bezierCurveTo(-0.046, -0.044, -0.042, 0.012, -0.08, 0.018)
  shape.closePath()
  const pad = new T.ExtrudeGeometry(shape, {
    steps: 1,
    depth: 0.022,
    bevelSize: 0.003,
    bevelThickness: 0.004,
    bevelSegments: 3,
    curveSegments: 15,
  })
  const welt = shape.getPoints(24).map((p) => new T.Vector3(p.x, p.y, 0.0368))
  add(
    wheel,
    'Padded edge',
    new T.TubeGeometry(new T.CatmullRomCurve3(welt, true, 'centripetal'), 110, 0.00085, 5, true),
    f.graphite,
    0,
    0,
    0,
  )
  add(wheel, 'Horn pad', pad, leather, 0, 0, 0.011)
  const block = tools(wheel).block
  block(f.seal, [0, -0.037, 0.038], [0.029, 0.009, 0.002], 0.001)
  const badge = legend(wheel, 'MMC • gold wheel badge', [0.024, 0.0063], [0, -0.037, 0.0395], (c) => {
    c.fillStyle = '#3e3634'
    c.fillRect(0, 0, 512, 256)
    c.save()
    c.scale(1, 1.32)
    const { print } = printing(c)
    print('MMC', 256, 99, 159, '#f0dbad')
    c.restore()
  })
  badge.material.toneMapped = false
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.0134
    const y = -0.068 - 4 * x * x
    block(f.graphite, [x, y, 0.024], [0.014, 0.021, 0.013], 0.001, -0.103 * i)
    block(f.dark, [x, y - 0.002, 0.032], [0.0119, 0.011, 0.003], 0.001, -0.103 * i)
    const tag = legend(wheel, 'Radio control', [0.009, 0.0054], [x, y - 0.002, 0.0337], (c) => {
      const { print } = printing(c)
      print(['◀', 'AM', 'FM', '▲', '▼', 'CD', '▶'][i + 3], 256, 126, 201, '#cec7be')
    })
    tag.material.alphaTest = 0.35
    tag.rotation.z = -0.103 * i
  }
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
  const m = new T.MeshBasicMaterial({ color: 0xffc956, toneMapped: false, side: T.DoubleSide })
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

// Local +Z on each display points into the cabin, local +X to the driver's right.
const amber = '#ff923f'
const beam = 2.33
const boostSweep = 1.43
function gauges(g: T.Group, f: Trim) {
  const panel = new T.Group()
  panel.name = 'Starion • instrument binnacle'
  panel.position.set(-0.419, 0.744, -0.354)
  panel.rotation.set(0, PI / 2, 0.125, 'ZXY')
  g.add(panel)
  const { block, disk, ring } = tools(panel)
  const { seal, dark, vinyl, steel } = f
  block(vinyl, [0, 0.004, -0.04], [0.491, 0.177, 0.123], 0.017)
  block(dark, [0, 0.012, 0.019], [0.478, 0.149, 0.028], 0.006)
  block(seal, [0, 0.006, 0.029], [0.405, 0.139, 0.013], 0.006)
  block(vinyl, [0, 0.087, -0.04], [0.494, 0.021, 0.199], 0.01)
  block(dark, [0, 0.074, 0.026], [0.411, 0.007, 0.067], 0.003)
  block(dark, [0, -0.062, 0.039], [0.402, 0.009, 0.043], 0.003)
  block(steel, [0, -0.066, 0.059], [0.407, 0.002, 0.004])
  for (const s of [-1, 1]) {
    block(vinyl, [s * 0.225, 0.013, 0.028], [0.05, 0.162, 0.059], 0.009)
    for (const i of [-1, 0, 1]) {
      const y = 0.012 + 0.042 * i
      block(seal, [s * 0.225, y, 0.059], [0.044, 0.041, 0.013], 0.003)
      block(dark, [s * 0.225, y, 0.066], [0.039, 0.038, 0.013], 0.003)
      block(steel, [s * 0.237, y, 0.075], [0.005, 0.036, 0.014], 0.002)
      const tab = legend(panel, 'Satellite switch', [0.022, 0.02], [s * 0.218, y, 0.0728], (c) => {
        const { print } = printing(c)
        c.save()
        c.scale(1.27, 1)
        print(
          (s < 0 ? ['△', 'REAR', 'WASH'] : ['OFF', 'FOG', 'UP'])[i + 1],
          201,
          128,
          i + 1 === 0 && s < 0 ? 180 : 110,
          '#fec36c',
        )
        c.restore()
      })
      tab.material.alphaTest = 0.4
    }
  }
  const dial = (
    x: number,
    y: number,
    r: number,
    title: string,
    draw: (c: CanvasRenderingContext2D) => void,
  ) => {
    disk(dark, [x, y, 0.035], r + 0.001, 0.004, 46)
    ring(seal, [x, y, 0.039], r, 0.0015, 48)
    const m = new T.MeshBasicMaterial({ toneMapped: false })
    m.name = title
    m.map = tex(512, 512, (c) => {
      c.translate(256, 256)
      c.scale(2.56, 2.56)
      const grad = c.createRadialGradient(0, 0, 0, 0, 0, 99)
      grad.addColorStop(0, '#252426')
      grad.addColorStop(0.86, '#131315')
      grad.addColorStop(1, '#050607')
      c.fillStyle = grad
      c.fillRect(-103, -103, 206, 206)
      draw(c)
    })
    add(panel, title, new T.CircleGeometry(r, 56), m, x, y, 0.0385)
  }
  for (const s of [-1, 1]) {
    const speed = s < 0
    dial(s * 0.086, 0.005, 0.055, speed ? 'Starion • 180 km/h' : 'Starion • tachometer', (c) => {
      const { radial, print, pivot } = printing(c)
      if (!speed) {
        c.beginPath()
        c.arc(0, 0, 88, beam * 0.625 - PI / 2, beam - PI / 2)
        c.strokeStyle = '#ee3328'
        c.lineWidth = 12
        c.stroke()
      }
      const count = speed ? 45 : 40
      for (let j = 0; j <= count; j++) {
        const a = -beam + (2 * beam * j) / count
        const main = j % 5 === 0
        radial(a, main ? 78 : 86, 93, main ? 3.4 : 1.78, amber)
        if (!main) continue
        const t = speed ? j * 4 : j / 5
        print(String(t), 63 * Math.sin(a), -63 * Math.cos(a), speed ? 14 : 17, amber)
      }
      if (speed) {
        for (const i of [-1, 1]) {
          c.fillStyle = '#070609'
          c.fillRect(-31, 25 * i - 8, 62, 16)
          print(i < 0 ? '0 8 8 1 8 7' : '2 6 0 . 0', 0, 25 * i, 10, '#f0e1d6')
        }
        radial(-beam, 0, 83, 3.5, '#ffc25e')
      } else print('TURBO', 0, -28, 13, scarlet)
      print(speed ? 'km/h' : '×1000 r/min', 0, 51, speed ? 12 : 11, amber)
      pivot()
    })
    for (const k of [-1, 1]) {
      const label = s < 0 ? (k > 0 ? 'TEMP' : 'FUEL') : k > 0 ? 'VOLT' : 'OIL'
      dial(0.168 * s, 0.005 + 0.029 * k, 0.025, label, (c) => {
        const { radial, print, pivot } = printing(c)
        for (let n = -2; n <= 2; n++)
          radial(n * 0.57, n % 2 === 0 ? 67 : 76, 91, n % 2 === 0 ? 5 : 3, n === 2 ? scarlet : amber)
        const start = s > 0 ? (k > 0 ? '8' : 'L') : k > 0 ? 'C' : 'E'
        const end = s > 0 ? (k > 0 ? '16' : 'H') : k > 0 ? 'H' : 'F'
        print(start, -63, 0, 24, amber)
        print(end, 63, 0, 24, amber)
        print(label, 0, 38, 21, amber)
        radial((s * -1.43 + k) * 0.22, 0, 78, 5, '#ffd584')
        pivot()
      })
    }
  }
  dial(0, 0.027, 0.028, 'Starion • TURBO', (c) => {
    const { radial, print, pivot } = printing(c)
    for (let j = -5; j <= 5; j++) {
      const a = (j * boostSweep) / 5
      radial(a, j % 2 === 0 ? 66 : 72, 91, j % 2 === 0 ? 6 : 4, j > 3 ? scarlet : amber)
    }
    print('−10', -60, 15, 19, amber)
    print('15', 63, 15, 20, amber)
    print('0', -10, -47, 19, amber)
    print('TURBO', 0, 43, 19, amber)
    print('PSI', 0, 66, 13, amber)
    pivot()
  })
  const tach = pointer(panel, 'Tachometer_needle', 0.086, 0.005, 0.041, 0.055)
  const turbo = pointer(panel, 'Boost_needle', 0, 0.027, 0.041, 0.028)
  disk(seal, [0.086, 0.005, 0.042], 0.006, 0.003)
  disk(seal, [0, 0.027, 0.042], 0.004, 0.003)
  for (const k of [-1, 1])
    for (let i = -1; i <= 1; i++) {
      disk(f.graphite, [i * 0.015, -0.028 + k * 0.008, 0.038], 0.0057, 0.0035, 10)
    }
  const lights = legend(panel, 'Warning lamps', [0.067, 0.017], [0, -0.05, 0.041], (c) => {
    const { print } = printing(c)
    c.scale(1, 1.9)
    print('ABS    (P)    BRAKE', 256, 70, 54, '#d2362f')
  })
  lights.material.alphaTest = 0.38
  return (rpm: number, boostPsi = -8) => {
    tach.rotation.z = beam * (1 - 2 * Math.min(1, Math.max(0, rpm / 8000)))
    turbo.rotation.z = boostSweep * (1 - 2 * Math.min(1, Math.max(0, (boostPsi + 10) / 25)))
  }
}
function dashboard(body: T.Group, f: Trim) {
  const { dark, steel, vinyl, seal } = f
  const { block } = tools(body)
  block(vinyl, [-0.546, 0.675, 0], [0.291, 0.157, 1.422], 0.017)
  block(vinyl, [-0.597, 0.761, 0], [0.175, 0.032, 1.386], 0.011)
  block(dark, [-0.537, 0.555, 0.421], [0.266, 0.167, 0.532], 0.017)
  block(steel, [-0.417, 0.546, 0.414], [0.055, 0.129, 0.462], 0.009)
  block(vinyl, [-0.403, 0.547, 0.414], [0.032, 0.116, 0.446], 0.009)
  block(seal, [-0.384, 0.593, 0.417], [0.014, 0.022, 0.081], 0.004)
  block(dark, [-0.536, 0.568, -0.419], [0.255, 0.146, 0.532], 0.014)
  block(vinyl, [-0.395, 0.57, -0.463], [0.04, 0.114, 0.478], 0.012)
  block(seal, [-0.394, 0.611, -0.354], [0.018, 0.029, 1.404], 0.006).scale.z = 0.485
  for (const s of [-1, 1]) {
    block(seal, [-0.613, 0.777, 0.328 * s], [0.038, 0.006, 0.504], 0.001)
    for (let i = 0; i < 21; i++)
      block(vinyl, [-0.613, 0.78, s * 0.328 + (i - 10) * 0.0231], [0.037, 0.006, 0.002])
    block(vinyl, [-0.535, 0.756, 0.594 * s], [0.16, 0.025, 0.157], 0.009)
    block(dark, [-0.516, 0.769, 0.594 * s], [0.106, 0.004, 0.135], 0.001)
    for (let i = 0; i < 15; i++)
      block(vinyl, [-0.517, 0.772, s * 0.594 + (i - 7) * 0.009], [0.108, 0.004, 0.003])
  }
  const wall = new T.Group()
  body.add(wall)
  wall.position.set(-0.408, 0, 0)
  wall.rotation.y = PI / 2
  louver(wall, f, -0.631, 0.678, 0.011, 0.116, 0.077)
  louver(wall, f, 0.641, 0.568, 0.035, 0.097, 0.075)
  const pod = tools(wall)
  pod.disk(seal, [0.468, 0.566, 0.034], 0.029, 0.011)
  pod.disk(steel, [0.468, 0.566, 0.041], 0.022, 0.012)
  pod.block(seal, [0.468, 0.566, 0.048], [0.004, 0.024, 0.003])
  pod.block(seal, [0, 0.778, -0.115], [0.124, 0.039, 0.046], 0.006)
  const clock = legend(wall, 'VFD • quartz clock', [0.101, 0.024], [0, 0.778, -0.091], (c) => {
    c.fillStyle = '#14161a'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 1.4)
    const { print } = printing(c)
    print('10:28', 190, 87, 129, '#c7efe4')
    print('H   M', 415, 95, 43, '#bcaa99')
  })
  clock.material.alphaTest = 0.3
  const mark = legend(wall, 'GSR-VR • dash trim', [0.196, 0.024], [-0.385, 0.674, 0.011], (c) => {
    c.scale(1, 2.5)
    const { print } = printing(c)
    print('S T A R I O N', 170, 51, 46, '#d6d1c5')
    print('TURBO', 403, 52, 44, '#f45935')
  })
  mark.material.alphaTest = 0.425
  return gauges(body, f)
}
function centreStack(body: T.Group, f: Trim) {
  const stack = new T.Group()
  stack.rotation.y = PI / 2
  stack.position.set(-0.393, 0, 0.014)
  body.add(stack)
  const { dark, vinyl, seal, steel, metal } = f
  const { block, disk } = tools(stack)
  block(dark, [0, 0.676, -0.012], [0.307, 0.098, 0.04], 0.008)
  for (const s of [-1, 1]) louver(stack, f, 0.114 * s, 0.674, 0.01, 0.063, 0.066)
  const klima = legend(stack, 'Automatic air conditioner', [0.139, 0.064], [0, 0.675, 0.012], (c) => {
    c.fillStyle = '#29292c'
    c.fillRect(0, 0, 512, 256)
    const { print } = printing(c)
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#101010'
      c.fillRect(6 + i * 101, 130, 95, 115)
      print(['OFF', 'ECO', 'AUTO', '❆', '→'][i], 53 + i * 101, 188, 30, '#ffc47e')
    }
    c.fillStyle = '#101010'
    c.fillRect(104, 10, 304, 103)
    print('22.0 °C', 256, 58, 76, '#f44832')
    print('▼', 52, 53, 39, '#58b3dc')
    print('▲', 457, 53, 39, scarlet)
  })
  klima.material.alphaTest = 0.35
  block(vinyl, [0, 0.473, -0.032], [0.245, 0.27, 0.162], 0.015)
  block(dark, [0, 0.481, 0.049], [0.213, 0.227, 0.027], 0.008)
  block(seal, [0, 0.494, 0.062], [0.199, 0.195, 0.012], 0.004)
  block(steel, [0, 0.545, 0.067], [0.194, 0.082, 0.014], 0.002)
  block(dark, [0, 0.544, 0.074], [0.187, 0.074, 0.011], 0.002)
  const dial = legend(stack, 'Mitsubishi • radio cassette', [0.12, 0.043], [0, 0.557, 0.081], (c) => {
    c.fillStyle = '#151619'
    c.fillRect(0, 0, 512, 256)
    const { print } = printing(c)
    print('FM   82.5', 172, 77, 65, '#92e9c9')
    print('STEREO', 427, 74, 31, '#fa8a42')
    c.fillStyle = '#080909'
    c.fillRect(21, 142, 470, 98)
    print('◀         AUTO REVERSE         ▶', 253, 186, 26, '#bdbdbd')
  })
  dial.material.alphaTest = 0.3
  for (const s of [-1, 1]) {
    disk(steel, [s * 0.075, 0.554, 0.081], 0.014, 0.017)
    disk(metal, [s * 0.075, 0.554, 0.092], 0.011, 0.008)
  }
  for (let j = -3; j <= 3; j++) block(steel, [j * 0.023, 0.521, 0.083], [0.021, 0.012, 0.008], 0.001)
  block(vinyl, [0, 0.455, 0.066], [0.192, 0.052, 0.013], 0.002)
  for (let j = -4; j <= 4; j++) {
    const k = j * 0.019
    block(seal, [k, 0.455, 0.074], [0.011, 0.046, 0.005])
    block(steel, [k, 0.455 + 0.009 * Math.sin(1.84 * j), 0.08], [0.012, 0.007, 0.008], 0.0014)
  }
  block(steel, [0, 0.425, 0.069], [0.191, 0.002, 0.008])
  block(vinyl, [0, 0.394, 0.053], [0.213, 0.012, 0.068], 0.004)
}
function mirror(body: T.Group, f: Trim) {
  const g = new T.Group()
  body.add(g)
  g.position.set(-0.007, 1.15, 0)
  g.rotation.y = PI / 2 + 0.17
  const { block, line } = tools(g)
  block(f.dark, [0, 0, 0], [0.247, 0.068, 0.024], 0.01)
  block(f.chrome, [0, 0, 0.012], [0.233, 0.057, 0.006], 0.003)
  line(f.dark, 0.01, [
    [0, 0.019, 0],
    [0, 0.065, 0.01],
    [0, 0.106, -0.001],
  ])
  block(f.dark, [0, 0.11, -0.002], [0.064, 0.018, 0.04], 0.005)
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
  // Sliding tray ahead of the shift gaiter.
  block(seal, [-0.212, 0.381, 0], [0.1, 0.012, 0.187], 0.006)
  block(dark, [-0.212, 0.388, 0], [0.093, 0.011, 0.18], 0.004)
  block(f.steel, [-0.188, 0.394, 0], [0.006, 0.004, 0.11], 0.002)
  const lever = new T.Group()
  lever.position.set(-0.035, 0.409, 0.008)
  g.add(lever)
  lever.rotation.x = -PI / 2
  lever.scale.z = 1.078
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
  const plaque = legend(g, 'GSR-VR nameplate', [0.1, 0.028], [0.077, 0.407, 0.022], (c) => {
    c.fillStyle = '#b9b9b7'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#212325'
    c.fillRect(7, 12, 498, 232)
    c.save()
    c.scale(1, 1.8)
    const { print } = printing(c)
    print('S T A R I O N', 172, 44, 42)
    print('GSR', 405, 50, 44)
    print('A 1 8 7 A  •  1 9 8 8', 181, 95, 30)
    c.restore()
    c.fillStyle = '#ed2925'
    c.font = 'italic 900 61px Arial,sans-serif'
    c.fillText('VR', 355, 190)
  })
  plaque.rotation.set(-PI / 2, 0, PI / 2, 'XYZ')
  const brake = new T.Group()
  brake.position.set(0.246, 0.373, -0.087)
  brake.rotation.z = 0.675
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
  g.position.set(0.067, 0.009, 0)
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
  seats.position.set(0.052, 0.012, 0)
  body.add(seats)
  block(carpet, [0.16, 0.176, 0], [1.441, 0.038, 1.426])
  block(carpet, [1.041, 0.176, 0], [0.362, 0.038, 1.124])
  block(carpet, [1.176, 0.513, 0], [0.026, 0.621, 1.145])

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
      (t) => V(0.6 + 0.017 * t, 0.245 + 0.57 * t, z(0.661)),
      34,
    )
    block(seal, [-0.338, 0.209, z(0.353)], [0.37, 0.011, 0.464], 0.005)
    block(carpet, [-0.337, 0.217, z(0.353)], [0.36, 0.006, 0.452], 0.003)
    bucket(seats, trim, z(0.353))
    block(trim.vinyl, [0.854, 0.501, z(0.64)], [0.233, 0.598, 0.073], 0.029)
    block(trim.vinyl, [1.031, 0.71, z(0.64)], [0.394, 0.19, 0.073], 0.035)
    block(trim.carpet, [0.882, 0.702, z(0.595)], [0.432, 0.131, 0.023], 0.011)
    block(trim.vinyl, [0.703, 0.553, z(0.688)], [0.184, 0.621, 0.039], 0.019)
    block(trim.carpet, [0.659, 0.724, z(0.664)], [0.15, 0.144, 0.021], 0.009)
    block(trim.vinyl, [0.699, 0.835, z(0.687)], [0.185, 0.064, 0.07], 0.029)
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
    block(trim.metal, [-0.417, 0.309, z], [0.007, height - 0.003, width - 0.003], 0.003, 0.235)
    for (const u of [-1, 1]) {
      const lateral = z + u * (gas ? 0.0095 : 0.014)
      for (const v of [0, 1, 2]) {
        const h = height / 2 - 0.012 - v * 0.013
        const hole = tools(body).disk(
          trim.seal,
          [-0.413 - 0.238 * h, 0.31 + h, lateral],
          0.004,
          0.003,
          12,
        )
        hole.rotation.set(0, PI / 2, 0.235, 'ZXY')
      }
      block(trim.seal, [-0.408, 0.289, lateral], [0.004, gas ? 0.04 : 0.018, 0.009], 0.002, 0.235)
    }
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
  mirror(body, trim)
  const tunnel = new T.Group()
  body.add(tunnel)
  tunnel.position.y = -0.037
  consoleTrim(tunnel, trim)
  controls.column.position.set(-0.165, 0.689, -0.354)
  controls.column.rotation.set(0, PI / 2, 0.272, 'ZXY')
  controls.column.add(controls.wheel)
  body.add(controls.column)
  setRpm(800, -8)
  return {
    setDisplay: setRpm,
    steer: (t: number) => {
      controls.wheel.rotation.z = 3.91 * t
    },
  }
}
