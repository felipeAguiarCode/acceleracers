import * as T from 'three'
import { V, PI, mix, spline, smooth, sweep, patch, mat, haloTexture, type Finish } from './geometry'
import { bubble, apron, AFT } from './profile'
import { section } from './pods'
import { facets, group, label, hinge } from './surfaces'
import type { Style } from './car'

type Path = (t: number) => T.Vector3

function makeLamps(f: Finish) {
  const bezel = mat(0x420308, 0.61, 0.22)
  const ruby = mat(0x990410, 0.42, 0.17)
  const led = mat(0xeb1c10, 0.24, 0.14)
  const mist = new T.MeshBasicMaterial({
    color: 0xf60802,
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  bezel.name = 'McLaren • lamp surround'
  ruby.name = 'McLaren • red lens'
  led.name = 'McLaren • tail LEDs'
  ruby.emissive.setHex(0xff0404)
  led.emissive.setHex(0xff1303)
  function strand(g: T.Group, line: Path, r: number, segments = 24) {
    const layer = (m: T.Material, radius: number, depth: number) =>
      sweep(g, 'Light guide', m, radius * r, (t) => line(t).add(V(depth * r, 0, 0)), segments)
    layer(f.seal, 1.22, 0)
    layer(bezel, 1.07, 0.52)
    layer(ruby, 0.811, 0.998)
    layer(led, 0.37, 1.55)
  }
  function glow(g: T.Group, line: Path, w: number, horizontal = false) {
    patch(g, 'Luminous falloff', mist, 14, 2, (u, v) =>
      line(u).add(V(0.026, horizontal ? w * (v - 0.5) : 0, horizontal ? 0 : w * (v - 0.5))),
    )
  }
  function lights(low: boolean, brake: boolean, high: boolean, park: boolean) {
    const k = brake ? 1 : low || high || park ? 0.46 : 0.026
    led.emissiveIntensity = k * 6.3
    ruby.emissiveIntensity = k * 2.19
    mist.opacity = Math.min(0.93, 1.57 * k)
  }
  return { strand, glow, lights, led, bezel, ruby }
}
type Lamps = ReturnType<typeof makeLamps>

function numerals() {
  const make = (four: boolean) =>
    label('McLaren • wing numeral', 768, 512, (c) => {
      c.fillStyle = '#ebf1ef'
      c.transform(1, 0, -0.115, 1, 54, 1)
      const ink = (pts: number[][]) => {
        c.beginPath()
        pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
        c.closePath()
        c.fill('evenodd')
      }
      if (four) {
        ink([
          [277, 15],
          [374, 15],
          [187, 302],
          [443, 302],
          [443, 101],
          [528, 101],
          [528, 302],
          [641, 302],
          [641, 384],
          [528, 384],
          [528, 496],
          [443, 496],
          [443, 384],
          [94, 384],
          [94, 307],
        ])
      } else {
        ink([
          [96, 12],
          [385, 12],
          [404, 27],
          [404, 480],
          [385, 495],
          [64, 495],
          [64, 419],
          [321, 419],
          [321, 303],
          [84, 303],
          [64, 284],
          [64, 29],
          [85, 12],
          [96, 12],
          [143, 86],
          [143, 227],
          [321, 227],
          [321, 86],
          [143, 86],
        ])
        ink([
          [501, 12],
          [649, 12],
          [649, 495],
          [566, 495],
          [566, 92],
          [501, 92],
        ])
      }
    })
  const number = make(false),
    gulf = make(true)
  const material = number.clone()
  return {
    material,
    set: (style: Style) => {
      material.map = style === 'gulf' ? gulf.map : number.map
      material.needsUpdate = true
    },
  }
}

// Curved carbon walls carry the wing, continue the wheel fairings and form
// the tall outside edge of the two diffuser tunnels.
const wall = [
  [0.089, 1.042, 1.815, 2.262],
  [0.109, 1.036, 1.806, 2.284],
  [0.181, 0.969, 1.862, 2.289],
  [0.236, 0.942, 1.886, 2.287],
  [0.319, 0.938, 1.889, 2.275],
  [0.558, 0.933, 1.89, 2.289],
  [0.768, 0.93, 1.78, 2.305],
  [0.833, 0.934, 1.763, 2.313],
  [0.867, 0.943, 1.756, 2.326],
  [0.967, 1.024, 1.72, 2.372],
  [1.005, 1.055, 1.65, 2.39],
  [1.019, 1.058, 1.53, 2.389],
  [1.025, 1.057, 1.294, 2.387],
  [1.034, 1.055, 1.272, 2.383],
  [1.056, 1.048, 1.295, 2.372],
  [1.163, 1.013, 1.477, 2.318],
  [1.214, 0.996, 1.62, 2.285],
  [1.237, 0.988, 1.786, 2.257],
  [1.25, 0.984, 2.202, 2.224],
]
function wingWall(
  g: T.Group,
  carriage: T.Group,
  s: number,
  f: Finish,
  lamps: Lamps,
  number: T.Material,
) {
  const point = (x: number, y: number, offset = 0) =>
    V(x, y, s * (spline(wall, y) + 0.012 * (2.29 - x) + offset))
  const path = (u: number, y: number, offset = 0) =>
    point(mix(spline(wall, y, 2), spline(wall, y, 3), u), y, offset)
  function panel(root: T.Group, lo: number, hi: number, d: number, n: number) {
    const sample = (v: number) => mix(lo, hi, v)
    for (const face of [0, -0.013]) {
      const p = patch(root, 'Carbon • endplate', f.carbon, 7, n, (u, v) =>
        path(u, sample(v), d + face),
      )
      const { position, uv } = p.geometry.attributes
      for (let i = 0; i < position.count; i++)
        uv.setXY(i, position.getX(i) * 1.39, position.getY(i) * 1.39)
    }
    for (const edge of [0, 1]) {
      patch(root, 'Rounded edge', f.dark, 2, n, (u, v) => path(edge, sample(v), d - 0.013 * u))
      patch(root, 'Rounded edge', f.dark, 10, 2, (u, v) => path(u, edge ? hi : lo, d - 0.013 * v))
    }
  }
  // Nested guides let the upper skin slide above the fixed lower section.
  panel(g, 0.089, 0.871, -0.015, 39)
  panel(carriage, 0.714, 1.25, 0, 147)
  const light = (t: number) => path(1, mix(0.718, 1.237, t), -0.0065)
  lamps.strand(carriage, light, 0.0091, 62)
  lamps.glow(carriage, light, 0.225)
  const badge = (u: number, v: number) => {
    const y = mix(0.933, 1.229, v)
    const x = 1.695 + 0.54 * (s > 0 ? u : 1 - u) + 0.034 * (1 - v)
    return point(x, y, 0.0022)
  }
  patch(carriage, 'Race number', number, 11, 46, badge)
  for (let i = 0; i < 3; i++) {
    const y = 0.431 + 0.112 * i
    const line = (t: number) => point(spline(wall, y, 3) - 0.006 - 0.073 * t, y + 0.177 * t, -0.014)
    sweep(g, 'Endplate • slit', f.seal, 0.014, line, 16)
    patch(g, 'Endplate • louvre', f.carbon, 15, 3, (u, v) =>
      line(u).add(V(0.017 * v, -0.009 * v, 0.012 * s * v)),
    )
    const strip = (t: number) => line(t).add(V(0.016, 0, 0.024 * s))
    lamps.strand(g, strip, 0.0063, 15)
  }
  const { beam } = facets(g, s)
  beam(f.dark, [2.115, 0.693, 0.907], [2.115, 0.907, 0.958], 0.009)
}
function wing(carriage: T.Group, gulf: T.Group, noir: T.Group, f: Finish, number: T.Material) {
  // Inverted section. The centre is lowered to meet two upswept shoulders.
  const foil = (u: number, v: number, face: number) => {
    const z = 2 * v - 1,
      t = Math.abs(z)
    const shoulder = smooth(0.55, 0.814, t)
    const half = 0.0028 + 0.021 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * (1 - 0.55 * u)
    const y =
      1.086 +
      0.056 * u -
      0.021 * Math.sin(PI * u) +
      0.075 * shoulder +
      0.016 * t * t * t +
      face * half
    const x = 1.67 + 0.541 * u + 0.047 * shoulder - 0.032 * t * t
    const width = spline(wall, y) + 0.012 * (2.29 - x) - 0.008
    return V(x, y, z * mix(1, width, smooth(0.829, 1, t)))
  }
  patch(carriage, 'Mainplane • upper', f.orange, 38, 84, (u, v) => foil(u, v, 1), true)
  patch(carriage, 'Mainplane • underside', f.orange, 38, 84, (u, v) => foil(u, v, -1))
  for (const edge of [0, 1]) {
    patch(carriage, 'Wing • leading edge', edge ? f.orange : f.accent, 84, 2, (v, t) =>
      foil(edge, v, 2 * t - 1),
    )
    patch(carriage, 'Wing • foot', f.carbon, 19, 3, (u, t) => foil(u, edge, 2 * t - 1))
  }
  patch(carriage, 'Wing • race number', number, 13, 17, (u, v) =>
    foil(0.841 - 0.656 * v, 0.785 - 0.228 * u, 1).add(V(0, 0.0026, 0)),
  )
  const flap = (u: number, v: number) =>
    foil(1, 0.114 + 0.772 * v, 1).add(V(0.081 * u, 0.072 * u * u - 0.006, 0))
  patch(gulf, 'Gurney • element', f.accent, 14, 66, flap)
  sweep(gulf, 'Gurney • edge', f.orange, 0.004, (u) => flap(1, u), 66)
  for (const s of [-1, 1]) {
    const { beam } = facets(gulf, s)
    for (const z of [0.31, 0.718]) {
      const a = flap(0.053, (z + 0.772) / 1.544)
      beam(f.carbon, [a.x - 0.085, a.y - 0.022, z], [a.x + 0.047, a.y + 0.03, z], 0.0067)
    }
    for (const z of [0.69, 0.808]) {
      const fin = (u: number, v: number) =>
        foil(0.068 + 0.932 * u, (s * z + 1) * 0.5, 1).add(
          V(0.024 * v, 0.113 * v * Math.pow(u, 0.714) - 0.004, 0),
        )
      patch(noir, 'Twin vane', f.carbon, 28, 6, fin)
      sweep(noir, 'Vane • accent', f.orange, 0.0031, (t) => fin(t, 1), 29)
    }
  }
}

function deck(g: T.Group, s: number, f: Finish, lights: Lamps) {
  const join = (v: number) => (v <= 0.5 ? bubble(AFT, v * 2, s) : apron(AFT, 2 * v - 1, s))
  const lip = (z: number) => V(2.314 - 0.053 * z * z, 0.556 + 0.013 * z * z, s * z)
  for (const i of [0, 1]) {
    const skin = (u: number, v: number) => {
      const t = (i + v) * 0.5
      const p = join(t),
        z = Math.abs(p.z)
      const taper = mix(u, Math.pow(u, 0.74), smooth(0, 0.18, z))
      const x = lip(z).x
      let h = mix(p.y, lip(z).y, taper)
      // Narrow spine under the dorsal fin, widening into the rear deck.
      h += 0.034 * Math.sin(PI * taper) * smooth(0.195, 0, z)
      return V(mix(AFT, x, taper), h, p.z)
    }
    patch(g, 'Deck • taper', f.accent, 24, 32, skin)
  }
  const shoulder = (u: number, v: number) => {
    const z = mix(0.707, 0.931, v)
    return V(
      mix(AFT, lip(z).x, u),
      mix(0.658 - 0.047 * v, lip(z).y, u) - 0.016 * Math.sin(PI * u),
      z * s,
    )
  }
  patch(g, 'Rear • shoulder', f.carbon, 13, 21, shoulder)
  const tail = (z: number) =>
    V(
      lip(z).x - 0.014 - 0.042 * smooth(0.315, 0.803, z),
      0.452 + 0.053 * smooth(0.43, 0.128, z),
      z * s,
    )
  const rim = (t: number) => lip(t * 0.932)
  const low = (t: number) => tail(t * 0.932)
  patch(g, 'Edge • deck', f.carbon, 40, 3, (u, v) => rim(u).add(V(-0.002 * v, -0.009 * v, 0)))
  patch(g, 'Apron • rear', f.dark, 38, 8, (u, v) =>
    rim(u)
      .lerp(low(u), v)
      .add(V(-0.042 * Math.sin(PI * v), 0, 0)),
  )
  patch(g, 'Apron • return', f.carbon, 50, 3, (u, v) => low(u).add(V(-0.237 * v, -0.014 * v, 0)))
  sweep(g, 'Apron • ridge', f.carbon, 0.005, low, 52)
  const lamp = (u: number, v: number) => {
    const z = 0.476 + 0.439 * u
    const r = 0.034 * Math.sin(PI * 0.57 * u) ** 0.694
    return lip(z).add(V(-0.002 - 0.017 * r * v, 0.001 + r * (0.978 - 1.1 * v), 0))
  }
  patch(g, 'LED • surround', lights.bezel, 29, 6, lamp)
  patch(g, 'LED • blade', lights.ruby, 29, 6, (u, v) =>
    lamp(0.058 + 0.926 * u, 0.09 + 0.795 * v).add(V(0.003, 0, 0)),
  )
  const path = (u: number) => lamp(0.083 + 0.872 * u, 0.63).add(V(0.006, 0.002, 0))
  lights.strand(g, path, 0.0047)
  lights.glow(g, path, 0.196, true)
  const { quad, beam } = facets(g, s)
  quad(f.seal, [1.986, 0.118, 0.72], [1.986, 0.534, 0.72], [1.986, 0.61, 0], [1.986, 0.114, 0])
  beam(f.dark, [2.04, 0.456, 0.716], [2.226, 0.279, 0.868], 0.017, 0.009)
  beam(f.chrome, [2.049, 0.446, 0.716], [2.155, 0.285, 0.868], 0.007)
  beam(f.chrome, [2.152, 0.283, 0.864], [2.177, 0.272, 0.867], 0.012)
  beam(f.orange, [2.136, 0.332, 0.816], [2.151, 0.291, 0.86], 0.0045)
  beam(f.dark, [2.154, 0.283, 0.86], [2.177, 0.247, 0.926], 0.0105, 0.014)
  beam(f.dark, [2.226, 0.279, 0.863], [2.226, 0.271, 0.93], 0.013, 0.016)
  beam(f.seal, [2.152, 0.302, 0.92], [2.236, 0.264, 0.921], 0.022)
}

function exhaust(g: T.Group, s: number, f: Finish, steel: T.Material) {
  // Double-wall titanium outlets, seen below the black trailing edge.
  const profile = (u: number, v: number, scale: number) => {
    const a = 2 * PI * u
    const shape = (v: number) => Math.sign(v) * Math.abs(v) ** 0.685
    const y = shape(Math.cos(a)),
      z = shape(Math.sin(a))
    return V(
      mix(1.949, 2.26, v) + 0.012 * y,
      mix(0.51, 0.395, v) + 0.037 * scale * y,
      s * (0.295 + scale * (z * 0.069 - y * 0.008) * mix(0.62, 1, v)),
    )
  }
  patch(g, 'Exhaust • shell', steel, 46, 10, (u, v) => profile(u, v, 1))
  patch(g, 'Exhaust • bevel', f.chrome, 46, 2, (u, v) => profile(u, 1, 1 - 0.089 * v))
  patch(g, 'Exhaust • lining', f.dark, 46, 5, (u, v) => profile(u, 1 - v * 0.451, 0.911))
  patch(g, 'Exhaust • baffle', f.seal, 46, 3, (u, v) => profile(u, 0.558, 0.924 * v))
  sweep(g, 'Exhaust • ring', steel, 0.0026, (t) => profile(t, 0.962, 1.007), 54)
}
function diffuser(g: T.Group, s: number, f: Finish) {
  const width = (t: number) => 0.686 + 0.245 * smooth(0.394, 0.715, t)
  const profile = (u: number, v: number) => {
    const z = width(u) * v
    const x = mix(1.541, 2.381 - 0.114 * smooth(0.271, 0.926, z), u)
    const aperture = 0.252 * smooth(0.437, 0.084, z)
    return V(x, 0.102 + 0.018 * u + aperture * u ** 3 + 0.016 * v ** 4, s * z)
  }
  const floor = (u: number, v: number) => profile(u, v).add(V(0, -0.012, 0))
  patch(g, 'Venturi • top', f.carbon, 32, 56, profile)
  patch(g, 'Venturi • underside', f.dark, 32, 56, floor)
  patch(g, 'Venturi • edge', f.carbon, 2, 56, (t, v) => profile(1, v).lerp(floor(1, v), t))
  sweep(g, 'Venturi • edge', f.carbon, 0.004, (t) => profile(1, t), 52)
  const wall = (u: number, t: number) =>
    profile(u, 1).lerp(V(mix(1.545, 2.23, u), 0.395 + 0.047 * u, s * width(u)), t)
  patch(g, 'Tunnel • fence', f.seal, 22, 5, wall)
  patch(g, 'Tunnel • leading edge', f.carbon, 12, 7, (u, v) =>
    profile(u * 0.42, v).add(V(0, -0.016, 0)),
  )
  for (const z of [0.352, 0.585]) {
    const vane = (t: number, v: number) => {
      const u = mix(0.075, 0.989, t),
        p = floor(u, z / width(u))
      return p.lerp(V(p.x, 0.077, s * z), v * (0.18 + 0.82 * smooth(1, 0.923, t)))
    }
    patch(g, 'Tunnel • strake', f.carbon, 29, 5, vane)
    sweep(g, 'Tunnel • edge', f.dark, 0.003, (t) => vane(t, 1), 28)
  }
  patch(g, 'Venturi • return', f.dark, 12, 14, (u, v) =>
    profile(0.57 + 0.43 * u, 1).lerp(V(1.967 + 0.306 * u, 0.253, s * 0.927), v),
  )
  const { beam, quad } = facets(g, s)
  beam(f.dark, [1.949, 0.164, 0.411], [2.049, 0.122, 0.571], 0.012)
  beam(f.dark, [1.907, 0.15, 0.432], [1.971, 0.33, 0.693], 0.008)
  quad(
    f.seal,
    [1.873, 0.124, 0.689],
    [1.899, 0.469, 0.689],
    [2.069, 0.473, 0.754],
    [2.04, 0.134, 0.746],
  )
  quad(
    f.carbon,
    [2.196, 0.39, 0.183],
    [2.209, 0.37, 0.164],
    [2.319, 0.367, 0.107],
    [2.31, 0.446, 0.124],
  )
}

function rainLamp(g: T.Group, f: Finish, lights: Lamps) {
  const shape = (u: number, v: number, dx = 0) =>
    V(2.297 + 0.023 * v + dx, 0.385 + 0.103 * v, (u - 0.5) * (0.163 + 0.039 * v))
  patch(g, 'Rain lamp • bezel', f.carbon, 4, 6, (u, v) => shape(u, v))
  patch(g, 'Rain lamp • dark lens', lights.bezel, 3, 5, (u, v) =>
    shape(0.06 + 0.88 * u, 0.079 + 0.842 * v, 0.003),
  )
  for (let i = 0; i < 15; i++)
    for (let j = 0; j < 6; j++) {
      const square = (u: number, v: number) =>
        shape(0.111 + (0.779 * (u * 0.794 + i)) / 15, 0.146 + (0.711 * (v * 0.86 + j)) / 6, 0.005)
      patch(g, 'Rain lamp • matrix', lights.led, 1, 1, square)
    }
  lights.glow(g, (t) => shape(t, 0.491), 0.371, true)
  patch(g, 'Rain lamp • bracket', f.dark, 3, 4, (u, v) =>
    shape(u, 0).add(V(-0.131 * v, -0.022 * v, 0)),
  )
}
function outlet(g: T.Group, s: number, f: Finish, mesh: T.Material) {
  // Exposed wake extractor immediately behind the rear tyre.
  const { quad } = facets(g, s)
  quad(
    f.dark,
    [1.867, 0.273, 1.088],
    [1.893, 0.481, 1.104],
    [1.903, 0.497, 0.896],
    [1.861, 0.166, 0.899],
  )
  quad(
    f.dark,
    [1.861, 0.166, 0.899],
    [1.903, 0.497, 0.896],
    [2.251, 0.611, 0.889],
    [2.253, 0.124, 0.921],
  )
  quad(
    f.carbon,
    [1.855, 0.128, 1.063],
    [1.866, 0.259, 1.088],
    [1.881, 0.446, 1.108],
    [1.897, 0.171, 1.108],
  )
  quad(
    f.dark,
    [1.786, 0.089, 1.082],
    [1.913, 0.134, 0.9],
    [2.286, 0.143, 0.901],
    [2.266, 0.094, 1.036],
  )
  const sunk = (u: number, v: number) => {
    const x = mix(1.885, 2.198, u) - 0.042 * (1 - v) * u
    const y = mix(0.182 + 0.056 * u, 0.458 + 0.058 * u, v)
    const z = 1.101 - 0.163 * u + 0.008 * v
    return V(x, y, s * z)
  }
  const recess = (u: number, v: number) =>
    sunk(0.085 + 0.803 * u, 0.133 + 0.696 * v).add(V(-0.033, 0, -0.056 * s))
  const low = (u: number) =>
    V(mix(1.789, 2.263, u), 0.096 + 0.012 * Math.sin(PI * u), s * (1.083 - 0.052 * u))
  const belt = (u: number) => sunk(u, 0).add(V(0, -0.035, 0))
  patch(g, 'Wake • vent lower wall', f.carbon, 13, 4, (u, v) => belt(u).lerp(sunk(u, 0), v))
  patch(g, 'Wake • vent roof', f.dark, 12, 3, (u, v) =>
    sunk(u, 1).lerp(V(1.879 + u * 0.169, 0.506, s * (1.108 - u * 0.083)), v),
  )
  patch(g, 'Wake • spat', f.carbon, 12, 4, (u, v) =>
    low(u)
      .lerp(belt(u), v)
      .add(V(0, -0.019 * Math.sin(PI * v), 0)),
  )
  patch(g, 'Wake • skirt', f.dark, 12, 3, (u, v) => low(u).add(V(0, -0.011 * v, -0.027 * v * s)))
  sweep(g, 'Wake • polished lip', f.carbon, 0.0058, (t) => low(t), 19)
  patch(g, 'Wake • mesh', mesh, 8, 8, recess)
  for (const j of [0, 1]) {
    patch(g, 'Wake • floor', f.dark, 12, 6, (u, v) => sunk(u, j).lerp(recess(u, j), v))
    patch(g, 'Wake • wall', f.dark, 12, 6, (u, v) => sunk(j, u).lerp(recess(j, u), v))
    sweep(g, 'Wake • crisp lip', f.accent, 0.006, (t) => sunk(t, j), 8)
    sweep(g, 'Wake • crisp lip', f.accent, 0.006, (t) => sunk(j, t), 8)
  }
  const terminal = (u: number) => section(true, AFT, u, s)
  const tip = (u: number) =>
    V(
      2.189 - 0.05 * u ** 3,
      0.638 + 0.021 * u ** 2 - 0.142 * u ** 11,
      s * (0.539 + 0.414 * (1 - (1 - u) ** 1.736)),
    )
  const skin = (t: number, u: number) =>
    terminal(u)
      .lerp(tip(u), t)
      .add(V(0, 0.013 * Math.sin(t * PI), 0))
  patch(g, 'Haunch • crown extension', f.paint, 12, 28, skin)
  patch(g, 'Haunch • edge', f.orange, 6, 26, (u, v) =>
    skin(0.91 + 0.09 * u, v).add(V(0.002, 0.002, 0)),
  )
  patch(g, 'Haunch • undercut', f.dark, 12, 25, (t, u) => skin(t, u).add(V(-0.005, -0.019, 0)))
  patch(g, 'Haunch • edge', f.orange, 3, 25, (t, u) => tip(u).add(V(-0.005 * t, -0.019 * t, 0)))
  patch(g, 'Haunch • sidewall', f.dark, 10, 6, (u, v) =>
    skin(u, 1).lerp(sunk(0.497 + 0.503 * u, 1), v),
  )
  patch(g, 'Haunch • return', f.dark, 11, 4, (u, v) => skin(u, 0).add(V(-0.005 * v, -0.019 * v, 0)))
  const { beam } = facets(g, s)
  beam(f.accent, [2.132, 0.612, 0.612], [2.132, 0.564, 0.627], 0.005)
}

export function createTail(body: T.Group, car: T.Group, f: Finish) {
  const g = group(body, 'Ultimate • tail')
  const { axis, skin } = hinge(car, 'ActiveSpoiler', 1.784, 1.064)
  const gulf = group(skin, 'GulfFlap', true)
  const noir = group(skin, 'NoirFins', true)
  const lights = makeLamps(f),
    signs = numerals()
  const steel = mat(0x888989, 0.882, 0.28)
  steel.name = 'Titanium • exhausts'
  const mesh = label('Rear • extraction mesh', 512, 512, (c) => {
    c.fillStyle = '#08090c'
    c.fillRect(0, 0, 512, 512)
    c.strokeStyle = '#424954'
    c.lineWidth = 2
    for (let i = -25; i < 56; i++) {
      for (const d of [-1, 1]) {
        c.beginPath()
        c.moveTo(0, i * 19)
        c.lineTo(512, i * 19 + d * 512)
        c.stroke()
      }
    }
  })
  for (const s of [-1, 1]) {
    outlet(g, s, f, mesh)
    deck(g, s, f, lights)
    diffuser(g, s, f)
    exhaust(g, s, f, steel)
    wingWall(g, skin, s, f, lights, signs.material)
  }
  rainLamp(g, f, lights)
  wing(skin, gulf, noir, f, signs.material)
  const raiseSpoiler = (t: number) => {
    axis.position.y = 1.064 + 0.058 * t
    axis.rotation.z = 0.094 * t
  }
  let style: Style = 'plain',
    installed = true
  function setVane(on: boolean) {
    installed = on
    gulf.visible = installed && style === 'gulf'
    noir.visible = installed && style === 'noir'
  }
  function setStyle(next: Style) {
    style = next
    signs.set(style)
    setVane(installed)
  }
  raiseSpoiler(0)
  setStyle('plain')
  lights.lights(false, false, false, false)
  return { lights: lights.lights, setStyle, setVane, raiseSpoiler }
}
