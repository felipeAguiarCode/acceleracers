import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { add, clamp, mix, patch, PI, V, type Finish } from './geometry'

// The same profile runs across the full span. Weld the extruded strips so that
// reflections flow around the leading edge and across the rolled ends.
function profile(shape: T.Shape, width: number, bevel: number) {
  const raw = new T.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  })
  raw.translate(0, 0, bevel - width / 2)
  raw.deleteAttribute('normal')
  raw.deleteAttribute('uv')
  const g = mergeVertices(raw, 1e-6)
  g.computeVertexNormals()
  raw.dispose()
  return g
}

export function createWing(body: T.Group, f: Finish) {
  const leading = new T.Shape()
  leading.moveTo(1.869, 1.158)
  leading.bezierCurveTo(1.868, 1.175, 1.916, 1.18, 1.973, 1.171)
  leading.bezierCurveTo(1.999, 1.167, 2.024, 1.166, 2.044, 1.166)
  leading.bezierCurveTo(2.052, 1.166, 2.055, 1.154, 2.044, 1.152)
  leading.bezierCurveTo(1.958, 1.139, 1.871, 1.127, 1.869, 1.158)
  add(body, 'Fixed front airfoil', profile(leading, 1.506, 0.0035), f.paint)

  // Three narrow hinge lugs bridge the slot between the two elements.
  const px = 2.012,
    py = 1.185
  for (const z of [-0.414, 0, 0.414]) {
    const lug = new T.Shape()
    lug.moveTo(1.995, 1.159)
    lug.lineTo(2.023, 1.159)
    lug.lineTo(2.017, 1.183)
    lug.quadraticCurveTo(2.012, 1.191, 2.006, 1.182)
    lug.closePath()
    add(body, 'Flap hinge', profile(lug, 0.012, 0.001), f.dark, 0, 0, z)
  }
  const blade = new T.Group()
  blade.name = 'Wing_Blade'
  blade.position.set(px, py, 0)
  body.add(blade)
  const airfoil = new T.Shape()
  airfoil.moveTo(-0.015, 0)
  airfoil.bezierCurveTo(-0.015, 0.014, 0.014, 0.011, 0.062, 0.007)
  airfoil.bezierCurveTo(0.093, 0.005, 0.117, 0.006, 0.139, 0.007)
  airfoil.bezierCurveTo(0.144, 0.008, 0.145, 0.001, 0.14, 0)
  airfoil.bezierCurveTo(0.064, -0.014, -0.015, -0.019, -0.015, 0)
  const charcoal = new T.MeshPhysicalMaterial({
    color: 0x25272c,
    metalness: 0.31,
    roughness: 0.31,
    clearcoat: 0.31,
    clearcoatRoughness: 0.2,
  })
  charcoal.name = 'GT-R adjustable airfoil'
  add(blade, 'Rear airfoil', profile(airfoil, 1.462, 0.0015), charcoal)

  const cap = new T.Shape()
  cap.moveTo(1.86, 1.161)
  cap.bezierCurveTo(1.86, 1.183, 1.91, 1.172, 1.992, 1.191)
  cap.bezierCurveTo(2.07, 1.208, 2.131, 1.235, 2.15, 1.226)
  cap.bezierCurveTo(2.178, 1.214, 2.144, 1.144, 2.095, 1.134)
  cap.bezierCurveTo(2.012, 1.116, 1.86, 1.128, 1.86, 1.161)

  for (const s of [-1, 1]) {
    const g = profile(cap, 0.04, 0.008)
    const p = g.getAttribute('position')
    const outer: number[] = []
    // Inner faces stay parallel to the flap ends. The outside tapers up
    // and inboard, leaving a softly rounded lip on the lower edge.
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (p.getZ(i) > 0.01999) outer.push(i)
      p.setZ(i, s * (0.734 + (0.02 + p.getZ(i)) * (1.34 - 8.8 * (y - 1.126))))
    }
    g.computeVertexNormals()
    const face = V(0, s * 0.352, 1).normalize()
    for (const i of outer) g.getAttribute('normal').setXYZ(i, face.x, face.y, face.z)
    add(body, 'Wing endplate', g, f.paint)

    // Flush steel retaining bolt, washer and dark hex socket on the outer face.
    const inclination = Math.atan(0.352)
    for (const [radius, depth, offset, sides, material] of [
      [0.011, 0.002, 0.0004, 24, f.dark],
      [0.007, 0.002, 0.0014, 24, f.chrome],
      [0.0036, 0.001, 0.0025, 6, f.seal],
    ] as const) {
      const bolt = add(
        body,
        'Endplate screw',
        new T.CylinderGeometry(radius, radius, depth, sides),
        material,
        2.09,
        1.164 + offset * Math.sin(inclination),
        s * (0.77422 + offset * Math.cos(inclination)),
      )
      bolt.rotation.x = s * (PI / 2 - inclination)
    }

    // Each ring gives height above the curved deck, front and rear x,
    // transverse centre, half-width and the superellipse power of the section.
    const rings = [
      [-0.003, 1.78, 2.089, 0.456, 0.059, 0.32],
      [0.0025, 1.78, 2.089, 0.456, 0.059, 0.32],
      [0.003, 1.778, 2.09, 0.456, 0.059, 0.32],
      [0.009, 1.778, 2.09, 0.456, 0.059, 0.32],
      [0.013, 1.782, 2.086, 0.456, 0.057, 0.32],
      [0.015, 1.788, 2.082, 0.456, 0.053, 0.32],
      [0.0158, 1.8, 2.065, 0.468, 0.038, 0.51],
      [0.017, 1.811, 2.052, 0.476, 0.027, 0.62],
      [0.022, 1.82, 2.045, 0.478, 0.022, 0.68],
      [0.033, 1.835, 2.041, 0.479, 0.017, 0.77],
      [0.057, 1.85, 2.038, 0.48, 0.015, 0.83],
      [0.092, 1.868, 2.037, 0.481, 0.015, 0.83],
      [0.106, 1.875, 2.038, 0.481, 0.016, 0.79],
      [0.115, 1.878, 2.039, 0.481, 0.02, 0.76],
      [0.123, 1.881, 2.039, 0.481, 0.029, 0.73],
      [0.132, 1.89, 2.038, 0.481, 0.036, 0.73],
    ]
    function point(u: number, k: number) {
      const [h, x1, x2, cz, rz, n] = rings[k]
      const angle = 2 * PI * u
      const pow = (a: number) => Math.sign(a) * Math.pow(Math.abs(a) < 1e-12 ? 0 : Math.abs(a), n)
      const x = mix(x1, x2, 0.5 + 0.5 * pow(Math.cos(angle))),
        z = s * (cz + rz * pow(Math.sin(angle)))
      return V(x, 1.031 - 0.009 * (z / 0.75) ** 2 + h, z)
    }
    patch(body, 'Wing pedestal gasket', f.seal, 44, 1, (u, v) => point(u, v), s > 0)
    const support = patch(
      body,
      'Flared wing pedestal',
      f.paint,
      44,
      rings.length - 2,
      (u, v) => point(u, 1 + Math.round(v * (rings.length - 2))),
      s > 0,
    )
    // The first and last vertices of each section share a surface normal.
    const normals = support.geometry.getAttribute('normal')
    for (let i = 0; i < normals.count; i += 45) {
      const normal = V(0, 0, 0)
        .fromBufferAttribute(normals, i)
        .add(V(0, 0, 0).fromBufferAttribute(normals, i + 44))
        .normalize()
      normals.setXYZ(i, normal.x, normal.y, normal.z)
      normals.setXYZ(i + 44, normal.x, normal.y, normal.z)
    }
  }

  const pitch = (fraction: number) => {
    blade.rotation.z = T.MathUtils.degToRad(mix(4, 17, clamp(fraction)))
  }
  pitch(8 / 13)
  return pitch
}
