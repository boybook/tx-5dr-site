<script setup lang="ts">
import { withBase } from 'vitepress';
import type { SupportedLocale } from '../../../../src/i18n';
import BrandIcon from './BrandIcon.vue';

defineProps<{
  appReleaseUrl: string;
  locale: SupportedLocale;
  repoUrl: string;
  t: (key: string) => string;
}>();
</script>

<template>
  <div class="tx-container">
    <section class="tx-closing tx-reveal">
      <div class="tx-closing-copy">
        <h2>{{ t('closing.title') }}</h2>
        <p>{{ t('closing.body') }}</p>
        <div class="mt-8 flex flex-wrap gap-3">
          <a :href="withBase('/guide/quick-start')" class="tx-button tx-button-solid">{{ t('closing.quickStart') }}</a>
          <a :href="withBase('/plugin-api/')" class="tx-button tx-button-ghost">{{ t('closing.pluginDev') }}</a>
        </div>
      </div>
      <span class="tx-closing-icon"><BrandIcon :size="200" lit /></span>
    </section>

    <footer class="tx-footer">
      <div>
        <span class="tx-footer-brand"><BrandIcon :size="22" />TX-5DR</span>
        <p class="mt-3">© 2026 TX-5DR</p>
        <a v-if="locale === 'zh-CN'" href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" class="mt-1 inline-block">{{ t('footer.icp') }}</a>
      </div>
      <div>
        <h4>{{ t('footer.docs') }}</h4>
        <ul>
          <li><a :href="withBase('/guide/')">{{ t('nav.guide') }}</a></li>
          <li><a :href="withBase('/wiki/')">{{ t('nav.wiki') }}</a></li>
          <li><a :href="withBase('/plugin-api/')">{{ t('nav.pluginApi') }}</a></li>
        </ul>
      </div>
      <div>
        <h4>{{ t('footer.project') }}</h4>
        <ul>
          <li><a :href="repoUrl" target="_blank" rel="noreferrer">{{ t('footer.github') }}</a></li>
          <li><a :href="appReleaseUrl" target="_blank" rel="noreferrer">{{ t('footer.releases') }}</a></li>
          <li><a :href="`${repoUrl}/issues`" target="_blank" rel="noreferrer">{{ t('footer.issues') }}</a></li>
        </ul>
      </div>
    </footer>
  </div>
</template>
