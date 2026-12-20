import * as T from 'three'
import { V, add, mix, sweep, patch, mat, PI, type Finish } from './geometry'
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
        patch(trunkPanel, 'Hem', f.paint, n, 2, (u, v) => seam(u).add(V(v * 0.005, -0.021 * v, 0)))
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
  const tint = new T.MeshPhysicalMaterial({
    color: 0x788998,
    metalness: 0.23,
    roughness: 0.105,
    clearcoat: 0.71,
    transparent: true,
    opacity: 0.3,
    side: T.DoubleSide,
    depthWrite: false,
  })
  tint.name = 'Transparent engine bonnet'
  patch(deckPanel, 'Engine glass', tint, 42, 34, (u, v) => hatch(2 * u - 1, v))
  for (const s of [-1, 1]) {
    const rail = (t: number) => hatch(s, t)
    sweep(body, 'Engine seal', f.seal, 0.0043, rail)
    sweep(deckPanel, 'Perimeter tube', f.dark, 0.013, (u) => rail(u).add(V(0, -0.02, -0.014 * s)))
    patch(body, 'Lateral engine bay wall', f.seal, 24, 4, (u, v) =>
      rail(u).add(V(0, -0.66 * v, 0.018 * s * v)),
    )
    patch(deckPanel, 'Engine lid reveal', f.dark, 15, 32, (u, v) =>
      hatch(s * mix(0.698, 1, u), v).add(V(0, 0.003, 0)),
    )
    patch(deckPanel, 'Glass gasket', f.seal, 4, 32, (u, v) =>
      hatch(s * mix(0.689, 0.712, u), v).add(V(0, 0.005, 0)),
    )
    for (let i = 0; i < 10; i++) {
      const start = 0.075 + i * 0.076
      patch(deckPanel, 'Cooling blade', f.dark, 12, 6, (u, v) =>
        hatch(s * mix(0.729, 0.978, u), start + 0.061 * v).add(
          V(0.006 * v, 0.008 + 0.03 * v * Math.sin(PI * u) ** 0.38, 0),
        ),
      )
      patch(deckPanel, 'Cooling aperture', f.seal, 12, 2, (u, v) =>
        hatch(s * mix(0.729, 0.978, u), start + 0.061).add(
          V(0.005, 0.006 + 0.031 * v * Math.sin(PI * u) ** 0.38, 0),
        ),
      )
    }
  }
  for (const k of [0, 1]) {
    const panel = (t: number) => hatch(t * 2 - 1, k)
    patch(deckPanel, 'Rear vent surround', f.dark, 32, 8, (u, v) =>
      hatch(2 * u - 1, k + (k ? -0.167 : 0.066) * v).add(V(0, 0.004, 0)),
    )
    sweep(deckPanel, 'Lid reinforcement', f.dark, 0.019, (t) => panel(t).add(V(0, -0.018, 0)))
    patch(body, 'Engine bay bulkhead', f.seal, 36, 3, (u, v) => panel(u).add(V(0, -0.69 * v, 0)))
  }
  const satin = mat(0x262933, 0.57, 0.315)
  for (let i = -10; i <= 10; i++)
    patch(deckPanel, 'Rear grille fins', satin, 10, 5, (u, v) =>
      hatch((i + 0.3 * u) * 0.076, 0.849 + v * 0.12).add(V(0, 0.007 + 0.02 * Math.sin(PI * v), 0)),
    )
  for (const s of [-1, 1]) {
    patch(body, 'Windshield cowl', f.dark, 32, 4, (u, v) =>
      screenBase(u * s).add(V(0.022 * v, -0.14 * v, 0)),
    )
  }
  return { openHood, openTrunk, deckPanel, trunkPanel }
}
function installStays(car: T.Group, pivot: T.Group, f: Finish, front: boolean) {
  const rods = [1, -1].map((s) => {
    const group = new T.Group()
    group.name = (front ? 'Front' : 'Rear') + (s > 0 ? 'Stay_L' : 'Stay_R')
    const base = front ? V(-1.465, 0.644, 0.476 * s) : V(0.799, 0.918, 0.551 * s)
    const end = front ? V(-1.87, 0.543, 0.468 * s) : V(1.359, 0.89, 0.557 * s)
    group.position.copy(base)
    car.add(group)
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
