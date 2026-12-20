<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import type { SupportedLocale } from '../../../../src/i18n';
import type { DetectedSystem, NormalizedAsset } from '../../../../src/lib/types';
import DownloadButton from './DownloadButton.vue';
import HeroGlobe from './HeroGlobe.vue';
import HomeHeader from './HomeHeader.vue';

defineProps<{
  locale: SupportedLocale;
  loading: boolean;
  primary: NormalizedAsset | null;
  alternates: NormalizedAsset[];
  downloadLabel: string;
  repoUrl: string;
  getArchLabel: (arch: string) => string;
  getPackageLabel: (packageType: string) => string;
  getPlatformLabel: (platform: DetectedSystem['platform']) => string;
  t: (key: string, vars?: Record<string, string>) => string;
}>();

const stage = ref<HTMLElement | null>(null);
const globe = ref<InstanceType<typeof HeroGlobe> | null>(null);
const globeReady = ref(false);
const view = ref<'globe' | 'flat'>('globe');

function setView(next: 'globe' | 'flat') {
  view.value = next;
  globe.value?.setView(next);
}

// As the page scrolls the stage away, the text lifts and the globe sinks and dims.
let frame = 0;
function onScroll() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const element = stage.value;
    if (!element) return;
    const progress = Math.min(1, Math.max(0, window.scrollY / element.offsetHeight));
    element.style.setProperty('--p', progress.toFixed(3));
  });
}

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll);
  cancelAnimationFrame(frame);
});
</script>

<template>
  <section ref="stage" class="tx-stage">
    <div class="tx-stage-globe">
      <HeroGlobe ref="globe" @ready="globeReady = true" />
    </div>

    <HomeHeader :locale="locale" :t="t" />

    <div class="tx-stage-content">
      <div class="tx-container">
        <div class="tx-stage-copy">
          <span class="tx-eyebrow"><span class="tx-signal-dot" />{{ t('hero.eyebrow') }}</span>
          <h1 class="tx-hero-title">{{ t('hero.title') }}</h1>
          <p class="tx-hero-lead">{{ t('hero.lead') }}</p>
          <div class="tx-hero-actions">
            <DownloadButton
              :primary="primary"
              :alternates="alternates"
              :label="downloadLabel"
              :get-arch-label="getArchLabel"
              :get-package-label="getPackageLabel"
              :get-platform-label="getPlatformLabel"
              :t="t"
            />
            <a :href="withBase('/guide/')" class="tx-button tx-button-ghost">{{ t('hero.guide') }}</a>
            <a :href="repoUrl" target="_blank" rel="noreferrer" class="tx-button tx-button-ghost" :aria-label="t('hero.github')" :title="t('hero.github')">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d="M12 2C6.48 2 2 6.59 2 12.24c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-1.04-.01-1.89-2.78.62-3.37-1.21-3.37-1.21-.46-1.19-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .08 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.85.09-.67.35-1.12.63-1.37-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.03 1.03-2.74-.1-.26-.45-1.31.1-2.73 0 0 .84-.27 2.75 1.05A9.32 9.32 0 0 1 12 6.84a9.3 9.3 0 0 1 2.5.35c1.9-1.32 2.74-1.05 2.74-1.05.55 1.42.2 2.47.1 2.73.64.71 1.03 1.62 1.03 2.74 0 3.95-2.35 4.81-4.59 5.07.36.32.69.94.69 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.25 10.25 0 0 0 22 12.24C22 6.59 17.52 2 12 2Z" />
              </svg>
              <span class="sm:hidden">{{ t('hero.github') }}</span>
            </a>
          </div>
          <p v-if="loading" class="tx-hero-loading">{{ t('hero.loading') }}</p>
        </div>
      </div>
    </div>

    <div class="tx-container tx-stage-footer">
      <p class="tx-demo-note">{{ t('hero.demoNote') }}</p>
      <div class="tx-view-toggle" :style="{ visibility: globeReady ? 'visible' : 'hidden' }">
        <button type="button" :aria-pressed="view === 'globe'" @click="setView('globe')">{{ t('hero.viewGlobe') }}</button>
        <button type="button" :aria-pressed="view === 'flat'" @click="setView('flat')">{{ t('hero.viewFlat') }}</button>
      </div>
    </div>
  </section>
</template>
