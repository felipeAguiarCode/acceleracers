import * as T from 'three'
import { PI, V, add, mat, mix, sweep, patch, tex, oval } from './geometry'
import { tailY } from './tail'
import { bumper } from './nose'
import { skin } from './body'
const carbonFinish = () => {
  const carbon = mat(0x22232b, 0.47, 0.28)
  carbon.name = 'Spoon • Carbon twill'
  const map = tex(96, 96, (c) => {
    c.fillStyle = '#a9b1c3'
    c.fillRect(0, 0, 96, 96)
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 12; j++) {
        c.fillStyle = (i + j) % 4 < 2 ? '#e3e6eb' : '#84848a'
        c.fillRect(i * 8, j * 8, 7, 8)
      }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(24, 8)
  carbon.map = map
  return carbon
}
function wing(parent: T.Group, carbon: T.Material) {
  const mount = mat(0x181a22, 0.62, 0.29),
    bolt = mat(0x969ba3, 0.85, 0.24)
  const foil = (u: number, t: number) => {
    const z = (2 * u - 1) * 0.837
    const a = PI * 2 * t,
      v = 0.5 - 0.5 * Math.cos(a)
    const y = 1.177 + 0.052 * v ** 1.65 + 0.012 * Math.sin(a) * (1 - 0.36 * v) + 0.016 * z * z
    return V(1.81 + 0.286 * v + 0.039 * z * z, y, z)
  }
  patch(parent, 'GT wing', carbon, 81, 37, foil)
  sweep(parent, 'Gurney flap', mount, 0.0055, (t) => foil(t, 0.5).add(V(0, 0.003, 0)), 69)
  const decal = mat(0xffffff, 0.15, 0.32)
  decal.name = 'Spoon • endplate'
  decal.map = tex(768, 228, (c) => {
    c.fillStyle = '#181a25'
    c.fillRect(0, 0, 768, 228)
    c.fillStyle = '#ffe036'
    c.fillRect(0, 0, 768, 23)
    c.font = 'italic 900 132px Arial'
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.fillText('SPOON', 384, 166, 628)
  })
  for (const s of [1, -1]) {
    const z = 0.395 * s,
      y = tailY(1.84, z)
    const section = (u: number, t: number) => {
      const x = mix(1.765, 1.917, u)
      return V(x, tailY(x, z) - 0.003 + 0.02 * t, z)
    }
    for (const t of [0, 1])
      patch(parent, 'Wing foot end', mount, 4, 2, (u, v) =>
        section(t, v).add(V(0, 0, (u - 0.5) * 0.064)),
      )
    for (const v of [-1, 1])
      patch(parent, 'Wing base', mount, 22, 2, (u, t) => section(u, t).add(V(0, 0, v * 0.032)))
    patch(parent, 'Foot flange', mount, 19, 3, (u, t) =>
      section(u, 1).add(V(0, 0, 0.064 * (t - 0.5))),
    )
    for (const u of [0.087, 0.91])
      for (const v of [-1, 1]) {
        const p = section(u, 1)
        add(
          parent,
          'M6 stud',
          new T.CylinderGeometry(0.006, 0.006, 0.005, 6),
          bolt,
          p.x,
          p.y + 0.002,
          z + 0.019 * v,
        )
      }
    const truss = new T.Shape()
    truss.moveTo(1.781, y + 0.01)
    truss.lineTo(1.879, y + 0.01)
    truss.lineTo(2.059, 1.217)
    truss.lineTo(1.864, 1.181)
    truss.closePath()
    const hole = new T.Path()
    hole.moveTo(1.847, y + 0.071)
    hole.lineTo(1.902, 1.15)
    hole.lineTo(2.003, 1.174)
    hole.closePath()
    truss.holes.push(hole)
    add(
      parent,
      'Machined upright',
      new T.ExtrudeGeometry(truss, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.0015,
        bevelSize: 0.002,
        bevelSegments: 2,
      }),
      mount,
      0,
      0,
      z - 0.008,
    )
    for (const t of [0.21, 0.41]) {
      const p = foil(0.5 + z / 1.674, t)
      add(parent, 'Wing clevis', new T.BoxGeometry(0.032, 0.038, 0.038), mount, p.x, p.y - 0.022, z)
      oval(parent, 'Wing pin', bolt, p.add(V(0, -0.028, 0.018 * s)), 0.007, 0.007, 0.006)
    }
    const plate = (u: number, v: number) => {
      const x = mix(1.81 + 0.036 * (1 - v) ** 2, 2.139, u)
      return V(x, 1.118 + 0.051 * u + v * (0.112 - 0.006 * u), s * 0.837)
    }
    patch(parent, 'Wing fence', carbon, 22, 10, plate)
    patch(parent, 'Spoon graphic', decal, 23, 5, (u, v) =>
      plate(mix(0.109, 0.94, s === 1 ? u : 1 - u), mix(0.121, 0.903, v)).add(V(0, 0, 0.001 * s)),
    )
    for (const t of [0, 1]) sweep(parent, 'Endplate edge', mount, 0.003, (u) => plate(u, t))
  }
}
export function installAero(body: T.Group, deck: T.Group) {
  const shell = new T.Group(),
    spoiler = new T.Group()
  shell.name = 'Spoon • front and side aero'
  spoiler.name = 'Spoon • rear wing'
  for (const g of [shell, spoiler]) g.userData.dynamic = true
  body.add(shell)
  deck.add(spoiler)
  const carbon = carbonFinish()
  wing(spoiler, carbon)
  const blue = mat(0x0754c7, 0.22, 0.225)
  const blade = (u: number, v: number) => {
    const a = 2 * u - 1
    const p = bumper(a, 0.172, 0.003)
    const q = bumper(a, 0.148, 0.086 - 0.049 * Math.abs(a) ** 2)
    q.y = 0.103 + 0.012 * a * a
    return p.lerp(q, v)
  }
  patch(shell, 'Chin spoiler', blue, 127, 7, blade)
  patch(shell, 'Splitter', carbon, 127, 6, (u, v) =>
    blade(u, 1).add(V(-0.022 + 0.199 * v, -0.004, 0)),
  )
  sweep(shell, 'Air dam', carbon, 0.009, (t) => blade(t, 1).add(V(-0.012, -0.006, 0)), 143)
  for (const s of [1, -1]) {
    const skirt = (u: number, v: number) => {
      const p = skin(mix(-0.854, 0.854, u), 0.175, s)
      p.y = 0.115 - 0.008 * Math.sin(PI * v)
      p.z += s * mix(-0.066, 0.061, v)
      return p
    }
    patch(shell, 'Side blade', carbon, 90, 7, skirt)
    sweep(shell, 'Sill edge', carbon, 0.007, (u) => skirt(u, 1), 93)
    patch(shell, 'Side skirt', blue, 82, 5, (u, v) =>
      skirt(u, 0.955).lerp(skin(mix(-0.854, 0.854, u), 0.225, s, 0.013), v),
    )
  }
  return (enabled: boolean) => {
    shell.visible = enabled
    spoiler.visible = enabled
  }
}
