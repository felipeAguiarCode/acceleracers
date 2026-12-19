import * as T from 'three'
import {
  V,
  mat,
  mix,
  patch,
  tex,
  sweep,
  PI,
  add,
  oval,
  haloTexture,
  smooth,
  spline,
  clamp,
  type Finish,
} from './geometry'
import { side, topY, baseY, hoodWidth, hood, fender } from './shape'

const JOINT = -1.72
const TIP = -1.63
const CROSS = 0.732
const EDGE = -1.927
const INNER = 0.437
const OUTER = 0.85
const LATITUDE = 0.402
const TURN_A = 0.744
const TURN_B = 0.809

// Stations around the bumper, from the centreline to the front wheel opening.
// Parameter, horizontal extremity, belt profile, lamp baseline and lower apron.
const SECTION = [
  [0, -2.14, 0, 0.535, 0.151],
  [0.2, -2.135, 0.2, 0.534, 0.152],
  [INNER, -2.11, 0.47, 0.533, 0.156],
  [0.594, -2.083, 0.594, 0.534, 0.16],
  [0.68, -2.043, 0.672, 0.537, 0.166],
  [0.744, -1.994, 0.725, 0.54, 0.172],
  [0.81, -1.935, 0.776, 0.546, 0.172],
  [OUTER, -1.893, 0.804, 0.548, 0.169],
  [0.925, -1.805, 0.839, 0.555, 0.164],
  [1, JOINT, 0.866, 0.558, 0.16],
]
const CURVE = [
  [0.15, 0.027],
  [0.166, 0.018],
  [0.205, 0.013],
  [0.285, 0.006],
  [0.373, 0.001],
  [0.428, 0],
  [0.478, 0.006],
  [0.507, 0.018],
  [0.535, 0.036],
  [0.561, 0.057],
]
const ends = (p: number) => spline(SECTION, p, 3)
const base = (p: number) => spline(SECTION, p, 4) + (baseY(JOINT) - 0.16) * smooth(0.85, 1, p)
function blendSide(x: number, z: number, y: number) {
  const dx = x - JOINT
  if (dx < -0.072) return z
  const w = smooth(-0.072, 0, dx)
  const a = side(JOINT, y, 1).z
  const b = side(JOINT + 0.004, y, 1).z
  return mix(z, a + (dx * (b - a)) / 0.004, w)
}
function skin(p: number, y: number, s: number) {
  const x = spline(SECTION, p)
  const z = spline(SECTION, p, 2)
  const wrap = smooth(0.52, 0.988, p)
  const roll = spline(CURVE, y)
  const a = x + roll * (1 - wrap * 0.81) * (1 - smooth(0.874, 1, p))
  const b = z + wrap * (side(JOINT, y, 1).z - 0.866) + 0.0018 * Math.sin(PI * p)
  return V(a, y, s * blendSide(a, b, y))
}
const chin = (p: number, s: number) => skin(p, base(p), s)
const shoulder = (p: number, s: number) => skin(p, ends(p), s)
function bridge(p: number, t: number, s: number) {
  const b = shoulder(p * INNER, s)
  const h = hood(EDGE, s * p * hoodWidth(EDGE))
  const a = 0.653
  const dx = t * (a + (1 - a) * t)
  const dy = t * (1.449 - 0.449 * t)
  return V(mix(b.x, h.x, dx), mix(b.y, h.y, dy), mix(b.z, h.z, t))
}

function grilleEdge(t: number, s: number) {
  const corner = clamp((t - 0.883) / 0.117)
  const p = 0.455 + 0.01 * t - 0.033 * (1 - Math.sqrt(1 - corner * corner))
  return skin(p, mix(base(0.455), LATITUDE, t), s)
}
const grilleTop = (u: number, s: number) => skin(u * 0.432, LATITUDE, s)
function shell(g: T.Group, f: Finish, s: number) {
  const piece = (label: string, nx: number, ny: number, fn: (u: number, v: number) => T.Vector3) => {
    return patch(g, label, f.paint, nx, ny, fn, s < 0)
  }
  // Open, radiused intake. Each panel meets at the rolled return of the grille.
  piece('Nose cone', 68, 14, (u, v) => bridge(u, v, s))
  piece('Front valance', 56, 17, (u, v) => {
    const p = 0.432 * u
    return skin(p, mix(LATITUDE, ends(p), v), s)
  })
  const flank = (u: number, y: number) => {
    const t = clamp((y - base(0.455)) / (LATITUDE - base(0.455)))
    const corner = clamp((t - 0.883) / 0.117)
    const p = 0.455 + 0.01 * t - 0.033 * (1 - Math.sqrt(1 - corner * corner))
    return mix(p, TURN_A, u)
  }
  const sideWall = (u: number, v: number) => {
    const y = mix(base(0.455), LATITUDE, v)
    const p = flank(u, y)
    return skin(p, mix(base(p), LATITUDE, v), s)
  }
  piece('Intake surround', 36, 50, (u, v) => sideWall(u, 1 - (1 - v) ** 2))
  piece('Front fascia', 36, 18, (u, v) => {
    const p = mix(0.432, TURN_A, u)
    return skin(p, mix(LATITUDE, ends(p), v), s)
  })
  piece('Bumper return', 38, 36, (u, v) => {
    const p = mix(TURN_B, 1, u)
    return skin(p, mix(base(p), ends(p), v), s)
  })
  for (const upper of [false, true])
    piece('Marker support', 12, 10, (u, v) => {
      const p = mix(TURN_A, TURN_B, u)
      return skin(p, upper ? mix(0.437, ends(p), v) : mix(base(p), 0.211, v), s)
    })
  // The lower edge rolls inwards to a dark aerodynamic undertray.
  piece('Wrapped apron', 69, 6, (u, v) => {
    const p = mix(0.455, 1, u),
      a = chin(p, s)
    const w = smooth(0.62, 0.943, p)
    a.x += 0.0114 * v * (1 - w)
    a.z -= s * 0.012 * v * w
    a.y -= 0.0065 * Math.sin(v * PI * 0.59)
    return a
  })
  patch(g, 'Front undertray', f.dark, 56, 6, (u, v) => {
    const a = chin(u, s)
    a.x += (JOINT - a.x) * v
    a.z *= 1 - 0.12 * v
    a.y -= 0.004
    return a
  })
  // A slender strip rolls around the intake cutout, shading the recess.
  for (const across of [false, true]) {
    const boundary = (u: number) => (across ? grilleTop(u, s) : grilleEdge(1 - (1 - u) ** 2, s))
    const inset = (u: number, v: number) => {
      const a = boundary(u)
      a.x += 0.089 * v * v + 0.003 * v
      if (across) a.y -= 0.009 * (1 - (1 - v) ** 3)
      else a.z -= s * 0.008 * (1 - (1 - v) ** 3)
      return a
    }
    piece('Intake bevel', 44, 4, (u, v) => inset(u, v * 0.28))
    patch(g, 'Duct liner', f.dark, 44, 4, (u, v) => inset(u, 0.28 + 0.72 * v))
  }
}
function lowerGrille(g: T.Group, f: Finish, fin: T.Material, s: number) {
  const strip = (u: number, y: number, offset: number) => {
    const p = u * 0.461
    return skin(p, y, s).add(V(offset, 0, 0))
  }
  patch(g, 'Radiator grille', f.seal, 48, 9, (u, v) => strip(u, mix(0.151, 0.397, v), 0.084))
  for (let i = 0; i < 5; i++) {
    const y = 0.203 + 0.0384 * i
    patch(g, 'Intake louver', fin, 32, 5, (u, v) => {
      const extra = 0.005 * smooth(0.941, 1, u)
      return strip(u, y + v * 0.006, 0.022 + 0.034 * v * v + extra)
    })
    sweep(
      g,
      'Satin leading edge',
      fin,
      0.0043,
      (u) => strip(u, y, 0.02 + 0.005 * smooth(0.941, 1, u)),
      24,
    )
  }
  for (let j = 0; j <= 6; j++) {
    if (!j && s === -1) continue
    const p = j * 0.07
    patch(g, 'Radiator brace', f.dark, 6, 15, (u, v) =>
      skin(p + 0.0038 * (u - 0.5), 0.202 + v * 0.187, s).add(V(0.033 + Math.abs(u - 0.5) * 0.065, 0, 0)),
    )
  }
  patch(g, 'Track splitter', fin, 60, 10, (u, v) => {
    const p = 0.613 * u
    const a = chin(p, s)
    a.x += mix(-0.012, 0.064, v) * smooth(0.615, 0.425, p)
    a.y -= 0.002 + 0.012 * Math.sin(v * PI) * smooth(0.615, 0.432, p)
    return a
  })
  pieceSill(g, f, s)
}
function pieceSill(g: T.Group, f: Finish, s: number) {
  patch(g, 'Lower grille sill', f.paint, 40, 10, (u, v) => {
    const p = 0.455 * u
    const a = chin(p, s)
    a.x += 0.081 * v
    a.y += 0.008 * (1 - (1 - v) ** 3) + 0.035 * v * v
    return a
  })
}
function sideMarker(g: T.Group, f: Finish, amber: T.MeshStandardMaterial, s: number) {
  const fn = (u: number, v: number, k: number) => {
    const p = mix(TURN_A, TURN_B, u)
    const a = skin(p, mix(0.211, 0.437, v), s)
    return a.add(V(0.014 * k, 0, -0.018 * s * k))
  }
  for (const edge of [0, 1])
    for (const horizontal of [false, true]) {
      const bank = (t: number, w: number) => {
        const inset = 0.077 * w
        const u = mix(inset, 1 - inset, horizontal ? t : edge)
        const v = mix(inset * 0.19, 1 - inset * 0.19, horizontal ? edge : t)
        return fn(u, v, w)
      }
      patch(g, 'Signal rebate', f.paint, 18, 6, bank)
      sweep(g, 'Signal gasket', f.dark, 0.002, (u) => bank(u, 1), 16)
    }
  patch(g, 'Amber bumper lens', amber, 15, 76, (u, v) =>
    fn(
      mix(0.069, 0.931, u),
      mix(0.012, 0.988, v),
      0.875 - 0.23 * Math.sin(u * PI) - 0.044 * Math.cos(PI * 38 * v),
    ),
  )
}

function nissan(g: T.Group, f: Finish) {
  const emblem = new T.Group()
  emblem.name = 'Front Nissan badge'
  const logo = mat(0xdce1e6, 0.31, 0.37)
  logo.name = 'NISSAN • front'
  logo.map = tex(512, 128, (c) => {
    const gr = c.createLinearGradient(0, 0, 0, 128)
    gr.addColorStop(0, '#434852')
    gr.addColorStop(0.11, '#fff')
    gr.addColorStop(0.7, '#eef3f9')
    gr.addColorStop(0.93, '#9da8b3')
    gr.addColorStop(1, '#24272e')
    c.fillStyle = gr
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#11151a'
    c.font = '900 96px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('N I S S A N', 256, 71, 435)
  })
  // Place the oval and centre bar tangent to the hood transition.
  const c = bridge(0, 0.334, 1)
  const slope = bridge(0, 0.359, 1)
    .sub(bridge(0, 0.309, 1))
    .normalize()
  emblem.position.copy(c).add(V(-slope.y * 0.005, slope.x * 0.005, 0))
  emblem.rotation.z = -Math.atan2(slope.x, slope.y)
  const ring = (r: number, d: number, m: T.Material, x: number) => {
    const a = add(emblem, 'Nissan ring', new T.TorusGeometry(r, d, 10, 64), m, x)
    a.rotation.y = PI * 0.5
    a.scale.set(1.08, 0.893, 0.677)
  }
  ring(0.049, 0.012, f.dark, 0.004)
  ring(0.05, 0.0087, f.chrome, 0)
  ring(0.041, 0.002, f.chrome, 0)
  add(emblem, 'Nissan bar', new T.BoxGeometry(0.011, 0.031, 0.123), f.chrome, -0.006)
  const label = add(emblem, 'Nissan logotype', new T.PlaneGeometry(0.122, 0.03), logo, -0.0116)
  label.rotation.y = -PI / 2
  g.add(emblem)
}

// Each headlamp bridges three surfaces. The inboard rim follows the hood,
// the outboard rail wraps into the wheel arch and the tip lies on the fender.
function innerLamp(t: number, s: number) {
  if (t <= 0.383) return bridge(1, t / 0.383, s)
  const u = (t - 0.383) / 0.617
  const x = mix(EDGE, JOINT, u * (1.11 - 0.11 * u))
  return hood(x, s * hoodWidth(x))
}
function outerLamp(t: number, s: number) {
  if (t >= CROSS) {
    const u = (t - CROSS) / (1 - CROSS)
    const x = mix(JOINT, TIP, u)
    const y = topY(x) - 0.021 * (1 - u) ** 2
    const a = side(x, y, s)
    a.z += s * 0.0014 * Math.sin(PI * u)
    return a
  }
  t /= CROSS
  const b = shoulder(OUTER, s)
  const x = mix(b.x, JOINT, t * (0.54 + 0.46 * t))
  const y = mix(b.y, topY(JOINT) - 0.021, t * (0.89 + 0.11 * t))
  return V(
    x,
    y,
    s * blendSide(x, side(JOINT, y, 1).z + s * (b.z - side(JOINT, b.y, s).z) * (1 - t) ** 1.4, y),
  )
}
function lens(u: number, v: number, s: number) {
  const edge = shoulder(mix(INNER, OUTER, u), s)
  const linear = shoulder(INNER, s).lerp(shoulder(OUTER, s), u)
  const bow = edge.sub(linear).multiplyScalar((1 - v) ** 1.22)
  const b = innerLamp(v, s).lerp(outerLamp(v, s), u)
  const roof = fender(lampEnd(u), u, s)
  const rise = roof.sub(innerLamp(1, s).lerp(outerLamp(1, s), u))
  b.addScaledVector(rise, v * v)
  const k = Math.sin(PI * u) * Math.sin(PI * v)
  b.y += 0.013 * k + 0.011 * smooth(0.5, 0.84, v) * Math.sin(PI * v) * u ** 2 * (1 - u) * 5.2
  b.y += 0.036 * smooth(0.63, 0.837, v) * Math.sin(PI * v) * Math.sin(PI * smooth(0.65, 1, u))
  b.x -= 0.009 * k
  return b.add(bow)
}
function lampEnd(u: number) {
  return mix(JOINT, TIP, 1 - (1 - u) ** 3.27)
}
function makeShoulder(g: T.Group, f: Finish, s: number) {
  patch(
    g,
    'Headlight return',
    f.paint,
    28,
    32,
    (u, v) => {
      const a = outerLamp(v * CROSS, s)
      const p = mix(OUTER, 1, u)
      const edge = shoulder(p, s)
      const y = a.y + (edge.y - ends(OUTER)) * (1 - v)
      const b = skin(p, y, s),
        r = skin(OUTER, y, s),
        end = side(JOINT, y, s)
      const w = (b.x - r.x) / (JOINT - r.x)
      const x = mix(a.x, JOINT, w)
      return V(x, y, s * blendSide(x, s * mix(end.z, b.z, (1 - v) ** 1.4), y))
    },
    s < 0,
  )
  patch(g, 'Upper fender', f.paint, 34, 16, (u, v) => fender(mix(lampEnd(u), TIP, v), u, s), s < 0)
  sweep(g, 'Hood shut line', f.seal, 0.00222, (t) => bridge(t, 1, s), 42)
  sweep(g, 'Bumper seam', f.dark, 0.00155, (t) => shoulder(mix(OUTER, 1, t), s), 22)

  // Narrow flange visible when the hood is raised.
  patch(g, 'Hood flange', f.paint, 28, 5, (u, v) => bridge(u, 1, s).add(V(0.009 * v, -0.018 * v, 0)))
  patch(g, 'Intake crossmember', f.dark, 20, 3, (u, v) =>
    bridge(u, 1, s).add(V(0.009 + 0.081 * v, -0.019, 0)),
  )
  patch(g, 'Front bulkhead', f.seal, 20, 3, (u, v) =>
    bridge(u, 1, s).add(V(0.015, -0.018 - 0.282 * v, 0)),
  )
}

function stock(name: string, color: number, met: number, rough: number) {
  const m = mat(color, met, rough)
  m.name = name
  return m
}
function lights() {
  const grille = stock('Satin grille', 0x12161a, 0.61, 0.55)
  grille.envMapIntensity = 0.166
  const amber = stock('Z33 side markers', 0xdb7518, 0.37, 0.36)
  amber.emissive.setHex(0xff7800)
  const optical = stock('Xenon glass', 0x8fa9c4, 0.65, 0.159)
  optical.emissive.setHex(0xeef6ff)
  const crystal = stock('Reflector bowl', 0xb8c6d3, 0.86, 0.13)
  const flash = stock('Signal glass', 0xb7c8df, 0.57, 0.256)
  flash.emissive.setHex(0xfbe4c9)
  const dark = stock('Headlight housing', 0x7f8a96, 0.71, 0.26)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xd5ebff,
    opacity: 0,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const flare = glow.clone()
  const cover = new T.MeshPhysicalMaterial({
    color: 0x6191bc,
    roughness: 0.096,
    metalness: 0.29,
    transparent: true,
    clearcoat: 0.82,
    clearcoatRoughness: 0.062,
    opacity: 0.134,
    depthWrite: false,
    side: T.FrontSide,
  })
  cover.name = 'Z33 headlamp cover'
  return { grille, amber, optical, crystal, dark, flash, glow, flare, cover }
}
type Optics = ReturnType<typeof lights>

function reflector(g: T.Group, f: Finish, d: Optics, s: number, high: boolean) {
  const x = high ? -1.695 : -1.839
  const y = high ? 0.707 : 0.632
  const z = (high ? 0.637 : 0.628) * s
  const r = high ? 0.043 : 0.055
  const k = high ? 1.22 : 1
  const recess = (u: number, v: number) => {
    const a = u * 2 * PI,
      sine = Math.sin(a),
      cosine = Math.cos(a)
    const ridge = Math.pow(Math.sin(11 * a), 2) * 0.0024 + 0.001 * Math.sin(v * PI * 5)
    return V(
      x + 0.048 * (1 - v * v) + ridge,
      y + sine * v * r * (high ? 0.81 : 1),
      z + cosine * v * r * k,
    )
  }
  patch(g, high ? 'Upper faceted reflector' : 'Lower faceted reflector', d.crystal, 88, 12, recess)
  const rim = (m: T.Material, radius: number, h: number, w: number) => {
    const ring = add(g, 'Projector rim', new T.TorusGeometry(radius, w, 7, 44), m, x + h, y, z)
    ring.rotation.y = PI * 0.5
    ring.scale.set(k, high ? 0.81 : 1, 1)
  }
  rim(f.dark, r, 0.003, 0.0055)
  rim(d.crystal, r, -0.001, 0.00255)
  if (high) {
    oval(g, 'High beam bulb', d.flash, V(x + 0.036, y, z), 0.015, 0.0102, 0.0102, 20)
    rim(f.chrome, 0.0141, 0.039, 0.0023)
    sweep(g, 'Bulb mask support', f.chrome, 0.0016, (v) => V(x + 0.024, y - v * 0.021, z), 10)
    oval(g, 'Bulb shield', f.chrome, V(x + 0.02, y, z), 0.004, 0.0054, 0.0054, 16)
  } else {
    patch(g, 'Projector barrel', f.dark, 42, 7, (u, v) => {
      const t = PI * 2 * u
      const radius = 0.0375 + 0.002 * Math.sin(PI * v * 6)
      return V(x + 0.032 - v * 0.052, y + Math.cos(t) * radius, z + Math.sin(t) * radius)
    })
    rim(f.chrome, 0.036, -0.017, 0.0052)
    rim(f.dark, 0.031, -0.019, 0.0034)
    rim(d.crystal, 0.029, -0.022, 0.0018)
    oval(g, 'HID projector', d.optical, V(x - 0.021, y, z), 0.016, 0.029, 0.029, 28)
    const light = new T.Sprite(d.glow)
    light.name = 'Projector glow'
    light.position.set(-1.885, y + 0.002, z + 0.003 * s)
    light.scale.set(0.32, 0.32, 1)
    g.add(light)
    const flare = new T.Sprite(d.flare)
    flare.name = 'HID bloom'
    flare.position.copy(light.position)
    flare.scale.set(0.725, 0.374, 1)
    g.add(flare)
  }
}
function lamp(g: T.Group, f: Finish, d: Optics, s: number) {
  // Real depth behind the front cover for separate low and high beams.
  const casing = (u: number, v: number, t: number) => {
    const a = lens(u, v, s)
    a.x = mix(a.x, -1.717 + 0.135 * v, t)
    a.y -= t * (0.002 + 0.004 * v)
    a.z = mix(a.z, s * (0.559 + 0.19 * u), t)
    return a
  }
  patch(g, 'Headlight bucket', d.crystal, 64, 46, (u, v) => {
    const a = casing(u, v, 1)
    a.x += 0.002 * Math.cos(12 * PI * u) + 0.0011 * Math.sin(14 * PI * v)
    a.x -= 0.013 * (Math.sin(2 * PI * u) * Math.sin(2 * PI * v))
    return a
  })
  patch(g, 'Clear cover', d.cover, 32, 29, (u, v) => lens(u, v, s), s < 0)
  for (const i of [0, 1]) {
    for (const vertical of [true, false]) {
      const edge = (w: number, t: number) => casing(vertical ? i : w, vertical ? w : i, t)
      patch(g, 'Inner reflector', i === 1 ? d.dark : d.crystal, 34, 10, (u, v) => {
        const a = edge(u, v)
        const steps = 0.0014 * Math.sin(22 * u * PI) * Math.sin(PI * v)
        if (vertical) a.z += steps * s
        else a.y += steps
        return a
      })
      sweep(g, 'Lens gasket', f.seal, 0.0038, (t) => edge(t, 0.016), 48)
      sweep(g, 'Lamp bevel', d.crystal, 0.0019, (t) => edge(t, 0.044), 48)
    }
  }
  // A small corner shroud shields the leading edge of the fender from view.
  patch(g, 'Dipped corner shroud', d.dark, 20, 27, (u, v) => {
    const a = 0.644 + v * 0.356
    const b = 1 - u * 0.316 * smooth(0.598, 0.839, a)
    const p = lens(b, a, s)
    const dist = 0.0001 + u ** 5 * 0.007
    p.x += dist * 0.51
    p.y += 0.0029 - dist * 0.42
    p.z -= s * dist * 0.24
    p.y += 0.00028 * Math.cos(v * PI * 12)
    return p
  })
  patch(g, 'Amber headlight marker', d.amber, 9, 72, (u, v) => {
    const b = lens(mix(0.932, 0.959, u), 0.038 + 0.788 * v, s)
    b.x += 0.002 + 0.00033 * Math.cos(PI * 39 * v)
    return b
  })
  for (const t of [0.923, 0.968])
    sweep(g, 'Amber chrome rail', d.crystal, 0.0024, (u) => casing(t, 0.035 + 0.795 * u, 0.031), 24)
  // Lower ribbed signal and parking lamp.
  patch(g, 'Sidelight', d.flash, 65, 10, (u, v) => {
    const p = casing(0.233 + 0.564 * u, 0.033 + 0.112 * v, 0.063)
    p.x += 0.001 * Math.sin(21 * PI * u) + 0.00051 * Math.cos(PI * 6 * v)
    return p
  })
  for (const t of [0.025, 0.15]) {
    sweep(g, 'Flute gasket', f.dark, 0.0038, (u) => casing(0.23 + u * 0.571, t, 0.061), 36)
    sweep(g, 'Polished rail', f.chrome, 0.0018, (u) => casing(0.23 + u * 0.571, t, 0.043), 36)
  }
  for (const t of [0.23, 0.801])
    sweep(g, 'Socket trim', f.chrome, 0.0024, (u) => casing(t, 0.028 + u * 0.12, 0.052), 10)
  reflector(g, f, d, s, false)
  reflector(g, f, d, s, true)
}

export function createNose(body: T.Group, f: Finish) {
  const d = lights()
  nissan(body, f)
  for (const s of [-1, 1]) {
    shell(body, f, s)
    lowerGrille(body, f, d.grille, s)
    sideMarker(body, f, d.amber, s)
    makeShoulder(body, f, s)
    lamp(body, f, d, s)
  }
  const setLights = (on: boolean) => {
    d.optical.emissiveIntensity = on ? 4.5 : 0.029
    d.flash.emissiveIntensity = on ? 0.62 : 0.001
    d.amber.emissiveIntensity = on ? 0.61 : 0.073
    d.glow.opacity = on ? 0.72 : 0
    d.flare.opacity = on ? 0.17 : 0
  }
  setLights(false)
  return setLights
}
