import { tex, PI } from './geometry'
type Context = CanvasRenderingContext2D
const WHITE = '#f6fbff',
  BLACK = '#050a16',
  RED = '#e71620',
  YELLOW = '#e7ff00',
  BLUE = '#0345c9',
  CARBON = '#101218'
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
function star(c: Context, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r, r * 0.665)
  path(c, YELLOW, 'M-1 0 Q-.16 -.08 0 -1 Q.12 -.15 1 0 Q.13 .12 0 1 Q-.14 .14 -1 0')
  c.restore()
}
function constellation(c: Context, x: number, y: number, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  for (const [xx, yy, r] of [
    [-228, -63, 172],
    [144, -136, 80],
    [264, -56, 80],
    [54, 2, 82],
    [213, 62, 80],
    [-58, 93, 80],
  ])
    star(c, xx, yy, r)
  c.restore()
}
function hanSide(c: Context, s: number) {
  block(c, '#ff5b07', -2560, 0, 5120, 1280)
  c.save()
  c.scale(s, 1)
  const strokeLine =
    'M-795 607C-445 666 -212 698 150 671Q510 645 1110 493C943 635 866 808 715 895Q548 1009 242 1015L-735 1015Q-764 923 -795 607Z'
  stroke(c, strokeLine, '#a63806', 8)
  path(c, '#0a0b0f', strokeLine)
  path(c, '#121419', 'M-766 653Q-132 794 969 558Q805 726 692 853Q492 1023 -198 994L-709 997Z')
  path(c, '#1a1b20', 'M-742 920Q363 1032 614 874Q466 994 -403 990L-735 988Z')
  path(c, '#101217', 'M-914 1109Q140 1140 914 1032L894 1095Q-15 1143 -914 1147Z')
  path(c, '#171920', 'M735 934Q854 836 964 658Q929 799 735 934')
  c.restore()
}
function raceSide(c: Context, s: number) {
  block(c, BLUE, -2560, 0, 5120, 1280)
  c.save()
  c.scale(s, 1)
  // Sweeping yellow comet and the six Pleiades stars run continuously across both moving doors.
  path(
    c,
    YELLOW,
    'M-807 1015C-356 881 11 561 474 500Q855 451 746 719C775 539 623 492 376 557C40 631 -431 955 -807 1015Z',
  )
  path(
    c,
    YELLOW,
    'M-498 954C278 850 685 746 1190 440Q1556 268 1911 391C1370 346 1306 435 989 605C716 784 203 927 -498 954Z',
  )
  path(c, YELLOW, 'M-401 932Q250 802 516 763Q299 844 -401 932Z')
  path(c, '#9dbefe', 'M28 922Q511 848 827 726Q476 885 28 922Z')
  path(c, '#012a86', 'M-1504 1232L-770 1017H710L1350 1260Z')
  constellation(c, 324, 692, 0.816)
  c.restore()
  label(c, 'SUBARU', 363 * s, 976, 802, 65, WHITE, 0.09, 4)
  block(c, BLACK, -555 * s - 165, 474, 330, 230)
  block(c, WHITE, -555 * s - 159, 481, 318, 216)
  block(c, '#051c43', -555 * s - 159, 481, 318, 51)
  label(c, 'RALLY JAPAN', -555 * s, 505, 267, 31, WHITE, 0.185, 0)
  label(c, '5', -555 * s, 612, 130, 136, BLACK, 0.13)
  block(c, RED, -562 * s - 128, 735, 256, 69)
  label(c, 'MOTUL', -562 * s, 770, 235, 50, WHITE, 0.21, -3)
  block(c, '#ffe418', -1192 * s - 130, 477, 260, 60)
  label(c, 'PIRELLI', -1192 * s, 506, 219, 40, RED, 0, -7)
  label(c, 'STI', -873 * s, 515, 118, 40, WHITE, 0.28, -10)
  label(c, 'DENSO', -572 * s, 859, 202, 37, WHITE, 0.175, -2)
  label(c, 'SUBARU', 1563 * s, 518, 364, 52, YELLOW, 0.04, 4)
  label(c, 'WORLD RALLY TEAM', 1563 * s, 570, 355, 26, WHITE, 0.075, 4)
  label(c, 'SWRT', 1844 * s, 827, 251, 50, WHITE, 0.13, 3)
  for (const [i, t] of ['BBS', 'MOTUL', 'NGK', 'PIONEER', 'DENSO', 'STI'].entries())
    label(
      c,
      t,
      (-698 + 279 * i) * s,
      1092,
      i === 3 ? 215 : 171,
      38,
      i === 5 ? YELLOW : WHITE,
      0.171,
      -1,
    )
}
export function sideGraphic(han: boolean, s: number) {
  return tex(4096, 1024, (c) => {
    c.scale(0.8, 0.8)
    c.translate(2560, 0)
    if (han) hanSide(c, s)
    else raceSide(c, s)
  })
}
export function upperGraphic(roof: boolean, han: boolean) {
  return tex(1536, 1536, (c) => {
    c.translate(768, 0)
    if (han) {
      block(c, CARBON, -768, 0, 1536, 1536)
      for (let i = 0; i < 256; i++) {
        const x = i * 12 - 1536
        stroke(c, 'M' + x + ' 0 l1536 1536', '#15171d', 4)
      }
      return
    }
    block(c, BLUE, -768, 0, 1536, 1536)
    if (roof) {
      c.save()
      c.translate(0, 715)
      c.rotate(-PI / 2)
      block(c, WHITE, -300, -361, 600, 722)
      block(c, BLACK, -297, -358, 594, 91)
      label(c, 'RALLY JAPAN', 0, -313, 488, 58, WHITE, 0.18)
      label(c, '5', 0, 39, 370, 480, BLACK, 0.12)
      c.restore()
      return
    }
    constellation(c, 0, 890, 1.052)
    label(c, 'SUBARU', 0, 1129, 884, 116, YELLOW, 0.025, 1)
    label(c, 'WORLD RALLY TEAM', 0, 1241, 687, 44, WHITE, 0.07, 5)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      path(c, YELLOW, 'M587 41Q436 376 515 953Q567 1227 438 1540Q661 1312 557 856Q477 443 587 41Z')
      c.restore()
    }
  })
}
export function stripGraphic(han: boolean) {
  return tex(2048, 160, (c) => {
    block(c, han ? BLACK : '#081d56', 0, 0, 2048, 160)
    label(c, 'SUBARU', 1024, 78, 1010, 105, WHITE, 0.033, 10)
    block(c, han ? '#ff5b07' : YELLOW, 0, 152, 2048, 8)
  })
}
