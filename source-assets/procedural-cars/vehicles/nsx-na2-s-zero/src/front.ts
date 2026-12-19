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
  oval,
  type Finish,
} from './geometry'
import { crown, topZ, topY } from './body'
import { windshield } from './canopy'

const PIVOT_X = -1.595,
  PIVOT_Y = 0.633,
  RISE = 0.492
const INNER = 0.451,
  OUTER = 0.725
const PROFILE = [
  [-1.968, 0.548],
  [-1.803, 0.593],
  [-1.595, 0.643],
  [-1.346, 0.691],
  [-1.227, 0.714],
  [-1.052, 0.749],
  [-0.846, 0.75],
  [-0.742, 0.731],
]
const first = (z: number) => V(-1.968 + 0.076 * (z / OUTER) ** 2, 0.548 + 0.007 * (z / OUTER) ** 2, z)
// Raised longitudinal edges flank a low centre section over the radiator.
export function panel(x: number, z: number) {
  const a = Math.abs(z)
  const start = first(z)
  const delta = start.y - spline(PROFILE, start.x)
  const crownY = spline(PROFILE, x) + delta * (1 - smooth(start.x, -1.45, x))
  const up = smooth(start.x, -1.53, x)
  const fold = 0.019 * smooth(0.371, 0.434, a) + 0.005 * smooth(0.406, 0.461, a)
  const shoulder = smooth(0.442, 0.781, a)
  const arc = 0.011 * Math.sin(shoulder * PI)
  const end = windshield(z / 0.758, 0)
  const base = crownY + up * (fold + arc)
  const edge = topY(x) + 0.005
  const y = mix(base, edge, smooth(0.52, topZ(x), a) * smooth(-1.845, -1.39, x))
  return V(x, mix(y, end.y, smooth(end.x - 0.246, end.x, x)), z)
}
function cover(s: number, u: number, t: number) {
  const z = mix(INNER, OUTER, u) * s
  return panel(mix(first(z).x, PIVOT_X, t), z)
}
function frontBody(body: T.Group, f: Finish) {
  const { paint, dark, seal } = f
  const hood = (u: number, v: number) => {
    const z = INNER * u
    return panel(mix(first(z).x, windshield(z / 0.758, 0).x, v), z)
  }
  patch(body, 'Front hood', paint, 94, 58, (u, v) => hood(2 * u - 1, v))
  for (const s of [-1, 1]) {
    const line = (t: number) => {
      const a = t * PI * 0.5
      return V(
        -1.79 - 0.102 * Math.cos(a),
        0.555 + 0.012 * Math.sin(a),
        s * (0.725 + 0.08 * Math.sin(a)),
      )
    }
    const strip = (u: number, v: number) => {
      const p = cover(s, 1, v)
      const b = crown(mix(-1.79, PIVOT_X, v), s)
      const d = line(u).sub(line(0).lerp(line(1), u))
      return p
        .lerp(b, u)
        .addScaledVector(d, (1 - v) ** 2)
        .add(V(0, 0.008 * Math.sin(PI * u) * v, 0))
    }
    patch(body, 'Brow', paint, 24, 36, strip, s < 0)
    const wing = (u: number, t: number) => {
      const startZ = mix(INNER, topZ(PIVOT_X), u)
      const zEnd = mix(INNER, 0.758, u)
      const a =
        startZ <= OUTER
          ? cover(s, (startZ - INNER) / (OUTER - INNER), 1)
          : strip((startZ - OUTER) / (topZ(PIVOT_X) - OUTER), 1)
      const end = windshield((s * zEnd) / 0.758, 0)
      const x = mix(PIVOT_X, end.x, t)
      const z = mix(INNER, topZ(x), u) * s
      const p = panel(x, z)
      const lift = topY(x) - panel(x, topZ(x)).y
      const finish = mix(0, lift, u ** 4)
      const shaping = u ** 4 * (topY(PIVOT_X) - panel(PIVOT_X, topZ(PIVOT_X)).y)
      const delta = a.y - panel(PIVOT_X, startZ).y - shaping
      p.y += finish + delta * (1 - smooth(0, 0.35, t))
      p.y = mix(p.y, end.y, smooth(0.928, 1, t) * (1 - Math.abs(2 * u - 1) ** 4))
      p.z = mix(z, s * zEnd, smooth(0.77, 1, t) * (1 - Math.abs(2 * u - 1) ** 4))
      p.z += s * (zEnd - Math.abs(z)) * smooth(0.987, 1, t) * Math.abs(2 * u - 1) ** 4
      return p
    }
    patch(body, 'Front fender', paint, 54, 62, wing, s < 0)
    sweep(body, 'Fender shut line', dark, 0.0024, (t) =>
      wing(mix((OUTER - INNER) / (topZ(PIVOT_X) - INNER), 0.982, t), t),
    )

    sweep(body, 'Hood seam', seal, 0.0022, (t) => hood(t * s, 0))
    sweep(body, 'Cowl seal', dark, 0.008, (t) => windshield(t * s, 0))
    const jet = hood(0.603 * s, 0.927)
    oval(body, 'Washer jet', dark, jet, 0.016, 0.008, 0.009, 16)
    for (const j of [0, 1]) {
      patch(body, 'Headlamp well', seal, 36, 2, (u, v) => cover(s, j, u).add(V(0, -0.194 * v, 0)))
      patch(body, 'Headlamp well', seal, 32, 2, (u, v) => cover(s, u, j).add(V(0, -0.194 * v, 0)))
      sweep(body, 'Cover gap', seal, 0.003, (t) => cover(s, j, t))
      sweep(body, 'Cover gap', seal, 0.003, (t) => cover(s, t, j))
    }
    patch(body, 'Bucket floor', seal, 16, 13, (u, v) => cover(s, u, v).add(V(0, -0.191, 0)))
  }
}

// The outer gas-discharge lamps have a convex projector, the inner high
// beams have a fluted reflector. Their textures use separate optical patterns.
function makeLens(projector: boolean) {
  const lens = mat(0xf3f4fa, projector ? 0.29 : 0.48, projector ? 0.115 : 0.207)
  lens.name = projector ? 'NA2 • HID low beam' : 'High beam reflector'
  lens.map = tex(256, 256, (c) => {
    const light = c.createRadialGradient(129, 124, 0, 128, 128, 130)
    const colors = projector
      ? [
          '#ffffff',
          '#e3efff',
          '#7194c1',
          '#344967',
          '#1a223b',
          '#809fce',
          '#d6e7f4',
          '#4e5361',
          '#14171d',
        ]
      : ['#ffffff', '#e9f0ff', '#616c7b', '#becbd4', '#dddce3', '#54555a', '#10131b']
    colors.forEach((col, i) => light.addColorStop(i / (colors.length - 1), col))
    c.fillStyle = light
    c.fillRect(0, 0, 256, 256)
    if (projector) {
      for (const [r, offset, width] of [
        [71, 0.15, 3.1],
        [81, 0.3, 2.4],
        [102, 0.65, 1.7],
      ]) {
        c.strokeStyle = '#def1ffbb'
        c.lineWidth = width
        c.beginPath()
        c.arc(128, 128, r, PI + offset, 2 * PI - offset)
        c.stroke()
      }
      const flare = c.createRadialGradient(105, 85, 0, 105, 85, 44)
      flare.addColorStop(0, '#ffffff')
      flare.addColorStop(0.1, '#f3fcffea')
      flare.addColorStop(1, '#9ec5ff00')
      c.fillStyle = flare
      c.fillRect(50, 30, 110, 110)
      return
    }
    for (let i = 0; i < 256; i += 8) {
      c.fillStyle = '#0508125e'
      c.fillRect(i, 0, 2, 256)
      c.fillStyle = '#ffffffa0'
      c.fillRect(i + 2, 0, 1, 256)
    }
    for (let i = 0; i < 256; i += 28) {
      c.fillStyle = '#09142388'
      c.fillRect(0, i, 256, 2)
    }
  })
  lens.emissiveMap = lens.map
  lens.emissive.set(projector ? 0xe5efff : 0xffdfb8)
  return lens
}
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  frontBody(body, f)
  const pivots: T.Group[] = []
  const low = makeLens(true),
    high = makeLens(false)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xddefff,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const glass = mat(0xafcada, 0.42, 0.139)
  glass.name = 'Headlamp lens'
  glass.transparent = true
  glass.depthWrite = false
  glass.opacity = 0.127
  glass.side = T.FrontSide
  const shroud = mat(0x1c1e24, 0.23, 0.39)
  shroud.name = 'Pop-up housing'
  const steel = mat(0x9da5b5, 0.74, 0.23)
  steel.name = 'HID projector retaining ring'
  const opticalTrim = mat(0x46546b, 0.78, 0.21)
  opticalTrim.name = 'Lens clamp'
  for (const s of [-1, 1]) {
    const origin = V(PIVOT_X, PIVOT_Y, s * 0.588)
    const lower = (p: T.Vector3) =>
      p
        .sub(origin)
        .applyAxisAngle(V(0, 0, 1), RISE)
        .add(origin)
    const g = new T.Group()
    g.name = 'Projector pair'
    const lid = (u: number, v: number) => cover(s, u, v)
    const bottom = (u: number, v: number) => {
      const p = lid(u, v)
      const b = V(-1.906 + 0.037 * u, 0.502, p.z)
      return lower(b).lerp(p, v * v)
    }
    patch(g, 'Retractable lamp cover', f.paint, 27, 26, lid, s < 0)
    for (const j of [0, 1]) {
      patch(g, 'Pop-up cheek', f.paint, 27, 7, (u, v) => lid(j, u).lerp(bottom(j, u), v))
      sweep(g, 'Lid edge', f.paint, 0.003, (t) => lid(j, t).add(V(0, -0.003, 0)))
      sweep(g, 'Lid flange', f.paint, 0.003, (t) => lid(t, j).add(V(0, -0.003, 0)))
    }
    patch(g, 'Painted bezel', f.paint, 28, 4, (u, v) => lid(u, 0).lerp(bottom(u, 0), v))
    patch(g, 'Lower case', f.dark, 26, 6, bottom)
    const frame = new T.Group()
    frame.position.copy(lower(V(-1.917, 0.628, s * 0.588)))
    frame.rotation.z = RISE + 0.022
    g.add(frame)
    const lights = new T.Group()
    frame.add(lights)
    lights.rotation.y = 0.158 * s
    function box(m: T.Material, l: number, h: number, w: number, r: number, x: number) {
      add(lights, 'Reflector', new RoundedBoxGeometry(l, h, w, 3, r), m, x)
    }
    box(f.seal, 0.041, 0.135, 0.259, 0.012, 0.013)
    box(shroud, 0.028, 0.119, 0.247, 0.011, 0.001)
    box(glass, 0.011, 0.109, 0.232, 0.005, -0.0315)
    for (const k of [-1, 1]) {
      const z = k * s * 0.0575
      const radius = k > 0 ? 0.048 : 0.043
      const ring = (r: number, m: T.Material, depth: number, x: number) => {
        add(
          lights,
          'Optical bezel',
          new T.CylinderGeometry(r, r, depth, 36).rotateZ(PI / 2),
          m,
          x,
          0,
          z,
        )
      }
      ring(radius + 0.006, f.seal, 0.012, -0.013)
      ring(radius + 0.003, f.chrome, 0.009, -0.016)
      ring(radius, k > 0 ? opticalTrim : high, 0.007, -0.02)
      if (k > 0) {
        ring(0.044, steel, 0.004, -0.024)
        ring(0.041, f.seal, 0.004, -0.0247)
        const dome = new T.CircleGeometry(0.0395, 48).rotateY(-PI / 2)
        const pos = dome.getAttribute('position')
        pos.setX(0, -0.0041)
        dome.computeVertexNormals()
        add(lights, 'Convex projector', dome, low, -0.027, 0, z)
      } else {
        add(
          lights,
          'Fluted lens',
          new T.CircleGeometry(radius * 0.975, 42).rotateY(-PI / 2),
          high,
          -0.024,
          0,
          z,
        )
      }
      for (const h of [-1, 1]) {
        add(
          lights,
          'Aiming screw',
          new T.CylinderGeometry(0.0024, 0.0024, 0.002, 8).rotateZ(PI / 2),
          steel,
          -0.014,
          h * 0.049,
          z + k * s * 0.046,
        )
      }
    }
    const glow = new T.Sprite(halo)
    glow.position.set(-0.056, 0, s * 0.055)
    glow.scale.set(0.577, 0.446, 1)
    lights.add(glow)
    merge(g)
    const pivot = new T.Group()
    pivot.name = s > 0 ? 'PopUp_L' : 'PopUp_R'
    pivot.position.copy(origin)
    g.position.copy(origin).negate()
    pivot.add(g)
    car.add(pivot)
    pivots.push(pivot)
  }
  let on = true,
    amount = 1
  function update() {
    const strength = on ? smooth(0.69, 0.954, amount) : 0
    low.emissiveIntensity = 0.034 + 3.75 * strength
    high.emissiveIntensity = 0.011 + 0.08 * strength
    halo.opacity = 0.525 * strength
    for (const p of pivots) p.rotation.z = -RISE * amount
  }
  function popUp(t: number) {
    amount = t
    update()
  }
  function headlights(lit: boolean) {
    on = lit
    update()
  }
  return { popUp, headlights }
}
