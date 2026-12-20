import * as T from 'three'
import { V, mix, patch, add, PI, type Finish, mat, tex } from './geometry'
import type { Style } from './car'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const power = (a: number, n: number) => Math.sign(a) * Math.abs(a) ** n
const deckHeight = (x: number, z: number) =>
  mix(0.95, 0.92732, (x - 1.736) / 0.16) + 0.026 * (1 - (z / 0.75) ** 2)
const samples = 56
function fair(mesh: T.Mesh) {
  // An explicit wrap on each closed airfoil keeps highlights continuous across the seam.
  const normals = mesh.geometry.getAttribute('normal')
  for (let i = 0; i < normals.count; i += samples + 1) {
    const n = V(0, 0, 0)
      .fromBufferAttribute(normals, i)
      .add(V(0, 0, 0).fromBufferAttribute(normals, i + samples))
      .normalize()
    for (const j of [i, i + samples]) normals.setXYZ(j, n.x, n.y, n.z)
  }
}

export function createWing(wing: T.Group, f: Finish) {
  const assembly = (name: string) => {
    const root = new T.Group()
    root.name = name
    root.userData.dynamic = true
    wing.add(root)
    return root
  }
  const original = assembly('GS-T • factory spoiler')
  const street = assembly('APR • twin blade')
  const race = assembly('Ralliart • rear wing')
  const silver = mat(0xe8e8e9, 0.829, 0.255)
  silver.name = 'APR • brushed aluminium'
  const graphite = mat(0x24242a, 0.439, 0.271)
  graphite.name = 'Ralliart • carbon airfoil'
  const red = mat(0xbe0613, 0.37, 0.26)
  red.name = 'Ralliart • red endplates'
  const brake = mat(0xa40511, 0.208, 0.159)
  brake.name = 'High mounted stop light'
  brake.emissive.setHex(0xff0711)
  brake.emissiveIntensity = 0.05

  type Section = (k: number, a: number, b: number) => T.Vector3
  const blade = (root: T.Group, material: T.Material, name: string, section: Section) => {
    const fn = (u: number, v: number) => {
      const t = u * 2 * PI
      return section(2 * v - 1, 0.5 + 0.5 * power(Math.cos(t), 0.79), power(Math.sin(t), 0.8))
    }
    fair(patch(root, name, material, samples, 72, fn))
    for (const s of [0, 1])
      patch(
        root,
        'End cap',
        material,
        28,
        4,
        (u, v) => fn(0.5 * u, s).lerp(fn(1 - 0.5 * u, s), v),
        s > 0,
      )
  }
  const oem = (k: number, a: number, b: number) => {
    const x = 1.851 + 0.174 * a - 0.107 * k * k
    const y = 1.078 + 0.018 * a - 0.047 * k * k - 0.067 * k ** 10 + 0.022 * b * (1.288 - 0.684 * a)
    return V(x, y, k * 0.69)
  }
  blade(original, f.paint, 'Arch spoiler', oem)
  for (const s of [-1, 1]) {
    const pole = (u: number, v: number) => {
      const a = u * 2 * PI
      const x = 1.814 + 0.063 * power(Math.cos(a), 0.65) + 0.026 * v
      const z = 0.628 + 0.029 * power(Math.sin(a), 0.61) - 0.023 * v ** 3
      return V(x, mix(deckHeight(x, z) - 0.003, 1.029, v), s * z)
    }
    fair(patch(original, 'Spoiler foot', f.paint, samples, 19, pole))
    patch(original, 'Wing foot trim', f.seal, samples, 3, (u, v) =>
      pole(u, 0).add(V(0, 0.006 * v, s * 0.001)),
    )
  }
  const strip = (p: T.Group, x: number, y: number, w: number) => {
    const at = (u: number, v: number) =>
      V(
        x - 0.107 * ((w * (u - 0.5)) / 0.69) ** 2,
        y - 0.047 * ((w * (u - 0.5)) / 0.69) ** 2 + 0.017 * v,
        w * (0.5 - u),
      )
    patch(p, 'Brake seal', f.seal, 36, 3, (u, v) => at(1.024 * u - 0.012, 1.274 * v - 0.137))
    patch(p, 'High-mounted brake', brake, 34, 3, (u, v) => at(u, v).add(V(0.002, 0, 0)))
    for (let j = 1; j < 21; j++) {
      const pt = at(j / 21, 0.5)
      add(
        p,
        'Diode louvre',
        new T.BoxGeometry(0.001, 0.015, 0.001),
        f.dark,
        pt.x + 0.003,
        pt.y,
        pt.z,
      )
    }
  }
  strip(original, 2.0259, 1.086, 0.392)
  const steel = (
    root: T.Group,
    m: T.Material,
    name: string,
    side: number,
    z: number,
    depth: number,
    points: number[][],
    holes: number[][] = [],
  ) => {
    const profile = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
    for (const [x, y, r] of holes) {
      const hole = new T.Path()
      hole.absarc(x, y, r, 0, PI * 2, true)
      profile.holes.push(hole)
    }
    const geometry = new T.ExtrudeGeometry(profile, {
      depth,
      steps: 1,
      bevelThickness: 0.0015,
      bevelSize: 0.001,
      bevelSegments: 2,
      curveSegments: 14,
    })
    add(root, name, geometry, m, 0, 0, side * z - depth * 0.5)
  }
  const apr = (h: number, x: number, chord: number, rise: number) => {
    blade(street, silver, 'Aluminium airfoil', (k, t, v) =>
      V(
        x + chord * t,
        h + rise * (t - 0.5) + 0.011 * v * (1.5 - 1.13 * t) - 0.003 * k * k,
        k * 0.794,
      ),
    )
  }
  apr(1.194, 1.758, 0.216, 0.043)
  apr(1.267, 1.887, 0.137, 0.047)
  blade(race, graphite, 'Carbon airfoil', (k, t, v) =>
    V(
      1.771 + 0.241 * t + 0.014 * k * k,
      1.194 + 0.056 * t + 0.02 * v * (1.25 - 0.88 * t),
      0.727 * k,
    ),
  )
  const badge = mat(0x15151a, 0.18, 0.27)
  badge.name = 'APR • racing decal'
  badge.map = tex(512, 172, (c) => {
    c.fillStyle = '#fafafa'
    c.textAlign = 'center'
    c.font = 'italic bold 168px Arial'
    c.fillText('APR', 246, 141, 425)
    c.fillRect(22, 154, 449, 5)
  })
  badge.alphaTest = 0.45
  for (const s of [-1, 1]) {
    const tint = (root: T.Group, z: number, x: number, y: number, m: T.Material) =>
      add(
        root,
        'Adjustment bolt',
        new T.CylinderGeometry(0.006, 0.006, 0.005, 6).rotateX(PI / 2),
        m,
        x,
        y,
        s * z,
      )
    const foot = (root: T.Group, z: number, m: T.Material) => {
      const h = deckHeight(1.816, z)
      add(
        root,
        'Wing riser',
        new RoundedBoxGeometry(0.143, 0.011, 0.065, 2, 0.004),
        m,
        1.816,
        h + 0.003,
        s * z,
      ).rotation.z = -0.146
      for (const x of [1.758, 1.869]) {
        add(
          root,
          'Mounting nut',
          new T.CylinderGeometry(0.006, 0.006, 0.004, 8),
          f.chrome,
          x,
          deckHeight(x, z) + 0.009,
          s * (z + 0.023),
        )
      }
    }
    foot(street, 0.476, silver)
    foot(race, 0.558, f.dark)
    steel(
      street,
      silver,
      'Perforated APR support',
      s,
      0.476,
      0.009,
      [
        [1.75, 0.951],
        [1.76, 0.968],
        [1.783, 0.973],
        [1.821, 1.151],
        [1.798, 1.161],
        [1.786, 1.182],
        [1.96, 1.212],
        [1.956, 1.18],
        [1.922, 1.163],
        [1.865, 0.963],
        [1.878, 0.95],
        [1.881, 0.936],
      ],
      [
        [1.84, 1.041, 0.017],
        [1.85, 1.093, 0.021],
        [1.865, 1.15, 0.024],
      ],
    )
    steel(street, silver, 'APR upper spacer', s, 0.476, 0.008, [
      [1.92, 1.194],
      [1.955, 1.2],
      [2, 1.28],
      [1.919, 1.263],
      [1.94, 1.242],
    ])
    for (const [x, y] of [
      [1.827, 1.173],
      [1.94, 1.19],
      [1.967, 1.262],
    ])
      tint(street, 0.484, x, y, f.dark)
    steel(street, silver, 'APR endplate', s, 0.795, 0.008, [
      [1.732, 1.15],
      [1.77, 1.136],
      [1.98, 1.155],
      [2.049, 1.223],
      [2.046, 1.32],
      [1.99, 1.329],
      [1.887, 1.305],
      [1.735, 1.202],
    ])
    patch(street, 'APR', badge, 9, 6, (u, v) =>
      V(1.854 + 0.139 * (u - 0.5) * s, 1.222 + 0.045 * v + 0.018 * (u - 0.5) * s, s * 0.8015),
    )
    for (const [x, y] of [
      [1.776, 1.174],
      [1.865, 1.192],
      [1.913, 1.251],
      [1.992, 1.277],
    ])
      tint(street, 0.803, x, y, f.dark)
    steel(
      race,
      graphite,
      'Carbon mount',
      s,
      0.558,
      0.021,
      [
        [1.75, 0.946],
        [1.775, 0.962],
        [1.852, 1.172],
        [1.799, 1.21],
        [1.984, 1.238],
        [1.869, 0.929],
      ],
      [
        [1.866, 1.074, 0.017],
        [1.894, 1.151, 0.023],
      ],
    )
    steel(race, red, 'Ralliart wing fence', s, 0.728, 0.012, [
      [1.743, 1.149],
      [2.044, 1.171],
      [2.06, 1.307],
      [1.858, 1.267],
      [1.755, 1.229],
    ])
    for (const [x, y] of [
      [1.783, 1.196],
      [1.989, 1.236],
    ])
      tint(race, 0.739, x, y, graphite)
  }
  for (const p of [street, race]) {
    add(
      p,
      'Hatch beacon',
      new RoundedBoxGeometry(0.046, 0.027, 0.28, 2, 0.008),
      f.dark,
      1.885,
      0.96,
      0,
    )
    strip(p, 1.908, 0.953, 0.251)
  }
  const highStop = (on: boolean) => {
    brake.emissiveIntensity = on ? 3.91 : 0.048
  }
  const setWingStyle = (style: Style) => {
    original.visible = style === 'plain'
    street.visible = style === 'brian'
    race.visible = style === 'ralliart'
  }
  setWingStyle('plain')
  return { highStop, setWingStyle }
}
