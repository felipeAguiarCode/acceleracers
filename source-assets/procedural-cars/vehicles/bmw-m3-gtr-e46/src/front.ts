import * as T from 'three'
import {
  add,
  mat,
  mix,
  PI,
  patch,
  smooth,
  sweep,
  tex,
  V,
  haloTexture,
  type Finish,
} from './geometry'
import { flank } from './body'
import type { Style } from './car'

const SHUT = 0.494
type Surface = (u: number, v: number, d?: number) => T.Vector3
type Outline = (t: number, d?: number) => T.Vector3
const sides = [-1, 1]

// The shutter, lights and lower ducts are all cut into the same curved form.
// The final station is exactly the rolled edge of the front quarter panel.
function face(s: number): Surface {
  return (q, v, d = 0) => {
    const y = mix(SHUT, 0.736 - 0.026 * q * q, v)
    const w = flank(-1.89, Math.min(0.71, y)) - 0.764
    const x = -1.89 - (1 - q ** (4.15 - 1.15 * v)) * (0.278 + 0.031 * (1 - v ** 2.6))
    return V(x + d, y, s * (0.764 * q + w * smooth(0.53, 1, q)))
  }
}
const noseWidth = (v: number) => 0.414 + 0.09 * smooth(-0.25, 1, v)
const TAU = 2 * PI

// Rounded rectangle perimeter. Each quadrant ends on the corner of the
// corresponding rectangular patch, so the surrounding skin meets it exactly.
function square(t: number) {
  const a = (t * 4) % 4
  if (a < 1) return [1, a * 2 - 1]
  if (a < 2) return [3 - a * 2, 1]
  if (a < 3) return [-1, 5 - a * 2]
  return [2 * a - 7, -1]
}
function rounded(t: number, n: number) {
  const [a, b] = square(t)
  const r = (Math.abs(a) ** n + Math.abs(b) ** n) ** (-1 / n)
  return [a * r, b * r]
}
function surround(
  parent: T.Group,
  name: string,
  m: T.Material,
  inner: Outline,
  outer: Outline,
  segments = 112,
  rows = 9,
) {
  patch(parent, name, m, segments, rows, (u, v) => inner(u).lerp(outer(u), v))
}

export function createNose(hood: T.Group, f: Finish) {
  const fins = mat(0x16191e, 0.71, 0.214)
  const lustre = mat(0x686d74, 0.94, 0.135)
  const rim = mat(0xc1c6cb, 0.92, 0.143)
  const black = mat(0x040508, 0.07, 0.89)
  for (const s of sides) {
    const surface = face(s)
    const outer = (t: number) => {
      const [a, b] = square(t),
        v = (b + 1) * 0.5
      return surface((a + 1) * 0.5 * noseWidth(v), v)
    }
    const kidney = (t: number, r = 1, d = 0) => {
      const [a, b] = rounded(t, 3.75)
      const v = 0.505 + 0.373 * r * b + 0.009 * a
      const q = 0.021 + (0.5 + 0.5 * a * r) * (0.292 + 0.075 * v)
      return surface(q, v, d)
    }
    surround(hood, 'Hood nose', f.paint, (t) => kidney(t, 1.04), outer)
    surround(
      hood,
      'Inlet bead',
      rim,
      (t) => kidney(t, 0.97, -0.009),
      (t) => kidney(t, 1.04),
      112,
      2,
    )
    surround(
      hood,
      'Kidney return',
      rim,
      (t) => kidney(t, 0.893, -0.006),
      (t) => kidney(t, 0.97, -0.009),
      112,
      2,
    )
    surround(
      hood,
      'Inner bevel',
      lustre,
      (t) => kidney(t, 0.845, 0.012),
      (t) => kidney(t, 0.893, -0.006),
      112,
      2,
    )
    surround(
      hood,
      'Kidney wall',
      f.dark,
      (t) => kidney(t, 0.81, 0.047),
      (t) => kidney(t, 0.845, 0.012),
      112,
      2,
    )
    patch(hood, 'Intake shadow', black, 112, 4, (t, v) => kidney(t, 0.814 * v, 0.046))
    for (let i = 0; i < 10; i++) {
      const a = (i - 4.5) / 5.28,
        h = (1 - Math.abs(a) ** 3.75) ** (1 / 3.75)
      const slat = (u: number, v: number) => {
        const angle = u * TAU
        const y = 0.505 + 0.332 * (v * 2 - 1) * h
        const q = 0.021 + (0.5 + 0.421 * a) * (0.292 + 0.075 * y) + 0.008 * Math.sin(angle)
        return surface(q, y, 0.017 - 0.011 * Math.cos(angle) + 0.01 * (v * 2 - 1) ** 2)
      }
      patch(hood, 'Vertical slat', fins, 9, 10, slat)
      sweep(hood, 'Polished slat edge', lustre, 0.00122, (t) => slat(0.04, t), 10)
    }
    sweep(hood, 'Hood leading edge', f.seal, 0.0022, (t) => surface(noseWidth(t), t), 36)
    sweep(hood, 'Grille shut line', f.seal, 0.0032, (t) => surface(noseWidth(0) * t, 0), 24)
    patch(hood, 'Nose hem', f.dark, 20, 2, (u, v) => surface(noseWidth(u), u, 0.019 * v))
  }
  const roundel = mat(0xffffff, 0.29, 0.164)
  roundel.name = 'BMW enamel'
  roundel.map = tex(384, 384, (c) => {
    c.translate(192, 192)
    c.fillStyle = '#030406'
    c.fillRect(-192, -192, 384, 384)
    for (let n = 0; n < 4; n++) {
      c.fillStyle = n % 2 ? '#f4faff' : '#0084e8'
      c.beginPath()
      c.moveTo(0, 0)
      c.arc(0, 0, 119, (PI * n) / 2, (PI * (n + 1)) / 2)
      c.fill()
    }
    c.strokeStyle = '#e8efff'
    c.lineWidth = 5
    for (const r of [119, 185]) {
      c.beginPath()
      c.arc(0, 0, r, 0, TAU)
      c.stroke()
    }
    c.textAlign = 'center'
    c.font = 'bold 55px sans-serif'
    c.fillStyle = '#f9faff'
    c.rotate(-0.855)
    for (const letter of 'BMW') {
      c.fillText(letter, 0, -133)
      c.rotate(0.855)
    }
  })
  const badge = new T.Group()
  badge.position.set(-2.11, 0.7501, 0)
  badge.rotation.z = 0.226
  hood.add(badge)
  add(badge, 'Roundel base', new T.CylinderGeometry(0.044, 0.046, 0.007, 48), f.chrome, 0, 0.001, 0)
  patch(badge, 'Hood roundel', roundel, 48, 5, (u, v) =>
    V(v * 0.044 * Math.cos(TAU * u), 0.0048 + 0.002 * (1 - v * v), v * 0.044 * Math.sin(TAU * u)),
  )
  const geo = (badge.children[1] as T.Mesh).geometry
  const a = geo.getAttribute('position'),
    b = geo.getAttribute('uv')
  for (let i = 0; i < a.count; i++) b.setXY(i, 0.5 + a.getZ(i) / 0.088, 0.5 + a.getX(i) / 0.088)
}

function lower(s: number): Surface {
  return (q, y, d = 0) => {
    const w = flank(-1.89, y)
    const cushion = smooth(0.381, 0.393, y) * smooth(0.494, 0.475, y)
    const step = smooth(0.58, 0.595, q)
    const lip = smooth(0.225, 0.202, y) * (0.005 + 0.016 * step + 0.012 * smooth(0.118, 0.106, y))
    const side = smooth(0.752, 0.84, q) * smooth(1, 0.955, q)
    const profile =
      0.309 + 0.02 * cushion + lip - 0.031 * smooth(0.427, 0.392, y) * smooth(0.197, 0.22, y)
    const reveal = 0.044 * side * smooth(0.211, 0.226, y) * smooth(0.36, 0.33, y)
    const x = -1.89 - (1 - q ** 4.15) * profile + reveal
    return V(x + d, y, s * (0.764 * q + (w - 0.764) * smooth(0.53, 1, q) + 0.007 * side * cushion))
  }
}
function bumper(g: T.Group, f: Finish) {
  const mesh = mat(0xa0a4af, 0.36, 0.51)
  mesh.name = 'Radiator matrix'
  mesh.emissive.set(0x08090a)
  mesh.map = tex(512, 128, (c) => {
    c.fillStyle = '#07090e'
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#888e97'
    for (let x = 0; x < 512; x += 8) c.fillRect(x, 0, 1.35, 128)
    for (let y = 0; y < 128; y += 9) c.fillRect(0, y, 512, 1.35)
  })
  const motorsport = mat(0x101113, 0.35, 0.4)
  const race = new T.Group()
  race.name = 'Front race equipment'
  race.userData.dynamic = true
  g.add(race)
  const spoiler = mat(0x0b0d11, 0.22, 0.359)
  const tow = mat(0xbd1018, 0.48, 0.26)
  const width = 0.58
  for (const s of sides) {
    const b = lower(s)
    const panel = 'Front bumper'
    const strip = (bottom: number, top: number, rows: number) => {
      patch(g, panel, f.paint, 100, rows, (u, v) => b(u, mix(bottom, top, v)), s < 0)
    }
    strip(0.106, 0.209, 10)
    strip(0.391, SHUT, 13)
    for (const y of [0.208, 0.391, 0.462, 0.493]) {
      sweep(
        g,
        'Bumper moulding',
        y === 0.462 ? f.paint : f.dark,
        y === 0.493 ? 0.0023 : 0.0013,
        (t) => b(t, y, -0.0002),
        72,
      )
    }
    sweep(g, 'Bumper moulding', f.paint, 0.0028, (t) => b(0.594, mix(0.109, 0.203, t), -0.0019), 12)
    const at = (u: number, v: number) => b(u, 0.209 + v * 0.182)
    for (const central of [true, false]) {
      const edge = (t: number) => {
        const [a, k] = square(t),
          u = (a + 1) * 0.5
        return at(central ? width * u : mix(width, 1, u), (k + 1) * 0.5)
      }
      const port = (t: number, r = 1, d = 0) => {
        const [a, k] = rounded(t, 3.26)
        const v = 0.5 + 0.326 * k * r
        const u = 0.72 + 0.105 * r * a + 0.019 * k - 0.006 * k * a
        return b(u, 0.209 + v * 0.182, d)
      }
      if (central) {
        // The radiator opening has a single uninterrupted mouth on the centreline.
        const middle = (t: number, r = 1, d = 0) => {
          const [a, k] = square(t),
            j = (1 + a) * 0.5
          const h = (j ** 4.8 + Math.abs(k) ** 4.8) ** (-1 / 4.8)
          const v = 0.5 + 0.445 * k * r * h
          return b((0.474 + 0.082 * v) * j * r * h, 0.209 + v * 0.182, d)
        }
        const contour = (r: number, d: number) => (t: number) => middle((0.75 * t + 0.75) % 1, r, d)
        const bound = (t: number) => edge((0.75 * t + 0.75) % 1)
        const steps = [
          contour(1.062, 0.002),
          contour(1, -0.002),
          contour(0.93, 0.009),
          contour(0.802, 0.065),
          contour(0.793, 0.11),
        ]
        surround(g, panel, f.paint, steps[0], bound, 96, 10)
        for (let i = 1; i < steps.length; i++)
          surround(
            g,
            i > 3 ? 'Cooler duct' : panel,
            i > 3 ? f.seal : f.paint,
            steps[i],
            steps[i - 1],
            96,
            2,
          )
        patch(
          g,
          'Radiator core',
          mesh,
          28,
          4,
          (u, v) => b(0.494 * u, 0.232 + 0.136 * v, 0.107),
          s < 0,
        )
        for (const q of [0.016, 0.245, 0.431]) {
          sweep(g, 'Cooler brace', f.dark, 0.004, (t) => b(q, 0.23 + 0.14 * t, 0.099), 8)
        }
      } else {
        const steps = [
          [1.15, 0],
          [1.04, -0.003],
          [0.977, 0.002],
          [0.9, 0.047],
          [0.848, 0.085],
        ]
        let previous: Outline = edge
        for (const [r, d] of steps) {
          const current = (t: number) => port(t, r, d)
          surround(
            g,
            d > 0.04 ? 'Brake duct' : panel,
            d > 0.04 ? f.dark : f.paint,
            current,
            previous,
            96,
            d === 0 ? 12 : 3,
          )
          previous = current
        }
        patch(
          g,
          'Brake inlet mesh',
          mesh,
          18,
          3,
          (u, v) => b(0.594 + u * 0.245, 0.238 + 0.123 * v, 0.081),
          s < 0,
        )
      }
    }
    // Splitter returns to the floor, leaving an exposed carbon edge on race cars.
    patch(g, 'Floor pan', f.seal, 64, 3, (u, v) =>
      b(u, 0.106).lerp(V(-1.79, 0.114, s * u * 0.891), v),
    )
    patch(race, 'GT splitter', spoiler, 64, 2, (u, v) =>
      b(u, 0.106).add(V(-0.012 * (1 - u ** 6), -0.014 * v, 0.013 * u * s)),
    )
    patch(race, 'GT splitter step', spoiler, 64, 2, (u, v) =>
      b(u, 0.106).add(V(-0.012 * (1 - u ** 6) * v, 0, 0.013 * u * s * v)),
    )
    patch(race, 'GT splitter underside', spoiler, 64, 2, (u, v) =>
      b(u, 0.106)
        .add(V(-0.012 * (1 - u ** 6), -0.014, 0.013 * u * s))
        .lerp(V(-1.89, 0.109, 0.88 * u * s), v),
    )
  }
  const hook = lower(-1)(0.578, 0.493, -0.012)
  add(
    race,
    'Tow eye',
    new T.TorusGeometry(0.027, 0.005, 8, 30),
    tow,
    hook.x,
    hook.y + 0.006,
    hook.z,
  ).rotation.x = PI / 2
  add(
    race,
    'Tow eye socket',
    new T.BoxGeometry(0.048, 0.01, 0.018),
    motorsport,
    hook.x + 0.045,
    hook.y + 0.005,
    hook.z,
  )
  return race
}

export function createFront(body: T.Group, f: Finish) {
  const race = bumper(body, f)
  const shroud = mat(0x0b0f14, 0.73, 0.322)
  const projector = mat(0x44556a, 0.738, 0.12)
  const bright = mat(0xc3ccde, 0.882, 0.115)
  const lens = mat(0x92a6b8, 0.55, 0.118)
  const indicator = mat(0xd16c12, 0.55, 0.255)
  const dipped = mat(0xc9e3ff, 0.799, 0.157)
  const main = mat(0xe8efff, 0.92, 0.138)
  const cover = new T.MeshPhysicalMaterial({
    side: T.DoubleSide,
    color: 0x6c7995,
    transparent: true,
    opacity: 0.17,
    metalness: 0.157,
    roughness: 0.106,
    clearcoat: 0.94,
    clearcoatRoughness: 0.052,
    depthWrite: false,
  })
  cover.name = 'Headlamp glass'
  for (const [k, m] of Object.entries({ projector, bright, lens, indicator, dipped, main, shroud }))
    m.name = 'Headlamp ' + k
  const halo = haloTexture()
  const flares: { sprite: T.Sprite; isMain: boolean }[] = []
  for (const s of sides) {
    const front = face(s)
    const edge = (t: number) => {
      const [a, b] = square(t),
        v = 0.5 + 0.5 * b
      return front(mix(noseWidth(v), 1, 0.5 + 0.5 * a), v)
    }
    const aperture = (a: number, b: number, r = 1, d = 0) => {
      const u = 0.5 + 0.5 * r * a
      let v = 0.568 + 0.356 * r * b
      const q = mix(0.432 + 0.085 * v, 0.949 - 0.008 * v, u)
      const scallops =
        smooth(0.069, 0.024, Math.abs(q - 0.589)) + 0.807 * smooth(0.069, 0.023, Math.abs(q - 0.74))
      v -= (0.091 * scallops + 0.037 * smooth(0.77, 0.94, q)) * smooth(0.444, 0.207, v)
      return front(q, v, d)
    }
    const frame = (r: number, d: number) => (t: number) => {
      const [a, b] = rounded(t, 4.16)
      return aperture(a, b, r, d)
    }
    surround(body, 'Front headlight apron', f.paint, frame(1.038, 0.001), edge, 144, 9)
    surround(body, 'Lamp seal', f.seal, frame(0.997, 0.004), frame(1.038, 0.001), 144, 2)
    surround(body, 'Lamp lip', shroud, frame(0.97, 0.011), frame(0.997, 0.004), 144, 2)
    surround(body, 'Lamp enclosure', f.dark, frame(0.936, 0.151), frame(0.97, 0.011), 144, 4)
    patch(body, 'Lamp backplate', f.seal, 112, 8, (u, v) => {
      const [a, b] = rounded(u, 4.16)
      return aperture(a * v, b * v, 0.94, 0.149)
    })
    // Map a flat square onto the superellipse with no facet crossing the centre.
    const glass = (u: number, v: number) => {
      const a = 2 * u - 1,
        b = 2 * v - 1
      const n = Math.max(Math.abs(a), Math.abs(b))
      const h = n > 0 ? n / (Math.abs(a) ** 4.16 + Math.abs(b) ** 4.16) ** (1 / 4.16) : 1
      return aperture(a * h, b * h, 1.006, 0.003 - 0.008 * (1 - a * a) * (1 - b * b))
    }
    patch(body, 'Lens cover', cover, 52, 18, glass, s < 0).renderOrder = 4
    sweep(body, 'Turn lens divider', bright, 0.00215, (t) => glass(0.829, t), 20)
    patch(
      body,
      'Indicator reflector',
      bright,
      21,
      12,
      (u, v) => glass(0.83 + 0.169 * u, v).add(V(0.034, 0.001, 0)),
      s < 0,
    )
    for (let i = 0; i < 13; i++)
      sweep(
        body,
        'Indicator fluting',
        i % 2 ? lens : bright,
        0.00142,
        (t) => glass(0.834 + 0.0122 * i, 0.035 + 0.927 * t).add(V(0.011, 0, 0)),
        13,
      )
    // Circular bowls nested in the swept headlamp housing. Only the outside
    // bowl has the thick, convex projector optic in front of the reflector.
    for (const isMain of [true, false]) {
      const q = isMain ? 0.591 : 0.74
      const v0 = isMain ? 0.552 : 0.562
      const bulb = isMain ? main : dipped
      const circle = (t: number, r: number, d: number) => {
        const base = isMain ? -2.147 : -2.053
        const z = r * Math.cos(TAU * t)
        const y = r * Math.sin(TAU * t)
        const x = base + d + (isMain ? 0.24 : 0.41) * z + (isMain ? 0.133 : 0.241) * y
        return V(x, y + 0.621, s * ((isMain ? 0.466 : 0.625) + z))
      }
      const ring = (
        name: string,
        m: T.Material,
        r: number,
        r2: number,
        d: number,
        d2: number,
        rows = 2,
      ) => {
        patch(body, name, m, 48, rows, (t, v) => circle(t, mix(r, r2, v), mix(d, d2, v)), s > 0)
      }
      ring('Glare shield', shroud, 0.076, 0.073, 0.069, 0.017)
      ring('Satin bezel', lens, 0.073, 0.067, 0.017, 0.012)
      ring('Bezel lip', bright, 0.067, 0.064, 0.012, 0.014)
      ring('Lens gasket', f.dark, 0.064, 0.061, 0.014, 0.024)
      patch(
        body,
        'Parabolic reflector',
        bright,
        56,
        10,
        (t, v) => {
          const r = 0.016 + 0.045 * v,
            facets = (Math.cos(TAU * 28 * t) + 1) * 0.0015
          return circle(t, r, 0.079 - 0.055 * v ** 1.73 + facets * v)
        },
        s > 0,
      )
      ring('Bulb socket', shroud, 0.017, 0, 0.075, 0.077)
      if (!isMain) {
        ring('Projector mount', shroud, 0.047, 0.043, 0.067, 0.029)
        ring('Projector lip', bright, 0.043, 0.037, 0.029, 0.025)
        ring('Projector seal', f.dark, 0.037, 0.034, 0.025, 0.03)
        patch(
          body,
          'Projector lens',
          projector,
          44,
          9,
          (t, v) => circle(t, 0.034 * v, 0.013 + 0.0175 * v * v),
          s > 0,
        )
        patch(
          body,
          'Xenon iris',
          bulb,
          36,
          6,
          (t, v) => circle(t, 0.021 * v, 0.012 + 0.007 * v * v),
          s > 0,
        )
      } else {
        ring('High beam cap', main, 0.013, 0.011, 0.068, 0.047)
        ring('High beam centre', lens, 0.011, 0, 0.047, 0.043)
      }
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      )
      sprite.position.copy(front(q, v0, -0.043))
      body.add(sprite)
      flares.push({ sprite, isMain })
    }
    const lamp = glass(0.897, 0.52)
    const amber = add(
      body,
      'Indicator bulb',
      new T.SphereGeometry(0.022, 18, 12),
      indicator,
      lamp.x + 0.022,
      lamp.y,
      lamp.z - 0.004 * s,
    )
    amber.scale.set(0.681, 1, 0.685)

    // Upper closure and radiator cross-member exposed with the bonnet lifted.
    const end = (q: number) => front(q, 0.875, 0.035)
    patch(body, 'Upper radiator support', f.dark, 58, 4, (u, v) => {
      const a = end(u)
      a.x = Math.max(-2.065, a.x)
      return a.lerp(V(-1.892, 0.666, a.z), v)
    })
    patch(body, 'Lamp carrier', shroud, 20, 3, (u, v) =>
      front(0.42 + 0.527 * u, 0.875, 0.028 + 0.087 * v),
    )
    patch(body, 'Cooling cassette', f.seal, 30, 3, (u, v) =>
      V(-2.058, 0.384 + 0.305 * v, s * 0.386 * u),
    )
    for (let i = 0; i < 12; i++)
      sweep(
        body,
        'Radiator fin',
        shroud,
        0.0034,
        (t) => V(-2.062, 0.502 + 0.014 * i, s * 0.365 * t),
        12,
      )
    for (const q of [0.204, 0.397, 0.63, 0.762]) {
      const p = end(q)
      add(
        body,
        'Lamp attachment',
        new T.CylinderGeometry(0.007, 0.008, 0.007, 6),
        bright,
        Math.max(-2.052, p.x + 0.014),
        p.y,
        p.z,
      )
    }
  }
  let yellow = false,
    low = false,
    high = false,
    park = false
  function update() {
    const hue = yellow ? 0xffce38 : 0xdeefff
    for (const m of [dipped, main, projector, indicator, bright]) m.emissive.set(hue)
    indicator.emissive.set(0xff740c)
    indicator.emissiveIntensity = park ? 0.872 : 0.01
    dipped.emissiveIntensity = low || high ? 3.1 : 0
    projector.emissiveIntensity = low || high ? 2.08 : 0
    main.emissiveIntensity = high ? 3.3 : 0
    bright.emissiveIntensity = high ? 0.72 : low ? 0.106 : 0
    for (const { sprite, isMain } of flares) {
      sprite.visible = isMain ? high : low || high
      sprite.material.color.set(hue)
      sprite.material.opacity = high ? 0.957 : 0.847
      sprite.scale.setScalar(high ? 0.636 : 0.438)
    }
  }
  return {
    setStyle(style: Style) {
      yellow = style === 'motorsport'
      cover.color.set(yellow ? 0xffc800 : 0x6c7995)
      cover.opacity = yellow ? 0.377 : 0.164
      lens.color.set(yellow ? 0xf4c128 : 0x92a6b8)
      bright.color.set(yellow ? 0xffdf5e : 0xc3ccde)
      race.visible = style !== 'plain'
      update()
    },
    lights(on: boolean, _brake: boolean, full: boolean, marker: boolean) {
      low = on
      high = full
      park = marker
      update()
    },
  }
}
