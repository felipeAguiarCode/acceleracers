import * as T from 'three'
import { V, add, patch, PI, sweep, mix, mat, bell, spline, tex, type Finish } from './geometry'
import { edgeY, stepY, skin, outer } from './profile'
import type { Style } from './car'

const X = -1.327,
  R = 0.377,
  H = 0.352,
  END = 0.863
const ease = (t: number) => 1 - (1 - t) ** 1.56
function fender(g: T.Group, f: Finish, s: number) {
  const from = -1.805
  const arc = (u: number) => skin(X - R * Math.cos(u * PI), H + R * Math.sin(u * PI), s)
  for (const [a, b] of [[from, X - R]]) {
    patch(
      g,
      'Front cheek',
      f.paint,
      18,
      44,
      (u, v) => {
        const x = mix(a, b, u)
        return skin(x, mix(stepY(x), edgeY(x), ease(v)), s)
      },
      s < 0,
    )
  }
  patch(
    g,
    'Crowned arch',
    f.paint,
    100,
    46,
    (u, v) => {
      const p = arc(u)
      return skin(p.x, mix(p.y, edgeY(p.x), ease(v)), s)
    },
    s < 0,
  )
  const edge = (u: number) => {
    if (u < 0.15) return skin(X - R, mix(stepY(X - R), H, u / 0.15), s)
    if (u > 0.85) return skin(X + R, mix(H, stepY(X + R), (u - 0.85) / 0.15), s)
    return arc((u - 0.15) / 0.7)
  }
  patch(g, 'Return flange', f.paint, 120, 4, (u, v) => edge(u).add(V(0, 0, -s * v * 0.018)))
  sweep(g, 'Arch lip', f.paint, 0.0028, edge, 100)
  patch(g, 'Wheel tub', f.carbon, 120, 8, (u, v) => {
    const p = edge(u)
    p.z = mix(p.z - 0.017 * s, s * 0.626, v)
    return p
  })
  patch(g, 'Arch closing plate', f.dark, 94, 6, (u, v) => {
    const p = arc(u)
    return V(p.x, mix(0.092, p.y, v), 0.625 * s)
  })
  patch(g, 'Intake partition', f.carbon, 32, 20, (u, v) =>
    V(-1.793, 0.118 + 0.41 * v, s * (0.418 + 0.5 * u)),
  )
}
const MOUTH = [
  [0, -0.731, 0.563],
  [0.015, -0.734, 0.641],
  [0.05, -0.735, 0.673],
  [0.14, -0.746, 0.69],
  [0.31, -0.762, 0.655],
  [0.56, -0.791, 0.574],
  [0.756, -0.813, 0.493],
  [0.903, -0.83, 0.395],
  [0.976, -0.835, 0.281],
  [1, -0.828, 0.173],
]
const lo = (x: number) => 0.129 + 0.021 * bell(x, -0.571, 0.371) + 0.014 * bell(x, 0.647, 0.26)
const hi = (x: number) => 0.538 + 0.03 * bell(x, 0.11, 0.633)
const sy = (x: number, v: number) => mix(lo(x), hi(x), v)
const surround = (x: number, v: number, s: number) => skin(x, sy(x, v), s)
const apertureX = (u: number, v: number) => mix(spline(MOUTH, v), spline(MOUTH, v, 2), u)
const shade = mat(0x0b1020, 0.35, 0.301)
shade.name = 'Inlet gasket'
const grille = mat(0x777781, 0.31, 0.59)
grille.name = 'Heat exchanger'
grille.map = tex(512, 256, (c) => {
  c.fillStyle = '#101115'
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#585b63'
  for (let x = 0; x < 512; x += 7) c.fillRect(x, 0, 1.5, 256)
  for (let y = 0; y < 256; y += 11) c.fillRect(0, y, 512, 1)
})
function channels(
  g: T.Group,
  f: Finish,
  s: number,
  light: T.Material,
  race: T.Group,
  noir: T.Group,
) {
  const a = X + R,
    b = END
  for (const edge of [0, 1]) {
    patch(
      g,
      edge ? 'Shoulder blade' : 'Rocker',
      f.paint,
      104,
      edge ? 36 : 10,
      (u, v) => {
        const x = mix(a, b, u)
        const y = edge ? mix(hi(x), edgeY(x), ease(v)) : mix(stepY(x), lo(x), v)
        return skin(x, y, s)
      },
      s < 0,
    )
    patch(
      g,
      'Intake surround',
      f.paint,
      42,
      66,
      (u, v) => {
        const x = edge ? mix(apertureX(1, v), b, u) : mix(a, apertureX(0, v), u)
        return surround(x, v, s)
      },
      s < 0,
    )
  }
  // The side of the monocoque sits behind the external side blade.
  const throat = (u: number, v: number, r: number) => {
    const x = apertureX(u, v)
    const p = surround(x, v, s)
    const bore = V(
      mix(-0.871, 0.659, u) + v * 0.073,
      0.161 + v * 0.365,
      s * (0.586 + 0.085 * u ** 3 + 0.058 * (2 * v - 1) ** 2 + 0.021 * Math.sin(v * PI)),
    )
    return p.lerp(bore, r)
  }
  patch(
    g,
    'Side pontoon',
    f.accent,
    76,
    44,
    (u, v) => {
      const p = throat(u, v, 1)
      p.z += s * (0.034 * Math.sin(PI * u))
      return p
    },
    s < 0,
  )
  for (const j of [0, 1]) {
    const band = (t: number, r: number) => throat(t, j, r)
    const side = (t: number, r: number) => throat(j, t, r)
    for (const fn of [band, side]) {
      patch(g, 'Rolled intake rim', f.carbon, 84, 6, (u, v) => fn(u, v * 0.16))
      patch(g, 'Venturi tunnel', fn === side && j ? grille : f.accent, 84, 14, (u, v) =>
        fn(u, mix(0.16, 1, v)),
      )
      sweep(g, 'Shadow reveal', shade, 0.003, (t) => fn(t, 0))
    }
  }
  patch(g, 'Front tunnel blade', f.carbon, 64, 10, (u, v) => {
    const p = throat(0, u, v * 0.36)
    p.x -= 0.013 * Math.sin(v * PI)
    return p
  })
  for (let i = 0; i < 4; i++) {
    const at = (u: number, v: number) => {
      const p = throat(1, 0.31 + i * 0.109 + 0.025 * v, 0.095 + 0.766 * u)
      return p.add(V(-0.009 - 0.02 * v, 0, s * 0.006))
    }
    patch(g, 'Tunnel guide', f.carbon, 16, 4, at)
    sweep(g, 'Intake blade', f.dark, 0.002, (t) => at(t, 1))
  }
  // Thin full-width lower sill and track-specific floor strakes.
  patch(g, 'Ground-effect floor', f.carbon, 84, 16, (u, v) => {
    const x = mix(a, b, u)
    const y = stepY(x)
    return V(x, y - 0.007 * Math.sin(v * PI), s * mix(outer(x, y), 0.54, v))
  })
  for (const [part, delta] of [
    [g, 0.003],
    [race, 0.029],
    [noir, 0.046],
  ] as const) {
    const skirt = (t: number, r: number) => {
      const x = mix(a + 0.014, b - 0.014, t),
        y = stepY(x)
      return V(
        x,
        y - 0.003 - 0.012 * r,
        s * (outer(x, y) + delta * Math.sin(t * PI) ** 0.46 * (1 - r * 0.28)),
      )
    }
    patch(part, 'Sill lower lip', f.carbon, 68, 6, skirt)
    if (part !== g) {
      sweep(part, 'Edge accent', f.accent, 0.003, (t) => skirt(t, 0.17))
      patch(part, 'Outboard sill', f.carbon, 64, 6, (u, v) =>
        skirt(u, 0.5).add(V(0, 0, -s * v * 0.053)),
      )
    }
  }
  for (let i = 0; i < 3; i++) {
    patch(noir, 'Tunnel fin', f.carbon, 19, 6, (u, v) => {
      const x = 0.315 + 0.156 * u + i * 0.092
      const y = stepY(x) + 0.066 * 1.5 * v * u - 0.01
      return V(x, y, s * (outer(x, y) + 0.017 + i * 0.003))
    })
  }
  const wand = (u: number, v: number, d = 0) => {
    const x = mix(-0.848, -0.344, u) - 0.048 * v
    const y = hi(x) - 0.064 * (1 - v) * (1 - 0.45 * u) + 0.004
    return skin(x, y, s).add(V(0, 0, s * (d + 0.005)))
  }
  patch(g, 'Light stalk', shade, 34, 8, wand)
  patch(g, 'Light ribbon', light, 34, 6, (u, v) =>
    wand(0.035 + 0.922 * u, 0.239 + v * 0.354, 0.002),
  )
  patch(g, 'Light trim', f.chrome, 32, 4, (u, v) =>
    wand(0.063 + 0.862 * u, 0.172 + v * 0.041, 0.003),
  )
  const flag = [mat(0x113892, 0.316, 0.3), mat(0xffffff, 0.174, 0.398), mat(0xe61c37, 0.3, 0.36)]
  for (let i = 0; i < 3; i++)
    patch(g, 'Tricolore', flag[i], 6, 4, (u, v) =>
      wand(0.119 + 0.028 * (i + u), 0.26 + v * 0.34, 0.004),
    )
}
export function createBody(body: T.Group, f: Finish) {
  const race = new T.Group(),
    noir = new T.Group()
  race.userData.dynamic = noir.userData.dynamic = true
  race.name = 'Endurance side blades'
  noir.name = 'Noir fins'
  body.add(race, noir)
  const sideLight = mat(0xeef6ff, 0.28, 0.25)
  sideLight.name = 'Blade light'
  sideLight.emissive.setHex(0xc1eeff)
  for (const s of [-1, 1]) {
    fender(body, f, s)
    channels(body, f, s, sideLight, race, noir)
  }
  add(body, 'Carbon chassis', new T.BoxGeometry(3.545, 0.045, 1.096), f.carbon, -0.0325, 0.099)
  add(body, 'Tub floor', new T.BoxGeometry(1.465, 0.055, 1.235), f.seal, -0.463, 0.145)
  add(body, 'Cockpit bulkhead', new T.BoxGeometry(0.054, 0.512, 1.112), f.carbon, 0.205, 0.405)
  add(body, 'Front bulkhead', new T.BoxGeometry(0.024, 0.498, 1.136), f.carbon, -1.224, 0.398)
  return {
    setStyle(style: Style) {
      race.visible = style === 'gulf'
      noir.visible = style === 'noir'
    },
    lights(on: boolean) {
      sideLight.emissiveIntensity = on ? 2.61 : 0.125
    },
  }
}
