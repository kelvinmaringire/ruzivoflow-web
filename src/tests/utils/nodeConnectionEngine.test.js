import {
  describe, it, expect, vi,
} from 'vitest';
import { evaluateConnection, maxIncomingConnections } from '../../utils/nodeConnectionEngine';

function node(htmlId, rest) {
  return { html_id: htmlId, ...rest };
}

describe('evaluateConnection', () => {
  it('allows a matching table -> table connection', () => {
    const source = node('n1', { name: 'Read CSV' });
    const target = node('n2', { name: 'Inspect' });
    expect(evaluateConnection(source, target)).toEqual({ allowed: true });
  });

  it('resolves canvas name aliases (e.g. original_name "read_csv")', () => {
    const source = node('n1', { original_name: 'read_csv' });
    const target = node('n2', { original_name: 'inspect' });
    expect(evaluateConnection(source, target)).toEqual({ allowed: true });
  });

  it('denies connecting a node to itself', () => {
    const a = node('n1', { name: 'Read CSV' });
    expect(evaluateConnection(a, a)).toEqual({
      allowed: false,
      reason: 'A node cannot connect to itself.',
    });
  });

  it('denies when either endpoint is missing', () => {
    const target = node('n2', { name: 'Inspect' });
    expect(evaluateConnection(null, target)).toEqual({
      allowed: false,
      reason: 'Unknown node.',
    });
  });

  it('denies unrecognized node types', () => {
    const source = node('n1', { name: 'Not A Real Node' });
    const target = node('n2', { name: 'Inspect' });
    expect(evaluateConnection(source, target)).toEqual({
      allowed: false,
      reason: 'This node type is not connectable.',
    });
  });

  it('denies a source with no outputs', () => {
    const source = node('n1', { name: 'Save File' });
    const target = node('n2', { name: 'Inspect' });
    const result = evaluateConnection(source, target);
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/no output/);
  });

  it('denies a target with no input ports', () => {
    const source = node('n1', { name: 'Read CSV' });
    const target = node('n2', { name: 'Read Excel' });
    const result = evaluateConnection(source, target);
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/does not accept incoming connections/);
  });

  it('denies a type mismatch between output and input ports', () => {
    const source = node('n1', { name: 'Train' }); // outputs "model"
    const target = node('n2', { name: 'Bar Chart' }); // accepts "table"
    const result = evaluateConnection(source, target);
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/outputs "model", but Bar Chart only accepts "table"/);
  });

  it('fills a multi-input node (Merge) slot by slot and denies once full', () => {
    const left = node('left', { name: 'Read CSV' });
    const right = node('right', { name: 'Read Excel' });
    const merge = node('merge', { name: 'Merge' });

    expect(maxIncomingConnections(merge)).toBe(2);
    expect(evaluateConnection(left, merge, [])).toEqual({ allowed: true });
    expect(evaluateConnection(right, merge, [left])).toEqual({ allowed: true });

    const third = node('third', { name: 'Read JSON' });
    const result = evaluateConnection(third, merge, [left, right]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/already has all 2 of its incoming connections filled/);
  });

  it('denies a single-input node that already has its one connection filled', () => {
    const first = node('n1', { name: 'Read CSV' });
    const second = node('n2', { name: 'Read Excel' });
    const target = node('n3', { name: 'Inspect' });

    const result = evaluateConnection(second, target, [first]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('Inspect accepts only one incoming connection.');
  });

  it('wires Write SQL as a one-in, one-out table node', () => {
    // Unlike Save File, Write SQL is not a dead end — it republishes the
    // destination table, so a chart or transform can follow it.
    const upstream = node('n1', { name: 'Cleaning' });
    const writeSql = node('n2', { name: 'Write SQL' });
    const chart = node('n3', { name: 'Bar Chart' });

    expect(maxIncomingConnections(writeSql)).toBe(1);
    expect(evaluateConnection(upstream, writeSql)).toEqual({ allowed: true });
    expect(evaluateConnection(writeSql, chart)).toEqual({ allowed: true });
  });

  it('takes a table in and emits a document from Report', () => {
    const upstream = node('n1', { name: 'Aggregation' });
    const report = node('n2', { name: 'Report' });

    expect(maxIncomingConnections(report)).toBe(1);
    expect(evaluateConnection(upstream, report)).toEqual({ allowed: true });
  });

  it('will not let a Report feed a node that wants a table', () => {
    // Report emits "document", which only connects to "document". That is what
    // stops its generated file being mistaken for a dataset by a transform or
    // chart node — a delivery node (Send Mail) is what accepts it.
    const report = node('n1', { name: 'Report' });

    const result = evaluateConnection(report, node('n2', { name: 'Bar Chart' }));
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/document/);
  });

  it('accepts either a table or a document into Send Mail', () => {
    // Send Mail's one input port is typed "attachment", which both "table" and
    // "document" widen into (nodeConnectionRules.json dataTypes). One port, not
    // two, because the node sends exactly one thing — so wiring a second source
    // in is refused rather than silently picking one of them.
    const sendMail = node('n3', { name: 'Send Mail' });

    expect(maxIncomingConnections(sendMail)).toBe(1);
    expect(evaluateConnection(node('n1', { name: 'Aggregation' }), sendMail))
      .toEqual({ allowed: true });
    expect(evaluateConnection(node('n2', { name: 'Report' }), sendMail))
      .toEqual({ allowed: true });
  });

  it('refuses a second source into Send Mail', () => {
    const table = node('n1', { name: 'Aggregation' });
    const report = node('n2', { name: 'Report' });
    const sendMail = node('n3', { name: 'Send Mail' });

    const result = evaluateConnection(report, sendMail, [table]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/only one incoming connection/);
  });

  it('lets Send Mail pass its table on to a Save File', () => {
    // The send sits mid-pipeline rather than truncating it: what comes out is
    // the upstream table (or a delivery receipt after a Report).
    const sendMail = node('n1', { name: 'Send Mail' });
    const saveFile = node('n2', { name: 'Save File' });

    expect(evaluateConnection(sendMail, saveFile)).toEqual({ allowed: true });
  });

  it('resolves the send_mail alias to its rule', () => {
    const source = node('n1', { original_name: 'report' });
    const target = node('n2', { original_name: 'send_mail' });
    expect(evaluateConnection(source, target)).toEqual({ allowed: true });
  });

  it('cannot wire a chart into a Report (charts have no output port)', () => {
    // The reason the Report node scopes by workflow rather than by ancestry.
    const chart = node('n1', { name: 'Bar Chart' });
    const report = node('n2', { name: 'Report' });

    const result = evaluateConnection(chart, report);
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/no output/);
  });

  it('resolves the write_sql alias to its rule', () => {
    const source = node('n1', { original_name: 'read_csv' });
    const target = node('n2', { original_name: 'write_sql' });
    expect(evaluateConnection(source, target)).toEqual({ allowed: true });
  });

  it('reports 1 max incoming connection for single-input nodes and 0 for sources', () => {
    expect(maxIncomingConnections(node('n1', { name: 'Read CSV' }))).toBe(0);
    expect(maxIncomingConnections(node('n1', { name: 'Inspect' }))).toBe(1);
    expect(maxIncomingConnections(node('n1', { name: 'Predict' }))).toBe(2);
  });
});

describe('evaluateConnection deny rules', () => {
  it('denies an explicitly-blocked (type, category) pair even when the type matches', async () => {
    vi.resetModules();
    vi.doMock('../../utils/nodeConnectionRules.json', () => ({
      default: {
        nodes: {
          Train: { category: 'machine_learning', inputs: [], outputs: ['model'] },
          Chart: { category: 'visualization', inputs: ['model'], outputs: [] },
        },
        dataTypes: {
          model: { canConnectTo: ['model'] },
        },
        rules: {
          deny: [['model', 'visualization']],
        },
      },
    }));

    const { evaluateConnection: evaluateWithMockedRules } = await import('../../utils/nodeConnectionEngine');
    const source = node('n1', { name: 'Train' });
    const target = node('n2', { name: 'Chart' });
    const result = evaluateWithMockedRules(source, target);
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/cannot connect directly to a visualization node/);

    vi.doUnmock('../../utils/nodeConnectionRules.json');
    vi.resetModules();
  });
});
