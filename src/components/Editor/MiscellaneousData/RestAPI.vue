<template>
  <div class="editor-node-panel rest-api-node-container">
    <div class="editor-node-intro editor-node-intro--info q-mb-md">
      <q-icon
        name="info"
        color="primary"
        class="editor-node-intro__icon"
      />
      <p class="text-body2 editor-node-intro__text q-mb-none">
        <strong>How this node works:</strong>
        Connect a table-producing node on the <strong>left port</strong> and run it.
        Choose <strong>method</strong> and <strong>URL</strong>, configure optional
        <strong>authentication</strong> (use <strong>Authenticate</strong> or
        <strong>Obtain token</strong> when an auth URL is set),
        then <strong>Apply request</strong> to post the upstream table as JSON
        (object by default for single-row tables).
        The API response is saved on this node for downstream steps.
      </p>
    </div>

    <!-- Upstream input -->
    <div class="upstream-preview q-mb-md">
      <div class="text-subtitle2 q-mb-sm">Input data</div>
      <div
        v-if="!hasUpstreamConnection"
        class="editor-node-placeholder upstream-preview__empty"
      >
        <q-icon
          name="link_off"
          size="2em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Connect an upstream node to this Rest API node’s left port, then run the upstream step
          to load a table preview here.
        </div>
      </div>
      <template v-else>
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Upstream table"
          :response-data="sourceNodeItem?.response_data"
          :loading="upstreamPreviewRefreshing"
          show-row-toggle
          v-model:preview-max-rows="upstreamPreviewMaxRows"
          :toggle-disabled="upstreamPreviewRefreshing || sending"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="hourglass_empty"
            size="2em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Run the connected upstream node to show a table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </template>
    </div>

    <!-- Request Section -->
    <div>
      <!-- Method & URL Row -->
      <div class="rest-api-url-row q-mb-sm">
        <q-chip
          dense
          clickable
          :color="methodColors[requestConfig.method]"
          text-color="white"
          class="rest-api-url-row__method rest-api-method-chip"
        >
          <span class="rest-api-method-chip__label">{{ requestConfig.method }}</span>
          <q-icon
            name="arrow_drop_down"
            size="20px"
            class="rest-api-method-chip__caret"
          />
          <q-menu
            fit
            anchor="bottom left"
            self="top left"
            class="rest-api-method-menu"
          >
            <q-list dense>
              <q-item
                v-for="method in httpMethods"
                :key="method"
                v-close-popup
                clickable
                :active="requestConfig.method === method"
                active-class="rest-api-method-menu__item--active"
                class="rest-api-method-menu__item"
                @click="requestConfig.method = method"
              >
                <q-chip
                  dense
                  :color="methodColors[method]"
                  text-color="white"
                  class="rest-api-method-menu__chip"
                >
                  {{ method }}
                </q-chip>
              </q-item>
            </q-list>
          </q-menu>
        </q-chip>

        <q-input
          v-model="requestConfig.url"
          placeholder="https://api.example.com/endpoint"
          filled
          dense
          hide-bottom-space
          class="rest-api-url-row__input get-api-compact-field"
          :rules="[validateUrl]"
        >
          <template #append>
            <q-btn
              flat
              dense
              round
              icon="content_copy"
              size="sm"
              @click="copyUrl"
            >
              <q-tooltip>Copy URL</q-tooltip>
            </q-btn>
          </template>
        </q-input>
      </div>

      <!-- Authentication Section -->
      <q-expansion-item
        v-model="expandedSections.auth"
        label="Authentication"
        icon="lock"
        dense
        class="get-api-expansion q-mb-sm"
      >
        <q-card flat bordered class="get-api-subcard">
          <q-card-section class="get-api-subcard__body">
            <q-select
              v-model="requestConfig.auth.type"
              :options="authTypes"
              :option-label="(opt) => authTypeLabels[opt]"
              label="Auth Type"
              dense
              filled
              hide-bottom-space
              class="get-api-compact-field q-mb-sm"
            />
            <div class="text-caption text-grey-5 q-mb-sm">
              {{ authHelpText }}
            </div>
            <div v-if="requestConfig.auth.type === 'bearer'">
              <q-input
                v-model="requestConfig.auth.tokenUrl"
                label="Token URL (optional)"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field q-mb-sm"
                placeholder="https://api.example.com/token/"
              />
              <q-input
                v-model="requestConfig.auth.bearerToken"
                label="Bearer Token"
                type="password"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field q-mb-sm"
                placeholder="Paste access token or obtain one below"
              />
              <template v-if="requestConfig.auth.tokenUrl?.trim()">
                <q-input
                  v-model="requestConfig.auth.username"
                  label="Username (for token URL)"
                  filled
                  dense
                  hide-bottom-space
                  class="get-api-compact-field q-mb-sm"
                />
                <q-input
                  v-model="requestConfig.auth.password"
                  label="Password (for token URL)"
                  type="password"
                  filled
                  dense
                  hide-bottom-space
                  class="get-api-compact-field q-mb-sm"
                />
              </template>
            </div>
            <div v-else-if="requestConfig.auth.type === 'basic'">
              <q-input
                v-model="requestConfig.auth.authUrl"
                label="Auth URL"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field q-mb-sm"
                placeholder="https://api.example.com/auth/login/"
              />
              <q-input
                v-model="requestConfig.auth.username"
                label="Username"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field q-mb-sm"
              />
              <q-input
                v-model="requestConfig.auth.password"
                label="Password"
                :type="showBasicPassword ? 'text' : 'password'"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field q-mb-sm"
              >
                <template #append>
                  <q-icon
                    :name="showBasicPassword ? 'visibility_off' : 'visibility'"
                    class="cursor-pointer"
                    @click="showBasicPassword = !showBasicPassword"
                  />
                </template>
              </q-input>
              <q-chip
                v-if="requestConfig.auth.authVerified"
                dense
                color="positive"
                text-color="white"
                icon="check_circle"
                label="Authenticated"
              />
            </div>
            <div v-else-if="requestConfig.auth.type === 'apikey'">
              <q-input
                v-model="requestConfig.auth.apiKey.key"
                label="Key Name"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field q-mb-sm"
                placeholder="e.g., X-API-Key"
              />
              <q-input
                v-model="requestConfig.auth.apiKey.value"
                label="Key Value"
                type="password"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field q-mb-sm"
              />
              <q-select
                v-model="requestConfig.auth.apiKey.location"
                :options="apiKeyLocations"
                :option-label="(opt) => apiKeyLocationLabels[opt]"
                label="Location"
                dense
                filled
                hide-bottom-space
                class="get-api-compact-field"
              />
            </div>
            <div v-else-if="requestConfig.auth.type === 'oauth'">
              <q-input
                v-model="requestConfig.auth.tokenUrl"
                label="Token URL (optional)"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field q-mb-sm"
                placeholder="https://api.example.com/oauth/token/"
              />
              <q-input
                v-model="requestConfig.auth.oauthToken"
                label="OAuth Access Token"
                type="password"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field q-mb-sm"
                placeholder="Paste access token or obtain one below"
              />
              <template v-if="requestConfig.auth.tokenUrl?.trim()">
                <q-input
                  v-model="requestConfig.auth.clientId"
                  label="Client ID"
                  filled
                  dense
                  hide-bottom-space
                  class="get-api-compact-field q-mb-sm"
                />
                <q-input
                  v-model="requestConfig.auth.clientSecret"
                  label="Client Secret"
                  type="password"
                  filled
                  dense
                  hide-bottom-space
                  class="get-api-compact-field q-mb-sm"
                />
                <div class="text-caption text-grey-6 q-mb-sm">
                  Or use username / password (resource-owner grant) instead of client credentials.
                </div>
                <q-input
                  v-model="requestConfig.auth.username"
                  label="Username (optional)"
                  filled
                  dense
                  hide-bottom-space
                  class="get-api-compact-field q-mb-sm"
                />
                <q-input
                  v-model="requestConfig.auth.password"
                  label="Password (optional)"
                  type="password"
                  filled
                  dense
                  hide-bottom-space
                  class="get-api-compact-field q-mb-sm"
                />
              </template>
            </div>
            <q-btn
              v-if="showAuthObtainButton"
              :label="authObtainButtonLabel(requestConfig.auth.type)"
              icon="vpn_key"
              color="secondary"
              outline
              dense
              class="q-mt-sm"
              :disable="obtainingAuth || !canObtainAuth"
              :loading="obtainingAuth"
              @click="obtainAuthCredentials"
            />
          </q-card-section>
        </q-card>
      </q-expansion-item>

      <!-- Headers Section -->
      <q-expansion-item
        v-model="expandedSections.headers"
        label="Headers"
        icon="list"
        dense
        class="get-api-expansion q-mb-sm"
      >
        <q-card flat bordered class="get-api-subcard">
          <q-card-section class="get-api-subcard__body">
            <div
              v-for="(header, idx) in requestConfig.headers"
              :key="idx"
              class="get-api-field-row"
            >
              <q-select
                v-model="header.key"
                :options="commonHeaders"
                use-input
                fill-input
                input-debounce="0"
                label="Header Name"
                dense
                filled
                hide-bottom-space
                class="get-api-compact-field get-api-field-row__field"
                @new-value="createHeaderValue"
              />
              <q-input
                v-model="header.value"
                label="Value"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field get-api-field-row__field"
              />
              <q-btn
                flat
                dense
                round
                icon="delete"
                color="negative"
                size="sm"
                class="get-api-field-row__action"
                @click="removeHeader(idx)"
              />
            </div>
            <q-btn
              label="Add Header"
              icon="add"
              color="primary"
              outline
              dense
              @click="addHeader"
            />
          </q-card-section>
        </q-card>
      </q-expansion-item>

      <!-- Query Parameters Section -->
      <q-expansion-item
        v-model="expandedSections.queryParams"
        label="Query Parameters"
        icon="link"
        dense
        class="get-api-expansion q-mb-sm"
      >
        <q-card flat bordered class="get-api-subcard">
          <q-card-section class="get-api-subcard__body">
            <div
              v-for="(param, idx) in requestConfig.queryParams"
              :key="idx"
              class="get-api-field-row"
            >
              <q-input
                v-model="param.key"
                label="Parameter Name"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field get-api-field-row__field"
              />
              <q-input
                v-model="param.value"
                label="Value"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field get-api-field-row__field"
              />
              <q-btn
                flat
                dense
                round
                icon="delete"
                color="negative"
                size="sm"
                class="get-api-field-row__action"
                @click="removeQueryParam(idx)"
              />
            </div>
            <q-btn
              label="Add Parameter"
              icon="add"
              color="primary"
              outline
              dense
              @click="addQueryParam"
            />
          </q-card-section>
        </q-card>
      </q-expansion-item>

      <!-- JSON request body (always from upstream) -->
      <q-card
        v-if="canHaveBody"
        flat
        bordered
        class="get-api-subcard q-mb-sm"
      >
        <q-card-section class="get-api-subcard__body">
          <div class="text-subtitle2 q-mb-xs">Request body (JSON)</div>
          <q-select
            v-model="upstreamBodyFormat"
            :options="upstreamBodyFormatOptions"
            emit-value
            map-options
            label="Body shape"
            dense
            filled
            hide-bottom-space
            class="get-api-compact-field q-mb-sm"
            style="max-width: 320px"
          />
          <div class="text-caption text-grey-5 q-mb-sm">
            {{ upstreamBodyHint }}
          </div>
          <pre class="rest-api-upstream-json-preview">{{ upstreamJsonPreview }}</pre>
        </q-card-section>
      </q-card>

      <!-- Action Buttons -->
      <div class="row q-gutter-sm q-mt-sm items-center">
        <q-btn
          label="Apply request"
          icon="send"
          color="primary"
          unelevated
          dense
          :disable="!canSendRequest"
          :loading="sending"
          @click="sendRequest"
        />
        <q-btn
          label="Clear"
          icon="clear_all"
          color="grey"
          outline
          dense
          :disable="sending || obtainingAuth"
          @click="clearRequest"
        />
      </div>
    </div>

    <!-- Response Section -->
    <div v-if="response" class="q-mt-md">
      <q-separator class="q-mb-sm" />
      <div class="text-h6 q-mb-sm">Response</div>

      <!-- Status Bar -->
      <div class="response-status-bar q-mb-sm">
        <q-chip
          :color="getStatusColor(response.status)"
          text-color="white"
          :label="`${response.status} ${response.statusText || ''}`"
          dense
        />
        <q-chip
          v-if="response.time"
          color="grey-8"
          text-color="white"
          :label="`${response.time}ms`"
          dense
          icon="schedule"
        />
        <q-chip
          v-if="responseSize"
          color="grey-8"
          text-color="white"
          :label="responseSize"
          dense
          icon="storage"
        />
        <q-chip
          v-if="responseContentType"
          color="grey-8"
          text-color="white"
          :label="responseContentType"
          dense
          icon="article"
        />
        <q-space />
        <q-btn
          flat
          dense
          icon="content_copy"
          label="Copy Response"
          @click="copyResponse"
        />
      </div>

      <!-- Response Tabs -->
      <q-tabs
        v-model="responseView"
        dense
        class="text-grey"
        active-color="primary"
        indicator-color="primary"
        align="justify"
        narrow-indicator
      >
        <q-tab
          v-if="showResponseBody"
          name="body"
          label="Body"
        />
        <q-tab name="headers" label="Headers" />
      </q-tabs>

      <q-separator />

      <q-tab-panels v-model="responseView" animated>
        <!-- Body Tab -->
        <q-tab-panel
          v-if="showResponseBody"
          name="body"
        >
          <div class="row q-mb-sm">
            <q-toggle
              v-model="prettyPrint"
              label="Pretty Print"
              color="primary"
              :disable="responseBodyKind !== 'json' && responseBodyKind !== 'text'"
            />
            <q-space />
            <q-btn
              flat
              dense
              icon="content_copy"
              label="Copy"
              @click="copyResponseBody"
            />
          </div>
          <div class="response-body-container">
            <div
              v-if="responseBodyKind === 'image' && responseImageUrl"
              class="response-image-preview"
            >
              <img
                :src="responseImageUrl"
                alt="Response preview"
                class="response-image"
              >
            </div>
            <div
              v-else-if="responseBodyKind === 'html'"
              class="text-caption text-grey-5 q-mb-sm"
            >
              HTML response (rendered as text for safety)
            </div>
            <pre
              v-if="responseBodyKind !== 'image'"
              :class="prettyPrint ? 'response-body-pretty' : 'response-body-raw'"
            >{{ displayResponseText }}</pre>
          </div>
        </q-tab-panel>

        <!-- Headers Tab -->
        <q-tab-panel name="headers">
          <q-list dense bordered separator dark>
            <q-item
              v-for="(value, key) in response.headers"
              :key="key"
            >
              <q-item-section>
                <q-item-label class="text-weight-bold">{{ key }}</q-item-label>
                <q-item-label caption>{{ value }}</q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-tab-panel>
      </q-tab-panels>
    </div>

    <div
      v-else
      class="editor-node-placeholder q-mt-md"
    >
      <q-icon
        name="cloud_upload"
        size="2.5em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        Apply the request to view status, headers, and response body here.
      </div>
    </div>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, onMounted, onUnmounted,
} from 'vue';
import { useQuasar } from 'quasar';
import axios from 'axios';
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  hasTablePreviewData,
  normalizePreviewRows,
  readPreviewMaxRowsFromFormData,
  extractPlotlyTableAsRecords,
  extractPreviewRecords,
} from '../PlotlyTable/plotlyTable';
import {
  METHODS_WITH_OPTIONAL_BODY,
  REQUEST_TIMEOUT_MS,
  cloneDeep,
  setHeaderIfAbsent,
  validateUrl,
  getResponseContentType,
  classifyResponseBody,
  formatResponseForDisplay,
  copyToClipboard,
  authTypeHelpText,
  authTypeNeedsObtainButton,
  authObtainUrl,
  authObtainButtonLabel,
  extractAccessTokenFromResponse,
  applyAuthTokensToConfig,
  applyAuthResultToConfig,
  buildAuthObtainRequestBody,
  resolveAuthorizationHeader,
  hydrateBasicAuthFromStorage,
  formatUpstreamJsonBody,
  normalizeUpstreamBodyFormat,
  UPSTREAM_BODY_FORMAT_OBJECT,
  UPSTREAM_BODY_FORMAT_ARRAY,
} from './utils/restApiHelpers';

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const httpMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];

const methodColors = {
  POST: 'blue',
  PUT: 'orange',
  PATCH: 'purple',
  DELETE: 'red',
};

const authTypes = ['none', 'bearer', 'basic', 'apikey', 'oauth'];

const authTypeLabels = {
  none: 'No Auth',
  bearer: 'Bearer Token',
  basic: 'Basic Auth',
  apikey: 'API Key',
  oauth: 'OAuth 2.0',
};

const apiKeyLocations = ['header', 'query'];

const apiKeyLocationLabels = {
  header: 'Header',
  query: 'Query Parameter',
};

const commonHeaders = [
  'Content-Type',
  'Accept',
  'Authorization',
  'User-Agent',
  'X-API-Key',
  'X-Requested-With',
  'Cache-Control',
  'Accept-Language',
];

const sending = ref(false);
const obtainingAuth = ref(false);
const showBasicPassword = ref(false);
const response = ref(null);
const responseView = ref('body');
const prettyPrint = ref(true);
const upstreamPreviewMaxRows = ref(5);
const upstreamPreviewRefreshing = ref(false);
let skipUpstreamPreviewRefresh = false;
const upstreamBodyFormat = ref(UPSTREAM_BODY_FORMAT_OBJECT);

const upstreamBodyFormatOptions = [
  {
    label: 'Object — { … } (default)',
    value: UPSTREAM_BODY_FORMAT_OBJECT,
  },
  {
    label: 'Array — [ { … } ]',
    value: UPSTREAM_BODY_FORMAT_ARRAY,
  },
];

const expandedSections = ref({
  auth: false,
  headers: false,
  queryParams: false,
});

function defaultAuth() {
  return {
    type: 'none',
    authUrl: '',
    tokenUrl: '',
    bearerToken: '',
    oauthToken: '',
    refreshToken: '',
    authVerified: false,
    username: '',
    password: '',
    clientId: '',
    clientSecret: '',
    apiKey: {
      key: '',
      value: '',
      location: 'header',
    },
  };
}

function createDefaultRequestConfig() {
  return {
    method: 'POST',
    url: '',
    auth: defaultAuth(),
    headers: [],
    queryParams: [],
  };
}

const requestConfig = ref(createDefaultRequestConfig());

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnection = computed(() => editorStore.connections.find(
  (c) => c.workflow === nodeItem.value?.workflow
    && c.targetId === nodeItem.value?.html_id,
));

const sourceNodeItem = computed(() => {
  if (!incomingConnection.value?.sourceId) return null;
  return editorStore.node_items.find(
    (n) => n.html_id === incomingConnection.value.sourceId,
  );
});

const hasUpstreamConnection = computed(() => Boolean(incomingConnection.value?.sourceId));

const hasUpstreamData = computed(() => {
  const rd = sourceNodeItem.value?.response_data;
  if (!rd) return false;
  return hasTablePreviewData(rd)
    || Boolean(rd.stats?.column_names?.length)
    || Boolean(rd.parquet_file_id);
});

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

function statsSummary(node) {
  const stats = node?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
}

const upstreamStatsSummary = computed(() => statsSummary(sourceNodeItem.value));

const upstreamRecords = computed(() => {
  const rd = sourceNodeItem.value?.response_data;
  if (!rd) return null;
  return extractPlotlyTableAsRecords(rd)
    ?? extractPreviewRecords(rd);
});

const upstreamRequestBody = computed(() => {
  const records = upstreamRecords.value;
  if (!records?.length) {
    return formatUpstreamJsonBody([], upstreamBodyFormat.value);
  }
  return formatUpstreamJsonBody(records, upstreamBodyFormat.value);
});

const upstreamJsonPreview = computed(() => {
  try {
    return JSON.stringify(upstreamRequestBody.value, null, 2);
  } catch {
    return upstreamBodyFormat.value === UPSTREAM_BODY_FORMAT_ARRAY ? '[]' : '{}';
  }
});

const upstreamBodyHint = computed(() => {
  if (!hasUpstreamConnection.value) {
    return 'Connect and run an upstream node — its table rows become the JSON request body.';
  }
  const rows = sourceNodeItem.value?.response_data?.stats?.rows;
  let shapeHint = 'sent as a JSON array';
  if (upstreamBodyFormat.value === UPSTREAM_BODY_FORMAT_OBJECT) {
    shapeHint = rows === 1
      ? 'sent as a single JSON object'
      : 'sent as a JSON object with a records array';
  }
  if (rows != null && sourceNodeItem.value?.response_data?.parquet_file_id) {
    return `All ${rows} upstream row(s) are ${shapeHint} when you click Apply request.`;
  }
  if (upstreamRecords.value?.length) {
    return `Preview below shows how rows will be ${shapeHint}. Run upstream for the full table in workflow runs.`;
  }
  return 'Run the upstream node to load table data for the JSON body.';
});

const shouldUseServerSideSend = computed(() => (
  hasUpstreamData.value
  && Boolean(sourceNodeItem.value?.response_data?.parquet_file_id)
));

const authHelpText = computed(() => (
  authTypeHelpText(requestConfig.value.auth.type)
));

const showAuthObtainButton = computed(() => (
  authTypeNeedsObtainButton(requestConfig.value.auth.type, requestConfig.value.auth)
));

const canObtainAuth = computed(() => {
  const urlCheck = validateUrl(authObtainUrl(requestConfig.value.auth));
  return urlCheck === true && showAuthObtainButton.value;
});

const canSendRequest = computed(() => (
  !sending.value
  && !obtainingAuth.value
  && Boolean(requestConfig.value.url?.trim())
  && validateUrl(requestConfig.value.url) === true
  && hasUpstreamData.value
  && Boolean(upstreamRecords.value?.length)
));

let abortController = null;
let activeRequestId = 0;
const responseImageUrl = ref(null);

const revokeResponseImageUrl = () => {
  if (responseImageUrl.value) {
    URL.revokeObjectURL(responseImageUrl.value);
    responseImageUrl.value = null;
  }
};

// Computed
const canHaveBody = computed(() => METHODS_WITH_OPTIONAL_BODY.includes(requestConfig.value.method));

const showResponseBody = computed(() => Boolean(response.value));

const responseContentType = computed(() => {
  if (!response.value?.headers) return '';
  return getResponseContentType(response.value.headers);
});

const responseBodyKind = computed(() => {
  if (!response.value) return 'empty';
  return classifyResponseBody(responseContentType.value, response.value.data);
});

const displayResponseText = computed(() => {
  if (!response.value?.data && response.value?.data !== 0) return '';
  return formatResponseForDisplay(response.value.data, { pretty: prettyPrint.value });
});

const rawResponse = computed(() => formatResponseForDisplay(
  response.value?.data,
  { pretty: false },
));

const responseSize = computed(() => {
  const { data } = response.value || {};
  if (data == null || data === '') return '';
  const text = rawResponse.value || String(data);
  const { size } = new Blob([text]);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
});

const getStatusColor = (status) => {
  if (!status) return 'grey';
  if (status >= 200 && status < 300) return 'positive';
  if (status >= 300 && status < 400) return 'warning';
  if (status >= 400) return 'negative';
  return 'grey';
};

const addHeader = () => {
  requestConfig.value.headers.push({ key: '', value: '' });
};

const removeHeader = (idx) => {
  requestConfig.value.headers.splice(idx, 1);
};

const createHeaderValue = (val, done) => {
  if (val.length > 0) {
    if (!commonHeaders.includes(val)) {
      commonHeaders.push(val);
    }
  }
  done(val);
};

const addQueryParam = () => {
  requestConfig.value.queryParams.push({ key: '', value: '' });
};

const removeQueryParam = (idx) => {
  requestConfig.value.queryParams.splice(idx, 1);
};

async function copyText(text, successMessage) {
  try {
    await copyToClipboard(text);
    $q.notify({ type: 'positive', message: successMessage });
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to copy to clipboard' });
  }
}

const copyUrl = () => {
  copyText(requestConfig.value.url, 'URL copied to clipboard');
};

const copyResponse = () => {
  copyText(rawResponse.value, 'Response copied to clipboard');
};

const copyResponseBody = () => {
  copyText(displayResponseText.value, 'Response body copied to clipboard');
};

const clearRequest = () => {
  requestConfig.value = createDefaultRequestConfig();
  skipUpstreamPreviewRefresh = true;
  upstreamPreviewMaxRows.value = 5;
  skipUpstreamPreviewRefresh = false;
  upstreamBodyFormat.value = UPSTREAM_BODY_FORMAT_OBJECT;
  revokeResponseImageUrl();
  response.value = null;
};

/** Upstream plotly figures are capped at last apply.
 * Re-apply source with preview_max_rows to expand 5→10. */
async function refreshUpstreamTablePreview() {
  const source = sourceNodeItem.value;
  if (!source?.id || !source.response_data) return;
  if (!hasTablePreviewData(source.response_data) && !source.response_data?.parquet_file_id) {
    return;
  }

  const preferred = normalizePreviewRows(upstreamPreviewMaxRows.value);
  const figureRows = extractPlotlyTableAsRecords(source.response_data)?.length ?? 0;
  const totalRows = Number(source.response_data?.stats?.rows);
  const hasMoreInDataset = !Number.isFinite(totalRows) || totalRows > figureRows;

  // Client can slice down; only hit the server when we need more rows than the figure has.
  if (preferred <= figureRows || !hasMoreInDataset) {
    return;
  }

  upstreamPreviewRefreshing.value = true;
  try {
    const prevForm = (source.formData && typeof source.formData === 'object')
      ? cloneDeep(source.formData)
      : {};
    source.formData = {
      ...prevForm,
      node_item_id: source.id,
      preview_max_rows: preferred,
    };
    await editorStore.editNodeItemFormData(source);
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to refresh table preview',
    });
  } finally {
    upstreamPreviewRefreshing.value = false;
  }
}

const buildAxiosConfig = () => {
  const config = {
    method: requestConfig.value.method.toLowerCase(),
    url: requestConfig.value.url,
    headers: {},
  };

  // Add Headers
  requestConfig.value.headers.forEach((header) => {
    if (header.key && header.value) {
      config.headers[header.key] = header.value;
    }
  });

  // Add Authentication
  if (requestConfig.value.auth.type === 'apikey') {
    const { key, value, location } = requestConfig.value.auth.apiKey || {};
    if (key && value) {
      if (location === 'header') {
        config.headers[key] = value;
      } else {
        if (!config.params) config.params = {};
        config.params[key] = value;
      }
    }
  } else {
    const authHeader = resolveAuthorizationHeader(requestConfig.value.auth);
    if (authHeader) {
      config.headers.Authorization = authHeader;
    }
  }

  // Add Query Parameters
  if (requestConfig.value.queryParams.length > 0) {
    if (!config.params) config.params = {};
    requestConfig.value.queryParams.forEach((param) => {
      if (param.key && param.value) {
        config.params[param.key] = param.value;
      }
    });
  }

  // Request body: upstream table as JSON array
  if (canHaveBody.value) {
    if (!upstreamRecords.value?.length) {
      throw new Error('Run the upstream node first to load table data for the JSON body.');
    }
    setHeaderIfAbsent(config.headers, 'Content-Type', 'application/json');
    config.data = formatUpstreamJsonBody(upstreamRecords.value, upstreamBodyFormat.value);
  }

  return config;
};

const buildFormPayload = (includeResponse = true, options = {}) => {
  const {
    executeRequest = false,
    executeAuthRequest = false,
    persistConfigOnly = false,
  } = options;
  const payload = {
    ...cloneDeep(requestConfig.value),
    node_item_id: props.nodeItemId,
    preview_max_rows: normalizePreviewRows(upstreamPreviewMaxRows.value),
    upstream_body_format: upstreamBodyFormat.value,
  };
  if (sourceNodeItem.value?.response_data) {
    payload.input_data = cloneDeep(sourceNodeItem.value.response_data);
  }
  if (executeRequest) {
    payload.execute_request = true;
  }
  if (executeAuthRequest) {
    payload.execute_auth_request = true;
  }
  if (persistConfigOnly) {
    payload.persist_config_only = true;
  }
  if (includeResponse) {
    if (response.value) {
      payload.response = response.value;
    } else if (nodeItem.value?.formData?.response) {
      payload.response = nodeItem.value.formData.response;
    }
  }
  return payload;
};

const persistConfig = async (options = {}) => {
  const {
    successMessage = 'Configuration saved',
    quiet = false,
    includeResponse = false,
    ...payloadOptions
  } = options;
  if (!nodeItem.value) {
    if (!quiet) {
      $q.notify({ type: 'warning', message: 'No node item to save' });
    }
    return false;
  }
  try {
    nodeItem.value.formData = buildFormPayload(includeResponse, {
      persistConfigOnly: true,
      ...payloadOptions,
    });
    await editorStore.editNodeItemFormData(nodeItem.value);
    if (!quiet) {
      $q.notify({ type: 'positive', message: successMessage });
    }
    return true;
  } catch (err) {
    const detail = extractErrorMessage(err);
    if (!quiet) {
      $q.notify({
        type: 'negative',
        message: detail ? `Failed to save configuration: ${detail}` : 'Failed to save configuration',
      });
    }
    return false;
  }
};

const persistResponse = async (options = {}) => {
  const { quiet = false } = options;
  if (!nodeItem.value) {
    return false;
  }
  try {
    nodeItem.value.formData = buildFormPayload(true);
    await editorStore.editNodeItemFormData(nodeItem.value);
    return true;
  } catch (err) {
    if (!quiet) {
      $q.notify({
        type: 'negative',
        message: extractErrorMessage(err) || 'Failed to save response to workflow',
      });
    }
    return false;
  }
};

const applyResponsePreview = (data, headers) => {
  revokeResponseImageUrl();
  const contentType = getResponseContentType(headers);
  if (!contentType.startsWith('image/')) return;
  if (data instanceof Blob) {
    responseImageUrl.value = URL.createObjectURL(data);
  } else if (data instanceof ArrayBuffer) {
    const blob = new Blob([data], { type: contentType });
    responseImageUrl.value = URL.createObjectURL(blob);
  }
};

function applyHttpResponseSnapshot(snapshot) {
  if (!snapshot) return;
  response.value = {
    status: snapshot.status,
    statusText: snapshot.statusText || '',
    headers: snapshot.headers || {},
    data: snapshot.data,
    time: snapshot.time,
  };
  applyResponsePreview(snapshot.data, snapshot.headers || {});
}

function responseFromNodeResponseData(rd) {
  if (!rd || typeof rd !== 'object') return null;
  return {
    status: rd.status,
    statusText: rd.statusText || '',
    headers: rd.headers || {},
    data: rd.response_body ?? rd.message ?? null,
    time: rd.time,
  };
}

async function obtainAuthCredentialsViaServer() {
  if (!nodeItem.value) {
    throw new Error('No node item to authenticate');
  }
  nodeItem.value.formData = buildFormPayload(false, {
    executeAuthRequest: true,
    persistConfigOnly: true,
  });
  await editorStore.editNodeItemFormData(nodeItem.value);
  const rd = nodeItem.value.response_data || {};
  if (!applyAuthResultToConfig(requestConfig.value.auth, rd)) {
    throw new Error('Authentication failed');
  }
  await persistConfig({ quiet: true });
}

async function obtainAuthCredentialsViaBrowser() {
  const { auth } = requestConfig.value;
  const url = authObtainUrl(auth);
  const body = buildAuthObtainRequestBody(auth);
  const axiosResponse = await axios.post(url, body, {
    timeout: REQUEST_TIMEOUT_MS,
    validateStatus: () => true,
    headers: { 'Content-Type': 'application/json' },
  });
  if (axiosResponse.status >= 400) {
    const detail = typeof axiosResponse.data === 'object'
      ? JSON.stringify(axiosResponse.data)
      : String(axiosResponse.data || axiosResponse.statusText);
    throw new Error(`Auth request failed (${axiosResponse.status}): ${detail}`);
  }
  if (auth.type === 'basic') {
    applyAuthResultToConfig(auth, {
      auth_verified: true,
      auth_tokens: {
        access: extractAccessTokenFromResponse(axiosResponse.data),
        refresh: axiosResponse.data?.refresh || axiosResponse.data?.refresh_token,
      },
    });
  } else {
    const access = extractAccessTokenFromResponse(axiosResponse.data);
    if (!access) {
      throw new Error('No access token in auth response');
    }
    applyAuthTokensToConfig(auth, {
      access,
      refresh: axiosResponse.data?.refresh || axiosResponse.data?.refresh_token,
    });
  }
  await persistConfig({ quiet: true });
}

const obtainAuthCredentials = async () => {
  if (obtainingAuth.value) return;
  const urlCheck = validateUrl(authObtainUrl(requestConfig.value.auth));
  if (urlCheck !== true) {
    $q.notify({ type: 'warning', message: urlCheck });
    return;
  }
  if (!canObtainAuth.value) {
    $q.notify({
      type: 'warning',
      message: 'Fill in the auth URL and required credentials first.',
    });
    return;
  }

  const successMessage = requestConfig.value.auth.type === 'basic'
    ? 'Authenticated successfully'
    : 'Access token obtained and saved';

  obtainingAuth.value = true;
  try {
    try {
      await obtainAuthCredentialsViaBrowser();
    } catch (browserError) {
      const isNetwork = axios.isAxiosError(browserError) && !browserError.response;
      if (!isNetwork) {
        throw browserError;
      }
      await obtainAuthCredentialsViaServer();
    }
    $q.notify({ type: 'positive', message: successMessage });
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(error) || error.message || 'Authentication failed',
    });
  } finally {
    obtainingAuth.value = false;
  }
};

async function sendRequestViaServer() {
  if (!nodeItem.value) {
    throw new Error('No node item to apply request');
  }
  nodeItem.value.formData = buildFormPayload(false, { executeRequest: true });
  await editorStore.editNodeItemFormData(nodeItem.value);
  const rd = nodeItem.value.response_data || {};
  applyHttpResponseSnapshot(responseFromNodeResponseData(rd));
  if (rd.pipeline_status === 'error' || rd.status === 0) {
    throw new Error(rd.message || rd.statusText || 'Request failed');
  }
  await persistResponse({ quiet: true });
}

const sendRequest = async () => {
  if (sending.value) return;

  const urlCheck = validateUrl(requestConfig.value.url);
  if (urlCheck !== true) {
    $q.notify({ type: 'warning', message: urlCheck });
    return;
  }

  const requestId = ++activeRequestId;

  if (abortController) {
    abortController.abort();
  }
  abortController = new AbortController();

  sending.value = true;
  revokeResponseImageUrl();
  response.value = null;

  if (!hasUpstreamData.value || !upstreamRecords.value?.length) {
    $q.notify({
      type: 'warning',
      message: 'Connect and run the upstream node first — its table becomes the JSON request body.',
    });
    sending.value = false;
    return;
  }

  const startTime = Date.now();

  try {
    if (shouldUseServerSideSend.value) {
      await sendRequestViaServer();
      if (requestId !== activeRequestId) return;
      const status = response.value?.status;
      const isSuccess = status >= 200 && status < 300;
      $q.notify({
        type: isSuccess ? 'positive' : 'negative',
        message: isSuccess
          ? `Request successful (${status})`
          : `Request failed (${status})`,
      });
      return;
    }

    let axiosConfig;
    try {
      axiosConfig = {
        ...buildAxiosConfig(),
        signal: abortController.signal,
        timeout: REQUEST_TIMEOUT_MS,
        validateStatus: () => true,
      };
    } catch (configError) {
      $q.notify({
        type: 'warning',
        message: configError?.message || 'Invalid request configuration',
      });
      return;
    }
    const axiosResponse = await axios(axiosConfig);

    if (requestId !== activeRequestId) return;

    const responseTime = Date.now() - startTime;

    response.value = {
      status: axiosResponse.status,
      statusText: axiosResponse.statusText,
      headers: axiosResponse.headers,
      data: axiosResponse.data,
      time: responseTime,
    };

    applyResponsePreview(axiosResponse.data, axiosResponse.headers);

    const isSuccess = axiosResponse.status >= 200 && axiosResponse.status < 300;
    $q.notify({
      type: isSuccess ? 'positive' : 'negative',
      message: isSuccess
        ? `Request successful (${axiosResponse.status})`
        : `Request failed (${axiosResponse.status})`,
    });

    await persistResponse({ quiet: true });
  } catch (error) {
    if (requestId !== activeRequestId) return;
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') return;

    if (response.value) {
      const detail = extractErrorMessage(error);
      $q.notify({
        type: 'negative',
        message: detail || error.message || 'Request failed',
      });
      return;
    }

    const responseTime = Date.now() - startTime;
    const message = error.code === 'ECONNABORTED'
      ? `Request timed out after ${REQUEST_TIMEOUT_MS / 1000}s`
      : (error.message || 'Network error occurred');

    response.value = {
      status: 0,
      statusText: error.code === 'ECONNABORTED' ? 'Timeout' : 'Network Error',
      headers: {},
      data: message,
      time: responseTime,
    };
    $q.notify({ type: 'negative', message });
  } finally {
    if (requestId === activeRequestId) {
      sending.value = false;
    }
  }
};

const normalizeRestMethod = (method) => {
  if (!method || method === 'GET' || !httpMethods.includes(method)) {
    return 'POST';
  }
  return method;
};

const loadConfiguration = () => {
  const saved = nodeItem.value?.formData;
  if (!saved) return;

  if (saved.method) requestConfig.value.method = normalizeRestMethod(saved.method);
  if (saved.url) requestConfig.value.url = saved.url;
  if (saved.auth) {
    requestConfig.value.auth = {
      ...defaultAuth(),
      ...cloneDeep(saved.auth),
      apiKey: {
        ...defaultAuth().apiKey,
        ...(cloneDeep(saved.auth?.apiKey) || {}),
      },
    };
  }
  if (saved.headers) requestConfig.value.headers = cloneDeep(saved.headers);
  if (saved.queryParams) requestConfig.value.queryParams = cloneDeep(saved.queryParams);
  if (saved.response) {
    response.value = cloneDeep(saved.response);
  } else if (nodeItem.value?.response_data?.auth_verified) {
    requestConfig.value.auth.authVerified = true;
    applyAuthResultToConfig(
      requestConfig.value.auth,
      nodeItem.value.response_data,
    );
  }
  const previewRows = readPreviewMaxRowsFromFormData(saved);
  if (previewRows != null) {
    skipUpstreamPreviewRefresh = true;
    upstreamPreviewMaxRows.value = previewRows;
    skipUpstreamPreviewRefresh = false;
  }
  if (saved.upstream_body_format != null || saved.upstreamBodyFormat != null) {
    upstreamBodyFormat.value = normalizeUpstreamBodyFormat(
      saved.upstream_body_format ?? saved.upstreamBodyFormat,
    );
  }

  requestConfig.value.method = normalizeRestMethod(requestConfig.value.method);
  if (requestConfig.value.auth.type === 'basic') {
    hydrateBasicAuthFromStorage(requestConfig.value.auth);
  }
};

watch(upstreamPreviewMaxRows, async () => {
  if (skipUpstreamPreviewRefresh) return;
  await refreshUpstreamTablePreview();
  if (nodeItem.value) {
    await persistConfig({ quiet: true });
  }
});

watch(showResponseBody, (visible) => {
  if (!visible && response.value) {
    responseView.value = 'headers';
  }
});

onMounted(async () => {
  loadConfiguration();
  if (hasUpstreamTable.value) {
    await refreshUpstreamTablePreview();
  }
});

onUnmounted(() => {
  if (abortController) {
    abortController.abort();
  }
  revokeResponseImageUrl();
});

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: clearRequest,
  buildFormPayload: () => buildFormPayload(false, { persistConfigOnly: true }),
  isBusy: computed(() => sending.value || obtainingAuth.value),
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.rest-api-url-row {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.rest-api-url-row__method {
  flex: 0 0 auto;
  margin: 0;
}

.rest-api-method-chip {
  position: relative;
  min-width: 92px;
  min-height: 34px;
  height: 34px;
  padding: 0 22px 0 8px;
  border-radius: 8px;
  font-weight: 600;
}

.rest-api-method-chip :deep(.q-chip__content) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 0;
}

.rest-api-method-chip__label {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.03em;
  line-height: 1;
  text-align: center;
}

.rest-api-method-chip__caret {
  position: absolute;
  right: 2px;
  top: 50%;
  transform: translateY(-50%);
  opacity: 0.95;
  pointer-events: none;
}

.rest-api-method-menu {
  min-width: 120px;
}

.rest-api-method-menu__item {
  min-height: 36px;
  padding: 4px 8px;
  justify-content: center;
}

.rest-api-method-menu__chip {
  margin: 0;
  min-width: 72px;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
}

.rest-api-method-menu__item--active {
  background: rgba(59, 130, 246, 0.12);
}

.rest-api-url-row__input {
  flex: 1 1 auto;
  min-width: 0;
}

.upstream-preview__meta {
  color: rgba(203, 213, 225, 0.72);
}

.upstream-preview__empty {
  min-height: min(160px, 24vh);
}

.rest-api-upstream-json-preview {
  margin: 0;
  padding: 12px;
  max-height: min(280px, 36vh);
  overflow: auto;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  color: #cbd5e1;
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 12px;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.response-image-preview {
  margin-bottom: 12px;
}

.response-image {
  max-width: 100%;
  max-height: 320px;
  object-fit: contain;
  border-radius: 4px;
}
</style>
