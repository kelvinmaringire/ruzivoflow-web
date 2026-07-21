/**
 * Node capability catalog — the formData contract shared with the backend.
 *
 * One entry per canvas node type:
 * - id: stable snake_case identifier (matches the aliases already used by
 *   NodeInfoDialog PANEL_ALIASES / nodeDocs DOC_NAME_ALIASES). Use this to
 *   reference a node type in code — never the display name, which can change.
 * - name: display name, matches backend `node.name` (see NodeInfoDialog
 *   componentMap / nodeConnectionRules.json, the same identifiers used there)
 * - version: schema version for this node's argument contract.
 * - category: one of Data Manipulation, Visualization, Machine Learning,
 *   Miscellaneous (matches the Editor/<Category> directory it lives in).
 * - inputs / outputs: port shape, mirrors src/utils/nodeConnectionRules.json
 *   (a bare string is a single unnamed port of that data type; an array of
 *   {name, accepts|produces, required} objects is used when a node has more
 *   than one named port)
 * - arguments: the node's formData fields. Each entry has a `type`
 *   ('string' | 'number' | 'integer' | 'boolean' | 'array' | 'object'),
 *   `items` (element type, for arrays), and either `required: true` or a
 *   `default` matching what is actually sent when the field is left alone.
 *
 * Order matches componentMap in NodeInfoDialog.vue (the canvas node-panel
 * switch), which already starts with Read JSON.
 *
 * Default/initial UI state for each node's panel is NOT here — it lives with
 * the node itself (inline in the component, or in its utils/*Pipeline.js
 * file), since it's an implementation detail of that node's UI, not part of
 * the shared contract. Nodes that need a stable identifier import their own
 * id constant from below — nothing else should be imported from this file.
 */

export const NODE_SCHEMAS = [
  {
    id: 'read_json',
    name: 'Read JSON',
    version: 1,
    category: 'Data Manipulation',
    inputs: [],
    outputs: ['table'],
    arguments: {
      file_id: {
        type: 'integer',
        required: true,
        description: 'Document ID of the JSON file to read.',
      },
    },
  },

  {
    id: 'read_csv',
    name: 'Read CSV',
    version: 1,
    category: 'Data Manipulation',
    inputs: [],
    outputs: ['table'],
    arguments: {
      file_id: {
        type: 'integer',
        required: true,
        description: 'Document ID of the CSV file to read.',
      },
    },
  },

  {
    id: 'read_excel',
    name: 'Read Excel',
    version: 1,
    category: 'Data Manipulation',
    inputs: [],
    outputs: ['table'],
    arguments: {
      file_id: {
        type: 'integer',
        required: true,
        description: 'Document ID of the Excel workbook to read.',
      },
      sheet_name: {
        type: 'string',
        default: null,
        description: 'Worksheet to read; falls back to the first sheet if omitted or not found.',
      },
    },
  },

  {
    id: 'filter',
    name: 'Filter',
    version: 1,
    category: 'Data Manipulation',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      filter_pipeline: {
        type: 'array',
        items: 'object',
        default: [],
        description: 'Ordered {column, operator, value} conditions combined with AND.',
      },
    },
  },

  {
    id: 'aggregation',
    name: 'Aggregation',
    version: 1,
    category: 'Data Manipulation',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      pivot_mode: {
        type: 'boolean',
        default: false,
        description: 'Toggles between a group-by summary and a pivot table.',
      },
      group_by: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Columns that define each group. Used in group-by mode.',
      },
      aggregation_rules: {
        type: 'array',
        items: 'object',
        required: true,
        description: 'What to compute per group: {column, operation, output_column}.',
      },
      pivot_rows: {
        type: 'array',
        items: 'string',
        default: [],
        description: "Columns placed on the pivot table's rows. Pivot mode only.",
      },
      pivot_columns: {
        type: 'array',
        items: 'string',
        default: [],
        description: "Columns spread across the pivot table's columns. Pivot mode only.",
      },
      pivot_values: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Numeric columns summarized inside the pivot table. Pivot mode only.',
      },
      pivot_aggfunc: {
        type: 'string',
        default: null,
        description: 'How pivot values are summarized. Pivot mode only.',
      },
      post_aggregation_filter: {
        type: 'string',
        default: '',
        description: 'Optional expression to filter the summarized result.',
      },
      sort_column: {
        type: 'string',
        default: null,
        description: 'Column to sort the result by.',
      },
      sort_descending: {
        type: 'boolean',
        default: false,
        description: 'Sorts largest-to-smallest when enabled.',
      },
      limit_rows: {
        type: 'integer',
        default: null,
        description: 'Keep only the top N rows after sorting.',
      },
      custom_expressions: {
        type: 'array',
        items: 'object',
        default: [],
        description: 'Extra {output_column, expression} columns computed after summarizing.',
      },
      time_bucket_column: {
        type: 'string',
        default: null,
        description: 'A date/time column to bucket by day, week, or month before summarizing.',
      },
      time_bucket: {
        type: 'string',
        default: null,
        description: 'Bucket size (day, week, or month). Only sent when time_bucket_column is set.',
      },
    },
  },

  {
    id: 'cleaning',
    name: 'Cleaning',
    version: 1,
    category: 'Data Manipulation',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      cleaning_pipeline: {
        type: 'array',
        items: 'object',
        default: [
          { step: 'duplicates', enabled: false, config: { mode: 'all', subset_columns: [] } },
          {
            step: 'missing_values',
            enabled: false,
            config: {
              strategy: 'fill_mean',
              drop_columns_max_null_fraction: 0.5,
              fill_constant_value: '0',
            },
          },
          {
            step: 'text_clean',
            enabled: false,
            config: {
              trim_whitespace: false,
              case_normalization: 'none',
              remove_special_characters: false,
              standardize_spacing: false,
              columns: [],
            },
          },
          { step: 'column_names', enabled: false, config: { style: 'snake_case' } },
          {
            step: 'outliers',
            enabled: false,
            config: {
              mode: 'remove_iqr', columns: [], iqr_multiplier: 1.5, z_threshold: 3,
            },
          },
          { step: 'value_mapping', enabled: false, config: { mappings: [] } },
          { step: 'validation', enabled: false, config: { invalid_action: 'drop', rules: [] } },
        ],
        description: 'Ordered cleaning steps: duplicates, missing_values, text_clean, '
          + 'column_names, outliers, value_mapping, validation — each independently enabled.',
      },
    },
  },

  {
    id: 'save_file',
    name: 'Save File',
    version: 1,
    category: 'Data Manipulation',
    inputs: ['table'],
    outputs: [],
    arguments: {
      format: {
        type: 'string',
        required: true,
        description: 'The file type to export: csv, json, or excel.',
      },
      file_name: {
        type: 'string',
        default: null,
        description: 'Name for the exported file, without an extension.',
      },
    },
  },

  {
    id: 'get_api',
    name: 'Get API',
    version: 1,
    category: 'Data Manipulation',
    inputs: [],
    outputs: ['table'],
    arguments: {
      url: {
        type: 'string',
        required: true,
        description: 'The endpoint to call.',
      },
      auth: {
        type: 'object',
        default: { type: 'none' },
        description: 'How to authenticate: none, bearer, basic, apikey, or oauth.',
      },
      headers: {
        type: 'array',
        items: 'object',
        default: [],
        description: 'Optional {key, value} HTTP headers to send with the request.',
      },
      queryParams: {
        type: 'array',
        items: 'object',
        default: [],
        description: 'Optional {key, value} URL query parameters.',
      },
    },
  },

  {
    id: 'rest_api',
    name: 'Rest API',
    version: 1,
    category: 'Miscellaneous',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      method: {
        type: 'string',
        required: true,
        description: 'HTTP method used to send the upstream rows: POST, PUT, PATCH, or DELETE.',
      },
      url: {
        type: 'string',
        required: true,
        description: 'Where to send the request.',
      },
      auth: {
        type: 'object',
        default: { type: 'none' },
        description: 'How to authenticate: none, bearer, basic, apikey, or oauth.',
      },
      headers: {
        type: 'array',
        items: 'object',
        default: [],
        description: 'Optional {key, value} headers such as auth tokens.',
      },
      queryParams: {
        type: 'array',
        items: 'object',
        default: [],
        description: 'Optional {key, value} URL query parameters.',
      },
      upstream_body_format: {
        type: 'string',
        default: 'array',
        description: 'Whether upstream rows are sent as a JSON array, or one object per request.',
      },
    },
  },

  {
    id: 'python_code',
    name: 'Python Code',
    version: 1,
    category: 'Miscellaneous',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      code: {
        type: 'string',
        required: true,
        description: 'Python that reads the input table and writes the output table.',
      },
      llm_prompt: {
        type: 'string',
        default: null,
        description: 'The last prompt used to ask the AI assistant to draft this code.',
      },
    },
  },

  {
    id: 'bar_chart',
    name: 'Bar Chart',
    version: 1,
    category: 'Visualization',
    inputs: ['table'],
    outputs: [],
    arguments: {
      x_column: {
        type: 'string',
        required: true,
        description: 'Usually a category column.',
      },
      y_column: {
        type: 'string',
        required: true,
        description: 'Usually a numeric column.',
      },
      theme: {
        type: 'string',
        default: 'plotly_dark',
        description: 'Visual theme for the chart.',
      },
    },
  },

  {
    id: 'box_plot',
    name: 'Box Plot',
    version: 1,
    category: 'Visualization',
    inputs: ['table'],
    outputs: [],
    arguments: {
      y_columns: {
        type: 'array',
        items: 'string',
        required: true,
        description: 'Numeric column(s) to plot (up to 12).',
      },
      theme: {
        type: 'string',
        default: 'plotly_dark',
        description: 'Visual theme for the chart.',
      },
      orientation: {
        type: 'string',
        default: 'v',
        description: 'Whether boxes are drawn vertically (v) or horizontally (h).',
      },
      boxpoints: {
        type: 'string',
        default: 'outliers',
        description: 'Which individual data points are drawn: false, all, outliers, or suspectedoutliers.',
      },
      boxmean: {
        type: 'string',
        default: 'false',
        description: 'Adds a mean line: false, true, or sd (with a standard-deviation band).',
      },
      jitter: {
        type: 'number',
        default: null,
        description: "Horizontal scatter (0-1) applied to displayed points so they don't overlap.",
      },
      pointpos: {
        type: 'number',
        default: -1.8,
        description: 'How far displayed points are offset from the box.',
      },
      category_column: {
        type: 'string',
        default: null,
        description: 'Optional grouping column.',
      },
      group_column: {
        type: 'string',
        default: null,
        description: 'Optional column used to split each category into side-by-side boxes.',
      },
      boxmode: {
        type: 'string',
        default: 'group',
        description: 'When grouping is used, whether boxes sit side-by-side (group) or overlap.',
      },
    },
  },

  {
    id: 'heatmap',
    name: 'Heatmap',
    version: 1,
    category: 'Visualization',
    inputs: ['table'],
    outputs: [],
    arguments: {
      x_column: {
        type: 'string',
        required: true,
        description: 'First dimension.',
      },
      y_column: {
        type: 'string',
        required: true,
        description: 'Second dimension.',
      },
      z_column: {
        type: 'string',
        required: true,
        description: 'Numeric intensity value.',
      },
      theme: {
        type: 'string',
        default: 'plotly_dark',
        description: 'Visual theme for the chart.',
      },
      colorscale: {
        type: 'string',
        default: 'Viridis',
        description: 'The color gradient used to represent intensity.',
      },
      showscale: {
        type: 'boolean',
        default: true,
        description: 'Displays the color scale legend beside the chart.',
      },
      reversescale: {
        type: 'boolean',
        default: false,
        description: 'Flips the direction of the color gradient.',
      },
      hoverongaps: {
        type: 'boolean',
        default: false,
        description: 'Whether hovering shows a tooltip over cells with no value.',
      },
    },
  },

  {
    id: 'line_chart',
    name: 'Line Chart',
    version: 1,
    category: 'Visualization',
    inputs: ['table'],
    outputs: [],
    arguments: {
      x_column: {
        type: 'string',
        required: true,
        description: 'Often a date or sequence column.',
      },
      y_column: {
        type: 'string',
        required: true,
        description: 'Numeric series to plot.',
      },
      theme: {
        type: 'string',
        default: 'plotly_dark',
        description: 'Visual theme for the chart.',
      },
      mode: {
        type: 'string',
        default: 'lines',
        description: 'Whether points are connected with lines, shown as markers, or both.',
      },
      line_shape: {
        type: 'string',
        default: 'linear',
        description: 'The curve style used to connect points.',
      },
      line_dash: {
        type: 'string',
        default: 'solid',
        description: "The line's dash pattern.",
      },
      connect_gaps: {
        type: 'boolean',
        default: false,
        description: 'When on, missing values are bridged instead of leaving a break in the line.',
      },
    },
  },

  {
    id: 'pie_chart',
    name: 'Pie Chart',
    version: 1,
    category: 'Visualization',
    inputs: ['table'],
    outputs: [],
    arguments: {
      labels_column: {
        type: 'string',
        required: true,
        description: 'Category names.',
      },
      values_column: {
        type: 'string',
        required: true,
        description: 'Numeric sizes for each slice.',
      },
      theme: {
        type: 'string',
        default: 'plotly_dark',
        description: 'Visual theme for the chart.',
      },
      hole: {
        type: 'number',
        default: 0,
        description: 'Size of the center hole (0-0.95) — above 0 turns the pie into a donut chart.',
      },
      textinfo: {
        type: 'string',
        default: 'label+percent',
        description: 'What text is shown on each slice.',
      },
      textposition: {
        type: 'string',
        default: 'auto',
        description: 'Where slice labels are placed.',
      },
      insidetextorientation: {
        type: 'string',
        default: 'auto',
        description: 'Orientation of labels placed inside slices.',
      },
      hoverinfo: {
        type: 'string',
        default: 'label+percent',
        description: 'What appears in the tooltip on hover.',
      },
      automargin: {
        type: 'boolean',
        default: true,
        description: 'Automatically adjusts spacing so labels are not cut off.',
      },
    },
  },

  {
    id: 'scatter_plot',
    name: 'Scatter Plot',
    version: 1,
    category: 'Visualization',
    inputs: ['table'],
    outputs: [],
    arguments: {
      x_column: {
        type: 'string',
        required: true,
        description: 'First numeric column.',
      },
      y_column: {
        type: 'string',
        required: true,
        description: 'Second numeric column.',
      },
      theme: {
        type: 'string',
        default: 'plotly_dark',
        description: 'Visual theme for the chart.',
      },
      mode: {
        type: 'string',
        default: 'markers',
        description: 'How points are drawn: markers, lines, lines+markers, or markers+text.',
      },
      marker_size: {
        type: 'number',
        default: null,
        description: 'Size of each point.',
      },
      color_column: {
        type: 'string',
        default: null,
        description: 'Optional column used to color points.',
      },
      text_column: {
        type: 'string',
        default: null,
        description: 'Optional text shown next to each point. Only used with mode markers+text.',
      },
      text_position: {
        type: 'string',
        default: 'top center',
        description: 'Where point labels are placed. Only used with mode markers+text.',
      },
      group_column: {
        type: 'string',
        default: null,
        description: 'Optional column used to split points into separate series.',
      },
      scatter_gap: {
        type: 'number',
        default: null,
        description: 'Spacing (0-2) between grouped series. Only used when group_column is set.',
      },
    },
  },

  {
    id: 'time_series',
    name: 'Time Series',
    version: 1,
    category: 'Visualization',
    inputs: ['table'],
    outputs: [],
    arguments: {
      x_column: {
        type: 'string',
        required: true,
        description: 'Date or datetime column.',
      },
      y_columns: {
        type: 'array',
        items: 'string',
        required: true,
        description: 'One or more numeric metrics (up to 12 columns).',
      },
      theme: {
        type: 'string',
        default: 'plotly_dark',
        description: 'Visual theme for the chart.',
      },
      mode: {
        type: 'string',
        default: 'lines',
        description: 'Whether points are connected with lines, shown as markers, or both.',
      },
      rangeslider: {
        type: 'boolean',
        default: false,
        description: 'Adds a slider below the chart for zooming into a time range.',
      },
      rangeselector: {
        type: 'boolean',
        default: false,
        description: 'Adds quick-select range buttons above the chart.',
      },
      connect_gaps: {
        type: 'boolean',
        default: false,
        description: 'When on, missing values are bridged instead of leaving a break in the line.',
      },
      x_range_start: {
        type: 'string',
        default: null,
        description: 'Optional ISO date to limit the initial view start.',
      },
      x_range_end: {
        type: 'string',
        default: null,
        description: 'Optional ISO date to limit the initial view end.',
      },
    },
  },

  {
    id: 'treemap',
    name: 'Treemap',
    version: 1,
    category: 'Visualization',
    inputs: ['table'],
    outputs: [],
    arguments: {
      labels_column: {
        type: 'string',
        required: true,
        description: 'Category labels.',
      },
      parents_column: {
        type: 'string',
        required: true,
        description: 'Parent category for the hierarchy.',
      },
      theme: {
        type: 'string',
        default: 'plotly_dark',
        description: 'Visual theme for the chart.',
      },
      values_column: {
        type: 'string',
        default: null,
        description: 'Numeric size of each block. Defaults to equal-sized blocks.',
      },
      textinfo: {
        type: 'string',
        default: 'label',
        description: 'What text is shown on each block.',
      },
      branchvalues: {
        type: 'string',
        default: 'remainder',
        description: "Whether a parent's value must equal the sum of its children (total) or "
          + 'can include its own remainder.',
      },
      pathbar: {
        type: 'boolean',
        default: true,
        description: 'Shows a breadcrumb bar for navigating the hierarchy.',
      },
      ids_column: {
        type: 'string',
        default: null,
        description: 'Optional unique ID column, useful when labels repeat across branches.',
      },
      colorscale: {
        type: 'string',
        default: null,
        description: 'Optional color gradient, using the same options as Heatmap.',
      },
      maxdepth: {
        type: 'integer',
        default: null,
        description: 'Limits how many hierarchy levels are shown at once.',
      },
    },
  },

  {
    id: 'flatten',
    name: 'Flatten',
    version: 1,
    category: 'Data Manipulation',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      nested_columns: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Which nested list columns to explode into their own rows.',
      },
    },
  },

  {
    id: 'inspect',
    name: 'Inspect',
    version: 1,
    category: 'Data Manipulation',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {},
  },

  {
    id: 'schema_editor',
    name: 'Schema Editor',
    version: 1,
    category: 'Data Manipulation',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      schema_pipeline: {
        type: 'array',
        items: 'object',
        default: [
          {
            step: 'rename', enabled: false, strict: true, config: { renames: [] },
          },
          {
            step: 'drop', enabled: false, strict: true, config: { columns: [] },
          },
          {
            step: 'duplicate', enabled: false, strict: true, config: { duplicates: [] },
          },
          {
            step: 'dtypes', enabled: false, strict: true, config: { overrides: [] },
          },
          {
            step: 'reorder', enabled: false, strict: true, config: { column_order: [] },
          },
          {
            step: 'sort',
            enabled: false,
            strict: true,
            stable_sort: true,
            config: { sort_keys: [], limit_rows: null },
          },
          {
            step: 'rank', enabled: false, strict: true, stable_sort: true, config: { ranks: [] },
          },
          {
            step: 'calculate', enabled: false, strict: true, config: { expressions: [] },
          },
        ],
        description: 'Ordered column operations: rename, drop, duplicate, dtypes, reorder, sort, '
          + 'rank, calculate. Always runs in that fixed order regardless of panel arrangement.',
      },
    },
  },

  {
    id: 'merge',
    name: 'Merge',
    version: 1,
    category: 'Data Manipulation',
    inputs: [
      { name: 'left', accepts: 'table', required: true },
      { name: 'right', accepts: 'table', required: true },
    ],
    outputs: ['table'],
    arguments: {
      how: {
        type: 'string',
        default: 'inner',
        description: 'How to match rows between the two tables: inner, left, right, or outer.',
      },
      join_keys: {
        type: 'object',
        required: true,
        description: 'Paired key columns: {left: [...], right: [...]}.',
      },
      conflict_resolution: {
        type: 'string',
        default: 'suffix',
        description: 'How to handle columns with the same name in both tables: suffix, '
          + 'drop_right, drop_left, or manual.',
      },
      suffixes: {
        type: 'array',
        items: 'string',
        default: ['_x', '_y'],
        description: 'Text appended to conflicting column names when conflict_resolution is suffix.',
      },
      keep_all_columns: {
        type: 'boolean',
        default: true,
        description: 'When false, only the columns in output_columns are kept.',
      },
      output_columns: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Which columns to keep. Only used when keep_all_columns is false.',
      },
      allow_many_to_many: {
        type: 'boolean',
        default: false,
        description: 'Safety check — enable only if duplicate keys are expected on both sides.',
      },
      manual_renames: {
        type: 'object',
        default: {},
        description: 'Custom {columnName: newName} renames. Only used when conflict_resolution is manual.',
      },
    },
  },

  {
    id: 'fuzzy_join',
    name: 'Fuzzy Join',
    version: 1,
    category: 'Miscellaneous',
    inputs: [
      { name: 'primary', accepts: 'table', required: true },
      { name: 'lookup', accepts: 'table', required: true },
    ],
    outputs: ['table'],
    arguments: {
      match_keys: {
        type: 'object',
        required: true,
        description: 'Text columns compared for a fuzzy match: {left: [...], right: [...]}.',
      },
      datasets: {
        type: 'object',
        default: {
          primary: { name: 'primary', pre_cleaned: false },
          lookup: { name: 'lookup', weight: 1, pre_cleaned: false },
        },
        description: 'Optional labels and a lookup-side weight (0-2) used to break tie scores.',
      },
      scorer: {
        type: 'object',
        default: { method: 'token_set_ratio' },
        description: 'Text-similarity algorithm: token_set_ratio, WRatio, token_sort_ratio, '
          + 'partial_ratio, or ratio.',
      },
      matching_threshold: {
        type: 'number',
        default: 80,
        description: 'Minimum similarity score (0-100) for two values to count as a match.',
      },
      max_matches_per_row: {
        type: 'integer',
        default: 1,
        description: 'How many candidate matches to keep for each row (1, 3, 5, or 10).',
      },
      use_rapidfuzz_processor: {
        type: 'boolean',
        default: true,
        description: 'Applies light text cleanup (case, punctuation) before comparing values.',
      },
      preprocessing_profile: {
        type: 'string',
        default: 'default',
        description: 'How aggressively text is cleaned before matching: strict, default, '
          + 'aggressive, or custom.',
      },
      stopwords: {
        type: 'array',
        items: 'string',
        default: null,
        description: 'Words ignored when matching. Only sent when preprocessing_profile is aggressive.',
      },
      custom: {
        type: 'object',
        default: null,
        description: 'Fine-grained cleanup toggles. Only sent when preprocessing_profile is custom.',
      },
      conflict_resolution: {
        type: 'object',
        default: {
          strategy: 'highest_score',
          min_score_gap: 5,
          score_gap_type: 'absolute',
          use_dataset_weight_tiebreak: false,
        },
        description: 'How ties between equally good matches are resolved.',
      },
      output: {
        type: 'object',
        default: {
          mode: 'enriched',
          unmatched_handling: 'keep',
          columns: {
            include_match_score: true,
            include_match_method: true,
            include_matched_source_df: true,
            match_column_prefix: 'matched_',
          },
        },
        description: 'Whether to return an enriched table or a dedicated match table, and how '
          + 'added columns are labeled.',
      },
      blocking: {
        type: 'object',
        default: {
          enabled: false,
          strategy: 'first_letter',
          length_bucket_size: 3,
          key_normalization: 'lowercase',
        },
        description: 'Optional speed-up that only compares rows in the same rough bucket first.',
      },
      max_candidate_pairs: {
        type: 'integer',
        default: 1_000_000,
        description: 'Upper limit on how many row-pairs are compared, to keep large joins fast.',
      },
      cache_normalized_strings: {
        type: 'boolean',
        default: true,
        description: 'Performance option — reuses cleaned text across comparisons.',
      },
    },
  },

  {
    id: 'condition_router',
    name: 'Condition Router',
    version: 1,
    category: 'Miscellaneous',
    inputs: ['table'],
    outputs: [
      { name: 'yes', produces: 'table' },
      { name: 'no', produces: 'table' },
    ],
    arguments: {
      column: {
        type: 'string',
        required: true,
        description: 'Which column to evaluate.',
      },
      aggregate: {
        type: 'string',
        default: 'first',
        description: 'How multiple rows are reduced to one value: first, any, all, mean, min, '
          + 'max, or sum.',
      },
      operator: {
        type: 'string',
        default: 'gte',
        description: 'How the column value is compared against the threshold: eq, ne, gt, gte, '
          + 'lt, lte, or contains.',
      },
      threshold: {
        type: 'string',
        required: true,
        description: 'The value used for the Yes/No decision.',
      },
      true_branch: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Downstream node IDs that run when the condition is true.',
      },
      false_branch: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Downstream node IDs that run when the condition is false.',
      },
    },
  },

  {
    id: 'feature_rank',
    name: 'Feature Rank',
    version: 1,
    category: 'Machine Learning',
    inputs: ['model'],
    outputs: ['table'],
    arguments: {
      importance_type: {
        type: 'string',
        default: 'auto',
        description: 'Which measure of feature importance to show: gain, split, cover, or auto.',
      },
      top_n: {
        type: 'integer',
        default: 25,
        description: 'How many top features to display.',
      },
      ignore_zero: {
        type: 'boolean',
        default: false,
        description: 'Hides features that had no measurable effect on the model.',
      },
      precision: {
        type: 'integer',
        default: null,
        description: 'How many decimal places importance scores are rounded to.',
      },
    },
  },

  {
    id: 'feature_select',
    name: 'Feature Select',
    version: 1,
    category: 'Machine Learning',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      target_column: {
        type: 'string',
        required: true,
        description: 'The column you want to predict.',
      },
      task_type: {
        type: 'string',
        default: 'auto',
        description: 'What kind of prediction this is: auto, classification, or regression.',
      },
      id_column: {
        type: 'string',
        default: null,
        description: 'Optional identifier column carried through unchanged (not used as a feature).',
      },
      exclude_columns: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Columns to leave out of the feature set entirely.',
      },
      feature_columns: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Input columns for the model. Defaults to all columns except target, ID, '
          + 'and excluded columns.',
      },
    },
  },

  {
    id: 'preprocess',
    name: 'Preprocess',
    version: 1,
    category: 'Machine Learning',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      numeric_scaler: {
        type: 'string',
        default: 'none',
        description: 'Optional scaling applied to numeric columns: none, standard, robust, or minmax.',
      },
      categorical_encoder: {
        type: 'string',
        default: 'none',
        description: 'Default encoding for category columns: none, onehot, ordinal, or label.',
      },
      categorical_encoders: {
        type: 'object',
        default: {},
        description: 'Per-column overrides of the default encoding: {columnName: encoding}.',
      },
      encode_target: {
        type: 'boolean',
        default: false,
        description: 'Whether the target column is also encoded (for classification labels).',
      },
      drop_constant: {
        type: 'boolean',
        default: false,
        description: 'Removes columns that barely vary across rows.',
      },
      variance_threshold: {
        type: 'number',
        default: null,
        description: 'How little variation counts as "constant". Only used when drop_constant is on.',
      },
      selection_method: {
        type: 'string',
        default: 'none',
        description: 'Optional statistical filtering: none, select_k_best, or select_percentile.',
      },
      k: {
        type: 'integer',
        default: null,
        description: 'How many top features to keep. Only used when selection_method is select_k_best.',
      },
      percentile: {
        type: 'number',
        default: null,
        description: 'Percent (0-100) of top features to keep. Only used when selection_method '
          + 'is select_percentile.',
      },
      score_func: {
        type: 'string',
        default: null,
        description: 'Statistical test used to rank features: f_classif, mutual_info_classif, '
          + 'f_regression, or mutual_info_regression.',
      },
      random_state: {
        type: 'integer',
        default: null,
        description: 'Fixes randomness for the mutual-info scoring functions.',
      },
    },
  },

  {
    id: 'split_data',
    name: 'Split Data',
    version: 1,
    category: 'Machine Learning',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      test_size: {
        type: 'number',
        default: 0.2,
        description: 'Share of rows reserved for testing (fraction, percent, or row count).',
      },
      train_size: {
        type: 'number',
        default: null,
        description: 'Optional explicit training share, instead of using the remainder.',
      },
      random_state: {
        type: 'integer',
        default: 42,
        description: 'Fixes the randomness so the same split can be reproduced.',
      },
      shuffle: {
        type: 'boolean',
        default: true,
        description: 'Whether rows are shuffled before splitting.',
      },
      stratify_mode: {
        type: 'string',
        default: 'auto',
        description: 'Keeps class balance between train/test sets: auto, none, or column.',
      },
      task_type: {
        type: 'string',
        default: 'auto',
        description: 'Helps decide how balancing works: auto, classification, or regression.',
      },
      stratify_column: {
        type: 'string',
        default: null,
        description: 'Column used to keep class balance. Only used when stratify_mode is column.',
      },
    },
  },

  {
    id: 'train',
    name: 'Train',
    version: 1,
    category: 'Machine Learning',
    inputs: ['table'],
    outputs: ['model'],
    arguments: {
      task_type: {
        type: 'string',
        required: true,
        description: 'What kind of model to train: classification or regression.',
      },
      target_column: {
        type: 'string',
        default: null,
        description: 'The column being predicted, if not already set upstream by Feature Select.',
      },
      random_state: {
        type: 'integer',
        default: 42,
        description: 'Fixes randomness so training can be reproduced.',
      },
      use_early_stopping: {
        type: 'boolean',
        default: false,
        description: 'Stops training early once the model stops improving.',
      },
      early_stopping_rounds: {
        type: 'integer',
        default: null,
        description: 'How many rounds without improvement before stopping. Only used when '
          + 'use_early_stopping is on.',
      },
      class_weight: {
        type: 'string',
        default: null,
        description: 'Optional setting (e.g. balanced) to compensate for imbalanced classes. '
          + 'Only used for classification.',
      },
      n_estimators: {
        type: 'integer',
        default: 100,
        description: 'How many boosting rounds/trees the model builds.',
      },
      learning_rate: {
        type: 'number',
        default: 0.1,
        description: 'How much each tree corrects the previous ones.',
      },
      max_depth: {
        type: 'integer',
        default: -1,
        description: 'Maximum depth of each tree (-1 means no limit).',
      },
      num_leaves: {
        type: 'integer',
        default: 31,
        description: 'Maximum leaves per tree — controls model complexity.',
      },
      min_child_samples: {
        type: 'integer',
        default: 20,
        description: 'Minimum data points required in a leaf.',
      },
      subsample: {
        type: 'number',
        default: 1.0,
        description: 'Fraction (0-1) of rows randomly used per boosting round.',
      },
      colsample_bytree: {
        type: 'number',
        default: 1.0,
        description: 'Fraction (0-1) of columns randomly used per tree.',
      },
    },
  },

  {
    id: 'evaluation',
    name: 'Evaluation',
    version: 1,
    category: 'Machine Learning',
    inputs: ['model'],
    outputs: ['model', 'metrics'],
    arguments: {
      average: {
        type: 'string',
        default: 'weighted',
        description: 'How per-class metrics are combined for multi-class classification: '
          + 'weighted, macro, or micro.',
      },
      threshold_node_item_id: {
        type: 'integer',
        default: null,
        description: 'Optional link to a Threshold Tuner node for choosing the classification cutoff.',
      },
      classification_threshold: {
        type: 'number',
        default: 0.5,
        description: 'Cutoff (0-1) used to turn predicted probabilities into a class. '
          + 'Only used for classification.',
      },
    },
  },

  {
    id: 'predict',
    name: 'Predict',
    version: 1,
    category: 'Machine Learning',
    inputs: [
      { name: 'model', accepts: 'model', required: true },
      { name: 'data', accepts: 'table', required: true },
    ],
    outputs: ['table'],
    arguments: {
      classification_threshold: {
        type: 'number',
        default: 0.5,
        description: 'Cutoff (0-1) used to turn predicted probabilities into a class. '
          + 'Only used for classification models.',
      },
    },
  },

  {
    id: 'clustering',
    name: 'Clustering',
    version: 1,
    category: 'Machine Learning',
    inputs: ['table'],
    outputs: ['table'],
    arguments: {
      algorithm: {
        type: 'string',
        required: true,
        description: 'Which clustering method to use: kmeans, dbscan, agglomerative, or birch.',
      },
      scale_features: {
        type: 'boolean',
        default: true,
        description: 'Standardizes numeric columns before clustering.',
      },
      cluster_label_column: {
        type: 'string',
        default: 'cluster',
        description: "Name of the new column added with each row's cluster assignment.",
      },
      theme: {
        type: 'string',
        default: 'plotly_dark',
        description: 'Visual theme for the cluster chart.',
      },
      id_column: {
        type: 'string',
        default: null,
        description: 'Optional identifier column carried through unchanged (not used as a feature).',
      },
      exclude_columns: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Columns to leave out of clustering entirely.',
      },
      feature_columns: {
        type: 'array',
        items: 'string',
        default: [],
        description: 'Columns used for clustering. Defaults to all remaining numeric columns, '
          + 'or inherited from Preprocess.',
      },
      n_clusters: {
        type: 'integer',
        default: null,
        description: 'Fixed number of clusters to find. Not used by DBSCAN.',
      },
      max_iter: {
        type: 'integer',
        default: null,
        description: 'K-Means only — maximum refinement passes.',
      },
      random_state: {
        type: 'integer',
        default: null,
        description: 'K-Means only — fixes randomness for reproducible results.',
      },
      kmeans_algorithm: {
        type: 'string',
        default: 'lloyd',
        description: 'K-Means only — the underlying algorithm variant: lloyd or elkan.',
      },
      eps: {
        type: 'number',
        default: null,
        description: 'DBSCAN only — max distance between two points to be considered neighbors.',
      },
      min_samples: {
        type: 'integer',
        default: null,
        description: 'DBSCAN only — minimum neighbors required to form a dense region.',
      },
      metric: {
        type: 'string',
        default: 'euclidean',
        description: 'DBSCAN only — distance metric: euclidean, manhattan, cosine, or minkowski.',
      },
      linkage: {
        type: 'string',
        default: 'ward',
        description: 'Agglomerative only — how distance between clusters is measured when merging.',
      },
      distance_threshold: {
        type: 'number',
        default: null,
        description: 'Agglomerative only — merge clusters until this far apart, instead of a '
          + 'fixed cluster count.',
      },
      threshold: {
        type: 'number',
        default: null,
        description: 'BIRCH only — radius controlling how points are grouped into sub-clusters.',
      },
      branching_factor: {
        type: 'integer',
        default: null,
        description: 'BIRCH only — maximum children per internal node in its clustering tree.',
      },
    },
  },
];

/**
 * One constant per node, named after its id (e.g. `read_csv`, `filter`).
 * This is the only thing a node file should ever import from formData.js.
 */
/* eslint-disable camelcase */
export const {
  read_json,
  read_csv,
  read_excel,
  filter,
  aggregation,
  cleaning,
  save_file,
  get_api,
  rest_api,
  python_code,
  bar_chart,
  box_plot,
  heatmap,
  line_chart,
  pie_chart,
  scatter_plot,
  time_series,
  treemap,
  flatten,
  inspect,
  schema_editor,
  merge,
  fuzzy_join,
  condition_router,
  feature_rank,
  feature_select,
  preprocess,
  split_data,
  train,
  evaluation,
  predict,
  clustering,
} = Object.fromEntries(NODE_SCHEMAS.map((node) => [node.id, node.id]));
/* eslint-enable camelcase */
