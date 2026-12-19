import * as T from 'three'
import { add, mat, mix, patch, PI, smooth, spline, sweep, tex, V, type Finish } from './geometry'

// Stations of the moulded nose. Longitudinal profile and wing seam are
// independent curves so the intake lips sweep back towards the front tires.
const WING = [
  [0.14, 0.788],
  [0.182, 0.799],
  [0.26, 0.811],
  [0.328, 0.827],
  [0.34, 0.827],
  [0.364, 0.831],
  [0.453, 0.833],
  [0.512, 0.824],
  [0.567, 0.805],
]
const PROFILE = [
  [0.14, -2.096],
  [0.164, -2.104],
  [0.177, -2.108],
  [0.188, -2.11],
  [0.228, -2.105],
  [0.284, -2.106],
  [0.328, -2.115],
  [0.335, -2.12],
  [0.352, -2.129],
  [0.379, -2.136],
  [0.402, -2.138],
  [0.427, -2.136],
  [0.449, -2.129],
  [0.46, -2.119],
]
const PLAN = [
  [-0.24, 0.974, -0.294],
  [0, 1, 0],
  [0.24, 0.974, 0.294],
  [0.4, 0.93, 0.49],
  [0.51, 0.878, 0.62],
  [0.605, 0.813, 0.733],
  [0.707, 0.724, 0.852],
  [0.786, 0.616, 0.939],
  [0.844, 0.483, 0.98],
  [0.92, 0.258, 0.996],
  [1, 0, 1],
]

function face(s: number, u: number, y: number) {
  const lift = 0.027 * smooth(0.367, 0.847, u) * smooth(0.99, 0.841, u) * smooth(0.316, 0.452, y)
  const projection = spline(PLAN, u)
  const x = -1.79 + (spline(PROFILE, y) + 1.79) * projection
  return V(x, y + lift, s * spline(PLAN, u, 2) * spline(WING, y))
}

function joint(s: number, u: number) {
  if (u <= 0.79) {
    const k = u / 0.79
    return V(-1.968 + 0.076 * k * k, 0.548 + 0.007 * k * k, s * 0.725 * k)
  }
  const a = (PI * 0.5 * (u - 0.79)) / 0.21
  return V(-1.79 - 0.102 * Math.cos(a), 0.555 + 0.012 * Math.sin(a), s * (0.725 + 0.08 * Math.sin(a)))
}

function brow(s: number, u: number, v: number) {
  const p = face(s, u, 0.46),
    q = joint(s, u)
  const dx = q.x - p.x
  p.lerp(q, v)
  p.x -= dx * 0.325 * v * (1 - v)
  p.y += 0.015 * Math.sin(v * PI) * (1 - smooth(0.67, 1, u))
  p.z += s * 0.007 * Math.sin(v * PI) * smooth(0.34, 0.95, u)
  if (u > 0.9) {
    const edge = spline(WING, mix(0.46, 0.567, v)) - mix(spline(WING, 0.46), 0.805, v)
    p.z += s * smooth(0.9, 1, u) * (edge - 0.007 * Math.sin(v * PI))
  }
  return p
}

function fins() {
  const m = mat(0xffffff, 0.24, 0.49)
  m.name = 'Radiator fins'
  m.map = tex(256, 128, (c) => {
    c.fillStyle = '#040509'
    c.fillRect(0, 0, 256, 128)
    for (let j = 0; j < 256; j += 8) {
      c.fillStyle = '#252a32'
      c.fillRect(j, 0, 1.4, 128)
      c.fillStyle = '#0a0c10'
      c.fillRect(j + 2, 0, 2, 128)
    }
    c.fillStyle = '#17191f'
    for (let j = 4; j < 128; j += 11) c.fillRect(0, j, 256, 1.5)
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  m.map.repeat.set(1.8, 1)
  return m
}

function lens() {
  const m = mat(0xffffff, 0.18, 0.19)
  m.name = 'Clear position and indicator lenses'
  m.map = tex(1024, 256, (c) => {
    const base = c.createLinearGradient(0, 0, 0, 256)
    for (const [i, col] of ['#434856', '#c2c8d4', '#eaebec', '#aaadb7', '#494d58'].entries())
      base.addColorStop(i * 0.25, col)
    c.fillStyle = base
    c.fillRect(0, 0, 1024, 256)
    // The two amber bulbs sit behind a single prismatic clear cover.
    for (const x of [178, 507]) {
      const bulb = c.createRadialGradient(x, 128, 7, x, 128, 130)
      bulb.addColorStop(0, '#fee3b2')
      bulb.addColorStop(0.28, '#ffa046d0')
      bulb.addColorStop(0.72, '#bb572390')
      bulb.addColorStop(1, '#af541200')
      c.fillStyle = bulb
      c.fillRect(x - 130, 0, 260, 256)
    }
    for (const x of [338, 660]) {
      c.fillStyle = '#1f21348a'
      c.fillRect(x, 0, 9, 256)
      c.fillStyle = '#ffffffbf'
      c.fillRect(x + 9, 0, 5, 256)
    }
    for (let x = 0; x < 1024; x += 13) {
      c.fillStyle = '#18172351'
      c.fillRect(x, 0, 3, 256)
      c.fillStyle = '#ffffffcc'
      c.fillRect(x + 4, 0, 3, 256)
    }
    for (let y = 0; y < 256; y += 32) {
      c.fillStyle = '#31313e92'
      c.fillRect(0, y, 1024, 6)
      c.fillStyle = '#ffffff89'
      c.fillRect(0, y + 6, 1024, 3)
    }
    c.strokeStyle = '#282a30'
    c.lineWidth = 13
    c.strokeRect(0, 0, 1024, 256)
    c.strokeStyle = '#eee'
    c.lineWidth = 3
    c.strokeRect(11, 11, 1002, 234)
    for (const x of [46, 974]) {
      c.fillStyle = '#24262f'
      c.beginPath()
      c.arc(x, 130, 11, 0, 2 * PI)
      c.fill()
      c.fillStyle = '#b4bcc7'
      c.fillRect(x - 7, 128, 14, 4)
    }
  })
  m.emissiveMap = m.map
  m.emissive.setHex(0xffe5c1)
  return m
}

// Horizontal limits of the three real openings on each half of the bumper.
type Opening = { bottom: number; top: number; left: number; right: number; radius: number }
const CORE = { bottom: 0.201, top: 0.361, left: 0, right: 0.41, radius: 0.02 }
const DUCT = { bottom: 0.217, top: 0.331, left: 0.442, right: 0.775, radius: 0.022 }
const FLASH = { bottom: 0.388, top: 0.453, left: 0.424, right: 0.798, radius: 0.014 }
function inset(o: Opening, y: number) {
  const d = Math.max(0, o.radius - Math.min(y - o.bottom, o.top - y))
  return o.radius - Math.sqrt(Math.max(0, o.radius * o.radius - d * d))
}
const start = (o: Opening, y: number) => (o.left === 0 ? 0 : o.left + inset(o, y))
const end = (o: Opening, y: number) => {
  const taper = o === DUCT ? 0.042 : o === CORE ? 0.006 : 0.011
  return o.right - inset(o, y) - (taper * (o.top - y)) / (o.top - o.bottom)
}

function cover(body: T.Group, f: Finish, s: number) {
  type Edge = (y: number) => number
  const land = (lo: number, hi: number, l: Edge, r: Edge, w: number, h: number) => {
    patch(
      body,
      'Urethane bumper',
      f.paint,
      w,
      h,
      (u, v) => {
        const y = mix(lo, hi, v)
        return face(s, mix(l(y), r(y), u), y)
      },
      s < 0,
    )
  }
  const full = (a: number, b: number, n: number) =>
    land(
      a,
      b,
      () => 0,
      () => 1,
      100,
      n,
    )
  full(0.177, CORE.bottom, 4)
  for (const [a, b] of [
    [CORE.bottom, DUCT.bottom],
    [DUCT.top, CORE.top],
  ]) {
    land(
      a,
      b,
      (y) => end(CORE, y),
      () => 1,
      62,
      13,
    )
  }
  land(
    DUCT.bottom,
    DUCT.top,
    (y) => end(CORE, y),
    (y) => start(DUCT, y),
    6,
    26,
  )
  land(
    DUCT.bottom,
    DUCT.top,
    (y) => end(DUCT, y),
    () => 1,
    32,
    26,
  )
  full(CORE.top, FLASH.bottom, 6)
  land(
    FLASH.bottom,
    FLASH.top,
    () => 0,
    (y) => start(FLASH, y),
    44,
    20,
  )
  land(
    FLASH.bottom,
    FLASH.top,
    (y) => end(FLASH, y),
    () => 1,
    28,
    20,
  )
  full(FLASH.top, 0.46, 3)
  // Narrow inward returns cover the meeting line of strips with different
  // tessellation densities at the edges of the ducts.
  for (const opening of [CORE, DUCT, FLASH]) {
    for (const height of [opening.bottom, opening.top]) {
      patch(
        body,
        'Bumper seam return',
        f.paint,
        96,
        1,
        (t, v) => {
          const u = opening === DUCT ? mix(CORE.right, 1, t) : t
          const p = face(s, u, height + (v - 0.5) * 0.002)
          p.x += 0.0013 * smooth(1, 0.77, u)
          p.z -= s * 0.0013 * smooth(0.43, 0.84, u)
          return p
        },
        s < 0,
      )
    }
  }
  patch(body, 'Nose cap', f.paint, 100, 18, (u, v) => brow(s, u, v), s < 0)
  sweep(body, 'Hood edge', f.seal, 0.0024, (t) => joint(s, t), 100)
  sweep(body, 'Fender seam', f.dark, 0.002, (t) => face(s, 1, mix(0.14, 0.46, t)), 54)
  sweep(body, 'Fender seam', f.dark, 0.002, (t) => brow(s, 1, t), 15)
  for (const [left, right] of [
    [0.408, 0.461],
    [0.754, 1],
  ]) {
    sweep(body, 'Bumper waistline', f.dark, 0.0019, (t) => face(s, mix(left, right, t), 0.332), 34)
  }
  // A swept skirt wraps under the moulded bumper. The outer corners dip
  // below the centre, and the trailing ends roll up into the fender base.
  const skirt = (u: number, v: number) => {
    const p = face(s, u, mix(0.14, 0.177, v))
    const cheek = smooth(0.34, 0.725, u) * smooth(1, 0.88, u)
    const edge = smooth(0.94, 0.6, v) * (0.86 + 0.14 * Math.sin(v * PI))
    p.y -= (0.018 + 0.009 * cheek) * (1 - v) * smooth(1, 0.9, u)
    p.x -= (0.031 + 0.019 * cheek) * edge * smooth(0.99, 0.64, u)
    p.z += s * (0.014 + 0.022 * edge) * smooth(0.51, 0.87, u) * smooth(1, 0.918, u) * (1 - v)
    return p
  }
  patch(body, 'NA2 • lower air dam', f.dark, 100, 16, skirt, s < 0)
  sweep(body, 'Lower skirt bead', f.dark, 0.0028, (u) => skirt(u, 0.09), 80)
  sweep(body, 'Air dam joint', f.seal, 0.0016, (u) => skirt(u, 1), 80)
  patch(body, 'Chin pan', f.seal, 100, 3, (u, v) =>
    skirt(u, 0).lerp(V(-1.79, 0.14, s * 0.788 * u), v),
  )
}

function createOpenings(body: T.Group, f: Finish, s: number, screen: T.Material, flash: T.Material) {
  for (const o of [CORE, DUCT, FLASH]) {
    const core = o === CORE,
      turn = o === FLASH
    // Match the three stacked panel intervals along the central opening.
    // Their 13 / 26 / 13 rows share the same edge vertices as the duct wall.
    const row = (v: number) => {
      if (!core) return mix(o.bottom, o.top, v)
      if (v <= 0.25) return mix(CORE.bottom, DUCT.bottom, 4 * v)
      if (v <= 0.75) return mix(DUCT.bottom, DUCT.top, 2 * v - 0.5)
      return mix(DUCT.top, CORE.top, 4 * v - 3)
    }
    const front = (u: number, v: number) => {
      const y = row(v)
      return face(s, mix(start(o, y), end(o, y), u), y)
    }
    const inside = (u: number, v: number) => {
      if (turn) {
        const p = front(0.044 + 0.908 * u, 0.107 + 0.786 * v)
        p.x += 0.015
        p.z -= s * 0.004 * u
        return p
      }
      return core
        ? V(-1.967, mix(0.21, 0.351, (row(v) - o.bottom) / (o.top - o.bottom)), s * 0.376 * u)
        : V(-1.935, mix(0.232, 0.322, v), s * mix(0.448, 0.693, u))
    }
    const wall = (u: number, v: number, d: number) => front(u, v).lerp(inside(u, v), d)
    for (const k of [0, 1]) {
      const depth = turn ? 1 : core ? 0.28 : 0.21
      const lining = (m: T.Material, a: number, b: number) => {
        patch(body, 'Intake edge', m, 42, 2, (u, v) => wall(u, k, mix(a, b, v)))
        if (!core || k === 1)
          patch(body, 'Vent cheek', m, core ? 52 : turn ? 20 : 26, 2, (u, v) =>
            wall(k, u, mix(a, b, v)),
          )
      }
      lining(f.paint, 0, depth)
      if (!turn) lining(f.seal, depth, 1)
    }
    patch(body, 'Recess', turn ? f.seal : screen, turn ? 42 : 4, turn ? 16 : 3, inside, s < 0)
    if (o === DUCT) {
      // The S-Zero leaves the two side intakes unobstructed.
      for (const u of [0.145, 0.295, 0.445, 0.595, 0.745, 0.895]) {
        patch(body, 'Air guide', f.dark, 2, 3, (d, v) => wall(u, v, mix(0.59, 0.98, d)))
        sweep(body, 'Air guide nose', f.dark, 0.0019, (v) => wall(u, v, 0.59), 8)
      }
    }
    if (turn) {
      patch(
        body,
        'Clear turn signal',
        flash,
        42,
        16,
        (u, v) => {
          const p = inside(0.01 + 0.98 * u, 0.035 + 0.93 * v)
          p.x -= 0.002 + 0.003 * Math.sin(Math.PI * v)
          return p
        },
        s < 0,
      )
    }
    if (core) {
      // One narrow painted horizontal blade bisects the radiator opening.
      const slat = (u: number, v: number, d: number) => {
        const p = wall(
          u,
          0.25 + (0.5 * (v - DUCT.bottom)) / (DUCT.top - DUCT.bottom),
          0.22 + 0.294 * d,
        )
        p.y = v
        return p
      }
      const top = 0.292,
        bottom = 0.281
      patch(
        body,
        'Painted intake blade',
        f.paint,
        34,
        3,
        (u, v) => slat(u, mix(bottom, top, v), 0),
        s < 0,
      )
      for (const h of [top, bottom])
        patch(body, 'Blade return', f.paint, 34, 3, (u, d) => slat(u, h, d))
      sweep(body, 'Rolled blade', f.paint, 0.002, (u) => slat(u, top, 0), 32)
    }
  }
}

function emblem(body: T.Group) {
  const metal = mat(0xe6e8ea, 0.76, 0.204)
  metal.name = 'Honda silver emblem'
  const surround = mat(0x29282e, 0.35, 0.47)
  const badge = new T.Group()
  badge.name = 'Honda H'
  body.add(badge)
  badge.position.copy(brow(1, 0, 0.436)).add(V(-0.0015, 0.0016, 0))
  const slope = brow(1, 0, 0.45).sub(brow(1, 0, 0.42))
  badge.rotation.z = -Math.atan2(slope.x, slope.y)
  const pow = (a: number) => Math.sign(a) * Math.abs(a) ** 0.465
  const outline = (t: number) => {
    const h = pow(Math.sin(2 * PI * t))
    return V(0, h * 0.028, pow(Math.cos(2 * PI * t)) * (0.037 + 0.002 * h))
  }
  sweep(badge, 'Enamel seat', surround, 0.0027, outline, 74)
  sweep(badge, 'Chrome surround', metal, 0.0021, (t) => outline(t).add(V(-0.0018, 0, 0)), 74)
  const shape = new T.Shape()
  shape.moveTo(-0.022, 0.026)
  shape.lineTo(-0.015, 0.026)
  shape.bezierCurveTo(-0.011, 0.002, -0.01, 0.001, 0, 0.001)
  shape.bezierCurveTo(0.01, 0.001, 0.011, 0.002, 0.015, 0.026)
  shape.lineTo(0.022, 0.026)
  shape.lineTo(0.019, -0.026)
  shape.lineTo(0.012, -0.026)
  shape.bezierCurveTo(0.01, -0.007, 0.008, -0.006, 0, -0.006)
  shape.bezierCurveTo(-0.008, -0.006, -0.01, -0.007, -0.012, -0.026)
  shape.lineTo(-0.019, -0.026)
  shape.closePath()
  add(
    badge,
    'Raised H',
    new T.ExtrudeGeometry(shape, {
      depth: 0.0026,
      bevelThickness: 0.0009,
      bevelSize: 0.0007,
      bevelSegments: 2,
    }).rotateY(-PI / 2),
    metal,
  )
}

export function createBumper(body: T.Group, f: Finish) {
  const radiator = fins(),
    flash = lens()
  for (const s of [1, -1]) {
    cover(body, f, s)
    createOpenings(body, f, s, radiator, flash)
  }
  emblem(body)
  return (on: boolean) => {
    flash.emissiveIntensity = on ? 0.4 : 0.022
  }
}
