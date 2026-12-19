// An optical interference figure drawn with overlapping, twisted wire contours.
const canvas = document.getElementById('optic');
function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.translate(w * .57, h * .52);
  const radius = Math.min(w * .31, h * .51);
  ctx.rotate(-.29);
  for (let line = 0; line < 108; line++) {
    const k = line / 107;
    ctx.beginPath();
    for (let step = 0; step <= 240; step++) {
      const t = step * Math.PI / 120;
      const phase = t + k * 1.5;
      const ripple = 1 + .16 * Math.sin(3 * phase - k) + .07 * Math.sin(5 * phase);
      const r = radius * (.34 + .62 * k) * ripple;
      const x = Math.cos(t) * r * 1.35 + Math.sin(k * 5) * radius * .14;
      const y = Math.sin(t) * r * .70 + Math.sin(phase * 2.0 + k) * radius * .15;
      if (step === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = k < .63 ? 'rgba(152,200,255,' + (.28 + k * .56) + ')' : 'rgba(203,255,105,' + (.45 + k * .35) + ')';
    ctx.lineWidth = .7;
    ctx.stroke();
  }
}
new ResizeObserver(draw).observe(canvas);
