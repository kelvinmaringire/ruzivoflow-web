import connectionRules from './nodeConnectionRules.json';

/** Canvas original_id/original_name variants -> nodeConnectionRules.json node key. */
const NODE_NAME_ALIASES = {
  read_csv: 'Read CSV',
  read_excel: 'Read Excel',
  read_json: 'Read JSON',
  get_api: 'Get API',
  API: 'Get API',
  api: 'Get API',
  inspect: 'Inspect',
  data_profile: 'Inspect',
  flatten: 'Flatten',
  flatten_records: 'Flatten',
  merge: 'Merge',
  join: 'Merge',
  cleaning: 'Cleaning',
  schema_editor: 'Schema Editor',
  filter: 'Filter',
  aggregation: 'Aggregation',
  save_file: 'Save File',
  bar_chart: 'Bar Chart',
  BarChart: 'Bar Chart',
  line_chart: 'Line Chart',
  LineChart: 'Line Chart',
  pie_chart: 'Pie Chart',
  PieChart: 'Pie Chart',
  scatter_plot: 'Scatter Plot',
  ScatterPlot: 'Scatter Plot',
  heatmap: 'Heatmap',
  Heatmap: 'Heatmap',
  time_series: 'Time Series',
  TimeSeries: 'Time Series',
  box_plot: 'Box Plot',
  BoxPlot: 'Box Plot',
  treemap: 'Treemap',
  Treemap: 'Treemap',
  split_data: 'Split Data',
  SplitData: 'Split Data',
  feature_select: 'Feature Select',
  FeatureSelect: 'Feature Select',
  preprocess: 'Preprocess',
  Preprocess: 'Preprocess',
  train: 'Train',
  Train: 'Train',
  evaluation: 'Evaluation',
  Evaluation: 'Evaluation',
  predict: 'Predict',
  Predict: 'Predict',
  clustering: 'Clustering',
  Clustering: 'Clustering',
  feature_rank: 'Feature Rank',
  FeatureRank: 'Feature Rank',
  python_code: 'Python Code',
  rest_api: 'Rest API',
  REST_API: 'Rest API',
  write_sql: 'Write SQL',
  WriteSQL: 'Write SQL',
  report: 'Report',
  Report: 'Report',
  send_mail: 'Send Mail',
  SendMail: 'Send Mail',
  condition_router: 'Condition Router',
  ConditionRouter: 'Condition Router',
  fuzzy_join: 'Fuzzy Join',
  FuzzyJoin: 'Fuzzy Join',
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
  ner: 'Entity Recognition',
  NER: 'Entity Recognition',
  named_entity_recognition: 'Entity Recognition',
  'Named Entity Recognition': 'Entity Recognition',
  extract_entities: 'Entity Recognition',
  save_document: 'Save Document',
  saveDocument: 'Save Document',
  write_document: 'Save Document',
  search_similar: 'Similarity Search',
};

function ruleNodeName(nodeItem) {
  const candidates = [nodeItem?.original_name, nodeItem?.name, nodeItem?.original_id];
  const resolved = candidates
    .filter(Boolean)
    .map((raw) => (connectionRules.nodes[raw] ? raw : NODE_NAME_ALIASES[raw]))
    .find(Boolean);
  return resolved || null;
}

function ruleFor(nodeItem) {
  const name = ruleNodeName(nodeItem);
  return name ? connectionRules.nodes[name] : null;
}

function portType(port) {
  return typeof port === 'string' ? port : (port.accepts || port.produces);
}

function outputTypes(rule) {
  return (rule.outputs || []).map(portType);
}

function inputPortTypes(rule) {
  return (rule.inputs || []).map(portType);
}

function expandCompatibleTypes(type) {
  const extra = connectionRules.dataTypes?.[type]?.canConnectTo || [];
  return [type, ...extra];
}

function isDenied(outputType, targetCategory) {
  return (connectionRules.rules.deny || []).some(
    ([denyType, denyCategory]) => denyType === outputType && denyCategory === targetCategory,
  );
}

/** Max incoming connections a node accepts = number of declared input ports (0 for sources). */
export function maxIncomingConnections(nodeItem) {
  const rule = ruleFor(nodeItem);
  return rule ? (rule.inputs || []).length : 1;
}

/**
 * Evaluate whether a new connection sourceNodeItem -> targetNodeItem is allowed.
 * existingSourceNodeItems are the node items already connected INTO targetNodeItem
 * (used to work out which input ports are still free, e.g. Predict's model/data slots).
 * Returns { allowed: boolean, reason?: string }.
 */
export function evaluateConnection(sourceNodeItem, targetNodeItem, existingSourceNodeItems = []) {
  if (!sourceNodeItem || !targetNodeItem) {
    return { allowed: false, reason: 'Unknown node.' };
  }
  if (sourceNodeItem.html_id === targetNodeItem.html_id) {
    return { allowed: false, reason: 'A node cannot connect to itself.' };
  }

  const sourceRule = ruleFor(sourceNodeItem);
  const targetRule = ruleFor(targetNodeItem);
  if (!sourceRule || !targetRule) {
    return { allowed: false, reason: 'This node type is not connectable.' };
  }

  const sourceOutputs = outputTypes(sourceRule);
  if (!sourceOutputs.length) {
    return {
      allowed: false,
      reason: `${sourceNodeItem.name || 'This node'} has no output — it cannot connect to anything.`,
    };
  }

  const targetPorts = inputPortTypes(targetRule);
  if (!targetPorts.length) {
    return {
      allowed: false,
      reason: `${targetNodeItem.name || 'This node'} does not accept incoming connections.`,
    };
  }

  // Greedy port accounting: remove one matching slot per already-connected
  // source. The slot match widens types exactly as the acceptance check below
  // does — an already-connected source has to consume the same slot it was
  // allowed through. Comparing raw output types here instead let a second
  // source into Send Mail, whose one port is typed "attachment" while its
  // sources output "table"/"document": nothing was seen as occupying the slot,
  // so the port never filled up.
  const remaining = [...targetPorts];
  existingSourceNodeItems.forEach((existing) => {
    const existingRule = ruleFor(existing);
    if (!existingRule) return;
    const existingOutputs = outputTypes(existingRule);
    const matchIdx = remaining.findIndex(
      (slot) => existingOutputs.some((type) => expandCompatibleTypes(type).includes(slot)),
    );
    if (matchIdx !== -1) remaining.splice(matchIdx, 1);
  });

  if (remaining.length === 0) {
    const reason = targetPorts.length > 1
      ? `${targetNodeItem.name} already has all ${targetPorts.length} of its incoming connections filled.`
      : `${targetNodeItem.name} accepts only one incoming connection.`;
    return { allowed: false, reason };
  }

  const matchedType = sourceOutputs.find(
    (type) => remaining.some((slot) => expandCompatibleTypes(type).includes(slot)),
  );
  if (!matchedType) {
    return {
      allowed: false,
      reason: `${sourceNodeItem.name} outputs "${sourceOutputs.join('/')}", but ${targetNodeItem.name} only accepts "${remaining.join('/')}".`,
    };
  }

  if (isDenied(matchedType, targetRule.category)) {
    return {
      allowed: false,
      reason: `${sourceNodeItem.name} cannot connect directly to a ${targetRule.category.replace('_', ' ')} node like ${targetNodeItem.name}.`,
    };
  }

  return { allowed: true };
}
