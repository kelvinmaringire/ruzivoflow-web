<template>
  <div
    class="editor-node-panel"
    :class="`${cssPrefix}-node-container`"
  >
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        {{ connectEmptyText }}
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon
          :name="introIcon"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          {{ introText }}
        </p>
      </div>

      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Source table"
          :response-data="sourceResponseData"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRowsModel"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="hourglass_empty"
            size="2em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Run the connected input node to show a table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="chart-settings-section column q-gutter-md">
        <div class="text-subtitle2 text-weight-medium row items-center q-mb-xs">
          <q-icon
            name="tune"
            size="sm"
            class="q-mr-xs"
          />
          Chart settings
        </div>
        <div
          v-if="settingsHint"
          class="text-caption text-grey-5 q-mb-sm"
        >
          {{ settingsHint }}
        </div>

        <slot name="controls" />

        <div class="row justify-end q-mt-sm">
          <q-btn
            color="primary"
            :label="applyLabel"
            icon="check_circle"
            dense
            unelevated
            :disable="!canApply"
            :loading="applying"
            @click="$emit('apply')"
          />
        </div>
      </div>

      <div class="chart-result-section upstream-preview q-mt-md">
        <div
          v-if="responseMessage && !plotlyFigure"
          class="editor-node-placeholder upstream-preview__empty q-mb-md"
        >
          <q-icon
            name="info"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            {{ responseMessage }}
          </div>
        </div>

        <section
          v-show="plotlyFigure || applying"
          :class="`${cssPrefix}-plot-section`"
        >
          <div class="text-subtitle2 text-weight-medium row items-center no-wrap q-mb-xs">
            <q-icon
              :name="chartIcon"
              size="sm"
              class="q-mr-xs"
            />
            <span>{{ chartTitle }}</span>
            <q-chip
              v-if="chartMetaLabel"
              dense
              outline
              color="primary"
              class="q-ml-sm"
            >
              {{ chartMetaLabel }}
            </q-chip>
            <q-space />
            <q-btn
              v-if="plotlyFigure"
              flat
              dense
              no-caps
              color="primary"
              icon="open_in_new"
              label="Expand"
              :class="`${cssPrefix}-expand-btn`"
              @click="$emit('open-preview')"
            >
              <q-tooltip>Open chart in a larger view</q-tooltip>
            </q-btn>
          </div>
          <div
            :ref="bindPlotHostRef"
            :class="[`${cssPrefix}-plot-host`, { [`${cssPrefix}-plot-host--loading`]: applying }]"
          />
        </section>

        <div
          v-if="!plotlyFigure && !applying && !responseMessage"
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            :name="chartIcon"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            <span v-html="applyEmptyHint" />
          </div>
        </div>
      </div>

      <q-dialog
        :model-value="chartPreviewOpen"
        :maximized="chartPreviewMaximized"
        transition-show="slide-up"
        transition-hide="slide-down"
        :class="`${cssPrefix}-preview-dialog`"
        @update:model-value="$emit('update:chartPreviewOpen', $event)"
      >
        <q-card
          class="node-info-dialog"
          :class="{ 'node-info-dialog--maximized': chartPreviewMaximized }"
        >
          <q-bar class="node-info-dialog__bar">
            <q-space />
            <q-btn
              dense
              flat
              :icon="chartPreviewMaximized ? 'filter_none' : 'crop_square'"
              @click="$emit('update:chartPreviewMaximized', !chartPreviewMaximized)"
            >
              <q-tooltip class="bg-white text-primary">
                {{ chartPreviewMaximized ? 'Restore down' : 'Maximize' }}
              </q-tooltip>
            </q-btn>
            <q-btn
              dense
              flat
              icon="close"
              @click="$emit('update:chartPreviewOpen', false)"
            >
              <q-tooltip class="bg-white text-primary">Close</q-tooltip>
            </q-btn>
          </q-bar>

          <q-card-section class="node-info-dialog__head">
            <div class="node-info-dialog__kicker">Chart preview</div>
            <div class="node-info-dialog__title node-info-dialog__title-row">
              <q-icon
                :name="chartIcon"
                size="sm"
              />
              <span>{{ previewDialogTitleResolved }}</span>
              <q-chip
                v-if="chartMetaLabel"
                dense
                outline
                color="primary"
              >
                {{ chartMetaLabel }}
              </q-chip>
            </div>
          </q-card-section>

          <q-card-section class="node-info-dialog__body">
            <div
              :ref="bindPlotDialogHostRef"
              :class="[`${cssPrefix}-plot-host`, `${cssPrefix}-plot-host--dialog`]"
            />
          </q-card-section>
        </q-card>
      </q-dialog>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import PlotlyTablePreview from '../../PlotlyTable/PlotlyTablePreview.vue';

const props = defineProps({
  cssPrefix: { type: String, required: true },
  connectEmptyText: { type: String, required: true },
  introIcon: { type: String, required: true },
  introText: { type: String, required: true },
  settingsHint: { type: String, default: '' },
  chartIcon: { type: String, required: true },
  chartTitle: { type: String, required: true },
  previewDialogTitle: { type: String, default: '' },
  applyLabel: { type: String, required: true },
  applyEmptyHint: { type: String, required: true },
  hasUpstreamData: { type: Boolean, required: true },
  hasUpstreamTable: { type: Boolean, required: true },
  upstreamStatsSummary: { type: String, default: '' },
  sourceResponseData: { type: Object, default: null },
  previewMaxRows: { type: Number, required: true },
  plotlyFigure: { type: [Object, null], default: null },
  applying: { type: Boolean, default: false },
  responseMessage: { type: String, default: '' },
  chartMetaLabel: { type: String, default: '' },
  canApply: { type: Boolean, default: false },
  chartPreviewOpen: { type: Boolean, default: false },
  chartPreviewMaximized: { type: Boolean, default: false },
  setPlotHostRef: { type: Function, default: null },
  setPlotDialogHostRef: { type: Function, default: null },
});

const emit = defineEmits([
  'apply',
  'open-preview',
  'update:previewMaxRows',
  'update:chartPreviewOpen',
  'update:chartPreviewMaximized',
]);

const previewDialogTitleResolved = computed(
  () => props.previewDialogTitle || props.chartTitle,
);

const previewMaxRowsModel = computed({
  get: () => props.previewMaxRows,
  set: (value) => emit('update:previewMaxRows', value),
});

function bindPlotHostRef(el) {
  props.setPlotHostRef?.(el);
}

function bindPlotDialogHostRef(el) {
  props.setPlotDialogHostRef?.(el);
}
</script>

<style scoped lang="scss">
@import '../../../../css/node-panel-shared.scss';

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}

.chart-settings-section {
  flex-shrink: 0;
}

.chart-result-section {
  flex-shrink: 0;
}

@mixin plotly-chart-plot-host($prefix) {
  .#{$prefix}-plot-section {
    flex: 1 1 auto;
    min-height: min(360px, 45vh);
    display: flex;
    flex-direction: column;
  }

  .#{$prefix}-plot-host {
    position: relative;
    min-height: min(320px, 42vh);
    width: 100%;
    border-radius: var(--enp-radius-sm, 10px);
    border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
    background: rgba(2, 6, 23, 0.35);
    overflow: hidden;

    :deep(.modebar) {
      position: absolute !important;
      top: 0 !important;
      right: 0 !important;
      left: auto !important;
      bottom: auto !important;
      transform: none !important;
      display: flex !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
      align-items: center !important;
      background: transparent !important;
    }

    :deep(.modebar-group) {
      display: inline-flex !important;
      flex-direction: row !important;
      float: none !important;
      background: transparent !important;
      padding: 0 !important;
      margin: 0 !important;
    }

    :deep(.modebar-btn) {
      background: transparent !important;
    }
  }

  .#{$prefix}-plot-host--loading {
    opacity: 0.65;
  }

  .#{$prefix}-expand-btn {
    flex-shrink: 0;
  }

  .#{$prefix}-plot-host--dialog {
    flex: 1 1 auto;
    min-height: min(360px, 50vh);
    width: 100%;
  }
}

.bar-chart-node-container { @include plotly-chart-plot-host('bar-chart'); }
.line-chart-node-container { @include plotly-chart-plot-host('line-chart'); }
.pie-chart-node-container { @include plotly-chart-plot-host('pie-chart'); }
.scatter-plot-node-container { @include plotly-chart-plot-host('scatter-plot'); }
.box-plot-node-container { @include plotly-chart-plot-host('box-plot'); }
.heatmap-node-container { @include plotly-chart-plot-host('heatmap'); }
.time-series-node-container { @include plotly-chart-plot-host('time-series'); }
.treemap-node-container { @include plotly-chart-plot-host('treemap'); }

@mixin time-series-plotly-overrides {
  :deep(.rangeslider-container .scatterlayer) {
    display: none;
  }

  :deep(.rangeslider-mask) {
    fill: rgba(99, 102, 241, 0.16) !important;
  }

  :deep(.rangeslider-handle-min),
  :deep(.rangeslider-handle-max) {
    fill: rgba(148, 163, 184, 0.85) !important;
    stroke: rgba(226, 232, 240, 0.9) !important;
  }

  :deep(.rangeselector text) {
    fill: #e2e8f0 !important;
  }

  :deep(.rangeselector .rangeselector-button > rect) {
    fill: rgba(0, 0, 0, 0) !important;
    stroke: rgba(148, 163, 184, 0.45) !important;
  }

  :deep(.rangeselector .rangeselector-button.active > rect) {
    fill: rgba(99, 102, 241, 0.35) !important;
    stroke: rgba(129, 140, 248, 0.85) !important;
  }
}

.time-series-node-container {
  .time-series-plot-host {
    @include time-series-plotly-overrides;
  }
}
</style>

<style lang="scss">
.bar-chart-preview-dialog .q-dialog__inner,
.line-chart-preview-dialog .q-dialog__inner,
.pie-chart-preview-dialog .q-dialog__inner,
.scatter-plot-preview-dialog .q-dialog__inner,
.box-plot-preview-dialog .q-dialog__inner,
.heatmap-preview-dialog .q-dialog__inner,
.time-series-preview-dialog .q-dialog__inner,
.treemap-preview-dialog .q-dialog__inner {
  z-index: 7000;
}

.time-series-preview-dialog {
  .time-series-plot-host--dialog {
    .rangeslider-container .scatterlayer {
      display: none;
    }

    .rangeslider-mask {
      fill: rgba(99, 102, 241, 0.16) !important;
    }

    .rangeslider-handle-min,
    .rangeslider-handle-max {
      fill: rgba(148, 163, 184, 0.85) !important;
      stroke: rgba(226, 232, 240, 0.9) !important;
    }

    .rangeselector text {
      fill: #e2e8f0 !important;
    }

    .rangeselector .rangeselector-button > rect {
      fill: rgba(0, 0, 0, 0) !important;
      stroke: rgba(148, 163, 184, 0.45) !important;
    }

    .rangeselector .rangeselector-button.active > rect {
      fill: rgba(99, 102, 241, 0.35) !important;
      stroke: rgba(129, 140, 248, 0.85) !important;
    }
  }
}
</style>
