<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import DownloadsSection from './DownloadsSection.vue';
import FeatureBand from './FeatureBand.vue';
import HeroStage from './HeroStage.vue';
import ModeShowcase from './ModeShowcase.vue';
import ProductShowcase from './ProductShowcase.vue';
import RunAnywhere from './RunAnywhere.vue';
import SiteFooter from './SiteFooter.vue';
import { useHomeData } from '../composables/useHomeData';
import { useReveal } from '../composables/useReveal';

const home = reactive(useHomeData());
const root = ref<HTMLElement | null>(null);
useReveal(root);

const heroLabel = computed(() => {
  const primary = home.heroDownloadOptions.primary;
  if (!primary) return '';
  return home.getHeroAssetLabel(primary, home.system.platform === 'unknown' ? home.t('labels.desktop') : home.platformLabel);
});

/** The desktop card offers this visitor's desktop package, never the Android one. */
const desktopPrimary = computed(() => (home.system.platform === 'android' ? null : home.heroDownloadOptions.primary));
/** The visitor's own platform comes first in the download list. */
const CARD_FOR_PLATFORM: Record<string, string> = {
  windows: 'windows',
  macos: 'macos',
  linux: 'linux-desktop',
  android: 'android-client',
};
const orderedCards = computed(() => {
  const own = CARD_FOR_PLATFORM[home.system.platform];
  return [...home.downloadCards].sort((a, b) => Number(b.key === own) - Number(a.key === own));
});

const desktopLabel = computed(() => (desktopPrimary.value
  ? home.t('hero.primaryCta', { platform: home.getPlatformLabel(desktopPrimary.value.platform) })
  : ''));
</script>

<template>
  <div ref="root" class="tx-home">
    <HeroStage
      :locale="home.locale"
      :loading="home.loading"
      :primary="home.heroDownloadOptions.primary"
      :alternates="home.heroDownloadOptions.alternates"
      :download-label="heroLabel"
      :repo-url="home.REPO_URL"
      :get-arch-label="home.getArchLabel"
      :get-package-label="home.getPackageLabel"
      :get-platform-label="home.getPlatformLabel"
      :t="home.t"
    />

    <main>
      <ProductShowcase :locale="home.locale" :t="home.t" />
      <FeatureBand :t="home.t" />
      <ModeShowcase :locale="home.locale" :t="home.t" />
      <RunAnywhere
        :desktop-primary="desktopPrimary"
        :desktop-label="desktopLabel"
        :android-asset="home.androidBridgePrimaryAsset"
        :server-command="home.serverInstallCommand"
        :t="home.t"
      />
      <DownloadsSection
        v-model:channel="home.channel"
        :loading="home.loading"
        :error="home.error"
        :manifest="home.effectiveDesktopManifest"
        :repo-url="home.REPO_URL"
        :cards="orderedCards"
        :format-bytes="home.formatBytes"
        :format-time="home.formatTime"
        :get-arch-label="home.getArchLabel"
        :get-asset-card-title="home.getAssetCardTitle"
        :get-package-extension-label="home.getPackageExtensionLabel"
        :get-source-label="home.getSourceLabel"
        :show-cn-tag="home.showCnDownloadTag"
        :t="home.t"
      />
    </main>

    <SiteFooter :app-release-url="home.appReleaseUrl" :locale="home.locale" :repo-url="home.REPO_URL" :t="home.t" />
  </div>
</template>
