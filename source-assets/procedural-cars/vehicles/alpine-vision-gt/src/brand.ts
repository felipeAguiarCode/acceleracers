type Ctx = CanvasRenderingContext2D
export function logo(c: Ctx, x: number, y: number, width: number, color: string) {
  c.save()
  c.translate(x - width / 2, y - 0.36 * width)
  c.scale(width / 100, width / 100)
  c.fillStyle = color
  c.fill(
    new Path2D(
      'M16 69 L71 3 L82 3 L80 42 L100 39 L98 47 L80 51 L79 69 L64 69 L65 53 L41 58 L31 69 Z M49 45 L66 42 L68 20 Z M2 63 L18 42 L31 42 L25 51 L36 49 L27 60 Z',
    ),
    'evenodd',
  )
  c.restore()
}
export function wordmark(c: Ctx, x: number, y: number, width: number, color: string) {
  c.save()
  c.translate(x - width / 2, y - 0.05 * width)
  c.scale(width / 100, width / 100)
  c.fillStyle = color
  c.fill(
    new Path2D(
      'M0 10L6 0H9L15 10H11.8L10.6 8H4.1L3 10Z M5.25 6H9.49L7.4 2.3Z M20 0H22.8V8H31V10H20Z M37 10V0H46Q50.5 0 50.5 3.4T46 6.8H39.9V10Z M39.9 2V4.7H45.9Q47.7 4.7 47.7 3.4T45.9 2Z M57 0H60V10H57Z M67 10V0H70L78.5 6.5V0H81.3V10H78.6L69.8 3V10Z M88.2 0H100V2H91V3.98H99V6H91V8H100V10H88.2Z',
    ),
    'evenodd',
  )
  c.restore()
}
