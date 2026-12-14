import { measure, unpack } from './analysis.mjs';

const limbs = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24], [23, 25], [24, 26],
  [25, 27], [26, 28], [27, 29], [28, 30], [29, 31], [30, 32], [27, 31], [28, 32],
];

export function atTime(frames, time) {
  let low = 0, high = frames.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (frames[mid].time <= time + 0.0005) low = mid + 1;
    else high = mid;
  }
  return frames[low - 1]?.data;
}

function traceAngle(ctx, { joints: [a, b, c], value }, w, h, unit) {
  const start = Math.atan2(a.y - b.y, a.x - b.x);
  const stop = Math.atan2(c.y - b.y, c.x - b.x);
  const radius = Math.min(Math.hypot(a.x - b.x, a.y - b.y) * .42,
    Math.hypot(c.x - b.x, c.y - b.y) * .42, 36 * unit);
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.arc(b.x, b.y, radius, start, stop, Math.sin(stop - start) < 0);
  ctx.fillStyle = '#c0f95f4a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x, b.y, radius, start, stop, Math.sin(stop - start) < 0);
  ctx.lineWidth = 1.8 * unit;
  ctx.stroke();

  // Position the reading outside the torso and inside the visible video area.
  const sign = b.x > w / 2 ? 1 : -1;
  const x = Math.max(34 * unit, Math.min(w - 34 * unit, b.x + sign * 98 * unit));
  const roomAbove = b.y - 61 * unit;
  const y = roomAbove >= (w < 550 ? 55 : 72) ? roomAbove : b.y + 60 * unit;
  ctx.beginPath();
  ctx.setLineDash([4 * unit, 3 * unit]);
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(x - sign * 44 * unit, y);
  ctx.lineTo(x, y);
  ctx.lineWidth = 1.3 * unit;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - 29 * unit, y - 16 * unit, 58 * unit, 32 * unit, 8 * unit);
  else ctx.rect(x - 29 * unit, y - 16 * unit, 58 * unit, 32 * unit);
  ctx.fillStyle = '#c0f95f';
  ctx.fill();
  ctx.fillStyle = '#141a0e';
  ctx.font = 'bold ' + 18 * unit + 'px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(Math.round(value) + '°', x, y + unit);
}

export function draw(canvas, video, data, type, side) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const density = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(w * density) || canvas.height !== Math.round(h * density)) {
    canvas.width = Math.round(w * density);
    canvas.height = Math.round(h * density);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (!data || !video.videoWidth) return;
  const fit = getComputedStyle(video).objectFit === 'cover' ? Math.max : Math.min;
  const scale = fit(w / video.videoWidth, h / video.videoHeight);
  const width = scale * video.videoWidth, height = scale * video.videoHeight;
  const points = unpack(data, width, height);
  for (const point of points) {
    point.x += (w - width) / 2;
    point.y += (h - height) / 2;
  }
  const unit = Math.max(.65, Math.min(w / 700, h / 380, 1.45));
  ctx.save();
  ctx.beginPath();
  ctx.rect((w - width) / 2, (h - height) / 2, width, height);
  ctx.clip();
  ctx.strokeStyle = '#bcff51';
  ctx.lineWidth = 2.8 * unit;
  ctx.shadowColor = '#162500b0';
  ctx.shadowBlur = 5;
  ctx.beginPath();
  const nodes = new Set();
  for (const [i, j] of limbs) {
    const a = points[i], b = points[j];
    if (!a.inFrame || !b.inFrame || a.visibility < .45 || b.visibility < .45) continue;
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    nodes.add(a);
    nodes.add(b);
  }
  ctx.stroke();

  ctx.lineWidth = 1.8 * unit;
  ctx.fillStyle = '#fff';
  for (const p of nodes) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  const reading = measure(points, type, side);
  if (reading) {
    ctx.save();
    ctx.strokeStyle = '#bcff51';
    traceAngle(ctx, reading, w, h, unit);
    ctx.restore();
  }
}
