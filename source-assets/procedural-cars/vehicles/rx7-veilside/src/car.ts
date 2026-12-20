import { installLivery } from './livery'
export type Style = 'plain' | 'han' | 'renown'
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
  car.name = 'Mazda RX-7 • FD3S • VeilSide Fortune'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  createBody(body, finish)
  createEngine(body, finish)
  const cabin = createCabin(body, finish)
  const { setDisplay, column, wheel } = cabin
  reduceBatches(wheel)
  reduceBatches(column)
  column.position.set(-0.021, 0.574, -0.369)
  column.rotation.set(0, Math.PI / 2, 0.252, 'ZXY')
  column.add(wheel)
  car.add(column)
  const { openDoors, openTrunk, setWindows } = createCanopy(body, car, finish, () => {})
  const { openHood, headlights } = createNose(body, car, finish, () => {})
  const frontLights = createBumper(body, finish)
  const spoiler = new T.Group()
  spoiler.name = 'Rear_Wing'
  const wingLights = createWing(spoiler, finish)
  car.add(spoiler)
  const setWing = (visible: boolean) => {
    spoiler.visible = visible
  }
  const tailLights = createTail(body, finish)
  const livery = installLivery(car, finish)
  for (const name of [
    'Body',
    'Rear_Wing',
    'Trunk lid',
    'Hood skin',
    'RX-7 bonnet',
    'Left door',
    'Right door',
  ]) {
    const group = car.getObjectByName(name)
    if (group instanceof T.Group) reduceBatches(group)
  }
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
  function steer(position: number) {
    wheel.rotation.z = 0.25 * T.MathUtils.clamp(position, -1, 1) * 14.3
    wheels.steer(position)
  }
  function lights(low: boolean, brake = false, high = false, fog = false) {
    headlights(low, high, fog)
    frontLights(low, high, fog)
    tailLights(brake, low || high || fog)
    wingLights(brake)
  }
  function setPaint(rgb: number, metal: number, style: Style) {
    livery.apply(rgb, metal, style)
    cabin.setStyle(style)
    wheels.setStyle(style)
  }
  lights(false)
  openHood(0)
  openTrunk(0)
  setPaint(0xe5e4e0, 0.245, 'plain')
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
    setWindows,
    openTrunk,
    setPaint,
    setSportWheels: wheels.setSport,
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
      /needle/i.test(o.name)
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
