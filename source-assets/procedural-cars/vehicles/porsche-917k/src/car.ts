import { createLamps } from './lamps'
import { lens } from './profile'
import { createDeck } from './deck'
import { createEngine } from './engine'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { createBody } from './body'
import { createFrame } from './frame'
import { createWheels } from './wheels'
import { createLivery } from './livery'
import { createCabin } from './cabin'
import { createCanopy } from './canopy'
import { createFinish } from './geometry'

export function build917K() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Porsche 917 K • Salzburg #23 • 1970'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  const livery = createLivery(finish)
  const rear = new T.Group()
  rear.name = 'Rear_clip'
  createBody(body, rear, finish, livery)
  createDeck(rear, finish, livery)
  const { fan } = createEngine(body, finish)
  fan.removeFromParent()
  const shaft = fan.position.clone()
  fan.position.set(0, 0, 0)
  reduceBatches(fan)
  fan.position.copy(shaft)
  car.add(fan)
  const { setDisplay, column, wheel } = createCabin(body, finish)
  reduceBatches(wheel)
  const pose = column.clone(false)
  column.position.set(0, 0, 0)
  column.quaternion.identity()
  reduceBatches(column)
  column.position.copy(pose.position)
  column.quaternion.copy(pose.quaternion)
  column.add(wheel)
  car.add(column)
  const openDoors = createCanopy(body, car, finish, livery, reduceBatches)
  const frontLights = createLamps(body, finish, lens)
  const tailLights = createFrame(body, finish)
  const marks = rear.children.filter((o) => o.userData.raceMark)
  reduceBatches(rear)
  car.add(rear)
  const openHood = (t: number) => {
    rear.visible = t < 0.999
    rear.position.y = t * 0.193
    rear.position.x = t * t * 0.16
  }
  const setScheme = (index: number, marked: boolean) => {
    livery.apply(index, marked)
    for (const o of marks) o.visible = marked
  }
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
  // Positive angles turn left. Steering arms use a shared centre of rotation.
  function steer(position: number) {
    const angle = 0.247 * T.MathUtils.clamp(position, -1, 1)
    wheel.rotation.z = angle * 9.51
    const invRadius = Math.tan(angle) / 2.3
    for (const hub of wheels.front) {
      hub.rotation.y = Math.atan2(2.3 * invRadius, 1 - hub.position.z * invRadius)
    }
  }
  function lights(on: boolean, brake = false) {
    frontLights(on)
    tailLights(brake, on)
  }
  lights(true)
  return { car, body, wheels, finish, lights, steer, setDisplay, setScheme, fan, openHood, openDoors }
}

// Merge fixed parts only. Wheel pivots, lenses, sprites and glass retain their transforms.
function reduceBatches(body: T.Group) {
  const groups = new Map<T.Material, T.Mesh[]>()
  body.updateMatrixWorld(true)
  body.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material.transparent || o.children.length || o.userData.raceMark)
      return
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
