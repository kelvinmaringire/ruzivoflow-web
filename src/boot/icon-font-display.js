import { boot } from 'quasar/wrappers';
import materialIconsWoff2 from '@quasar/extras/material-icons/web-font/flUhRq6tzZclQEJ-Vdg-IuiaDsNcIhQ8tQ.woff2?url';
import materialIconsWoff from '@quasar/extras/material-icons/web-font/flUhRq6tzZclQEJ-Vdg-IuiaDsNa.woff?url';

/**
 * @quasar/extras ships Material Icons with font-display: optional, which
 * gives the font a ~100ms window to load before permanently falling back to
 * plain text (the raw icon name, e.g. "check_circle") for the rest of that
 * page — on a cold cache / first visit the font routinely takes longer than
 * that, so icons render as text until a refresh re-checks with a warm cache.
 * Re-declaring the same @font-face here with font-display: block (later in
 * the cascade, so it wins) gives it a ~3s invisible-text window and swaps in
 * correctly once loaded, instead of getting stuck as text for the session.
 */
export default boot(() => {
  const style = document.createElement('style');
  style.textContent = `
    @font-face {
      font-family: 'Material Icons';
      font-style: normal;
      font-weight: 400;
      font-display: block;
      src: url('${materialIconsWoff2}') format('woff2'),
           url('${materialIconsWoff}') format('woff');
    }
  `;
  document.head.appendChild(style);
});
