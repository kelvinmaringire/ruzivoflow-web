import {
  parseWsEnvelope,
} from 'src/components/Editor/MiscellaneousData/scraperHelpers';

/**
 * Inbound WebSocket envelope routing (selector-first protocol).
 *
 * @param {Object} options
 * @param {Object} [options.handlers]
 * @param {(epoch: number) => boolean} [options.isStaleEpoch]
 * @param {import('vue').Ref<string>} [options.statusMessageRef]
 * @param {import('vue').Ref<string>} [options.wsStateRef]
 * @param {import('vue').Ref<string|null>} [options.sessionIdRef]
 * @param {() => void} [options.onErrorRecover]
 * @param {Function} [options.onInbound]
 */
export function useScraperProtocol(options = {}) {
  const {
    handlers = {},
    isStaleEpoch = () => false,
    statusMessageRef,
    wsStateRef,
    sessionIdRef,
    onErrorRecover,
    onInbound,
  } = options;

  /**
   * @param {MessageEvent} event
   * @param {number} epoch
   */
  function dispatchMessage(event, epoch) {
    if (isStaleEpoch(epoch)) return;

    const raw = typeof event.data === 'string' ? event.data : '';
    const envelope = parseWsEnvelope(raw);
    if (!envelope) {
      onInbound?.({ type: '(unparsed)', data: {}, raw });
      return;
    }

    const { type: rawType, data } = envelope;
    const type = rawType === 'picker_result' ? 'selector' : rawType;

    onInbound?.({ type, data, raw });

    switch (type) {
      case 'page_context':
        handlers.onPageContext?.(data);
        break;
      case 'element_registry':
        handlers.onElementRegistry?.(data);
        break;
      case 'element_resolved':
        handlers.onElementResolved?.(data);
        break;
      case 'action_result':
        handlers.onActionResult?.(data);
        break;
      case 'selector':
        handlers.onSelector?.(data);
        break;
      case 'ready': {
        if (sessionIdRef && typeof data.session_id === 'string' && data.session_id) {
          sessionIdRef.value = data.session_id;
        }
        handlers.onReady?.(data);
        break;
      }
      case 'status':
        handlers.onStatus?.(data);
        break;
      case 'url_changed':
        handlers.onUrlChanged?.(data);
        break;
      case 'selector_test':
        handlers.onSelectorTest?.(data);
        break;
      case 'error': {
        if (statusMessageRef) {
          statusMessageRef.value = String(data.message ?? 'Scraper error');
        }
        if (wsStateRef) {
          wsStateRef.value = 'error';
        }
        handlers.onError?.(data);
        onErrorRecover?.();
        break;
      }
      default:
        break;
    }
  }

  return {
    dispatchMessage,
  };
}
