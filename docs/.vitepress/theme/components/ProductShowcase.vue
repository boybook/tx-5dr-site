<script setup lang="ts">
import { computed } from 'vue';
import { withBase } from 'vitepress';
import type { SupportedLocale } from '../../../../src/i18n';

const props = defineProps<{
  locale: SupportedLocale;
  t: (key: string) => string;
}>();

const shots = computed(() => {
  const language = props.locale === 'zh-CN' ? 'zh' : 'en';
  return {
    light: withBase(`/home/ft8-${language}-day.webp`),
    dark: withBase(`/home/ft8-${language}-night.webp`),
  };
});
</script>

<template>
  <section id="product" class="tx-showcase scroll-mt-8">
    <div class="tx-container">
      <figure class="tx-shot tx-reveal">
        <img :src="shots.light" :alt="t('showcase.alt')" class="tx-theme-light" width="1800" height="1209" decoding="async">
        <img :src="shots.dark" :alt="t('showcase.alt')" class="tx-theme-dark" width="1800" height="1209" decoding="async">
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
