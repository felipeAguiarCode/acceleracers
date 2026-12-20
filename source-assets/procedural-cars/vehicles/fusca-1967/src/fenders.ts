import * as T from 'three'
import type { Style } from './car'
import {
  V,
  add,
  clamp,
  mix,
  patch,
  smooth,
  sweep,
  spline,
  oval,
  mat,
  tex,
  haloTexture,
  PI,
  type Finish,
} from './geometry'
import { flank, shoulder } from './profile'

// Stations progress from the end of the bumper to the running board.
// Each row gives the normalized arc position, mounting flange x and y,
// transverse crown lift, horizontal bulge and arch width.
const FRONT = [
  [0, 1.893, 0.335, 0.0, -0.018, 0.661],
  [0.058, 1.884, 0.431, 0.012, -0.006, 0.726],
  [0.14, 1.835, 0.546, 0.018, 0.014, 0.758],
  [0.232, 1.754, 0.661, 0.029, 0.027, 0.786],
  [0.31, 1.621, 0.75, 0.055, 0.019, 0.797],
  [0.39, 1.457, 0.798, 0.057, 0.004, 0.8],
  [0.454, 1.311, 0.807, 0.054, -0.012, 0.801],
  [0.56, 1.122, 0.781, 0.043, -0.024, 0.799],
  [0.66, 0.978, 0.732, 0.035, -0.024, 0.796],
  [0.76, 0.853, 0.642, 0.031, -0.022, 0.79],
  [0.86, 0.767, 0.519, 0.019, -0.016, 0.783],
  [0.935, 0.713, 0.374, 0.012, -0.004, 0.776],
  [1, 0.669, 0.238, 0, 0.013, 0.773],
]
const BACK = [
  [0, 1.888, 0.345, 0.001, -0.033, 0.652],
  [0.073, 1.868, 0.453, 0.012, -0.017, 0.716],
  [0.14, 1.819, 0.549, 0.023, -0.006, 0.761],
  [0.236, 1.698, 0.651, 0.046, 0.022, 0.786],
  [0.32, 1.547, 0.739, 0.044, 0.009, 0.798],
  [0.41, 1.375, 0.786, 0.052, 0.001, 0.802],
  [0.49, 1.195, 0.798, 0.052, -0.012, 0.803],
  [0.58, 1.035, 0.78, 0.046, -0.021, 0.801],
  [0.681, 0.877, 0.708, 0.032, -0.014, 0.796],
  [0.77, 0.776, 0.624, 0.019, -0.014, 0.79],
  [0.857, 0.71, 0.496, 0.017, -0.009, 0.783],
  [0.937, 0.67, 0.349, 0.007, 0.002, 0.777],
  [1, 0.653, 0.232, 0, 0.014, 0.771],
]
// The 1967 shell takes upright sealed beams. All coordinates are in metres.
const beamY = 0.621,
  beamZ = 0.576,
  beamX = 1.818,
  tilt = 0.112
const unit = (v: number) => 2 * PI * v
const ring = (r: number, t: number) => V(0, r * Math.sin(unit(t)), r * Math.cos(unit(t)))
function wing(parent: T.Group, f: Finish, front: boolean, side: number) {
  const direction = front ? -1 : 1
  const axle = front ? 1.237 : 1.163
  const stations = front ? FRONT : BACK
  const point = (x: number, y: number, z: number) => V(direction * x, y, side * z)
  const seam = (t: number) => {
    const x = spline(stations, t)
    const y = Math.min(spline(stations, t, 2), shoulder(direction * x) - 0.006)
    return point(x, y, flank(direction * x, y))
  }
  const arcAt = (t: number) => {
    const z = spline(stations, t, 5)
    const angle = clamp((t - 0.14) / 0.736) * PI
    const rx = front ? 0.366 : 0.36
    const ry = front ? 0.36 : 0.35
    if (t < 0.14) {
      const k = t / 0.14
      return point(
        mix(front ? 1.758 : 1.746, axle + rx, Math.sin((k * PI) / 2)),
        mix(0.315, front ? 0.294 : 0.307, (1 - k) ** 1.42) - 0.013 * Math.sin(k * PI),
        z,
      )
    }
    if (t > 0.876) {
      const k = (t - 0.876) / 0.124
      return point(axle - rx - 0.021 * k * k, 0.315 - 0.086 * k, z)
    }
    return point(axle + rx * Math.cos(angle), 0.315 + ry * Math.sin(angle), z)
  }
  const arch = (t: number) => {
    // A small blend at both bottom corners keeps the seam tangent to the rolled fold.
    const span = 0.012
    if (Math.min(Math.abs(t - 0.14), Math.abs(t - 0.876)) > 0.04) return arcAt(t)
    const weight = smooth(0.04, 0.014, Math.min(Math.abs(t - 0.14), Math.abs(t - 0.876)))
    const mid = arcAt(t)
    return mid
      .multiplyScalar(1 - weight * 0.5)
      .addScaledVector(arcAt(t - span), weight * 0.25)
      .addScaledVector(arcAt(t + span), weight * 0.25)
  }
  const press = (u: number, v: number) => {
    const a = seam(u),
      e = arch(u)
    const dz = Math.abs(a.z)
    const tall = spline(stations, u, 3)
    const reach = spline(stations, u, 4)
    const outside = Math.abs(e.z)
    const maxZ = outside + 0.006
    const span = outside - dz
    const q = 1 - v
    const x = direction * a.x
    const b = point(x + reach, a.y + tall * 1.02, dz + 0.35 * span)
    const c = point(x + reach * 1.5, a.y + tall * 1.355, maxZ - 0.029 * span)
    const d = point(mix(x, direction * e.x, 0.43), mix(a.y + tall, e.y, 0.27), maxZ)
    const p = a
      .multiplyScalar(q ** 4)
      .addScaledVector(b, 4 * q ** 3 * v)
      .addScaledVector(c, 6 * q * q * v * v)
      .addScaledVector(d, 4 * q * v ** 3)
      .addScaledVector(e, v ** 4)
    // Flatten the circular seat for the upright sealed beam without
    // interrupting the tangent toward the centre of the wing.
    if (front && p.x < -1.49) {
      const dy = p.y - beamY
      const d = Math.hypot(dy / Math.cos(tilt), Math.abs(p.z) - beamZ)
      const w = (1 - smooth(0.116, 0.202, d)) * smooth(-1.51, -1.675, p.x) * smooth(0, 0.104, v)
      // Sink a real parabolic reflector into the stamping.
      const offset = 0.065 * (1 - smooth(0.016, 0.115, d))
      p.x = mix(p.x, -beamX + Math.tan(tilt) * dy + offset, w)
    }
    return p
  }
  const surface = patch(
    parent,
    front ? 'Front wing' : 'Rear wing',
    f.paint,
    174,
    53,
    press,
    direction * side < 0,
  )
  sweep(parent, 'Fender welt', f.seal, 0.0035, (t) => seam(t).add(V(0, 0.001, 0.0005 * side)), 128)
  sweep(parent, 'Folded arch bead', f.paint, 0.0031, arch, 161)
  const lip = (u: number, v: number) => {
    const p = arch(u)
    return p.add(V(0, 0.001 * v, -side * 0.016 * v))
  }
  patch(parent, 'Fender lip', f.paint, 164, 2, lip)
  const liner = (u: number) => {
    const a = clamp((u - 0.14) / 0.736) * PI
    const px = direction * arch(u).x,
      py = arch(u).y
    const x = mix(axle + 0.376 * Math.cos(a), px, 0.69)
    const y = py + 0.002
    return point(x, y, Math.max(flank(direction * x, y) + 0.004, 0.507))
  }
  patch(parent, 'Wheelhouse', f.seal, 156, 5, (u, v) => {
    const q = lip(u, 1)
    return q.lerp(liner(u), v).add(V(0, 0.003 - 0.008 * v, 0))
  })
  patch(parent, 'Splash guard', f.seal, 156, 24, (u, v) => {
    const q = liner(u)
    const x = mix(Math.abs(q.x), axle, v * 0.375)
    const y = mix(q.y, 0.315, v * 0.375)
    return point(x, y, Math.max(0.515, flank(direction * x, y) + 0.005))
  })
  for (const end of [0, 1]) {
    const low = liner(end === 0 ? 0.14 : 0.876)
    const step = front ? 0.214 : 0.22
    patch(parent, 'Well extension', f.seal, 22, 6, (u, v) => {
      const x = mix(Math.abs(low.x), axle, u * 0.416)
      const y = mix(step, 0.319, v)
      return point(x, y, Math.max(0.515, flank(direction * x, y) + 0.005))
    })
  }
  for (const t of [0, 1]) {
    patch(parent, 'Wing return', f.paint, 28, 2, (u, v) =>
      press(t, u).add(V(0, 0.001 * v, -side * 0.026 * v)),
    )
  }
  // For sculpted seats and signal pods, sample the actual skin instead
  // of solving an approximate plane. Converted once during assembly.
  surface.updateMatrixWorld(true)
  const projection = new T.Raycaster()
  const axis = V(-direction, 0, 0)
  const back = (y: number, z: number) => {
    projection.set(V(2.4 * direction, y, z * side), axis)
    const hit = projection.intersectObject(surface, false)[0]
    return hit ? Math.abs(hit.point.x) : front ? 1.854 : 1.744
  }
  const upper = (x: number, z: number) => {
    projection.set(V(direction * x, 1.19, z * side), V(0, -1, 0))
    const hit = projection.intersectObject(surface, false)[0]
    return hit ? hit.point.y : 0.84
  }
  return { back, upper }
}
type Project = (a: number, b: number) => number

function materials() {
  const chrome = mat(0xd9dbe1, 0.965, 0.166)
  const silver = mat(0xc7d3df, 0.883, 0.23)
  const beam = mat(0xfcf7e9, 0.575, 0.19)
  const glass = new T.MeshPhysicalMaterial({
    color: 0xe6f6f6,
    roughness: 0.099,
    metalness: 0.46,
    clearcoat: 1,
    clearcoatRoughness: 0.042,
    transparent: true,
    opacity: 0.29,
    depthWrite: false,
    side: T.FrontSide,
  })
  const amber = mat(0xe65b0a, 0.185, 0.245)
  const red = new T.MeshPhysicalMaterial({
    color: 0xae0505,
    roughness: 0.185,
    metalness: 0.21,
    clearcoat: 0.94,
    clearcoatRoughness: 0.125,
    side: T.DoubleSide,
  })
  const ruby = mat(0x6e0307, 0.207, 0.262)
  const reflector = mat(0xeddc9f, 0.515, 0.227)
  const lead = mat(0x282632, 0.681, 0.32)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffecbe,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const stop = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xf61407,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const p = { chrome, silver, glass, beam, amber, red, ruby, reflector, lead, glow, stop }
  for (const [k, m] of Object.entries(p)) m.name = 'Beetle optics • ' + k
  return p
}
type Palette = ReturnType<typeof materials>
// Optical flutes in separate horizontal fields. Tangent-space normals
// preserve the cylindrical ribs at oblique angles without aliasing the mesh.
function flutes() {
  const texel = tex(768, 768, (c) => {
    const pixels = c.createImageData(768, 768)
    for (let j = 0; j < 768; j++) {
      const band = Math.abs(j - 384)
      const pitch = band < 58 ? 35 : band < 168 ? 24 : band < 276 ? 32 : 41
      for (let i = 0; i < 768; i++) {
        const x = i - 384,
          y = j - 384,
          r = Math.hypot(x, y)
        const angle = x / pitch - Math.floor(x / pitch) - 0.5
        let dx = 0.95 * angle,
          dy = (y % 54) / 218
        if (Math.abs(x) < 92 && band < 60) {
          dx = 0
          dy = (y % 13) / 28
        }
        if (r > 346) {
          dx = (x / r) * Math.sin(r * 0.68) * 0.45
          dy = (y / r) * Math.sin(r * 0.68) * 0.45
        }
        const k = 4 * (j * 768 + i)
        pixels.data[k] = 128 + dx * 127
        pixels.data[k + 1] = 128 + dy * 127
        pixels.data[k + 2] = 128 + 127 * Math.sqrt(1 - dx * dx - dy * dy)
        pixels.data[k + 3] = 255
      }
    }
    c.putImageData(pixels, 0, 0)
  })
  texel.colorSpace = T.NoColorSpace
  return texel
}
function sealedBeam() {
  return tex(768, 768, (c) => {
    const g = c.createRadialGradient(384, 393, 0, 384, 384, 384)
    const stops = [
      '#e1dcd6',
      '#ffffff',
      '#9b998c',
      '#edf1ee',
      '#fcfff9',
      '#ffffff',
      '#c5c9c3',
      '#e6edf1',
      '#fffffe',
      '#c7d2d8',
      '#777971',
      '#f7f0dd',
    ]
    stops.forEach((h, i) => g.addColorStop(i / (stops.length - 1), h))
    c.fillStyle = g
    c.fillRect(0, 0, 768, 768)
    c.globalAlpha = 0.85
    for (const [y, h, w] of [
      [0, 108, 41],
      [108, 108, 32],
      [216, 110, 24],
      [326, 116, 35],
      [442, 110, 24],
      [552, 108, 32],
      [660, 108, 41],
    ]) {
      c.fillStyle = '#343c4187'
      c.fillRect(0, y, 768, 3)
      for (let x = 384 - 17 * w; x < 768; x += w) {
        const stripe = c.createLinearGradient(x, 0, x + w, 0)
        stripe.addColorStop(0, '#1b2326b9')
        stripe.addColorStop(0.08, '#ffffff93')
        stripe.addColorStop(0.24, '#fffffa08')
        stripe.addColorStop(0.69, '#26292a4e')
        stripe.addColorStop(0.87, '#ffffffcf')
        stripe.addColorStop(1, '#fffffc74')
        c.fillStyle = stripe
        c.fillRect(x, y, w, h)
      }
    }
    for (let y = 326; y < 441; y += 13) {
      c.fillStyle = '#fffef8aa'
      c.fillRect(292, y, 184, 6)
      c.fillStyle = '#2f323893'
      c.fillRect(292, y + 6, 184, 7)
    }
    for (let j = 0; j < 6; j++) {
      c.strokeStyle = j % 2 ? '#565854' : '#fffefa'
      c.lineWidth = 5
      c.beginPath()
      c.arc(384, 384, 349 + j * 6, 0, 2 * PI)
      c.stroke()
    }
    c.textAlign = 'center'
    for (let k = 0; k < 2; k++) {
      c.fillStyle = k ? '#fffef7' : '#33383a'
      c.font = 'italic bold 29px Arial'
      c.fillText('HELLA', 384, 189 + 3 * k)
      c.font = 'bold 15px Arial'
      c.fillText('S E A L E D   B E A M', 384, 589 + 3 * k)
    }
  })
}
function glow(parent: T.Object3D, position: T.Vector3, material: T.SpriteMaterial, d: number) {
  const sprite = new T.Sprite(material)
  sprite.name = 'Lamp glow'
  sprite.scale.set(d, d, 1)
  sprite.position.copy(position)
  parent.add(sprite)
}
function headlamp(g: T.Group, f: Finish, p: Palette, side: number) {
  const group = new T.Group()
  group.name = 'Upright sealed beam'
  group.position.set(-beamX, beamY, beamZ * side)
  group.rotation.z = -tilt
  g.add(group)
  const band = (name: string, m: T.Material, knots: number[][]) => {
    const axis = (u: number, t: number) => {
      const i = t * (knots.length - 1),
        k = Math.min(Math.floor(i), knots.length - 2)
      const sample = (n: number) => mix(knots[k][n], knots[k + 1][n], i - k)
      return ring(sample(0), u).setX(-sample(1))
    }
    patch(group, name, m, 72, knots.length - 1, axis)
  }
  band('Lamp bucket', f.paint, [
    [0.112, -0.034],
    [0.118, -0.006],
    [0.12, 0.002],
  ])
  band('Lamp gasket', f.seal, [
    [0.118, -0.018],
    [0.121, -0.002],
    [0.121, 0.003],
    [0.119, 0.004],
    [0.108, 0.004],
  ])
  band('Upright chrome bezel', p.chrome, [
    [0.119, 0.003],
    [0.1194, 0.008],
    [0.1187, 0.012],
    [0.1161, 0.016],
    [0.111, 0.0202],
    [0.108, 0.021],
    [0.105, 0.0196],
    [0.104, 0.017],
  ])
  band('Retaining ring', p.lead, [
    [0.105, 0.017],
    [0.102, 0.0178],
    [0.101, 0.014],
    [0.1, 0.011],
  ])
  band('Lens edge', p.silver, [
    [0.1025, 0.016],
    [0.101, 0.0176],
    [0.099, 0.017],
    [0.098, 0.01],
  ])
  const radius = 0.1
  function disk(name: string, m: T.Material, x: (r: number) => number) {
    const lens = patch(
      group,
      name,
      m,
      96,
      28,
      (u, v) => {
        const t = 0.0001 + 0.9999 * v
        return ring(radius * t, u).setX(x(t))
      },
      true,
    )
    const geo = lens.geometry.attributes
    for (let k = 0; k < geo.uv.count; k++) {
      geo.uv.setXY(
        k,
        0.5 + geo.position.getZ(k) / (2 * radius),
        0.5 + geo.position.getY(k) / (2 * radius),
      )
    }
  }
  disk('Silvered parabolic reflector', p.beam, (r) => 0.029 - 0.042 * r * r)
  disk('Fluted glass cover', p.glass, (r) => -0.016 - 0.018 * (1 - r * r))
  oval(group, 'Filament shield', p.silver, V(0.005, 0.002, 0), 0.006, 0.004, 0.008, 24)
  for (const angle of [-0.25, 0.093, 0.41]) {
    const pt = ring(0.111, angle)
    oval(group, 'Headlamp fastener', p.silver, pt.setX(-0.02), 0.0024, 0.0035, 0.0035, 16)
    add(
      group,
      'Adjustment slot',
      new T.BoxGeometry(0.001, 0.0008, 0.0057),
      p.lead,
      -0.0222,
      pt.y,
      pt.z,
    ).rotation.x = 2.4 * angle
  }
  glow(group, V(-0.062, 0, 0), p.glow, 0.649)
}
function horn(g: T.Group, f: Finish, p: Palette, s: number, back: Project) {
  const y = 0.432,
    z = 0.504
  const hub = back(y, z)
  const slopeZ = (back(y, z + 0.062) - back(y, z - 0.062)) / 0.124
  const slopeY = (back(y + 0.019, z) - back(y - 0.019, z)) / 0.038
  const point = (u: number, v: number, bias = 0) => {
    const dy = v * 0.019,
      dz = u * 0.058
    return V(-hub - slopeY * dy - slopeZ * dz - 0.007 + bias, y + dy, (z + dz) * s)
  }
  const edge = (t: number, r: number, d = 0) =>
    point(r * Math.cos(unit(t)), r * Math.sin(unit(t)), d)
  patch(g, 'Horn well', f.seal, 38, 4, (u, v) => edge(u, 0.01 + 0.99 * v))
  patch(g, 'Horn flange', f.paint, 38, 3, (u, v) => edge(u, 1, v * 0.039))
  sweep(g, 'Horn rim', p.chrome, 0.0035, (t) => edge(t, 1, -0.002), 38)
  for (let i = -4; i <= 4; i++) {
    const u = 0.208 * i,
      h = Math.sqrt(1 - u * u)
    sweep(g, 'Horn bar', p.silver, 0.0021, (t) => point(u, mix(-h, h, t), -0.0015), 5)
  }
}
function indicator(g: T.Group, f: Finish, p: Palette, s: number, top: Project) {
  const x0 = 1.432,
    z0 = 0.571
  const y = top(x0, z0)
  const dx = (top(x0 + 0.065, z0) - top(x0 - 0.065, z0)) / 0.13
  const dz = (top(x0, z0 + 0.033) - top(x0, z0 - 0.033)) / 0.066
  const base = (x: number, z: number) => y + x * dx + dz * z - 1.12 * x * x - 2.31 * z * z
  const channel = (t: number, r: number, h: number) => {
    const x = 0.105 * Math.cos(unit(t)) * r,
      z = 0.044 * Math.sin(unit(t)) * r
    return V(-x0 - x, base(x, z) + h, s * (z0 + z))
  }
  patch(g, 'Indicator lower lip', f.seal, 24, 3, (u, v) =>
    V(
      -x0 - 0.102,
      base(0.101, 0.039 * (2 * u - 1)) - 0.007 + 0.02 * v,
      s * (z0 + 0.039 * (2 * u - 1)),
    ),
  )
  patch(g, 'Turn pod rubber', f.seal, 62, 3, (u, v) =>
    channel(u, 1 - v * 0.024, mix(-0.018, 0.008, v)),
  )
  patch(g, 'Turn pod foot', p.chrome, 62, 4, (u, v) =>
    channel(u, 0.987 * (1 - 0.998 * v), 0.006 + 0.006 * v),
  )
  const dome = (t: number, r: number) => {
    const a = 0.101 - 0.199 * t
    const w = 0.0394 * (1 - t ** 2.5) ** 0.52
    const h = 0.046 * (1 - t) ** 0.74
    const z = w * Math.cos(PI * r)
    const roof = 0.008 + h * Math.sin(PI * r) ** 0.69
    return V(-x0 - a, base(a, z) + roof, s * (z0 + z))
  }
  patch(g, 'Indicator hood', p.chrome, 44, 20, (u, v) => dome(0.002 + 0.997 * u, v))
  const face = (t: number, v: number) => {
    const q = dome(0.017, t)
    q.x -= 0.007 + 0.004 * Math.sin(t * PI) * Math.sin(v * PI)
    q.y = mix(base(0.101, q.z * s - z0) + 0.009, q.y, v)
    return q
  }
  sweep(g, 'Indicator base trim', p.chrome, 0.0023, (t) => face(t, 0), 32)
  sweep(g, 'Indicator foot seal', f.seal, 0.0032, (t) => face(t, 0).add(V(0.001, -0.004, 0)), 32)
  patch(g, 'Amber turn lens', p.amber, 25, 9, face)
  patch(g, 'Indicator lip', p.silver, 25, 2, (u, v) => dome(0.019, u).lerp(face(u, 1), v))
  sweep(g, 'Turn lens trim', p.chrome, 0.0028, (t) => face(t, 1), 31)
  for (let k = 1; k <= 15; k++) {
    const u = Math.acos(-1 + k / 8) / PI
    sweep(g, 'Fluted turn lens', p.reflector, 0.00051, (t) => face(u, t), 7)
  }
  oval(g, 'Indicator stud', p.chrome, dome(0.8, 0.5), 0.004, 0.003, 0.004, 16)
}
function taillight(g: T.Group, f: Finish, p: Palette, s: number, back: Project) {
  const yc = 0.651,
    zc = 0.61
  const ovalY = (t: number) => Math.sin(unit(t))
  const trim = (u: number, r: number) => {
    const h = ovalY(u)
    return V(0, yc + 0.104 * r * h, (zc + 0.0655 * r * Math.cos(unit(u)) * (1 - 0.075 * h)) * s)
  }
  const cross = Array.from({ length: 41 }, (_, i) => {
    const q = trim(i / 40, 1)
    return [i / 40, back(q.y, q.z * s)]
  })
  const baseX = (t: number) => spline(cross, t)
  const endX = Math.max(1.797, Math.max(...cross.map((row) => row[1])) + 0.002)
  const shell = (t: number, v: number) => {
    const a = baseX(t)
    const b = endX - 0.015 * ovalY(t)
    const q = trim(t, 1 - 0.181 * v - 0.022 * Math.sin(PI * v))
    return q.setX(mix(a, b, v))
  }
  patch(g, 'Tail gasket', f.seal, 48, 2, (u, v) =>
    trim(u, 1.027).setX(baseX(u) - 0.014 + 0.017 * v),
  )
  patch(g, 'Tail gland', f.seal, 48, 3, (u, v) => trim(u, 1.027 - 0.043 * v).setX(baseX(u) + 0.003))
  patch(g, 'Snowflake housing', f.paint, 60, 10, shell)
  const edge = (u: number, r: number, x: number) =>
    trim(u, 0.819 * r).setX(endX - 0.015 * ovalY(u) * r + x)
  sweep(g, 'Tail lens seal', f.seal, 0.0044, (t) => edge(t, 1, -0.003), 56)
  sweep(g, 'Tail rim', p.chrome, 0.0031, (t) => edge(t, 1, 0.001), 56)
  sweep(g, 'Lens border', p.ruby, 0.0014, (t) => edge(t, 0.939, 0.008), 56)
  const cap = (u: number, v: number) => {
    const r = 0.001 + 0.998 * v
    return edge(u, r, 0.022 * Math.sqrt(1 - r * r))
  }
  patch(g, 'Tail diffuser', p.red, 52, 13, cap)
  const cut = (z: number, dy: number, x = 0.001) => {
    const a = dy / 0.085176,
      b = z / (0.05364 * (1 - 0.075 * a))
    return V(
      endX + 0.022 * Math.sqrt(Math.max(0, 1 - a * a - b * b)) - 0.015 * a + x,
      yc + dy,
      (zc + z) * s,
    )
  }
  for (let j = -18; j <= 18; j++) {
    const k = j / 20
    const y = 0.085176 * k
    const w = 0.0536 * Math.sqrt(1 - k * k) * (1 - 0.075 * k) * 0.966
    sweep(g, 'Concentric optics', p.ruby, 0.00061, (t) => cut(w * (2 * t - 1), y, 0.00033), 10)
  }
  const facet = (u: number, v: number) => {
    const r = (0.001 + 0.998 * v) * 0.031
    return cut(r * Math.cos(unit(u)), r * Math.sin(unit(u)) - 0.033, 0.002)
  }
  const prism = patch(g, 'Reflex lens', p.ruby, 48, 10, facet)
  const attrib = prism.geometry.attributes
  for (let i = 0; i < attrib.uv.count; i++) {
    const u = attrib.uv.getX(i),
      v = attrib.uv.getY(i)
    attrib.uv.setXY(i, 0.5 + 0.5 * v * Math.cos(unit(u)), 0.5 + 0.5 * v * Math.sin(unit(u)))
  }
  // The raised divider between the indicator and stop lamp follows the lens.
  sweep(g, 'Rear lens divider', p.ruby, 0.00135, (t) => cut(0.05 * (2 * t - 1), 0.011, 0.001), 26)
  sweep(g, 'Rear lens rib', p.red, 0.00086, (t) => cut(0.05 * (2 * t - 1), 0.013, 0.001), 26)

  for (const d of [1, 0.906, 0.824]) sweep(g, 'Reflex ring', p.red, 0.00086, (u) => facet(u, d), 33)
  for (const dy of [-0.073, 0.073]) {
    const location = cut(0, dy, 0.002)
    oval(g, 'Tail fastener', p.silver, location, 0.0028, 0.0038, 0.0038, 12)
    add(
      g,
      'Fastener slot',
      new T.BoxGeometry(0.001, 0.001, 0.0053),
      p.lead,
      location.x + 0.0024,
      location.y,
      location.z,
    )
  }
  glow(g, V(endX + 0.054, yc + 0.022, zc * s), p.stop, 0.365)
}
export function createFenders(body: T.Group, f: Finish) {
  const p = materials()
  p.ruby.map = tex(384, 384, (c) => {
    c.fillStyle = '#a08280'
    c.fillRect(0, 0, 384, 384)
    for (let i = 0; i < 384; i += 16)
      for (let j = 0; j < 384; j += 16) {
        c.fillStyle = '#ffe3e0'
        c.beginPath()
        c.moveTo(i, j)
        c.lineTo(i + 16, j)
        c.lineTo(i + 8, j + 8)
        c.fill()
        c.fillStyle = '#654d4c'
        c.beginPath()
        c.moveTo(i + 8, j + 8)
        c.lineTo(i + 16, j + 16)
        c.lineTo(i, j + 16)
        c.fill()
      }
  })
  p.beam.map = sealedBeam()
  p.glass.normalMap = flutes()
  p.beam.normalMap = p.glass.normalMap
  p.beam.normalScale.set(0.66, 0.66)
  for (const side of [1, -1]) {
    const front = wing(body, f, true, side)
    const rear = wing(body, f, false, side)
    headlamp(body, f, p, side)
    horn(body, f, p, side, front.back)
    indicator(body, f, p, side, front.upper)
    taillight(body, f, p, side, rear.back)
  }
  function lights(low: boolean, brake: boolean, high: boolean, park: boolean) {
    const on = low || high,
      active = on || park
    p.beam.emissive.setHex(on ? 0xfff0c8 : 0)
    p.beam.emissiveIntensity = on ? (high ? 3.12 : 1.46) : 1
    p.amber.emissive.setHex(0xff7605)
    p.amber.emissiveIntensity = active ? 0.79 : 0.105
    p.red.emissive.setHex(0xff1407)
    p.red.emissiveIntensity = brake ? 3.36 : active ? 0.783 : 0.066
    p.ruby.emissive.setHex(0xfc0a01)
    p.ruby.emissiveIntensity = brake ? 1.55 : active ? 0.431 : 0.065
    p.glow.opacity = high ? 0.945 : low ? 0.56 : 0
    p.stop.opacity = brake ? 0.88 : active ? 0.41 : 0
  }
  function setStyle(style: Style) {
    const black = style === 'black'
    p.chrome.color.setHex(black ? 0x494c57 : 0xd9dbe1)
    p.chrome.roughness = black ? 0.246 : 0.163
    p.beam.color.setHex(black ? 0x9aa5ad : 0xfffcf0)
    p.amber.color.setHex(black ? 0xab773f : 0xe65b0a)
    p.red.color.setHex(black ? 0x850610 : 0xae0505)
  }
  lights(false, false, false, false)
  setStyle('plain')
  return { setStyle, lights }
}
