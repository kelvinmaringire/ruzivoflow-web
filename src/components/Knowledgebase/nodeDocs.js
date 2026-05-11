/**
 * Curated documentation for Node Editor nodes.
 * Keys must match backend `node.name` where possible (same names as NodeInfoDialog componentMap).
 */

export const ANCHOR_LEGEND = [
  {
    type: 'sourceAnchor',
    title: 'Output only',
    short: 'Right-side port',
    body: 'This node can only send data to downstream nodes. Connect from the dot on the right edge to another node’s left port.',
  },
  {
    type: 'targetAnchor',
    title: 'Input only',
    short: 'Left-side port',
    body: 'This node only receives data. Connect an upstream node’s right port to the dot on the left edge.',
  },
  {
    type: 'sourceTargetAnchor',
    title: 'Input and output',
    short: 'Left + right ports',
    body: 'This node can both receive data from the left and pass results to the right—typical for transforms.',
  },
];

const docs = {
  'Read CSV': {
    tagline: 'Load a comma-separated values file into the workflow as a previewable dataset.',
    whenToUse: 'You have tabular data in .csv format stored in your Documents (or you want to upload one). Use this as the first step in many pipelines.',
    inputs: 'None (this is usually a workflow source).',
    outputs: 'After you click **Send**, the backend fills `response_data`: an HTML table preview (`html_table`) and statistics (`stats`: row count, column count, `column_names`). Downstream nodes read that metadata.',
    formData: [
      { key: 'file_id', description: 'ID of the selected document from your library (collection 4, CSV).' },
      { key: 'node_item_id', description: 'Current node instance ID (set by the UI).' },
    ],
    configureSteps: [
      'Double-click the node to open its panel.',
      'Choose **Select File**, pick or upload a CSV.',
      'Click **Send** to submit `formData` and load the preview.',
    ],
    exampleWorkflow: 'Read CSV → Select Columns → Save File',
    tips: [
      'Only your own uploaded documents in the data collection appear in the picker.',
      'The preview is sanitized HTML—safe to render in the app.',
    ],
  },
  'Read Excel': {
    tagline: 'Load an Excel workbook (.xlsx / .xls) into the workflow as a tabular preview.',
    whenToUse: 'Your source data lives in spreadsheets. Same pattern as Read CSV.',
    inputs: 'None (typical workflow source).',
    outputs: '`response_data.html_table` and `response_data.stats` (rows, columns, column names).',
    formData: [
      { key: 'file_id', description: 'Document ID for an .xlsx or .xls file in your library.' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Open the node, **Select File**, upload or choose Excel.',
      'Click **Send**.',
    ],
    exampleWorkflow: 'Read Excel → Select Columns → Python Code → Save File',
    tips: ['Large sheets may take longer to preview—start with a representative sample if needed.'],
  },
  'Read JSON': {
    tagline: 'Load a JSON file and normalize it into a tabular preview when possible.',
    whenToUse: 'APIs and apps emit JSON; use this node to bring that structure into the same table-oriented flow as CSV/Excel.',
    inputs: 'None (typical workflow source).',
    outputs: '`response_data.html_table` and `response_data.stats` after **Send**.',
    formData: [
      { key: 'file_id', description: 'Document ID for a .json file.' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Select or upload JSON, then **Send**.',
    ],
    exampleWorkflow: 'Read JSON → Select Columns → Save File',
    tips: ['Deeply nested JSON may flatten differently—check column names in the stats panel.'],
  },
  Filter: {
    tagline: 'Keep rows that match one condition on a chosen column.',
    whenToUse: 'After Read CSV/Excel/JSON or any node that produced `stats.column_names`, narrow rows with equals, text contains, or numeric comparisons before further steps or export.',
    inputs: 'Requires a **connection** from an upstream node whose `response_data.stats.column_names` is populated (after that node has run).',
    outputs: 'After **Apply**, updated `response_data` with filtered `html_table` and `stats`.',
    formData: [
      { key: 'filter_column', description: 'Column name to test.' },
      {
        key: 'filter_operator',
        description: '`eq`, `ne`, `gt`, `lt`, `contains`, `starts_with`, or `ends_with`.',
      },
      { key: 'filter_value', description: 'Right-hand value for the condition (string; backend may coerce for gt/lt).' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Connect the left port of Filter to a node that already produced a table preview.',
      'Pick **Column**, **Condition**, and **Value**, then **Apply**.',
    ],
    exampleWorkflow: 'Read CSV → Filter → Select Columns → Save File',
    tips: [
      'Run the upstream node first if columns do not appear.',
      'Greater than / less than need a value; the server typically compares numerically when possible.',
    ],
  },
  Aggregation: {
    tagline: 'Group rows and compute summary statistics (GROUP BY), with optional pivot mode and post-steps.',
    whenToUse: 'Summarize sales by region, counts by category, or roll up metrics before export or further transforms—without writing Python.',
    inputs: 'Requires a connection from an upstream node with `response_data.stats.column_names` (after that node has run).',
    outputs: 'After **Apply aggregation**, the execution layer should return a new `response_data` (`html_table`, `stats`) for the grouped frame.',
    formData: [
      { key: 'aggregation_mode', description: '`groupby` (default) or `pivot`.' },
      { key: 'group_by', description: 'Array of column names to group on (standard mode).' },
      { key: 'aggregation_rules', description: 'Array of `{ column, operation, output_column? }` with operation one of: sum, mean, median, min, max, count, nunique, std, var, first, last.' },
      { key: 'pivot_rows, pivot_columns, pivot_values, pivot_aggfunc', description: 'Pivot layout when `aggregation_mode` is `pivot` (pandas pivot_table–style).' },
      { key: 'post_aggregation_filter', description: 'Optional query string evaluated on the aggregated columns (backend-defined; e.g. sales_sum > 10000).' },
      { key: 'sort_column, sort_descending', description: 'Optional sort on a result column after aggregation.' },
      { key: 'limit_rows', description: 'Optional positive integer cap after sort (top N).' },
      { key: 'custom_expressions', description: 'Optional ordered array of `{ output_column, expression }` evaluated on the upstream frame before grouping (e.g. revenue = price * quantity).' },
      { key: 'time_bucket_column, time_bucket', description: 'Optional date column plus `day` / `week` / `month` to bucket in time before grouping.' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Connect and run upstream so columns load.',
      'Choose **Group by** or **Pivot**, set rules, optional filter/sort/limit.',
      'Expand **Advanced** for expressions or time buckets if needed.',
      'Click **Apply aggregation**.',
    ],
    exampleWorkflow: 'Read CSV → Aggregation → Save File',
    tips: [
      'Output names are optional; a typical default is `{column}_{operation}`.',
      'Post-aggregation filter refers to column names in the result table.',
    ],
  },
  Cleaning: {
    tagline: 'Configurable cleaning pipeline: missing values, duplicates, text, types, names, outliers, mappings, and validation.',
    whenToUse: 'After a tabular upstream node has run, standardize messy data in one place instead of many single-purpose nodes.',
    inputs: 'Requires a connection from an upstream node with `stats.column_names` (and ideally `html_table` for preview).',
    outputs: 'After **Apply cleaning pipeline**, the backend should return updated `response_data` (`html_table`, `stats`) when the node executes.',
    formData: [
      { key: 'cleaning_pipeline', description: 'Ordered array of steps: `duplicates`, `missing_values`, `text_clean`, `column_names`, `dtypes`, `outliers`, `value_mapping`, `validation` — each with `enabled` and `config` (see UI for fields).' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Connect upstream data and run it so columns appear.',
      'Toggle steps and set options in execution order (top to bottom).',
      'Click **Apply cleaning pipeline** to save `formData`.',
    ],
    exampleWorkflow: 'Read CSV → Cleaning → Select Columns → Save File',
    tips: [
      'The UI saves a structured pipeline; your execution service must implement each step (pandas-friendly).',
      'Steps default to off in the editor—enable only those you need. Order matches common practice (dedupe → impute → text → rename → types → outliers → maps → validate).',
    ],
  },
  'Select Columns': {
    tagline: 'Keep only the columns you need from an upstream dataset.',
    whenToUse: 'After Read CSV/Excel/JSON (or any node that produced `stats.column_names`), narrow the table before scripting or export.',
    inputs: 'Requires a **connection** from an upstream node whose `response_data.stats.column_names` is populated (after that node has run).',
    outputs: 'After **Apply**, updated `response_data` with filtered `html_table` and `stats`.',
    formData: [
      { key: 'selected_columns', description: 'Array of column names to keep.' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Connect the left port of Select Columns to a data source’s right port.',
      'Run/configure the upstream node first so columns appear.',
      'Pick columns (or **Select All**), then **Apply**.',
    ],
    exampleWorkflow: 'Read CSV → Select Columns → Python Code',
    tips: [
      'If you see “Connect this node…”, the graph link or upstream output is missing.',
    ],
  },
  'Save File': {
    tagline: 'Export the current dataset to CSV, JSON, or Excel and download it.',
    whenToUse: 'End of a pipeline—share results or archive processed data.',
    inputs: 'Connect an upstream node that already produced a dataset (`html_table` / stats).',
    outputs: 'Backend returns `response_data` including `file_id` (and optional URL fields). The UI resolves a **Download file** link.',
    formData: [
      { key: 'format', description: '`csv`, `json`, or `excel`.' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Connect upstream transform or source.',
      'Choose format, click **Send**.',
      'Use **Download file** when available.',
    ],
    exampleWorkflow: 'Read CSV → Select Columns → Save File',
    tips: ['Ensure upstream nodes have been executed so the saved content reflects real data.'],
  },
  'Get API': {
    tagline: 'Build and send HTTP requests like Postman—view responses and optionally persist config or response to the workflow.',
    whenToUse: 'Pull data from REST APIs, webhooks, or internal services; optionally save the JSON response for later nodes if your backend supports it.',
    inputs: 'None required on the canvas (often a standalone source/transform depending on your workflow design).',
    outputs: 'Interactive response viewer (status, timing, body, headers). **Sync to workflow** / **Save Response** writes to `nodeItem.formData` via the editor API.',
    formData: [
      { key: 'method, url, auth, headers, queryParams, body', description: 'Full request definition; optional nested `response`, `formDataFields`, `urlEncodedFields` after save.' },
    ],
    configureSteps: [
      'Set method and URL, expand **Authentication** / **Headers** / **Query** / **Body** as needed.',
      '**Send** runs the request in the browser via axios (mind CORS).',
      'Use **Sync to workflow** or **Save Response** to persist with the node.',
    ],
    exampleWorkflow: 'Get API (GET JSON) → (custom downstream if your platform consumes saved response)',
    tips: [
      'Browser CORS may block some external URLs—server-side proxies are a common production pattern.',
      'Secrets (tokens) are stored in workflow form data—treat shared workflows carefully.',
    ],
  },
  'Python Code': {
    tagline: 'Run pandas-friendly Python on the upstream dataframe with a Monaco editor, logs, and timing.',
    whenToUse: 'When no-code nodes aren’t enough—custom cleaning, feature engineering, or quick analysis.',
    inputs: 'Connect from a node that produced `response_data` (Read * or Select Columns). The UI passes upstream `response_data` as `input_data` in `formData` when you **Run**.',
    outputs: '`response_data` may include `html_table`, `stats`, `stdout`, `stderr`, `execution_log`, `execution_time_ms`, `status`.',
    formData: [
      { key: 'code', description: 'Python source; expects you to define `output_df` (template uses `input_df`).' },
      { key: 'input_data', description: 'Upstream snapshot sent when running.' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Connect upstream data.',
      'Edit code in Monaco; **Save Code** persists without running.',
      '**Run** executes on the server and refreshes output + logs.',
    ],
    exampleWorkflow: 'Read CSV → Python Code → Save File',
    tips: [
      'Default snippet copies `input_df` to `output_df`—replace with your logic.',
      'Check Execution Logs for stderr and backend errors.',
    ],
  },
};

['API', 'api', 'get_api'].forEach((alias) => {
  docs[alias] = docs['Get API'];
});

['cleaning'].forEach((alias) => {
  docs[alias] = docs.Cleaning;
});

['aggregation'].forEach((alias) => {
  docs[alias] = docs.Aggregation;
});

/**
 * @param {object} node - editor node from API (expects name, optional description)
 * @returns {object} merged doc for UI
 */
export function getNodeDoc(node) {
  if (!node) return null;
  const name = node.name || node.original_name || '';
  const slug = node.html_id || '';
  const curated = docs[name] || (slug && docs[slug]);
  const serverDesc = (node.description || '').trim();

  if (curated) {
    return {
      key: name || slug,
      ...curated,
      backendDescription: serverDesc,
      runtimeType: node.type || '',
      iconUrl: node.icon_url || '',
    };
  }

  const base = {
    tagline: serverDesc || 'Configure this node by double-clicking it on the canvas.',
    whenToUse: 'See your team’s workflow patterns or backend documentation for this node type.',
    inputs: 'Depends on node type and connections.',
    outputs: 'See node panel after execution.',
    formData: [],
    configureSteps: ['Double-click the node to open its configuration dialog.'],
    exampleWorkflow: 'Build from your data sources toward transforms and export.',
    tips: [],
  };

  return {
    key: name || slug,
    ...base,
    backendDescription: serverDesc,
    runtimeType: node.type || '',
    iconUrl: node.icon_url || '',
  };
}

export function listDocKeys() {
  return Object.keys(docs);
}
