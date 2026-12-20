import { createHood } from './hood'
import { createEngine } from './engine'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { createBody } from './body'
import { createNose } from './nose'
import { createWheels } from './wheels'
import { createTail } from './tail'
import { createCabin } from './cabin'
import { createCanopy } from './canopy'
import { createFinish } from './geometry'

import { createTrunk } from './trunk'
export type Style = 'plain' | 'toretto'
export function buildCharger() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = '1970 Dodge Charger R/T • 426 HEMI'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  finish.paint.name = 'R/T • body'
  createBody(body, finish)
  const engine = createEngine(body, finish, reduceBatches)
  const cabin = createCabin(body, finish, reduceBatches)
  const { column, wheel } = cabin
  reduceBatches(wheel)
  reduceBatches(column)
  column.position.set(-0.17, 0.762, 0.407)
  column.rotation.set(0, Math.PI / 2, 0.32, 'ZXY')
  column.add(wheel)
  car.add(column)
  const { openDoors, setWindows } = createCanopy(body, car, finish, reduceBatches)
  const nose = createNose(body, car, finish, reduceBatches)
  const hood = createHood(body, car, finish, reduceBatches)
  const tail = createTail(body, finish)
  const trunk = createTrunk(body, car, finish, reduceBatches)
  reduceBatches(body)
  const trim: T.Object3D[] = []
  car.traverse((o) => {
    if (o.name === 'Quarter stripe' || o.name === 'Door scoop') trim.push(o)
  })
  function setPaint(rgb: number, metal: number, style: Style) {
    const movie = style === 'toretto'
    finish.paint.color.setHex(movie ? 0x07080b : rgb)
    finish.paint.metalness = movie ? 0.219 : metal
    finish.paint.roughness = movie ? 0.19 : 0.255
    finish.paint.clearcoat = movie ? 0.61 : 0.52
    finish.paint.clearcoatRoughness = movie ? 0.128 : 0.19
    for (const obj of trim) obj.visible = !movie
    for (const part of [nose, hood, tail, engine, trunk, cabin]) part.setMovie(movie)
  }
  const setDisplay = (rpm: number) => {
    cabin.setDisplay(rpm)
    engine.setRPM(rpm)
  }
  const setup = (sport: boolean) => {
    const root = new T.Group()
    root.name = sport ? 'American_Racing_200S' : 'Rallye_15'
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
    const curvature = Math.tan(centreAngle) / 2.921
    wheel.rotation.z = centreAngle * 15.7
    for (const hub of wheels.front)
      hub.rotation.y = Math.atan2(2.921 * curvature, 1 - hub.position.z * curvature)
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
  function lights(low: boolean, brake = false, high = false, park = false) {
    nose.frontLights(low, high, park)
    tail.lights(brake, low || high || park)
  }
  setPaint(0xf45509, 0.225, 'plain')
  setDisplay(850)
  lights(false)
  return {
    car,
    body,
    finish,
    setDisplay,
    setPaint,
    lights,
    popUp: nose.popUp,
    openHood: hood.openHood,
    openTrunk: trunk.openTrunk,
    openDoors,
    steer,
    setSportWheels,
    setWindows,
  }
}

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
