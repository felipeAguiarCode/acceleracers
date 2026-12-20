import * as T from 'three'
import { V, add, mix, sweep, patch, mat, type Finish } from './geometry'
import { noseEdge, noseSkin, hoodEdge, hood, screenBase, hatch, TOP } from './shape'
export function createCovers(body: T.Group, car: T.Group, f: Finish) {
  function mount(front: boolean) {
    const pivot = new T.Group(),
      panel = new T.Group()
    pivot.name = front ? 'Trunk' : 'Engine'
    panel.name = front ? 'Luggage cover' : 'V12 cover'
    pivot.position.copy(front ? V(-1.542, 0.759, 0) : V(TOP, 1.074, 0))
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
  // Three overlapping panes. The outside corners sweep down into the black
  // ceramic mask and the inner two joints are edged in polished glass.
  const edgeGlass = mat(0x87a1ac, 0.42, 0.21)
  edgeGlass.name = 'Polished glass perimeter'
  const frit = mat(0x0d1017, 0.38, 0.19)
  frit.name = 'Silkscreened glass'
  const pane = (index: number, u: number, v: number) => {
    const z = Math.abs(u)
    const corner = (index === 2 ? 0.044 : 0.069) * Math.max(0, (z - 0.63) / 0.37) ** 1.32
    const t = 0.108 + 0.276 * index + 0.286 * v + corner
    return hatch(0.941 * u, t).add(V(0, 0.004 + 0.028 * v, 0))
  }
  for (let i = 0; i < 3; i++) {
    patch(deckPanel, 'Tempered slat', tint, 64, 12, (u, v) => pane(i, 2 * u - 1, v))
    const edge = (t: number) => pane(i, 2 * t - 1, 1)
    sweep(deckPanel, 'Glass rim', edgeGlass, 0.0027, edge, 76)
    sweep(deckPanel, 'Glass underside', f.seal, 0.0035, (t) => edge(t).add(V(0, -0.005, 0)), 76)
    for (const s of [-1, 1]) {
      patch(deckPanel, 'Glass ledge', frit, 24, 5, (u, v) =>
        pane(i, s * (0.699 + 0.301 * u), v).add(V(0, 0.0012, 0)),
      )
      patch(deckPanel, 'Glass hem', f.seal, 20, 2, (u, v) => pane(i, s, u).add(V(0, -0.033 * v, 0)))
      patch(deckPanel, 'Glass corner mask', frit, 16, 8, (u, v) =>
        pane(i, s * mix(0.7 - 0.083 * (1 - v) ** 2, 0.7, u), v).add(V(0, 0.0011, 0)),
      )
    }
  }
  for (const s of [-1, 1]) {
    const rail = (t: number) => hatch(s, t)
    sweep(body, 'Engine seal', f.seal, 0.0043, rail)
    sweep(deckPanel, 'Perimeter tube', f.dark, 0.013, (u) => rail(u).add(V(0, -0.02, -0.014 * s)))
    patch(body, 'Lateral engine bay wall', f.seal, 24, 4, (u, v) =>
      rail(u).add(V(0, -0.66 * v, 0.018 * s * v)),
    )
    patch(
      deckPanel,
      'Deck frame',
      f.paint,
      4,
      36,
      (u, v) => hatch(s * mix(0.931, 0.997, u), v),
      s === 1,
    )
    patch(deckPanel, 'Glass gasket', f.seal, 2, 30, (u, v) =>
      hatch(s * mix(0.924, 0.941, u), v).add(V(0, 0.002, 0)),
    )
    for (const t of [0.175, 0.446, 0.716]) {
      const a = rail(t)
      add(
        deckPanel,
        'Retainer',
        new T.BoxGeometry(0.058, 0.022, 0.047),
        f.dark,
        a.x,
        a.y - 0.014,
        a.z - 0.034 * s,
      )
    }
  }
  for (const k of [0, 1]) {
    const panel = (t: number) => hatch(t * 2 - 1, k)
    sweep(deckPanel, 'Lid reinforcement', f.dark, 0.019, (t) => panel(t).add(V(0, -0.018, 0)))
    patch(body, 'Engine bay bulkhead', f.seal, 36, 3, (u, v) => panel(u).add(V(0, -0.69 * v, 0)))
  }
  // Flush painted header and LED stop strip in the trailing return.
  patch(deckPanel, 'Deck frame', f.paint, 52, 9, (u, v) =>
    hatch(2 * u - 1, v * 0.105).add(V(0, 0.007 + 0.023 * v, 0)),
  )
  patch(deckPanel, 'Stop lamp recess', frit, 56, 3, (u, v) =>
    hatch(2 * u - 1, 0.105).add(V(0, mix(-0.031, 0.03, v), 0)),
  )
  patch(deckPanel, 'Upper return', frit, 56, 3, (u, v) =>
    hatch(2 * u - 1, 0.102 + 0.096 * v).add(V(0, -0.008, 0)),
  )
  patch(deckPanel, 'Trailing finisher', frit, 56, 4, (u, v) =>
    hatch(2 * u - 1, 0.917 + 0.083 * v).add(V(0, 0.003, 0)),
  )
  const stops = mat(0xb3141c, 0.18, 0.21)
  stops.name = 'High mount LED'
  const lamp = (u: number, v: number) =>
    hatch(0.894 * (u - 0.5), 0.105).add(V(0.002, -0.006 + 0.025 * v, 0))
  patch(deckPanel, 'Lens', stops, 36, 4, lamp)
  const diodes = mat(0xe6232f, 0.085, 0.24)
  diodes.name = 'Third brake light'
  for (let j = 0; j < 27; j++) {
    const p = lamp((j + 0.5) / 27, 0.5)
    add(deckPanel, 'Stop diode', new T.BoxGeometry(0.004, 0.012, 0.012), diodes, p.x, p.y, p.z)
  }
  const setThirdBrake = (on: boolean) => {
    stops.emissive.setHex(on ? 0xff0411 : 0x310001)
    diodes.emissive.setHex(on ? 0xff4c3e : 0x4a0202)
    diodes.emissiveIntensity = on ? 5 : 0.3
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
    const base = front ? V(-1.618, 0.602, 0.482 * s) : V(0.806, 0.894, 0.541 * s)
    const end = front ? V(-1.98, 0.533, 0.469 * s) : V(1.389, 0.867, 0.548 * s)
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
