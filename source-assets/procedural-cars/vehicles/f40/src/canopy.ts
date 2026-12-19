import * as T from 'three'
import { Finish, V, mat, mix, patch, sweep, bell, smooth, trace, PI } from './geometry'
import { hood } from './body'

export function createCanopy(root: T.Group, f: Finish) {
  const { paint, seal, dark, glass, chrome } = f
  const tint = glass.clone()
  tint.name = 'Perspex · quarter glass'
  tint.opacity = 0.901
  const screen = glass.clone()
  screen.opacity = 0.802
  screen.name = 'Laminated windshield'
  const engineGlass = glass.clone()
  engineGlass.name = 'Transparent engine cover'
  engineGlass.color.setHex(0x2b3848)
  engineGlass.opacity = 0.385
  engineGlass.roughness = 0.181
  engineGlass.clearcoat = 0.41
  const smoked = mat(0x192334, 0.27, 0.17)
  smoked.transparent = true
  smoked.opacity = 0.322
  smoked.depthWrite = false
  const screenAt = (r: number, t: number) => {
    const u = Math.abs(r)
    const x0 = -0.95 + 0.243 * u ** 3.15
    const atBase = hood(x0, r * 0.767)
    const atTop = V(-0.249 + 0.056 * r * r, 1.102 - 0.038 * u ** 3, r * 0.549)
    const p = atBase.lerp(atTop, t)
    p.y += 0.036 * Math.sin(PI * t) * (1 - 0.38 * u * u)
    p.x -= 0.011 * Math.sin(PI * t)
    p.z += 0.016 * r * Math.sin(PI * t)
    return p
  }
  // A shared surface owns the optical glass and the narrow ceramic border.
  patch(root, 'Windscreen', screen, 66, 24, (u, v) => screenAt(2 * u - 1, v))
  sweep(root, 'Scuttle', seal, 0.012, (t) => screenAt(2 * t - 1, 0), 76)
  sweep(root, 'Glass seal', seal, 0.011, (t) => screenAt(2 * t - 1, 1), 65)
  const roof = (u: number, r: number) => {
    const p = screenAt(r, 1)
    const q = V(0.367 - 0.014 * r * r, 1.103 - 0.041 * Math.abs(r) ** 3, r * 0.561)
    p.lerp(q, u)
    p.y += 0.021 * Math.sin(PI * u) ** 0.78
    p.z += r * 0.01 * Math.sin(PI * u)
    return p
  }
  patch(root, 'Crown', paint, 36, 44, (u, v) => roof(u, 2 * v - 1), true)
  const rear = (u: number, r: number, offset = 0) => {
    const a = Math.abs(r)
    const p = roof(1, r)
    const x1 = 1.845 - 0.068 * a ** 3 - 0.223 * a ** 7
    const width = 0.561 + 0.124 * smooth(0, 0.74, u) - 0.049 * smooth(0.68, 1, u)
    const x = mix(p.x, x1, u)
    const height =
      mix(p.y, 0.821, u) + (0.021 - 0.024 * a * a) * Math.sin(PI * u) - 0.057 * a ** 5 * Math.sin(PI * u)
    return V(x, height + offset, r * width)
  }
  for (const s of [-1, 1]) {
    const base = (u: number) => {
      const x = mix(-0.707, 0.875, u)
      return hood(x, s * (0.767 - 0.011 * Math.sin(PI * u) + 0.019 * u))
    }
    const roofEdge = (t: number) => roof(t, s)
    const side = (u: number, v: number) => {
      const p = base(u).lerp(roofEdge(u), v)
      const delta = screenAt(s, v).sub(base(0).lerp(roofEdge(0), v))
      p.addScaledVector(delta, 1 - u)
      const bulge = Math.sin(v * PI)
      p.z += s * 0.013 * bulge * u
      p.y += 0.058 * bulge * u ** 4 + 0.003 * Math.sin(PI * u) * v
      p.x += 0.095 * bulge * u ** 4
      return p
    }
    const frame = (name: string, m: T.Material, r: number, fn: (t: number) => T.Vector3, n = 52) =>
      sweep(root, name, m, r, fn, n)
    patch(root, 'Door glass', glass, 40, 24, (u, v) => side(u * (0.697 + 0.052 * v), v), s < 0)
    patch(root, 'Quarter light', tint, 22, 20, (u, v) => side(mix(0.697 + 0.052 * v, 1, u), v), s < 0)
    frame('A-pillar surround', seal, 0.024, (t) => screenAt(s, t))
    frame('A-pillar', paint, 0.014, (t) => screenAt(s, t).add(V(-0.004, 0.01, s * 0.014)))
    frame('Roof rail', paint, 0.018, (t) => roofEdge(t))
    frame('Upper weather seal', seal, 0.009, (t) => side(t, 0.945))
    frame('Upper frame', dark, 0.008, (t) => side(t, 0.978))
    frame('Base weatherstrip', seal, 0.011, (t) => side(t, 0.013))
    frame('Door stiffener', seal, 0.012, (t) => side(0.697 + 0.052 * t, t))
    frame('B-pillar', dark, 0.007, (t) => side(0.679 + 0.052 * t, t))
    frame('Quarter window seal', seal, 0.019, (t) => side(1, t))
    frame('Division bar', dark, 0.009, (t) => side(0.196 - 0.06 * t, t))
    frame('Vent window track', seal, 0.003, (t) => side(0.209 - 0.06 * t, t))
    for (const t of [0.12, 0.89]) {
      const u = 0.699 + 0.052 * t
      frame('Rivet', chrome, 0.0025, (k) => side(u, t + k * 0.009).add(V(0, 0.001, 0.014 * s)), 6)
    }
    frame('Drip channel', seal, 0.0026, (t) => roof(t, s * 0.922).add(V(0, 0.001, 0)))
    const edge = (t: number) => rear(t, s)
    const buttress = (t: number, v: number) => {
      const a = side(1, 1 - t),
        b = edge(t)
      const end = hood(mix(0.875, 1.554, v), s * mix(0.786, 0.636, v))
      const correction = end.sub(base(1).lerp(edge(1), v))
      const p = a.lerp(b, v).addScaledVector(correction, t)
      p.y += 0.034 * Math.sin(v * PI) * Math.sin(t * PI)
      p.z += s * 0.013 * Math.sin(v * PI) * Math.sin(t * PI)
      return p
    }
    patch(root, 'Flying buttress', paint, 48, 20, buttress, s < 0)
    frame('Rear cover seal', seal, 0.009, edge)
    frame('Rear surround', paint, 0.009, (t) => buttress(t, 0.946))
    // Thin aerodynamic ducts on the engine cover, set between wing and window.
    const intake = (u: number, v: number, h = 0) => {
      const x = mix(0.88, 1.57, u)
      const z = 0.815 + (0.012 + 0.072 * smooth(0, 0.87, u)) * (2 * v - 1)
      return hood(x, s * z, h + 0.002)
    }
    for (const k of [0, 1]) frame('Engine air duct', paint, 0.005, (t) => intake(t, k, 0.002))
    patch(root, 'Intercooler scoop', f.seal, 18, 9, (u, v) => intake(mix(0.908, 1, u), v, 0.001), s > 0)
    patch(
      root,
      'Intake ramp',
      paint,
      24,
      12,
      (u, v) => intake(0.916 * u, v, 0.015 * u * u * Math.sin(PI * v)),
      s > 0,
    )
    // Close the painted surround at the curved trailing edge.
    patch(
      root,
      'Engine cover lip',
      paint,
      54,
      12,
      (u, v) => {
        const p = rear(1, u * s)
        return p.lerp(hood(1.863, u * s * 0.636), v)
      },
      s < 0,
    )
    frame('Transom seal', seal, 0.007, (t) => rear(1, t * s))
  }
  sweep(root, 'Roof joint', seal, 0.006, (t) => rear(0, 2 * t - 1), 54)
  patch(root, 'Perspex cover', engineGlass, 60, 52, (u, v) => rear(u, 2 * v - 1), true)
  for (const s of [-1, 1]) {
    // Five pairs of raised, rear-facing extractor slots molded into the cover.
    for (let k = 0; k < 5; k++) {
      const x = 0.092 + 0.135 * k
      const slot = (t: number, v: number) => {
        const u = x + 0.07 * v
        const edge = 0.016 * (2 * t - 1) ** 12
        const r = s * mix(0.091, 0.862, t)
        return rear(
          u + edge * (1 - 2 * v),
          r,
          0.002 + (0.019 - (0.005 * k) / 4) * smooth(0, 1, v) * (1 - 0.7 * (2 * t - 1) ** 10),
        )
      }
      patch(root, 'Vent bubble', smoked, 40, 8, slot, s < 0)
      patch(
        root,
        'Louver aperture',
        seal,
        39,
        2,
        (u, v) => {
          const p = slot(u, 1)
          return p.lerp(
            rear(x + 0.082 - 0.012 * (2 * u - 1) ** 12, p.z / Math.abs(rear(x + 0.082, 1).z), 0.002),
            v,
          )
        },
        s < 0,
      )
      sweep(root, 'Perspex edge', smoked, 0.004, (t) => slot(t, 1), 38)
      for (const i of [0, 1]) sweep(root, 'Rib', smoked, 0.003, (t) => slot(i, t), 9)
    }
    patch(
      root,
      'Rear hinge',
      dark,
      4,
      6,
      (u, v) => roof(0.93 + 0.068 * v, s * (0.539 + 0.014 * u)).add(V(0, 0.003, 0)),
      s < 0,
    )
  }
  const centerSlot = (t: number, v: number) =>
    rear(0.803 + 0.069 * v, (t - 0.5) * 0.97, 0.003 + 0.026 * v * (1 - 0.6 * (t * 2 - 1) ** 8))
  patch(root, 'Centre vent', smoked, 28, 6, centerSlot)
  patch(root, 'Outlet', seal, 26, 2, (u, v) =>
    centerSlot(u, 1).lerp(rear(0.897, (u - 0.5) * 0.97, 0.002), v),
  )
  sweep(root, 'Trim lip', smoked, 0.004, (t) => centerSlot(t, 1))
  // Wiper base, arm and blade track the curvature of the windscreen.
  const wiper = (t: number) =>
    screenAt(mix(-0.336, 0.744, t), 0.05 + 0.023 * bell(t, 0.5, 0.35)).add(V(-0.004, 0.009, 0))
  trace(root, 'Wiper arm', dark, 0.0055, [
    screenAt(-0.58, 0),
    wiper(0.24).add(V(0, 0.014, 0)),
    wiper(0.522),
  ])
  sweep(root, 'Wiper blade', seal, 0.007, wiper, 54)
  sweep(root, 'Wiper insert', dark, 0.003, (t) => wiper(0.16 + 0.73 * t).add(V(0, 0.006, 0)))
}
