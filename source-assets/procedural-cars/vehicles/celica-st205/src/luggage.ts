import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { type Finish, V, add, mat, patch, mix, trace, sweep, PI, tex } from './geometry'

export function createLuggage(body: T.Group, hatch: T.Group, f: Finish) {
  const carpet = mat(0x242733, 0.02, 0.89)
  carpet.name = 'Anthracite cargo carpet'
  const rubber = mat(0x17181d, 0.02, 0.71)
  rubber.name = 'Spare tyre'
  const enamel = mat(0xe9e9e6, 0.35, 0.284)
  enamel.name = 'Spare wheel'
  const red = mat(0xd91d21, 0.15, 0.45)
  red.name = 'Rally equipment'
  const belt = mat(0xe63916, 0.055, 0.71)
  belt.name = 'Cargo restraints'
  const metal = mat(0x9fa6ab, 0.78, 0.26)
  metal.name = 'Ratchet'
  function block(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    b = 0.009,
  ) {
    return add(body, 'Load floor', new RoundedBoxGeometry(w, h, d, 2, b), m, x, y, z)
  }
  function disk(m: T.Material, r: number, h: number, x: number, y: number, z: number) {
    return add(body, 'Fastener', new T.CylinderGeometry(r, r, h, 24), m, x, y, z)
  }
  block(carpet, 1.49, 0.369, 0, 0.88, 0.045, 1.336)
  block(carpet, 1.156, 0.573, 0, 0.064, 0.448, 1.241)
  block(carpet, 1.866, 0.59, 0, 0.069, 0.449, 1.42)
  block(f.dark, 1.895, 0.822, 0, 0.053, 0.032, 1.362)
  for (const s of [-1, 1]) {
    block(carpet, 1.48, 0.598, 0.63 * s, 0.86, 0.451, 0.132, 0.046)
    patch(body, 'Cargo well', carpet, 48, 10, (u, v) =>
      V(1.13 + u * 0.78, 0.78 + 0.073 * v, s * (0.564 + 0.136 * v)),
    )
    sweep(body, 'Hatch lip', f.seal, 0.012, (t) =>
      V(1.161 + 0.75 * t, 0.861, s * (0.664 - 0.012 * t)),
    )
    block(f.dark, 1.878, 0.839, s * 0.375, 0.064, 0.015, 0.563)
    for (let i = 0; i < 14; i++)
      block(metal, 1.877, 0.849, (0.104 + i * 0.04) * s, 0.043, 0.004, 0.004)
  }
  // A compact spare and a fabric tool case under the liftback.
  const cx = 1.526,
    cy = 0.505,
    cz = -0.106
  function ring(m: T.Material, r: number, t: number, h: number) {
    add(body, 'Spare wheel', new T.TorusGeometry(r, t, 10, 72).rotateX(PI / 2), m, cx, h, cz)
  }
  const band = (m: T.Material, r: number, h: number, y: number) =>
    add(body, 'Barrel', new T.CylinderGeometry(r, r, h, 72, 1, true), m, cx, y, cz)
  band(rubber, 0.299, 0.154, cy)
  disk(rubber, 0.288, 0.2, cx, cy, cz)
  for (const side of [-1, 1]) ring(rubber, 0.267, 0.032, cy + side * 0.073)
  ring(rubber, 0.254, 0.005, 0.605)
  ring(rubber, 0.229, 0.005, 0.606)
  for (let i = 0; i < 5; i++) ring(f.seal, 0.2976, 0.0026, 0.446 + i * 0.029)
  for (let i = 0; i < 50; i++) {
    const a = (2 * PI * i) / 50
    for (const k of [-1, 1]) {
      const m = block(
        rubber,
        cx + 0.297 * Math.sin(a),
        cy + k * 0.047,
        cz + 0.297 * Math.cos(a),
        0.029,
        0.077,
        0.007,
        0.002,
      )
      m.rotation.set(0, a, 0.19 * k, 'YXZ')
    }
  }
  disk(f.dark, 0.207, 0.013, cx, 0.606, cz)
  band(enamel, 0.209, 0.023, 0.617)
  ring(enamel, 0.206, 0.008, 0.631)
  disk(enamel, 0.067, 0.025, cx, 0.628, cz)
  for (let i = 0; i < 15; i++) {
    const a = (2 * PI * i) / 15
    const arm = block(
      enamel,
      cx + 0.129 * Math.sin(a),
      0.629,
      cz + 0.129 * Math.cos(a),
      0.025,
      0.021,
      0.15,
      0.005,
    )
    arm.rotation.y = a
  }
  for (let i = 0; i < 5; i++) {
    const a = (2 * PI * i) / 5
    disk(f.dark, 0.011, 0.006, cx + 0.049 * Math.sin(a), 0.641, cz + 0.049 * Math.cos(a))
  }
  disk(f.seal, 0.032, 0.011, cx, 0.642, cz)
  for (const s of [-1, 1]) {
    patch(
      body,
      'Diagonal straps',
      belt,
      62,
      5,
      (u, v) => {
        const t = 2 * u - 1
        return V(
          cx + 0.315 * t,
          0.654 - 0.19 * Math.max(0, Math.abs(t) - 0.43) ** 1.37,
          0.268 * t * s + cz + 0.042 * (v - 0.5),
        )
      },
      s < 0,
    )
    for (const side of [-1, 1]) {
      const bx = cx + 0.316 * side,
        bz = cz + 0.268 * s * side
      block(metal, bx, 0.48, bz, 0.025, 0.024, 0.069)
      trace(body, 'Strap anchor', metal, 0.004, [
        V(bx, 0.407, bz - 0.014),
        V(bx, 0.473, bz),
        V(bx, 0.407, bz + 0.014),
      ])
    }
  }
  block(metal, cx, 0.659, cz, 0.07, 0.012, 0.078)
  block(f.dark, cx, 0.67, cz, 0.05, 0.013, 0.052)
  block(red, cx, 0.679, cz, 0.029, 0.005, 0.029)
  block(f.dark, 1.505, 0.497, 0.387, 0.526, 0.204, 0.225, 0.041)
  block(red, 1.505, 0.587, 0.387, 0.525, 0.073, 0.231, 0.031)
  block(f.seal, 1.505, 0.558, 0.387, 0.534, 0.018, 0.237)
  for (const x of [1.344, 1.666]) {
    block(f.seal, x, 0.584, 0.384, 0.028, 0.082, 0.243)
    block(metal, x, 0.588, 0.264, 0.035, 0.032, 0.009)
  }
  const badge = mat(0xffffff, 0.05, 0.58)
  badge.name = 'Toyota emergency kit'
  badge.map = tex(512, 256, (c) => {
    c.fillStyle = '#c71518'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#ffffff'
    c.font = '900 88px Arial'
    c.textAlign = 'center'
    c.fillText('TOYOTA', 256, 116)
    c.font = 'bold 38px Arial'
    c.fillText('R A L L Y   K I T', 256, 184)
  })
  patch(body, 'Toolkit patch', badge, 2, 2, (u, v) =>
    V(1.505 + 0.115 * (0.5 - v), 0.6246, 0.387 + 0.197 * (0.5 - u)),
  )
  for (const s of [-1, 1]) {
    const x = 1.57 + s * 0.15
    block(f.dark, x, 0.83, 0.618, 0.051, 0.044, 0.015)
    block(enamel, x, 0.837, 0.608, 0.034, 0.019, 0.011)
  }
  add(hatch, 'Latch', new RoundedBoxGeometry(0.063, 0.044, 0.112, 2, 0.012), f.dark, 1.864, 0.889, 0)
  trace(hatch, 'Lock', metal, 0.006, [
    V(1.875, 0.876, -0.028),
    V(1.884, 0.845, -0.024),
    V(1.884, 0.845, 0.024),
    V(1.875, 0.876, 0.028),
  ])
}

// Telescoping gas springs follow actual ball joints, even during animation export.
export function installStays(car: T.Group, pivot: T.Group, f: Finish) {
  const rods = [1, -1].map((s) => {
    const group = new T.Group()
    group.name = s > 0 ? 'Stay_L' : 'Stay_R'
    const base = V(1.081, 0.858, 0.602 * s)
    const end = V(1.54, 0.98, 0.633 * s)
    group.position.copy(base)
    car.add(group)
    const length = 0.338
    add(
      group,
      'Gas spring',
      new T.CylinderGeometry(0.011, 0.011, length, 12),
      f.dark,
      0,
      length / 2,
      0,
    )
    add(group, 'Collar', new T.CylinderGeometry(0.0135, 0.0135, 0.019, 12), f.seal, 0, length, 0)
    const rod = add(
      group,
      s > 0 ? 'Ram_L' : 'Ram_R',
      new T.CylinderGeometry(0.005, 0.005, 1, 12),
      f.chrome,
    )
    add(group, 'Ball joint', new T.SphereGeometry(0.017, 12, 8), f.dark)
    add(
      pivot.children[0],
      'Gas strut eye',
      new T.SphereGeometry(0.019, 12, 8),
      f.dark,
      end.x,
      end.y,
      end.z,
    )
    return () => {
      const axis = end
        .clone()
        .sub(pivot.position)
        .applyQuaternion(pivot.quaternion)
        .add(pivot.position)
        .sub(base)
      const span = axis.length()
      group.quaternion.setFromUnitVectors(V(0, 1, 0), axis.normalize())
      rod.scale.y = span - length
      rod.position.y = mix(length, span, 0.5)
    }
  })
  return (amount: number) => {
    pivot.rotation.z = 1.107 * amount
    rods.forEach((update) => update())
  }
}
