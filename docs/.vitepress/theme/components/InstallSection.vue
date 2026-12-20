<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { withBase } from 'vitepress';
import type { DetectedSystem, NormalizedAsset, NormalizedManifest } from '../../../../src/lib/types';
import DownloadCard from './DownloadCard.vue';

/**
 * Downloads and the ways to run TX-5DR, in one place: pick how it will run,
 * then get the recommended action and every file for that choice.
 */

type Method = 'desktop' | 'server' | 'docker' | 'android';
type Card = {
  assets: NormalizedAsset[];
  key: string;
  manifest: NormalizedManifest | null;
  recommended: NormalizedAsset | null;
  title: string;
};

const emit = defineEmits<{ 'update:channel': [value: 'release' | 'nightly'] }>();

const props = defineProps<{
  channel: 'release' | 'nightly';
  loading: boolean;
  error: string | null;
  manifest: NormalizedManifest | null;
  repoUrl: string;
  platform: DetectedSystem['platform'];
  cards: Card[];
  desktopPrimary: NormalizedAsset | null;
  desktopLabel: string;
  androidAsset: NormalizedAsset | null;
  serverCommand: string;
  formatBytes: (value: number | undefined) => string;
  formatTime: (value: string | null) => string;
  getArchLabel: (arch: string) => string;
  getAssetCardTitle: (asset: NormalizedAsset, fallbackTitle: string) => string;
  getPackageExtensionLabel: (fileName: string) => string;
  getSourceLabel: (source: 'oss' | 'github' | 'auto') => string;
  showCnTag?: boolean;
  t: (key: string, vars?: Record<string, string>) => string;
}>();

const DOCKER_COMMANDS = [
  'curl -fLO https://raw.githubusercontent.com/boybook/tx-5dr/main/docker-compose.yml',
  'docker compose up -d',
];

const METHODS: Array<{ id: Method; name: string; body: string; meta: string; guide: string; cards: string[] }> = [
  { id: 'desktop', name: 'run.desktopName', body: 'run.desktopBody', meta: 'run.desktopMeta', guide: 'desktop', cards: ['windows', 'macos', 'linux-desktop'] },
  { id: 'server', name: 'run.serverName', body: 'run.serverBody', meta: 'run.serverMeta', guide: 'linux-server', cards: ['linux-server'] },
  { id: 'docker', name: 'run.dockerName', body: 'run.dockerBody', meta: 'run.dockerMeta', guide: 'docker', cards: [] },
  { id: 'android', name: 'run.androidName', body: 'run.androidBody', meta: 'run.androidMeta', guide: 'android', cards: ['android-client'] },
];

/** A phone or tablet starts on Android; everything else on the desktop build. */
const selected = ref<Method>('desktop');
watch(() => props.platform, (platform) => {
  selected.value = platform === 'android' ? 'android' : 'desktop';
}, { immediate: true });

const method = computed(() => METHODS.find(item => item.id === selected.value) ?? METHODS[0]);
const OWN_CARD: Partial<Record<DetectedSystem['platform'], string>> = { windows: 'windows', macos: 'macos', linux: 'linux-desktop' };
/** The files for the chosen method, the visitor's own desktop platform first. */
const methodCards = computed(() => {
  const own = OWN_CARD[props.platform];
  return method.value.cards
    .map(key => props.cards.find(card => card.key === key))
    .filter((card): card is Card => !!card)
    .sort((a, b) => Number(b.key === own) - Number(a.key === own));
});

const recentOpen = ref(false);
const commitsUrl = computed(() => `${props.repoUrl}/commits/main`);
const guide = (path: string) => withBase(`/guide/${path}`);

const copied = ref<string | null>(null);
let resetTimer = 0;
async function copy(key: string, text: string) {
  try {
    await navigator.clipboard.writeText(text);
    copied.value = key;
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => { copied.value = null; }, 1800);
  } catch {
    copied.value = null;
  }
}
onBeforeUnmount(() => window.clearTimeout(resetTimer));

// Long commands wrap after a slash or a space, never at a hyphen ("--channel"
// stays whole): a zero-width space follows each slash and a word joiner each
// hyphen. Both are taken out again when the text is copied.
const BREAK_HINTS = /[\u200B\u2060]/g;
const display = (command: string) => command.replace(/\//g, '/\u200B').replace(/-/g, '-\u2060');
function onCopy(event: ClipboardEvent) {
  const text = window.getSelection()?.toString();
  if (!text || !event.clipboardData) return;
  event.clipboardData.setData('text/plain', text.replace(BREAK_HINTS, ''));
  event.preventDefault();
}

/** Arrow keys move between the method tabs, as in any tab list. */
function onTabKey(event: KeyboardEvent) {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const index = METHODS.findIndex(item => item.id === selected.value);
  const next = METHODS[(index + step + METHODS.length) % METHODS.length];
  selected.value = next.id;
  (event.currentTarget as HTMLElement).querySelector<HTMLButtonElement>(`[data-method="${next.id}"]`)?.focus();
}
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
          <p class="tx-section-body">{{ t('run.body') }}</p>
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
      <div class="tx-install tx-reveal" style="--i: 2">
        <div class="tx-install-tabs" role="tablist" :aria-label="t('run.kicker')" @keydown="onTabKey">
          <button
            v-for="item in METHODS"
            :id="`tx-install-tab-${item.id}`"
            :key="item.id"
            type="button"
            role="tab"
            :data-method="item.id"
            :aria-selected="selected === item.id"
            :aria-controls="`tx-install-panel-${item.id}`"
            :tabindex="selected === item.id ? 0 : -1"
            @click="selected = item.id"
          >
            <svg v-if="item.id === 'desktop'" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
              <rect x="3" y="4" width="18" height="12" rx="2" stroke="currentColor" stroke-width="1.7" />
              <path d="M2 20h20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            </svg>
            <svg v-else-if="item.id === 'server'" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
              <rect x="3" y="4" width="18" height="7" rx="1.8" stroke="currentColor" stroke-width="1.7" />
              <rect x="3" y="13" width="18" height="7" rx="1.8" stroke="currentColor" stroke-width="1.7" />
              <path d="M7 7.5h.01M7 16.5h.01" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
            </svg>
            <svg v-else-if="item.id === 'docker'" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
              <path d="M3 12.5h18c-.6 4.3-4 7-9 7s-8.4-2.7-9-7ZM6 9.5h3v3H6zM9.5 9.5h3v3h-3zM13 9.5h3v3h-3zM9.5 6h3v3h-3z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
            </svg>
            <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
              <rect x="6" y="2.5" width="12" height="19" rx="2.5" stroke="currentColor" stroke-width="1.7" />
              <path d="M10.5 18.5h3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            </svg>
            <span>{{ t(item.name) }}</span>
          </button>
        </div>

        <div
          :id="`tx-install-panel-${method.id}`"
          :key="method.id"
          class="tx-install-panel"
          :class="{ 'is-single': methodCards.length === 0 }"
          role="tabpanel"
          :aria-labelledby="`tx-install-tab-${method.id}`"
        >
          <div class="tx-install-how">
            <p class="tx-install-body">{{ t(method.body) }}</p>
            <p class="tx-run-meta">{{ t(method.meta) }}</p>

            <div class="tx-install-action">
              <a v-if="method.id === 'desktop' && desktopPrimary" :href="desktopPrimary.url" target="_blank" rel="noreferrer" class="tx-button tx-button-solid">{{ desktopLabel }}</a>
              <a v-else-if="method.id === 'android' && androidAsset" :href="androidAsset.url" target="_blank" rel="noreferrer" class="tx-button tx-button-solid">{{ t('hero.androidCta') }}</a>
              <div v-else-if="method.id === 'server'" class="tx-code" @copy="onCopy">
                <code>{{ display(serverCommand) }}</code>
                <button type="button" @click="void copy('server', serverCommand)">{{ copied === 'server' ? t('run.copied') : t('run.copy') }}</button>
              </div>
              <div v-else-if="method.id === 'docker'" class="tx-code" @copy="onCopy">
                <div class="tx-code-stack">
                  <code v-for="command in DOCKER_COMMANDS" :key="command">{{ display(command) }}</code>
                </div>
                <button type="button" @click="void copy('docker', DOCKER_COMMANDS.join('\n'))">{{ copied === 'docker' ? t('run.copied') : t('run.copy') }}</button>
              </div>
              <a :href="guide(method.guide)" class="tx-link text-sm">{{ t('run.guideLink') }}</a>
            </div>
          </div>

          <div v-if="methodCards.length > 0" class="tx-install-files">
            <span class="tx-install-files-label">{{ t('run.packages') }}</span>
            <div class="tx-download-table">
              <DownloadCard
                v-for="card in methodCards"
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
        </div>
      </div>
    </div>
  </section>
</template>
