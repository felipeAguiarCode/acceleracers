import * as T from 'three'
import { V, XYZ, Finish, spline, patch, mat, oval, tex, mix, sweep, PI, smooth } from './geometry'
import { group, facets, label, ribbon } from './surfaces'
import type { Style } from './car'
const lip = [
  [0.33, 0.49, 0.652, 0.47, 0.757],
  [0.595, 0.637, 0.651, 0.509, 0.868],
  [0.919, 0.803, 0.657, 0.538, 0.995],
  [1.182, 0.901, 0.661, 0.734, 1.046],
  [1.449, 0.948, 0.676, 0.832, 1.057],
  [1.701, 0.935, 0.687, 0.814, 1.054],
  [2.01, 0.843, 0.672, 0.672, 1.022],
]
function lower(x: number) {
  if (x < 1.047) return 0.481 + 0.095 * (x - 0.33)
  if (x < 1.087) return mix(0.549, 0.594, (x - 1.047) / 0.04)
  if (x > 1.812) return mix(0.68, 0.835, (x - 1.812) / 0.198)
  return 0.398 + Math.sqrt(Math.max(0, 0.44 ** 2 - (x - 1.47) ** 2))
}
function getPanel(s: number, x: number, t: number) {
  const y = spline(lip, x, 1),
    a = spline(lip, x, 2),
    z = spline(lip, x, 4)
  const h = lower(x)
  const w = smooth(0.32, 1.18, x)
  const arc = [
    [0, a, y - 0.037 * w],
    [0.19, mix(a, z, 0.27), y - 0.008 * w],
    [0.45, mix(a, z, 0.607), y + 0.005 * w],
    [0.655, mix(a, z, 0.85), mix(y, h, 0.18)],
    [0.827, mix(a, z, 0.97), mix(y, h, 0.48)],
    [1, z, h],
  ]
  return V(x, spline(arc, t, 2), s * spline(arc, t, 1))
}
export function rearPods(body: T.Group, f: Finish, s: number) {
  const { panel, beam, point, quad } = facets(body, s)
  const foot = group(body, 'Sill • graphics', true)
  const race = group(body, 'Squadra • blade', true)
  const sport = group(body, 'Arancio • blade', true)
  const pod = (u: number, t: number) => getPanel(s, mix(0.33, 2.01, u), t)
  patch(body, 'Rear haunch', f.paint, 136, 29, pod, s > 0)
  for (const t of [0, 1]) {
    const sub = (u: number, v: number) =>
      pod(u, t).add(V(0, -0.014 * v, (t ? -1 : 1) * s * 0.01 * v))
    patch(body, 'Folded hem', f.paint, 133, 3, sub)
    sweep(body, 'Trailing bead', f.paint, 0.0025, (u) => pod(u, t), 132)
  }
  patch(
    body,
    'Arch return',
    f.dark,
    144,
    13,
    (u, v) => pod(u, 1 - 0.99 * v).add(V(0, -0.017, -s * 0.004)),
    s < 0,
  )
  patch(body, 'Inboard skin', f.carbon, 84, 7, (u, v) => {
    const p = pod(u, 0)
    return p.lerp(V(p.x, 0.23 + smooth(0.8, 1, p.x) * 0.12, s * 0.666), v)
  })
  patch(body, 'Cap', f.paint, 5, 18, (u, v) => pod(1, v).add(V(-0.07 * u, -0.087 * u, 0)))
  patch(body, 'Arc', f.seal, 96, 9, (u, v) => {
    const a = mix(0.51, 2.93, u)
    return V(1.47 + 0.428 * Math.cos(a), 0.399 + 0.428 * Math.sin(a), s * (0.674 + 0.371 * v))
  })
  // The outer flank is made of a small number of distinct creases.
  const a: XYZ = [0.332, 0.49, 0.757],
    b: XYZ = [1.049, 0.549, 1.029],
    c: XYZ = [0.93, 0.204, 1.034],
    d: XYZ = [0.71, 0.192, 0.908]
  panel(f.carbon, [a, b, c, d], 0.002)
  patch(body, 'Anodised flank', f.dark, 19, 7, (u, v) =>
    point(a)
      .lerp(point(b), u)
      .lerp(point(d).lerp(point(c), u), v),
  )
  patch(body, 'Pod fascia', f.carbon, 52, 4, (u, v) =>
    pod(u * 0.44, 1).lerp(point(a).lerp(point(b), u), v),
  )
  panel(f.dark, [b, [1.048, 0.295, 1.03], [1.117, 0.12, 1.038], c])
  panel(f.dark, [a, d, [0.153, 0.24, 0.796], [-0.105, 0.33, 0.648]])
  // Most of the central volume is open air. The front face of each duct is perforated.
  const vent = mat(0x545961, 0.5, 0.36)
  vent.map = tex(768, 384, (c) => {
    c.fillStyle = '#454a4d'
    c.fillRect(0, 0, 768, 384)
    for (let i = 0; i < 57; i++)
      for (let j = 0; j < 38; j++) {
        c.fillStyle = '#0a0b0e'
        c.beginPath()
        const x = i * 14 + (j % 2) * 7,
          y = j * 11
        for (let k = 0; k < 6; k++)
          c.lineTo(x + 6.2 * Math.sin((k * PI) / 3), y + 5.78 * Math.cos((k * PI) / 3))
        c.fill()
        c.fillStyle = '#9d9fa1'
        c.fillRect(x - 3, y + 5, 6, 1)
      }
  })
  const o: XYZ = [-0.09, 0.325, 0.743],
    q: XYZ = [0.081, 0.209, 0.84]
  quad(vent, o, a, d, q)
  for (const [p, r] of [
    [o, a],
    [a, d],
    [d, q],
    [q, o],
  ])
    beam(f.carbon, p, r, 0.009)
  const u: XYZ = [1.24, 0.068, 0.979],
    t: XYZ = [0.91, 0.083, 1.061],
    w: XYZ = [-0.14, 0.126, 0.788]
  panel(f.carbon, [w, [0.719, 0.071, 0.89], t, u, [1.176, 0.069, 0.634], [0.16, 0.089, 0.491]])
  panel(f.dark, [q, d, t, [0.201, 0.116, 0.844]])
  panel(f.carbon, [d, c, t])
  panel(f.dark, [c, [1.117, 0.12, 1.038], t])
  // End plates and tricolore on the lateral side of each engine support.
  for (const base of [1.042, 1.41]) {
    const y = 0.515 + (base - 1) * 0.31
    quad(
      f.carbon,
      [base - 0.079, y, 0.445],
      [base + 0.09, y, 0.43],
      [base + 0.17, y - 0.043, 0.708],
      [base + 0.006, y - 0.033, 0.71],
    )
    for (const u of [0.59, 0.65])
      oval(
        body,
        'Titanium fastener',
        f.accent,
        point([base + 0.026, y - 0.014, u]),
        0.014,
        0.007,
        0.014,
        14,
      )
  }
  const paint = label('63 • Centro Stile', 768, 312, (ctx) => {
    ctx.lineCap = 'square'
    ctx.lineJoin = 'bevel'
    ctx.translate(93, 17)
    ctx.transform(1, 0, -0.343, 1, 0, 0)
    ctx.lineWidth = 10
    ctx.strokeStyle = '#f0f1ef'
    ctx.beginPath()
    const coords = [
      [299, 25],
      [53, 25],
      [44, 37],
      [44, 202],
      [54, 211],
      [287, 211],
      [295, 203],
      [295, 98],
      [121, 98],
      [121, 76],
      [299, 76],
      [299, 25],
    ]
    const holes = [
      [121, 137],
      [222, 137],
      [222, 164],
      [121, 164],
      [121, 137],
    ]
    const three = [
      [329, 25],
      [552, 25],
      [572, 42],
      [572, 193],
      [553, 211],
      [317, 211],
      [317, 165],
      [501, 165],
      [501, 138],
      [385, 138],
      [385, 98],
      [501, 98],
      [501, 77],
      [329, 77],
      [329, 25],
    ]
    for (const arr of [coords, holes, three]) {
      ctx.moveTo(...(arr[0] as [number, number]))
      for (const p of arr) ctx.lineTo(p[0], p[1])
    }
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.font = 'bold italic 31px Arial'
    ctx.fillText('CENTRO STILE', 430, 286)
  })
  // Numerals sit just outside the ruled dark side panel.
  const mark = (u: number, v: number) => {
    const t = (1 - v) * 0.638 + 0.153
    const left = point(a).lerp(point(d), t),
      right = point(b).lerp(point(c), t)
    const x = mix(0.621, 0.945, s === 1 ? u : 1 - u)
    return left.lerp(right, (x - left.x) / (right.x - left.x)).add(V(0, 0.001, s * 0.008))
  }
  patch(foot, '63', paint, 15, 11, mark)
  const af = facets(sport, s)
  const rf = facets(race, s)
  const red = mat(0xce141b),
    white = mat(0xf0eee4),
    green = mat(0x03a05a)
  for (const [j, m] of [green, white, red].entries()) {
    const x = (u: number) => 0.641 + 0.053 * u + 0.054 * j
    patch(body, 'Tricolore', m, 5, 2, (u, v) =>
      getPanel(s, x(u) - 0.017 * v, 0.37 + 0.138 * v).add(V(0, 0.003, 0.003 * s)),
    )
  }
  for (const [i, g] of [sport, race].entries()) {
    const strip = (u: number, v: number) => getPanel(s, mix(0.426, 1.96, u), v)
    ribbon(
      g,
      f.accent,
      strip,
      (u) => 0.078 + 0.1 * u,
      (u) => 0.27 + 0.16 * u,
      0.003,
      s,
    )
    ribbon(
      g,
      f.orange,
      strip,
      (u) => 0.298 + 0.16 * u,
      (u) => 0.323 + 0.16 * u,
      0.004,
      s,
    )
    if (i)
      for (let k = 0; k < 3; k++) {
        patch(race, 'Scuderia', k === 2 ? f.orange : f.dark, 8, 14, (u, v) =>
          getPanel(s, 1.555 + 0.066 * k + 0.039 * u + 0.08 * v, 0.46 + 0.44 * v).add(
            V(0, 0.004, v * s * 0.004),
          ),
        )
      }
  }
  af.panel(f.carbon, [q, d, [0.695, 0.232, 1.054], [0.115, 0.264, 0.872]])
  for (let i = 0; i < 2; i++) {
    const y = 0.205 + i * 0.082
    rf.panel(
      f.carbon,
      [
        [0.134, y, 0.845],
        [0.678, y, 0.931],
        [0.704, y + 0.024, 1.062],
        [0.116, y + 0.012, 0.957],
      ],
      0.002,
    )
    rf.beam(f.orange, [0.704, y + 0.024, 1.062], [0.116, y + 0.012, 0.957], 0.0034)
  }
  return (mode: Style) => {
    race.visible = mode === 'corsa'
    sport.visible = mode === 'arancio'
    paint.color.setHex(mode === 'plain' ? 0xe6af82 : mode === 'arancio' ? 0xff7215 : 0xc6ff12)
  }
}
