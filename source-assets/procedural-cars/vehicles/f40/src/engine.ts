import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, trace, tex, V, type Finish, type XYZ } from './geometry'

// The intercoolers sit just under the vents in the transparent rear lid.
export function createEngine(body: T.Group, f: Finish) {
  const alloy = mat(0xb7bac0, 0.64, 0.37)
  const fins = mat(0xe3e4e8, 0.48, 0.36)
  const steel = mat(0x45494d, 0.72, 0.33)
  const red = mat(0xb8120b, 0.22, 0.46)
  const brass = mat(0xe2a645, 0.8, 0.26)
  const { dark, chrome, seal } = f
  alloy.name = 'V8 • cast alloy'
  fins.name = 'V8 • heat exchanger fins'
  steel.name = 'V8 • steel'
  red.name = 'V8 • crinkle red'
  brass.name = 'V8 • brass fittings'

  function block(name: string, material: T.Material, center: XYZ, size: XYZ, fillet = 0) {
    const shape = fillet ? new RoundedBoxGeometry(...size, 1, fillet) : new T.BoxGeometry(...size)
    return add(body, name, shape, material, ...center)
  }
  function tube(material: T.Material, radius: number, a: XYZ, b: XYZ, sides = 10) {
    const p = V(...a),
      q = V(...b)
    const geo = new T.CylinderGeometry(radius, radius, p.distanceTo(q), sides)
    const mesh = add(body, 'Pipe', geo, material)
    mesh.position.lerpVectors(p, q, 0.5)
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(p).normalize())
  }

  block('Undertray', seal, [1.18, 0.323, 0], [1.24, 0.026, 1.136])
  for (const x of [0.568, 1.792]) {
    block('Bulkhead', dark, [x, 0.524, 0], [0.016, 0.412, 1.136])
  }
  block('V8', steel, [1, 0.493, 0], [0.658, 0.266, 0.344], 0.055)
  block('Bell housing', alloy, [1.501, 0.507, 0], [0.428, 0.26, 0.348], 0.075)
  block('Charge manifold', alloy, [0.897, 0.746, 0], [0.297, 0.124, 0.255], 0.045)
  for (let n = -3; n <= 3; n++) {
    if (Math.abs(n) < 2) continue
    block('Manifold rib', steel, [0.897, 0.81, n * 0.025], [0.221, 0.01, 0.008])
  }
  const plaque = mat(0xffffff, 0.46, 0.36)
  plaque.map = tex(512, 144, (c) => {
    c.fillStyle = '#22222c'
    c.fillRect(0, 0, 512, 144)
    c.strokeStyle = '#d2d6d8'
    c.lineWidth = 5
    c.strokeRect(6, 6, 500, 132)
    c.fillStyle = '#eceef4'
    c.font = 'bold 102px Georgia,serif'
    c.textAlign = 'center'
    c.fillText('Ferrari', 256, 108, 425)
    c.fillRect(108, 40, 256, 7)
  })
  add(
    body,
    'Plenum badge',
    new T.PlaneGeometry(0.216, 0.061).rotateX(-Math.PI / 2),
    plaque,
    0.897,
    0.812,
    0,
  )
  tube(steel, 0.016, [0.683, 0.736, -0.559], [0.683, 0.736, 0.559])

  for (const side of [-1, 1]) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, side * z]
    const bend = (material: T.Material, radius: number, points: XYZ[]) =>
      trace(
        body,
        'Hose',
        material,
        radius,
        points.map((p) => V(...at(...p))),
        9,
        false,
        12,
      )
    block('Wheel arch liner', dark, at(1.18, 0.526, 0.561), [1.239, 0.416, 0.014])
    block('Chassis rail', dark, at(1.11, 0.665, 0.498), [1.025, 0.054, 0.053])
    block('Cylinder head', red, at(1, 0.617, 0.153), [0.535, 0.123, 0.184], 0.016).rotation.x =
      -side * 0.45
    for (let n = 0; n < 4; n++) {
      const x = 0.779 + n * 0.072
      tube(alloy, 0.026, at(x, 0.748, 0.087), at(x, 0.622, 0.181))
      bend(red, 0.006, [
        [x, 0.639, 0.214],
        [x, 0.7, 0.24],
        [0.717, 0.7 + n * 0.008, 0.272],
        [0.63, 0.581, 0.35],
      ])
    }
    // Braided loom, clips and the fasteners beside the charge coolers.
    for (const x of [0.763, 0.845, 0.927, 1.011, 1.107, 1.198, 1.284]) {
      tube(steel, 0.009, at(x, 0.703, 0.488), at(x, 0.723, 0.488), 6)
      tube(chrome, 0.007, at(x, 0.722, 0.488), at(x, 0.726, 0.488), 6)
    }
    for (let i = 0; i < 3; i++) {
      const dz = i * 0.013
      bend(steel, 0.004, [
        [0.71, 0.642, 0.341 + dz],
        [0.75, 0.697, 0.395 + dz],
        [0.925, 0.735, 0.433 + dz],
        [1.17, 0.723, 0.431 + dz],
        [1.399, 0.617, 0.388 + dz],
      ])
    }
    for (const x of [1.086, 1.217]) {
      tube(steel, 0.012, at(x, 0.67, 0.119), at(x, 0.697, 0.119), 9)
      tube(chrome, 0.009, at(x, 0.689, 0.119), at(x, 0.703, 0.119), 6)
    }
    // Rubber bellows and clamps where the pressure pipes meet the plenum.
    bend(alloy, 0.041, [
      [0.875, 0.75, 0.109],
      [0.875, 0.75, 0.215],
      [0.91, 0.749, 0.272],
      [1.018, 0.718, 0.296],
    ])
    tube(red, 0.045, at(0.875, 0.75, 0.151), at(0.875, 0.75, 0.213))
    for (const z of [0.157, 0.2]) tube(chrome, 0.047, at(0.875, 0.75, z), at(0.875, 0.75, z + 0.009))

    // Longitudinal aluminium fins cover a darker stack of transverse plates.
    block('Intercooler', steel, at(1.157, 0.705, 0.295), [0.311, 0.106, 0.23], 0.009)
    for (let i = 0; i < 15; i++) {
      block('Core plate', dark, at(1.024 + 0.019 * i, 0.758, 0.295), [0.011, 0.003, 0.227])
    }
    for (let i = 0; i < 12; i++) {
      block('Fin', fins, at(1.157, 0.761, 0.185 + 0.02 * i), [0.306, 0.011, 0.009])
    }
    for (const x of [1, 1.314]) {
      block('End tank', alloy, at(x, 0.704, 0.295), [0.048, 0.117, 0.235], 0.016)
      for (const z of [0.207, 0.383]) tube(chrome, 0.006, at(x, 0.76, z), at(x, 0.767, z), 6)
    }
    for (let i = 0; i < 5; i++) {
      const dx = i * 0.022
      block('Air filter rib', steel, at(1.565 + dx, 0.629, 0.44), [0.007, 0.008, 0.126])
    }
    bend(alloy, 0.037, [
      [1.313, 0.705, 0.295],
      [1.393, 0.687, 0.302],
      [1.462, 0.595, 0.32],
      [1.473, 0.48, 0.329],
    ])
    tube(red, 0.043, at(1.439, 0.632, 0.318), at(1.469, 0.568, 0.324))
    tube(chrome, 0.046, at(1.442, 0.625, 0.318), at(1.446, 0.616, 0.319))
    block('Air filter', alloy, at(1.59, 0.53, 0.44), [0.302, 0.198, 0.192], 0.033)
    block('Filter seam', steel, at(1.59, 0.558, 0.44), [0.306, 0.008, 0.195])
    tube(steel, 0.018, at(1.355, 0.748, 0.025), at(1.478, 0.715, 0.518))
    tube(steel, 0.013, at(1.475, 0.714, 0.518), at(1.743, 0.414, 0.467))
    bend(dark, 0.014, [
      [0.725, 0.49, 0.464],
      [0.855, 0.681, 0.487],
      [1.075, 0.728, 0.452],
      [1.406, 0.712, 0.487],
    ])
    tube(dark, 0.053, at(1.401, 0.653, 0.493), at(1.401, 0.735, 0.493))
    tube(brass, 0.033, at(1.401, 0.735, 0.493), at(1.401, 0.742, 0.493), 16)
    tube(steel, 0.012, at(1.401, 0.742, 0.493), at(1.401, 0.755, 0.493), 6)
  }
  bendDuct()
  function bendDuct() {
    const spine = [
      V(1.667, 0.6, 0.341),
      V(1.532, 0.681, 0.26),
      V(1.467, 0.682, 0.114),
      V(1.432, 0.664, -0.018),
    ]
    trace(body, 'Inlet duct', alloy, 0.069, spine, 14, false, 12)
    tube(steel, 0.073, [1.434, 0.664, -0.01], [1.418, 0.657, -0.061])
    tube(chrome, 0.077, [1.426, 0.661, -0.04], [1.423, 0.66, -0.052])
    tube(steel, 0.046, [0.766, 0.492, -0.462], [0.766, 0.712, -0.462], 16)
    tube(chrome, 0.043, [0.766, 0.712, -0.462], [0.766, 0.733, -0.462], 16)
    tube(brass, 0.026, [0.766, 0.733, -0.462], [0.766, 0.744, -0.462], 8)
  }
}
