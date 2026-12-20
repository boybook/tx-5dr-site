<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import type { SupportedLocale } from '../../../../src/i18n';

const props = defineProps<{
  locale: SupportedLocale;
  t: (key: string) => string;
}>();

const shot = computed(() => withBase(`/home/ft8-${props.locale === 'zh-CN' ? 'zh' : 'en'}-night.webp`));

// The screenshot fades in with the scroll: hidden while its top is below the
// fold, fully shown once its top has climbed to 40% of the viewport.
const figure = ref<HTMLElement | null>(null);
const FULL_AT = 0.4;
let frame = 0;

function update() {
  frame = 0;
  const element = figure.value;
  if (!element) return;
  const viewport = window.innerHeight;
  const top = element.getBoundingClientRect().top;
  const progress = Math.min(1, Math.max(0, (viewport - top) / (viewport * (1 - FULL_AT))));
  element.style.setProperty('--shot-p', progress.toFixed(3));
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(update);
}

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  update();
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', schedule);
  window.removeEventListener('resize', schedule);
  cancelAnimationFrame(frame);
});
</script>

<template>
  <section id="product" class="tx-showcase scroll-mt-8">
    <div class="tx-container">
      <figure ref="figure" class="tx-shot">
        <img :src="shot" :alt="t('showcase.alt')" width="1800" height="1232" decoding="async">
      </figure>
      <div class="tx-showcase-head mt-[clamp(2rem,5vw,3.5rem)]">
        <div class="tx-reveal">
          <span class="tx-kicker">{{ t('showcase.kicker') }}</span>
          <h2 class="tx-section-title">{{ t('showcase.title') }}</h2>
        </div>
        <p class="tx-section-body tx-reveal" style="--i: 1">{{ t('showcase.body') }}</p>
      </div>
    </div>
  </section>
</template>
