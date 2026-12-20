import * as T from 'three'
import type { Style } from './car'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  mat,
  tex,
  patch,
  sweep,
  trace,
  oval,
  PI,
  mix,
  type Finish,
  type XYZ,
} from './geometry'

type Canvas = CanvasRenderingContext2D
const TAU = 2 * PI
const STEERING_AXIS = 0.301
type Group = T.Group
function child(g: Group, name: string, x = 0, y = 0, z = 0) {
  const a = new T.Group()
  a.name = name
  a.position.set(x, y, z)
  g.add(a)
  return a
}
function named(name: string, color: number, metalness = 0.04, roughness = 0.51) {
  const m = mat(color, metalness, roughness)
  m.name = name
  return m
}
// Grain is generated once, in tangent space, so the ridges pick up light as the
// viewer moves. A second, coarser weave is used for the floor and belt webbing.
function microTexture(fibre = false) {
  const n = 256
  let seed = 17678
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const relief = new Float32Array(n * n)
  const at = (i: number, j: number) => ((i + n) % n) + n * ((j + n) % n)
  for (let i = 0; i < n * n; i++) relief[i] = rand() - 0.5
  if (!fibre) {
    for (let i = 0; i < 9000; i++) {
      const x = rand() * n,
        y = rand() * n,
        a = rand() * TAU
      for (let j = -2; j < 3; j++) {
        const k = at(Math.round(x + Math.sin(a) * j), Math.round(y + Math.cos(a) * j))
        relief[k] -= 0.5 - Math.abs(j) * 0.09
      }
    }
  }
  const texture = tex(n, n, (c) => {
    const p = c.createImageData(n, n)
    for (let i = 0; i < n * n; i++) {
      const x = i % n,
        y = Math.floor(i / n)
      const dx = relief[at(x - 1, y)] - relief[at(x + 1, y)]
      const dy = relief[at(x, y + 1)] - relief[at(x, y - 1)]
      p.data.set([128 + dx * 69, 128 + dy * 69, 235, 255], i * 4)
    }
    c.putImageData(p, 0, 0)
  })
  texture.colorSpace = T.NoColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(fibre ? 5 : 2.5, fibre ? 5 : 2.5)
  return texture
}
function materials(f: Finish) {
  const paint = f.paint.clone()
  paint.name = 'Baked enamel • fascia'
  paint.clearcoat = 0.24
  paint.roughness = 0.32
  const m = {
    paint,
    dark: f.dark,
    seal: f.seal,
    aluminum: named('Machined aluminum', 0x969896, 0.87, 0.346),
    chrome: named('Dashboard brightwork', 0xc3c1bd, 0.95, 0.195),
    lining: named('Headliner', 0xe8e2cf, 0.04, 0.86),
    ivory: named('Bakelite', 0xcab895, 0.014, 0.279),
    cover: named('Seat side vinyl', 0x693924, 0.015, 0.536),
    cord: named('Seat piping', 0xf5dab2, 0.02, 0.687),
    center: named('Inset pleated upholstery', 0x855539, 0.003, 0.597),
    carpet: named('Loop carpet', 0x4b392b, 0.003, 0.947),
    shifter: named('Shifter knob', 0xf1e5d4, 0.12, 0.23),
    red: named('Hazard knob', 0xb21316, 0.11, 0.23),
    black: named('Black enamel', 0x141210, 0.08, 0.325),
    blackRubber: named('Rubber insert', 0x131212, 0.02, 0.842),
    leather: named('Steering leather', 0x151514, 0.02, 0.49),
    wood: named('Walnut', 0x80421d, 0.062, 0.27),
    accent: named('Contrast thread', 0xb57436, 0.043, 0.62),
    belt: named('Safety webbing', 0x312f2b, 0.01, 0.856),
    needle: named('Vermilion lacquer', 0xc04323, 0.065, 0.301),
  }
  const skin = microTexture(),
    weave = microTexture(true)
  for (const material of [m.cover, m.center, m.leather]) {
    material.normalMap = skin
    material.normalScale.setScalar(0.33)
  }
  for (const material of [m.carpet, m.belt, m.lining]) {
    material.normalMap = weave
    material.normalScale.setScalar(0.73)
  }
  m.carpet.map = tex(256, 256, (c) => {
    const p = c.createImageData(256, 256)
    for (let i = 0; i < 256 * 256; i++) {
      const g = 142 + ((Math.imul(i, 53934217) ^ (i * 28359)) >>> 24) * 0.44
      p.data.set([g, g, g, 255], i * 4)
    }
    c.putImageData(p, 0, 0)
  })
  m.carpet.map.wrapS = m.carpet.map.wrapT = T.RepeatWrapping
  m.carpet.map.repeat.set(4, 4)
  m.wood.map = tex(512, 128, (c) => {
    for (let j = 0; j < 128; j++) {
      c.strokeStyle =
        'rgb(' +
        [1, 0.97, 0.91].map((ch) => Math.round(ch * (225 + 22 * Math.cos(j * 1.8)))).join(',') +
        ')'
      c.lineWidth = 1.7
      c.beginPath()
      for (let x = 0; x <= 512; x += 4) c.lineTo(x, j + 1.25 * Math.sin((x * PI) / 128 + j / 17))
      c.stroke()
    }
  })
  return m
}
type Finishes = ReturnType<typeof materials>
function tools(g: Group) {
  function box(m: T.Material, c: XYZ, sz: XYZ, r = 0, a = 0) {
    const obj = add(
      g,
      m.name,
      r ? new RoundedBoxGeometry(...sz, 1, r) : new T.BoxGeometry(...sz),
      m,
      ...c,
    )
    obj.rotation.z = a
    return obj
  }
  function disc(m: T.Material, c: XYZ, r: number, h: number, n = 28, r2 = r) {
    return add(g, m.name, new T.CylinderGeometry(r, r2, h, n).rotateX(PI / 2), m, ...c)
  }
  function rim(m: T.Material, c: XYZ, r: number, thick: number, n = 42) {
    return add(g, m.name, new T.TorusGeometry(r, thick, thick > 0.008 ? 16 : 9, n), m, ...c)
  }
  function tube(m: T.Material, r: number, pts: XYZ[], n = 12) {
    return trace(
      g,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      7,
      false,
      n,
    )
  }
  function graphic(
    name: string,
    c: XYZ,
    w: number,
    h: number,
    draw: (ctx: Canvas) => void,
    round = false,
  ) {
    const material = new T.MeshBasicMaterial({ toneMapped: false })
    material.name = name
    const size = draw === speedo ? 1024 : 512
    material.map = tex(size, size, (c) => {
      c.scale(size / 1024, size / 1024)
      draw(c)
    })
    const geo = round ? new T.CircleGeometry(w / 2, 76) : new T.PlaneGeometry(w, h)
    return add(g, name, geo, material, ...c)
  }
  return { box, disc, rim, tube, graphic }
}
function pen(c: Canvas) {
  function arc(
    x: number,
    y: number,
    r: number,
    width: number,
    col: string,
    fill = false,
    start = 0,
    end = TAU,
  ) {
    c.beginPath()
    c.arc(x, y, r, start, end)
    if (fill) {
      c.fillStyle = col
      c.fill()
    } else {
      c.strokeStyle = col
      c.lineWidth = width
      c.stroke()
    }
  }
  function text(s: string, x: number, y: number, size: number, col: string, style = 'bold') {
    c.fillStyle = col
    c.font = style + ' ' + size + 'px Arial, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(s, x, y)
  }
  function path(pts: [number, number][], width: number, col: string, fill = false) {
    c.lineWidth = width
    c.beginPath()
    c.moveTo(...pts[0])
    for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i])
    if (fill) {
      c.fillStyle = col
      c.fill()
    } else {
      c.strokeStyle = col
      c.stroke()
    }
  }
  return { arc, text, path }
}
const CREAM = '#e5d9b8'
function speedo(c: Canvas) {
  c.translate(512, 512)
  const { arc, text, path } = pen(c)
  const bg = c.createRadialGradient(-22, -289, 0, -22, -75, 581)
  bg.addColorStop(0, '#363330')
  bg.addColorStop(0.76, '#232225')
  bg.addColorStop(1, '#0f0f0e')
  c.fillStyle = bg
  c.fillRect(-512, -512, 1024, 1024)
  arc(0, 0, 497, 9, '#111212')
  arc(0, 0, 468, 2, '#968d78')
  arc(0, 0, 270, 3, '#554e4b')
  arc(0, 0, 244, 0, '#2b2926', true)
  arc(0, 0, 244, 4, '#171514')
  const sweepAngle = 4.56
  for (let j = 0; j <= 80; j++) {
    const t = sweepAngle * (j / 80 - 0.5)
    c.save()
    c.rotate(t)
    c.fillStyle = CREAM
    if (j % 10 === 0 || j % 2 === 0) {
      const n = j % 10 === 0 ? 13 : 5
      c.fillRect(-n / 2, -461, n, j % 10 === 0 ? 46 : 21)
    }
    if ([12, 29, 47].includes(j)) {
      const count = [12, 29, 47].indexOf(j) + 1
      c.fillStyle = '#f15837'
      for (let k = 0; k < count; k++) c.fillRect(-4 + 14 * (k - (count - 1) / 2), -339, 8, 43)
    }
    c.restore()
    if (j % 10 === 0) text(String(j), 365 * Math.sin(t), -365 * Math.cos(t), 76, CREAM)
  }
  text('MPH', 0, -181, 39, CREAM, 'normal')
  c.fillStyle = '#090907'
  c.fillRect(-140, -143, 280, 76)
  for (const [i, t] of [...'01967'].entries()) {
    const x = (i - 2) * 54
    const drum = c.createLinearGradient(x, -137, x, -72)
    drum.addColorStop(0, '#070706')
    drum.addColorStop(0.38, '#302d28')
    drum.addColorStop(1, '#0c0b09')
    c.fillStyle = drum
    c.fillRect(x - 24, -139, 47, 67)
    text(t, x, -103, 63, '#fff8e6', 'bold')
  }
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 103
    arc(x, 139, 37, 5, '#6a6658')
    arc(x, 139, 33, 0, ['#4b1414', '#233327', '#154933'][j], true)
  }
  text('G', -143, 204, 28, CREAM)
  text('OIL', 149, 204, 26, CREAM)
  path(
    [
      [-19, 138],
      [-6, 122],
      [-6, 133],
      [6, 133],
      [6, 122],
      [19, 138],
      [6, 151],
      [6, 142],
      [-6, 142],
      [-6, 152],
    ],
    2,
    '#aac894',
    true,
  )
  text('VDO', 0, 319, 48, CREAM, 'italic bold')
  text('12 V', 0, 370, 25, '#d1bfa6')
  text('GERMANY', 0, 422, 19, '#c2ae90')
  c.save()
  // Shadow of the raised needle on the painted face, behind the glass.
  c.translate(6, 12)
  c.rotate(-sweepAngle / 2)
  path(
    [
      [-17, 35],
      [-5, -425],
      [5, -425],
      [17, 35],
    ],
    1,
    'rgba(5,3,1,.56)',
    true,
  )
  c.restore()
  arc(4, 6, 81, 1, '#161616', true)
  const shine = c.createLinearGradient(0, -520, 0, -130)
  shine.addColorStop(0, 'rgba(170,217,255,.13)')
  shine.addColorStop(1, 'rgba(170,217,255,0)')
  c.fillStyle = shine
  c.fillRect(-512, -512, 1024, 512)
}
function fuel(c: Canvas) {
  c.fillStyle = '#252420'
  c.fillRect(0, 0, 1024, 1024)
  const { text, arc, path } = pen(c)
  arc(512, 987, 718, 15, CREAM, false, -2.18, -0.97)
  for (let i = 0; i <= 8; i++) {
    const t = -0.59 + (i * 0.59) / 4
    const p = (r: number): [number, number] => [512 + Math.sin(t) * r, 987 - Math.cos(t) * r]
    path([p(716), p(i % 4 === 0 ? 550 : 630)], i % 4 === 0 ? 31 : 11, CREAM)
  }
  text('R', 100, 168, 159, CREAM)
  text('½', 512, 105, 143, CREAM)
  text('1', 919, 168, 151, CREAM)
  text('VDO', 512, 847, 88, CREAM)
  path(
    [
      [492, 1000],
      [674, 252],
      [530, 987],
    ],
    11,
    '#f95f30',
    true,
  )
}
function radio(c: Canvas) {
  const { text, path } = pen(c)
  c.fillStyle = '#1b1a14'
  c.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 61; i++) {
    const x = 41 + i * 15.56
    path(
      [
        [x, 302],
        [x, i % 5 === 0 ? 496 : 410],
      ],
      i % 5 === 0 ? 9 : 4,
      CREAM,
    )
  }
  for (const [i, t] of ['5', '6', '7', '8', '10', '12', '14', '16'].entries())
    text(t, 69 + i * 126, 189, 145, CREAM)
  text('B L A U P U N K T', 512, 789, 147, '#efe5ca')
  path(
    [
      [399, 27],
      [399, 965],
    ],
    16,
    '#ff5621',
  )
}
function badge(c: Canvas) {
  const { path, arc } = pen(c),
    ink = '#e9e2c6'
  c.translate(512, 512)
  c.fillStyle = '#161512'
  c.fillRect(-512, -512, 1024, 1024)
  arc(0, 0, 462, 18, ink)
  const border: [[number, number], ...[number, number][]] = [
    [-275, -302],
    [275, -302],
    [275, 116],
    [222, 259],
    [0, 359],
    [-222, 259],
    [-275, 116],
    [-275, -302],
  ]
  path(border, 24, ink)
  path(
    [
      [-268, 135],
      [268, 135],
      [222, 249],
      [0, 344],
      [-222, 249],
    ],
    1,
    '#457ead',
    true,
  )
  for (const x of [-157, 0, 157]) {
    c.fillStyle = ink
    c.fillRect(x - 54, -150, 108, 203)
    c.fillStyle = '#23231d'
    c.fillRect(x - 19, -103, 38, 64)
    c.fillStyle = ink
    for (const j of [-1, 0, 1]) c.fillRect(x + j * 44 - 12, -195, 24, 66)
  }
  c.fillStyle = ink
  c.fillRect(-227, 0, 454, 113)
  arc(0, 82, 55, 1, '#151717', true)
  c.fillStyle = '#151717'
  c.fillRect(-55, 75, 110, 40)
  path(
    [
      [-212, 171],
      [-160, 169],
      [-110, 202],
      [-41, 163],
      [30, 201],
      [101, 172],
      [169, 202],
      [217, 162],
    ],
    17,
    ink,
  )
  path(
    [
      [-112, 258],
      [-53, 227],
      [8, 260],
      [67, 227],
      [115, 251],
    ],
    13,
    ink,
  )
}
function dash(root: Group, m: Finishes) {
  const g = child(root, 'Steel instrument panel', -0.501, 0.801, 0)
  g.rotation.set(-0.129, PI / 2, 0, 'YXZ')
  const { box, disc, rim, tube, graphic } = tools(g)
  // Pressed metal dash with a curved top, window demisters and a rolled lip.
  add(
    g,
    'Rolled fascia',
    new RoundedBoxGeometry(1.186, 0.266, 0.2, 5, 0.051),
    m.paint,
    0,
    -0.018,
    -0.102,
  )
  box(m.paint, [0, -0.013, -0.196], [1.178, 0.226, 0.053], 0.02)
  // The scuttle rises into the curved base of the windscreen.
  patch(root, 'Dashboard crown', m.paint, 50, 5, (u, v) => {
    const t = 2 * u - 1,
      a = 1 - t * t
    return V(-0.68 - 0.038 * a, 0.909 + 0.034 * a, 0.616 * t).lerp(V(-0.602, 0.895, 0.577 * t), v)
  })
  box(m.chrome, [0, -0.039, -0.0011], [1.144, 0.008, 0.006], 0.002)
  box(m.aluminum, [0, -0.048, -0.0012], [1.135, 0.002, 0.002], 0.0008)
  for (const s of [-1, 1]) {
    box(m.black, [s * 0.307, 0.115, -0.143], [0.285, 0.004, 0.019], 0.001)
    for (let i = -8; i <= 8; i++)
      box(m.aluminum, [s * 0.307 + i * 0.015, 0.117, -0.143], [0.002, 0.002, 0.019])
  }
  const ax = -STEERING_AXIS
  disc(m.seal, [ax, 0, 0.003], 0.071, 0.012, 72)
  rim(m.chrome, [ax, 0, 0.014], 0.065, 0.0052, 96)
  rim(m.dark, [ax, 0, 0.016], 0.0608, 0.0018, 96)
  rim(m.aluminum, [ax, 0, 0.0178], 0.0598, 0.0007, 96)
  disc(m.dark, [ax, 0, 0.012], 0.064, 0.004, 72)
  graphic('VDO • 80 mph', [ax, 0, 0.0143], 0.122, 0.122, speedo, true)
  const spindle = child(g, 'Magnetic speedometer spindle', ax, 0, 0.016)
  spindle.rotation.z = 2.28
  const hand = add(
    spindle,
    'Tapered pointer',
    new T.CylinderGeometry(0.00047, 0.00192, 0.055, 12),
    m.needle,
    0,
    0.0232,
  )
  hand.scale.z = 0.51
  disc(m.dark, [ax, 0, 0.0168], 0.009, 0.0034, 48)
  disc(m.aluminum, [ax, 0, 0.0186], 0.0084, 0.0017, 48, 0.0088)
  disc(m.ivory, [ax, 0, 0.0198], 0.0071, 0.0011, 48)
  rim(m.chrome, [ax, 0, 0.0201], 0.0076, 0.00069, 48)
  disc(m.aluminum, [ax, 0, 0.02036], 0.0011, 0.0005, 18)
  // Shallow domed, sealed lens. Keep the speed markings legible at grazing angles.
  const lens = new T.MeshPhysicalMaterial({
    color: 0x697d82,
    metalness: 0.18,
    roughness: 0.125,
    clearcoat: 0.86,
    transparent: true,
    opacity: 0.115,
    depthWrite: false,
  })
  const cover = oval(g, 'Convex gauge glass', lens, V(ax, 0, 0.0172), 0.0606, 0.0606, 0.0057, 64)
  cover.renderOrder = 1
  for (const [x, w] of [
    [-0.474, 0.137],
    [-0.143, 0.134],
  ]) {
    box(m.chrome, [x, 0, 0.0002], [w, 0.132, 0.013], 0.006)
    box(m.paint, [x, 0, 0.0039], [w - 0.006, 0.126, 0.0076], 0.003)
    for (let j = -6; j <= 6; j++) {
      const h = 0.107 - 0.023 * Math.pow(j / 6, 6)
      box(m.dark, [x + (w * j) / 15, 0, 0.0074], [0.0054, h, 0.002], 0.001)
      box(m.aluminum, [x + (w * j) / 15 - 0.0032, 0, 0.0082], [0.0014, h, 0.0016], 0.0006)
    }
    box(m.chrome, [x, -0.039, 0.009], [w - 0.001, 0.006, 0.004], 0.001)
  }
  box(m.chrome, [-0.143, 0.008, 0.012], [0.094, 0.068, 0.008], 0.004)
  graphic('Fuel level', [-0.143, 0.008, 0.0162], 0.086, 0.058, fuel)
  box(m.dark, [0.349, -0.01, -0.001], [0.395, 0.157, 0.007], 0.003)
  box(m.paint, [0.349, -0.01, 0.001], [0.389, 0.151, 0.009], 0.004)
  box(m.chrome, [0.349, -0.039, 0.006], [0.389, 0.007, 0.004], 0.001)
  disc(m.aluminum, [0.349, 0.025, 0.011], 0.018, 0.011)
  disc(m.ivory, [0.349, 0.025, 0.016], 0.014, 0.008)
  box(m.seal, [0.349, 0.025, 0.021], [0.002, 0.017, 0.0015])
  for (const s of [-1, 1]) {
    disc(m.chrome, [0.36 + s * 0.119, 0.094, -0.002], 0.018, 0.017)
    disc(m.ivory, [0.36 + s * 0.119, 0.094, 0.018], 0.011, 0.032)
  }
  tube(
    m.ivory,
    0.013,
    [
      [0.241, 0.094, 0.021],
      [0.252, 0.094, 0.038],
      [0.291, 0.094, 0.039],
      [0.424, 0.094, 0.039],
      [0.47, 0.094, 0.038],
      [0.479, 0.094, 0.021],
    ],
    20,
  )
  box(m.chrome, [0.033, 0.012, 0.002], [0.192, 0.071, 0.015], 0.006)
  box(m.black, [0.033, 0.012, 0.009], [0.177, 0.057, 0.005], 0.002)
  graphic('Blaupunkt • AM', [0.033, 0.023, 0.012], 0.119, 0.029, radio)
  for (const s of [-1, 1]) {
    disc(m.chrome, [0.033 + s * 0.074, 0.013, 0.016], 0.016, 0.012)
    disc(m.ivory, [0.033 + s * 0.074, 0.013, 0.024], 0.013, 0.012)
    rim(m.chrome, [0.033 + s * 0.074, 0.013, 0.0299], 0.0108, 0.00077)
    for (let i = 0; i < 26; i++) {
      const a = (TAU * i) / 26
      disc(
        m.ivory,
        [0.033 + s * 0.074 + 0.0126 * Math.cos(a), 0.013 + 0.0126 * Math.sin(a), 0.0244],
        0.0008,
        0.0106,
        6,
      )
    }
    disc(m.dark, [0.033 + s * 0.074, 0.013, 0.0301], 0.0036, 0.00045, 28)
  }
  for (let i = -2; i <= 2; i++) {
    const z = i === 0 ? 0.013 : 0.017
    box(m.ivory, [0.033 + i * 0.021, -0.003, z], [0.018, 0.012, 0.014], 0.0015)
    for (const y of [-0.005, -0.002])
      box(m.aluminum, [0.033 + i * 0.021, y, z + 0.0071], [0.014, 0.00048, 0.0007])
  }
  box(m.dark, [0.035, -0.085, -0.005], [0.14, 0.049, 0.014], 0.006)
  box(m.paint, [0.035, -0.084, -0.002], [0.135, 0.042, 0.013], 0.004)
  box(m.chrome, [0.035, -0.084, 0.008], [0.074, 0.008, 0.009], 0.002)
  for (const [i, x] of [-0.486, -0.384, -0.154, -0.072, 0.142].entries()) {
    if (i === 2) {
      disc(m.seal, [x, -0.091, 0.005], 0.019, 0.014)
      disc(m.chrome, [x, -0.091, 0.012], 0.017, 0.01, 40)
      disc(m.aluminum, [x, -0.091, 0.017], 0.013, 0.003, 40)
      box(m.black, [x, -0.091, 0.0185], [0.0025, 0.015, 0.0014])
      box(m.aluminum, [x, -0.091, 0.027], [0.0019, 0.0085, 0.018])
      box(m.blackRubber, [x, -0.091, 0.041], [0.0055, 0.021, 0.021], 0.0025)
      rim(m.chrome, [x, -0.102, 0.048], 0.0107, 0.0011).rotation.y = 0.63
      const tag = child(g, 'Ignition key fob', x, -0.138, 0.053)
      tag.rotation.set(0.11, -0.18, 0.097)
      const parts = tools(tag)
      parts.box(m.cover, [0, 0, 0], [0.025, 0.058, 0.005], 0.0025)
      parts.rim(m.aluminum, [0, 0.023, 0.002], 0.0028, 0.0007)
      parts.disc(m.chrome, [0, -0.007, 0.003], 0.009, 0.0014, 32)
      parts.graphic('Key medallion', [0, -0.007, 0.0039], 0.016, 0.016, badge, true)
      continue
    }
    disc(m.chrome, [x, -0.091, 0.005], 0.014, 0.017)
    disc(m.dark, [x, -0.091, 0.021], 0.006, 0.024)
    disc(i === 4 ? m.red : m.ivory, [x, -0.091, 0.036], 0.013, 0.014, 26, 0.008)
    disc(m.chrome, [x, -0.091, 0.043], 0.005, 0.002)
  }
  box(m.black, [0, -0.242, -0.163], [1.182, 0.259, 0.034], 0.014)
  // Optional period slatted parcel rack, mounted beneath the glovebox.
  const rack = tools(root)
  rack.box(m.blackRubber, [-0.433, 0.557, -0.269], [0.017, 0.017, 0.544], 0.007)
  rack.box(m.blackRubber, [-0.551, 0.552, -0.269], [0.013, 0.013, 0.544], 0.006)
  for (let i = 0; i < 18; i++) {
    rack.box(m.cord, [-0.492, 0.552, -0.016 - i * 0.03], [0.121, 0.006, 0.009], 0.002)
  }
  for (const z of [-0.536, -0.004]) {
    rack.tube(m.chrome, 0.005, [
      [-0.556, 0.552, z],
      [-0.441, 0.552, z],
      [-0.433, 0.568, z],
      [-0.525, 0.675, z],
    ])
  }
}
function wheel(root: Group, m: Finishes, merge: (g: Group) => void) {
  const column = child(root, 'Steering column', -0.211, 0.744, STEERING_AXIS)
  column.rotation.set(-0.397, PI / 2, 0, 'YXZ')
  const { disc, tube } = tools(column)
  disc(m.ivory, [0, 0, -0.211], 0.021, 0.359)
  disc(m.ivory, [0, 0, -0.06], 0.036, 0.058, 40, 0.026)
  disc(m.chrome, [0, 0, -0.037], 0.037, 0.004, 44)
  tube(
    m.chrome,
    0.0035,
    [
      [-0.023, 0, -0.07],
      [-0.085, 0.035, -0.069],
      [-0.155, 0.042, -0.061],
    ],
    12,
  )
  tube(
    m.ivory,
    0.008,
    [
      [-0.139, 0.041, -0.062],
      [-0.158, 0.042, -0.061],
      [-0.173, 0.042, -0.057],
    ],
    9,
  )
  const wheel = child(column, 'Steering wheel')
  const variants = {
    plain: child(wheel, 'Wolfsburg • ivory'),
    rally: child(wheel, 'Rally • walnut'),
    black: child(wheel, 'Black Edition • leather'),
  }
  for (const mode of ['plain', 'rally', 'black'] as const) {
    const g = variants[mode],
      stock = mode === 'plain',
      black = mode === 'black'
    const { box, disc, rim, graphic } = tools(g)
    const radius = stock ? 0.193 : 0.177
    rim(
      stock ? m.ivory : black ? m.leather : m.wood,
      [0, 0, 0.026],
      radius,
      stock ? 0.0105 : 0.0138,
      103,
    )
    if (stock) {
      rim(m.chrome, [0, 0, 0.045], 0.131, 0.0027, 82)
      for (const s of [-1, 1]) {
        const y = (x: number) => 0.017 * x
        const spoke = sweep(
          g,
          'Ivory spoke',
          m.ivory,
          0.012,
          (t) => V(s * t * 0.19, y(t), t * 0.028 - 0.011),
          16,
        )
        spoke.scale.y = 0.72
        tubeOn(g, m.chrome, 0.0034, [
          [0.031 * s, 0.001, 0.021],
          [0.099 * s, 0.009, 0.032],
          [0.13 * s, 0.012, 0.045],
        ])
        for (const f of [-1, 1]) {
          const trim = box(
            m.chrome,
            [0.178 * s, 0.019, 0.026 + f * 0.008],
            [0.037, 0.008, 0.006],
            0.003,
          )
          trim.rotation.y = 0
        }
      }
    } else {
      for (const angle of [-0.189, PI + 0.189, PI * 1.5]) {
        const spoke = child(g, 'Drilled arm')
        const { box, disc, rim } = tools(spoke)
        spoke.rotation.z = angle
        const arm = box(
          black ? m.black : m.aluminum,
          [0.092, 0, 0.008],
          [0.177, 0.032, 0.007],
          0.003,
        )
        arm.rotation.y = -0.208
        for (let i = 0; i < 3; i++) {
          const x = 0.065 + 0.031 * i,
            z = 0.009 + 0.205 * (x - 0.092),
            r = 0.0087 - i * 0.0009
          const port = disc(m.seal, [x, 0, z + 0.0026], r, 0.0019, 18)
          port.rotation.y = -0.208
          rim(black ? m.aluminum : m.chrome, [x, 0, z + 0.0038], r, 0.0011, 18).rotation.y = -0.208
        }
      }
      for (let i = 0, n = black ? 94 : 18; i < n; i++) {
        const t = (i * TAU) / n
        if (!black)
          disc(m.aluminum, [0.177 * Math.cos(t), 0.177 * Math.sin(t), 0.0401], 0.0021, 0.001, 10)
        else {
          const thread = box(
            m.accent,
            [0.167 * Math.cos(t), 0.167 * Math.sin(t), 0.035],
            [0.003, 0.006, 0.002],
          )
          thread.rotation.z = t - 0.333
        }
      }
      if (black) rimStripe(g, m.accent, 0.177)
    }
    disc(m.chrome, [0, 0, -0.005], 0.048, 0.028, 52, 0.036)
    disc(stock ? m.ivory : m.black, [0, 0, 0.011], 0.049, 0.026, 48, 0.048)
    rim(m.chrome, [0, 0, 0.023], 0.038, 0.0024, 46)
    if (!stock) {
      for (let i = 0; i < 6; i++)
        disc(
          m.aluminum,
          [0.043 * Math.cos((i * PI) / 3), 0.043 * Math.sin((i * PI) / 3), 0.024],
          0.0025,
          0.0025,
          6,
        )
    }
    graphic('Wolfsburg crest', [0, 0, 0.0247], 0.073, 0.073, badge, true)
    merge(g)
    g.userData.dynamic = true
  }
  return {
    setStyle: (s: Style) => {
      for (const [key, obj] of Object.entries(variants)) obj.visible = key === s
    },
    steer: (angle: number) => (wheel.rotation.z = angle),
  }
}
function tubeOn(g: Group, m: T.Material, r: number, pts: XYZ[]) {
  trace(
    g,
    m.name,
    m,
    r,
    pts.map((p) => V(...p)),
    8,
    false,
    12,
  )
}
function rimStripe(g: Group, m: T.Material, r: number) {
  sweep(
    g,
    'Index band',
    m,
    0.015,
    (t) => V(r * Math.sin((t - 0.5) * 0.067), r * Math.cos((t - 0.5) * 0.067), 0.026),
    9,
  )
}
function swatch(style: Style) {
  return tex(512, 512, (c) => {
    const blk = style === 'black',
      rally = style === 'rally'
    c.fillStyle = blk ? '#212123' : rally ? '#626460' : '#855139'
    c.fillRect(0, 0, 512, 512)
    if (blk) {
      for (const side of [1, -1]) {
        for (let i = -12; i <= 12; i++) {
          for (const [offset, col, width] of [
            [0, '#0a0a0b', 9],
            [3, '#3b3b3d', 2],
            [0, '#aa7242', 1.9],
          ] as const) {
            c.strokeStyle = col
            c.lineWidth = width
            c.setLineDash(width === 1.9 ? [5, 4] : [])
            c.beginPath()
            c.moveTo(i * 102 + offset, 0)
            c.lineTo(i * 102 + offset + side * 419, 512)
            c.stroke()
          }
        }
      }
      c.setLineDash([])
    } else if (rally) {
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 4 === 0 ? '#393f45' : '#545962'
        c.fillRect(i * 32, 0, 14, 512)
        c.fillStyle = 'rgba(30,31,33,.55)'
        c.fillRect(0, i * 32, 512, 13)
      }
      for (let i = 0; i < 4; i++) {
        c.fillStyle = 'rgba(187,32,21,.79)'
        c.fillRect(29 + i * 128, 0, 3, 512)
        c.fillStyle = 'rgba(215,213,198,.54)'
        c.fillRect(0, 29 + i * 128, 512, 3)
      }
    } else {
      // Perforated vinyl between nine longitudinal heat-welded flutes.
      for (let i = 0; i < 71; i++)
        for (let j = 0; j < 69; j++) {
          const x = i * 7.35 + (j % 2) * 3.675,
            y = 7.51 * j
          c.fillStyle = 'rgba(255,209,159,.21)'
          c.fillRect(x, y + 1, 1.8, 1.69)
          c.fillStyle = 'rgba(24,10,4,.76)'
          c.fillRect(x, y, 1.8, 1.75)
        }
      for (let i = 0; i <= 9; i++) {
        const x = (i * 512) / 9
        const shade = c.createLinearGradient(x - 23, 0, x + 23, 0)
        for (const [k, v] of [
          [0, 0],
          [0.39, 0.15],
          [0.5, 0.4],
          [0.59, 0.13],
          [1, 0],
        ])
          shade.addColorStop(k, 'rgba(24,11,4,' + v + ')')
        c.fillStyle = shade
        c.fillRect(x - 23, 0, 46, 512)
        c.fillStyle = 'rgba(217,166,115,.34)'
        for (let j = 0; j < 512; j += 6) c.fillRect(x + 2, j, 1, 3.5)
      }
    }
    c.fillStyle = '#0002'
    for (let y = 0; y < 512; y += 2) c.fillRect(y % 8, y, 512, 1)
    // Contact shadows where the insert meets the raised side bolsters.
    for (let j = 0; j < 4; j++) {
      const shade = c.createLinearGradient(0, 0, j % 2 ? 22 : 51, 0)
      shade.addColorStop(0, 'rgba(12,6,2,.55)')
      shade.addColorStop(0.35, 'rgba(12,6,2,.16)')
      shade.addColorStop(1, 'rgba(12,6,2,0)')
      c.fillStyle = shade
      c.fillRect(0, 0, 52, 512)
      c.translate(512, 0)
      c.rotate(PI / 2)
    }
  })
}
// Front and rear seat pads share tooling, with real seams and a shallow crown.
function upholstery(
  g: Group,
  m: Finishes,
  back: boolean,
  wide: boolean,
  height: number,
  width: number,
) {
  const cushion = wide ? 0.108 : 0.114
  const hw = width / 2,
    hh = height / 2
  add(g, 'Rounded seat edge', new RoundedBoxGeometry(width, height, cushion, 4, 0.049), m.cover)
  const seam: T.Vector3[] = []
  for (let i = 0; i < 4; i++) {
    const point = (t: number, k = i) => {
      const a = ((k + t) * PI) / 2
      const x = (k % 4 === 0 || k % 4 === 3 ? 1 : -1) * (hw - 0.049)
      const y = (k % 4 < 2 ? 1 : -1) * (hh - 0.049)
      return V(x + 0.026 * Math.cos(a), y + 0.026 * Math.sin(a), cushion / 2 - 0.007)
    }
    for (let j = 0; j < 8; j++) seam.push(point(j / 8))
    for (let j = 0; j < 16; j++) seam.push(point(1).lerp(point(0, i + 1), j / 16))
  }
  trace(g, 'Vinyl edge piping', m.cord, 0.0027, seam, 7, true, 160)
  const iw = hw - (wide ? 0.09 : 0.065),
    ih = hh - (back ? 0.054 : 0.042)
  patch(g, 'Pleated insert', m.center, wide ? 141 : 83, 24, (u, v) => {
    const x = u * 2 - 1,
      y = v * 2 - 1
    const pad = 0.009 + 0.004 * (1 - y * y) * (1 - x * x)
    const seam = 0.0054 * Math.cos(u * PI * (wide ? 17 : 9)) ** 6
    const folds = 0.0015 * Math.cos(48 * x + 6 * y) * Math.sin(7 * x + 16 * y) * Math.pow(y, 4)
    const d = cushion / 2 + pad - seam + folds
    return V(x * (iw - 0.009 * y ** 10), y * ih, d)
  })
  for (const s of [-1, 1]) {
    const part = (u: number, v: number) => {
      const y = 2 * v - 1
      const off = mix(iw - 0.009 * y ** 10, hw - 0.036, u)
      return V(s * off, y * ih, cushion / 2 + 0.005 + 0.008 * Math.sin(PI * u) - 0.007 * u)
    }
    patch(g, 'Side bolsters', m.cover, 9, 21, part)
    sweep(g, 'French seam', m.cover, 0.0028, (v) => part(0, v), 34)
    sweep(
      g,
      'Edge seam',
      m.cover,
      0.0023,
      (t) => V((2 * t - 1) * (iw - 0.008), s * ih, cushion / 2 + 0.0045),
      34,
    )
    patch(g, 'Seat trim', m.cover, 24, 6, (u, v) =>
      V((u * 2 - 1) * (iw - 0.009), s * (ih + 0.025 * v), cushion / 2 + 0.005 - 0.006 * v),
    )
  }
  if (back && !wide) {
    // Taper the shoulder of the low-back seats. Apply the same cut to the pads,
    // edge cords and the seams so they stay together along the curved corners.
    for (const mesh of g.children) {
      if (!(mesh instanceof T.Mesh)) continue
      const geom = mesh.geometry as T.BufferGeometry,
        p = geom.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i)
        const top = (y / hh + 1) * 0.5
        p.setXYZ(
          i,
          x * (1 - 0.124 * top ** 2),
          y - 0.026 * (x / hw) ** 4 * top ** 5,
          z + 0.0035 * (x / hw) ** 2 * (1 - 0.34 * top),
        )
      }
      geom.computeVertexNormals()
    }
  }
}
function seats(root: Group, m: Finishes) {
  const { box, disc, tube } = tools(root)
  const bolt = (x: number, y: number, z: number, r: number) =>
    disc(m.aluminum, [x, y, z], r, 0.014, 26)
  for (const side of [1, -1]) {
    const z = 0.296 * side
    // Upholstered quarter panels under the fixed side glass, with an ash receiver.
    box(m.cover, [0.588, 0.598, 0.55 * side], [0.414, 0.556, 0.025], 0.011)
    box(m.cover, [0.404, 0.598, 0.574 * side], [0.052, 0.555, 0.07], 0.01)
    box(m.cover, [0.588, 0.841, 0.572 * side], [0.414, 0.068, 0.058], 0.013)
    box(m.cord, [0.588, 0.796, 0.537 * side], [0.392, 0.004, 0.003], 0.001)
    for (let k = 0; k < 6; k++)
      box(m.cover, [0.588, 0.373 + k * 0.018, 0.537 * side], [0.392, 0.006, 0.005], 0.0025)
    box(m.chrome, [0.681, 0.711, 0.533 * side], [0.112, 0.058, 0.012], 0.005)
    box(m.black, [0.681, 0.711, 0.526 * side], [0.1, 0.049, 0.006], 0.002)
    box(m.aluminum, [0.681, 0.711, 0.523 * side], [0.097, 0.045, 0.006], 0.002)
    box(m.chrome, [0.681, 0.728, 0.518 * side], [0.084, 0.006, 0.011], 0.002)
    for (const s of [-1, 1]) {
      const zz = z + 0.171 * s
      box(m.dark, [0.207, 0.243, zz], [0.474, 0.025, 0.025], 0.006)
      tube(
        m.black,
        0.013,
        [
          [0.034, 0.357, zz],
          [0.015, 0.3, zz],
          [0.04, 0.263, zz],
          [0.398, 0.263, zz],
          [0.417, 0.283, zz],
          [0.385, 0.359, zz],
        ],
        18,
      )
      box(m.blackRubber, [0.197, 0.314, zz], [0.352, 0.073, 0.03], 0.009)
      box(m.aluminum, [0.421, 0.427, z + 0.212 * s], [0.038, 0.166, 0.008], 0.004, -0.249)
      bolt(0.407, 0.383, z + 0.212 * s, 0.023)
    }
    box(m.dark, [0.228, 0.345, z], [0.371, 0.04, 0.397], 0.011)
    const base = child(root, 'Seat cushion', 0.2, 0.389, z)
    base.rotation.set(-PI / 2, -PI / 2, 0.072, 'YZX')
    upholstery(base, m, false, false, 0.478, 0.441)
    const back = child(root, 'Low backrest', 0.457, 0.684, z)
    back.rotation.set(-0.166, -PI / 2, 0, 'YXZ')
    upholstery(back, m, true, false, 0.503, 0.438)
    box(m.aluminum, [0.194, 0.31, z + side * 0.208], [0.121, 0.013, 0.009], 0.004)
    box(m.ivory, [0.112, 0.31, z + side * 0.208], [0.062, 0.017, 0.018], 0.007)
    // Each lap belt lies across the cushion with an independent chrome latch.
    const belt = child(root, 'Lap belt', 0.264, 0.467, z - 0.088 * side)
    belt.rotation.y = -side * 0.38
    const latch = tools(belt)
    latch.box(m.belt, [0, 0, 0], [0.045, 0.004, 0.221], 0.001)
    patch(belt, 'Lap belt return', m.belt, 3, 20, (u, v) => {
      const a = (PI * v) / 2
      return V((u - 0.5) * 0.045, -0.089 * (1 - Math.cos(a)), -side * (0.104 + 0.061 * Math.sin(a)))
    })
    for (const edge of [-0.019, 0.019])
      latch.box(m.blackRubber, [edge, 0.002, 0.002], [0.0016, 0.0011, 0.202])
    latch.box(m.chrome, [0, 0.004, 0.074 * side], [0.057, 0.012, 0.048], 0.004)
    latch.box(m.dark, [0, 0.01, 0.074 * side], [0.046, 0.004, 0.031], 0.001)
    latch.box(m.aluminum, [0, 0.0125, 0.074 * side], [0.042, 0.003, 0.026], 0.001)
    for (const line of [-1, 0, 1])
      latch.box(m.chrome, [0, 0.0141, 0.074 * side + 0.004 * line], [0.03, 0.0007, 0.001])
  }
  box(m.carpet, [0.884, 0.326, 0], [0.459, 0.227, 1.01], 0.026)
  const bench = child(root, 'Rear bench', 0.843, 0.424)
  bench.rotation.set(-PI / 2, -PI / 2, 0, 'YXZ')
  upholstery(bench, m, false, true, 0.452, 1.038)
  const rear = child(root, 'Rear backrest', 1.034, 0.702)
  rear.rotation.set(-0.222, -PI / 2, 0, 'YXZ')
  upholstery(rear, m, true, true, 0.474, 1.032)
  box(m.carpet, [1.224, 0.769, 0], [0.232, 0.042, 0.947], 0.019)
  patch(root, 'Parcel shelf', m.carpet, 40, 12, (u, v) => {
    const t = 2 * u - 1
    return V(
      mix(1.055, 1.391, v),
      0.883 + v * v * (0.236 - 0.081 * t * t),
      t * mix(0.531, 0.487, v),
    )
  })
}
function controls(root: Group, m: Finishes) {
  const { tube, box, disc } = tools(root)
  box(m.carpet, [0.091, 0.219, 0], [1.406, 0.026, 1.16], 0.008)
  box(m.carpet, [0.097, 0.256, 0], [1.382, 0.099, 0.137], 0.039)
  const backing = m.carpet.clone()
  backing.name = 'Toe board • felt'
  backing.color.setHex(0x363331)
  backing.map = tex(512, 256, (c) => {
    const p = c.createImageData(512, 256)
    let seed = 755
    for (let i = 0; i < 512 * 256; i++) {
      const x = (i % 512) / 512,
        y = Math.floor(i / 512) / 256
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      const ambient = 0.45 + 0.55 * Math.sin(PI * y) ** 0.7 * Math.sin(PI * x) ** 0.4
      const g = (153 + (seed / 4294967296) * 102) * ambient
      p.data.set([g, g, g, 255], i * 4)
    }
    c.putImageData(p, 0, 0)
  })
  box(backing, [-0.575, 0.432, 0], [0.058, 0.408, 1.153], 0.019, 0.191)
  for (const s of [1, -1]) {
    tube(m.belt, 0.004, [
      [-0.519, 0.244, 0.103 * s],
      [-0.545, 0.386, 0.103 * s],
      [-0.577, 0.593, 0.103 * s],
    ])
    const stop = child(root, 'Carpet fixing', -0.545, 0.41, 0.492 * s)
    stop.rotation.set(-0.19, PI / 2, 0, 'YXZ')
    tools(stop).disc(m.black, [0, 0, 0], 0.011, 0.011, 24)
    tools(stop).disc(m.aluminum, [0, 0, 0.006], 0.005, 0.001, 12)
    tools(stop).box(m.seal, [0, 0, 0.0067], [0.001, 0.007, 0.0008])
    box(m.blackRubber, [-0.226, 0.234, 0.316 * s], [0.515, 0.008, 0.433], 0.004)
    for (let i = -11; i <= 11; i++)
      box(m.black, [-0.222, 0.239, 0.316 * s + 0.018 * i], [0.441, 0.004, 0.006], 0.002)
  }
  for (const [i, z] of [0.416, 0.295, 0.191].entries()) {
    const x = i === 2 ? -0.418 : -0.456
    tube(m.dark, 0.009, [
      [x + 0.056, 0.226, z],
      [x + 0.018, 0.264, z],
      [x, 0.305, z],
    ])
    const h = i === 2 ? 0.133 : 0.062
    const center: XYZ = [x, 0.301, z]
    box(m.blackRubber, center, [0.021, h, 0.063], 0.009, -0.423)
    for (let j = -3; j <= 3; j++)
      box(m.dark, [x + 0.012, 0.295, z + 0.007 * j], [0.004, h - 0.011, 0.003], 0.001, -0.423)
  }
  const gear = child(root, 'Four speed gear selector', -0.112, 0.296)
  for (let i = 0; i < 5; i++) {
    const r = 0.047 - i * 0.006
    tools(gear).disc(m.black, [0, i * 0.013 + 0.015, 0], r, 0.013, 28, r * 0.766).rotation.x =
      -PI / 2
  }
  tube(m.chrome, 0.0075, [
    [-0.112, 0.362, 0],
    [-0.12, 0.432, 0],
    [-0.099, 0.518, 0],
    [-0.077, 0.567, 0],
  ])
  oval(root, 'Gearknob', m.shifter, V(-0.077, 0.578, 0), 0.029, 0.029, 0.029, 30)
  const shift = child(root, 'Shift pattern', -0.0634, 0.6048)
  shift.rotation.set(-1.102, PI / 2, 0, 'YXZ')
  tools(shift).disc(m.chrome, [0, 0, -0.0045], 0.019, 0.008)
  tools(shift).graphic(
    'Shift pattern',
    [0, 0, 0],
    0.036,
    0.036,
    (c) => {
      const { text, path } = pen(c)
      c.fillStyle = '#282728'
      c.fillRect(0, 0, 1024, 1024)
      path(
        [
          [370, 296],
          [370, 702],
        ],
        37,
        CREAM,
      )
      path(
        [
          [699, 296],
          [699, 702],
        ],
        37,
        CREAM,
      )
      path(
        [
          [133, 700],
          [133, 500],
          [699, 500],
        ],
        37,
        CREAM,
      )
      for (const [t, x, y] of [
        ['1', 370, 194],
        ['2', 370, 810],
        ['3', 699, 194],
        ['4', 699, 810],
        ['R', 132, 747],
      ] as const)
        text(t, x, y, 178, CREAM)
    },
    true,
  )
  box(m.blackRubber, [0.276, 0.308, 0], [0.183, 0.027, 0.063], 0.007)
  tube(m.aluminum, 0.011, [
    [0.364, 0.323, 0],
    [0.241, 0.353, 0],
    [0.093, 0.38, 0],
  ])
  box(m.black, [0.137, 0.376, 0], [0.137, 0.029, 0.031], 0.013, -0.179)
  box(m.chrome, [0.066, 0.388, 0], [0.015, 0.014, 0.014], 0.006, -0.179)
  for (const s of [-1, 1]) {
    disc(m.ivory, [0.269, 0.336, 0.048 * s], 0.014, 0.009)
    tube(m.aluminum, 0.0045, [
      [0.268, 0.336, 0.048 * s],
      [0.194, 0.357, 0.048 * s],
    ])
    box(m.ivory, [0.188, 0.358, 0.048 * s], [0.026, 0.013, 0.015], 0.006, -0.219)
  }
  // Mirror and two hinged visors tucked just below the front roof.
  const mirror = child(root, 'Rear-view mirror', -0.382, 1.281)
  const mirrorParts = tools(mirror)
  mirrorParts.box(m.ivory, [0.005, 0.102, 0], [0.046, 0.019, 0.066], 0.009, 0.5)
  mirrorParts.tube(m.chrome, 0.01, [
    [0.005, 0.103, 0],
    [0, 0.068, 0],
    [0.042, 0.046, 0],
    [0.057, 0.002, 0],
  ])
  const glass = named('Mirror silvering', 0x768591, 0.721, 0.11)
  const frame = child(mirror, 'Cabin mirror', 0.074, 0.002, 0)
  frame.rotation.y = -0.165
  tools(frame).box(m.ivory, [0, 0, 0], [0.026, 0.069, 0.202], 0.013)
  tools(frame).box(glass, [0.011, 0, 0], [0.009, 0.057, 0.185], 0.004)
  for (const s of [-1, 1]) {
    box(m.ivory, [-0.369, 1.331, s * 0.315], [0.041, 0.014, 0.349], 0.006)
    box(m.lining, [-0.298, 1.346, s * 0.314], [0.154, 0.018, 0.337], 0.009, 0.255)
    tube(m.chrome, 0.006, [
      [-0.385, 1.36, s * 0.47],
      [-0.388, 1.326, s * 0.47],
      [-0.37, 1.332, s * 0.477],
      [-0.34, 1.338, s * 0.478],
    ])
  }
}
function additions(g: Group, m: Finishes, mode: Style) {
  const { box, disc, graphic, rim } = tools(g)
  if (mode === 'rally') {
    // Pair of stopwatches and period mechanical rally counter.
    box(m.black, [0, 0, 0], [0.256, 0.122, 0.024], 0.009)
    for (const s of [-1, 1]) {
      const cx = 0.076 * s
      disc(m.aluminum, [cx, 0, 0.022], 0.041, 0.021, 40)
      rim(m.chrome, [cx, 0, 0.033], 0.039, 0.0033)
      graphic(
        'Rally chronometer',
        [cx, 0, 0.0337],
        0.073,
        0.073,
        (c) => {
          const { text, arc, path } = pen(c)
          c.fillStyle = s === 1 ? '#f6ead3' : '#1a1918'
          const ink = s === 1 ? '#1a1918' : CREAM
          c.fillRect(0, 0, 1024, 1024)
          c.translate(512, 512)
          for (let i = 0; i < 60; i++) {
            const t = (i / 60) * TAU,
              r = i % 5 === 0 ? 420 : 453
            path(
              [
                [r * Math.sin(t), -r * Math.cos(t)],
                [485 * Math.sin(t), -485 * Math.cos(t)],
              ],
              i % 5 === 0 ? 11 : 6,
              ink,
            )
            if (i % 5 === 0) text(String(i || 60), 345 * Math.sin(t), -345 * Math.cos(t), 77, ink)
          }
          text('HEUER', 0, -172, 77, ink)
          c.rotate(0.692 + s)
          path(
            [
              [0, -427],
              [0, 106],
            ],
            22,
            '#e23317',
          )
          arc(0, 0, 47, 0, ink, true)
        },
        true,
      )
      disc(m.chrome, [cx, 0.043, 0.024], 0.008, 0.012).rotation.x = -PI / 2
    }
    box(m.aluminum, [0, 0, 0.016], [0.046, 0.072, 0.01], 0.002)
    graphic('Distance counter', [0, 0, 0.022], 0.043, 0.067, (c) => {
      const { text } = pen(c)
      c.fillStyle = '#282522'
      c.fillRect(0, 0, 1024, 1024)
      text('TRIP', 512, 174, 214, CREAM)
      text('01967', 512, 447, 267, CREAM)
      text('VEEDER', 512, 797, 152, CREAM)
    })
  } else {
    box(m.black, [0, 0, 0.001], [0.117, 0.054, 0.022], 0.009)
    graphic('Edition plate', [0, 0, 0.013], 0.103, 0.038, (c) => {
      const { text, path } = pen(c)
      c.fillStyle = '#101010'
      c.fillRect(0, 0, 1024, 1024)
      path(
        [
          [42, 92],
          [982, 92],
          [982, 932],
          [42, 932],
          [42, 92],
        ],
        11,
        '#df8631',
      )
      c.scale(1, 2.5)
      text('B L A C K', 512, 126, 138, '#ff9835')
      text('E D I T I O N', 512, 270, 91, CREAM)
    })
  }
}
export function createCabin(body: Group, f: Finish, merge: (g: Group) => void) {
  const m = materials(f)
  const cabin = child(body, 'Type 1 • cabin')
  dash(cabin, m)
  controls(cabin, m)
  seats(cabin, m)
  const steering = wheel(cabin, m, merge)
  const rally = child(cabin, 'Rally timing equipment', -0.445, 0.766, -0.362)
  const black = child(cabin, 'Black Edition medallion', -0.462, 0.766, -0.437)
  for (const [g, style] of [
    [rally, 'rally'],
    [black, 'black'],
  ] as const) {
    g.rotation.set(-0.129, PI / 2, 0, 'YXZ')
    additions(g, m, style)
    merge(g)
    g.userData.dynamic = true
  }
  const fabrics = { plain: swatch('plain'), rally: swatch('rally'), black: swatch('black') }
  function setStyle(style: Style) {
    const night = style === 'black',
      sport = style === 'rally'
    m.paint.color.copy(f.paint.color)
    m.cover.color.setHex(night ? 0x171719 : sport ? 0x393c40 : 0x693924)
    m.cord.color.setHex(night ? 0xa16737 : sport ? 0x928b7d : 0xad9373)
    m.carpet.color.setHex(night ? 0x181617 : sport ? 0x303439 : 0x493a33)
    m.shifter.color.setHex(night ? 0x2b292a : sport ? 0x813e22 : 0xc5b797)
    m.ivory.color.setHex(night ? 0x252326 : sport ? 0xb5ae9d : 0xcabda2)
    m.lining.color.setHex(night ? 0x16171c : 0xc6bda9)
    m.center.map = fabrics[style]
    m.center.color.setHex(0xffffff)
    m.center.needsUpdate = true
    rally.visible = sport
    black.visible = night
    steering.setStyle(style)
  }
  setStyle('plain')
  merge(cabin)
  return { setStyle, steer: steering.steer }
}
