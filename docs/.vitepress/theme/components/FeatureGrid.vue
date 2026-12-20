<script setup lang="ts">
defineProps<{
  t: (key: string) => string;
}>();

/** Placeholder lanes: three operators on one radio, each on their own audio offset. */
const operators = [
  { color: '#38bdf8', offset: '1253 Hz', fill: '72%' },
  { color: '#34d399', offset: '1580 Hz', fill: '46%' },
  { color: '#fb7185', offset: '2110 Hz', fill: '88%' },
];

const logServices = ['WaveLog', 'QRZ.com', 'LoTW', 'Club Log', 'PSKReporter'];
const radioLinks = ['Hamlib', 'ICOM WLAN', 'TCI', 'rigctld'];

function backToGlobe() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
</script>

<template>
  <section class="tx-section">
    <div class="tx-container">
      <div class="tx-reveal">
        <span class="tx-kicker">{{ t('features.kicker') }}</span>
        <h2 class="tx-section-title">{{ t('features.title') }}</h2>
      </div>

      <div class="tx-features">
        <!-- Remote: the headline benefit gets the wide card. -->
        <article class="tx-feature tx-feature-wide tx-reveal">
          <div class="grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <span class="tx-feature-icon is-signal">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
                  <path d="M12 20a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM8.5 15.5a5 5 0 0 1 7 0M5.5 12.5a9.2 9.2 0 0 1 13 0M2.5 9.5a13.4 13.4 0 0 1 19 0" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
                </svg>
              </span>
              <h3>{{ t('features.remoteTitle') }}</h3>
              <p>{{ t('features.remoteBody') }}</p>
            </div>
            <div class="tx-devices" :aria-label="t('features.remoteDevices')" role="img">
              <div class="tx-device tx-device-laptop"><div class="tx-device-screen"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
              <div class="tx-device tx-device-tablet"><div class="tx-device-screen"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
              <div class="tx-device tx-device-phone"><div class="tx-device-screen"><i /><i /><i /><i /><i /><i /><i /></div></div>
            </div>
          </div>
        </article>

        <article class="tx-feature tx-reveal" style="--i: 1">
          <span class="tx-feature-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.2A6.5 6.5 0 0 1 21.5 20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            </svg>
          </span>
          <h3>{{ t('features.multiTitle') }}</h3>
          <p>{{ t('features.multiBody') }}</p>
          <div class="tx-feature-extra tx-operators" aria-hidden="true">
            <div v-for="(operator, index) in operators" :key="operator.offset" class="tx-operator">
              <b :style="{ background: operator.color }" />
              <span>{{ t('features.multiOperator') }} {{ String.fromCharCode(65 + index) }}</span>
              <span class="tx-operator-bar"><i :style="{ width: operator.fill, background: operator.color }" /></span>
              <span>{{ operator.offset }}</span>
            </div>
          </div>
        </article>

        <article class="tx-feature tx-reveal">
          <span class="tx-feature-icon is-signal">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7" />
              <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" stroke="currentColor" stroke-width="1.7" />
            </svg>
          </span>
          <h3>{{ t('features.mapTitle') }}</h3>
          <p>{{ t('features.mapBody') }}</p>
          <div class="tx-feature-extra">
            <div class="tx-map-mini" aria-hidden="true">
              <svg viewBox="0 0 300 120" preserveAspectRatio="none">
                <path d="M30 95 Q 120 -10 230 70" fill="none" stroke="rgba(125,211,252,0.18)" stroke-width="1.5" />
                <path class="tx-map-arc" d="M30 95 Q 120 -10 230 70" fill="none" stroke="#7dd3fc" stroke-width="2.5" stroke-linecap="round" />
                <path d="M80 100 Q 170 30 270 40" fill="none" stroke="rgba(125,211,252,0.18)" stroke-width="1.5" />
                <path class="tx-map-arc is-late" d="M80 100 Q 170 30 270 40" fill="none" stroke="#7dd3fc" stroke-width="2.5" stroke-linecap="round" />
                <circle cx="30" cy="95" r="3.5" fill="#f97316" />
                <circle cx="230" cy="70" r="3" fill="#7dd3fc" />
                <circle cx="270" cy="40" r="3" fill="#7dd3fc" />
                <circle cx="80" cy="100" r="3" fill="#7dd3fc" />
              </svg>
            </div>
            <button type="button" class="tx-link mt-4 text-sm" @click="backToGlobe">
              <svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true">
                <path d="M10 15.5v-11m0 0-4 4m4-4 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              {{ t('features.mapLink') }}
            </button>
          </div>
        </article>

        <article class="tx-feature tx-reveal" style="--i: 1">
          <span class="tx-feature-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H18v15H6.5A1.5 1.5 0 0 0 5 19.5v-15ZM5 19.5A1.5 1.5 0 0 0 6.5 21H18v-3M9 7.5h5M9 11h5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
          <h3>{{ t('features.logTitle') }}</h3>
          <p>{{ t('features.logBody') }}</p>
          <div class="tx-feature-extra tx-chip-row">
            <span v-for="service in logServices" :key="service" class="tx-chip">{{ service }}</span>
          </div>
        </article>

        <article class="tx-feature tx-reveal" style="--i: 2">
          <span class="tx-feature-icon is-signal">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d="M3 17h3l2.5-8 3 12 3-16 2.5 12H21" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
          <h3>{{ t('features.sdrTitle') }}</h3>
          <p>{{ t('features.sdrBody') }}</p>
        </article>

        <article class="tx-feature tx-reveal">
          <span class="tx-feature-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.3 7.5 9.5 4.4-1.2 7.5-4.9 7.5-9.5V6L12 3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
              <path d="m8.8 12 2.2 2.2 4.4-4.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
          <h3>{{ t('features.stableTitle') }}</h3>
          <p>{{ t('features.stableBody') }}</p>
        </article>

        <article class="tx-feature tx-reveal" style="--i: 1">
          <span class="tx-feature-icon is-signal">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <rect x="3" y="8" width="18" height="12" rx="2.5" stroke="currentColor" stroke-width="1.7" />
              <path d="m7 8 9-5M7 14h4M15.5 14h.01" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            </svg>
          </span>
          <h3>{{ t('features.radiosTitle') }}</h3>
          <p>{{ t('features.radiosBody') }}</p>
          <div class="tx-feature-extra tx-chip-row">
            <span v-for="link in radioLinks" :key="link" class="tx-chip">{{ link }}</span>
          </div>
        </article>

        <article class="tx-feature tx-reveal" style="--i: 2">
          <span class="tx-feature-icon">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d="M9 3.5h3.5V6a2 2 0 1 0 4 0V3.5H20V8h-2.5a2 2 0 1 0 0 4H20v8.5H4V12h2.5a2 2 0 1 0 0-4H4V3.5h5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
            </svg>
          </span>
          <h3>{{ t('features.pluginsTitle') }}</h3>
          <p>{{ t('features.pluginsBody') }}</p>
        </article>
      </div>
    </div>
  </section>
</template>
