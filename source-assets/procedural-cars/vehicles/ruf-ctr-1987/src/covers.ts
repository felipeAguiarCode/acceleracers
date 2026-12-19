import * as T from 'three'
import { V, add, mix, smooth, PI, spline, sweep, patch, mat, tex, type Finish } from './geometry'
import { FRONT, REAR, crown } from './body'
import { windshield } from './canopy'
const bonnet = [
  [FRONT, 0.614, 0.47, 0.022],
  [-1.493, 0.649, 0.485, 0.023],
  [-1.315, 0.702, 0.504, 0.024],
  [-1.083, 0.753, 0.527, 0.023],
  [-0.836, 0.788, 0.548, 0.02],
  [-0.664, 0.812, 0.557, 0.016],
]
export function hood(u: number, v: number) {
  const x = mix(FRONT, -0.664, v)
  return V(x, spline(bonnet, x) + spline(bonnet, x, 3) * (1 - u * u), spline(bonnet, x, 2) * u)
}
const rearProfile = [
  [1.191, 1.007, 0.021],
  [1.302, 0.967, 0.021],
  [1.476, 0.9, 0.019],
  [1.612, 0.839, 0.019],
  [1.735, 0.781, 0.019],
  [1.865, 0.722, 0.018],
]
export function deck(u: number, v: number) {
  const x = mix(1.191, REAR, v)
  return V(x, spline(rearProfile, x) + spline(rearProfile, x, 2) * (1 - u * u), 0.515 * u)
}
function walls(body: T.Group, f: Finish, front: boolean) {
  const form = front ? hood : deck
  const x0 = front ? FRONT : 1.191,
    x1 = front ? -0.664 : REAR
  for (const s of [-1, 1]) {
    const ridge = (u: number, t: number) => {
      const x = mix(x0, x1, u),
        lo = form(s, u),
        hi = crown(x, s)
      const h = mix(
        lo.y,
        hi.y,
        front ? Math.sin((t * PI) / 2) : mix(t, Math.sin((t * PI) / 2), smooth(0.019, 0.903, u)),
      )
      return V(x, h, mix(lo.z, hi.z, t) + (front ? 0 : 0.015 * s * Math.sin(PI * t) * (1 - u) ** 3))
    }
    patch(body, front ? 'Front shoulder' : 'Rear shoulder', f.paint, 75, 23, ridge)
    sweep(body, 'Panel gap', f.seal, 0.0029, (t) => form(s, t), 77)
    patch(body, 'Gutter', f.paint, 68, 6, (u, v) => {
      const p = form(s, u)
      return p.add(V(0, -v * 0.054, -s * 0.018 * Math.sin((PI * v) / 2)))
    })
    patch(body, 'Inner wing', f.dark, 61, 8, (u, v) => {
      const p = form(s, u)
      return V(p.x, mix(p.y - 0.03, front ? 0.226 : 0.32, v), p.z - 0.013 * s)
    })
    sweep(body, 'Seal', f.seal, 0.007, (t) => form(s, t).add(V(0, -0.022, -s * 0.017)))
    if (front) {
      patch(body, 'Cowl wing', f.paint, 26, 31, (u, v) =>
        ridge(1, u)
          .lerp(windshield(s, 0), v)
          .addScaledVector(
            crown(mix(-0.664, -0.412, v), s).sub(ridge(1, 1).lerp(windshield(s, 0), v)),
            u ** 3,
          ),
      )
    }
  }
  if (front) {
    // The cowl fans out from the trailing edge of the hood to the windshield.
    const p = (u: number, v: number) => hood(2 * u - 1, 1).lerp(windshield(2 * u - 1, 0), v)
    patch(body, 'Cowl', f.paint, 76, 16, p)
    sweep(body, 'Cowl gap', f.seal, 0.003, (t) => p(t, 0))
    patch(body, 'Air plenum', f.dark, 48, 12, (u, v) =>
      p(0.35 + 0.3 * u, 0.206 + 0.51 * v).add(V(0, 0.002, 0)),
    )
    for (let i = 0; i < 39; i++)
      sweep(
        body,
        'Plenum lamella',
        f.paint,
        0.0025,
        (t) => p(0.356 + i * 0.00758, 0.211 + 0.52 * t).add(V(0, 0.003, 0)),
        4,
      )
    patch(body, 'Trunk lining', f.dark, 42, 5, (u, v) => {
      const point = hood(u * 2 - 1, 0)
      return point.lerp(V(-1.595, 0.218, point.z), v)
    })
  } else {
    patch(body, 'Rear crossmember', f.dark, 43, 9, (u, v) =>
      V(2.009 - 0.053 * v, 0.524 - 0.202 * v, (u - 0.5) * 1.09),
    )
    for (const s of [-1, 1]) {
      patch(body, 'Rear shroud', f.dark, 24, 8, (u, v) =>
        V(1.735 + 0.271 * u, mix(0.751 - 0.219 * u, 0.32, v), 0.513 * s),
      )
    }
  }
}
function honeycomb() {
  const m = mat(0xffffff, 0.24, 0.498)
  m.name = 'CTR • engine screen'
  m.map = tex(1440, 255, (c) => {
    c.fillStyle = '#020406'
    c.fillRect(0, 0, 1440, 255)
    c.strokeStyle = '#424748'
    c.lineWidth = 1.07
    for (let y = 0; y < 28; y++)
      for (let x = 0; x < 129; x++) {
        c.beginPath()
        for (let i = 0; i < 7; i++) {
          const theta = ((i + 0.5) * PI) / 3
          c.lineTo((x + (y % 2) * 0.5) * 12.124 + 7 * Math.cos(theta), y * 10.5 + 7 * Math.sin(theta))
        }
        c.stroke()
      }
  })
  return m
}
function sculptDeck(g: T.Group, f: Finish) {
  const { paint, seal, dark } = f
  const rubber = mat(0x181a1e, 0.09, 0.54)
  rubber.name = 'Whale tail • elastomer'
  const arc = (a: number) => Math.sign(a) * Math.abs(a) ** 0.388
  const ring = (u: number) => [arc(Math.cos(2 * PI * u)), arc(Math.sin(2 * PI * u))]
  function pedestal(u: number, v: number) {
    const [x, z] = ring(u)
    const w = 0.914 * z
    const station = 1.618 + x * 0.226
    const a =
      station <= 1.735
        ? deck(w, (station - 1.191) / 0.544)
        : V(station, 0.8 - 0.46 * (station - 1.735) - 0.019 * w * w, 0.515 * w)
    a.y -= 0.003
    const b = V(1.691 + x * 0.299, 0.934 - 0.025 * x - 0.015 * Math.abs(z) ** 5, z * 0.576)
    const p = a.lerp(b, v)
    p.z -= z * 0.037 * Math.sin(v * PI)
    p.x -= x * 0.025 * Math.sin(v * PI)
    return p
  }
  patch(g, 'Turbo plinth', paint, 148, 17, pedestal)
  sweep(g, 'Spoiler seal', seal, 0.004, (t) => pedestal(t, 0), 165)
  const tray = (x: number, z: number) => {
    const t = Math.abs(z)
    return V(
      1.747 + 0.324 * x + 0.068 * t ** 6,
      0.964 - 0.031 * x - 0.014 * t ** 4,
      0.65 * z * (1 + 0.042 * x),
    )
  }
  patch(g, 'Deck underwing', paint, 152, 8, (u, v) => {
    const [x, z] = ring(u)
    return pedestal(u, 1).lerp(tray(x, z).add(V(0, -0.036, 0)), v)
  })
  patch(g, 'Upper wing', rubber, 175, 14, (u, v) => {
    const [x, z] = ring(u)
    return tray(x * v, z * v)
  })
  const lower = (t: number) => {
    const [x, z] = ring(t)
    const p = tray(x, z)
    p.y -= 0.032
    return p
  }
  const lip = (u: number, v: number) => {
    const [x, z] = ring(u),
      a = lower(u)
    const tail = smooth(0.46, 0.98, x)
    const bump = 0.034 + 0.017 * smooth(-1, -0.31, x) + 0.026 * tail
    const side = Math.abs(z)
    const p = tray(x, z)
    const k = Math.sin(v * PI)
    p.x += 0.018 * k * x + 0.021 * tail
    p.z += z * (0.018 * k + 0.014 * v)
    p.y = a.y + v * bump
    p.x += 0.026 * side ** 4 * (1 - smooth(-0.57, 0.41, x)) * v
    return p
  }
  patch(g, 'Rubber rim', rubber, 175, 12, lip)
  patch(g, 'Rim underside', rubber, 175, 4, (u, v) => lower(u).lerp(lip(u, 0), v))
  const inside = (u: number) => {
    const [x, z] = ring(u)
    return tray(x * 0.775 - 0.087, z * 0.783).add(V(0, 0.0015, 0))
  }
  patch(g, 'Raised spoiler lip', rubber, 175, 14, (u, v) => {
    const [x, z] = ring(u)
    const a = lip(u, 1)
    const b = inside(u)
    const p = a.clone().lerp(b, v)
    p.y += Math.sin(PI * v) * 0.015 * (1 - Math.abs(z) ** 5)
    p.y -= smooth(0.11, 0.56, v) * (0.023 + 0.008 * x) * (1 - v)
    return p
  })
  const grille = (u: number, v: number) => tray(mix(-0.906, 0.558, v), u * 0.761).add(V(0, 0.007, 0))
  patch(g, 'Intercooler grille', honeycomb(), 32, 24, (u, v) => grille(2 * u - 1, v))
  for (let i = 0; i < 19; i++) {
    const t = (i + 0.5) / 19
    patch(g, 'Cooling louver', rubber, 40, 4, (u, v) => {
      const p = grille(2 * u - 1, t + (v - 0.5) * 0.032)
      return p.add(V(-0.007 * v, 0.006 + 0.008 * Math.sin(PI * v), 0))
    })
  }
  for (const u of [-0.985, -0.51, 0, 0.51, 0.985])
    sweep(g, 'Vent brace', dark, 0.005, (t) => grille(u, t).add(V(0, 0.0045, 0)))
  for (const i of [0, 1])
    sweep(g, 'Intercooler grille frame', dark, 0.009, (t) => grille(2 * t - 1, i))
}
export function createCovers(body: T.Group, car: T.Group, f: Finish) {
  const setup = (front: boolean) => {
    const pivot = new T.Group(),
      panel = new T.Group()
    pivot.name = front ? 'Trunk' : 'Engine'
    panel.name = front ? 'Trunk panel' : 'Deck panel'
    pivot.position.copy(front ? V(-0.664, 0.808, 0) : V(1.191, 1.006, 0))
    panel.position.copy(pivot.position).negate()
    pivot.add(panel)
    car.add(pivot)
    walls(body, f, front)
    const at = front ? hood : deck
    const outer = (u: number, v: number) => at(u * 2 - 1, v)
    patch(panel, front ? 'Bonnet' : 'Engine lid', f.paint, 79, 62, outer)
    patch(panel, 'Sound blanket', f.dark, 52, 41, (u, v) => outer(u, v).add(V(0, -0.023, 0)), true)
    for (const k of [0, 1]) {
      patch(panel, 'Hem', f.paint, 51, 3, (u, v) => outer(k, u).add(V(0, -0.024 * v, 0)))
      patch(panel, 'Fold', f.paint, 51, 3, (u, v) => outer(u, k).add(V(0, -0.024 * v, 0)))
      sweep(panel, 'Frame rib', f.dark, 0.014, (t) =>
        outer(mix(0.024, 0.976, t), 0.055 + 0.89 * k).add(V(0, -0.033, 0)),
      )
      sweep(panel, 'Frame rib', f.dark, 0.013, (t) =>
        outer(0.033 + 0.934 * k, t).add(V(0, -0.033, 0)),
      )
    }
    if (front) sweep(panel, 'Trunk line', f.seal, 0.0023, (t) => outer(t, 0))
    else sculptDeck(panel, f)
    const open = installStays(car, pivot, f, front)
    open(0)
    return { panel, open }
  }
  const a = setup(true),
    b = setup(false)
  return { openHood: b.open, openTrunk: a.open, deckPanel: b.panel, trunkPanel: a.panel }
}
function installStays(car: T.Group, pivot: T.Group, f: Finish, front: boolean) {
  const rods = [1, -1].map((s) => {
    const group = new T.Group()
    group.name = (front ? 'Front' : 'Rear') + (s > 0 ? 'Stay_L' : 'Stay_R')
    const base = front ? V(-0.868, 0.659, 0.498 * s) : V(1.315, 0.838, 0.488 * s)
    const end = front ? V(-1.334, 0.665, 0.464 * s) : V(1.769, 0.725, 0.466 * s)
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
      (front ? 'Front' : 'Rear') + (s > 0 ? 'Ram_L' : 'Ram_R'),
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
    pivot.rotation.z = (front ? -1.161 : 1.328) * amount
    rods.forEach((update) => update())
  }
}
