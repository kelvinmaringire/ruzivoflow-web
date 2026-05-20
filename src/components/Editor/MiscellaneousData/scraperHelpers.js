/**
 * Scraper node — selector-first / accessibility-tree protocol.
 *
 * REST:
 *   POST   node_editor/scraper/session/  → { session_id, url }
 *   DELETE node_editor/scraper/session/{id}/
 *
 * WebSocket: ws/scraper/session/<session_id>/
 * Messages JSON; flat `{ type, ... }` normalized to `{ type, data }`.
 *
 * Server does NOT send frames, HTML, DOM, or x/y hit-test results.
 * All interactions use target_id from element_registry.
 */

export const SCRAPER_SESSION_API = 'node_editor/scraper/session/';
export const SCRAPER_WS_PATH = 'ws/scraper/session';

/** @type {readonly string[]} */
export const WS_INBOUND_TYPES = [
  'ready',
  'status',
  'url_changed',
  'page_context',
  'element_registry',
  'element_resolved',
  'action_result',
  'selector',
  'picker_result',
  'selector_test',
  'error',
];

/** Outbound WebSocket actions (client → server) */
export const SCRAPER_ACTIONS = {
  LOAD_URL: 'load_url',
  PING: 'ping',
  GET_PAGE_CONTEXT: 'get_page_context',
  GET_ELEMENT_REGISTRY: 'get_element_registry',
  RESOLVE_ELEMENT: 'resolve_element',
  SELECT_ELEMENT: 'select_element',
  CLICK: 'click',
  EXTRACT: 'extract',
  TYPE: 'type',
  HIGHLIGHT: 'highlight',
  TEST_SELECTOR: 'test_selector',
  CLOSE: 'close',
};

/** @typedef {'playwright' | 'css' | 'xpath'} SelectorKind */

/**
 * @typedef {Object} RegistryElement
 * @property {string} id
 * @property {string} tag
 * @property {string} role
 * @property {string} text
 * @property {string} selector
 * @property {string} [css]
 * @property {string} [playwright]
 * @property {string} [xpath]
 * @property {('click'|'extract'|'type')[]} action
 * @property {boolean} visible
 * @property {{ enabled: boolean, checked: boolean }} state
 * @property {number} priority
 */

/**
 * @typedef {Object} ScraperSelector
 * @property {string} id
 * @property {string} name
 * @property {string} playwright
 * @property {string} css
 * @property {string} xpath
 * @property {SelectorKind} preferred
 * @property {string} [tag]
 * @property {string} [text]
 * @property {string} [target_id]
 */

/**
 * @typedef {Object} ScraperFormData
 * @property {string} url
 * @property {string|null} session_id
 * @property {ScraperSelector[]} selectors
 */

export const DEFAULT_SCRAPER_FORM = {
  url: '',
  session_id: null,
  selectors: [],
};

const FALLBACK_BY_PREFERRED = {
  playwright: ['playwright', 'css', 'xpath'],
  css: ['css', 'playwright', 'xpath'],
  xpath: ['xpath', 'css', 'playwright'],
};

/**
 * Build an outbound scraper WebSocket command.
 * @param {string} action
 * @param {Record<string, unknown>} [params]
 */
export function buildScraperAction(action, params = {}) {
  return { action, ...params };
}

export function httpBaseToWsOrigin(httpBase) {
  const trimmed = String(httpBase || 'http://127.0.0.1:8000/').trim();
  const withSlash = trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
  const parsed = new URL(withSlash);
  parsed.protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
  return parsed.origin;
}

export function buildScraperWsUrl(sessionId, httpBase) {
  const origin = httpBaseToWsOrigin(httpBase);
  const id = encodeURIComponent(String(sessionId));
  return `${origin}/${SCRAPER_WS_PATH}/${id}/`;
}

export function normalizePageUrl(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

export function isValidPageUrl(raw) {
  const normalized = normalizePageUrl(raw);
  if (!normalized) return false;
  try {
    const u = new URL(normalized);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * @param {unknown} message
 * @returns {Record<string, unknown>|null}
 */
export function parseWsMessage(message) {
  if (typeof message !== 'string' || !message) return null;
  try {
    const parsed = JSON.parse(message);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * @param {Record<string, unknown>} raw
 * @returns {{ type: string, data: Record<string, unknown> }|null}
 */
function normalizeInboundEnvelope(raw) {
  let { type } = raw;
  if (typeof type !== 'string') {
    const nested = raw.data ?? raw.message ?? raw.payload;
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      const inner = /** @type {Record<string, unknown>} */ (nested);
      if (typeof inner.type === 'string') {
        type = inner.type;
        const data = { ...inner };
        delete data.type;
        delete data.action;
        if (WS_INBOUND_TYPES.includes(type)) {
          return { type, data };
        }
      }
      if (typeof inner.action === 'string') {
        return null;
      }
    }
    return null;
  }

  if (!WS_INBOUND_TYPES.includes(type)) {
    return null;
  }

  const nested = raw.data;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return { type, data: /** @type {Record<string, unknown>} */ (nested) };
  }

  const data = { ...raw };
  delete data.type;
  delete data.action;
  return { type, data };
}

/**
 * @param {unknown} message
 * @returns {{ type: string, data: Record<string, unknown> }|null}
 */
export function parseWsEnvelope(message) {
  const raw = parseWsMessage(message);
  if (!raw) return null;
  return normalizeInboundEnvelope(raw);
}

/**
 * @param {unknown[]} elements
 * @returns {RegistryElement[]}
 */
export function normalizeRegistryElements(elements) {
  if (!Array.isArray(elements)) return [];
  return elements
    .filter((el) => el && typeof el === 'object' && typeof el.id === 'string')
    .map((el) => /** @type {RegistryElement} */ ({
      id: String(el.id),
      tag: String(el.tag ?? ''),
      role: String(el.role ?? ''),
      text: String(el.text ?? ''),
      selector: String(el.selector ?? el.css ?? ''),
      css: el.css != null ? String(el.css) : undefined,
      playwright: el.playwright != null ? String(el.playwright) : undefined,
      xpath: el.xpath != null ? String(el.xpath) : undefined,
      action: Array.isArray(el.action) ? el.action : [],
      visible: Boolean(el.visible),
      state: {
        enabled: Boolean(el.state?.enabled ?? true),
        checked: Boolean(el.state?.checked ?? false),
      },
      priority: Number(el.priority) || 0,
    }))
    .sort((a, b) => b.priority - a.priority);
}

/**
 * @param {Record<string, unknown>} data
 * @returns {Partial<ScraperSelector>}
 */
export function selectorFromMessage(data) {
  if (!data || typeof data !== 'object') {
    return {
      playwright: '',
      css: '',
      xpath: '',
      tag: '',
      text: '',
    };
  }
  const nested = data.selectors && typeof data.selectors === 'object'
    ? /** @type {Record<string, unknown>} */ (data.selectors)
    : {};
  const pick = data.pick && typeof data.pick === 'object'
    ? /** @type {Record<string, unknown>} */ (data.pick)
    : {};
  return {
    playwright: String(data.playwright ?? nested.playwright ?? pick.playwright ?? ''),
    css: String(data.css ?? nested.css ?? pick.css ?? ''),
    xpath: String(data.xpath ?? nested.xpath ?? pick.xpath ?? ''),
    tag: String(data.tag ?? pick.tag ?? ''),
    text: String(data.text ?? pick.text ?? ''),
  };
}

/**
 * Fill gaps in a select_element response from registry entry locators.
 * @param {Partial<ScraperSelector>} pick
 * @param {RegistryElement|undefined|null} el
 * @returns {Partial<ScraperSelector>}
 */
export function mergeSelectorWithRegistry(pick, el) {
  if (!el) return pick;
  return {
    ...pick,
    playwright: pick.playwright || el.playwright || '',
    css: pick.css || el.css || el.selector || '',
    xpath: pick.xpath || el.xpath || '',
    tag: pick.tag || el.tag || '',
    text: pick.text || el.text || '',
  };
}

/**
 * @param {RegistryElement} el
 * @returns {boolean}
 */
export function isExtractOnlyElement(el) {
  const actions = el.action ?? [];
  return actions.includes('extract')
    && !actions.includes('click')
    && !actions.includes('type');
}

/**
 * @param {RegistryElement} el
 * @returns {SelectorKind}
 */
export function defaultPreferredForRegistryElement(el) {
  if (isExtractOnlyElement(el) && el.xpath) return 'xpath';
  if (el.playwright) return 'playwright';
  if (el.css || el.selector) return 'css';
  if (el.xpath) return 'xpath';
  return 'playwright';
}

/**
 * @param {RegistryElement} el
 * @returns {string}
 */
export function registryPrimaryLocatorPreview(el) {
  return el.xpath || el.playwright || el.css || el.selector || '—';
}

/**
 * @param {Partial<ScraperSelector>} pick
 * @param {number} [index]
 * @returns {ScraperSelector}
 */
export function selectorFromPick(pick, index = 0) {
  const n = (index || 0) + 1;
  return {
    id: `sel_${Date.now()}_${n}`,
    name: pick.name || `element_${n}`,
    playwright: pick.playwright || '',
    css: pick.css || '',
    xpath: pick.xpath || '',
    preferred: pick.preferred || 'playwright',
    tag: pick.tag || '',
    text: pick.text || '',
    target_id: pick.target_id || '',
  };
}

export function hydrateScraperForm(saved) {
  if (!saved || typeof saved !== 'object') {
    return { ...DEFAULT_SCRAPER_FORM, selectors: [] };
  }
  const src = /** @type {Record<string, unknown>} */ (saved);
  const selectors = Array.isArray(src.selectors)
    ? src.selectors.map((row, i) => {
      const r = row && typeof row === 'object' ? row : {};
      const base = selectorFromPick(/** @type {Partial<ScraperSelector>} */ (r), i);
      return {
        ...base,
        id: r.id || base.id,
        name: r.name || base.name,
        preferred: r.preferred || base.preferred,
        target_id: r.target_id != null ? String(r.target_id) : base.target_id,
      };
    })
    : [];
  return {
    url: String(src.url ?? ''),
    session_id: src.session_id != null ? String(src.session_id) : null,
    selectors,
  };
}

export function buildScraperFormPayload(form) {
  return {
    url: form.url,
    session_id: form.session_id,
    selectors: form.selectors.map((s) => ({
      id: s.id,
      name: s.name,
      playwright: s.playwright,
      css: s.css,
      xpath: s.xpath,
      preferred: s.preferred,
      tag: s.tag,
      text: s.text,
      target_id: s.target_id,
    })),
  };
}

export function selectorFallbackChain(row) {
  const preferred = row.preferred || 'playwright';
  return FALLBACK_BY_PREFERRED[preferred] ?? FALLBACK_BY_PREFERRED.playwright;
}

export function resolvedSelectorValue(row) {
  const match = selectorFallbackChain(row)
    .map((kind) => row[kind])
    .find((value) => Boolean(value));
  return match ?? '';
}

export function buildSelectorActionPayload(row) {
  return {
    id: row.id,
    name: row.name,
    preferred: row.preferred,
    playwright: row.playwright,
    css: row.css,
    xpath: row.xpath,
    fallback_chain: selectorFallbackChain(row),
    target_id: row.target_id,
  };
}

export function hasAnyLocator(row) {
  return Boolean(row.playwright || row.css || row.xpath);
}

export function registryElementLabel(el) {
  const parts = [el.tag, el.role].filter(Boolean);
  const head = parts.length ? parts.join(' · ') : 'element';
  const text = el.text ? ` "${el.text.slice(0, 60)}"` : '';
  return `${head}${text}`;
}

export function pageContextLoaded(ctx) {
  const url = ctx?.url;
  return Boolean(url && url !== 'about:blank');
}

/**
 * @param {Record<string, unknown>} data
 * @returns {Record<string, unknown>}
 */
export function normalizePageContext(data) {
  if (!data || typeof data !== 'object') {
    return {
      url: '', title: '', ready_state: '', viewport: null, scroll: null, page_summary: null,
    };
  }
  return {
    url: String(data.url ?? ''),
    title: String(data.title ?? ''),
    ready_state: String(data.ready_state ?? ''),
    viewport: data.viewport ?? null,
    scroll: data.scroll ?? null,
    page_summary: data.page_summary ?? null,
    timestamp: data.timestamp,
  };
}
