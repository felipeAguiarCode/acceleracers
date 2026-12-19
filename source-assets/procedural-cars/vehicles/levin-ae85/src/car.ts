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

export function buildLevin() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Toyota Corolla Levin SR • AE85 • 1983'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  createBody(body, finish)
  createEngine(body, finish)
  const { setDisplay, column, wheel } = createCabin(body, finish)
  reduceBatches(wheel)
  reduceBatches(column)
  column.position.set(-0.105, 0.632, -0.35)
  column.rotation.set(0, Math.PI / 2, 0.266, 'ZXY')
  column.add(wheel)
  car.add(column)
  const { openDoors, setWindows } = createCanopy(body, car, finish, reduceBatches)
  const { openHood } = createNose(body, car, finish, reduceBatches)
  const frontLights = createBumper(body, finish)
  const spoiler = new T.Group()
  spoiler.name = 'Rear_Wing'
  const wingLights = createWing(spoiler, finish)
  reduceBatches(spoiler)
  car.add(spoiler)
  spoiler.visible = false
  const setWing = (visible: boolean) => {
    spoiler.visible = visible
  }
  const tailLights = createTail(body, finish)
  reduceBatches(body)
  const setup = (sport: boolean) => {
    const root = new T.Group()
    root.name = sport ? 'Sport_15' : 'SR_13'
    const parts = createWheels(root, sport)
    return { root, ...parts }
  }
  const original = setup(false)
  let alternative: ReturnType<typeof setup> | undefined
  let wheels = original
  car.add(wheels.root)
  let rack = 0
  const steer = (value: number) => {
    rack = T.MathUtils.clamp(value, -1, 1)
    const centreAngle = 0.274 * rack
    const curvature = Math.tan(centreAngle) / 2.4
    wheel.rotation.z = centreAngle * 14.3
    for (const hub of wheels.front)
      hub.rotation.y = Math.atan2(2.4 * curvature, 1 - hub.position.z * curvature)
  }
  // Keep just one complete set under the vehicle at a time. Only the selected
  // set goes into the GLB. Reuse the other wheel meshes on subsequent swaps.
  const setSportWheels = (on: boolean) => {
    if (on && !alternative) {
      alternative = setup(true)
      alternative.root.traverse(fixNormals)
    }
    const selected = on && alternative ? alternative : original
    if (wheels === selected) return
    car.remove(wheels.root)
    wheels = selected
    car.add(wheels.root)
    steer(rack)
  }
  function fixNormals(o: T.Object3D) {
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
  }
  car.traverse(fixNormals)
  function setPaint(color: number, lowerColor: number, metalness: number) {
    finish.paint.color.setHex(color)
    finish.paint.metalness = metalness
    finish.lower.color.setHex(lowerColor)
    const solid = color === lowerColor
    finish.lower.metalness = solid ? metalness : 0.16
    finish.lower.clearcoat = solid ? finish.paint.clearcoat : 0.16
    finish.lower.roughness = solid ? finish.paint.roughness : 0.42
  }
  function lights(on: boolean, brake = false) {
    frontLights(on)
    tailLights(brake, on)
    wingLights(brake)
  }
  lights(false)
  return {
    car,
    body,
    get wheels() {
      return wheels
    },
    finish,
    lights,
    steer,
    setDisplay,
    setWing,
    openHood,
    openDoors,
    setWindows,
    setSportWheels,
    setPaint,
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
      o.name === 'Tachometer needle' ||
      o.children.length
    )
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
