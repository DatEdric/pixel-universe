import './style.css';

const canvas = document.querySelector('#universe');
const context = canvas.getContext('2d', { alpha: false, desynchronized: true });
const backgroundCanvas = document.createElement('canvas');
const backgroundContext = backgroundCanvas.getContext('2d');
const speedInput = document.querySelector('#gravity');
const densityInput = document.querySelector('#particle-count');
const trailInput = document.querySelector('#trail-length');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const galaxy = {
  width: 0,
  height: 0,
  pixelRatio: 1,
  centerX: 0,
  centerY: 0,
  scale: 1,
  zoom: 1,
  targetZoom: 1,
  particles: [],
  backgroundStars: [],
  speed: Number(speedInput.value),
  density: Number(densityInput.value),
  trails: Number(trailInput.value),
  elapsed: 0,
  formation: 0,
  pulse: 0,
  paused: false,
  dragging: false,
  moved: false,
  pointerX: 0,
  pointerY: 0,
  lastFrame: 0,
  lastStats: 0,
  frameCount: 0,
  frameTime: 0,
  fps: 60
};

const palette = [
  { hue: 32, saturation: 94, lightness: 87 },
  { hue: 43, saturation: 100, lightness: 91 },
  { hue: 295, saturation: 73, lightness: 80 },
  { hue: 320, saturation: 78, lightness: 82 },
  { hue: 254, saturation: 79, lightness: 84 },
  { hue: 208, saturation: 80, lightness: 85 }
];

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function makeParticle() {
  const core = Math.random() < 0.24;
  const radius = core
    ? Math.pow(Math.random(), 1.8) * 0.28
    : 0.08 + Math.pow(Math.random(), 1.45) * 0.92;
  const colorIndex = core && Math.random() > 0.38
    ? Math.floor(Math.random() * 2)
    : 2 + Math.floor(Math.random() * (palette.length - 2));
  const color = palette[colorIndex];
  const randomAngle = Math.random() * Math.PI * 2;

  return {
    radius,
    randomAngle,
    orbitSpeed: 0.012 + 0.035 / Math.sqrt(radius + 0.1),
    color: `hsl(${color.hue} ${color.saturation}% ${color.lightness}%)`,
    alpha: core ? randomBetween(0.28, 0.9) : randomBetween(0.17, 0.76),
    size: core && Math.random() > 0.6
      ? randomBetween(1.1, 1.9)
      : Math.random() > 0.97 ? randomBetween(1.2, 1.8) : randomBetween(0.55, 1.3),
    phase: Math.random() * Math.PI * 2,
    core
  };
}

function createGalaxy(count) {
  galaxy.particles = Array.from({ length: count }, makeParticle);
  galaxy.density = count;
  updateStats();
}

function createBackgroundStars() {
  const count = Math.min(12000, Math.round(galaxy.width * galaxy.height / 120));
  galaxy.backgroundStars = Array.from({ length: count }, () => ({
    x: Math.random() * galaxy.width,
    y: Math.random() * galaxy.height,
    size: Math.random() > 0.97 ? randomBetween(1, 1.7) : randomBetween(0.3, 0.9),
    alpha: randomBetween(0.12, 0.58),
    phase: Math.random() * Math.PI * 2,
    blue: Math.random() > 0.85
  }));

  backgroundCanvas.width = Math.round(galaxy.width * galaxy.pixelRatio);
  backgroundCanvas.height = Math.round(galaxy.height * galaxy.pixelRatio);
  backgroundContext.setTransform(galaxy.pixelRatio, 0, 0, galaxy.pixelRatio, 0, 0);
  backgroundContext.clearRect(0, 0, galaxy.width, galaxy.height);
  for (const star of galaxy.backgroundStars) {
    backgroundContext.fillStyle = star.blue
      ? `rgba(178, 191, 255, ${star.alpha})`
      : `rgba(222, 222, 238, ${star.alpha})`;
    backgroundContext.fillRect(star.x, star.y, star.size, star.size);
  }
}

function resize() {
  const bounds = canvas.getBoundingClientRect();
  galaxy.width = Math.max(1, bounds.width);
  galaxy.height = Math.max(1, bounds.height);
  galaxy.pixelRatio = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 620 ? 1 : 1.35);
  canvas.width = Math.round(galaxy.width * galaxy.pixelRatio);
  canvas.height = Math.round(galaxy.height * galaxy.pixelRatio);
  context.setTransform(galaxy.pixelRatio, 0, 0, galaxy.pixelRatio, 0, 0);
  galaxy.scale = Math.min(galaxy.width, galaxy.height);
  if (!galaxy.dragging) {
    galaxy.centerX = galaxy.width * 0.51;
    galaxy.centerY = galaxy.height * 0.52;
  }
  createBackgroundStars();
  context.fillStyle = '#05050b';
  context.fillRect(0, 0, galaxy.width, galaxy.height);
}

function getDiskRadius() {
  return galaxy.width <= 620
    ? galaxy.width * 0.88 * galaxy.zoom
    : Math.min(galaxy.width, galaxy.height) * 0.56 * galaxy.zoom;
}

function getDiskFlattening() {
  return galaxy.width <= 620 ? 0.3 : 0.42;
}

function drawBackground(time) {
  context.globalCompositeOperation = 'source-over';
  const trailFade = galaxy.trails === 0 ? 1 : Math.max(0.045, 0.3 - galaxy.trails * 0.0025);
  context.fillStyle = `rgba(5, 5, 11, ${trailFade})`;
  context.fillRect(0, 0, galaxy.width, galaxy.height);

  const backdrop = context.createRadialGradient(
    galaxy.centerX, galaxy.centerY, galaxy.scale * 0.04,
    galaxy.centerX, galaxy.centerY, galaxy.scale * 0.72
  );
  backdrop.addColorStop(0, 'rgba(107, 54, 100, 0.09)');
  backdrop.addColorStop(0.36, 'rgba(47, 33, 76, 0.075)');
  backdrop.addColorStop(0.74, 'rgba(15, 23, 45, 0.035)');
  backdrop.addColorStop(1, 'rgba(5, 5, 11, 0)');
  context.fillStyle = backdrop;
  context.fillRect(galaxy.centerX - galaxy.scale * 0.72, galaxy.centerY - galaxy.scale * 0.72, galaxy.scale * 1.44, galaxy.scale * 1.44);

  context.globalAlpha = 0.9;
  context.drawImage(backgroundCanvas, 0, 0, galaxy.width, galaxy.height);
  context.globalAlpha = 1;
}

function drawGalaxyHaze() {
  const radius = getDiskRadius() * 1.08;
  context.save();
  context.translate(galaxy.centerX, galaxy.centerY);
  context.scale(1, getDiskFlattening());

  const glow = context.createRadialGradient(0, 0, radius * 0.03, 0, 0, radius);
  glow.addColorStop(0, 'rgba(255, 247, 220, 0.56)');
  glow.addColorStop(0.08, 'rgba(255, 221, 193, 0.37)');
  glow.addColorStop(0.21, 'rgba(239, 157, 199, 0.17)');
  glow.addColorStop(0.47, 'rgba(160, 105, 190, 0.09)');
  glow.addColorStop(0.72, 'rgba(92, 116, 189, 0.035)');
  glow.addColorStop(1, 'rgba(52, 48, 108, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawStars(time) {
  const galaxyRadius = getDiskRadius();
  const flattening = getDiskFlattening();
  context.globalCompositeOperation = 'screen';

  for (const particle of galaxy.particles) {
    const angle = particle.randomAngle + galaxy.elapsed * particle.orbitSpeed * galaxy.speed;
    const radius = particle.radius * galaxyRadius;
    const x = galaxy.centerX + Math.cos(angle) * radius;
    const y = galaxy.centerY + Math.sin(angle) * radius * flattening;
    const radialGlow = 1 - Math.min(1, particle.radius);
      const sparkle = galaxy.trails / 100;
    const shimmer = 1 - sparkle * 0.18 + sparkle * 0.18 * Math.sin(galaxy.elapsed * 1.7 + particle.phase);
    const alpha = particle.alpha * shimmer * (0.62 + radialGlow * 0.38);
    const spiralDensity = 0.84 + 0.16 * Math.cos(2 * (angle - particle.radius * 2.6));
    context.fillStyle = particle.color;
    context.globalAlpha = alpha * spiralDensity;
    context.fillRect(x, y, particle.size, particle.size);

    if (particle.size > 2.05) {
      context.globalAlpha = alpha * 0.24;
      context.beginPath();
      context.arc(x, y, particle.size * 2.1, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
}

function drawCore() {
  const coreRadius = galaxy.scale * 0.09 * galaxy.zoom;
  context.save();
  context.translate(galaxy.centerX, galaxy.centerY);
  context.scale(1, getDiskFlattening());

  const coreGlow = context.createRadialGradient(0, 0, coreRadius * 0.02, 0, 0, coreRadius * 3.8);
  coreGlow.addColorStop(0, 'rgba(255, 252, 237, 0.98)');
  coreGlow.addColorStop(0.08, 'rgba(255, 242, 216, 0.84)');
  coreGlow.addColorStop(0.2, 'rgba(255, 218, 202, 0.54)');
  coreGlow.addColorStop(0.42, 'rgba(247, 174, 218, 0.22)');
  coreGlow.addColorStop(0.72, 'rgba(177, 115, 205, 0.07)');
  coreGlow.addColorStop(1, 'rgba(122, 91, 179, 0)');
  context.fillStyle = coreGlow;
  context.beginPath();
  context.arc(0, 0, coreRadius * 3.8, 0, Math.PI * 2);
  context.fill();

  const brightCenter = context.createRadialGradient(-coreRadius * 0.12, -coreRadius * 0.12, 0, 0, 0, coreRadius);
  brightCenter.addColorStop(0, 'rgba(255, 255, 244, 0.96)');
  brightCenter.addColorStop(0.28, 'rgba(255, 246, 224, 0.82)');
  brightCenter.addColorStop(0.6, 'rgba(255, 224, 214, 0.4)');
  brightCenter.addColorStop(1, 'rgba(242, 170, 214, 0)');
  context.fillStyle = brightCenter;
  context.beginPath();
  context.arc(0, 0, coreRadius, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawPulse() {
  if (galaxy.pulse <= 0) return;
  const progress = 1 - galaxy.pulse;
  const radius = (0.08 + progress * 0.85) * galaxy.scale * galaxy.zoom;
  context.save();
  context.translate(galaxy.centerX, galaxy.centerY);
  context.scale(1, getDiskFlattening());
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.strokeStyle = `rgba(245, 196, 230, ${galaxy.pulse * 0.32})`;
  context.lineWidth = 1;
  context.shadowColor = '#d9a1f0';
  context.shadowBlur = 12;
  context.stroke();
  context.restore();
}

function draw(time) {
  drawBackground(time);
  drawGalaxyHaze();
  drawStars(time);
  drawCore();
  drawPulse();
}

function formatElapsed(seconds) {
  const total = Math.floor(seconds);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function updateStats() {
  document.querySelector('#active-count').textContent = galaxy.particles.length.toLocaleString('vi-VN');
  document.querySelector('#core-brightness').textContent = `${Math.round(70 + galaxy.formation * 30)}%`;
  document.querySelector('#elapsed-time').textContent = formatElapsed(galaxy.elapsed);
  const brightness = Math.round(14 + galaxy.formation * 84);
  document.querySelector('#mass-value').textContent = `${brightness}%`;
  document.querySelector('#mass-fill').style.width = `${brightness}%`;
}

function updateRange(input) {
  const min = Number(input.min);
  const max = Number(input.max);
  const value = Number(input.value);
  input.style.setProperty('--range-progress', `${((value - min) / (max - min)) * 100}%`);
}

function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove('is-visible'), 2200);
}

function triggerPulse() {
  galaxy.pulse = 1;
  showToast('Sóng xoắn lan qua các nhánh thiên hà.');
}

function animate(timestamp = 0) {
  const delta = galaxy.lastFrame ? Math.min((timestamp - galaxy.lastFrame) / 1000, 0.05) : 0;
  galaxy.lastFrame = timestamp;
  galaxy.frameCount += 1;
  galaxy.frameTime += delta;
  galaxy.zoom += (galaxy.targetZoom - galaxy.zoom) * 0.12;

  if (!galaxy.paused) {
    galaxy.elapsed += delta;
    galaxy.formation = 1 - Math.exp(-galaxy.elapsed / 4.2);
    galaxy.pulse = Math.max(0, galaxy.pulse - delta * 0.48);
  }

  if (galaxy.frameTime >= 0.5) {
    galaxy.fps = Math.round(galaxy.frameCount / galaxy.frameTime);
    document.querySelector('#fps-readout').textContent = `${galaxy.fps} FPS`;
    galaxy.frameCount = 0;
    galaxy.frameTime = 0;
  }

  draw(timestamp);
  if (timestamp - galaxy.lastStats > 180) {
    updateStats();
    galaxy.lastStats = timestamp;
  }
  requestAnimationFrame(animate);
}

speedInput.addEventListener('input', () => {
  galaxy.speed = Number(speedInput.value);
  document.querySelector('#gravity-value').textContent = `${galaxy.speed.toFixed(1)}×`;
  updateRange(speedInput);
});

densityInput.addEventListener('input', () => {
  galaxy.density = Number(densityInput.value);
  document.querySelector('#particle-value').textContent = galaxy.density.toLocaleString('vi-VN');
  updateRange(densityInput);
});

densityInput.addEventListener('change', () => {
  createGalaxy(galaxy.density);
});

trailInput.addEventListener('input', () => {
  galaxy.trails = Number(trailInput.value);
  document.querySelector('#trail-value').textContent = `${galaxy.trails}%`;
  updateRange(trailInput);
});

document.querySelector('#pulse-button').addEventListener('click', triggerPulse);
document.querySelector('#pause-button').addEventListener('click', (event) => {
  galaxy.paused = !galaxy.paused;
  event.currentTarget.classList.toggle('is-paused', galaxy.paused);
  event.currentTarget.setAttribute('aria-label', galaxy.paused ? 'Tiếp tục mô phỏng' : 'Tạm dừng mô phỏng');
  event.currentTarget.querySelector('.pause-icon').textContent = galaxy.paused ? '▶' : 'Ⅱ';
  showToast(galaxy.paused ? 'Thiên hà tạm dừng.' : 'Thiên hà tiếp tục chuyển động.');
});

document.querySelector('#reset-button').addEventListener('click', () => {
  galaxy.elapsed = 0;
  galaxy.formation = 0;
  galaxy.pulse = 0;
  galaxy.zoom = 1;
  galaxy.targetZoom = 1;
  galaxy.paused = false;
  galaxy.centerX = galaxy.width * 0.51;
  galaxy.centerY = galaxy.height * 0.52;
  const pauseButton = document.querySelector('#pause-button');
  pauseButton.classList.remove('is-paused');
  pauseButton.querySelector('.pause-icon').textContent = 'Ⅱ';
  pauseButton.setAttribute('aria-label', 'Tạm dừng mô phỏng');
  createGalaxy(Number(densityInput.value));
  context.fillStyle = '#05050b';
  context.fillRect(0, 0, galaxy.width, galaxy.height);
  showToast('Thiên hà bắt đầu hình thành.');
});

canvas.addEventListener('pointerdown', (event) => {
  const bounds = canvas.getBoundingClientRect();
  const x = event.clientX - bounds.left;
  const y = event.clientY - bounds.top;
  const coreRadius = galaxy.scale * 0.09 * galaxy.zoom;
  if (Math.hypot(x - galaxy.centerX, (y - galaxy.centerY) / 0.68) < coreRadius * 1.8) {
    galaxy.dragging = true;
    galaxy.moved = false;
    canvas.setPointerCapture(event.pointerId);
  } else {
    triggerPulse();
  }
  galaxy.pointerX = x;
  galaxy.pointerY = y;
});

canvas.addEventListener('pointermove', (event) => {
  if (!galaxy.dragging) return;
  const bounds = canvas.getBoundingClientRect();
  const x = event.clientX - bounds.left;
  const y = event.clientY - bounds.top;
  if (Math.abs(x - galaxy.pointerX) + Math.abs(y - galaxy.pointerY) > 1) galaxy.moved = true;
  galaxy.centerX = x;
  galaxy.centerY = y;
  galaxy.pointerX = x;
  galaxy.pointerY = y;
});

canvas.addEventListener('pointerup', () => {
  if (galaxy.dragging && galaxy.moved) showToast('Tâm thiên hà đã được di chuyển.');
  galaxy.dragging = false;
});
canvas.addEventListener('pointercancel', () => { galaxy.dragging = false; });
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  galaxy.targetZoom = Math.max(0.55, Math.min(1.9, galaxy.targetZoom + (event.deltaY < 0 ? 0.08 : -0.08)));
}, { passive: false });

document.addEventListener('keydown', (event) => {
  if (event.code === 'Space' && !['INPUT', 'BUTTON'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    document.querySelector('#pause-button').click();
  }
  if (event.key.toLowerCase() === 'r' && document.activeElement.tagName !== 'INPUT') {
    document.querySelector('#reset-button').click();
  }
  if (event.key === 'Escape') {
    closePanel('control-panel', 'controls-toggle');
    closePanel('data-panel', 'data-toggle');
  }
});

function setPanelOpen(panelId, triggerId, open) {
  const panel = document.querySelector(`#${panelId}`);
  const trigger = document.querySelector(`#${triggerId}`);
  panel.classList.toggle('is-hidden', !open);
  trigger.setAttribute('aria-expanded', String(open));
}

function closePanel(panelId, triggerId) {
  setPanelOpen(panelId, triggerId, false);
}

document.querySelector('#controls-toggle').addEventListener('click', () => {
  const panel = document.querySelector('#control-panel');
  setPanelOpen('control-panel', 'controls-toggle', panel.classList.contains('is-hidden'));
});
document.querySelector('#data-toggle').addEventListener('click', () => {
  const panel = document.querySelector('#data-panel');
  setPanelOpen('data-panel', 'data-toggle', panel.classList.contains('is-hidden'));
});
document.querySelector('#close-controls').addEventListener('click', () => closePanel('control-panel', 'controls-toggle'));
document.querySelector('#close-data').addEventListener('click', () => closePanel('data-panel', 'data-toggle'));

if (reducedMotion) {
  galaxy.trails = 0;
  trailInput.value = '0';
  document.querySelector('#trail-value').textContent = '0%';
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(canvas);
window.addEventListener('beforeunload', () => resizeObserver.disconnect());

if (window.matchMedia('(max-width: 620px)').matches) {
  closePanel('control-panel', 'controls-toggle');
  closePanel('data-panel', 'data-toggle');
}

resize();
updateRange(speedInput);
updateRange(densityInput);
updateRange(trailInput);
createGalaxy(galaxy.density);
animate();
