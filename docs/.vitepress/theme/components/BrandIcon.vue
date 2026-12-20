<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { withBase } from 'vitepress';

/**
 * The TX-5DR app icon, drawn the way the talk deck draws it: the three layers of
 * the macOS Icon Composer file (Earth, red TX glass, silver 5DR glass) on the dark
 * squircle, with a specular light catching the glass bevels. With `lit` the light
 * sweeps across once the icon comes into view, then drifts slowly; while a mouse
 * moves on the page the light follows it, and the icon tilts with it.
 */
const props = withDefaults(defineProps<{
  /** Side in pixels; CSS on a parent may override it. */
  size: number;
  lit?: boolean;
}>(), { lit: false });

/** icon.json: layer images in points, scale 0.66, translation from the canvas centre */
const LAYERS = {
  earth: { src: '/brand/earth.webp', w: 1568, h: 1132, t: [0, 144.1] },
  tx: { src: '/brand/tx.webp', w: 834, h: 666, t: [-61.8, -226.9] },
  dr: { src: '/brand/5dr.webp', w: 984, h: 580, t: [-13.6, 214.52] },
} as const;
const SCALE = 0.66;

function place(layer: { w: number; h: number; t: readonly number[] }) {
  const width = layer.w * SCALE;
  const height = layer.h * SCALE;
  return { x: 512 + layer.t[0] - width / 2, y: 512 + layer.t[1] - height / 2, width, height };
}

/** Apple's icon shape: continuous corners, radius 22.5 % of the side, smoothing 0.6. */
const SQUIRCLE = (() => {
  const size = 1024;
  const R = size * 0.225;
  const smoothing = 0.6;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const p = Math.min((1 + smoothing) * R, size / 2);
  const arcMeasure = 90 * (1 - smoothing);
  const arc = Math.sin(rad(arcMeasure / 2)) * R * Math.SQRT2;
  const alpha = (90 - arcMeasure) / 2;
  const p3p4 = R * Math.tan(rad(alpha / 2));
  const beta = 45 * smoothing;
  const c = p3p4 * Math.cos(rad(beta));
  const d = c * Math.tan(rad(beta));
  const b = (p - arc - c - d) / 3;
  const a = 2 * b;
  const f = (v: number) => v.toFixed(2);
  const A = `a ${f(R)} ${f(R)} 0 0 1`;
  return [
    `M ${f(size - p)} 0`,
    `c ${f(a)} 0 ${f(a + b)} 0 ${f(a + b + c)} ${f(d)}`,
    `${A} ${f(arc)} ${f(arc)}`,
    `c ${f(d)} ${f(c)} ${f(d)} ${f(b + c)} ${f(d)} ${f(a + b + c)}`,
    `L ${size} ${f(size - p)}`,
    `c 0 ${f(a)} 0 ${f(a + b)} ${f(-d)} ${f(a + b + c)}`,
    `${A} ${f(-arc)} ${f(arc)}`,
    `c ${f(-c)} ${f(d)} ${f(-(b + c))} ${f(d)} ${f(-(a + b + c))} ${f(d)}`,
    `L ${f(p)} ${size}`,
    `c ${f(-a)} 0 ${f(-(a + b))} 0 ${f(-(a + b + c))} ${f(-d)}`,
    `${A} ${f(-arc)} ${f(-arc)}`,
    `c ${f(-d)} ${f(-c)} ${f(-d)} ${f(-(b + c))} ${f(-d)} ${f(-(a + b + c))}`,
    `L 0 ${f(p)}`,
    `c 0 ${f(-a)} 0 ${f(-(a + b))} ${f(d)} ${f(-(a + b + c))}`,
    `${A} ${f(arc)} ${f(-arc)}`,
    `c ${f(c)} ${f(-d)} ${f(b + c)} ${f(-d)} ${f(a + b + c)} ${f(-d)}`,
    'Z',
  ].join(' ');
})();

const uid = useId();
const id = (name: string) => `tx-icon-${uid}-${name}`;
const url = (name: string) => `url(#${id(name)})`;

const earth = place(LAYERS.earth);
const tx = place(LAYERS.tx);
const dr = place(LAYERS.dr);
const src = (path: string) => withBase(path);
const tilt = (deg: number) => Math.max(-7, Math.min(7, deg)).toFixed(2);

/** Where the light rests when nothing moves it, in icon points. */
const REST = { x: 640, y: -240 };
const light = ref({ ...REST });
const root = ref<HTMLElement | null>(null);

// The deck's light path: in from the upper left, across, settling above; then a slow drift.
const SWEEP_MS = 5200;
const SWEEP_X = [-520, 180, 1250, 640];
const SWEEP_Y = [-420, -120, -60, -240];
const SWEEP_T = [0, 0.45, 0.8, 1];
const DRIFT_MS = 9000;

function ease(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function sweepAt(t: number, keys: number[]) {
  for (let i = 1; i < SWEEP_T.length; i += 1) {
    if (t <= SWEEP_T[i]) {
      const local = (t - SWEEP_T[i - 1]) / (SWEEP_T[i] - SWEEP_T[i - 1]);
      return keys[i - 1] + (keys[i] - keys[i - 1]) * ease(local);
    }
  }
  return keys[keys.length - 1];
}

/**
 * When the mouse leads, the light stays on a ring outside the plate, on the
 * mouse's side: never in front of the glass, where it would wash the letters
 * out, and always low enough to rake across the bevels. Radii in icon points.
 */
const RING = { near: 840, far: 1120 };
/** The mouse leads the light for this long after it last moved, then the drift takes over again. */
const POINTER_HOLD_MS = 2600;
/** Share of the remaining angle and distance the light covers each frame. */
const FOLLOW = 0.09;
const CENTRE = 512;

let frame = 0;
let started = 0;
let visible = false;
let observer: IntersectionObserver | null = null;
let pointer: { x: number; y: number; at: number } | null = null;

/** The mouse seen from the icon centre: its direction, and a distance eased so a far mouse still keeps the light close. */
function pointerTarget(clientX: number, clientY: number) {
  const box = root.value?.getBoundingClientRect();
  if (!box || box.width === 0) return null;
  const dx = (clientX - (box.left + box.width / 2)) / box.width;
  const dy = (clientY - (box.top + box.height / 2)) / box.height;
  const away = Math.hypot(dx, dy);
  // A mouse right on the icon lights it from above.
  const angle = away > 0.05 ? Math.atan2(dy, dx) : -Math.PI / 2;
  const radius = RING.near + (RING.far - RING.near) * Math.tanh(away / 2);
  return { x: CENTRE + radius * Math.cos(angle), y: CENTRE + radius * Math.sin(angle) };
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerType === 'touch') return;
  const target = pointerTarget(event.clientX, event.clientY);
  if (target) pointer = { ...target, at: performance.now() };
}

function autoTarget(elapsed: number) {
  if (elapsed < SWEEP_MS) {
    const t = elapsed / SWEEP_MS;
    return { x: sweepAt(t, SWEEP_X), y: sweepAt(t, SWEEP_Y) };
  }
  const phase = ((elapsed - SWEEP_MS) % DRIFT_MS) / DRIFT_MS;
  return { x: REST.x - 130 * (1 - Math.cos(phase * Math.PI * 2)), y: REST.y };
}

/**
 * Moves the light part of the way to the target around the icon centre, not in a
 * straight line, so crossing from one side to the other never passes in front.
 */
function approach(current: { x: number; y: number }, target: { x: number; y: number }) {
  const from = { a: Math.atan2(current.y - CENTRE, current.x - CENTRE), r: Math.hypot(current.x - CENTRE, current.y - CENTRE) };
  const to = { a: Math.atan2(target.y - CENTRE, target.x - CENTRE), r: Math.hypot(target.x - CENTRE, target.y - CENTRE) };
  let turn = to.a - from.a;
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  const angle = from.a + turn * FOLLOW;
  const radius = from.r + (to.r - from.r) * FOLLOW;
  return { x: CENTRE + radius * Math.cos(angle), y: CENTRE + radius * Math.sin(angle) };
}

function tick(now: number) {
  if (!started) started = now;
  const following = pointer && now - pointer.at < POINTER_HOLD_MS;
  const target = following ? pointer! : autoTarget(now - started);
  light.value = approach(light.value, target);
  frame = visible ? requestAnimationFrame(tick) : 0;
}

onMounted(() => {
  if (!props.lit || !root.value) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !frame) frame = requestAnimationFrame(tick);
  }, { threshold: 0.2 });
  observer.observe(root.value);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
});

onBeforeUnmount(() => {
  observer?.disconnect();
  cancelAnimationFrame(frame);
  window.removeEventListener('pointermove', onPointerMove);
});
</script>

<template>
  <span
    ref="root"
    class="tx-brand-icon"
    :style="{
      width: `${size}px`,
      height: `${size}px`,
      transform: lit ? `perspective(1600px) rotateX(${tilt(((light.y + 200) / 1024) * -6)}deg) rotateY(${tilt(((light.x - 512) / 1024) * 9)}deg)` : undefined,
    }"
    aria-hidden="true"
  >
    <svg viewBox="-60 -60 1144 1144">
      <defs>
        <clipPath :id="id('clip')"><path :d="SQUIRCLE" /></clipPath>
        <linearGradient :id="id('bg')" x1="0" y1="0" x2="0" y2="0.7">
          <stop offset="0" stop-color="#191919" />
          <stop offset="1" stop-color="#262626" />
        </linearGradient>
        <radialGradient :id="id('sheen')" gradientUnits="userSpaceOnUse" :cx="light.x" :cy="Math.max(light.y, -200)" r="760">
          <stop offset="0" stop-color="#ffffff" stop-opacity="0.2" />
          <stop offset="0.55" stop-color="#ffffff" stop-opacity="0.04" />
          <stop offset="1" stop-color="#ffffff" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="id('rim')" gradientUnits="userSpaceOnUse" :x1="light.x" :y1="light.y" :x2="1024 - light.x" :y2="1024 - light.y">
          <stop offset="0" stop-color="#ffffff" stop-opacity="0.7" />
          <stop offset="0.35" stop-color="#ffffff" stop-opacity="0.12" />
          <stop offset="0.7" stop-color="#ffffff" stop-opacity="0.04" />
          <stop offset="1" stop-color="#ffffff" stop-opacity="0.22" />
        </linearGradient>
        <mask :id="id('dr-mask')" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
          <image :href="src(LAYERS.dr.src)" v-bind="dr" preserveAspectRatio="none" />
        </mask>
        <linearGradient :id="id('dr-fill')" gradientUnits="userSpaceOnUse" x1="0" :y1="dr.y" x2="0" :y2="dr.y + dr.height">
          <stop offset="0.18" stop-color="#ffffff" stop-opacity="0.96" />
          <stop offset="0.85" stop-color="#b9bcc2" stop-opacity="0.88" />
        </linearGradient>
        <filter :id="id('glass')" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="bevel" />
          <feSpecularLighting in="bevel" surfaceScale="9" specularConstant="1.25" specularExponent="26" lighting-color="#ffffff" result="spec">
            <fePointLight :x="light.x" :y="light.y" z="520" />
          </feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
          <feComposite in="SourceGraphic" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.85" k4="0" result="lit" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="16" result="sh" />
          <feOffset in="sh" dy="14" result="shOff" />
          <feComponentTransfer in="shOff" result="shadow">
            <feFuncA type="linear" slope="0.5" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="lit" />
          </feMerge>
        </filter>
      </defs>

      <path v-if="lit" :d="SQUIRCLE" transform="translate(0 26)" fill="#000" opacity="0.55" style="filter: blur(26px)" />
      <g :clip-path="url('clip')">
        <rect width="1024" height="1024" :fill="url('bg')" />
        <image :href="src(LAYERS.earth.src)" v-bind="earth" preserveAspectRatio="none" />
        <rect width="1024" height="1024" :fill="url('sheen')" />
        <image :href="src(LAYERS.tx.src)" v-bind="tx" preserveAspectRatio="none" :filter="url('glass')" />
        <g :filter="url('glass')">
          <rect v-bind="dr" :fill="url('dr-fill')" :mask="url('dr-mask')" />
        </g>
      </g>
      <path :d="SQUIRCLE" fill="none" :stroke="url('rim')" stroke-width="5" />
    </svg>
  </span>
</template>

<style scoped>
.tx-brand-icon {
  display: inline-block;
  flex: none;
  will-change: transform;
}

/* The artwork runs 60 points past the plate on every side for the glass shadow. */
.tx-brand-icon svg {
  display: block;
  width: 111.72%;
  height: 111.72%;
  margin: -5.86%;
  overflow: visible;
}
</style>
