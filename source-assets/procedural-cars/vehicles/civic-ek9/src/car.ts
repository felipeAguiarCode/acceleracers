import { installLivery } from './livery'
export type Style = 'plain' | 'spoon' | 'mugen'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createBody, buildSkirts } from './body'
import { createCanopy } from './canopy'
import { createCargo } from './cargo'
import { createTail, createWing } from './tail'
import { createEngine } from './engine'
import { createWheels } from './wheels'
import { createNose } from './front'
import { createBumper } from './bumper'
import { createCabin } from './cabin'

import { createFinish } from './geometry'

export function buildCivic() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Honda Civic Type R • EK9 • 1999'
  body.name = 'Body'
  car.add(body)
  const f = createFinish()
  createBody(body, f)
  const setEngineStyle = createEngine(body, f, reduceBatches)
  const setSkirts = buildSkirts(car, f)
  const cabin = createCabin(body, f, reduceBatches)
  const { column, wheel } = cabin
  reduceBatches(wheel)
  reduceBatches(column)
  column.position.set(-0.175, 0.663, -0.353)
  column.rotation.set(0, Math.PI / 2, 0.272, 'ZXY')
  column.add(wheel)
  car.add(column)
  const { openDoors, setWindows, openTrunk, lid } = createCanopy(body, car, f, () => {})
  const { openHood, frontLights, setStyle: setFrontStyle } = createNose(body, car, f, () => {})
  const setBumper = createBumper(body, f)
  const tail = createTail(body, lid, f)
  const wing = new T.Group()
  wing.name = 'Rear spoiler'
  wing.userData.dynamic = true
  lid.add(wing)
  const { highStop, setStyle: setWingStyle } = createWing(wing, f)
  const setWing = (visible: boolean) => {
    wing.visible = visible
  }
  const setCargo = createCargo(body, f, reduceBatches)
  const livery = installLivery(car, f)
  reduceBatches(body)
  reduceBatches(lid)
  for (const name of ['Hood skin', 'Left door', 'Right door']) {
    const group = car.getObjectByName(name)
    if (group instanceof T.Group) reduceBatches(group)
  }
  const setup = (name: Style) => {
    const root = new T.Group()
    root.name = 'Axles_' + name
    return { root, ...createWheels(root, name) }
  }
  const sets = new Map<Style, ReturnType<typeof setup>>()
  let wheels = setup('plain')
  sets.set('plain', wheels)
  car.add(wheels.root)
  let rack = 0
  function steer(value: number) {
    rack = T.MathUtils.clamp(value, -1, 1)
    const angle = 0.278 * rack
    wheel.rotation.z = angle * 15.7
    const curve = Math.tan(angle) / 2.62
    for (const hub of wheels.front)
      hub.rotation.y = Math.atan2(2.62 * curve, 1 - hub.position.z * curve)
  }
  function setWheels(style: Style) {
    let chosen = sets.get(style)
    if (!chosen) {
      chosen = setup(style)
      sets.set(style, chosen)
      chosen.root.traverse(fixNormals)
    }
    if (chosen === wheels) return
    car.remove(wheels.root)
    wheels = chosen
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
  function lights(low: boolean, brake = false, high = false, park = false) {
    frontLights(low, high, park)
    tail.lights(brake, low || high || park)
    highStop(brake)
  }
  function setPaint(rgb: number, metal: number, style: Style) {
    livery.apply(rgb, metal, style)
    setWingStyle(style)
    setFrontStyle(style)
    setBumper(style)
    tail.setStyle(style)
    setCargo(style)
    setEngineStyle(style)
    setSkirts(style !== 'plain')
    cabin.setStyle(style)
  }
  openHood(0)
  openTrunk(0)
  lights(false)
  setPaint(0xf5f2e3, 0.215, 'plain')
  cabin.setDisplay(900)
  return {
    car,
    body,
    lights,
    steer,
    setPaint,
    setWheels,
    setWing,
    openDoors,
    openHood,
    openTrunk,
    setWindows,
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
      o.name === 'Tachometer needle'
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
