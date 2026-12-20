<script setup lang="ts">
import MarkdownIt from 'markdown-it';
import { onMounted, ref } from 'vue';
import { loadChangelog, RELEASES_URL, type ChangelogEntry } from '../../../../src/lib/changelog';

/** The stable releases, loaded in the browser (see src/lib/changelog.ts). */

// Release notes are Markdown written in the main repository; raw HTML in them is shown as text.
const markdown = new MarkdownIt({ html: false, linkify: true });
const defaultLinkOpen = markdown.renderer.rules.link_open
  ?? ((tokens, index, options, _env, self) => self.renderToken(tokens, index, options));
markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  const href = tokens[index].attrGet('href') ?? '';
  if (/^https?:\/\//.test(href)) {
    tokens[index].attrSet('target', '_blank');
    tokens[index].attrSet('rel', 'noreferrer');
  }
  return defaultLinkOpen(tokens, index, options, env, self);
};

const entries = ref<ChangelogEntry[]>([]);
const state = ref<'loading' | 'ready' | 'error'>('loading');

const anchor = (version: string) => `v${version.replaceAll('.', '-')}`;
const render = (notes: string) => markdown.render(notes);
const date = (iso: string | null) => (iso
  ? new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso))
  : '');

onMounted(async () => {
  try {
    entries.value = await loadChangelog();
    state.value = 'ready';
    // The page was opened at a version's anchor (#v1-0-4): scroll to it now that it exists.
    const target = window.location.hash && document.getElementById(window.location.hash.slice(1));
    if (target) requestAnimationFrame(() => target.scrollIntoView());
  } catch {
    state.value = 'error';
  }
});
</script>

<template>
  <div class="tx-changelog">
    <p v-if="state === 'loading'" class="tx-changelog-status">正在读取版本列表…</p>
    <p v-else-if="state === 'error'" class="tx-changelog-status">
      暂时无法读取版本列表，请到 <a :href="RELEASES_URL" target="_blank" rel="noreferrer">GitHub Releases</a> 查看。
    </p>

    <template v-else>
      <nav v-if="entries.length > 1" class="tx-changelog-versions" aria-label="版本">
        <a v-for="entry in entries" :key="entry.version" :href="`#${anchor(entry.version)}`">{{ entry.version }}</a>
      </nav>

      <section v-for="entry in entries" :key="entry.version" class="tx-changelog-entry">
        <h2 :id="anchor(entry.version)" tabindex="-1">
          {{ entry.version }}
          <a class="header-anchor" :href="`#${anchor(entry.version)}`" :aria-label="`${entry.version} 的链接`">&#8203;</a>
        </h2>
        <p class="tx-changelog-meta">
          <span v-if="entry.publishedAt">{{ date(entry.publishedAt) }}发布 · </span>
          <a :href="entry.url" target="_blank" rel="noreferrer">GitHub Release</a>
        </p>
        <!-- eslint-disable-next-line vue/no-v-html -- markdown-it output with raw HTML disabled -->
        <div v-if="entry.notes" v-html="render(entry.notes)" />
        <p v-else class="tx-changelog-status">这个版本没有填写更新说明。</p>
      </section>
    </template>
  </div>
</template>

<style scoped>
.tx-changelog-status {
  color: var(--vp-c-text-2);
}

.tx-changelog-versions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 1.25rem 0 0.5rem;
}

.tx-changelog-versions a {
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  padding: 0.125rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
  color: var(--vp-c-text-1);
  transition: border-color 0.2s, color 0.2s;
}

.tx-changelog-versions a:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.tx-changelog-meta {
  margin-top: -0.5rem;
  font-size: 0.875rem;
  color: var(--vp-c-text-2);
}
</style>
