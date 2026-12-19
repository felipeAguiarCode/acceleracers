import * as T from 'three'
import { V, PI, mix, smooth, patch, add, mat, tex, sweep, trace, type Finish } from './geometry'
import { skin, span, edge } from './profile'
import { rim } from './tail'
const HINGE = 0.792,
  TAIL = 1.738
const OPENING = 0.854
const rearEdge = (z: number) => rim((0.6 * Math.abs(z)) / 0.72)
const endGlass = 1.858

function deck(x: number, z: number) {
  if (x < TAIL) return skin(x, z)
  const a = skin(TAIL, z),
    b = rearEdge(z)
  const t = Math.min(1, (x - TAIL) / (b.x - TAIL))
  return V(x, mix(a.y, b.y, t) + 0.016 * Math.sin(PI * t), z)
}
const glassWidth = (x: number) => 0.412 + 0.061 * smooth(OPENING, endGlass, x)
function canopy(x: number, z: number) {
  return deck(x, z).add(
    V(
      0,
      0.009 +
        0.029 * (1 - (z / glassWidth(x)) ** 2) * Math.sin((PI * (x - OPENING)) / (endGlass - OPENING)),
      0,
    ),
  )
}

// The endplates grow directly out of the shoulders and roll into the aerofoil.
function wing(root: T.Group, f: Finish) {
  const h = (z: number) => 1.066 - 0.012 * z * z
  const leading = (z: number) => 1.805 + 0.031 * z * z
  const trailing = (z: number) => 2.132 - 0.017 * z * z
  const foil = (u: number, z: number, upper: boolean) => {
    const top = h(z)
    const d = 0.045 * Math.pow(Math.sin(PI * u ** 0.77), 0.54) * (1 - 0.32 * u) + 0.003
    return V(mix(leading(z), trailing(z), u), top - 0.045 + 0.036 * u + (upper ? 0.36 : -0.83) * d, z)
  }
  for (const side of [-1, 1]) {
    const line = (u: number, t: number, inside: boolean) => {
      const w = (inside ? 0.829 : 0.918) * side
      const p = foil(u, w, !inside)
      const start = mix(1.041 + 0.129 * Number(inside), 2.012 - 0.012 * Number(inside), u)
      const x = mix(start, p.x, Math.pow(t, 0.832))
      const lower = Math.min(edge(Math.min(TAIL, x)), deck(x, 0.792).y) - 0.029
      const y = mix(lower, p.y, t)
      const base = inside ? 0.689 : 0.792 + 0.07 * Math.sin(PI * u)
      const z = inside
        ? mix(base, 0.829, t ** 0.385) + 0.018 * Math.sin(PI * t)
        : mix(base, 0.918, t ** 0.56) + 0.024 * Math.sin(PI * t)
      return V(x, y, side * z)
    }
    for (const inner of [true, false]) {
      const p = patch(
        root,
        inner ? 'Wing inner surface' : 'Wing pylon',
        f.paint,
        50,
        42,
        (u, t) => line(u, t, inner),
        side < 0 !== inner,
      )
      p.name = 'Flying buttress'
    }
    for (const end of [0, 1]) {
      patch(root, 'Wing edge', f.paint, 40, 26, (u, v) => {
        const p = line(end, u, false).lerp(line(end, u, true), v)
        p.x += (end ? 1 : -1) * 0.019 * Math.sin(v * PI) * (1 - u)
        p.y += 0.01 * Math.sin(PI * v) * Math.sin(PI * u)
        return p
      })
    }
    patch(root, 'Wing radius', f.paint, 50, 18, (u, v) => {
      const p = line(u, 1, true).lerp(line(u, 1, false), v)
      p.y += 0.006 * Math.sin(PI * v)
      return p
    })
  }
  for (const up of [false, true]) {
    const w = up ? 0.918 : 0.829
    patch(root, 'Integrated airfoil', f.paint, 36, 78, (u, v) => foil(u, (2 * v - 1) * w, up), up)
  }
  for (const u of [0, 1])
    patch(root, 'Trailing edge', f.paint, 72, 6, (r, t) => {
      const z = 2 * r - 1
      return foil(u, z * 0.829, false).lerp(foil(u, z * 0.918, true), t)
    })
}

export function createDeck(body: T.Group, car: T.Group, f: Finish, reduce: (g: T.Group) => void) {
  const lid = new T.Group(),
    skinGroup = new T.Group()
  lid.name = 'Engine_lid'
  skinGroup.name = 'Rear clamshell'
  const border = mat(0x090b10, 0.18, 0.37)
  border.name = 'Engine window surround'
  const glass = f.glass.clone()
  glass.name = 'Engine window'
  glass.side = T.DoubleSide
  glass.opacity = 0.392
  glass.roughness = 0.232
  glass.clearcoat = 0.204
  const rib = mat(0x50575e, 0.55, 0.24)
  rib.name = 'Polycarbonate ribs'
  const lining = mat(0x131519, 0.33, 0.61)
  lining.name = 'Clamshell liner'
  const piece = (
    group: T.Group,
    x1: number,
    x2: number,
    inner: (x: number) => number,
    outer: (x: number) => number,
    s: number,
  ) => {
    patch(
      group,
      'Rear quarter',
      f.paint,
      58,
      36,
      (u, v) => {
        const x = mix(x1, x2, u)
        return deck(x, s * mix(inner(x), outer(x), v))
      },
      s > 0,
    )
  }
  for (const s of [-1, 1]) {
    piece(body, 0.425, HINGE, () => 0, span, s)
    piece(skinGroup, HINGE, OPENING, () => 0, span, s)
    piece(skinGroup, OPENING, TAIL, glassWidth, span, s)
    patch(
      skinGroup,
      'Rear cap',
      f.paint,
      48,
      64,
      (u, v) => {
        const t = 0.616 * v
        const q = rim(t)
        const p = skin(TAIL, q.z).lerp(q, u)
        p.z = s * (v === 1 ? q.z : mix(glassWidth(p.x), rim(0.616).z, v))
        const end = rearEdge(p.z).x
        p.x = mix(TAIL, mix(end, q.x, smooth(0.88, 1, v)), u)
        const r = deck(p.x, p.z)
        return r.lerp(
          V(p.x, mix(skin(TAIL, p.z).y, q.y, u) + 0.016 * Math.sin(PI * u), p.z),
          smooth(0.9, 1, v),
        )
      },
      s > 0,
    )
    patch(
      skinGroup,
      'Rear radius',
      f.paint,
      52,
      32,
      (u, v) => {
        const b = rim(mix(0.616, 1, v))
        const a = skin(TAIL, mix(rim(0.616).z, span(TAIL), v))
        const p = a.lerp(b, u)
        p.y += 0.016 * Math.sin(u * PI) * (1 - v)
        p.z *= s
        return p
      },
      s > 0,
    )
    patch(
      skinGroup,
      'Trailing lip',
      f.paint,
      16,
      44,
      (u, v) => {
        const z = s * glassWidth(endGlass) * v
        return deck(mix(endGlass, rearEdge(z).x, u), z)
      },
      s > 0,
    )
    patch(skinGroup, 'Clamshell side return', lining, 44, 3, (u, v) => {
      const x = mix(HINGE, TAIL, u)
      return skin(x, s * span(x)).add(V(0, -0.027 * v, -s * 0.008 * v))
    })
    patch(skinGroup, 'Window raised lip', border, 44, 4, (u, v) => {
      const x = mix(OPENING, endGlass, u)
      return deck(x, s * glassWidth(x)).lerp(canopy(x, s * glassWidth(x)), v)
    })
    patch(skinGroup, 'Engine window border', border, 56, 5, (u, v) => {
      const x = mix(OPENING, endGlass, u)
      return canopy(x, s * (glassWidth(x) - 0.034 * v)).add(V(0, 0.001, 0))
    })
    patch(body, 'Rear compartment side', lining, 46, 3, (u, v) => {
      const x = mix(0.67, 1.929, u)
      return V(x, mix(0.395, 0.732, v), s * 0.608)
    })
    const vent = (u: number, v: number) => {
      const x = mix(0.863, 1.609, u)
      const z = (0.535 + 0.047 * u + 0.038 * (2 * v - 1) * Math.sin(PI * u) ** 0.28) * s
      return deck(x, z).add(V(0, 0.004, 0))
    }
    patch(skinGroup, 'Cooling slit', f.seal, 64, 8, vent)
    sweep(skinGroup, 'Duct return', f.paint, 0.006, (u) => vent(u, 1))
    for (let i = 0; i < 7; i++) {
      const x = mix(0.924, 1.784, i / 6)
      const outline = (v: number) => {
        const a = 2 * PI * v
        const z =
          s *
          mix(
            0.021,
            glassWidth(x) - 0.052,
            0.5 + 0.5 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.417,
          )
        return canopy(x + 0.027 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.637, z)
      }
      sweep(skinGroup, 'Vent bead', rib, 0.004, outline, 50)
      sweep(skinGroup, 'Vent edge', border, 0.0039, (v) => outline(v).add(V(0.004, -0.006, 0)), 50)
    }
    for (const x of [OPENING, endGlass]) {
      patch(skinGroup, 'Window end seal', border, 5, 40, (u, v) =>
        canopy(x + 0.018 * u * (x === OPENING ? 1 : -1), s * v * glassWidth(x)).add(V(0, 0.001, 0)),
      )
    }
    // Fuel filler caps follow the left and right rear shoulders.
    const circle = (v: number, r: number) =>
      skin(0.658 + 0.091 * r * Math.sin(PI * 2 * v), s * (0.643 + 0.087 * r * Math.cos(PI * 2 * v))).add(
        V(0, 0.002, 0),
      )
    sweep(body, 'Fuel filler joint', f.seal, 0.0034, (t) => circle(t, 1), 60)
    patch(body, 'Fuel flap', f.paint, 7, 60, (u, v) => circle(v, u))
    sweep(body, 'Clamshell joint', f.seal, 0.0038, (v) => skin(HINGE, span(HINGE) * s * v))
    sweep(body, 'Quarter seam', f.seal, 0.0034, (u) =>
      skin(mix(0.425, 0.431, u), mix(0.718, span(0.43), u) * s),
    )
    // Fixed inner returns around the opening. These remain with the chassis.
    patch(body, 'Arch shelf', lining, 50, 9, (u, v) => {
      const x = mix(HINGE, TAIL, u),
        p = skin(x, s * span(x))
      return p.lerp(V(x, 0.678, 0.599 * s), v)
    })
    patch(body, 'Rear tray', lining, 36, 14, (u, v) => {
      const p = rim(0.616 * u)
      p.z *= s
      return p.lerp(V(1.921, 0.695, 0.605 * u * s), v)
    })
    patch(body, 'Rear tray corners', lining, 46, 14, (u, v) => {
      const p = rim(0.616 + 0.384 * u)
      p.z *= s
      return p.lerp(V(mix(1.921, TAIL, u), mix(0.695, 0.678, u), s * mix(0.605, 0.599, u)), v)
    })
    const z = s * 0.609
    add(body, 'Engine bay rail', new T.BoxGeometry(1.205, 0.048, 0.029), lining, 1.317, 0.674, z)
  }
  const screen = patch(
    skinGroup,
    'Transparent engine cover',
    glass,
    60,
    42,
    (u, v) => {
      const x = mix(OPENING, endGlass, u)
      return canopy(x, (2 * v - 1) * glassWidth(x))
    },
    true,
  )
  screen.renderOrder = 4
  wing(skinGroup, f)
  const lettering = mat(0xeeeeed, 0.55, 0.25)
  lettering.name = 'Ferrari deck script'
  lettering.alphaTest = 0.39
  lettering.map = tex(768, 170, (c) => {
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.font = 'bold 174px serif'
    c.fillText('Ferrari', 384, 146, 750)
    c.fillRect(161, 30, 539, 8)
  })
  patch(
    skinGroup,
    'Ferrari deck script',
    lettering,
    30,
    6,
    (u, v) => deck(1.934 - v * 0.054, 0.127 - u * 0.254).add(V(0, 0.003, 0)),
    true,
  )
  reduce(skinGroup)
  lid.position.set(HINGE, 0.87, 0)
  skinGroup.position.copy(lid.position).negate()
  car.add(lid)
  lid.add(skinGroup)
  const supports = [-1, 1].map((s) => {
    const base = V(1.149, 0.573, s * 0.603),
      pin = V(1.807, 0.748, s * 0.618)
    const group = new T.Group()
    group.name = 'Stay_' + (s > 0 ? 'L' : 'R')
    car.add(group)
    group.position.copy(base)
    const barrel = add(
      group,
      'Cylinder',
      new T.CylinderGeometry(0.012, 0.012, 0.489, 16),
      f.dark,
      0,
      0.2445,
      0,
    )
    const rod = add(group, 'Piston', new T.CylinderGeometry(0.006, 0.006, 1, 12), f.chrome)
    trace(skinGroup, 'Lid stiffener', lining, 0.009, [
      V(1.152, 0.829, s * 0.583),
      V(1.503, 0.81, s * 0.61),
      V(1.852, 0.771, s * 0.62),
    ])
    return (angle: number) => {
      const d = pin
        .clone()
        .sub(lid.position)
        .applyAxisAngle(V(0, 0, 1), angle)
        .add(lid.position)
        .sub(base)
      const n = d.length()
      rod.scale.y = n - 0.478
      rod.position.y = 0.478 + 0.5 * rod.scale.y
      barrel.visible = n > 0.486
      group.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
    }
  })
  const open = (t: number) => {
    lid.rotation.z = 1.144 * t
    supports.forEach((tilt) => tilt(lid.rotation.z))
  }
  open(0)
  return open
}
