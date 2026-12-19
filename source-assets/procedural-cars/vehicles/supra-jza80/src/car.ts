import { createBumper } from './bumper'
import { createWing } from './wing'
import { createEngine } from './engine'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { createBody } from './body'
import { createNose } from './front'
import { createWheels } from './wheels'
import { createTail } from './tail'
import { createCabin } from './cabin'
import { createCanopy } from './canopy'
import { createFinish } from './geometry'

export function buildSupra() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Toyota Supra RZ (JZA80) 1994 2JZ-GTE'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  createBody(body, finish)
  createEngine(body, finish)
  const setDisplay = createCabin(body, finish)
  const openDoors = createCanopy(body, car, finish, reduceBatches)
  const openHood = createNose(body, car, finish, reduceBatches)
  const frontLights = createBumper(body, finish)
  const spoiler = new T.Group()
  spoiler.name = 'Rear_Wing'
  createWing(spoiler, finish)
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
      if (n.lengthSq() < 1e-9) {
        if (i > 0) n.fromBufferAttribute(a, i - 1)
        if (n.lengthSq() < 1e-9) n.set(0, 1, 0)
        n.normalize()
        a.setXYZ(i, n.x, n.y, n.z)
      }
    }
  })
  function lights(on: boolean, brake = false) {
    frontLights(on)
    tailLights(brake, on)
  }
  lights(true)
  return { car, body, wheels, finish, lights, setDisplay, setWing, openHood, openDoors }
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
