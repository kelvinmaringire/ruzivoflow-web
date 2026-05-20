import {
  ref, computed, onUnmounted,
} from 'vue';
import {
  SCRAPER_ACTIONS,
  buildScraperAction,
} from 'src/components/Editor/MiscellaneousData/scraperHelpers';
import { useScraperSocket } from './useScraperSocket';
import { useScraperProtocol } from './useScraperProtocol';

const HEARTBEAT_INTERVAL_MS = 30000;
const ERROR_RETRY_MS = 3000;
export const RECONNECT_COOLDOWN_MS = 5000;

/**
 * Socket transport + protocol dispatch + reconnect/heartbeat.
 */
export function useScraperSession(options = {}) {
  const {
    getReconnectContext,
    handlers = {},
    sessionIdRef,
    onInbound,
  } = options;

  const statusMessage = ref('');
  const lastReconnectAttempt = ref(0);

  const socket = useScraperSocket();
  let heartbeatInterval = null;
  let errorRetryTimer = null;
  /** @type {() => Promise<void>} */
  let runReconnect = async () => {};

  function stopHeartbeat() {
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
  }

  function clearErrorRetry() {
    if (errorRetryTimer) {
      clearTimeout(errorRetryTimer);
      errorRetryTimer = null;
    }
  }

  function scheduleErrorRecovery() {
    clearErrorRetry();
    errorRetryTimer = setTimeout(() => {
      errorRetryTimer = null;
      if (socket.wsState.value === 'error') {
        void runReconnect();
      }
    }, ERROR_RETRY_MS);
  }

  const protocol = useScraperProtocol({
    handlers,
    isStaleEpoch: socket.isStaleEpoch,
    statusMessageRef: statusMessage,
    wsStateRef: socket.wsState,
    sessionIdRef,
    onErrorRecover: scheduleErrorRecovery,
    onInbound,
  });

  socket.setMessageHandler((event, epoch) => {
    protocol.dispatchMessage(event, epoch);
  });

  function sendAction(action, params = {}) {
    if (!socket.canSend()) return false;
    return socket.sendRaw(buildScraperAction(action, params));
  }

  function startHeartbeat() {
    stopHeartbeat();
    heartbeatInterval = setInterval(() => {
      sendAction(SCRAPER_ACTIONS.PING);
    }, HEARTBEAT_INTERVAL_MS);
  }

  function connectWebSocket(sessionId) {
    statusMessage.value = 'Opening WebSocket…';
    return socket.connect(sessionId, {
      onOpen: () => {
        statusMessage.value = 'Connected';
        startHeartbeat();
      },
      onClose: (ev) => {
        stopHeartbeat();
        statusMessage.value = ev.wasClean ? 'Session closed' : 'Connection lost';
        if (!ev.wasClean && getReconnectContext?.()?.sessionId) {
          scheduleErrorRecovery();
        }
      },
    }).catch((err) => {
      scheduleErrorRecovery();
      throw err;
    });
  }

  function closeSocket() {
    stopHeartbeat();
    clearErrorRetry();
    if (socket.canSend()) {
      sendAction(SCRAPER_ACTIONS.CLOSE);
    }
    socket.invalidateSession();
    socket.close();
  }

  async function attemptReconnect() {
    if (!getReconnectContext) return;

    const ctx = getReconnectContext();
    const id = ctx?.sessionId;
    const pageUrl = ctx?.pageUrl;
    if (!id || !pageUrl) return;

    const now = Date.now();
    if (now - lastReconnectAttempt.value < RECONNECT_COOLDOWN_MS) return;

    lastReconnectAttempt.value = now;
    statusMessage.value = 'Reconnecting…';

    try {
      await connectWebSocket(id);
      sendAction(SCRAPER_ACTIONS.LOAD_URL, { url: pageUrl });
    } catch {
      socket.wsState.value = 'error';
      scheduleErrorRecovery();
    }
  }

  runReconnect = attemptReconnect;

  const isConnected = computed(() => socket.wsState.value === 'connected');

  onUnmounted(() => {
    closeSocket();
  });

  return {
    wsState: socket.wsState,
    sessionEpoch: socket.sessionEpoch,
    statusMessage,
    lastReconnectAttempt,
    isConnected,
    bumpSessionEpoch: socket.bumpSessionEpoch,
    invalidateSession: socket.invalidateSession,
    connectWebSocket,
    closeSocket,
    sendAction,
    attemptReconnect,
    canSend: socket.canSend,
  };
}
