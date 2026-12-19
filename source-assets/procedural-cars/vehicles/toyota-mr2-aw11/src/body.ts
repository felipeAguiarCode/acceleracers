import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, mat, mix, smooth, spline, sweep, patch, tex, oval, PI, type Finish } from './geometry'
import { FRONT, REAR, sideFront, sideRear, joinFront, joinRear, STRIP_BOTTOM, STRIP_TOP } from './join'

export const frontCut = (y: number) =>
  spline(
    [
      [0.223, -0.55],
      [0.246, -0.572],
      [0.352, -0.64],
      [0.436, -0.651],
      [0.702, -0.67],
      [0.769, -0.689],
    ],
    y,
  )
export const rearCut = (y: number) =>
  spline(
    [
      [0.223, 0.406],
      [0.243, 0.428],
      [0.363, 0.444],
      [0.756, 0.453],
      [0.798, 0.448],
    ],
    y,
  )
export const belt = (x: number) =>
  spline(
    [
      [FRONT, 0.768],
      [-0.683, 0.769],
      [0.448, 0.798],
      [1.172, 0.813],
      [REAR, 0.818],
    ],
    x,
  )
export const rail = (x: number) => V(x, belt(x) + 0.018, 0.723 + 0.002 * Math.sin(x * 2.2))
export const deckBase = (x: number) => V(x, 0.845 + 0.018 * (1.317 - x), 0.629)
const well = 1.16,
  r = 0.331,
  mid = 0.2888
const start = well - r,
  end = well + r,
  low = 0.143

const roll = (y: number) =>
  spline(
    [
      [0.143, 0.778],
      [0.224, 0.769],
      [0.249, 0.768],
      [0.277, 0.777],
      [0.354, 0.802],
      [0.45, 0.815],
      [0.521, 0.818],
      [0.743, 0.799],
      [0.821, 0.791],
    ],
    y,
  )
export function skin(x: number, y: number) {
  const z = roll(y)
  const front = mix(z, sideFront(y).z, 1 - smooth(FRONT, -0.53, x))
  const back = mix(front, sideRear(y).z, smooth(1.385, REAR, x))
  const d = Math.hypot(x - well, Math.max(0, y - mid))
  const arch = (1 - smooth(r + 0.014, r + 0.072, d)) * smooth(0.76, 0.82, x) * smooth(REAR, 1.507, x)
  return V(x, y, mix(back, 0.8315 - 0.006 * smooth(0.573, 0.635, y), arch))
}
const shoulder = (x: number, t: number) => {
  const v = skin(x, belt(x))
  const p = rail(x).lerp(v, t)
  p.y += Math.sin(t * PI) * 0.004
  p.lerp(joinFront(mix(0.723 / 0.793, 1, t)), 1 - smooth(FRONT, -0.675, x))
  return p
}
type Surface = (a: number, b: number) => T.Vector3
type Line = (t: number) => T.Vector3
export const oriented = (p: T.Vector3, s: number) => {
  p.z *= s
  return p
}
export function tools(group: T.Group, s: number) {
  const at = (p: T.Vector3) => oriented(p, s)
  const panel = (name: string, m: T.Material, nx: number, ny: number, fn: Surface, flip = false) =>
    patch(group, name, m, nx, ny, (u, v) => at(fn(u, v)), s < 0 !== flip)
  const line = (name: string, m: T.Material, r: number, fn: Line, n = 40) =>
    sweep(group, name, m, r, (t) => at(fn(t)), n)
  const block = (
    name: string,
    m: T.Material,
    p: T.Vector3,
    dims: [number, number, number],
    r = 0.005,
  ) => {
    const o = add(group, name, new RoundedBoxGeometry(...dims, 2, r), m)
    o.position.copy(at(p))
    return o
  }
  return { at, panel, line, block }
}
function sidePanel(
  g: T.Group,
  f: Finish,
  s: number,
  from: (y: number) => number,
  to: (y: number) => number,
  y0: number,
  y1: number,
  segments: number,
) {
  const { panel } = tools(g, s)
  const at = (u: number, y: number) => skin(mix(from(y), to(y), u), y)
  const zone = (a: number, b: number, m: T.Material, h: number, name: string) => {
    a = Math.max(a, y0)
    b = Math.min(b, y1)
    if (b > a) panel(name, m, segments, h, (u, v) => at(u, mix(a, b, v)))
  }
  zone(0.143, STRIP_BOTTOM, f.lower, 21, 'Lower bodyside')
  zone(STRIP_BOTTOM, STRIP_TOP, f.strip, 6, 'Side moulding')
  zone(STRIP_TOP, 0.826, f.paint, 24, 'Side panel')
  if (y1 > STRIP_TOP) {
    const rib = (u: number, v: number) => {
      const p = at(u, mix(STRIP_BOTTOM, STRIP_TOP, v))
      p.z += spline(
        [
          [0, 0],
          [0.1, 0.004],
          [0.76, 0.006],
          [0.84, 0.006],
          [1, 0],
        ],
        v,
      )
      return p
    }
    panel('Bumper rub strip', f.strip, segments, 12, rib)
    panel('Moulding insert', f.lower, segments, 3, (u, v) =>
      rib(u, mix(0.62, 0.8, v)).add(V(0, 0, 0.0007)),
    )
    if (y1 === 0.769)
      panel(
        'Belt shoulder',
        f.paint,
        segments,
        8,
        (u, v) => {
          const x = mix(from(y1), to(y1), u)
          return shoulder(x, v)
        },
        true,
      )
  }
}
export function createDoorSkin(door: T.Group, f: Finish, s: number) {
  const { panel, line, block, at } = tools(door, s)
  const outer = (u: number, y: number) => skin(mix(frontCut(y), rearCut(y), u), y)
  sidePanel(door, f, s, frontCut, rearCut, 0.223, 0.769, 66)
  panel('Upper door', f.paint, 56, 5, (u, t) => {
    const y = 0.769 + 0.029 * u * t
    return outer(u, y)
  })
  // The rear edge of the door follows the rising beltline.
  panel('Window waist', f.paint, 54, 3, (u, v) => {
    const p = outer(u, 0.769 + 0.029 * u)
    return p.lerp(skin(p.x, belt(p.x)), v)
  })
  line('Front door gap', f.seal, 0.003, (u) => outer(0, mix(0.224, 0.769, u)))
  line('Trailing door gap', f.seal, 0.003, (u) => outer(1, mix(0.224, 0.798, u)))
  line('Door sill seam', f.seal, 0.003, (u) => outer(u, 0.224))
  const inner = (u: number, t: number) =>
    V(
      mix(frontCut(mix(0.243, 0.765, t)), rearCut(mix(0.243, 0.797, t)), u),
      mix(0.246, 0.763 + 0.029 * u, t),
      0.662 + 0.011 * t,
    )
  const vinyl = mat(0x253142, 0.064, 0.635)
  vinyl.name = 'MR2 • door card'
  const fabric = mat(0x455267, 0.02, 0.868)
  fabric.name = 'Velour door insert'
  panel('Inner lining', vinyl, 8, 18, inner)
  panel('Door fabric', fabric, 18, 8, (u, t) =>
    inner(0.045 + 0.913 * u, 0.46 + 0.377 * t).add(V(0, 0, -0.004)),
  )
  for (const i of [0, 1]) {
    panel('Door return', f.paint, 8, 38, (u, v) =>
      outer(i, mix(0.223, i ? 0.798 : 0.769, v)).lerp(inner(i, v), u),
    )
    line('Weatherstrip', f.seal, 0.007, (t) => inner(i, t))
  }
  panel('Door foot', f.lower, 26, 4, (u, v) => outer(u, 0.223).lerp(inner(u, 0), v))
  panel('Door top pad', vinyl, 40, 5, (u, v) => {
    const p = inner(u, 1)
    return p.lerp(rail(p.x), v)
  })
  block('Armrest', fabric, V(-0.015, 0.491, 0.623), [0.48, 0.062, 0.091], 0.018)
  block('Door pocket', vinyl, V(-0.056, 0.337, 0.643), [0.61, 0.095, 0.048], 0.012)
  block('Door lever housing', f.seal, V(-0.186, 0.619, 0.647), [0.141, 0.056, 0.034])
  block('Handle', f.dark, V(-0.174, 0.621, 0.631), [0.102, 0.027, 0.021])
  block('Lock tab', mat(0xb32312), V(-0.227, 0.621, 0.616), [0.012, 0.022, 0.006])
  for (const x of [-0.111, -0.075])
    block('Window key', f.dark, V(x, 0.526, 0.621), [0.026, 0.012, 0.038])
  const x = 0.32,
    y = 0.686
  block('Outer handle seal', f.seal, skin(x, y), [0.173, 0.071, 0.018], 0.009)
  block('Pull recess', f.dark, skin(x, y).add(V(0, 0, 0.008)), [0.162, 0.062, 0.012], 0.005)
  block('Outer release', f.seal, skin(x, y + 0.009).add(V(0, 0, 0.015)), [0.13, 0.025, 0.013])
  oval(
    door,
    'Lock barrel',
    f.chrome,
    at(skin(0.405, 0.693).add(V(0, 0, 0.009))),
    0.011,
    0.011,
    0.004,
    16,
  )
  const lettering = mat(0xffffff, 0.14, 0.4)
  lettering.name = 'SUPER CHARGER • door script'
  lettering.map = tex(1024, 110, (ctx) => {
    ctx.font = '900 96px Arial, sans-serif'
    ctx.fillStyle = '#292934'
    ctx.fillText('SUPER CHARGER', 7, 89, 1005)
  })
  lettering.alphaTest = 0.39
  panel('Supercharger script', lettering, 38, 5, (u, v) =>
    skin(mix(-0.579, -0.093, s > 0 ? u : 1 - u), 0.519 + 0.042 * v).add(V(0, 0, 0.0018)),
  )
}
function detailScoop(g: T.Group, f: Finish, s: number) {
  const { panel, line, block } = tools(g, s)
  const inlet = s < 0
  const cx = inlet ? 0.652 : 0.77,
    cy = inlet ? 0.644 : 0.72
  const rx = inlet ? 0.139 : 0.098,
    ry = inlet ? 0.125 : 0.068
  const contour = (t: number, r: number, d: number) => {
    const a = t * 2 * PI
    const k = (n: number) => Math.sign(n) * Math.abs(n) ** 0.27
    return skin(cx + rx * r * k(Math.cos(a)), cy + ry * r * k(Math.sin(a))).add(V(0, 0, d))
  }
  line(inlet ? 'Intake gasket' : 'Fuel door', f.seal, 0.0029, (t) => contour(t, 1, 0.001), 86)
  if (!inlet) {
    line('Filler edge', f.paint, 0.002, (t) => contour(t, 0.962, 0.0015), 70)
    return
  }
  const recess = mat(0x070c12, 0.02, 0.82)
  recess.name = 'Intake recess'
  panel('Side vent well', recess, 66, 5, (u, v) => contour(u, 0.844 * v, 0.003))
  panel('Intake surround', f.paint, 80, 10, (t, v) =>
    contour(t, 1 - 0.195 * v, 0.002 + 0.011 * Math.sin(v * PI * 0.82)),
  )
  for (let i = 0; i < 6; i++) {
    const y = 0.562 + 0.032 * i
    const vane = (u: number, t: number) => {
      const x = mix(0.538, 0.767, u)
      return skin(x, y + 0.002 * u - 0.013 * t).add(
        V(0, 0, 0.004 + 0.011 * t + 0.013 * Math.sin(u * PI)),
      )
    }
    panel('Intake vane', f.paint, 26, 5, vane)
    line('Louvre return', f.paint, 0.003, (t) => vane(t, 1))
  }
  block('Intake edge', f.paint, V(0.761, 0.646, 0.823), [0.018, 0.198, 0.024], 0.008)
}
function haunch(g: T.Group, f: Finish, s: number) {
  const { panel, line } = tools(g, s)
  sidePanel(g, f, s, () => FRONT, frontCut, 0.223, 0.769, 12)
  sidePanel(g, f, s, rearCut, () => start, 0.223, 0.798, 40)
  sidePanel(
    g,
    f,
    s,
    () => end,
    () => REAR,
    0.143,
    0.818,
    10,
  )
  const archX = (y: number) => Math.sqrt(Math.max(0, r * r - Math.max(0, y - mid) ** 2))
  const top = mid + r
  const arc = (t: number) => skin(well - r * Math.cos(PI * t), mid + r * Math.sin(PI * t))
  // Radial sampling eliminates straight chords at the two ends of the arch.
  for (const sign of [-1, 1]) {
    const range = (t: number) => well + sign * archX(t)
    const edge = well + sign * r
    const toward = (v: number) => mix(edge, well, v)
    for (const [a, b, m] of [
      [mid, STRIP_BOTTOM, f.lower],
      [STRIP_BOTTOM, STRIP_TOP, f.strip],
      [STRIP_TOP, top, f.paint],
    ] as const) {
      panel('Quarter side', m, 22, 26, (u, t) => {
        const y = mix(a, b, b === top ? Math.sin(t * PI * 0.5) : t),
          x = mix(edge, range(y), u)
        const p = skin(x, y)
        if (m === f.strip) p.z += 0.005 * Math.sin(Math.PI * t) ** 0.25
        return p
      })
    }
    panel('Quarter shoulder', f.paint, 42, 19, (u, v) => {
      const x = toward(u)
      return skin(x, mix(top, belt(x), v))
    })
    panel('Arch end wall', f.seal, 4, 6, (u, v) => skin(edge, mix(low, mid, v)).add(V(0, 0, -0.237 * u)))
    line('Arch end lip', f.lower, 0.0045, (v) => skin(edge, mix(low, mid, v)))
  }
  for (const [a, b, m] of [
    [0, 0.198, f.lower],
    [0.198, 0.802, f.paint],
    [0.802, 1, f.lower],
  ] as const) {
    panel('Rolled wheel edge', m, 68, 8, (u, v) => {
      const t = PI * mix(a, b, u),
        rho = r + 0.028 * v
      return skin(well - rho * Math.cos(t), mid + rho * Math.sin(t)).add(
        V(0, 0, 0.0025 + 0.002 * Math.sin(PI * v)),
      )
    })
  }
  panel('Arch liner', f.seal, 94, 6, (u, v) => arc(u).add(V(0, 0, -0.236 * v)))
  panel('Inner wheel house', f.seal, 46, 9, (u, v) => V(mix(start, end, u), mix(0.121, 0.645, v), 0.612))
  panel('Arch roll', f.seal, 82, 2, (u, v) => arc(u).add(V(0, 0, -0.014 * v)))
  line('Beaded steel lip', f.seal, 0.002, arc, 84)
  detailScoop(g, f, s)
  // Across the rear haunch the C pillar sweeps into the upper deck.
  const haunchTop = (x: number, t: number) => {
    const base = x < 1.317 ? deckBase(x) : V(x, 0.845 - 0.025 * (x - 1.317), 0.629)
    const p = base.lerp(skin(x, belt(x)), t)
    p.y += 0.009 * Math.sin(t * PI)
    p.lerp(joinRear(t), smooth(1.363, REAR, x))
    return p
  }
  panel('Upper quarter', f.paint, 78, 16, (u, t) => haunchTop(mix(0.552, REAR, u), t), true)
  panel('Rear pillar foot', f.paint, 11, 8, (u, v) => shoulder(0.445, v).lerp(haunchTop(0.552, v), u))
  panel('Fender join', f.paint, 72, 5, (u, v) => {
    const x = mix(0.448, start, u)
    return skin(x, mix(0.797, belt(x), v))
  })
  panel('Forward sill', f.lower, 40, 7, (u, v) => skin(mix(FRONT, start, u), mix(low, 0.223, v)))
  const sill = (x: number, t: number) => {
    const a = skin(x, mix(0.146, 0.229, t))
    a.z +=
      spline(
        [
          [0, 0.019],
          [0.12, 0.028],
          [0.37, 0.023],
          [0.9, 0.007],
          [1, 0.001],
        ],
        t,
      ) * smooth(start, 0.746, x)
    a.z += 0.012 * smooth(0.38, 0.683, x) * smooth(start, 0.738, x)
    return a
  }
  panel('Aero rocker', f.lower, 83, 10, (u, t) => sill(mix(FRONT, start, u), t))
  panel('Sill floor', f.seal, 72, 3, (u, v) => sill(mix(FRONT, start, u), 0).add(V(0, 0, -0.234 * v)))
  const ramp: Surface = (u, v) => {
    const x = mix(0.389, start, u)
    return skin(x, mix(0.219, 0.222 + 0.142 * u, v)).add(
      V(0, 0, 0.004 + 0.024 * u * (1 - v) * smooth(start, 0.7, x)),
    )
  }
  panel('Side skirt fin', f.lower, 40, 6, ramp)
  line('Rocker edge', f.lower, 0.007, (t) => ramp(t, 1))
  panel('Fin end', f.lower, 12, 2, (u, v) => ramp(1, u).add(V(0, 0, -0.024 * v)))
  panel('Under sill', f.seal, 56, 4, (u, v) => V(mix(FRONT, start, u), 0.141, 0.62 + 0.155 * v))
}
export function createBody(body: T.Group, f: Finish) {
  const rug = mat(0x111624, 0.011, 0.848)
  rug.name = 'AW11 carpet'
  for (const s of [1, -1]) {
    haunch(body, f, s)
    const { panel, line, at } = tools(body, s)
    const inner = (u: number, v: number) => V(mix(-0.742, 0.576, u), 0.151 + 0.08 * v, 0.628 + 0.028 * v)
    panel('Floor rise', rug, 14, 4, inner)
    panel('Interior sill', f.dark, 34, 4, (u, v) =>
      inner(u, 1).lerp(skin(mix(-0.716, 0.562, u), 0.222), v),
    )
    line('Sill seal', f.seal, 0.008, (t) => inner(t, 1))
    for (const i of [0, 1]) {
      panel('Door jamb', f.paint, 10, 33, (u, v) => {
        const y = mix(0.226, i ? 0.796 : 0.769, v)
        const p = skin(i ? rearCut(y) : frontCut(y), y)
        return p.lerp(V(i ? 0.558 : -0.737, y, 0.649), u)
      })
      panel('Side lining', rug, 6, 12, (u, v) =>
        V(mix(i ? 0.42 : -0.87, i ? 0.558 : -0.648, u), mix(0.149, 0.78, v), 0.65),
      )
    }
    panel('Scuttle', f.paint, 18, 10, (u, v) =>
      joinFront(v * 0.912).lerp(rail(-0.681).setZ(v * 0.723), u),
    )
    const jamb = at(V(0.483, 0.581, 0.724))
    const latch = add(body, 'Door striker', new T.TorusGeometry(0.017, 0.004, 6, 16), f.chrome)
    latch.position.copy(jamb)
    latch.rotation.y = PI / 2
  }
  patch(body, 'Cockpit floor', rug, 14, 10, (u, v) =>
    V(mix(-0.914, 0.583, u), 0.151, mix(-0.668, 0.668, v)),
  )
  patch(body, 'Flat floor', f.seal, 10, 4, (u, v) =>
    V(mix(-1.172, 1.527, u), 0.132, mix(-0.633, 0.633, v)),
  )
  patch(body, 'Rear bulkhead', rug, 18, 6, (u, v) =>
    V(0.555, mix(0.128, 0.854, v), mix(-0.658, 0.658, u)),
  )
  patch(body, 'Front bulkhead', rug, 8, 3, (u, v) =>
    V(-0.822, mix(0.143, 0.716, v), mix(-0.694, 0.694, u)),
  )
}
