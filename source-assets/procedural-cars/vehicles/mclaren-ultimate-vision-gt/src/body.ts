import * as T from 'three'
import type { Style } from './car'
import { V, PI, Finish, patch, sweep, mat, mix, smooth, oval, spline } from './geometry'
import { facets, hinge } from './surfaces'
import { SCUTTLE, BOW, AFT, edgeY, bubble, half, crown, noseEdge, apron } from './profile'
import { createPods } from './pods'
import { createMotors } from './electric'
import { createGraphics } from './graphics'

export function bonnet(u: number, t: number, s: number) {
  const a = noseEdge(t, s),
    b = apron(SCUTTLE, t, s)
  return a.lerp(b, u).add(V(0, 0.008 * Math.sin(PI * u), 0))
}
function pan(g: T.Group, f: Finish, s: number) {
  const { beam, quad } = facets(g, s)
  const flank = (x: number, t: number) => {
    const w = Math.max(0.418, half(x))
    const high = Math.max(0.5, edgeY(x))
    const mid = Math.sin(t * PI)
    return V(x, mix(0.119, high, t), s * (w + 0.016 + 0.018 * mid))
  }
  patch(g, 'Carbon tub', f.carbon, 89, 12, (u, t) => flank(mix(-1.762, AFT, u), t))
  patch(g, 'Cell • lower sill', f.dark, 42, 8, (u, v) => {
    const x = mix(SCUTTLE, AFT, u)
    return flank(x, 1).lerp(apron(x, 0, s), v)
  })
  patch(g, 'Inlet • throat', f.dark, 86, 7, (u, v) => {
    const x = mix(SCUTTLE, AFT, u)
    return flank(x, 0.977)
      .lerp(apron(x, 1, s), v)
      .add(V(0, -0.029 * Math.sin(v * PI), 0))
  })
  const floor = (u: number, v: number) => {
    const x = mix(-1.929, 1.56, u)
    return V(
      x,
      0.108 + 0.013 * smooth(-1.91, -1.2, x),
      s * v * (0.703 + 0.194 * Math.sin(u * PI) ** 2),
    )
  }
  patch(g, 'Undertray', f.dark, 32, 6, floor)
  patch(g, 'Floor', f.carbon, 32, 6, (u, v) => floor(u, v).add(V(0, -0.057, 0)))
  patch(g, 'Skid', f.carbon, 64, 3, (u, v) => floor(u, 1).add(V(0, -0.057 * v, 0)))
  quad(
    f.dark,
    [-1.651, 0.114, 0],
    [-1.651, 0.114, 0.442],
    [-1.651, 0.484, 0.441],
    [-1.651, 0.49, 0],
  )
  quad(f.dark, [0.506, 0.108, 0], [0.506, 0.108, 0.437], [0.506, 0.591, 0.438], [0.506, 0.97, 0])
  quad(f.dark, [1.996, 0.126, 0], [1.996, 0.126, 0.421], [1.996, 0.617, 0.421], [1.996, 0.738, 0])
  for (const x of [-1.48, 1.48]) {
    for (const i of [-1, 1]) {
      beam(f.carbon, [x + 0.294 * i, 0.186, 0.4], [x, 0.258, 0.906], 0.027, 0.018)
      beam(f.dark, [x + 0.242 * i, 0.402, 0.398], [x, 0.426, 0.83], 0.019)
    }
    beam(f.dark, [x, 0.356, 0.397], [x, 0.356, 0.887], 0.034)
  }
}
function chassis(g: T.Group, nose: T.Group, f: Finish, s: number) {
  // The narrow service panel leaves both light carriers fixed when raised.
  const split = 0.646
  for (const [a, b, node] of [
    [0, split, nose],
    [split, 1, g],
  ] as const) {
    const field = (u: number, v: number) => bonnet(u, mix(a, b, v), s)
    patch(node, 'Nose bridge', f.accent, 27, 43, field, s > 0)
    patch(node, 'Cowl return', f.carbon, 15, 33, (u, v) => field(u, v).add(V(0, -0.013, 0)), s < 0)
    for (const u of [0, 1])
      patch(node, 'Seal', f.dark, 34, 3, (v, w) => field(u, v).add(V(0, -0.013 * w, 0)))
  }
  sweep(nose, 'Panel gap', f.seal, 0.0032, (u) => bonnet(u, split, s), 30)
  sweep(nose, 'Hood closeout', f.seal, 0.0036, (t) => bonnet(1, t * split, s), 30)
  const spine = mat(0x315fc7, 0.48, 0.183)
  spine.emissive.setHex(0x133699)
  if (s > 0) sweep(nose, 'Axial • lamp', spine, 0.0065, (u) => bonnet(u, 0, s), 25)
  const ledge = (u: number, v: number) => apron(mix(SCUTTLE, AFT, u), v, s)
  patch(g, 'Flying wing', f.accent, 193, 21, ledge, s > 0)
  sweep(g, 'Flying wing • rim', f.accent, 0.0087, (u) => ledge(u, 1), 132)
  for (const x of [-1.589, -0.388, 1.217]) {
    const pin = apron(x, 0.636, s)
    oval(g, 'Dzus', pin.y > 0.5 ? f.dark : f.chrome, pin, 0.012, 0.004, 0.012, 12)
    oval(g, 'Dzus', f.chrome, pin.clone().add(V(0, 0.004, 0)), 0.005, 0.002, 0.005, 10)
  }
}
function canopy(skin: T.Group, g: T.Group, f: Finish, s: number) {
  const winding = (t: number) => 0.417 - 0.335 * t * t - 0.079 * t ** 6
  const field = (u: number, t: number) => bubble(mix(SCUTTLE, winding(t), u), t, s)
  const pane = f.glass.clone()
  pane.name = 'McLaren • canopy'
  pane.opacity = 0.717
  pane.metalness = 0.172
  pane.color.setHex(0x0a101c)
  pane.roughness = 0.113
  const window = patch(skin, 'Wraparound glazing', pane, 105, 36, field, s > 0)
  window.renderOrder = 1
  const trim = mat(0x11151c, 0.542, 0.196)
  const rim = (u: number, v: number) => field(u, mix(0.945, 1, v))
  patch(skin, 'Bonding strip', trim, 90, 4, rim, s > 0)
  sweep(skin, 'Glass bead', f.seal, 0.006, (u) => field(u, 1), 92)
  sweep(skin, 'Rail', f.carbon, 0.012, (u) => field(u, 1).add(V(0, -0.008, 0)), 92)
  sweep(skin, 'Sill', f.accent, 0.013, (u) => field(u, 1).add(V(0, -0.014, 0)), 62)
  const band = (u: number, v: number) => {
    const t = v,
      x = mix(winding(t), BOW, u)
    return bubble(x, t, s)
  }
  patch(skin, 'Canopy • frame', f.accent, 23, 34, band, s > 0)
  sweep(skin, 'Seam', f.seal, 0.007, (t) => field(1, t), 50)
  sweep(skin, 'Crown gasket', f.seal, 0.0039, (t) => band(1, t), 48)
  sweep(skin, 'Spar', f.carbon, 0.012, (t) => band(0.82, t).add(V(0, -0.01, 0)), 48)
  for (const k of [-0.47, -0.695]) {
    const p = bubble(k, 0.997, s)
    sweep(g, 'Catch', f.dark, 0.013, (t) => p.clone().add(V(-t * 0.083, -0.019, s * 0.02)), 10)
  }
  const { beam } = facets(g, s)
  beam(f.chrome, [0.407, 0.793, 0.235], [0.467, 0.895, 0.247], 0.009)
  return window
}
function deck(g: T.Group, skin: T.Group, f: Finish, s: number) {
  const shell = (u: number, t: number) => bubble(mix(BOW, AFT, u), t, s)
  patch(skin, 'Power cover', f.accent, 92, 39, shell, s > 0)
  sweep(skin, 'Rear deck • shut', f.seal, 0.0055, (u) => shell(u, 1), 66)
  sweep(g, 'Engine rim', f.carbon, 0.015, (u) => shell(u, 1).add(V(0, -0.007, 0)), 58)
  const vent = (u: number, v: number, offset = 0) => {
    const a = mix(0.151, 0.87, u),
      t = mix(0.173, 0.51, v)
    const p = shell(a, t)
    return p.add(V(0, offset, 0.51 * offset * s))
  }
  patch(skin, 'Hot air exit', f.seal, 63, 11, (u, v) => vent(u, v, 0.002))
  for (let i = 0; i < 14; i++)
    patch(skin, 'Exit grille', f.carbon, 5, 10, (u, v) =>
      vent((i + 0.01 + u * 0.62) / 14, v, 0.005 + 0.013 * (1 - u) * Math.sin(PI * v)),
    )
  const base = (u: number) => {
    const x = mix(0.502, 2.23, u)
    return V(x, x > AFT ? mix(crown(AFT), 0.572, (x - AFT) / 0.19) : crown(x) - 0.004, 0)
  }
  const foil = (u: number, v: number) => {
    const p = base(u)
    const h = spline(
      [
        [0.502, 0.964],
        [0.693, 1.019],
        [1.1, 1.013],
        [1.698, 0.926],
        [2.23, 0.792],
      ],
      p.x,
    )
    return p.set(p.x, mix(p.y, h, v), s * (0.0031 + 0.015 * (1 - v) ** 2) * smooth(0, 0.083, u))
  }
  patch(skin, 'Shark fin', f.carbon, 90, 11, foil, s > 0)
  sweep(skin, 'Shark fin • cap', f.accent, 0.0046, (u) => foil(u, 1), 62)
  if (s > 0) {
    const blue = mat(0x7389d3, 0.65, 0.183)
    blue.emissive.setHex(0x232583)
    sweep(skin, 'Dorsal light', blue, 0.005, (u) => foil(1, u).setZ(0), 24)
    patch(skin, 'Dorsal closure', f.dark, 25, 2, (u, v) =>
      foil(1, u).multiply(new T.Vector3(1, 1, 2 * v - 1)),
    )
  }
}
export function createBody(g: T.Group, car: T.Group, f: Finish) {
  const nose = hinge(car, 'FrontCover', -2.223, 0.47)
  const rear = hinge(car, 'RearCover', 0.48, 0.959)
  const cab = hinge(car, 'Canopy', 0.48, 0.959)
  const pods = createPods(g, f)
  const glasses: T.Mesh[] = []
  for (const s of [-1, 1]) {
    pan(g, f, s)
    chassis(g, nose.skin, f, s)
    glasses.push(canopy(cab.skin, g, f, s))
    deck(g, rear.skin, f, s)
  }
  createMotors(g, f)
  const graphics = createGraphics(g, nose.skin, cab.skin, rear.skin, f, bonnet)
  return {
    openCockpit: (t: number) => {
      cab.axis.rotation.z = -1.122 * t
    },
    openFront: (t: number) => {
      nose.axis.rotation.z = 1.234 * t
    },
    openEngine: (t: number) => {
      rear.axis.rotation.z = 1.324 * t
    },
    setStyle: (mode: Style) => {
      graphics(mode)
      pods(mode)
    },
    setScreen: (on: boolean) => glasses.forEach((w) => (w.visible = on)),
  }
}
