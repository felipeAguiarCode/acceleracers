import { createBumper } from './bumper'
import { createEngine } from './engine'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { createBody } from './body'
import { createNose } from './front'
import { createWheels } from './wheels'
import { createTail, createWing } from './tail'
import { createCabin } from './cabin'
import { createCanopy } from './canopy'
import { createFinish } from './geometry'

export function buildRX7() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Mazda RX-7 • FD3S • Type R Bathurst R • 2001'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  createBody(body, finish)
  createEngine(body, finish)
  const { setDisplay, column, wheel } = createCabin(body, finish)
  reduceBatches(wheel)
  reduceBatches(column)
  column.position.set(-0.021, 0.574, -0.369)
  column.rotation.set(0, Math.PI / 2, 0.252, 'ZXY')
  column.add(wheel)
  car.add(column)
  const openDoors = createCanopy(body, car, finish, reduceBatches)
  const { openHood, raiseLamps } = createNose(body, car, finish, reduceBatches)
  const frontLights = createBumper(body, finish)
  const spoiler = new T.Group()
  spoiler.name = 'Rear_Wing'
  const wingLights = createWing(spoiler, finish)
  reduceBatches(spoiler)
  car.add(spoiler)
  const setWing = (visible: boolean) => {
    spoiler.visible = visible
  }
  const tailLights = createTail(body, finish)
  reduceBatches(body)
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
      if (Math.abs(n.lengthSq() - 1) > 1e-6) {
        if (n.lengthSq() < 1e-9 && i > 0) n.fromBufferAttribute(a, i - 1)
        if (n.lengthSq() < 1e-9) n.set(0, 1, 0)
        n.normalize()
        a.setXYZ(i, n.x, n.y, n.z)
      }
    }
  })
  // Positive angles turn left. Steering arms use a shared centre of rotation.
  function steer(position: number) {
    const angle = 0.274 * T.MathUtils.clamp(position, -1, 1)
    wheel.rotation.z = angle * 14.3
    const invRadius = Math.tan(angle) / 2.425
    for (const hub of wheels.front) {
      hub.rotation.y = Math.atan2(2.425 * invRadius, 1 - hub.position.z * invRadius)
    }
  }
  function lights(on: boolean, brake = false) {
    frontLights(on)
    tailLights(brake, on)
    wingLights(brake)
  }
  lights(true)
  return {
    car,
    body,
    wheels,
    finish,
    lights,
    steer,
    setDisplay,
    setWing,
    openHood,
    openDoors,
    raiseLamps,
  }
}

// Merge fixed parts only. Wheel pivots, lenses, sprites and glass retain their transforms.
function reduceBatches(body: T.Group) {
  const groups = new Map<T.Material, T.Mesh[]>()
  body.updateMatrixWorld(true)
  body.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material.transparent || o.children.length) return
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
        g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
      g.applyMatrix4(o.matrixWorld)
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
