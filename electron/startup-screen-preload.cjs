const { ipcRenderer } = require("electron");

const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const overlap = a.radius + b.radius - distance;
  if (overlap <= 0 || !distance) return;

  const nx = dx / distance, ny = dy / distance;
  const share = b.radius / (a.radius + b.radius);
  a.x -= overlap * nx * share;
  a.y -= overlap * ny * share;
  b.x += overlap * nx * (1 - share);
  b.y += overlap * ny * (1 - share);

  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return;
  const impulse = 1.92 * closing;
  a.vx -= impulse * nx * share;
  a.vy -= impulse * ny * share;
  b.vx += impulse * nx * (1 - share);
  b.vy += impulse * ny * (1 - share);
  if (closing > 5) {
    a.impact = b.impact = Math.min(.055, closing * .0016);
    a.angle = b.angle = Math.atan2(ny, nx);
  }
}

function advance(ball, dt) {
  const { radius } = ball;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.impact *= Math.exp(-dt * 9);

  const dx = ball.x - clamp(ball.x, 340, 560);
  const dy = ball.y - clamp(ball.y, 212, 358);
  const distance = Math.hypot(dx, dy);
  if (distance < radius && distance > 0) {
    const nx = dx / distance, ny = dy / distance;
    ball.x += nx * (radius - distance);
    ball.y += ny * (radius - distance);
    const speed = Math.min(0, ball.vx * nx + ball.vy * ny);
    ball.vx -= 2 * nx * speed;
    ball.vy -= 2 * ny * speed;
  }
  const x = clamp(ball.x, radius + 5, 895 - radius);
  const y = clamp(ball.y, radius + 5, 555 - radius);
  if (x !== ball.x) ball.vx *= -1;
  if (y !== ball.y) ball.vy *= -1;
  ball.x = x;
  ball.y = y;
}

function driftBubbles() {
  const balls = Array.from(document.querySelectorAll(".bubble"), (node) => ({
    node, film: node.querySelector(".film"),
    x: Number(node.dataset.x), y: Number(node.dataset.y),
    vx: Number(node.dataset.vx), vy: Number(node.dataset.vy),
    radius: Number(node.dataset.radius), impact: 0, angle: 0,
  }));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame, last;
  function tick(now) {
    const dt = last === undefined ? 0 : Math.min(.04, (now - last) / 1000);
    last = now;
    for (const ball of balls) advance(ball, dt);
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) collide(balls[i], balls[j]);
    }
    for (const ball of balls) {
      ball.node.style.transform = `translate3d(${(ball.x - ball.radius) / 9}vw,${(ball.y - ball.radius) / 5.6}vh,0)`;
      ball.film.style.transform = ball.impact < .001 ? "" :
        `rotate(${ball.angle}rad) scale(${1 - ball.impact},${1 + ball.impact}) rotate(${-ball.angle}rad)`;
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = undefined;
    if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(tick);
  }
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => cancelAnimationFrame(frame), { once: true });
  sync();
}

window.addEventListener("DOMContentLoaded", () => {
  document.querySelector("button").addEventListener("click", () => ipcRenderer.send("startup-screen:close"));
  driftBubbles();
}, { once: true });
