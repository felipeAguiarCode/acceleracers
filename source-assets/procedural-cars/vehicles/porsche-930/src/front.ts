import * as T from 'three'
import {
  V,
  add,
  mix,
  patch,
  sweep,
  spline,
  smooth,
  PI,
  mat,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { skin, crown } from './body'
import { windshield } from './canopy'
import { addCrest } from './trim'
import { createBumper } from './bumper'

const LIP = -1.887
const STATIONS = [
  [LIP, 0.533, 0.468],
  [-1.786, 0.583, 0.478],
  [-1.597, 0.662, 0.491],
  [-1.39, 0.725, 0.503],
  [-1.13, 0.783, 0.529],
  [-0.872, 0.823, 0.553],
  [-0.667, 0.846, 0.567],
]
function hood(x: number, u: number) {
  const t = (x - LIP) / (-0.667 - LIP)
  const d = 0.034 * (1 - t) + 0.052 * t
  const bulge = 0.019 * Math.sin(t * PI * 0.9) + 0.007 * t
  return V(x - d * (1 - u * u), spline(STATIONS, x) + (1 - u * u) * bulge, u * spline(STATIONS, x, 2))
}
function ridge(x: number, s: number, v: number) {
  const a = hood(x, s),
    b = crown(x, s)
  const t = 1 - Math.cos((v * PI) / 2)
  const h = mix(a.y, b.y, Math.sin(v * PI * 0.5))
  return V(
    x,
    h,
    s * mix(Math.abs(a.z), Math.abs(b.z), mix(t, v, 0.313 + 0.68 * smooth(-1.45, -0.74, x))),
  )
}
function buildHood(body: T.Group, f: Finish) {
  const { paint, dark, seal } = f
  const line = (u: number, t: number) => hood(mix(LIP, -0.667, t), u)
  patch(body, 'Front luggage cover', paint, 62, 68, (u, t) => line(2 * u - 1, t))
  const crest = new T.Group()
  body.add(crest)
  crest.position.copy(hood(-1.77, 0)).add(V(-0.001, 0.003, 0))
  crest.rotation.z = 0.446
  addCrest(crest, f, V(0, 0, 0))
  for (const s of [-1, 1]) {
    const bridge = (u: number, t: number) => {
      const a = hood(-0.667, s * u),
        b = windshield(0.827 * u * s, 0)
      const p = a.lerp(b, t)
      p.y += 0.005 * Math.sin(t * PI)
      return p
    }
    patch(body, 'Wiper tray', paint, 48, 12, bridge)
    patch(body, 'Fender top', paint, 83, 31, (u, t) => ridge(mix(-1.597, -0.667, u), s, t))
    patch(body, 'Scuttle return', paint, 32, 24, (u, v) => {
      const p = ridge(-0.667, s, u).lerp(windshield(s * mix(0.827, 1, u), 0), v)
      const border = crown(-0.667, s).lerp(crown(-0.412, s), v)
      const delta = crown(mix(-0.667, -0.412, v), s).sub(border)
      p.y += 0.005 * Math.sin(PI * v) * (1 - u)
      return p.addScaledVector(delta, u)
    })
    sweep(body, 'Trunk gap', seal, 0.0032, (t) => line(s, t), 86)
    sweep(body, 'Cowl seam', dark, 0.0027, (t) => bridge(t, 0))
    sweep(body, 'Wing joint', dark, 0.0027, (t) => bridge(1, t))
    for (let j = 0; j < 16; j++)
      sweep(body, 'Intake', seal, 0.004, (t) => bridge(0.006 + j * 0.019, 0.193 + 0.352 * t), 8)
  }
  patch(body, 'Front edge', dark, 60, 2, (u, v) => line(2 * u - 1, 0).add(V(-v * 0.004, -0.014 * v, 0)))
  sweep(body, 'Bumper gasket', seal, 0.004, (t) => line(2 * t - 1, 0).add(V(-0.001, -0.001, 0)))
}
function createOptic() {
  const lens = mat(0xffffff, 0.235, 0.195)
  lens.name = 'H4 lens'
  lens.map = tex(512, 512, (c) => {
    const g = c.createRadialGradient(239, 244, 0, 256, 260, 262)
    for (const [i, v] of [
      [0, '#fff'],
      [0.165, '#f7f4ec'],
      [0.22, '#94979f'],
      [0.24, '#e2e4f0'],
      [0.465, '#b0b3b5'],
      [0.64, '#ffffff'],
      [0.81, '#bbc1d1'],
      [0.92, '#e5eee9'],
      [1, '#333634'],
    ] as const)
      g.addColorStop(i, v)
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
    for (let j = 0; j < 13; j++) {
      const y = j * 40,
        step = j < 6 ? 9 : 14
      for (let x = 0; x < 530; x += step) {
        c.fillStyle = '#1821345f'
        c.fillRect(x, y, 2, 40)
        c.fillStyle = '#ffffffc7'
        c.fillRect(x + 2, y, 2, 40)
      }
      c.fillStyle = '#41465174'
      c.fillRect(0, y, 512, 2)
      c.fillStyle = '#ffffffc0'
      c.fillRect(0, y + 1, 512, 1)
    }
    c.fillStyle = '#42454f'
    c.font = 'bold 23px Arial'
    c.fillText('BOSCH', 211, 426)
  })
  lens.emissiveMap = lens.map
  lens.emissive.setHex(0xffd7ac)
  return lens
}
// The top of the lamp is further back than the bottom. Each surface strip joins
// the bevelled headlight bezel to a different tangent along the steel fender.
function buildWing(body: T.Group, f: Finish, s: number, lens: T.Material, glow: T.SpriteMaterial) {
  const { paint, seal, chrome } = f
  const center = V(-1.795, 0.674, s * 0.625)
  const ring = (a: number, r: number, offset = 0) => {
    const c = Math.cos(a),
      q = Math.sin(a)
    return center.clone().add(V(0.062 * c * r + offset, 0.116 * c * r, 0.113 * s * q * r))
  }
  const border = (u: number) => {
    const p = V(-1.887 + 0.104 * u * u, 0.533 - 0.005 * u, s * (0.468 + 0.267 * u))
    return p
  }
  const end = skin(-1.597, 0.527, s)
  const outer = (u: number) => {
    const p = border(1).lerp(end, u)
    p.z += s * 0.028 * Math.sin(u * PI)
    return p
  }
  const morph = (
    a: number,
    b: number,
    line: (t: number) => T.Vector3,
    ahead?: (u: number, x: number) => T.Vector3,
  ) => {
    patch(body, 'Headlamp wing', paint, 34, 16, (u, v) => {
      const angle = mix(a, b, u)
      const start = ring(angle, 1.095),
        stop = line(u)
      const p = start.clone().lerp(stop, v)
      const weight = ahead ? smooth(0, 0.175, u) * smooth(1, 0.825, u) : 0
      if (ahead) {
        const tangent = ahead(u, -1.595)
          .sub(stop)
          .multiplyScalar((stop.x - start.x) / 0.002)
        const bend = stop.clone().sub(start).sub(tangent)
        p.addScaledVector(bend, v * v * (1 - v) * weight)
      }
      const q = Math.sin(v * PI) * (1 - weight * v)
      p.y += q * 0.009 * Math.cos(angle)
      p.z += s * q * 0.012 * Math.sin(angle)
      return p
    })
  }
  morph(
    -PI * 0.305,
    0,
    (t) => ridge(-1.597, s, t),
    (u, x) => ridge(x, s, u),
  )
  morph(
    0,
    PI * 0.75,
    (t) => skin(-1.597, mix(0.816, 0.527, 1 - Math.cos((PI * t) / 2)), s),
    (t, x) => skin(x, mix(crown(x, s).y, 0.527, 1 - Math.cos((PI * t) / 2)), s),
  )
  morph(PI * 0.75, PI * 0.862, (t) => outer(1 - t))
  morph(PI * 0.862, PI * 1.304, (t) => border(1 - t))
  morph(PI * 1.304, PI * 1.695, (t) => hood(mix(LIP, -1.597, t), s))
  for (const fn of [outer, border]) {
    patch(body, 'Bumper joint', seal, 34, 3, (u, v) => fn(u).add(V(0, -v * 0.014, 0)))
    sweep(body, 'Bumper piping', seal, 0.004, fn)
  }
  for (const [r0, r1, d0, d1, material] of [
    [1.095, 1.083, 0, -0.004, seal],
    [1.083, 1.06, -0.004, -0.014, paint],
    [1.06, 0.948, -0.014, -0.019, paint],
    [0.948, 0.932, -0.019, -0.017, seal],
    [0.932, 0.904, -0.017, -0.018, chrome],
    [0.904, 0.892, -0.018, -0.017, seal],
  ] as const)
    patch(body, 'Headlamp surround', material, 96, 4, (u, v) =>
      ring(2 * PI * u, mix(r0, r1, v), mix(d0, d1, v)),
    )
  const geo = new T.SphereGeometry(1, 68, 24, -PI / 2, PI)
  const pos = geo.getAttribute('position'),
    uv = geo.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    uv.setXY(i, 0.5 + z * 0.5, 0.5 + y * 0.5)
    pos.setXYZ(i, 0.024 * x + 0.0553 * y - 0.017, 0.104 * y, 0.101 * z)
  }
  geo.computeVertexNormals()
  add(body, 'H4', geo, lens, center.x, center.y, center.z)
  const halo = new T.Sprite(glow)
  halo.position.copy(center).add(V(-0.062, 0.018, 0))
  halo.scale.set(0.515, 0.515, 1)
  body.add(halo)
}
export function createNose(body: T.Group, f: Finish) {
  const fog = createBumper(body, f)
  buildHood(body, f)
  const lens = createOptic()
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffeac7,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  for (const s of [-1, 1]) buildWing(body, f, s, lens, halo)
  return (on: boolean) => {
    lens.emissiveIntensity = on ? 0.928 : 0
    halo.opacity = on ? 0.437 : 0
    fog(on)
  }
}
