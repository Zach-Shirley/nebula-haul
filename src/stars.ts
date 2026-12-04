// Full-screen drifting starfield. warp(true) streaks the stars for travel.
interface Star { x: number; y: number; z: number; tw: number }

export function startStars(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!;
  let w = 0, h = 0, dpr = 1, speed = 0.02, target = 0.02;
  const stars: Star[] = [];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);
  for (let i = 0; i < 260; i++) stars.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), tw: Math.random() * 6.28 });
  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    speed += (target - speed) * Math.min(1, dt * 3);
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, scale = Math.max(w, h) * 0.6;
    for (const s of stars) {
      const pz = s.z;
      s.z -= speed * dt * (reduce ? 0.2 : 1);
      if (s.z <= 0.02) { s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; s.z = 1; continue; }
      const x = cx + (s.x / s.z) * scale * 0.5, y = cy + (s.y / s.z) * scale * 0.5;
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) { s.z = 1; continue; }
      s.tw += dt * 2;
      const b = Math.min(1, (1 - s.z) * 1.3) * (0.75 + 0.25 * Math.sin(s.tw));
      const r = Math.max(0.4, (1 - s.z) * 2.2);
      if (speed > 0.15) {
        const px = cx + (s.x / pz) * scale * 0.5, py = cy + (s.y / pz) * scale * 0.5;
        g.strokeStyle = `rgba(180,220,255,${b})`; g.lineWidth = r;
        g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
      } else {
        g.fillStyle = `rgba(${200 + 55 * s.z | 0},${215 + 40 * (1 - s.z) | 0},255,${b})`;
        g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { warp(on: boolean) { target = on ? 1.6 : 0.02; } };
}
