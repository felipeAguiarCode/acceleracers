import * as T from 'three'
import { V, PI, Finish, patch, mat, mix, spline, clamp, smooth, bell, sweep } from './geometry'
import { group, facets, label } from './surfaces'
import type { Style } from './car'

// Top of spine, inner shoulder Z & Y, overhang, height at outside edge.
// The painted pods are completely independent of the central teardrop.
const bow = [
  [-2.17, 0.15, 0.985, 0.138, 1.025, 0.12],
  [-2.105, 0.298, 0.937, 0.255, 1.078, 0.107],
  [-1.97, 0.532, 0.856, 0.462, 1.117, 0.112],
  [-1.87, 0.644, 0.795, 0.537, 1.125, 0.201],
  [-1.761, 0.723, 0.736, 0.604, 1.122, 0.414],
  [-1.582, 0.8, 0.685, 0.666, 1.119, 0.656],
  [-1.45, 0.813, 0.659, 0.675, 1.118, 0.676],
  [-1.308, 0.806, 0.619, 0.693, 1.118, 0.619],
  [-1.132, 0.765, 0.568, 0.712, 1.117, 0.344],
  [-1.078, 0.742, 0.549, 0.701, 1.11, 0.247],
  [-0.997, 0.698, 0.562, 0.67, 1.087, 0.306],
  [-0.924, 0.646, 0.633, 0.627, 1.039, 0.378],
  [-0.848, 0.59, 0.691, 0.583, 0.94, 0.485],
  [-0.814, 0.567, 0.736, 0.563, 0.82, 0.552],
]
const stern = [
  [0.155, 0.105, 0.904, 0.102, 0.941, 0.098],
  [0.34, 0.202, 0.881, 0.16, 1.044, 0.12],
  [0.54, 0.371, 0.817, 0.277, 1.095, 0.155],
  [0.764, 0.56, 0.741, 0.448, 1.107, 0.187],
  [0.954, 0.706, 0.596, 0.579, 1.117, 0.209],
  [1.064, 0.769, 0.526, 0.645, 1.121, 0.236],
  [1.22, 0.819, 0.498, 0.693, 1.123, 0.51],
  [1.476, 0.844, 0.521, 0.716, 1.12, 0.676],
  [1.656, 0.83, 0.566, 0.717, 1.122, 0.643],
  [1.816, 0.796, 0.631, 0.705, 1.12, 0.55],
  [1.917, 0.757, 0.675, 0.681, 1.101, 0.509],
  [2.04, 0.71, 0.705, 0.648, 1.026, 0.498],
]
export function section(rear: boolean, x: number, t: number, s: number) {
  const a = rear ? stern : bow
  const z = spline(a, x, 2),
    far = spline(a, x, 4),
    peak = spline(a, x),
    low = spline(a, x, 3)
  const dx = Math.abs(x - (rear ? 1.48 : -1.48)),
    r = rear ? 0.403 : 0.388
  const edge =
    dx <= r ? (rear ? 0.373 : 0.357) + Math.sqrt(Math.max(0, r * r - dx * dx)) : spline(a, x, 5)
  const h =
    dx < r + 0.019 && dx > r ? mix(rear ? 0.373 : 0.357, edge, smooth(r, r + 0.019, dx)) : edge
  const v = clamp((t - 0.478) / 0.522),
    u = clamp(t / 0.478),
    q = 1 - v
  const inner = 0.478 + 0.102 * bell(x, 1.95, 0.24)
  const breadth = far - z
  const y0 = mix(low, peak, 1 - (1 - u) ** 2)
  const y1 = mix(peak, h, 0.061 * v * v + 0.939 * v ** 3.45)
  const out = mix(z, far, t <= 0.478 ? u * inner : 1 - (1 - inner) * q * q)
  return V(x, t <= 0.478 ? y0 : y1, s * (out + 0.003 * v ** 2 * Math.min(1, breadth * 11)))
}
function pod(g: T.Group, f: Finish, s: number, rear: boolean) {
  const a = rear ? stern : bow
  const from = a[0][0],
    to = a[a.length - 1][0]
  const top = (u: number, t: number) => section(rear, mix(from, to, u), t, s)
  const lower = (u: number, v: number) => {
    const p = top(u, 0)
    return p.lerp(top(u, 1), v).add(V(0, -Math.sin(PI * v) * 0.016, 0))
  }
  const lip = (u: number, t: number) => top(u, t)
  patch(g, 'Wheel pod', f.paint, 210, 36, lip, s > 0)
  const cut = (p: T.Vector3) => p.clone().add(V(0, -0.014, -s * 0.013))
  for (const n of [0, 1]) {
    patch(g, 'Return', n === 0 ? f.orange : f.dark, 194, 2, (u, v) =>
      top(u, n).lerp(cut(top(u, n)), v),
    )
    patch(g, 'End cap', n === 1 && rear ? f.paint : f.carbon, 38, 4, (u, v) =>
      top(n, u).lerp(cut(lower(n, u)), v),
    )
  }
  patch(g, 'Pod lining', f.dark, 180, 9, (u, v) => cut(top(u, v)), s < 0)
  const edge = (u: number, v: number) => {
    const k = rear ? mix(0.423, 0.721, u) : u
    const width = rear
      ? 0.02 + 0.146 * Math.sin(PI * u) ** 0.7
      : 0.07 - 0.038 * smooth(0.67, 1, u) + 0.048 * bell(u, 0.06, 0.12)
    const p = top(k, width * v)
    return p.add(V(0, 0.0025, -0.0024 * s))
  }
  patch(g, 'Speed line', f.orange, 109, 7, edge, s > 0)
  const center = rear ? 1.48 : -1.48
  const k = rear ? 0.373 : 0.357
  const round = (t: number, v: number) => {
    const phi = PI * (1 - t)
    const rad = k + 0.029 - v * 0.006
    return V(
      center + rad * Math.cos(phi),
      k + rad * Math.sin(phi),
      s * ((rear ? 1.122 : 1.12) - 0.375 * v),
    )
  }
  patch(g, 'Wheelhouse', f.seal, 98, 9, round)
  sweep(g, 'Arch lip', f.dark, 0.004, (u) => round(u, 0.008), 78)
  const { quad, beam } = facets(g, s)
  if (rear) {
    patch(g, 'Aft sill', f.carbon, 50, 12, (u, v) => {
      const x = mix(0.155, 1.126 - v * 0.096, u)
      const b = section(true, x, 1, s)
      const aft = smooth(0.65, 1, u)
      const p = V(
        x,
        0.074 - 0.011 * Math.sin(u * PI),
        s * (0.932 + 0.123 * Math.sin(1.7 * u) + aft * 0.031),
      )
      return p.lerp(b, v).add(V(0, 0.006 * v, s * 0.012 * Math.sin(v * PI)))
    })
    beam(f.seal, [1.312, 0.392, 0.529], [1.444, 0.347, 0.85], 0.021)
  } else {
    quad(
      f.carbon,
      [-1.068, 0.251, 1.106],
      [-0.946, 0.331, 0.984],
      [-0.81, 0.55, 0.807],
      [-0.895, 0.477, 1.02],
      -0.025,
    )
    quad(
      f.seal,
      [-1.068, 0.251, 1.106],
      [-0.935, 0.31, 0.821],
      [-0.846, 0.52, 0.66],
      [-0.992, 0.498, 0.683],
    )
    beam(f.seal, [-1.288, 0.366, 0.52], [-1.474, 0.345, 0.86], 0.019)
  }
}
function duct(g: T.Group, f: Finish, s: number) {
  // Split cooling scoop with a rounded triangular carbon mouth swept rearwards.
  const pts = [
    [0, 0.158, 0.512, 0.529],
    [0.125, 0.182, 0.614, 0.552],
    [0.25, 0.25, 0.63, 0.65],
    [0.375, 0.563, 0.593, 0.845],
    [0.5, 0.68, 0.57, 0.861],
    [0.625, 0.595, 0.382, 0.804],
    [0.75, 0.472, 0.369, 0.713],
    [0.875, 0.244, 0.434, 0.574],
    [1, 0.158, 0.512, 0.529],
  ]
  const a = (u: number) => V(spline(pts, u), spline(pts, u, 2), s * spline(pts, u, 3))
  const center = V(0.383, 0.511, s * 0.674)
  const inside = (u: number, v: number) =>
    a(u)
      .lerp(center, v)
      .add(V(-0.018 * Math.sin(v * PI), 0, s * 0.008))
  patch(g, 'Scoop • aperture', f.orange, 80, 5, (u, v) => inside(u, 0.083 * v))
  patch(g, 'Scoop • black ring', f.dark, 80, 3, (u, v) => inside(u, 0.083 + 0.079 * v))
  patch(g, 'Scoop • return', f.carbon, 80, 6, (u, v) =>
    inside(u, 0.162 + v * 0.157).add(V(0.196 * v, 0.018 * v, -0.102 * s * v)),
  )
  patch(g, 'Scoop • radiator', f.seal, 80, 4, (u, v) =>
    inside(u, 0.319 + 0.681 * v).add(V(0.196, 0.018, -s * 0.102)),
  )
  patch(g, 'Scoop • shell', f.accent, 80, 14, (u, v) => {
    const p = inside(u, 0),
      b = V(1.03, 0.548 + (p.y - 0.512) * 1.37, s * (0.563 + (p.z * s - 0.675) * 0.92))
    return p.lerp(b, v).add(V(0, 0.017 * Math.sin(PI * v), 0))
  })
  for (let i = 1; i <= 12; i++) {
    const t = i / 13
    sweep(
      g,
      'Radiator vanes',
      f.carbon,
      0.0022,
      (v) =>
        inside(0.089 + 0.439 * t, 0.339)
          .lerp(inside(0.967 - 0.395 * t, 0.339), v)
          .add(V(0.162, 0, -s * 0.106)),
      3,
    )
  }
}
function flanks(g: T.Group, f: Finish, s: number) {
  const { quad } = facets(g, s)
  const sill = (u: number, v: number) => {
    const x = mix(-1.228, 1.202, u)
    const mid = Math.sin(PI * u)
    const z = 0.499 - 0.087 * mid + 0.535 * Math.sin(v * 1.56)
    return V(
      x,
      0.064 + 0.016 * mid * mid * (1 - v) ** 1.8 + 0.092 * (1 - v) + (0.121 - 0.115 * mid) * v,
      s * z,
    )
  }
  patch(g, 'Tunnel • floor', f.carbon, 67, 18, sill)
  patch(g, 'Tunnel • outer lip', f.dark, 79, 7, (u, v) =>
    sill(u, 1).add(
      V(0, -v * (0.033 + 0.09 * (1 - Math.sin(u * PI))), s * 0.011 * Math.sin(v * PI)),
    ),
  )
  const cut = (u: number, v: number) => {
    const x = mix(-1.259 + 0.42 * v, 0.754 + 0.127 * v, u)
    const curve = Math.sin(u * PI)
    const t = 1 - v
    const y = 0.485 - 0.043 * curve + 0.033 * u - t * (0.203 + 0.052 * (1 - u) + 0.073 * curve)
    const z =
      0.423 + 0.061 * u + 0.041 * (1 - curve) + (0.35 - 0.134 * u) * t ** 2 + 0.106 * curve * t ** 4
    return V(x, y, s * z)
  }
  patch(g, 'Blade • side', f.paint, 66, 15, cut)
  patch(g, 'Blade • underside', f.carbon, 59, 7, (u, v) =>
    cut(u, 0).lerp(sill(0.125 + 0.692 * u, 0.14 + u * 0.3), v),
  )
  sweep(g, 'Blade • parting line', f.dark, 0.0065, (u) => cut(u, 1), 58)
  quad(
    f.dark,
    [-1.3, 0.504, 0.498],
    [-0.82, 0.424, 0.448],
    [0.775, 0.505, 0.505],
    [0.434, 0.582, 0.6],
  )
  duct(g, f, s)
}
function badge(n: Style) {
  return label('McLaren • rocker ' + n, 1024, 180, (c) => {
    c.textAlign = 'center'
    c.fillStyle = n === 'gulf' ? '#fb6824' : '#eeeeec'
    c.font = 'italic 700 114px Arial'
    c.fillText(
      n === 'gulf' ? 'Gulf   RACING' : n === 'noir' ? 'McLAREN     MSO' : 'VISION    Gran Turismo',
      512,
      122,
      966,
    )
  })
}
export function createPods(g: T.Group, f: Finish) {
  const models = (['plain', 'gulf', 'noir'] as const).map((n) => ({
    n,
    root: group(g, 'Sill ' + n, true),
    ink: badge(n),
  }))
  for (const s of [-1, 1]) {
    pod(g, f, s, false)
    pod(g, f, s, true)
    flanks(g, f, s)
    for (const { root, n, ink } of models) {
      patch(root, 'Inscription', ink, 32, 7, (u, v) => {
        const x = mix(0.481, 0.986, s > 0 ? u : 1 - u)
        const y = 0.095 + 0.046 * v + 0.017 * (x - 0.481)
        const p = section(true, x, 1, s)
        const end =
          0.932 +
          0.123 * Math.sin((1.7 * (x - 0.155)) / 0.921) +
          0.031 * smooth(0.65, 1, (x - 0.155) / 0.921)
        return V(x, y, s * (mix(end, p.z * s, clamp((y - 0.07) / (p.y - 0.07))) + 0.022))
      })
      if (n === 'plain') continue
      const inkline = n === 'gulf' ? f.orange : mat(0x1840e1, 0.52, 0.26)
      for (const rear of [false, true]) {
        const stripe = (u: number, v: number) => {
          const x = rear ? mix(0.471, 1.996, u) : mix(-2.134, -0.873, u)
          const p = section(rear, x, 0.137 + v * (n === 'gulf' ? 0.16 : 0.029), s)
          return p.add(V(0, 0.0022, -0.001 * s))
        }
        patch(root, 'Secondary stripe', inkline, 97, 8, stripe)
      }
      sweep(
        root,
        'Chine',
        f.orange,
        0.006,
        (t) =>
          V(
            mix(-0.88, 0.427, t),
            0.082 + 0.018 * Math.cos(t * PI),
            s * (0.947 + 0.032 * (1 - t) ** 2),
          ),
        45,
      )
    }
  }
  return (n: Style) => models.forEach((k) => (k.root.visible = k.n === n))
}
