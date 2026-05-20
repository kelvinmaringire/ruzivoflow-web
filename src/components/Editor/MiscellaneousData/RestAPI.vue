<template>
  <div class="editor-node-panel rest-api-container">
    <!-- Request Section -->
    <div class="request-section">
      <!-- Method & URL Row -->
      <div class="row q-gutter-sm q-mb-sm">
        <q-select
          v-model="requestConfig.method"
          :options="httpMethods"
          dense
          filled
          style="min-width: 120px"
          class="col-auto"
        >
          <template #option="scope">
            <q-item v-bind="scope.itemProps">
              <q-item-section avatar>
                <q-icon :name="getMethodIcon(scope.opt)" :color="getMethodColor(scope.opt)" />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ scope.opt }}</q-item-label>
              </q-item-section>
            </q-item>
          </template>
          <template #selected>
            <div class="row items-center">
              <q-icon
                :name="getMethodIcon(requestConfig.method)"
                :color="getMethodColor(requestConfig.method)"
                class="q-mr-sm"
              />
              <span>{{ requestConfig.method }}</span>
            </div>
          </template>
        </q-select>

        <q-input
          v-model="requestConfig.url"
          placeholder="https://api.example.com/endpoint"
          filled
          dense
          class="col"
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

        <q-btn
          color="primary"
          label="Send"
          icon="send"
          :disable="!requestConfig.url || sending"
          :loading="sending"
          @click="sendRequest"
          unelevated
          dense
        />
      </div>

      <!-- Authentication Section -->
      <q-expansion-item
        v-model="expandedSections.auth"
        label="Authentication"
        icon="lock"
        class="q-mb-sm"
      >
        <q-card flat bordered>
          <q-card-section>
            <q-select
              v-model="requestConfig.auth.type"
              :options="authTypes"
              :option-label="(opt) => authTypeLabels[opt]"
              label="Auth Type"
              dense
              filled
              class="q-mb-md"
            />
            <div v-if="requestConfig.auth.type === 'bearer'">
              <q-input
                v-model="requestConfig.auth.bearerToken"
                label="Bearer Token"
                type="password"
                filled
                dense
                placeholder="Enter bearer token"
              />
            </div>
            <div v-else-if="requestConfig.auth.type === 'basic'">
              <q-input
                v-model="requestConfig.auth.username"
                label="Username"
                filled
                dense
                class="q-mb-sm"
              />
              <q-input
                v-model="requestConfig.auth.password"
                label="Password"
                type="password"
                filled
                dense
              />
            </div>
            <div v-else-if="requestConfig.auth.type === 'apikey'">
              <q-input
                v-model="requestConfig.auth.apiKey.key"
                label="Key Name"
                filled
                dense
                class="q-mb-sm"
                placeholder="e.g., X-API-Key"
              />
              <q-input
                v-model="requestConfig.auth.apiKey.value"
                label="Key Value"
                type="password"
                filled
                dense
                class="q-mb-sm"
              />
              <q-select
                v-model="requestConfig.auth.apiKey.location"
                :options="apiKeyLocations"
                :option-label="(opt) => apiKeyLocationLabels[opt]"
                label="Location"
                dense
                filled
              />
            </div>
            <div v-else-if="requestConfig.auth.type === 'oauth'">
              <q-input
                v-model="requestConfig.auth.oauthToken"
                label="OAuth Token"
                type="password"
                filled
                dense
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
        class="q-mb-sm"
      >
        <q-card flat bordered>
          <q-card-section>
            <div
              v-for="(header, idx) in requestConfig.headers"
              :key="idx"
              class="row q-gutter-sm q-mb-sm"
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
                class="col"
                @new-value="createHeaderValue"
              />
              <q-input
                v-model="header.value"
                label="Value"
                filled
                dense
                class="col"
              />
              <q-btn
                flat
                dense
                round
                icon="delete"
                color="negative"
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
        class="q-mb-sm"
      >
        <q-card flat bordered>
          <q-card-section>
            <div
              v-for="(param, idx) in requestConfig.queryParams"
              :key="idx"
              class="row q-gutter-sm q-mb-sm"
            >
              <q-input
                v-model="param.key"
                label="Parameter Name"
                filled
                dense
                class="col"
              />
              <q-input
                v-model="param.value"
                label="Value"
                filled
                dense
                class="col"
              />
              <q-btn
                flat
                dense
                round
                icon="delete"
                color="negative"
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

      <!-- Body Section (optional for DELETE) -->
      <q-expansion-item
        v-if="canHaveBody"
        v-model="expandedSections.body"
        class="q-mb-sm"
      >
        <template #header>
          <q-item-section avatar>
            <q-icon name="code" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Body</q-item-label>
            <q-item-label
              v-if="requestConfig.method === 'DELETE'"
              caption
            >
              Optional — many APIs do not expect a DELETE body
            </q-item-label>
          </q-item-section>
        </template>
        <q-card flat bordered>
          <q-card-section>
            <q-tabs
              v-model="requestConfig.body.type"
              dense
              class="text-grey"
              active-color="primary"
              indicator-color="primary"
              align="justify"
              narrow-indicator
            >
              <q-tab name="json" label="JSON" />
              <q-tab name="form-data" label="Form Data" />
              <q-tab name="urlencoded" label="x-www-form-urlencoded" />
              <q-tab name="raw" label="Raw" />
            </q-tabs>

            <q-separator />

            <q-tab-panels v-model="requestConfig.body.type" animated>
              <!-- JSON Body -->
              <q-tab-panel name="json">
                <q-input
                  v-model="requestConfig.body.content"
                  type="textarea"
                  filled
                  rows="10"
                  placeholder='{"key": "value"}'
                  class="json-editor"
                />
                <q-btn
                  label="Format JSON"
                  icon="code"
                  color="primary"
                  outline
                  dense
                  class="q-mt-sm"
                  @click="formatJSON"
                />
              </q-tab-panel>

              <!-- Form Data Body -->
              <q-tab-panel name="form-data">
                <div
                  v-for="(field, idx) in formDataFields"
                  :key="idx"
                  class="row q-gutter-sm q-mb-sm items-center"
                >
                  <q-input
                    v-model="field.key"
                    label="Key"
                    filled
                    dense
                    class="col"
                  />
                  <q-toggle
                    v-model="field.isFile"
                    label="File"
                    dense
                    class="col-auto"
                    @update:model-value="onFormDataFileModeChange(field)"
                  />
                  <q-input
                    v-if="!field.isFile"
                    v-model="field.value"
                    label="Value"
                    filled
                    dense
                    class="col"
                  />
                  <q-file
                    v-else
                    v-model="field.file"
                    label="Choose file"
                    filled
                    dense
                    class="col"
                    clearable
                  />
                  <q-btn
                    flat
                    dense
                    round
                    icon="delete"
                    color="negative"
                    @click="removeFormDataField(idx)"
                  />
                </div>
                <q-btn
                  label="Add Field"
                  icon="add"
                  color="primary"
                  outline
                  dense
                  @click="addFormDataField"
                />
              </q-tab-panel>

              <!-- URL Encoded Body -->
              <q-tab-panel name="urlencoded">
                <div
                  v-for="(field, idx) in urlEncodedFields"
                  :key="idx"
                  class="row q-gutter-sm q-mb-sm"
                >
                  <q-input
                    v-model="field.key"
                    label="Key"
                    filled
                    dense
                    class="col"
                  />
                  <q-input
                    v-model="field.value"
                    label="Value"
                    filled
                    dense
                    class="col"
                  />
                  <q-btn
                    flat
                    dense
                    round
                    icon="delete"
                    color="negative"
                    @click="removeUrlEncodedField(idx)"
                  />
                </div>
                <q-btn
                  label="Add Field"
                  icon="add"
                  color="primary"
                  outline
                  dense
                  @click="addUrlEncodedField"
                />
              </q-tab-panel>

              <!-- Raw Body -->
              <q-tab-panel name="raw">
                <q-input
                  v-model="requestConfig.body.content"
                  type="textarea"
                  filled
                  rows="10"
                  placeholder="Enter raw body content"
                />
              </q-tab-panel>
            </q-tab-panels>
          </q-card-section>
        </q-card>
      </q-expansion-item>

      <!-- Action Buttons -->
      <div class="row q-gutter-sm q-mt-sm">
        <q-btn
          label="Sync to workflow"
          icon="save"
          color="positive"
          outline
          dense
          @click="syncToWorkflow"
        />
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
        Send the request to view status, headers, and response body here.
      </div>
    </div>
  </div>
</template>

<script setup>
import {
  defineProps, ref, computed, watch, onMounted, onUnmounted,
} from 'vue';
import { useQuasar } from 'quasar';
import axios from 'axios';
import { useEditorStore } from 'src/stores/editor-store';
import {
  METHODS_WITH_OPTIONAL_BODY,
  REQUEST_TIMEOUT_MS,
  cloneDeep,
  headerKeyLower,
  setHeaderIfAbsent,
  validateUrl,
  getResponseContentType,
  classifyResponseBody,
  formatResponseForDisplay,
  copyToClipboard,
} from './restApiHelpers';

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

// HTTP methods (GET is handled by the Get API node)
const httpMethods = ['POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

// Auth Types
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

// Component State
const sending = ref(false);
const response = ref(null);
const responseView = ref('body');
const prettyPrint = ref(true);

const expandedSections = ref({
  auth: false,
  headers: false,
  body: false,
  queryParams: false,
});

// Request Configuration
const requestConfig = ref({
  method: 'POST',
  url: '',
  auth: {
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
  },
  headers: [],
  queryParams: [],
  body: {
    type: 'json',
    content: '',
  },
});

// Form Data Fields (for form-data body type)
const formDataFields = ref([]);

// URL Encoded Fields (for urlencoded body type)
const urlEncodedFields = ref([]);

// Node Item
const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

// Request cancellation
let abortController = null;
let activeRequestId = 0;
const responseImageUrl = ref(null);

const revokeResponseImageUrl = () => {
  if (responseImageUrl.value) {
    URL.revokeObjectURL(responseImageUrl.value);
    responseImageUrl.value = null;
  }
};

// Computed Properties
const canHaveBody = computed(() => METHODS_WITH_OPTIONAL_BODY.includes(requestConfig.value.method));

const hasRequestBodyContent = () => {
  if (!canHaveBody.value) return false;
  const { body } = requestConfig.value;
  if (body.type === 'json') {
    return (body.content || '').trim().length > 0;
  }
  if (body.type === 'form-data') {
    return formDataFields.value.some((field) => {
      if (!field.key) return false;
      if (field.isFile) return !!field.file;
      return (field.value || '').trim().length > 0;
    });
  }
  if (body.type === 'urlencoded') {
    return urlEncodedFields.value.some((field) => field.key && field.value);
  }
  if (body.type === 'raw') {
    return (body.content || '').trim().length > 0;
  }
  return false;
};

const shouldAttachBody = () => {
  if (!canHaveBody.value) return false;
  if (requestConfig.value.method === 'DELETE') {
    return hasRequestBodyContent();
  }
  return hasRequestBodyContent() || ['POST', 'PUT', 'PATCH'].includes(requestConfig.value.method);
};

const showResponseBody = computed(() => {
  if (!response.value) return false;
  return requestConfig.value.method !== 'HEAD';
});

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

// Helper Functions
const getMethodIcon = (method) => {
  const icons = {
    POST: 'mdi-arrow-up-bold',
    PUT: 'mdi-pencil',
    PATCH: 'mdi-pencil-outline',
    DELETE: 'mdi-delete',
    HEAD: 'mdi-head',
    OPTIONS: 'mdi-cog',
  };
  return icons[method] || 'mdi-help';
};

const getMethodColor = (method) => {
  const colors = {
    POST: 'blue',
    PUT: 'orange',
    PATCH: 'purple',
    DELETE: 'red',
    HEAD: 'grey',
    OPTIONS: 'grey',
  };
  return colors[method] || 'grey';
};

const getStatusColor = (status) => {
  if (!status) return 'grey';
  if (status >= 200 && status < 300) return 'positive';
  if (status >= 300 && status < 400) return 'warning';
  if (status >= 400) return 'negative';
  return 'grey';
};

// Header Management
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

// Query Parameter Management
const addQueryParam = () => {
  requestConfig.value.queryParams.push({ key: '', value: '' });
};

const removeQueryParam = (idx) => {
  requestConfig.value.queryParams.splice(idx, 1);
};

// Form Data Management
const addFormDataField = () => {
  formDataFields.value.push({
    key: '', value: '', isFile: false, file: null,
  });
};

const onFormDataFileModeChange = (field) => {
  if (field.isFile) {
    field.value = '';
  } else {
    field.file = null;
  }
};

const removeFormDataField = (idx) => {
  formDataFields.value.splice(idx, 1);
};

// URL Encoded Management
const addUrlEncodedField = () => {
  urlEncodedFields.value.push({ key: '', value: '' });
};

const removeUrlEncodedField = (idx) => {
  urlEncodedFields.value.splice(idx, 1);
};

// JSON Formatting
const formatJSON = () => {
  try {
    const parsed = JSON.parse(requestConfig.value.body.content);
    requestConfig.value.body.content = JSON.stringify(parsed, null, 2);
    $q.notify({ type: 'positive', message: 'JSON formatted successfully' });
  } catch (error) {
    $q.notify({ type: 'negative', message: 'Invalid JSON format' });
  }
};

// Copy Functions
const copyText = async (text, successMessage) => {
  try {
    await copyToClipboard(text);
    $q.notify({ type: 'positive', message: successMessage });
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to copy to clipboard' });
  }
};

const copyUrl = () => {
  copyText(requestConfig.value.url, 'URL copied to clipboard');
};

const copyResponse = () => {
  copyText(rawResponse.value, 'Response copied to clipboard');
};

const copyResponseBody = () => {
  copyText(displayResponseText.value, 'Response body copied to clipboard');
};

// Clear Request
const clearRequest = () => {
  requestConfig.value = {
    method: 'POST',
    url: '',
    auth: {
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
    },
    headers: [],
    queryParams: [],
    body: {
      type: 'json',
      content: '',
    },
  };
  formDataFields.value = [];
  urlEncodedFields.value = [];
  revokeResponseImageUrl();
  response.value = null;
};

// Build Request Config for Axios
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

  // Add Body (DELETE only when content is provided)
  if (shouldAttachBody()) {
    if (requestConfig.value.body.type === 'json') {
      setHeaderIfAbsent(config.headers, 'Content-Type', 'application/json');
      const content = requestConfig.value.body.content || '';
      if (content.trim()) {
        try {
          config.data = JSON.parse(content);
        } catch {
          config.data = content;
        }
      } else if (requestConfig.value.method !== 'DELETE') {
        config.data = {};
      }
    } else if (requestConfig.value.body.type === 'form-data') {
      const formData = new FormData();
      formDataFields.value.forEach((field) => {
        if (!field.key) return;
        if (field.isFile && field.file) {
          formData.append(field.key, field.file);
        } else if (!field.isFile && field.value != null && field.value !== '') {
          formData.append(field.key, field.value);
        }
      });
      config.data = formData;
      // Let the browser set multipart boundary
      Object.keys(config.headers).forEach((key) => {
        if (headerKeyLower(key) === 'content-type') {
          delete config.headers[key];
        }
      });
    } else if (requestConfig.value.body.type === 'urlencoded') {
      setHeaderIfAbsent(config.headers, 'Content-Type', 'application/x-www-form-urlencoded');
      const params = new URLSearchParams();
      urlEncodedFields.value.forEach((field) => {
        if (field.key && field.value) {
          params.append(field.key, field.value);
        }
      });
      config.data = params.toString();
    } else if (requestConfig.value.body.type === 'raw') {
      setHeaderIfAbsent(config.headers, 'Content-Type', 'text/plain');
      config.data = requestConfig.value.body.content;
    }
  }

  return config;
};

const buildApiNodeFormDataPayload = () => {
  const payload = {
    ...cloneDeep(requestConfig.value),
    formDataFields: formDataFields.value.map(({ key, value, isFile }) => ({
      key,
      value,
      isFile: !!isFile,
    })),
    urlEncodedFields: cloneDeep(urlEncodedFields.value),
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
    successMessage = 'Synced to workflow successfully',
    quiet = false,
  } = options;
  if (!nodeItem.value) {
    $q.notify({
      type: 'warning',
      message: quiet
        ? 'Request finished but no node was found to sync'
        : 'No node item to sync',
    });
    return false;
  }
  try {
    nodeItem.value.formData = buildApiNodeFormDataPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    if (!quiet) {
      $q.notify({ type: 'positive', message: successMessage });
    }
    return true;
  } catch {
    if (quiet) {
      $q.notify({ type: 'warning', message: 'Request succeeded but could not sync to workflow' });
    } else {
      $q.notify({ type: 'negative', message: 'Failed to sync to workflow' });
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

// Send Request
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

  if (requestConfig.value.method === 'HEAD') {
    responseView.value = 'headers';
  }

  const startTime = Date.now();

  try {
    const axiosConfig = {
      ...buildAxiosConfig(),
      signal: abortController.signal,
      timeout: REQUEST_TIMEOUT_MS,
      validateStatus: () => true,
    };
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

    await syncToWorkflow({ quiet: true });
  } catch (error) {
    if (requestId !== activeRequestId) return;
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') return;

    const responseTime = Date.now() - startTime;

    if (error.response) {
      response.value = {
        status: error.response.status,
        statusText: error.response.statusText,
        headers: error.response.headers,
        data: error.response.data,
        time: responseTime,
      };
      applyResponsePreview(error.response.data, error.response.headers);
      $q.notify({
        type: 'negative',
        message: `Request failed (${error.response.status})`,
      });
    } else {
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
      $q.notify({
        type: 'negative',
        message,
      });
    }
  } finally {
    if (requestId === activeRequestId) {
      sending.value = false;
    }
  }
};

// Save Response to Backend
const saveResponse = async () => {
  if (!response.value?.data) {
    $q.notify({ type: 'warning', message: 'No response data to save' });
    return;
  }

  await syncToWorkflow({ successMessage: 'Response saved successfully' });
};

const normalizeRestMethod = (method) => {
  if (!method || method === 'GET' || !httpMethods.includes(method)) {
    return 'POST';
  }
  return method;
};

const contentTypeForBodyType = (bodyType) => {
  if (bodyType === 'json') return 'application/json';
  if (bodyType === 'urlencoded') return 'application/x-www-form-urlencoded';
  if (bodyType === 'raw') return 'text/plain';
  return null;
};

// Load Configuration from formData
const loadConfiguration = () => {
  if (nodeItem.value?.formData) {
    const saved = nodeItem.value.formData;
    if (saved.method) requestConfig.value.method = normalizeRestMethod(saved.method);
    if (saved.url) requestConfig.value.url = saved.url;
    if (saved.auth) {
      requestConfig.value.auth = {
        ...requestConfig.value.auth,
        ...cloneDeep(saved.auth),
        apiKey: {
          ...requestConfig.value.auth.apiKey,
          ...(cloneDeep(saved.auth?.apiKey) || {}),
        },
      };
    }
    if (saved.headers) requestConfig.value.headers = cloneDeep(saved.headers);
    if (saved.queryParams) requestConfig.value.queryParams = cloneDeep(saved.queryParams);
    if (saved.body) {
      requestConfig.value.body = {
        ...requestConfig.value.body,
        ...cloneDeep(saved.body),
      };
    }
    if (saved.formDataFields) {
      formDataFields.value = cloneDeep(saved.formDataFields).map((field) => ({
        key: field.key || '',
        value: field.value || '',
        isFile: !!field.isFile,
        file: null,
      }));
    }
    if (saved.urlEncodedFields) urlEncodedFields.value = cloneDeep(saved.urlEncodedFields);
    if (saved.response) response.value = cloneDeep(saved.response);
  }
  requestConfig.value.method = normalizeRestMethod(requestConfig.value.method);
  if (requestConfig.value.method === 'HEAD') {
    responseView.value = 'headers';
  }
};

// Only sync Content-Type when header is absent or was auto-generated
watch(() => requestConfig.value.body.type, (newType) => {
  if (!canHaveBody.value || newType === 'form-data') return;

  const desired = contentTypeForBodyType(newType);
  if (!desired) return;

  const contentTypeHeader = requestConfig.value.headers.find(
    (h) => headerKeyLower(h.key) === 'content-type',
  );

  if (contentTypeHeader) {
    if (contentTypeHeader.autoGenerated) {
      contentTypeHeader.value = desired;
    }
    return;
  }

  requestConfig.value.headers.push({
    key: 'Content-Type',
    value: desired,
    autoGenerated: true,
  });
});

watch(showResponseBody, (visible) => {
  if (!visible && response.value) {
    responseView.value = 'headers';
  }
});

// Initialize
onMounted(() => {
  loadConfiguration();
});

onUnmounted(() => {
  if (abortController) {
    abortController.abort();
  }
  revokeResponseImageUrl();
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.request-section {
  margin-bottom: 16px;
}

.response-section {
  margin-top: 16px;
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
