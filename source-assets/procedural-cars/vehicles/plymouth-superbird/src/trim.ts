import * as T from 'three'
import { add, mat, tex, oval, sweep, trace, PI, patch, V, type Finish } from './geometry'
import { point, topY } from './body'

// Hand-drawn quarter-panel script. The enamel changes with the selected body colour.
export function sideScript() {
  const ink = mat(0x101016, 0.025, 0.415)
  ink.name = 'Plymouth script'
  ink.map = tex(1536, 452, (c) => {
    c.setTransform(3.57, 0, -0.692, 3.47, 69, 16)
    c.fillStyle = '#fff'
    const glyph = (x: number, path: string) => {
      c.save()
      c.translate(x, 0)
      c.fill(new Path2D(path), 'evenodd')
      c.restore()
    }
    glyph(
      0,
      'M-10 0H34C55 0 61 8 61 24V31Q61 52 39 52H23V88H9V8H-10Z M23 8V45H34Q46 45 46 31V20Q46 8 34 8Z',
    )
    glyph(67, 'M0 0H14V88H0Z')
    glyph(
      90,
      'M0 32H13V73Q13 81 21 81H30V32H44V101Q44 119 27 119H5V111H19Q30 111 30 101V88H14Q0 88 0 75Z',
    )
    glyph(
      144,
      'M0 32H13V36Q20 31 27 31Q36 31 41 37Q48 31 57 31Q72 31 72 46V88H59V46Q59 38 52 38Q45 38 43 43V88H30V46Q30 38 23 38Q16 38 13 43V88H0Z',
    )
    glyph(
      222,
      'M0 54Q0 31 23 31Q46 31 46 54V68Q46 90 23 90Q0 90 0 68Z M14 48V72Q14 83 23 83Q32 83 32 72V48Q32 38 23 38Q14 38 14 48Z',
    )
    glyph(275, 'M0 32H13V74Q13 83 20 83Q27 83 30 78V32H43V88H30V84Q24 90 15 90Q0 90 0 75Z')
    glyph(326, 'M0 10H14V32H25V39H14V77Q14 82 19 82H25V88H10Q0 88 0 79Z')
    glyph(358, 'M0 15Q0 0 16 0H36V7H21Q13 7 13 16V32H30Q43 32 43 45V88H30V46Q30 39 23 39H13V88H0Z')
  })
  ink.transparent = true
  ink.alphaTest = 0.285
  ink.forceSinglePass = true
  return ink
}
const signedPower = (x: number, k = 0.28) => Math.sign(x) * Math.abs(x) ** k
export function addSideDetails(g: T.Group, f: Finish, s: number, script: T.Material) {
  patch(g, 'Plymouth script', script, 84, 38, (u, v) =>
    point(1.709 + 0.912 * (s > 0 ? u : 1 - u), 0.548 + 0.251 * v, s, 0.0027),
  )
  for (const front of [true, false]) {
    const x = front ? -2.085 : 2.602,
      y = front ? 0.511 : 0.574
    const lens = mat(front ? 0xea6104 : 0xaa0a0e, 0.192, 0.255)
    lens.name = front ? 'Amber side marker' : 'Rear side reflector'
    lens.emissive.setHex(front ? 0x501a02 : 0x410304)
    const pos = (t: number, r: number, p: number) => {
      const a = 2 * PI * t
      return point(
        x + 0.084 * r * signedPower(Math.cos(a)),
        y + 0.031 * r * signedPower(Math.sin(a)),
        s,
        p,
      )
    }
    patch(g, 'Side light', lens, 64, 6, (u, v) => pos(u, v, 0.005))
    sweep(g, 'Lamp seal', f.dark, 0.0024, (t) => pos(t, 1, 0.004))
    sweep(g, 'Bright trim', f.chrome, 0.0038, (t) => pos(t, 0.972, 0.0054), 80)
    for (let j = -2; j <= 2; j++)
      sweep(
        g,
        'Lens prism',
        lens,
        0.0016,
        (t) => point(x + 0.144 * (t - 0.5), y + 0.008 * j, s, 0.0058),
        10,
      )
  }
  const scoop = (t: number, r: number) =>
    point(
      0.777 + 0.127 * r * signedPower(Math.cos(PI * t * 2), 0.287),
      0.678 + 0.087 * r * signedPower(Math.sin(2 * PI * t), 0.337),
      s,
      0.001,
    )
  sweep(g, 'Side crease', f.paint, 0.0022, (t) => scoop(t, 0.997), 92)
}
export function addPull(g: T.Group, f: Finish, s: number) {
  const key = point(0.443, 0.763, s, 0.004)
  oval(g, 'Bright key cylinder', f.chrome, key, 0.016, 0.016, 0.008, 26)
  oval(g, 'Lock centre', f.dark, key.clone().add(V(0, 0, s * 0.006)), 0.011, 0.011, 0.004, 22)
  oval(g, 'Lock barrel', f.chrome, key.clone().add(V(0, 0, s * 0.008)), 0.01, 0.01, 0.003, 20)
  add(g, 'Keyway', new T.BoxGeometry(0.003, 0.013, 0.002), f.seal, key.x, key.y, key.z + s * 0.011)
  const base = (t: number) =>
    point(
      0.383 + 0.091 * signedPower(Math.cos(2 * PI * t), 0.35),
      0.812 + 0.014 * signedPower(Math.sin(2 * PI * t), 0.48),
      s,
      0.002,
    )
  sweep(g, 'Handle gasket', f.dark, 0.00255, base, 67)
  patch(g, 'Door handle escutcheon', f.chrome, 52, 3, (u, v) => base(u).add(V(0, 0, s * 0.012 * v)))
  patch(g, 'Pull surface', f.chrome, 52, 3, (u, v) =>
    base(u)
      .lerp(point(0.383, 0.812, s, 0.005), v)
      .add(V(0, 0, s * 0.012)),
  )
  trace(
    g,
    'Chrome pull',
    f.chrome,
    0.0095,
    [
      point(0.298, 0.812, s, 0.01),
      point(0.317, 0.816, s, 0.035),
      point(0.425, 0.816, s, 0.036),
      point(0.441, 0.813, s, 0.012),
    ],
    12,
  )
  const p = point(0.455, 0.812, s, 0.02)
  oval(g, 'Thumb button', f.dark, p, 0.014, 0.014, 0.011, 28)
  oval(g, 'Chrome button', f.chrome, p.clone().add(V(0, 0, s * 0.008)), 0.0125, 0.0125, 0.011, 26)
}
export function addMirror(g: T.Group, f: Finish, s: number) {
  const p = point(-0.416, topY(-0.416) - 0.021, s, 0.004)
  const q = V(-0.428, 1.041, s * 1.031)
  oval(g, 'Mirror gasket', f.seal, p, 0.068, 0.016, 0.024)
  oval(g, 'Chrome plinth', f.chrome, p.clone().add(V(0, 0.008, s * 0.01)), 0.064, 0.016, 0.026)
  trace(
    g,
    'Mirror stalk',
    f.chrome,
    0.013,
    [p, p.clone().add(V(-0.021, 0.038, s * 0.038)), q.clone().add(V(-0.035, -0.037, -s * 0.025)), q],
    12,
  )
  const m = new T.Group()
  m.position.copy(q)
  m.rotation.y = 0.244 * s
  g.add(m)
  oval(m, 'Mirror shell', f.chrome, V(-0.021, 0, 0), 0.032, 0.067, 0.067)
  const ring = add(m, 'Mirror edge', new T.TorusGeometry(0.064, 0.0048, 10, 56), f.chrome)
  ring.rotation.y = PI / 2
  const silver = mat(0x9daebf, 0.91, 0.099)
  silver.name = 'Rear view'
  add(m, 'Mirror', new T.CircleGeometry(0.061, 50), silver, 0.0106).rotation.y = PI / 2
}
