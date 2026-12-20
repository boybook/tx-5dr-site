<script setup lang="ts">
import type { NormalizedAsset, NormalizedManifest } from '../../../../src/lib/types';

const props = defineProps<{
  assets: NormalizedAsset[];
  formatBytes: (value: number | undefined) => string;
  formatTime: (value: string | null) => string;
  getArchLabel: (arch: string) => string;
  getAssetCardTitle: (asset: NormalizedAsset, fallbackTitle: string) => string;
  getPackageExtensionLabel: (fileName: string) => string;
  getSourceLabel: (source: 'oss' | 'github' | 'auto') => string;
  manifest: NormalizedManifest | null;
  recommended: NormalizedAsset | null;
  t: (key: string) => string;
  title: string;
}>();

/** The row already names the platform; each file shows its architecture, or its full title when that is unknown. */
function assetLabel(asset: NormalizedAsset): string {
  return asset.arch.toLowerCase() === 'unknown'
    ? props.getAssetCardTitle(asset, props.title)
    : props.getArchLabel(asset.arch);
}

function assetTooltip(asset: NormalizedAsset): string {
  return asset.sha256 ? `${asset.name}\n${props.t('labels.sha256')} ${asset.sha256}` : asset.name;
}
</script>

<template>
  <article class="tx-download-row">
    <header>
      <h3>{{ title }}</h3>
      <small>{{ manifest?.version || '—' }}<template v-if="manifest"> · {{ getSourceLabel(manifest.source) }}</template></small>
    </header>

    <div v-if="assets.length === 0" class="tx-download-empty">{{ t('hero.unavailable') }}</div>
    <div v-else class="tx-download-files">
      <a
        v-for="asset in assets"
        :key="asset.name"
        :href="asset.url"
        :title="assetTooltip(asset)"
        target="_blank"
        rel="noreferrer"
        class="tx-download-file"
        :class="{ 'is-recommended': recommended?.name === asset.name }"
      >
        <span class="tx-download-file-name">{{ assetLabel(asset) }}</span>
        <span class="tx-download-file-ext">{{ getPackageExtensionLabel(asset.name) }}</span>
        <span class="tx-download-file-size">{{ formatBytes(asset.size) }}</span>
        <span v-if="recommended?.name === asset.name" class="tx-download-file-tag">{{ t('labels.recommended') }}</span>
      </a>
    </div>

    <details v-if="manifest?.releaseNotes" class="tx-download-notes">
      <summary>{{ t('labels.releaseNotes') }}</summary>
      <p>{{ manifest.releaseNotes }}</p>
    </details>
  </article>
</template>
