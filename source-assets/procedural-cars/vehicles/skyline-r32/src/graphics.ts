import { tex, PI } from './geometry'
type Context = CanvasRenderingContext2D
const WHITE = '#f6fbff',
  BLACK = '#050a16',
  RED = '#f12b41',
  BLUE = '#0850c9',
  NAVY = '#0b192a',
  CYAN = '#00cfff'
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
// The three custom glyphs are vector outlines so offline rendering needs no CJK font.
function kana(c: Context, x: number, y: number, width: number) {
  c.save()
  c.translate(x, y)
  c.scale(width / 910, width / 910)
  c.transform(1, -0.052, -0.139, 1, 0, 0)
  c.translate(-454, -124)
  const d =
    'M3 30H205L220 69H273V264H195V249H2L6 181H196V96H0Z M200 0H238L254 53H219ZM250 0H288L300 53H266Z M351 4L465 39 442 99 331 60Z M320 80L431 119 410 177 298 143Z M315 207Q487 199 532 80L596 115Q525 263 338 279Z M486 13H525L544 69H505Z M541 3H580L599 59H560Z M645 10H881L868 73H633Z M610 92H904L892 158Q863 266 677 284L650 227Q775 208 808 157H605Z'
  c.lineJoin = 'round'
  stroke(c, d, BLACK, 21)
  c.translate(6, 8)
  path(c, CYAN, d)
  c.translate(-6, -8)
  path(c, WHITE, d)
  c.restore()
}
function randStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function scales(c: Context, x: number, y: number, w: number, h: number) {
  const random = randStream(1991)
  block(c, NAVY, x, y, w, h)
  for (let row = 0; row < h / 33 + 3; row++)
    for (let j = -1; j < w / 67 + 1; j++) {
      const X = x + (j + (row % 2) * 0.5) * 67,
        Y = y + row * 33
      c.save()
      c.translate(X, Y)
      c.rotate(-0.11)
      c.scale(0.8 + random() * 0.25, 0.84 + random() * 0.26)
      c.globalAlpha = 0.22 + random() * 0.35
      path(c, '#1b3953', 'M-33 0L-14 -16 21 -12 32 4 7 27 -13 21Z')
      path(c, '#060e20', 'M-28 2L8 -9 29 3 7 22 -16 16Z')
      c.restore()
    }
}
function fins(c: Context, x: number, y: number, h: number, lean: number) {
  const d =
    'M0 0L7 -23 0 -40 13 -36 15 -67 26 -61 43 -100 48 -72 62 -77 53 -50 74 -58 69 -39 82 -40 64 -20 68 -10 91 0Z'
  c.save()
  c.translate(x, y)
  c.transform(h * 0.008, 0, (-lean * h) / 100, h * 0.01, 0, 0)
  c.shadowColor = '#006dff'
  c.shadowBlur = 22
  path(c, '#1360c4', d)
  c.shadowBlur = 0
  stroke(c, d, '#50ebff', 1.7)
  path(
    c,
    '#072243',
    'M0 0L17 -19 11 -31 26 -27 21 -51 38 -38 42 -70 46 -49 52 -56 49 -29 65 -38 55 -20 78 -3Z',
  )
  path(
    c,
    '#00cffa',
    'M12 -9L26 -23 24 -37 34 -33 42 -72 42 -38 32 -13Z M54 -46L69 -53 47 -25Z M21 -53L29 -39 27 -49Z',
  )
  path(c, WHITE, 'M42 -95L39 -66 29 -50 31 -65Z M14 -36L4 -38 17 -24Z M55 -45L69 -55 60 -45Z')
  c.restore()
}
function energy(c: Context, x: number, y: number, w: number, h: number, seed: number) {
  const random = randStream(seed)
  for (let i = 0; i < 97; i++) {
    const u = random(),
      a = x + w * u,
      b = y + u * h + (random() - 0.5) * 260
    c.save()
    c.globalAlpha = random() * 0.77
    path(
      c,
      random() > 0.35 ? CYAN : WHITE,
      'M' + a + ' ' + b + 'l' + (6 + 29 * random()) + ' -5 -21 7Z',
    )
    c.restore()
  }
}
function skyline(c: Context) {
  const random = randStream(26)
  for (let x = -1040; x < 1010;) {
    const w = 13 + 45 * random(),
      y = 1028 - random() ** 2 * 134
    block(c, BLACK, x, y, w, 260)
    block(c, BLACK, x + w * 0.23, y - 12, w * 0.39, 14)
    for (let k = x + 3; k < x + w - 4; k += 7)
      for (let v = y + 7; v < 1031; v += 13)
        if (random() > 0.8) block(c, random() > 0.2 ? '#0c87bd' : RED, k, v, 3, 5)
    x += w + 3
  }
  block(c, BLACK, -1030, 1016, 2060, 140)
  path(c, RED, 'M-705 1021L-661 919 -649 804 -634 920 -592 1021 -618 1020 -649 962 -677 1021Z')
  block(c, WHITE, -681, 911, 64, 11)
  block(c, WHITE, -666, 876, 37, 9)
  for (const h of [1032, 1055]) block(c, CYAN, -1040, h, 2080, h === 1032 ? 11 : 4)
}
function kaijuSide(c: Context, s: number) {
  scales(c, -2560, 0, 5120, 1280)
  c.save()
  c.scale(s, 1)
  const blue = c.createLinearGradient(0, 425, 0, 843)
  blue.addColorStop(0, '#133d79')
  blue.addColorStop(1, '#071326')
  c.fillStyle = blue
  c.fill(new Path2D('M-940 1000Q580 784 2080 404V531Q726 660 8 1040Z'))
  const stripes = [
    ['#0466d2', 34],
    [CYAN, 13],
    [WHITE, 4],
  ] as const
  for (const [j, [color, w]] of stripes.entries()) {
    c.save()
    c.translate(0, j * 14)
    stroke(c, 'M-1860 775L-1500 500 -1000 688 -124 920Q1172 506 2140 383', color, w)
    c.restore()
  }
  const random = randStream(32)
  for (let j = 0; j < 12; j++) {
    const x = 62 + j * 139
    const h = 134 + 212 * Math.sin((PI * (j + 1)) / 13) ** 2 + 74 * random()
    fins(c, x, 892 - 0.247 * x, h, 0.084 + 0.115 * random())
  }
  path(c, '#08172a', 'M-320 997Q1090 591 1840 424L1267 625 95 1050Z')
  stroke(c, 'M-109 939Q1180 560 1933 427', '#36eaff', 13)
  stroke(c, 'M-109 965Q1180 570 1933 445', '#237dff', 6)
  for (let j = 0; j < 3; j++) {
    c.save()
    c.translate(1578 + 93 * j, 459 - 8 * j)
    c.rotate(0.115)
    path(c, '#115cae', 'M9 34L95 0 17 187 -51 276Z')
    path(c, CYAN, 'M17 37L95 0 -39 239Z')
    c.restore()
  }
  energy(c, -941, 951, 2922, -533, 55)
  skyline(c)
  c.restore()
  c.save()
  c.translate(-s * 169, 670)
  disc(c, '#0a1421', 0, 0, 254)
  disc(c, '#ed3049', 0, 0, 241)
  for (let j = 0; j < 8; j++) block(c, NAVY, -252, 67 + j * 24, 508, 3.6 + j * 1.43)
  c.restore()
  kana(c, -s * 162, 620, 763)
  c.save()
  c.translate(-s * 176, 805)
  c.rotate(-0.056)
  block(c, BLACK, -269, -38, 538, 85)
  label(c, 'GODZILLA', 0, 1, 455, 55, WHITE, 0.08, 17)
  c.restore()
  label(c, 'BNR32', s * 286, 963, 206, 39, WHITE, 0.19, 9)
  label(c, 'NISMO', -s * 136, 1103, 250, 36, WHITE, 0.23, 9)
  label(c, '32', s * 1840, 813, 170, 101, CYAN, 0.24, -4)
}
function raceNumber(c: Context, x: number, y: number, w: number) {
  block(c, WHITE, x - w * 0.5, y - w * 0.52, w, w * 1.04)
  label(c, '12', x - 5, y, w * 0.83, w * 0.866, BLACK, 0.011, -3)
}
function groupA(c: Context, s: number) {
  block(c, BLUE, -2560, 0, 5120, 1280)
  const x = -437 * s
  raceNumber(c, x, 689, 393)
  label(c, 'calsonic', s * 454, 573, 1305, 155, WHITE, 0, -3)
  label(c, 'NISSAN', s * 129, 894, 670, 92, WHITE, 0.015, 7)
  label(c, 'IMPUL', s * 1757, 492, 512, 87, WHITE, 0.205, 1)
  block(c, WHITE, s * 1757 - 262, 552, 524, 7)
  label(c, 'BRIDGESTONE', s * 1757, 605, 481, 44, WHITE, 0.24, 1)
  label(c, 'NGK', s * 1823, 712, 161, 46, WHITE, 0, 4)
  label(c, 'NTK', s * 1823, 792, 158, 46, WHITE, 0, 3)
  label(c, 'NISMO', -s * 845, 491, 211, 36, WHITE, 0.23, 5)
  label(c, 'IMPUL', -s * 1831, 846, 249, 46, WHITE, 0.18, 1)
  block(c, WHITE, s * 677 - 94, 829, 188, 144)
  block(c, '#161f31', s * 677 - 89, 834, 178, 134)
  label(c, 'NIS', s * 677, 870, 151, 48, WHITE, 0.11, 1)
  label(c, 'MO', s * 677, 932, 151, 46, RED, 0.11, 5)
}
export function sideGraphic(kaiju: boolean, s: number) {
  return tex(4096, 1024, (c) => {
    c.scale(0.8, 0.8)
    c.translate(2560, 0)
    if (kaiju) kaijuSide(c, s)
    else groupA(c, s)
  })
}
// Paired eyes framed by angled scales, painted in mirrored halves.
function eye(c: Context, s: number) {
  c.save()
  c.scale(s, 1)
  path(
    c,
    '#153e63',
    'M26 820L110 341 257 591 563 316 442 554 612 482 485 659 600 646 374 946 113 948Z',
  )
  path(
    c,
    '#071321',
    'M32 858L109 588 176 655 498 468 356 666 543 597 467 743 553 720 371 919 65 916Z',
  )
  const d = 'M89 886Q195 793 502 674Q415 814 335 860Q266 903 89 886Z'
  c.shadowColor = '#00cfff'
  c.shadowBlur = 33
  path(c, CYAN, d)
  c.shadowBlur = 0
  c.save()
  c.clip(new Path2D(d))
  disc(c, WHITE, 282, 824, 107)
  disc(c, CYAN, 282, 815, 90)
  path(c, BLACK, 'M280 690Q355 807 270 915Q237 840 280 690Z')
  disc(c, WHITE, 322, 790, 24)
  c.restore()
  path(c, '#017cda', 'M37 823L104 648 142 722 555 456 346 654 576 564 74 873Z')
  path(c, '#3eeaff', 'M50 838L105 735 138 762 282 673 105 810 419 639 65 859Z')
  path(c, WHITE, 'M71 864L82 827 196 772Z')
  path(c, CYAN, 'M83 930L271 911 191 960 445 865 235 989 286 946 157 975Z')
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate(386 + 68 * i, 868 - i * 46)
    path(c, '#0364ca', 'M0 0L62 -32 -40 256 -163 412Z')
    path(c, CYAN, 'M0 0L48 -27 -122 351Z')
    path(c, WHITE, 'M3 0L22 -17 -54 133Z')
    c.restore()
  }
  c.restore()
}
export function upperGraphic(kaiju: boolean, roof: boolean) {
  return tex(1536, 1536, (c) => {
    c.translate(768, 0)
    if (kaiju) {
      scales(c, -768, 0, 1536, 1536)
      if (roof) {
        disc(c, RED, 0, 748, 232)
        label(c, '32', -3, 756, 447, 287, BLACK, 0.26, -5)
        label(c, '32', -10, 740, 443, 284, WHITE, 0.26, -5)
        return
      }
      eye(c, -1)
      eye(c, 1)
      energy(c, -594, 544, 1125, -180, 77)
      kana(c, 0, 307, 556)
      label(c, 'GODZILLA', 0, 456, 387, 45, WHITE, 0.075, 18)
    } else {
      block(c, BLUE, -768, 0, 1536, 1536)
      if (roof) {
        c.save()
        c.translate(0, 750)
        c.rotate(-PI / 2)
        raceNumber(c, 0, 0, 490)
        c.restore()
        return
      }
      raceNumber(c, 0, 512, 564)
      label(c, 'calsonic', 0, 986, 1170, 157, WHITE, 0, -2)
      label(c, 'NISSAN', 0, 1209, 731, 104, WHITE, 0.018, 7)
    }
  })
}
export function stripGraphic(kaiju: boolean) {
  return tex(2048, 160, (c) => {
    block(c, kaiju ? BLACK : '#ffc138', 0, 0, 2048, 160)
    if (kaiju) {
      label(c, 'GODZILLA', 1024, 84, 1043, 105, WHITE, 0.155, 30)
      block(c, CYAN, 0, 143, 2048, 17)
    } else {
      label(c, 'NISSAN', 1024, 82, 939, 114, BLUE, 0.013, 7)
      block(c, '#ee5411', 0, 146, 2048, 14)
    }
  })
}
