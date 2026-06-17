<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    :maximized="maximizedToggle"
    transition-show="slide-up"
    transition-hide="slide-down"
  >
    <q-card
      class="node-info-dialog"
      :class="{ 'node-info-dialog--maximized': maximizedToggle }"
    >
      <q-bar class="node-info-dialog__bar">
        <q-space />
        <q-btn dense flat icon="minimize" @click="maximizedToggle = false"
        :disable="!maximizedToggle">
          <q-tooltip v-if="maximizedToggle" class="bg-white text-primary">Minimize</q-tooltip>
        </q-btn>
        <q-btn dense flat icon="crop_square" @click="maximizedToggle = true"
        :disable="maximizedToggle">
          <q-tooltip v-if="!maximizedToggle" class="bg-white text-primary">Maximize</q-tooltip>
        </q-btn>
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip class="bg-white text-primary">Close</q-tooltip>
        </q-btn>
      </q-bar>

      <q-card-section class="node-info-dialog__head">
        <div class="node-info-dialog__kicker">Configuration</div>
        <div class="text-h6 node-info-dialog__title">{{ nodeItem.name }}</div>
      </q-card-section>

      <q-card-section class="node-info-dialog__body">
        <component
          v-if="panelComponent"
          :is="panelComponent"
          :nodeItemId="nodeItem.id"
        />
        <div
          v-else-if="nodeItem"
          class="editor-node-panel node-info-dialog__unknown"
        >
          <div class="editor-node-empty text-center q-pa-xl">
            <q-icon
              name="extension_off"
              size="3em"
              class="q-mb-md"
            />
            <div class="text-body1">
              No configuration panel is available for this node type
              ({{ nodeItem.original_name || nodeItem.original_id || 'unknown' }}).
            </div>
          </div>
        </div>
      </q-card-section>

    </q-card>
  </q-dialog>
</template>

<script setup>
import {
  defineProps, defineEmits, ref, computed,
} from 'vue';
import ReadCSV from 'src/components/Editor/DataManipulation/ReadCSV.vue';
import ReadExcel from 'src/components/Editor/DataManipulation/ReadExcel.vue';
import ReadJSON from 'src/components/Editor/DataManipulation/ReadJSON.vue';
import Filter from 'src/components/Editor/DataManipulation/Filter.vue';
import Aggregation from 'src/components/Editor/DataManipulation/Aggregation.vue';
import Cleaning from 'src/components/Editor/DataManipulation/Cleaning.vue';
import SaveFile from 'src/components/Editor/DataManipulation/SaveFile.vue';
import GetApi from 'src/components/Editor/DataManipulation/GetApi.vue';
import RestAPI from 'src/components/Editor/MiscellaneousData/RestAPI.vue';
import PythonCode from 'src/components/Editor/MiscellaneousData/PythonCode.vue';
import BarChart from 'src/components/Editor/Visualization/BarChart.vue';
import Flatten from 'src/components/Editor/DataManipulation/Flatten.vue';
import Inspect from 'src/components/Editor/DataManipulation/Inspect.vue';
import SchemaEditor from 'src/components/Editor/DataManipulation/SchemaEditor.vue';
import Merge from 'src/components/Editor/DataManipulation/Merge.vue';
import FuzzyJoin from 'src/components/Editor/MiscellaneousData/FuzzyJoin.vue';
import Scraper from 'src/components/Editor/MiscellaneousData/Scraper.vue';
import SavePipeline from 'src/components/Editor/MiscellaneousData/SavePipeline.vue';
import LoadPipeline from 'src/components/Editor/MiscellaneousData/LoadPipeline.vue';
import Scheduler from 'src/components/Editor/MiscellaneousData/Scheduler.vue';
import HyperTuning from 'src/components/Editor/MachineLearning/HyperTuning.vue';
import Train from 'src/components/Editor/MachineLearning/Train.vue';
import Evaluation from 'src/components/Editor/MachineLearning/Evaluation.vue';
import ThresholdTuner from 'src/components/Editor/MachineLearning/ThresholdTuner.vue';
import Predict from 'src/components/Editor/MachineLearning/Predict.vue';
import SaveModel from 'src/components/Editor/MachineLearning/SaveModel.vue';
import LoadModel from 'src/components/Editor/MachineLearning/LoadModel.vue';

const props = defineProps({
  modelValue: Boolean,
  nodeItem: Object,
});

const maximizedToggle = ref(false); // Starts minimized

defineEmits(['update:modelValue']);

const componentMap = {
  'Read JSON': ReadJSON,
  'Read CSV': ReadCSV,
  'Read Excel': ReadExcel,
  Filter,
  Aggregation,
  Cleaning,
  'Save File': SaveFile,
  'Get API': GetApi,
  'Rest API': RestAPI,
  'Python Code': PythonCode,
  'Bar Chart': BarChart,
  Flatten,
  Inspect,
  'Schema Editor': SchemaEditor,
  Merge,
  Join: Merge,
  'Join / Merge': Merge,
  'Fuzzy Join': FuzzyJoin,
  FuzzyJoin,
  Scraper,
  'Web Scraper': Scraper,
  'Save Pipeline': SavePipeline,
  SavePipeline,
  'Load Pipeline': LoadPipeline,
  LoadPipeline,
  Scheduler,
  'Schedule Pipeline': Scheduler,
  'Schedule pipeline': Scheduler,
  'Hyper Tuning': HyperTuning,
  HyperTuning,
  Train,
  Evaluation,
  'Threshold Tuner': ThresholdTuner,
  ThresholdTuner,
  Predict,
  'Save Model': SaveModel,
  SaveModel,
  'Load Model': LoadModel,
  LoadModel,
};

/** Backend may send snake_case or legacy labels; normalize to `componentMap` keys. */
const PANEL_ALIASES = {
  get_api: 'Get API',
  API: 'Get API',
  api: 'Get API',
  rest_api: 'Rest API',
  REST_API: 'Rest API',
  filter: 'Filter',
  aggregation: 'Aggregation',
  cleaning: 'Cleaning',
  bar_chart: 'Bar Chart',
  BarChart: 'Bar Chart',
  plotly_bar: 'Bar Chart',
  plotly_bar_chart: 'Bar Chart',
  'Plotly Bar': 'Bar Chart',
  'Plotly Bar Chart': 'Bar Chart',
  visualization_bar_chart: 'Bar Chart',
  flatten: 'Flatten',
  flatten_records: 'Flatten',
  FLATTEN: 'Flatten',
  inspect: 'Inspect',
  data_profile: 'Inspect',
  INSPECT: 'Inspect',
  schema_editor: 'Schema Editor',
  'Schema Editor': 'Schema Editor',
  data_types: 'Schema Editor',
  column_manager: 'Schema Editor',
  schema_mapper: 'Schema Editor',
  merge: 'Merge',
  join: 'Merge',
  join_merge: 'Merge',
  'Join/Merge': 'Merge',
  fuzzy_join: 'Fuzzy Join',
  FuzzyJoin: 'Fuzzy Join',
  'fuzzy-join': 'Fuzzy Join',
  scraper: 'Scraper',
  web_scraper: 'Scraper',
  'Web Scraper': 'Scraper',
  save_pipeline: 'Save Pipeline',
  SavePipeline: 'Save Pipeline',
  'save-pipeline': 'Save Pipeline',
  pipeline_export: 'Save Pipeline',
  load_pipeline: 'Load Pipeline',
  LoadPipeline: 'Load Pipeline',
  'load-pipeline': 'Load Pipeline',
  pipeline_import: 'Load Pipeline',
  schedule_pipeline: 'Schedule Pipeline',
  scheduler: 'Schedule Pipeline',
  schedulePipeline: 'Schedule Pipeline',
  'schedule-pipeline': 'Schedule Pipeline',
  hyper_tuning: 'Hyper Tuning',
  HyperTuning: 'Hyper Tuning',
  'hyper-tuning': 'Hyper Tuning',
  'Hyper Tuning': 'Hyper Tuning',
  hyperparameter_tuning: 'Hyper Tuning',
  'hyperparameter-tuning': 'Hyper Tuning',
  train: 'Train',
  Train: 'Train',
  'train-model': 'Train',
  train_model: 'Train',
  evaluation: 'Evaluation',
  Evaluation: 'Evaluation',
  evaluate: 'Evaluation',
  model_evaluation: 'Evaluation',
  threshold_tuner: 'Threshold Tuner',
  thresholdTuner: 'Threshold Tuner',
  ThresholdTuner: 'Threshold Tuner',
  'threshold-tuner': 'Threshold Tuner',
  threshold_optimizer: 'Threshold Tuner',
  predict: 'Predict',
  Predict: 'Predict',
  prediction: 'Predict',
  model_predict: 'Predict',
  save_model: 'Save Model',
  SaveModel: 'Save Model',
  'save-model': 'Save Model',
  model_export: 'Save Model',
  load_model: 'Load Model',
  LoadModel: 'Load Model',
  'load-model': 'Load Model',
  model_import: 'Load Model',
};

function resolvePanelKey(raw) {
  if (raw == null || raw === '') return null;
  return PANEL_ALIASES[raw] ?? raw;
}

const panelComponent = computed(() => {
  const item = props.nodeItem;
  if (!item) return null;
  const byName = resolvePanelKey(item.original_name) ?? item.original_name;
  const byId = resolvePanelKey(item.original_id) ?? item.original_id;
  return componentMap[byName] || componentMap[byId] || null;
});
</script>

<style scoped lang="scss">
@import '../../css/node-panel-shared.scss';

.node-info-dialog {
  width: 100%;
  max-width: min(960px, 96vw);
  max-height: min(90vh, 100dvh - 24px);
  border-radius: $enp-radius-dialog;
  border: 1px solid $enp-border;
  background: linear-gradient(165deg, $enp-slate-98 0%, $enp-slate-92 100%);
  box-shadow: 0 24px 48px $enp-shadow-dialog;
  overflow: hidden;
  color: $enp-text;
  display: flex;
  flex-direction: column;
}

.node-info-dialog--maximized {
  max-width: none;
  max-height: none;
  width: 100%;
  height: 100%;
  min-height: 0;
  border-radius: 0;
}

.node-info-dialog__bar {
  flex-shrink: 0;
  border-bottom: 1px solid $enp-border-soft;
  background: $enp-deep-38;
  min-height: 40px;
  color: $enp-text;
}

.node-info-dialog :deep(.node-info-dialog__bar .q-btn) {
  color: rgba(226, 232, 240, 0.92);
}

.node-info-dialog :deep(.node-info-dialog__bar .q-btn:hover) {
  color: $enp-accent;
  background: $enp-accent-soft;
}

.node-info-dialog__head {
  flex-shrink: 0;
  padding-top: 16px;
  padding-bottom: 8px;
  background: rgba(2, 6, 23, 0.2);
  border-bottom: 1px solid $enp-border-soft;
}

.node-info-dialog__body {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 8px 8px 12px;
}

.node-info-dialog__kicker {
  font-size: 11px;
  line-height: 1.2;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(226, 232, 240, 0.6);
  margin-bottom: 6px;
}

.node-info-dialog__title {
  color: $enp-text-bright;
  font-weight: 700;
  letter-spacing: 0.02em;
  line-height: 1.25;
}
</style>
