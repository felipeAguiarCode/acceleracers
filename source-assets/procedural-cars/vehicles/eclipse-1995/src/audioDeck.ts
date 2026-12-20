import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, patch, PI, sweep, tex, trace, V, type Finish, type XYZ } from './geometry'

function duffelPatch() {
  const m = mat(0xffffff, 0.02, 0.73)
  m.name = 'DSM • woven label'
  m.map = tex(896, 256, (c) => {
    c.fillStyle = '#151721'
    c.fillRect(0, 0, 896, 256)
    c.strokeStyle = '#9399a5'
    c.lineWidth = 2
    c.setLineDash([8, 5])
    c.strokeRect(6, 6, 884, 244)
    c.fillStyle = '#f54c52'
    c.font = 'italic 900 135px Arial,sans-serif'
    c.textAlign = 'center'
    c.fillText('MITSUBISHI', 448, 157, 703)
    c.fillStyle = '#f3f7f9'
    c.font = 'bold 38px Arial,sans-serif'
    c.fillText('M O T O R S P O R T', 448, 221, 811)
  })
  return m
}

function rescuePatch() {
  const m = mat(0xffffff, 0.12, 0.51)
  m.name = 'Road kit • Eclipse'
  m.map = tex(512, 310, (c) => {
    c.fillStyle = '#db1824'
    c.fillRect(0, 0, 512, 310)
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = 'bold 76px Arial'
    c.fillText('MITSUBISHI', 256, 83)
    c.fillRect(40, 103, 432, 5)
    c.fill(new Path2D('M40 251L106 132L172 251Z M106 173L76 230H136Z'), 'evenodd')
    c.font = '900 40px Arial'
    c.fillText('ROAD KIT', 323, 184)
    c.font = 'bold 24px monospace'
    c.fillText('DSM  •  1995', 323, 232)
    c.fillRect(40, 274, 432, 3)
  })
  return m
}

function makeBag(parent: T.Group, f: Finish) {
  const g = new T.Group()
  g.name = 'DSM • weekend bag'
  g.position.set(1.381, 0.664, 0.141)
  g.rotation.y = -0.041
  parent.add(g)
  const cloth = mat(0x35374b, 0.027, 0.93)
  cloth.name = 'Ballistic nylon'
  const weave = tex(96, 96, (c) => {
    c.fillStyle = '#d7dbe4'
    c.fillRect(0, 0, 96, 96)
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 24; j++) {
        c.fillStyle = (i + j) % 2 === 0 ? '#a4acbc' : '#ffffff'
        c.fillRect(i * 4, j * 4, 3, 4)
      }
  })
  weave.wrapS = weave.wrapT = T.RepeatWrapping
  weave.repeat.set(12, 7)
  cloth.map = weave
  const red = mat(0xe8222c, 0.08, 0.62),
    strap = mat(0x333744, 0.046, 0.88),
    thread = mat(0x8b8e94, 0.08, 0.74)
  red.name = 'DSM • red piping'
  strap.name = 'Seatbelt webbing'
  const panel = duffelPatch()
  const power = (n: number) => Math.sign(n) * Math.abs(n) ** 0.54
  // A soft, slightly flattened section with indentations where the two
  // webbing bands cinch the fabric, and rolled seams on the end pockets.
  const skin = (angle: number, z: number, extra = 0) => {
    const end = Math.abs(z)
    const cinch = 0.006 * Math.exp(-(((end - 0.173) / 0.026) ** 2))
    const crease = 0.0019 * Math.sin(74 * z + Math.cos(3 * angle) * 2.31) * Math.sin(4 * angle) ** 2
    const inset = cinch + Math.max(0, end - 0.252) ** 2 * 11.5 + crease
    const x = (0.154 - inset + extra) * power(Math.cos(angle))
    const y = (0.134 - inset + extra) * power(Math.sin(angle))
    return V(x, y, z)
  }
  patch(g, 'Duffle', cloth, 96, 88, (u, v) => skin(2 * PI * u, mix(-0.305, 0.305, v)))
  for (const s of [-1, 1]) {
    const outline = (u: number) => skin(2 * PI * u, 0.305 * s)
    patch(g, 'End panel', cloth, 96, 7, (u, v) => outline(u).lerp(V(0, 0, s * 0.315), v))
    for (const t of [0.258, 0.297])
      sweep(
        g,
        'Binding',
        t === 0.258 ? red : strap,
        0.003,
        (u) => skin(2 * PI * u, s * t, 0.002),
        84,
      )
    patch(g, 'Waist belt', strap, 80, 8, (u, v) => skin(2 * PI * u, s * (0.153 + 0.04 * v), 0.002))
    for (const t of [0.157, 0.189])
      sweep(g, 'Seam', thread, 0.00061, (u) => skin(2 * PI * u, s * t, 0.004), 74)
  }
  // Wrap a red heritage stripe around the lower half of both faces.
  for (const sign of [-1, 1]) {
    const stripe = (u: number, v: number) =>
      skin((sign < 0 ? PI : 0) + sign * mix(-0.489, -0.237, v), 0.6 * u - 0.3, 0.0046)
    patch(g, 'Ribbon', red, 72, 8, stripe)
    sweep(g, 'Ribbon stitch', thread, 0.0011, (u) => stripe(u, 1))
    // Two handles lean inwards above the zipper. Each has a rolled grip.
    const handle = new T.CatmullRomCurve3([
      V(sign * 0.143, 0.054, 0.173),
      V(sign * 0.127, 0.114, 0.172),
      V(sign * 0.069, 0.161, 0.153),
      V(sign * 0.019, 0.191, 0.085),
      V(sign * 0.016, 0.195, 0),
      V(sign * 0.019, 0.191, -0.085),
      V(sign * 0.069, 0.161, -0.153),
      V(sign * 0.127, 0.114, -0.172),
      V(sign * 0.143, 0.054, -0.173),
    ])
    const at = (u: number, v: number) => {
      const p = handle.getPoint(u)
      const t = handle.getTangent(u)
      return p.addScaledVector(V(0, -t.z, t.y).normalize(), 0.031 * (v - 0.5))
    }
    patch(g, 'Loop', strap, 56, 6, at)
    for (const edge of [0.06, 0.94])
      sweep(g, 'Contrast stitch', thread, 0.00082, (u) => at(u, edge))
    sweep(g, 'Carry grip', f.dark, 0.017, (u) => handle.getPoint(0.371 + 0.258 * u))
  }
  // Top and forward embroidered badges face a viewer standing behind the car.
  patch(g, 'DSM • side', panel, 39, 12, (u, v) =>
    skin(
      Math.asin(Math.sign(v - 0.5) * Math.abs((v - 0.5) * 0.6) ** (1 / 0.54)),
      mix(0.125, -0.125, u),
      0.002,
    ),
  )
  patch(g, 'DSM • top', panel, 36, 14, (u, v) =>
    skin(PI * 0.5 - Math.asin((0.774 - 0.491 * v) ** (1 / 0.54)), mix(0.123, -0.123, u), 0.003),
  )
  for (const i of [-1, 1])
    sweep(
      g,
      'Zipper rail',
      f.seal,
      0.0032,
      (t) => skin(PI * 0.5 + i * 0.002, 0.544 * t - 0.272, 0.001),
      72,
    )
  for (let i = 0; i < 53; i++) {
    const t = skin(PI * 0.5, (i - 26) * 0.01, 0.003)
    add(g, 'Teeth', new T.BoxGeometry(0.006, 0.0024, 0.004), thread, ...t.toArray())
  }
  for (const i of [-1, 1]) {
    const slider = skin(PI * 0.5, 0.214 + i * 0.011, 0.006)
    add(
      g,
      'Slider',
      new RoundedBoxGeometry(0.018, 0.008, 0.02, 1, 0.003),
      f.chrome,
      ...slider.toArray(),
    )
    const end = slider.clone().add(V(0.034, 0, i * 0.015))
    trace(
      g,
      'Zip pull',
      f.chrome,
      0.0018,
      [slider, end.clone().add(V(0, 0, 0.005)), end.clone().add(V(0, 0, -0.005)), slider],
      5,
      false,
      13,
    )
  }
}
function makeKit(parent: T.Group, f: Finish) {
  const g = new T.Group()
  g.position.set(1.408, 0.6, -0.313)
  g.rotation.y = 0.097
  parent.add(g)
  const plastic = mat(0x252832, 0.041, 0.61),
    latch = mat(0x555967, 0.33, 0.37)
  plastic.name = 'Road kit • ribbed shell'
  for (const s of [-1, 1]) {
    add(g, 'Case', new RoundedBoxGeometry(0.294, 0.07, 0.254, 3, 0.015), plastic, 0, s * 0.035)
    add(
      g,
      'Lock',
      new RoundedBoxGeometry(0.024, 0.064, 0.035, 1, 0.005),
      latch,
      0.148,
      0.003,
      s * 0.089,
    )
    add(g, 'Latch', new T.BoxGeometry(0.008, 0.016, 0.027), f.chrome, 0.161, 0.013, s * 0.089)
    for (let i = 0; i < 4; i++) {
      add(
        g,
        'Flute',
        new RoundedBoxGeometry(0.012, 0.012, 0.213, 1, 0.006),
        plastic,
        s * (0.073 + 0.016 * i),
        0.069,
      )
    }
  }
  add(g, 'Seal', new RoundedBoxGeometry(0.295, 0.009, 0.256, 1, 0.004), f.seal)
  patch(g, 'Kit label', rescuePatch(), 2, 2, (u, v) => V(0.054 - 0.108 * v, 0.071, 0.09 - 0.18 * u))
  trace(
    g,
    'Grip',
    f.dark,
    0.012,
    [
      V(0.143, 0, 0.065),
      V(0.191, 0, 0.05),
      V(0.195, 0, 0),
      V(0.191, 0, -0.05),
      V(0.143, 0, -0.065),
    ],
    8,
  )
}

import type { Style } from './car'
export function createAudioDeck(body: T.Group, f: Finish) {
  const luggage = new T.Group()
  luggage.name = 'Travel kit'
  luggage.userData.dynamic = true
  body.add(luggage)
  const carpet = mat(0x2d3035, 0.064, 0.86)
  carpet.name = 'DSM • cargo floor'
  add(
    body,
    'Hatch floor',
    new RoundedBoxGeometry(0.972, 0.048, 1.278, 2, 0.019),
    carpet,
    1.378,
    0.506,
    0,
  )
  add(
    body,
    'Seat partition',
    new RoundedBoxGeometry(0.071, 0.415, 1.174, 2, 0.015),
    f.dark,
    0.932,
    0.564,
    0,
  )
  add(
    body,
    'Rear lip',
    new RoundedBoxGeometry(0.047, 0.339, 1.236, 2, 0.01),
    f.dark,
    1.836,
    0.683,
    0,
  )
  for (const z of [-1, 1])
    add(
      body,
      'Floor surround',
      new RoundedBoxGeometry(0.888, 0.212, 0.121, 2, 0.02),
      f.dark,
      1.383,
      0.602,
      z * 0.624,
    )
  makeBag(luggage, f)
  makeKit(luggage, f)
  const rack = new T.Group()
  rack.name = 'Audio rack'
  body.add(rack)
  const carbon = mat(0x393c42, 0.28, 0.36)
  carbon.name = 'Audio • carbon deck'
  carbon.map = tex(128, 128, (c) => {
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        c.fillStyle = ['#82838a', '#a5a6a9', '#ecebf2', '#d9d9da'][(x + y) % 4]
        c.fillRect(x * 4, y * 4, 4, 4)
      }
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
  carbon.map.repeat.set(6, 5)
  const cone = mat(0x4c5057, 0.42, 0.44),
    alloy = mat(0x9b9ca7, 0.78, 0.28)
  cone.name = 'Audio • cone'
  alloy.name = 'Audio • machined lip'
  const nylon = mat(0x151518, 0.01, 0.68)
  nylon.name = 'Audio • rubber suspension'
  const power = mat(0xaf0009, 0.15, 0.31)
  power.name = 'Audio • positive lead'
  const amp = mat(0x505158, 0.76, 0.25)
  amp.name = 'Audio • amplifier'
  const box = (name: string, m: T.Material, dim: XYZ, p: XYZ, r = 0.005) =>
    add(rack, name, new RoundedBoxGeometry(...dim, 2, r), m, ...p)

  rack.userData.dynamic = true
  box('Sound box', f.seal, [0.801, 0.047, 1.112], [1.365, 0.552, 0])
  box('Carbon panel', carbon, [0.804, 0.021, 1.108], [1.365, 0.578, 0])
  const label = (text: string, width: number, height: number, x: number, y: number) => {
    const ink = mat(0xffffff, 0.31, 0.32)
    ink.name = 'Audio • ' + text
    ink.map = tex(1024, 192, (c) => {
      c.fillStyle = '#e5e7ec'
      c.font = 'italic 900 143px Arial,sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, 512, 103, 900)
      c.fillStyle = '#cd2732'
      c.fillRect(460, 174, 104, 10)
    })
    ink.alphaTest = 0.45
    add(
      rack,
      text,
      new T.PlaneGeometry(width, height).rotateY(PI / 2).rotateZ(PI / 2),
      ink,
      x,
      y,
      0,
    )
  }
  // Section curves include the depressed cone, compliant surround and outer ring.
  function driver(x: number, z: number, scale: number) {
    const g = new T.Group()
    g.name = scale === 1 ? 'Subwoofer' : 'Tweeter'
    rack.add(g)
    g.position.set(x, 0.588, z)
    g.scale.setScalar(scale)
    const section = (name: string, m: T.Material, points: number[][]) => {
      const geometry = new T.LatheGeometry(
        points.map(([r, y]) => new T.Vector2(r, y)),
        64,
      )
      add(g, name, geometry, m)
    }
    section('Gasket', f.seal, [
      [0.205, -0.003],
      [0.205, 0.005],
      [0.201, 0.009],
      [0.182, 0.011],
      [0.162, 0.015],
      [0.159, 0.006],
    ])
    section('Basket', f.paint, [
      [0.202, 0.003],
      [0.2, 0.011],
      [0.196, 0.015],
      [0.176, 0.015],
      [0.17, 0.012],
      [0.169, 0.005],
    ])
    section('Rim', alloy, [
      [0.199, 0.009],
      [0.198, 0.014],
      [0.194, 0.017],
      [0.192, 0.017],
      [0.192, 0.014],
    ])
    section('Inner rim', alloy, [
      [0.176, 0.009],
      [0.173, 0.016],
      [0.169, 0.016],
      [0.168, 0.009],
    ])
    section('Surround', nylon, [
      [0.17, 0.006],
      [0.17, 0.012],
      [0.165, 0.021],
      [0.16, 0.025],
      [0.153, 0.026],
      [0.146, 0.023],
      [0.14, 0.016],
      [0.138, 0.011],
    ])
    section('Diaphragm', cone, [
      [0.14, 0.014],
      [0.132, 0.014],
      [0.083, 0.006],
      [0.055, 0.002],
      [0.033, 0.001],
    ])
    section('Dust cap', f.dark, [
      [0.054, 0.002],
      [0.051, 0.008],
      [0.039, 0.015],
      [0.022, 0.02],
      [0.001, 0.023],
    ])
    section('Cap edge', alloy, [
      [0.06, 0.003],
      [0.059, 0.005],
      [0.056, 0.005],
      [0.055, 0.003],
    ])
    for (let j = 0; j < 10; j++) {
      const angle = (j * PI) / 5,
        px = 0.184 * Math.cos(angle),
        pz = 0.184 * Math.sin(angle)
      add(g, 'Bolts', new T.CylinderGeometry(0.0055, 0.006, 0.003, 10), f.seal, px, 0.015, pz)
      add(g, 'Socket', new T.CylinderGeometry(0.0032, 0.0032, 0.002, 6), f.chrome, px, 0.017, pz)
    }
  }
  const blue = mat(0x0457cd, 0.367, 0.19)
  blue.name = 'NOS • blue cylinders'
  const letters = mat(0xffffff, 0.14, 0.36)
  letters.name = 'NOS • decals'
  letters.map = tex(1024, 496, (c) => {
    c.fillStyle = '#f8f8f7'
    c.fillRect(0, 0, 1024, 496)
    c.fillStyle = '#ed480b'
    c.fillRect(12, 12, 1000, 472)
    c.fillStyle = '#fff'
    c.font = 'italic 900 342px Arial'
    c.textAlign = 'center'
    c.fillText('NOS', 495, 301, 943)
    c.fillRect(106, 330, 817, 9)
    c.font = 'bold 70px Arial'
    c.fillText('NITROUS OXIDE SYSTEMS', 512, 431, 904)
  })
  for (const s of [-1, 1]) {
    driver(1.192, 0.368 * s, 0.814)
    driver(1.472, 0.414 * s, 0.415)
    box('Crossover', amp, [0.108, 0.031, 0.089], [1.478, 0.604, s * 0.286])
    for (let i = -4; i <= 4; i++)
      box('Trim', alloy, [0.003, 0.004, 0.076], [1.478 + 0.011 * i, 0.62, s * 0.286], 0.001)
    const x = 1.356,
      y = 0.694,
      z = 0.111 * s
    const g = new T.Group()
    g.name = s > 0 ? 'NOS left' : 'NOS right'
    g.position.set(x, y, z)
    rack.add(g)
    add(
      g,
      'Nitrous bottle',
      new T.LatheGeometry(
        [
          [0.001, -0.268],
          [0.037, -0.259],
          [0.064, -0.249],
          [0.081, -0.224],
          [0.086, -0.202],
          [0.086, 0.195],
          [0.078, 0.215],
          [0.061, 0.23],
          [0.024, 0.255],
          [0.02, 0.275],
          [0.001, 0.276],
        ].map(([r, t]) => new T.Vector2(r, t)),
        54,
      ).rotateZ(PI / 2),
      blue,
    )
    patch(g, 'NOS label', letters, 22, 10, (u, v) =>
      V(
        0.008 - 0.153 * v,
        0.087 * Math.cos((0.5 - u) * 1.918),
        0.087 * Math.sin((0.5 - u) * 1.918),
      ),
    )
    for (const k of [-1, 1]) {
      const tx = k * 0.162
      add(
        g,
        'Stainless clamps',
        new T.CylinderGeometry(0.089, 0.089, 0.027, 42, 1, true).rotateZ(PI / 2),
        alloy,
        tx,
      )
      box('Rail', nylon, [0.041, 0.028, 0.188], [x + tx, y - 0.097, z], 0.006)
    }
    add(
      g,
      'Brass valve',
      new RoundedBoxGeometry(0.044, 0.045, 0.034, 2, 0.004),
      alloy,
      -0.289,
      0.018,
      0,
    )
    add(g, 'Valve wheel', new T.CylinderGeometry(0.031, 0.031, 0.012, 21), power, -0.289, 0.049, 0)
    trace(g, 'Delivery hose', f.seal, 0.008, [
      V(-0.31, 0.015, 0),
      V(-0.35, 0.015, 0.024 * s),
      V(-0.345, 0.02, 0.065 * s),
      V(-0.28, -0.014, 0.102 * s),
      V(-0.24, -0.113, 0.111 * s),
    ])
  }
  box('Power amplifier', amp, [0.154, 0.043, 0.623], [1.676, 0.611, 0])
  for (const s of [-1, 1])
    for (let i = 0; i < 11; i++)
      box(
        'Amplifier fin',
        alloy,
        [0.13, 0.011, 0.003],
        [1.676, 0.634, s * (0.194 + 0.009 * i)],
        0.001,
      )
  box('Logo panel', f.dark, [0.136, 0.008, 0.326], [1.676, 0.634, 0])
  label('JENSEN', 0.264, 0.061, 1.676, 0.639)
  const apply = (style: Style) => {
    rack.visible = style === 'brian'
    luggage.visible = !rack.visible
  }
  apply('plain')
  return apply
}
