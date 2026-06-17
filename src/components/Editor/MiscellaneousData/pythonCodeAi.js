import { GoogleGenAI } from '@google/genai';
import SYSTEM_PROMPT from './prompt.txt?raw';

const DEFAULT_MODEL = 'gemini-2.5-flash';

function getApiKey() {
  const key = import.meta.env.VITE_GEMINI_API_KEY
    || import.meta.env.GEMINI_API_KEY
    || '';
  return String(key).trim();
}

export function extractPythonCode(text) {
  if (!text || typeof text !== 'string') return '';
  const fenced = text.match(/```(?:python)?\s*([\s\S]*?)```/i);
  return (fenced ? fenced[1] : text).trim();
}

function expandPromptReferences(userPrompt, columnNames = []) {
  let expanded = userPrompt;
  columnNames.forEach((col) => {
    const name = String(col);
    if (!name) return;
    expanded = expanded.replaceAll(`@${name}`, `column "${name}" in input_df`);
  });
  return expanded
    .replaceAll('@input_df', 'input_df')
    .replaceAll('@output_df', 'output_df');
}

function buildUserMessage(userPrompt, context = {}) {
  const {
    rows,
    columns,
    columnNames = [],
  } = context;

  const contextLines = [
    '## Upstream data context',
    rows != null ? `- rows: ${rows}` : null,
    columns != null ? `- columns: ${columns}` : null,
    columnNames.length
      ? `- column_names: ${columnNames.join(', ')}`
      : '- column_names: (not available — infer carefully from the request)',
    '',
    '## User request',
    expandPromptReferences(userPrompt.trim(), columnNames),
    '',
    'Write Python that reads from input_df and assigns the result to output_df.',
  ].filter((line) => line != null);

  return contextLines.join('\n');
}

export function ensureInputOutputContract(code) {
  const trimmed = code.trim();
  if (!trimmed) {
    throw new Error('The model returned empty code.');
  }
  if (!/\binput_df\b/.test(trimmed)) {
    throw new Error('Generated code must use input_df (upstream dataframe).');
  }
  if (!/\boutput_df\s*=/.test(trimmed)) {
    throw new Error('Generated code must assign output_df = ...');
  }
  return trimmed;
}

export async function generatePythonCode({ userPrompt, context = {}, model = DEFAULT_MODEL }) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error(
      'Missing Gemini API key. Add VITE_GEMINI_API_KEY to your .env file (see https://ai.google.dev/gemini-api/docs/quickstart).',
    );
  }
  if (!userPrompt?.trim()) {
    throw new Error('Describe what you want the Python code to do.');
  }

  const ai = new GoogleGenAI({ apiKey });
  const userMessage = buildUserMessage(userPrompt, context);
  const contents = `${SYSTEM_PROMPT.trim()}\n\n---\n\n${userMessage}`;

  const response = await ai.models.generateContent({
    model,
    contents,
  });

  const raw = response.text ?? '';
  return ensureInputOutputContract(extractPythonCode(raw));
}
