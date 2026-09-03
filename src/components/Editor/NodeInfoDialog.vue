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
        <q-btn
          dense
          flat
          :icon="maximizedToggle ? 'filter_none' : 'crop_square'"
          @click="maximizedToggle = !maximizedToggle"
        >
          <q-tooltip class="bg-white text-primary">
            {{ maximizedToggle ? 'Restore down' : 'Maximize' }}
          </q-tooltip>
        </q-btn>
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip class="bg-white text-primary">Close</q-tooltip>
        </q-btn>
      </q-bar>

      <q-card-section class="node-info-dialog__head">
        <div class="row items-center no-wrap">
          <div class="col min-width-0">
            <div class="node-info-dialog__kicker">Configuration</div>
            <div class="text-subtitle2 node-info-dialog__title">{{ nodeItem.name }}</div>
          </div>
          <q-btn
            v-if="panelComponent"
            flat
            no-caps
            color="warning"
            icon="clear_all"
            label="Clear"
            class="node-info-dialog__clear q-ml-sm"
            :loading="clearingPanel"
            @click="onClearPanelConfiguration"
          />
        </div>
      </q-card-section>

      <q-card-section class="node-info-dialog__body">
        <component
          v-if="panelComponent"
          ref="panelRef"
          :is="panelComponent"
          :nodeItemId="nodeItem.id"
        />
        <div
          v-else
          class="editor-node-panel node-info-dialog__unknown"
        >
          <div class="editor-node-empty text-center q-pa-lg">
            <q-icon
              name="extension_off"
              size="2em"
              class="q-mb-sm"
            />
            <div class="text-body2">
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
import { ref, computed } from 'vue';
import ReadCSV from 'src/components/Editor/DataManipulation/ReadCSV.vue';
import ReadExcel from 'src/components/Editor/DataManipulation/ReadExcel.vue';
import ReadJSON from 'src/components/Editor/DataManipulation/ReadJSON.vue';
import Filter from 'src/components/Editor/DataManipulation/Filter.vue';
import Aggregation from 'src/components/Editor/DataManipulation/Aggregation.vue';
import Cleaning from 'src/components/Editor/DataManipulation/Cleaning.vue';
import SaveFile from 'src/components/Editor/DataManipulation/SaveFile.vue';
import GetApi from 'src/components/Editor/DataManipulation/GetApi.vue';
import ReadSQL from 'src/components/Editor/DataManipulation/ReadSQL.vue';
import RestAPI from 'src/components/Editor/MiscellaneousData/RestAPI.vue';
import WriteSQL from 'src/components/Editor/MiscellaneousData/WriteSQL.vue';
import Report from 'src/components/Editor/MiscellaneousData/Report.vue';
import PythonCode from 'src/components/Editor/MiscellaneousData/PythonCode.vue';
import BarChart from 'src/components/Editor/Visualization/BarChart.vue';
import BoxPlot from 'src/components/Editor/Visualization/BoxPlot.vue';
import Heatmap from 'src/components/Editor/Visualization/Heatmap.vue';
import LineChart from 'src/components/Editor/Visualization/LineChart.vue';
import PieChart from 'src/components/Editor/Visualization/PieChart.vue';
import ScatterPlot from 'src/components/Editor/Visualization/ScatterPlot.vue';
import TimeSeries from 'src/components/Editor/Visualization/TimeSeries.vue';
import Treemap from 'src/components/Editor/Visualization/Treemap.vue';
import Flatten from 'src/components/Editor/DataManipulation/Flatten.vue';
import Inspect from 'src/components/Editor/DataManipulation/Inspect.vue';
import SchemaEditor from 'src/components/Editor/DataManipulation/SchemaEditor.vue';
import Merge from 'src/components/Editor/DataManipulation/Merge.vue';
import FuzzyJoin from 'src/components/Editor/MiscellaneousData/FuzzyJoin.vue';
import SendMail from 'src/components/Editor/MiscellaneousData/SendMail.vue';
import ConditionRouter from 'src/components/Editor/MiscellaneousData/ConditionRouter.vue';
import FeatureRank from 'src/components/Editor/MachineLearning/FeatureRank.vue';
import FeatureSelect from 'src/components/Editor/MachineLearning/FeatureSelect.vue';
import Preprocess from 'src/components/Editor/MachineLearning/Preprocess.vue';
import SplitData from 'src/components/Editor/MachineLearning/SplitData.vue';
import Train from 'src/components/Editor/MachineLearning/Train.vue';
import Evaluation from 'src/components/Editor/MachineLearning/Evaluation.vue';
import Predict from 'src/components/Editor/MachineLearning/Predict.vue';
import Clustering from 'src/components/Editor/MachineLearning/Clustering.vue';
import TextLoader from 'src/components/Editor/TextAI/TextLoader.vue';
import TextCleaner from 'src/components/Editor/TextAI/TextCleaner.vue';
import Tokenizer from 'src/components/Editor/TextAI/Tokenizer.vue';
import TextEmbedding from 'src/components/Editor/TextAI/TextEmbedding.vue';
import TextClassification from 'src/components/Editor/TextAI/TextClassification.vue';
import SentimentAnalysis from 'src/components/Editor/TextAI/SentimentAnalysis.vue';
import SimilaritySearch from 'src/components/Editor/TextAI/SimilaritySearch.vue';
import NER from 'src/components/Editor/TextAI/NER.vue';
import SaveDocument from 'src/components/Editor/TextAI/SaveDocument.vue';

const props = defineProps({
  modelValue: Boolean,
  nodeItem: Object,
});

const maximizedToggle = ref(false);
const panelRef = ref(null);
const clearingPanel = ref(false);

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
  'Read SQL': ReadSQL,
  'Write SQL': WriteSQL,
  Report,
  'Rest API': RestAPI,
  'Python Code': PythonCode,
  'Bar Chart': BarChart,
  'Box Plot': BoxPlot,
  Heatmap,
  'Line Chart': LineChart,
  'Pie Chart': PieChart,
  'Scatter Plot': ScatterPlot,
  'Time Series': TimeSeries,
  Treemap,
  Flatten,
  Inspect,
  'Schema Editor': SchemaEditor,
  Merge,
  'Fuzzy Join': FuzzyJoin,
  'Send Mail': SendMail,
  'Condition Router': ConditionRouter,
  'Feature Rank': FeatureRank,
  'Feature Select': FeatureSelect,
  Preprocess,
  'Split Data': SplitData,
  Train,
  Evaluation,
  Predict,
  Clustering,
  'Text Loader': TextLoader,
  'Text Cleaner': TextCleaner,
  Tokenizer,
  'Text Embedding': TextEmbedding,
  'Text Classification': TextClassification,
  'Sentiment Analysis': SentimentAnalysis,
  'Similarity Search': SimilaritySearch,
  'Entity Recognition': NER,
  'Save Document': SaveDocument,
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
  read_csv: 'Read CSV',
  read_json: 'Read JSON',
  read_excel: 'Read Excel',
  read_sql: 'Read SQL',
  write_sql: 'Write SQL',
  WriteSQL: 'Write SQL',
  report: 'Report',
  save_file: 'Save File',
  bar_chart: 'Bar Chart',
  BarChart: 'Bar Chart',
  plotly_bar: 'Bar Chart',
  plotly_bar_chart: 'Bar Chart',
  'Plotly Bar': 'Bar Chart',
  'Plotly Bar Chart': 'Bar Chart',
  visualization_bar_chart: 'Bar Chart',
  line_chart: 'Line Chart',
  LineChart: 'Line Chart',
  pie_chart: 'Pie Chart',
  PieChart: 'Pie Chart',
  scatter_plot: 'Scatter Plot',
  ScatterPlot: 'Scatter Plot',
  box_plot: 'Box Plot',
  BoxPlot: 'Box Plot',
  heatmap: 'Heatmap',
  Heatmap: 'Heatmap',
  time_series: 'Time Series',
  TimeSeries: 'Time Series',
  treemap: 'Treemap',
  Treemap: 'Treemap',
  flatten: 'Flatten',
  flatten_records: 'Flatten',
  FLATTEN: 'Flatten',
  inspect: 'Inspect',
  data_profile: 'Inspect',
  INSPECT: 'Inspect',
  schema_editor: 'Schema Editor',
  data_types: 'Schema Editor',
  column_manager: 'Schema Editor',
  schema_mapper: 'Schema Editor',
  merge: 'Merge',
  join: 'Merge',
  Join: 'Merge',
  join_merge: 'Merge',
  'Join/Merge': 'Merge',
  'Join / Merge': 'Merge',
  fuzzy_join: 'Fuzzy Join',
  FuzzyJoin: 'Fuzzy Join',
  'fuzzy-join': 'Fuzzy Join',
  send_mail: 'Send Mail',
  SendMail: 'Send Mail',
  'send-mail': 'Send Mail',
  send_email: 'Send Mail',
  condition_router: 'Condition Router',
  ConditionRouter: 'Condition Router',
  'condition-router': 'Condition Router',
  feature_rank: 'Feature Rank',
  FeatureRank: 'Feature Rank',
  feature_select: 'Feature Select',
  feature_selection: 'Feature Select',
  FeatureSelect: 'Feature Select',
  'Feature Selection': 'Feature Select',
  preprocess: 'Preprocess',
  Preprocess: 'Preprocess',
  split_data: 'Split Data',
  SplitData: 'Split Data',
  train: 'Train',
  'train-model': 'Train',
  train_model: 'Train',
  evaluation: 'Evaluation',
  evaluate: 'Evaluation',
  model_evaluation: 'Evaluation',
  predict: 'Predict',
  prediction: 'Predict',
  model_predict: 'Predict',
  clustering: 'Clustering',
  Clustering: 'Clustering',
  text_loader: 'Text Loader',
  textLoader: 'Text Loader',
  load_text: 'Text Loader',
  text_cleaner: 'Text Cleaner',
  textCleaner: 'Text Cleaner',
  clean_text: 'Text Cleaner',
  tokenizer: 'Tokenizer',
  tokenize: 'Tokenizer',
  text_embedding: 'Text Embedding',
  textEmbedding: 'Text Embedding',
  embed_text: 'Text Embedding',
  text_classification: 'Text Classification',
  textClassification: 'Text Classification',
  classify_text: 'Text Classification',
  sentiment_analysis: 'Sentiment Analysis',
  sentimentAnalysis: 'Sentiment Analysis',
  sentiment: 'Sentiment Analysis',
  similarity_search: 'Similarity Search',
  similaritySearch: 'Similarity Search',
  search_similar: 'Similarity Search',
  ner: 'Entity Recognition',
  NER: 'Entity Recognition',
  named_entity_recognition: 'Entity Recognition',
  'Named Entity Recognition': 'Entity Recognition',
  extract_entities: 'Entity Recognition',
  save_document: 'Save Document',
  saveDocument: 'Save Document',
  write_document: 'Save Document',
};

const panelComponent = computed(() => {
  const item = props.nodeItem;
  if (!item) return null;
  const matchKey = [item.original_name, item.original_id]
    .filter((raw) => raw != null && raw !== '')
    .map((raw) => PANEL_ALIASES[raw] ?? raw)
    .find((key) => componentMap[key]);
  return matchKey ? componentMap[matchKey] : null;
});

function onClearPanelConfiguration() {
  if (clearingPanel.value || !panelRef.value?.clearConfiguration) return;
  clearingPanel.value = true;
  try {
    panelRef.value.clearConfiguration();
  } finally {
    clearingPanel.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../css/node-panel-shared.scss';

.node-info-dialog__clear {
  flex-shrink: 0;
}

.node-info-dialog__clear:hover {
  background: rgba(251, 191, 36, 0.12);
}

// Compact typography and controls inside nested node panels
.node-info-dialog :deep(.text-h4) { font-size: 1.125rem; line-height: 1.3; }
.node-info-dialog :deep(.text-h5) { font-size: 1rem; line-height: 1.3; }
.node-info-dialog :deep(.text-h6) { font-size: 0.9375rem; line-height: 1.3; }
.node-info-dialog :deep(.text-subtitle1) { font-size: 0.875rem; line-height: 1.35; }
.node-info-dialog :deep(.text-subtitle2) { font-size: 0.8125rem; line-height: 1.35; }
.node-info-dialog :deep(.text-body1) { font-size: 0.8125rem; line-height: 1.4; }
.node-info-dialog :deep(.text-body2) { font-size: 0.75rem; line-height: 1.4; }
.node-info-dialog :deep(.text-caption) { font-size: 0.6875rem; line-height: 1.35; }

.node-info-dialog :deep(.editor-node-panel) {
  padding: 8px;
  min-height: min(360px, 50vh);
}

.node-info-dialog :deep(.q-field) {
  font-size: 12px;
}

.node-info-dialog :deep(.q-field__label) {
  font-size: 11px;
}

.node-info-dialog :deep(.q-field__native),
.node-info-dialog :deep(.q-field__input) {
  font-size: 12px;
}

.node-info-dialog :deep(.q-btn) {
  font-size: 11px;
}

.node-info-dialog :deep(.q-btn .q-icon) {
  font-size: 1.15em;
  color: inherit;
}

.node-info-dialog :deep(.node-info-dialog__clear.q-btn) {
  min-height: 36px;
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 600;
}

.node-info-dialog :deep(.node-info-dialog__clear.q-btn .q-icon) {
  font-size: 1.35em;
}

.node-info-dialog :deep(.q-table) {
  font-size: 11px;
}

.node-info-dialog :deep(.q-table th),
.node-info-dialog :deep(.q-table td),
.node-info-dialog :deep(.editor-node-panel .table-container th),
.node-info-dialog :deep(.editor-node-panel .table-container td) {
  padding: 4px 8px;
  font-size: 11px;
}

.node-info-dialog :deep(.q-item__label) {
  font-size: 12px;
}

.node-info-dialog :deep(.q-item__label--caption) {
  font-size: 10px;
}

.node-info-dialog :deep(.editor-node-intro) {
  font-size: 11px;
}

.node-info-dialog :deep(.editor-node-intro__text) {
  font-size: 0.75rem;
}

.node-info-dialog :deep(.q-chip) {
  font-size: 10px;
}

.node-info-dialog :deep(.editor-node-panel .response-body-pretty),
.node-info-dialog :deep(.editor-node-panel .response-body-raw) {
  font-size: 10px;
}

.node-info-dialog :deep(.editor-node-placeholder),
.node-info-dialog :deep(.editor-node-empty) {
  padding: 12px;
  min-height: min(160px, 22vh);
}
</style>
