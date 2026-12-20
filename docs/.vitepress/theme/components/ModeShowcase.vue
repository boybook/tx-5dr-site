<script setup lang="ts">
import { computed, ref } from 'vue';
import { withBase } from 'vitepress';
import type { SupportedLocale } from '../../../../src/i18n';

const props = defineProps<{
  locale: SupportedLocale;
  t: (key: string, vars?: Record<string, string>) => string;
}>();

type ModeKey = 'ft8' | 'voice' | 'cw' | 'sstv';

const modes = computed(() => {
  const language = props.locale === 'zh-CN' ? 'zh' : 'en';
  return [
    { key: 'ft8' as ModeKey, stable: true, image: withBase(`/home/ft8-${language}-night.webp`) },
    { key: 'voice' as ModeKey, stable: true, image: withBase('/home/voice.webp') },
    { key: 'cw' as ModeKey, stable: false, image: withBase('/home/cw.webp') },
    { key: 'sstv' as ModeKey, stable: false, image: withBase('/home/sstv.webp') },
  ];
});

const active = ref<ModeKey>('ft8');
const activeMode = computed(() => modes.value.find(mode => mode.key === active.value) ?? modes.value[0]);

function onKeydown(event: KeyboardEvent, index: number) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
  event.preventDefault();
  const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
  const next = modes.value[(index + step + modes.value.length) % modes.value.length];
  active.value = next.key;
  (document.getElementById(`tx-mode-${next.key}`) as HTMLButtonElement | null)?.focus();
}
</script>

<template>
  <section class="tx-section">
    <div class="tx-container">
      <div class="tx-reveal">
        <span class="tx-kicker">{{ t('modes.kicker') }}</span>
        <h2 class="tx-section-title">{{ t('modes.title') }}</h2>
      </div>

      <div class="tx-modes">
        <div class="tx-reveal">
          <div class="tx-mode-list" role="tablist" aria-orientation="vertical">
            <button
              v-for="(mode, index) in modes"
              :id="`tx-mode-${mode.key}`"
              :key="mode.key"
              type="button"
              role="tab"
              class="tx-mode"
              :aria-selected="active === mode.key"
              :aria-controls="`tx-mode-panel`"
              :tabindex="active === mode.key ? 0 : -1"
              @click="active = mode.key"
              @keydown="onKeydown($event, index)"
            >
              <span class="tx-mode-head">
                <strong>{{ t(`modes.${mode.key}Name`) }}</strong>
                <span class="tx-pill" :class="mode.stable ? 'tx-pill-stable' : 'tx-pill-experimental'">
                  {{ mode.stable ? t('modes.stable') : t('modes.experimental') }}
                </span>
              </span>
              <p><span>{{ t(`modes.${mode.key}Body`) }}</span></p>
            </button>
          </div>
          <p class="tx-mode-detail">{{ t(`modes.${activeMode.key}Body`) }}</p>
          <p class="tx-mode-note">{{ t('modes.faxNote') }}</p>
        </div>

        <div id="tx-mode-panel" class="tx-mode-stage tx-shot tx-reveal" role="tabpanel" style="--i: 1">
          <img
            v-for="mode in modes"
            :key="mode.key"
            :src="mode.image"
            :alt="t('modes.alt', { mode: t(`modes.${mode.key}Name`) })"
            :class="{ 'is-active': active === mode.key }"
            :aria-hidden="active !== mode.key"
            loading="lazy"
            decoding="async"
          >
        </div>
      </div>
    </div>
  </section>
</template>
