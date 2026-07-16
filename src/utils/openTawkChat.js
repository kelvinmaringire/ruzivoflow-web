/**
 * Open the embedded Tawk.to widget, or fall back to the hosted chat page.
 * @param {{ message?: string, chatUrl?: string }} [options]
 */
export function openTawkChat(options = {}) {
  const message = typeof options.message === 'string' ? options.message.trim() : '';
  const chatUrl = options.chatUrl
    || 'https://tawk.to/chat/69ef786dfac2aa1c33941ce2/1jn7msrj6';

  const api = typeof window !== 'undefined' ? window.Tawk_API : null;

  if (api && typeof api.maximize === 'function') {
    if (typeof api.showWidget === 'function') {
      api.showWidget();
    }

    if (message && typeof api.setAttributes === 'function') {
      api.setAttributes({ inquiry: message }, () => {});
    }

    api.maximize();
    return true;
  }

  window.open(chatUrl, '_blank', 'noopener,noreferrer');
  return false;
}
