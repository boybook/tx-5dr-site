<script setup lang="ts">
import { computed } from 'vue';
import { withBase } from 'vitepress';
import type { SupportedLocale } from '../../../../src/i18n';
import AppearanceToggle from './AppearanceToggle.vue';

const props = defineProps<{
  locale: SupportedLocale;
  t: (key: string) => string;
}>();

const homeHref = computed(() => withBase(props.locale === 'zh-CN' ? '/' : `/${props.locale}/`));

const languageSwitch = computed(() => {
  if (props.locale === 'zh-CN') {
    return { label: '中文', href: withBase('/en/'), title: '切换到 English' };
  }
  if (props.locale === 'en') {
    return { label: 'EN', href: withBase('/ja/'), title: 'Switch to Japanese' };
  }
  return { label: '日本語', href: withBase('/'), title: '中文に切り替え' };
});

const navItems = computed(() => [
  { text: props.t('nav.guide'), href: withBase('/guide/') },
  { text: props.t('nav.wiki'), href: withBase('/wiki/') },
  { text: props.t('nav.pluginApi'), href: withBase('/plugin-api/') },
]);
</script>

<template>
  <header class="tx-header">
    <div class="tx-container tx-header-inner">
      <div class="flex min-w-0 items-center gap-x-6 sm:gap-x-9">
        <a :href="homeHref" class="tx-brand">TX-5DR</a>
        <nav class="tx-header-nav" aria-label="Documentation">
          <a v-for="item in navItems" :key="item.href" :href="item.href">{{ item.text }}</a>
        </nav>
      </div>
      <div class="tx-header-actions">
        <a href="#downloads" class="tx-header-chip tx-header-download">{{ t('nav.downloads') }}</a>
        <a
          :href="languageSwitch.href"
          class="tx-header-chip"
          :aria-label="languageSwitch.title"
          :title="languageSwitch.title"
        >
          {{ languageSwitch.label }}
        </a>
        <AppearanceToggle :locale="locale" />
      </div>
    </div>
  </header>
</template>
