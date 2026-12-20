import * as T from 'three'
import { V, tex, mat, patch, add, type Finish } from './geometry'
type Ctx = CanvasRenderingContext2D
const AZZURRO = '#578bd9',
  WHITE = '#fafcff',
  BLUE = '#123c77',
  GOLD = '#ffcc5a'
function path(c: Ctx, ink: string, d: string) {
  c.fillStyle = ink
  c.fill(new Path2D(d))
}
function fill(c: Ctx, ink: string, w: number, h: number) {
  c.fillStyle = ink
  c.fillRect(0, 0, w, h)
}
function legend(
  c: Ctx,
  txt: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  line = 0,
  spacing = 6,
) {
  c.save()
  c.translate(x, y)
  c.font = '900 100px Arial, sans-serif'
  c.textBaseline = 'alphabetic'
  c.textAlign = 'center'
  const widths = Array.from(txt, (a) => c.measureText(a).width)
  const total = widths.reduce((a, b) => a + b, 0) + (widths.length - 1) * spacing
  c.scale(w / total, h / 70)
  c.lineJoin = 'round'
  let p = -total / 2
  Array.from(txt).forEach((a, i) => {
    const mid = p + widths[i] / 2
    if (line) {
      c.strokeStyle = BLUE
      c.lineWidth = line + 6
      c.strokeText(a, mid, 35)
      c.strokeStyle = WHITE
      c.lineWidth = line + 2
      c.strokeText(a, mid, 35)
    }
    c.fillStyle = c.strokeStyle = color
    c.lineWidth = 2.3
    c.fillText(a, mid, 35)
    c.strokeText(a, mid, 35)
    p += spacing + widths[i]
  })
  c.restore()
}
function crest(c: Ctx, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.scale(size / 100, size / 100)
  path(c, GOLD, 'M-47 -46H47L44 12Q40 42 0 56Q-38 42-44 12Z')
  path(c, BLUE, 'M-43 -42H43L40 11Q35 38 0 51Q-33 37-40 11Z')
  path(
    c,
    GOLD,
    'M-33 13L-12 1L-27-11L-28-21L-16-16L-7-27L-6-16L2-13L12 1L26 4L37-4L33 10L20 16L22 24L34 21L30 31L17 31L10 20L-6 20L-16 34L-21 33L-14 14L-4 4L-12 1L-31 18Z',
  )
  legend(c, 'POLIZIA', 0, -32, 62, 10, WHITE)
  c.restore()
}
function flank(s: number) {
  return tex(4096, 1024, (c) => {
    fill(c, AZZURRO, 4096, 1024)
    c.scale(0.8, 0.8)
    c.translate(2560, 1280)
    c.scale(s, 1)
    // All positions in mm in the closed assembly. Graphics follow the hinged meshes.
    path(
      c,
      WHITE,
      'M-2330 -441L-2130 -524L-1801 -623L-1570 -726L-1356 -807L-1192 -770L-934 -647L-660 -623L-180 -672L290 -729L667 -782L1054 -888L1410 -886L1775 -816L2085 -759L1960 -582L1688 -648L1450 -721L1140 -717L875 -642L340 -594L-300 -538L-950 -485L-1213 -521L-1553 -532L-1945 -430Z',
    )
    path(
      c,
      WHITE,
      'M-1030 -115L-848 -203L-651 -205L-58 -166L476 -148L818 -177L939 -291L991 -253L981 -84H-1040Z',
    )
    const stripe =
      'M-2352 -405L-2089 -411L-1560 -450L-926 -483L-255 -534L355 -591L790 -629L1090 -673L1440 -686L1940 -579'
    for (const [i, ink] of ['#00965f', WHITE, '#dc1436'].entries()) {
      c.save()
      c.translate(0, 4 + i * 8)
      c.lineWidth = 8.5
      c.strokeStyle = ink
      c.stroke(new Path2D(stripe))
      c.restore()
    }
    c.save()
    c.translate(-356, -391)
    c.rotate(-0.076)
    c.scale(s, 1)
    legend(c, 'POLIZIA', 0, 0, 912, 124, WHITE, 2, 14)
    c.restore()
    c.save()
    c.translate(949, -743)
    c.scale(s, 1)
    legend(c, '113', 0, 0, 186, 70, '#2267b5', 0, 4)
    legend(c, 'POLIZIA DI STATO', 0, 53, 191, 16, BLUE)
    c.restore()
    c.save()
    c.translate(-1770, -512)
    c.scale(s, 1)
    crest(c, 0, 0, 76)
    c.restore()
  })
}
function bonnet() {
  return tex(2048, 1024, (c) => {
    fill(c, AZZURRO, 2048, 1024)
    c.translate(1024, -1440)
    for (const s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      path(c, WHITE, 'M800 1332L1021 1332L1021 2460L398 2460L470 2215Z')
      c.restore()
    }
    legend(c, 'POLIZIA', 0, 1930, 850, 171, WHITE, 1.7, 16)
    for (const [i, ink] of ['#00965f', WHITE, '#df1735'].entries()) {
      c.fillStyle = ink
      c.fillRect(-178 + i * 118.67, 2063, 119, 13)
    }
  })
}
const SIDES = new Set([
  'Rolled arch',
  'Fender',
  'Quarter',
  'Upper quarter',
  'Door',
  'Shoulder line',
  'Deep sill',
  'Wing • side facet',
  'Wing • vertical bevel',
  'Wing • curve',
  'Wing • frontal facet',
  'Outer quarter',
])
export function installLivery(car: T.Group, f: Finish) {
  const paints = new Map<string, T.MeshPhysicalMaterial>()
  const maps = new Map<string, T.CanvasTexture>()
  car.updateMatrixWorld(true)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const side = SIDES.has(o.name)
    const sign =
      o.localToWorld(
        new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).getCenter(V(0, 0, 0)),
      ).z > 0
        ? 1
        : -1
    const front = o.name.startsWith('Bonnet •') || o.name === 'Bull nose'
    const mirror = o.name === 'Dihedral mirror'
    if (!side && !front && !mirror) return
    const key = side ? (sign === 1 ? 'Left' : 'Right') : front ? 'Bonnet' : 'Mirror'
    if (!paints.has(key)) paints.set(key, f.paint.clone())
    o.material = paints.get(key)!
    const pos = o.geometry.getAttribute('position'),
      uv = o.geometry.getAttribute('uv')
    const p = V(0, 0, 0)
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      if (side) uv.setXY(i, 0.5 + (sign * p.x) / 5.12, p.y / 1.28)
      else if (front) uv.setXY(i, 0.5 + p.z / 2.048, 1 + (p.x + 1.44) / 1.024)
    }
  })
  const badge = new T.Group()
  car.add(badge)
  badge.name = 'Polizia • front plate'
  const plate = mat(0xffffff, 0.21, 0.356)
  plate.map = tex(832, 268, (c) => {
    fill(c, WHITE, 832, 268)
    legend(c, 'POLIZIA', 416, 68, 420, 63, '#c21425')
    legend(c, 'M  0113', 416, 183, 530, 99, '#172036', 0, 9)
  })
  plate.name = 'Polizia • registration'
  add(
    badge,
    'Registration bracket',
    new T.BoxGeometry(0.021, 0.112, 0.344),
    f.dark,
    -2.502,
    0.295,
    0,
  )
  patch(badge, 'Plate', plate, 3, 2, (u, v) => V(-2.514, 0.244 + v * 0.102, (u - 0.5) * 0.332))
  const getMap = (name: string) => {
    if (!maps.has(name))
      maps.set(name, name === 'Bonnet' ? bonnet() : flank(name === 'Left' ? 1 : -1))
    return maps.get(name)!
  }
  return (rgb: number, metal: number, police: boolean) => {
    badge.visible = police
    f.paint.name = police ? 'Polizia • Azzurro' : 'Strada • Arancio'
    f.paint.color.setHex(police ? 0x578bd9 : rgb)
    f.paint.metalness = police ? 0.166 : metal
    f.paint.clearcoat = police ? 0.45 : 0.7
    f.paint.roughness = police ? 0.258 : 0.203
    for (const [name, paint] of paints) {
      paint.name = (police ? 'Polizia' : 'Strada') + ' • ' + name
      paint.color.setHex(police ? 0xffffff : rgb)
      paint.clearcoat = f.paint.clearcoat
      paint.roughness = f.paint.roughness
      paint.metalness = f.paint.metalness
      const map = police && name !== 'Mirror' ? getMap(name) : null
      if (paint.map !== map) {
        paint.map = map
        paint.needsUpdate = true
      }
    }
  }
}
