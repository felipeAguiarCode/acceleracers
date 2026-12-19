import * as T from 'three'
import { V, PI, mix, patch, trace, tex, type Finish } from './geometry'
import { mechanical } from './engine'

// Fitted luggage for the carbon front tub. The horizontal springs remain exposed.
export function createLuggage(body: T.Group, { dark, seal, chrome }: Finish) {
  const { box, cyl, stud, iron, rubber, alloy, pushrod, logo, carbon, finish, ring, tube } =
    mechanical(body)
  const hide = finish('RUF travel • cognac hide', 0xb26939, 0.022, 0.525)
  const welt = finish('RUF travel • edge stain', 0x65391c, 0.036, 0.492)
  const strap = finish('RUF travel • saddle leather', 0x8b421f, 0.02, 0.504)
  const thread = finish('RUF travel • linen piping', 0xf3c88b, 0.07, 0.596)
  const forest = finish('RUF travel • forest green', 0x11352b, 0.069, 0.53)
  const brass = finish('RUF travel • brass fittings', 0xdab071, 0.68, 0.282)
  const felt = finish('Front trunk • charcoal velour', 0x252524, 0.015, 0.89)
  const bottle = finish('Extinguisher • red enamel', 0xcc1813, 0.235, 0.25)
  const sides = [-1, 1]

  patch(body, 'SCR • front bulkhead lip', dark, 26, 1, (u, v) => {
    const w = 2 * u - 1
    return V(-0.664 + 0.011 * v, 0.812 + 0.016 * (1 - w * w) - 0.093 * v, 0.557 * w)
  })
  box(seal, [-1.139, 0.291, 0], [0.996, 0.057, 1.024], 0.02)
  box(carbon, [-1.612, 0.446, 0], [0.032, 0.282, 0.977])
  box(dark, [-0.653, 0.525, 0], [0.037, 0.478, 1.116])
  box(felt, [-1.261, 0.348, 0], [0.672, 0.071, 0.931], 0.028)
  box(carbon, [-0.816, 0.402, 0], [0.297, 0.214, 0.992], 0.063)
  box(carbon, [-0.934, 0.507, 0], [0.06, 0.303, 0.958], 0.031)
  box(dark, [-0.768, 0.659, 0], [0.183, 0.122, 0.211], 0.029)
  for (const s of sides) {
    const edge = (t: number) => mix(0.484, 0.553, t)
    const wall = (t: number, v: number) =>
      V(mix(-1.623, -0.649, t), mix(0.303, mix(0.579, 0.764, t), v), s * edge(t))
    patch(body, 'SCR • front tub return', carbon, 9, 2, wall, s < 0)
    patch(body, 'SCR • front tub seal', seal, 9, 1, (u, v) =>
      wall(u, v)
        .setY(0.305)
        .setZ(s * mix(0.491, edge(u), v)),
    )
    box(iron, [-0.769, 0.568, 0.286 * s], [0.169, 0.127, 0.342], 0.03)
    pushrod(-0.79, 0.683, s, -1)
    box(felt, [-1.266, 0.438, 0.448 * s], [0.647, 0.191, 0.071], 0.033)
    box(carbon, [-1.219, 0.545, 0.46 * s], [0.541, 0.059, 0.064], 0.02)
    tube(
      rubber,
      0.011,
      [-0.839, 0.631, 0.443 * s],
      [-0.927, 0.618, 0.453 * s],
      [-1.012, 0.571, 0.464 * s],
      [-1.19, 0.564, 0.465 * s],
      [-1.459, 0.495, 0.456 * s],
    )
    for (const x of [-1.376, -1.067]) stud(x, 0.576, 0.45 * s, 0.009)
    tube(
      alloy,
      0.012,
      [-0.666, 0.558, 0.427 * s],
      [-0.693, 0.688, 0.38 * s],
      [-0.736, 0.715, 0.244 * s],
      [-0.777, 0.683, 0.064 * s],
    )
  }
  const crest = logo('RUF • front bulkhead', '#e2e5dd')
  patch(body, 'RUF', crest, 1, 1, (u, v) => V(-0.813 + 0.038 * v, 0.722, mix(-0.052, 0.052, u)))

  const emboss = logo('RUF travel • foil stamp', '#ecc180')
  function caseShell(
    x: number,
    y: number,
    z: number,
    length: number,
    height: number,
    width: number,
    skin: T.Material,
  ) {
    const top = y + height / 2
    box(skin, [x, y, z], [length, height, width], 0.042)
    const rim = (h: number, d: number, m: T.Material, r: number) => {
      const pts: T.Vector3[] = []
      for (let k = 0; k < 4; k++) {
        const a = (k * PI) / 2,
          cx = (length / 2 - 0.042) * Math.sign(Math.cos(a + 0.2)),
          cz = (width / 2 - 0.042) * Math.sign(Math.sin(a + 0.2))
        for (let i = 0; i < 7; i++) {
          const q = a + (PI * i) / 12
          pts.push(V(x + cx + d * Math.cos(q), h, z + cz + d * Math.sin(q)))
        }
      }
      trace(body, 'RUF travel • rolled edges', m, r, pts, 6, true, 64)
    }
    rim(top - 0.053, 0.043, welt, 0.004)
    rim(top - 0.043, 0.043, brass, 0.002)
    rim(top - 0.037, 0.043, welt, 0.004)
    rim(top - 0.008, 0.029, thread, 0.0016)
    rim(y - height / 2 + 0.033, 0.043, welt, 0.005)
    for (const s of sides) {
      // Wrapped straps, contrasting stitches and polished buckles.
      const a = z + s * width * 0.305
      box(strap, [x, y, a], [length + 0.01, height + 0.009, 0.036], 0.008)
      for (const side of sides) {
        for (let i = 0; i < 22; i++) {
          const t = (i + 0.5) / 22
          box(
            thread,
            [x + (t - 0.5) * (length - 0.021), top + 0.0049, a + side * 0.013],
            [(length - 0.021) * 0.025, 0.0008, 0.0013],
          )
        }
        box(brass, [x - 0.064, top + 0.009, a + side * 0.021], [0.049, 0.006, 0.005], 0.002)
        box(brass, [x - 0.064 + 0.022 * side, top + 0.009, a], [0.005, 0.006, 0.044], 0.002)
      }
      box(brass, [x - 0.052, top + 0.012, a], [0.028, 0.004, 0.004], 0.001)
      box(welt, [x - 0.012, top + 0.008, a], [0.014, 0.008, 0.04], 0.003)
      for (let j = 0; j < 3; j++) cyl(welt, [x + 0.012 + j * 0.019, top + 0.005, a], 0.0025, 0.0015)
      const anchor = z + s * 0.082
      box(welt, [x + 0.046, top + 0.004, anchor], [0.046, 0.009, 0.041], 0.004)
      box(brass, [x + 0.046, top + 0.01, anchor], [0.036, 0.007, 0.029], 0.002)
      ring(brass, [x + 0.046, top + 0.02, anchor], 0.013, 0.003, 'Z')
      cyl(brass, [x + 0.046, top + 0.01, anchor], 0.004, 0.044, 'Z')
    }
    tube(
      welt,
      0.012,
      [x + 0.046, top + 0.027, z - 0.082],
      [x + 0.046, top + 0.046, z - 0.065],
      [x + 0.046, top + 0.049, z],
      [x + 0.046, top + 0.046, z + 0.065],
      [x + 0.046, top + 0.027, z + 0.082],
    )
    cyl(strap, [x + 0.046, top + 0.049, z], 0.0135, 0.106, 'Z')
    for (const s of sides) cyl(brass, [x + 0.046, top + 0.049, z + s * 0.055], 0.014, 0.004, 'Z')
    box(welt, [x - 0.047, top + 0.002, z], [0.058, 0.006, 0.144], 0.003)
    patch(body, 'RUF • leather patch', emboss, 1, 1, (u, v) =>
      V(x - 0.047 + 0.041 * (v - 0.5), top + 0.0055, z + 0.112 * (u - 0.5)),
    )
  }
  caseShell(-1.17, 0.497, -0.169, 0.363, 0.245, 0.458, hide)
  caseShell(-1.17, 0.486, 0.237, 0.363, 0.223, 0.312, forest)

  // Retained travel extinguisher along the nose of the compartment.
  const x = -1.481,
    y = 0.48
  box(rubber, [x, y - 0.069, 0], [0.171, 0.046, 0.501], 0.016)
  cyl(bottle, [x, y, -0.024], 0.068, 0.409, 'Z', 32)
  cyl(bottle, [x, y, 0.199], 0.068, 0.038, 'Z', 32, 0.032)
  cyl(bottle, [x, y, -0.233], 0.059, 0.009, 'Z', 32, 0.068)
  cyl(brass, [x, y, 0.225], 0.025, 0.035, 'Z')
  cyl(iron, [x, y, 0.249], 0.03, 0.023, 'Z')
  for (const s of sides) {
    const z = -0.03 + s * 0.154
    ring(rubber, [x, y, z], 0.069, 0.009, 'Z')
    cyl(chrome, [x, y, z], 0.079, 0.013, 'Z', 28)
    box(iron, [x - 0.06, y + 0.028, z], [0.013, 0.055, 0.029], 0.005)
    box(brass, [x - 0.068, y + 0.031, z], [0.009, 0.03, 0.012], 0.004)
  }
  const label = finish('Extinguisher • instructions', 0xffffff, 0.05, 0.545)
  label.map = tex(512, 256, (c) => {
    c.fillStyle = '#eae9e2'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#aa251b'
    c.font = 'bold 50px sans-serif'
    c.fillText('FEUERLÖSCHER', 22, 73)
    c.fillStyle = '#1b2225'
    c.font = 'bold 29px monospace'
    c.fillText('1 kg   •   ABC   /   EN 3', 22, 116)
    for (let i = 0; i < 7; i++) {
      c.fillRect(22, 140 + 12 * i, 190 - 8 * (i % 4), 5)
      c.fillRect(255, 140 + 12 * i, 230 - 12 * (i % 3), 5)
    }
  })
  patch(body, 'Fire extinguisher', label, 2, 16, (u, v) =>
    V(
      x + 0.069 * Math.sin((v - 0.5) * 1.79 - 0.18),
      y + 0.069 * Math.cos((v - 0.5) * 1.79 - 0.18),
      -0.028 + 0.218 * (u - 0.5),
    ),
  )
  cyl(alloy, [x, y + 0.036, 0.241], 0.023, 0.031)
  cyl(felt, [x, y + 0.053, 0.241], 0.018, 0.005)
  box(thread, [x, y + 0.056, 0.24], [0.002, 0.001, 0.019]).rotation.y = 0.5
  box(rubber, [x, y - 0.014, 0.304], [0.034, 0.018, 0.123], 0.007).rotation.x = 0.113
  box(bottle, [x, y + 0.015, 0.313], [0.032, 0.013, 0.107], 0.005).rotation.x = -0.108
  ring(brass, [x - 0.049, y + 0.022, 0.245], 0.024, 0.003, 'Y')
  tube(
    rubber,
    0.011,
    [x, y, 0.241],
    [x + 0.057, y + 0.017, 0.252],
    [x + 0.079, y + 0.014, 0.308],
    [x + 0.069, y + 0.016, 0.356],
  )
}
