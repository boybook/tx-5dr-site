<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';

defineProps<{
  t: (key: string) => string;
}>();

/**
 * Geometry of docs/public/home/ft8-waterfall.webp (scripts/render-ft8-waterfall.mjs):
 * a real 14.074 MHz recording, 8 slots, 80 ms per row, newest row first.
 */
const WATERFALL = { seconds: 120, hop: 0.08, rows: 1500, bins: 461 };
const ROW_PX = 2;
const BOTTOM_GAP_PX = 96;

/** Each highlight carries an FT8 free-text tag (13 characters at most). */
const main = [
  { key: 'remote', tag: 'REMOTE OPS' },
  { key: 'multi', tag: 'MULTI OP' },
  { key: 'log', tag: 'LOG SYNC' },
];
const more = [
  { key: 'map', tag: 'GLOBE MAP' },
  { key: 'sdr', tag: 'SDR RX' },
  { key: 'stable', tag: '24/7' },
  { key: 'radios', tag: 'HAMLIB TCI' },
  { key: 'plugins', tag: 'PLUGIN' },
];
const axis = [200, 700, 1200, 1700, 2200, 2700];
const FT8_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+-./?';

const section = ref<HTMLElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const head = ref<HTMLElement | null>(null);
const axisRow = ref<HTMLElement | null>(null);
const mainItems = ref<HTMLElement[]>([]);
const ready = ref(false);
const utc = ref('--:--:--');
const ringDelay = ref('0s');
const markers = ref<{ left: number; top: number; height: number }[]>([]);
const decoded = ref(new Set<string>());
const tags = ref<Record<string, string>>(Object.fromEntries([...main, ...more].map(item => [item.key, item.tag])));

let image: HTMLImageElement | null = null;
let visibleRows = 0;
let lastTop = -1;
let raf = 0;
let running = false;
let clockTimer = 0;
const timers: number[] = [];
let resizeObserver: ResizeObserver | null = null;
let bandObserver: IntersectionObserver | null = null;
let itemObserver: IntersectionObserver | null = null;
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function tickClock() {
  const now = new Date();
  utc.value = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`;
  ringDelay.value = `-${((now.getTime() / 1000) % 15).toFixed(2)}s`;
}

function layout() {
  const band = section.value;
  const element = canvas.value;
  if (!band || !element) return;
  // stop short of the section edge; the fade below covers the last rows
  visibleRows = Math.ceil(Math.max(0, band.offsetHeight - BOTTOM_GAP_PX) / ROW_PX) + 2;
  element.width = WATERFALL.bins;
  element.height = visibleRows;
  element.style.height = `${visibleRows * ROW_PX}px`;
  lastTop = -1;
  draw();

  const box = band.getBoundingClientRect();
  const top = (axisRow.value?.getBoundingClientRect().bottom ?? box.top) - box.top + 12;
  const kicker = head.value?.firstElementChild?.getBoundingClientRect().top ?? box.top;
  const bottom = kicker - box.top - 36;
  markers.value = mainItems.value.map(item => ({
    left: item.getBoundingClientRect().left - box.left,
    top,
    height: Math.max(48, bottom - top),
  }));
}

/** The loop runs on the UTC clock, so slot edges land on :00, :15, :30 and :45. */
function draw() {
  const element = canvas.value;
  const context = element?.getContext('2d');
  if (!element || !context || !image?.complete || !image.naturalWidth) return;
  const progress = ((Date.now() / 1000) % WATERFALL.seconds) / WATERFALL.hop;
  const top = Math.floor(progress);
  if (top !== lastTop) {
    lastTop = top;
    let source = WATERFALL.rows - 1 - top;
    let y = 0;
    while (y < visibleRows) {
      const count = Math.min(visibleRows - y, WATERFALL.rows - source);
      context.drawImage(image, 0, source, WATERFALL.bins, count, 0, y, WATERFALL.bins, count);
      y += count;
      source = 0;
    }
  }
  element.style.transform = reduceMotion() ? '' : `translateY(${(progress - top - 1) * ROW_PX}px)`;
}

function frame() {
  draw();
  raf = running ? requestAnimationFrame(frame) : 0;
}

function setRunning(next: boolean) {
  running = next && !reduceMotion();
  if (running && !raf) raf = requestAnimationFrame(frame);
}

function decode(key: string, tag: string, delay: number) {
  timers.push(window.setTimeout(() => {
    decoded.value = new Set(decoded.value).add(key);
    if (reduceMotion()) return;
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      const settled = step / 2;
      tags.value = {
        ...tags.value,
        [key]: [...tag].map((char, index) => (char === ' ' || index < settled ? char : FT8_CHARS[Math.floor(Math.random() * FT8_CHARS.length)])).join(''),
      };
      if (settled >= tag.length) {
        window.clearInterval(timer);
        tags.value = { ...tags.value, [key]: tag };
      }
    }, 28);
    timers.push(timer);
  }, delay));
}

onMounted(() => {
  const band = section.value;
  if (!band) return;
  ready.value = true;
  tickClock();
  clockTimer = window.setInterval(tickClock, 1000);

  image = new Image();
  image.decoding = 'async';
  image.addEventListener('load', () => {
    lastTop = -1;
    draw();
  });
  image.src = withBase('/home/ft8-waterfall.webp');

  resizeObserver = new ResizeObserver(layout);
  resizeObserver.observe(band);
  layout();

  bandObserver = new IntersectionObserver(([entry]) => setRunning(Boolean(entry?.isIntersecting)));
  bandObserver.observe(band);

  const all = [...main, ...more];
  itemObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const element = entry.target as HTMLElement;
      const item = all.find(candidate => candidate.key === element.dataset.key);
      if (item) decode(item.key, item.tag, Number(element.dataset.order ?? 0) * 90);
      itemObserver?.unobserve(element);
    }
  }, { rootMargin: '0px 0px -12% 0px' });
  band.querySelectorAll('[data-key]').forEach(node => itemObserver?.observe(node));
});

onBeforeUnmount(() => {
  running = false;
  if (raf) cancelAnimationFrame(raf);
  window.clearInterval(clockTimer);
  timers.forEach(timer => window.clearTimeout(timer));
  resizeObserver?.disconnect();
  bandObserver?.disconnect();
  itemObserver?.disconnect();
});
</script>

<template>
  <section ref="section" class="tx-band" :class="{ 'is-ready': ready }" aria-labelledby="tx-band-title">
    <canvas ref="canvas" class="tx-band-canvas" aria-hidden="true" />
    <div class="tx-band-markers" aria-hidden="true">
      <span
        v-for="(marker, index) in markers"
        :key="index"
        class="tx-band-rx"
        :class="{ 'is-on': decoded.has(main[index]!.key) }"
        :style="{ left: `${marker.left}px`, top: `${marker.top}px`, height: `${marker.height}px` }"
      ><b>RX</b></span>
    </div>

    <div class="tx-container">
      <div ref="axisRow" class="tx-band-axis" aria-hidden="true">
        <span v-for="hz in axis" :key="hz">{{ hz }}<template v-if="hz === axis[axis.length - 1]"> Hz</template></span>
      </div>
      <div class="tx-band-status" aria-hidden="true">
        <span class="tx-band-live">RX</span>
        <span>
          <svg class="tx-band-ring" viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="6.5" />
            <circle cx="8" cy="8" r="6.5" :style="{ animationDelay: ringDelay }" />
          </svg>
          UTC <b>{{ utc }}</b>
        </span>
        <span>14.074 MHz</span>
        <span>FT8</span>
      </div>

      <div ref="head" class="tx-band-head">
        <span class="tx-kicker">{{ t('features.kicker') }}</span>
        <h2 id="tx-band-title" class="tx-section-title">{{ t('features.title') }}</h2>
        <p class="tx-section-body">{{ t('features.lead') }}</p>
      </div>

      <div class="tx-band-main">
        <div
          v-for="(item, index) in main"
          :key="item.key"
          ref="mainItems"
          class="tx-dec"
          :class="{ 'is-in': decoded.has(item.key) }"
          :data-key="item.key"
          :data-order="index"
        >
          <span class="tx-dec-tag"><b>{{ tags[item.key] }}</b><i>{{ pad(index + 1) }}</i></span>
          <h3>{{ t(`features.${item.key}Title`) }}</h3>
          <p>{{ t(`features.${item.key}Body`) }}</p>
        </div>
      </div>

      <div class="tx-band-more">
        <div
          v-for="(item, index) in more"
          :key="item.key"
          class="tx-dec"
          :class="{ 'is-in': decoded.has(item.key) }"
          :data-key="item.key"
          :data-order="index"
        >
          <span class="tx-dec-tag"><b>{{ tags[item.key] }}</b><i>{{ pad(index + main.length + 1) }}</i></span>
          <h3>{{ t(`features.${item.key}Title`) }}</h3>
          <p>{{ t(`features.${item.key}Body`) }}</p>
        </div>
      </div>

      <p class="tx-band-source">{{ t('features.source') }}</p>
    </div>
  </section>
</template>
