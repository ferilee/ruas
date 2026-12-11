<template>
  <canvas ref="canvas" class="hexagon-background" aria-hidden="true"></canvas>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  buildHexagonCells,
  hexagonGlow,
  hexagonRadius,
  type HexagonCell,
} from '@/lib/hexagon-background';

// Latar heksagon menyala untuk halaman login: sel di dekat kursor menyala
// lalu memudar pelan sehingga ada jejak cahayanya, klik di latar mengirim
// gelombang, dan tanpa kursor (HP) cahayanya bergerak sendiri. Canvas-nya
// transparan dan tidak menerima klik, jadi gradasi serta lingkaran lembut
// halaman tetap terlihat dan formulir tidak pernah terhalang. Warna
// mengikuti identitas RUAS: biru logo dengan aksen ungu sesekali.

const props = defineProps<{ theme: 'light' | 'dark' }>();

const PALETTES = {
  light: { main: '23,96,220', accent: '109,40,217', stroke: '16,38,94', reach: 175, strength: 0.38, ambient: 0.03 },
  dark: { main: '120,170,255', accent: '167,139,250', stroke: '160,190,255', reach: 195, strength: 0.7, ambient: 0.045 },
} as const;

const canvas = ref<HTMLCanvasElement | null>(null);

let ctx: CanvasRenderingContext2D | null = null;
let width = 0;
let height = 0;
let cells: HexagonCell[] = [];
let pulses: Array<{ x: number; y: number; t0: number }> = [];
let pointer: { x: number; y: number } | null = null;
let smooth = { x: 220, y: 160 };
let time = 0;
let last = 0;
let raf = 0;
let reducedMotion = false;
let resizeObserver: ResizeObserver | null = null;

function resize() {
  const el = canvas.value;
  if (!el || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = el.clientWidth;
  height = el.clientHeight;
  el.width = Math.round(width * dpr);
  el.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cells = buildHexagonCells(width, height);
  if (reducedMotion) draw(0);
}

function hexPath(x: number, y: number, r: number) {
  if (!ctx) return;
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const angle = (Math.PI / 180) * (60 * k - 30);
    const vx = x + r * Math.cos(angle);
    const vy = y + r * Math.sin(angle);
    if (k === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

function draw(dt: number) {
  if (!ctx || width === 0) return;
  const palette = PALETTES[props.theme];
  if (!reducedMotion) time += dt;

  const target = pointer ?? {
    x: width / 2 + Math.cos(time * 0.5) * width * 0.3,
    y: height / 2 + Math.sin(time * 0.72) * height * 0.28,
  };
  const ease = dt > 0 ? 1 - Math.pow(0.002, dt) : 1;
  smooth.x += (target.x - smooth.x) * ease;
  smooth.y += (target.y - smooth.y) * ease;

  ctx.clearRect(0, 0, width, height);
  pulses = pulses.filter((p) => (time - p.t0) * 360 < Math.max(width, height) + 120);
  const decay = Math.pow(0.14, dt); // jejak cahaya memudar dalam ~1 detik
  const radius = hexagonRadius(width);

  for (const cell of cells) {
    if (!reducedMotion) {
      const distance = Math.hypot(cell.x - smooth.x, cell.y - smooth.y);
      cell.glow = Math.max(cell.glow * decay, hexagonGlow(distance, palette.reach));
      for (const pulse of pulses) {
        const pulseDistance = Math.hypot(cell.x - pulse.x, cell.y - pulse.y);
        const ring = Math.exp(-Math.pow(pulseDistance - (time - pulse.t0) * 360, 2) / (2 * 38 * 38));
        cell.glow = Math.max(cell.glow, ring * 0.95);
      }
    }
    const ambient = reducedMotion ? 0 : Math.max(0, Math.sin(time * 1.1 + cell.phase)) * palette.ambient;
    const alpha = Math.min(1, cell.glow + ambient);
    hexPath(cell.x, cell.y, radius - 2 + cell.glow * 1.6);
    if (alpha > 0.015) {
      ctx.fillStyle = `rgba(${cell.accent ? palette.accent : palette.main},${(alpha * palette.strength * cell.fade).toFixed(3)})`;
      if (props.theme === 'dark' && cell.glow > 0.35) {
        ctx.shadowBlur = 16 * cell.glow;
        ctx.shadowColor = `rgba(${cell.accent ? palette.accent : palette.main},0.9)`;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.strokeStyle = `rgba(${palette.stroke},${((0.1 + cell.glow * 0.38) * cell.fade).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function frame(now: number) {
  raf = requestAnimationFrame(frame);
  if (document.hidden) {
    last = now;
    return;
  }
  const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60);
  last = now;
  draw(dt);
}

function toCanvasPoint(event: PointerEvent) {
  const rect = canvas.value?.getBoundingClientRect();
  return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null;
}

function handleMove(event: PointerEvent) {
  pointer = toCanvasPoint(event);
}

function handleLeave() {
  pointer = null;
}

function handleDown(event: PointerEvent) {
  // Gelombang hanya dari latar; klik di formulir dan kontrol tidak ikut bermain.
  if (event.target instanceof Element && event.target.closest('form, input, button, a, select, textarea, label')) return;
  const point = toCanvasPoint(event);
  if (point) pulses.push({ ...point, t0: time });
}

onMounted(() => {
  const el = canvas.value;
  if (!el) return;
  try {
    ctx = el.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return;
  reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  resize();
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(el);
  } else {
    window.addEventListener('resize', resize);
  }
  if (reducedMotion) return; // pola heksagon diam saja
  window.addEventListener('pointermove', handleMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', handleLeave);
  window.addEventListener('pointerdown', handleDown, { passive: true });
  last = performance.now();
  raf = requestAnimationFrame(frame);
});

watch(
  () => props.theme,
  () => {
    if (reducedMotion) draw(0);
  },
);

onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  resizeObserver?.disconnect();
  window.removeEventListener('resize', resize);
  window.removeEventListener('pointermove', handleMove);
  document.documentElement.removeEventListener('pointerleave', handleLeave);
  window.removeEventListener('pointerdown', handleDown);
});
</script>

<style scoped>
.hexagon-background {
  position: absolute;
  inset: 0;
  z-index: 0;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
