import * as T from 'three'
import {
  PI,
  V,
  clamp,
  smooth,
  mix,
  spline,
  patch,
  sweep,
  mat,
  tex,
  oval,
  haloTexture,
  type Finish,
} from './geometry'
import type { Style } from './car'

type Rail = (t: number) => T.Vector3
type Surface = (t: number, v: number) => T.Vector3
const xyz =
  (data: number[][]): Rail =>
  (t) =>
    V(spline(data, t, 1), spline(data, t, 2), spline(data, t, 3))
const reflect = (p: T.Vector3, s: number) => V(p.x, p.y, p.z * s)
const addY = (p: T.Vector3, h: number) => p.add(V(0, h, 0))

// The shoulder and the inner wheel opening share longitudinal stations, rather
// than a constant x. The leading edge can fold backwards into the headlight.
const joint = V(-2.298, 0.402, 0.87)
const tip = V(-2.257, 0.377, 0.362)
const crest = xyz([
  [0, ...joint.toArray()],
  [0.14, -2.083, 0.564, 0.908],
  [0.28, -1.871, 0.708, 0.928],
  [0.4, -1.697, 0.792, 0.933],
  [0.5, -1.535, 0.822, 0.93],
  [0.555, -1.46, 0.824, 0.925],
  [0.63, -1.353, 0.808, 0.914],
  [0.72, -1.213, 0.753, 0.885],
  [0.8, -1.056, 0.653, 0.862],
  [0.825, -1.009, 0.628, 0.858],
  [0.85, -0.957, 0.623, 0.853],
  [0.93, -0.761, 0.646, 0.832],
  [1, -0.602, 0.662, 0.813],
])
const inner = xyz([
  [0, ...joint.toArray()],
  [0.067, -2.137, 0.47, 0.706],
  [0.155, -2.021, 0.549, 0.686],
  [0.28, -1.834, 0.665, 0.671],
  [0.4, -1.676, 0.729, 0.669],
  [0.53, -1.495, 0.777, 0.675],
  [0.66, -1.29, 0.74, 0.681],
  [0.795, -1.052, 0.623, 0.682],
  [0.85, -0.931, 0.61, 0.679],
  [0.946, -0.67, 0.638, 0.666],
  [1, -0.492, 0.661, 0.65],
])
const shoulder = xyz([
  [0, ...joint.toArray()],
  [0.091, -2.137, 0.509, 0.996],
  [0.2, -1.985, 0.607, 1.043],
  [0.28, -1.878, 0.678, 1.057],
  [0.4, -1.692, 0.766, 1.066],
  [0.52, -1.506, 0.797, 1.063],
  [0.6, -1.391, 0.795, 1.054],
  [0.68, -1.258, 0.759, 1.038],
  [0.775, -1.117, 0.652, 1.011],
  [0.83, -0.996, 0.611, 0.976],
  [0.865, -0.915, 0.618, 0.959],
  [1, -0.663, 0.655, 0.899],
])
const opening = xyz([
  [0, ...joint.toArray()],
  [0.1, -2.109, 0.427, 0.992],
  [0.23, -1.922, 0.462, 1.061],
  [0.269, -1.85, 0.464, 1.068],
  [0.31, -1.827, 0.53, 1.068],
  [0.375, -1.745, 0.64, 1.065],
  [0.45, -1.636, 0.718, 1.06],
  [0.527, -1.504, 0.752, 1.053],
  [0.59, -1.404, 0.748, 1.049],
  [0.65, -1.309, 0.719, 1.05],
  [0.7, -1.227, 0.671, 1.043],
  [0.745, -1.162, 0.604, 1.035],
  [0.766, -1.144, 0.586, 1.03],
  [0.816, -1.018, 0.589, 0.991],
  [0.89, -0.823, 0.615, 0.954],
  [1, -0.67, 0.646, 0.902],
])
const arch: Surface = (u, v) => {
  const a = crest(u),
    b = shoulder(u),
    c = opening(u)
  const width = clamp((u - 0.04) / 0.28) * (1 - smooth(0.764, 0.95, u))
  // Piecewise Hermite tangents maintain the highlight across the rolled lip.
  const h = 0.64,
    k = clamp(v < h ? v / h : (v - h) / (1 - h))
  const start = v < h ? a : b,
    end = v < h ? b : c
  const tension = V(0, -0.033 * width, 0)
  const tangent = c.clone().sub(a).add(tension)
  const m =
    v < h
      ? b
          .clone()
          .sub(a)
          .multiplyScalar(1 / h)
          .add(V(0, 0.023 * width, 0))
      : tangent
  const n =
    v < h
      ? tangent
      : c
          .clone()
          .sub(b)
          .multiplyScalar(1 / (1 - h))
          .add(V(0, -0.014 * width, -0.042 * width))
  const d = v < h ? h : 1 - h
  return start
    .clone()
    .lerp(end, k * k * (3 - 2 * k))
    .addScaledVector(m, d * k * (1 - k) ** 2)
    .addScaledVector(n, -d * k * k * (1 - k))
}
const inside: Surface = (u, v) => {
  const a = crest(u),
    b = inner(u)
  return a
    .lerp(b, v)
    .add(V(0, Math.sin(v * PI) * 0.009 * smooth(0, 0.24, u) * (1 - smooth(0.69, 0.94, u)), 0))
}
const wing = xyz([
  [0, ...tip.toArray()],
  [0.36, -2.185, 0.409, 0.477],
  [0.64, -2.165, 0.429, 0.59],
  [0.848, -2.154, 0.447, 0.65],
  [1, ...inner(0.067).toArray()],
])
const arm: Rail = (t) => tip.clone().lerp(joint, t)
const bridge: Surface = (u, v) =>
  arm(u)
    .lerp(wing(u), v)
    .lerp(inner(0.067 * v), u ** 8)
const bottom = V(-2.095, 0.165, 0.964)
const leading: Rail = (u) => joint.clone().lerp(bottom, u)
const scoop: Rail = (u) =>
  V(-1.85 - 0.039 * Math.sin(u * PI) + 0.063 * u ** 2, 0.464 - 0.369 * u, 1.068 - 0.004 * u)
const cheek: Surface = (u, v) => {
  const a = opening(0.269 * u),
    b = bottom.clone().lerp(scoop(1), u)
  const p = a.lerp(b, v)
  p.y += 0.013 * Math.sin(PI * u) * Math.sin(PI * v)
  p.x -= 0.043 * Math.sin(PI * v) * u ** 3
  p.z -= 0.029 * Math.sin(PI * u) * Math.sin(PI * v)
  return p
}
const lip: Surface = (u, v) => {
  const a = cheek(u, 1),
    b = V(-2.288 + 0.5 * u, 0.101 - 0.004 * u, 1.045 + 0.025 * u)
  b.x -= 0.03 * Math.sin(PI * u)
  b.z += 0.018 * Math.sin(PI * u)
  return a.lerp(b, v).add(V(0, -0.004 * Math.sin(v * PI), 0))
}
const fade = (u: number) => smooth(0, 0.14, u) * (1 - smooth(0.81, 1, u))

function createPanelTools(body: T.Group, s: number) {
  const skin = (
    label: string,
    material: T.Material,
    nu: number,
    nv: number,
    surface: Surface,
    flip = false,
    root = body,
  ) => patch(root, label, material, nu, nv, (u, v) => reflect(surface(u, v), s), flip !== s < 0)
  const line = (
    label: string,
    material: T.Material,
    width: number,
    path: Rail,
    segments = 44,
    root = body,
  ) => sweep(root, label, material, width, (u) => reflect(path(u), s), segments)
  return { skin, line, s }
}
type PanelTools = ReturnType<typeof createPanelTools>

function fender({ skin, line }: PanelTools, f: Finish) {
  skin('Wheel fairing • inner crown', f.paint, 106, 13, inside)
  skin('Wheel fairing • rolling shoulder', f.paint, 132, 21, arch, true)
  skin('Upper boomerang', f.paint, 42, 14, bridge)
  skin('Outer duct cheek', f.paint, 47, 15, cheek, true)
  skin('Inlet return', f.paint, 38, 10, lip, true)
  const innerDrop = (u: number, v: number) => {
    const p = inner(u)
    const y =
      0.158 +
      0.248 * (1 - smooth(0, 0.21, u)) +
      0.449 * smooth(0.694, 0.844, u) +
      0.041 * smooth(0.87, 1, u)
    p.y = mix(p.y, y, v)
    p.z -= 0.024 * v
    return p
  }
  skin('Inboard shielding', f.carbon, 84, 10, innerDrop)
  skin('Inboard rollover', f.paint, 94, 6, (u, v) => {
    const p = innerDrop(u, 0.085 * v)
    return p.add(V(0, 0.002, -0.003 * (1 - v)))
  })
  const underside =
    (surface: Surface): Surface =>
    (u, v) => {
      const p = surface(u, v)
      p.y -= 0.012
      return p
    }
  skin('Carbon core • duct rear', f.carbon, 18, 12, (u, v) =>
    V(-1.941 + 0.045 * u + 0.008 * Math.sin(PI * v), 0.112 + 0.434 * v, 0.678 + u * 0.327),
  )
  for (let i = 0; i < 12; i++) {
    const y = 0.136 + i * 0.026
    skin('Cooling fins', f.dark, 7, 1, (u, v) =>
      V(-1.946 + 0.035 * u - 0.032 * v, y + 0.014 * v, 0.663 + 0.298 * u),
    )
  }
  skin('Lower fairing', f.carbon, 86, 7, underside(inside), true)
  skin('Outer liner', f.dark, 92, 10, (u, v) => {
    const p = arch(u, v)
    const k = 1 - smooth(0.38, 0.64, u)
    return p.add(V(0.009 * k * v, -0.012, -(0.039 + 0.01 * k) * v))
  })
  skin('Inner blade', f.carbon, 32, 6, underside(bridge), true)
  skin('Inside edge', f.dark, 32, 4, (u, v) => addY(wing(u), -0.012 * v))
  skin('Arch flange', f.paint, 106, 6, (u, v) => {
    const p = opening(0.269 + 0.731 * u)
    return p.add(V(0, -0.008 * v, -0.004 * v))
  })
  skin('Wheel well', f.carbon, 114, 5, (u, v) => {
    const t = 0.269 + 0.731 * u,
      p = opening(t),
      k = 0.105 * smooth(0.184, 0.35, t) * (1 - smooth(0.724, 0.866, t))
    return p.add(V(0, -0.008 - 0.004 * v, -0.004 - v * k))
  })
  const spur: Surface = (u, v) => {
    const y = 0.584 - 0.274 * u
    const x = -1.47 + Math.sqrt(0.398 ** 2 - (y - 0.361) ** 2)
    const p = V(x, y, 1.027 - 0.009 * u)
    const q = V(-0.938 - 0.066 * u, 0.599 - 0.262 * u, 0.962 - 0.016 * u)
    return p.lerp(q, v)
  }
  skin('Trailing shroud', f.carbon, 40, 8, spur)
  skin('Rear shroud • inside', f.dark, 40, 5, (u, v) => spur(u, 0).add(V(0.004 * v, 0, -0.207 * v)))
  skin('Lower shroud • air exit', f.dark, 13, 4, (u, v) =>
    spur(1, u).add(V(0, -0.007 * v, -0.039 * v)),
  )
  line('Spur • lip', f.dark, 0.0045, (u) => spur(u, 0), 33)
  skin('Intake edge', f.carbon, 44, 5, (u, v) => cheek(1, u).add(V(-0.005 * v, 0.002, -0.058 * v)))
  skin('Slotted intake', f.seal, 32, 6, (u, v) => {
    const p = cheek(1, u)
    return p.add(V(0.014 * v, 0, -0.051 * v))
  })
  for (let i = 0; i < 2; i++) {
    skin('Wheel deflector', f.dark, 40, 4, (u, v) => {
      const p = cheek(1, u)
      const height = Math.sin(PI * u) ** 0.5
      p.x += 0.005 + height * (0.015 * i + 0.02 * v)
      p.z -= 0.002 + 0.014 * i + 0.019 * v
      return p
    })
  }
  line('Lip • polished edge', f.paint, 0.0024, (u) => opening(u), 100)
  line('Inner knife edge', f.paint, 0.0021, (u) => inner(u), 75)
  line(
    'Aerofoil • terminal edge',
    f.carbon,
    0.0046,
    (u) => (u < 0.5 ? inside(1, 1 - u * 2) : arch(1, u * 2 - 1)),
    22,
  )
  line('Lower return', f.carbon, 0.0044, (u) => lip(u, 1), 34)
  const back: Surface = (u, v) => {
    const p = cheek(u, v)
    p.z -= 0.009 + 0.046 * smooth(0.07, 0.43, u)
    p.x += 0.017
    return p
  }
  skin('Tunnel ceiling', f.carbon, 30, 9, back)
  skin('Curved inlet • floor', f.carbon, 32, 6, (u, v) => {
    const a = lip(u, 1)
    const b = V(-2.289 + 0.501 * u, 0.079, 1.052 + 0.021 * u)
    return a.lerp(b, v)
  })
  skin('Tunnel floor', f.dark, 22, 8, (u, v) => lip(u, v).add(V(0.006, -0.004, -0.012)))
  skin('Blade • wedge', f.dark, 28, 6, (u, v) =>
    bridge(u, 0).add(V(0.079 * v, -0.021 - 0.022 * v, 0)),
  )
  // The three diagonals on the trailing flap continue through both surfaces.
  for (let i = 0; i < 3; i++) {
    const mark =
      (innerHalf: boolean): Surface =>
      (u, v) => {
        const t = 0.89 + i * 0.037 + u * 0.021 + (innerHalf ? 0.004 : -0.005) * v
        return addY((innerHalf ? inside : arch)(t, v), 0.002)
      }
    skin('Trailing stripes', f.carbon, 9, 10, mark(true))
    skin('Trailing stripes', f.carbon, 9, 12, mark(false), true)
  }
}

const deckFront = xyz([
  [0, -2.396, 0.086, 0],
  [0.47, -2.381, 0.081, 0.51],
  [0.688, -2.36, 0.078, 0.754],
  [0.902, -2.337, 0.079, 0.992],
  [0.966, -2.313, 0.08, 1.054],
  [1, -2.275, 0.081, 1.081],
])
const deck: Surface = (u, v) => {
  const p = deckFront(u)
  p.x = mix(p.x, -0.982 - 0.806 * smooth(0.614, 0.7, u), v)
  p.y +=
    0.018 * Math.sin(v * PI) * smooth(0.42, 0.72, u) * (1 - smooth(0.79, 0.95, u)) +
    0.009 * v -
    0.012 * smooth(0.48, 0.73, u) * v
  return p
}
function splitter({ skin, line, s }: PanelTools, f: Finish, print: T.Material) {
  skin('Carbon splitter', f.carbon, 100, 17, deck, true)
  skin('Carbon splitter underside', f.seal, 90, 4, (u, v) => addY(deck(u, v), -0.022))
  skin('Splitter • radiused nose', f.carbon, 88, 8, (u, v) =>
    deckFront(u).add(V(-0.004 * Math.sin(PI * v) + 0.017 * v ** 3, -0.022 * v, 0)),
  )
  skin('Splitter • outer face', f.dark, 16, 2, (u, v) => addY(deck(1, u), -0.022 * v))
  line('Splitter • fillet', f.dark, 0.0027, deckFront, 76)
  const rib: Surface = (u, v) => {
    const z = 0.696 + 0.064 * Math.sin(u * PI * 0.65)
    const p = V(-2.355 + 0.464 * u, 0.082 + 0.035 * u, z)
    return p.add(V(0.134 * v, (0.14 + 0.025 * u) * v, -0.047 * v))
  }
  skin('Splitter • vertical strake', f.carbon, 20, 4, rib)
  skin('Splitter • vertical strake edge', f.dark, 15, 4, (u, v) =>
    rib(u, 1).add(V(0, -0.003 * v, -0.019 * v)),
  )
  line('Winglet welt', f.carbon, 0.0038, (u) => rib(0, u), 20)
  skin('Splitter • rear stay', f.carbon, 12, 4, (u, v) => {
    const p = rib(1, u)
    return p.lerp(V(-1.928, 0.102 + 0.181 * u, 0.708), v)
  })
  // Let air and light pass through the black cooling vanes under the LEDs.
  const vane: Surface = (u, v) => {
    const p = V(-2.201 + 0.145 * v, 0.328 + 0.043 * v, 0.46 + 0.388 * u)
    p.z += 0.012 * v
    p.y += 0.026 * u - 0.025 * Math.sin(PI * v)
    return p
  }
  for (const k of [0.096, 0.664]) {
    skin('Cooling louvre • support', f.carbon, 8, 4, (u, v) => {
      const p = vane(k, 0.156 + 0.372 * u)
      const q = bridge(0.183 + 0.745 * k, 0.06 + 0.3 * u)
      return p.lerp(q, v)
    })
  }
  skin('Suspended plane', f.dark, 22, 8, vane, true)
  line('Cooling louvre', f.carbon, 0.007, (u) => vane(u, 0), 21)
  skin(
    'NO STEP',
    print,
    9,
    4,
    (u, v) => addY(deck(0.449 + (s > 0 ? u : 1 - u) * 0.145, 0.028 + v * 0.033), 0.004),
    true,
  )
  skin('Splitter strengthening plate', f.carbon, 20, 10, (u, v) =>
    deck(0.745 + 0.249 * u, 0.027 + v * 0.868).add(V(0, 0.005, 0)),
  )
}

function livery({ skin, line }: PanelTools, f: Finish, arancio: T.Group, corsa: T.Group) {
  const skirt = (u: number, v: number) =>
    deckFront(u).add(
      V(-0.012 - 0.062 * v * (1 - 0.67 * u), -0.003 + 0.009 * v ** 2, u ** 5 * 0.026 * v),
    )
  skin('Corsa • twin splitter', f.carbon, 82, 7, skirt, false, corsa)
  line('Corsa • lime edge', f.orange, 0.0055, (t) => skirt(t, 1), 58, corsa)
  line(
    'Arancio • blade edge',
    f.orange,
    0.0043,
    (t) => deckFront(t).add(V(-0.003, -0.004, 0)),
    57,
    arancio,
  )
  for (let i = 0; i < 2; i++) {
    const fin: Surface = (u, v) => {
      const p = cheek(0.091 + u * 0.852, 0.53 + 0.201 * i - 0.23 * u ** 2)
      const w = fade(u) ** 0.5
      return p.add(
        V(-0.021 * v * w, (0.005 + 0.042 * u) * v * w, 0.002 + (0.071 - 0.019 * i) * v * w),
      )
    }
    skin('Corsa • dive plane', f.carbon, 29, 4, fin, true, corsa)
    line('Corsa • end stripe', f.orange, 0.0022, (t) => fin(t, 1), 32, corsa)
  }
  for (const back of [true, false]) {
    const layer =
      (insideWing: boolean): Surface =>
      (u, v) => {
        const k = 0.11 + 0.828 * u
        const p = (insideWing ? inside : arch)(k, v)
        return p.add(V(0, 0.0023, insideWing ? -0.001 : 0.001))
      }
    const sheet = layer(back)
    const shoulderStripe: Surface = (u, v) => sheet(u, 0.09 + 0.164 * v)
    skin('Corsa • shoulder stripe', f.accent, 75, 6, shoulderStripe, !back, corsa)
    skin(
      'Corsa • flank flash',
      f.orange,
      76,
      5,
      (u, v) => sheet(u, 0.254 + 0.095 * v),
      !back,
      corsa,
    )
    skin(
      'Arancio • crest chevron',
      f.carbon,
      89,
      10,
      (u, v) => {
        const p = sheet(u, 0.016 + 0.204 * v * fade(u))
        return p
      },
      !back,
      arancio,
    )
    line('Arancio • border', f.orange, 0.0019, (t) => sheet(t, 0.232 * fade(t)), 78, arancio)
  }
}

function optics(
  g: T.Group,
  s: number,
  { skin, line }: PanelTools,
  f: Finish,
  black: T.Material,
  lens: T.Material,
  emitter: T.Material,
  glow: T.SpriteMaterial,
) {
  const lamps: T.Sprite[] = []
  function luminaire(name: string, rail: Rail, end: number, axis: T.Vector3, outward: T.Vector3) {
    const dir = (u: number) => {
      const tr = rail(Math.min(1, u + 0.0002))
        .sub(rail(Math.max(0, u - 0.0002)))
        .normalize()
      const width = axis.clone().addScaledVector(tr, -axis.dot(tr)).normalize()
      const normal = tr.cross(width).normalize()
      if (normal.dot(outward) < 0) normal.negate()
      return { width, normal }
    }
    const place = (u: number, v: number, h: number) => {
      const { width, normal } = dir(u)
      return rail(u).addScaledVector(width, v).addScaledVector(normal, h)
    }
    const strip =
      (width: number, h: number, limit: number, start = 0): Surface =>
      (u, v) => {
        const t = mix(start, limit, u)
        const k = 0.76 + 0.24 * Math.min(1, u * 12, (1 - u) * 12)
        return place(t, (v - 0.5) * width * k, h + 0.0039 * Math.sin(v * PI))
      }
    skin(name + ' • recessed bezel', black, 62, 9, strip(0.044, 0.0016, 1))
    for (const k of [-1, 1]) {
      line('Bezel rim', black, 0.0042, (t) => place(t, 0.02 * k, 0.002), 56)
      skin('Recess wall', f.dark, 44, 3, (u, v) => place(u, k * 0.022, mix(0.002, -0.021, v)))
    }
    skin(name + ' • sapphire lens', lens, 47, 9, strip(0.029, 0.005, end, 0.016))
    skin(name + ' • light guide', emitter, 52, 6, strip(0.0128, 0.0095, end - 0.012, 0.026))
    line('Diffuser core', emitter, 0.0038, (u) => place(mix(0.026, end - 0.012, u), 0, 0.011), 30)
    for (let i = 0; i < 4; i++) {
      const lamp = new T.Sprite(glow)
      lamp.position.copy(reflect(place(end * (0.092 + 0.236 * i), 0, 0.023), s))
      lamp.scale.set(0.204, 0.158, 1)
      lamp.name = 'LED bloom'
      lamps.push(lamp)
      g.add(lamp)
    }
  }
  luminaire('Upper arm', (t) => crest(0.79 * t), 0.375, V(0, 0, 1), V(-0.4, 0.9, 0))
  luminaire('Inner arm', (t) => arm(1 - t), 1, V(0, 1, 0), V(-1, 0.1, 0))
  luminaire('Lower arm', leading, 0.91, V(0, 0, 1), V(-1, -0.5, 0))
  const center = reflect(joint, s)
  oval(g, 'Three-way junction', black, center, 0.019, 0.024, 0.024, 18)
  oval(g, 'Daylight centre', lens, center.add(V(-0.016, 0, 0)), 0.012, 0.012, 0.012, 12)
  return lamps
}
export function createFront(body: T.Group, f: Finish) {
  const arancio = new T.Group(),
    corsa = new T.Group()
  arancio.name = 'Arancio • front'
  corsa.name = 'Corsa • front'
  arancio.userData.dynamic = corsa.userData.dynamic = true
  body.add(arancio, corsa)
  const black = mat(0x0c1118, 0.53, 0.215)
  black.name = 'Y • black chrome'
  const lens = mat(0x1291b0, 0.443, 0.166),
    emitter = mat(0x87f1fe, 0.202, 0.192)
  lens.name = 'Y • sapphire'
  emitter.name = 'Y • daytime LED'
  const print = mat(0xffffff, 0.04, 0.61)
  print.transparent = true
  print.depthWrite = false
  print.name = 'Splitter • caution stencil'
  print.map = tex(512, 128, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#cea55b'
    c.font = 'italic 900 76px Arial'
    c.fillText('NO STEP', 256, 64)
  })
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  const lamps = [-1, 1].flatMap((s) => {
    const tools = createPanelTools(body, s)
    fender(tools, f)
    splitter(tools, f, print)
    livery(tools, f, arancio, corsa)
    return optics(body, s, tools, f, black, lens, emitter, glow)
  })
  let mode: Style = 'plain'
  let last = [false, false, false]
  function lights(low: boolean, _brake = false, high = false, park = false) {
    last = [low, high, park]
    const tone = mode === 'arancio' ? 0xff5c13 : mode === 'corsa' ? 0xc2ff22 : 0x00ceff
    const white = mode === 'arancio' ? 0xffd0aa : mode === 'corsa' ? 0xe7ffad : 0x73eeff
    lens.color.setHex(tone).multiplyScalar(0.36)
    lens.emissive.setHex(tone)
    lens.emissiveIntensity = high ? 3.4 : low ? 2.6 : park ? 1.6 : 0.68
    emitter.color.setHex(white).multiplyScalar(0.47)
    emitter.emissive.setHex(white)
    emitter.emissiveIntensity = high ? 12 : low ? 8.84 : park ? 5.61 : 2.82
    glow.color.setHex(tone)
    glow.opacity = high ? 0.6 : low ? 0.397 : park ? 0.248 : 0.102
    for (const lamp of lamps) lamp.visible = true
  }
  function setStyle(style: Style) {
    mode = style
    arancio.visible = style === 'arancio'
    corsa.visible = style === 'corsa'
    lights(last[0], false, last[1], last[2])
  }
  setStyle('plain')
  return { setStyle, lights }
}
