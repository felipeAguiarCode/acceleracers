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

function legend(
  g: T.Group,
  name: string,
  p: XYZ,
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const m = new T.MeshBasicMaterial({ toneMapped: false, alphaTest: 0.36, side: T.DoubleSide })
  m.name = name
  m.map = tex(512, 128, draw)
  return add(g, name, new T.PlaneGeometry(w, h), m, ...p)
}

function drawHorse(c: CanvasRenderingContext2D, ink = '#17140d', light = '#ffdb36') {
  const silhouette = new Path2D(`
    M36 19 L33 7 43 14 47 5 49 15 Q64 17 71 13
    L64 20 80 22 70 25 Q72 30 82 34 L75 35 85 46 78 44
    Q79 58 88 69 Q95 79 100 97 Q116 104 120 122
    C137 115 111 84 125 60 Q124 75 130 79 Q133 68 138 61
    Q133 75 141 92 L144 85 Q152 113 122 130
    C130 148 108 151 112 160 L124 167 Q132 170 127 178
    L121 184 117 194 108 192 111 185 117 182 120 174
    L99 166 Q98 161 101 156 L91 149 82 155 89 169 78 172
    Q64 169 54 174 L48 183 38 182 43 173 49 173 59 165
    L78 163 66 151 76 138 Q74 127 79 118
    Q71 106 60 100 L51 94 39 114 Q36 117 31 113 L19 94
    L12 99 5 96 11 85 24 86 36 102 43 86 Q40 82 41 78
    L26 81 15 66 8 70 2 67 6 58 18 57 31 70
    L47 64 Q53 52 49 42 L36 47 29 46 19 54 11 53 7 45
    L16 39 22 30 31 24 27 24 31 20 25 19 Z`)
  c.fillStyle = ink
  c.fill(silhouette)
  c.fillStyle = light
  c.fill(
    new Path2D(`
    M26 32 L37 27 34 31Z M10 47 L16 45 13 49Z
    M41 39 Q61 24 61 57 Q57 34 41 39Z
    M54 74 Q74 57 65 90 Q68 65 54 74Z
    M76 105 Q89 113 87 124 L81 115 Z M87 125 Q101 107 113 130 Q103 116 87 125 Z
    M105 141 L98 157 101 143 Z`),
  )
}

function groupAt(g: T.Group, p: XYZ, tilt: number, name: string) {
  const local = new T.Group()
  local.name = name
  local.position.set(...p)
  local.rotation.set(0, PI / 2, tilt, 'ZXY')
  g.add(local)
  return local
}

function finish(name: string, color: number, metal = 0.045, rough = 0.59) {
  const m = mat(color, metal, rough)
  m.name = name
  return m
}
function getTrim(f: Finish) {
  const hide = finish('Nero leather', 0x18171b, 0.025, 0.54)
  const suede = finish('Anthracite Alcantara', 0x28282c, 0.019, 0.9)
  const seam = finish('Leather seam', 0x454044, 0.08, 0.62)
  const red = finish('Rosso seat insert', 0xc21a19, 0.04, 0.72)

  red.map = tex(180, 450, (c) => {
    c.fillStyle = '#f7efed'
    c.fillRect(0, 0, 180, 450)
    for (let row = 0; row <= 75; row++)
      for (let col = 0; col <= 30; col++) {
        c.fillStyle = '#a58a8a'
        c.beginPath()
        c.arc(6 * col + 3 * (row % 2), 6 * row, 1.1, 0, 2 * PI)
        c.fill()
      }
    c.fillStyle = '#ffedba'
    for (let j = 0; j < 75; j++) for (const x of [4, 175]) c.fillRect(x, 6 * j, 1, 4)
  })
  const steel = finish('Gunmetal trim', 0x414047, 0.41, 0.38)
  const metal = finish('Brushed alloy', 0x939496, 0.69, 0.27)
  const carbon = finish('Twill carbon', 0xffffff, 0.23, 0.39)
  carbon.map = tex(128, 128, (c) => {
    const d = c.createImageData(128, 128)
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const u = x + 0.5,
          v = y + 0.5
        const horizontal = (Math.floor(u / 8) + Math.floor(v / 8)) % 4 < 2
        const width = (horizontal ? v : u) % 8,
          length = (horizontal ? u : v) % 16
        const value =
          (horizontal ? 22 : 33) +
          10 * Math.sin((width * PI) / 8) +
          2.5 * Math.sin((length * PI) / 8) +
          1.6 * Math.cos(width * PI)
        d.data.set([value, value + 1, value + 4, 255], 4 * (y * 128 + x))
      }
    c.putImageData(d, 0, 0)
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
  carbon.map.repeat.set(6.4, 6.4)
  return { ...f, hide, suede, seam, red, steel, metal, carbon }
}
type Trim = ReturnType<typeof getTrim>
function weave(o: T.Mesh, a: number, b: number) {
  const uv = o.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, a * uv.getX(i), b * uv.getY(i))
}
const SEAT = [
  [0, -0.158, 0.195, 0.204, 0.006],
  [0.04, -0.174, 0.239, 0.215, 0.011],
  [0.081, -0.135, 0.278, 0.231, 0.034],
  [0.166, -0.045, 0.292, 0.233, 0.091],
  [0.24, 0.018, 0.268, 0.211, 0.105],
  [0.313, 0.092, 0.239, 0.202, 0.117],
  [0.406, 0.163, 0.223, 0.199, 0.118],
  [0.46, 0.202, 0.24, 0.197, 0.112],
  [0.544, 0.213, 0.315, 0.2, 0.091],
  [0.645, 0.23, 0.419, 0.208, 0.113],
  [0.742, 0.255, 0.512, 0.216, 0.14],
  [0.854, 0.28, 0.614, 0.224, 0.107],
  [0.932, 0.301, 0.695, 0.25, 0.066],
  [0.996, 0.315, 0.763, 0.241, 0.039],
  [1.047, 0.326, 0.799, 0.203, 0.03],
  [1.09, 0.337, 0.828, 0.141, 0.019],
  [1.18, 0.355, 0.893, 0.121, 0.019],
  [1.25, 0.369, 0.959, 0.117, 0.014],
  [1.28, 0.379, 0.99, 0.108, 0.009],
  [1.301, 0.395, 1.005, 0.089, 0.003],
  [1.309, 0.402, 1.008, 0.071, 0],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { hide, seam, carbon, dark, red, metal, seal } = f
  const { block } = tools(g),
    end = 1.309
  // A continuous spine sweeps through the thigh support, lumbar pad, shoulders and integrated head restraint.
  const surface = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      h = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3),
      a = Math.abs(k)
    const angle = Math.min(
      PI / 2,
      Math.max(
        0,
        Math.atan2(
          spline(SEAT, t + 0.002, 2) - spline(SEAT, t - 0.002, 2),
          spline(SEAT, t + 0.002) - spline(SEAT, t - 0.002),
        ),
      ),
    )
    const pad = 1 - smooth(0.536, 0.62, a)
    const pleat =
      0.014 -
      0.0012 *
        Math.cos(((t - 0.055) * PI) / 0.097) ** 12 *
        smooth(0.037, 0.13, t) *
        (1 - smooth(0.804, 0.862, t))
    const height = spline(SEAT, t, 4) * (smooth(0.515, 0.88, a) - 0.105 * smooth(0.89, 1, a))
    const trim = height + 0.012 * (1 - a * a) + pad * pleat * (1 - smooth(0.9, 0.982, t))
    const depth = back ? -0.031 + 0.004 * a : trim
    const angleMix = smooth(0.016, 0.061, t) * (1 - smooth(1.251, end, t))
    return V(
      x - depth * mix(1, Math.sin(angle), angleMix),
      h + depth * Math.cos(angle) * angleMix,
      z + k * w,
    )
  }
  const band = (t: number) => 0.54 - 0.04 * smooth(0.832, 1, t)
  for (const [lo, hi, m] of [
    [0, 0.05, hide],
    [0.05, 0.936, red],
    [0.936, end, hide],
  ] as const) {
    patch(g, 'Seat centre', m, 18, Math.ceil(100 * (hi - lo)), (u, v) => {
      const t = mix(lo, hi, v)
      return surface(t, (2 * u - 1) * band(t))
    })
  }
  const back = patch(
    g,
    'Composite seat shell',
    carbon,
    18,
    106,
    (u, v) => surface(end * v, 2 * u - 1, true),
    true,
  )
  weave(back, 0.47, 1.35)
  for (let i = 0; i < 9; i++) {
    const t = 0.055 + 0.097 * i
    sweep(g, 'Stitched rib', red, 0.00055, (u) => surface(t, (u * 2 - 1) * band(t)), 13)
  }
  for (const s of [1, -1]) {
    patch(
      g,
      'Racing bolster',
      hide,
      15,
      146,
      (u, v) => {
        const t = v * end
        return surface(t, s * mix(band(t), 1, u))
      },
      s < 0,
    )
    const shell = patch(g, 'Seat shell edge', carbon, 8, 146, (u, v) =>
      surface(v * end, s)
        .lerp(surface(v * end, s, true), u)
        .add(V(0, 0, s * 0.009 * Math.sin(u * PI))),
    )
    weave(shell, 0.103, 1.298)
    sweep(g, 'Inset piping', dark, 0.0027, (t) => surface(0.936 * t, s * band(0.936 * t)), 92)
    sweep(g, 'Seat welt', seam, 0.00134, (t) => surface(end * t, s * 0.978), 100)
    sweep(g, 'Seat outer seam', seam, 0.00103, (t) => surface(end * t, s * 0.941), 100)
    const t = s < 0 ? 0 : end
    patch(g, 'Seat edging', hide, 26, 7, (u, v) =>
      surface(t, u * 2 - 1).lerp(surface(t, u * 2 - 1, true), v),
    )
    block(dark, [0.042, 0.177, z + s * 0.152], [0.414, 0.023, 0.033], 0.006)
    block(seal, [0.09, 0.204, z + s * 0.205], [0.339, 0.043, 0.019], 0.006)
    for (const x of [-0.025, 0.218])
      oval(g, 'Mount bolt', metal, V(x, 0.208, z + s * 0.216), 0.006, 0.006, 0.002, 10)
    // The webbing slots are moulded recesses, with raised soft edging.
    const guide = (u: number, v: number) =>
      surface(1.013 + 0.022 * v, s * (0.423 + u * 0.223)).add(V(-0.004, 0, 0))
    patch(g, 'Harness slot', seal, 18, 4, (u, v) =>
      guide((u * 2 - 1) * Math.sqrt(1 - (2 * v - 1) ** 8), 2 * v - 1),
    )
    sweep(
      g,
      'Harness trim',
      seam,
      0.0038,
      (u) => {
        const t = PI * 2 * u
        const power = (n: number) => Math.sign(n) * Math.abs(n) ** 0.483
        return guide(power(Math.sin(t)), power(Math.cos(t)))
      },
      38,
    )
  }
  const stitch = new T.MeshBasicMaterial({ alphaTest: 0.38, side: T.DoubleSide, toneMapped: false })
  stitch.name = 'Cavallino headrest'
  stitch.map = tex(192, 256, (c) => {
    c.translate(3, 3)
    c.scale(1.235, 1.25)
    drawHorse(c, '#d92a1c', '#881613')
  })
  patch(g, 'Embroidered crest', stitch, 24, 16, (u, v) =>
    surface(1.132 + 0.083 * v, (2 * u - 1) * 0.204).add(V(-0.0014, 0, 0)),
  )
  const s = Math.sign(z)
  block(dark, [0.086, 0.275, z - s * 0.242], [0.061, 0.105, 0.03], 0.007, 0.219)
  block(red, [0.074, 0.328, z - s * 0.242], [0.043, 0.012, 0.022], 0.004, 0.219)
  block(seal, [0.358, 0.482, z + s * 0.265], [0.015, 0.543, 0.043], 0.004, -0.238)
  block(f.steel, [0.411, 0.749, z + s * 0.264], [0.033, 0.039, 0.054], 0.008)
  block(f.seal, [0.402, 0.753, z + s * 0.264], [0.033, 0.017, 0.041], 0.006)
  block(seal, [0.466, 0.723, z + s * 0.264], [0.119, 0.076, 0.056], 0.011)
  block(seal, [0.299, 0.189, z + s * 0.267], [0.072, 0.058, 0.039], 0.009)
  block(f.steel, [0.303, 0.207, z + s * 0.267], [0.044, 0.043, 0.037], 0.005)
}

function steering(f: Trim) {
  const { hide: vinyl, dark, seal } = f
  const column = new T.Group()
  const wheel = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { disk, block, line } = tools(column)
  disk(seal, [0, 0, -0.125], 0.048, 0.22, 44)
  block(vinyl, [0, -0.022, -0.142], [0.129, 0.117, 0.144], 0.037)
  for (let i = 0; i < 8; i++) disk(vinyl, [0, 0, -0.09 + i * 0.007], 0.047, 0.004)
  for (const s of [-1, 1]) {
    line(
      dark,
      0.008,
      [
        [s * 0.047, 0.016, -0.105],
        [s * 0.164, 0.052, -0.064],
      ],
      1,
    )
    for (let j = 0; j < 3; j++) {
      const stalk = disk(
        j % 2 ? dark : vinyl,
        [(0.112 + j * 0.02) * s, 0.037 + 0.006 * j, -0.081 + j * 0.007],
        0.0148,
        0.021,
        28,
      )
      stalk.rotation.set(0, s * 1.235, s * 0.28, 'ZXY')
    }
    const legendLabel = legend(
      column,
      s < 0 ? 'Wiper lever' : 'Headlamp lever',
      [s * 0.134, 0.044, -0.0525],
      0.048,
      0.013,
      (c) => {
        c.fillStyle = '#e4e6de'
        c.font = 'bold 64px Arial'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(s < 0 ? 'INT    I    II' : 'OFF   •   ◐', 256, 64)
      },
    )
    legendLabel.rotation.set(0, -s * 0.33, s * 0.3, 'ZXY')
  }
  const { ring } = tools(wheel)
  const leather = mat(0x16161a, 0.032, 0.47)
  leather.name = 'Steering wheel leather'
  const grip = mat(0xffffff, 0.041, 0.48)
  grip.name = 'Perforated leather'
  grip.map = tex(256, 96, (c) => {
    c.fillStyle = '#20222a'
    c.fillRect(0, 0, 256, 96)
    for (let i = 0; i <= 16; i++)
      for (let j = 0; j <= 6; j++) {
        c.fillStyle = '#34363a'
        c.beginPath()
        c.arc(16 * i + 8 * (j % 2), 16 * j + 1, 3, 0, 2 * PI)
        c.fill()
        c.fillStyle = '#09090d'
        c.beginPath()
        c.arc(16 * i + 8 * (j % 2), 16 * j - 1, 3, 0, 2 * PI)
        c.fill()
      }
  })
  grip.map.wrapS = grip.map.wrapT = T.RepeatWrapping
  grip.map.repeat.set(5, 4)
  const rim = (u: number, v: number) => {
    const a = PI * 2 * u,
      b = PI * 2 * v
    const thumb = Math.exp(-(((Math.sin(a) - 0.253) / 0.083) ** 2))
    const r = 0.169 + (0.017 + 0.0025 * thumb) * Math.cos(b) - 0.0036 * thumb
    return V(Math.cos(a) * r, Math.sin(a) * r, 0.021 + (0.018 + 0.003 * thumb) * Math.sin(b))
  }
  for (let j = 0; j < 4; j++) {
    const start = j * 0.25 - 0.102
    patch(wheel, 'Steering grip', j === 1 ? f.carbon : j === 3 ? leather : grip, 39, 16, (u, v) =>
      rim(start + u * 0.25, v),
    )
    sweep(wheel, 'Leather seam', seal, 0.00098, (t) => rim(start, t), 25)
  }
  ring(dark, [0, 0, 0.025], 0.1535, 0.0012, 104)
  for (let i = 0; i < 107; i++) {
    const a = (2 * PI * i) / 107
    const p = (t: number, r: number) => V(r * Math.cos(a + t), r * Math.sin(a + t), 0.024)
    trace(wheel, 'Rim seam', f.steel, 0.00063, [p(-0.018, 0.1517), p(0.018, 0.155)], 5, false, 2)
  }

  const thread = finish('Rosso steering stitch', 0xa9181c, 0.021, 0.71)
  for (let i = 0; i < 80; i++) {
    const a = PI * (1.194 + (0.612 * i) / 80)
    const stitch = (offset: number, rad: number) =>
      V(rad * Math.cos(a + offset), rad * Math.sin(a + offset), 0.033)
    trace(
      wheel,
      'Cross stitch',
      thread,
      0.00055,
      [stitch(-0.007, 0.157), stitch(0.007, 0.16)],
      5,
      false,
      2,
    )
  }
  const { disk: core, block: pad, line: detail } = tools(wheel)
  const { metal, steel, carbon } = f
  core(seal, [0, 0, -0.028], 0.051, 0.066, 48)
  core(carbon, [0, 0, -0.022], 0.071, 0.04, 64)
  pad(carbon, [0, 0.003, 0.01], [0.304, 0.055, 0.036], 0.018)
  pad(leather, [0, -0.112, 0.018], [0.049, 0.13, 0.035], 0.013)
  pad(leather, [0, -0.111, 0.02], [0.051, 0.005, 0.034], 0.002)

  // A rounded inverted shield over the air bag and its carbon backplate.
  function shroud(scale: number, z: number, m: T.Material) {
    const shape = new T.Shape()
    shape.moveTo(0, 0.069)
    shape.bezierCurveTo(0.041, 0.069, 0.082, 0.057, 0.083, 0.043)
    shape.lineTo(0.084, 0.002)
    shape.bezierCurveTo(0.081, -0.015, 0.063, -0.015, 0.039, -0.061)
    shape.quadraticCurveTo(0.03, -0.076, 0.016, -0.077)
    shape.lineTo(-0.016, -0.077)
    shape.quadraticCurveTo(-0.03, -0.076, -0.039, -0.061)
    shape.bezierCurveTo(-0.063, -0.015, -0.081, -0.015, -0.084, 0.002)
    shape.lineTo(-0.083, 0.043)
    shape.bezierCurveTo(-0.082, 0.057, -0.041, 0.069, 0, 0.069)
    const shell = new T.ExtrudeGeometry(shape, {
      depth: 0.018,
      curveSegments: 8,
      bevelEnabled: true,
      bevelSize: 0.0068,
      bevelThickness: 0.0072,
      bevelSegments: 4,
    })
    shell.scale(scale, scale * 0.749, 1)
    add(wheel, 'Airbag cover', shell, m, 0, -0.004, z)
  }
  shroud(1.127, -0.005, carbon)
  shroud(0.961, 0.023, vinyl)
  ring(steel, [0, 0.003, 0.048], 0.0235, 0.0024, 64)
  ring(seal, [0, 0.003, 0.051], 0.0223, 0.002, 64)
  core(dark, [0, 0.003, 0.052], 0.0219, 0.006, 64)
  legend(wheel, 'SRS airbag', [0, -0.041, 0.0486], 0.052, 0.011, (c) => {
    c.fillStyle = '#413f42'
    c.font = 'italic 900 78px Arial'
    c.textAlign = 'center'
    c.fillText('SRS AIRBAG', 256, 91)
    c.fillStyle = '#0d0c0e'
    c.fillText('SRS AIRBAG', 256, 84)
  })
  for (const s of [-1, 1]) {
    const x = s * 0.121
    oval(wheel, 'Leather grip swell', grip, V(0.148 * s, 0.004, 0.016), 0.026, 0.032, 0.019, 20)
    oval(wheel, 'Thumb rest', grip, V(0.145 * s, 0.032, 0.017), 0.016, 0.034, 0.018, 20)
    const button = tools(wheel)
    core(seal, [x, 0.003, 0.028], 0.016, 0.009, 32)
    button.ring(steel, [x, 0.003, 0.033], 0.014, 0.0011, 32)
    core(vinyl, [x, 0.003, 0.034], 0.013, 0.004, 32)
    legend(wheel, 'Indicator switch', [x, 0.003, 0.0362], 0.019, 0.015, (c) => {
      c.translate(256, 64)
      c.scale(s, 1)
      c.lineWidth = 11
      c.strokeStyle = '#fff7e9'
      c.stroke(new Path2D('M-209 -21 H4 V-53 L211 0 4 53 V21 H-209Z'))
    })
    const labels = s < 0 ? ['MODE', 'RACE', 'LIFT'] : ['LCD', 'ASR', 'R']
    const colors = s < 0 ? [0x21204a, 0x204282, 0xffb81d] : [0x126052, 0x8e1720, 0xc7c1bb]
    const bank = new T.Group()
    wheel.add(bank)
    bank.position.set(0.068 * s, -0.045, 0.021)
    bank.rotation.z = -s * 0.576
    const kb = tools(bank)
    kb.block(carbon, [0, 0, 0], [0.033, 0.076, 0.018], 0.008)
    for (let i = 0; i < 3; i++) {
      const y = 0.027 - i * 0.023
      const button = finish('Handle switch ' + labels[i], colors[i], 0.26, 0.37)
      kb.disk(seal, [0, y, 0.0095], 0.00755, 0.004, 20)
      kb.ring(button, [0, y, 0.012], 0.00556, 0.0012, 22)
      kb.disk(i === 2 && s > 0 ? metal : dark, [0, y, 0.013], 0.00482, 0.0054, 22)
      legend(bank, 'Rim switch label', [0, y - 0.0107, 0.0093], 0.015, 0.0052, (c) => {
        c.strokeStyle = '#dddde1'
        c.lineWidth = 9
        c.beginPath()
        c.roundRect(25, 5, 462, 118, 59)
        c.stroke()
        c.fillStyle = '#e3decd'
        c.font = 'bold 96px Arial'
        c.textAlign = 'center'
        c.fillText(labels[i], 256, 98, 400)
      })
    }
    // The paddles remain on the fixed column as the steering wheel turns.
    const reach = s < 0 ? 0.078 : 0.095
    const padAt = (u: number, v: number) => {
      const length = mix(-0.01, reach, v)
      const width = 0.011 + 0.012 * Math.pow(Math.sin(PI * v), 0.375)
      const horizontal = 0.134 + 0.002 * v * v
      return V(s * (horizontal + (u - 0.5) * width), length, -0.052 + 0.011 * v + 0.004 * u)
    }
    weave(patch(column, s < 0 ? 'F1 downshift' : 'F1 upshift', carbon, 8, 20, padAt), 0.063, 0.179)
    for (const j of [0, 1]) sweep(column, 'Carbon paddle edge', steel, 0.0024, (t) => padAt(j, t), 24)
    line(seal, 0.007, [
      [0.043 * s, 0, -0.075],
      [0.116 * s, 0, -0.05],
      [0.135 * s, 0.007, -0.05],
    ])
    const print = legend(
      column,
      'Shift paddle lettering',
      padAt(0.5, 0.68)
        .add(V(0, 0, 0.0042))
        .toArray(),
      0.015,
      0.011,
      (c) => {
        c.fillStyle = '#e8e8e9'
        c.fillRect(60, 54, 392, 21)
        if (s > 0) c.fillRect(222, 14, 68, 102)
      },
    )
    print.rotation.z = 0.18 * s
  }

  // Five inlaid LEDs. Each material is unique so that a single light can be animated.
  const ledAt = (t: number) => V(0.081 * t, 0.169 * Math.sqrt(1 - ((0.081 * t) / 0.169) ** 2), 0.039)
  for (const [r, m] of [
    [0.0094, steel],
    [0.0084, seal],
  ] as const) {
    sweep(
      wheel,
      'Shift light visor',
      m,
      r,
      (t) => ledAt(t * 2 - 1).add(V(0, 0, m === seal ? 0.0017 : 0)),
      48,
    )
  }
  const lights: T.MeshBasicMaterial[] = []
  for (let i = 0; i < 5; i++) {
    const loc = ledAt((i - 2) * 0.378)
    const lamp = new T.MeshBasicMaterial({ color: 0x471015, toneMapped: false })
    lamp.name = 'Shift LED ' + (i + 1)
    core(steel, [loc.x, loc.y, 0.048], 0.0059, 0.0016, 28)
    const bulb = core(lamp, [loc.x, loc.y, 0.049], 0.00495, 0.0016, 28)
    bulb.name = lamp.name
    lights.push(lamp)
  }
  const setLights = (rpm: number) => {
    lights.forEach((lamp, i) => lamp.color.setHex(rpm >= 6000 + 500 * i ? 0xff2610 : 0x430d10))
  }
  for (const s of [-1, 1]) {
    detail(leather, 0.002, [
      [s * 0.128, 0.019, 0.025],
      [s * 0.13, 0.031, 0.023],
      [s * 0.137, 0.046, 0.022],
    ])
  }
  const emblem = new T.MeshBasicMaterial({ toneMapped: false })
  emblem.name = 'Cavallino horn'
  emblem.map = tex(384, 384, (c) => {
    const light = c.createRadialGradient(182, 70, 8, 192, 140, 201)
    light.addColorStop(0, '#ffe359')
    light.addColorStop(1, '#ffb407')
    c.fillStyle = light
    c.fillRect(0, 0, 384, 384)
    c.translate(91, 44)
    c.scale(1.46, 1.48)
    drawHorse(c)
  })
  add(wheel, 'Horn push', new T.CircleGeometry(0.0205, 64), emblem, 0, 0.003, 0.056)

  return { column, wheel, setLights }
}
const dialAngle = (value: number, limit: number) =>
  PI * (1 - 1.413 * Math.min(1, Math.max(0, value / limit)))
function getDial(isTach: boolean) {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = isTach ? 'Giallo tachometer' : 'Speedometer'
  m.map = tex(768, 768, (c) => {
    c.translate(384, 384)
    const face = c.createRadialGradient(-40, 90, 15, 0, 0, 396)
    face.addColorStop(0, '#ffda54')
    face.addColorStop(0.78, '#ffbd12')
    face.addColorStop(1, '#b07709')
    c.fillStyle = face
    c.fillRect(-384, -384, 768, 768)
    const ink = '#18120c',
      lim = isTach ? 10 : 8
    c.lineCap = 'butt'
    c.strokeStyle = ink
    c.lineWidth = 4
    c.beginPath()
    c.arc(0, 0, 317, PI / 2, PI * 1.92)
    c.stroke()
    if (isTach) {
      c.strokeStyle = '#ca150d'
      c.lineWidth = 49
      c.beginPath()
      c.arc(0, 0, 342, PI * (0.5 + 0.82 * 1.413), PI * (0.5 + 1.413))
      c.stroke()
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i <= lim * 5; i++) {
      const a = dialAngle(i, lim * 5),
        big = i % 5 === 0
      c.save()
      c.rotate(-a)
      c.strokeStyle = isTach && i >= 41 ? '#ffe9af' : ink
      c.lineWidth = big ? 11 : 4
      c.beginPath()
      c.moveTo(0, -365)
      c.lineTo(0, big ? -296 : -329)
      c.stroke()
      c.restore()
      if (big) {
        c.fillStyle = ink
        c.font = isTach ? 'bold 83px Arial' : 'bold 67px Arial'
        c.fillText(String(isTach ? i / 5 : i * 10), -241 * Math.sin(a), -241 * Math.cos(a))
      }
    }
    c.fillStyle = ink
    c.font = 'bold 32px Arial'
    c.fillText(isTach ? '×1000' : 'km/h', -121, 27)
    if (isTach) {
      c.save()
      c.translate(-31, -184)
      c.scale(0.424, 0.43)
      drawHorse(c)
      c.restore()
      c.beginPath()
      c.roundRect(126, 82, 118, 153, 10)
      c.fill()
      c.fillStyle = '#332a1d'
      c.fillRect(133, 89, 103, 139)
      c.fillStyle = '#ffd46f'
      c.font = 'bold 112px monospace'
      c.fillText('N', 185, 167)
    }
  })
  return m
}

function instruments(g: T.Group, f: Trim) {
  const { dark, carbon, steel, metal, seal } = f
  const p = groupAt(g, [-0.463, 0.636, 0.369], 0.208, 'Enzo instruments')
  const { block, disk } = tools(p)
  block(seal, [0, -0.042, -0.064], [0.408, 0.202, 0.169], 0.04)
  const cover = (u: number, v: number) => {
    const a = PI * (1.278 * u - 0.639),
      z = 0.099 - 0.212 * v
    return V(
      0.206 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.78 * (1 - 0.077 * v),
      0.104 * Math.cos(a) - 0.009 - 0.027 * v,
      z - 0.072 * Math.sin(a) ** 2,
    )
  }
  weave(patch(p, 'Instrument shroud', carbon, 64, 10, cover), 0.6, 0.19)
  sweep(p, 'Cluster padding', f.hide, 0.008, (t) => cover(t, 0), 72)
  sweep(p, 'Cluster stitching', steel, 0.00092, (t) => cover(t, 0.033).add(V(0, 0.006, 0.001)), 72)
  block(dark, [0, -0.021, 0.015], [0.391, 0.122, 0.035], 0.021)
  for (const side of [-1, 1]) disk(seal, [0.122 * side, -0.008, 0.019], 0.067, 0.024, 48)
  disk(seal, [0, 0.001, -0.004], 0.076, 0.067, 48)
  block(seal, [-0.108, -0.014, 0.035], [0.092, 0.068, 0.009], 0.01)

  // The multifunction display keeps its live readout on the same canvas.
  const tft = new T.MeshBasicMaterial({ toneMapped: false })
  tft.name = 'On-board computer'
  const screen = tex(480, 404, () => {})
  tft.map = screen
  const c = (screen.image as HTMLCanvasElement).getContext('2d')!
  const updateTft = (rpm: number) => {
    c.fillStyle = '#12171d'
    c.fillRect(0, 0, 480, 404)
    c.fillStyle = '#ffd456'
    c.font = 'bold 41px Arial'
    c.fillText('F1    V12', 123, 54)
    c.fillStyle = '#edefeb'
    c.font = 'bold 38px Arial'
    c.fillText('22 °C', 336, 54)
    c.fillStyle = '#616871'
    c.fillRect(22, 76, 435, 3)
    c.fillRect(22, 319, 435, 3)
    c.fillStyle = '#f8f5ed'
    c.font = 'bold 104px monospace'
    c.fillText(String(rpm).padStart(4, ' '), 76, 189)
    c.font = 'bold 48px Arial'
    c.fillText('rpm', 339, 188)
    for (let i = 0; i < 22; i++) {
      c.fillStyle = rpm > (8200 * i) / 22 ? (i >= 20 ? '#ed301e' : '#ffcb3a') : '#36404b'
      c.fillRect(25 + 19.5 * i, 220, 14, 37)
    }
    c.fillStyle = '#c5cbcc'
    c.font = 'bold 33px Arial'
    c.fillText('0', 23, 295)
    c.fillText('4', 225, 295)
    c.fillText('8', 422, 295)
    c.fillStyle = '#eeeee5'
    c.font = 'bold 39px Arial'
    c.fillText('660 km', 112, 373)
    c.fillText('12:00', 331, 373)
    screen.needsUpdate = true
  }
  add(p, tft.name, new T.PlaneGeometry(0.086, 0.066), tft, -0.108, -0.014, 0.0403)
  function gauge(x: number, y: number, r: number, z: number, tach: boolean) {
    const h = new T.Group()
    p.add(h)
    h.position.set(x, y, z)
    const { disk, ring } = tools(h)
    disk(seal, [0, 0, -0.014], r + 0.006, 0.023, 58)
    ring(steel, [0, 0, -0.001], r + 0.002, 0.004, 72)
    ring(metal, [0, 0, 0.001], r + 0.0027, 0.00079, 72)
    ring(seal, [0, 0, 0.002], r, 0.0014, 72)
    add(h, 'Yellow dial', new T.CircleGeometry(r, 84), getDial(tach))
    const inset = (u: number, v: number) => {
      const a = 2 * PI * u
      return V(
        (r + 0.003 + 0.004 * v) * Math.cos(a),
        (r + 0.003 + 0.004 * v) * Math.sin(a),
        v * (0.017 + 0.016 * Math.sin(a)),
      )
    }
    patch(h, 'Gauge hood', dark, 72, 5, inset)
    sweep(h, 'Turned rim', steel, 0.00165, (u) => inset(u, 1), 72)
    const hand = new T.Shape()
    hand.moveTo(-0.002, -0.01)
    hand.lineTo(0.002, -0.01)
    hand.lineTo(0.00072, r * 0.92)
    hand.lineTo(-0.00072, r * 0.92)
    hand.closePath()
    const pen = new T.MeshBasicMaterial({ color: 0xfffcf7, toneMapped: false, side: T.DoubleSide })
    pen.name = tach ? 'Tachometer needle' : 'Speedometer needle'
    const needle = add(h, pen.name, new T.ShapeGeometry(hand), pen, 0, 0, 0.004)
    const shadow = add(
      needle,
      'Hand shadow',
      new T.ShapeGeometry(hand),
      finish('Needle shadow', 0x0b0c0e),
      0.00053,
      -0.00068,
      -0.001,
    )
    shadow.scale.x = 1.54
    disk(steel, [0, 0, 0.006], 0.009, 0.004, 36)
    disk(dark, [0, 0, 0.009], 0.0075, 0.004, 36)
    needle.rotation.z = dialAngle(0, 1)
    return needle
  }
  gauge(0.109, -0.016, 0.0445, 0.036, false)
  const hand = gauge(0, 0.004, 0.0531, 0.052, true)
  let last = -1
  return (rpm: number) => {
    hand.rotation.z = dialAngle(rpm, 10000)
    const value = Math.round(rpm)
    if (last === value) return
    last = value
    updateTft(value)
  }
}

function vent(g: T.Group, f: Trim, r: number) {
  const { seal, steel, carbon, hide } = f
  const { ring, disk, block } = tools(g)
  disk(carbon, [0, 0, -0.009], r + 0.011, 0.041, 48)
  disk(seal, [0, 0, 0.013], r, 0.013, 48)
  ring(hide, [0, 0, 0.023], r - 0.002, 0.0061, 52)
  ring(steel, [0, 0, 0.025], r - 0.008, 0.00148, 52)
  for (let i = 0; i < 7; i++) {
    const a = (i * PI * 2) / 7,
      k = r * 0.428
    const blade = block(
      steel,
      [Math.cos(a) * k, Math.sin(a) * k, 0.024],
      [r * 0.78, 0.0027, 0.009],
      0.0005,
    )
    blade.rotation.set(0.33, 0, a, 'ZXY')
  }
  disk(steel, [0, 0, 0.028], 0.011, 0.017, 32)
  disk(hide, [0, 0, 0.037], 0.009, 0.005, 32)
  ring(steel, [0, 0, 0.04], 0.009, 0.0009, 32)
}
function dashboard(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const { suede, seal, steel, carbon, metal, red, hide } = f
  block(suede, [-0.71, 0.625, 0], [0.413, 0.115, 1.39], 0.046)
  block(hide, [-0.665, 0.566, 0], [0.248, 0.135, 1.345], 0.043)
  block(seal, [-0.693, 0.482, 0], [0.157, 0.125, 1.362], 0.028)
  const top = (u: number, v: number) => {
    const t = 2 * u - 1,
      b = 1 - t * t
    return V(
      mix(-0.959 + 0.101 * t * t, -0.478 - 0.081 * t * t, v),
      0.662 + b * 0.022 + 0.012 * Math.sin(PI * v) - 0.017 * (1 - smooth(0, 0.29, v)),
      t * (0.664 + 0.043 * v),
    )
  }
  patch(g, 'Upper dashboard', suede, 60, 13, top)
  const over = (u: number, v: number) => {
    const t = top(u, 1)
    const a = (v * PI) / 2
    return t.add(V(0.029 * Math.sin(a), 0.034 * (Math.cos(a) - 1), 0))
  }
  patch(g, 'Crash pad', suede, 60, 10, over)
  sweep(g, 'Dashboard seam', f.seam, 0.0013, (u) => over(u, 0.414), 72)
  const fascia = (u: number, v: number) => {
    const t = over(u, 1)
    return t.add(V(-v * 0.026, -v * 0.116, 0))
  }
  weave(patch(g, 'Carbon dash', carbon, 72, 12, fascia), 1.414, 0.114)
  sweep(g, 'Dashboard bead', seal, 0.006, (t) => fascia(t, 0), 70)
  sweep(g, 'Fascia moulding', hide, 0.008, (t) => fascia(t, 1), 70)
  patch(g, 'Dashboard return', hide, 50, 8, (u, v) =>
    fascia(u, 1).add(V(-0.058 * v, -0.063 * Math.sin(0.5 * PI * v), 0)),
  )
  for (const s of [-1, 1]) {
    const bed = (u: number, v: number) =>
      top(0.5 + s * (0.084 + 0.298 * u), 0.236 + 0.053 * v).add(V(0, 0.001, 0))
    patch(g, 'Defrost outlet', seal, 33, 3, bed)
    for (const k of [0.21, 0.51, 0.81])
      sweep(g, 'Grille rib', steel, 0.00093, (t) => bed(t, k).add(V(0, 0.001, 0)), 22)
  }
  for (const x of [-0.632, 0.632]) {
    const t = fascia(0.5 - (0.5 * x) / 0.707, 0.434)
    const ventRoot = groupAt(g, t.toArray(), -0.147, 'Side air outlet')
    ventRoot.rotateY(-x * 0.29)
    vent(ventRoot, f, 0.045)
  }
  const badge = groupAt(g, fascia(0.241, 0.421).toArray(), -0.201, 'Passenger emblem')
  badge.rotateY(0.116)
  legend(badge, 'Enzo script', [0, 0, 0.004], 0.125, 0.031, (c) => {
    c.save()
    c.fillStyle = '#e1e1df'
    c.font = 'italic 900 98px Arial'
    c.fillText('ENZO', 19, 103, 252)
    c.fillStyle = '#e63a24'
    c.fillRect(297, 40, 206, 4)
    c.font = 'bold 62px serif'
    c.fillText('Ferrari', 295, 94, 214)
    c.restore()
  })
  const glove = groupAt(g, [-0.483, 0.491, -0.358], 0.177, 'Passenger airbag')
  const gp = tools(glove)
  gp.block(hide, [0, -0.005, -0.023], [0.409, 0.121, 0.061], 0.021)
  gp.block(seal, [0, 0.031, 0.009], [0.365, 0.004, 0.002])
  gp.block(steel, [0, 0.021, 0.011], [0.07, 0.014, 0.007], 0.002)
  gp.block(hide, [0, 0.019, 0.014], [0.063, 0.01, 0.003], 0.001)
  const bank = groupAt(g, [-0.417, 0.591, 0], 0.137, 'Carbon console')
  const p = tools(bank)
  p.block(hide, [0, -0.026, -0.075], [0.259, 0.274, 0.157], 0.042)
  const plate = p.block(carbon, [0, -0.016, -0.013], [0.257, 0.239, 0.07], 0.032)
  weave(plate, 0.286, 0.218)
  p.block(seal, [0, -0.009, 0.026], [0.209, 0.013, 0.006], 0.003)
  for (const j of [-1, 1]) {
    const air = groupAt(bank, [j * 0.057, 0.05, 0.021], 0, 'Central air outlet')
    air.rotation.set(0, 0, 0)
    vent(air, f, 0.045)
    p.disk(metal, [j * 0.083, 0.093, 0.024], 0.0037, 0.0024, 8)
  }
  p.disk(steel, [0, 0.077, 0.023], 0.009, 0.005, 28)
  p.disk(seal, [0, 0.077, 0.028], 0.006, 0.008, 28)
  p.block(seal, [0, -0.078, 0.021], [0.221, 0.101, 0.007], 0.016)
  for (const j of [-1, 0, 1]) {
    const x = j * 0.075,
      y = -0.073 - (j === 0 ? 0.011 : 0)
    const radius = j === 0 ? 0.04 : 0.03
    p.disk(steel, [x, y, 0.025], radius, 0.009, 44)
    p.ring(hide, [x, y, 0.032], radius - 0.003, 0.003, 42)
    p.disk(seal, [x, y, 0.034], radius - 0.004, 0.008, 42)
    p.disk(hide, [x, y, 0.04], radius * 0.55, 0.016, 36)
    p.ring(steel, [x, y, 0.048], radius * 0.55, 0.0015, 36)
    p.block(metal, [x, y, 0.05], [0.003, radius * 0.932, 0.005], 0.0007).rotation.z = -0.38 + 0.61 * j
    for (let i = -6; i <= 6; i++) {
      const t = i * 0.408
      const distance = radius * 0.769
      p.block(
        j === 0 && i > 3 ? red : metal,
        [x + distance * Math.sin(t), y + distance * Math.cos(t), 0.038],
        [i % 3 ? 0.0012 : 0.002, 0.004, 0.0013],
      ).rotation.z = -t
    }
  }
  for (const s of [-1, 1]) {
    p.block(hide, [s * 0.036, -0.034, 0.028], [0.038, 0.018, 0.011], 0.005)
    legend(bank, 'Climate button', [s * 0.036, -0.034, 0.034], 0.028, 0.008, (c) => {
      c.fillStyle = '#efefe9'
      c.font = 'bold 98px Arial'
      c.textAlign = 'center'
      c.fillText(s < 0 ? 'A/C' : 'OFF', 256, 104, 430)
    })
  }
  const key = groupAt(g, [-0.397, 0.519, 0.17], 0.188, 'Ignition')
  const barrel = tools(key)
  barrel.block(hide, [0, 0.018, -0.046], [0.061, 0.085, 0.106], 0.018)
  barrel.disk(metal, [0, 0, 0.008], 0.019, 0.01, 28)
  barrel.disk(seal, [0, 0, 0.014], 0.014, 0.004, 28)
  barrel.block(steel, [0, 0, 0.017], [0.003, 0.018, 0.004]).rotation.z = -0.459
}

function tunnel(g: T.Group, f: Trim) {
  const { carbon, seal, metal, steel, hide, red } = f
  const { block } = tools(g)
  block(seal, [-0.003, 0.232, 0], [1.024, 0.152, 0.246], 0.023)
  block(hide, [0.237, 0.273, 0], [0.521, 0.106, 0.225], 0.018)
  const base = block(carbon, [-0.105, 0.286, 0], [0.632, 0.073, 0.238], 0.018)
  weave(base, 0.661, 0.281)
  block(seal, [0.09, 0.325, 0], [0.263, 0.005, 0.134], 0.003)
  for (const s of [-1, 1]) {
    block(hide, [0.096, 0.337, 0.085 * s], [0.314, 0.031, 0.036], 0.012)
    block(steel, [0.085, 0.34, 0.063 * s], [0.272, 0.005, 0.004], 0.001)
  }
  const strip = groupAt(g, [-0.264, 0.363, 0], 1.158, 'Switch rail')
  const keys = tools(strip)
  keys.block(hide, [0, -0.013, -0.063], [0.217, 0.399, 0.146], 0.026)
  const plate = keys.block(carbon, [0, 0, 0], [0.209, 0.369, 0.046], 0.017)
  weave(plate, 0.241, 0.375)
  keys.block(seal, [0, 0, 0.024], [0.091, 0.342, 0.007], 0.019)
  for (const s of [-1, 1]) {
    keys.block(steel, [s * 0.046, 0, 0.029], [0.004, 0.292, 0.004], 0.002)
    for (const t of [-1, 1]) keys.disk(metal, [s * 0.067, t * 0.151, 0.024], 0.004, 0.003, 8)
  }
  const labels = ['START', '▲', 'P', 'A', '◐', '▲']
  for (let i = 0; i < labels.length; i++) {
    const y = 0.122 - 0.05 * i
    const r = i === 0 ? 0.029 : 0.019
    keys.disk(steel, [0, y, 0.029], r, 0.011, 32)
    keys.disk(i === 0 ? red : hide, [0, y, 0.037], r * 0.793, 0.011, 32)
    keys.ring(i === 0 ? metal : steel, [0, y, 0.04], r * 0.801, 0.0013, 32)
    legend(
      strip,
      i === 0 ? 'Engine start' : 'System controls',
      [0, y, 0.043],
      i === 0 ? 0.036 : 0.023,
      i === 0 ? 0.011 : 0.014,
      (c) => {
        c.fillStyle = i === 1 ? '#fb3a24' : '#e7e8eb'
        c.font = 'bold 112px Arial'
        c.textAlign = 'center'
        c.scale(i === 0 ? 1 : 2.3, 1)
        c.fillText(labels[i], i === 0 ? 256 : 111, 106, 477)
      },
    )
  }
  const rest = groupAt(g, [-0.722, 0.242, -0.375], 0.56, 'Navigator footrest')
  const foot = tools(rest)
  foot.block(seal, [0, 0, -0.037], [0.419, 0.211, 0.09], 0.009)
  foot.block(
    finish('Satin passenger foot plate', 0x797b80, 0.71, 0.43),
    [0, 0, 0.01],
    [0.409, 0.118, 0.018],
    0.007,
  )
  for (let i = -10; i <= 10; i++)
    for (let j = -2; j <= 2; j++) foot.disk(seal, [i * 0.018, j * 0.018, 0.019], 0.0052, 0.001, 9)
}
function details(g: T.Group, f: Trim) {
  const { block, line } = tools(g)
  const { hide, seal, steel } = f
  const glass = finish('Rear view mirror', 0x96a6b1, 0.72, 0.18)
  block(seal, [-0.495, 1.075, 0], [0.088, 0.037, 0.051], 0.01, 0.29)
  line(seal, 0.012, [
    [-0.494, 1.075, 0],
    [-0.474, 1.036, 0],
    [-0.421, 1.009, 0.004],
  ])
  const mirror = groupAt(g, [-0.409, 1.007, 0], 0.086, 'Central mirror')
  mirror.rotateY(-0.175)
  const rm = tools(mirror)
  rm.block(hide, [0, 0, 0], [0.213, 0.065, 0.029], 0.014)
  rm.block(glass, [0, 0, 0.0125], [0.198, 0.053, 0.006], 0.003)
  rm.block(seal, [0, -0.035, 0], [0.042, 0.011, 0.021], 0.004)

  const matting = finish('Ribbed rubber footwells', 0xffffff, 0.05, 0.77)
  matting.map = tex(128, 128, (c) => {
    c.fillStyle = '#101013'
    c.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 16; i++) {
      c.fillStyle = '#1c1c1f'
      c.fillRect(8 * i, 0, 5, 128)
      c.fillStyle = '#232327'
      c.fillRect(8 * i, 0, 1, 128)
    }
  })
  matting.map.wrapS = matting.map.wrapT = T.RepeatWrapping
  matting.map.repeat.set(5, 1)
  for (const s of [-1, 1]) {
    const z = 0.37 * s
    block(matting, [-0.477, 0.187, z], [0.489, 0.011, 0.466], 0.004)
    block(seal, [-0.593, 0.19, z], [0.261, 0.01, 0.364], 0.004)
    const badge = groupAt(g, [-0.248, 0.193, z], PI / 2, 'Heel mat')
    legend(badge, 'Heel mat crest', [0, 0, 0.002], 0.107, 0.023, (c) => {
      c.font = 'bold 108px serif'
      c.fillStyle = '#d1cfbb'
      c.textAlign = 'center'
      c.fillText('Ferrari', 256, 103, 450)
      c.fillRect(92, 31, 325, 5)
    })
    block(seal, [-0.827, 0.413, 0.673 * s], [0.118, 0.482, 0.073], 0.012)
    block(hide, [-0.53, 0.503, 0.672 * s], [0.14, 0.224, 0.06], 0.022)
    block(steel, [-0.452, 0.229, 0.675 * s], [0.245, 0.018, 0.04], 0.003)
    block(hide, [-0.452, 0.24, 0.679 * s], [0.228, 0.012, 0.032], 0.004)
  }
}

export function createCabin(g: T.Group, finish: Finish) {
  const f = getTrim(finish)
  const { seal, metal, hide, carbon, steel } = f
  const { block, line } = tools(g)
  block(seal, [-0.18, 0.151, 0], [1.467, 0.027, 1.442], 0.009)
  block(seal, [-0.891, 0.361, 0], [0.024, 0.423, 1.409])
  block(seal, [0.535, 0.453, 0], [0.024, 0.576, 1.431])
  block(hide, [0.525, 0.725, 0], [0.041, 0.052, 1.371], 0.009)
  for (const s of [-1, 1]) {
    block(seal, [-0.683, 0.35, 0.679 * s], [0.161, 0.322, 0.085], 0.009)
    block(hide, [-0.392, 0.174, 0.393 * s], [0.59, 0.018, 0.492], 0.005)
    block(seal, [-0.154, 0.198, 0.682 * s], [1.188, 0.069, 0.106], 0.011)
    weave(
      patch(g, 'Carbon sill', carbon, 24, 3, (u, v) =>
        V(mix(-0.734, 0.426, u), 0.234, s * mix(0.629, 0.733, v)),
      ),
      1.15,
      0.11,
    )
    bucket(g, f, 0.372 * s)
  }
  block(steel, [0.17, 0.249, 0.66], [0.209, 0.035, 0.049], 0.007, -0.111)
  block(hide, [0.031, 0.268, 0.66], [0.136, 0.035, 0.036], 0.013, -0.17)
  block(metal, [-0.041, 0.28, 0.66], [0.021, 0.014, 0.013], 0.004, -0.17)
  // Drilled aluminium pedal set.
  for (let i = 0; i < 4; i++) {
    if (i === 2) continue
    const z = 0.271 + 0.097 * i,
      h = i === 0 ? 0.109 : i === 3 ? 0.13 : 0.078,
      y = i === 0 ? 0.252 : 0.269
    if (i === 3) block(hide, [-0.691, 0.241, z], [0.053, 0.166, 0.088], 0.004, 0.46)
    if (i < 3)
      line(
        steel,
        0.009,
        [
          [-0.681, 0.483, z],
          [-0.701, 0.349, z],
          [-0.673, y, z],
        ],
        9,
      )
    const pedal = groupAt(g, [-0.659, y, z], i === 3 ? 0.46 : 0.217, 'Pedal')
    const pad = tools(pedal)
    pad.block(metal, [0, 0, 0], [i === 0 ? 0.045 : i === 1 ? 0.091 : 0.068, h, 0.012], 0.004)
    const count = i === 0 ? 1 : 2
    for (let j = -count; j <= count; j++)
      for (let k = -3; k <= 3; k++) pad.disk(seal, [j * 0.011, k * h * 0.116, 0.0064], 0.0033, 0.001, 8)
  }
  details(g, f)
  dashboard(g, f)
  const setDial = instruments(g, f)
  tunnel(g, f)
  const { column, wheel, setLights } = steering(f)
  const setDisplay = (rpm: number) => {
    setDial(rpm)
    setLights(rpm)
  }
  setDisplay(1000)
  return { setDisplay, column, wheel }
}
