import * as T from 'three'
import { V, mix, patch, PI, type Finish, mat, tex } from './geometry'
import type { Style } from './car'
import { deck } from './canopy'

const power = (a: number, n: number) => Math.sign(a) * Math.abs(a) ** n
const deckHeight = (x: number, z: number) => deck(z / 0.75, (x - 1.53) / 0.505).y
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
    [0.952, 1.632, 2.016, 0.646, 0.047],
    [0.965, 1.632, 2.024, 0.647, 0.048],
    [1.015, 1.665, 2.061, 0.649, 0.045],
    [1.038, 1.702, 2.069, 0.652, 0.04],
    [1.072, 1.746, 2.07, 0.656, 0.034],
    [1.121, 1.801, 2.077, 0.66, 0.028],
    [1.178, 1.84, 2.09, 0.665, 0.025],
    [1.222, 1.86, 2.105, 0.667, 0.024],
    [1.257, 1.872, 2.115, 0.666, 0.025],
    [1.277, 1.881, 2.118, 0.664, 0.027],
    [1.29, 1.898, 2.114, 0.663, 0.028],
    [1.298, 1.956, 2.105, 0.661, 0.027],
    [1.307, 2.024, 2.104, 0.658, 0.021],
    [1.31, 2.081, 2.095, 0.658, 0.014],
    [1.311, 2.086, 2.087, 0.658, 0.001],
  ]
  const cap = mat(0x161922, 0.35, 0.29)
  cap.name = 'WRX • spoiler lip'
  const legend = mat(0xffffff, 0.18, 0.238)
  legend.name = 'STI • cherry red endplates'
  legend.map = tex(512, 224, (c) => {
    c.textAlign = 'center'
    c.strokeStyle = '#f6f6f6'
    c.font = 'italic 900 247px Arial,sans-serif'
    c.lineWidth = 15
    c.strokeText('STI', 250, 200, 466)
    c.fillStyle = '#ee1044'
    c.fillText('STI', 250, 200, 466)
  })
  legend.alphaTest = 0.37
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
        'GDB • spoiler upright',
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
    patch(wing, 'STI side badge', legend, 5, 4, (u, v) => {
      const q = (u - 0.5) * s
      return V(
        1.978 + q * 0.108 + 0.009 * v,
        1.199 + 0.048 * v,
        s * (0.6935 - 0.001 * v - 0.003 * q * q),
      )
    })
  }
  const airfoil = (u: number, v: number) => {
    const k = 2 * v - 1,
      t = 2 * PI * u,
      a = (1 + power(Math.cos(t), 0.79)) / 2
    const x = 1.877 + 0.224 * a + 0.012 * (1 - k * k)
    const y =
      1.26 +
      0.013 * (1 - k * k) +
      0.058 * (a - 0.44) +
      0.023 * power(Math.sin(t), 0.79) * (1.3 - 0.92 * a)
    return V(x, y, 0.658 * k)
  }
  const blade = patch(wing, 'GDB • upper airfoil', f.paint, samples, 46, airfoil)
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
  const yellow = mat(0xe0fe15, 0.16, 0.255)
  yellow.name = 'Rally • fluorescent Gurney'
  const trim = patch(wing, 'Competition flap', yellow, samples, 36, (u, v) => {
    const k = 2 * v - 1
    return airfoil(0.019, v).add(
      V(
        0.0025 + 0.004 * Math.cos(2 * PI * u),
        0.011 + 0.016 * power(Math.sin(2 * PI * u), 0.45),
        -0.008 * k,
      ),
    )
  })
  trim.userData.dynamic = true
  trim.visible = false
  function setWingStyle(style: Style) {
    trim.visible = style === 'rally'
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
    const x = 1.982 + 0.091 * power(Math.cos(t), 0.49) - k * k * 0.022
    return V(x, deckHeight(2.018, k * 0.65) + 0.024 + 0.039 * power(Math.sin(t), 0.61), k * 0.65)
  }
  fair(patch(wing, 'Spoiler lower beam', f.paint, samples, 54, pedestal))
  const brake = mat(0x880217, 0.17, 0.19)
  brake.name = 'High mounted stop light'
  brake.emissive.setHex(0xff0502)
  brake.emissiveIntensity = 0.023
  const line = (u: number, v: number) => {
    const k = u - 0.5
    return V(2.075 - 0.00977 * k * k, 0.993 + v * 0.019 - 0.011 * k * k, k * 0.433)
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
