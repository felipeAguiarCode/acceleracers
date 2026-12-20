import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  tex,
  trace,
  V,
  type XYZ,
  type Finish,
} from './geometry'

function tools(g: T.Group) {
  function block(m: T.Material, c: XYZ, size: XYZ, r = 0, tilt = 0) {
    const geo = r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size)
    const o = add(g, 'Trim', geo, m, ...c)
    o.rotation.z = tilt
    return o
  }
  function line(m: T.Material, r: number, pts: XYZ[], n = 9) {
    return trace(
      g,
      'Details',
      m,
      r,
      pts.map((p) => V(...p)),
      6,
      false,
      n,
    )
  }
  function disk(m: T.Material, c: XYZ, r: number, depth: number, steps = 20) {
    return add(g, 'Dial', new T.CylinderGeometry(r, r, depth, steps).rotateX(PI / 2), m, ...c)
  }
  function ring(m: T.Material, c: XYZ, r: number, tube: number, n = 32) {
    return add(g, 'Rim', new T.TorusGeometry(r, tube, 6, n), m, ...c)
  }
  return { block, line, disk, ring }
}

import { headrest, roundel, radio, digital, odometer, meter, shift } from './display'
import type { Style } from './car'
const interior = new WeakMap<Finish, ReturnType<typeof makeTrim>>()
function getTrim(f: Finish) {
  let upholstery = interior.get(f)
  if (!upholstery) {
    upholstery = makeTrim(f)
    interior.set(f, upholstery)
  }
  return upholstery
}
function makeTrim(f: Finish) {
  const vinyl = mat(0x262830, 0.054, 0.508)
  vinyl.name = 'Dash vinyl'
  const steel = mat(0x42444a, 0.525, 0.378)
  steel.name = 'Console graphite'
  const metal = mat(0x858990, 0.643, 0.314)
  metal.name = 'Alloy pedals'
  const suede = mat(0x484952, 0.017, 0.874)
  suede.name = 'E46 • Alcantara'
  suede.map = tex(512, 512, (c) => {
    c.fillStyle = '#85868a'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 512; i += 8) {
      for (let j = 0; j < 512; j += 12) {
        const x = i + (Math.floor(j / 12) % 2) * 4
        c.fillStyle = (i / 8 + Math.floor(j / 12)) % 12 === 0 ? '#e99094' : '#c9c9cb'
        c.fillRect(x, j, 3, 7)
        c.fillStyle = '#555662'
        c.fillRect(x + 3, j, 2, 7)
      }
    }
  })
  suede.map.wrapS = suede.map.wrapT = T.RepeatWrapping
  suede.map.repeat.set(1.25, 2.3)
  const eye = mat(0x151519, 0.21, 0.33)
  eye.name = 'E46 • seat bezels'
  const label = headrest()
  label.name = 'Embroidered seat badge'
  label.alphaTest = 0.34
  const cloth = mat(0xffffff, 0.01, 0.803)
  cloth.name = 'Woven cloth'
  cloth.map = tex(512, 512, (c) => {
    c.fillStyle = '#dadce4'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#f3f3f5'
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 64; i++) c.fillRect(8 * i + 4 * (j % 2), 4 * j, 2, 2)
  })
  cloth.map.wrapS = cloth.map.wrapT = T.RepeatWrapping
  cloth.map.repeat.set(1, 2)
  const red = mat(0xa71828, 0.05, 0.588)
  red.name = 'Cabin stitching'
  const carpet = mat(0x212225, 0.019, 0.94)
  carpet.name = 'Carpet'
  return { ...f, vinyl, metal, steel, suede, cloth, red, carpet, eye, label, marks: shift() }
}
type Trim = ReturnType<typeof getTrim>

// Distance along upholstery, X, height, half width and side support.
const SEAT = [
  [0, -0.044, 0.268, 0.183, 0],
  [0.058, -0.076, 0.318, 0.216, 0.004],
  [0.103, -0.047, 0.357, 0.226, 0.014],
  [0.217, 0.068, 0.356, 0.23, 0.047],
  [0.318, 0.166, 0.33, 0.23, 0.077],
  [0.427, 0.273, 0.308, 0.229, 0.074],
  [0.486, 0.332, 0.316, 0.225, 0.069],
  [0.543, 0.369, 0.363, 0.221, 0.086],
  [0.692, 0.383, 0.511, 0.222, 0.111],
  [0.827, 0.41, 0.638, 0.214, 0.097],
  [0.92, 0.436, 0.731, 0.216, 0.079],
  [1, 0.45, 0.809, 0.238, 0.05],
  [1.055, 0.461, 0.862, 0.24, 0.029],
  [1.118, 0.471, 0.923, 0.207, 0.022],
  [1.16, 0.477, 0.964, 0.154, 0.012],
  [1.22, 0.486, 1.023, 0.12, 0.003],
  [1.324, 0.504, 1.125, 0.109, 0],
  [1.356, 0.516, 1.155, 0.071, 0],
  [1.369, 0.53, 1.16, 0.043, 0],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { cloth, suede, red, seal, vinyl, dark } = f
  const { block, disk, ring } = tools(g)
  const end = 1.369
  const face = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      y = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3)
    const dx = spline(SEAT, t + 0.003) - spline(SEAT, t - 0.003)
    const dy = spline(SEAT, t + 0.003, 2) - spline(SEAT, t - 0.003, 2)
    const d = Math.hypot(dx, dy)
    const a = Math.abs(k)
    const roll = spline(SEAT, t, 4) * (smooth(0.537, 0.858, a) - 0.411 * smooth(0.865, 1, a))
    const cross =
      (1 - smooth(0.521, 0.605, a)) * smooth(0.254, 0.282, t) * (1 - smooth(0.922, 0.95, t))
    const ribs = cross * (0.009 - 0.002 * Math.cos(((t - 0.503) * PI) / 0.091) ** 8)
    const depth = back ? -0.062 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(0.905, 1.04, t), 1 - smooth(0.05, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  patch(g, 'Headrest embroidery', f.label, 18, 10, (u, v) =>
    face(1.232 + 0.05 * v, (u - 0.5) * 1.28).add(V(-0.0008, 0, 0)),
  )
  const start = 0.958,
    finish = 1.152
  const band = 0.53
  for (const s of [-1, 1]) {
    patch(g, 'Bolster', cloth, 8, 104, (u, v) => face(start * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Insert welt', red, 0.0011, (t) => face(mix(0.25, start, t), band * s), 70)
    sweep(g, 'Seam thread', red, 0.002, (t) => face(mix(0.108, 0.952, t), 0.949 * s), 84)
    const cap = s < 0 ? 0 : end
    patch(g, 'Upholstery edge', suede, 4, 112, (u, v) =>
      face(end * v, s)
        .lerp(face(end * v, s, true), u)
        .add(V(0, 0, 0.009 * s * Math.sin(PI * u))),
    )
    patch(g, 'Seat cap', suede, 20, 3, (u, v) =>
      face(cap, 2 * u - 1).lerp(face(cap, 2 * u - 1, true), v),
    )
    // One central harness pass-through is cut into the integral headrest.
    if (s > 0) {
      const slot = (u: number, v: number, back = false) => {
        const a = 2 * PI * u,
          dx = Math.cos(a),
          dy = Math.sin(a)
        const q = Math.max(Math.abs(dx), Math.abs(dy))
        const round = (n: number) => Math.sign(n) * Math.abs(n) ** 0.46
        const k = 0.373 * round(dx)
        const t = 1.056 + 0.034 * round(dy) - 0.006 * Math.abs(dx)
        const p = face(mix(t, mix(start, finish, 0.5 + (0.5 * dy) / q), v), mix(k, dx / q, v), back)
        return p
      }
      for (const back of [false, true]) {
        patch(g, 'Shoulder', back ? suede : cloth, 64, 9, (u, v) => slot(u, v, back))
        sweep(g, 'Slot trim', back ? dark : f.eye, 0.0068, (u) => slot(u, 0, back), 56)
      }
      patch(g, 'Belt eye', f.eye, 64, 3, (u, v) => slot(u, 0).lerp(slot(u, 0, true), v))
    }
    block(dark, [0.157, 0.239, z + s * 0.156], [0.469, 0.047, 0.036], 0.005)
    block(dark, [0.295, 0.315, z + s * 0.219], [0.175, 0.075, 0.028], 0.013)
    disk(vinyl, [0.234, 0.303, z + s * 0.239], 0.037, 0.023)
    ring(dark, [0.234, 0.303, z + s * 0.251], 0.025, 0.003, 24)
    disk(dark, [0.361, 0.345, z + s * 0.221], 0.057, 0.019)
    block(vinyl, [0.371, 0.369, z + s * 0.233], [0.069, 0.018, 0.011], 0.006, 0.621)
  }
  patch(g, 'Seat cushion', cloth, 18, 26, (u, v) => face(0.25 * v, band * (2 * u - 1)))
  patch(g, 'Suede insert', suede, 18, 78, (u, v) =>
    face(0.25 + (start - 0.25) * v, band * (2 * u - 1)),
  )
  for (const t of [0.25, 0.503, 0.685, 0.867, 0.958])
    sweep(g, 'Rib stitching', vinyl, 0.00145, (u) => face(t, (u * 2 - 1) * band), 16)
  patch(g, 'Seat shell', suede, 8, 53, (u, v) => face(start * v, 2 * u - 1, true), true)
  for (const back of [false, true])
    patch(
      g,
      'Headrest',
      back ? suede : cloth,
      16,
      28,
      (u, v) => face(mix(finish, end, v), 2 * u - 1, back),
      back,
    )
  block(seal, [0.149, 0.264, z], [0.411, 0.082, 0.39], 0.024)
}

function variant(parent: T.Group, name: string) {
  const g = new T.Group()
  g.userData.dynamic = true
  parent.add(g)
  g.name = name
  return g
}
function steering(g: T.Group, f: Trim) {
  const fixed = new T.Group()
  g.add(fixed)
  fixed.position.set(-0.108, 0.727, 0.37)
  fixed.rotation.set(0, PI / 2, 0.286, 'ZXY')
  const wheel = variant(fixed, 'Steering wheel'),
    street = variant(wheel, 'M sport wheel'),
    race = variant(wheel, 'Competition wheel')
  const { disk, line } = tools(fixed)
  disk(f.seal, [0, 0, -0.156], 0.048, 0.31, 40)
  for (let k = 0; k < 6; k++) disk(f.vinyl, [0, 0, -0.078 + 0.009 * k], 0.053, 0.005)
  for (const s of [-1, 1]) {
    line(
      f.dark,
      0.006,
      [
        [s * 0.038, 0.019, -0.089],
        [s * 0.134, 0.051, -0.071],
      ],
      1,
    )
    line(
      f.vinyl,
      0.013,
      [
        [s * 0.115, 0.045, -0.074],
        [s * 0.151, 0.057, -0.068],
      ],
      1,
    )
  }
  const yellow = mat(0xffb618),
    green = mat(0x17a661),
    blue = mat(0x1f6ac2)
  const badge = roundel()
  for (const group of [street, race]) {
    const r = group === race
    const { disk, ring, block } = tools(group)
    const radius = r ? 0.152 : 0.168
    add(
      group,
      'Wheel rim',
      new T.TorusGeometry(radius, 0.0178, 14, 80),
      r ? f.suede : f.vinyl,
      0,
      0,
      0.027,
    )
    if (r)
      add(
        group,
        'Centre stripe',
        new T.TorusGeometry(radius, 0.0183, 12, 8, 0.112).rotateZ(PI / 2 - 0.056),
        yellow,
        0,
        0,
        0.027,
      )
    else
      for (const [i, col] of [blue, f.red, f.steel].entries())
        ring(col, [0, 0, 0.036 + i * 0.002], radius - 0.015 + i * 0.001, 0.0011, 96)
    for (const s of [-1, 1]) {
      block(
        r ? f.steel : f.vinyl,
        [s * 0.096, 0.006, 0.021],
        [0.127, r ? 0.029 : 0.048, r ? 0.014 : 0.032],
        0.007,
        s * 0.1,
      )
      if (r) {
        for (let i = 0; i < 3; i++) {
          const x = s * (0.086 + 0.01 * (i % 2)),
            y = 0.037 - i * 0.03
          disk(f.dark, [x, y, 0.023], 0.015, 0.022)
          disk([f.red, blue, green, yellow][i + (s === 1 ? 1 : 0)], [x, y, 0.039], 0.008, 0.011, 24)
        }
      } else {
        block(f.dark, [s * 0.107, 0.01, 0.037], [0.053, 0.034, 0.01], 0.004)
        for (let j = 0; j < 3; j++)
          block(f.metal, [s * (0.092 + j * 0.014), 0.012, 0.0425], [0.006, 0.002, 0.001])
        block(f.vinyl, [s * 0.145, 0.031, 0.022], [0.035, 0.067, 0.037], 0.014, -s * 0.48)
      }
    }
    block(
      r ? f.steel : f.vinyl,
      [0, -0.102, 0.02],
      [r ? 0.038 : 0.055, 0.119, r ? 0.018 : 0.035],
      0.008,
    )
    if (!r) {
      block(f.steel, [0, -0.115, 0.038], [0.043, 0.061, 0.006], 0.003)
      disk(f.vinyl, [0, 0, 0.019], 0.083, 0.042, 64)
      ring(f.vinyl, [0, 0, 0.039], 0.075, 0.008, 64)
      disk(f.vinyl, [0, 0, 0.038], 0.076, 0.014, 64)
      ring(f.seal, [0, 0, 0.044], 0.036, 0.002)
    } else {
      disk(f.steel, [0, 0, 0.025], 0.065, 0.013, 12)
      for (let k = 0; k < 6; k++) {
        const a = (PI * k) / 3
        disk(f.dark, [0.043 * Math.cos(a), 0.043 * Math.sin(a), 0.033], 0.004, 0.004, 6)
      }
      disk(f.dark, [0, 0, 0.036], 0.029, 0.015)
    }
    add(group, 'Roundel', new T.CircleGeometry(r ? 0.026 : 0.034, 48), badge, 0, 0, 0.046)
  }
  return {
    steer: (angle: number) => {
      wheel.rotation.z = angle
    },
    setWheel: (on: boolean) => {
      race.visible = on
      street.visible = !on
    },
  }
}

function dashboard(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const { vinyl, dark, metal, steel, seal } = f
  block(vinyl, [-0.567, 0.708, 0], [0.322, 0.283, 1.446], 0.04)
  block(vinyl, [-0.588, 0.831, 0], [0.378, 0.077, 1.426], 0.031)
  block(dark, [-0.403, 0.676, 0], [0.063, 0.192, 1.423], 0.021)
  block(steel, [-0.38, 0.718, 0], [0.031, 0.048, 1.421], 0.011)
  block(metal, [-0.363, 0.737, 0], [0.006, 0.003, 1.403])
  block(vinyl, [-0.366, 0.609, -0.404], [0.051, 0.158, 0.495], 0.018)
  block(seal, [-0.339, 0.65, -0.369], [0.012, 0.037, 0.12], 0.005)
  block(steel, [-0.33, 0.655, -0.369], [0.011, 0.021, 0.093], 0.006)
  for (const s of [-1, 1]) {
    const z = 0.641 * s
    block(dark, [-0.386, 0.798, z], [0.071, 0.105, 0.144], 0.014)
    block(seal, [-0.347, 0.797, z], [0.012, 0.088, 0.126], 0.006)
    for (let k = -3; k <= 3; k++)
      block(vinyl, [-0.338, 0.797 + 0.011 * k, z], [0.011, 0.004, 0.123], 0.001)
    block(steel, [-0.331, 0.796, z], [0.006, 0.008, 0.026], 0.002)
    block(seal, [-0.703, 0.871, 0.303 * s], [0.044, 0.004, 0.489])
    for (let i = -1; i < 2; i++)
      block(vinyl, [-0.703 + 0.011 * i, 0.873, 0.303 * s], [0.005, 0.003, 0.481])
  }
  const pod = new T.Group()
  pod.position.set(-0.376, 0.806, 0.37)
  pod.rotation.set(0, PI / 2, 0.189, 'ZXY')
  g.add(pod)
  const arch = (u: number) => {
    const a = u * 2 - 1
    return V(0.188 * a, 0.106 - 0.026 * a * a - 0.087 * a ** 8, 0)
  }
  patch(pod, 'Instrument binnacle', vinyl, 48, 13, (u, v) => {
    const p = arch(u)
    p.y -= 0.108 * v ** 1.75
    p.z = 0.049 - 0.236 * v
    return p
  })
  patch(pod, 'Gauge face', dark, 48, 2, (u, v) => {
    const p = arch(u)
    p.y = mix(-0.074, p.y - 0.009, v)
    return p
  })
  patch(pod, 'Instrument hood', seal, 48, 1, (u, v) => {
    const p = arch(u)
    return V(p.x, p.y - 0.013, 0.05 * v)
  })
  sweep(pod, 'Hood lip', vinyl, 0.008, (u) => arch(u).add(V(0, -0.006, 0.05)))
  const base = tools(pod)
  for (const s of [-1, 1])
    base.block(vinyl, [s * 0.184, -0.036, 0.017], [0.02, 0.078, 0.074], 0.009)
  base.block(vinyl, [0, -0.073, 0.016], [0.378, 0.027, 0.086], 0.009)
  const street = variant(pod, 'Analogue instrument cluster')
  meter(street, -0.056, 0.018, 0.052, 'speed', 0, metal, dark)
  meter(street, 0.056, 0.018, 0.052, 'rpm', 0.1, metal, dark)
  meter(street, -0.142, -0.004, 0.028, 'fuel', 0.73, metal, dark)
  meter(street, 0.142, -0.004, 0.028, 'temperature', 0.5, metal, dark)
  odometer(street)
  const race = variant(pod, 'Race cluster')
  digital(race)
  const panel = tools(race)
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const y = 0.027 - 0.026 * i
      panel.disk(seal, [s * 0.135, y, 0.007], 0.011, 0.011)
      panel.disk([f.red, mat(0xffb321), mat(0x17a65c)][i], [s * 0.135, y, 0.014], 0.007, 0.007)
    }
  const stack = new T.Group()
  g.add(stack)
  stack.position.set(-0.301, 0.625, 0)
  stack.rotation.set(0, PI / 2 - 0.087, 0.303, 'ZXY')
  const ctl = tools(stack)
  ctl.block(vinyl, [0, 0, -0.069], [0.267, 0.445, 0.186], 0.024)
  ctl.block(dark, [0, 0.063, 0.024], [0.251, 0.306, 0.015], 0.007)
  for (const s of [-1, 1]) {
    ctl.block(seal, [s * 0.059, 0.169, 0.032], [0.102, 0.067, 0.01], 0.004)
    for (let j = -2; j <= 2; j++)
      ctl.block(vinyl, [s * 0.059, 0.169 + 0.012 * j, 0.041], [0.101, 0.005, 0.012])
    for (const j of [-1, 1])
      ctl.block(dark, [s * 0.059 + 0.022 * j, 0.169, 0.046], [0.004, 0.062, 0.007])
    ctl.block(metal, [s * 0.059, 0.169, 0.048], [0.021, 0.006, 0.007])
  }
  ctl.block(steel, [0, 0.103, 0.034], [0.246, 0.037, 0.006])
  const audio = add(
    stack,
    'BMW Business CD',
    new T.PlaneGeometry(0.169, 0.061),
    radio(false),
    0.011,
    0.047,
    0.033,
  )
  const cd = audio.material,
    controller = radio(true)
  ctl.disk(vinyl, [-0.096, 0.043, 0.04], 0.018, 0.019)
  ctl.ring(steel, [-0.096, 0.043, 0.05], 0.016, 0.002)
  for (let i = -3; i < 4; i++) {
    ctl.block(vinyl, [i * 0.031, -0.014, 0.036], [0.029, 0.024, 0.012], 0.003)
    ctl.block(metal, [i * 0.031, -0.012, 0.0425], [0.009, 0.002, 0.002])
  }
  for (const s of [-1, 1]) {
    ctl.disk(vinyl, [s * 0.084, -0.062, 0.04], 0.021, 0.019)
    ctl.ring(steel, [s * 0.084, -0.062, 0.05], 0.019, 0.003)
  }
  ctl.block(steel, [0, -0.148, 0.029], [0.219, 0.073, 0.019], 0.009)
  ctl.block(seal, [0, -0.148, 0.039], [0.192, 0.044, 0.008], 0.003)
  return (on: boolean) => {
    street.visible = !on
    race.visible = on
    audio.material = on ? controller : cd
  }
}
function consoleTrim(g: T.Group, f: Trim) {
  const { vinyl, dark, metal, chrome, steel, seal, red, marks } = f
  const { block, line } = tools(g)
  block(dark, [0.174, 0.274, 0], [1.197, 0.172, 0.224], 0.039)
  block(vinyl, [0.089, 0.367, 0], [0.829, 0.116, 0.221], 0.022)
  block(steel, [-0.031, 0.426, 0], [0.324, 0.033, 0.212], 0.016)
  block(vinyl, [-0.029, 0.441, 0], [0.317, 0.009, 0.202], 0.004)
  block(seal, [-0.036, 0.448, 0.016], [0.201, 0.011, 0.128], 0.005)
  const lever = new T.Group()
  g.add(lever)
  lever.position.set(-0.036, 0.45, 0.015)
  lever.rotation.x = -PI / 2
  const { ring, disk } = tools(lever)
  patch(lever, 'Shift gaiter', vinyl, 38, 23, (u, v) => {
    const a = u * PI * 2
    const r = 0.058 - 0.044 * v + 0.004 * Math.cos(18 * v + Math.cos(3 * a))
    const rounded = (x: number) => Math.sign(x) * Math.abs(x) ** mix(0.51, 1, v)
    return V(rounded(Math.cos(a)) * r * mix(1.511, 1, v), rounded(Math.sin(a)) * r, 0.11 * v)
  })
  disk(seal, [0, 0, 0.116], 0.018, 0.039)
  ring(chrome, [0, 0, 0.114], 0.022, 0.003, 28)
  oval(lever, 'Six-speed knob', vinyl, V(0, 0, 0.159), 0.028, 0.028, 0.041, 26)
  disk(metal, [0, 0, 0.194], 0.018, 0.009)
  add(lever, 'Pattern', new T.CircleGeometry(0.017, 32), marks, 0, 0, 0.199).rotation.z = PI / 2
  block(dark, [0.171, 0.425, 0], [0.078, 0.026, 0.179], 0.008)
  block(vinyl, [0.169, 0.44, 0], [0.06, 0.008, 0.153], 0.003)
  block(dark, [0.35, 0.432, 0], [0.271, 0.065, 0.198], 0.021)
  block(vinyl, [0.349, 0.461, 0], [0.268, 0.059, 0.202], 0.023)
  for (const s of [-1, 1])
    line(
      red,
      0.0015,
      [
        [0.231, 0.486, 0.088 * s],
        [0.464, 0.486, 0.088 * s],
      ],
      1,
    )
  block(seal, [0.142, 0.375, 0.119], [0.223, 0.059, 0.061], 0.014)
  line(dark, 0.017, [
    [0.19, 0.39, 0.126],
    [0.085, 0.475, 0.127],
    [0.037, 0.5, 0.122],
  ])
  line(
    vinyl,
    0.019,
    [
      [0.037, 0.5, 0.122],
      [-0.063, 0.558, 0.115],
    ],
    1,
  )
  line(
    red,
    0.0016,
    [
      [0.039, 0.515, 0.132],
      [-0.058, 0.571, 0.127],
    ],
    1,
  )
  line(
    chrome,
    0.008,
    [
      [-0.063, 0.558, 0.115],
      [-0.081, 0.569, 0.114],
    ],
    1,
  )
}

// The two independent shoulder straps turn through the seat aperture and
// continue over the shell. Their lock plates ride on the front of each strap.
function raceBelts(g: T.Group, f: Trim) {
  const webbing = mat(0xffffff, 0.013, 0.78)
  webbing.name = 'Motorsport • shoulder straps'
  webbing.map = tex(256, 1024, (c) => {
    c.fillStyle = '#ce2525'
    c.fillRect(0, 0, 256, 1024)
    c.fillStyle = '#b71520'
    for (let x = 3; x < 256; x += 4) c.fillRect(x, 0, 1, 1024)
    c.fillStyle = '#2b231c'
    c.fillRect(9, 0, 7, 1024)
    c.fillRect(240, 0, 7, 1024)
    c.fillStyle = '#151617'
    c.fillRect(25, 324, 206, 194)
    c.fillStyle = '#eee'
    c.fillRect(25, 333, 206, 8)
    c.fillRect(25, 500, 206, 8)
    c.save()
    c.translate(126, 421)
    c.rotate(-PI / 2)
    c.font = 'italic 900 78px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('SCHROTH', 0, 0, 169)
    c.restore()
  })
  const group = new T.Group()
  group.name = 'Four point harness'
  group.userData.dynamic = true
  g.add(group)
  const { block } = tools(group)
  const pts = [
    [0, 0.321, 0.343, 0.024],
    [0.095, 0.325, 0.424, 0.051],
    [0.273, 0.353, 0.565, 0.078],
    [0.511, 0.39, 0.745, 0.064],
    [0.594, 0.409, 0.806, 0.05],
    [0.657, 0.43, 0.838, 0.041],
    [0.706, 0.473, 0.854, 0.038],
    [0.776, 0.546, 0.854, 0.038],
    [0.814, 0.563, 0.825, 0.044],
    [1, 0.541, 0.658, 0.065],
  ]
  for (const z of [-0.37, 0.37]) {
    for (const sign of [-1, 1]) {
      patch(group, 'Webbing', webbing, 9, 55, (u, t) =>
        V(
          spline(pts, t) + 0.0015 * Math.sin(PI * u),
          spline(pts, t, 2),
          z + sign * spline(pts, t, 3) + (u - 0.5) * 0.051,
        ),
      )
      const y = 0.571,
        x = 0.352
      block(f.dark, [x, y, z + sign * 0.078], [0.011, 0.038, 0.062], 0.004, -0.181)
      for (const delta of [-1, 1])
        block(
          f.metal,
          [x - 0.006 + delta * 0.002, y + 0.012 * delta, z + sign * 0.078],
          [0.003, 0.005, 0.053],
          0,
          -0.181,
        )
      patch(group, 'Lap belt', f.dark, 5, 18, (u, v) =>
        V(0.322 - 0.08 * v, 0.35 + 0.088 * v + (u - 0.5) * 0.048, z + v * sign * 0.201),
      )
    }
    oval(group, 'Quick-release', f.steel, V(0.316, 0.356, z), 0.016, 0.038, 0.038, 16)
    oval(group, 'Release button', f.red, V(0.3, 0.356, z), 0.006, 0.024, 0.024, 16)
  }
  return group
}

export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { carpet, red, dark, seal, metal, steel } = trim
  const { block, line } = tools(body)
  block(carpet, [0.231, 0.192, 0], [1.521, 0.019, 1.44])
  block(carpet, [-0.522, 0.443, 0], [0.035, 0.506, 1.433], 0.014)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(carpet, [-0.611, 0.404, z(0.72)], [0.212, 0.436, 0.032], 0.009)
    block(dark, [0.061, 0.246, z(0.716)], [1.235, 0.09, 0.035], 0.013)
    block(seal, [-0.267, 0.205, z(0.37)], [0.42, 0.011, 0.464], 0.005)
    block(carpet, [-0.265, 0.211, z(0.37)], [0.408, 0.006, 0.452], 0.003)
    bucket(body, trim, z(0.37))
    patch(body, 'Belt', seal, 2, 18, (u, v) =>
      V(
        0.763 - 0.344 * v ** 1.85,
        0.902 - 0.627 * v,
        z(0.658 + 0.051 * (u - 0.5) + 0.034 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.781, 0.896, z(0.65)], [0.059, 0.055, 0.154], 0.012)
    block(steel, [0.75, 0.892, z(0.653)], [0.009, 0.014, 0.078], 0.003)
    block(dark, [0.425, 0.264, z(0.647)], [0.058, 0.087, 0.078], 0.008)
    block(steel, [0.232, 0.37, z(0.129)], [0.031, 0.115, 0.019], 0.003, -0.3)
    block(dark, [0.249, 0.42, z(0.129)], [0.044, 0.062, 0.028], 0.006, -0.3)
    block(red, [0.259, 0.452, z(0.129)], [0.034, 0.01, 0.023], 0.003, -0.3)
  }
  for (const k of [-1, 0, 1]) {
    const z = 0.36 + k * 0.094,
      gas = k === -1
    const height = gas ? 0.111 : 0.072,
      width = gas ? 0.045 : 0.06
    line(dark, 0.008, [
      [-0.43, 0.309, z],
      [-0.48, 0.409, z],
      [-0.431, 0.541, z],
    ])
    block(metal, [-0.424, 0.308, z], [0.015, height, width], 0.005, 0.235)
    for (const i of [-1, 0, 1])
      for (const j of [-1, 1])
        block(
          seal,
          [-0.416 - i * 0.004, 0.309 + i * 0.019, z + j * 0.012],
          [0.004, 0.01, 0.009],
          0.002,
          0.235,
        )
  }

  const belts = raceBelts(body, trim)
  const setDisplay = dashboard(body, trim)
  const { steer, setWheel } = steering(body, trim)
  consoleTrim(body, trim)
  block(carpet, [0.907, 0.299, 0], [0.503, 0.249, 1.18], 0.031)
  block(dark, [1.151, 0.589, 0], [0.108, 0.584, 1.26], 0.026, -0.242)
  block(carpet, [1.364, 0.871, 0], [0.435, 0.049, 1.321], 0.016)
  const cage = variant(body, 'GTR safety cell')
  const bars = mat(0xd6d8d7, 0.38, 0.31)
  bars.name = 'Welded cage'
  const tube = (a: XYZ, b: XYZ) => tools(cage).line(bars, 0.022, [a, b], 1)
  for (const s of [-1, 1]) {
    block(trim.vinyl, [0.861, 0.604, 0.698 * s], [0.435, 0.503, 0.093], 0.039)
    block(trim.vinyl, [0.955, 0.828, 0.705 * s], [0.616, 0.104, 0.063], 0.028)
    trace(
      cage,
      'Windshield rail',
      bars,
      0.021,
      [
        V(-0.536, 0.215, 0.646 * s),
        V(-0.541, 0.811, 0.662 * s),
        V(-0.473, 0.947, 0.633 * s),
        V(-0.058, 1.197, 0.58 * s),
        V(0.096, 1.236, 0.58 * s),
        V(0.602, 1.234, 0.58 * s),
      ],
      10,
      false,
      33,
    )
    trace(
      cage,
      'Main hoop',
      bars,
      0.023,
      [
        V(0.596, 0.205, 0.653 * s),
        V(0.616, 0.832, 0.669 * s),
        V(0.612, 1.171, 0.591 * s),
        V(0.608, 1.233, 0.529 * s),
        V(0.608, 1.244, 0),
      ],
      10,
      false,
      27,
    )
    tube([0.611, 1.153, 0.572 * s], [1.208, 0.791, 0.527 * s])
    tube([0.608, 1.153, 0.546 * s], [0.608, 0.419, -0.527 * s])
    tube([-0.531, 0.258, 0.651 * s], [0.615, 0.703, 0.642 * s])
    tube([-0.533, 0.689, 0.651 * s], [0.602, 0.244, 0.648 * s])
  }
  tube([-0.045, 1.205, -0.58], [-0.045, 1.205, 0.58])
  tube([0.61, 0.75, -0.666], [0.61, 0.75, 0.666])
  const bottle = add(
    cage,
    'Fire bottle',
    new T.CylinderGeometry(0.058, 0.058, 0.317, 20),
    red,
    0.874,
    0.488,
    0,
  )
  bottle.rotation.x = PI / 2
  for (const s of [-1, 1]) tools(cage).ring(metal, [0.874, 0.488, 0.089 * s], 0.058, 0.006)
  function setStyle(style: Style) {
    const racing = style !== 'plain'
    setDisplay(racing)
    setWheel(racing)
    belts.visible = cage.visible = racing
    trim.cloth.color.setHex(racing ? 0x21232b : 0x32333a)
    trim.suede.color.setHex(racing ? 0x464851 : 0x52545b)
    bars.color.setHex(style === 'wanted' ? 0xe7eaed : 0xbdc1c3)
  }
  setStyle('plain')
  return { steer, setStyle }
}
export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark, chrome } = f
  const { block, line, disk, ring } = tools(parent)
  const { vinyl, suede: cloth, red } = getTrim(f)
  const z = (a: number) => s * a
  const card = (u: number, v: number, depth = 0.732) => {
    const a = -0.596 - 0.083 * Math.sin(PI * v) + 0.052 * v ** 6
    const b = 0.492 + 0.08 * Math.sin(PI * v) + 0.044 * v ** 4
    return V(mix(a, b, u), mix(0.26, 0.843 + 0.014 * u, v), z(depth))
  }
  patch(parent, 'Door card', vinyl, 14, 28, card, s > 0)
  patch(parent, 'Backing', dark, 9, 28, (u, v) => card(u, v, 0.75), s < 0)
  for (const edge of [0, 1]) {
    patch(parent, 'Trim edge', vinyl, 28, 1, (u, v) => card(edge, u, 0.732 + 0.018 * v))
    patch(parent, 'Trim return', vinyl, 14, 1, (u, v) => card(u, edge, 0.732 + 0.018 * v))
  }
  block(vinyl, [-0.034, 0.811, z(0.733)], [1.163, 0.101, 0.049], 0.019, 0.019)
  block(seal, [-0.034, 0.846, z(0.735)], [1.162, 0.021, 0.023], 0.008, 0.011)
  const insert = (u: number, v: number) => {
    const flare = Math.sin(PI * u)
    return V(
      mix(-0.397 + 0.05 * v, 0.548 + 0.009 * v, u),
      mix(0.557 + 0.04 * u, 0.748 + 0.056 * u + 0.023 * flare, v),
      z(0.73 - 0.019 * flare * Math.sin(PI * v)),
    )
  }
  patch(parent, 'Door fabric', cloth, 32, 12, insert, s > 0)
  sweep(parent, 'Door piping', red, 0.0015, (u) => insert(u, 1))
  sweep(parent, 'Door trim', vinyl, 0.0045, (u) => insert(u, 1).add(V(0, 0.006, 0)))

  block(dark, [0.067, 0.576, z(0.71)], [0.956, 0.082, 0.09], 0.019, 0.044)
  block(vinyl, [0.089, 0.598, z(0.699)], [0.926, 0.066, 0.087], 0.018, 0.044)
  block(dark, [-0.216, 0.621, z(0.701)], [0.216, 0.021, 0.066], 0.008, 0.041)
  for (let i = 0; i < (s > 0 ? 3 : 1); i++) {
    block(vinyl, [-0.278 + i * 0.063, 0.634, z(0.699)], [0.046, 0.016, 0.041], 0.004, 0.057)
    block(chrome, [-0.264 + i * 0.063, 0.642, z(0.699)], [0.004, 0.002, 0.022], 0.001)
  }
  line(getTrim(f).steel, 0.032, [
    [-0.389, 0.572, z(0.71)],
    [-0.444, 0.65, z(0.689)],
    [-0.478, 0.777, z(0.712)],
    [-0.479, 0.811, z(0.745)],
  ])
  block(seal, [-0.316, 0.798, z(0.729)], [0.198, 0.071, 0.041], 0.017)
  block(chrome, [-0.315, 0.796, z(0.701)], [0.123, 0.018, 0.025], 0.007, 0.051)
  block(vinyl, [-0.373, 0.801, z(0.697)], [0.025, 0.041, 0.029], 0.008)
  block(dark, [0.033, 0.421, z(0.716)], [0.812, 0.156, 0.061], 0.021, 0.024)
  block(seal, [0.051, 0.488, z(0.714)], [0.773, 0.031, 0.041], 0.009)
  block(vinyl, [0.048, 0.425, z(0.687)], [0.815, 0.152, 0.036], 0.015, 0.024)
  disk(dark, [-0.493, 0.452, z(0.72)], 0.109, 0.065, 44)
  disk(seal, [-0.493, 0.452, z(0.684)], 0.094, 0.012, 44)
  ring(vinyl, [-0.493, 0.452, z(0.681)], 0.097, 0.005, 44)
  for (let j = -10; j <= 10; j++) {
    const h = j * 0.0085
    block(vinyl, [-0.493, 0.452 + h, z(0.677)], [2 * Math.sqrt(0.092 ** 2 - h * h), 0.004, 0.003])
  }
}
