import { doorFront, doorRear } from './profile'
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
  const hide = finish('Nero leather', 0x1b1a1f, 0.025, 0.54)
  const suede = finish('Anthracite Alcantara', 0x313036, 0.019, 0.9)
  const seam = finish('Leather seam', 0x454044, 0.08, 0.62)
  const red = finish('Rosso seat insert', 0xb6131f, 0.04, 0.72)
  const steel = finish('Gunmetal trim', 0x414047, 0.41, 0.38)
  const metal = finish('Brushed alloy', 0xcaccce, 0.69, 0.27)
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
      0.005 *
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
  const band = (t: number) => 0.61 - 0.121 * smooth(0.832, 1, t)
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
    sweep(g, 'Stitched rib', red, 0.00138, (u) => surface(t, (u * 2 - 1) * band(t)), 13)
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
    drawHorse(c, '#e6b742', '#4e3e20')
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
  const leather = mat(0.15582, 0.032, 0.47)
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
    const r = 0.171 + (0.017 + 0.0025 * thumb) * Math.cos(b) - 0.0036 * thumb
    return V(Math.cos(a) * r, Math.sin(a) * r, 0.021 + (0.018 + 0.003 * thumb) * Math.sin(b))
  }
  for (let j = 0; j < 4; j++) {
    const start = j * 0.25 - 0.102
    patch(wheel, 'Steering grip', j % 2 ? leather : grip, 39, 16, (u, v) => rim(start + u * 0.25, v))
    sweep(wheel, 'Leather seam', seal, 0.00098, (t) => rim(start, t), 25)
  }
  ring(dark, [0, 0, 0.025], 0.1555, 0.0012, 104)
  for (let i = 0; i < 107; i++) {
    const a = (2 * PI * i) / 107
    const p = (t: number, r: number) => V(r * Math.cos(a + t), r * Math.sin(a + t), 0.024)
    trace(wheel, 'Rim seam', f.steel, 0.00063, [p(-0.018, 0.155), p(0.018, 0.158)], 5, false, 2)
  }

  const { disk: core, block: pad } = tools(wheel)
  core(seal, [0, 0, -0.028], 0.047, 0.066, 48)
  core(f.steel, [0, 0, 0.0015], 0.044, 0.012, 58)
  core(dark, [0, 0, 0.009], 0.039, 0.004, 58)
  for (const angle of [-PI / 2, PI + 0.09, -0.09]) {
    const a = new T.Group()
    a.rotation.z = angle
    wheel.add(a)
    const vertical = angle === -PI / 2

    // Tapered spokes stamped from dark alloy with a small constant dish.
    const profile = new T.Shape()
    profile.moveTo(0.023, -0.028)
    profile.bezierCurveTo(0.063, -0.012, 0.089, -0.013, 0.154, -0.021)
    profile.lineTo(0.166, -0.018)
    profile.lineTo(0.166, 0.018)
    profile.bezierCurveTo(0.089, 0.013, 0.063, 0.012, 0.023, 0.028)
    profile.closePath()
    const blade = new T.ExtrudeGeometry(profile, {
      depth: 0.004,
      bevelSize: 0.0014,
      bevelThickness: 0.0012,
      bevelSegments: 3,
      curveSegments: 12,
    })
    blade.rotateY(-0.122).translate(0, 0, -0.004)
    add(a, 'Three-spoke wheel', blade, f.steel)
    const wheelTools = tools(a)
    wheelTools.block(seal, [0.121, 0, 0.016], [0.003, 0.04, 0.02], 0.001)
    const stem = tools(a)
    if (vertical) stem.block(leather, [0.145, 0, 0.02], [0.043, 0.046, 0.025], 0.012)
    stem.block(seal, [0.127, 0, 0.02], [0.003, 0.046, 0.021], 0.001)
    if (!vertical) {
      oval(a, 'Grip moulding', leather, V(0.144, 0, 0.017), 0.028, 0.028, 0.018, 20)
      oval(
        a,
        'Thumb rest',
        grip,
        V(0.143, 0.029 * Math.sign(Math.cos(angle)), 0.018),
        0.014,
        0.032,
        0.016,
        20,
      )
      stem.block(seal, [0.12, 0, 0.016], [0.024, 0.039, 0.028], 0.005)
      stem.block(leather, [0.12, 0, 0.03], [0.017, 0.031, 0.007], 0.003)
    }
  }
  pad(seal, [0, -0.089, 0.014], [0.026, 0.012, 0.004], 0.002)
  legend(wheel, 'Wheel maker', [0, -0.089, 0.0162], 0.023, 0.0074, (c) => {
    c.font = 'italic 900 104px Arial'
    c.fillStyle = '#b1aba0'
    c.fillText('momo', 43, 101, 434)
  })
  for (let i = 0; i < 6; i++) {
    const angle = (i * PI) / 3 + PI / 6
    const x = 0.0337 * Math.cos(angle),
      y = 0.0337 * Math.sin(angle)
    core(f.steel, [x, y, 0.011], 0.0036, 0.003, 18)
    core(seal, [x, y, 0.013], 0.00198, 0.001, 6)
  }
  ring(f.steel, [0, 0, 0.013], 0.026, 0.0025, 64)
  ring(seal, [0, 0, 0.014], 0.0235, 0.0026, 64)
  core(dark, [0, 0, 0.014], 0.023, 0.005, 64)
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
  add(wheel, 'Horn push', new T.CircleGeometry(0.0216, 64), emblem, 0, 0, 0.017)
  return { column, wheel }
}

const reading = (rpm: number) => 4.66 * (0.5 - Math.min(1, Math.max(0, rpm / 10000)))
const SCALE = 0.000239
function panelGraphic() {
  const mint = '#8eff99',
    green = '#47e580',
    yellow = '#f0d461',
    amber = '#ff5536'
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = 'F50 digital instruments'
  m.map = tex(1536, 512, (c) => {
    c.fillStyle = '#020f0f'
    c.fillRect(0, 0, 1536, 512)
    const line = (a: number, r1: number, r2: number, w: number, color: string) => {
      c.save()
      c.rotate(a)
      c.fillStyle = color
      c.fillRect(-w / 2, -r2, w, r2 - r1)
      c.restore()
    }
    const print = (str: string, x: number, y: number, size: number, color = mint) => {
      c.fillStyle = color
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold ' + size + 'px "Trebuchet MS", Arial, sans-serif'
      c.fillText(str, x, y)
    }
    const circle = (r: number, color: string, w: number) => {
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * PI)
      c.lineWidth = w
      c.strokeStyle = color
      c.stroke()
    }
    const dot = () => {
      c.fillStyle = '#4ee575'
      c.fillRect(-5, -5, 10, 10)
    }
    c.shadowBlur = 6
    c.shadowColor = '#42bf6f'
    for (const s of [-1, 1]) {
      c.save()
      const tach = s === -1
      c.translate(768 + s * 237, 251)
      const limit = tach ? 10 : 9,
        sub = tach ? 10 : 8
      const angle = (n: number) => 4.66 * (n / limit - 0.5)
      circle(225, '#24533f', 2)
      circle(218, green, 3)
      c.beginPath()
      c.arc(0, 0, 209, angle(0) - PI / 2, angle(limit) - PI / 2)
      c.strokeStyle = green
      c.lineWidth = 5
      c.stroke()
      if (tach) {
        c.beginPath()
        c.arc(0, 0, 208, angle(8.5) - PI / 2, angle(limit) - PI / 2)
        c.strokeStyle = amber
        c.lineWidth = 18
        c.stroke()
      }
      for (let i = 0; i <= limit * sub; i++) {
        const major = i % sub === 0
        const a = angle(i / sub)
        const ink = tach && i / sub >= 8.5 ? amber : mint
        line(a, major ? 176 : i % (sub / 2) === 0 ? 185 : 193, 208, major ? 5 : 2.5, ink)
        if (major)
          print(
            String((i / sub) * (tach ? 1 : 40)),
            143 * Math.sin(a),
            -143 * Math.cos(a),
            tach ? 41 : 35,
            ink,
          )
      }
      c.save()
      c.translate(-23, -91)
      c.scale(0.31, 0.31)
      drawHorse(c, mint, '#092520')
      c.restore()
      print(tach ? 'GIRI × 1000' : 'km/h', 0, 51, tach ? 22 : 28)
      if (!tach) {
        line(angle(0), -32, 177, 11, yellow)
        circle(12, amber, 5)
        c.fillStyle = '#12311f'
        c.fillRect(-85, 100, 170, 44)
        print('001995', 0, 124, 38)
        print('TRIP  050.0', 0, 167, 21)
      }
      dot()
      c.restore()
    }
    const fields = [
      ['OLIO', 'bar', 0, 12, 0.49],
      ['OLIO', '°C', 60, 160, 0.45],
      ['ACQUA', '°C', 40, 120, 0.59],
      ['BENZ.', 'L', 0, 100, 0.8],
    ] as const
    fields.forEach(([title, unit, start, end, p], i) => {
      c.save()
      c.translate(i < 2 ? 149 : 1387, i % 2 === 0 ? 140 : 368)
      circle(106, green, 3)
      for (let j = 0; j <= 12; j++) {
        const a = 3.95 * (j / 12 - 0.5)
        const col = (i === 3 || i === 0 ? j < 3 : j >= 10) ? amber : mint
        line(a, j % 3 === 0 ? 74 : 85, 99, j % 3 === 0 ? 4.5 : 3, col)
        if (j % 6 === 0)
          print(String(start + ((end - start) * j) / 12), 56 * Math.sin(a), -56 * Math.cos(a), 22, col)
      }
      print(title, 0, 43, 24)
      print(unit, 0, 70, 18)
      line(3.95 * (p - 0.5), -14, 88, 6, yellow)
      dot()
      c.restore()
    })
    c.shadowBlur = 0
    for (let j = 0; j < 4; j++) {
      const x = 263 + j * 338
      c.fillStyle = ['#713726', '#5a5321', '#6a2b27', '#48574e'][j]
      c.fillRect(x, 468, 41, 27)
      print(['P', '!', 'OIL', '↔'][j], x + 20, 482, 16, '#272622')
    }
    print('F E R R A R I', 768, 71, 15)
    print('N', 768, 407, 52)
  })
  return m
}
function rpmText(c: CanvasRenderingContext2D, text: string) {
  c.fillStyle = '#103120'
  c.fillRect(0, 0, 256, 68)
  c.shadowColor = '#54eb82'
  c.shadowBlur = 4
  c.fillStyle = '#caffba'
  c.font = 'bold 56px monospace'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(text, 89, 35)
  c.font = 'bold 25px sans-serif'
  c.fillText('rpm', 211, 40)
}
function instruments(g: T.Group, f: Trim) {
  const { seal, hide, steel, carbon, metal } = f
  const p = groupAt(g, [-0.462, 0.634, 0.363], 0.204, 'Instrument cluster')
  const { block, disk, ring } = tools(p)
  // Carbon binnacle with softly rolled lip, two mounting ears and smoked screen.
  block(seal, [0, -0.021, -0.076], [0.446, 0.213, 0.172], 0.04)
  const hood = (u: number, v: number) => {
    const a = PI * (u - 0.5)
    const outer = 1 - 0.041 * v
    const x = 0.228 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.68
    return V(
      x * outer,
      0.111 * Math.pow(Math.max(0, Math.cos(a)), 0.76) - 0.012 - 0.024 * v,
      0.058 - 0.24 * v - 0.026 * (x / 0.23) ** 2,
    )
  }
  weave(patch(p, 'Carbon binnacle', carbon, 52, 11, hood), 0.542, 0.227)
  sweep(p, 'Binnacle lip', hide, 0.009, (t) => hood(t, 0), 64)
  block(steel, [0, 0, 0.013], [0.411, 0.146, 0.026], 0.011)
  block(seal, [0, 0, 0.023], [0.398, 0.139, 0.018], 0.008)
  add(p, 'LCD panel', new T.PlaneGeometry(1536 * SCALE, 512 * SCALE), panelGraphic(), 0, 0, 0.0326)
  for (const s of [-1, 1]) {
    for (const y of [-0.049, 0.049]) disk(metal, [0.193 * s, y, 0.033], 0.0031, 0.002, 8)
  }
  const x = -237 * SCALE,
    y = 5 * SCALE
  const pen = new T.MeshBasicMaterial({ color: 0xffe36d, side: T.DoubleSide, toneMapped: false })
  pen.name = 'Tachometer needle'
  const pointer = new T.Shape()
  pointer.moveTo(-0.00154, -0.009)
  pointer.lineTo(0.00154, -0.009)
  pointer.lineTo(0.00062, 0.043)
  pointer.lineTo(-0.00062, 0.043)
  pointer.closePath()
  const needle = add(p, pen.name, new T.ShapeGeometry(pointer), pen, x, y, 0.0345)
  disk(seal, [x, y, 0.035], 0.0032, 0.0015)
  const bezel = pen.clone()
  bezel.name = 'Tachometer hub'
  ring(bezel, [x, y, 0.036], 0.0027, 0.00054)
  const lcd = new T.MeshBasicMaterial({ toneMapped: false })
  lcd.name = 'RPM readout'
  const digits = tex(256, 68, (c) => rpmText(c, '1100'))
  lcd.map = digits
  const ctx = (digits.image as HTMLCanvasElement).getContext('2d')!
  add(p, lcd.name, new T.PlaneGeometry(0.039, 0.011), lcd, x, -0.03, 0.0334)
  let last = 1100
  const setDisplay = (rpm: number) => {
    needle.rotation.z = reading(rpm)
    const value = Math.round(rpm)
    if (value === last) return
    rpmText(ctx, String(value))
    digits.needsUpdate = true
    last = value
  }
  setDisplay(1100)
  return setDisplay
}

function vent(g: T.Group, f: Trim, x: number, y: number, r: number) {
  const { dark, seal, steel, hide } = f
  const { ring, disk, block } = tools(g)
  disk(seal, [x, y, 0.002], r, 0.026, 48)
  ring(hide, [x, y, 0.015], r - 0.004, 0.006, 48)
  ring(steel, [x, y, 0.018], r - 0.009, 0.0014, 48)
  for (let i = -3; i <= 3; i++) {
    const w = 2 * Math.sqrt((r - 0.01) ** 2 - (0.007 * i) ** 2)
    block(steel, [x, y + 0.007 * i, 0.015], [w, 0.0025, 0.009], 0.0006).rotation.x = -0.276
  }
  for (const i of [-1, 0, 1]) block(dark, [x + 0.012 * i, y, 0.017], [0.002, 0.05, 0.007], 0.0005)
  block(hide, [x, y, 0.022], [0.016, 0.01, 0.007], 0.002)
  for (let i = -1; i < 2; i++) block(steel, [x + 0.003 * i, y, 0.026], [0.001, 0.007, 0.001])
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
      0.669 + b * 0.027 + 0.012 * Math.sin(PI * v) - 0.017 * (1 - smooth(0, 0.29, v)),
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
    const x = -0.811
    block(seal, [x, 0.7, 0.322 * s], [0.029, 0.007, 0.424], 0.002)
    for (const k of [-1, 0, 1]) block(steel, [x + 0.007 * k, 0.704, 0.322 * s], [0.002, 0.002, 0.42])
  }
  for (const x of [-0.631, -0.095, 0, 0.095, 0.631]) {
    const t = fascia(0.5 - (0.5 * x) / 0.707, 0.463)
    const ventRoot = groupAt(g, t.toArray(), -0.173, 'Circular air outlet')
    ventRoot.rotateY(-x * 0.29)
    vent(ventRoot, f, 0, 0, 0.044)
  }
  const badge = groupAt(g, fascia(0.259, 0.451).toArray(), -0.213, 'Passenger emblem')
  badge.rotateY(0.111)
  legend(badge, 'F50 script', [0, 0, 0.005], 0.115, 0.035, (c) => {
    c.save()
    c.fillStyle = '#e0dfe0'
    c.font = 'italic 900 138px Arial'
    c.scale(1.78, 1)
    c.fillText('F50', 8, 114)
    c.fillStyle = '#dad9d7'
    c.fillRect(4, 15, 246, 5)
    c.restore()
  })
  const bank = groupAt(g, [-0.438, 0.497, 0.003], 0.253, 'Controls')
  const p = tools(bank)
  p.block(hide, [0, -0.021, -0.055], [0.269, 0.152, 0.111], 0.026)
  p.block(seal, [0, -0.007, 0.007], [0.262, 0.093, 0.026], 0.014)
  p.block(steel, [0, -0.007, 0.017], [0.252, 0.083, 0.014], 0.005)
  p.block(seal, [0, -0.007, 0.021], [0.246, 0.077, 0.012], 0.004)
  for (const j of [-1, 0, 1]) {
    const x = 0.081 * j
    p.disk(steel, [x, -0.006, 0.029], 0.034, 0.007, 42)
    p.ring(hide, [x, -0.006, 0.035], 0.029, 0.003, 42)
    p.disk(seal, [x, -0.006, 0.037], 0.021, 0.016, 38)
    p.disk(hide, [x, -0.006, 0.045], 0.019, 0.008, 38)
    p.block(metal, [x, -0.006, 0.05], [0.003, 0.029, 0.001], 0.0005).rotation.z = -0.39 + 0.61 * j
    for (let i = -5; i <= 5; i++) {
      const t = 0.421 * i
      p.block(
        j === -1 && i > 2 ? red : metal,
        [x + 0.025 * Math.sin(t), -0.006 + 0.025 * Math.cos(t), 0.037],
        [0.0014, 0.003, 0.001],
        0.0005,
      ).rotation.z = -t
    }
  }
  const side = groupAt(g, [-0.43, 0.55, 0.143], 0.163, 'Engine ignition')
  const ignition = tools(side)
  ignition.block(steel, [0.031, 0, -0.051], [0.064, 0.055, 0.112], 0.011)
  ignition.ring(metal, [0.031, 0, 0.006], 0.019, 0.002, 36)
  ignition.disk(red, [0.031, 0, 0.007], 0.016, 0.009, 28)
  legend(side, 'Ignition switch', [0.031, 0, 0.012], 0.024, 0.007, (c) => {
    c.fillStyle = '#ffffff'
    c.font = 'bold 104px Arial'
    c.fillText('START', 32, 104, 444)
  })
}

function tunnel(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const { carbon, hide, seal, steel, metal, chrome } = f
  block(seal, [-0.041, 0.22, 0], [0.974, 0.15, 0.255], 0.011)
  block(hide, [0.141, 0.27, 0], [0.592, 0.131, 0.244], 0.023)
  block(hide, [-0.321, 0.335, 0], [0.398, 0.126, 0.25], 0.022, -0.193)
  const bed = (u: number, v: number) => {
    const x = mix(-0.479, 0.396, u)
    return V(x, 0.34 - 0.138 * x + 0.038 * smooth(-0.377, -0.492, x), (v - 0.5) * 0.236)
  }
  weave(patch(g, 'Carbon tunnel', carbon, 48, 6, bed), 0.92, 0.239)
  for (const s of [-1, 1]) {
    const side = s > 0 ? 1 : 0
    sweep(g, 'Tunnel piping', hide, 0.006, (u) => bed(u, side))
    weave(
      patch(g, 'Carbon return', carbon, 36, 5, (u, v) => {
        const p = bed(u, side)
        p.y = mix(p.y, 0.172, v)
        return p
      }),
      0.92,
      0.185,
    )
  }
  const panel = new T.Group()
  panel.name = 'Shifter pedestal'
  panel.rotation.z = -0.137
  panel.position.set(-0.148, 0.365, 0)
  g.add(panel)
  const deck = tools(panel)
  deck.block(steel, [0, 0.003, 0], [0.157, 0.009, 0.16], 0.008)
  deck.block(seal, [0, 0.006, 0], [0.144, 0.009, 0.143], 0.004)
  const frame = new T.Shape()
  frame.moveTo(-0.066, -0.067)
  frame.lineTo(0.066, -0.067)
  frame.lineTo(0.066, 0.067)
  frame.lineTo(-0.066, 0.067)
  frame.closePath()
  const cut = new T.Path()
  cut.moveTo(-0.051, 0.007)
  for (const k of [-0.044, -0.014, 0.016]) {
    cut.lineTo(k - 0.007, 0.007)
    cut.lineTo(k - 0.007, 0.041)
    cut.absarc(k, 0.041, 0.007, PI, 0, true)
    cut.lineTo(k + 0.007, 0.007)
  }
  cut.lineTo(0.053, 0.007)
  for (const k of [0.046, 0.016, -0.014, -0.044]) {
    cut.lineTo(k + 0.007, -0.007)
    cut.lineTo(k + 0.007, -0.041)
    cut.absarc(k, -0.041, 0.007, 0, -PI, true)
    cut.lineTo(k - 0.007, -0.007)
  }
  cut.closePath()
  frame.holes.push(cut)
  const gate = new T.ExtrudeGeometry(frame, {
    depth: 0.004,
    bevelSize: 0.0009,
    bevelThickness: 0.0007,
    bevelSegments: 2,
    curveSegments: 10,
  })
  add(panel, 'Gated six speed', gate.rotateX(-PI / 2).rotateY(PI / 2), metal, 0, 0.012, 0)
  for (const x of [-0.054, 0.054])
    for (const z of [-0.057, 0.057]) {
      oval(panel, 'Machine screw', chrome, V(x, 0.017, z), 0.0031, 0.0016, 0.0031, 14)
      deck.block(seal, [x, 0.0185, z], [0.004, 0.00035, 0.0008]).rotation.y = x * z * 556
    }
  for (const i of [0, 1]) {
    const digits = legend(
      panel,
      i ? 'Even gears' : 'Odd gears',
      [i ? 0.057 : -0.057, 0.0174, 0],
      0.103,
      0.011,
      (c) => {
        c.fillStyle = '#191a21'
        c.font = 'bold 105px Arial'
        c.textAlign = 'center'
        for (let j = 0; j < 3 + i; j++)
          c.fillText(j === 3 ? 'R' : String(1 + i + 2 * j), 39 + j * 148, 96)
      },
    )
    digits.rotation.set(0, PI / 2, PI / 2, 'ZXY')
  }
  const y = 0.555,
    z = 0.014
  const shaft = add(
    g,
    'Gear lever',
    new T.CylinderGeometry(0.0057, 0.006, 0.192, 24),
    chrome,
    -0.148,
    y - 0.092,
    z,
  )
  shaft.rotation.z = -0.021
  oval(g, 'Collar', metal, V(-0.1467, y - 0.026, z), 0.01, 0.018, 0.01, 24)
  oval(g, 'Polished gear knob', metal, V(-0.146, y, z), 0.027, 0.027, 0.027, 42)
  const pattern = new T.MeshStandardMaterial({ metalness: 0.52, roughness: 0.36 })
  pattern.name = 'Six speed pattern'
  pattern.map = tex(256, 256, (c) => {
    c.fillStyle = '#c9cdd4'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#16191b'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 33px Arial'
    for (let i = 0; i < 4; i++) {
      const x = 56 + i * 48
      if (i < 3) c.fillText(String(2 * i + 1), x, 64)
      c.fillText(i === 3 ? 'R' : String(2 * i + 2), x, 184)
      c.fillRect(x - 2, i < 3 ? 88 : 125, 4, i < 3 ? 74 : 37)
    }
    c.fillRect(54, 123, 148, 4)
  })
  patch(g, 'Shift diagram', pattern, 30, 30, (u, v) => {
    const dx = (0.5 - v) * 0.03,
      dz = (0.5 - u) * 0.03,
      r = Math.sqrt(0.02724 ** 2 - dx ** 2 - dz ** 2)
    return V(-0.146 + dx * 0.893 + r * 0.45, y + r * 0.893 - dx * 0.45, z + dz)
  })
  for (const i of [0, 1, 2, 3, 4]) {
    const z = 0.035 * (i - 2)
    deck.block(steel, [-0.126, 0.008, z], [0.061, 0.014, 0.032], 0.006)
    deck.block(hide, [-0.125, 0.019, z], [0.048, 0.018, 0.03], 0.005, 0.19)
    deck.block(i === 2 ? f.red : metal, [-0.127, 0.029, z], [0.0016, 0.001, 0.01])
  }
  deck.block(seal, [0.126, 0.005, 0.003], [0.078, 0.008, 0.146], 0.007)
  deck.block(steel, [0.126, 0.01, 0.003], [0.068, 0.007, 0.136], 0.004)
  for (const i of [-1, 1]) {
    const z = i * 0.048
    deck.block(seal, [0.126, 0.017, z], [0.051, 0.006, 0.03], 0.003)
    deck.block(hide, [0.125, 0.023, z], [0.04, 0.014, 0.024], 0.003, 0.079)
    deck.block(metal, [0.122, 0.03, z], [0.008, 0.001, 0.003])
  }
  deck.block(hide, [0.27, 0.02, 0.002], [0.182, 0.053, 0.172], 0.022)
  block(seal, [0.269, 0.353, 0], [0.226, 0.055, 0.215], 0.012)
  block(hide, [0.269, 0.382, 0], [0.224, 0.052, 0.215], 0.022)
  block(metal, [0.163, 0.375, 0], [0.012, 0.012, 0.044], 0.004)
}

export function createCard(door: T.Group, finish: Finish, side: number) {
  const f = getTrim(finish)
  const { carbon, hide, steel, metal, seal } = f
  const { block, disk, line } = tools(door)
  const depth = (v: number) => side * (0.727 - v)
  const face = (u: number, v: number) => {
    const y = mix(0.249, mix(0.698, 0.742, u), v)
    const x = mix(doorFront(y) + 0.006, doorRear(y) - 0.006, u)
    const w = smooth(0.312, 0.454, v) * (1 - smooth(0.753, 0.987, v))
    return V(x, y, depth(0.004 + 0.021 * w * Math.sin(u * PI)))
  }
  const skin = patch(door, 'Carbon door panel', carbon, 38, 28, face, side === 1)
  weave(skin, 1.218, 0.502)
  for (const v of [0, 1]) {
    const sidewall = patch(door, 'Carbon return', carbon, 36, 3, (u, t) =>
      face(u, v).add(V(0, 0, side * t * 0.007)),
    )
    weave(sidewall, 1.22, 0.032)
  }
  for (const u of [0, 1]) {
    const sidewall = patch(door, 'Carbon edge', carbon, 20, 2, (v, t) =>
      face(u, v).add(V(0, 0, side * t * 0.007)),
    )
    weave(sidewall, 0.51, 0.026)
  }
  sweep(door, 'Upper seal', seal, 0.009, (u) => face(u, 0.99))
  block(hide, [-0.177, 0.68, depth(0.011)], [1.167, 0.052, 0.051], 0.02, 0.036)
  block(seal, [-0.18, 0.639, depth(0.016)], [1.152, 0.006, 0.015], 0.002, 0.036)
  const arm = (t: number) =>
    V(
      mix(-0.451, 0.253, t),
      0.444 + 0.068 * (1 - t) ** 5 + 0.013 * Math.sin(t * PI),
      depth(0.008 + 0.058 * smooth(0.001, 0.084, t) * (1 - smooth(0.821, 1, t))),
    )
  sweep(door, 'Door pull', hide, 0.022, arm)
  sweep(door, 'Door pull seam', f.seam, 0.0011, (t) => arm(t).add(V(0, 0.009, side * -0.0199)))
  block(steel, [-0.334, 0.566, depth(0.022)], [0.139, 0.049, 0.024], 0.011)
  block(seal, [-0.332, 0.565, depth(0.037)], [0.119, 0.039, 0.012], 0.006)
  line(metal, 0.006, [
    [-0.381, 0.572, depth(0.042)],
    [-0.35, 0.561, depth(0.051)],
    [-0.287, 0.563, depth(0.05)],
  ])
  for (const y of [0.281, 0.582])
    for (const x of [doorFront(y) + 0.052, doorRear(y) - 0.047]) {
      disk(steel, [x, y, depth(0.014)], 0.009, 0.005)
      disk(seal, [x, y, depth(0.017)], 0.004, 0.002, 6)
    }
  // Recessed crank and circular handle for the manually wound windows.
  disk(seal, [0.179, 0.552, depth(0.027)], 0.036, 0.018, 42)
  disk(hide, [0.179, 0.552, depth(0.041)], 0.026, 0.015, 42)
  block(hide, [0.138, 0.531, depth(0.052)], [0.115, 0.027, 0.021], 0.009, 0.461)
  disk(steel, [0.094, 0.509, depth(0.064)], 0.016, 0.031, 34)
  disk(hide, [0.094, 0.509, depth(0.08)], 0.013, 0.004, 34)
}
export function createCabin(g: T.Group, finish: Finish) {
  const f = getTrim(finish)
  const { seal, metal, hide, carbon, steel } = f
  const { block, line } = tools(g)
  block(seal, [-0.169, 0.151, 0], [1.264, 0.027, 1.442], 0.009)
  block(seal, [-0.771, 0.361, 0], [0.024, 0.423, 1.409])
  block(seal, [0.437, 0.453, 0], [0.024, 0.576, 1.431])
  block(hide, [0.427, 0.725, 0], [0.041, 0.052, 1.371], 0.009)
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
    bucket(g, f, 0.389 * s)
  }
  block(steel, [0.17, 0.249, 0.66], [0.209, 0.035, 0.049], 0.007, -0.111)
  block(hide, [0.031, 0.268, 0.66], [0.136, 0.035, 0.036], 0.013, -0.17)
  block(metal, [-0.041, 0.28, 0.66], [0.021, 0.014, 0.013], 0.004, -0.17)
  // Drilled aluminium pedal set.
  for (let i = 0; i < 4; i++) {
    const z = 0.271 + 0.102 * i,
      h = i === 0 ? 0.109 : i === 3 ? 0.13 : 0.078,
      y = i === 0 ? 0.252 : 0.269
    if (i === 3) block(hide, [-0.632, 0.241, z], [0.053, 0.166, 0.088], 0.004, 0.46)
    if (i < 3)
      line(
        steel,
        0.009,
        [
          [-0.681, 0.483, z],
          [-0.651, 0.349, z],
          [-0.61, y, z],
        ],
        9,
      )
    const pedal = groupAt(g, [-0.601, y, z], i === 3 ? 0.46 : 0.217, 'Pedal')
    const pad = tools(pedal)
    pad.block(metal, [0, 0, 0], [i === 0 ? 0.045 : 0.068, h, 0.012], 0.004)
    const count = i === 0 ? 1 : 2
    for (let j = -count; j <= count; j++)
      for (let k = -3; k <= 3; k++) pad.disk(seal, [j * 0.011, k * h * 0.116, 0.0064], 0.0033, 0.001, 8)
  }
  dashboard(g, f)
  const setDisplay = instruments(g, f)
  tunnel(g, f)
  return { setDisplay, ...steering(f) }
}
