import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  PI,
  patch,
  sweep,
  add,
  mat,
  tex,
  smooth,
  mix,
  clamp,
  spline,
  haloTexture,
  type Finish,
} from './geometry'
import { plateMaterial } from './tail'
import { joinFront, sideFront } from './join'

type Merge = (g: T.Group) => void
type Point = T.Vector3
type Curve = (t: number) => Point
type Surface = (u: number, v: number) => Point

const X0 = -1.713
const X1 = -0.716
const AXLE = -1.16
const WHEEL_Y = 0.2888
const CLEARANCE = 0.328
const OUT = 0.677
const INNER = 0.402
const CUT = 0.229
const HALF = INNER / OUT
const sin = (t: number) => Math.sin(t * PI)
function named(name: string, color: number, metal = 0.14, rough = 0.32) {
  const m = mat(color, metal, rough)
  m.name = name
  return m
}

function tools(group: T.Group, s: number) {
  const signed = (p: Point) => {
    p.z *= s
    return p
  }
  const sheet = (name: string, m: T.Material, w: number, h: number, fn: Surface, flip = false) =>
    patch(group, name, m, w, h, (u, v) => signed(fn(u, v)), s > 0 ? flip : !flip)
  const line = (name: string, m: T.Material, r: number, fn: Curve, n = 40) =>
    sweep(group, name, m, r, (t) => signed(fn(t)), n)
  return { sheet, line, signed }
}

function hood(u: number, t: number) {
  const tip = -1.909 + 0.058 * u * u
  const x = mix(tip, X1, t),
    z = u * mix(OUT, 0.664, t)
  const crown = spline(
    [
      [0, 0.583],
      [0.126, 0.646],
      [0.338, 0.714],
      [0.68, 0.764],
      [1, 0.788],
    ],
    t,
  )
  const crease = mix(0.388, 0.334, t)
  const out = smooth(crease, crease + 0.025, z)
  const p = V(x, crown - 0.012 * u * u + 0.009 * out * smooth(0.003, 0.31, t), z)
  return p.lerp(V(x, joinFront(z / WIDTH).y, z), smooth(0.766, 1, t))
}
const lid = (u: number, v: number) => hood(mix(HALF, 1, u), v * CUT)
function bird() {
  const m = named('AW11 eagle', 0xffffff, 0.105, 0.52)
  m.map = tex(512, 496, (c) => {
    const path = new Path2D('M16 28 Q244 1 495 28 Q531 364 256 490 Q-18 371 16 28Z')
    c.save()
    c.clip(path)
    for (let i = 0; i < 21; i++)
      for (let j = 0; j < 21; j++) {
        c.fillStyle = (i + j) % 2 ? '#ce2730' : '#991a2a'
        c.fillRect(i * 25, j * 25, 25, 25)
      }
    c.restore()
    c.strokeStyle = '#1c1e23'
    c.lineWidth = 34
    c.stroke(path)
    c.strokeStyle = '#c5b8a9'
    c.lineWidth = 5
    c.stroke(path)
    c.fillStyle = '#faf6e9'
    c.fill(
      new Path2D(
        'M234 92L271 93 299 154 329 243 287 235 257 168 221 232 188 245 221 143 244 117 217 117Z',
      ),
    )
    c.fill(new Path2D('M252 199L263 199 265 341 245 341Z'))
    for (let j = 0; j < 2; j++) {
      c.save()
      if (j === 1) {
        c.translate(512, 0)
        c.scale(-1, 1)
      }
      c.fill(
        new Path2D(
          'M243 218L233 330 205 337Z M205 234 L190 281 155 270 151 284 186 294 199 288 217 224Z',
        ),
      )
      for (let i = 0; i < 8; i++) {
        c.save()
        c.translate(239, 161)
        c.rotate(-i * 0.101)
        c.fill(new Path2D('M-20 4 L-193 -31 Q-187 -16 -166 -13 L-22 11Z'))
        c.restore()
      }
      c.restore()
    }
    c.fillStyle = '#10121a'
    c.fillRect(238, 102, 11, 7)
  })
  m.alphaTest = 0.48
  m.emissiveMap = m.map
  m.emissive.setHex(0xfffaf0)
  m.emissiveIntensity = 0.091
  return m
}

function hoodAssembly(body: T.Group, f: Finish, s: number) {
  const { sheet, line } = tools(body, s)
  sheet('Luggage lid', f.paint, 48, 52, (u, v) => hood(u * HALF, v))
  sheet('Luggage lid outer', f.paint, 24, 42, (u, v) => hood(mix(HALF, 1, u), mix(CUT, 1, v)))
  line('Bonnet channel', f.seal, 0.00255, (t) => hood(1, t))
  line('Bonnet shut line', f.seal, 0.00255, (u) => hood(u, 0))
  const p = hood(0.553, 0.914)
  add(
    body,
    'Screen jet',
    new RoundedBoxGeometry(0.018, 0.01, 0.018, 2, 0.004),
    f.dark,
    p.x,
    p.y + 0.002,
    s * p.z,
  )
  if (s === 1) {
    patch(body, 'Bonnet emblem', bird(), 26, 28, (u, v) => {
      const p = hood(Math.abs(2 * u - 1) * 0.049, 0.086 + 0.069 * v)
      p.y += 0.0037
      p.z *= Math.sign(u - 0.5)
      return p
    })
  }
}
function glass() {
  const m = named('Koito H4 sealed beam', 0xe7e6e0, 0.38, 0.189)
  const texture = tex(512, 320, (c) => {
    const grad = c.createRadialGradient(260, 160, 0, 260, 160, 260)
    for (const [pos, col] of [
      [0, '#fff6d3'],
      [0.128, '#fffef1'],
      [0.246, '#b6b0a7'],
      [0.56, '#d5d3cf'],
      [0.769, '#bbb5a6'],
      [1, '#797774'],
    ] as const)
      grad.addColorStop(pos, col)
    c.fillStyle = grad
    c.fillRect(0, 0, 512, 320)
    for (let k = 0; k < 4; k++) {
      const top = k * 80
      for (let i = 0; i < 512; i += k === 1 ? 9 : 16) {
        c.fillStyle = '#2e28225e'
        c.fillRect(i, top, 2, 80)
        c.fillStyle = '#ffffff99'
        c.fillRect(i + 3, top, 3, 80)
      }
    }
    for (let j = 0; j < 320; j += 16) {
      c.fillStyle = '#20191733'
      c.fillRect(0, j, 512, 2)
      c.fillStyle = '#ffffff60'
      c.fillRect(0, j + 2, 512, 2)
    }
    c.strokeStyle = '#fffbd9ac'
    c.lineWidth = 6
    c.strokeRect(12, 10, 488, 300)
    c.fillStyle = '#fff9ed'
    c.font = 'bold 14px sans-serif'
    c.fillText('KOITO', 225, 291)
  })
  m.map = m.emissiveMap = texture
  m.emissive.setHex(0xffdfad)
  return m
}

function createPods(body: T.Group, car: T.Group, f: Finish, merge: Merge) {
  const angle = 0.766
  const beams = glass(),
    flare = haloTexture()
  const shells = named('Retractor cheeks', 0x131418, 0.164, 0.429)
  const lamps: T.Group[] = [],
    glows: T.Sprite[] = []
  for (const s of [1, -1]) {
    const hinge = new T.Group(),
      bucket = new T.Group()
    hinge.name = 'Pod_' + (s > 0 ? 'L' : 'R')
    bucket.name = 'Retractable headlight'
    const fixed = tools(body, s)
    const { sheet, line } = tools(bucket, s)
    const pivot = lid(0.5, 1)
    const axis = V(0, 0, 1)
    const roll = (p: Point, a: number) => p.sub(pivot).applyAxisAngle(axis, a).add(pivot)
    const closed = (p: Point) => roll(p, angle)
    const top = (u: number) => roll(lid(u, 0), -angle)
    const midpoint = top(0.5)
    const cx = midpoint.x + 0.015,
      cy = midpoint.y - 0.109
    const base = (u: number) => V(cx + 0.006, cy - 0.095, top(u).z)
    const under: Surface = (u, v) =>
      base(u)
        .lerp(roll(lid(u, 1), -angle), v)
        .add(V(0, -0.055 * sin(v), 0))
    sheet('Retractor cover', f.paint, 30, 22, lid)
    sheet('Retractor underside', shells, 24, 10, (u, v) => lid(u, v).add(V(0, -0.008, 0)))
    sheet('Pod face', shells, 32, 6, (u, v) => closed(top(u).lerp(base(u), v)))
    sheet('Pod floor', shells, 28, 15, (u, v) => closed(under(u, v)))
    for (const a of [0, 1]) {
      line('Cover joint', f.seal, 0.0026, (t) => lid(t, a), 32)
      line('Cover edge', f.seal, 0.0021, (t) => lid(a, t), 24)
      sheet('Headlight housing', shells, 30, 7, (u, v) =>
        closed(roll(lid(a, u), -angle).lerp(under(a, u), v)),
      )
      sheet('Painted brow', f.paint, 30, 4, (u, v) => {
        const p = lid(a, u)
        p.y -= 0.03 * v * (1 - u) * smooth(0, 0.16, u)
        p.z += (a ? 1 : -1) * 0.001
        return p
      })
      for (const fn of [(t: number) => lid(a, t), (t: number) => lid(t, a)]) {
        fixed.sheet('Recess', f.seal, 30, 3, (u, v) => {
          const p = fn(u)
          p.y = mix(0.405, p.y - 0.001, v)
          return p
        })
      }
    }
    fixed.sheet('Light well', f.seal, 18, 14, (u, v) => {
      const p = lid(u, v)
      p.y = 0.405
      return p
    })
    const unit = new T.Group()
    unit.position.copy(fixed.signed(closed(V(cx, cy, midpoint.z))))
    unit.rotation.z = angle - 0.031
    bucket.add(unit)
    const box = (n: string, m: T.Material, x: number, d: number, h: number, w: number, r: number) =>
      add(unit, n, new RoundedBoxGeometry(d, h, w, 3, r), m, x)
    box('Surround', shells, -0.004, 0.034, 0.17, 0.245, 0.014)
    box('Rubber gasket', f.seal, -0.019, 0.019, 0.154, 0.218, 0.01)
    box('Chrome bezel', f.chrome, -0.024, 0.019, 0.14, 0.208, 0.009)
    box('Beam glass', beams, -0.03, 0.022, 0.131, 0.199, 0.011)
    for (const b of [-1, 1])
      for (const k of [-1, 1]) {
        const screw = add(
          unit,
          'Bezel screw',
          new T.CylinderGeometry(0.003, 0.003, 0.004, 10),
          f.chrome,
          -0.021,
          b * 0.074,
          0.114 * k,
        )
        screw.rotation.z = PI / 2
      }
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: flare,
        depthWrite: false,
        transparent: true,
        color: 0xffdeb0,
        opacity: 0.512,
        toneMapped: false,
        blending: T.AdditiveBlending,
      }),
    )
    glow.position.x = -0.048
    // A camera-facing sprite intersects a tilted rectangular lens. The view
    // factor keeps its halo concentric with the reflector and hides it when
    // the eye moves around to the side or back of the car.
    const eye = V(0, 0, 0)
    glow.material.depthTest = false
    glow.onBeforeRender = (_renderer, _scene, camera) => {
      camera.getWorldPosition(eye)
      unit.worldToLocal(eye).sub(glow.position).normalize()
      glow.material.opacity = 0.615 * smooth(0.24, 0.884, -eye.x)
    }
    glow.scale.set(0.523, 0.454, 1)
    glows.push(glow)
    unit.add(glow)
    merge(bucket)
    hinge.position.copy(fixed.signed(pivot))
    bucket.position.copy(hinge.position).multiplyScalar(-1)
    hinge.add(bucket)
    car.add(hinge)
    lamps.push(hinge)
  }
  let lift = 0,
    lit = false
  function apply() {
    beams.emissiveIntensity = lit ? 2.82 * smooth(0.71, 1, lift) : 0
    for (const g of glows) g.visible = lit && lift > 0.865
  }
  function setPods(p: number) {
    lift = clamp(p)
    for (const pod of lamps) pod.rotation.z = -angle * lift
    apply()
  }
  const light = (on: boolean) => {
    lit = on
    apply()
  }
  setPods(0)
  return { light, setPods }
}

const WIDTH = 0.793
const SIDE = [
  [X0, 0.581, 0.782],
  [-1.645, 0.615, 0.79],
  [-1.489, 0.655, 0.796],
  [-1.258, 0.699, 0.798],
  [-1.004, 0.737, 0.796],
  [X1, 0.768, 0.793],
]
const shoulder = (x: number) => spline(SIDE, x)
const width = (x: number) => spline(SIDE, x, 2)
// The arch has a light convex blister which picks up the reflections of the
// rocker, rather than a cylinder superimposed on the fender.
function wall(x: number, y: number) {
  const h = shoulder(x)
  const u = clamp((h - y) / (h - 0.143))
  const dz = sideFront(mix(0.768, 0.143, u)).z - WIDTH
  const d = Math.hypot(x - AXLE, Math.max(0, y - WHEEL_Y)) - CLEARANCE
  const flare = (1 - smooth(0.0, 0.085, d)) * (0.024 - 0.008 * (1 - smooth(0.0, 0.019, d)))
  const z = width(x) + dz + flare * (1 - smooth(h - 0.035, h, y))
  return V(x, y, z)
}
function panel(u: number, v: number) {
  const p = hood(1, u)
  const x = mix(X0, X1, u)
  const b = V(x, shoulder(x), width(x))
  const q = p.lerp(b, v)
  q.y += 0.011 * sin(v) * (1 - 0.68 * u)
  q.y = mix(q.y, joinFront(q.z / WIDTH).y, smooth(0.785, 1, u))
  return q
}
function fender(body: T.Group, s: number, f: Finish) {
  const { sheet, line } = tools(body, s)
  sheet('Fender crown', f.paint, 72, 22, panel, true)
  line('Fender shoulder', f.paint, 0.0016, (u) => panel(u, 1), 66)
  const start = 0.496
  const range = Math.sqrt(CLEARANCE ** 2 - (start - WHEEL_Y) ** 2)
  const arcX = (y: number, d: number) =>
    AXLE + d * Math.sqrt(CLEARANCE ** 2 - Math.max(y - WHEEL_Y, 0) ** 2)
  for (const d of [1, -1]) {
    const end = d === 1 ? X1 : X0
    for (const [lo, hi, m] of [
      [0.143, 0.245, f.lower],
      [0.245, 0.456, f.lower],
      [0.456, start, f.strip],
    ] as const) {
      const n = lo < 0.456 ? 20 : 8
      const lon = (u: number, v: number) => {
        const y = mix(lo, hi, v)
        const p = wall(mix(end, arcX(y, d), u), y)
        if (lo === 0.456)
          p.z += spline(
            [
              [0, 0],
              [0.1, 0.004],
              [0.76, 0.006],
              [0.84, 0.006],
              [1, 0],
            ],
            v,
          )
        return p
      }
      sheet('Fender skirt', m, 24, n, lon, d === 1)
      if (lo === 0.456) {
        sheet('Moulding insert', f.lower, 24, 4, (u, v) =>
          lon(u, mix(0.62, 0.8, v)).add(V(0, 0, 0.0007)),
        )
      }
    }
    const inboard = AXLE + d * range
    sheet(
      'Front wing',
      f.paint,
      40,
      28,
      (u, v) => {
        const x = mix(end, inboard, u)
        return wall(x, mix(start, shoulder(x), v))
      },
      d === 1,
    )
    const edge = (v: number) => {
      const y = mix(0.143, start, v)
      return wall(arcX(y, d), y)
    }
    line('Wheel lip', f.lower, 0.0034, (v) => edge(v * 0.886))
    line('Wheel lip', f.strip, 0.0034, (v) => edge(0.886 + v * 0.114))
    sheet('Arch flange', f.lower, 44, 2, (u, v) => edge(u).add(V(0, 0, -0.013 * v)))
    sheet('Wheel tub', f.seal, 44, 6, (u, v) => edge(u).add(V(-0.0003 * d, 0, -0.282 * v)))
    const sill = (u: number) => wall(mix(AXLE + d * CLEARANCE, end, u), 0.143)
    sheet('Lower pan', f.seal, 26, 2, (u, v) => sill(u).add(V(0, -0.008 * v, -0.006 * v)))
    sheet('Sill underside', f.seal, 16, 3, (u, v) => sill(u).lerp(V(sill(u).x, 0.131, 0), v))
  }
  const arch = (t: number) => {
    const x = AXLE + mix(-range, range, t)
    return wall(x, WHEEL_Y + Math.sqrt(Math.max(0, CLEARANCE ** 2 - (x - AXLE) ** 2)))
  }
  sheet('Arch', f.paint, 70, 18, (u, v) => {
    const b = arch(u)
    return wall(b.x, mix(b.y, shoulder(b.x), v))
  })
  sheet('Arch flange', f.paint, 70, 3, (u, v) => arch(u).add(V(0, 0, -0.015 * v)))
  sheet('Arch liner', f.seal, 70, 8, (u, v) => arch(u).add(V(0, 0.0005 - 0.019 * v, -0.29 * v)))
  sheet('Wheel well', f.seal, 42, 8, (u, v) =>
    V(mix(AXLE - CLEARANCE, AXLE + CLEARANCE, u), mix(0.134, 0.657, v), 0.56),
  )
  line('Arch radius', f.paint, 0.0038, arch, 70)
  const skirt = (u: number) => {
    const x = mix(X0, AXLE - CLEARANCE, u)
    return wall(x, 0.244)
  }
  line('Air dam seam', f.dark, 0.0022, skirt)
  const apron = (u: number) => {
    const x = mix(AXLE + CLEARANCE, X1, u)
    return wall(x, 0.218 + 0.029 * u)
  }
  line('Side skirt seam', f.dark, 0.0018, apron)
  line('Bumper cut', f.dark, 0.002, (t) => wall(X0, mix(0.242, 0.581, t)))
  line('Outer bumper cut', f.dark, 0.002, (t) => panel(0, t))
}

const FASCIA = [
  [0.143, -1.927],
  [0.151, -1.932],
  [0.176, -1.922],
  [0.231, -1.898],
  [0.245, -1.898],
  [0.258, -1.888],
  [0.302, -1.887],
  [0.339, -1.912],
  [0.35, -1.962],
  [0.366, -1.988],
  [0.388, -2.001],
  [0.437, -2.005],
  [0.454, -2.003],
  [0.462, -1.998],
  [0.483, -1.999],
  [0.496, -1.995],
  [0.51, -1.99],
  [0.544, -1.954],
  [0.575, -1.914],
]
const ROUND = 0.648
const flareX = (y: number) => spline(FASCIA, y)
function front(u: number, y: number) {
  const x = flareX(y)
  return V(x + (0.051 + 0.014 * smooth(0.402, 0.575, y)) * u * u, y, ROUND * u)
}
function corner(t: number, y: number) {
  const a = front(1, y)
  const b = wall(X0, y)
  const q = 1 - t
  const x = a.x + (b.x - a.x) * (t * t)
  const z = a.z + (b.z - a.z) * (1 - q * q)
  return V(x + 0.022 * t * q, y, z)
}
function frontBand(body: T.Group, s: number, f: Finish) {
  const { sheet, line } = tools(body, s)
  function segment(a: number, b: number, lo: number, hi: number, m: T.Material, round = false) {
    const marks = [lo, ...FASCIA.map((r) => r[0]).filter((y) => y > lo && y < hi), hi]
    const count = (m === f.strip ? 6 : 3) * (marks.length - 1)
    sheet('Apron', m, Math.max(6, Math.round((b - a) * (round ? 28 : 56))), count, (u, v) => {
      const k = v * (marks.length - 1)
      const i = Math.min(marks.length - 2, Math.floor(k))
      const y = mix(marks[i], marks[i + 1], k - i)
      const point = (round ? corner : front)(mix(a, b, u), y)
      if (m === f.strip) {
        const offset = spline(
          [
            [0, 0],
            [0.1, 0.004],
            [0.76, 0.006],
            [0.84, 0.006],
            [1, 0],
          ],
          (y - 0.456) / 0.04,
        )
        const z = round ? smooth(0, 1, u) : 0.0
        point.add(V(-offset * (1 - z), 0, offset * z))
      }
      return point
    })
  }
  const air = 0.725
  const lampStart = 0.662,
    lampEnd = 0.989
  segment(0, 1, 0.143, 0.18, f.lower)
  segment(air, 1, 0.18, 0.346, f.lower)
  segment(0, 1, 0.346, 0.372, f.lower)
  segment(0, lampStart, 0.372, 0.453, f.lower)
  segment(lampEnd, 1, 0.372, 0.453, f.lower)
  segment(0, 1, 0.453, 0.456, f.lower)
  segment(0, 1, 0.456, 0.496, f.strip)
  segment(0, 1, 0.496, 0.575, f.paint)
  segment(0, 1, 0.143, 0.456, f.lower, true)
  segment(0, 1, 0.456, 0.496, f.strip, true)
  segment(0, 1, 0.496, 0.575, f.paint, true)
  for (const round of [true, false]) {
    sheet('Moulding insert', f.lower, round ? 28 : 56, 4, (u, v) => {
      const y = mix(0.456, 0.496, mix(0.62, 0.8, v))
      const point = (round ? corner : front)(u, y)
      const z = round ? smooth(0, 1, u) : 0.0
      const k = 0.0068
      return point.add(V(-k * (1 - z), 0, k * z))
    })
  }
  sheet('Bumper upper rail', f.paint, 50, 3, (u, v) =>
    front(u, 0.575).lerp(hood((u * ROUND) / OUT, 0), v),
  )
  sheet('Bumper upper return', f.paint, 36, 6, (u, v) => {
    const p = corner(u, 0.575).lerp(panel(0, u), v)
    const c = front(1, 0.575).lerp(hood(ROUND / OUT, 0), v)
    p.addScaledVector(c.sub(corner(0, 0.575).lerp(panel(0, 0), v)), 1 - smooth(0, 0.53, u))
    return p
  })
  sheet('Underside', f.seal, 42, 5, (u, v) => front(u, 0.143).lerp(V(X0, 0.134, ROUND * u), v))
  sheet('Underside return', f.seal, 28, 2, (u, v) => {
    const p = corner(u, 0.143)
    p.x = mix(p.x, X0, v)
    p.y -= 0.009 * v
    return p
  })
  line('Spoiler division', f.dark, 0.0017, (t) => front(0, mix(0.143, 0.18, t)), 7)
  line('Lip division', f.dark, 0.0019, (t) => corner(t, 0.245))
  line('Lip division', f.dark, 0.0019, (t) => front(mix(air, 1, t), 0.245))
  line('Trim under headlamp', f.seal, 0.0052, (t) => hood(mix(HALF, 1, t), 0).add(V(-0.003, 0, 0)))
  const grille = (u: number, v: number, d: number) => {
    const p = front(air * u, mix(0.18, 0.346, v))
    const corner = smooth(0.86, 1, u) * smooth(0.36, 0.0, v)
    p.x += d
    p.y += 0.017 * corner
    p.z -= 0.036 * corner
    return p
  }
  const darkVanes = named('Radiator slats', 0x05060a, 0.036, 0.821)
  const recessed = new T.MeshBasicMaterial({ color: 0x040509, side: T.DoubleSide })
  recessed.name = 'Black radiator recess'

  sheet('Radiator core', recessed, 34, 16, (u, v) => grille(u, v, 0.125))
  sheet('Duct inner wall', recessed, 24, 3, (u, v) => grille(1, u, 0.126 * v))
  sheet('Grille return', f.strip, 15, 5, (u, v) =>
    grille(1, u, 0).lerp(front(air, mix(0.18, 0.346, u)), v),
  )
  sheet('Duct base', recessed, 32, 3, (u, v) => grille(u, 0, 0.125 * v))
  sheet('Duct ceiling', recessed, 32, 3, (u, v) => grille(u, 1, 0.125 * v))
  sheet('Grille bevel', f.strip, 15, 4, (u, v) => grille(u, 0, 0).lerp(front(air * u, 0.18), v))
  for (let i = 0; i < 4; i++) {
    const v = 0.156 + i * 0.226
    sheet('Slat', darkVanes, 32, 3, (u, t) => grille(u, v, 0.036 + 0.04 * t).add(V(0, t * 0.004, 0)))
    line('Slat edge', darkVanes, 0.0034, (u) => grille(u, v, 0.036), 22)
  }
  for (let i = 0; i < 4; i++)
    line('Duct support', darkVanes, 0.0035, (t) => grille(0.138 + 0.24 * i, t, 0.06), 10)
  for (let i = 0; i < 16; i++)
    line('Radiator fin', darkVanes, 0.0009, (t) => grille(t, 0.028 + i * 0.062, 0.122), 9)
  const signal = (u: number, v: number, d: number) =>
    front(mix(lampStart, lampEnd, u), mix(0.372, 0.453, v)).add(V(d, 0, 0))
  sheet('Lamp socket', f.seal, 22, 6, (u, v) => signal(u, v, 0.043))
  for (const end of [0, 1]) {
    sheet('Lamp return', f.lower, 18, 4, (u, v) => signal(u, end, v * 0.044))
    sheet('Lamp return', f.lower, 8, 4, (u, v) => signal(end, u, v * 0.044))
    line('Turn lens reveal', f.lower, 0.0025, (u) => signal(u, end, 0), 16)
    line('Turn lens reveal', f.lower, 0.0025, (u) => signal(end, u, 0), 6)
  }
  return signal
}

function orangeLens() {
  const m = named('Koito amber marker', 0xe8821a, 0.156, 0.266)
  m.map = tex(320, 120, (c) => {
    const color = c.createLinearGradient(0, 0, 0, 120)
    color.addColorStop(0, '#8f6b4e')
    color.addColorStop(0.28, '#fbe8dc')
    color.addColorStop(0.64, '#d7a377')
    color.addColorStop(0.92, '#ba955e')
    c.fillStyle = color
    c.fillRect(0, 0, 320, 120)
    c.fillStyle = '#36131195'
    c.fillRect(91, 0, 229, 120)
    c.fillStyle = '#fff3cd'
    c.fillRect(80, 0, 5, 120)
    c.fillStyle = '#3a2414'
    c.fillRect(85, 0, 6, 120)
    for (let x = 0; x < 320; x += 10) {
      c.fillStyle = '#ffffff88'
      c.fillRect(x, 0, 2, 120)
      c.fillStyle = '#39282099'
      c.fillRect(x + 3, 0, 2, 120)
    }
  })
  m.emissiveMap = m.map
  m.emissive.setHex(0xff7016)
  return m
}
function signals(body: T.Group, f: Finish, s: number, m: T.Material) {
  const { line, sheet } = tools(body, s)
  const signal = frontBand(body, s, f)
  const lens: Surface = (u, v) =>
    signal(0.035 + 0.93 * u, 0.079 + 0.842 * v, 0.026 - 0.006 * sin(u) * sin(v))
  sheet('Turn indicator', m, 24, 10, lens)
  for (const a of [0, 1]) {
    line('Turn indicator gasket', f.dark, 0.003, (t) => lens(t, a), 19)
    line('Turn indicator gasket', f.dark, 0.003, (t) => lens(a, t), 9)
    line('Lens ribs', f.seal, 0.001, (t) => lens(a === 0 ? 0.212 : 0.853, t), 7)
  }
  for (const d of [-1, 1]) {
    const p = lens(0.5 + 0.412 * d, 0.5)
    const screw = add(
      body,
      'Screw',
      new T.CylinderGeometry(0.003, 0.003, 0.002, 10),
      f.dark,
      p.x - 0.001,
      p.y,
      s * p.z,
    )
    screw.rotation.z = PI / 2
  }
  // On the Japanese-market AW11 the repeater sits on the front fender aft of the wheel.
  const p = wall(-0.776, 0.551)
  const shell = add(
    body,
    'Fender repeater housing',
    new RoundedBoxGeometry(0.073, 0.042, 0.012, 2, 0.005),
    f.dark,
    p.x,
    p.y,
    s * (p.z + 0.003),
  )
  shell.rotation.x = -0.06 * s
  const oval = add(
    body,
    'Repeater',
    new RoundedBoxGeometry(0.067, 0.036, 0.014, 3, 0.006),
    m,
    p.x,
    p.y,
    s * (p.z + 0.008),
  )
  oval.rotation.x = -0.06 * s
}

function frontTrim(body: T.Group, f: Finish) {
  const letters = named('Toyota nose script', 0xede7d9, 0.39, 0.27)
  letters.map = tex(768, 128, (c) => {
    c.fillStyle = '#e9e8e4'
    c.strokeStyle = '#1c1d21'
    c.font = '900 140px Arial, sans-serif'
    c.lineWidth = 7
    c.textAlign = 'center'
    c.strokeText('TOYOTA', 384, 111, 731)
    c.fillText('TOYOTA', 384, 111, 731)
  })
  letters.alphaTest = 0.49
  patch(body, 'TOYOTA script', letters, 40, 12, (u, v) => {
    const p = front(0.204 * Math.abs(2 * u - 1), mix(0.523, 0.556, v))
    p.x -= 0.0025
    p.z *= Math.sign(u - 0.5)
    return p
  })
  const plate = new T.Group()
  plate.name = 'Front licence plate'
  plate.position.set(-1.975, 0.262, 0)
  plate.rotation.z = 0.194
  add(plate, 'Number plate support', new RoundedBoxGeometry(0.031, 0.15, 0.308, 3, 0.009), f.dark, 0.018)
  add(plate, 'Plate rim', new RoundedBoxGeometry(0.008, 0.165, 0.33, 2, 0.004), f.chrome)
  const face = add(plate, 'Registration', new T.PlaneGeometry(0.33, 0.165), plateMaterial(), -0.0044)
  face.rotation.y = -PI / 2
  for (const side of [-1, 1]) {
    const bolt = add(
      plate,
      'Plate stud',
      new T.CylinderGeometry(0.005, 0.005, 0.0065, 6),
      f.chrome,
      -0.006,
      0.061,
      0.103 * side,
    )
    bolt.rotation.z = PI / 2
  }
  body.add(plate)
}
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: Merge) {
  const orange = orangeLens()
  for (const s of [1, -1]) {
    hoodAssembly(body, f, s)
    fender(body, s, f)
    signals(body, f, s, orange)
  }
  frontTrim(body, f)
  const { setPods, light } = createPods(body, car, f, merge)
  const lights = (on: boolean) => {
    light(on)
    orange.emissiveIntensity = on ? 0.94 : 0
  }
  lights(false)
  return { setPods, lights }
}
