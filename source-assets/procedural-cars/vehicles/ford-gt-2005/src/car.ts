import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createFinish, V, add } from './geometry'
import { buildBody } from './body'
import { createCabin } from './cabin'
import { createEngine } from './engine'
import { createTail } from './tail'
import { createNose } from './nose'
import { createWheels } from './wheels'
import { createFrunk } from './frunk'
import { canopy } from './canopy'
import { clamshell, cooling, hood } from './deck'
import { paintShop } from './livery'

function hinge(car: T.Group, name: string, x: number, y: number) {
  const pivot = new T.Group(),
    panel = new T.Group()
  pivot.name = name
  panel.name = name + ' shell'
  pivot.position.set(x, y, 0)
  panel.position.copy(pivot.position).negate()
  pivot.add(panel)
  car.add(pivot)
  return { pivot, panel }
}
export function buildGt() {
  const car = new T.Group(),
    body = new T.Group(),
    f = createFinish()
  car.name = 'Ford GT 2005'
  body.name = 'Chassis'
  car.add(body)
  const rear = hinge(car, 'Clamshell', 2.154, 0.77)
  const front = hinge(car, 'FrontHood', -1.832, 0.551)
  buildBody(body, f)
  const cabin = createCabin(body, f)
  const { openDoors, setWindows } = canopy(body, car, f)
  const { frontLights } = createNose(body, f)
  const { tailLights } = createTail(body, rear.panel, f)
  createEngine(body, f)
  const trunkBin = new T.Group()
  body.add(trunkBin)
  createFrunk(trunkBin, f)
  trunkBin.position.y = -0.032
  hood(front.panel, f)
  clamshell(rear.panel, f)
  cooling(body, f)
  const setPaint = paintShop(car, f)
  setPaint(0xc90811, 0.204, 'plain')
  for (const root of [
    body,
    front.panel,
    rear.panel,
    car.getObjectByName('Door shell L')!,
    car.getObjectByName('Door shell R')!,
  ])
    reduceBatches(root as T.Group)
  const wheels = createWheels(car)
  const axis = V(0, 1, 0)
  const struts = [-1, 1].map((s) => {
    const obj = new T.Group()
    obj.name = 'Stay_' + (s > 0 ? 'L' : 'R')
    obj.position.set(1.79, 0.732, s * 0.638)
    car.add(obj)
    add(obj, 'Lift support', new T.CylinderGeometry(0.014, 0.014, 0.38, 14), f.dark, 0, 0.19, 0)
    const ram = add(
      obj,
      'Ram_' + (s > 0 ? 'L' : 'R'),
      new T.CylinderGeometry(0.007, 0.007, 1, 12),
      f.chrome,
    )
    return (a: number) => {
      const direction = V(1.073, 0.832, s * 0.638)
        .sub(rear.pivot.position)
        .applyAxisAngle(V(0, 0, 1), a)
        .add(rear.pivot.position)
        .sub(obj.position)
      ram.scale.y = direction.length() - 0.36
      ram.position.y = 0.36 + ram.scale.y / 2
      obj.quaternion.setFromUnitVectors(axis, direction.normalize())
    }
  })
  function openHood(t: number) {
    rear.pivot.rotation.z = -1.023 * t
    for (const update of struts) update(rear.pivot.rotation.z)
  }
  function openTrunk(t: number) {
    front.pivot.rotation.z = 1.24 * t
  }
  function steer(t: number) {
    wheels.steer(t)
    cabin.steer(t)
  }
  function lights(low: boolean, brake: boolean, high: boolean, fog: boolean) {
    frontLights(low, high, fog)
    tailLights(brake, low || high || fog)
  }
  openHood(0)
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
  return {
    car,
    body,
    setPaint,
    setWindows,
    openDoors,
    openTrunk,
    openHood,
    steer,
    lights,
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
      o.name === 'Tachometer_needle'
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
