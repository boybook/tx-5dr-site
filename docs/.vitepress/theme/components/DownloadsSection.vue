<script setup lang="ts">
import { computed, ref } from 'vue';
import { withBase } from 'vitepress';
import type { NormalizedAsset, NormalizedManifest } from '../../../../src/lib/types';
import DownloadCard from './DownloadCard.vue';

const emit = defineEmits<{ 'update:channel': [value: 'release' | 'nightly'] }>();

const props = defineProps<{
  channel: 'release' | 'nightly';
  loading: boolean;
  error: string | null;
  manifest: NormalizedManifest | null;
  repoUrl: string;
  cards: Array<{
    assets: NormalizedAsset[];
    key: string;
    manifest: NormalizedManifest | null;
    recommended: NormalizedAsset | null;
    title: string;
  }>;
  formatBytes: (value: number | undefined) => string;
  formatTime: (value: string | null) => string;
  getArchLabel: (arch: string) => string;
  getAssetCardTitle: (asset: NormalizedAsset, fallbackTitle: string) => string;
  getPackageExtensionLabel: (fileName: string) => string;
  getSourceLabel: (source: 'oss' | 'github' | 'auto') => string;
  showCnTag?: boolean;
  t: (key: string, vars?: Record<string, string>) => string;
}>();

const recentOpen = ref(false);
const commitsUrl = computed(() => `${props.repoUrl}/commits/main`);
</script>

<template>
  <section id="downloads" class="tx-section scroll-mt-4">
    <div class="tx-container">
      <div class="tx-downloads-head tx-reveal">
        <div>
          <span class="tx-kicker">
            {{ t('downloads.kicker') }}
            <span v-if="showCnTag" class="tx-pill tx-pill-stable">CN</span>
          </span>
          <h2 class="tx-section-title">{{ t('downloads.title') }}</h2>
        </div>
        <div class="tx-segmented" role="group" :aria-label="t('nav.channelLabel')">
          <button type="button" :aria-pressed="channel === 'release'" @click="emit('update:channel', 'release')">{{ t('nav.channelRelease') }}</button>
          <button type="button" :aria-pressed="channel === 'nightly'" @click="emit('update:channel', 'nightly')">{{ t('nav.channelNightly') }}</button>
        </div>
      </div>

      <div class="tx-reveal" style="--i: 1">
        <div v-if="manifest" class="tx-release-bar">
          <strong>{{ t('downloads.version', { version: manifest.version }) }}</strong>
          <span v-if="manifest.publishedAt">{{ t('downloads.publishedAt', { time: formatTime(manifest.publishedAt) }) }}</span>
          <span v-if="manifest.commitTitle" class="tx-release-title">{{ manifest.commitTitle }}</span>
          <button v-if="manifest.recentCommits?.length" type="button" class="tx-release-toggle" :aria-expanded="recentOpen" @click="recentOpen = !recentOpen">
            {{ recentOpen ? t('downloads.recentHide') : t('downloads.recentUpdates') }}
          </button>
        </div>
        <div v-if="recentOpen && manifest?.recentCommits?.length" class="tx-commits">
          <a
            v-for="commit in manifest.recentCommits"
            :key="`${commit.id}-${commit.publishedAt || commit.shortId}`"
            :href="commit.id ? `${repoUrl}/commit/${commit.id}` : commitsUrl"
            target="_blank"
            rel="noreferrer"
            class="tx-commit"
          >
            <span>{{ commit.title || '—' }}</span>
            <small>{{ formatTime(commit.publishedAt || null) }}</small>
            <code>{{ commit.shortId || commit.id }}</code>
          </a>
          <a :href="commitsUrl" target="_blank" rel="noreferrer" class="tx-link mt-1 text-sm">{{ t('downloads.viewAllUpdates') }}</a>
        </div>

        <p v-if="error" class="tx-notice">
          {{ t('downloads.error') }} <a :href="`${repoUrl}/releases`" target="_blank" rel="noreferrer">GitHub</a>
        </p>
        <p v-else-if="!loading && cards.every(card => !card.manifest)" class="tx-notice">{{ t('nav.channelEmpty') }}</p>
        <p v-else-if="channel === 'nightly'" class="tx-notice">
          {{ t('nav.nightlyWarning') }}
          <a :href="withBase('/guide/maintenance.html#更新频道与正式版迁移')">{{ t('nav.migrationGuide') }}</a>
        </p>
      </div>

      <div class="tx-download-table tx-reveal" style="--i: 2">
        <DownloadCard
          v-for="card in cards"
          :key="card.key"
          :assets="card.assets"
          :format-bytes="formatBytes"
          :format-time="formatTime"
          :get-arch-label="getArchLabel"
          :get-asset-card-title="getAssetCardTitle"
          :get-package-extension-label="getPackageExtensionLabel"
          :get-source-label="getSourceLabel"
          :manifest="card.manifest"
          :recommended="card.recommended"
          :t="t"
          :title="card.title"
        />
      </div>
    </div>
  </section>
</template>
