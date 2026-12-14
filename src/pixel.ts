export type Point = readonly [number, number]
export function canvas(width: number, height: number) {
  const surface = document.createElement('canvas')
  surface.width = width
  surface.height = height
  return surface.getContext('2d')!
}

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function box(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

export function poly(ctx: CanvasRenderingContext2D, color: string, points: readonly Point[]) {
  ctx.fillStyle = color
  const top = Math.floor(Math.min(...points.map(p => p[1])))
  const bottom = Math.ceil(Math.max(...points.map(p => p[1])))
  for (let y = top; y < bottom; y++) {
    const intersections: number[] = []
    points.forEach(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % points.length]
      if ((y1 <= y + .5 && y2 > y + .5) || (y2 <= y + .5 && y1 > y + .5)) {
        intersections.push(x1 + (y + .5 - y1) * (x2 - x1) / (y2 - y1))
      }
    })
    intersections.sort((a, b) => a - b)
    for (let i = 0; i < intersections.length; i += 2) {
      const x = Math.ceil(intersections[i] - .5)
      ctx.fillRect(x, y, Math.ceil(intersections[i + 1] - .5) - x, 1)
    }
  }
}

export function oval(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number) {
  ctx.fillStyle = color
  for (let row = -Math.floor(ry); row <= ry; row++) {
    const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (row / ry) ** 2)))
    ctx.fillRect(Math.round(x - span), Math.round(y + row), 2 * span + 1, 1)
  }
}

export function stroke(ctx: CanvasRenderingContext2D, color: string, points: readonly Point[], width = 1) {
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1]
    const [xx, yy] = points[i]
    const steps = Math.max(Math.abs(xx - x), Math.abs(yy - y), 1)
    for (let t = 0; t <= steps; t++) box(ctx, color, x + (xx - x) * t / steps, y + (yy - y) * t / steps, width, width)
  }
}

export function contains(points: readonly Point[], x: number, y: number) {
  let inside = false
  points.forEach(([a, b], i) => {
    const [c, d] = points[(i + 1) % points.length]
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) inside = !inside
  })
  return inside
}
