import { createHood } from './hood'
import { createEngine } from './engine'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { createBody } from './body'
import { createNose } from './nose'
import { createWheels } from './wheels'
import { createTail, createWing } from './tail'
import { createCabin } from './cabin'
import { createCanopy } from './canopy'
import { createFinish } from './geometry'

export function buildVeneno() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = '2013 Lamborghini Veneno • LP 750-4'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  createBody(body, finish)
  createEngine(body, finish)
  const { setDisplay, column, wheel } = createCabin(body, finish)
  reduceBatches(wheel)
  reduceBatches(column)
  column.position.set(-0.372, 0.662, 0.395)
  column.rotation.set(0, Math.PI / 2, 0.32, 'ZXY')
  column.add(wheel)
  car.add(column)
  const { openDoors, setWindows } = createCanopy(body, car, finish, reduceBatches)
  const frontLights = createNose(body, finish)
  const openHood = createHood(body, car, finish, reduceBatches)
  const tailLights = createTail(body, finish)
  const wing = new T.Group()
  wing.name = 'Veneno_Wing'
  createWing(wing, finish)
  reduceBatches(wing)
  car.add(wing)
  const setWing = (on: boolean) => {
    wing.visible = on
  }
  reduceBatches(body)
  const setup = (sport: boolean) => {
    const root = new T.Group()
    root.name = sport ? 'Sport_20_21' : 'Veneno_20_21'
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
    const centreAngle = 0.259 * rack
    const curvature = Math.tan(centreAngle) / 2.7
    wheel.rotation.z = centreAngle * 14.8
    for (const hub of wheels.front)
      hub.rotation.y = Math.atan2(2.7 * curvature, 1 - hub.position.z * curvature)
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
  // The cowling uses its own copy of the paint for its fade-out animation.
  const bodyPaint = new Set<T.MeshPhysicalMaterial>([finish.paint])
  car.traverse((part) => {
    if (part instanceof T.Mesh && part.material.name === finish.paint.name) bodyPaint.add(part.material)
  })
  function setPaint(color: number, metalness: number) {
    for (const material of bodyPaint) {
      material.color.setHex(color)
      material.metalness = metalness
    }
  }
  function lights(on: boolean, brake = false) {
    frontLights(on)
    tailLights(brake, on)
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
    setDisplay,
    setWing,
    setPaint,
    openHood,
    openDoors,
    steer,
    setSportWheels,
    setWindows,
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
