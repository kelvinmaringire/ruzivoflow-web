/* eslint-env node */
/* eslint global-require: 0, no-eval: 0 */

// Single source of truth for node argument schemas is
// src/components/Editor/formData.js (NODE_SCHEMAS). Everything else that
// needs the same contract in a non-JS runtime (currently: the Django
// backend) reads a generated JSON copy instead of hand-copying the file.
//
// This script extracts the NODE_SCHEMAS array literal as text and evaluates
// it directly (rather than `require`/`import`-ing formData.js) because
// formData.js uses `export const`, and this package has no "type": "module"
// for Node's loader to treat plain .js files as ESM.
//
// Run manually (`npm run sync:schemas`) after editing formData.js, or via
// `prebuild` so `npm run build` always ships a fresh copy.

const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '../src/components/Editor/formData.js');
const OUT = path.resolve(
  __dirname,
  '../../ruzivoflow-api/node_editor/utils/node_schemas.generated.json',
);

function extractNodeSchemas(source) {
  const match = source.match(/export const NODE_SCHEMAS = (\[[\s\S]*?\n\]);/);
  if (!match) {
    throw new Error('Could not find "export const NODE_SCHEMAS = [...]" in formData.js');
  }
  // eslint-disable-next-line no-eval
  return eval(match[1]);
}

function main() {
  const source = fs.readFileSync(SRC, 'utf8');
  const nodeSchemas = extractNodeSchemas(source);

  if (!Array.isArray(nodeSchemas) || nodeSchemas.length === 0) {
    throw new Error('NODE_SCHEMAS extracted empty or not an array — refusing to overwrite output.');
  }

  const ids = new Set();
  nodeSchemas.forEach((node) => {
    if (!node || typeof node.id !== 'string' || !node.id) {
      throw new Error(`Node schema missing a string "id": ${JSON.stringify(node)}`);
    }
    if (ids.has(node.id)) {
      throw new Error(`Duplicate node id in NODE_SCHEMAS: ${node.id}`);
    }
    ids.add(node.id);
  });

  const payload = {
    _generated_from: 'ruzivoflow-web/src/components/Editor/formData.js',
    _generated_by: 'ruzivoflow-web/scripts/sync-node-schemas.js — do not edit by hand',
    node_schemas: nodeSchemas,
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`Wrote ${nodeSchemas.length} node schemas to ${path.relative(process.cwd(), OUT)}`);
}

main();
