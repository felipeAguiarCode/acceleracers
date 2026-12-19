import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, trace, sweep, V, PI, haloTexture, type Finish, type XYZ } from './geometry'

// Open Kurzheck rear. The entire cradle, the spare and the lights stay on the chassis.
export function createFrame(body: T.Group, f: Finish) {
  const { seal, dark, chrome } = f
  const tube = mat(0x222830, 0.62, 0.32),
    magnesium = mat(0x5d5853, 0.53, 0.47),
    steel = mat(0xa6a9a7, 0.7, 0.32),
    brass = mat(0xc1873c, 0.63, 0.36),
    hot = mat(0x8a7a6f, 0.61, 0.46),
    rubber = mat(0x17171b, 0.025, 0.74),
    ivory = mat(0xc7b682, 0.07, 0.58),
    nylon = mat(0x302e2e, 0.05, 0.8)
  const red = mat(0xb40716, 0.24, 0.19),
    orange = mat(0xf56d0d, 0.18, 0.2)
  for (const [name, material] of Object.entries({
    tube,
    magnesium,
    steel,
    brass,
    hot,
    rubber,
    ivory,
    nylon,
    red,
    orange,
  })) {
    material.name = '917 rear • ' + name
  }
  red.emissive.set(0xff0812)
  orange.emissive.set(0xff5605)
  orange.emissiveIntensity = 0.13
  const bulbs: T.Sprite[] = []
  const halo = haloTexture()
  const axis = V(0, 1, 0)
  function rod(m: T.Material, a: XYZ, b: XYZ, r = 0.012, n = 10, r2 = r, open = false) {
    const d = V(...b).sub(V(...a))
    const geo = new T.CylinderGeometry(r2, r, d.length(), n, 1, open)
    const mesh = add(body, 'Spaceframe', geo, m)
    mesh.position.copy(V(...a).lerp(V(...b), 0.5))
    mesh.quaternion.setFromUnitVectors(axis, d.normalize())
    return mesh
  }
  function box(m: T.Material, c: XYZ, d: XYZ, r = 0) {
    return add(body, 'Mount', r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...c)
  }
  function bolt(x: number, y: number, z: number, r = 0.006) {
    rod(steel, [x - 0.002, y, z], [x + 0.006, y, z], r, 6)
  }
  function run(m: T.Material, r: number, pts: XYZ[]) {
    trace(
      body,
      'Hydraulics',
      m,
      r,
      pts.map((p) => V(...p)),
      6,
      false,
      16,
    )
  }
  function along(m: T.Material, x: number, x2: number, y: number, z: number, r: number, r2 = r, n = 24) {
    return rod(m, [x, y, z], [x2, y, z], r, n, r2)
  }
  // Planar floor and the two open bulkheads.
  box(dark, [-0.37, 0.1165, 0], [2.5, 0.011, 1.126])
  for (const [x, y, z] of [
    [0.214, 0.154, 0.518],
    [0.214, 0.564, 0.544],
    [1.034, 0.525, 0.432],
    [1.675, 0.108, 0.356],
    [1.927, 0.595, 0.851],
    [1.783, 0.348, 0.291],
  ]) {
    rod(tube, [x, y, z], [x, y, -z], 0.013)
  }
  // Magnesium transaxle, ribbed bell housing and pump on the rear cover.
  for (const [x, x2, r, r2] of [
    [0.982, 1.058, 0.153, 0.137],
    [1.058, 1.218, 0.137, 0.121],
    [1.218, 1.433, 0.121, 0.101],
    [1.433, 1.589, 0.101, 0.095],
    [1.589, 1.685, 0.095, 0.081],
  ]) {
    along(magnesium, x, x2, 0.258, 0, r, r2)
    along(magnesium, x2 - 0.012, x2, 0.258, 0, r2 + 0.008)
    if (x > 1.2) {
      for (let k = 0; k < 8; k++) {
        const a = (k * PI) / 4,
          c = Math.cos(a),
          s = Math.sin(a)
        rod(magnesium, [x, 0.258 + r * c, r * s], [x2, 0.258 + r2 * c, r2 * s], 0.006, 6)
        bolt(x2, 0.258 + r2 * c, r2 * s)
      }
    }
  }
  box(magnesium, [1.448, 0.209, 0], [0.52, 0.098, 0.178], 0.024)
  along(tube, 1.691, 1.709, 0.228, 0.018, 0.058, 0.051, 12)
  along(steel, 1.709, 1.72, 0.228, 0.018, 0.042, 0.036, 12)
  along(magnesium, 1.72, 1.73, 0.228, 0.018, 0.021)
  along(steel, 1.676, 1.742, 0.174, -0.061, 0.043, 0.038, 8)
  along(magnesium, 1.742, 1.748, 0.174, -0.061, 0.019)
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    bolt(1.702, 0.258 + 0.077 * Math.cos(a), 0.077 * Math.sin(a))
    bolt(1.742, 0.174 + 0.03 * Math.cos(a), -0.061 + 0.03 * Math.sin(a), 0.004)
  }
  run(tube, 0.006, [
    [1.75, 0.177, -0.06],
    [1.79, 0.138, -0.06],
    [1.77, 0.097, 0.005],
    [1.726, 0.12, 0.14],
    [1.62, 0.133, 0.166],
    [1.493, 0.268, 0.143],
  ])
  run(brass, 0.004, [
    [1.704, 0.227, 0.015],
    [1.765, 0.238, 0.018],
    [1.759, 0.31, 0.012],
    [1.712, 0.331, -0.062],
    [1.452, 0.326, -0.134],
  ])
  rod(brass, [1.758, 0.263, 0.014], [1.758, 0.29, 0.014], 0.009, 6)
  // One pierced, load-bearing bracket over the transmission.
  const shape = new T.Shape()
  const half = [
    [0, 0.366],
    [0.136, 0.311],
    [0.246, 0.311],
    [0.267, 0.273],
    [0.242, 0.248],
    [0.126, 0.248],
    [0.081, 0.281],
    [0, 0.281],
  ]
  const outline = [
    ...half,
    ...half
      .slice(1, -1)
      .reverse()
      .map(([z, y]) => [-z, y]),
  ]
  shape.setFromPoints(outline.map(([z, y]) => new T.Vector2(z, y)))
  for (const [u, v, r] of [
    [0, 0.329, 0.022],
    [-0.061, 0.311, 0.014],
    [0.061, 0.311, 0.014],
    [-0.152, 0.28, 0.018],
    [0.152, 0.28, 0.018],
  ]) {
    const cut = new T.Path()
    cut.absarc(u, v, r, 0, 2 * PI, false)
    shape.holes.push(cut)
  }
  add(
    body,
    'Gearbox bridge',
    new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 10 }),
    steel,
    1.711,
    0,
    0,
  ).rotation.y = PI / 2
  for (const side of [-1, 1]) {
    const pt = (x: number, y: number, z: number): XYZ => [x, y, z * side]
    // Triangulated sills, trailing links and detachable rear light carrier.
    const a = pt(0.214, 0.154, 0.518),
      b = pt(0.214, 0.564, 0.544),
      c = pt(0.721, 0.151, 0.51),
      d = pt(0.789, 0.553, 0.489),
      e = pt(1.034, 0.525, 0.432),
      g = pt(1.313, 0.156, 0.365),
      h = pt(1.675, 0.108, 0.356),
      j = pt(1.927, 0.595, 0.851),
      k = pt(1.927, 0.595, 0.297),
      l = pt(1.783, 0.348, 0.291),
      o = pt(1.537, 0.568, 0.486)
    for (const [p, q] of [
      [a, b],
      [a, c],
      [b, d],
      [b, c],
      [c, d],
      [d, e],
      [c, g],
      [d, g],
      [g, e],
      [e, o],
      [g, o],
      [g, h],
      [o, h],
      [o, j],
      [h, j],
      [h, k],
      [e, k],
      [g, l],
      [l, k],
      [l, h],
    ]) {
      rod(tube, p, q, 0.011)
    }
    rod(tube, b, pt(0.592, 0.548, 0.786))
    rod(tube, pt(0.592, 0.548, 0.786), c)
    rod(tube, pt(0.592, 0.548, 0.786), d)
    // Two padded runners cradle the underside of the spare tyre.
    const pad = pt(1.462, 0.393, 0.292)
    rod(tube, l, pad, 0.012)
    rod(tube, pad, g, 0.009)
    rod(tube, pad, o, 0.009)
    rod(tube, pad, pt(1.462, 0.393, 0), 0.012)
    rod(rubber, pt(1.462, 0.393, 0.113), pt(1.462, 0.393, 0.205), 0.015)
    rod(rubber, pt(1.783, 0.348, 0.105), pt(1.783, 0.348, 0.204), 0.015)
    // CV joints and wishbones terminate inside the rear hubs.
    const hub = pt(1.15, 0.33, 0.68),
      up = pt(1.15, 0.408, 0.645),
      low = pt(1.15, 0.224, 0.65)
    rod(magnesium, pt(1.15, 0.293, 0.036), pt(1.15, 0.308, 0.193), 0.104, 18, 0.068)
    rod(hot, pt(1.15, 0.308, 0.193), hub, 0.016, 12)
    for (const z of [0.187, 0.594]) {
      rod(steel, pt(1.15, 0.316, z), pt(1.15, 0.316, z + 0.052), 0.05, 14)
      for (let t = 0; t < 4; t++) {
        const p = z === 0.187 ? z + 0.05 + t * 0.012 : z - t * 0.012
        rod(
          rubber,
          pt(1.15, 0.316, p),
          pt(1.15, 0.316, p + 0.013),
          0.042 - t * 0.005,
          12,
          0.036 - t * 0.005,
        )
      }
    }
    rod(magnesium, low, up, 0.039, 10)
    for (const [p, q] of [
      [e, up],
      [o, up],
      [g, low],
      [c, low],
      [d, up],
    ]) {
      rod(tube, p, q, 0.014)
      rod(
        steel,
        q,
        V(...q)
          .lerp(V(...p), 0.17)
          .toArray(),
        0.017,
      )
    }
    const bottom = V(...pt(1.206, 0.215, 0.581)),
      top = V(...pt(1.095, 0.517, 0.443))
    const at = (t: number) => bottom.clone().lerp(top, t)
    rod(brass, bottom.toArray(), at(0.57).toArray(), 0.027, 14)
    rod(chrome, at(0.535).toArray(), top.toArray(), 0.012, 12)
    for (const t of [0.14, 0.84]) rod(steel, at(t).toArray(), at(t + 0.044).toArray(), 0.047, 16)
    rod(magnesium, top.toArray(), e, 0.016)
    rod(magnesium, bottom.toArray(), low, 0.014)
    const align = new T.Quaternion().setFromUnitVectors(axis, top.clone().sub(bottom).normalize())
    sweep(
      body,
      'Coil spring',
      tube,
      0.0065,
      (t) => {
        const angle = t * 14 * PI
        return V(0.039 * Math.cos(angle), 0, 0.039 * Math.sin(angle))
          .applyQuaternion(align)
          .add(at(0.181 + 0.66 * t))
      },
      90,
    )
    run(dark, 0.005, [e, pt(1.214, 0.528, 0.402), pt(1.285, 0.414, 0.472), pt(1.281, 0.369, 0.612), hub])
    // Rear pipes have a genuine opening and a dark liner.
    const z = 0.252 * side
    along(hot, 1.105, 1.735, 0.166, z, 0.04, 0.045)
    for (const x of [1.198, 1.522, 1.711]) along(magnesium, x, x + 0.012, 0.166, z, 0.046)
    rod(hot, [1.734, 0.166, z], [1.858, 0.166, z], 0.045, 32, 0.045, true)
    rod(seal, [1.734, 0.166, z], [1.858, 0.166, z], 0.0425, 32, 0.0425, true)
    along(seal, 1.734, 1.737, 0.166, z, 0.043)
    add(
      body,
      'Exhaust rim',
      new T.TorusGeometry(0.04375, 0.00137, 6, 32),
      hot,
      1.858,
      0.166,
      z,
    ).rotation.y = PI / 2
    rod(steel, pt(1.717, 0.28, 0.232), pt(1.717, 0.205, 0.252), 0.017, 8)
    for (const [by, bz] of [
      [0.28, 0.232],
      [0.283, 0.198],
      [0.299, 0.104],
      [0.318, 0.031],
    ]) {
      along(tube, 1.722, 1.728, by, bz * side, 0.009, 0.009, 10)
      bolt(1.727, by, bz * side)
    }
    along(magnesium, 1.641, 1.712, 0.299, 0.069 * side, 0.023)
    along(steel, 1.732, 1.739, 0.28, 0.232 * side, 0.01, 0.01, 6)

    // Oil catch tank, retaining bands and vent.
    if (side > 0) {
      box(ivory, pt(1.485, 0.329, 0.433), [0.136, 0.249, 0.118], 0.016)
      for (const y of [0.252, 0.396]) box(steel, pt(1.485, y, 0.433), [0.14, 0.013, 0.122], 0.004)
      rod(dark, pt(1.482, 0.452, 0.432), pt(1.482, 0.47, 0.432), 0.03)
      run(dark, 0.009, [
        pt(1.482, 0.47, 0.432),
        pt(1.458, 0.522, 0.431),
        pt(1.318, 0.504, 0.4),
        pt(1.224, 0.312, 0.237),
      ])
    }
    // Bowden cable and outer sleeve to the rear gearbox cover.
    if (side < 0) {
      run(tube, 0.007, [
        pt(1.15, 0.235, 0.205),
        pt(1.319, 0.268, 0.337),
        pt(1.58, 0.297, 0.323),
        pt(1.731, 0.314, 0.282),
        pt(1.783, 0.276, 0.2),
        pt(1.784, 0.203, 0.122),
        pt(1.731, 0.207, 0.053),
      ])
      rod(brass, pt(1.769, 0.205, 0.095), pt(1.735, 0.207, 0.054), 0.012, 8)
    }
    // Rear combination lamps on black pressed-metal brackets.
    box(tube, pt(1.919, 0.549, 0.52), [0.036, 0.112, 0.215], 0.007)
    box(seal, pt(1.938, 0.538, 0.52), [0.021, 0.076, 0.166], 0.009)
    box(steel, pt(1.946, 0.538, 0.52), [0.016, 0.069, 0.159], 0.007)
    for (const dz of [0.437, 0.603]) bolt(1.937, 0.576, dz * side, 0.0035)
    box(red, pt(1.959, 0.538, 0.49), [0.035, 0.061, 0.089], 0.009)
    box(orange, pt(1.959, 0.538, 0.565), [0.035, 0.061, 0.06], 0.009)
    for (const p of [0.456, 0.584]) bolt(1.973, 0.538, p * side, 0.0035)
    for (let i = 0; i < 19; i++) {
      const q = 0.46 + i * 0.0068
      box(q < 0.535 ? red : orange, pt(1.976, 0.538, q), [0.003, 0.045, 0.0016])
    }
    run(dark, 0.005, [pt(1.914, 0.541, 0.535), pt(1.863, 0.491, 0.522), pt(1.754, 0.48, 0.507), o])
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xff1a03,
        depthWrite: false,
        blending: T.AdditiveBlending,
        transparent: true,
      }),
    )
    glow.position.set(...pt(1.999, 0.538, 0.49))
    glow.scale.set(0.33, 0.24, 1)
    body.add(glow)
    bulbs.push(glow)
  }
  // The stowed wheel rests at an angle over the transmission. The section
  // doubles back through the rim well, leaving a real opening through the hub.
  const spare = new T.Group()
  spare.name = 'Spare wheel'
  body.add(spare)
  spare.position.set(1.602, 0.482, 0)
  spare.scale.y = 1.07
  spare.rotation.z = -0.145
  function turn(m: T.Material, pts: number[][]) {
    add(
      spare,
      'Rim',
      new T.LatheGeometry(
        pts.map(([r, y]) => new T.Vector2(r, y)),
        40,
      ),
      m,
    )
  }
  const tread = [
    [0.182, -0.079],
    [0.198, -0.09],
    [0.222, -0.091],
    [0.246, -0.084],
    [0.252, -0.076],
    [0.254, -0.069],
  ]
  for (let i = -3; i <= 3; i++) {
    const y = i * 0.021
    tread.push([0.254, y - 0.0023], [0.251, y - 0.0014], [0.251, y + 0.0014], [0.254, y + 0.0023])
  }
  turn(rubber, [
    ...tread,
    [0.254, 0.069],
    [0.252, 0.076],
    [0.246, 0.084],
    [0.222, 0.091],
    [0.198, 0.09],
    [0.182, 0.079],
    [0.182, -0.079],
  ])
  turn(tube, [
    [0.179, -0.079],
    [0.19, -0.079],
    [0.19, -0.07],
    [0.185, -0.07],
    [0.185, 0.074],
    [0.192, 0.074],
    [0.192, 0.082],
    [0.184, 0.082],
    [0.174, 0.079],
    [0.17, 0.073],
    [0.17, -0.071],
    [0.179, -0.079],
  ])
  turn(dark, [
    [0.041, 0.036],
    [0.05, 0.038],
    [0.058, 0.032],
    [0.05, -0.037],
    [0.041, -0.037],
    [0.041, 0.036],
  ])
  for (let i = 0; i < 5; i++) {
    const alpha = (i * 2 * PI) / 5
    const spoke = add(
      spare,
      'Spare wheel spoke',
      new RoundedBoxGeometry(0.141, 0.042, 0.054, 1, 0.008),
      dark,
      0.111 * Math.cos(alpha),
      0.002,
      0.111 * Math.sin(alpha),
    )
    spoke.rotation.set(0, -alpha, -0.22, 'YXZ')
  }
  for (const side of [-1, 1]) {
    const p = V(1.298, 0.557, 0),
      q = V(1.763, 0.533, side * 0.285)
    rod(tube, p.toArray(), [1.034, 0.525, 0.432 * side], 0.011)
    rod(tube, q.toArray(), [1.927, 0.595, 0.297 * side], 0.009)
    rod(tube, q.toArray(), [1.783, 0.348, 0.291 * side], 0.008)
    // Short ratchet straps fitted directly to the rim.
    const u = V(-0.119, 0.106, 0),
      v = V(0.1, 0.106, 0.238 * side)
    const belt = add(spare, 'Strap', new T.BoxGeometry(u.distanceTo(v), 0.008, 0.037), nylon)
    belt.position.copy(u.clone().lerp(v, 0.5))
    belt.quaternion.setFromUnitVectors(V(1, 0, 0), v.clone().sub(u).normalize())
    const buckle = add(spare, 'Strap buckle', new T.BoxGeometry(0.022, 0.01, 0.041), steel)
    buckle.position.copy(u.clone().lerp(v, 0.91))
    buckle.quaternion.copy(belt.quaternion)
    trace(
      spare,
      'Retainer',
      tube,
      0.005,
      [v, V(0.116, 0.084, 0.249 * side), V(0.152, 0.069, 0.285 * side)],
      6,
      false,
      6,
    )
    // Over-centre catches at the rear edge of the engine cover.
    const z = 0.307 * side
    box(steel, [2.076, 0.68, z], [0.012, 0.068, 0.045], 0.005)
    box(tube, [2.087, 0.658, z], [0.009, 0.075, 0.027], 0.003)
    box(chrome, [2.098, 0.65, z], [0.012, 0.079, 0.018], 0.004).rotation.z = 0.09
    for (const dz of [-0.013, 0.013]) {
      rod(steel, [2.093, 0.688, z + dz], [2.099, 0.613, z + dz], 0.0038, 8)
      rod(steel, [2.099, 0.613, z + dz], [2.071, 0.598, z + dz], 0.0038, 8)
    }
    for (const [x, y] of [
      [2.092, 0.686],
      [2.099, 0.614],
      [2.071, 0.598],
    ]) {
      rod(chrome, [x, y, z - 0.019], [x, y, z + 0.019], 0.0055, 10)
    }
    rod(tube, [1.927, 0.595, z], [2.072, 0.595, z], 0.009)
    bolt(2.084, 0.699, z, 0.004)
  }
  add(spare, 'Strap', new T.BoxGeometry(0.2, 0.008, 0.038), nylon, -0.204, 0.107, 0)
  trace(
    spare,
    'Strap catch',
    steel,
    0.005,
    [V(-0.295, 0.107, 0), V(-0.312, 0.093, 0), V(-0.312, 0.028, 0)],
    6,
    false,
    8,
  )
  return (brake: boolean, on: boolean) => {
    red.emissiveIntensity = brake ? 3.25 : on ? 0.455 : 0.034
    for (const b of bulbs) {
      b.visible = brake || on
      b.material.opacity = brake ? 0.87 : 0.25
    }
  }
}
