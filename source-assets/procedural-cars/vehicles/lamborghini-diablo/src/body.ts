import * as T from 'three'
import { V, add, mix, mat, patch, sweep, PI, smooth, trace, tex, type Finish } from './geometry'
import { base, sill, skin, shoulder, crease, doorSide, shoulderX, ridge, END } from './shape'

function fenders(body: T.Group, f: Finish, s: number, front: boolean) {
  const x0 = front ? -1.3325 : 1.3325,
    r = front ? 0.351 : 0.369,
    mid = front ? 0.3145 : 0.3295
  const arch = (t: number) => {
    const a = PI * (1 - t),
      x = x0 + r * Math.cos(a)
    return skin(x, mid + r * Math.sin(a), s)
  }
  const junction = (x: number) => ridge(x, s).y
  const strip = (x: number, lo: number, t: number) => skin(x, mix(lo, junction(x), t), s)
  patch(
    body,
    'Rolled arch',
    f.paint,
    110,
    24,
    (u, v) => {
      const p = arch(u)
      return strip(p.x, p.y, v)
    },
    s < 0,
  )
  const bow = (t: number) => {
    if (t >= 0.13 && t <= 0.87) return arch((t - 0.13) / 0.74)
    const x = x0 + (t < 0.13 ? -r : r)
    return skin(x, mix(base(x), mid, t < 0.13 ? t / 0.13 : (1 - t) / 0.13), s)
  }
  patch(body, 'Hem', f.paint, 126, 2, (u, v) => bow(u).add(V(0, 0, -0.018 * s * v)))
  patch(body, 'Wheelhouse', f.seal, 126, 4, (u, v) => {
    const p = bow(u).add(V(0, 0, -0.018 * s))
    return p.lerp(V(p.x, p.y, s * 0.56), v)
  })
  patch(body, 'Inner arch', f.seal, 54, 3, (u, v) => {
    const p = arch(u)
    return V(p.x, mix(0.155, p.y, v), s * 0.564)
  })
  for (const side of [-1, 1]) {
    const left = front ? -1.89 : 0.945,
      right = front ? -0.967 : END
    const ax = side < 0 ? left : x0 + r,
      bx = side < 0 ? x0 - r : right
    patch(
      body,
      'Fender',
      f.paint,
      21,
      44,
      (u, v) => {
        const x = mix(ax, bx, u)
        return strip(x, base(x), v)
      },
      s < 0,
    )
  }
  if (front) {
    const t = mat(0xff891f, 0.359, 0.24)
    patch(body, 'Amber repeater', t, 15, 4, (u, v) =>
      skin(-1.867 + 0.131 * u, 0.422 + 0.008 * u + 0.016 * v, s, 0.0036),
    )
  }
}
function rocker(body: T.Group, f: Finish, s: number) {
  // The duct opens from a subtle crease below the front hinge and
  // deepens progressively across the sill until the radiator mouth.
  const lip = (x: number, v: number) => {
    const p = skin(x, mix(base(x), sill(x), v), s)
    const d = smooth(-0.967, -0.84, x) * smooth(0.945, 0.705, x)
    const flare =
      d * (0.049 * (1 - v) ** 2 - 0.084 * Math.sin(PI * v) ** 0.68 * smooth(-1, 0.71, x))
    p.z += s * flare
    return p
  }
  const inletA = (v: number) => 0.454 + 0.106 * v - 0.058 * Math.sin(PI * v)
  const inletB = (v: number) => 0.538 + 0.177 * v + 0.035 * Math.sin(PI * v)
  for (const i of [0, 1])
    patch(
      body,
      'Deep sill',
      f.paint,
      82,
      30,
      (u, v) => lip(i ? mix(inletB(v), 0.945, u) : mix(-0.967, inletA(v), u), v),
      s < 0,
    )
  const rim = (u: number, v: number) => lip(mix(inletA(v), inletB(v), u), v)
  patch(body, 'Intake flange', f.paint, 32, 5, (u, v) => rim(u, 0.109 * v), s < 0)
  patch(body, 'Intake return', f.paint, 28, 5, (u, v) => rim(u, 0.923 + 0.077 * v), s < 0)
  patch(body, 'Carbon skid', f.dark, 97, 3, (u, v) => {
    const q = lip(mix(-0.967, 0.945, u), 0)
    return q.lerp(V(q.x, 0.111, 0.775 * s), v)
  })
  const m = mat(0x969a9e, 0.27, 0.48)
  const pattern = tex(320, 640, (ctx) => {
    ctx.fillStyle = '#070911'
    ctx.fillRect(0, 0, 320, 640)
    ctx.lineWidth = 2.6
    ctx.strokeStyle = '#3d414b'
    for (let j = -2; j < 33; j++)
      for (let i = -2; i < 24; i++) {
        ctx.beginPath()
        for (let k = 0; k <= 6; k++) {
          const a = (PI * k) / 3
          ctx.lineTo(i * 19.5 + 13 * Math.cos(a), j * 22.516 + (i % 2) * 11.26 + 13 * Math.sin(a))
        }
        ctx.stroke()
      }
  })
  m.map = pattern
  const bead = (u: number, v: number) => rim(u, 0.109 + v * 0.814)
  const throat = (u: number, v: number) => {
    const p = bead(0.14 + 0.76 * u, 0.05 + 0.91 * v)
    p.x += 0.096
    p.z -= s * (0.092 + 0.034 * u)
    return p
  }
  patch(body, 'Side intake honeycomb', m, 32, 22, throat)
  for (const j of [0, 1, 2, 3]) {
    const row = (t: number) => (j < 2 ? [t, j] : [j - 2, t])
    const edge = (t: number) => bead(row(t)[0], row(t)[1])
    patch(body, 'Air duct return', j === 2 ? f.paint : f.dark, 33, 9, (t, d) =>
      edge(t).lerp(throat(row(t)[0], row(t)[1]), d),
    )
    sweep(body, 'Vent seal', f.dark, 0.004, edge, 38)
  }
  for (const k of [0.285, 0.546, 0.8]) {
    patch(body, 'Cooling vane', f.dark, 22, 4, (u, v) => {
      const p = bead(u, k - 0.049 * v)
      return p.add(V(-0.116 * (1 - u), -0.005 * v, s * (0.008 - 0.007 * v)))
    })
  }
  for (const t of [0.194, 0.919]) {
    sweep(body, 'Duct radius', f.paint, 0.009, (u) => lip(mix(-0.94, inletA(t), u), t), 64)
  }
}
export function createBody(body: T.Group, f: Finish) {
  const pan = add(
    body,
    'Underbody',
    new T.BoxGeometry(3.971, 0.041, 1.193),
    f.seal,
    -0.158,
    0.136,
    0,
  )
  pan.name = 'Flat floor'
  for (const s of [-1, 1]) {
    fenders(body, f, s, true)
    fenders(body, f, s, false)
    for (const k of [0, 1]) {
      const stop = k ? 0.945 : -0.967
      patch(
        body,
        'Quarter',
        f.paint,
        46,
        50,
        (u, v) => doorSide(mix(stop, crease(k, v), k ? 1 - u : u), v, s),
        s < 0,
      )
      patch(
        body,
        'Upper quarter',
        f.paint,
        53,
        21,
        (u, v) => shoulder(mix(k ? END : -1.331, shoulderX(k, v), k ? 1 - u : u), s, v),
        s < 0,
      )
      patch(body, 'Door return', f.dark, 42, 4, (u, v) => {
        const p = doorSide(crease(k, u), u, s)
        return p.lerp(V(p.x + (k ? 0.065 : -0.04), p.y, 0.74 * s), v)
      })
      patch(body, 'Cavity', f.seal, 40, 4, (u, v) => {
        const p = doorSide(crease(k, u), u, s)
        return V(mix(p.x + (k ? 0.065 : -0.04), k ? 0.898 : -0.952, v), p.y, 0.742 * s)
      })
      patch(body, 'Lock carrier', f.seal, 15, 6, (u, v) => {
        const p = shoulder(shoulderX(k, u), s, u)
        return p.lerp(V(p.x + (k ? 0.065 : -0.04), p.y - 0.055, 0.737 * s), v)
      })
    }
    rocker(body, f, s)
    if (s < 0)
      sweep(
        body,
        'Fuel filler',
        f.dark,
        0.0026,
        (t) =>
          skin(
            0.921 +
              0.059 * Math.sign(Math.cos(t * 2 * PI)) * Math.abs(Math.cos(t * 2 * PI)) ** 0.32,
            0.674 +
              0.074 * Math.sign(Math.sin(t * 2 * PI)) * Math.abs(Math.sin(t * 2 * PI)) ** 0.32,
            s,
            0.002,
          ),
        60,
      )
    patch(body, 'Sill return', f.dark, 36, 3, (u, v) => {
      const p = skin(mix(-0.967, 0.945, u), sill(mix(-0.967, 0.945, u)), s)
      return p.lerp(V(p.x, 0.162, s * 0.648), v)
    })
    patch(body, 'Lower floor', f.seal, 42, 4, (u, v) =>
      V(mix(-0.936, 0.933, u), 0.144, s * mix(0.54, 0.859, v)),
    )
    trace(body, 'Door scuff plate', f.chrome, 0.0023, [
      V(-0.685, 0.201, 0.812 * s),
      V(-0.4, 0.209, 0.81 * s),
      V(0.13, 0.232, 0.803 * s),
    ])
  }
}
