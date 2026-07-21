<template>
  <q-page class="usage-page">
    <div class="usage-wrap">
      <header class="usage-hero">
        <div class="usage-hero__avatar" aria-hidden="true">
          <q-icon name="insights" size="32px" />
        </div>
        <div class="usage-hero__copy">
          <div class="usage-hero__eyebrow">Usage</div>
          <h1 class="usage-hero__title">This billing period</h1>
          <p class="usage-hero__lead">
            LLM token consumption and app activity since
            {{ periodStartLabel }}.
          </p>
        </div>
      </header>

      <div class="row q-col-gutter-md q-mb-md">
        <div class="col-6 col-md-3">
          <div class="usage-stat">
            <div class="usage-stat__value">{{ formatNumber(usage?.tokens?.total) }}</div>
            <div class="usage-stat__label">Total tokens</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="usage-stat">
            <div class="usage-stat__value">{{ formatNumber(usage?.tokens?.prompt) }}</div>
            <div class="usage-stat__label">Prompt tokens</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="usage-stat">
            <div class="usage-stat__value">{{ formatNumber(usage?.tokens?.completion) }}</div>
            <div class="usage-stat__label">Completion tokens</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="usage-stat">
            <div class="usage-stat__value">{{ usage?.workflows_count ?? 0 }}</div>
            <div class="usage-stat__label">Workflows</div>
          </div>
        </div>
      </div>

      <section class="usage-card">
        <div class="usage-card__header">
          <div class="usage-card__title">Tokens per day</div>
        </div>
        <div class="usage-card__body">
          <div v-if="!hasDailyData" class="usage-empty">
            No AI assistant usage recorded yet in this period.
          </div>
          <div v-else ref="chartEl" class="usage-chart" />
        </div>
      </section>

      <div class="usage-quota q-mt-md">
        <q-icon name="hub" class="q-mr-xs" />
        {{ usage?.workflow_runs_count ?? 0 }} workflow run(s) this period
      </div>
    </div>
  </q-page>
</template>

<script setup>
import {
  computed, nextTick, onMounted, ref, watch,
} from 'vue';
import { useMeta } from 'quasar';
import { useBillingStore } from 'src/stores/billing-store';

useMeta({ title: 'Usage' });

const billingStore = useBillingStore();
const usage = computed(() => billingStore.usage);
const chartEl = ref(null);

const hasDailyData = computed(() => (usage.value?.daily || []).length > 0);

const periodStartLabel = computed(() => {
  const value = usage.value?.period_start;
  if (!value) return 'the start of this cycle';
  try {
    return new Date(value).toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return value;
  }
});

function formatNumber(value) {
  return new Intl.NumberFormat('en-ZA').format(value || 0);
}

async function renderChart() {
  if (!hasDailyData.value || !chartEl.value) return;
  const Plotly = await import('plotly.js-dist-min');
  const { daily } = usage.value;

  Plotly.default.newPlot(
    chartEl.value,
    [
      {
        x: daily.map((row) => row.date),
        y: daily.map((row) => row.total_tokens),
        type: 'bar',
        marker: { color: '#ff9800' },
      },
    ],
    {
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: { color: 'rgba(226, 232, 240, 0.85)' },
      margin: {
        t: 16, r: 16, b: 40, l: 48,
      },
      xaxis: { gridcolor: 'rgba(255,255,255,0.08)' },
      yaxis: { gridcolor: 'rgba(255,255,255,0.08)' },
    },
    { displayModeBar: false, responsive: true },
  );
}

watch(hasDailyData, () => nextTick(renderChart));

onMounted(async () => {
  await billingStore.fetchUsage();
  await nextTick(renderChart);
});
</script>

<style scoped>
.usage-page {
  padding: 0;
}

.usage-wrap {
  max-width: 1120px;
  margin: 0 auto;
}

.usage-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background:
    radial-gradient(520px 200px at 0% 0%, rgba(0, 188, 212, 0.14), transparent 58%),
    radial-gradient(420px 180px at 100% 100%, rgba(255, 152, 0, 0.10), transparent 55%),
    #121826;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(0, 188, 212, 0.05);
}

.usage-hero__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 12px;
  color: #4dd0e1;
  background: rgba(0, 188, 212, 0.12);
  border: 1px solid rgba(0, 188, 212, 0.24);
  flex-shrink: 0;
}

.usage-hero__eyebrow {
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(226, 232, 240, 0.55);
}

.usage-hero__title {
  margin: 2px 0 0;
  font-size: 1.35rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.96);
  line-height: 1.2;
}

.usage-hero__lead {
  margin: 4px 0 0;
  font-size: 0.86rem;
  color: rgba(226, 232, 240, 0.62);
}

.usage-stat {
  padding: 14px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background: #121826;
  text-align: center;
}

.usage-stat__value {
  font-size: 1.3rem;
  font-weight: 700;
  color: #fff;
}

.usage-stat__label {
  margin-top: 2px;
  font-size: 0.74rem;
  color: rgba(226, 232, 240, 0.58);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.usage-card {
  overflow: hidden;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background: #121826;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22);
}

.usage-card__header {
  padding: 14px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.usage-card__title {
  font-size: 0.98rem;
  font-weight: 650;
  color: rgba(255, 255, 255, 0.94);
}

.usage-card__body {
  padding: 16px;
}

.usage-chart {
  width: 100%;
  height: 320px;
}

.usage-empty {
  padding: 32px 0;
  text-align: center;
  color: rgba(226, 232, 240, 0.55);
  font-size: 0.86rem;
}

.usage-quota {
  display: flex;
  align-items: center;
  font-size: 0.84rem;
  color: rgba(226, 232, 240, 0.65);
}
</style>
