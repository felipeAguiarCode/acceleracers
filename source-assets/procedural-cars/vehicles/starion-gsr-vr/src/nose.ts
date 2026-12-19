import { plateMaterial } from './tail'
import * as T from 'three'
import {
  V,
  mix,
  spline,
  patch,
  sweep,
  oval,
  mat,
  tex,
  haloTexture,
  clamp,
  type Finish,
} from './geometry'
import { FRONT, top, side } from './shape'

const Z = 0.725,
  Y = 0.547,
  turn = 0.617
const section = [
  // height, nose, half-width, corner
  [0.135, -2.191, 0.742, -2.008],
  [0.152, -2.195, 0.743, -2.01],
  [0.161, -2.193, 0.742, -2.01],
  [0.168, -2.186, 0.74, -2.008],
  [0.19, -2.18, 0.734, -2.002],
  [0.231, -2.16, 0.727, -1.992],
  [0.252, -2.171, 0.736, -2.009],
  [0.27, -2.18, 0.741, -2.021],
  [0.275, -2.178, 0.743, -2.021],
  [0.281, -2.183, 0.745, -2.023],
  [0.295, -2.199, 0.75, -2.047],
  [0.31, -2.207, 0.753, -2.056],
  [0.397, -2.22, 0.757, -2.071],
  [0.444, -2.22, 0.756, -2.068],
  [0.465, -2.213, 0.752, -2.061],
  [0.473, -2.204, 0.747, -2.057],
  [0.486, -2.159, 0.735, -2.04],
  [0.493, -2.154, 0.731, -2.039],
  [0.539, -2.154, 0.727, -2.038],
  [0.547, -2.157, 0.725, -2.038],
]
// Narrow nose panel wraps around the outer corners of the two lamp pods.
function plan(z: number, y: number, s: number) {
  const t = z / Z,
    x = spline(section, y),
    end = spline(section, y, 3)
  return V(x + 0.038 * t * t + (end - x - 0.038) * t ** 21, y, s * spline(section, y, 2) * t)
}
function bonnet(z: number, v: number, s: number) {
  const p = plan(z, Y, s).lerp(top(FRONT, z * s), v)
  p.y += 0.004 * Math.sin(Math.PI * v) - Math.max(0, (z - 0.552) / 0.173) * 0.012 * v * (1 - v)
  return p
}
function cheek(t: number, y: number, s: number) {
  const p = plan(Z, y, s),
    q = side(FRONT, y, s)
  const slope = ((q.x - p.x) * Math.abs(p.z)) / (0.076 + 21 * (p.x - spline(section, y) - 0.038))
  const a = mix(p.z, q.z, t * t * (3 - 2 * t))
  return V(mix(p.x, q.x, t), y, a + s * slope * t * (1 - t) ** 2)
}
function corner(t: number, v: number, s: number) {
  const mid = cheek(t, Y, s).lerp(bonnet(Z, t, s), v)
  const a = mix(Y, 0.717, v),
    b = side(FRONT, a, s)
  mid.z += (1 - (1 - t) ** 2) * (b.z - mix(side(FRONT, Y, s).z, s * Z, v))
  return mid
}
function fluted(orange = false) {
  const m = mat(0xffffff, 0.21, 0.19)
  const map = tex(384, 224, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 224)
    ;(orange
      ? ['#743009', '#e87310', '#ffbb23', '#da4b00', '#ffa00c', '#ec4700', '#853108']
      : ['#303741', '#89929c', '#e8eef0', '#5c626b', '#c4c7cb', '#626975', '#303438']
    ).forEach((col, i) => g.addColorStop(i / 6, col))
    c.fillStyle = g
    c.fillRect(0, 0, 384, 224)
    if (!orange) {
      c.save()
      c.translate(192, 112)
      c.scale(1.4, 1)
      const rim = c.createRadialGradient(0, 0, 23, 0, 0, 123)
      rim.addColorStop(0, 'rgba(30,42,59,.06)')
      rim.addColorStop(0.32, 'rgba(245,245,255,.24)')
      rim.addColorStop(0.7, 'rgba(10,20,40,.25)')
      rim.addColorStop(0.89, 'rgba(234,231,215,.26)')
      rim.addColorStop(1, 'rgba(19,32,40,.4)')
      c.fillStyle = rim
      c.fillRect(-155, -120, 310, 240)
      c.restore()
    }
    const glow = c.createRadialGradient(192, 108, 0, 192, 108, 95)
    glow.addColorStop(0, 'rgba(255,255,224,.95)')
    glow.addColorStop(0.48, 'rgba(255,248,216,.56)')
    glow.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = glow
    c.fillRect(0, 0, 384, 224)
    for (let j = 0; j < 224; j += 28) {
      for (let i = 0; i < 384; i += 8) {
        c.fillStyle = 'rgba(10,7,6,.32)'
        c.fillRect(i, j, 1.5, 28)
        c.fillStyle = 'rgba(255,255,245,.48)'
        c.fillRect(i + 2 + (j % 3), j, 2, 27)
      }
      c.fillStyle = 'rgba(11,10,8,.28)'
      c.fillRect(0, j, 384, 2)
      c.fillStyle = 'rgba(255,255,255,.38)'
      c.fillRect(0, j + 2, 384, 2)
    }
  })
  m.map = map
  m.emissiveMap = map
  m.emissive.set(orange ? 0xffa215 : 0xffefcd)
  m.emissiveIntensity = orange ? 0.28 : 0.09
  return m
}
function markings(plate: boolean) {
  const m = mat(0xffffff, 0.07, 0.42)
  m.name = plate ? 'ADVAN plate' : 'STARION lettering'
  m.map = tex(1024, 240, (c) => {
    if (plate) {
      c.fillStyle = '#fffef9'
      c.fillRect(0, 0, 1024, 240)
    }
    c.font = 'italic 900 186px Arial,sans-serif'
    c.fillStyle = '#101019'
    c.save()
    c.scale(946 / c.measureText(plate ? 'ADVAN' : 'STARION').width, 1.21)
    c.fillText(plate ? 'ADVAN' : 'STARION', 29, 158)
    c.restore()
    if (plate) {
      c.fillStyle = '#e3202b'
      c.beginPath()
      c.moveTo(505, 42)
      c.lineTo(574, 42)
      c.lineTo(518, 129)
      c.fill()
    }
  })
  m.alphaTest = 0.47
  return m
}
export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const pods: T.Group[] = [],
    lamps: T.Sprite[] = [],
    fogs: T.Sprite[] = []
  const halo = haloTexture(),
    fog = fluted(),
    amber = fluted(true),
    head = fluted(),
    aluminium = mat(0x757d80, 0.72, 0.38)
  head.name = 'Sealed beam • reflector'
  fog.name = 'Fog lamp • reflector'
  fog.emissive.set(0xffc263)
  amber.name = 'Amber marker lens'
  const race = new T.Group()
  race.name = 'Race_Front_Lettering'
  race.visible = false
  car.add(race)
  const glow = (group: T.Object3D, p: T.Vector3, arr: T.Sprite[], r: number) => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: arr === fogs ? 0xffbc4f : 0xffedc2,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    sprite.position.copy(p)
    // Place the flare slightly toward the viewer, avoiding a hard cut through
    // the convex glass at oblique angles. Keep the anchor on the moving lamp.
    const anchor = V(0, 0, 0),
      towards = V(0, 0, 0)
    sprite.onBeforeRender = (_renderer, _scene, camera) => {
      anchor.copy(sprite.position).applyMatrix4(group.matrixWorld)
      towards.setFromMatrixPosition(camera.matrixWorld).sub(anchor).normalize()
      sprite.matrixWorld.setPosition(anchor.addScaledVector(towards, r * 0.16))
    }
    sprite.visible = false
    sprite.scale.setScalar(r)
    sprite.name = arr === fogs ? 'Fog flare' : 'Headlight flare'
    group.add(sprite)
    arr.push(sprite)
  }
  const black = mat(0x16171c, 0.36, 0.26)
  const recess = mat(0x020307, 0.01, 0.9)
  recess.envMapIntensity = 0.095
  for (const s of [1, -1]) {
    const flip = s < 0
    function face(
      m: T.Material,
      z0: number,
      z1: number,
      y0: number,
      y1: number,
      nx = 25,
      ny = 8,
      depth = 0,
    ) {
      return patch(
        body,
        'Valance',
        m,
        nx,
        ny,
        (u, v) => plan(mix(z0, z1, u), mix(y0, y1, v), s).add(V(depth, 0, 0)),
        flip,
      )
    }
    // Continuous bumper, interrupted by two brake ducts, intercooler and fog lights.
    const cuts = [0.135, 0.161, 0.174, 0.187, 0.224, 0.25, 0.272, 0.277, 0.313, 0.425, 0.486, 0.54, Y]
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i],
        b = cuts[i + 1],
        m = a === 0.135 || a === 0.272 || a === 0.486 ? f.dark : f.paint
      const intervals =
        a === 0.313
          ? [
              [0, 0.312],
              [0.638, Z],
            ]
          : a >= 0.174 && a < 0.25
            ? a === 0.187
              ? [
                  [0.339, 0.452],
                  [0.655, Z],
                ]
              : [[0.339, Z]]
            : [[0, Z]]
      for (const [z0, z1] of intervals)
        face(
          m,
          z0,
          z1,
          a,
          b,
          Math.max(15, Math.ceil((z1 - z0) * 81)),
          Math.max(2, Math.ceil((b - a) * 225)),
        )
      patch(
        body,
        'Bumper corner',
        a === 0.135 ? f.dark : f.paint,
        18,
        Math.max(2, Math.ceil((b - a) * 192)),
        (u, v) => cheek(mix(a === 0.486 ? 0.36 : 0, 1, u), mix(a, b, v), s),
        flip,
      )
    }
    patch(body, 'Fender cap', f.paint, 26, 21, (u, v) => corner(u, v, s), flip)
    // Molding and end cap.
    patch(
      body,
      'Grille return',
      f.dark,
      23,
      13,
      (u, v) => cheek(u * 0.36, mix(0.486, 0.54, v), s),
      flip,
    )
    patch(body, 'Air dam floor', f.seal, 42, 4, (u, v) =>
      plan(Z * u, 0.135, s).lerp(V(FRONT, 0.135, 0.802 * u * s), v),
    )
    patch(body, 'Air dam corner floor', f.seal, 22, 3, (u, v) =>
      cheek(u, 0.135, s).lerp(plan(Z, 0.135, s).lerp(V(FRONT, 0.135, 0.802 * s), u), v),
    )
    for (const d of [-0.02, 0.019]) {
      sweep(body, 'Front moulding', f.seal, 0.0015, (t) => cheek(0.73 + t * 0.27, 0.5065 + d, s), 19)
    }
    patch(body, 'Rub strip', f.paint, 14, 8, (u, v) =>
      cheek(0.73 + 0.27 * u, 0.5065 + 0.038 * (v - 0.5), s).add(
        V(0, 0, s * 0.0065 * Math.sin(v * Math.PI) ** 0.4),
      ),
    )
    sweep(body, 'Corner seam', f.seal, 0.0018, (t) => cheek(0.36, 0.486 + 0.054 * t, s), 9)
    sweep(
      body,
      'Bumper seam',
      f.seal,
      0.0019,
      (t) => cheek(0.28 + 0.08 * t, 0.273 + t * 0.213, s),
      22,
    )
    sweep(body, 'Air dam seam', f.seal, 0.0018, (t) => cheek(t, 0.273, s), 24)
    for (const y of [0.489, 0.511, 0.536]) {
      sweep(
        body,
        'Grille rail',
        black,
        0.004,
        (u) => plan(Z * u, y, s).add(V(-0.002 * (1 - u ** 21), 0, 0.002 * s * u ** 21)),
        70,
      )
      sweep(
        body,
        'Grille rail return',
        black,
        0.004,
        (u) => cheek(0.36 * u, y, s).add(V(0, 0, 0.002 * s)),
        16,
      )
    }
    for (let i = 1; i <= 8; i++) {
      const z = i * 0.081
      sweep(
        body,
        'Grille support',
        black,
        0.003,
        (v) => plan(z, 0.49 + 0.046 * v, s).add(V(-0.001, 0, 0)),
        3,
      )
    }
    for (const [m, w, h, d] of [
      [black, 0.382, 0.048, 0.007],
      [amber, 0.34, 0.034, 0.009],
    ] as const)
      patch(
        body,
        'Side repeater',
        m,
        22,
        4,
        (u, v) => cheek(0.555 + w * (u - 0.5), 0.51 + h * (v - 0.5), s).add(V(0, 0, s * d)),
        flip,
      )
    function inset(
      z0: number,
      z1: number,
      a: number,
      b: number,
      depth: number,
      edge: T.Material,
      half = false,
    ) {
      const p = (u: number, v: number, k: number) =>
        plan(
          mix(z0 + (half ? 0 : 0.008 * k), z1 - 0.008 * k, u),
          mix(a + 0.005 * k, b - 0.005 * k, v),
          s,
        ).add(V(depth * k, 0, 0))
      for (const e of [0, 1]) {
        patch(body, 'Duct lip', edge, 24, 4, (u, k) => p(u, e, k), !!e !== flip)
        if (e || !half) patch(body, 'Duct corner', edge, 9, 4, (v, k) => p(e, v, k), !!e === flip)
      }
      patch(body, 'Duct cavity', f.seal, 20, 7, (u, v) => p(u, v, 1), flip)
    }
    inset(0, 0.339, 0.174, 0.25, 0.086, f.paint, true)
    inset(0.452, 0.655, 0.187, 0.224, 0.058, recess)
    inset(0.312, 0.638, 0.313, 0.425, 0.024, black)
    for (let i = 0; i < 8; i++)
      face(aluminium, 0, 0.324, 0.182 + 0.008 * i, 0.184 + 0.008 * i, 19, 1, 0.081)
    for (let i = 0; i < 12; i++)
      face(black, 0.015 + i * 0.027, 0.017 + i * 0.027, 0.181, 0.244, 2, 4, 0.08)
    face(f.dark, 0.317, 0.633, 0.318, 0.42, 38, 12, 0.016)
    for (const [m, a, b] of [
      [fog, 0.334, 0.526],
      [amber, 0.542, 0.616],
    ] as const) {
      face(f.chrome, a - 0.003, b + 0.003, 0.327, 0.411, 23, 12, 0.012)
      patch(
        body,
        'Fluted lens',
        m,
        30,
        14,
        (u, v) =>
          plan(mix(a, b, u), mix(0.33, 0.408, v), s).add(
            V(0.01 - 0.005 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), 0, 0),
          ),
        flip,
      )
    }
    glow(car, plan(0.43, 0.37, s).add(V(-0.012, 0, 0)), fogs, 0.394)
    // Each lamp occupies a cutout in the sloping front panel.
    const A = 0.418,
      B = 0.696,
      C = 0.05,
      D = 0.846
    const skin = (g: T.Group, m: T.Material, z0: number, z1: number, a: number, b: number, d = 0) => {
      patch(
        g,
        'Nose panel',
        m,
        Math.max(6, Math.ceil((z1 - z0) * 115)),
        Math.max(3, Math.ceil((b - a) * 22)),
        (u, v) => bonnet(mix(z0, z1, u), mix(a, b, v), s).add(V(0, d, 0)),
        flip,
      )
    }
    skin(body, f.paint, 0, A, 0, 1)
    skin(body, f.paint, B, Z, 0, 1)
    skin(body, f.paint, A, B, 0, C)
    skin(body, f.paint, A, B, D, 1)
    skin(body, f.seal, A, B, C, D, -0.008)
    sweep(body, 'Front of hood', f.seal, 0.0017, (u) => bonnet(u * Z, 1, s), 58)
    const pivot = new T.Group(),
      g = new T.Group()
    pivot.name = 'PopUp_' + (s > 0 ? 'L' : 'R')
    pivot.position.copy(bonnet((A + B) / 2, D, s))
    car.add(pivot)
    pivot.add(g)
    pods.push(pivot)
    g.position.copy(pivot.position).negate()
    const inverse = (p: T.Vector3) =>
      p
        .sub(pivot.position)
        .applyAxisAngle(V(0, 0, 1), turn)
        .add(pivot.position)
    const lid = (u: number, v: number) =>
      bonnet(mix(A + 0.004, B - 0.004, u), mix(C + 0.01, D - 0.012, v), s)
    patch(g, 'Pop-up lid', f.paint, 34, 21, lid, flip)
    for (const e of [0, 1]) {
      for (const hor of [true, false]) {
        const line = (u: number) => (hor ? lid(u, e) : lid(e, u))
        patch(
          g,
          'Lid rolled edge',
          f.paint,
          32,
          2,
          (u, v) => line(u).add(V(0, -0.008 * v, 0)),
          (flip !== !!e) !== hor,
        )
        patch(body, 'Lamp recess', f.dark, 32, 2, (u, v) =>
          bonnet(hor ? mix(A, B, u) : e ? B : A, hor ? (e ? D : C) : mix(C, D, u), s).add(
            V(0, -0.011 * v, 0),
          ),
        )
      }
    }
    // Describe lamps in their upright position. Store them in the neutral
    // coordinate frame of the hinged cover so the assembly always moves together.
    const unit = (u: number, v: number, d: number) =>
      inverse(
        V(
          -2.09 + 0.01 * u + 0.012 * u ** 8 + 0.005 * v + d,
          0.554 + 0.168 * v,
          s * mix(A + 0.006, B - 0.006, u),
        ),
      )
    patch(g, 'Headlamp housing', f.dark, 18, 10, (u, v) => unit(u, v, 0), flip)
    const brow = (u: number) => lid(u, 0).add(V(0, -0.006, 0.0015 * s * (1 - 2 * u)))
    patch(g, 'Headlamp brow', f.dark, 32, 4, (u, v) => unit(u, 1, 0).lerp(brow(u), v))
    // Thin screws on the retainer sit just proud of the stamped frame.
    for (const e of [0, 1]) {
      for (const h of [0.25, 0.84]) {
        oval(
          g,
          'Lamp adjuster',
          aluminium,
          unit(0.055 + 0.89 * e, h, -0.001),
          0.0039,
          0.0039,
          0.0039,
          8,
        )
      }
    }
    for (const e of [0, 1]) {
      patch(
        g,
        'Headlamp cheek',
        f.dark,
        28,
        5,
        (u, v) =>
          unit(e, 0, 0.236 * u).lerp(lid(e, u).add(V(0, -0.007, 0.0015 * s * (1 - 2 * e))), v),
        flip !== !!e,
      )
      patch(g, 'Headlamp bezel', f.dark, 8, 5, (u, v) =>
        unit(e, v, 0).lerp(
          unit(e, 0, 0).lerp(lid(e, 0).add(V(0, -0.007, 0.0015 * s * (1 - 2 * e))), v),
          u,
        ),
      )
    }
    // Rounded sealed-beam perimeter and convex prismatic lens.
    const optic = (u: number, v: number, r: number, d: number) => {
      const y = (v - 0.5) * 2,
        x = (u - 0.5) * 2
      return unit(0.5 + x * (0.387 + r - 0.048 * Math.abs(y) ** 9), 0.556 + y * (0.34 + r * 1.36), d)
    }
    for (const [m, r, d] of [
      [black, 0.027, -0.002],
      [aluminium, 0.012, -0.004],
      [head, 0, -0.006],
    ] as const)
      patch(
        g,
        'Sealed beam',
        m,
        22,
        20,
        (u, v) => optic(u, v, r, d - (r ? 0 : 0.008 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v))),
        flip,
      )
    glow(g, unit(0.5, 0.556, -0.024), lamps, 0.67)
  }
  const road = new T.Group()
  road.name = 'Front registration'
  car.add(road)
  const tag = (u: number, v: number) =>
    V(-2.236 + (v - 0.5) * -0.016, 0.377 + (v - 0.5) * 0.166, (u - 0.5) * 0.336)
  patch(road, 'Number plate rim', f.dark, 2, 2, tag)
  for (const i of [0, 1]) {
    patch(road, 'Frame', f.dark, 4, 1, (u, v) => tag(i, u).add(V(0.047 * v, 0, 0)))
    patch(road, 'Frame', f.dark, 4, 1, (u, v) => tag(u, i).add(V(0.047 * v, 0, 0)))
  }
  patch(road, 'Yokohama front', plateMaterial(), 2, 2, (u, v) =>
    tag(0.021 + u * 0.958, 0.032 + v * 0.936).add(V(-0.002, 0, 0)),
  )
  const plate = (u: number, v: number) =>
    plan(Math.abs(u - 0.5) * 0.578, mix(0.308, 0.441, v), u < 0.5 ? -1 : 1).add(V(-0.014, 0, 0))
  patch(race, 'Race plate frame', f.dark, 26, 12, plate)
  for (const k of [0, 1]) {
    patch(race, 'Race plate edge', black, 22, 1, (t, u) => plate(t, k).add(V(0.016 * u, 0, 0)))
    patch(race, 'Race plate edge', black, 14, 1, (t, u) => plate(k, t).add(V(0.016 * u, 0, 0)))
  }
  patch(race, 'ADVAN', markings(true), 26, 12, (u, v) =>
    plate(0.014 + 0.972 * u, 0.055 + 0.89 * v).add(V(-0.002, 0, 0)),
  )
  patch(race, 'STARION', markings(false), 26, 10, (u, v) =>
    bonnet(Math.abs(u - 0.5) * 0.66, 0.47 + 0.444 * v, u < 0.5 ? -1 : 1).add(V(0, 0.002, 0)),
  )
  const red = mat(0xa80812, 0.32, 0.43)
  for (let j = 0; j < 3; j++) {
    const a = (2 * Math.PI * j) / 3
    for (const [m, r, d] of [
      [f.dark, 0.053, 0.002],
      [f.chrome, 0.049, 0.0035],
      [red, 0.035, 0.005],
    ] as const) {
      patch(body, 'Mitsubishi diamond', m, 6, 6, (u, v) => {
        const z = (u - v) * r * 0.289,
          b = (u + v - 1) * r * 0.5 + 0.027
        const w = z * Math.cos(a) + b * Math.sin(a)
        return bonnet(
          Math.abs(w),
          0.285 + (b * Math.cos(a) - z * Math.sin(a)) / 0.414,
          Math.sign(w) || 1,
        ).add(V(0, d, 0))
      })
    }
  }
  return {
    openPods(amount: number) {
      for (const p of pods) p.rotation.z = -turn * clamp(amount)
    },
    frontLights(low: boolean, high: boolean, aux: boolean) {
      head.emissiveIntensity = high ? 7.6 : low ? 3.5 : 0.09
      fog.emissiveIntensity = aux ? 2.6 : 0.09
      for (const l of lamps) {
        l.visible = low || high
        l.material.opacity = high ? 0.91 : 0.52
      }
      for (const l of fogs) {
        l.visible = aux
        l.material.opacity = 0.51
      }
    },
    setPlate(on: boolean) {
      road.visible = !on
      race.visible = on
    },
  }
}
