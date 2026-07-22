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
