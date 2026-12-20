import * as T from 'three'
import {
  mix,
  V,
  patch,
  mat,
  clamp,
  PI,
  smooth,
  spline,
  oval,
  sweep,
  haloTexture,
  Finish,
  XYZ,
} from './geometry'
import { group, facets, Field } from './surfaces'
import { frontSeam } from './profile'
import { mazdaType, mazdaCrest } from './badge'
import type { Style } from './car'

const seam = -1.889
const intakeSpan = 0.958
const edgeSamples = [
  [0, -2.261, 0.334],
  [0.33, -2.245, 0.334],
  [0.432, -2.236, 0.335],
  [0.453, -2.193, 0.39],
  [0.604, -2.151, 0.405],
  [0.801, -2.103, 0.447],
  [0.93, -2.062, 0.477],
  [0.961, -2.056, 0.484],
  [1.018, -2.048, 0.486],
]
function lip(z: number, s: number) {
  const y =
    z >= 0.432 && z <= 0.453 ? mix(0.335, 0.39, (z - 0.432) / 0.021) : spline(edgeSamples, z, 2)
  return V(spline(edgeSamples, z), y, z * s)
}
function shell(t: number, u: number, s: number) {
  const start = lip(t * 1.018, s),
    end = frontSeam(t, s)
  const p = start.clone().lerp(end, u)
  const lift = (0.026 + 0.021 * Math.sin(t * PI)) * 4 * u * (1 - u)
  p.y += lift
  p.x -= Math.sin(u * PI) * 0.006
  return p
}
const bottomSamples = [
  [0, 0.094],
  [0.217, 0.095],
  [0.526, 0.099],
  [0.747, 0.091],
  [0.863, 0.064],
  [0.988, 0.06],
  [1.033, 0.072],
]
function apron(z: number, s: number) {
  return V(
    -2.305 + 0.066 * z ** 1.4 + 0.097 * smooth(0.781, 1.034, z),
    spline(bottomSamples, z),
    s * z,
  )
}
function baseplate(root: T.Group, f: Finish, s: number, green: T.Group, sport: T.Group) {
  const deck = (t: number, u: number) => {
    const z = 1.033 * t
    const p = apron(z, s)
    const y = 0.122 + 0.028 * smooth(0.38, 0.68, z) - 0.031 * smooth(0.79, 0.99, z)
    return p.lerp(V(seam, y, s * z), u).add(V(0, 0.018 * Math.sin(u * PI), 0))
  }
  patch(root, 'Air dam', f.paint, 87, 10, deck, s < 0)
  const thick = (u: number, t: number) => {
    const p = apron(u * 1.033, s)
    return p.add(V(0.017 * t, -0.015 * t, s * 0.003 * t * u))
  }
  patch(root, 'Splitter • edge', f.carbon, 84, 2, thick)
  sweep(root, 'Splitter • rolled edge', f.carbon, 0.0022, (t) => thick(t, 1), 78)
  patch(
    root,
    'Skid plate',
    f.carbon,
    87,
    5,
    (u, t) => thick(u, 1).lerp(V(seam, 0.059, u * s * 1.034), t),
    s > 0,
  )
  patch(root, 'Splitter • endplate', f.carbon, 13, 3, (u, v) =>
    thick(1, 1)
      .lerp(V(seam, 0.059, s * 1.034), u)
      .lerp(deck(1, u), v),
  )
  sweep(root, 'Blade • cutline', f.seal, 0.00132, (t) => deck(0.834 + 0.026 * t, t), 18)
  const groove = (u: number, v: number) => deck(u * 0.811, 0.006 + 0.184 * v).add(V(0, 0.002, 0))
  patch(green, 'Apron • green', f.accent, 39, 4, groove)
  patch(sport, 'Apron • graphite', f.accent, 39, 4, groove)
  sweep(sport, 'Apron • fine bronze fillet', f.orange, 0.002, (t) => groove(t, 0.942), 39)
  const { panel, beam } = facets(sport, s)
  for (let k = 0; k < 2; k++) {
    const y = 0.178 + k * 0.092,
      x = -2.127 + 0.025 * k
    const corners: XYZ[] = [
      [x, y - 0.017, 0.955],
      [x + 0.202, y + 0.055, 1.023],
      [x + 0.184, y + 0.06, 1.073],
      [x + 0.027, y, 1.031],
    ]
    panel(f.carbon, corners, 0.002)
    beam(f.orange, corners[2], corners[3], 0.0021)
  }
  return deck
}
const rim = [
  [0, -2.262, 0.334, 0],
  [0.299, -2.248, 0.334, 0.307],
  [0.402, -2.236, 0.335, 0.432],
  [0.433, -2.226, 0.319, 0.454],
  [0.454, -2.214, 0.3, 0.449],
  [0.517, -2.197, 0.24, 0.426],
  [0.577, -2.184, 0.204, 0.375],
  [0.799, -2.199, 0.168, 0.188],
  [1, -2.216, 0.139, 0],
]
function mouth(t: number, s: number) {
  return V(spline(rim, t, 1), spline(rim, t, 2), s * spline(rim, t, 3))
}
function grille(root: T.Group, f: Finish, s: number, alloy: T.Material) {
  const frame = (u: number, v: number) => {
    const p = mouth(u, s)
    const scale = smooth(0.381, 0.489, u)
    return p.add(
      V(
        0.022 * v,
        0.024 * scale * v - 0.008 * (1 - scale) * v,
        -s * v * scale * 0.021 * Math.sin(PI * u),
      ),
    )
  }
  patch(root, 'Signature wing', alloy, 94, 5, frame)
  sweep(root, 'Edge • bright', f.chrome, 0.00194, (u) => frame(u, 0), 91)
  sweep(root, 'Edge • gasket', f.seal, 0.0021, (u) => frame(u, 0.978), 91)
  const airway = (u: number, v: number) => {
    const p = frame(u, 1)
    return p.lerp(V(-1.946, 0.246 + 0.81 * (p.y - 0.246), 0.959 * p.z), v)
  }
  patch(root, 'Nose duct', f.dark, 72, 9, airway)
  patch(root, 'Nose duct screen', f.seal, 62, 4, (u, v) =>
    airway(u, 1).lerp(V(-1.945, 0.243, 0), v),
  )
  for (let j = 0; j < 3; j++) {
    const y = 0.201 + j * 0.056
    const half = 0.315 + 0.043 * j
    const fn = (u: number, v: number) =>
      V(-2.096 + 0.019 * u + 0.045 * v, y + 0.006 * u - 0.004 * v, s * u * half)
    patch(root, 'Radiator slat', f.dark, 22, 3, fn)
    sweep(root, 'Slat • hem', f.dark, 0.004, (t) => fn(t, 0), 22)
  }
  for (let j = 0; j < 8; j++) {
    const z = 0.03 + j * 0.0475
    const { beam } = facets(root, s)
    beam(f.seal, [-2.049, 0.163 + z * 0.137, z], [-2.048, 0.311, z], 0.0022)
  }
  const { beam } = facets(root, s)
  beam(f.dark, [-2.162, 0.252, 0], [-2.118, 0.258, 0.362], 0.009)
  beam(f.chrome, [-2.161, 0.26, 0], [-2.123, 0.265, 0.362], 0.0011)
  patch(root, 'Scoop underside', f.dark, 34, 4, (u, v) => {
    const p = mouth(0.531 + 0.469 * u, s)
    return p.lerp(V(-1.944, 0.138 + 0.038 * p.z ** 2, p.z), v)
  })
}
function head(x: number, s: number) {
  return lip(x, s)
}
function lightBottom(z: number, s: number) {
  const q = clamp((z - 0.453) / (0.958 - 0.453))
  const p = head(z, s)
  p.x += 0.028 * Math.sin(PI * q)
  p.y -= 0.039 * Math.sin(PI * q) + 0.038 * q
  return p
}
function lamp(
  root: T.Group,
  f: Finish,
  s: number,
  light: T.Material,
  led: T.Material,
  alloy: T.Material,
) {
  const upper = 0.963,
    lower = 0.605
  const cavity = (u: number, v: number) => {
    const z = mix(lower, upper, u)
    const p = head(z, s)
    const q = lightBottom(z, s)
    return p.lerp(q, v).add(V(0.013, 0, 0))
  }
  patch(root, 'LED • enclosure', f.seal, 49, 7, cavity)
  function optical(u: number, v: number) {
    const z = mix(0.621, 0.938, u)
    const a = head(z, s),
      b = lightBottom(z, s)
    const max = 0.926 * Math.sin(PI * u) ** 0.548
    return a.lerp(b, 0.047 + max * v).add(V(0.0045 - 0.007 * Math.sin(v * PI), -0.0003, 0))
  }
  patch(root, 'Headlight • blade', alloy, 43, 7, optical)
  const reflector = (u: number, v: number) => {
    const z = mix(0.692, 0.894, u),
      p = head(z, s)
    const phase = Math.sin(PI * u) ** 0.672
    return p.add(V(-0.0015, -0.003 - v * 0.031 * phase, 0))
  }
  patch(root, 'Ellipsoid housing', f.seal, 40, 7, reflector)
  const lens = (u: number, v: number) => {
    const z = mix(0.719, 0.876, u)
    const p = head(z, s)
    const h = 0.022 * Math.sin(PI * u) ** 0.642
    return p.add(V(-0.003 - 0.006 * Math.sin(v * PI), -0.004 - h * v, 0))
  }
  patch(root, 'Xenon', light, 36, 6, lens)
  sweep(root, 'Light • bezel', f.chrome, 0.0017, (t) => reflector(t, 1), 35)
  sweep(root, 'Blade • bright', led, 0.002, (t) => optical(t, 0.994), 42)
  sweep(root, 'Blade • seam', f.dark, 0.0018, (t) => head(0.593 + 0.382 * t, s), 57)
}
const inlet = [
  [0, -2.155, 0.227, 0.522],
  [0.068, -2.142, 0.283, 0.551],
  [0.19, -2.122, 0.329, 0.661],
  [0.382, -2.074, 0.406, 0.892],
  [0.407, -2.057, 0.418, 0.932],
  [0.451, -2.05, 0.401, 0.955],
  [0.539, -2.021, 0.277, 0.973],
  [0.624, -1.989, 0.189, 0.983],
  [0.65, -1.993, 0.168, 0.964],
  [0.77, -2.034, 0.165, 0.814],
  [0.897, -2.084, 0.183, 0.637],
  [0.98, -2.138, 0.202, 0.531],
  [1, -2.155, 0.227, 0.522],
]
function vent(u: number, s: number) {
  return V(spline(inlet, u), spline(inlet, u, 2), s * spline(inlet, u, 3))
}
function air(
  root: T.Group,
  f: Finish,
  s: number,
  led: T.Material,
  alloy: T.Material,
  deck: Field,
  recess: T.Material,
) {
  const cutout = (u: number, v: number) => {
    const p = vent(u, s)
    return p.lerp(
      V(seam + 0.021, 0.245 + 0.87 * (p.y - 0.245), s * (0.704 + (p.z * s - 0.749) * 0.947)),
      v,
    )
  }
  patch(root, 'Side • brake duct', f.carbon, 74, 8, cutout)
  patch(root, 'Side • matrix', f.seal, 52, 3, (u, v) =>
    cutout(u, 1).lerp(V(seam + 0.022, 0.264, s * 0.752), v),
  )
  sweep(root, 'Brake duct • seal', f.dark, 0.0049, (t) => vent(t, s), 84)
  sweep(
    root,
    'Brake duct • reveal',
    recess,
    0.0021,
    (t) => vent(t * 0.61, s).add(V(-0.003, 0, 0)),
    59,
  )
  const side = (u: number, v: number) =>
    vent(0.434 + 0.208 * u, s).lerp(
      V(mix(-2.048, -1.988, u), mix(0.486, 0.099, u), s * mix(1.018, 1.034, u)),
      v,
    )
  patch(root, 'Cheek', f.paint, 29, 9, side)
  const sidewall = (u: number, v: number) =>
    shell(1, v, s).lerp(side(1, 1).lerp(V(seam, 0.059, s * 1.034), v), u)
  patch(root, 'Wheel fairing', f.paint, 14, 37, sidewall)
  patch(root, 'Lip • outer closure', f.paint, 12, 4, (u, v) =>
    side(1, u).lerp(deck(0.934 + 0.066 * u, 0.59 + 0.41 * u), v),
  )
  patch(root, 'Lip • cheek return', f.paint, 13, 4, (u, v) =>
    sidewall(1, u).lerp(deck(1, 0.67 + 0.33 * u), v),
  )
  patch(root, 'Under-duct', f.paint, 46, 9, (u, v) => {
    const a = vent(0.64 + 0.36 * u, s)
    return a.lerp(deck((a.z * s) / 1.033, 0.49 + 0.146 * (1 - u)), v)
  })
  const { beam } = facets(root, s)
  patch(root, 'Bridge • silver', recess, 21, 8, (u, v) => {
    const a = mouth(0.531 + 0.105 * u, s)
    const b = vent(0.988 - 0.13 * u, s)
    return a.lerp(b, v).add(V(0.03 * u, -0.003, 0))
  })
  // Upper wall of the duct, scalloped where it wraps the projector.
  const under = (u: number, v: number) => {
    const p = lightBottom(mix(0.453, intakeSpan, u), s)
    return p.lerp(vent(mix(0.027, 0.435, u), s), v).add(V(0.02 * Math.sin(PI * v), 0, 0))
  }
  patch(root, 'Cheek • upper', recess, 54, 7, under)
  const shoulder = (u: number, v: number) => {
    const t = mix(0.434, 0.594, u)
    const p = mouth(t, s),
      q = vent(mix(0.059, -0.037, u) + Number(u > 0.6095), s)
    return p.lerp(q, v).add(V(0.004 * Math.sin(v * PI), 0, 0))
  }
  patch(root, 'Air bridge', recess, 38, 9, shoulder)
  patch(root, 'Corner • tip', recess, 18, 10, (u, v) =>
    mouth(0.402 + 0.032 * u, s).lerp(head(0.432 + 0.021 * u, s), v),
  )
  patch(root, 'Corner • face', recess, 16, 8, (u, v) => mouth(0.434, s).lerp(under(0, v), u))
  patch(root, 'Return • lower', f.dark, 12, 5, (u, v) =>
    mouth(0.594 + 0.137 * u, s).lerp(vent(0.963 - 0.12 * u, s), v),
  )
  patch(root, 'Wing • cap', f.paint, 11, 4, (u, v) => head(0.958 + 0.06 * u, s).lerp(side(0, u), v))
  patch(root, 'Blade base', f.seal, 24, 4, (u, v) =>
    head(0.453 + 0.155 * u, s).lerp(lightBottom(0.453 + 0.155 * u, s), v),
  )
  patch(root, 'Wing • lens edge', f.seal, 12, 4, (u, v) =>
    head(0.958, s).lerp(lightBottom(0.958, s), u).lerp(vent(0.434, s), v),
  )
  const slit = (u: number) => V(-2.128 + 0.106 * u, 0.269 + 0.021 * u, s * (0.56 + 0.374 * u))
  patch(root, 'Duct • horizontal vane', f.dark, 24, 5, (u, v) =>
    slit(u).add(V(v * 0.073, 0.008 * Math.sin(v * PI), 0)),
  )
  sweep(root, 'Duct • vane', recess, 0.0035, slit, 27)
  const pillar = (u: number, v: number) =>
    V(-2.121 + v * 0.043, 0.177 + 0.177 * u, s * (0.688 - 0.032 * u))
  patch(root, 'Duct • pillar', recess, 11, 4, pillar)
  beam(f.chrome, [-2.098, 0.176, 0.672], [-2.098, 0.319, 0.654], 0.0023)
  for (let i = 0; i < 21; i++) {
    const p = vent(0.465 + (0.145 * i) / 20, s).add(V(-0.002, 0, -s * 0.005))
    oval(root, 'Running light', led, p, 0.002, 0.0031, 0.0021, 6)
  }
  for (const [u, v] of [
    [0.32, 0.64],
    [0.877, 0.72],
  ]) {
    const p = side(u, v)
    oval(root, 'M5', alloy, p, 0.0036, 0.0048, 0.0044, 10)
    oval(root, 'Torx', f.dark, p.clone().add(V(-0.002, 0, 0.002 * s)), 0.0025, 0.0023, 0.0024, 8)
  }
}
type Graphics = { renown: T.Group; soul: T.Group; road: T.Group }
function sides(root: T.Group, s: number, f: Finish, parts: Graphics) {
  const { road, renown, soul } = parts
  const crown = (t: number, u: number) => shell(t, u, s)
  patch(root, 'Kodo • nose', f.paint, 106, 37, crown, s < 0)
  const sweepBand =
    (start: number, end: number, u0: number, u1: number) => (u: number, v: number) => {
      const k = mix(u0, u1, u)
      const left = mix(0.914, 0.82, k) + 0.026 * Math.sin(k * PI)
      return crown(left + mix(start, end, v), k).add(V(0, 0.0022, s * 0.0011))
    }
  patch(road, 'Speed marker • red', f.orange, 5, 3, sweepBand(-0.009, 0.009, 0.801, 0.978))
  for (let i = 0; i < 5; i++) {
    const u = i * 0.2
    if (i < 4) patch(road, 'Speed marker', f.accent, 5, 3, sweepBand(-0.009, 0.009, u, u + 0.171))
    patch(soul, 'Speed marker', f.orange, 5, 3, sweepBand(-0.009, 0.009, u, u + 0.171))
  }
  const color = (u: number, v: number) =>
    crown(mix(0.614 + 0.095 * u, 0.914 - 0.095 * u, v), u).add(V(0, 0.0025, 0.001 * s))
  patch(renown, 'Racing • green flash', f.accent, 19, 19, color)
  for (const v of [0, 1]) {
    for (let i = 0; i < 7; i++)
      sweep(renown, 'Dash • white', f.orange, 0.0038, (t) => color((i + 0.8 * t) / 7, v), 5)
  }
  patch(soul, 'Obsidian', f.accent, 29, 8, (u, v) =>
    crown(0.477 + 0.111 * v + 0.069 * u, u).add(V(0, 0.002, 0)),
  )
  sweep(
    soul,
    'Goldline',
    f.orange,
    0.0025,
    (t) => crown(0.598 + 0.069 * t, t).add(V(0, 0.002, 0)),
    26,
  )
}
export function createFront(body: T.Group, f: Finish) {
  const root = group(body, 'Mazda • nose')
  const road = group(root, 'White • nose', true),
    renown = group(root, 'Renown • splitter', true),
    soul = group(root, 'Soul • canards', true)
  const graphics = { road, renown, soul }
  const alloy = mat(0xb6b9c2, 0.76, 0.214)
  alloy.name = 'Satin • signature'
  const recess = mat(0x45474d, 0.765, 0.232)
  recess.name = 'Titanium • airfoil'
  const light = mat(0xffde2a, 0.16, 0.12)
  light.name = 'LM55 • xenon'
  light.emissive.setHex(0xffdd13)
  const led = mat(0xdfebff, 0.066, 0.16)
  led.name = 'LM55 • daytime'
  led.emissive.setHex(0xd1f3ff)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.1,
    color: 0xffd528,
    blending: T.AdditiveBlending,
  })
  const word = mazdaType()
  patch(root, 'Mazda', word, 78, 9, (u, v) => {
    const t = (u - 0.5) * 0.795
    return shell(Math.abs(t), mix(0.233, 0.646, v), Math.sign(t) || 1).add(V(-0.0012, 0.002, 0))
  })
  mazdaCrest(root, -2.183, 0.251)
  for (const s of [-1, 1]) {
    const deck = baseplate(root, f, s, renown, soul)
    sides(root, s, f, graphics)
    lamp(root, f, s, light, led, alloy)
    grille(root, f, s, alloy)
    air(root, f, s, led, alloy, deck, recess)
    const p = head(0.807, s)
    const glow = new T.Sprite(halo)
    glow.name = 'Headlamp bloom'
    glow.position.copy(p).add(V(-0.032, -0.009, 0.004 * s))
    glow.scale.set(0.42, 0.225, 1)
    root.add(glow)
  }
  function setStyle(style: Style) {
    road.visible = style === 'plain'
    soul.visible = style === 'soul'
    renown.visible = style === 'renown'
    word.color.setHex(style === 'plain' ? 0x4c4f53 : 0xfff9ea)
    light.emissive.setHex(style === 'soul' ? 0xebf8ff : 0xffdf15)
    halo.color.setHex(style === 'soul' ? 0xaff0ff : 0xffe530)
  }
  function lights(low: boolean, _brake = false, high = false, park = false) {
    led.emissiveIntensity = low || high ? 2.8 : park ? 1.52 : 0.19
    light.emissiveIntensity = high ? 9.5 : low ? 4.15 : park ? 1.63 : 0.64
    halo.opacity = high ? 1.25 : low ? 0.82 : park ? 0.26 : 0.057
  }
  setStyle('plain')
  lights(false)
  return { lights, setStyle }
}
