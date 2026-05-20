import { ref } from 'vue';
import { api } from 'src/boot/axios';
import { buildScraperWsUrl } from 'src/components/Editor/MiscellaneousData/scraperHelpers';

/**
 * Raw WebSocket transport for the scraper (no protocol parsing).
 */
export function useScraperSocket() {
  const wsState = ref('disconnected');
  const sessionEpoch = ref(0);

  let socket = null;
  let boundEpoch = 0;
  /** @type {((event: MessageEvent, epoch: number) => void)|null} */
  let messageHandler = null;

  function bumpSessionEpoch() {
    sessionEpoch.value += 1;
    boundEpoch = sessionEpoch.value;
    return boundEpoch;
  }

  function invalidateSession() {
    bumpSessionEpoch();
  }

  function isStaleEpoch(epoch) {
    return epoch !== sessionEpoch.value;
  }

  function canSend() {
    return wsState.value === 'connected'
      && socket != null
      && socket.readyState === WebSocket.OPEN
      && !isStaleEpoch(boundEpoch);
  }

  function sendRaw(payload) {
    if (!canSend()) return false;
    socket.send(JSON.stringify(payload));
    return true;
  }

  function close() {
    if (socket) {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
      socket = null;
    }
  }

  /**
   * @param {string} sessionId
   * @param {{ onOpen?: () => void, onClose?: (ev: CloseEvent) => void }} [hooks]
   */
  function connect(sessionId, hooks = {}) {
    return new Promise((resolve, reject) => {
      close();
      const epoch = bumpSessionEpoch();
      wsState.value = 'connecting';

      const url = buildScraperWsUrl(sessionId, api.defaults.baseURL);
      const ws = new WebSocket(url);
      socket = ws;

      const fail = (err) => {
        wsState.value = 'error';
        reject(err);
      };

      ws.onopen = () => {
        if (isStaleEpoch(epoch)) {
          ws.close();
          return;
        }
        wsState.value = 'connected';
        hooks.onOpen?.();
        resolve({ epoch, ws });
      };

      ws.onmessage = (event) => {
        if (isStaleEpoch(epoch)) return;
        messageHandler?.(event, epoch);
      };

      ws.onerror = () => {
        fail(new Error('WebSocket connection failed'));
      };

      ws.onclose = (ev) => {
        if (socket === ws) socket = null;
        if (!isStaleEpoch(epoch) && wsState.value === 'connected') {
          wsState.value = 'disconnected';
        }
        hooks.onClose?.(ev);
      };
    });
  }

  function setMessageHandler(handler) {
    messageHandler = handler;
  }

  return {
    wsState,
    sessionEpoch,
    bumpSessionEpoch,
    invalidateSession,
    isStaleEpoch,
    canSend,
    sendRaw,
    connect,
    close,
    setMessageHandler,
  };
}
