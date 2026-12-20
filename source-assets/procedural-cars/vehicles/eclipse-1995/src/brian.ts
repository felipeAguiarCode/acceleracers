type Context = CanvasRenderingContext2D
type Ink = string | CanvasGradient

const LIME = '#93ef14'
const MIDNIGHT = '#071938'
const ELECTRIC = '#0084ed'
const ROYAL = '#0349bb'
const WHITE = '#f5faff'
const CHERRY = '#e71418'

function paint(c: Context, ink: Ink, path: string) {
  c.fillStyle = ink
  c.fill(new Path2D(path))
}

function metal(c: Context, top: number, bottom: number) {
  const brushed = c.createLinearGradient(0, top, 0, bottom)
  brushed.addColorStop(0, '#d7dfea')
  brushed.addColorStop(0.36, WHITE)
  brushed.addColorStop(0.58, '#91a0b0')
  brushed.addColorStop(0.73, '#bccadd')
  brushed.addColorStop(1, WHITE)
  return brushed
}

// The pattern is drawn on the car rather than in the local UV space of the
// door. The narrow bands can therefore continue over the panel shut lines.
function blades(c: Context) {
  const blue = c.createLinearGradient(50, 581, 125, 984)
  blue.addColorStop(0, '#0361d4')
  blue.addColorStop(0.4, '#006ee5')
  blue.addColorStop(0.72, '#064cc5')
  blue.addColorStop(1, '#113d9f')
  const alloy = metal(c, 455, 936)
  function ribbon(path: string, ink: Ink = blue, rim = 10) {
    const shape = new Path2D(path)
    c.lineJoin = 'round'
    c.lineWidth = rim + 5
    c.strokeStyle = MIDNIGHT
    c.stroke(shape)
    c.lineWidth = rim
    c.strokeStyle = alloy
    c.stroke(shape)
    c.fillStyle = ink
    c.fill(shape)
  }

  // Backswept fork. The two upper tips pass over the wheel arch.
  ribbon(
    'M-387 934 C-120 896 202 720 388 667 C716 575 890 630 1220 486 Q1441 398 1653 431 C1386 448 1259 573 999 602 Q790 632 681 682 Q458 789 157 829 Q-83 928 -387 934Z',
  )
  paint(
    c,
    ELECTRIC,
    'M-266 920 C148 803 216 689 673 618 Q1037 567 1285 470 C1127 575 857 599 645 641 Q351 687 91 824Z',
  )
  paint(
    c,
    MIDNIGHT,
    'M130 839 Q494 743 664 677 Q837 592 1113 569 C777 644 808 673 476 755 Q276 833 130 839Z',
  )
  paint(
    c,
    alloy,
    'M54 864 C220 777 419 704 682 662 Q827 622 983 595 C759 642 610 711 504 726 Q259 771 54 864Z',
  )
  paint(c, alloy, 'M841 608 C1121 566 1199 453 1536 424 Q1379 447 1327 492 Q1192 545 841 608Z')
  paint(c, WHITE, 'M984 578 C1209 517 1190 472 1445 437 Q1306 484 1242 501 Q1216 528 984 578Z')
  paint(c, WHITE, 'M124 831 C324 754 459 721 622 683 Q462 740 363 754Z')

  // Silver crescent and negative spaces in the blue crest.
  ribbon(
    'M-405 775 Q-229 784 136 611 C331 518 609 532 833 503 Q663 529 560 563 Q635 591 1104 445 Q891 567 716 581 C503 597 368 634 187 699 Q-116 805 -405 775Z',
    blue,
    8,
  )
  paint(
    c,
    alloy,
    'M-355 776 Q-80 746 115 643 C275 559 343 558 640 530 Q345 570 350 602 Q119 624 -23 732 Q-126 788 -355 776Z',
  )
  paint(c, WHITE, 'M-309 775 Q-85 744 183 617 Q-142 790 -309 775Z')
  paint(c, ROYAL, 'M150 676 Q364 578 661 572 Q346 614 150 676Z')
  paint(c, MIDNIGHT, 'M-291 785 Q69 752 234 679 L161 706 Q-94 794 -291 785Z')

  // A pair of interleaved hooks below the main streak.
  ribbon(
    'M-644 1012 C-316 992 29 954 262 858 Q479 795 687 720 L578 794 Q691 771 907 671 C781 791 639 829 490 846 Q287 869 191 926 L259 924 Q74 997 -644 1012Z',
    blue,
  )
  paint(c, alloy, 'M-480 1008 Q25 984 283 872 L479 827 Q96 988 -480 1008Z')
  paint(c, ELECTRIC, 'M137 924 Q370 814 584 765 Q279 873 137 924Z')
  paint(c, MIDNIGHT, 'M242 903 Q364 836 619 816 Q406 842 242 903Z')
  ribbon(
    'M163 1015 C287 1005 348 921 493 888 Q776 828 844 763 C820 816 781 860 736 869 L803 879 Q542 871 410 952 Q269 1020 163 1015Z',
    ROYAL,
    7,
  )
  paint(c, alloy, 'M278 992 Q397 892 691 856 Q468 894 278 992Z')
  paint(c, WHITE, 'M523 889 L738 837 Q648 877 523 889Z')
  ribbon('M-419 845 C-63 825 78 730 432 644 Q202 707 46 798 C-121 846 -248 862 -419 845Z', ROYAL, 7)
  paint(c, WHITE, 'M-311 848 Q-59 816 147 731 Q-36 820 -311 848Z')
  paint(c, MIDNIGHT, 'M-339 957 Q-23 929 154 856 L46 916 Q-146 954 -339 957Z')
  paint(c, WHITE, 'M-305 955 Q-45 936 108 877 L41 912 Q-143 951 -305 955Z')
}

function word(
  c: Context,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  ink: string,
  slant = 0.16,
  spacing = -3,
) {
  c.save()
  c.font = '900 100px Arial,sans-serif'
  const advances = Array.from(text, (ch) => c.measureText(ch).width + spacing)
  const width = advances.reduce((n, v) => n + v, 0) - spacing
  c.translate(x, y)
  c.transform(1, 0, -slant, 1, 0, 0)
  c.scale(w / width, h / 70)
  c.fillStyle = c.strokeStyle = ink
  c.lineWidth = h >= 45 ? 5 : h >= 28 ? 3.9 : 1.75
  c.lineJoin = 'round'
  let cursor = -width / 2
  Array.from(text, (ch, i) => {
    c.strokeText(ch, cursor, 35)
    c.fillText(ch, cursor, 35)
    cursor += advances[i]
  })
  c.restore()
}

function doorMarks(c: Context, x: number) {
  c.save()
  c.translate(x, 0)
  const black = '#10131a'
  // Each line has its own width and slant. The lettering reads forwards
  // on both sides even though the blue graphics are mirrored.
  word(c, 'APR', 0, 512, 149, 42, CHERRY, 0.31, -6)
  word(c, 'PERFORMANCE', 0, 545, 156, 12, black, 0.17, 5)
  word(c, 'NOS', -4, 588, 174, 51, CHERRY, 0.26, -10)
  paint(c, CHERRY, 'M37 559H107L85 580L88 569H35Z')
  word(c, 'NITROUS OXIDE SYSTEMS', 0, 625, 180, 11, black, 0.19, 0)
  word(c, 'sparco', 0, 656, 190, 39, black, 0.09, -6)
  for (let j = 0; j < 5; j++) {
    c.fillStyle = black
    c.save()
    c.translate(-97 + 8 * j, 707)
    c.transform(1, 0, -0.33, 1, 0, 0)
    c.fillRect(-3, -14, 3 + 0.6 * j, 28)
    c.restore()
  }
  word(c, 'ALPINE', 19, 707, 160, 29, black, 0.14, -1)
  word(c, 'GReddy', -1, 753, 192, 43, CHERRY, 0.17, -5)
  word(c, 'STILLEN', -40, 805, 112, 25, black, 0.23, -4)
  word(c, 'BRAKE', 58, 798, 79, 14, black, 0.21)
  word(c, 'PROS', 58, 815, 69, 14, CHERRY, 0.21)
  word(c, 'ROBOCAR', 0, 855, 192, 33, CHERRY, 0.25, -4)
  word(c, 'MOTORSPORTS', 0, 883, 184, 14, black, 0.21, 7)
  word(c, 'MODERN IMAGE', 0, 925, 195, 26, black, 0.2, -6)
  word(c, 'S I G N W O R K S', 0, 947, 157, 12, black, 0.18)
  c.restore()
}

export function brianSide(c: CanvasRenderingContext2D, s: number): void {
  c.save()
  c.fillStyle = LIME
  c.fillRect(-2560, 0, 5120, 1280)
  c.save()
  c.scale(s, 1)
  blades(c)
  c.restore()
  doorMarks(c, -573 * s)
  c.save()
  c.translate(-1222 * s, 546)
  c.rotate(-0.052 * s)
  word(c, 'TOYO TIRES', 0, 0, 534, 56, CHERRY, 0.17, -6)
  c.restore()
  word(c, 'AXIS', 1727 * s, 687, 188, 44, CHERRY, 0.21, -4)
  word(c, 'W H E E L S', 1727 * s, 724, 170, 18, MIDNIGHT, 0.13)
  word(c, 'EUROLITE', -1738 * s, 869, 184, 41, CHERRY, 0.19, -3)
  word(c, 'ROBOCAR', -238, 1115, 594, 53, CHERRY, 0.27, -5)
  word(c, 'MOTORSPORTS', 308, 1115, 460, 36, CHERRY, 0.18, 2)
  c.restore()
}
