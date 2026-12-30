/** Soft-edged, lightly shaded paint for the hand-drawn canvas artwork. */
export function paintShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  cornerRatio = 0.16,
): void {
  if (width <= 0 || height <= 0) return;
  const radius = Math.min(4.2, Math.min(width, height) * cornerRatio);
  const left = Math.max(0, x);
  const top = Math.max(0, y);
  const right = Math.min(ctx.canvas.width, x + width);
  const bottom = Math.min(ctx.canvas.height, y + height);
  const visibleWidth = right - left;
  const visibleHeight = bottom - top;
  if (visibleWidth <= 0 || visibleHeight <= 0) return;

  ctx.beginPath();
  if (radius > 0.35) ctx.roundRect(x, y, width, height, radius);
  else ctx.rect(x, y, width, height);
  ctx.fillStyle = color;
  ctx.fill();

  if (width < 7 || height < 7 || color.startsWith('rgba(')) return;
  const shade = ctx.createLinearGradient(x, y, x, y + height);
  shade.addColorStop(0, 'rgba(255,255,255,0.08)');
  shade.addColorStop(0.48, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(28,20,28,0.10)');
  ctx.fillStyle = shade;
  ctx.fill();
}

export function paintEllipse(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  color: string,
  outline?: string | null,
): void {
  if (radiusX <= 0 || radiusY <= 0) return;
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
  const shade = ctx.createLinearGradient(centerX - radiusX, centerY - radiusY, centerX + radiusX, centerY + radiusY);
  shade.addColorStop(0, 'rgba(255,255,255,.2)');
  shade.addColorStop(0.48, color);
  shade.addColorStop(1, 'rgba(28,20,28,.2)');
  ctx.fillStyle = shade;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
}

export function paintGroundShadow(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  opacity = 0.36,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
  const shade = ctx.createRadialGradient(centerX, centerY, radiusY * 0.18, centerX, centerY, radiusX);
  shade.addColorStop(0, `rgba(22, 20, 23, ${opacity})`);
  shade.addColorStop(0.72, `rgba(22, 20, 23, ${opacity * 0.58})`);
  shade.addColorStop(1, 'rgba(22, 20, 23, 0)');
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.restore();
}
