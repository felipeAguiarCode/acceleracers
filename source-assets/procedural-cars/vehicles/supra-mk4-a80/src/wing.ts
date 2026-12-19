import * as T from 'three'
import { add, mix, PI, smooth, spline, V, type Finish } from './geometry'

// Continuous moulding from the two deck pads, through the swept uprights,
// to the shallow cambered aerofoil. The first and last edges follow separate
// curves so the supports can flare out without thickening the blade.
export function createWing(parent: T.Group, f: Finish) {
  const deck = (z: number) => 0.943 + 0.034 * (1 - (z / 0.71) ** 2)
  const base = deck(0.597) + 0.0025
  // Leading and trailing x, y and z, section roll (degrees), half-thickness,
  // bias of the widest part towards the leading edge.
  const stations = [
    [1.601, 1.952, base, base, 0.597, 0.597, 0, 0.058, 0.13],
    [1.605, 1.95, base + 0.0035, base + 0.004, 0.597, 0.597, 0, 0.058, 0.13],
    [1.621, 1.944, base + 0.011, base + 0.012, 0.597, 0.596, 1, 0.056, 0.13],
    [1.661, 1.939, base + 0.031, base + 0.028, 0.596, 0.595, 4, 0.049, 0.13],
    [1.714, 1.942, 1.017, 1.015, 0.59, 0.591, 8, 0.042, 0.15],
    [1.776, 1.956, 1.059, 1.055, 0.58, 0.586, 13, 0.036, 0.17],
    [1.827, 1.98, 1.1, 1.098, 0.563, 0.575, 22, 0.032, 0.18],
    [1.864, 2.009, 1.134, 1.139, 0.539, 0.555, 34, 0.028, 0.21],
    [1.885, 2.029, 1.151, 1.163, 0.518, 0.535, 47, 0.0235, 0.26],
    [1.897, 2.047, 1.163, 1.181, 0.492, 0.509, 60, 0.02, 0.32],
    [1.904, 2.063, 1.172, 1.195, 0.457, 0.476, 71, 0.0175, 0.39],
    [1.91, 2.08, 1.18, 1.205, 0.411, 0.428, 79, 0.016, 0.46],
    [1.916, 2.097, 1.188, 1.212, 0.352, 0.363, 83, 0.015, 0.51],
    [1.923, 2.115, 1.196, 1.22, 0.258, 0.265, 86, 0.0145, 0.55],
    [1.928, 2.13, 1.202, 1.227, 0.139, 0.141, 88, 0.014, 0.57],
    [1.93, 2.135, 1.204, 1.229, 0, 0, 90, 0.014, 0.57],
  ].map((row, i) => [i, ...row])
  const end = stations.length - 1
  // Reflect the penultimate section across the centre plane for a horizontal tangent.
  const mirror = stations[end - 1].slice()
  mirror[0] = end + 1
  mirror[5] *= -1
  mirror[6] *= -1
  mirror[7] = 180 - mirror[7]
  stations.push(mirror)

  const count = 64
  function ring(t: number, side: number) {
    const [front, rear, y0, y1, z0, z1, degrees, width, bias] = Array.from({ length: 9 }, (_, i) =>
      spline(stations, t, i + 1),
    )
    const tilt = (degrees * PI) / 180
    // The upper corners are wider than the neck, with a shallow flat crown.
    const spread = 0.026 * smooth(1.8, 7.2, t) * (1 - smooth(7, 15, t))
    const sweep = 0.008 * smooth(4, 11, t)
    const foot = 1 - smooth(2, 6, t)
    const airfoil = smooth(7, 11, t)
    return Array.from({ length: count }, (_, i) => {
      const a = (2 * PI * i) / count
      const u = (1 - Math.cos(a)) / 2
      const w = Math.sin(a)
      const round = Math.sign(w) * Math.abs(w) ** (1 - 0.25 * foot)
      const section = round * width * (1 + bias * (1 - 2 * u))
      const z = mix(z0, z1, u) + spread + section * Math.cos(tilt)
      const y =
        mix(y0, y1, u) +
        0.009 * smooth(4, 11, t) +
        section * Math.sin(tilt) +
        (deck(z) - deck(0.597)) * foot -
        0.004 * airfoil * Math.sin(PI * u)
      return V(mix(front, rear, u) + sweep, y, side * z)
    })
  }

  // Weld each section to its neighbour, including the rolled trailing edge.
  function loft(name: string, rows: T.Vector3[][], material: T.Material) {
    const points = rows.flat()
    const indices: number[] = []
    for (let i = 1; i < rows.length; i++) {
      for (let j = 0; j < count; j++) {
        const a = (i - 1) * count + j,
          b = (i - 1) * count + ((j + 1) % count)
        indices.push(a, b, a + count, b, b + count, a + count)
      }
    }
    const g = new T.BufferGeometry().setFromPoints(points)
    g.setIndex(indices)
    g.computeVertexNormals()
    add(parent, name, g, material)
  }

  const samples = end * 5
  const rows = Array.from({ length: samples * 2 + 1 }, (_, i) =>
    ring(end - Math.abs(samples - i) / 5, i <= samples ? 1 : -1),
  )
  loft('Supra arch spoiler', rows, f.paint)
  for (const side of [1, -1]) {
    const top = ring(0, side)
    const bottom = top.map((p) => V(p.x, deck(p.z) - 0.002, p.z))
    loft('Spoiler mounting pad', side > 0 ? [bottom, top] : [top, bottom], f.seal)
    const anchor = V(1.778, deck(0.597) - 0.003, 0.597 * side)
    const cap = bottom.map((p) => p.clone().lerp(anchor, 0.999))
    loft('Spoiler foot seal', side > 0 ? [cap, bottom] : [bottom, cap], f.seal)
  }
}
