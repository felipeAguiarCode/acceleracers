import * as T from 'three'
import {
  V,
  PI,
  mix,
  spline,
  smooth,
  sweep,
  patch,
  mat,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { facets, group, label, hinge } from './surfaces'
import { mazdaType } from './badge'
import { rearSeam } from './profile'
import type { Style } from './car'

function stopLamps(g: T.Group, f: Finish) {
  const rim = mat(0x530004, 0.54, 0.28),
    ruby = mat(0xb70511, 0.29, 0.21),
    led = mat(0xff2205, 0.22, 0.13)
  ruby.emissive.setHex(0xf4080a)
  led.emissive.setHex(0xff1b09)
  const halo = new T.MeshBasicMaterial({
    color: 0xff0902,
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  function blade(fn: (u: number) => T.Vector3, r: number, n: number) {
    sweep(g, 'Lamp • seal', f.seal, r * 1.14, fn, 28)
    const offset = (t: number, x: number) => fn(t).add(V(x * r, 0, 0))
    sweep(g, 'Lamp • bezel', rim, r, (t) => offset(t, 0.56), 28)
    sweep(g, 'Lamp • ruby glass', ruby, r * 0.78, (t) => offset(t, 0.91), 28)
    sweep(g, 'Light pipe', led, r * 0.32, (t) => offset(t, 1.49), 28)
    for (let i = 0; i < n; i++)
      sweep(g, 'LED', led, r * 0.34, (t) => offset((i + 0.16 + 0.68 * t) / n, 1.69), 3)
    patch(g, 'Luminous falloff', halo, 2, 18, (u, v) =>
      offset(v, 2.16).add(V(0, 0, (u - 0.5) * 0.41)),
    )
  }
  const lights = (low: boolean, brake: boolean, high: boolean, park: boolean) => {
    const intensity = brake ? 1 : low || high || park ? 0.41 : 0.075
    led.emissiveIntensity = 5.5 * intensity
    ruby.emissiveIntensity = 3.25 * intensity
    halo.opacity = Math.min(1, 2.26 * intensity)
  }
  return { blade, lights }
}

// Carry the centre stripes and the Renown stitching through the rear panel joint.
function tailArt(f: Finish) {
  const panel = f.paint.clone()
  const green = tex(384, 1536, (c) => {
    c.fillStyle = '#ff4905'
    c.fillRect(0, 0, 384, 1536)
    c.beginPath()
    c.moveTo(0, 0.379 * 1536)
    c.lineTo(61, 0.413 * 1536)
    c.lineTo(384, 0.378 * 1536)
    c.lineTo(384, 0)
    c.lineTo(0, 0)
    c.closePath()
    c.fillStyle = '#007748'
    c.fill()
    c.beginPath()
    c.moveTo(0, 0.379 * 1536)
    c.lineTo(61, 0.413 * 1536)
    c.lineTo(384, 0.378 * 1536)
    c.setLineDash([66, 32])
    c.strokeStyle = '#fff'
    c.lineWidth = 13
    c.stroke()
  })
  const red = tex(256, 1536, (c) => {
    c.fillStyle = '#b60421'
    c.fillRect(0, 0, 256, 1536)
    c.fillStyle = '#15161b'
    c.fillRect(0, 1536 * 0.973, 256, 1536 * 0.027)
    c.fillRect(0, 1536 * 0.902, 256, 1536 * 0.052)
    c.fillStyle = '#f5c778'
    c.fillRect(0, 1536 * 0.883, 256, 1536 * 0.008)
  })
  const set = (style: Style) => {
    panel.copy(f.paint)
    panel.name = 'Tail • ' + style
    panel.map = style === 'renown' ? green : style === 'soul' ? red : null
    if (panel.map) panel.color.setHex(0xffffff)
    panel.needsUpdate = true
  }
  return { panel, set }
}

// The upper surface ends in an exposed double skin with structural ribs.
function aft(
  g: T.Group,
  f: Finish,
  s: number,
  lamps: ReturnType<typeof stopLamps>,
  art: T.Material,
) {
  const { quad, panel, beam } = facets(g, s)
  const edge = [
    [0, 0.355, 0, 2.113],
    [0.15, 0.351, 0.181, 2.12],
    [0.44, 0.344, 0.53, 2.121],
    [0.62, 0.333, 0.724, 2.117],
    [0.77, 0.311, 0.874, 2.094],
    [0.832, 0.355, 0.921, 2.038],
    [0.882, 0.31, 0.973, 1.992],
    [1, 0.221, 1.012, 1.982],
  ]
  const lip = (t: number) => V(spline(edge, t, 3), spline(edge, t), s * spline(edge, t, 2))
  const skin = (u: number, t: number) => {
    const a = rearSeam(t, s),
      b = lip(t)
    const hump = Math.sin(PI * u)
    return a
      .lerp(b, u)
      .add(
        V(
          0.011 * hump,
          0.042 * hump * (1 - u) -
            0.042 * hump * smooth(0.31, 0.54, t) * (1 - smooth(0.54, 0.736, t)),
          s * 0.006 * hump,
        ),
      )
  }
  patch(g, 'Haunch • closing surface', art, 17, 76, skin)
  const inset = (u: number, t: number) => skin(u, t).add(V(-0.01, -0.008, 0))
  patch(g, 'Haunch • rolled lip', f.paint, 76, 3, (t, v) => lip(t).lerp(inset(1, t), v))
  const low = (t: number) =>
    lip(t).add(
      V(-0.008, -0.012 - 0.034 * smooth(0.022, 0.048, t) * (1 - smooth(0.45, 0.591, t)), 0),
    )
  patch(g, 'Tail • lower lip', f.paint, 68, 4, (t, v) => low(t).add(V(-0.028 * v, -0.008 * v, 0)))
  patch(g, 'Tail • cavity', f.dark, 68, 2, (t, v) =>
    low(t)
      .lerp(inset(1, t), v)
      .add(V(-0.03, 0, 0)),
  )
  patch(g, 'Tail • inner skin', f.dark, 68, 3, (t, v) =>
    low(t).lerp(V(1.902, 0.269, s * Math.abs(low(t).z)), v),
  )
  for (let i = 0; i < 6; i++) {
    const t = 0.073 + 0.075 * i,
      a = low(t),
      b = inset(1, t)
    beam(f.chrome, [a.x, a.y, Math.abs(a.z)], [b.x - 0.006, b.y, Math.abs(b.z) - 0.012], 0.0055)
    patch(g, 'Tail • bridges', f.paint, 2, 2, (u, v) =>
      a
        .clone()
        .lerp(b, v)
        .add(V(-0.004 - u * 0.042, 0, -s * 0.012 * v)),
    )
  }
  const slash = (u: number, v: number) =>
    skin(u * 0.837, 0.54 - 0.18 * u * (0.53 + 0.47 * u) + (v - 0.5) * (0.059 - 0.047 * u)).add(
      V(0.002, 0.002, s * 0.001),
    )
  patch(g, 'Haunch • tunnel flare', f.carbon, 18, 7, slash)
  sweep(g, 'Haunch • edge', f.accent, 0.002, (t) => slash(t, 1), 16)
  patch(g, 'Haunch • dart', f.dark, 14, 2, (u, v) =>
    skin(0.13 + u * 0.223, 0.568 + 0.112 * u + v * 0.007 * Math.sin(PI * u)).add(
      V(0.002, 0.002, 0),
    ),
  )
  const lightPath = (u: number) => skin(0.975 - 0.853 * u, 0.766 + 0.006 * u)
  lamps.blade(lightPath, 0.014, 33)
  const shoulder = (u: number, v: number) => {
    const a = skin(u, 1),
      b = V(1.905 + 0.233 * u, 0.169 - 0.035 * u, s * (1.034 - 0.113 * u * u))
    return a.lerp(b, v).add(V(0.016 * Math.sin(PI * v) * u, 0, s * 0.01 * Math.sin(PI * v) * u))
  }
  patch(g, 'Tail • return', f.paint, 24, 7, shoulder)
  const end = (u: number) => shoulder(u, 1)
  patch(g, 'Tail • sill', f.paint, 22, 5, (u, v) =>
    end(u).lerp(V(1.905 + 0.233 * u, 0.088 + 0.016 * u, s * (1.034 - 0.126 * u * u)), v),
  )
  patch(g, 'Fender • cove', f.paint, 12, 4, (u, v) =>
    shoulder(1, u).lerp(V(1.996 + 0.129 * u, 0.179 - 0.043 * u, s * 0.875), v),
  )
  patch(g, 'Cove • side closeout', f.paint, 10, 4, (u, v) =>
    V(1.996 + 0.129 * u, 0.179 - 0.043 * u, s * 0.875).lerp(
      V(1.996 + 0.129 * u, 0.191 - 0.027 * u, s * (0.919 - 0.042 * u)),
      v,
    ),
  )
  const edgeBand = (u: number, v: number) =>
    skin(u * 0.74, 0.81 - 0.003 * u + 0.015 * v).add(V(0.002, 0.002, 0.001 * s))
  for (let i = 0; i < 5; i++)
    patch(g, 'Haunch • tally', i < 3 ? f.orange : f.accent, 3, 2, (u, v) =>
      edgeBand((i + 0.833 * u) / 5, v),
    )
  panel(f.seal, [
    [1.902, 0.119, 0.968],
    [1.903, 0.479, 0.899],
    [1.903, 0.35, 0.024],
    [1.903, 0.121, 0.001],
  ])
  quad(
    f.dark,
    [1.905, 0.303, 0.912],
    [2.112, 0.302, 0.916],
    [2.119, 0.193, 0.849],
    [1.905, 0.186, 0.831],
  )
}

function diffuser(g: T.Group, f: Finish, s: number) {
  const { panel, quad } = facets(g, s)
  const base = (u: number, t: number) => {
    const z = t * (1.034 - 0.126 * u * u),
      dz = smooth(0.46, 0.61, z)
    return V(1.905 + 0.233 * u, 0.088 + 0.016 * u + 0.021 * u * (1 - dz), s * z)
  }
  patch(g, 'Venturi • floor', f.carbon, 17, 47, base)
  patch(g, 'Venturi • back', f.dark, 1, 3, (u, v) => V(1.915, 0.069 + 0.029 * u, 0.545 * s * v))
  patch(g, 'Venturi • base', f.seal, 4, 3, (u, v) =>
    V(1.915 + 0.199 * u, 0.069 + 0.002 * u, 0.499 * s * v),
  )
  patch(g, 'Tunnel • far bulkhead', f.seal, 1, 3, (u, v) =>
    V(1.901, 0.096 + 0.24 * u, 0.973 * s * v),
  )
  patch(g, 'Tunnel • side', f.dark, 3, 3, (u, v) =>
    V(1.9 + 0.173 * u, 0.145 + 0.157 * v, (0.933 - 0.038 * u) * s),
  )
  const cove = (u: number, t: number) =>
    base(u, t).add(V(0.006 * u, 0.026 + 0.021 * smooth(0.79, 0.97, t), 0))
  patch(g, 'Venturi • shelf', f.paint, 13, 42, cove)
  patch(g, 'Venturi • trailing edge', f.carbon, 48, 4, (t, v) => base(1, t).lerp(cove(1, t), v))
  patch(g, 'Venturi • painted lip', f.paint, 48, 3, (t, v) =>
    cove(1, t).add(V(0.001, -0.008 * v, 0)),
  )
  for (const z of [0.071, 0.175, 0.288, 0.397, 0.496]) {
    panel(
      f.carbon,
      [
        [1.665, 0.094, z],
        [2.138, 0.122, z],
        [2.135, 0.079, z],
        [2.12, 0.071, z],
        [1.659, 0.068, z],
      ],
      0.0018,
    )
  }
  patch(g, 'Diffuser • side support', f.dark, 10, 4, (u, v) =>
    cove(u, 0.907).lerp(V(1.916 + 0.203 * u, 0.197, s * 0.824), v),
  )
  const lip = (v: number) =>
    V(2.144 - 0.02 * v * v, 0.198 + 0.013 * Math.pow(v * 2 - 1, 8), s * (0.023 + 0.829 * v))
  const lower = (u: number, v: number) => V(1.905, 0.178, s * (0.009 + v * 0.883)).lerp(lip(v), u)
  patch(g, 'Channels • floor', f.dark, 12, 32, lower)
  patch(g, 'Channels • rim', f.carbon, 32, 3, (v, t) => lip(v).add(V(-0.002 * t, -0.013 * t, 0)))
  patch(g, 'Channels • cavity', f.dark, 32, 3, (v, t) =>
    lip(v)
      .add(V(-0.002, -0.013, 0))
      .lerp(cove(0.04, v * 0.842), t),
  )
  quad(
    f.carbon,
    [1.746, 0.077, 0.976],
    [1.905, 0.088, 1.034],
    [2.124, 0.103, 0.907],
    [2.071, 0.119, 0.94],
  )
  quad(
    f.carbon,
    [1.905, 0.086, 0.946],
    [1.9, 0.167, 1.028],
    [2.1, 0.145, 0.957],
    [2.124, 0.103, 0.908],
  )
  panel(
    f.chrome,
    [
      [1.916, 0.183, 0.557],
      [2.109, 0.198, 0.568],
      [2.103, 0.297, 0.511],
      [1.95, 0.341, 0.501],
    ],
    0.001,
  )
  sweep(g, 'Shelf • joint', f.dark, 0.0014, (t) => cove(t, 0.645).add(V(0, 0.001, 0)), 11)
}

// Centreline fin and rotary exhaust with a Reuleaux-like tip.
function keel(g: T.Group, f: Finish, lamps: ReturnType<typeof stopLamps>) {
  for (const s of [-1, 1]) {
    const { panel, beam } = facets(g, s)
    panel(
      f.carbon,
      [
        [1.49, 0.994, 0.012],
        [1.581, 0.992, 0.012],
        [1.595, 0.879, 0.012],
        [2.141, 0.842, 0.012],
        [2.148, 0.185, 0.012],
        [1.905, 0.179, 0.012],
        [1.905, 0.581, 0.012],
        [1.49, 0.638, 0.012],
      ],
      0.003,
    )
    panel(
      f.dark,
      [
        [1.543, 0.782, 0.015],
        [2.129, 0.833, 0.015],
        [2.129, 0.495, 0.015],
      ],
      0.001,
    )
    beam(f.orange, [1.49, 0.994, 0.012], [1.581, 0.992, 0.012], 0.0025)
    beam(f.carbon, [1.583, 0.865, 0.011], [2.152, 0.844, 0.01], 0.008)
    panel(f.carbon, [
      [1.89, 0.205, 0.011],
      [2.158, 0.196, 0.011],
      [2.136, 0.286, 0.011],
      [1.898, 0.391, 0.011],
    ])
  }
  patch(g, 'Fin • crown', f.carbon, 2, 2, (u, v) =>
    V(1.49 + 0.091 * u, 0.994 - 0.002 * u, 0.012 - 0.024 * v),
  )
  patch(g, 'Fin • edge', f.carbon, 2, 2, (u, v) =>
    V(1.581 + 0.014 * u, 0.992 - 0.113 * u, 0.012 - 0.024 * v),
  )
  patch(g, 'Fin • back', f.carbon, 2, 2, (u, v) =>
    V(2.148 - 0.007 * u, 0.185 + 0.657 * u, 0.012 - 0.024 * v),
  )
  lamps.blade((t) => V(2.147 - 0.006 * t, 0.362 + 0.408 * t, 0), 0.011, 41)
  const rotor = (t: number, d: number, x: number) => {
    const a = 2 * PI * t,
      r = d * (1 + 0.132 * Math.cos(3 * a))
    return V(x, 0.19 + r * Math.cos(a), r * Math.sin(a))
  }
  const steel = mat(0x9c9489, 0.88, 0.282)
  patch(g, 'Exhaust • tip', steel, 54, 3, (u, v) => rotor(u, 0.044 - 0.003 * v, 2.171 - 0.032 * v))
  patch(g, 'Exhaust • rim', f.chrome, 54, 2, (u, v) => rotor(u, 0.044 - 0.006 * v, 2.172))
  patch(g, 'Exhaust • lining', steel, 54, 3, (u, v) => rotor(u, 0.038, 2.172 - 0.026 * v))
  patch(g, 'Exhaust • baffle', f.seal, 54, 2, (u, v) => rotor(u, 0.038 * v, 2.151))
}

function typography() {
  const plate = label('LM55 • stencil', 512, 512, (c) => {
    c.fillStyle = '#77797f'
    c.textAlign = 'center'
    c.font = 'italic 900 308px Arial'
    c.fillText('55', 238, 301)
  })
  const logo = mazdaType()
  logo.name = 'Wing • wordmark'
  logo.color.setHex(0x77797f)
  return { plate, logo }
}
function wing(
  g: T.Group,
  carrier: T.Group,
  renown: T.Group,
  soul: T.Group,
  f: Finish,
  signs: ReturnType<typeof typography>,
) {
  // Inverted mainplane with a thin carbon trailing edge.
  const foil = (u: number, v: number, side: number) => {
    const z = (v * 2 - 1) * 0.87,
      tip = Math.pow(z / 0.87, 6)
    const y = 0.839 - 0.025 * Math.sin(u * PI) + 0.01 * u
    const thickness = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * (0.016 - 0.006 * u) + 0.0025
    return V(1.839 + 0.295 * u + 0.012 * tip, y + 0.005 * tip + side * thickness, z)
  }
  for (const s of [-1, 1]) {
    patch(carrier, 'Wing • foil', f.carbon, 36, 20, (u, v) => foil(u, v, s))
    patch(carrier, 'Wing • edge', f.carbon, 22, 2, (u, v) => foil((1 + s) * 0.5, u, 2 * v - 1))
    const border = (u: number) => foil(u, (1 + s) * 0.5, 1)
    sweep(carrier, 'Wing • edge blade', f.dark, 0.005, border, 26)
    const { beam, panel } = facets(carrier, s)
    beam(f.carbon, [1.901, 0.78, 0.011], [1.922, 0.823, 0.183], 0.012, 0.007)
    beam(f.carbon, [2.056, 0.788, 0.013], [2.099, 0.824, 0.111], 0.014, 0.009)
    panel(f.carbon, [
      [1.882, 0.78, 0.01],
      [1.923, 0.82, 0.01],
      [2.128, 0.835, 0.01],
      [2.136, 0.782, 0.01],
    ])
    panel(f.carbon, [
      [1.9, 0.727, 0.016],
      [1.901, 0.804, 0.016],
      [2.097, 0.824, 0.016],
      [2.113, 0.763, 0.016],
    ])
    const plate = (u: number, v: number, depth = 0) => {
      const rows = [
        [0, 0.197, 0.834, 1.916, 2.119],
        [0.062, 0.207, 0.88, 1.891, 2.151],
        [0.121, 0.239, 0.922, 1.879, 2.16],
        [0.347, 0.403, 0.954, 1.833, 2.186],
        [0.535, 0.566, 0.956, 1.827, 2.185],
        [0.702, 0.704, 0.925, 1.834, 2.179],
        [0.876, 0.814, 0.876, 1.834, 2.171],
        [1, 0.91, 0.791, 1.814, 2.16],
      ]
      return V(
        mix(spline(rows, v, 3), spline(rows, v, 4), u),
        spline(rows, v),
        s * (spline(rows, v, 2) + 0.006 * Math.sin(PI * u) + depth),
      )
    }
    // Overlapping segments keep the upper tabs connected through the full travel.
    const shield = (parent: T.Group, lo: number, hi: number, d: number) => {
      for (const depth of [d, d - 0.009])
        patch(parent, 'Wing • curved endplate', f.carbon, 10, 29, (u, v) =>
          plate(u, mix(lo, hi, v), depth),
        )
      for (const edge of [0, 1]) {
        patch(parent, 'Wing • bevel', f.carbon, 26, 3, (v, t) =>
          plate(edge, mix(lo, hi, v), d - 0.009 * t),
        )
        patch(parent, 'Wing • lip', f.carbon, 12, 3, (u, t) =>
          plate(u, mix(lo, hi, edge), d - 0.009 * t),
        )
      }
    }
    shield(g, 0, 0.85, -0.01)
    shield(carrier, 0.568, 1, 0)
    sweep(carrier, 'Endplate • leading cap', f.carbon, 0.0055, (u) => plate(u, 1, -0.004), 19)
    patch(carrier, 'Wing • top return', f.carbon, 11, 5, (u, v) =>
      plate(0.589 * u + 0.28, 1, -0.001).add(V(0.011 * v, 0.005 * v, -0.099 * s * v)),
    )
    patch(carrier, 'Wing • inscription', signs.plate, 7, 19, (u, v) =>
      plate(0.137 + 0.787 * (s > 0 ? u : 1 - u), 0.588 + 0.34 * v, 0.0018),
    )
    patch(carrier, 'Endplate • Mazda', signs.logo, 6, 5, (u, v) =>
      plate(0.177 + 0.707 * (s > 0 ? u : 1 - u), 0.64 + 0.058 * v, 0.0019),
    )
    for (const u of [0.113, 0.82]) {
      const p = plate(u, 0.954, 0.001)
      beam(f.chrome, [p.x, p.y, Math.abs(p.z)], [p.x, p.y + 0.003, Math.abs(p.z) + 0.003], 0.0042)
    }
    const { panel: fin } = facets(soul, s)
    for (const z of [0.653, 0.764]) {
      fin(
        f.carbon,
        [
          [1.863, 0.841, z],
          [1.95, 0.873, z],
          [2.04, 0.9, z],
          [2.153, 0.911, z],
          [2.123, 0.844, z],
          [1.956, 0.815, z],
        ],
        0.0028,
      )
      fin(f.orange, [
        [1.946, 0.877, z + 0.001],
        [2.04, 0.904, z + 0.001],
        [2.153, 0.912, z + 0.001],
        [2.141, 0.905, z + 0.001],
        [2.041, 0.898, z + 0.001],
      ])
    }
    const { beam: strut } = facets(renown, s)
    for (const z of [0.328, 0.72]) strut(f.dark, [2.079, 0.837, z], [2.161, 0.871, z], 0.007)
  }
  patch(carrier, 'Wing • Mazda', signs.logo, 30, 32, (u, v) =>
    foil(0.855 - 0.686 * v, 0.89 - 0.78 * u, 1).add(V(0, 0.0014, 0)),
  )
  const flap = (u: number, v: number) =>
    V(2.096 + 0.102 * u, 0.855 + 0.043 * u * u, (v * 2 - 1) * 0.811)
  patch(renown, 'Renown • flap', f.accent, 13, 20, flap)
  sweep(renown, 'Renown • Gurney', f.orange, 0.004, (u) => flap(1, u), 19)
  sweep(renown, 'Renown • lip', f.accent, 0.003, (u) => flap(0, u), 19)
}

export function createTail(body: T.Group, car: T.Group, f: Finish) {
  const g = group(body, 'LM55 • rear bodywork')
  const { axis, skin } = hinge(car, 'ActiveSpoiler', 1.968, 0.829)
  const renown = group(skin, 'RenownFlap', true),
    soul = group(skin, 'SoulFins', true)
  const lamps = stopLamps(g, f),
    art = tailArt(f)
  for (const s of [-1, 1]) {
    aft(g, f, s, lamps, art.panel)
    diffuser(g, f, s)
  }
  keel(g, f, lamps)
  wing(g, skin, renown, soul, f, typography())
  const raiseSpoiler = (t: number) => {
    axis.position.y = 0.829 + 0.07 * t
    axis.rotation.z = 0.066 * t
  }
  let equipped = true,
    style: Style = 'plain'
  function setVane(installed: boolean) {
    equipped = installed
    renown.visible = equipped && style === 'renown'
    soul.visible = equipped && style === 'soul'
  }
  function setStyle(next: Style) {
    style = next
    art.set(next)
    setVane(equipped)
  }
  setStyle('plain')
  raiseSpoiler(0)
  lamps.lights(false, false, false, false)
  return { lights: lamps.lights, raiseSpoiler, setVane, setStyle }
}
