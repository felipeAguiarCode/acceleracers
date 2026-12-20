import * as T from 'three'
import { V, add, mix, sweep, patch, mat, tex, PI, type Finish } from './geometry'
import { noseEdge, noseSkin, hoodEdge, hood, screenBase, hatch, TOP } from './shape'
export function createCovers(body: T.Group, car: T.Group, f: Finish) {
  function mount(front: boolean) {
    const pivot = new T.Group(),
      panel = new T.Group()
    pivot.name = front ? 'Trunk' : 'Engine'
    panel.name = front ? 'Luggage cover' : 'V10 cover'
    pivot.position.copy(front ? V(-1.34, 0.779, 0) : V(TOP, 1.088, 0))
    panel.position.copy(pivot.position).negate()
    pivot.add(panel)
    car.add(pivot)
    const open = installStays(car, pivot, f, front)
    return { panel, open }
  }
  const { panel: trunkPanel, open: openTrunk } = mount(true)
  const { panel: deckPanel, open: openHood } = mount(false)
  for (const s of [-1, 1]) {
    for (const [a, b, n] of [
      [0, 0.494, 62],
      [0.494, 0.799, 46],
      [0.799, 0.93, 42],
    ]) {
      const edge = (u: number) => mix(a, b, u)
      const surround = (u: number, v: number) => {
        const z = edge(u) * s
        return noseSkin(mix(noseEdge(z).x, hoodEdge(Math.abs(z)), v), z)
      }
      patch(body, 'Bull nose', f.paint, n, 39, surround, s < 0)
      if (a >= 0.799) continue
      const panel = (u: number, v: number) => hood(edge(u) * s, v)
      patch(trunkPanel, 'Bonnet • twin creases', f.paint, n, 34, panel, s < 0)
      patch(
        trunkPanel,
        'Bonnet liner',
        f.dark,
        n,
        19,
        (u, v) => panel(u, v).add(V(0.005, -0.022, 0)),
        s > 0,
      )
      for (const k of [0, 1]) {
        const seam = (t: number) => panel(t, k)
        sweep(body, 'Bonnet shut line', f.seal, 0.0028, seam, n)
        sweep(body, 'Front weather seal', f.seal, 0.009, (t) => seam(t).add(V(0.006, -0.03, 0)), n)
        patch(trunkPanel, 'Bonnet hem', f.paint, n, 2, (u, v) =>
          seam(u).add(V(v * 0.005, -0.021 * v, 0)),
        )
        patch(body, 'Luggage bay', f.seal, n, 7, (u, v) => {
          const p = seam(u),
            z = s * Math.min(0.446, edge(u) * 0.91)
          return p.lerp(V(k ? -1.4 : a === 0 ? -1.95 : mix(-1.95, -1.4, u), 0.244, z), v)
        })
      }
    }
    sweep(trunkPanel, 'Pressed rib', f.dark, 0.012, (t) =>
      hood(s * 0.417, t).add(V(0.008, -0.027, 0)),
    )
    sweep(trunkPanel, 'Stiffener', f.dark, 0.013, (t) =>
      hood(s * 0.431 * (1 - t), t).add(V(0.008, -0.025, 0)),
    )
    patch(body, 'Front wheelhouse return', f.seal, 18, 3, (u, v) =>
      V(mix(-1.959, -1.396, u), mix(0.238, 0.493 + 0.173 * u, v), s * (0.448 + 0.075 * v)),
    )
    patch(body, 'Frunk sill', f.dark, 12, 4, (u, v) =>
      V(mix(-1.962, -1.393, u), 0.243, s * mix(0.443, 0.7, v)),
    )
  }
  engineWindow(body, deckPanel, f)
  for (const s of [-1, 1]) {
    patch(body, 'Windshield cowl', f.dark, 32, 4, (u, v) =>
      screenBase(u * s).add(V(0.022 * v, -0.14 * v, 0)),
    )
  }
  return { openHood, openTrunk, deckPanel, trunkPanel }
}
// Glass, surround, cooling ducts and underside service label all share the lid pivot.
function engineWindow(body: T.Group, lid: T.Group, f: Finish) {
  const tint = new T.MeshPhysicalMaterial({
    color: 0x7d9ca9,
    metalness: 0.14,
    roughness: 0.091,
    clearcoat: 0.57,
    transparent: true,
    opacity: 0.243,
    side: T.DoubleSide,
    depthWrite: false,
  })
  tint.name = 'Transparent engine bonnet'
  const graphite = mat(0x1c2026, 0.54, 0.263)
  graphite.name = 'Gallardo • cooling vanes'
  const screen = mat(0xd9d9d9, 0.26, 0.47)
  screen.name = 'Gallardo • vent mesh'
  screen.map = tex(256, 1024, (ctx) => {
    ctx.lineWidth = 3.1
    const r = 9.92
    ctx.strokeStyle = '#393e43'
    for (let i = -1; i < 20; i++) {
      for (let j = -1; j < 62; j++) {
        ctx.beginPath()
        for (let n = 0; n < 6; n++) {
          const a = (n * PI) / 3
          ctx.lineTo(
            1.5 * r * i + r * Math.cos(a),
            Math.sqrt(3) * r * (j + 0.5 * (i % 2)) + r * Math.sin(a),
          )
        }
        ctx.closePath()
        ctx.stroke()
      }
    }
  })
  screen.alphaTest = 0.5
  const start = 0.057
  const end = 0.925
  const aperture = (t: number) => mix(0.669, 0.613, t)
  patch(lid, 'Engine glass', tint, 36, 32, (u, v) =>
    hatch((u * 2 - 1) * aperture(v), mix(start, end, v)),
  )
  for (const s of [-1, 1]) {
    const rail = (t: number) => hatch(s, t)
    sweep(body, 'Engine seal', f.seal, 0.0043, rail)
    sweep(lid, 'Perimeter tube', f.dark, 0.013, (u) => rail(u).add(V(0, -0.02, -0.014 * s)))
    patch(body, 'Lateral engine bay wall', f.seal, 24, 4, (u, v) =>
      rail(u).add(V(0, -0.66 * v, 0.018 * s * v)),
    )
    patch(lid, 'Deck frame', f.paint, 3, 32, (u, v) => hatch(s * mix(0.962, 1, u), v), s < 0)
    patch(
      lid,
      'Engine lid reveal',
      f.dark,
      7,
      32,
      (u, v) =>
        hatch(s * mix(aperture(v) - 0.006, 0.962, u), mix(start, end, v)).add(V(0, -0.002, 0)),
      s < 0,
    )
    patch(
      lid,
      'Glass gasket',
      f.seal,
      5,
      32,
      (u, v) =>
        hatch(s * (aperture(v) - 0.013 + 0.035 * u), mix(start, end, v)).add(V(0, 0.001, 0)),
      s < 0,
    )
    sweep(lid, 'Glass edging', graphite, 0.0028, (t) =>
      hatch(s * (aperture(t) + 0.022), mix(start, end, t)).add(V(0, 0.002, 0)),
    )
    // Two deep, canted intake slots with recessed hexagonal gauze.
    for (const i of [0, 1]) {
      const slot = (u: number, v: number) => {
        const l = 0.022 + i * 0.485
        const t = mix(l + 0.021 * u, l + 0.454 - 0.043 * u, v)
        return hatch(s * mix(aperture(t) + 0.046, 0.933, u), mix(start, end, t))
      }
      patch(lid, 'Engine vent', screen, 12, 18, (u, v) => slot(u, v).add(V(0, 0.002, 0)), s < 0)
      for (const k of [0, 1]) {
        sweep(lid, 'Vent channel', graphite, 0.006, (t) => slot(k, t), 18)
        sweep(lid, 'Vent throat', graphite, 0.006, (t) => slot(t, k), 10)
      }
      for (let n = 0; n < 4; n++) {
        const vane = (u: number, v: number) =>
          slot(u, 0.092 + n * 0.239 + 0.097 * v).add(V(0, 0.003 + 0.012 * v, 0))
        patch(lid, 'Cooling blade', graphite, 9, 3, vane, s < 0)
        sweep(lid, 'Cooling edge', graphite, 0.0023, (t) => vane(t, 1), 10)
        for (const edge of [0, 1])
          patch(lid, 'Cooling end', f.dark, 2, 2, (u, v) => vane(edge, u).add(V(0, -0.014 * v, 0)))
      }
    }
  }
  for (const k of [0, 1]) {
    const panel = (t: number) => hatch(t * 2 - 1, k)
    const edge = k ? end : start
    const margin = mix(k, edge, 0.54)
    patch(
      lid,
      'Deck frame',
      f.paint,
      42,
      4,
      (u, v) => hatch(0.962 * (2 * u - 1), mix(k, margin, v)),
      k === 1,
    )
    patch(
      lid,
      'Cross rail',
      f.dark,
      42,
      4,
      (u, v) => hatch(0.962 * (2 * u - 1), mix(margin, edge, v)),
      k === 1,
    )
    sweep(lid, 'Window seal', f.seal, 0.005, (t) => hatch((2 * t - 1) * aperture(k), edge))
    sweep(lid, 'Lid reinforcement', f.dark, 0.019, (t) => panel(t).add(V(0, -0.018, 0)))
    patch(body, 'Engine bay bulkhead', f.seal, 36, 3, (u, v) => panel(u).add(V(0, -0.69 * v, 0)))
  }
  // Lock hoop and the matching fixed catch at the sill.
  add(lid, 'Catch plate', new T.BoxGeometry(0.042, 0.007, 0.105), graphite, 1.754, 0.848, 0)
  sweep(
    lid,
    'Lid lock pin',
    f.chrome,
    0.0046,
    (t) => V(1.754, 0.85 - 0.037 * Math.sin(PI * t), 0.029 * Math.cos(PI * t)),
    18,
  )
  add(body, 'Latch socket', new T.BoxGeometry(0.063, 0.039, 0.115), f.dark, 1.764, 0.795, 0)
  add(body, 'Latch pad', new T.BoxGeometry(0.016, 0.008, 0.054), f.seal, 1.754, 0.815, 0)
  for (const s of [-1, 1]) {
    add(
      lid,
      'Torx head',
      new T.CylinderGeometry(0.005, 0.005, 0.004, 6),
      f.chrome,
      1.754,
      0.844,
      s * 0.04,
    )
    add(
      body,
      'Latch bolt',
      new T.CylinderGeometry(0.005, 0.005, 0.005, 6),
      f.chrome,
      1.754,
      0.815,
      s * 0.04,
    )
  }
  const plaque = mat(0xffffff, 0.15, 0.42)
  plaque.name = 'LP 560-4 • data plate'
  plaque.map = tex(640, 160, (c) => {
    c.fillStyle = '#ced2d5'
    c.fillRect(0, 0, 640, 160)
    c.lineWidth = 4
    c.strokeStyle = c.fillStyle = '#15191c'
    c.strokeRect(6, 6, 628, 148)
    c.font = 'bold 37px Arial'
    c.fillText('AUTOMOBILI LAMBORGHINI S.p.A.', 25, 55, 590)
    c.font = '26px Arial'
    c.fillText('GALLARDO LP 560-4     •     V10     •     5204 cm³', 25, 100, 590)
    c.fillText('SANT’AGATA BOLOGNESE     •     ITALIA', 25, 134, 590)
  })
  patch(lid, 'Data plate', plaque, 14, 3, (u, v) =>
    hatch(0.534 - 0.254 * u, 0.932 + 0.033 * v).add(V(0, -0.005, 0)),
  )
}
function installStays(car: T.Group, pivot: T.Group, f: Finish, front: boolean) {
  const rods = [1, -1].map((s) => {
    const group = new T.Group()
    group.name = (front ? 'Front' : 'Rear') + (s > 0 ? 'Stay_L' : 'Stay_R')
    const base = front ? V(-1.465, 0.644, 0.476 * s) : V(0.799, 0.918, 0.551 * s)
    const end = front ? V(-1.87, 0.566, 0.468 * s) : V(1.359, 0.89, 0.557 * s)
    group.position.copy(base)
    car.add(group)
    const rail = pivot.children[0]
    const shoe = add(
      rail,
      'Ball stud bracket',
      new T.BoxGeometry(0.056, 0.008, 0.039),
      f.dark,
      end.x,
      end.y + 0.016,
      end.z,
    )
    shoe.rotation.z = front ? 0.35 : -0.196
    for (const side of [-1, 1]) {
      const fastener = add(
        rail,
        'Bracket bolt',
        new T.CylinderGeometry(0.0048, 0.0048, 0.006, 6),
        f.chrome,
        end.x + 0.021 * side,
        end.y + 0.01 + 0.021 * side * Math.tan(shoe.rotation.z),
        end.z,
      )
      fastener.rotation.z = shoe.rotation.z
    }
    const length = front ? 0.24 : 0.337
    add(
      group,
      'Gas spring',
      new T.CylinderGeometry(0.011, 0.011, length, 12),
      f.dark,
      0,
      length / 2,
      0,
    )
    add(group, 'Collar', new T.CylinderGeometry(0.0135, 0.0135, 0.019, 12), f.seal, 0, length, 0)
    const rod = add(
      group,
      (front ? 'Front' : 'Rear') + (s > 0 ? 'Ram_L' : 'Ram_R'),
      new T.CylinderGeometry(0.005, 0.005, 1, 12),
      f.chrome,
    )
    add(group, 'Ball joint', new T.SphereGeometry(0.017, 12, 8), f.dark)
    add(
      pivot.children[0],
      'Gas strut eye',
      new T.SphereGeometry(0.019, 12, 8),
      f.dark,
      end.x,
      end.y,
      end.z,
    )
    return () => {
      const axis = end
        .clone()
        .sub(pivot.position)
        .applyQuaternion(pivot.quaternion)
        .add(pivot.position)
        .sub(base)
      const span = axis.length()
      group.quaternion.setFromUnitVectors(V(0, 1, 0), axis.normalize())
      rod.scale.y = span - length
      rod.position.y = mix(length, span, 0.5)
    }
  })
  return (amount: number) => {
    pivot.rotation.z = (front ? -1.155 : 1.34) * amount
    rods.forEach((update) => update())
  }
}
