/**
 * Documentation site structure — Vue.js Guide-style sections and pages.
 * Node-specific content lives in nodeDocs.js; this file holds guides and tutorials.
 */

import { NODE_ACTION_ROWS as ACTION_ROWS } from './docFormat.js';
import joinTwoTablesScreenshot from '../../assets/documentation/tutorials/join_two_tables.webp';
import firstPipelineScreenshot from '../../assets/documentation/tutorials/your_first_pipeline.webp';
import buildChartScreenshot from '../../assets/documentation/tutorials/build_a_chart.webp';
import buildChartScreenshot2 from '../../assets/documentation/tutorials/build_a_chart2.webp';
import mlWorkflowScreenshot from '../../assets/documentation/tutorials/machine_learning_workflow.webp';
import sendDataToApiScreenshot from '../../assets/documentation/tutorials/send_data_to_an_api.webp';
import buildWithAiScreenshot from '../../assets/documentation/ai_assistant/build_with_ai.webp';
import buildWithAiScreenshot2 from '../../assets/documentation/ai_assistant/build_with_ai2.webp';
import buildWithAiScreenshot3 from '../../assets/documentation/ai_assistant/build_with_ai3.webp';
import pythonWithAiScreenshot from '../../assets/documentation/ai_assistant/python_code_with_ai.webp';
import pythonWithAiScreenshot2 from '../../assets/documentation/ai_assistant/python_code_with_ai2.webp';
import ruzivoflowScreenshot from '../../assets/documentation/ruzivoflow.webp';
import attachDocumentScreenshot from '../../assets/documentation/attach_document.webp';
import documentsScreenshot from '../../assets/documentation/documents.webp';
import connectionPortsScreenshot from '../../assets/documentation/connection_ports.webp';
import createWorkflowScreenshot from '../../assets/documentation/create_or_open_a_workflow.webp';
import desktopOnlyScreenshot from '../../assets/documentation/desktop_only.webp';
import nodeLibraryScreenshot from '../../assets/documentation/node_library.webp';

export const DEFAULT_DOC_PATH = 'getting-started/introduction';

export const NODE_ACTION_ROWS = ACTION_ROWS;

/**
 * @typedef {Object} DocSection
 * @property {string} id
 * @property {string} title
 * @property {string} [body]
 * @property {string} [type]
 * @property {string} [icon]
 * @property {string} [callout]
 * @property {string} [calloutVariant]
 * @property {unknown[]} [items]
 * @property {{ title: string, path: string }[]} [links]
 */

/**
 * @typedef {Object} DocPage
 * @property {string} id
 * @property {string} title
 * @property {string} [lead]
 * @property {string} [workflow]
 * @property {DocSection[]} sections
 */

export const DOCUMENTATION_NAV = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    pages: [
      { id: 'introduction', title: 'Introduction' },
      { id: 'quick-start', title: 'Quick Start' },
    ],
  },
  {
    id: 'user-guide',
    title: 'User Guide',
    pages: [
      { id: 'workflows', title: 'Workflows & Canvas' },
      { id: 'documents', title: 'Documents & Files' },
      { id: 'running-workflows', title: 'Running Workflows' },
      { id: 'settings-results', title: 'How Settings & Results Work' },
    ],
  },
  {
    id: 'ai-assistant',
    title: 'AI Assistant',
    pages: [
      { id: 'build-with-ai', title: 'Build with AI' },
      { id: 'python-with-ai', title: 'Python Code with AI' },
    ],
  },
  {
    id: 'tutorials',
    title: 'Tutorials',
    pages: [
      { id: 'first-pipeline', title: 'Your First Pipeline' },
      { id: 'join-tables', title: 'Join Two Tables' },
      { id: 'build-chart', title: 'Build a Chart' },
      { id: 'ml-workflow', title: 'Machine Learning Workflow' },
      { id: 'rest-api', title: 'Send Data to an API' },
    ],
  },
  {
    id: 'node-reference',
    title: 'Node Reference',
    pages: [
      { id: 'overview', title: 'Overview' },
    ],
  },
];

/** Flat, reading-order list of every guide/tutorial page (ends at Node Reference Overview). */
export const DOC_PAGE_SEQUENCE = DOCUMENTATION_NAV.flatMap(
  (section) => section.pages.map((page) => ({
    path: `${section.id}/${page.id}`,
    title: page.title,
  })),
);

export function getAdjacentInSequence(path, sequence) {
  const index = sequence.findIndex((entry) => entry.path === path);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? sequence[index - 1] : null,
    next: index < sequence.length - 1 ? sequence[index + 1] : null,
  };
}

export function getAdjacentDocPages(path) {
  return getAdjacentInSequence(path, DOC_PAGE_SEQUENCE);
}

export const GUIDE_PAGES = {
  'getting-started/introduction': {
    id: 'introduction',
    title: 'Introduction',
    lead: 'What Ruzivoflow is in plain terms — and how one workflow takes over the report your team rebuilds and sends out every week.',
    screenshot: ruzivoflowScreenshot,
    sections: [
      {
        id: 'what-is',
        title: 'What is Ruzivoflow?',
        icon: 'schedule_send',
        body: `Ruzivoflow automates recurring reports. Instead of opening the same files, cleaning the same columns and rebuilding the same pack every week, you lay the steps out on a canvas once — and after that it runs on a click, or on a schedule, and sends the finished report itself.

Each block does one job: read a file (CSV, JSON, Excel); pull rows from a database or an online system; clean and filter; combine sources; total things up by month, branch or rep; draw the chart; produce a PDF or Word report; email it to whoever needs it.

The last three blocks are the point. **Report**, **Send Mail** and **Scheduler** are what turn a set of steps into something that arrives on its own, on a deadline, without anybody preparing it.

You describe the process the same way you would explain it to a colleague, and it is saved as a workflow you can open, change and run again on next month's data.

If you are technical, the same canvas gives you SQL, HTTP APIs, custom Python, machine learning and text analysis where you want them — and any workflow can be exported as a Python script or a Jupyter notebook, so nothing you build is trapped in here.`,
      },
      {
        id: 'sound-familiar',
        title: 'Does this sound familiar?',
        icon: 'checklist',
        type: 'list',
        body: 'Ruzivoflow exists for everything that happens between the raw file and the report landing in someone\'s inbox.',
        items: [
          'Copying data from one file into another, every week.',
          'Cleaning the same columns — dates, duplicates, inconsistent names — before anyone can trust the numbers.',
          'Combining one file per branch, per rep or per month into a single view.',
          'Reconciling two systems by hand, where the references never quite match, and chasing the differences.',
          'Rebuilding the same charts and the same management pack from scratch.',
          'Exporting, attaching and emailing the same report every Monday morning.',
        ],
        calloutVariant: 'tip',
        callout: 'If you can describe the steps you take by hand, you can build them here — and hand them over, because the process ends up on screen instead of in one person\'s head.',
      },
      {
        id: 'where-excel-fits',
        title: 'Where your current tools fit in',
        icon: 'compare_arrows',
        body: `Ruzivoflow does not replace the tools you already use. It fills the gap between them.

**Excel** is still the best place to look at data and work with it by hand, and it is usually where your data starts. Ruzivoflow does not compete with the spreadsheet — it takes over the *ritual* of rebuilding the same spreadsheet every week.

**Dashboard tools** like Power BI answer "what is happening — let me explore." They are built for someone sitting in front of a screen, slicing and drilling. Ruzivoflow answers a different question: "prepare this, work it out, and send it." Its output is not a dashboard you log into. It is a finished document that lands in an inbox on a schedule, whether or not anyone feels like exploring anything.

So the part Ruzivoflow takes over is the part you **repeat**: the same opening, cleaning, combining, calculating and formatting, done identically every time, then delivered. Your data goes in as it comes, and results come back out as CSV, JSON, a workbook, a PDF or a Word document — or straight into someone's inbox.`,
      },
      {
        id: 'how-it-works',
        title: 'The four ideas behind it',
        icon: 'schema',
        type: 'list',
        body: 'That is all the vocabulary you need to get started:',
        items: [
          '**Workflow** — One named process, for example "Weekly sales pack". It holds all the steps and how they are joined up.',
          '**Node** — One step in that process (Read CSV, Cleaning, Aggregation, Bar Chart, Report, Send Mail).',
          '**Connection** — A line from one node’s right (output) port to the next node’s left (input) port. Data flows left → right, in the order the work happens.',
          '**Panel** — The settings window that opens when you double-click a node. Use its **Apply** button to run that step and see the result.',
        ],
      },
      {
        id: 'what-you-can-build',
        title: 'What businesses build with it',
        icon: 'construction',
        type: 'list',
        body: 'Almost every workflow here is a report that used to be somebody\'s recurring job:',
        items: [
          'A weekly sales pack: read the export, clean it, total by rep and region, chart it, email the PDF every Monday at 07:00.',
          'Branch or store consolidation: combine one file per location into a single monthly view, on the first of the month.',
          'A reconciliation: compare two sources, match references that do not quite agree, and send only the exceptions to whoever has to fix them.',
          'A month-end management report generated as PDF or Word, on a schedule, with no one preparing it.',
          'A live check on a system through its API, so the numbers come from the source rather than a re-export.',
          'And when you need it: forecasting, grouping similar customers, reading free text from tickets or reviews, or a step of custom Python.',
        ],
      },
      {
        id: 'ai',
        title: 'AI that builds it for you',
        icon: 'smart_toy',
        body: `If you would rather not start from a blank canvas, describe the job instead. Attach your file and say what you want in plain English — for example, “load this file, remove duplicate rows, total sales by month, make a bar chart and export to CSV” — and the assistant places the steps and connections on the canvas for you.

In the **Python Code** node, the assistant can also write the code for a step nothing standard covers. You always review it before it runs.`,
        calloutVariant: 'tip',
        callout: 'AI is a helper, not a replacement for checking your numbers. Open each node and confirm the table or chart looks right before you send anything out.',
      },
      {
        id: 'next',
        title: 'Where to go next',
        icon: 'explore',
        type: 'links',
        body: 'Pick a path that fits how you like to learn:',
        links: [
          { title: 'Quick Start', path: 'getting-started/quick-start' },
          { title: 'Workflows & Canvas', path: 'user-guide/workflows' },
          { title: 'Build with AI', path: 'ai-assistant/build-with-ai' },
          { title: 'Your First Pipeline (tutorial)', path: 'tutorials/first-pipeline' },
          { title: 'Node Reference', path: 'node-reference/overview' },
        ],
      },
    ],
  },

  'getting-started/quick-start': {
    id: 'quick-start',
    title: 'Quick Start',
    lead: 'Go from an empty account to a small working workflow in a few minutes.',
    sections: [
      {
        id: 'before-you-start',
        title: 'Before you start',
        icon: 'checklist',
        body: 'Log in to a Ruzivoflow account — you can read this documentation without one, but creating workflows, uploading documents, and running nodes requires sign-in. For file-based flows, upload a CSV, Excel (`.xlsx` / `.xls`), or JSON file under **Dashboard → Documents** first; Read nodes only list files you own.',
        type: 'callout',
        calloutVariant: 'info',
        callout: 'The workflow canvas is desktop only — it does not work on phones or tablets. You can read this documentation on any device, but to create or edit workflows, sign in from a laptop or desktop computer using a modern browser: Chrome, Firefox, Safari, or Edge.',
      },
      {
        id: 'where-you-can-work',
        title: 'Where you can work',
        icon: 'devices',
        type: 'list',
        items: [
          '**Web** — Full site with homepage, dashboard, and workflows.',
          '**Desktop app** — Editor-focused Electron app with the same workflows, documents, and documentation.',
        ],
      },
      {
        id: 'steps',
        title: 'Build your first workflow',
        icon: 'format_list_numbered',
        type: 'steps',
        items: [
          'Open **Workflows**, create a workflow with a name, then open it.',
          'From the library on the left, drag **Read CSV** (or Read Excel / Read JSON) onto the canvas.',
          'Double-click the node, pick a file from Documents, and click **Apply CSV** (or the matching Apply button).',
          'Drag **Schema Editor** onto the canvas. Connect Read CSV’s **right** port to Schema Editor’s **left** port.',
          'Open Schema Editor, make a small change if you want, then click **Apply schema**.',
          'Add **Save File**, connect Schema Editor to Save File, choose an export format, and click **Apply save**.',
        ],
      },
      {
        id: 'check',
        title: 'Check that it worked',
        icon: 'verified',
        body: 'After each **Apply**, the panel shows a table preview or result. Scroll the preview and confirm row counts look right before exporting.',
        type: 'callout',
        calloutVariant: 'tip',
        callout: 'You can also press **Run** on the top toolbar to run connected steps in order, once each node is configured.',
      },
      {
        id: 'next-steps',
        title: 'Next steps',
        icon: 'arrow_forward',
        type: 'links',
        links: [
          { title: 'Workflows & Canvas', path: 'user-guide/workflows' },
          { title: 'Build with AI', path: 'ai-assistant/build-with-ai' },
          { title: 'Your First Pipeline', path: 'tutorials/first-pipeline' },
        ],
      },
    ],
  },

  'user-guide/workflows': {
    id: 'workflows',
    title: 'Workflows & Canvas',
    lead: 'Create workflows, use the library, connect nodes, and manage the canvas.',
    sections: [
      {
        id: 'create',
        title: 'Create or open a workflow',
        icon: 'add_circle',
        type: 'steps',
        items: [
          'Go to **Workflows** on the dashboard.',
          'Add a workflow with a name and optional description.',
          'Open it to load the canvas with any saved nodes and connections.',
        ],
        screenshot: createWorkflowScreenshot,
      },
      {
        id: 'library',
        title: 'Node library',
        icon: 'widgets',
        body: 'The left library lists nodes by category (data, charts, machine learning, and more). Drag a node onto the canvas to add it. Right-click a node for **Open**, **Rename**, **Duplicate**, or **Delete**.',
        screenshot: nodeLibraryScreenshot,
      },
      {
        id: 'ports',
        title: 'Connection ports',
        icon: 'cable',
        body: 'Orange dots on the sides of a node are connection ports.',
        type: 'list',
        items: [
          '**Right port** — output: data leaves the node here.',
          '**Left port** — input: data enters the node here.',
          'Always connect **right → left** (upstream to downstream).',
          '**Merge**, **Fuzzy Join**, and **Predict** need **two** incoming connections.',
        ],
        calloutVariant: 'tip',
        callout: 'If a transform looks empty, check that you connected an upstream node and clicked **Apply** on that upstream step first.',
        screenshot: connectionPortsScreenshot,
      },
      {
        id: 'interact',
        title: 'Canvas interactions',
        icon: 'mouse',
        type: 'list',
        items: [
          '**Double-click** or **right-click → Open** — open the node panel.',
          '**Drag** from a right port to a left port to connect.',
          '**Pan / zoom** — use the canvas controls on desktop.',
          'Toolbar **Code** — export the workflow as Python or a Jupyter notebook.',
        ],
      },
      {
        id: 'desktop',
        title: 'Desktop only',
        icon: 'laptop',
        type: 'callout',
        calloutVariant: 'warning',
        callout: 'The workflow canvas does not work on phones or tablets — the node editor and workflow management are desktop only. You can read this documentation on mobile, but to build or edit a workflow, switch to a laptop or desktop browser.',
        screenshot: desktopOnlyScreenshot,
      },
    ],
  },

  'user-guide/documents': {
    id: 'documents',
    title: 'Documents & Files',
    lead: 'Upload source files and export results through Documents.',
    sections: [
      {
        id: 'upload',
        title: 'Upload files',
        icon: 'upload_file',
        body: 'Open **Documents** from the dashboard. Upload CSV, Excel, or JSON files you want to use in workflows. Read nodes (Read CSV, Read Excel, Read JSON) let you pick those files when you click **Apply**.',
        screenshots: [documentsScreenshot, attachDocumentScreenshot],
      },
      {
        id: 'export',
        title: 'Export results',
        icon: 'download',
        body: 'Use **Save File** at the end of a pipeline to download CSV, Excel, or JSON—and optionally keep a copy in Documents. The toolbar **Code** button exports the workflow itself as Python or notebook code (not a canvas node).',
        type: 'callout',
        calloutVariant: 'info',
        callout: 'Documents store your files. The canvas stores your workflow graph. Keep both in sync when you re-run with new uploads.',
      },
    ],
  },

  'user-guide/running-workflows': {
    id: 'running-workflows',
    title: 'Running Workflows',
    lead: 'Run one node at a time, or run the whole connected graph from the toolbar.',
    sections: [
      {
        id: 'single',
        title: 'Run a single node',
        icon: 'play_circle',
        body: 'Open the node panel and click the primary **Apply** button for that node (for example **Apply filter** or **Apply bar chart**). The preview updates when the step finishes.',
      },
      {
        id: 'whole',
        title: 'Run the whole workflow',
        icon: 'playlist_play',
        body: 'Use **Run** on the top transport bar to execute connected nodes in order. You can **Pause** or **Stop** while a run is in progress. **Clear** resets canvas run state when you need a clean slate.',
      },
      {
        id: 'actions',
        title: 'Common buttons',
        icon: 'touch_app',
        type: 'table',
        rows: ACTION_ROWS,
      },
      {
        id: 'code-export',
        title: 'Export as code',
        icon: 'code',
        body: 'Click **Code** on the toolbar to open **Save Code**. Choose Python (`.py`) or Jupyter (`.ipynb`) and download a script generated from your workflow. This is separate from **Save File**, which exports table data.',
        type: 'callout',
        calloutVariant: 'tip',
        callout: 'Code export may require a plan that includes that feature. If the button is locked, check your plan on the Pricing page.',
      },
    ],
  },

  'user-guide/settings-results': {
    id: 'settings-results',
    title: 'How Settings & Results Work',
    lead: 'What Ruzivoflow remembers when you configure a node, and what you see after Apply.',
    sections: [
      {
        id: 'settings',
        title: 'Settings',
        icon: 'tune',
        body: `When you fill out a node panel—file picker, filters, chart axes, model options—those choices are saved with the node. Later visits restore the same settings so you do not start from scratch.

In the [Node Reference](node-reference/overview), each node has a **Settings** list that explains the important fields in plain language.`,
      },
      {
        id: 'results',
        title: 'Results & previews',
        icon: 'table_view',
        body: `After you click **Apply**, Ruzivoflow returns a result for that node: usually a table preview, summary stats, a chart, or model output. Downstream nodes read those results when you connect them.

You do not need to know internal field names to use Ruzivoflow. Focus on the preview in the panel: if the table or chart looks right, move to the next step.`,
        type: 'callout',
        calloutVariant: 'info',
        callout: 'If a downstream node has nothing to show, run (Apply) the upstream node first, then reconnect or reopen the panel.',
      },
      {
        id: 'flow',
        title: 'Typical loop',
        icon: 'loop',
        type: 'steps',
        items: [
          'Configure the node settings.',
          'Click **Apply**.',
          'Check the preview.',
          'Connect the next node and repeat.',
        ],
      },
    ],
  },

  'ai-assistant/build-with-ai': {
    id: 'build-with-ai',
    title: 'Build with AI',
    lead: 'Describe a workflow in everyday language and let Ruzivoflow place nodes for you.',
    screenshots: [buildWithAiScreenshot, buildWithAiScreenshot2, buildWithAiScreenshot3],
    sections: [
      {
        id: 'where',
        title: 'Where to find it',
        icon: 'smart_toy',
        body: 'Open a workflow. In the left library, under the miscellaneous area, use the AI prompt (“Describe what you want…”). You can also attach a Document (like a JSON, CSV, or Excel file) so the assistant reads a preview of it first — the same way a **Read JSON**, **Read CSV**, or **Read Excel** node would — before it plans the workflow.',
      },
      {
        id: 'walkthrough',
        title: 'A worked example',
        icon: 'auto_awesome',
        type: 'steps',
        items: [
          '**Attach a file and prompt** — attach a document (for example `support_tickets`) and describe what you want, like "What are the main causes of slow responses?"',
          '**Review the analysis report** — the assistant explains its plan step by step (reading the file, converting types, aggregating by category and priority, visualizing results) before touching the canvas.',
          '**Get a generated node graph** — the assistant adds the matching nodes and connections to the canvas for you, ready to open and Apply.',
        ],
      },
      {
        id: 'how',
        title: 'How to use it',
        icon: 'chat',
        type: 'steps',
        items: [
          'Write a clear goal in one or two sentences.',
          'Optionally attach the Excel/CSV/JSON files you care about.',
          'Send the prompt and wait for the canvas to update.',
          'Open each new node, review settings, and click **Apply** where needed.',
        ],
      },
      {
        id: 'example',
        title: 'Example prompt',
        icon: 'format_quote',
        type: 'callout',
        calloutVariant: 'tip',
        callout: '“Load my sales Excel file, remove duplicates, group revenue by month, create a bar chart, and export the table to CSV.”',
      },
      {
        id: 'limits',
        title: 'What to expect',
        icon: 'info',
        type: 'list',
        items: [
          'AI suggests nodes that exist in your library—it cannot invent removed features.',
          'Always verify previews; treat AI as a starting point.',
          'Complex flows may need a second prompt or manual edits.',
        ],
      },
    ],
  },

  'ai-assistant/python-with-ai': {
    id: 'python-with-ai',
    title: 'Python Code with AI',
    lead: 'Generate pandas-friendly Python inside the Python Code node, then review and Apply.',
    screenshots: [pythonWithAiScreenshot, pythonWithAiScreenshot2],
    sections: [
      {
        id: 'overview',
        title: 'Overview',
        icon: 'code',
        body: 'The **Python Code** node lets you write custom logic when no built-in node fits. It reads the upstream table and writes an output table. The built-in AI assistant can draft code from a short description.\n\nThe screenshots below show a small example: a **Read JSON** node feeding **Python Code** on the canvas, then the node\'s **AI Code Assistant** panel — type a request using `@` references to the input columns (for example "List `@customer_name` and their `@response_time_hours`"), click **Generate code**, and it writes the pandas code for you to review before **Apply**.',
      },
      {
        id: 'steps',
        title: 'Generate and run',
        icon: 'format_list_numbered',
        type: 'steps',
        items: [
          'Connect an upstream node that already has a table preview.',
          'Open **Python Code** and describe what you want in the AI prompt.',
          'Click generate, read the code carefully, and edit if needed.',
          'Click **Apply** to run the script and refresh the preview.',
        ],
      },
      {
        id: 'tips',
        title: 'Tips',
        icon: 'lightbulb',
        type: 'callout',
        calloutVariant: 'warning',
        callout: 'Generated code can be wrong. Check logs and the output table before connecting more steps downstream.',
      },
      {
        id: 'more',
        title: 'Related',
        icon: 'link',
        type: 'node-links',
        nodeNames: ['Python Code'],
      },
    ],
  },

  'tutorials/first-pipeline': {
    id: 'first-pipeline',
    title: 'Your First Pipeline',
    lead: 'Load a CSV, tidy columns, and export the result.',
    workflow: 'Read CSV → Cleaning → Schema Editor → Save File',
    screenshot: firstPipelineScreenshot,
    sections: [
      {
        id: 'goal',
        title: 'Goal',
        icon: 'flag',
        body: 'Produce a cleaned downloadable file from a CSV you uploaded to Documents.',
      },
      {
        id: 'steps',
        title: 'Steps',
        icon: 'format_list_numbered',
        type: 'steps',
        items: [
          'Create a workflow and drag **Read CSV**. Apply your file.',
          'Add **Cleaning**. Connect Read CSV → Cleaning. Choose simple options (for example drop duplicates) and **Apply cleaning**.',
          'Add **Schema Editor**. Rename or drop a column, then **Apply schema**.',
          'Add **Save File**, connect it, pick CSV or Excel, and **Apply save**.',
        ],
      },
      {
        id: 'nodes',
        title: 'Nodes used',
        icon: 'widgets',
        type: 'node-links',
        nodeNames: ['Read CSV', 'Cleaning', 'Schema Editor', 'Save File'],
      },
    ],
  },

  'tutorials/join-tables': {
    id: 'join-tables',
    title: 'Join Two Tables',
    lead: 'Combine two related files with Merge, or fuzzy-match messy keys.',
    workflow: 'Read JSON + Read JSON → Merge → Save File',
    screenshot: joinTwoTablesScreenshot,
    sections: [
      {
        id: 'exact',
        title: 'Exact join with Merge',
        icon: 'call_merge',
        type: 'steps',
        items: [
          'Add two **Read JSON** (or CSV/Excel) nodes and Apply each file.',
          'Add **Merge**. Connect both Read nodes into Merge (two inputs).',
          'Choose join keys and join type, then **Apply join**.',
          'Optional: **Save File** to export the combined table.',
        ],
      },
      {
        id: 'fuzzy',
        title: 'Fuzzy Join when labels do not match exactly',
        icon: 'compare_arrows',
        body: 'Use **Fuzzy Join** when names almost match (typos, extra words). Set the **matching threshold** so similar keys link—then Apply. Exact equality joins still belong in **Merge**.',
        type: 'callout',
        calloutVariant: 'tip',
        callout: 'Fuzzy Join and Merge both need two upstream tables connected before Apply.',
      },
      {
        id: 'nodes',
        title: 'Nodes used',
        icon: 'widgets',
        type: 'node-links',
        nodeNames: ['Read JSON', 'Merge', 'Fuzzy Join', 'Save File'],
      },
    ],
  },

  'tutorials/build-chart': {
    id: 'build-chart',
    title: 'Build a Chart',
    lead: 'Turn a table into an interactive Plotly chart on the canvas.',
    workflow: 'Read CSV → Aggregation → Bar Chart',
    screenshots: [buildChartScreenshot, buildChartScreenshot2],
    sections: [
      {
        id: 'steps',
        title: 'Steps',
        icon: 'format_list_numbered',
        type: 'steps',
        items: [
          'Load data with **Read CSV** (or Excel/JSON) and Apply.',
          'Optional: **Aggregation** to summarize categories before charting.',
          'Add **Bar Chart** (or Line, Pie, …). Connect the upstream table.',
          'Pick X/Y (or labels/values), then click **Apply bar chart** (or the matching chart Apply button).',
        ],
      },
      {
        id: 'tip',
        title: 'Tip',
        icon: 'lightbulb',
        type: 'callout',
        calloutVariant: 'info',
        callout: 'Charts need clear columns. If a field is missing from the dropdown, Apply the upstream node so column names refresh.',
      },
      {
        id: 'nodes',
        title: 'Nodes used',
        icon: 'widgets',
        type: 'node-links',
        nodeNames: ['Read CSV', 'Aggregation', 'Bar Chart'],
      },
    ],
  },

  'tutorials/ml-workflow': {
    id: 'ml-workflow',
    title: 'Machine Learning Workflow',
    lead: 'Split data, preprocess, train LightGBM, evaluate, then predict on new data and rank features — the same shape as the reference workflow this page is built from.',
    workflow: 'Read JSON → Split Data → Feature Select → Preprocess → Train → Evaluation → Predict / Feature Rank',
    screenshot: mlWorkflowScreenshot,
    sections: [
      {
        id: 'supervised',
        title: 'Supervised learning path',
        icon: 'model_training',
        type: 'steps',
        items: [
          'Load a labeled table with **Read JSON** (or CSV/Excel) and Apply.',
          '**Split Data** into train/test, then **Apply split**.',
          '**Feature Select** to choose the target and features, then Apply.',
          '**Preprocess** to encode/scale features, then Apply.',
          '**Train** a LightGBM model, then Apply.',
          '**Evaluation** on the held-out test set — review accuracy/precision/recall before trusting the model further.',
          'Connect **Evaluation** into **Predict**, and a **separate Read JSON** loaded with new, unlabeled rows into Predict\'s other input, then Apply.',
          'Also connect **Evaluation** into **Feature Rank** to see which columns the model actually relied on.',
        ],
      },
      {
        id: 'best-practice',
        title: 'Why branch from Evaluation, not Train',
        icon: 'verified',
        type: 'callout',
        calloutVariant: 'tip',
        callout: 'Feed both Predict and Feature Rank from Evaluation instead of Train directly. Both nodes accept either as their model source, so it costs nothing — but going through Evaluation means you\'ve actually confirmed the model is good enough to trust before you rely on it anywhere else, rather than skipping straight from a freshly-trained model to production use.',
      },
      {
        id: 'new-data',
        title: 'Predict needs genuinely new data',
        icon: 'lightbulb',
        type: 'callout',
        calloutVariant: 'info',
        callout: 'Give Predict its own upstream Read node with a fresh file, not the same Split Data output Train already used. Split Data\'s test rows already have the real answer in them (that\'s what Evaluation just scored against), so re-predicting them proves nothing — Predict is for rows where you don\'t yet know the outcome.',
      },
      {
        id: 'clustering',
        title: 'Different problem: Clustering',
        icon: 'hub',
        body: 'Clustering is a separate, unsupervised technique — use it instead of this whole chain when you have no target/label column and just want to group similar rows. Connect **Cleaning** (and optionally **Preprocess**) into **Clustering**, choose an algorithm, and **Apply clustering**.',
      },
      {
        id: 'nodes',
        title: 'Nodes used',
        icon: 'widgets',
        type: 'node-links',
        nodeNames: [
          'Split Data',
          'Feature Select',
          'Preprocess',
          'Train',
          'Evaluation',
          'Predict',
          'Feature Rank',
          'Clustering',
        ],
      },
    ],
  },

  'tutorials/rest-api': {
    id: 'rest-api',
    title: 'Send Data to an API',
    lead: 'Push rows from a workflow to an HTTP endpoint with Rest API, or pull JSON with Get API.',
    workflow: 'Get API → Schema Editor → Filter → Rest API',
    screenshot: sendDataToApiScreenshot,
    sections: [
      {
        id: 'push',
        title: 'Push rows with Rest API',
        icon: 'cloud_upload',
        type: 'steps',
        items: [
          'Add **Get API**, set the source URL, and click **Apply API** to pull the data in (or start from Read CSV / Read Excel / Read JSON if you already have a file).',
          'Add **Schema Editor**, connect it to the source node, and shape the columns into what the destination expects, then **Apply schema**.',
          'Add **Filter**, connect it to Schema Editor, and keep only the rows you actually want to send, then **Apply filter**.',
          'Add **Rest API**, connect it to Filter, set method (POST/PUT/PATCH/DELETE), URL, and headers as needed.',
          'Click **Apply request** and check the response in the panel.',
        ],
      },
      {
        id: 'pull',
        title: 'Pull data with Get API',
        icon: 'cloud_download',
        body: '**Get API** is a standalone GET client. Configure the URL, Apply, and use the result further in the workflow when your setup supports it.',
      },
      {
        id: 'schedule',
        title: 'Keep it fresh with Scheduler',
        icon: 'schedule',
        type: 'callout',
        calloutVariant: 'tip',
        callout: 'Data behind an API is always changing, so a one-time run goes stale fast. **Scheduler** is a great fit here — set it (from the toolbar) to re-run this whole workflow on an interval or cron schedule, so Get API keeps pulling fresh data and Rest API keeps pushing up-to-date rows without you clicking Run every time.',
      },
      {
        id: 'nodes',
        title: 'Nodes used',
        icon: 'widgets',
        type: 'node-links',
        nodeNames: ['Get API', 'Schema Editor', 'Filter', 'Rest API', 'Scheduler'],
      },
    ],
  },
};

/** Flatten one guide-page section's text (every shape used in GUIDE_PAGES above) for search. */
function sectionSearchText(section) {
  const parts = [section.title, section.body, section.callout, section.code];
  if (Array.isArray(section.items)) parts.push(section.items.join(' '));
  if (Array.isArray(section.nodeNames)) parts.push(section.nodeNames.join(' '));
  if (Array.isArray(section.links)) parts.push(section.links.map((l) => l.title).join(' '));
  if (Array.isArray(section.rows)) {
    parts.push(section.rows.map((r) => `${r.action || ''} ${r.use || ''}`).join(' '));
  }
  return parts.filter(Boolean).join(' ');
}

/**
 * @typedef {Object} DocSearchEntry
 * @property {string} path
 * @property {string} title
 * @property {string} sectionTitle
 * @property {string} excerpt
 * @property {string} searchText - lowercased, includes title/section/body text
 */

/** Search entries for every Getting Started / User Guide / AI Assistant / Tutorials page. */
export function buildGuideSearchEntries() {
  const entries = [];
  DOCUMENTATION_NAV.forEach((navSection) => {
    if (navSection.id === 'node-reference') return; // nodes are indexed separately (dynamic catalog)
    navSection.pages.forEach((page) => {
      const path = `${navSection.id}/${page.id}`;
      const guide = GUIDE_PAGES[path];
      const bodyParts = [guide?.lead, guide?.workflow];
      (guide?.sections || []).forEach((s) => bodyParts.push(sectionSearchText(s)));
      const searchText = [page.title, navSection.title, ...bodyParts]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      entries.push({
        path,
        title: page.title,
        sectionTitle: navSection.title,
        excerpt: guide?.lead || '',
        searchText,
      });
    });
  });
  return entries;
}

/**
 * Normalize a hash path.
 * Guide pages use two segments (`section/page`).
 * Node pages keep three+: `node-reference/node/Name`.
 */
export function parseDocPath(path) {
  const normalized = (path || DEFAULT_DOC_PATH).replace(/^#?\/?/, '').trim();
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length === 0) return DEFAULT_DOC_PATH;

  if (parts[0] === 'node-reference' && parts[1] === 'node' && parts.length >= 3) {
    return `node-reference/node/${parts.slice(2).join('/')}`;
  }

  if (parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }

  return DEFAULT_DOC_PATH;
}

export function nodeReferencePath(nodeName) {
  const slug = encodeURIComponent(String(nodeName || '').trim());
  return `node-reference/node/${slug}`;
}

export function isNodeReferencePath(path) {
  return /^node-reference\/node\//.test(path || '');
}

export function nodeNameFromPath(path) {
  const match = (path || '').match(/^node-reference\/node\/(.+)$/);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}
