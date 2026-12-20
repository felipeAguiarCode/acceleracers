import * as T from 'three'
import {
  add,
  mat,
  smooth,
  PI,
  trace,
  oval,
  mix,
  patch,
  sweep,
  V,
  bell,
  haloTexture,
  tex,
  type Finish,
} from './geometry'
import { crown, skin, FRONT, point } from './body'
import type { Style } from './car'
import { redH } from './tail'
import { windshield } from './canopy'

// EK9 kouki. The hood starts with a short, nearly horizontal shutline at the
// grille, then sweeps up and back over the reflector bowls at the corners.
function face(a: number, t: number, d = 0) {
  const sn = Math.sin(a),
    q = Math.abs(sn),
    c = Math.cos(a)
  const sweepback = smooth(0.5, 0.826, q)
  const h = 0.106 + 0.081 * sweepback - 0.024 * smooth(0.894, 1, q)
  const y = 0.51 + t * h
  const W = skin(FRONT, 0.51 + 0.163 * t)
  const x = FRONT - (0.351 - 0.04 * t - 0.028 * t * sweepback + 0.008 * Math.sin(t * PI)) * c
  return V(x + d * (1 - q * 0.6), y, sn * (W - d * 0.81))
}
const INNER = (v: number) => 0.491 + 0.157 * v + 0.036 * v ** 6 + 0.058 * (1 - v) ** 11
const OUTER = (v: number) => 1.421 - 0.128 * v ** 6 - 0.119 * (1 - v) ** 10
const W = skin(FRONT, 0.673)
const EDGE = 0.661
const JOINT = Math.asin(EDGE / W)
function hood(u: number, v: number) {
  const a = Math.asin((u * EDGE) / W)
  const front = face(a, 1)
  const end = V(-0.92 + 0.136 * u * u, 0.797 + 0.014 * u * u, u * 0.65)
  const p = front.lerp(end, v)
  // A shallow central crown with two crisp highlights tracing the edges of the bonnet.
  const b = Math.sin(PI * v)
  p.y +=
    b * (0.04 - 0.012 * u * u + 0.009 * bell(Math.abs(u), 0.582 + 0.244 * v, 0.045)) +
    0.0065 * Math.sin(2 * PI * v)
  p.z += 0.008 * u * b
  return p
}
function wingTop(s: number, u: number, v: number) {
  const inner = hood(s, v)
  const v0 = 0.046
  const outer =
    v < v0
      ? point(FRONT, mix(0.673, 0.694, v / v0), s)
      : crown(mix(FRONT, -0.71, (v - v0) / (1 - v0)), s)
  const pos = inner.clone().lerp(outer, u)
  const start = face(s * mix(JOINT, PI / 2, u), 1)
  const offset = start.sub(hood(s, 0).lerp(face((s * PI) / 2, 1), u))
  pos.addScaledVector(offset, (1 - v) ** 2)
  pos.y += Math.sin(PI * u) * (0.017 * Math.sin(v * PI) + 0.007 * smooth(0, 0.22, v) * (1 - v))
  return pos
}
function apron(body: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    patch(body, 'Front wing', f.paint, 36, 129, (u, v) => wingTop(s, u, v), s < 0)
    const edge = (v: number) => hood(s, v)
    sweep(body, 'Hood gap', f.seal, 0.0024, edge, 83)
    patch(body, 'Fender flange', f.paint, 65, 12, (u, v) => {
      const p = edge(u)
      p.z -= s * 0.056 * v
      p.y -= 0.016 * smooth(0, 0.34, v) + 0.026 * v * v
      return p
    })
    patch(body, 'Inner fender', f.dark, 51, 7, (u, v) =>
      edge(u).add(V(0, -0.042 - 0.24 * v, -0.056 * s)),
    )
    patch(body, 'Cowl side', f.paint, 29, 7, (u, v) =>
      wingTop(s, u, 1).lerp(windshield(s * mix(0.65 / 0.76, 1, u), 0), v),
    )
    for (let n = 1; n < 6; n++)
      oval(
        body,
        'Fender bolt',
        f.chrome,
        edge(n / 6).add(V(0, -0.02, -s * 0.02)),
        0.008,
        0.005,
        0.008,
        12,
      )
  }
  patch(body, 'Air plenum', f.dark, 66, 8, (u, v) =>
    hood(2 * u - 1, 1).lerp(windshield(((2 * u - 1) * 0.65) / 0.76, 0), v),
  )
  patch(body, 'Bulkhead', f.seal, 56, 5, (u, v) => hood(2 * u - 1, 1).add(V(0.004, -v * 0.342, 0)))
  for (let i = 0; i < 49; i++)
    sweep(
      body,
      'Vent slot',
      f.seal,
      0.0035,
      (t) =>
        hood((i - 24) * 0.032, 1).lerp(
          windshield(((i - 24) * 0.032 * 0.65) / 0.76, 0),
          0.23 + t * 0.51,
        ),
      5,
    )
  add(body, 'Radiator closing panel', new T.BoxGeometry(0.087, 0.183, 1.01), f.seal, -1.974, 0.467)
}
function createLid(car: T.Group, f: Finish) {
  const pivot = new T.Group(),
    panel = new T.Group()
  pivot.name = 'Hood'
  panel.name = 'Hood skin'
  pivot.position.set(-0.811, 0.796, 0)
  panel.position.copy(pivot.position).negate()
  pivot.add(panel)
  car.add(pivot)
  patch(panel, 'Hood skin', f.paint, 105, 74, (u, v) => hood(2 * u - 1, v))
  const liner = mat(0x22252b, 0.11, 0.72)
  liner.name = 'Underhood lining'
  patch(
    panel,
    'Pressed inner panel',
    f.paint,
    65,
    44,
    (u, v) => hood(2 * u - 1, v).add(V(0, -0.009, 0)),
    true,
  )
  for (const s of [-1, 1]) {
    patch(panel, 'Side hem', f.paint, 56, 3, (u, v) => hood(s, u).add(V(0, -0.009 * v, 0)))
    for (const v of [0, 1])
      patch(panel, 'Hood return', f.paint, 57, 3, (u, t) => hood(s * u, v).add(V(0, -0.009 * t, 0)))
    sweep(panel, 'Inner rib', f.paint, 0.013, (u) =>
      hood(0.927 * s, 0.067 + 0.894 * u).add(V(0, -0.018, 0)),
    )
    sweep(panel, 'Bracing', f.paint, 0.012, (u) =>
      hood(s * (0.84 - u * 0.755), 0.12 + u * 0.767).add(V(0, -0.022, 0)),
    )
    sweep(panel, 'Hinge arm', f.dark, 0.012, (u) =>
      hood(s * 0.812, 0.858 + u * 0.142).add(V(0, -0.026, 0)),
    )
    for (const v of [0.887, 0.938])
      oval(
        panel,
        'Hinge bolt',
        f.chrome,
        hood(s * 0.812, v).add(V(0, -0.039, 0)),
        0.009,
        0.006,
        0.009,
        12,
      )
    patch(panel, 'Side stiffener', liner, 20, 20, (u, v) =>
      hood(s * (0.85 - u * 0.26), 0.659 + 0.243 * v).add(V(0, -0.011, 0)),
    )
    oval(
      panel,
      'Washer nozzle',
      f.seal,
      hood(s * 0.596, 0.835).add(V(0, 0.002, 0)),
      0.011,
      0.0054,
      0.0074,
      16,
    )
  }
  for (const v of [0.066, 0.946])
    sweep(panel, 'Stiffening rib', f.paint, 0.014, (t) =>
      hood(0.927 * (2 * t - 1), v).add(V(0, -0.022, 0)),
    )
  trace(panel, 'Striker loop', f.chrome, 0.005, [
    V(-1.974, 0.609, -0.021),
    V(-1.974, 0.566, -0.021),
    V(-1.974, 0.566, 0.021),
    V(-1.974, 0.609, 0.021),
  ])
  sweep(panel, 'Hood leading gap', f.seal, 0.003, (u) => hood(u * 2 - 1, 0))
  const badge = redH()
  patch(panel, 'Front Honda emblem', badge, 24, 18, (u, v) =>
    hood((u - 0.5) * 0.128, 0.016 + 0.065 * v).add(V(-0.0015, 0.003, 0)),
  )
  const competition = new T.Group()
  competition.name = 'EK9 • competition catches'
  competition.userData.dynamic = true
  panel.add(competition)
  for (const side of [1, -1]) {
    const base = hood(side * 0.794, 0.194)
    const pin = new T.Group()
    competition.add(pin)
    pin.position.copy(base)
    pin.rotation.z = 0.244
    pin.rotation.x = -0.035 * side
    for (const [m, r, h, y] of [
      [f.seal, 0.031, 0.006, 0.002],
      [f.chrome, 0.026, 0.004, 0.006],
      [f.dark, 0.007, 0.013, 0.012],
    ] as const) {
      add(pin, 'Flush hood catch', new T.CylinderGeometry(r, r, h, 24), m, 0, y, 0)
    }
    trace(pin, 'Fastener clip', f.chrome, 0.0017, [
      V(-0.029, 0.014, 0),
      V(0.018, 0.014, 0),
      V(0.029, 0.014, 0.008),
      V(0.021, 0.014, 0.014),
      V(0.003, 0.014, 0.009),
      V(-0.015, 0.014, 0.012),
    ])
  }
  const setStyle = (style: Style) => {
    competition.visible = style !== 'plain'
  }
  const stay = add(car, 'FrontStay', new T.CylinderGeometry(0.004, 0.004, 1, 14), f.dark)
  const root = V(-1.896, 0.566, -0.551)
  const mount = hood(-0.794, 0.324).add(V(0, -0.014, 0))
  oval(panel, 'Prop socket', f.seal, mount, 0.016, 0.009, 0.016, 16)
  add(car, 'Prop bracket', new T.BoxGeometry(0.033, 0.053, 0.076), f.dark, -1.895, 0.542, -0.528)
  oval(car, 'Stay pin', f.chrome, root, 0.009, 0.009, 0.012, 16)

  const offset = mount
    .clone()
    .sub(pivot.position)
    .applyAxisAngle(V(0, 0, 1), -1.11)
    .add(pivot.position)
    .sub(root)
  // A rigid stay lies across the radiator until the hood clears the engine.
  stay.scale.y = offset.length()
  const direction = offset.normalize()
  const start = V(0, 0, 1)
  const axis = start.clone().cross(direction).normalize()
  const theta = start.angleTo(direction)
  const openHood = (t: number) => {
    const a = -1.11 * t
    pivot.rotation.z = a
    const unit = start.clone().applyAxisAngle(axis, smooth(0.72, 1, t) * theta)
    stay.position.copy(root).addScaledVector(unit, stay.scale.y / 2)
    stay.quaternion.setFromUnitVectors(V(0, 1, 0), unit)
  }
  return { openHood, setStyle }
}
function grille(body: T.Group, f: Finish) {
  const frame = (u: number, v: number, depth = 0) => face((u * 2 - 1) * INNER(v), v, depth)
  const slot = (v: number) => 0.387 + 0.071 * v - 0.039 * (1 - v) ** 7 - 0.021 * v ** 10
  const throat = (u: number, v: number, d = 0) => face((2 * u - 1) * slot(v), 0.152 + 0.717 * v, d)
  patch(body, 'Grille lower bezel', f.paint, 67, 8, (u, v) => frame(u, 0.152 * v))
  patch(body, 'Grille upper bezel', f.paint, 67, 8, (u, v) => frame(u, 0.869 + 0.131 * v))
  const mesh = mat(0xffffff, 0.24, 0.39)
  mesh.name = 'EK9 • diamond grille'
  mesh.map = tex(1536, 192, (c) => {
    c.fillStyle = '#040508'
    c.fillRect(0, 0, 1536, 192)
    for (const dir of [-1, 1]) {
      for (let i = -200; i < 1760; i += 35) {
        c.beginPath()
        c.moveTo(i, 0)
        c.lineTo(i + dir * 192, 192)
        c.strokeStyle = '#151920'
        c.lineWidth = 5
        c.stroke()
        c.strokeStyle = '#525565'
        c.lineWidth = 2
        c.stroke()
      }
    }
  })
  patch(body, 'Mesh grille', mesh, 81, 21, (u, v) => throat(u, v, 0.033))
  for (const s of [-1, 1]) {
    patch(body, 'Grille shoulder', f.paint, 23, 34, (u, v) => {
      const t = 0.152 + 0.717 * v
      return face(s * mix(slot(v), INNER(t), u), t)
    })
    patch(body, 'Bevel end', f.paint, 13, 26, (u, v) => throat(s > 0 ? 1 : 0, v, 0.034 * u))
    for (const j of [0, 1]) {
      sweep(body, 'Upper grille seam', f.seal, 0.002, (t) =>
        face(s * mix(0.385 + 0.116 * j, INNER(j), t), j),
      )
    }
    sweep(body, 'Grille perimeter', f.seal, 0.0017, (t) =>
      face(s * (0.385 + 0.116 * t - 0.026 * (1 - t) ** 6), t),
    )
  }
  for (const j of [0, 1]) {
    patch(body, 'Bevel', j ? f.dark : f.paint, 64, 10, (u, v) =>
      throat(u, j, 0.034 * v).add(V(0, 0.003 * v, 0)),
    )
    sweep(body, 'Grille reveal', f.seal, 0.0015, (u) => throat(u, j, 0.006))
  }
}
function colour(name: string, col: number, metal = 0.35, rough = 0.32) {
  const m = mat(col, metal, rough)
  m.name = name
  return m
}
function headlights(g: T.Group, f: Finish) {
  const aluminium = colour('EK9 • fluted aluminium', 0xbdc6d1, 0.79, 0.19)
  const shell = colour('EK9 • gunmetal headlamps', 0x1b1c22, 0.68, 0.3)
  const amber = colour('EK9 • amber bulbs', 0xf28a21, 0.41, 0.21)
  const optics = colour('EK9 • halogen reflectors', 0xb3becc, 0.8, 0.175)
  const filament = colour('H4 filament', 0xd7dfe5, 0.45, 0.21)
  const clear = new T.MeshPhysicalMaterial({
    color: 0xbacbe0,
    metalness: 0.19,
    roughness: 0.096,
    clearcoat: 0.69,
    transparent: true,
    opacity: 0.204,
    side: T.DoubleSide,
    depthWrite: false,
  })
  clear.name = 'EK9 • polycarbonate headlamp lens'
  clear.forceSinglePass = true
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xfff2d7,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const sparks: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const aperture = (u: number, v: number, d = 0) => {
      const p = face(s * mix(INNER(v), OUTER(v), u), v, d)
      // Turn the inner shroud down to clear the contoured hood.
      p.y -= 0.6 * Math.max(d, 0) * v ** 4 * (1 - smooth(0.205, 0.51, u))
      return p
    }
    patch(
      g,
      'Outer nose corner',
      f.paint,
      24,
      44,
      (u, v) => face(s * mix(OUTER(v), PI / 2, u), v),
      s < 0,
    )
    sweep(g, 'Bumper seam', f.seal, 0.00165, (t) => face(s * mix(OUTER(0), PI / 2, t), 0, -0.0005))
    patch(g, 'Light housing', shell, 63, 25, (u, v) => aperture(u, v, 0.086), s < 0)
    patch(
      g,
      'Clear lens',
      clear,
      78,
      42,
      (u, v) => aperture(u, v, -0.006 * Math.sin(PI * u) * Math.sin(PI * v)),
      s < 0,
    )
    for (const j of [0, 1]) {
      for (const rim of [
        (t: number, d: number) => aperture(j, t, d),
        (t: number, d: number) => aperture(t, j, d),
      ]) {
        sweep(g, 'Lamp seal', f.seal, 0.0048, (t) => rim(t, 0.001), 78)
        patch(g, 'Headlight shroud', shell, 63, 8, (u, v) => rim(u, v * 0.086))
        sweep(g, 'Bright lamp edge', aluminium, 0.0015, (t) => rim(t, 0.014), 73)
      }
    }
    const cup = (u: number, v: number, d: number) => {
      const sin = Math.sin(u * 2 * PI),
        cos = Math.cos(u * 2 * PI)
      const a = 0.778 + 0.165 * v * cos + 0.038 * sin * v
      const t = 0.485 + 0.423 * v * sin
      return face(s * a, t, d)
    }
    patch(g, 'Halogen bowl', optics, 112, 22, (u, v) =>
      cup(u, v, 0.014 + 0.061 * (1 - v * v) + 0.0017 * Math.cos(2 * PI * 29 * u) * v * v),
    )
    sweep(g, 'Reflector lip', aluminium, 0.003, (t) => cup(t, 1, 0.014), 86)
    for (let i = 0; i < 34; i++) {
      const u = i / 34
      sweep(
        g,
        'Reflector facet',
        aluminium,
        0.00053,
        (v) => cup(u, v, 0.0125 + 0.061 * (1 - v * v)),
        12,
      )
    }
    const bulb = cup(0, 0, 0.042)
    oval(g, 'H4 filament cap', filament, bulb, 0.026, 0.021, 0.021, 28)
    trace(g, 'Halogen support', aluminium, 0.004, [
      bulb,
      cup(0.743, 0.64, 0.036),
      cup(0.746, 1, 0.014),
    ])
    const shine = new T.Sprite(halo)
    shine.visible = false
    shine.position.copy(cup(0, 0, -0.028))
    shine.scale.set(0.372, 0.353, 1)
    sparks.push(shine)
    g.add(shine)
    const outer = (u: number, v: number, d = 0.02) =>
      face(s * mix(0.986 + 0.054 * v, OUTER(v) - 0.014, u), v, d)
    patch(g, 'Fluted indicator reflector', aluminium, 78, 15, (u, v) =>
      outer(u, 0.051 + 0.894 * v, 0.047 + 0.004 * Math.sin(33 * PI * u)),
    )
    sweep(g, 'Divider', shell, 0.006, (t) => outer(0, t, 0.012))
    sweep(g, 'Divider detail', aluminium, 0.0019, (t) => outer(0.018, t, 0.009))
    for (let i = 1; i < 20; i++)
      sweep(
        g,
        'Diffuser flute',
        aluminium,
        0.0014,
        (t) => outer(i / 20, 0.054 + t * 0.888, 0.012),
        18,
      )
    for (let i = 1; i < 8; i++)
      sweep(g, 'Indicator flutes', aluminium, 0.0012, (t) => outer(t, i / 8, 0.014), 19)
    oval(g, 'Indicator bulb', amber, outer(0.545, 0.49, 0.032), 0.025, 0.025, 0.025, 20)
    patch(g, 'Corner reflector', amber, 20, 6, (u, v) =>
      outer(0.781 + 0.186 * u, 0.409 + 0.231 * v, 0.004),
    )
    for (let j = 0; j < 5; j++)
      sweep(
        g,
        'Corner rib',
        amber,
        0.00147,
        (v) => outer(0.785 + 0.045 * j, 0.412 + 0.223 * v, 0.003),
        8,
      )
    for (const level of [0.17, 0.807])
      sweep(g, 'Lens rib', aluminium, 0.00089, (t) => aperture(0.016 + 0.955 * t, level, 0.004))
  }
  return (low: boolean, high = false, park = false) => {
    const on = low || high
    optics.emissive.setHex(on ? 0xffedce : 0)
    optics.emissiveIntensity = !on ? 1 : high ? 2.82 : 1.115
    filament.emissive.setHex(on ? 0xfff7e5 : 0)
    filament.emissiveIntensity = !on ? 1 : high ? 5 : 2
    amber.emissive.setHex(on || park ? 0xea590d : 0x461305)
    halo.opacity = high ? 0.8 : 0.48
    sparks.forEach((o) => (o.visible = on))
  }
}
export function createNose(body: T.Group, car: T.Group, f: Finish, _merge: (g: T.Group) => void) {
  apron(body, f)
  grille(body, f)
  const lid = createLid(car, f)
  lid.openHood(0)
  lid.setStyle('plain')
  return { ...lid, frontLights: headlights(body, f) }
}
