import * as T from 'three'
import { V, add, mix, sweep, patch, mat, type Finish } from './geometry'
import { noseEdge, noseSkin, hoodEdge, hood, screenBase, hatch, TOP } from './shape'
export function createCovers(body: T.Group, car: T.Group, f: Finish) {
  function mount(front: boolean) {
    const pivot = new T.Group(),
      panel = new T.Group()
    pivot.name = front ? 'Trunk' : 'Engine'
    panel.name = front ? 'Luggage cover' : 'V12 cover'
    pivot.position.copy(front ? V(-1.542, 0.759, 0) : V(TOP, 0.912, 0))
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
      [0, 0.461, 62],
      [0.461, 0.81, 46],
      [0.81, 0.969, 42],
    ]) {
      const edge = (u: number) => mix(a, b, u)
      const surround = (u: number, v: number) => {
        const z = edge(u) * s
        return noseSkin(mix(noseEdge(z).x, hoodEdge(Math.abs(z)), v), z)
      }
      patch(body, 'Bull nose', f.paint, n, 39, surround, s < 0)
      if (a >= 0.81) continue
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
            z = s * Math.min(0.459, edge(u) * 0.999)
          return p.lerp(V(k ? -1.512 : a === 0 ? -2.082 : mix(-2.082, -1.512, u), 0.244, z), v)
        })
      }
    }
    sweep(trunkPanel, 'Pressed rib', f.dark, 0.012, (t) =>
      hood(s * 0.417, t).add(V(0.008, -0.04, 0)),
    )
    sweep(trunkPanel, 'Stiffener', f.dark, 0.013, (t) =>
      hood(s * 0.431 * (1 - t), t).add(V(0.008, -0.039, 0)),
    )
    patch(body, 'Front wheelhouse return', f.seal, 18, 3, (u, v) =>
      V(mix(-2.084, -1.511, u), mix(0.238, 0.474 + 0.168 * u, v), s * (0.46 + 0.075 * v)),
    )
    patch(body, 'Frunk sill', f.dark, 12, 4, (u, v) =>
      V(mix(-2.081, -1.512, u), 0.243, s * mix(0.456, 0.7, v)),
    )
  }
  const vent = mat(0x08090c, 0.08, 0.76)
  vent.name = 'Deck • open vents'
  const bonnet = (u: number, v: number) =>
    hatch(u, v).add(V(0, 0.018 * (1 - u * u) * Math.sin(v * Math.PI), 0))
  patch(deckPanel, 'Deck frame', f.paint, 72, 56, (u, v) => bonnet(2 * u - 1, v))
  patch(deckPanel, 'Liner', f.dark, 32, 30, (u, v) => bonnet(2 * u - 1, v).add(V(0, -0.013, 0)))
  for (const s of [-1, 1]) {
    const rail = (t: number) => hatch(s, t)
    sweep(body, 'Engine seal', f.seal, 0.0043, rail)
    sweep(deckPanel, 'Perimeter tube', f.dark, 0.013, (u) => rail(u).add(V(0, -0.02, -0.014 * s)))
    patch(body, 'Lateral engine bay wall', f.seal, 24, 4, (u, v) =>
      rail(u).add(V(0, -0.66 * v, 0.018 * s * v)),
    )
    for (let k = 0; k < 5; k++) {
      const aperture = (u: number, v: number) => {
        const t = 0.125 + k * 0.167 + 0.086 * v
        const z = 0.127 + 0.672 * u + 0.035 * t - 0.06 * (1 - v) * u * u
        return bonnet(z * s, t).add(V(0, 0.003, 0))
      }
      patch(deckPanel, 'Recess', vent, 23, 8, aperture)
      for (let i = 0; i < 3; i++)
        sweep(deckPanel, 'Vent bars', f.dark, 0.003, (u) =>
          aperture(u, 0.175 + 0.295 * i).add(V(0, 0.001, 0)),
        )
      patch(deckPanel, 'Louvre', f.paint, 34, 8, (u, v) =>
        aperture(u, -0.51 + 0.707 * v).add(V(0, 0.023 * v * Math.sin(Math.PI * u) ** 0.22, 0)),
      )
      patch(deckPanel, 'Louvre throat', f.seal, 36, 4, (u, v) =>
        aperture(u, 0.197).add(V(0, 0.023 * v * Math.sin(Math.PI * u) ** 0.22, 0)),
      )
    }
  }
  for (const k of [0, 1]) {
    const edge = (u: number) => hatch(u * 2 - 1, k)
    sweep(deckPanel, 'Panel return', f.dark, 0.015, (u) => edge(u).add(V(0, -0.015, 0)))
    patch(body, 'Bay bulkhead', f.seal, 28, 4, (u, v) => edge(u).add(V(0, -0.68 * v, 0)))
  }
  const stop = mat(0xa41511, 0.18, 0.26)
  stop.name = 'Third brake light'
  patch(body, 'Center stop lamp', stop, 24, 5, (u, v) =>
    V(0.677, 1.041 + 0.021 * v, (u - 0.5) * 0.279),
  )
  const setThirdBrake = (on: boolean) => {
    stop.emissive.setHex(on ? 0xff1107 : 0x260000)
    stop.emissiveIntensity = on ? 4 : 1
  }
  setThirdBrake(false)
  for (const s of [-1, 1]) {
    patch(body, 'Windshield cowl', f.dark, 32, 4, (u, v) =>
      screenBase(u * s).add(V(0.022 * v, -0.14 * v, 0)),
    )
  }
  return { openHood, openTrunk, deckPanel, trunkPanel, setThirdBrake }
}
function installStays(car: T.Group, pivot: T.Group, f: Finish, front: boolean) {
  const rods = [1, -1].map((s) => {
    const group = new T.Group()
    group.name = (front ? 'Front' : 'Rear') + (s > 0 ? 'Stay_L' : 'Stay_R')
    const base = front ? V(-1.618, 0.602, 0.482 * s) : V(0.806, 0.845, 0.54 * s)
    const end = front ? V(-1.98, 0.533, 0.469 * s) : V(1.389, 0.859, 0.548 * s)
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
    pivot.rotation.z = (front ? -1.217 : 1.358) * amount
    rods.forEach((update) => update())
  }
}
