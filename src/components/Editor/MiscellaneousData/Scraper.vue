<template>
  <div class="editor-node-panel scraper-node-container">
    <q-banner
      dense
      rounded
      class="scraper-banner q-mb-md"
    >
      <template #avatar>
        <q-icon
          name="travel_explore"
          color="primary"
        />
      </template>
      <div class="text-body2">
        Selector-first scraper — pick interactive elements by
        <strong>target_id</strong> from the accessibility registry. No screenshots or
        pixel coordinates are sent to the API.
      </div>
    </q-banner>

    <div class="row items-center q-col-gutter-sm q-mb-md">
      <div class="col-auto">
        <q-chip
          :color="connectionChip.color"
          text-color="white"
          dense
          :icon="connectionChip.icon"
        >
          {{ connectionChip.label }}
        </q-chip>
      </div>
      <div
        v-if="statusMessage"
        class="col text-caption text-grey-5 ellipsis"
      >
        {{ statusMessage }}
      </div>
    </div>

    <div class="scraper-url-row row q-col-gutter-sm items-start q-mb-md">
      <q-input
        v-model="pageUrl"
        class="col"
        filled
        dense
        label="Page URL"
        placeholder="https://example.com"
        :disable="opening || wsState === 'connecting'"
        @keyup.enter="openSite"
      >
        <template #prepend>
          <q-icon name="link" />
        </template>
      </q-input>
      <q-btn
        color="primary"
        icon="open_in_browser"
        label="Load"
        unelevated
        dense
        class="col-auto"
        :loading="opening || pageLoading"
        :disable="!canOpenSite"
        @click="openSite"
      />
      <q-btn
        v-if="sessionId"
        flat
        dense
        icon="link_off"
        label="Disconnect"
        class="col-auto"
        :disable="opening"
        @click="disconnectSession"
      />
    </div>

    <div class="row q-col-gutter-md scraper-main">
      <div class="col-12 col-lg-7">
        <q-card
          flat
          bordered
          dark
          class="scraper-panel q-mb-md"
        >
          <q-card-section class="q-pb-sm">
            <div class="row items-center">
              <span class="text-subtitle2 text-weight-medium">Page context</span>
              <q-space />
              <q-btn
                flat
                dense
                round
                icon="refresh"
                size="sm"
                :disable="!isSessionActive"
                @click="refreshPageContext"
              >
                <q-tooltip>Refresh page_context</q-tooltip>
              </q-btn>
            </div>
          </q-card-section>
          <q-card-section
            v-if="pageLoaded"
            class="q-pt-none"
          >
            <div class="text-subtitle2 ellipsis">
              {{ pageContext.title || 'Untitled' }}
            </div>
            <div class="text-caption text-grey-5 ellipsis q-mt-xs">
              {{ pageContext.url }}
            </div>
            <div class="row q-gutter-xs q-mt-sm">
              <q-chip
                v-if="pageContext.ready_state"
                dense
                size="sm"
              >
                {{ pageContext.ready_state }}
              </q-chip>
              <q-chip
                v-if="viewportLabel"
                dense
                size="sm"
              >
                {{ viewportLabel }}
              </q-chip>
              <q-chip
                v-for="flag in pageSummaryFlags"
                :key="flag"
                dense
                size="sm"
                color="grey-9"
              >
                {{ flag }}
              </q-chip>
            </div>
          </q-card-section>
          <q-card-section
            v-else
            class="q-pt-none text-caption text-grey-6"
          >
            Load a URL to receive page metadata from the server.
          </q-card-section>
        </q-card>

        <q-card
          flat
          bordered
          dark
          class="scraper-panel"
        >
          <q-card-section class="q-pb-sm">
            <div class="row items-center">
              <span class="text-subtitle2 text-weight-medium">Interactive elements</span>
              <q-badge
                v-if="elements.length"
                color="grey-8"
                class="q-ml-sm"
              >
                {{ elements.length }}
              </q-badge>
              <q-space />
              <q-btn
                flat
                dense
                icon="refresh"
                label="Registry"
                size="sm"
                :disable="!isSessionActive"
                :loading="registryLoading"
                @click="refreshRegistry"
              />
            </div>
            <q-input
              v-model="registryFilter"
              dense
              filled
              clearable
              class="q-mt-sm"
              placeholder="Filter by text, tag, role, id…"
            >
              <template #prepend>
                <q-icon name="search" />
              </template>
            </q-input>
          </q-card-section>

          <q-card-section class="q-pt-none scraper-registry-wrap">
            <q-inner-loading :showing="pageLoading && !elements.length">
              <q-spinner-dots
                size="40px"
                color="primary"
              />
            </q-inner-loading>

            <div
              v-if="!elements.length && !pageLoading"
              class="editor-node-placeholder scraper-registry-empty"
            >
              <div class="text-body2 text-grey-5">
                No elements in registry yet. After <strong>Load</strong>, the server sends
                <code>element_registry</code> (links, buttons, headings, paragraphs, …).
              </div>
            </div>

            <q-list
              v-else
              bordered
              separator
              dark
              class="scraper-registry-list"
            >
              <q-item
                v-for="el in filteredElements"
                :key="el.id"
                clickable
                :active="highlightedTargetId === el.id"
                active-class="scraper-registry-item--active"
                class="scraper-registry-item"
                @mouseenter="highlightRegistryElement(el.id)"
                @mouseleave="clearRegistryHighlight"
              >
                <q-item-section avatar>
                  <q-chip
                    dense
                    size="sm"
                    color="primary"
                    text-color="white"
                    class="scraper-target-chip"
                  >
                    {{ el.id }}
                  </q-chip>
                </q-item-section>
                <q-item-section>
                  <q-item-label class="text-weight-medium">
                    {{ registryElementLabel(el) }}
                  </q-item-label>
                  <q-item-label
                    caption
                    class="scraper-mono ellipsis"
                  >
                    {{ registryPrimaryLocatorPreview(el) }}
                  </q-item-label>
                  <q-item-label caption>
                    <q-chip
                      v-if="isExtractOnlyElement(el)"
                      dense
                      size="xs"
                      color="teal-9"
                      text-color="white"
                      class="q-mr-xs"
                    >
                      extract-only
                    </q-chip>
                    <q-chip
                      v-if="el.action.includes('click')"
                      dense
                      size="xs"
                      color="amber-9"
                      text-color="white"
                      class="q-mr-xs"
                    >
                      click
                    </q-chip>
                    <span
                      v-if="el.action?.length"
                      class="text-grey-6"
                    >{{ el.action.join(', ') }}</span>
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <div class="column q-gutter-xs">
                    <q-btn
                      color="primary"
                      icon="add"
                      label="Select"
                      unelevated
                      dense
                      size="sm"
                      :loading="selectingTargetId === el.id"
                      @click.stop="selectElement(el.id)"
                    />
                    <div class="row no-wrap q-gutter-xs">
                      <q-btn
                        v-if="el.action.includes('click')"
                        flat
                        dense
                        icon="play_arrow"
                        size="sm"
                        :loading="clickingTargetId === el.id"
                        @click.stop="clickElement(el.id)"
                      >
                        <q-tooltip>Navigate (click)</q-tooltip>
                      </q-btn>
                      <q-btn
                        v-if="el.action.includes('extract')"
                        flat
                        dense
                        icon="text_snippet"
                        size="sm"
                        @click.stop="extractElement(el.id)"
                      >
                        <q-tooltip>Extract text preview</q-tooltip>
                      </q-btn>
                      <q-btn
                        flat
                        dense
                        icon="info"
                        size="sm"
                        @click.stop="resolveElement(el.id)"
                      >
                        <q-tooltip>Resolve element details</q-tooltip>
                      </q-btn>
                    </div>
                  </div>
                </q-item-section>
              </q-item>
            </q-list>
          </q-card-section>
        </q-card>
      </div>

      <div class="col-12 col-lg-5">
        <q-card
          v-if="resolvedElement"
          flat
          bordered
          dark
          class="scraper-panel q-mb-md"
        >
          <q-card-section>
            <div class="text-subtitle2 text-weight-medium q-mb-sm">
              Resolved · {{ resolvedElement.id }}
            </div>
            <pre class="scraper-mono-block">{{ JSON.stringify(resolvedElement, null, 2) }}</pre>
          </q-card-section>
        </q-card>

        <div class="scraper-pick-card q-mb-md">
          <div class="text-subtitle2 text-weight-medium q-mb-sm">Latest pick</div>
          <div
            v-if="!latestPick"
            class="editor-node-placeholder scraper-pick-empty"
          >
            <q-icon
              name="ads_click"
              size="2em"
              class="q-mb-sm"
            />
            <div class="text-body2">
              Click <strong>Select</strong> on a registry row to add a scrape field.
            </div>
          </div>
          <template v-else>
            <q-list
              dense
              bordered
              separator
              dark
              class="q-mb-sm"
            >
              <q-item>
                <q-item-section>
                  <q-item-label caption>Tag</q-item-label>
                  <q-item-label>{{ latestPick.tag || '—' }}</q-item-label>
                </q-item-section>
                <q-item-section v-if="latestPick.text">
                  <q-item-label caption>Text</q-item-label>
                  <q-item-label class="ellipsis">{{ latestPick.text }}</q-item-label>
                </q-item-section>
              </q-item>
              <q-item>
                <q-item-section>
                  <q-item-label caption>Playwright</q-item-label>
                  <q-item-label class="text-caption scraper-mono">
                    {{ latestPick.playwright || '—' }}
                  </q-item-label>
                </q-item-section>
              </q-item>
              <q-item>
                <q-item-section>
                  <q-item-label caption>CSS</q-item-label>
                  <q-item-label class="text-caption scraper-mono">
                    {{ latestPick.css || '—' }}
                  </q-item-label>
                </q-item-section>
              </q-item>
              <q-item>
                <q-item-section>
                  <q-item-label caption>XPath</q-item-label>
                  <q-item-label class="text-caption scraper-mono">
                    {{ latestPick.xpath || '—' }}
                  </q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
            <q-input
              v-model="pickName"
              filled
              dense
              label="Selector name"
              placeholder="product_title"
              class="q-mb-sm"
            />
            <q-btn
              color="primary"
              icon="add"
              label="Add to list"
              unelevated
              dense
              :disable="!canAddPick"
              @click="addLatestPick"
            />
          </template>
        </div>

        <div class="row items-center q-mb-sm">
          <span class="text-subtitle2 text-weight-medium">Saved selectors</span>
          <q-badge
            v-if="selectorList.length"
            color="grey-8"
            class="q-ml-sm"
          >
            {{ selectorList.length }}
          </q-badge>
        </div>

        <div
          v-if="!selectorList.length"
          class="editor-node-placeholder q-mb-md"
        >
          <div class="text-body2 text-grey-5">
            No selectors yet. Use <strong>Select</strong> on registry elements.
          </div>
        </div>

        <q-list
          v-else
          bordered
          separator
          dark
          class="scraper-selectors-list q-mb-md"
        >
          <q-expansion-item
            v-for="row in selectorList"
            :key="row.id"
            dense
            expand-separator
            :icon="expandedSelectorId === row.id ? 'expand_less' : 'code'"
            class="scraper-selector-item"
            @show="onSelectorExpand(row)"
            @hide="onSelectorCollapse(row)"
          >
            <template #header>
              <q-item-section class="scraper-mono">
                {{ row.name }}
                <span
                  v-if="row.target_id"
                  class="text-caption text-grey-6"
                > · {{ row.target_id }}</span>
              </q-item-section>
              <q-item-section side>
                <div class="row items-center no-wrap q-gutter-xs">
                  <q-btn-toggle
                    :model-value="row.preferred"
                    dense
                    unelevated
                    toggle-color="primary"
                    :options="selectorKindOptions"
                    size="xs"
                    @update:model-value="(val) => updateSelectorPreferred(row.id, val)"
                    @click.stop
                  />
                  <q-btn
                    flat
                    dense
                    round
                    icon="science"
                    size="sm"
                    :loading="testingSelectorId === row.id"
                    :disable="!hasAnyLocator(row) || !isSessionActive"
                    @click.stop="testSelector(row)"
                  >
                    <q-tooltip>Test selector</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    dense
                    round
                    icon="content_copy"
                    size="sm"
                    @click.stop="copySelector(row)"
                  >
                    <q-tooltip>Copy {{ row.preferred }}</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    dense
                    round
                    icon="delete"
                    color="negative"
                    size="sm"
                    @click.stop="removeSelector(row.id)"
                  />
                </div>
              </q-item-section>
            </template>

            <q-card
              flat
              bordered
              dark
              class="scraper-selector-detail-card"
            >
              <q-card-section class="q-pa-sm">
                <div class="text-caption text-grey-5 q-mb-xs">Playwright</div>
                <pre class="scraper-mono-block">{{ row.playwright || '—' }}</pre>
                <div class="text-caption text-grey-5 q-mb-xs q-mt-sm">CSS</div>
                <pre class="scraper-mono-block">{{ row.css || '—' }}</pre>
                <div class="text-caption text-grey-5 q-mb-xs q-mt-sm">XPath</div>
                <pre class="scraper-mono-block">{{ row.xpath || '—' }}</pre>
                <div class="text-caption text-grey-6 q-mt-sm">
                  Runtime fallback:
                  {{ selectorFallbackChain(row).join(' → ') }}
                </div>
              </q-card-section>
            </q-card>
          </q-expansion-item>
        </q-list>
      </div>
    </div>

    <div class="row q-gutter-sm q-mt-md">
      <q-btn
        color="positive"
        icon="save"
        label="Save to workflow"
        unelevated
        dense
        :loading="saving"
        @click="syncToWorkflow"
      />
    </div>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, onMounted, defineOptions,
} from 'vue';
import { useQuasar, debounce } from 'quasar';

defineOptions({ name: 'ScraperNode' });

import { api } from 'src/boot/axios';
import { useEditorStore } from 'src/stores/editor-store';
import { useScraperSession } from 'src/composables/useScraperSession';
import { useScraperSelectors } from 'src/composables/useScraperSelectors';
import { useScraperRegistry } from 'src/composables/useScraperRegistry';
import {
  SCRAPER_SESSION_API,
  SCRAPER_ACTIONS,
  normalizePageUrl,
  isValidPageUrl,
  selectorFromPick,
  selectorFromMessage,
  hydrateScraperForm,
  buildScraperFormPayload,
  resolvedSelectorValue,
  buildSelectorActionPayload,
  selectorFallbackChain,
  hasAnyLocator,
  registryElementLabel,
  normalizePageContext,
  pageContextLoaded,
  normalizeRegistryElements,
  mergeSelectorWithRegistry,
  isExtractOnlyElement,
  defaultPreferredForRegistryElement,
  registryPrimaryLocatorPreview,
} from './scraperHelpers';

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const pageUrl = ref('');
const sessionId = ref(null);
const pickName = ref('');
const latestPick = ref(null);
const latestPickTargetId = ref('');
const opening = ref(false);
const saving = ref(false);
const pageLoading = ref(false);
const registryLoading = ref(false);
const testingSelectorId = ref(null);
const expandedSelectorId = ref(null);
const registryFilter = ref('');
const selectingTargetId = ref(null);
const clickingTargetId = ref(null);
const highlightedTargetId = ref(null);

const pageContext = ref(normalizePageContext({}));

const {
  elements,
  resolvedElement,
  setRegistry,
  clearRegistry,
  findById,
} = useScraperRegistry();

const {
  selectorList,
  setFromArray,
  upsert: upsertSelector,
  remove: removeSelector,
  updatePreferred: updateSelectorPreferred,
} = useScraperSelectors();

const selectorKindOptions = [
  { label: 'PW', value: 'playwright' },
  { label: 'CSS', value: 'css' },
  { label: 'XP', value: 'xpath' },
];

function logBackendIn(channel, type, data, raw) {
  if (type === '(unparsed)') {
    console.warn(`[Scraper] ← ${channel} unrecognized message`, raw);
    return;
  }
  console.log(`[Scraper] ← ${channel} ${type}`, data);
}

function logBackendOut(channel, label, payload) {
  console.log(`[Scraper] → ${channel} ${label}`, payload);
}

const {
  wsState,
  statusMessage,
  isConnected,
  connectWebSocket,
  closeSocket,
  sendAction,
  attemptReconnect,
} = useScraperSession({
  sessionIdRef: sessionId,
  onInbound: ({ type, data, raw }) => {
    logBackendIn('WebSocket', type, data, raw);
  },
  getReconnectContext: () => ({
    sessionId: sessionId.value,
    pageUrl: normalizePageUrl(pageUrl.value),
  }),
  handlers: {
    onPageContext: (data) => {
      pageContext.value = normalizePageContext(data);
    },
    onElementRegistry: (data) => {
      const list = data.elements ?? data.registry ?? [];
      setRegistry(/** @type {unknown[]} */ (list));
      pageLoading.value = false;
      registryLoading.value = false;
    },
    onElementResolved: (data) => {
      const el = data.element;
      if (el && typeof el === 'object') {
        resolvedElement.value = normalizeRegistryElements([el])[0] ?? null;
      }
    },
    onActionResult: (data) => {
      clickingTargetId.value = null;
      const success = Boolean(data.success);
      const action = String(data.action ?? '');
      if (action === 'extract' && data.text) {
        $q.notify({
          type: 'info',
          message: String(data.text).slice(0, 200),
          timeout: 3000,
        });
      } else if (action === 'click') {
        $q.notify({
          type: success ? 'positive' : 'warning',
          message: success
            ? (data.url ? `Navigated to ${data.url}` : 'Click succeeded')
            : String(data.message ?? 'Click failed'),
          timeout: 2500,
        });
      }
    },
    onSelector: (data) => {
      const targetId = selectingTargetId.value;
      selectingTargetId.value = null;
      const pick = mergeSelectorWithRegistry(
        selectorFromMessage(data),
        findById(targetId),
      );
      latestPick.value = pick;
      latestPickTargetId.value = targetId;
      const base = pick.tag || pick.text || 'element';
      pickName.value = String(base).replace(/\s+/g, '_').slice(0, 40).toLowerCase() || 'element';
      statusMessage.value = 'Element selected — review selectors and add to list.';
      $q.notify({ type: 'info', message: 'Selector received', timeout: 1500 });
    },
    onReady: () => {
      statusMessage.value = 'Session ready';
    },
    onStatus: (data) => {
      statusMessage.value = String(data.message ?? data.phase ?? '');
      pageLoading.value = data.phase === 'loading';
      if (data.phase === 'loaded') {
        pageLoading.value = false;
      }
    },
    onUrlChanged: (data) => {
      const url = String(data.url ?? '');
      if (url) {
        pageContext.value = {
          ...pageContext.value,
          url,
        };
      }
    },
    onSelectorTest: (data) => {
      testingSelectorId.value = null;
      const success = Boolean(data.success);
      const text = data.text != null ? String(data.text) : '';
      $q.notify({
        type: success ? 'positive' : 'warning',
        message: success
          ? (text ? `Match: ${text.slice(0, 120)}` : 'Selector matched')
          : String(data.message ?? 'Selector test failed'),
        timeout: 2500,
      });
    },
    onError: (data) => {
      selectingTargetId.value = null;
      clickingTargetId.value = null;
      pageLoading.value = false;
      registryLoading.value = false;
      const msg = String(data.message ?? 'Scraper error');
      statusMessage.value = msg;
      $q.notify({ type: 'negative', message: msg });
    },
  },
});

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const isSessionActive = computed(() => isConnected.value && !!sessionId.value);

const pageLoaded = computed(() => pageContextLoaded(pageContext.value));

const viewportLabel = computed(() => {
  const vp = pageContext.value?.viewport;
  if (!vp || typeof vp !== 'object') return '';
  const w = Number(vp.width);
  const h = Number(vp.height);
  if (!w || !h) return '';
  return `${w}×${h}`;
});

const pageSummaryFlags = computed(() => {
  const s = pageContext.value?.page_summary;
  if (!s || typeof s !== 'object') return [];
  const flags = [];
  if (s.is_spa) flags.push('SPA');
  if (s.has_forms) flags.push('forms');
  if (s.has_tables) flags.push('tables');
  if (s.has_pagination) flags.push('pagination');
  return flags;
});

const filteredElements = computed(() => {
  const q = String(registryFilter.value || '').trim().toLowerCase();
  if (!q) return elements.value;
  return elements.value.filter((el) => (
    el.id.toLowerCase().includes(q)
    || el.tag.toLowerCase().includes(q)
    || el.role.toLowerCase().includes(q)
    || el.text.toLowerCase().includes(q)
    || (el.selector || '').toLowerCase().includes(q)
  ));
});

const canOpenSite = computed(() => isValidPageUrl(pageUrl.value)
  && !opening.value
  && wsState.value !== 'connecting');

const canAddPick = computed(() => latestPick.value
  && hasAnyLocator(latestPick.value)
  && String(pickName.value || '').trim().length > 0);

const connectionChip = computed(() => {
  switch (wsState.value) {
    case 'connected':
      return { color: 'positive', icon: 'wifi', label: 'Connected' };
    case 'connecting':
      return { color: 'warning', icon: 'sync', label: 'Connecting…' };
    case 'error':
      return { color: 'negative', icon: 'error', label: 'Reconnecting…' };
    default:
      return { color: 'grey-7', icon: 'wifi_off', label: 'Disconnected' };
  }
});

const debouncedHighlightTarget = debounce((targetId) => {
  if (!isSessionActive.value || !targetId) return;
  sendAction(SCRAPER_ACTIONS.HIGHLIGHT, { target_id: targetId });
}, 120);

const debouncedHighlightSelector = debounce((row) => {
  if (!isSessionActive.value) return;
  sendAction(SCRAPER_ACTIONS.HIGHLIGHT, {
    selector: row ? buildSelectorActionPayload(row) : null,
  });
}, 150);

function highlightRegistryElement(targetId) {
  highlightedTargetId.value = targetId;
  debouncedHighlightTarget(targetId);
}

function clearRegistryHighlight() {
  highlightedTargetId.value = null;
  debouncedHighlightTarget.cancel();
  if (!isSessionActive.value) return;
  sendAction(SCRAPER_ACTIONS.HIGHLIGHT, { target_id: null });
}

function highlightSelector(row) {
  if (!hasAnyLocator(row)) return;
  debouncedHighlightSelector(row);
}

function clearSelectorHighlight() {
  debouncedHighlightSelector.cancel();
  if (!isSessionActive.value) return;
  sendAction(SCRAPER_ACTIONS.HIGHLIGHT, { selector: null });
}

function onSelectorExpand(row) {
  expandedSelectorId.value = row.id;
  highlightSelector(row);
}

function onSelectorCollapse(row) {
  if (expandedSelectorId.value === row.id) {
    expandedSelectorId.value = null;
  }
  clearSelectorHighlight();
}

function refreshRegistry() {
  if (!isSessionActive.value) return;
  registryLoading.value = true;
  logBackendOut('WebSocket', SCRAPER_ACTIONS.GET_ELEMENT_REGISTRY, {});
  sendAction(SCRAPER_ACTIONS.GET_ELEMENT_REGISTRY);
}

function refreshPageContext() {
  if (!isSessionActive.value) return;
  logBackendOut('WebSocket', SCRAPER_ACTIONS.GET_PAGE_CONTEXT, {});
  sendAction(SCRAPER_ACTIONS.GET_PAGE_CONTEXT);
}

function selectElement(targetId) {
  if (!isSessionActive.value) return;
  selectingTargetId.value = targetId;
  latestPickTargetId.value = targetId;
  logBackendOut('WebSocket', SCRAPER_ACTIONS.SELECT_ELEMENT, { target_id: targetId });
  const sent = sendAction(SCRAPER_ACTIONS.SELECT_ELEMENT, { target_id: targetId });
  if (!sent) {
    selectingTargetId.value = null;
    $q.notify({ type: 'warning', message: 'Not connected to scraper session' });
  }
}

function clickElement(targetId) {
  if (!isSessionActive.value) return;
  clickingTargetId.value = targetId;
  pageLoading.value = true;
  clearRegistry();
  logBackendOut('WebSocket', SCRAPER_ACTIONS.CLICK, { target_id: targetId });
  const sent = sendAction(SCRAPER_ACTIONS.CLICK, { target_id: targetId });
  if (!sent) {
    clickingTargetId.value = null;
    pageLoading.value = false;
    $q.notify({ type: 'warning', message: 'Not connected to scraper session' });
  }
}

function extractElement(targetId) {
  if (!isSessionActive.value) return;
  logBackendOut('WebSocket', SCRAPER_ACTIONS.EXTRACT, { target_id: targetId });
  sendAction(SCRAPER_ACTIONS.EXTRACT, { target_id: targetId });
}

function resolveElement(targetId) {
  if (!isSessionActive.value) return;
  logBackendOut('WebSocket', SCRAPER_ACTIONS.RESOLVE_ELEMENT, { target_id: targetId });
  sendAction(SCRAPER_ACTIONS.RESOLVE_ELEMENT, { target_id: targetId });
}

async function createRemoteSession(url) {
  const body = { url, node_item_id: props.nodeItemId };
  logBackendOut('REST', 'POST session', body);
  const response = await api.post(SCRAPER_SESSION_API, body);
  logBackendIn('REST', 'POST session', response.data || {}, '');
  const data = response.data || {};
  const id = data.session_id ?? data.id;
  if (!id) throw new Error('Backend did not return session_id');
  return { sessionId: String(id), url: data.url || url };
}

async function destroyRemoteSession(id) {
  if (!id) return;
  try {
    await api.delete(`${SCRAPER_SESSION_API}${encodeURIComponent(id)}/`);
  } catch {
    // best-effort
  }
}

async function openSite() {
  const url = normalizePageUrl(pageUrl.value);
  if (!url) {
    $q.notify({ type: 'warning', message: 'Enter a valid http(s) URL' });
    return;
  }

  opening.value = true;
  pageLoading.value = true;
  pageContext.value = normalizePageContext({});
  clearRegistry();
  resolvedElement.value = null;
  latestPick.value = null;
  latestPickTargetId.value = '';
  testingSelectorId.value = null;
  statusMessage.value = 'Starting Playwright session…';

  try {
    await destroyRemoteSession(sessionId.value);
    closeSocket();
    sessionId.value = null;

    const created = await createRemoteSession(url);
    sessionId.value = created.sessionId;
    pageUrl.value = created.url || url;

    await connectWebSocket(created.sessionId);
    logBackendOut('WebSocket', SCRAPER_ACTIONS.LOAD_URL, { url: pageUrl.value });
    sendAction(SCRAPER_ACTIONS.LOAD_URL, { url: pageUrl.value });
    statusMessage.value = 'Loading page…';
  } catch (err) {
    console.error('[Scraper] openSite failed', err?.response?.data ?? err);
    wsState.value = 'error';
    pageLoading.value = false;
    const msg = err?.response?.data?.detail
      || err?.response?.data?.message
      || err?.message
      || 'Could not start scraper session';
    statusMessage.value = msg;
    $q.notify({
      type: 'negative',
      message: msg,
      caption: 'Ensure the Playwright scraper service is running on the API.',
    });
  } finally {
    opening.value = false;
  }
}

async function disconnectSession() {
  const id = sessionId.value;
  pageContext.value = normalizePageContext({});
  clearRegistry();
  resolvedElement.value = null;
  testingSelectorId.value = null;
  expandedSelectorId.value = null;
  pageLoading.value = false;
  debouncedHighlightTarget.cancel();
  debouncedHighlightSelector.cancel();
  closeSocket();
  await destroyRemoteSession(id);
  sessionId.value = null;
  wsState.value = 'disconnected';
  statusMessage.value = 'Disconnected';
}

function addLatestPick() {
  if (!canAddPick.value) return;
  const reg = findById(latestPickTargetId.value);
  const row = selectorFromPick({
    ...latestPick.value,
    name: String(pickName.value).trim(),
    target_id: latestPickTargetId.value,
    preferred: reg ? defaultPreferredForRegistryElement(reg) : 'playwright',
  }, selectorList.value.length);
  upsertSelector(row);
  latestPick.value = null;
  latestPickTargetId.value = '';
  pickName.value = '';
  statusMessage.value = `Added "${row.name}"`;
  $q.notify({ type: 'positive', message: `Selector "${row.name}" added` });
}

function testSelector(row) {
  if (!isSessionActive.value || !hasAnyLocator(row)) {
    $q.notify({ type: 'warning', message: 'Connect a session and add at least one locator' });
    return;
  }
  testingSelectorId.value = row.id;
  sendAction(SCRAPER_ACTIONS.TEST_SELECTOR, {
    selector: buildSelectorActionPayload(row),
  });
}

async function copySelector(row) {
  const text = resolvedSelectorValue(row);
  if (!text) {
    $q.notify({ type: 'warning', message: 'No selector value to copy' });
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    $q.notify({ type: 'positive', message: 'Copied to clipboard', timeout: 1200 });
  } catch {
    $q.notify({ type: 'warning', message: 'Clipboard unavailable' });
  }
}

function buildFormState() {
  return buildScraperFormPayload({
    url: pageUrl.value,
    session_id: sessionId.value,
    selectors: selectorList.value,
  });
}

async function syncToWorkflow(options = {}) {
  const { quiet = false, successMessage = 'Scraper configuration saved' } = options;
  if (!nodeItem.value) {
    if (!quiet) $q.notify({ type: 'warning', message: 'No node item to sync' });
    return false;
  }
  saving.value = true;
  try {
    nodeItem.value.formData = buildFormState();
    await editorStore.editNodeItemFormData(nodeItem.value);
    if (!quiet) $q.notify({ type: 'positive', message: successMessage });
    return true;
  } catch {
    if (!quiet) $q.notify({ type: 'negative', message: 'Failed to save scraper configuration' });
    return false;
  } finally {
    saving.value = false;
  }
}

function loadConfiguration() {
  const hydrated = hydrateScraperForm(nodeItem.value?.formData);
  pageUrl.value = hydrated.url;
  sessionId.value = hydrated.session_id;
  setFromArray(hydrated.selectors);
}

watch(
  () => props.nodeItemId,
  async () => {
    loadConfiguration();
    await attemptReconnect();
  },
);

onMounted(async () => {
  loadConfiguration();
  await attemptReconnect();
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.scraper-banner {
  background: $enp-deep-38;
  border: 1px solid $enp-border-soft;
}

.scraper-panel {
  border-radius: var(--enp-radius-sm, 10px);
  background: $enp-deep-38;
}

.scraper-registry-wrap {
  position: relative;
  min-height: 120px;
  max-height: min(480px, 55vh);
  overflow: auto;
}

.scraper-registry-empty {
  min-height: 100px;
  padding: 16px;
}

.scraper-registry-list {
  border-radius: var(--enp-radius-sm);
}

.scraper-registry-item--active {
  background: rgba(59, 130, 246, 0.12);
}

.scraper-target-chip {
  font-family: ui-monospace, Menlo, monospace;
  font-size: 10px;
}

.scraper-pick-card {
  padding: 12px;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft);
  background: $enp-deep-38;
}

.scraper-pick-empty {
  min-height: 100px;
}

.scraper-mono {
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  word-break: break-all;
}

.scraper-mono-block {
  margin: 0;
  padding: 8px;
  font-size: 11px;
  line-height: 1.4;
  font-family: ui-monospace, Menlo, monospace;
  word-break: break-all;
  white-space: pre-wrap;
  background: rgba(2, 6, 23, 0.45);
  border-radius: 6px;
  border: 1px solid $enp-border-fine;
  max-height: 200px;
  overflow: auto;
}

.scraper-selectors-list {
  border-radius: var(--enp-radius-sm);
  overflow: hidden;
}

.scraper-selector-item {
  background: $enp-deep-38;
}

.scraper-selector-detail-card {
  border-top: none;
  border-radius: 0;
}
</style>
