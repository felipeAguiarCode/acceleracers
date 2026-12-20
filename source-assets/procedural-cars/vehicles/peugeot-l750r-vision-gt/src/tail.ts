import * as T from 'three'
import {
  V,
  PI,
  mix,
  smooth,
  sweep,
  patch,
  mat,
  haloTexture,
  type XYZ,
  type Finish,
} from './geometry'
import { aftEdge } from './profile'
import { facets, group, label, hinge } from './surfaces'
import type { Style } from './car'

function tailLights(g: T.Group, f: Finish) {
  const bezel = mat(0x420308, 0.61, 0.22),
    lens = mat(0xc1070d, 0.41, 0.18),
    led = mat(0xff4434, 0.29, 0.19)
  const glow = new T.MeshBasicMaterial({
    color: 0xff0802,
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  bezel.name = 'Peugeot • lamp surround'
  lens.name = 'Peugeot • red claws'
  led.name = 'Peugeot • LED'
  lens.emissive.setHex(0xff0011)
  led.emissive.setHex(0xff1805)
  for (const s of [-1, 0, 1]) {
    const z = 0.232 * s,
      y0 = s ? 0.629 : 0.551,
      y1 = s ? 0.699 : 0.726
    const line = (t: number) =>
      V(2.473 - 0.053 * Math.abs(s) - (s ? 0.016 : 0.005) * Math.cos(PI * t), mix(y0, y1, t), z)
    function core(m: T.Material, r: number, dx: number) {
      sweep(g, 'Light guide', m, r, (t) => line(t).add(V(dx, 0, 0)), 8)
    }
    core(f.seal, 0.025, -0.021)
    core(bezel, 0.019, -0.007)
    core(lens, 0.014, 0.001)
    core(led, 0.006, 0.011)
    const { beam } = facets(g, 1)
    for (let i = 1; i < (s ? 5 : 10); i++) {
      const pt = line(i / (s ? 5 : 10))
      beam(lens, [pt.x + 0.012, pt.y, z - 0.01], [pt.x + 0.012, pt.y, z + 0.01], 0.002)
    }
    patch(g, 'Luminous falloff', glow, 1, 1, (u, v) =>
      V(s ? 2.466 : 2.507, (y1 + y0) * 0.5 + (s ? 0.245 : 0.36) * (v - 0.5), z + 0.254 * (u - 0.5)),
    )
  }
  return (low: boolean, brake: boolean, high: boolean, park: boolean) => {
    const k = brake ? 1 : low || high || park ? 0.52 : 0.055
    lens.emissiveIntensity = 2.4 * k
    led.emissiveIntensity = 5.7 * k
    glow.opacity = 1.24 * k
  }
}
function marks() {
  const lettering = (name: string, text: string, weight: number, spacing: number) =>
    label('Peugeot • ' + name, 1024, 224, (c) => {
      c.font = weight + ' 180px Arial, sans-serif'
      c.fillStyle = '#fff'
      const w =
        [...text].reduce((tot, char) => tot + c.measureText(char).width + spacing, 0) - spacing
      c.translate(8, 176)
      c.scale(1008 / w, 1)
      for (let i = 0; i < text.length; i++) {
        c.fillText(text[i], 0, 0)
        if (weight > 700) {
          c.lineWidth = 6
          c.strokeStyle = 'white'
          c.strokeText(text[i], 0, 0)
        }
        c.translate(c.measureText(text[i]).width + spacing, 0)
      }
    })
  const wing = lettering('wing lettering', 'PEUGEOT', 600, 17)
  const total = lettering('sponsor', 'TOTAL', 900, 3)
  function set(style: Style) {
    wing.color.setHex(style === 'plain' ? 0x181b22 : 0xf3f7ff)
    total.color.setHex(style === 'krypto' ? 0xf4fbec : style === 'plain' ? 0x141723 : 0xc91920)
  }
  return { wing, total, set }
}

// Upper trailing edge and the lower seam of the central recessed lamp cassette.
const halfWidth = 0.995
function lip(z: number, s: number) {
  return V(2.499 - 0.245 * (z / halfWidth) ** 1.33, 0.755 - 0.103 * z ** 1.33 - 0.008 * z, z * s)
}
function fold(z: number, s: number) {
  return V(2.492 - 0.299 * z, 0.505 + 0.3 * z - 0.204 * z * z, z * s)
}
function heel(z: number, s: number) {
  return V(2.456 - 0.393 * z, 0.292 - 0.107 * z, z * s)
}
function tailCap(g: T.Group, s: number, f: Finish, screen: T.Material) {
  const span = 0.335
  const crown = (u: number, v: number) => {
    const z = v * halfWidth
    return aftEdge(v, s)
      .lerp(lip(z, s), u)
      .add(V(0, 0.005 * Math.sin(PI * u), 0))
  }
  patch(g, 'Rear cowl', f.paint, 12, 36, crown, s > 0)
  const edge = (u: number, v: number) => {
    const z = u * halfWidth
    return lip(z, s)
      .lerp(fold(z, s), v)
      .add(V(0.009 * Math.sin(PI * v), 0, 0))
  }
  const around = (u: number, v: number) => {
    const z = 0.298 * u
    const roof = lip(z, s).add(V(-0.006, -0.021 - 0.011 * u * u - 0.018 * u ** 12, 0))
    const base = fold(z, s).add(V(-0.003, 0.021 + 0.006 * u * u + 0.017 * u ** 12, 0))
    return roof.lerp(base, v).add(V(0, 0, s * u ** 5 * (0.011 * Math.sin(PI * v) - 0.017 * v)))
  }
  const surround = (u: number, v: number) => {
    const z = u * span
    return edge(z / halfWidth, v)
  }
  for (const d of [0, 1]) {
    patch(g, 'Lamp shell', f.paint, 24, 5, (u, v) =>
      surround(u, d)
        .lerp(around(u, d), v)
        .add(V(0.006 * Math.sin(v * PI), 0, 0)),
    )
    patch(g, 'Lamp tunnel', f.dark, 24, 4, (u, v) => around(u, d).add(V(-v * 0.044, 0, 0)))
    sweep(g, 'Cassette trim', f.dark, 0.003, (u) => around(u, d), 24)
  }
  patch(g, 'Lamp bezel', f.paint, 5, 5, (u, v) =>
    surround(1, u)
      .lerp(around(1, u), v)
      .add(V(0.006 * Math.sin(PI * v), 0, 0)),
  )
  patch(g, 'Lamp reveal', f.dark, 4, 4, (u, v) => around(1, u).add(V(-0.044 * v, 0, 0)))
  patch(g, 'Tail light honeycomb', screen, 20, 6, (u, v) => around(u, 1 - v).add(V(-0.044, 0, 0)))
  for (let i = 0; i < 3; i++)
    sweep(
      g,
      'Lens fin',
      f.dark,
      0.0035,
      (t) => around(t, i * 0.275 + 0.225).add(V(-0.032, 0, 0)),
      12,
    )
  patch(g, 'Shoulder', f.paint, 28, 8, (u, v) => edge(mix(span / halfWidth, 1, u), v))
  const body = (z: number, v: number) =>
    fold(z, s)
      .lerp(heel(z, s), v)
      .add(V(-0.017 * Math.sin(PI * v), 0, 0))
  const notch = (v: number) => 0.745 + 0.083 * Math.exp(-v * 17) + 0.058 * Math.exp((v - 1) * 19)
  patch(g, 'Rear valley', f.paint, 30, 20, (u, v) => body(u * notch(v), v))
  patch(g, 'Extraction throat', screen, 15, 16, (u, v) =>
    body(mix(notch(v), halfWidth, u), v).add(V(-0.057 * Math.sin(u * PI), 0, 0)),
  )
  sweep(g, 'Outlet surround', f.dark, 0.004, (v) => body(notch(v), v), 20)
  if (s > 0) sweep(g, 'Central spine', f.paint, 0.005, (v) => body(0, v), 8)
  const { quad, panel } = facets(g, s)
  patch(g, 'Rear inner panel', f.seal, 10, 8, (u, v) =>
    aftEdge(u, s).lerp(
      V(
        2.097 - 0.086 * smooth(0.57, 0.84, u) * (1 - smooth(0.84, 1, u)),
        0.13 + 0.28 * smooth(0.68, 1, u),
        u * s * 0.998,
      ),
      v,
    ),
  )
  quad(
    f.seal,
    [1.85, 0.111, 0.673],
    [1.86, 0.636, 0.683],
    [2.098, 0.641, 0.995],
    [2.098, 0.128, 0.674],
  )
  panel(f.seal, [
    [1.86, 0.145, 1.019],
    [1.877, 0.409, 1.039],
    [1.788, 0.665, 1.016],
    [2.098, 0.641, 0.995],
    [2.098, 0.409, 0.998],
    [2.035, 0.253, 0.764],
  ])
  patch(g, 'End wall', f.dark, 5, 4, (u, v) =>
    crown(u, 1).lerp(V(mix(2.098, 2.062, u), mix(0.41, 0.184, u), s * 0.998), v),
  )
}
function diffuser(g: T.Group, s: number, f: Finish) {
  const { quad } = facets(g, s)
  const floor = (u: number, v: number) => {
    const z = v * halfWidth
    return V(
      mix(1.93, 2.485 - 0.463 * z, u),
      0.109 + u * u * (0.141 - 0.105 * z),
      s * mix(0.674, halfWidth, u) * v,
    )
  }
  patch(g, 'Diffuser ramp', f.carbon, 18, 18, floor)
  const lower = (u: number, v: number) => {
    const z = u * halfWidth
    return heel(z, s)
      .lerp(floor(1, u), v)
      .add(V(-0.058 * Math.sin(v * PI), 0, 0))
  }
  patch(g, 'Return scallop', f.paint, 28, 13, (u, v) => lower(0.774 * u, v))
  patch(g, 'Outer scallop', f.carbon, 10, 13, (u, v) => lower(0.774 + 0.226 * u, v))
  sweep(g, 'Diffuser lip', f.carbon, 0.004, (t) => floor(1, t), 24)
  if (s > 0) patch(g, 'Lower keel', f.dark, 20, 4, (u, v) => floor(u, 0).add(V(0, -0.032 * v, 0)))
  for (const t of [0.27, 0.58, 0.88]) {
    patch(g, 'Flow fence', f.carbon, 10, 2, (u, v) =>
      floor(u, t).add(V(0, -v * (0.015 + 0.039 * u), 0)),
    )
  }
  quad(
    f.carbon,
    [1.934, 0.109, 0.674],
    [1.88, 0.139, 1.031],
    [2.017, 0.146, 0.995],
    [2.024, 0.144, 0.751],
  )
  quad(
    f.carbon,
    [1.868, 0.148, 1.079],
    [2.339, 0.41, 0.997],
    [2.119, 0.201, 0.98],
    [1.722, 0.126, 0.989],
  )
}
function spats(g: T.Group, s: number, f: Finish, total: T.Material) {
  const { panel, beam, quad } = facets(g, s)
  const p = (x: number, y: number): XYZ => [x, y, 1.086 - 0.174 * (Math.max(1.856, x) - 1.896)]
  const a = p(1.697, 0.754),
    b = p(1.865, 0.735),
    c = p(2.118, 0.639),
    d = p(2.343, 0.639),
    e = p(2.343, 0.41),
    l = p(1.864, 0.149)
  const arch: XYZ[] = []
  for (let i = 0; i <= 21; i++) {
    const ang = mix(-0.62, 0.955, i / 21)
    const x = 1.47 + 0.426 * Math.cos(ang),
      y = 0.398 + 0.426 * Math.sin(ang)
    arch.push(p(x, y))
  }
  panel(f.paint, [a, b, c, d, e, l, ...arch], 0, 'Trailing wheel spat')
  for (let i = 1; i < 6; i++) {
    const q = [a, b, c, d, e, l]
    beam(f.paint, q[i - 1], q[i], 0.005)
  }
  patch(g, 'TOTAL', total, 2, 2, (u, v) => {
    const [x, y, z] = p(mix(1.91, 2.324, s > 0 ? u : 1 - u), mix(0.46, 0.582, v))
    return V(x, y, s * (z + 0.004))
  })
  const inner: XYZ = [2.003, 0.703, 0.965]
  quad(f.paint, a, b, inner, [1.728, 0.744, 0.974])
  quad(f.paint, b, c, [2.154, 0.651, 0.977], inner)
  quad(f.dark, c, d, [2.268, 0.653, 0.922], [2.154, 0.651, 0.977])
  quad(f.carbon, d, e, [2.024, 0.177, 0.926], [2.254, 0.643, 0.917])
  quad(f.carbon, e, l, [1.875, 0.125, 0.94], [2.024, 0.177, 0.926])
}

function aero(
  skin: T.Group,
  heritage: T.Group,
  krypto: T.Group,
  f: Finish,
  marks: T.Material,
  tab: T.Material,
) {
  const foil = (u: number, v: number, lower: number) => {
    const z = 2 * v - 1
    const camber = Math.sin(PI * u ** 0.75)
    return V(
      2.164 + 0.532 * u + 0.058 * z * z,
      0.989 + 0.043 * u * u - 0.018 * camber - 0.004 * z * z - lower * (0.007 + 0.033 * camber),
      z * 1.054,
    )
  }
  for (const i of [0, 1]) {
    patch(skin, 'Rear wing', i ? f.carbon : f.paint, 32, 32, (u, v) => foil(u, v, i), !i)
    patch(skin, 'Rear wing seal', f.carbon, 28, 2, (u, v) => foil(i, u, v))
  }
  patch(heritage, 'Gurney flap', f.orange, 24, 4, (u, v) =>
    foil(1, u, 0).add(V(0.024 * v, 0.034 * v, 0)),
  )
  patch(heritage, 'Wing band', f.accent, 6, 25, (u, v) =>
    foil(0.838 + 0.16 * u, v, 0).add(V(0, 0.001, 0)),
  )
  patch(krypto, 'Wing flash', f.orange, 4, 25, (u, v) =>
    foil(0.939 + 0.06 * u, v, 0).add(V(0, 0.001, 0)),
  )
  for (const s of [-1, 1]) {
    const { panel, beam, quad } = facets(skin, s)
    const contour: XYZ[] = [
      [1.904, 0.873, 1.063],
      [2.291, 1.055, 1.063],
      [2.811, 1.055, 1.063],
      [2.811, 0.753, 1.063],
      [2.307, 0.726, 1.063],
    ]
    panel(tab, contour, 0.004, 'Wing endplate')
    const inner: XYZ[] = contour.map(([x, y]) => [x, y, 1.051])
    panel(f.carbon, inner, 0, 'Wing endplate liner')
    for (let i = 0; i < 5; i++) {
      const n = (i + 1) % 5
      quad(tab, inner[i], inner[n], contour[n], contour[i])
    }
    patch(skin, 'PEUGEOT', marks, 1, 1, (u, v) =>
      V(mix(2.161, 2.793, s > 0 ? u : 1 - u), mix(0.844, 0.942, v), s * 1.066),
    )
    // Telescoping pylons extend into the solid shoulders across the full travel.
    quad(
      f.carbon,
      [1.895, 0.575, 0.574],
      [2.047, 0.575, 0.574],
      [2.406, 0.948, 0.727],
      [2.281, 0.948, 0.727],
    )
    beam(f.dark, [1.897, 0.575, 0.574], [2.281, 0.948, 0.727], 0.012, 0.011)
    beam(f.dark, [2.047, 0.575, 0.574], [2.406, 0.948, 0.727], 0.009)
    beam(f.chrome, [2.345, 0.943, 0.706], [2.345, 0.943, 0.746], 0.01)
    const { panel: extra } = facets(krypto, s)
    for (const z of [0.392, 0.746]) {
      extra(
        f.carbon,
        [
          [2.345, 0.969, z],
          [2.63, 1.093, z],
          [2.697, 1.099, z],
          [2.697, 1.017, z],
          [2.535, 0.971, z],
        ],
        0.003,
        'Wing fence',
      )
      extra(
        f.orange,
        [
          [2.345, 0.969, z],
          [2.628, 1.104, z],
          [2.697, 1.114, z],
          [2.697, 1.099, z],
          [2.63, 1.093, z],
        ],
        0.002,
        'Wing fence edge',
      )
    }
  }
}
export function createTail(body: T.Group, car: T.Group, f: Finish) {
  const g = group(body, 'Peugeot • tail')
  const { axis, skin } = hinge(car, 'ActiveSpoiler', 2.3, 0.98)
  const heritage = group(skin, 'HeritageFlap', true)
  const krypto = group(skin, 'KryptoFins', true)
  const lights = tailLights(g, f),
    signs = marks()
  const screen = label('Rear • cooling screen', 768, 256, (c) => {
    c.fillStyle = '#07080c'
    c.fillRect(0, 0, 768, 256)
    c.strokeStyle = '#353943'
    c.lineWidth = 2.2
    for (let i = -32; i < 60; i++)
      for (const d of [-1, 1]) {
        c.beginPath()
        c.moveTo(i * 22, 0)
        c.lineTo(i * 22 + 256 * d, 256)
        c.stroke()
      }
  })
  const plate = f.paint.clone()
  plate.name = 'Peugeot • wing endplates'
  for (const s of [-1, 1]) {
    tailCap(g, s, f, screen)
    diffuser(g, s, f)
    spats(g, s, f, signs.total)
  }
  aero(skin, heritage, krypto, f, signs.wing, plate)
  const raiseSpoiler = (t: number) => {
    axis.position.y = 0.98 + 0.065 * t
    axis.rotation.z = 0.102 * t
  }
  let style: Style = 'plain',
    installed = true
  function setVane(on: boolean) {
    installed = on
    heritage.visible = installed && style === 'heritage'
    krypto.visible = installed && style === 'krypto'
  }
  function setStyle(next: Style) {
    style = next
    signs.set(style)
    const coat = style === 'heritage' ? f.accent : f.paint
    plate.color.copy(coat.color)
    plate.metalness = coat.metalness
    plate.roughness = coat.roughness
    setVane(installed)
  }
  raiseSpoiler(0)
  setStyle('plain')
  lights(false, false, false, false)
  return { lights, setStyle, setVane, raiseSpoiler }
}
