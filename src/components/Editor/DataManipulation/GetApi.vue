<template>
  <div class="editor-node-panel get-api-node-container">
    <!-- Request Section -->
    <div class="request-section">
      <!-- Method & URL Row (GET only) -->
      <div class="get-api-url-row q-mb-sm">
        <q-chip
          dense
          color="green"
          text-color="white"
          icon="mdi-arrow-down-bold"
          label="GET"
          class="get-api-url-row__method"
        />

        <q-input
          v-model="requestConfig.url"
          placeholder="https://api.example.com/endpoint"
          filled
          dense
          hide-bottom-space
          class="get-api-url-row__input get-api-compact-field"
          :rules="[val => !!val || 'URL is required']"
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

        <q-btn
          color="primary"
          label="Apply API"
          icon="send"
          :disable="!requestConfig.url || applying"
          :loading="applying"
          @click="handleApply"
          unelevated
          dense
          class="get-api-url-row__send"
        />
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
            <div v-if="requestConfig.auth.type === 'bearer'">
              <q-input
                v-model="requestConfig.auth.bearerToken"
                label="Bearer Token"
                type="password"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field"
                placeholder="Enter bearer token"
              />
            </div>
            <div v-else-if="requestConfig.auth.type === 'basic'">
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
                type="password"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field"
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
                v-model="requestConfig.auth.oauthToken"
                label="OAuth Token"
                type="password"
                filled
                dense
                hide-bottom-space
                class="get-api-compact-field"
                placeholder="Enter OAuth token"
              />
            </div>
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
              size="sm"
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
              size="sm"
              @click="addQueryParam"
            />
          </q-card-section>
        </q-card>
      </q-expansion-item>

      <!-- Action Buttons -->
      <div class="row q-gutter-sm q-mt-sm">
        <q-btn
          label="Clear"
          icon="clear_all"
          color="grey"
          outline
          dense
          @click="clearRequest"
        />
      </div>
    </div>

    <!-- Response Section -->
    <div v-if="response" class="response-section q-mt-md">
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
        <q-space />
        <q-btn
          flat
          dense
          icon="content_copy"
          label="Copy Response"
          @click="copyResponse"
        />
        <q-btn
          flat
          dense
          icon="download"
          label="Save Response"
          @click="saveResponse"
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
        <q-tab name="body" label="Body" />
        <q-tab
          v-if="showDataframeTab"
          name="dataframe"
          label="Table"
          icon="table_chart"
        />
        <q-tab name="headers" label="Headers" />
      </q-tabs>

      <q-separator />

      <q-tab-panels v-model="responseView" animated>
        <!-- Body Tab -->
        <q-tab-panel name="body">
          <div class="row q-mb-sm">
            <q-toggle
              v-model="prettyPrint"
              label="Pretty Print"
              color="primary"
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
            <pre v-if="prettyPrint" class="response-body-pretty">{{ formattedResponse }}</pre>
            <pre v-else class="response-body-raw">{{ rawResponse }}</pre>
          </div>
        </q-tab-panel>

        <!-- DataFrame tab: server preview after sync, or client table from tabular JSON -->
        <q-tab-panel
          v-if="showDataframeTab"
          name="dataframe"
          class="get-api-dataframe-panel"
        >
          <PlotlyTablePreview
            v-if="hasServerDataframePreview"
            ref="tablePreviewRef"
            :response-data="nodeItem?.response_data"
            :loading="previewRefreshing || applying"
            show-row-toggle
            v-model:preview-max-rows="previewMaxRows"
            :toggle-disabled="previewRefreshing || applying"
          />
          <div
            v-else-if="dataframeQColumns.length"
            class="get-api-dataframe-table-wrap"
          >
            <div
              v-if="clientPreviewTruncated"
              class="text-caption text-grey q-mb-xs"
            >
              Showing first {{ MAX_PREVIEW_ROWS }} of {{ clientDataframe.rows.length }} rows.
            </div>
            <q-table
              flat
              dense
              bordered
              :rows="dataframeRowsLimited"
              :columns="dataframeQColumns"
              row-key="__rowKey"
              class="get-api-dataframe-table"
              :rows-per-page-options="[0]"
              hide-pagination
            />
          </div>
          <div
            v-if="workflowDatasetStats"
            class="stats-container"
            :class="{ 'q-mt-sm': hasServerDataframePreview || dataframeQColumns.length }"
          >
            <q-list dense bordered separator dark>
              <q-item>
                <q-item-section>
                  <q-item-label class="text-weight-bold">Dataset statistics</q-item-label>
                </q-item-section>
              </q-item>
              <q-item>
                <q-item-section>
                  <q-item-label caption>Rows</q-item-label>
                  <q-item-label>{{ workflowDatasetStats.rows }}</q-item-label>
                </q-item-section>
                <q-item-section>
                  <q-item-label caption>Columns</q-item-label>
                  <q-item-label>{{ workflowDatasetStats.columns }}</q-item-label>
                </q-item-section>
              </q-item>
              <q-item v-if="workflowDatasetStats.column_names?.length">
                <q-item-section>
                  <q-item-label caption>Column names</q-item-label>
                  <q-item-label class="text-caption">
                    {{ workflowDatasetStats.column_names.join(', ') }}
                  </q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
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
        name="cloud_download"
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
  ref, computed, onMounted, watch, nextTick,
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
} from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'GetApiNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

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

const applying = ref(false);
const previewRefreshing = ref(false);
const previewMaxRows = ref(5);
const tablePreviewRef = ref(null);
let skipPreviewRefresh = false;
const response = ref(null);
const responseView = ref('body');
const prettyPrint = ref(true);

const expandedSections = ref({
  auth: false,
  headers: false,
  queryParams: false,
});

function defaultAuth() {
  return {
    type: 'none',
    bearerToken: '',
    username: '',
    password: '',
    apiKey: {
      key: '',
      value: '',
      location: 'header',
    },
    oauthToken: '',
  };
}

function createDefaultRequestConfig() {
  return {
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

const formattedResponse = computed(() => {
  if (!response.value?.data) return '';
  try {
    return JSON.stringify(response.value.data, null, 2);
  } catch {
    return response.value.data;
  }
});

const rawResponse = computed(() => {
  if (!response.value?.data) return '';
  if (typeof response.value.data === 'string') {
    return response.value.data;
  }
  return JSON.stringify(response.value.data);
});

const responseSize = computed(() => {
  const { data } = response.value || {};
  if (!data) return '';
  const { size } = new Blob([rawResponse.value]);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
});

const MAX_PREVIEW_ROWS = 500;

/** Normalize API JSON into rows + column keys for a simple dataframe preview. */
function extractTableFromApiData(data) {
  if (data == null) return { rows: [], columns: [] };
  let rows = [];
  if (Array.isArray(data)) {
    rows = data.filter((r) => r != null && typeof r === 'object' && !Array.isArray(r));
  } else if (typeof data === 'object') {
    const wrapperKeys = ['data', 'results', 'items', 'records', 'rows'];
    for (let i = 0; i < wrapperKeys.length; i += 1) {
      const k = wrapperKeys[i];
      const arr = data[k];
      if (
        Array.isArray(arr)
        && arr.length > 0
        && typeof arr[0] === 'object'
        && arr[0] !== null
        && !Array.isArray(arr[0])
      ) {
        rows = arr.filter((r) => r != null && typeof r === 'object' && !Array.isArray(r));
        break;
      }
    }
  }
  if (!rows.length) return { rows: [], columns: [] };
  const colSet = new Set();
  rows.forEach((row) => {
    Object.keys(row).forEach((key) => colSet.add(key));
  });
  return { rows, columns: [...colSet] };
}

function formatDataframeCell(val) {
  if (val == null) return '';
  if (typeof val === 'object') {
    try {
      return JSON.stringify(val);
    } catch {
      return String(val);
    }
  }
  return val;
}

const responseBodyForTable = computed(() => {
  const data = response.value?.data;
  if (data == null) return null;
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }
  return data;
});

const clientDataframe = computed(() => extractTableFromApiData(responseBodyForTable.value));

const hasServerDataframePreview = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

const workflowDatasetStats = computed(() => {
  const s = nodeItem.value?.response_data?.stats;
  if (!s || typeof s !== 'object') return null;
  const hasRows = s.rows != null && s.rows !== '';
  const hasCols = s.columns != null && s.columns !== '';
  const hasNames = Array.isArray(s.column_names) && s.column_names.length > 0;
  if (!hasRows && !hasCols && !hasNames) return null;
  return s;
});

const showDataframeTab = computed(() => Boolean(
  hasServerDataframePreview.value
  || workflowDatasetStats.value
  || (clientDataframe.value.columns?.length > 0),
));

const dataframeQColumns = computed(() => (clientDataframe.value.columns || []).map((name) => ({
  name,
  label: name,
  field: (row) => formatDataframeCell(row[name]),
  align: 'left',
  sortable: true,
})));

const dataframeRowsLimited = computed(() => {
  const rows = clientDataframe.value.rows || [];
  return rows.slice(0, MAX_PREVIEW_ROWS).map((row, i) => ({ ...row, __rowKey: i }));
});

const clientPreviewTruncated = computed(() => (
  (clientDataframe.value.rows || []).length > MAX_PREVIEW_ROWS
));

watch(showDataframeTab, (show) => {
  if (!show && responseView.value === 'dataframe') {
    responseView.value = 'body';
  }
});

async function renderTablePreview() {
  if (tablePreviewRef.value?.hasPlotlyTable) {
    await tablePreviewRef.value.renderPlot();
  }
}

async function focusDataframeTabIfAvailable() {
  await nextTick();
  if (showDataframeTab.value) {
    responseView.value = 'dataframe';
  }
}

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

const copyUrl = () => {
  navigator.clipboard.writeText(requestConfig.value.url);
  $q.notify({ type: 'positive', message: 'URL copied to clipboard' });
};

const copyResponse = () => {
  navigator.clipboard.writeText(rawResponse.value);
  $q.notify({ type: 'positive', message: 'Response copied to clipboard' });
};

const copyResponseBody = () => {
  const text = prettyPrint.value ? formattedResponse.value : rawResponse.value;
  navigator.clipboard.writeText(text);
  $q.notify({ type: 'positive', message: 'Response body copied to clipboard' });
};

const clearRequest = () => {
  requestConfig.value = createDefaultRequestConfig();
  response.value = null;
};

const buildAxiosConfig = () => {
  const config = {
    method: 'get',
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
  if (requestConfig.value.auth.type === 'bearer' && requestConfig.value.auth.bearerToken) {
    config.headers.Authorization = `Bearer ${requestConfig.value.auth.bearerToken}`;
  } else if (requestConfig.value.auth.type === 'basic') {
    if (requestConfig.value.auth.username && requestConfig.value.auth.password) {
      const credentials = btoa(
        `${requestConfig.value.auth.username}:${requestConfig.value.auth.password}`,
      );
      config.headers.Authorization = `Basic ${credentials}`;
    }
  } else if (requestConfig.value.auth.type === 'apikey') {
    const { key, value, location } = requestConfig.value.auth.apiKey || {};
    if (key && value) {
      if (location === 'header') {
        config.headers[key] = value;
      } else {
        // Will be added to query params
        if (!config.params) config.params = {};
        config.params[key] = value;
      }
    }
  } else if (requestConfig.value.auth.type === 'oauth' && requestConfig.value.auth.oauthToken) {
    config.headers.Authorization = `Bearer ${requestConfig.value.auth.oauthToken}`;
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

  return config;
};

const buildApiNodeFormDataPayload = () => {
  const payload = {
    url: requestConfig.value.url,
    auth: requestConfig.value.auth,
    headers: requestConfig.value.headers,
    queryParams: requestConfig.value.queryParams,
    node_item_id: props.nodeItemId,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
  };
  if (response.value) {
    payload.response = response.value;
  } else if (nodeItem.value?.formData?.response) {
    payload.response = nodeItem.value.formData.response;
  }
  return payload;
};

const syncToWorkflow = async (options = {}) => {
  const {
    successMessage = 'API applied successfully',
    failureMessage,
    failureType,
    quiet = false,
  } = options;
  if (!nodeItem.value) {
    $q.notify({
      type: failureType ?? (quiet ? 'warning' : 'warning'),
      message: failureMessage ?? (
        quiet
          ? 'Request finished but no node was found to apply'
          : 'No node item to apply'
      ),
    });
    return false;
  }
  try {
    nodeItem.value.formData = buildApiNodeFormDataPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderTablePreview();
    await focusDataframeTabIfAvailable();
    if (!quiet) {
      $q.notify({ type: 'positive', message: successMessage });
    }
    return true;
  } catch (err) {
    const detail = extractErrorMessage(err);
    const base = failureMessage ?? (
      quiet
        ? 'Request succeeded but could not apply to workflow'
        : 'Failed to apply API'
    );
    $q.notify({
      type: failureType ?? (quiet ? 'warning' : 'negative'),
      message: detail ? `${base}: ${detail}` : base,
      timeout: detail && detail.length > 80 ? 8000 : 4000,
    });
    return false;
  }
};

const handleApply = async () => {
  applying.value = true;
  response.value = null;

  const startTime = Date.now();

  try {
    const axiosConfig = buildAxiosConfig();
    const axiosResponse = await axios(axiosConfig);

    const endTime = Date.now();
    const responseTime = endTime - startTime;

    response.value = {
      status: axiosResponse.status,
      statusText: axiosResponse.statusText,
      headers: axiosResponse.headers,
      data: axiosResponse.data,
      time: responseTime,
    };

    const { status } = response.value;
    await syncToWorkflow({
      successMessage: `API applied successfully (${status})`,
      failureMessage: `Request returned ${status} but could not apply to workflow`,
      failureType: 'warning',
    });
  } catch (error) {
    const endTime = Date.now();
    const responseTime = endTime - startTime;

    if (error.response) {
      response.value = {
        status: error.response.status,
        statusText: error.response.statusText,
        headers: error.response.headers,
        data: error.response.data,
        time: responseTime,
      };
      const detail = extractErrorMessage(error);
      $q.notify({
        type: 'negative',
        message: detail
          ? `Request failed (${error.response.status}): ${detail}`
          : `Request failed (${error.response.status})`,
        timeout: detail && detail.length > 80 ? 8000 : 4000,
      });
    } else {
      response.value = {
        status: 0,
        statusText: 'Network Error',
        headers: {},
        data: error.message,
        time: responseTime,
      };
      const detail = extractErrorMessage(error);
      $q.notify({
        type: 'negative',
        message: detail ? `Network error: ${detail}` : 'Network error occurred',
        timeout: detail && detail.length > 80 ? 8000 : 4000,
      });
    }
  } finally {
    applying.value = false;
  }
};

const saveResponse = async () => {
  if (!response.value?.data) {
    $q.notify({ type: 'warning', message: 'No response data to save' });
    return;
  }

  await syncToWorkflow({ successMessage: 'API applied successfully' });
};

async function refreshPreview() {
  if (!nodeItem.value) return;

  previewRefreshing.value = true;
  try {
    nodeItem.value.formData = buildApiNodeFormDataPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderTablePreview();
  } catch (err) {
    const detail = extractErrorMessage(err);
    $q.notify({
      type: 'negative',
      message: detail ? `Failed: ${detail}` : 'Failed to refresh table preview',
      timeout: detail && detail.length > 80 ? 8000 : 4000,
    });
  } finally {
    previewRefreshing.value = false;
  }
}

watch(previewMaxRows, async () => {
  if (skipPreviewRefresh) return;
  if (!nodeItem.value?.response_data || !hasServerDataframePreview.value) return;
  await refreshPreview();
});

function loadConfiguration() {
  const saved = nodeItem.value?.formData;
  if (!saved) return;
  if (saved.url) requestConfig.value.url = saved.url;
  if (saved.auth) {
    requestConfig.value.auth = { ...defaultAuth(), ...saved.auth };
  }
  if (saved.headers) requestConfig.value.headers = saved.headers;
  if (saved.queryParams) requestConfig.value.queryParams = saved.queryParams;
  if (saved.response) response.value = saved.response;
  const previewRows = readPreviewMaxRowsFromFormData(saved);
  if (previewRows != null) {
    skipPreviewRefresh = true;
    previewMaxRows.value = previewRows;
    skipPreviewRefresh = false;
  }
}

onMounted(loadConfiguration);

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    clearRequest();
  },
  buildFormPayload: () => ({
    url: requestConfig.value.url,
    auth: requestConfig.value.auth,
    headers: requestConfig.value.headers,
    queryParams: requestConfig.value.queryParams,
    node_item_id: props.nodeItemId,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
  }),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.request-section {
  margin-bottom: 16px;
}

.get-api-url-row {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.get-api-url-row__method {
  flex: 0 0 auto;
  margin: 0;
}

.get-api-url-row__input {
  flex: 1 1 auto;
  min-width: 0;
}

.get-api-url-row__send {
  flex: 0 0 auto;
}

.get-api-dataframe-panel {
  min-height: 0;
}

.get-api-dataframe-table-wrap {
  max-height: min(420px, 50vh);
  overflow: auto;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.get-api-dataframe-table {
  background: rgba(2, 6, 23, 0.35);
}
</style>
