import { tex, PI } from './geometry'
type Brush = CanvasRenderingContext2D

const YELLOW = '#ffdb00'
const BLUE = '#0063ca'
const NAVY = '#022564'
const WHITE = '#f9f9f6'
const BLACK = '#0e1016'
const RED = '#d5081e'
const GOLD = '#dda240'

function path(c: Brush, ink: string, d: string, border?: string, lineWidth = 2) {
  const shape = new Path2D(d)
  c.lineJoin = 'round'
  if (border) {
    c.strokeStyle = border
    c.lineWidth = lineWidth
    c.stroke(shape)
  }
  c.fillStyle = ink
  c.fill(shape, 'evenodd')
}
function box(c: Brush, ink: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = ink
  c.fillRect(x, y, w, h)
}
function word(
  c: Brush,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  slant = 0.19,
  space = -3,
  weight = 2,
) {
  c.save()
  c.font = '900 100px Arial,sans-serif'
  const advance = [...text].map((l) => c.measureText(l).width + space)
  const len = advance.reduce((a, b) => a + b) - space
  c.translate(x, y)
  c.transform(1, 0, -slant, 1, 0, 0)
  c.scale(w / len, h / 70)
  let at = -len / 2
  c.fillStyle = c.strokeStyle = color
  c.lineJoin = 'round'
  c.lineWidth = weight
  Array.from(text, (l, i) => {
    if (weight > 0) c.strokeText(l, at, 35)
    c.fillText(l, at, 35)
    at += advance[i]
  })
  c.restore()
}

// Lettering and kanji are paths to work offline even on systems without Japanese fonts.
function spoon(
  c: Brush,
  x: number,
  y: number,
  width: number,
  ink = WHITE,
  outline = NAVY,
  mark = false,
) {
  c.save()
  c.translate(x, y)
  c.scale(width / 900, width / 900)
  c.transform(1, 0, -0.344, 1, 0, 0)
  c.translate(-439, -86)
  if (mark) {
    box(c, WHITE, -211, -1, 177, 177)
    path(
      c,
      BLACK,
      'M-210 163Q-161 62 -75 24L-205 29L-93 11L-70 15Q-147 56 -125 105C-113 132 -69 47 -36 119V174H-210Z',
    )
  }
  const glyph = (dx: number, d: string) => {
    c.save()
    c.translate(dx, 0)
    path(c, ink, d, outline, 5.5)
    c.restore()
  }
  glyph(
    0,
    'M274 56H181C184 44 171 38 148 38C110 38 95 52 130 60L216 78C311 94 262 177 115 177C21 177 -12 155 2 118H96C94 134 108 139 131 139C161 139 185 124 150 116L78 101C-14 85 9 -1 163 -1Q293 -1 274 56Z',
  )
  glyph(292, 'M0 89V1H108C173 1 161 67 100 67H57V89Z M57 44H80C102 44 108 24 88 24H57Z')
  for (const dx of [452, 619])
    glyph(
      dx,
      'M0 47C0 12 43 0 88 0C125 0 154 13 154 40C154 70 121 91 67 91C25 91 0 77 0 47Z M53 47C53 78 102 65 102 38C102 16 53 23 53 47Z',
    )
  // The lettering's local coordinate system includes the right-hand extension of N.
  glyph(786, 'M0 89V1H54L94 44V1H145V89H91L51 47V89Z')
  path(c, ink, 'M286 100H929V109H286Z', outline, 2)
  c.strokeStyle = outline
  c.lineWidth = 9
  c.font = 'italic 900 96px Arial'
  c.save()
  c.translate(588, 145)
  c.scale(1.57, 0.801)
  c.textAlign = 'center'
  c.strokeText('S P O R T S', 0, 35, 388)
  c.fillStyle = ink
  c.fillText('S P O R T S', 0, 35, 388)
  c.restore()
  c.restore()
}
function mugen(c: Brush, x: number, y: number, width: number, ink = BLACK) {
  c.save()
  c.translate(x, y)
  c.scale(width / 890, width / 890)
  c.transform(1, 0, -0.106, 1, 0, 0)
  c.translate(-443, -57)
  const han = (d: string) => path(c, ink, d)
  // 無限
  han(
    'M21 0H42L38 8H119V22H110V36H126V50H110V66H122V80H4V66H18V50H1V36H18V28H3ZM34 22V36H44V22ZM59 22V36H69V22ZM84 22V36H94V22ZM34 50V66H44V50ZM59 50V66H69V50ZM84 50V66H94V50ZM14 85H33L21 114H0ZM39 85H56L60 114H41ZM66 85H84L93 114H73ZM95 85H114L130 114H109Z',
  )
  c.translate(136, 0)
  han(
    'M0 2H47V17L37 39C53 65 48 90 31 90H20V74H25Q38 73 20 42L29 18H17V114H0ZM51 2H119V65H93L99 77L113 67L126 77L110 88L130 99L118 114Q82 96 76 65H69V94L86 89L93 104L51 114ZM69 17V26H101V17ZM69 40V50H101V40Z',
  )
  c.translate(-136, 0)
  for (const [i, color] of [WHITE, RED, GOLD].entries()) {
    box(c, BLACK, 281 + i * 204, 1, 206, 30)
    box(c, color, 282 + i * 204, 2, 204, 28)
  }
  c.translate(281, 40)
  const glyph = (dx: number, d: string) => {
    c.save()
    c.translate(dx, 0)
    path(c, ink, d)
    c.restore()
  }
  glyph(0, 'M0 74V0H50L68 42L86 0H136V74H102V29L82 74H52L34 29V74Z')
  glyph(145, 'M0 0H36V51H83V0H119V55Q119 74 98 74H22Q0 74 0 55Z')
  glyph(273, 'M20 0H115V20H35V54H83V46H56V30H117V74H20Q0 74 0 55V18Q0 0 20 0Z')
  glyph(399, 'M0 0H89V18H34V28H88V45H34V55H89V74H0Z')
  glyph(496, 'M0 74V0H44L82 43V0H115V74H73L34 33V74Z')
  c.restore()
}
function entry(c: Brush, spoonStyle: boolean, x: number, y: number, k = 1) {
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  box(c, BLACK, -215, -261, 430, 522)
  box(c, WHITE, -209, -255, 418, 510)
  if (spoonStyle) {
    box(c, '#dddfe4', -208, -151, 416, 10)
    box(c, RED, -205, -247, 239, 58)
    word(c, 'SUPER', -86, -218, 189, 34, WHITE, 0.29, 1)
    word(c, 'TAIKYU', -85, -168, 197, 31, BLACK, 0.29, 2)
    c.fillStyle = '#36a33e'
    c.beginPath()
    c.arc(120, -200, 65, 0, 2 * PI)
    c.fill()
    c.strokeStyle = WHITE
    c.lineWidth = 5
    c.stroke()
    word(c, '4', 119, -201, 55, 68, WHITE)
  } else {
    box(c, RED, -210, -255, 420, 90)
    word(c, 'HONDA', 0, -210, 314, 52, WHITE, 0, 1, 4)
  }
  word(c, spoonStyle ? '95' : '16', 0, 14, 348, 228, BLACK, 0.114, 0, 6.7)
  box(c, BLACK, -209, 176, 418, 80)
  path(
    c,
    RED,
    'M-191 189H-176L-155 207L-166 216ZM-188 207L-166 226L-177 241H-161L-115 189H-131L-156 217L-178 199Z',
  )
  word(c, 'YOKOHAMA', 34, 216, 274, 39, WHITE, 0, 2, 3)
  c.restore()
}
function spoonSide(c: Brush, s: number) {
  box(c, YELLOW, -2560, -340, 5120, 1280)
  c.save()
  c.scale(s, 1)
  // The blue fender flows into the yellow quarters in the flame design.
  path(
    c,
    BLUE,
    'M-2560 -340H-721L-640 146C-236 206 -158 160 -337 134Q-128 145 108 234Q-217 160 -141 210C-104 246 291 254 512 325C92 271 74 332 323 363Q570 389 696 445C272 380 211 454 455 470C631 485 717 498 931 559Q374 467 500 527Q588 558 875 630Q252 537 430 593Q543 641 965 660Q419 671 910 733L1000 786L992 1260H-2560Z',
  )
  path(
    c,
    NAVY,
    'M-2240 722L-1343 727L-1152 656Q-412 665 170 677C673 684 543 744 961 742L993 1172H-2240Z',
  )
  path(c, '#0086ea', 'M-677 631Q-422 601 -87 621C321 637 210 692 536 683Q414 704 83 651T-677 631Z')
  c.restore()
  entry(c, true, -483 * s, 431)
  spoon(c, 202 * s, 369, 785)
  word(c, 'TYPE ONE', 850 * s, 291, 276, 46, BLACK, 0.25, -4, 4)
  word(c, 'TOKYO   JAPAN', 850 * s, 341, 251, 23, NAVY, 0, 9)
  box(c, RED, -887 * s - 66, 228, 132, 51)
  word(c, 'NGK', -887 * s, 254, 102, 35, WHITE, 0.121, 1)
  word(c, 'SHOWA', -883 * s, 393, 139, 37, WHITE)
  word(c, 'NISSIN', -881 * s, 442, 131, 33, WHITE, 0.3, 0)
  word(c, 'POTENZA', -1283 * s, 245, 341, 44, WHITE, 0.218, -1)
  word(c, 'NISSIN', -1872 * s, 542, 195, 42, WHITE, 0.31, -3)
  for (const [i, t] of ['RAYS', 'MOTUL', 'SHOWA', 'BRIDE', 'NGK', 'PIAA'].entries()) {
    word(c, t, (i * 259 - 668) * s, 746, t === 'NGK' ? 136 : 174, 39, WHITE, 0.19, -2, 4)
  }
}
function mugenSide(c: Brush, s: number) {
  box(c, WHITE, -2560, -340, 5120, 1280)
  c.save()
  c.scale(s, 1)
  path(c, GOLD, 'M-800 705L265 507L1169 13L1280 17L312 532Z')
  path(c, RED, 'M-1182 790L187 548L1172 42L1603 38L370 649L-922 932Z')
  path(c, '#960013', 'M-811 811L542 503L1241 119L371 649Z')
  path(c, BLACK, 'M-993 769L464 574L1281 166L1564 137L644 612L-938 911Z')
  path(c, GOLD, 'M253 653L947 438L697 594Z')
  path(c, RED, 'M-1261 831L445 650L876 552L1500 558H2315V1325H-1880Z')
  path(c, GOLD, 'M-1907 808L838 621L1433 589H2423V607H1472L848 643L-1907 842Z')
  path(c, BLACK, 'M-1010 725L987 662H2357V1217H-1032Z')
  path(c, RED, 'M-2184 712H-1340L-946 246L-1019 311L-1698 520H-2184Z')
  path(c, BLACK, 'M-2122 770L-1166 713L-1514 559L-1760 603H-2122Z')
  path(c, GOLD, 'M-2100 722H-1759L-1595 709V725L-1759 734H-2100Z')
  path(c, RED, 'M-2100 744H-1760L-1585 738V900H-2100Z')
  c.restore()
  entry(c, false, -472 * s, 425)
  mugen(c, 123 * s, 327, 696)
  word(c, 'MOTORSPORTS', 119 * s, 414, 467, 36, BLACK, 0.17, 11)
  word(c, 'ADVAN', -1290 * s, 231, 341, 54, BLACK, 0.264, -6, 4)
  box(c, RED, -887 * s - 68, 228, 136, 50)
  word(c, 'NGK', -887 * s, 254, 102, 35, WHITE)
  word(c, 'PIAA', -883 * s, 393, 123, 36, BLACK, 0.13, -3)
  word(c, 'DENSO', -881 * s, 442, 138, 31, RED)
  for (const [i, t] of ['BBS', 'MOTUL', 'RECARO', 'SHOWA', 'PIAA', 'NGK'].entries()) {
    word(c, t, (i * 280 - 705) * s, 752, t === 'NGK' ? 131 : 188, 35, WHITE, 0.175, 1, 2)
  }
}
export function sideGraphic(spoonStyle: boolean, s: number) {
  return tex(4096, 1024, (c) => {
    c.scale(0.8, 0.8)
    c.translate(2560, 340)
    if (spoonStyle) spoonSide(c, s)
    else mugenSide(c, s)
  })
}

// Keep the weave at a fixed physical pitch in the hood's closed position.
function carbon(c: Brush) {
  const swatch = document.createElement('canvas')
  swatch.width = swatch.height = 32
  const b = swatch.getContext('2d')!
  for (let x = 0; x < 4; x++) {
    for (let y = 0; y < 4; y++) {
      const a = (x + y) % 4
      box(b, ['#20242b', '#24272c', '#0f1217', '#11141a'][a], 8 * x, 8 * y, 8, 8)
      for (let k = 0; k < 4; k++)
        if (a < 2) box(b, '#ffffff09', 8 * x + 2 * k, 8 * y, 1, 8)
        else box(b, '#ffffff08', 8 * x, 8 * y + 2 * k, 8, 1)
    }
  }
  c.fillStyle = c.createPattern(swatch, 'repeat')!
  c.fillRect(-768, 0, 1536, 1536)
}
export function upperGraphic(roof: boolean, spoonStyle: boolean) {
  return tex(1536, 1536, (c) => {
    c.translate(768, 0)
    box(c, spoonStyle ? YELLOW : WHITE, -768, 0, 1536, 1536)
    if (roof) {
      if (!spoonStyle) {
        path(c, RED, 'M201 42H543L-67 1610H-164Z')
        path(c, GOLD, 'M554 42H580L-31 1610H-48Z')
        path(c, BLACK, 'M189 42H96L-201 1610H-177Z')
      }
      c.save()
      c.translate(0, 762)
      c.rotate(PI / 2)
      if (spoonStyle) {
        box(c, WHITE, -296, -233, 592, 466)
        word(c, '95', 0, 6, 472, 329, BLACK, 0.127, 0, 5)
        spoon(c, 29, 355, 506, NAVY, YELLOW, true)
      } else {
        box(c, BLACK, -299, -269, 598, 538)
        box(c, WHITE, -289, -259, 578, 518)
        mugen(c, 0, -186, 482)
        word(c, '16', -12, 59, 452, 308, BLACK, 0.144, 0, 5)
      }
      c.restore()
      return
    }
    if (spoonStyle) {
      carbon(c)
      spoon(c, 103, 847, 782, WHITE, BLACK, true)
      c.save()
      c.translate(-433, 407)
      c.rotate(-0.06)
      box(c, WHITE, -131, -111, 262, 222)
      word(c, '95', 0, 0, 201, 145, BLACK, 0.12, 0, 5)
      c.restore()
    } else {
      for (const s of [-1, 1]) {
        c.save()
        c.scale(s, 1)
        path(c, RED, 'M828 -9H304L609 888L805 1300Z')
        path(c, GOLD, 'M282 0H255L513 673Z')
        path(c, BLACK, 'M243 0H143L476 575Z')
        path(c, RED, 'M844 800L452 1352L92 1517H893Z')
        c.restore()
      }
      mugen(c, 0, 820, 883)
      word(c, 'MOTORSPORTS', 0, 936, 562, 42, BLACK, 0.106, 14, 0)
      word(c, 'HONDA', 0, 1138, 324, 54, RED, 0, 0, 6)
    }
  })
}

export function bumperGraphic(rear: boolean, spoonStyle: boolean) {
  return tex(2048, 768, (c) => {
    c.translate(1024, 768)
    if (rear) {
      box(c, spoonStyle ? YELLOW : WHITE, -1024, -768, 2048, 768)
      if (!spoonStyle) {
        box(c, RED, -1024, -382, 2048, 382)
        box(c, GOLD, -1024, -351, 2048, 18)
        box(c, BLACK, -1024, -278, 2048, 278)
      }
      for (const s of [-1, 1]) {
        if (spoonStyle) word(c, 'SHOWA', s * 508, -447, 286, 51, NAVY, 0.29, -6, 4)
        else word(c, 'YOKOHAMA', s * 493, -447, 312, 47, BLACK, 0.04, -4, 5)
      }
      return
    }
    box(c, spoonStyle ? BLUE : WHITE, -1024, -768, 2048, 768)
    if (spoonStyle) {
      box(c, NAVY, -1024, -218, 2048, 218)
      word(c, 'POTENZA', 0, -177, 368, 50, WHITE, 0.18, -2, 4)
      for (const s of [-1, 1]) word(c, 'NISSIN', s * 521, -439, 199, 39, WHITE, 0.33, -3)
    } else {
      box(c, RED, -1024, -420, 2048, 420)
      box(c, BLACK, -1024, -337, 2048, 337)
      box(c, GOLD, -1024, -218, 2048, 12)
      box(c, RED, -1024, -196, 2048, 196)
      word(c, 'ADVAN', 0, -167, 279, 44, WHITE, 0.226, -5, 6)
      for (const s of [-1, 1]) word(c, 'P I A A', s * 508, -459, 182, 38, BLACK, 0.13, -5)
    }
  })
}
export function stripGraphic(spoonStyle: boolean) {
  return tex(2048, 168, (c) => {
    if (spoonStyle) {
      box(c, BLUE, 0, 0, 2048, 168)
      box(c, YELLOW, 0, 157, 2048, 11)
      spoon(c, 1078, 78, 633, WHITE, NAVY, true)
      for (const s of [-1, 1]) {
        c.save()
        c.translate(1024, 0)
        c.scale(s, 1)
        path(c, NAVY, 'M1024 0H610L772 48L503 20L782 104L589 84L795 157H1024Z')
        path(c, YELLOW, 'M1024 0H760L879 32L680 18L1024 103Z')
        c.restore()
      }
    } else {
      box(c, BLACK, 0, 0, 2048, 168)
      box(c, RED, 0, 156, 2048, 12)
      mugen(c, 1024, 78, 832, WHITE)
      for (const s of [-1, 1]) {
        c.save()
        c.translate(1024, 0)
        c.scale(s, 1)
        path(c, WHITE, 'M554 0H615L544 156H483Z')
        path(c, RED, 'M617 0H681L610 156H546Z')
        path(c, GOLD, 'M683 0H746L675 156H612Z')
        c.restore()
      }
    }
  })
}
