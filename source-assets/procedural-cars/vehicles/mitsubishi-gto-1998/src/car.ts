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

export function buildGTO() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Mitsubishi GTO Twin Turbo • 1998 E-Z16A'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  createBody(body, finish)
  createEngine(body, finish)
  const { setDisplay, column, wheel } = createCabin(body, finish)
  reduceBatches(wheel)
  reduceBatches(column)
  column.position.set(-0.101, 0.638, -0.373)
  column.rotation.set(0, Math.PI / 2, 0.27, 'ZXY')
  column.add(wheel)
  car.add(column)
  const { openDoors, setWindows } = createCanopy(body, car, finish, reduceBatches)
  const openHood = createNose(body, car, finish, reduceBatches)

  reduceBatches(body)
  // The update of August 1998 is a second set of exterior panels, not
  // a second matching car. Doors, glass, mechanics and cockpit stay mounted.
  const createExterior = (late: boolean) => {
    const panels = new T.Group()
    panels.name = late ? 'GF-Z16A' : 'E-Z16A'
    const bumper = new T.Group()
    bumper.name = 'Nose'
    const rear = new T.Group()
    rear.name = 'Tail'
    const wing = new T.Group()
    wing.name = 'Rear_Wing'
    const frontLights = createBumper(bumper, finish, late)
    const tailLights = createTail(rear, finish, late)
    const wingLights = createWing(wing, finish, late)
    for (const part of [bumper, rear, wing]) {
      reduceBatches(part)
      panels.add(part)
    }
    return { panels, wing, frontLights, tailLights, wingLights }
  }
  const early = createExterior(false)
  let facelift: ReturnType<typeof createExterior> | undefined
  let active = early
  car.add(active.panels)
  let lamps = false,
    braking = false
  function lights(on: boolean, brake = false) {
    lamps = on
    braking = brake
    active.frontLights(on)
    active.tailLights(brake, on)
    active.wingLights(brake)
  }
  const setWing = (visible: boolean) => {
    active.wing.visible = visible
  }
  function setFacelift(late: boolean) {
    if (late && !facelift) {
      facelift = createExterior(true)
      facelift.panels.traverse(fixNormals)
    }
    const next = late && facelift ? facelift : early
    if (next === active) return
    next.wing.visible = active.wing.visible
    car.remove(active.panels)
    active = next
    car.add(active.panels)
    car.name = 'Mitsubishi GTO Twin Turbo • 1998 ' + active.panels.name
    lights(lamps, braking)
  }
  const setup = (sport: boolean) => {
    const root = new T.Group()
    root.name = sport ? 'Sport_18' : 'GTO_18'
    const parts = createWheels(root, sport)
    return { root, ...parts }
  }
  const original = setup(false)
  let alternative: ReturnType<typeof setup> | undefined
  let wheels = original
  car.add(wheels.root)
  let rack = 0
  let rearAssist = false
  const steer = (value: number) => {
    rack = T.MathUtils.clamp(value, -1, 1)
    const centreAngle = 0.315 * rack
    const curvature = Math.tan(centreAngle) / 2.47
    wheel.rotation.z = centreAngle * 13.55
    // In the overhead demonstrator, use a limited in-phase deflection.
    // The parked car defaults to straight rear wheels.
    const rearAngle = rearAssist ? T.MathUtils.degToRad(1.5) * rack : 0
    for (const hub of wheels.root.children) if (hub.name.startsWith('Hub_R')) hub.rotation.y = rearAngle
    for (const hub of wheels.front)
      hub.rotation.y = Math.atan2(2.47 * curvature, 1 - hub.position.z * curvature)
  }
  function setRearSteer(enabled: boolean) {
    rearAssist = enabled
    steer(rack)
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
  function setPaint(color: number, metalness: number) {
    finish.paint.color.setHex(color)
    finish.paint.metalness = metalness
  }
  lights(false)
  return {
    car,
    body,
    finish,
    get wheels() {
      return wheels
    },
    lights,
    steer,
    setRearSteer,
    setDisplay,
    setWing,
    openHood,
    openDoors,
    setWindows,
    setSportWheels,
    setPaint,
    setFacelift,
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
      o.name === 'Boost needle' ||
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
