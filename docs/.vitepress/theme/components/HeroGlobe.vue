<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import type { GlobeScene } from '../../../../src/globe/createGlobeScene';

const emit = defineEmits<{ ready: [] }>();

const container = ref<HTMLDivElement | null>(null);
const labels = ref<HTMLDivElement | null>(null);
const ready = ref(false);

let scene: GlobeScene | null = null;
let stopSignals: (() => void) | null = null;
let cleanup: Array<() => void> = [];

/**
 * Desktop puts the globe beside the text. Tablets and phones fill the stage with
 * a large globe that rises behind the text, its crown under the headline.
 */
function layoutFor(width: number, height: number) {
  if (width >= 1024) {
    return { bucket: 'wide', offset: [width * 0.2, height * 0.05] as [number, number], altitude: 1.7 };
  }
  if (width >= 640) {
    return { bucket: 'tablet', offset: [0, height * 0.16] as [number, number], altitude: 2.1 };
  }
  return { bucket: 'phone', offset: [0, height * 0.2] as [number, number], altitude: 3.1 };
}

/** Face the visitor's side of the world, from the clock alone. */
function homeLongitude(): number {
  const lng = -new Date().getTimezoneOffset() / 4;
  return ((lng + 540) % 360) - 180;
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

onMounted(async () => {
  const element = container.value;
  if (!element || !supportsWebGL()) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    // three.js and the layers load after the page is up; the text never waits for them.
    const [{ createGlobeScene }, { playDemoSignals }] = await Promise.all([
      import('../../../../src/globe/createGlobeScene'),
      import('../../../../src/globe/demoSignals'),
    ]);
    if (!container.value) return;

    const { clientWidth: width, clientHeight: height } = element;
    const layout = layoutFor(width, height);
    scene = createGlobeScene(element, {
      base: withBase('/'),
      rotate: !reducedMotion,
      offset: layout.offset,
      onReady: () => {
        ready.value = true;
        emit('ready');
      },
    });
    scene.resize(width, height);
    scene.setLabelContainer(labels.value);
    // Dev builds only: lets a hidden preview pane force a frame for screenshots.
    if (import.meta.env.DEV) (window as unknown as { __txGlobe?: GlobeScene }).__txGlobe = scene;
    scene.pointOfView({ lat: 24, lng: homeLongitude(), altitude: layout.altitude });
    stopSignals = playDemoSignals(({ arcs, rings, markers }) => {
      scene?.setFlights(arcs, rings);
      scene?.setMarkers(markers);
    });

    let lastBucket = layout.bucket;
    const resizeObserver = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (w <= 0 || h <= 0) return;
      const next = layoutFor(w, h);
      scene?.resize(Math.floor(w), Math.floor(h));
      scene?.setOffset(next.offset);
      if (next.bucket !== lastBucket) {
        lastBucket = next.bucket;
        scene?.pointOfView({ altitude: next.altitude }, 600);
      }
    });
    resizeObserver.observe(element);
    cleanup.push(() => resizeObserver.disconnect());

    // Off screen or in a hidden tab the globe stops drawing.
    let onScreen = true;
    const refresh = () => scene?.setActive(onScreen && !document.hidden);
    const intersection = new IntersectionObserver((entries) => {
      onScreen = entries.some(entry => entry.isIntersecting);
      refresh();
    });
    intersection.observe(element);
    document.addEventListener('visibilitychange', refresh);
    cleanup.push(() => {
      intersection.disconnect();
      document.removeEventListener('visibilitychange', refresh);
    });
  } catch (error) {
    console.warn('[HeroGlobe] failed to start', error);
  }
});

onBeforeUnmount(() => {
  stopSignals?.();
  cleanup.forEach(run => run());
  cleanup = [];
  scene?.dispose();
  scene = null;
});
</script>

<template>
  <div class="tx-hero-globe-canvas absolute inset-0" :class="{ 'is-ready': ready }">
    <div ref="container" class="absolute inset-0" />
    <div ref="labels" aria-hidden="true" class="tx-globe-labels" />
  </div>
</template>

<style scoped>
.tx-hero-globe-canvas {
  opacity: 0;
  transition: opacity 1.6s ease;
}

.tx-hero-globe-canvas.is-ready {
  opacity: 1;
}

.tx-globe-labels {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
}

/* Callsign beside a station worth calling, as the client draws it (packages/web index.css). */
.tx-globe-labels :deep(.globe-marker-label) {
  position: absolute;
  left: 0;
  top: 0;
  white-space: nowrap;
  font: 600 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.02em;
  text-shadow: 0 0 3px rgba(2, 6, 23, 0.95), 0 0 8px rgba(2, 6, 23, 0.8);
  will-change: transform;
}

.tx-globe-labels :deep(.globe-marker-label)::after {
  content: attr(data-text);
  position: absolute;
  inset: 0;
  color: transparent;
  text-shadow: none;
  background: linear-gradient(110deg, transparent 38%, rgba(255, 255, 255, 0.95) 50%, transparent 62%);
  background-size: 300% 100%;
  background-position: 100% 0;
  -webkit-background-clip: text;
  background-clip: text;
  opacity: 0;
  pointer-events: none;
}

.tx-globe-labels :deep(.globe-marker-label[data-sheen])::after {
  animation: globe-label-sheen 0.55s ease-in-out var(--sheen-delay, 0s) 1 both;
}

@keyframes globe-label-sheen {
  0% { background-position: 100% 0; opacity: 1; }
  85% { opacity: 1; }
  100% { background-position: 0 0; opacity: 0; }
}
</style>
