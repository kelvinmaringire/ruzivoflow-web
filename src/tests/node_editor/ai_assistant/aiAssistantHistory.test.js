import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import {
  aiHistoryStorageKey,
  clearAiAssistantHistory,
} from 'src/utils/aiAssistantHistory';

/**
 * Prompt history is kept per workflow in localStorage. The key has to stay
 * workflow-scoped — a shared key would show one workflow's prompts while the
 * user is looking at another — and clearing must survive storage being
 * unavailable, because it runs as part of Clear Canvas.
 */

beforeEach(() => {
  window.localStorage.clear();
});

describe('aiHistoryStorageKey', () => {
  it('scopes the key to the workflow', () => {
    expect(aiHistoryStorageKey(42)).toBe('workflow-ai-history:42');
  });

  it('gives different workflows different keys', () => {
    expect(aiHistoryStorageKey(1)).not.toBe(aiHistoryStorageKey(2));
  });
});

describe('clearAiAssistantHistory', () => {
  it('removes that workflow\'s history', () => {
    window.localStorage.setItem(aiHistoryStorageKey(42), '[{"prompt":"hi"}]');

    clearAiAssistantHistory(42);

    expect(window.localStorage.getItem(aiHistoryStorageKey(42))).toBeNull();
  });

  it('leaves other workflows\' history alone', () => {
    window.localStorage.setItem(aiHistoryStorageKey(1), 'one');
    window.localStorage.setItem(aiHistoryStorageKey(2), 'two');

    clearAiAssistantHistory(1);

    expect(window.localStorage.getItem(aiHistoryStorageKey(2))).toBe('two');
  });

  it('is a no-op when there is nothing stored', () => {
    expect(() => clearAiAssistantHistory(42)).not.toThrow();
  });

  it('swallows storage errors so Clear Canvas still completes', () => {
    /** Private browsing can make localStorage throw on write/remove. */
    const spy = vi.spyOn(window.localStorage, 'removeItem')
      .mockImplementation(() => { throw new Error('storage disabled'); });

    expect(() => clearAiAssistantHistory(42)).not.toThrow();

    spy.mockRestore();
  });
});
