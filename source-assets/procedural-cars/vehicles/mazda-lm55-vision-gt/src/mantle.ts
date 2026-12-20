import * as T from 'three'
import { V, PI, Finish, patch, sweep, mix, smooth, oval } from './geometry'
import { group, facets, wordmark, label } from './surfaces'
import { LO, HI, hull, axles } from './profile'
import type { Art } from './livery'
import type { Style } from './car'

// Four open fender ducts. Each rim rolls over the shoulder of a wheel,
// while the channel inside it drops to the suspension and floor.
export function shoulders(body: T.Group, f: Finish, s: number, paint: Art) {
  const { beam, point, quad } = facets(body, s)
  for (const [x0, x1] of [
    [LO, -1.083],
    [-1.083, 1.048],
    [1.048, HI],
  ]) {
    const front = x0 === LO
    if (x0 !== -1.083) {
      const d = (u: number) => Math.pow(Math.max(0, Math.sin(PI * u)), 0.595)
      const inside = (u: number) => 0.607 - (front ? 0.119 : 0.085) * d(u)
      const outside = (u: number) => 0.607 + (front ? 0.074 : 0.089) * d(u)
      const at = (u: number) => mix(x0, x1, u)
      paint.skin(body, 'Channel • inboard', s, 75, 18, (u, v) => [at(u), mix(0.4, inside(u), v)])
      paint.skin(body, 'Fender • crown', s, 108, 36, (u, v) => [at(u), mix(outside(u), 1, v)])
      for (const t of [inside, outside]) {
        const pt = (u: number) => hull(at(u), t(u), s)
        patch(body, 'Inlet lip', f.carbon, 84, 6, (u, v) =>
          pt(u).add(V(0, -0.031 * v, s * (t === inside ? 0.009 : -0.009) * v)),
        )
        sweep(body, 'Channel bead', f.dark, 0.0028, pt, 81)
        patch(body, 'Inlet throat', f.seal, 82, 5, (u, v) => {
          const p = pt(u)
          return p.lerp(V(p.x, 0.16, s * (t === inside ? 0.498 : 0.677)), v)
        })
      }
      for (const k of [-1, 1]) {
        const x = front ? -1.45 : 1.45
        const p = point([x + k * 0.119, 0.313, 0.734])
        for (const y of [0.21, 0.451])
          beam(f.carbon, [x + k * 0.262, y, 0.407], [p.x, p.y, Math.abs(p.z)], 0.019)
        beam(f.chrome, [x + k * 0.245, 0.447, 0.434], [x + k * 0.166, 0.356, 0.667], 0.012)
      }
    } else {
      paint.skin(body, 'Side panels', s, 153, 56, (u, v) => [mix(x0, x1, u), mix(0.4, 1, v)])
    }
  }
  for (const [x0, cy, r] of axles) {
    const front = x0 < 0
    const xstart = front ? LO : 1.043,
      xend = front ? -1.041 : HI
    const angle0 = -0.78,
      angle1 = PI + 0.88
    const circular = (a: number, k: number, z: number) =>
      V(x0 + Math.cos(a) * (r + k), cy + Math.sin(a) * (r + k), s * z)
    patch(body, 'Wheel well', f.seal, 116, 10, (u, v) =>
      circular(mix(angle0, angle1, u), -0.001, mix(0.668, 1.033, v)),
    )
    sweep(
      body,
      'Wheelhouse liner',
      f.dark,
      0.0054,
      (u) => circular(mix(angle0, angle1, u), 0.003, 1.031),
      112,
    )
    // Only form the skirt below the equator where there is clearance.
    for (const side of [-1, 1]) {
      const outside = side < 0 ? xstart : xend
      const span = Math.abs(outside - x0)
      const endY = front ? 0.058 : 0.168
      const low = (v: number) => mix(cy, endY, v)
      const cut = (v: number) => x0 + side * Math.sqrt(Math.max(0, r ** 2 - (cy - low(v)) ** 2))
      const shape = (u: number, v: number) => {
        const x = mix(outside, cut(v), u),
          y = low(v)
        return V(x, y, s * mix(front ? 1.042 : 1.037, 1.033, v))
      }
      // This aperture starts on the shell and meets the arch tangentially.
      const upper = (u: number, v: number) => {
        const x = mix(outside, x0 + side * r, u)
        return hull(x, 1, s).lerp(shape(u, 0), v)
      }
      if (span > 0) {
        patch(body, 'Arch • jamb', f.paint, 24, 8, upper)
        patch(body, 'Return', f.paint, 21, 33, shape)
        sweep(body, 'Rolled edge', f.paint, 0.0035, (v) => shape(1, v))
      }
      if (front ? side === 1 : side === -1) {
        const own = side === 1 ? -1.041 : 1.043
        const mat = side === 1 ? f.carbon : f.paint
        patch(body, 'Flange', mat, 21, 5, (u, v) => shape(0, u).lerp(V(own, low(u), s * 0.923), v))
        quad(f.dark, [own, 0.087, 0.469], [own, 0.61, 0.55], [own, cy, 1.034], [own, 0.102, 1.035])
      }
    }
  }
  // The bridges overlap the jambs by a few millimetres at each end.
  const xL = -1.045,
    xR = 1.047
  const rail = (u: number) => mix(xL, xR, u)
  const bottom = (x: number) => 0.228 - 0.055 * smooth(-0.72, 1.01, x)
  const skirt = (u: number, v: number) => {
    const x = rail(u),
      p = hull(x, 1, s)
    const width = 1.033 + 0.005 * Math.sin(u * PI)
    const yb = bottom(x)
    const recess = 0.198 * smooth(-1.145, -0.74, x) * smooth(-0.193, -0.59, x)
    p.lerp(V(x, yb, s * width), v)
    return p.add(
      V(
        0.029 * Math.sin(PI * v),
        -0.014 * Math.sin(PI * v),
        -s * (0.022 * Math.sin(v * PI) + recess * Math.sin(PI * v)),
      ),
    )
  }
  patch(body, 'Rocker • paint', f.paint, 152, 24, skirt)
  const ledge = (u: number, v: number) => {
    const p = skirt(u, 1),
      x = p.x
    return p.lerp(V(x, 0.057, s * 1.046), v).add(V(0, 0, -s * 0.013 * Math.sin(v * PI)))
  }
  patch(body, 'Sill • graphite', f.carbon, 97, 10, ledge)
  sweep(body, 'Sill bead', f.seal, 0.009, (u) => ledge(u, 1), 92)
  for (let i = 0; i < 5; i++) {
    const x = -0.663 + i * 0.304
    const w = 0.309 - 0.035 * i
    patch(body, 'Stripe', f.orange, 5, 12, (u, v) =>
      ledge((x - xL + w * v + (0.015 + 0.005 * i) * u) / (xR - xL), v).add(V(0, 0, 0.003 * s)),
    )
  }
  // Deep side scoop with louvres and a wing-shaped trailing point.
  const scoop = (u: number, v: number) => {
    const t = u * 0.366
    const lower = 0.971 * (1 - u ** 4) + 0.036
    const upper = 0.019 + 0.056 * Math.sin(PI * u)
    return skirt(t, mix(upper, lower, v)).add(V(0, 0, s * 0.004))
  }
  patch(body, 'Intake', f.seal, 56, 24, scoop)
  sweep(body, 'Intake edge', f.carbon, 0.009, (u) => scoop(u, 0.053), 56)
  for (let i = 0; i < 31; i++) {
    const u = 0.113 + i * 0.0234
    sweep(body, 'Intake fins', f.carbon, 0.004, (v) => scoop(u + 0.083 * v, 0.073 + v * 0.742), 12)
  }
  const fence = (u: number, v: number) => {
    const p = scoop(0.123 + 0.753 * u, 0.393 + 0.594 * v)
    return V(p.x, p.y, s * mix(0.985, 0.814, u ** 3))
  }
  patch(body, 'Vane', f.carbon, 52, 7, fence)
  sweep(body, 'Vane piping', f.orange, 0.0046, (u) => fence(u, 0))
  const logo = wordmark('Mazda • rocker', 'MAZDA', '#dadada')
  patch(body, 'Winglet signature', logo, 24, 6, (u, v) =>
    fence(0.092 + 0.334 * (s > 0 ? u : 1 - u), 0.91 - 0.57 * v).add(V(0, 0, s * 0.004)),
  )
  for (const x of [-0.97, -0.501, -0.017, 0.492, 0.842]) {
    const p = ledge((x - xL) / (xR - xL), 0.811)
    oval(body, 'Sill bolt', f.chrome, p, 0.005, 0.005, 0.005, 10)
  }
  const race = group(body, 'Renown • turning vanes', true)
  const sport = group(body, 'Soul • board', true)
  for (const [i, g] of [race, sport].entries()) {
    const flap = (u: number, v: number) => {
      const p = ledge(0.318 + 0.625 * u, 0.953 - 0.17 * u)
      return p.add(V(0, 0.067 * u * u * v, 0.044 * v * s))
    }
    patch(g, 'Aero floor', i ? f.dark : f.accent, 51, 5, flap)
    sweep(g, 'Floor accent', f.orange, 0.005, (u) => flap(u, 1))
  }
  const speed = wordmark('Racing', 'CHARGE', '#fff')
  const l = label('Racing • motor', 512, 128, (c) => {
    c.font = 'bold italic 88px Arial'
    c.fillStyle = '#fff'
    c.fillText('MAZDA', 26, 96, 447)
  })
  for (const [i, m] of [speed, l].entries())
    patch(race, 'Racing trim', m, 31, 4, (u, v) =>
      ledge(0.389 + i * 0.269 + 0.222 * (s > 0 ? u : 1 - u), 0.804 - 0.586 * v).add(
        V(0, 0, s * 0.005),
      ),
    )
  return (style: Style) => {
    race.visible = style === 'renown'
    sport.visible = style === 'soul'
  }
}
