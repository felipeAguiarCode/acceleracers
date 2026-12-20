import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, patch, PI, sweep, tex, trace, V, type Finish } from './geometry'

function duffelPatch() {
  const m = mat(0xffffff, 0.02, 0.73)
  m.name = 'NISMO • woven label'
  m.map = tex(896, 256, (c) => {
    c.fillStyle = '#151721'
    c.fillRect(0, 0, 896, 256)
    c.strokeStyle = '#9399a5'
    c.lineWidth = 2
    c.setLineDash([8, 5])
    c.strokeRect(6, 6, 884, 244)
    c.fillStyle = '#f4f5f6'
    c.fill(
      new Path2D(
        'M43 163V44H167L202 76V163H157V87L145 79H88V163Z M231 44H279V163H231Z M311 163V130H423V118H340L308 92V68L337 44H468V76H355V87H439L469 110V141L441 163Z M499 163V44H652L684 74V163H641V86L634 77H613V163H570V77H544V163Z',
      ),
    )
    c.strokeStyle = '#ff2242'
    c.setLineDash([])
    c.lineWidth = 38
    c.beginPath()
    c.ellipse(783, 103, 55, 52, 0, 0, 2 * PI)
    c.stroke()
    c.fillStyle = '#f2f3f6'
    c.font = '700 34px Arial'
    c.textAlign = 'center'
    c.fillText('N I S S A N     M O T O R S P O R T S', 448, 224, 804)
  })
  return m
}

function rescuePatch() {
  const m = mat(0xffffff, 0.12, 0.51)
  m.name = 'Road kit • Nissan'
  m.map = tex(512, 310, (c) => {
    c.fillStyle = '#db1824'
    c.fillRect(0, 0, 512, 310)
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = 'bold 76px Arial'
    c.fillText('NISSAN', 256, 83)
    c.fillRect(40, 103, 432, 5)
    c.fill(new Path2D('M40 251L106 132L172 251Z M106 173L76 230H136Z'), 'evenodd')
    c.font = '900 40px Arial'
    c.fillText('ROAD KIT', 323, 184)
    c.font = 'bold 24px monospace'
    c.fillText('R32  •  09/91', 323, 232)
    c.fillRect(40, 274, 432, 3)
  })
  return m
}

function makeBag(parent: T.Group, f: Finish) {
  const g = new T.Group()
  g.name = 'NISMO • weekend bag'
  g.position.set(1.868, 0.559, 0.123)
  g.rotation.y = -0.041
  parent.add(g)
  const cloth = mat(0x222631, 0.027, 0.93)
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
  const red = mat(0xcf1021, 0.08, 0.62),
    strap = mat(0x333744, 0.046, 0.88),
    thread = mat(0x8b8e94, 0.08, 0.74)
  red.name = 'NISMO • red piping'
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
  patch(g, 'NISMO • side', panel, 39, 12, (u, v) =>
    skin(
      Math.asin(Math.sign(v - 0.5) * Math.abs((v - 0.5) * 0.6) ** (1 / 0.54)),
      mix(0.125, -0.125, u),
      0.002,
    ),
  )
  patch(g, 'NISMO • top', panel, 36, 14, (u, v) =>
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
  g.position.set(1.842, 0.495, -0.366)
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

export function createLuggage(body: T.Group, f: Finish): void {
  makeBag(body, f)
  makeKit(body, f)
}
