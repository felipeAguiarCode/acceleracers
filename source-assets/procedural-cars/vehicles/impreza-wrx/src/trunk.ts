import * as T from 'three'
import { V, mix, patch, sweep, add, mat, tex, type Finish } from './geometry'
import { deck } from './canopy'
import { createLuggage } from './luggage'
import { createWing } from './wing'
import { createTail } from './tail'

export function createTrunk(body: T.Group, car: T.Group, f: Finish) {
  const hinge = new T.Group(),
    lid = new T.Group(),
    wing = new T.Group()
  hinge.name = 'Trunk'
  hinge.position.set(1.53, 0.989, 0)
  lid.position.copy(hinge.position).negate()
  lid.name = 'Trunk lid'
  wing.name = 'Rear spoiler'
  wing.userData.dynamic = true
  car.add(hinge)
  hinge.add(lid)
  lid.add(wing)
  const extent = 0.703 / 0.75
  const top = (u: number, v: number) => deck(extent * (2 * u - 1), v)
  patch(lid, 'Trunk skin', f.paint, 84, 36, top)
  patch(lid, 'Boot liner', f.dark, 52, 24, (u, v) => top(u, v).add(V(0, -0.024, 0)))
  sweep(body, 'Trunk seal', f.seal, 0.004, (t) => top(t, 0))
  const fabric = mat(0x383b44, 0.06, 0.92)
  fabric.name = 'Luggage compartment • charcoal'
  fabric.map = tex(512, 512, (c) => {
    let seed = 33
    c.fillStyle = '#ebedf1'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#13192466'
    const rand = () => {
      seed = Math.imul(48271, seed) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < 60311; i++) c.fillRect(512 * rand(), 512 * rand(), 1, 2)
  })
  add(body, 'Floor', new T.BoxGeometry(0.506, 0.046, 1.25), fabric, 1.781, 0.402, 0)
  add(body, 'Rear threshold', new T.BoxGeometry(0.035, 0.304, 1.426), f.seal, 2.029, 0.462, 0)
  add(body, 'Rubber threshold', new T.BoxGeometry(0.042, 0.024, 0.776), f.dark, 2.038, 0.62, 0)
  add(body, 'Latch plate', new T.BoxGeometry(0.044, 0.009, 0.106), f.chrome, 2.038, 0.635, 0)
  add(body, 'Latch opening', new T.BoxGeometry(0.024, 0.012, 0.065), f.dark, 2.038, 0.635, 0)
  add(body, 'Luggage bulkhead', new T.BoxGeometry(0.032, 0.528, 1.34), fabric, 1.521, 0.676, 0)
  const mounts = [1, -1].map((s) => {
    const at = (u: number, v: number) => deck(s * mix(extent, 1, u), v)
    patch(body, 'Boot surround', f.paint, 9, 40, at)
    sweep(body, 'Lid seam', f.dark, 0.0034, (t) => at(0, t))
    sweep(body, 'Gasket', f.seal, 0.011, (t) => at(0, t).add(V(0, -0.012, -0.005 * s)))
    sweep(lid, 'Lid bracing', f.paint, 0.013, (t) => top(0.5 + s * 0.453, t).add(V(0, -0.022, 0)))
    sweep(lid, 'Inner stamping', f.paint, 0.013, (t) =>
      top(0.5 + s * (0.091 + 0.256 * t), 0.143 + 0.717 * t).add(V(0, -0.026, 0)),
    )
    patch(body, 'Wheel well liner', fabric, 28, 14, (u, v) =>
      V(mix(1.525, 2.034, u), mix(0.417, 0.985, v), s * (0.569 + 0.126 * v)),
    )
    patch(body, 'Lateral support', f.dark, 17, 9, (u, v) =>
      at(0, u).add(V(0, -0.68 * v, s * 0.019 * v)),
    )
    const base = V(1.582, 0.751, 0.614 * s)
    const foot = top(0.5 + s * 0.44, 0.695).add(V(0, -0.026, 0))
    const suffix = s === 1 ? '_L' : '_R'
    const stay = new T.Group()
    stay.name = 'RearStay' + suffix
    stay.position.copy(base)
    car.add(stay)
    const length = 0.208
    add(stay, 'Bracket', new T.SphereGeometry(0.017, 14, 10), f.chrome)
    add(stay, 'Support', new T.CylinderGeometry(0.009, 0.011, length, 14), f.dark, 0, length / 2, 0)
    const ram = add(stay, 'RearRam' + suffix, new T.CylinderGeometry(0.005, 0.005, 1, 12), f.chrome)
    add(lid, 'Strut mount', new T.SphereGeometry(0.014, 14, 10), f.chrome, foot.x, foot.y, foot.z)
    return () => {
      const d = foot
        .clone()
        .sub(hinge.position)
        .applyQuaternion(hinge.quaternion)
        .add(hinge.position)
        .sub(base)
      ram.scale.y = d.length() - length
      ram.position.y = length + ram.scale.y / 2
      stay.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
    }
  })
  const openTrunk = (t: number) => {
    hinge.rotation.z = 1.24 * t
    mounts.forEach((move) => move())
  }
  openTrunk(0)
  const rearLamps = createTail(body, lid, f)
  const { highStop, setWingStyle } = createWing(wing, f)
  const tailLights = (brake: boolean, on: boolean) => {
    rearLamps(brake, on)
    highStop(brake)
  }
  createLuggage(body, f)
  return {
    openTrunk,
    setWingStyle,
    lid,
    tailLights,
    setWing: (on: boolean) => {
      wing.visible = on
    },
  }
}
