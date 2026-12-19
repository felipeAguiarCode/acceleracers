import { installRallyKit } from './rally'
import { createLuggage, installStays } from './luggage'
import { createEngine } from './engine'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { createBody } from './body'
import { createNose } from './front'
import { createWheels } from './wheels'
import { createTail } from './tail'
import { createCabin } from './cabin'
import { createCanopy, createLiftback } from './canopy'
import { createFinish } from './geometry'

export function buildCelica() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Toyota Celica GT-Four ST205 WRC 1994'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  createBody(body, finish)
  createEngine(body, finish)
  const cabin = createCabin(body, finish)
  const { openDoors, setWindows } = createCanopy(body, car, finish, reduceBatches)
  const { openHood, frontLights } = createNose(body, car, finish, reduceBatches)
  const lift = new T.Group()
  lift.name = 'Liftback'
  lift.position.set(0.736, 1.204, 0)
  const hatch = new T.Group()
  hatch.name = 'Rear glass and deck'
  const highStop = createLiftback(body, hatch, finish)
  const { tailLights, setWing } = createTail(body, hatch, finish)
  createLuggage(body, hatch, finish)
  hatch.position.copy(lift.position).negate()
  lift.add(hatch)
  car.add(lift)
  const openTrunk = installStays(car, lift, finish)
  openTrunk(0)
  const setLivery = installRallyKit(car, finish, hatch)
  reduceBatches(body)
  reduceBatches(hatch)
  const wheels = createWheels(car)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const material = o.material as T.Material
    if (!material.name) material.name = o.name || 'Trim'
    // Collapsed ends of parametric strips can have coincident vertices.
    const a = o.geometry.getAttribute('normal')
    const n = new T.Vector3()
    for (let i = 0; i < a.count; i++) {
      n.fromBufferAttribute(a, i)
      if (n.lengthSq() < 1e-9) {
        if (i > 0) n.fromBufferAttribute(a, i - 1)
        if (n.lengthSq() < 1e-9) n.set(0, 1, 0)
        n.normalize()
        a.setXYZ(i, n.x, n.y, n.z)
      }
    }
  })
  function lights(low: boolean, brake = false, high = false, fog = false) {
    frontLights(low, high, fog)
    tailLights(brake, low || high || fog)
    highStop(brake)
  }
  function steer(amount: number) {
    wheels.steer(amount)
    cabin.steer(amount)
  }
  function setPaint(rgb: number, metal: number) {
    finish.paint.color.setHex(rgb)
    finish.paint.metalness = metal
  }
  lights(false)
  openHood(0)
  return {
    car,
    body,
    wheels,
    finish,
    lights,
    setWing,
    openHood,
    openDoors,
    openTrunk,
    setWindows,

    setLivery,
    setPaint,
    steer,
    setSportWheels: wheels.setSport,
    setDisplay: cabin.setDisplay,
  }
}

// Merge fixed parts only. Wheel pivots, lenses, sprites and glass retain their transforms.
function reduceBatches(body: T.Group) {
  const groups = new Map<T.Material, T.Mesh[]>()
  body.updateWorldMatrix(true, true)
  const inverse = body.matrixWorld.clone().invert()
  body.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o.material.transparent ||
      o.children.length ||
      o.name === 'ST205 flank' ||
      o.name === 'Side moulding' ||
      o.name === 'Sill' ||
      o.name === 'Door moulding'
    )
      return
    for (let node: T.Object3D | null = o; node; node = node.parent) {
      if (node.userData.dynamic) return
    }
    const current = groups.get(o.material) ?? []
    current.push(o)
    groups.set(o.material, current)
  })
  for (const [material, items] of groups) {
    if (items.length < 2) continue
    const parts = items.map((o) => {
      const g = o.geometry.clone() as T.BufferGeometry
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
      if (!g.attributes.uv)
        g.setAttribute(
          'uv',
          new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2),
        )
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
      return g
    })
    const merged = mergeGeometries(parts)
    if (merged) {
      const obj = new T.Mesh(merged, material)
      obj.name = material.name || items[0].name
      body.add(obj)
      items.forEach((o) => {
        o.removeFromParent()
        o.geometry.dispose()
      })
    }
    parts.forEach((g) => g.dispose())
  }
  const empty: T.Group[] = []
  body.traverse((o) => {
    if (o instanceof T.Group && !o.children.length) empty.push(o)
  })
  empty.forEach((o) => o.removeFromParent())
}
