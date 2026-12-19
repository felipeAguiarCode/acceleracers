import { mat, tex } from './geometry'

type CTX = CanvasRenderingContext2D
const black = '#0b0b10',
  ivory = '#fffdf6',
  yellow = '#ffdb35',
  blue = '#172856'

function cut(c: CTX, color: string, path: string) {
  c.fillStyle = color
  c.fill(new Path2D(path), 'evenodd')
}
function oval(c: CTX, color: string, x: number, y: number, rx: number, ry = rx) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
  c.fillStyle = color
  c.fill()
}
function letter(
  c: CTX,
  color: string,
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  font = 'bold 100px sans-serif',
) {
  c.save()
  c.font = font
  const m = c.measureText(label)
  c.translate(x, y + h)
  c.scale(w / m.width, h / (m.actualBoundingBoxAscent || 70))
  c.fillStyle = color
  c.fillText(label, 0, 0)
  c.restore()
}

function decal(name: string, w: number, h: number, paper: string | null, draw: (c: CTX) => void) {
  const material = mat(0xffffff, 0.055, 0.365)
  material.name = name
  material.map = tex(w, h, (c) => {
    if (paper) {
      c.fillStyle = paper
      c.fillRect(0, 0, w, h)
    }
    draw(c)
  })
  material.map.name = name
  if (!paper) material.alphaTest = 0.42
  return material
}

// The ink sits inside the middle two thirds so the door sill can crop the roundel.
function raceNumber(c: CTX) {
  c.scale(1.024, 1.024)
  oval(c, ivory, 500, 500, 499)
  cut(
    c,
    black,
    `M152 343 C152 226 213 163 319 163
    C420 163 478 226 478 323 C478 414 447 461 373 567
    L262 729 H486 V827 H159 V757 L300 546
    C350 470 396 402 396 329 C396 276 367 243 318 243
    C266 243 239 283 239 343 Z`,
  )
  cut(
    c,
    black,
    `M523 294 C538 206 593 163 679 163
    C776 163 831 226 831 316 C831 387 808 427 766 455
    C822 482 848 546 848 625 C848 750 786 837 676 837
    C590 837 537 786 514 677 L597 649
    C609 712 633 741 678 741 C732 741 761 694 761 622
    C761 550 730 501 673 501 L652 503 V424
    C716 424 746 383 746 321 C746 271 719 239 678 239
    C642 239 610 260 601 313 Z`,
  )
}

// Hand-lettered wide racing script. Each character has a 131 by 100 design box.
function porsche(c: CTX) {
  c.scale(c.canvas.width / 1001, c.canvas.height / 100)
  for (const glyph of [
    'M0 0 H115 Q131 0 131 16 V47 Q131 61 115 61 H16 V100 H0 Z M16 22 V39 H114 V22 Z',
    'M16 0 H115 Q131 0 131 17 V83 Q131 100 115 100 H16 Q0 100 0 83 V17 Q0 0 16 0 Z M17 22 V78 H114 V22 Z',
    'M0 0 H115 Q131 0 131 17 V44 Q131 59 119 60 L133 100 H114 L100 61 H16 V100 H0 Z M16 22 V39 H114 V22 Z',
    'M131 0 V22 H17 V39 H116 Q131 39 131 54 V85 Q131 100 116 100 H0 V78 H114 V61 H15 Q0 61 0 46 V15 Q0 0 15 0 Z',
    'M131 0 V22 H17 V78 H131 V100 H16 Q0 100 0 83 V17 Q0 0 16 0 Z',
    'M0 0 H17 V39 H114 V0 H131 V100 H114 V61 H17 V100 H0 Z',
    'M0 0 H131 V22 H17 V39 H131 V61 H17 V78 H131 V100 H0 Z',
  ]) {
    cut(c, ivory, glyph)
    c.translate(145, 0)
  }
}

function shell(c: CTX) {
  c.scale(2, 2)
  cut(
    c,
    black,
    `M87 35 H62 V28 Q62 22 56 22 H40 Q34 22 34 28 V33
    Q34 38 41 39 L72 44 Q88 47 88 61 V72 Q88 89 70 89 H27
    Q9 89 9 73 V62 H34 V67 Q34 73 40 73 H57 Q63 73 63 67 V63 Q63 58 57 57
    L26 52 Q9 49 9 35 V23 Q9 7 27 7 H69 Q87 7 87 23 Z
    M101 7 H124 V38 Q128 31 138 31 H153 Q170 31 170 47 V89 H147 V51
    Q147 45 141 45 H130 Q124 45 124 51 V89 H101 Z
    M251 70 V74 Q251 89 233 89 H201 Q183 89 183 72 V48 Q183 31 201 31 H233
    Q251 31 251 48 V65 H205 V71 Q205 77 211 77 H223 Q229 77 229 70 Z
    M205 54 H229 V50 Q229 44 223 44 H211 Q205 44 205 50 Z
    M264 7 H284 V89 H264 Z M295 7 H315 V89 H295 Z`,
  )
}

function goodyear(c: CTX) {
  c.scale(2, 2)
  cut(c, yellow, 'M140 1 L263 29 C285 34 285 66 263 71 L140 99 L17 71 C-5 66 -5 34 17 29 Z')
  c.transform(1, 0, -0.33, 1, 17, 0)
  const font = 'italic 900 100px serif'
  letter(c, blue, 'GOOD', 13, 39, 119, 22, font)
  letter(c, blue, 'YEAR', 153, 39, 114, 22, font)
  cut(
    c,
    blue,
    `M126 68 L140 46 L129 43 L131 40 L139 40 L138 36 L167 29
     L160 35 L150 37 L159 37 L153 41 L146 42 L152 44 L146 47
     L147 52 L138 57 L132 69 L127 71 Z`,
  )
}

function bosch(c: CTX) {
  c.scale(2, 2)
  const red = '#ac0f17'
  letter(c, red, 'BOSCH', 15, 15, 190, 40)
  letter(c, black, 'E L E C T R I C', 61, 64, 103, 19)
  // Spark plug and armature.
  c.translate(257, 50)
  c.rotate(0.61)
  c.fillStyle = black
  c.fillRect(-3, -56, 6, 22)
  c.fillRect(-6, -40, 12, 35)
  for (let i = 0; i < 5; i++) c.fillRect(-10, -36 + i * 5, 20, 3)
  c.fillRect(-12, -11, 24, 21)
  oval(c, black, 0, 16, 25)
  oval(c, ivory, 0, 16, 21)
  c.lineWidth = 4
  c.strokeStyle = black
  c.stroke(new Path2D('M-11 0 V32 M-11 16 H11 M11 0 V32'))
}

function crest(c: CTX) {
  c.scale(2, 2)
  const gold = '#efb748'
  const shield = new Path2D('M3 12 Q80 -8 157 12 L154 106 Q154 172 80 198 Q6 172 6 106 Z')
  c.fillStyle = gold
  c.strokeStyle = black
  c.lineWidth = 4
  c.fill(shield)
  c.stroke(shield)
  c.clip(shield)
  letter(c, black, 'PORSCHE', 15, 14, 130, 16)
  for (const [x, y] of [
    [80, 37],
    [3, 111],
  ]) {
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? '#b01c18' : black
      c.fillRect(x, y + i * 19, 77, 18)
    }
  }
  c.stroke(new Path2D('M4 36 H156 M5 111 H155 M80 36 V198'))
  c.lineWidth = 3
  for (const [x, y, w] of [
    [12, 59, 1],
    [12, 81, 0.9],
    [13, 102, 0.8],
    [94, 132, 1],
    [93, 152, 0.82],
    [86, 172, 0.6],
  ]) {
    c.save()
    c.translate(x, y)
    c.scale(w, 0.9)
    c.stroke(
      new Path2D('M0 0 Q22 -10 47 0 M9 -2 Q8 -12 14 -17 M21 -4 Q19 -12 27 -18 M33 -4 Q33 -11 41 -15'),
    )
    c.restore()
  }
  const center = new Path2D('M49 73 H111 V119 Q111 137 80 148 Q49 137 49 119 Z')
  c.fillStyle = gold
  c.fill(center)
  c.stroke(center)
  letter(c, black, 'STUTTGART', 53, 78, 54, 6)
  cut(
    c,
    black,
    `M68 92 L73 91 L75 86 Q89 92 87 102
    L92 109 C103 111 97 91 105 96 Q108 102 104 108
    Q101 113 96 112 L98 118 L92 126 L96 136 H92 L86 126 L89 121
    L85 121 L80 129 L72 129 L68 135 L68 126 L76 125 L78 115 L74 108
    L63 111 L59 118 L57 109 L69 103 L61 103 L57 97 L61 97 L64 100 L74 99 L76 94
    L66 97 L64 94 Z`,
  )
}

function lemans(c: CTX) {
  c.scale(2, 2)
  c.fillStyle = ivory
  c.fillRect(0, 0, 192, 100)
  c.fillStyle = yellow
  c.fillRect(0, 31, 132, 58)
  letter(c, '#bc1918', '24', 5, 5, 46, 22, 'italic 100px serif')
  letter(c, blue, 'HEURES DU MANS', 59, 9, 127, 14)
  letter(c, black, '1970', 140, 41, 43, 15)
  oval(c, blue, 161, 75, 17, 10)
  letter(c, ivory, 'ACO', 148, 71, 26, 8)
  letter(c, black, 'AUTOMOBILE CLUB DE L’OUEST', 6, 92, 120, 6)
  c.fillStyle = '#0071a9'
  c.fillRect(210, 6, 70, 73)
  letter(c, ivory, 'BILSTEIN', 212, 36, 57, 12)
  oval(c, yellow, 307, 43, 36)
  oval(c, black, 285, 42, 11, 26)
  c.fillStyle = ivory
  for (let i = 0; i < 7; i++) c.fillRect(277, 23 + i * 5, 16, 3)
  letter(c, black, 'GAS', 300, 27, 24, 7)
  letter(c, black, 'DRUCK', 300, 37, 36, 7)
  letter(c, black, 'DÄMPFER', 295, 56, 40, 6)
}

function borg(c: CTX) {
  c.scale(2, 2)
  oval(c, ivory, 170, 25, 87, 20)
  letter(c, black, 'BORG & BECK', 106, 15, 129, 19)
  letter(c, black, 'AP', 13, 9, 58, 30, 'italic 900 100px sans-serif')
  c.fillStyle = '#0068a6'
  c.fillRect(0, 23, 74, 3)
}

export function createArt() {
  return {
    number: decal('number', 1024, 1024, null, raceNumber),
    porsche: decal('porsche', 1200, 120, null, porsche),
    shell: decal('shell', 648, 200, ivory, shell),
    goodyear: decal('goodyear', 560, 200, null, goodyear),
    bosch: decal('bosch', 624, 200, yellow, bosch),
    crest: decal('crest', 320, 400, null, crest),
    lemans: decal('lemans', 690, 200, null, lemans),
    borg: decal('borg', 530, 100, '#0068a6', borg),
  }
}
