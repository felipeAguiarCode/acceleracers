import { tex, PI } from './geometry'
type Context = CanvasRenderingContext2D
const WHITE = '#fffdf9',
  BLACK = '#0b0d12',
  GREEN = '#008454',
  ORANGE = '#ff571b'
function path(c: Context, ink: string, d: string) {
  c.fillStyle = ink
  c.fill(new Path2D(d))
}
function block(c: Context, ink: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = ink
  c.fillRect(x, y, w, h)
}
function label(
  c: Context,
  t: string,
  x: number,
  y: number,
  width: number,
  height: number,
  ink: string,
  lean = 0,
  space = 0,
) {
  c.save()
  c.font = '900 100px Arial,sans-serif'
  const advance = [...t].map((l) => c.measureText(l).width + space)
  const total = advance.reduce((a, b) => a + b) - space
  c.translate(x, y)
  c.transform(1, 0, -lean, 1, 0, 0)
  c.scale(width / total, height / 70)
  c.fillStyle = ink
  let at = -total / 2
  Array.from(t, (l, i) => {
    c.fillText(l, at, 35)
    at += advance[i]
  })
  c.restore()
}
function stroke(c: Context, d: string, ink: string, w: number) {
  c.lineWidth = w
  c.strokeStyle = ink
  c.stroke(new Path2D(d))
}
// Each lateral artwork uses millimetres, car centre as origin and the floor at y = 1280.
function hanDoors(c: Context, s: number) {
  block(c, '#ff5e08', -2560, 0, 5120, 1280)
  c.save()
  c.scale(s, 1)
  const sweep =
    'M-584 640 C-308 665 -121 709 159 684 Q421 662 714 572 L675 679 Q557 941 243 1038 L-542 1042Z'
  c.lineJoin = 'round'
  stroke(c, sweep, '#8e300e', 5)
  path(c, '#0c0d10', sweep)
  path(c, '#121317', 'M-834 674 Q-714 639 -577 640 L-542 1042 L-635 1048 Q-664 862 -834 674Z')
  path(c, '#101116', 'M426 962 Q647 828 714 571 Q757 633 759 718 Q663 930 426 962Z')
  // Painted return ridges between the door and the two recessed intake throats.
  path(c, '#ff5e08', 'M-640 642Q-597 695 -595 842L-589 1043H-548Q-541 799 -556 634Z')
  path(c, '#ff5e08', 'M731 567Q569 674 418 914Q367 988 212 1044 Q379 1023 459 923Q567 728 731 567Z')
  path(c, '#111318', 'M-853 1110 Q-82 1157 853 1044 Q413 1182 -853 1145Z')
  c.restore()
}
function tile(c: Context, x: number, y: number, w: number, h: number) {
  c.save()
  c.translate(x, y)
  const d = 'M0 ' + -h + 'L' + w + ' 0 0 ' + h + ' ' + -w + ' 0Z'
  path(c, GREEN, d)
  c.lineJoin = 'bevel'
  stroke(c, d, WHITE, 11)
  c.setLineDash([22, 20])
  stroke(c, d, '#09241f', 4)
  c.restore()
}
function number(c: Context, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.scale(size / 432, size / 432)
  block(c, WHITE, -218, -209, 436, 418)
  block(c, '#113164', -215, -207, 430, 56)
  label(c, 'MAZDA', 0, -178, 240, 36, WHITE, 0.095, 4)
  label(c, '55', -8, 22, 377, 269, BLACK, 0.123, -10)
  label(c, 'LE MANS', 0, 182, 248, 30, BLACK, 0.079, 11)
  c.restore()
}
function renownSide(c: Context, s: number) {
  block(c, ORANGE, -2560, 0, 5120, 1280)
  c.save()
  c.scale(s, 1)
  for (let i = -1; i <= 1; i++) {
    tile(c, 92 + i * 1390, 920, 695, 613)
    tile(c, 787 + i * 1390, 307, 695, 613)
  }
  block(c, WHITE, -2430, 1086, 4840, 103)
  c.restore()
  number(c, -183 * s, 780, 457)
  label(c, 'RENOWN', 1119 * s, 497, 659, 91, BLACK, 0.128, -4)
  label(c, 'mazda', 1310 * s, 608, 398, 70, WHITE, 0.013, -3)
  label(c, 'RAYS', 1838 * s, 828, 270, 64, WHITE, 0.205, -6)
  label(c, 'NGK', 1825 * s, 923, 197, 55, BLACK, 0.065, 1)
  label(c, 'DUNLOP', -1194 * s, 555, 505, 51, BLACK, 0.24, -5)
  label(c, 'CHARGE', 251 * s, 863, 351, 62, WHITE, 0.192, -5)
  label(c, 'MAZDA', 239 * s, 948, 326, 46, BLACK, 0.034, 2)
  label(c, 'ROTARY', 238 * s, 1002, 289, 32, BLACK, 0.045, 4)
  for (const [j, t] of ['PIAA', 'BILSTEIN', 'Brembo', 'DENSO', 'DUNLOP'].entries())
    label(c, t, (j - 2) * 282 * s, 1126, 213, 33, BLACK, 0.151, -1)
}
export function sideGraphic(han: boolean, s: number) {
  return tex(4096, 1024, (c) => {
    c.scale(0.8, 0.8)
    c.translate(2560, 0)
    if (han) hanDoors(c, s)
    else renownSide(c, s)
  })
}
function carbon(c: Context) {
  const sample = document.createElement('canvas')
  sample.width = sample.height = 24
  const t = sample.getContext('2d')!
  for (let x = 0; x < 4; x++)
    for (let y = 0; y < 4; y++) {
      const top = (x + y) % 4 < 2
      const color = t.createLinearGradient(0, 0, top ? 6 : 0, top ? 0 : 6)
      color.addColorStop(0, '#0a0c10')
      color.addColorStop(0.48, top ? '#17191d' : '#111317')
      color.addColorStop(1, '#0c0e10')
      t.save()
      t.translate(x * 6, y * 6)
      t.fillStyle = color
      t.fillRect(0, 0, 6, 6)
      t.restore()
    }
  c.fillStyle = c.createPattern(sample, 'repeat')!
  c.fillRect(-768, 0, 1536, 1536)
}
export function upperGraphic(han: boolean, roof: boolean) {
  return tex(1536, 1536, (c) => {
    c.translate(768, 0)
    if (han) {
      carbon(c)
      return
    }
    block(c, ORANGE, -768, 0, 1536, 1536)
    if (roof) {
      tile(c, -609, 663, 591, 546)
      tile(c, 609, 663, 591, 546)
      c.translate(0, 760)
      c.rotate(-PI / 2)
      number(c, 0, 0, 524)
      return
    }
    tile(c, 0, 1116, 724, 708)
    for (const sign of [-1, 1]) tile(c, sign * 724, 408, 724, 708)
    label(c, 'RENOWN', -3, 1145, 697, 104, WHITE, 0.06, -1)
    label(c, 'mazda', 0, 1324, 437, 84, WHITE, 0.1, -5)
  })
}
export function stripGraphic() {
  return tex(2048, 160, (c) => {
    block(c, WHITE, 0, 0, 2048, 160)
    block(c, GREEN, 0, 141, 2048, 19)
    label(c, 'MAZDA', 1024, 74, 898, 106, '#121c37', 0.084, 4)
  })
}
