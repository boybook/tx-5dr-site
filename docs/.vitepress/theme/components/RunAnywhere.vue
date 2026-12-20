<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { withBase } from 'vitepress';
import type { NormalizedAsset } from '../../../../src/lib/types';

defineProps<{
  desktopPrimary: NormalizedAsset | null;
  desktopLabel: string;
  androidAsset: NormalizedAsset | null;
  serverCommand: string;
  t: (key: string) => string;
}>();

const DOCKER_COMMANDS = [
  'curl -fLO https://raw.githubusercontent.com/boybook/tx-5dr/main/docker-compose.yml',
  'docker compose up -d',
];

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

const guide = (path: string) => withBase(`/guide/${path}`);
</script>

<template>
  <section class="tx-section">
    <div class="tx-container">
      <div class="tx-reveal">
        <span class="tx-kicker">{{ t('run.kicker') }}</span>
        <h2 class="tx-section-title">{{ t('run.title') }}</h2>
        <p class="tx-section-body">{{ t('run.body') }}</p>
      </div>

      <div class="tx-run">
        <article class="tx-run-card tx-reveal">
          <span class="tx-run-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <rect x="3" y="4" width="18" height="12" rx="2" stroke="currentColor" stroke-width="1.7" />
              <path d="M2 20h20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            </svg>
          </span>
          <h3>{{ t('run.desktopName') }}</h3>
          <p>{{ t('run.desktopBody') }}</p>
          <p class="tx-run-meta">{{ t('run.desktopMeta') }}</p>
          <div class="tx-run-action">
            <a v-if="desktopPrimary" :href="desktopPrimary.url" target="_blank" rel="noreferrer" class="tx-button tx-button-solid">{{ desktopLabel }}</a>
            <a href="#downloads" class="tx-link text-sm">{{ t('run.otherPlatforms') }}</a>
          </div>
        </article>

        <article class="tx-run-card tx-reveal" style="--i: 1">
          <span class="tx-run-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <rect x="3" y="4" width="18" height="7" rx="1.8" stroke="currentColor" stroke-width="1.7" />
              <rect x="3" y="13" width="18" height="7" rx="1.8" stroke="currentColor" stroke-width="1.7" />
              <path d="M7 7.5h.01M7 16.5h.01" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
            </svg>
          </span>
          <h3>{{ t('run.serverName') }}</h3>
          <p>{{ t('run.serverBody') }}</p>
          <p class="tx-run-meta">{{ t('run.serverMeta') }}</p>
          <div class="tx-run-action">
            <div class="tx-code" @copy="onCopy">
              <code>{{ display(serverCommand) }}</code>
              <button type="button" @click="void copy('server', serverCommand)">{{ copied === 'server' ? t('run.copied') : t('run.copy') }}</button>
            </div>
            <a :href="guide('linux-server')" class="tx-link text-sm">{{ t('run.guideLink') }}</a>
          </div>
        </article>

        <article class="tx-run-card tx-reveal" style="--i: 2">
          <span class="tx-run-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d="M3 12.5h18c-.6 4.3-4 7-9 7s-8.4-2.7-9-7ZM6 9.5h3v3H6zM9.5 9.5h3v3h-3zM13 9.5h3v3h-3zM9.5 6h3v3h-3z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
            </svg>
          </span>
          <h3>{{ t('run.dockerName') }}</h3>
          <p>{{ t('run.dockerBody') }}</p>
          <p class="tx-run-meta">{{ t('run.dockerMeta') }}</p>
          <div class="tx-run-action">
            <div class="tx-code" @copy="onCopy">
              <div class="tx-code-stack">
                <code v-for="command in DOCKER_COMMANDS" :key="command">{{ display(command) }}</code>
              </div>
              <button type="button" @click="void copy('docker', DOCKER_COMMANDS.join('\n'))">{{ copied === 'docker' ? t('run.copied') : t('run.copy') }}</button>
            </div>
            <a :href="guide('docker')" class="tx-link text-sm">{{ t('run.guideLink') }}</a>
          </div>
        </article>

        <article class="tx-run-card tx-reveal" style="--i: 3">
          <span class="tx-run-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <rect x="6" y="2.5" width="12" height="19" rx="2.5" stroke="currentColor" stroke-width="1.7" />
              <path d="M10.5 18.5h3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            </svg>
          </span>
          <h3>{{ t('run.androidName') }}</h3>
          <p>{{ t('run.androidBody') }}</p>
          <p class="tx-run-meta">{{ t('run.androidMeta') }}</p>
          <div class="tx-run-action">
            <a v-if="androidAsset" :href="androidAsset.url" target="_blank" rel="noreferrer" class="tx-button tx-button-ghost">{{ t('hero.androidCta') }}</a>
            <a :href="guide('android')" class="tx-link text-sm">{{ t('run.guideLink') }}</a>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
