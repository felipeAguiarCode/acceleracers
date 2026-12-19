import * as T from 'three'
import { PI, V, mat, mix, patch, tex, trace, type Finish } from './geometry'
import { band, point, topY, topZ } from './body'

// Trim sections are measured locally in mm. The first two axes form each
// rounded rectangular profile; the last one runs along the assembly.
type Mount = (a: number, b: number, depth: number) => T.Vector3
type Section = [
  depth: number,
  halfWidth: number,
  halfHeight: number,
  radius: number,
  dx?: number,
  dy?: number,
]

const CORNER_STEPS = 5
const RING_STEPS = 4 * (CORNER_STEPS + 1)

function sectionPoint(mount: Mount, section: Section, index: number) {
  const [d, w, h, r, dx = 0, dy = 0] = section
  const i = index % RING_STEPS
  const quadrant = Math.floor(i / (CORNER_STEPS + 1))
  const a = ((quadrant + (i % (CORNER_STEPS + 1)) / CORNER_STEPS) * PI) / 2
  const x = (quadrant === 0 || quadrant === 3 ? w - r : r - w) + r * Math.cos(a)
  const y = (quadrant < 2 ? h - r : r - h) + r * Math.sin(a)
  return mount(dx + x, dy + y, d)
}

function loft(g: T.Group, name: string, m: T.Material, mount: Mount, flip: boolean, rings: Section[]) {
  const mesh = patch(
    g,
    name,
    m,
    RING_STEPS,
    rings.length - 1,
    (u, v) => sectionPoint(mount, rings[Math.round(v * (rings.length - 1))], Math.round(u * RING_STEPS)),
    flip,
  )
  weldProfiles(
    mesh,
    rings.map(([, w]) => w),
  )
}

// Average all normals where a cap contracts to a point. Elsewhere only
// the two ends of a profile share the same normal.
function weldProfiles(mesh: T.Mesh, widths: number[]) {
  const n = mesh.geometry.attributes.normal
  for (const [i, w] of widths.entries()) {
    const a = i * (RING_STEPS + 1),
      b = a + RING_STEPS
    const step = w ? RING_STEPS : 1
    const mean = V(0, 0, 0)
    for (let j = a; j <= b; j += step) mean.add(V(0, 0, 0).fromBufferAttribute(n, j))
    mean.normalize()
    for (let j = a; j <= b; j += step) n.setXYZ(j, mean.x, mean.y, mean.z)
  }
}

export function addMirror(g: T.Group, f: Finish, s: number) {
  const x0 = -0.498,
    y0 = topY(x0),
    z0 = topZ(x0)
  const casing = mat(0x121419, 0.22, 0.244)
  casing.name = 'Satin black door mirrors'
  // Taper the inboard foot to the triangular sail beside the A-pillar.
  const pedestal: Mount = (x, y, z) => {
    const foot = x * (1.1 - 0.007 * y) + 0.62 * y - 62
    const a = mix(foot, x, T.MathUtils.smoothstep(z, 3, 35))
    return V(x0 + 0.001 * a, y0 + 0.001 * y, s * (z0 + 0.001 * (z - 0.31 * y)))
  }
  loft(g, 'Folding mirror base', f.dark, pedestal, s < 0, [
    [-7, 0, 0, 0, -7, 55],
    [-4, 56, 48, 11, -7, 55],
    [3, 57, 48, 11, -7, 55],
    [14, 55, 46, 12, -7, 55],
    [22, 49, 43, 12, -5, 56],
    [30, 42, 39, 11, -3, 57],
    [35, 39, 38, 11, -3, 57],
  ])
  loft(g, 'Hinge gasket', f.seal, pedestal, s < 0, [
    [35, 39, 38, 11, -3, 57],
    [37, 37, 36, 11, -3, 57],
    [41, 37, 36, 11, -3, 57],
    [43, 39, 38, 11, -3, 57],
  ])
  loft(g, 'Mirror hinge', casing, pedestal, s < 0, [
    [43, 39, 38, 11, -3, 57],
    [50, 42, 38, 12, -2, 57],
    [76, 44, 36, 12, 1, 60],
    [103, 36, 32, 11, 1, 60],
    [103, 0, 0, 0, 1, 60],
  ])

  // The housing is a short rectangular pod with a slightly raked glass plane.
  const pod: Mount = (z, y, d) =>
    V(
      x0 + 0.001 * (d + 0.184 * z),
      y0 + 0.001 * (65 + y + 0.03 * z),
      s * (z0 + 0.138 + 0.001 * (z + 0.05 * y)),
    )
  loft(g, 'Mirror housing', casing, pod, s > 0, [
    [-66, 0, 0, 0, -6],
    [-65, 53, 26, 17, -6],
    [-61, 71, 41, 18, -5],
    [-55, 83, 49, 18, -4],
    [-48, 89, 53, 17, -3],
    [-36, 94, 56, 16, -2],
    [-28, 96, 57, 15, -1],
    [39, 97, 58, 14],
    [49, 96, 57, 13],
    [52, 95, 56, 12],
    [54, 92, 53, 11],
    [54, 89, 50, 10],
  ])
  loft(g, 'Mirror glass seal', f.seal, pod, s > 0, [
    [54, 89, 50, 10],
    [52, 86, 47, 9],
    [43, 85, 46, 9],
    [41, 80, 42, 7],
    [41, 0, 0, 0],
  ])
  const glass = mat(0xadc5d5, 0.892, 0.137)
  glass.name = 'Silvered mirrors'
  loft(g, 'Mirror glass', glass, pod, s > 0, [
    [43, 83, 44, 8],
    [45, 82, 43, 8],
    [46, 61, 31, 7],
    [46.8, 39, 20, 6],
    [47.3, 0, 0, 0],
  ])
}

export function addHandle(g: T.Group, f: Finish, s: number) {
  const handle: Mount = (x, y, d) => point(0.367 + 0.001 * x, 0.775 + 0.001 * y, s, 0.001 * d)
  const lever = mat(0x1a1c20, 0.33, 0.267)
  lever.name = 'Black anodized handles'
  loft(g, 'Handle backing', f.seal, handle, s < 0, [
    [-2, 73, 23, 6],
    [2, 73, 23, 6],
    [3, 72, 22, 6],
    [3, 0, 0, 0],
  ])
  loft(g, 'Handle recess', f.dark, handle, s < 0, [
    [3, 72, 22, 6],
    [6, 71, 21, 5],
    [7, 69, 19, 4],
    [7, 67, 17, 4],
    [6, 66, 16, 4],
    [3, 64, 14, 3],
  ])
  loft(g, 'Door latch', lever, handle, s < 0, [
    [4, 64, 11, 3, 0, 5],
    [9, 64, 11, 3, 0, 5],
    [12, 63, 10, 2, 0, 4],
    [13, 62, 8, 2, 0, 4],
    [13.6, 0, 0, 0, 0, 4],
  ])

  // Free-standing key cylinder below the trailing end of each handle.
  const lock = (name: string, m: T.Material, rows: number[][]) => {
    const mesh = patch(
      g,
      name,
      m,
      RING_STEPS,
      rows.length - 1,
      (u, v) => {
        const [r, d] = rows[Math.round(v * (rows.length - 1))]
        return handle(56 + r * Math.cos(u * PI * 2), -71 + r * Math.sin(u * PI * 2), d)
      },
      s < 0,
    )
    weldProfiles(
      mesh,
      rows.map(([r]) => r),
    )
  }
  lock('Lock gasket', f.seal, [
    [14, -2],
    [14, 2],
    [13, 3],
    [0, 3],
  ])
  lock('Polished lock bezel', f.chrome, [
    [13, 2.8],
    [12.5, 5],
    [11, 6],
    [9, 6],
    [8, 5],
    [8, 3],
  ])
  lock('Key cylinder', f.chrome, [
    [7.25, 3],
    [7.25, 5],
    [6.7, 5.7],
    [0, 5.7],
  ])
  patch(g, 'Key slot', f.seal, 1, 1, (u, v) => handle(55 + 2 * u, -76 + 10 * v, 6), s < 0)
}

export function addFuelDoor(g: T.Group, f: Finish, s: number) {
  if (s > 0) return
  // The paint-coloured reveal cuts across the side stripe on the right rear quarter.
  const mount: Mount = (x, y, d) => point(1.65 + 0.001 * x, 0.567 + 0.001 * y, s, d * 0.001)
  const lid: Section = [1.1, 86, 91, 17]
  const edge: T.Vector3[] = []
  for (let i = 0; i < RING_STEPS; i++) {
    const a = sectionPoint(mount, lid, i)
    edge.push(a)
    if (i % (CORNER_STEPS + 1) !== CORNER_STEPS) continue
    const b = sectionPoint(mount, lid, i + 1)
    const steps = Math.ceil(a.distanceTo(b) / 0.003)
    for (let j = 1; j < steps; j++) {
      edge.push(point(mix(a.x, b.x, j / steps), mix(a.y, b.y, j / steps), s, 0.0011))
    }
  }
  trace(g, 'Fuel lid shutline', f.seal, 0.0018, edge, 6, true, edge.length)
  const centre = mount(0, 0, 0)
  patch(
    g,
    'Fuel lid reveal',
    f.paint,
    edge.length,
    3,
    (u, v) => {
      const p = edge[Math.round(edge.length * u) % edge.length]
      return point(mix(p.x, centre.x, v * 0.094), mix(p.y, centre.y, v * 0.092), s, 0.0008)
    },
    s < 0,
  )
}

export function addBadge(g: T.Group, f: Finish, s: number) {
  // The period silver logotype sits on the rear section of the black trim.
  const wordmark = f.chrome.clone()
  wordmark.name = 'LEVIN side lettering'
  wordmark.metalness = 0.285
  wordmark.roughness = 0.38
  wordmark.alphaTest = 0.35
  wordmark.map = tex(512, 96, (c) => {
    c.transform(1, 0, -0.14, 1, 7, 0)
    c.font = '900 84px Arial,sans-serif'
    c.textAlign = 'center'
    c.lineJoin = 'miter'
    c.strokeStyle = '#17191b'
    c.lineWidth = 7
    c.fillStyle = '#eceeec'
    c.scale(478 / c.measureText('LEVIN').width, 1)
    const x = c.measureText('LEVIN').width / 2 + 9
    c.strokeText('LEVIN', x, 78)
    c.fillText('LEVIN', x, 78)
  })
  patch(g, 'LEVIN script', wordmark, 16, 6, (u, v) => {
    const x = 0.725 + s * (u - 0.5) * 0.144
    return point(x, band(x) + 0.041 + 0.024 * (v - 0.5), s, 0.0105)
  })
}
