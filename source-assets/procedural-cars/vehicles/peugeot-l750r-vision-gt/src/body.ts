import * as T from 'three'
import type { Style } from './car'
import { V, PI, mat, Finish, mix, patch, sweep, oval, add } from './geometry'
import { facets, hinge, label } from './surfaces'
import { NOSE, FIRE, SCREEN, HOOP, AFT, topY, side, upper, center, rad, shoulderZ } from './profile'
import { createGraphics, Graphics } from './graphics'
import { createMotors } from './electric'

const SEAM = 0.436
const SPLIT = 0.818
function hull(g: T.Group, bonnet: T.Group, lid: T.Group, f: Finish, s: number, art: Graphics) {
  const bay = (a: number, b: number, c: number, d: number) => (u: number, v: number) =>
    upper(mix(a, b, u), mix(c, d, v), s)
  // Keep the graphics continuous over panel boundaries even when the panels move.
  art.skin(g, 'hood', s, 32, 25, bay(NOSE, FIRE, 0, SEAM))
  art.skin(bonnet, 'hood', s, 84, 27, bay(FIRE, SCREEN, 0, SEAM))
  art.skin(g, 'hood', s, 128, 33, bay(NOSE, SCREEN, SEAM, SPLIT))
  art.skin(g, 'wing', s, 174, 37, bay(SCREEN, AFT, SEAM, SPLIT))
  art.skin(g, 'wing', s, 274, 23, bay(NOSE, AFT, SPLIT, 1))
  patch(lid, 'Engine cowling', f.paint, 84, 32, bay(HOOP, AFT, 0, SEAM), s > 0)
  // Sample arch angles at equal angular distances, so the return at the
  // bottom of each arch is as smooth as its crown.
  const front = -1.47,
    rear = 1.47
  const spans = [
    [NOSE, front - rad(front)],
    [front - rad(front), front + rad(front)],
    [front + rad(front), rear - rad(rear)],
    [rear - rad(rear), rear + rad(rear)],
    [rear + rad(rear), AFT],
  ]
  spans.forEach(([a, b], i) => {
    const x = (u: number) => mix(a, b, i % 2 === 1 ? (1 - Math.cos(PI * u)) * 0.5 : u)
    const flank = (u: number, v: number) => side(x(u), v, s)
    const n = i === 2 ? 162 : i % 2 === 1 ? 118 : 45
    art.skin(g, 'wing', s, n, 18, flank)
    patch(g, 'Lower return', f.carbon, n, 9, (u, t) => {
      const p = flank(u, 1)
      const z = mix(Math.abs(p.z), i % 2 === 1 ? 0.668 : 0.51, t)
      return V(p.x, p.y - 0.014 * Math.sin(PI * t) - t * (i % 2 === 1 ? 0.009 : 0.024), s * z)
    })
    if (i % 2 === 1) {
      const axle = i === 1 ? front : rear
      const rim = (u: number, t: number) => {
        const angle = PI * (1 - u),
          r = rad(axle) - t * 0.008,
          px = axle + Math.cos(angle) * r
        return V(px, center(axle) + Math.sin(angle) * r, s * (shoulderZ(px) + 0.008 - 0.065 * t))
      }
      patch(g, 'Inner arch', f.seal, 120, 4, rim)
      sweep(g, 'Fender gasket', f.dark, 0.0047, (t) => rim(t, 0.053), 105)
    }
  })
  for (const [node, a, b] of [
    [bonnet, FIRE, SCREEN],
    [lid, HOOP, AFT],
  ] as const) {
    const surface = bay(a, b, 0, SEAM)
    const under = (u: number, v: number) => surface(u, v).add(V(0, -0.01, 0))
    patch(node, 'Panel backing', f.carbon, 62, 25, under, s < 0)
    for (const t of [0, 1]) {
      patch(node, 'Closing edge', f.dark, 30, 2, (u, v) => surface(t, u).lerp(under(t, u), v))
      sweep(node, 'Shut line', f.seal, 0.0028, (u) => surface(t, u), 38)
    }
    sweep(node, 'Shut line', f.dark, 0.0033, (u) => surface(u, 1), 80)
    patch(node, 'Side return', f.dark, 78, 2, (u, v) => surface(u, 1).lerp(under(u, 1), v))
    sweep(g, 'Tub flange', f.dark, 0.014, (u) => under(u, 1).add(V(0, -0.009, s * 0.004)), 78)
  }
  // Service latches, scuttle brake vents, and hand-formed pressure strakes.
  const latch = (x: number, t: number) => {
    const p = upper(x, t, s)
    const tilt = Math.atan2(upper(x + 0.005, t, s).y - p.y, 0.005)
    const lock = add(
      bonnet,
      'Lid fastener',
      new T.BoxGeometry(0.099, 0.009, 0.023),
      f.dark,
      p.x,
      p.y,
      p.z,
    )
    lock.rotation.z = tilt
    const line = add(
      bonnet,
      'Release',
      new T.BoxGeometry(0.055, 0.004, 0.011),
      f.orange,
      p.x,
      p.y + 0.006,
      p.z,
    )
    line.rotation.z = tilt
    oval(
      bonnet,
      'Stud',
      f.chrome,
      p.clone().add(V(0.033, 0.007 + 0.034 * Math.sin(tilt), 0)),
      0.006,
      0.003,
      0.006,
      10,
    )
  }
  latch(-1.739, 0.239)
  for (const x of [-0.718, 0.652, 1.076, 1.954]) {
    const p = upper(x, 0.47, s)
    oval(g, 'Captive fastener', f.dark, p, 0.0085, 0.0035, 0.0085, 12)
    oval(g, 'Fastener insert', f.chrome, p.add(V(0, 0.003, 0)), 0.004, 0.002, 0.004, 10)
  }
  const duct = (u: number, v: number, d = 0) => {
    const x = mix(-1.291, -0.824, u)
    const t = 0.46 + 0.104 * v * (0.85 + 0.15 * Math.sin(u * PI)) + 0.019 * u
    return upper(x, t, s).add(V(0, 0.003 + d, 0))
  }
  patch(g, 'Recessed cooling vent', f.seal, 40, 12, (u, v) => duct(u, v))
  for (let i = 0; i < 6; i++)
    patch(g, 'Gills', f.carbon, 8, 12, (u, v) =>
      duct((i + 0.089 + u * 0.684) / 6, v, 0.0015 + 0.008 * (1 - u) * Math.sin(PI * v)),
    )
  const slot = (u: number, v: number, d = 0) => {
    const x = mix(-1.171, -0.523, u) + 0.171 * v
    const t = 0.778 + 0.184 * v * (1 - u) ** 1.31
    const p = upper(x, t, s)
    return p.add(V(0, 0.003 + d, s * (0.003 + 0.007 * v)))
  }
  patch(g, 'Extractor', f.seal, 65, 8, (u, v) => slot(u, v))
  patch(g, 'Extractor • rim', f.carbon, 52, 5, (u, v) => slot(u, 0.22 * v, 0.002 * (1 - u)))
  sweep(g, 'Extractor • lip', f.paint, 0.005, (u) => slot(u, 0, 0.001), 55)
}
function skirts(g: T.Group, f: Finish, s: number) {
  const { beam, quad, point } = facets(g, s)
  quad(f.dark, [-1.866, 0.135, 0], [1.934, 0.135, 0], [1.934, 0.112, 0.674], [-1.866, 0.112, 0.674])
  quad(
    f.carbon,
    [-1.866, 0.071, 0],
    [1.934, 0.071, 0],
    [1.934, 0.077, 0.683],
    [-1.866, 0.077, 0.683],
  )
  for (const x of [-1.47, 1.47]) {
    for (const sign of [-1, 1]) {
      beam(f.carbon, [x + 0.253 * sign, 0.227, 0.458], [x, 0.254, 0.845], 0.024)
      beam(f.dark, [x + 0.211 * sign, 0.39, 0.475], [x, 0.452, 0.851], 0.024)
    }
    beam(f.seal, [x, center(x), 0.428], [x, center(x), 0.869], 0.04)
  }
  const lip = (u: number, t: number) => {
    const x = mix(-1.097, 1.095, u)
    return V(
      x,
      0.072 + 0.033 * Math.sin(t * PI) * 0.37 + 0.018 * (1 - t),
      s * mix(0.44, 1.054 - 0.029 * Math.sin(PI * u), t),
    )
  }
  patch(g, 'Side step', f.carbon, 53, 9, lip)
  patch(g, 'Chine • skirt', f.dark, 63, 4, (u, t) => lip(u, 1).add(V(0, -0.023 * t, 0)))
  const flank = (u: number, t: number) => {
    const x = mix(-1.064, 1.05, u)
    return side(x, 1, s)
      .lerp(V(x, 0.086, s * 0.672), t)
      .add(V(0, 0, -s * 0.135 * Math.sin(PI * t)))
  }
  patch(g, 'Side blade • tunnel', f.dark, 86, 8, flank)
  sweep(g, 'Sill', f.carbon, 0.006, (u) => lip(u, 1), 72)
  const sponsor = label('Peugeot • rocker', 768, 144, (c) => {
    c.fillStyle = '#e5e8ef'
    c.font = 'bold 88px Arial'
    c.fillText('PEUGEOT', 19, 90, 450)
    c.fillStyle = '#e21a2f'
    c.font = 'italic 900 74px Arial'
    c.fillText('SPORT', 481, 90, 266)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#2054c8', '#fafafa', '#e00023'][i]
      c.fillRect(19 + 245 * i, 107, 235, 8)
    }
  })
  const board = (u: number, v: number) =>
    point([
      mix(-1.002, -0.685, s > 0 ? u : 1 - u),
      0.091 + 0.065 * v,
      0.992 - 0.048 * u * v - 0.016 * u,
    ])
  patch(g, 'Marking', sponsor, 24, 6, (u, v) => board(u, v).add(V(0, 0, s * 0.002)))
  patch(g, 'End plate', f.carbon, 24, 6, board)
  for (const [a, b, c, d] of [
    [FIRE, SCREEN, 0.465, 0.539],
    [SCREEN, HOOP, 0.362, 0.722],
    [HOOP, AFT, 0.432, 0.546],
  ]) {
    patch(g, 'Carbon tub', f.carbon, 57, 12, (u, v) => {
      const x = mix(a, b, u),
        p = upper(x, SEAM, s)
      const z = c + (a === SCREEN ? -0.077 * (2 * u - 1) ** 4 : 0)
      return V(x, mix(0.114, Math.min(p.y - 0.008, d), v), s * z)
    })
    patch(g, 'Tub frame', f.dark, 54, 13, (u, v) => {
      const x = mix(a, b, u),
        p = upper(x, SEAM, s)
      const z = c + (a === SCREEN ? -0.077 * (2 * u - 1) ** 4 : 0)
      return p.add(V(0, -0.004, 0)).lerp(V(x, Math.min(p.y - 0.008, d), s * z), v)
    })
  }
  for (const [x, h] of [
    [FIRE, 0.526],
    [SCREEN, 0.784],
    [HOOP, 1.013],
    [AFT, 0.731],
  ]) {
    quad(f.dark, [x, 0.115, 0], [x, 0.115, 0.453], [x, Math.min(h, 0.737), 0.441], [x, h, 0])
  }
}
function capsule(g: T.Group, cab: T.Group, f: Finish, s: number) {
  const shape = (u: number, v: number) => upper(mix(SCREEN, HOOP, u), v, s)
  const pane = f.glass.clone()
  pane.name = 'Peugeot • canopy'
  pane.color.setHex(0x0e1b29)
  pane.roughness = 0.125
  pane.opacity = 0.731
  pane.metalness = 0.221
  const trim = mat(0x0c0e13, 0.33, 0.26)
  const roof = (v: number) => 0.596 + 0.061 * v * v
  const leading = (v: number) => 0.035 + 0.072 * v * v
  const screen = (u: number, v: number) => shape(mix(leading(v), roof(v), u), v * 0.318)
  const glass = patch(cab, 'Windscreen', pane, 54, 33, screen, s > 0)
  glass.renderOrder = 1
  for (const i of [0, 1]) {
    sweep(cab, 'Windshield seal', trim, 0.005, (t) => screen(i, t), 44)
    patch(
      cab,
      'Framing',
      f.paint,
      34,
      26,
      (u, v) => shape(i === 0 ? mix(0, leading(v), u) : mix(roof(v), 1, u), v * 0.318),
      s > 0,
    )
  }
  const lateral = (u: number, v: number) => {
    const low = 0.377 - 0.009 * Math.sin(v * PI)
    const a = mix(0.169, 0.412, v),
      b = mix(0.953, 0.551, v * v)
    return shape(mix(a, b, u), mix(0.427, low, v))
  }
  const window = patch(cab, 'Greenhouse', pane, 58, 18, lateral, s > 0)
  window.renderOrder = 1
  const band = (u: number, v: number) => shape(u, mix(0.318, SEAM, v))
  // Join the swept edges of the quarter windows to the painted halo.
  const inner = (u: number) => lateral(u, 1)
  patch(
    cab,
    'Canopy upper arch',
    f.paint,
    64,
    13,
    (u, v) => shape(mix(0.412, 0.551, u), mix(0.318, 0.377, v)),
    s > 0,
  )
  for (const i of [0, 1]) {
    patch(
      cab,
      'A-pillar',
      f.paint,
      46,
      24,
      (u, v) => {
        const a = i === 0 ? mix(0.169, 0.412, v) : mix(0.953, 0.551, v * v)
        const t = mix(0.427, 0.377 - 0.009 * Math.sin(v * PI), v)
        return shape(mix(i, a, u), t)
      },
      i === 0 ? s > 0 : s < 0,
    )
    patch(
      cab,
      'Roof band',
      f.paint,
      32,
      21,
      (u, v) => shape(mix(i, i === 0 ? 0.412 : 0.551, u), mix(0.318, 0.377, v)),
      s > 0,
    )
    sweep(cab, 'Quarter glass weatherstrip', trim, 0.005, (v) => lateral(i, v), 36)
  }
  sweep(cab, 'Arch', f.dark, 0.004, inner, 29)
  patch(cab, 'Lower rail', f.paint, 43, 4, (u, v) => shape(u, mix(0.427, SEAM, v)), s > 0)
  sweep(cab, 'Door reveal', f.seal, 0.004, (u) => band(u, 1), 64)
  sweep(cab, 'Pillar', trim, 0.005, (u) => screen(u, 1), 55)
  sweep(cab, 'Header', f.seal, 0.0035, (t) => shape(1, t * SEAM), 41)
  sweep(g, 'Door jamb', f.carbon, 0.012, (u) => band(u, 1).add(V(0, -0.01, 0)), 56)
  const { beam } = facets(g, s)
  beam(f.dark, [0.773, 0.75, 0.215], [0.803, 0.913, 0.256], 0.024)
  beam(f.chrome, [0.744, 0.599, 0.245], [0.773, 0.75, 0.215], 0.011)
  return [glass, window]
}
function airbox(cab: T.Group, rear: T.Group, f: Finish) {
  const banner = label('Peugeot • sun strip', 1024, 160, (c) => {
    c.fillStyle = '#f7f9fd'
    c.textAlign = 'center'
    c.font = '500 108px Arial'
    c.fillText('P E U G E O T', 512, 123, 978)
  })
  patch(cab, 'Sun strip', banner, 64, 10, (u, v) => {
    const t = u - 0.5
    return upper(mix(0.063, 0.125, v) + 0.057 * t * t, Math.abs(t) * 0.956, Math.sign(t)).add(
      V(0, 0.004, 0),
    )
  })
  const dark = mat(0x111319, 0.227, 0.31)
  for (const s of [-1, 1]) {
    const duct = (x: number, t: number) => {
      const q = 1 - (x - 0.669) / 0.84
      const z = (0.143 + 0.055 * q) * t * q ** 0.332
      const y = topY(x) + (0.061 + 0.004 * q - 0.022 * t ** 4) * q
      return V(x, y, s * z)
    }
    for (const [node, a, b] of [
      [cab, 0.669, HOOP],
      [rear, HOOP, 1.491],
    ] as const) {
      const air = (u: number, v: number) => duct(mix(a, b, u), v)
      patch(node, 'Roof intake', f.paint, 55, 14, air, s > 0)
      patch(node, 'Intake • side', f.dark, 48, 4, (u, v) =>
        air(u, 1).lerp(upper(mix(a, b, u), Math.abs(air(u, 1).z), s), v),
      )
    }
    patch(cab, 'Snorkel', dark, 24, 5, (u, v) => duct(0.669, u).lerp(upper(0.669, u * 0.205, s), v))
    sweep(cab, 'Scoop edge', f.paint, 0.005, (u) => duct(0.669, u), 28)
    const fn = (u: number, v: number, off = 0) =>
      upper(mix(1.194, 1.882, u), mix(0.208, 0.37, v), s).add(V(0, 0.0027 + off, 0))
    patch(rear, 'Power vent', f.seal, 46, 12, (u, v) => fn(u, v))
    for (let j = 0; j < 10; j++)
      patch(rear, 'Shutter', f.carbon, 7, 13, (u, v) =>
        fn((j + 0.07 + u * 0.762) / 10, v, 0.002 + 0.011 * (1 - u) * Math.sin(PI * v)),
      )
  }
  const { beam } = facets(rear, 1)
  beam(dark, [1.307, topY(1.307), 0], [1.377, topY(1.307) + 0.078, 0], 0.004, 0.0017)
}
export function createBody(g: T.Group, car: T.Group, f: Finish) {
  const hood = hinge(car, 'FrontCover', FIRE, 0.557)
  const lid = hinge(car, 'RearCover', HOOP, 1.05)
  const cab = hinge(car, 'Canopy', HOOP, 1.05)
  const art = createGraphics(f)
  const glass: T.Mesh[] = []
  for (const s of [-1, 1]) {
    hull(g, hood.skin, lid.skin, f, s, art)
    skirts(g, f, s)
    glass.push(...capsule(g, cab.skin, f, s))
  }
  airbox(cab.skin, lid.skin, f)
  const y = topY(-1.231)
  const { beam } = facets(hood.skin, 1)
  beam(f.seal, [-1.231, y - 0.003, 0], [-1.231, y + 0.028, 0], 0.015, 0.01)
  beam(f.dark, [-1.231, y + 0.024, 0], [-1.229, y + 0.097, 0], 0.005, 0.003)
  sweep(hood.skin, 'Spine', f.dark, 0.0022, (t) => upper(mix(FIRE, SCREEN, t), 0, 1), 64)
  createMotors(g, f)
  return {
    setStyle: (mode: Style) => art.setStyle(mode),
    openFront: (t: number) => {
      hood.axis.rotation.z = 1.189 * t
    },
    openEngine: (t: number) => {
      lid.axis.rotation.z = 1.26 * t
    },
    openCockpit: (t: number) => {
      cab.axis.rotation.z = -1.07 * t
    },
    setScreen: (show: boolean) => glass.forEach((w) => (w.visible = show)),
  }
}
