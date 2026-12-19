import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  mat,
  tex,
  patch,
  mix,
  PI,
  sweep,
  spline,
  smooth,
  haloTexture,
  type Finish,
} from './geometry'
import { crown, topZ } from './body'
import { windshield } from './canopy'

const PIVOT_X = -1.636,
  PIVOT_Y = 0.675,
  RISE = 0.639
const INNER = 0.434,
  OUTER = 0.7
const noseX = (z: number) => -1.965 + 0.035 * (z / 0.7) ** 2
const line = (z: number) => V(noseX(z), 0.589 + 0.009 * (z / 0.7) ** 2, z)
const profile = [
  [-1.965, 0.589],
  [-1.83, 0.628],
  [-1.636, 0.673],
  [-1.34, 0.73],
  [-1.083, 0.772],
  [-0.813, 0.814],
  [-0.555, 0.843],
]
// Heights of all panels are sampled from the same longitudinal profile.
function surface(x: number, z: number) {
  const a = Math.abs(z)
  const reference = line(z)
  const curl = (reference.y - spline(profile, reference.x)) * (1 - smooth(reference.x, -1.61, x))
  const fold = smooth(-1.94, -1.46, x) * (0.011 * smooth(0.29, 0.39, a) - 0.017 * smooth(0.407, 0.68, a))
  return V(x, spline(profile, x) + curl + fold, z)
}
const bonnet = (u: number, v: number) => {
  const first = noseX(u * INNER)
  const end = windshield(u * 0.856, 0)
  const x = mix(first, end.x, v)
  const z = mix(INNER, 0.728 * 0.856, Math.max(0, (x - PIVOT_X) / (end.x - PIVOT_X))) * u
  return surface(x, z).add(V(0, (end.y - surface(end.x, end.z).y) * smooth(end.x - 0.24, end.x, x), 0))
}
function boundary(x: number, s: number) {
  const end = windshield(s * 0.856, 0)
  return bonnet(s, (x - noseX(INNER)) / (end.x - noseX(INNER)))
}
const cover = (s: number, u: number, v: number) => {
  const z = s * mix(INNER, OUTER, u)
  return surface(mix(noseX(z), PIVOT_X, v), z)
}
function fenders(body: T.Group, f: Finish, s: number) {
  const edge = (t: number) => {
    const a = t * PI * 0.5
    return V(-1.88 - 0.05 * Math.cos(a), 0.598 - 0.016 * Math.sin(a), s * (0.7 + 0.062 * Math.sin(a)))
  }
  const strip = (u: number, v: number) => {
    const p = cover(s, 1, v)
    const x = mix(-1.88, PIVOT_X, v)
    const q = crown(x, s)
    const corner = edge(u).sub(edge(0).lerp(edge(1), u))
    const point = p.lerp(q, u).addScaledVector(corner, (1 - v) ** 2)
    point.y += 0.005 * Math.sin(PI * u) * v
    return point
  }
  patch(body, 'Front wing tip', f.paint, 16, 32, strip, s < 0)
  sweep(body, 'Nose seam', f.dark, 0.0022, edge)
  const end = windshield(s * 0.856, 0)
  patch(
    body,
    'Wing',
    f.paint,
    26,
    62,
    (u, v) => {
      const x = mix(PIVOT_X, end.x, v),
        b = boundary(x, s),
        lim = crown(mix(PIVOT_X, -0.555, v), s)
      const lateral = surface(x, s * mix(Math.abs(b.z), topZ(x), u))
      lateral.x = mix(b.x, lim.x, u)
      lateral.y += (b.y - surface(x, b.z).y) * (1 - u) + (lim.y - surface(x, lim.z).y) * u ** 3
      const d = mix(INNER, topZ(PIVOT_X), u)
      const first =
        d < OUTER
          ? cover(s, (d - INNER) / (OUTER - INNER), 1)
          : strip((d - OUTER) / (topZ(PIVOT_X) - OUTER), 1)
      const rear = windshield(s * mix(0.856, 1, u), 0)
      const edge = 1 - Math.abs(2 * u - 1) ** 4
      const firstCorrection = first.y - mix(cover(s, 0, 1).y, crown(PIVOT_X, s).y, u)
      const rearCorrection = rear.y - mix(end.y, crown(-0.555, s).y, u)
      const seam = mix(b.y, lim.y, u)
      lateral.y = mix(lateral.y, seam + firstCorrection, smooth(0.089, 0, v))
      lateral.y = mix(lateral.y, seam + rearCorrection, smooth(0.883, 1, v))
      lateral.z = mix(b.z, lim.z, u) + s * 0.0015 * edge * Math.sin(v * PI)
      return lateral
    },
    s < 0,
  )
  sweep(body, 'Apron seal', f.dark, 0.005, (u) =>
    boundary(mix(noseX(INNER), end.x, u), s).add(V(0, -0.018, -s * 0.003)),
  )
  patch(body, 'Inner apron', f.paint, 58, 5, (u, v) => {
    const p = boundary(mix(noseX(INNER), end.x, u), s)
    return p.add(V(0, -0.167 * v, s * 0.008 * v))
  })
  for (const i of [0, 1]) {
    patch(body, 'Lamp well wall', f.seal, 32, 2, (u, v) => cover(s, i, u).add(V(0, -0.207 * v, 0)))
    patch(body, 'Lamp well back', f.seal, 24, 2, (u, v) => cover(s, u, i).add(V(0, -0.207 * v, 0)))
    sweep(body, 'Lid seam', f.seal, 0.003, (t) => cover(s, i, t))
    sweep(body, 'Lid seam', f.seal, 0.003, (t) => cover(s, t, i))
  }
  patch(body, 'Lamp well', f.seal, 22, 21, (u, v) => cover(s, u, v).add(V(0, -0.205, 0)))
}
function intake(g: T.Group, f: Finish) {
  const scoop = (u: number, t: number) => {
    const w = 0.258 - 0.032 * t,
      z = u * w
    const x = -1.37 + t * 0.4 + 0.028 * u * u * (1 - t)
    const p = surface(x, z)
    p.y += 0.002 + 0.073 * (1 - smooth(0.05, 1, t)) * (1 - Math.abs(u) ** 10)
    return p
  }
  patch(g, 'Intercooler duct', f.paint, 60, 32, (u, v) => scoop(u * 2 - 1, v))
  const edge = (u: number) => scoop(u, 0)
  const intake = (u: number, v: number) => {
    const p = edge(u)
    const q = surface(p.x, p.z)
    q.x += 0.021 * (1 - u ** 4)
    return q.lerp(p, v)
  }
  patch(g, 'Duct shadow', f.seal, 52, 4, (u, v) => intake(u * 2 - 1, v))
  for (let i = 0; i < 4; i++)
    sweep(g, 'Intake screen', f.dark, 0.0015, (u) =>
      intake(mix(-0.94, 0.94, u), 0.12 + 0.214 * i).add(V(-0.002, 0, 0)),
    )
  sweep(g, 'Scoop lip', f.paint, 0.005, (t) => edge(t * 2 - 1))
  for (const s of [-1, 1]) {
    sweep(g, 'Intake outline', f.paint, 0.0026, (t) => scoop(s, t))
    const jet = surface(-0.75, 0.294 * s)
    add(
      g,
      'Washer nozzle',
      new RoundedBoxGeometry(0.024, 0.012, 0.018, 2, 0.005),
      f.dark,
      jet.x,
      jet.y,
      jet.z,
    )
  }
}
function buildHood(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const g = new T.Group()
  g.name = 'Aluminium bonnet'
  patch(g, 'Hood', f.paint, 76, 72, (u, v) => bonnet(u * 2 - 1, v))
  patch(g, 'Hood lining', f.paint, 56, 60, (u, v) => bonnet(u * 2 - 1, v).add(V(0, -0.012, 0)), true)
  patch(
    g,
    'Heat pad',
    f.dark,
    46,
    46,
    (u, v) => bonnet((u * 2 - 1) * 0.887, mix(0.079, 0.93, v)).add(V(0, -0.014, 0)),
    true,
  )
  for (const j of [0, 1]) {
    const s = j * 2 - 1
    for (const line of [(t: number) => bonnet(s, t), (t: number) => bonnet(t * 2 - 1, j)]) {
      patch(g, 'Hood return', f.paint, 68, 3, (u, v) => line(u).add(V(0, -0.012 * v, 0)))
      sweep(g, 'Hood gap', f.seal, 0.00245, line, 72)
    }
    sweep(g, 'Hood brace', f.paint, 0.01, (t) =>
      bonnet(s * (0.895 - 0.41 * Math.sin(t * PI)), 0.055 + 0.878 * t).add(V(0, -0.014, 0)),
    )
    sweep(g, 'Frame rail', f.paint, 0.011, (t) =>
      bonnet(s * 0.906, t * 0.929 + 0.033).add(V(0, -0.013, 0)),
    )
    sweep(g, 'Hood reinforcement', f.paint, 0.009, (t) =>
      bonnet((t * 2 - 1) * 0.907, j ? 0.96 : 0.037).add(V(0, -0.014, 0)),
    )
    add(body, 'Hood hinge', new T.BoxGeometry(0.071, 0.043, 0.052), f.dark, -0.636, 0.79, 0.506 * s)
  }
  intake(g, f)
  patch(body, 'Radiator front support', f.paint, 54, 4, (u, v) =>
    line((2 * u - 1) * INNER).add(V(0.037 * v, -0.016, 0)),
  )
  patch(body, 'Nose panel return', f.paint, 54, 4, (u, v) =>
    line((2 * u - 1) * INNER).add(V(0, -0.152 * v, 0)),
  )
  merge(g)
  const hinge = new T.Group()
  hinge.name = 'Hood'
  hinge.position.set(-0.59, 0.831, 0)
  g.position.copy(hinge.position).negate()
  hinge.add(g)
  car.add(hinge)
  return (amount: number) => {
    hinge.rotation.z = -1.151 * amount
  }
}
function makeLens() {
  const m = mat(0xe7e7df, 0.56, 0.186)
  m.name = 'H4 lens'
  m.map = tex(512, 320, (c) => {
    const r = c.createRadialGradient(249, 162, 4, 249, 162, 289)
    r.addColorStop(0, '#ffffff')
    r.addColorStop(0.16, '#f5f2e3')
    r.addColorStop(0.36, '#b2b6b9')
    r.addColorStop(0.62, '#fcfafa')
    r.addColorStop(0.96, '#696765')
    c.fillStyle = r
    c.fillRect(0, 0, 512, 320)
    for (let i = 0; i < 512; i += 12) {
      c.fillStyle = '#4a4d525e'
      c.fillRect(i, 0, 3, 320)
      c.fillStyle = '#ffffffa1'
      c.fillRect(i + 3, 0, 3, 320)
    }
    for (let i = 0; i < 320; i += 33) {
      c.fillStyle = '#3c465653'
      c.fillRect(0, i, 512, 4)
    }
    c.fillStyle = '#ffffff83'
    c.fillRect(197, 108, 117, 102)
  })
  m.emissiveMap = m.map
  m.emissive.set(0xffe2a2)
  return m
}

// The optic is aligned with the road when raised. Its nested transform
// returns it to the well as the pivot turns back to zero.
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivots: T.Group[] = []
  const lens = makeLens()
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffe4ab,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
  const shroud = mat(0x191a1f, 0.09, 0.522)
  shroud.name = 'Pop-up housing'
  for (const s of [-1, 1]) {
    fenders(body, f, s)
    const origin = V(PIVOT_X, PIVOT_Y, s * 0.567)
    const axis = V(0, 0, 1)
    const lower = (p: T.Vector3) => p.sub(origin).applyAxisAngle(axis, RISE).add(origin)
    const g = new T.Group()
    g.name = 'Headlight module'
    const tile = (u: number, v: number) => cover(s, u, v)
    const skirt = (u: number, v: number) => {
      const p = tile(u, v)
      const q = V(-1.913 + 0.006 * u, 0.552, p.z)
      return lower(q).lerp(p, v * v)
    }
    patch(g, 'Retractable cover', f.paint, 24, 22, tile, s < 0)
    for (const j of [0, 1]) {
      patch(g, 'Headlight side', shroud, 22, 10, (u, v) => tile(j, u).lerp(skirt(j, u), v))
      sweep(g, 'Lid hem', f.paint, 0.0029, (t) => tile(j, t).add(V(0, -0.003, 0)))
      sweep(g, 'Lid hem', f.paint, 0.0029, (t) => tile(t, j).add(V(0, -0.003, 0)))
    }
    patch(g, 'Sealed beam surround', shroud, 32, 12, (u, v) => tile(u, 0).lerp(skirt(u, 0), v))
    patch(g, 'Headlight base', f.seal, 18, 8, skirt)
    const optical = new T.Group()
    optical.position.copy(lower(V(-1.935, 0.686, 0.567 * s)))
    optical.rotation.z = RISE + 0.026
    g.add(optical)
    function frame(m: T.Material, l: number, h: number, w: number, r: number, x: number) {
      add(optical, 'Headlamp', new RoundedBoxGeometry(l, h, w, 4, r), m, x)
    }
    frame(shroud, 0.042, 0.166, 0.25, 0.016, 0.018)
    frame(f.seal, 0.041, 0.151, 0.216, 0.021, 0.008)
    frame(f.chrome, 0.039, 0.137, 0.201, 0.018, 0.0002)
    frame(lens, 0.034, 0.125, 0.19, 0.016, -0.008)
    const lamp = new T.Sprite(glow)
    lamp.position.set(-0.052, 0, 0)
    lamp.scale.set(0.565, 0.391, 1)
    optical.add(lamp)
    merge(g)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'PopUp_L' : 'PopUp_R'
    pivot.position.copy(origin)
    g.position.copy(origin).negate()
    pivot.add(g)
    car.add(pivot)
    pivots.push(pivot)
  }
  let lit = true,
    amount = 1
  function update() {
    const strength = lit ? smooth(0.63, 0.964, amount) : 0
    glow.opacity = 0.328 * strength
    lens.emissiveIntensity = 0.018 + 2.13 * strength
    for (const p of pivots) p.rotation.z = -RISE * amount
  }
  function popUp(t: number) {
    amount = t
    update()
  }
  function headlights(on: boolean) {
    lit = on
    update()
  }
  return { headlights, popUp, openHood: buildHood(body, car, f, merge) }
}
