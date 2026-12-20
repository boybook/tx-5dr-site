<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import type { GlobeScene } from '../../../../src/globe/createGlobeScene';

const props = defineProps<{
  flatLabel: string;
  globeLabel: string;
}>();

const container = ref<HTMLDivElement | null>(null);
const ready = ref(false);
const failed = ref(false);
const view = ref<'globe' | 'flat'>('globe');

let scene: GlobeScene | null = null;
let stopSignals: (() => void) | null = null;
let cleanup: Array<() => void> = [];

/** Desktop puts the globe beside the text; a phone puts it below. */
function layoutFor(width: number, height: number) {
  const wide = width >= 1024;
  return {
    offset: (wide ? [width * 0.22, height * 0.04] : [0, height * 0.24]) as [number, number],
    altitude: wide ? 1.75 : 2.5,
  };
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

function setView(next: 'globe' | 'flat') {
  view.value = next;
  scene?.setView(next);
}

onMounted(async () => {
  const element = container.value;
  if (!element || !supportsWebGL()) {
    failed.value = true;
    return;
  }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startedAt = performance.now();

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
        console.info(`[HeroGlobe] ready in ${Math.round(performance.now() - startedAt)} ms`);
      },
    });
    scene.resize(width, height);
    // Spike: `?globe-debug` hands the globe to the console for measurements.
    if (new URLSearchParams(window.location.search).has('globe-debug')) {
      (window as unknown as { __txGlobe?: unknown }).__txGlobe = scene.globe;
    }
    scene.pointOfView({ lat: 24, lng: homeLongitude(), altitude: layout.altitude });
    stopSignals = playDemoSignals((arcs, rings) => scene?.setFlights(arcs, rings));

    const resizeObserver = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (w <= 0 || h <= 0) return;
      scene?.resize(Math.floor(w), Math.floor(h));
      scene?.setOffset(layoutFor(w, h).offset);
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
    failed.value = true;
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
  <div class="tx-hero-globe absolute inset-0" :class="{ 'is-ready': ready, 'is-failed': failed }">
    <div ref="container" class="tx-hero-globe-canvas absolute inset-0" />
    <div
      v-if="ready"
      class="absolute bottom-5 right-5 z-20 flex gap-1 rounded-full border border-white/10 bg-slate-950/70 p-1 backdrop-blur-md"
    >
      <button
        v-for="option in (['globe', 'flat'] as const)"
        :key="option"
        type="button"
        :aria-pressed="view === option"
        class="rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
        :class="view === option ? 'bg-white/15 text-white' : 'text-slate-300/80 hover:text-white'"
        @click="setView(option)"
      >
        {{ option === 'globe' ? props.globeLabel : props.flatLabel }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.tx-hero-globe-canvas {
  opacity: 0;
  transition: opacity 1.2s ease;
}

.tx-hero-globe.is-ready .tx-hero-globe-canvas {
  opacity: 1;
}
</style>
