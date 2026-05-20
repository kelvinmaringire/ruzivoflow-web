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
    exampleWorkflow: 'Read CSV → Schema Editor → Save File',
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
    exampleWorkflow: 'Read Excel → Schema Editor → Python Code → Save File',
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
    exampleWorkflow: 'Read JSON → Schema Editor → Save File',
    tips: ['Deeply nested JSON may flatten differently—check column names in the stats panel.'],
  },
  Flatten: {
    tagline: 'Explode list columns (e.g. JSON arrays of objects) into one row per element, merging parent fields.',
    whenToUse: 'Your upstream table has one or more **nested-array** columns (each cell is a list of objects) and you want a flat table: parent fields repeated on every exploded child row.',
    inputs: 'Requires a **connection** from a node that already populated `response_data.stats.column_names` (and ideally `html_table`).',
    outputs: 'After **Apply flatten**, the backend should return updated `response_data` (`html_table`, `stats`) for the exploded dataframe.',
    formData: [
      { key: 'node_item_id', description: 'Current node instance ID.' },
      {
        key: 'nested_columns',
        description: 'Array of column names whose cells are lists of objects to explode (e.g. `["line_items"]`). Order may matter if the backend chains explosions.',
      },
      {
        key: 'input_data',
        description: 'Upstream `response_data` snapshot (same pattern as Python Code **Run**), so the server can flatten without re-resolving the graph.',
      },
    ],
    configureSteps: [
      'Connect Flatten’s input to a node that has run and shows columns.',
      'Choose one or more **Columns to flatten** (list-valued cells).',
      'Open **Payload sent to the API** if you need to verify the JSON body.',
      'Click **Apply flatten**.',
    ],
    exampleWorkflow: 'Read JSON → Flatten → Schema Editor → Save File',
    tips: [
      'If the backend only reads the workflow edge, you can omit `input_data` server-side—but this UI sends it for clarity and consistency.',
    ],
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
    exampleWorkflow: 'Read CSV → Filter → Schema Editor → Save File',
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
      { key: 'pivot_mode (or pivotMode)', description: 'Boolean: backend uses this to choose pivot vs GROUP BY (default false).' },
      { key: 'group_by', description: 'Array of column names to group on (standard mode).' },
      { key: 'aggregation_rules', description: 'Array of `{ column, operation, output_column? }` with operation one of: sum, mean, median, min, max, count, nunique, std, var, first, last.' },
      { key: 'pivot_rows, pivot_columns, pivot_values, pivot_aggfunc', description: 'Pivot layout when `pivot_mode` is true (pandas pivot_table–style).' },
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
  'Fuzzy Join': {
    tagline: 'Approximate string matching across two datasets using RapidFuzz (link rows by similar text keys).',
    whenToUse: 'Exact joins fail because labels differ (typos, abbreviations, extra words) — e.g. home_team vs official team_name.',
    inputs: 'Requires **two connections** to the left port. First = primary (left), second = lookup (right). Both should have run and expose `response_data.stats.column_names`.',
    outputs: 'After **Apply fuzzy join** and workflow run: `html_table` (matched/enriched), optional `unmatched_html_table`, `debug_matches_html_table`, `match_stats`.',
    formData: [
      { key: 'contract_version', description: 'Schema version (currently `1`).' },
      { key: 'primary / lookup', description: '{ node_item_id, source_html_id } — canonical source identity (no left/right aliases).' },
      { key: 'match_keys', description: '{ left: string[], right: string[] } — columns on primary vs lookup; backend concatenates with `key_join.separator`.' },
      { key: 'key_join', description: '{ strategy: "space_concat", separator: " " }.' },
      { key: 'datasets.primary / datasets.lookup', description: 'Metadata only: name, weight, pre_cleaned (no match_columns).' },
      { key: 'scorer', description: '{ method, engine: "rapidfuzz.fuzz", extraction: "process.extract" }.' },
      { key: 'matching_threshold', description: 'Match cutoff 0–100 (default 80). Independent of min_acceptable_score.' },
      { key: 'preprocessing_profile', description: 'strict | default | aggressive | custom; custom toggles in `preprocessing.custom` only.' },
      { key: 'conflict_resolution', description: 'highest_score or score_gap with score_gap_type absolute|relative, scope per_row.' },
      { key: 'output', description: 'mode, unmatched_handling, columns, response_keys for HTML previews.' },
      { key: 'blocking', description: 'enabled, strategy, length_bucket_size, key_normalization lowercase|ascii.' },
      { key: 'max_candidate_pairs', description: 'Safety cap on primary × lookup comparisons (default 1_000_000).' },
      { key: 'output_ports', description: 'matched, unmatched, debug_matches booleans for jsPlumb.' },
    ],
    configureSteps: [
      'Connect two upstream nodes; run them for previews.',
      'Set **Match columns** (or use **Auto-detect**).',
      'Choose **Similarity algorithm** and **threshold**; tune preprocessing if needed.',
      'Pick **Output mode** and **unmatched** behavior, then **Apply fuzzy join**.',
    ],
    exampleWorkflow: 'Read CSV (fixtures) → Fuzzy Join ← Read Excel (team directory) → Save File',
    tips: [
      'token_set_ratio handles extra tokens well (e.g. "Man Utd" vs "Manchester United FC").',
      'Enable blocking when primary × lookup row counts exceed ~500k comparisons.',
    ],
  },
  Merge: {
    tagline: 'Combine two or more upstream tables with relational join logic (pandas merge / SQL JOIN).',
    whenToUse: 'You have related datasets on shared keys (e.g. orders + customers) and need one unified table for downstream transforms or export.',
    inputs: 'Requires **two or more connections** to the left port from nodes that already ran and populated `response_data.stats.column_names` (and ideally `html_table`). First connection = left, second = right; extra inputs merge sequentially.',
    outputs: 'After **Apply join**, the backend returns merged `response_data` (`html_table`, `stats`) on this node.',
    formData: [
      { key: 'how (or join_type)', description: '`inner`, `left`, `right`, or `outer`.' },
      { key: 'join_keys', description: 'Canonical join columns: `{ left: string[], right: string[] }` (same length, 1:1 aligned). Backend maps to pandas `left_on` / `right_on`.' },
      { key: 'multi_input_mode', description: '`pairwise` (chain) or `reduce` (all inputs on same keys) when 3+ sources connect.' },
      { key: 'conflict_resolution', description: '`suffix`, `drop_right`, `drop_left`, or `manual` for overlapping non-key columns.' },
      { key: 'suffixes', description: 'Pair `[left_suffix, right_suffix]` when using suffix mode (default `_left`, `_right`).' },
      { key: 'keep_all_columns, output_columns', description: 'Optional column subset after join.' },
      { key: 'execution_mode', description: '`pandas` (default), `sql`, `hash`, or `streaming`.' },
      { key: 'left_node_item_id, right_node_item_id', description: 'Source node instance IDs — backend fetches datasets (no embedded tables).' },
      { key: 'additional_node_item_ids', description: 'Extra upstream IDs when more than two sources connect.' },
      { key: 'dry_run', description: 'Optional boolean; UI dry-run is client-side; backend may honor on apply.' },
      { key: 'node_item_id', description: 'Current node instance ID.' },
    ],
    configureSteps: [
      'Connect two or more upstream nodes to Merge’s left port; run them so previews load.',
      'Choose **Join type** and map **Join keys** (use **Auto-detect keys** or **Swap** if needed).',
      'Set **Column conflicts** and optional output column subset.',
      'Click **Apply join**.',
    ],
    exampleWorkflow: 'Read CSV → Filter → Merge ← Read Excel (customers) → Save File',
    tips: [
      'Use **Auto-detect keys** when both tables share column names or similar names (user_id vs userId).',
      'Many-to-many joins can multiply row counts — check diagnostics before exporting large results.',
    ],
  },
  Inspect: {
    tagline: 'Read-only dataset profile: structure, statistics, types, missing data, and quality warnings.',
    whenToUse: 'Before transforms or modeling — understand row/column counts, completeness, dtypes, outliers, and data quality without changing the table.',
    inputs: 'Requires a **connection** from an upstream node with `response_data.stats.column_names` (after that node has run).',
    outputs: 'Pass-through: same `html_table` and `stats` as upstream. Adds `response_data.profile` with overview, per-column stats, numeric/categorical/datetime analysis, missing-data breakdown, and warnings.',
    formData: [
      { key: 'node_item_id', description: 'Current node instance ID.' },
      {
        key: 'input_data',
        description: 'Upstream `response_data` snapshot sent when you **Run inspection** (same pattern as Flatten / Python Code).',
      },
    ],
    configureSteps: [
      'Connect Inspect’s input to a node that has run and shows a table preview.',
      'Open the panel and click **Run inspection**.',
      'Review overview cards, warnings, and expandable sections (columns, types, numeric, categorical, dates, missing).',
    ],
    exampleWorkflow: 'Read CSV → Inspect → Cleaning → Save File',
    tips: [
      'This node does not modify data — downstream nodes see the same rows and columns as upstream.',
      'Backend should populate `response_data.profile` (see UI sections for expected shape).',
    ],
  },
  'Schema Editor': {
    tagline: 'Column-level structural transforms: rename, reorder, drop, duplicate, types, sort, rank, and derived expressions.',
    whenToUse: 'You need to reshape the table schema without fixing bad values — separate from **Cleaning**, which handles data quality.',
    inputs: 'Requires a connection from an upstream node with `stats.column_names` (and ideally `html_table` for preview). Anchor type: **sourceTargetAnchor** (input + output).',
    outputs: 'After **Apply schema**, the backend should return updated `response_data` (`html_table`, `stats`) when the node executes.',
    formData: [
      {
        key: 'schema_pipeline',
        description: 'UI editor state: steps with `enabled`, `strict`, `stable_sort` (sort/rank), and `config`.',
      },
      {
        key: 'compiled',
        description: 'Backend execution DSL (deterministic order): ops like `rename`, `drop`, `cast`, `derive`, `reorder`, `sort`, `rank` with pandas dtypes and normalized `by`/`ascending` arrays.',
      },
      { key: 'schema_version', description: 'Payload version (currently `1`).' },
      { key: 'metadata', description: '`execution_order`, `step_count`, `schema_version`.' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Connect upstream data and run it so columns appear.',
      'Enable steps and configure options (execution order is top to bottom).',
      'Click **Apply schema** to save `formData`.',
    ],
    exampleWorkflow: 'Read CSV → Schema Editor → Save File',
    tips: [
      'Use **Cleaning** for missing values, outliers, and validation; use **Schema Editor** for names, types, order, and calculated columns.',
      'Reorder uses up/down controls; new upstream columns are appended when they appear.',
      'Sort supports multiple keys; rank supports partition-by columns for group-wise ranking.',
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
    exampleWorkflow: 'Read CSV → Cleaning → Schema Editor → Save File',
    tips: [
      'The UI saves a structured pipeline; your execution service must implement each step (pandas-friendly).',
      'Steps default to off in the editor—enable only those you need. Order matches common practice (dedupe → impute → text → rename → types → outliers → maps → validate).',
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
    exampleWorkflow: 'Read CSV → Schema Editor → Save File',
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
  Scraper: {
    tagline: 'Open a URL in a remote Playwright session and pick elements from the accessibility registry.',
    whenToUse: 'You need to scrape or extract fields from a website using target_id-based element selection.',
    inputs: 'None (standalone source-style node for URL + selector configuration).',
    outputs: 'Saves `formData.url` and `formData.selectors` for downstream scraping execution on the server.',
    formData: [
      { key: 'url', description: 'Target page URL opened in the Playwright session.' },
      { key: 'selectors', description: 'Named picks with playwright, css, xpath, and preferred kind.' },
      { key: 'session_id', description: 'Active scraper session (optional reconnect).' },
    ],
    configureSteps: [
      'Enter a URL and click **Open site**.',
      'Click **Load**, then **Select** on registry rows to add scrape fields.',
      'Name the pick and **Add to list**; choose Playwright, CSS, or XPath per row.',
      'Click **Save to workflow**.',
    ],
    exampleWorkflow: 'Scraper → Python Code → Save File',
    tips: [
      'Requires the Playwright scraper WebSocket service on the API host.',
      'Registry includes links, buttons, and extract-only content (headings, paragraphs). XPath is filled when the backend validates it.',
    ],
  },
  'Python Code': {
    tagline: 'Run pandas-friendly Python on the upstream dataframe with a Monaco editor, logs, and timing.',
    whenToUse: 'When no-code nodes aren’t enough—custom cleaning, feature engineering, or quick analysis.',
    inputs: 'Connect from a node that produced `response_data` (Read * or Schema Editor). The UI passes upstream `response_data` as `input_data` in `formData` when you **Run**.',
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
  'Bar Chart': {
    tagline: 'Bar chart from upstream columns—Plotly.py builds the figure on the server; Plotly.js displays it in the panel.',
    whenToUse: 'You have a tabular upstream result and want a quick category vs value chart without leaving the workflow.',
    inputs: 'Requires one **connection** from a node that ran and populated `response_data.stats.column_names` (and ideally `parquet_file_id`).',
    outputs: 'After **Generate chart**, `response_data.plotly_figure` with `{ data, layout }` for Plotly.js. May also include `stats`, `x_column`, `y_column`, `theme`. Errors use `message` or `error` with `plotly_figure: null`.',
    formData: [
      { key: 'x_column (xColumn)', description: 'Column for bar labels (X axis / categories).' },
      { key: 'y_column (yColumn)', description: 'Column for bar height (Y axis / values).' },
      {
        key: 'theme (plotly_theme)',
        description: 'Plotly layout template: `plotly_dark`, `plotly`, `plotly_white`, `simple_white`, `ggplot2`, `seaborn`, `presentation`, `none`.',
      },
      {
        key: 'input_data',
        description: 'Upstream `response_data` snapshot on generate (server prefers parent `parquet_file_id`, then `input_data.parquet_file_id`, then `html_table`).',
      },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Connect Bar Chart’s left port to a tabular upstream node; run upstream so columns load.',
      'Select **X axis** and **Y axis** (must be different columns).',
      'Choose a **Chart theme**, then click **Generate chart**.',
    ],
    exampleWorkflow: 'Read CSV → Aggregation → Bar Chart',
    tips: [
      'Canvas `original_id` is typically `bar_chart`.',
      'The panel still shows the upstream HTML table preview from the parent node.',
      'Backend should return JSON-serializable traces (no NaN/Inf in raw JSON).',
    ],
  },
  'Rest API': {
    tagline: 'Postman-style HTTP requests with authentication, headers, query, and body—persist config and response on the node.',
    whenToUse: 'Call REST APIs from the workflow with saved credentials and bodies; optionally run the request server-side to avoid browser CORS limits.',
    inputs: 'None required on the canvas (often a workflow source). Can connect downstream if your pipeline consumes saved JSON.',
    outputs: 'Response viewer (status, timing, body, headers). **Save to workflow** writes `formData` and `response_data` via `PUT …/form_data/`. Server replay may set `execute_request` / `run_server_side`.',
    formData: [
      { key: 'method, url', description: 'HTTP verb and endpoint URL.' },
      { key: 'auth', description: 'None, API key, Bearer, or Basic auth blocks.' },
      { key: 'headers, queryParams', description: 'Key/value pairs for headers and query string.' },
      { key: 'body', description: 'JSON, raw text, form-data, or url-encoded fields.' },
      { key: 'response', description: 'Saved snapshot of last response (status, body, headers) when synced.' },
      { key: 'execute_request / run_server_side', description: 'When true, backend executes HTTP server-side instead of browser-only.' },
      { key: 'node_item_id', description: 'Node instance ID.' },
    ],
    configureSteps: [
      'Set **method** and **URL**; configure **Authentication**, **Headers**, **Query**, **Body** as needed.',
      'Click **Send** (browser) or enable server-side execution if your API supports it.',
      'Use **Save to workflow** / sync actions to persist with the node.',
    ],
    exampleWorkflow: 'Rest API (GET JSON) → Flatten → Save File',
    tips: [
      'Browser CORS may block some URLs—use server-side execution in production.',
      'Treat tokens in `formData` as sensitive when workflows are shared.',
      'Distinct from **Get API** (lighter client-focused builder); Rest API is the full Postman-style panel.',
    ],
  },
};

/** Map backend/catalog ids to curated doc keys (aligned with NodeInfoDialog PANEL_ALIASES). */
const DOC_NAME_ALIASES = {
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
  data_types: 'Schema Editor',
  column_manager: 'Schema Editor',
  schema_mapper: 'Schema Editor',
  transform_columns: 'Schema Editor',
  merge: 'Merge',
  join: 'Merge',
  join_merge: 'Merge',
  'Join/Merge': 'Merge',
  'Join / Merge': 'Merge',
  fuzzy_join: 'Fuzzy Join',
  FuzzyJoin: 'Fuzzy Join',
  'fuzzy-join': 'Fuzzy Join',
  scraper: 'Scraper',
  web_scraper: 'Scraper',
  'Web Scraper': 'Scraper',
  read_csv: 'Read CSV',
  read_json: 'Read JSON',
  read_excel: 'Read Excel',
  save_file: 'Save File',
  python_code: 'Python Code',
};

function resolveDocKey(name) {
  if (!name) return '';
  return DOC_NAME_ALIASES[name] ?? name;
}

['API', 'api', 'get_api'].forEach((alias) => {
  docs[alias] = docs['Get API'];
});

['cleaning'].forEach((alias) => {
  docs[alias] = docs.Cleaning;
});

[
  'schema_editor',
  'data_types',
  'column_manager',
  'schema_mapper',
  'transform_columns',
].forEach((alias) => {
  docs[alias] = docs['Schema Editor'];
});

['inspect', 'data_profile', 'INSPECT'].forEach((alias) => {
  docs[alias] = docs.Inspect;
});

['aggregation'].forEach((alias) => {
  docs[alias] = docs.Aggregation;
});

['scraper', 'web_scraper', 'Web Scraper'].forEach((alias) => {
  docs[alias] = docs.Scraper;
});

['filter'].forEach((alias) => {
  docs[alias] = docs.Filter;
});

['flatten', 'flatten_records', 'FLATTEN'].forEach((alias) => {
  docs[alias] = docs.Flatten;
});

['merge', 'join', 'join_merge', 'Join/Merge', 'Join / Merge'].forEach((alias) => {
  docs[alias] = docs.Merge;
});

['fuzzy_join', 'FuzzyJoin', 'fuzzy-join'].forEach((alias) => {
  docs[alias] = docs['Fuzzy Join'];
});

Object.keys(DOC_NAME_ALIASES).forEach((alias) => {
  const key = DOC_NAME_ALIASES[alias];
  if (docs[key] && !docs[alias]) {
    docs[alias] = docs[key];
  }
});

/**
 * @param {object} node - editor node from API (expects name, optional description)
 * @returns {object} merged doc for UI
 */
export function getNodeDoc(node) {
  if (!node) return null;
  const rawName = node.name || node.original_name || node.original_id || '';
  const name = resolveDocKey(rawName);
  const slug = node.html_id || '';
  const curated = docs[name] || docs[rawName] || (slug && docs[slug]);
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
