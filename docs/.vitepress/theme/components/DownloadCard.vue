<script setup lang="ts">
import type { NormalizedAsset, NormalizedManifest } from '../../../../src/lib/types';

defineProps<{
  assets: NormalizedAsset[];
  formatBytes: (value: number | undefined) => string;
  formatTime: (value: string | null) => string;
  getAssetCardTitle: (asset: NormalizedAsset, fallbackTitle: string) => string;
  getPackageExtensionLabel: (fileName: string) => string;
  getSourceLabel: (source: 'oss' | 'github' | 'auto') => string;
  manifest: NormalizedManifest | null;
  recommended: NormalizedAsset | null;
  t: (key: string) => string;
  title: string;
}>();
</script>

<template>
  <article class="tx-download-card">
    <header>
      <h3>{{ title }}</h3>
      <small>{{ manifest?.version || '—' }}<template v-if="manifest"> · {{ getSourceLabel(manifest.source) }}</template></small>
    </header>

    <div v-if="assets.length === 0" class="tx-download-empty">{{ t('hero.unavailable') }}</div>
    <div v-else class="tx-download-list">
      <a v-for="asset in assets" :key="asset.name" :href="asset.url" target="_blank" rel="noreferrer" class="tx-download-item">
        <div>
          <span>{{ getAssetCardTitle(asset, title) }}</span>
          <span v-if="recommended?.name === asset.name" class="tx-pill is-recommended">{{ t('labels.recommended') }}</span>
          <span class="tx-pill">{{ getPackageExtensionLabel(asset.name) }}</span>
        </div>
        <p>
          {{ t('labels.size') }} {{ formatBytes(asset.size) }}<template v-if="asset.sha256"> · {{ t('labels.sha256') }} {{ asset.sha256.slice(0, 12) }}…</template>
        </p>
      </a>
    </div>

    <details v-if="manifest?.releaseNotes" class="tx-download-notes">
      <summary>{{ t('labels.releaseNotes') }}</summary>
      <p>{{ manifest.releaseNotes }}</p>
    </details>
  </article>
</template>
