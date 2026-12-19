import * as T from 'three'
import { V, mix, mat, clamp, patch, sweep, trace, type Finish } from './geometry'
import { deckBase, tools } from './body'
export function createCap(car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    lid = new T.Group()
  pivot.name = 'Engine_lid'
  lid.name = 'Super Charger deck'
  const hinge = V(0.605, 0.857, 0)
  const pocket = mat(0x0b0c0e, 0.13, 0.68)
  pocket.name = 'Intercooler vents'
  const top = (x: number, z: number) => V(x, deckBase(x).y + 0.006 * (1 - (z / 0.629) ** 2), z)
  const surface = (u: number, t: number) => top(mix(0.602, 1.315, u), mix(-0.629, 0.629, t))
  patch(lid, 'Mid-engine lid', f.paint, 36, 44, surface)
  patch(lid, 'Hood liner', pocket, 24, 22, (u, v) => surface(u, v).add(V(0, -0.014, 0)))
  for (const edge of [0, 1]) {
    sweep(lid, 'Deck gap', f.seal, 0.0025, (t) => surface(t, edge))
    sweep(lid, 'Shut line', f.seal, 0.0027, (t) => surface(edge, t))
    patch(lid, 'Rear return', f.paint, 22, 2, (u, v) => surface(edge, u).add(V(0, -v * 0.014, 0)))
    patch(lid, 'Lid hem', f.paint, 22, 2, (u, v) => surface(u, edge).add(V(0, -v * 0.014, 0)))
  }
  for (const s of [1, -1]) {
    const { panel, block } = tools(lid, s)
    const vent = (u: number, v: number) => {
      const p = top(mix(0.778, 1.235, u), mix(0.137, 0.566, v))
      p.y += 0.037 - 0.011 * u
      return p
    }
    panel('Raised intercooler vent', pocket, 22, 22, vent)
    for (const i of [0, 1]) {
      const side = i ? 1 : -1
      panel('Flange', f.paint, 22, 6, (u, v) => {
        const p = vent(u, i)
        return p.lerp(top(p.x, p.z + 0.033 * side), v)
      })
      panel('Vent frame', f.paint, 22, 6, (u, v) => {
        const p = vent(i, u)
        return p.lerp(top(p.x + 0.047 * side, p.z), v)
      })
    }
    for (let i = 0; i < 19; i++) {
      const p = vent((i + 0.34) / 19, 0.5)
      const fin = block('Deck louvre', f.paint, p.add(V(0, 0.003, 0)), [0.017, 0.007, 0.433], 0.002)
      fin.rotation.z = -0.278
    }
    for (const v of [0, 1, 0.501]) {
      const p = vent(0.5, v)
      const rib = block('Central rib', f.paint, p.add(V(0, 0.003, 0)), [0.461, 0.012, 0.014], 0.002)
      rib.rotation.z = -0.042
    }
    for (const z of [0.16, 0.54])
      trace(
        lid,
        'Deck reinforcement',
        f.dark,
        0.011,
        [0.621, 0.984, 1.29].map((x) => top(x, z * s).add(V(0, -0.019, 0))),
      )
    block('Hinge', f.dark, V(0.646, 0.844, 0.382), [0.083, 0.021, 0.051])
  }
  merge(lid)
  pivot.position.copy(hinge)
  lid.position.copy(hinge).negate()
  pivot.add(lid)
  car.add(pivot)
  return (fraction: number) => {
    pivot.rotation.z = 1.126 * clamp(fraction)
  }
}
