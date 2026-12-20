import * as T from 'three'
import { V, mix, patch, PI, type Finish, add, mat, tex } from './geometry'
import type { Style } from './car'
import { topY } from './body'

const power = (a: number, n: number) => Math.sign(a) * Math.abs(a) ** n
const deckHeight = (x: number, z: number) => topY(x) + 0.009 * (1 - (z / 0.75) ** 2)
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
  // Height, leading and trailing X, distance from centre, section half-width.
  const fins = [
    [0.952, 1.709, 2.125, 0.637, 0.058],
    [0.965, 1.709, 2.134, 0.636, 0.059],
    [0.978, 1.721, 2.152, 0.638, 0.055],
    [0.991, 1.757, 2.168, 0.64, 0.05],
    [1.009, 1.808, 2.174, 0.641, 0.041],
    [1.025, 1.836, 2.175, 0.645, 0.034],
    [1.05, 1.865, 2.174, 0.647, 0.031],
    [1.082, 1.888, 2.166, 0.649, 0.029],
    [1.118, 1.912, 2.169, 0.651, 0.028],
    [1.162, 1.94, 2.194, 0.653, 0.028],
    [1.205, 1.968, 2.226, 0.655, 0.028],
    [1.223, 1.985, 2.239, 0.655, 0.028],
    [1.235, 2.006, 2.245, 0.655, 0.027],
    [1.244, 2.035, 2.242, 0.655, 0.025],
    [1.25, 2.12, 2.231, 0.655, 0.022],
    [1.255, 2.192, 2.217, 0.655, 0.013],
    [1.256, 2.204, 2.205, 0.655, 0.001],
  ]
  const cap = mat(0x1a1c20, 0.35, 0.29)
  cap.name = 'Spoiler adjuster surround'
  const legend = mat(0xffffff, 0.29, 0.31)
  legend.name = 'Spoiler • GT-R endplates'
  legend.map = tex(384, 192, (c) => {
    c.textAlign = 'center'
    c.fillStyle = '#eeeef4'
    c.font = 'italic 900 125px Arial,sans-serif'
    c.fillText('GT', 107, 140, 185)
    c.strokeStyle = '#e1e2e3'
    c.lineWidth = 9
    c.font = 'italic 900 184px Arial,sans-serif'
    c.strokeText('R', 281, 163, 177)
    c.fillStyle = '#dd0022'
    c.fillText('R', 281, 163, 177)
  })
  legend.alphaTest = 0.32
  for (const s of [-1, 1]) {
    const edge = (u: number, i: number) => {
      const [y, a, b, z, w] = fins[i],
        angle = 2 * PI * u
      const q = power(Math.cos(angle), 0.57),
        r = power(Math.sin(angle), 0.51)
      const x = mix(a, b, 0.5 + 0.5 * q),
        lateral = z + w * r * (1 - 0.095 * q * q)
      return V(x, i < 2 ? deckHeight(x, lateral) + (i === 0 ? -0.002 : 0.008) : y, s * lateral)
    }
    fair(
      patch(
        wing,
        'BCNR33 • spoiler upright',
        f.paint,
        samples,
        fins.length - 1,
        (u, v) => edge(u, Math.round(v * (fins.length - 1))),
        s > 0,
      ),
    )
    patch(wing, 'Spoiler gasket', f.seal, samples, 2, (u, v) =>
      edge(u, 0).add(V(0, 0.005 * v, 0.0014 * s)),
    )
    const label = (u: number, v: number) =>
      V(2.076 + (u - 0.5) * s * 0.105 + v * 0.006, 1.165 + v * 0.047, s * (0.685 + 0.002 * v))
    const ellipse = (u: number, v: number, off: number) => {
      const a = 2 * PI * u,
        y = 0.039 * Math.sin(a) * v
      return V(2.079 + 0.086 * Math.cos(a) * v + y * 0.46, 1.189 + y, s * (0.684 + 0.045 * y + off))
    }
    patch(wing, 'Adjustment plate seal', cap, 46, 4, (u, v) => ellipse(u, v, 0))
    patch(wing, 'Adjustment plate', f.paint, 46, 4, (u, v) => ellipse(u, v * 0.937, 0.001))
    patch(wing, 'GT-R side badge', legend, 6, 4, (u, v) => label(u, v).add(V(0, 0, s * 0.0018)))
    for (const x of [2.013, 2.145])
      add(
        wing,
        'Wing fastener',
        new T.CylinderGeometry(0.0045, 0.0045, 0.004, 10).rotateX(PI / 2),
        f.chrome,
        x,
        1.19,
        s * 0.686,
      )
    for (const x of [2.015, 2.141])
      add(
        wing,
        'Blade joint',
        new T.CylinderGeometry(0.014, 0.014, 0.023, 18).rotateX(PI / 2),
        cap,
        x,
        1.193,
        s * 0.622,
      )
  }

  const airfoil = (u: number, v: number) => {
    const k = 2 * v - 1,
      t = 2 * PI * u,
      a = (1 + power(Math.cos(t), 0.79)) / 2
    const x = 1.964 + 0.256 * a + 0.011 * (1 - k * k)
    const y =
      1.188 +
      0.018 * (1 - k * k) +
      0.033 * (a - 0.44) +
      0.022 * power(Math.sin(t), 0.79) * (1.3 - 0.92 * a)
    return V(x, y, 0.617 * k)
  }
  const blade = patch(wing, 'BCNR33 • adjustable aerofoil', f.paint, samples, 46, airfoil)
  fair(blade)
  const carbon = mat(0x141519, 0.38, 0.47)
  carbon.name = 'Spoiler • carbon weave'
  carbon.map = tex(128, 128, (c) => {
    for (let col = 0; col < 32; col++)
      for (let row = 0; row < 32; row++) {
        c.fillStyle = (col + row) % 4 < 2 ? '#99999e' : '#efefef'
        c.fillRect(4 * col, 4 * row, 4, 4)
      }
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
  carbon.map.repeat.set(5, 12)
  function setWingStyle(style: Style) {
    blade.material = style === 'plain' ? f.paint : carbon
  }
  for (const s of [0, 1])
    patch(
      wing,
      'Blade end',
      cap,
      samples / 2,
      1,
      (u, v) => airfoil(u / 2, s).lerp(airfoil(1 - u / 2, s), v),
      s === 0,
    )
  const pedestal = (u: number, v: number) => {
    const t = 2 * PI * u,
      k = 2 * v - 1
    const x = 2.087 + 0.091 * power(Math.cos(t), 0.49) - k * k * 0.022
    return V(x, deckHeight(2.1, k * 0.65) + 0.02 + 0.032 * power(Math.sin(t), 0.61), k * 0.65)
  }
  fair(patch(wing, 'Spoiler lower beam', f.paint, samples, 54, pedestal))
  const brake = mat(0x880217, 0.17, 0.19)
  brake.name = 'High mounted stop light'
  brake.emissive.setHex(0xff0502)
  brake.emissiveIntensity = 0.023
  const line = (u: number, v: number) => {
    const k = u - 0.5
    return V(2.18 - 0.012 * k * k, 0.988 + v * 0.019 - 0.004 * k * k, k * 0.433)
  }
  patch(
    wing,
    'Lamp surround',
    f.seal,
    32,
    3,
    (u, v) => line(1.022 * u - 0.011, 1.28 * v - 0.14),
    true,
  )
  patch(wing, 'Central stop light', brake, 32, 3, (u, v) => line(u, v).add(V(0.0014, 0, 0)), true)
  patch(wing, 'Prism dividers', cap, 29 * 4, 2, (u, v) => {
    const i = Math.round(u * 116)
    const k = 1 + Math.floor(i / 4)
    return line(k / 31 + ((i % 4) - 1.5) * 0.001, v).add(
      V(i % 4 === 1 || i % 4 === 2 ? 0.0018 : 0.0009, 0, 0),
    )
  })
  const highStop = (active: boolean) => {
    brake.emissiveIntensity = active ? 3.7 : 0.023
  }
  return { highStop, setWingStyle }
}
