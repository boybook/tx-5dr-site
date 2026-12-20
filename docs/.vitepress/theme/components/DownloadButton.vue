<script setup lang="ts">
import type { DetectedSystem, NormalizedAsset } from '../../../../src/lib/types';

/** The download for this visitor's system, with the other architectures behind a menu. */
defineProps<{
  primary: NormalizedAsset | null;
  alternates: NormalizedAsset[];
  label: string;
  getArchLabel: (arch: string) => string;
  getPackageLabel: (packageType: string) => string;
  getPlatformLabel: (platform: DetectedSystem['platform']) => string;
  t: (key: string) => string;
}>();
</script>

<template>
  <div v-if="primary" class="tx-split">
    <a :href="primary.url" target="_blank" rel="noreferrer" class="tx-split-main">
      <svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true">
        <path d="M10 3.5v9m0 0 3.5-3.5M10 12.5 6.5 9M4 15.5h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      {{ label }}
    </a>
    <details>
      <summary :aria-label="t('hero.otherArchitectures')" :title="t('hero.otherArchitectures')">
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path d="M5 7.5 10 12.5l5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </summary>
      <div class="tx-split-menu">
        <a v-for="asset in alternates" :key="asset.name" :href="asset.url" target="_blank" rel="noreferrer">
          <span>{{ getPlatformLabel(asset.platform) }} · {{ getArchLabel(asset.arch) }}</span>
          <small>{{ getPackageLabel(asset.packageType) }}</small>
        </a>
        <a href="#downloads">
          <span>{{ t('hero.allPlatforms') }}</span>
          <small>↓</small>
        </a>
      </div>
    </details>
  </div>
  <a v-else href="#downloads" class="tx-split tx-split-main">
    {{ t('hero.allPlatforms') }}
  </a>
</template>
