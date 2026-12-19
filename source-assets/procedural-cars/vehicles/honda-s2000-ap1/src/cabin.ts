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

const silver = '#f9f3dc'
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

function buildTrim(f: Finish) {
  const stock = (name: string, color: number, metal = 0.035, rough = 0.525) => {
    const m = mat(color, metal, rough)
    m.name = name
    return m
  }
  const leather = stock('AP1 • grain leather', 0x2f3033, 0.02, 0.59)
  // Micrograin carries the leather highlights into the instrument hood and the wheel rim.
  const grain = tex(256, 256, (c) => {
    c.fillStyle = '#7f7f7f'
    c.fillRect(0, 0, 256, 256)
    let seed = 117
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let j = 0; j < 18000; j++) {
      c.fillStyle = random() > 0.5 ? '#adadad' : '#444444'
      c.fillRect(Math.floor(random() * 256), Math.floor(random() * 256), 2, 1)
    }
  })
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.repeat.set(3, 2)
  grain.colorSpace = T.NoColorSpace
  leather.bumpMap = grain
  leather.bumpScale = 0.00065
  const vinyl = stock('Black nappa', 0x222326)
  vinyl.bumpMap = grain
  vinyl.bumpScale = 0.0008
  const velour = stock('AP1 • slate suede', 0x3b3c41, 0.025, 0.74)
  const piping = stock('AP1 • seat piping', 0x650811)
  const carpet = stock('AP1 • burgundy carpet', 0x5e1018, 0.01, 0.94)
  const red = stock('AP1 • red leather', 0xb3101c, 0.035, 0.525)
  red.bumpMap = grain
  red.bumpScale = 0.0005
  const steel = stock('Brushed aluminium', 0xb7b6b4, 0.61, 0.295)
  const switches = stock('Hazard switch', 0xb32921, 0.16, 0.41)
  return {
    ...f,
    vinyl,
    velour,
    leather,
    red,
    belt: stock('AP1 • seat belt', 0x2b2c2f, 0.02, 0.63),

    piping,
    carpet,
    steel,
    switches,
  }
}
type CabinTrim = ReturnType<typeof buildTrim>
const trimCache = new WeakMap<Finish, CabinTrim>()
function getTrim(f: Finish) {
  let trim = trimCache.get(f)
  if (!trim) {
    trim = buildTrim(f)
    trimCache.set(f, trim)
  }
  return trim
}
function steering(root: T.Group, f: CabinTrim) {
  const { vinyl, seal, steel, dark, leather } = f
  const column = new T.Group()
  root.add(column)
  column.name = 'Steering_column'
  column.position.set(0.12, 0.739, 0.359)
  column.rotation.set(0, PI / 2, 0.25, 'ZXY')
  const housing = tools(column)
  housing.block(vinyl, [0, 0, -0.136], [0.096, 0.096, 0.179], 0.024)
  housing.disk(dark, [0, 0, -0.062], 0.047, 0.087, 48)
  for (const s of [-1, 1]) {
    housing.line(
      seal,
      0.006,
      [
        [s * 0.033, 0.001, -0.094],
        [s * 0.13, 0.031, -0.072],
      ],
      1,
    )
    housing.block(vinyl, [s * 0.139, 0.034, -0.073], [0.055, 0.024, 0.028], 0.009, s * 0.28)
    const lever = legend(column, 'Column switch', [0.041, 0.014], [s * 0.14, 0.034, -0.058], (c) => {
      const { print } = printing(c)
      print(s < 0 ? '◁   ↔   ▷' : 'INT   1   2', 256, 118, 86)
    })
    lever.rotation.z = 0.28 * s
    lever.material.alphaTest = 0.4
  }
  const wheel = new T.Group()
  column.add(wheel)
  wheel.userData.dynamic = true
  wheel.name = 'Steering_wheel'
  const { disk, ring, block } = tools(wheel)
  add(wheel, 'AP1 • leather steering rim', new T.TorusGeometry(0.165, 0.0178, 18, 108), vinyl)
  ring(f.piping, [0, 0, 0.006], 0.1486, 0.001, 104)
  const shape = new T.Shape()
  shape.moveTo(0.057, -0.021)
  shape.lineTo(0.057, 0.032)
  shape.bezierCurveTo(0.136, 0.01, 0.126, 0.014, 0.158, 0.071)
  shape.lineTo(0.173, 0.018)
  shape.lineTo(0.151, -0.049)
  shape.bezierCurveTo(0.117, -0.013, 0.128, 0.006, 0.057, -0.021)
  const airbag = new T.Shape()
  airbag.moveTo(0.001, 0.065)
  airbag.bezierCurveTo(0.029, 0.065, 0.069, 0.039, 0.074, 0.031)
  airbag.lineTo(0.076, -0.021)
  airbag.bezierCurveTo(0.053, -0.036, 0.036, -0.061, 0.027, -0.075)
  airbag.lineTo(-0.027, -0.075)
  airbag.bezierCurveTo(-0.036, -0.061, -0.053, -0.036, -0.076, -0.021)
  airbag.lineTo(-0.074, 0.031)
  airbag.bezierCurveTo(-0.069, 0.039, -0.029, 0.065, 0.001, 0.065)
  const extrude = (p: T.Shape, t: T.Material, b: number, name: string, z: number) =>
    add(
      wheel,
      name,
      new T.ExtrudeGeometry(p, {
        depth: 0.021,
        bevelSize: b,
        bevelThickness: b,
        bevelSegments: 4,
        curveSegments: 13,
      }),
      t,
      0,
      0,
      z,
    )
  for (const s of [-1, 1]) {
    const arm = extrude(shape, vinyl, 0.006, 'Grip', -0.012)
    arm.scale.x = s
    block(seal, [s * 0.086, 0.005, 0.002], [0.004, 0.058, 0.032], 0.001, -s * 0.014)
  }
  const lower = new T.Shape()
  lower.moveTo(-0.027, -0.055)
  lower.lineTo(0.027, -0.055)
  lower.quadraticCurveTo(0.016, -0.141, 0.049, -0.157)
  lower.lineTo(-0.049, -0.157)
  lower.quadraticCurveTo(-0.016, -0.141, -0.027, -0.055)
  extrude(lower, vinyl, 0.006, 'Lower spoke', -0.013)
  extrude(airbag, seal, 0.0093, 'Airbag edge', -0.011)
  extrude(airbag, leather, 0.008, 'Horn pad', -0.006)
  ring(f.velour, [0, 0, 0.024], 0.051, 0.001, 64)
  disk(dark, [0, 0, 0.024], 0.04, 0.005, 64)
  disk(leather, [0, 0, 0.0265], 0.0385, 0.006, 64)
  const badge = legend(wheel, 'Honda • H', [0.051, 0.042], [0, 0, 0.03], (c) => {
    const gradient = c.createLinearGradient(0, 0, 100, 250)
    for (const [t, k] of [
      [0, '#aaa8a4'],
      [0.37, '#faf8ef'],
      [0.53, '#8e9097'],
      [1, '#f3f3f3'],
    ] as const)
      gradient.addColorStop(t, k)
    c.scale(2, 1)
    c.strokeStyle = gradient
    c.fillStyle = gradient
    c.lineWidth = 11
    c.stroke(new Path2D('M27 44C42 2 214 2 229 43Q248 96 223 198C213 251 43 251 33 198Q9 99 27 44Z'))
    c.fill(
      new Path2D(
        'M53 38L79 35Q91 96 97 103Q126 112 159 103Q165 96 177 35L203 38L185 213L160 218Q158 155 148 146Q129 140 108 146Q98 155 96 218L71 213Z',
      ),
    )
  })
  badge.material.alphaTest = 0.4
  const label = legend(wheel, 'Safety label', [0.044, 0.008], [0, -0.065, 0.024], (c) => {
    c.scale(1, 3)
    printing(c).print('SRS AIRBAG', 256, 41, 79, '#68686a')
  })
  label.material.alphaTest = 0.4
  const cruise = new T.Group()
  wheel.add(cruise)
  cruise.rotation.z = -0.747
  block(dark, [0.067, 0, 0.004], [0.038, 0.044, 0.033], 0.008)
  const pad = tools(cruise)
  for (let j = 0; j < 3; j++) {
    const x = 0.019 * j - 0.02
    pad.block(dark, [0.079, -x, 0.012], [0.029, 0.017, 0.016], 0.003)
    const c = legend(cruise, 'Cruise control', [0.024, 0.007], [0.079, -x, 0.021], (c) => {
      c.scale(1, 1.75)
      printing(c).print(['RESUME', 'CANCEL', 'SET'][j], 256, 71, 113)
    })
    c.material.alphaTest = 0.5
  }
  disk(steel, [0, 0, -0.032], 0.036, 0.029)
  return (amount: number) => {
    wheel.rotation.z = amount * 3.85
  }
}
// Distance along each seat, X, Y, half width and rise of the sports bolsters.
const PROFILE = [
  [0, -0.023, 0.286, 0.185, 0.002],
  [0.038, -0.043, 0.328, 0.21, 0.005],
  [0.092, -0.023, 0.378, 0.22, 0.018],
  [0.15, 0.034, 0.379, 0.22, 0.052],
  [0.256, 0.14, 0.35, 0.221, 0.068],
  [0.374, 0.258, 0.326, 0.219, 0.092],
  [0.436, 0.317, 0.338, 0.219, 0.071],
  [0.487, 0.344, 0.381, 0.218, 0.066],
  [0.593, 0.356, 0.482, 0.219, 0.101],
  [0.724, 0.376, 0.616, 0.219, 0.099],
  [0.86, 0.402, 0.759, 0.238, 0.094],
  [0.944, 0.428, 0.844, 0.232, 0.071],
  [1, 0.453, 0.901, 0.18, 0.025],
  [1.042, 0.456, 0.943, 0.139, 0.016],
  [1.1, 0.469, 0.999, 0.124, 0.012],
  [1.18, 0.479, 1.077, 0.104, 0.009],
  [1.215, 0.489, 1.104, 0.096, 0.005],
  [1.238, 0.497, 1.12, 0.074, 0.003],
  [1.25, 0.504, 1.128, 0.042, 0],
]
function seat(g: T.Group, center: number, f: CabinTrim) {
  const { red, dark, seal, piping } = f
  const { block, disk, ring } = tools(g)
  const end = 1.25
  const pitch = end / 6
  const surface = (t: number, k: number, rear = false) => {
    const x = spline(PROFILE, t),
      y = spline(PROFILE, t, 2),
      w = spline(PROFILE, t, 3)
    const a = Math.abs(k)
    const dx = spline(PROFILE, t + 0.003) - spline(PROFILE, t - 0.003)
    const dy = spline(PROFILE, t + 0.003, 2) - spline(PROFILE, t - 0.003, 2)
    const length = Math.hypot(dx, dy)
    const roll = (smooth(0.57, 0.881, a) - 0.38 * smooth(0.89, 1, a)) * spline(PROFILE, t, 4)
    const pleats =
      (1 - smooth(0.59, 0.68, a)) * smooth(0.064, 0.105, t) * (1 - smooth(0.935, 0.99, t))
    const depth = rear
      ? -0.055 + 0.008 * a
      : roll + pleats * (0.004 + 0.003 * (1 - Math.cos((t * PI) / pitch) ** 8))
    return V(0.331 + x * 1.068 - (dy * depth) / length, y + (dx * depth) / length, center + k * w)
  }
  // A tapered opening through the head restraint holds the black wind mesh.
  const shoulder = 0.971,
    holeStart = 1.035,
    holeEnd = 1.209
  const opening = (t: number) => {
    const a = (2 * t - holeStart - holeEnd) / (holeEnd - holeStart)
    return (0.45 - 0.03 * a) * Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 2.64))
  }
  const mesh = mat(0xffffff, 0.03, 0.86)
  mesh.name = 'AP1 • headrest mesh'
  mesh.map = tex(128, 256, (c) => {
    c.fillStyle = '#19191d'
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 66; i++) {
        c.beginPath()
        c.lineWidth = 2.2
        c.strokeStyle = '#272729'
        c.moveTo(i * 8 - 256, j * 256)
        c.lineTo(i * 8, (1 - j) * 256)
        c.stroke()
      }
  })
  mesh.alphaTest = 0.2
  const channel = (t: number, k: number, v: number) => surface(t, k).lerp(surface(t, k, true), v)
  patch(g, 'Mesh', mesh, 16, 44, (u, v) => {
    const t = mix(holeStart, holeEnd, v)
    return channel(t, (2 * u - 1) * opening(t), 0.43)
  })
  patch(g, 'AP1 • centre pad', red, 22, 126, (u, v) => surface(shoulder * v, (u - 0.5) * 1.22))
  patch(g, 'Seat rear', f.vinyl, 24, 45, (u, v) => surface(shoulder * v, 2 * u - 1, true), true)
  for (const s of [-1, 1]) {
    patch(
      g,
      'AP1 • bucket bolster',
      red,
      16,
      126,
      (u, v) => surface(shoulder * v, s * (0.61 + 0.39 * u)),
      s < 0,
    )
    for (const back of [false, true]) {
      for (const [start, stop, n] of [
        [shoulder, holeStart, 12],
        [holeStart, holeEnd, 44],
        [holeEnd, end, 13],
      ]) {
        patch(
          g,
          'AP1 • integrated head restraint',
          back ? f.vinyl : red,
          19,
          n,
          (u, v) => {
            const t = mix(start, stop, v)
            return surface(t, s * mix(opening(t), 1, u), back)
          },
          back !== s < 0,
        )
      }
    }
    const trim = (u: number, v: number) => {
      const t = mix(holeStart, holeEnd, v)
      return channel(t, s * opening(t), u)
    }
    patch(g, 'Head restraint lining', f.vinyl, 4, 44, trim)
    sweep(g, 'Perimeter seam', piping, 0.00165, (t) => trim(0, t), 52)
    patch(g, 'Seat binding', f.vinyl, 6, 82, (u, v) =>
      channel(v * end, s, u).add(V(0, 0, 0.006 * s * Math.sin(PI * u))),
    )
    const t = s < 0 ? 0 : end
    patch(g, 'Upper piping', red, 16, 3, (u, v) => channel(t, 2 * u - 1, v))
    sweep(g, 'Side contour', red, 0.0031, (u) => surface(end * u, 0.998 * s), 68)
    sweep(
      g,
      'French seam',
      piping,
      0.0019,
      (u) => surface(0.04 + u * (shoulder - 0.04), 0.61 * s),
      62,
    )
    sweep(
      g,
      'Seat insert stitch',
      f.switches,
      0.0016,
      (u) => surface(0.04 + u * (shoulder - 0.04), 0.577 * s),
      62,
    )
    block(dark, [0.638, 0.333, center + s * 0.218], [0.187, 0.066, 0.021], 0.009)
    disk(f.vinyl, [0.694, 0.362, center + s * 0.225], 0.04, 0.026, 24)
    ring(seal, [0.694, 0.362, center + s * 0.239], 0.028, 0.003, 28)
    disk(dark, [0.694, 0.362, center + s * 0.237], 0.022, 0.008)
    block(dark, [0.51, 0.236, center + 0.136 * s], [0.493, 0.041, 0.029], 0.006)
  }
  for (let i = 1; i <= 4; i++)
    sweep(g, 'Pleat stitch', piping, 0.00135, (t) => surface(pitch * i, (t - 0.5) * 1.222), 14)
  sweep(
    g,
    'Shoulder seam',
    piping,
    0.0018,
    (u) => surface(shoulder - 0.008 * (u * 2 - 1) ** 2, (u - 0.5) * 1.22),
    18,
  )
  block(seal, [0.517, 0.276, center], [0.43, 0.083, 0.385], 0.028)
  const s = Math.sign(center)
  block(f.vinyl, [0.646, 0.418, 0.145 * s], [0.042, 0.105, 0.041], 0.009, 0.29)
  block(f.switches, [0.633, 0.466, 0.145 * s], [0.033, 0.018, 0.033], 0.004, 0.29)
  block(f.vinyl, [0.904, 0.839, 0.626 * s], [0.081, 0.13, 0.075], 0.024)
  disk(f.steel, [0.891, 0.863, 0.592 * s], 0.017, 0.014)
  patch(g, 'Retractor webbing', f.belt, 5, 26, (u, v) =>
    V(0.886 - 0.178 * v + 0.028 * Math.sin(v * PI) + 0.046 * (u - 0.5), 0.867 - 0.536 * v, 0.611 * s),
  )
  block(f.dark, [0.851, 0.656, 0.612 * s], [0.067, 0.051, 0.023], 0.007, -0.34)
  block(f.steel, [0.844, 0.647, 0.593 * s], [0.045, 0.02, 0.048], 0.004, -0.34)
}
function rollProtection(g: T.Group, f: CabinTrim) {
  const { block, line } = tools(g)
  const padding = mat(0x212126, 0.05, 0.48)
  padding.name = 'AP1 • twin padded hoops'
  for (const s of [-1, 1]) {
    const center = s * 0.376
    const points = [
      [1.009, 0.785, -0.166],
      [1.01, 0.94, -0.153],
      [1.014, 1.074, -0.117],
      [1.02, 1.12, -0.068],
      [1.02, 1.13, 0],
      [1.02, 1.12, 0.068],
      [1.014, 1.074, 0.117],
      [1.01, 0.94, 0.153],
      [1.009, 0.785, 0.166],
    ]
    const path = new T.CatmullRomCurve3(
      points.map(([x, y, z]) =>
        V(x - 0.054 * smooth(0.825, 0.977, y), y - 0.021 * smooth(0.925, 1.078, y), center + z),
      ),
    )
    const cover = (u: number, v: number) => {
      const p = path.getPoint(v)
      const t = path.getTangent(v)
      const a = PI * 2 * u
      const w = 0.042 + 0.017 * (2 * v - 1) ** 6
      const stretch = (k: number) => Math.sign(k) * Math.abs(k) ** 0.64
      p.x += 0.042 * stretch(Math.cos(a))
      p.y += w * t.z * stretch(Math.sin(a))
      p.z -= w * t.y * stretch(Math.sin(a))
      return p
    }
    patch(g, s === 1 ? 'Hoop_L' : 'Hoop_R', padding, 32, 62, cover)
    sweep(g, 'Roll bar joint', f.seal, 0.0011, (v) => cover(0.25, v), 45)
    sweep(g, 'Roll bar joint', f.seal, 0.0011, (v) => cover(0.75, v), 45)
    block(f.vinyl, [1.01, 0.822, center], [0.111, 0.083, 0.435], 0.032)
  }
  const film = f.glass.clone()
  film.name = 'AP1 • wind deflector'
  film.side = T.DoubleSide
  film.opacity = 0.24
  block(film, [0.997, 0.931, 0], [0.006, 0.182, 0.401], 0.001)
  for (const s of [-1, 1])
    line(
      f.dark,
      0.006,
      [
        [1.001, 0.831, 0.204 * s],
        [1.001, 1.014, 0.202 * s],
        [1.001, 1.022, 0.17 * s],
        [1.001, 1.022, 0],
      ],
      24,
    )
  block(f.vinyl, [0.983, 0.827, 0], [0.087, 0.055, 0.471], 0.014)
  block(f.vinyl, [0.946, 0.643, 0], [0.093, 0.344, 0.267], 0.025)
  block(f.leather, [0.896, 0.626, 0], [0.021, 0.278, 0.215], 0.009)
  block(f.seal, [0.88, 0.716, 0], [0.013, 0.044, 0.115], 0.005)
  block(f.leather, [0.872, 0.71, 0], [0.013, 0.021, 0.106], 0.006)
  block(f.steel, [0.866, 0.725, 0], [0.007, 0.009, 0.017], 0.003)
}
// One fixed LCD canvas. A second, narrow texture repaints just the illuminated
// tachometer segments when the RPM crosses a 100 rpm division.
function panel(g: T.Group) {
  const amber = '#ff962d',
    light = '#fff1c3',
    off = '#562912'
  const arc = (i: number) => 0.68 * ((2 * i) / 90 - 1)
  const segment = (c: CanvasRenderingContext2D, i: number, lit: boolean) => {
    c.save()
    c.translate(512, 743)
    c.rotate(arc(i + 0.5))
    c.fillStyle = lit ? (i >= 86 ? '#ff3b14' : amber) : i >= 86 ? '#b03823' : '#422512'
    c.fillRect(-4.1, -723, 8.1, 46)
    c.restore()
  }
  const target = tex(1024, 384, (c) => {
    c.fillStyle = '#101011'
    c.fillRect(0, 0, 1024, 384)
    c.save()
    c.translate(512, 743)
    for (let j = 0; j <= 18; j++) {
      const a = arc(5 * j)
      const { print, radial } = printing(c)
      radial(a, j % 2 ? 660 : 652, 674, j % 2 ? 3 : 5)
      if (j % 2 === 0) print(String(j / 2), 624 * Math.sin(a), -624 * Math.cos(a), 36)
    }
    c.restore()
    const { print } = printing(c)
    print('x1000r/min', 199, 254, 17)
    c.fillStyle = '#9e390c'
    c.fillRect(408, 141, 211, 91)
    c.fillStyle = '#451a0c'
    c.fillRect(408, 242, 211, 49)
    c.fillStyle = '#3d1710'
    c.fillRect(49, 313, 927, 55)
    c.fillStyle = '#181718'
    c.fillRect(53, 316, 919, 49)
    const digit = (x: number, a: number, color: string) => {
      for (let j = 0; j < 7; j++) {
        c.save()
        c.translate(x, 151)
        if (j < 3) c.translate(0, 33 * j)
        else {
          const i = j - 3
          c.translate(i % 2 ? 34 : 0, 33 * Math.floor(i / 2))
          c.rotate(PI / 2)
        }
        c.fillStyle = (1 << j) & a ? color : '#af481c'
        c.fill(new Path2D('M-2 0L4 -4H29L34 0L29 4H4Z'))
        c.restore()
      }
    }
    digit(436, 0, '')
    digit(502, 0, '')
    digit(565, 125, light)
    print('mph', 656, 185, 23, amber)
    print('km/h', 656, 211, 19, '#61381e')
    print('0 2 0 0 0 2     0 6 7 . 9', 513, 268, 17, amber)
    print('TRIP A', 564, 250, 11, amber)
    for (const s of [-1, 1]) {
      const x = s === -1 ? 103 : 921
      for (let j = -4; j <= 4; j++) {
        c.fillStyle = j < (s < 0 ? 0 : 3) ? amber : off
        c.fillRect(x + 11 * j - 5, 261, 10, 14)
      }
      print(s < 0 ? 'C' : 'E', x - 61, 269, 17)
      print(s < 0 ? 'H' : 'F', x + 61, 269, 17)
      print(s < 0 ? 'TEMP' : 'FUEL', x, 243, 15)
      for (const j of [-1, 1]) {
        c.beginPath()
        c.arc(x + 24 * j, 340, 21, 0, PI * 2)
        c.fillStyle = '#413e3c'
        c.fill()
        print(s < 0 ? (j < 0 ? '-' : '+') : j < 0 ? 'SEL' : 'TRIP', x + 24 * j, 340, s < 0 ? 22 : 12)
      }
    }
    print('BRAKE', 192, 342, 20, '#ff3729')
    print('EPS', 494, 342, 20, '#6a3620')
    print('SRS', 801, 297, 20, '#7b2514')
    print('ABS', 222, 296, 19, '#6e442e')
    print('PUSH/CANCEL', 150, 377, 14)
    print('mph • km/h', 856, 377, 14)
  })
  const glow = new T.MeshBasicMaterial({ map: target, toneMapped: false })
  glow.name = 'AP1 • digital cluster'
  add(g, 'AP1 speedometer', new T.PlaneGeometry(0.319, 0.115), glow, 0, 0, 0.014)
  const bars = tex(1024, 224, () => {})
  bars.generateMipmaps = false
  bars.minFilter = T.LinearFilter
  const lamp = new T.MeshBasicMaterial({ map: bars, toneMapped: false, alphaTest: 0.4 })
  lamp.name = 'AP1 • 9000 RPM arc'
  const bar = add(
    g,
    'Tachometer_LCD',
    new T.PlaneGeometry(0.319, (0.115 * 224) / 384),
    lamp,
    0,
    (0.115 * 80) / 384,
    0.0145,
  )
  bar.userData.dynamic = true
  let active = -1
  const c = bars.image.getContext('2d')!
  return (rpm: number, _oilBar = 0) => {
    const n = Math.max(0, Math.min(90, Math.round(rpm / 100)))
    if (n === active) return
    active = n
    c.clearRect(0, 0, 1024, 224)
    for (let j = 0; j < 90; j++) segment(c, j, j < n)
    bars.needsUpdate = true
  }
}

function vent(g: T.Group, f: CabinTrim, x: number, y: number, width: number, d: number) {
  const { block } = tools(g)
  block(f.leather, [x, y, d], [width + 0.011, 0.065, 0.021], 0.01)
  block(f.seal, [x, y, d + 0.009], [width, 0.056, 0.014], 0.007)
  for (let i = -2; i <= 2; i++)
    block(f.velour, [x, y + 0.0094 * i, d + 0.017], [width - 0.006, 0.0026, 0.008])
  for (const s of [-1, 1]) block(f.vinyl, [x + width * 0.29 * s, y, d + 0.018], [0.003, 0.05, 0.005])
  block(f.leather, [x, y, d + 0.022], [0.022, 0.006, 0.007], 0.002)
}

function dashboard(body: T.Group, f: CabinTrim) {
  const { block } = tools(body)
  const { vinyl, leather, seal, dark, velour, steel } = f
  block(vinyl, [-0.149, 0.719, 0], [0.244, 0.257, 1.387], 0.046)
  block(leather, [-0.185, 0.817, 0], [0.182, 0.08, 1.394], 0.039)
  block(vinyl, [-0.112, 0.575, 0], [0.214, 0.122, 1.372], 0.043)
  for (const s of [-1, 1]) {
    block(seal, [-0.218, 0.856, 0.348 * s], [0.03, 0.004, 0.35], 0.002)
    for (let j = -1; j <= 1; j++)
      block(vinyl, [-0.218 + 0.009 * j, 0.859, 0.348 * s], [0.003, 0.005, 0.346])
  }
  const g = new T.Group()
  g.position.set(-0.021, 0.804, 0.359)
  g.rotation.set(0, PI / 2, 0.13, 'ZXY')
  body.add(g)
  const { block: slab } = tools(g)
  slab(vinyl, [0, -0.052, -0.03], [0.646, 0.183, 0.068], 0.026)
  slab(seal, [0, 0.009, -0.003], [0.336, 0.146, 0.032], 0.014)
  const brow = (u: number) => {
    const a = 2 * u - 1
    return V(0.178 * a, 0.115 - 0.063 * a * a - 0.057 * a ** 10, 0)
  }
  patch(g, 'Instrument hood', leather, 64, 21, (u, v) => {
    const p = brow(u)
    p.z = 0.074 - 0.243 * v
    p.y -= 0.084 * v * v
    return p
  })
  patch(g, 'Instrument arch', vinyl, 64, 6, (u, v) => {
    const p = brow(u)
    p.y = mix(-0.079, p.y, v)
    p.z = 0.013
    return p
  })
  patch(g, 'Brow lining', vinyl, 64, 5, (u, v) => brow(u).add(V(0, -0.006, 0.013 + 0.061 * v)))
  sweep(g, 'Instrument surround', leather, 0.007, (u) => brow(u).add(V(0, -0.004, 0.074)), 62)
  for (const s of [-1, 1]) {
    slab(leather, [0.176 * s, -0.04, 0.034], [0.019, 0.097, 0.089], 0.008)
    patch(g, 'Cluster side', vinyl, 14, 3, (u, v) =>
      V(0.178 * s, mix(-0.09, -0.004 - 0.084 * u * u, v), 0.074 - 0.24 * u),
    )
  }
  slab(dark, [0, -0.069, 0.044], [0.342, 0.019, 0.085], 0.009)
  const setDisplay = panel(g)
  // Satellite stereo and HVAC controls flank the instrument panel.
  for (const side of [-1, 1]) {
    const unit = new T.Group()
    unit.position.set(0.252 * side, -0.03, 0.045)
    unit.rotation.y = -side * 0.132
    g.add(unit)
    const { block: mount, disk, ring } = tools(unit)
    mount(leather, [0, -0.013, -0.025], [0.144, 0.228, 0.069], 0.031)
    mount(velour, [0, -0.015, 0.006], [0.131, 0.209, 0.019], 0.009)
    vent(unit, f, 0, 0.05, 0.115, 0.015)
    const label = (text: string, x: number, y: number, depth: number, w: number, h: number) => {
      const o = legend(unit, 'AP1 • switch label', [w, h], [x, y, depth], (c) => {
        c.scale(1, 1.7)
        printing(c).print(text, 256, 77, 98)
      })
      o.material.alphaTest = 0.31
    }
    const rotary = (x: number, y: number, r: number) => {
      disk(dark, [x, y, 0.024], r + 0.006, 0.02)
      ring(steel, [x, y, 0.035], r + 0.002, 0.0014)
      disk(vinyl, [x, y, 0.039], r, 0.021, 24)
      mount(steel, [x, y + r - 0.006, 0.05], [0.002, 0.009, 0.002])
    }
    if (side === -1) {
      rotary(-0.028, -0.012, 0.021)
      label('AUDIO', -0.028, -0.012, 0.05, 0.024, 0.009)
      const red = mat(0xd91515, 0.08, 0.235)
      red.name = 'AP1 • engine start'
      disk(seal, [-0.028, -0.082, 0.023], 0.027, 0.016)
      ring(steel, [-0.028, -0.082, 0.032], 0.024, 0.003)
      disk(red, [-0.028, -0.082, 0.034], 0.022, 0.01, 38)
      label('ENGINE', -0.028, -0.076, 0.0394, 0.031, 0.01)
      label('START', -0.028, -0.088, 0.0394, 0.029, 0.01)
      for (let i = 0; i < 4; i++) {
        const y = 0.003 - 0.029 * i
        mount(dark, [0.027, y, 0.022], [0.045, 0.023, 0.018], 0.005)
        label(['MODE', 'CH', 'VOL +', 'VOL -'][i], 0.027, y, 0.0315, 0.029, 0.008)
      }
    } else {
      rotary(0.026, -0.017, 0.024)
      rotary(0.026, -0.084, 0.022)
      const blue = mat(0x0089be)
      for (let j = -6; j <= 6; j++) {
        const a = 0.208 * j
        mount(
          j > 0 ? f.switches : blue,
          [0.026 + 0.029 * Math.sin(a), -0.084 + 0.029 * Math.cos(a), 0.025],
          [0.005, 0.003, 0.003],
          0.001,
          -a,
        )
      }
      for (let j = 0; j < 4; j++) {
        const y = 0.003 - 0.029 * j
        mount(vinyl, [-0.033, y, 0.022], [0.042, 0.023, 0.018], 0.005)
        label(['A/C', 'DEF', 'AUTO', 'OFF'][j], -0.033, y, 0.0314, 0.026, 0.008)
      }
    }
  }
  const passenger = new T.Group()
  passenger.position.set(-0.042, 0.746, -0.56)
  passenger.rotation.y = PI / 2
  body.add(passenger)
  vent(passenger, f, 0, 0, 0.171, 0.022)
  sweep(body, 'Passenger panel seam', dark, 0.0015, (t) => V(-0.086 - 0.11 * t, 0.854, -0.182), 25)
  sweep(body, 'Passenger panel seam', dark, 0.0015, (t) => V(-0.196, 0.857, -0.182 - 0.348 * t), 25)
  sweep(body, 'Passenger panel seam', dark, 0.0015, (t) => V(-0.196 + 0.11 * t, 0.854, -0.53), 25)
  const radio = new T.Group()
  body.add(radio)
  radio.position.set(0.021, 0.581, 0)
  radio.rotation.set(0, PI / 2, 0.135, 'ZXY')
  const controls = tools(radio)
  controls.block(seal, [0, 0, -0.037], [0.25, 0.194, 0.107], 0.024)
  controls.block(vinyl, [0, 0.012, 0.021], [0.231, 0.146, 0.025], 0.009)
  controls.block(steel, [0, 0.014, 0.037], [0.215, 0.121, 0.01], 0.004)
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++)
        controls.disk(velour, [s * (0.052 + 0.011 * i), 0.027 - 0.011 * j, 0.0424], 0.003, 0.0016, 12)
  controls.block(vinyl, [0, 0.055, 0.043], [0.069, 0.014, 0.003], 0.001)
  const badge = legend(radio, 'S2000 • stereo cover', [0.085, 0.017], [0, 0.025, 0.043], (c) => {
    c.transform(1, 0, -0.32, 2.34, 28, 0)
    printing(c).print('S2000', 256, 56, 97, '#282728')
  })
  badge.material.alphaTest = 0.4
  return setDisplay
}
function consoleTrim(g: T.Group, f: CabinTrim) {
  const { vinyl, seal, leather, dark, steel } = f
  const { block, line } = tools(g)
  block(f.carpet, [0.347, 0.312, 0], [1.152, 0.205, 0.292], 0.044)
  block(vinyl, [0.411, 0.405, 0], [0.978, 0.092, 0.271], 0.018)
  block(leather, [0.211, 0.445, 0], [0.31, 0.042, 0.249], 0.018)
  block(seal, [0.238, 0.463, 0.018], [0.169, 0.018, 0.153], 0.006)
  const lever = new T.Group()
  lever.rotation.x = -PI / 2
  lever.position.set(0.239, 0.468, 0.018)
  g.add(lever)
  const { disk, ring } = tools(lever)
  const boot = (u: number, v: number) => {
    const a = PI * 2 * u
    const r =
      mix(0.065, 0.013, v) + 0.004 * Math.sin(14 * v + 4 * Math.sin(3 * a)) + 0.003 * Math.cos(5 * a)
    const corner = (x: number) => Math.sign(x) * Math.abs(x) ** 0.7
    return V(0.012 * v + 1.122 * r * corner(Math.cos(a)), r * corner(Math.sin(a)), 0.073 * v)
  }
  patch(lever, 'AP1 • leather boot', vinyl, 48, 32, boot)
  for (let i = 0; i < 4; i++)
    sweep(lever, 'Boot welt', f.piping, 0.0013, (t) => boot(i * 0.25 + 0.125, t), 16)
  disk(steel, [0.012, 0, 0.075], 0.011, 0.023)
  oval(lever, 'AP1 • aluminum shifter', steel, V(0.012, 0, 0.11), 0.026, 0.026, 0.034, 40)
  disk(steel, [0.012, 0, 0.139], 0.019, 0.011, 32)
  ring(f.chrome, [0.012, 0, 0.144], 0.018, 0.00075, 32)
  const shifter = legend(lever, 'AP1 • 6-speed pattern', [0.027, 0.021], [0.012, 0, 0.145], (c) => {
    const { print } = printing(c)
    c.scale(1.54, 1)
    for (const [i, label] of ['1', '3', '5', 'R', '2', '4', '6'].entries())
      print(label, 41 + (i % 4) * 83, i > 3 ? 213 : 42, 60, i === 3 ? '#be1418' : '#19191b')
    c.fillStyle = '#202124'
    for (const x of [41, 124, 207, 290]) c.fillRect(x - 4, 79, 8, x === 290 ? 52 : 100)
    c.fillRect(41, 125, 249, 8)
  })
  shifter.rotation.z = PI / 2
  shifter.material.alphaTest = 0.33
  block(steel, [0.475, 0.452, 0.013], [0.267, 0.019, 0.134], 0.008)
  block(dark, [0.433, 0.461, 0.013], [0.008, 0.005, 0.136], 0.002)
  block(vinyl, [0.445, 0.462, 0.013], [0.045, 0.009, 0.035], 0.004)
  block(vinyl, [0.386, 0.463, 0.067], [0.041, 0.025, 0.042], 0.008)
  block(leather, [0.383, 0.476, 0.067], [0.021, 0.012, 0.034], 0.003)
  add(
    g,
    'Hazard switch',
    new T.CylinderGeometry(0.017, 0.017, 0.012, 32),
    f.switches,
    0.386,
    0.462,
    -0.037,
  )
  const hazard = legend(g, 'Hazard triangle', [0.022, 0.021], [0.386, 0.469, -0.037], (c) => {
    c.scale(2, 1)
    c.lineWidth = 17
    c.strokeStyle = 'white'
    c.stroke(new Path2D('M128 22L241 230H15Z'))
  })
  hazard.rotation.x = -PI / 2
  hazard.rotation.z = PI / 2
  hazard.material.alphaTest = 0.3
  block(seal, [0.728, 0.442, 0], [0.248, 0.053, 0.254], 0.015)
  block(leather, [0.729, 0.465, 0], [0.245, 0.055, 0.251], 0.02)
  line(dark, 0.021, [
    [0.561, 0.414, -0.104],
    [0.423, 0.519, -0.104],
    [0.224, 0.586, -0.104],
  ])
  line(
    leather,
    0.018,
    [
      [0.369, 0.539, -0.104],
      [0.219, 0.588, -0.104],
    ],
    1,
  )
  line(
    steel,
    0.008,
    [
      [0.22, 0.588, -0.104],
      [0.2, 0.595, -0.104],
    ],
    1,
  )
}
export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { seal, dark, carpet, steel } = trim
  const { block, line } = tools(body)
  block(carpet, [0.38, 0.202, 0], [1.284, 0.018, 1.392])
  block(carpet, [-0.249, 0.491, 0], [0.024, 0.561, 1.358], 0.01)
  block(carpet, [1.007, 0.529, 0], [0.034, 0.651, 1.389], 0.012)
  block(trim.velour, [1.009, 0.836, 0], [0.053, 0.045, 1.381], 0.012)
  for (const s of [-1, 1]) {
    const z = (n: number) => n * s
    block(carpet, [0.374, 0.231, z(0.665)], [1.238, 0.074, 0.083], 0.009)
    block(trim.vinyl, [-0.193, 0.425, z(0.675)], [0.111, 0.332, 0.027], 0.007)
    block(seal, [0.046, 0.214, z(0.381)], [0.463, 0.008, 0.425], 0.004)
    block(carpet, [0.046, 0.22, z(0.381)], [0.444, 0.006, 0.401], 0.003)
    const mat = legend(body, 'AP1 • floor mat', [0.144, 0.042], [0.209, 0.224, z(0.407)], (c) => {
      c.transform(1, 0, -0.35, 1.75, 51, 0)
      printing(c).print('S2000', 256, 70, 132, '#ccccce')
    })
    mat.material.alphaTest = 0.4
    mat.rotation.x = -PI / 2
    mat.rotation.z = PI / 2
    block(trim.vinyl, [0.898, 0.541, z(0.644)], [0.208, 0.603, 0.111], 0.022)
    seat(body, z(0.373), trim)
  }
  for (let i = -1; i < 2; i++) {
    const z = 0.349 + 0.098 * i,
      r = i === -1
    const len = r ? 0.113 : 0.069,
      w = r ? 0.044 : 0.066
    line(dark, 0.009, [
      [-0.172, 0.281, z],
      [-0.217, 0.38, z],
      [-0.211, 0.505, z],
    ])
    const pedal = new T.Group()
    body.add(pedal)
    pedal.position.set(-0.178, 0.309, z)
    pedal.rotation.set(0, PI / 2, 0.32, 'ZXY')
    const pad = tools(pedal)
    pad.block(steel, [0, 0, 0], [w, len, 0.017], 0.005)
    const rows = r ? 4 : 2
    for (let j = -rows; j <= rows; j++)
      for (const side of [-1, 1])
        pad.disk(seal, [side * w * 0.205, (len * 0.36 * j) / rows, 0.009], 0.0042, 0.0016, 10)
  }
  block(dark, [-0.196, 0.282, 0.533], [0.031, 0.135, 0.073], 0.009, 0.35)
  for (let i = -4; i <= 4; i++)
    block(
      trim.velour,
      [-0.179 - 0.0042 * i, 0.285 + 0.0117 * i, 0.533],
      [0.004, 0.005, 0.059],
      0.001,
      0.35,
    )
  rollProtection(body, trim)
  consoleTrim(body, trim)
  const setDisplay = dashboard(body, trim)
  const steer = steering(body, trim)
  setDisplay(850)
  return { steer, setDisplay }
}
export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark } = f
  const { block, disk, line, ring } = tools(parent)
  const { leather, velour, steel, vinyl, red } = getTrim(f)
  const z = (a: number) => a * s
  const skin = (u: number, v: number, d = 0.693) => {
    const rear = 0.714 + 0.082 * smooth(0, 0.3, v)
    const front = -0.199 + 0.018 * (1 - smooth(0, 0.21, v)) + 0.097 * smooth(0.852, 0.985, v)
    return V(mix(front, rear, u), 0.262 + 0.571 * v, z(d))
  }
  patch(parent, 'Door card', vinyl, 24, 34, skin, s > 0)
  patch(parent, 'Door backing', dark, 15, 34, (u, v) => skin(u, v, 0.72), s < 0)
  for (const edge of [0, 1]) {
    patch(parent, 'Card end', vinyl, 38, 1, (u, v) => skin(edge, u, 0.693 + 0.027 * v))
    patch(parent, 'Card lip', vinyl, 20, 1, (u, v) => skin(u, edge, 0.693 + 0.027 * v))
  }
  block(leather, [0.331, 0.77, z(0.699)], [0.901, 0.118, 0.048], 0.023)
  block(seal, [0.331, 0.83, z(0.711)], [0.892, 0.016, 0.019], 0.006)
  block(vinyl, [0.301, 0.714, z(0.68)], [0.938, 0.009, 0.023], 0.003)
  block(red, [0.377, 0.605, z(0.68)], [0.617, 0.194, 0.049], 0.022)
  for (let i = 0; i < 5; i++) {
    const x = 0.248 + i * 0.086
    line(f.seal, 0.001, [
      [x, 0.7, z(0.656)],
      [x + 0.123, 0.535, z(0.655)],
    ])
  }
  block(leather, [0.37, 0.487, z(0.645)], [0.649, 0.075, 0.089], 0.021)
  block(vinyl, [0.336, 0.452, z(0.638)], [0.583, 0.043, 0.079], 0.018)
  block(seal, [0.189, 0.522, z(0.628)], [0.192, 0.009, 0.048], 0.003)
  for (let i = 0; i < 2; i++)
    block(velour, [0.144 + 0.043 * i, 0.53, z(0.626)], [0.037, 0.018, 0.033], 0.004)
  block(dark, [0.118, 0.642, z(0.657)], [0.186, 0.08, 0.042], 0.019)
  block(seal, [0.119, 0.642, z(0.638)], [0.172, 0.064, 0.032], 0.015)
  block(steel, [0.106, 0.647, z(0.618)], [0.096, 0.023, 0.018], 0.008)
  block(vinyl, [0.18, 0.643, z(0.62)], [0.034, 0.029, 0.021], 0.007)
  block(getTrim(f).switches, [0.195, 0.647, z(0.615)], [0.008, 0.02, 0.006], 0.003)
  const x = -0.059,
    y = 0.435
  disk(dark, [x, y, z(0.685)], 0.112, 0.028, 46)
  ring(leather, [x, y, z(0.666)], 0.106, 0.008, 48)
  disk(seal, [x, y, z(0.672)], 0.095, 0.022, 40)
  ring(vinyl, [x, y, z(0.659)], 0.093, 0.004, 38)
  for (let i = -11; i <= 11; i++) {
    const dy = 0.0076 * i
    block(velour, [x, y + dy, z(0.661)], [2 * Math.sqrt(0.087 ** 2 - dy ** 2), 0.003, 0.005])
  }
  block(vinyl, [0.341, 0.359, z(0.679)], [0.486, 0.108, 0.046], 0.014)
  block(seal, [0.341, 0.413, z(0.678)], [0.479, 0.011, 0.047], 0.004)
  block(leather, [0.341, 0.409, z(0.654)], [0.486, 0.021, 0.017], 0.007)
}
