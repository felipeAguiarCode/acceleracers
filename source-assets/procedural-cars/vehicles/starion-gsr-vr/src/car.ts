import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createBody } from './body'
import { createCanopy, createHood, createLiftback, installStays } from './canopy'
import { createEngine } from './engine'
import { createWheels } from './wheels'
import { createNose } from './nose'
import { createTail } from './tail'
import { createCabin } from './cabin'
import { createLuggage } from './luggage'
import { createFinish } from './geometry'
import { installLivery, type Style } from './livery'

export function buildStarion() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Mitsubishi Starion GSR-VR A187A 1988'
  body.name = 'Body'
  car.add(body)
  const f = createFinish()
  createBody(body, f)
  createEngine(body, f)
  const cabin = createCabin(body, f)
  const { openDoors, setWindows } = createCanopy(body, car, f)
  const openHood = createHood(car, f)
  const { openPods, frontLights, setPlate: frontPlate } = createNose(body, car, f)
  const lift = new T.Group(),
    hatch = new T.Group()
  lift.name = 'Liftback'
  lift.position.set(0.874, 1.267, 0)
  hatch.name = 'Rear glass and deck'
  createLiftback(body, hatch, f)
  const { tailLights, setPlate: backPlate } = createTail(body, hatch, f)
  const { setCargo } = createLuggage(body, hatch, f)
  hatch.position.copy(lift.position).negate()
  lift.add(hatch)
  car.add(lift)
  const openTrunk = installStays(car, lift, f)
  openTrunk(0)
  for (const name of ['Cargo_Road', 'Cargo_Race']) {
    const group = body.getObjectByName(name) as T.Group
    reduceBatches(group)
    group.userData.dynamic = true
  }
  const applyPaint = installLivery(car, body, f)
  reduceBatches(body)
  reduceBatches(hatch)
  for (const name of ['Hood panel', 'Left door', 'Right door'])
    reduceBatches(car.getObjectByName(name) as T.Group)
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
  }
  function steer(amount: number) {
    wheels.steer(amount)
    cabin.steer(amount)
  }
  function setPaint(rgb: number, metal: number, style: Style) {
    const race = style === 'race'
    applyPaint(rgb, metal, race)
    frontPlate(race)
    backPlate(race)
    setCargo(race)
  }
  lights(false)
  openPods(0)
  openHood(0)
  setPaint(0xd51019, 0.205, 'plain')
  return {
    car,
    body,
    wheels,
    finish: f,
    lights,
    openPods,
    openHood,
    openDoors,
    openTrunk,
    setWindows,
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
