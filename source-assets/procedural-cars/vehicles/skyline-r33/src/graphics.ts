import { tex, PI } from './geometry'
type Context = CanvasRenderingContext2D
const WHITE = '#f6fbff',
  BLACK = '#050a16',
  RED = '#de1522',
  YELLOW = '#ffcd0a',
  SILVER = '#dce0ec',
  CARBON = '#111419'
function path(c: Context, ink: string, d: string) {
  c.fillStyle = ink
  c.fill(new Path2D(d))
}
function block(c: Context, ink: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = ink
  c.fillRect(x, y, w, h)
}
function disc(c: Context, ink: string, x: number, y: number, r: number) {
  c.fillStyle = ink
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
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
function ellipse(c: Context, x: number, y: number, w: number, h: number, ink: string) {
  c.fillStyle = ink
  c.beginPath()
  c.ellipse(x, y, w / 2, h / 2, 0, 0, 2 * PI)
  c.fill()
}
function wordmark(c: Context, x: number, y: number, w: number, ink: string) {
  label(c, 'nism', x - w * 0.109, y, w * 0.752, w * 0.202, ink, 0, -7)
  disc(c, '#ef1726', x + w * 0.38, y + w * 0.029, w * 0.091)
  disc(c, ink === WHITE ? BLACK : WHITE, x + w * 0.38, y + w * 0.029, w * 0.043)
}
function nismoSide(c: Context, s: number) {
  block(c, RED, -2560, 0, 5120, 1280)
  c.save()
  c.scale(s, 1)
  // Crescents follow the flared haunch, split into fine pinstripes at the ends.
  const ribbon = 'M-985 746 Q-240 706 520 657 Q694 646 886 609 L773 732 Q280 763 -985 816Z'
  const ink = c.createLinearGradient(-948, 0, 910, 0)
  ink.addColorStop(0, '#72747b')
  ink.addColorStop(0.265, '#bcc0c6')
  ink.addColorStop(0.63, '#f5f3ea')
  ink.addColorStop(1, '#828793')
  stroke(c, ribbon, '#591320', 10)
  c.fillStyle = ink
  c.fill(new Path2D(ribbon))
  path(c, '#5d6066', 'M-977 795L821 678L805 696L-977 806Z')
  path(c, WHITE, 'M-971 750Q354 683 847 624L833 636Q206 704 -971 759Z')
  for (let i = 0; i < 5; i++) {
    c.save()
    c.translate(-887 + 57 * i, 737 - 3 * i)
    path(c, RED, 'M0 0H33L-9 90H-42Z')
    c.restore()
  }
  stroke(c, 'M-978 828 Q46 787 744 746', SILVER, 7)
  stroke(c, 'M-965 839 Q46 799 737 756', BLACK, 4)
  // Three diagonals in the angled rear end of the graphic
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate(896 + 41 * i, 604 - i * 10)
    path(c, SILVER, 'M0 0 L33 -8 -78 116 -110 120Z')
    c.restore()
  }
  c.restore()
  c.save()
  c.translate(426 * s, 687)
  c.rotate(-s * 0.08)
  c.transform(1, 0, -0.37, 1, 0, 0)
  const outline =
    'M-228 4L-154 -59H-79V5H-59V30H-79V53H-117V30H-228Z M-178 5H-117V-37H-128Z M-29 -59H46Q62 -59 62 -44V38Q62 53 46 53H-29Q-45 53 -45 38V-44Q-45 -59 -29 -59Z M-9 -34V27H26V-34Z M90 -59H165Q181 -59 181 -44V38Q181 53 165 53H90Q74 53 74 38V-44Q74 -59 90 -59Z M110 -34V27H145V-34Z'
  const glyph = new Path2D(outline)
  c.lineJoin = 'round'
  stroke(c, outline, BLACK, 17)
  stroke(c, outline, WHITE, 11)
  c.fillStyle = BLACK
  c.fill(glyph, 'evenodd')
  const r =
    'M191 -59 H288Q311 -59 311 -37V-14Q311 4 278 7L319 52H269L229 10V52H191Z M229 -34V-13H271V-34Z'
  stroke(c, r, BLACK, 16)
  stroke(c, r, WHITE, 10)
  c.fillStyle = '#ed1325'
  c.fill(new Path2D(r), 'evenodd')
  c.restore()
  label(c, 'N I S M O', -486 * s, 1097, 246, 32, WHITE, 0.19)
}
function pennzoil(c: Context, x: number, y: number, w: number) {
  c.save()
  c.translate(x, y)
  c.scale(w / 1000, w / 1000)
  c.rotate(-0.069)
  ellipse(c, 0, 0, 1006, 428, WHITE)
  ellipse(c, 0, 0, 988, 409, BLACK)
  ellipse(c, 0, 0, 962, 385, '#fbf9eb')
  ellipse(c, 0, 0, 924, 354, RED)
  ellipse(c, 0, 0, 911, 341, '#fffdf6')
  const bell =
    'M-116 -80 L-107 -96 Q-76 -109 -72 -151 L-68 -198 Q-63 -230 -33 -236 L-14 -240V-261H13V-239 L33 -234 Q63 -230 68 -198 L73 -151 Q76 -109 107 -96L116 -80Z'
  stroke(c, bell, WHITE, 21)
  stroke(c, bell, BLACK, 14)
  path(c, RED, bell)
  stroke(c, 'M-39 -204 L-47 -149 Q-49 -124 -64 -115', WHITE, 8)
  path(
    c,
    BLACK,
    'M9 -242L1 -202L24 -191L-5 -160L6 -149L-25 -84H-12L22 -153L12 -163L43 -194L12 -207L22 -236Z',
  )
  label(c, 'PENNZOIL', -2, 13, 873, 127, BLACK, 0.165, -6)
  path(c, RED, 'M-316 101Q0 73 325 93Q230 116 -310 122Z')
  c.restore()
}
function number(c: Context, x: number, y: number, width: number) {
  c.save()
  c.translate(x, y)
  c.scale(width / 400, width / 400)
  block(c, BLACK, -204, -225, 408, 450)
  block(c, WHITE, -196, -217, 392, 434)
  block(c, '#d8101d', -196, -217, 392, 63)
  label(c, 'AUTOBACS', 0, -185, 311, 40, WHITE, 0.18, -3)
  label(c, '23', -6, 2, 348, 248, BLACK, 0.14, -6)
  block(c, BLACK, -196, 158, 392, 61)
  label(c, 'GT   500', 2, 188, 260, 34, WHITE, 0.18)
  c.restore()
}
function raceSide(c: Context, s: number) {
  block(c, YELLOW, -2560, 0, 5120, 1280)
  c.save()
  c.scale(s, 1)
  path(
    c,
    CARBON,
    'M-2440 956L-895 1026L405 1004Q775 988 941 849L1209 680 2052 651 2380 681 2434 1290H-2440Z',
  )
  path(
    c,
    RED,
    'M-2221 976L-938 1052 434 1027 Q795 1000 997 830L1044 827Q799 1046 408 1055L-927 1078Z',
  )
  path(c, WHITE, 'M-929 1085L547 1054 490 1065 -930 1091Z')
  path(c, BLACK, 'M-2488 805L-2042 823L-1851 881L-2008 896L-2426 886Z')
  path(c, RED, 'M-2072 807L-2033 791L-1733 893L-1810 889Z')
  c.restore()
  number(c, -443 * s, 725, 420)
  pennzoil(c, 261 * s, 670, 933)
  label(c, 'NISSAN', 261 * s, 932, 640, 76, BLACK, 0.045, 1)
  label(c, 'BRIDGESTONE', 1266 * s, 537, 656, 70, BLACK, 0.22, -4)
  label(c, 'MOTUL', 1854 * s, 749, 270, 64, WHITE, 0.165, -7)
  label(c, 'RAYS', 1871 * s, 872, 240, 65, WHITE, 0.24, -7)
  label(c, 'brembo', -852 * s, 803, 205, 48, RED, 0, -3)
  label(c, 'HKS', -850 * s, 891, 162, 53, BLACK, 0.1, -4)
  label(c, 'NGK', -848 * s, 960, 142, 42, RED, 0.08, -4)
  wordmark(c, 1124 * s, 426, 293, BLACK)
  label(c, 'P O T E N Z A', -1357 * s, 535, 549, 45, BLACK, 0.23, -4)
  for (const [i, t] of ['ZEXEL', 'BOSCH', 'PIAA', 'CIBIÉ', 'RAYS', 'KENWOOD'].entries())
    label(c, t, (-767 + 300 * i) * s, 1113, 220, 37, WHITE, 0.147, -3)
}
export function sideGraphic(nismo: boolean, s: number) {
  return tex(4096, 1024, (c) => {
    c.scale(0.8, 0.8)
    c.translate(2560, 0)
    if (nismo) nismoSide(c, s)
    else raceSide(c, s)
  })
}
export function upperGraphic(roof: boolean) {
  return tex(1536, 1536, (c) => {
    c.translate(768, 0)
    block(c, YELLOW, -768, 0, 1536, 1536)
    if (roof) {
      c.save()
      c.translate(0, 763)
      c.rotate(-PI / 2)
      label(c, '23', 0, 0, 498, 417, BLACK, 0.17, -4)
      c.restore()
      return
    }
    pennzoil(c, 0, 765, 1153)
    label(c, 'NISSAN', 0, 1177, 803, 128, BLACK, 0.02, 6)
    label(c, 'BRIDGESTONE', 0, 256, 740, 63, BLACK, 0.185, -4)
    for (const s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      path(c, CARBON, 'M490 371L613 342L661 1160L608 1127Z')
      path(c, RED, 'M478 408L503 460L602 1118L579 1085Z')
      for (let k = 0; k < 6; k++) {
        c.save()
        c.translate(489 + k * 7, 433 + 53 * k)
        path(c, '#383f43', 'M18 0L112 -18 117 -7 23 15Z')
        path(c, '#050606', 'M21 5L112 -13 113 -4 23 15Z')
        c.restore()
      }
      c.restore()
    }
  })
}
export function stripGraphic(nismo: boolean) {
  return tex(2048, 160, (c) => {
    block(c, nismo ? BLACK : '#ea1422', 0, 0, 2048, 160)
    if (nismo) {
      wordmark(c, 1024, 74, 569, WHITE)
      block(c, RED, 0, 149, 2048, 11)
    } else {
      label(c, 'NISSAN', 1024, 82, 891, 111, WHITE, 0, 6)
      block(c, WHITE, 0, 151, 2048, 9)
    }
  })
}
