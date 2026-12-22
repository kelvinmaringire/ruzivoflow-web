/**
 * Registry of node configuration panels, keyed by the canonical panel name.
 *
 * Every entry is a dynamic `import()` thunk rather than a static import: the 45
 * panels are ~36k lines that between them reach Monaco, Plotly and the whole
 * `formData` catalogue. Statically importing them all put every panel in the
 * dialog's module graph, so opening any node paid for all of them — seconds of
 * module fetching in dev, and one oversized chunk in production. Loading only
 * the panel that was actually double-clicked keeps that cost proportional.
 *
 * This module deliberately holds no static panel imports, so it stays cheap to
 * import from the editor page for prefetching (see `preloadNodePanel`).
 */

const panelLoaders = {
  'Read JSON': () => import('src/components/Editor/DataManipulation/ReadJSON.vue'),
  'Read CSV': () => import('src/components/Editor/DataManipulation/ReadCSV.vue'),
  'Read Excel': () => import('src/components/Editor/DataManipulation/ReadExcel.vue'),
  Filter: () => import('src/components/Editor/DataManipulation/Filter.vue'),
  Aggregation: () => import('src/components/Editor/DataManipulation/Aggregation.vue'),
  Cleaning: () => import('src/components/Editor/DataManipulation/Cleaning.vue'),
  'Save File': () => import('src/components/Editor/DataManipulation/SaveFile.vue'),
  'Get API': () => import('src/components/Editor/DataManipulation/GetApi.vue'),
  'Read SQL': () => import('src/components/Editor/DataManipulation/ReadSQL.vue'),
  'Write SQL': () => import('src/components/Editor/MiscellaneousData/WriteSQL.vue'),
  Report: () => import('src/components/Editor/MiscellaneousData/Report.vue'),
  'Rest API': () => import('src/components/Editor/MiscellaneousData/RestAPI.vue'),
  'Python Code': () => import('src/components/Editor/MiscellaneousData/PythonCode.vue'),
  // The AI assistant's conversation history, opened from WorkflowAiPrompt.vue.
  'AI Assistant': () => import('src/components/Editor/MiscellaneousData/AIAssistant.vue'),
  'Bar Chart': () => import('src/components/Editor/Visualization/BarChart.vue'),
  'Box Plot': () => import('src/components/Editor/Visualization/BoxPlot.vue'),
  Heatmap: () => import('src/components/Editor/Visualization/Heatmap.vue'),
  'Line Chart': () => import('src/components/Editor/Visualization/LineChart.vue'),
  'Pie Chart': () => import('src/components/Editor/Visualization/PieChart.vue'),
  'Scatter Plot': () => import('src/components/Editor/Visualization/ScatterPlot.vue'),
  'Time Series': () => import('src/components/Editor/Visualization/TimeSeries.vue'),
  Treemap: () => import('src/components/Editor/Visualization/Treemap.vue'),
  Flatten: () => import('src/components/Editor/DataManipulation/Flatten.vue'),
  Inspect: () => import('src/components/Editor/DataManipulation/Inspect.vue'),
  'Schema Editor': () => import('src/components/Editor/DataManipulation/SchemaEditor.vue'),
  Merge: () => import('src/components/Editor/DataManipulation/Merge.vue'),
  'Fuzzy Join': () => import('src/components/Editor/MiscellaneousData/FuzzyJoin.vue'),
  'Send Mail': () => import('src/components/Editor/MiscellaneousData/SendMail.vue'),
  'Condition Router': () => import('src/components/Editor/MiscellaneousData/ConditionRouter.vue'),
  'Feature Rank': () => import('src/components/Editor/MachineLearning/FeatureRank.vue'),
  'Feature Select': () => import('src/components/Editor/MachineLearning/FeatureSelect.vue'),
  Preprocess: () => import('src/components/Editor/MachineLearning/Preprocess.vue'),
  'Split Data': () => import('src/components/Editor/MachineLearning/SplitData.vue'),
  Train: () => import('src/components/Editor/MachineLearning/Train.vue'),
  Evaluation: () => import('src/components/Editor/MachineLearning/Evaluation.vue'),
  Predict: () => import('src/components/Editor/MachineLearning/Predict.vue'),
  Clustering: () => import('src/components/Editor/MachineLearning/Clustering.vue'),
  'Text Loader': () => import('src/components/Editor/TextAI/TextLoader.vue'),
  'Text Cleaner': () => import('src/components/Editor/TextAI/TextCleaner.vue'),
  Tokenizer: () => import('src/components/Editor/TextAI/Tokenizer.vue'),
  'Text Embedding': () => import('src/components/Editor/TextAI/TextEmbedding.vue'),
  'Text Classification': () => import('src/components/Editor/TextAI/TextClassification.vue'),
  'Sentiment Analysis': () => import('src/components/Editor/TextAI/SentimentAnalysis.vue'),
  'Similarity Search': () => import('src/components/Editor/TextAI/SimilaritySearch.vue'),
  'Entity Recognition': () => import('src/components/Editor/TextAI/NER.vue'),
  'Save Document': () => import('src/components/Editor/TextAI/SaveDocument.vue'),
};

/** Backend may send snake_case or legacy labels; normalize to `panelLoaders` keys. */
const PANEL_ALIASES = {
  ai_assistant: 'AI Assistant',
  aiAssistant: 'AI Assistant',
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

/** Canonical panel key for a node item, or null when no panel matches. */
export function resolvePanelKey(nodeItem) {
  if (!nodeItem) return null;
  return [nodeItem.original_name, nodeItem.original_id]
    .filter((raw) => raw != null && raw !== '')
    .map((raw) => PANEL_ALIASES[raw] ?? raw)
    .find((key) => panelLoaders[key]) ?? null;
}

/** The dynamic-import thunk for a node item's panel, or null when none matches. */
export function resolvePanelLoader(nodeItem) {
  const key = resolvePanelKey(nodeItem);
  return key ? panelLoaders[key] : null;
}

/**
 * Start fetching a node's panel chunk without rendering it.
 *
 * Called on hover/pointerdown over a canvas node so the chunk is usually already
 * in flight — often resolved — by the time the second click of a double-click
 * lands. Failures are swallowed: this is a prefetch, and the real open path
 * reports errors.
 */
export function preloadNodePanel(nodeItem) {
  const loader = resolvePanelLoader(nodeItem);
  if (!loader) return;
  try {
    Promise.resolve(loader()).catch(() => {});
  } catch {
    /* prefetch is best-effort */
  }
}

export { panelLoaders, PANEL_ALIASES };
