<template>
  <article class="doc-guide">
    <header class="doc-guide__header">
      <p v-if="page.lead" class="doc-guide__lead">{{ page.lead }}</p>
      <div v-if="page.workflow" class="doc-guide__workflow q-mt-md">
        <span class="doc-guide__workflow-label">Example workflow</span>
        <code class="doc-code-block">{{ page.workflow }}</code>
      </div>
      <div v-if="screenshots.length" class="doc-guide__screenshots q-mt-md">
        <img
          v-for="(src, idx) in screenshots"
          :key="src"
          :src="src"
          :alt="screenshotAlt(idx)"
          class="doc-guide__screenshot"
          @click="zoomedSrc = src"
        />
      </div>
    </header>

    <q-dialog
      :model-value="!!zoomedSrc"
      maximized
      transition-show="fade"
      transition-hide="fade"
      @update:model-value="(val) => { if (!val) zoomedSrc = null; }"
    >
      <div class="doc-guide__zoom" @click="zoomedSrc = null">
        <q-btn
          flat
          round
          dense
          icon="close"
          color="white"
          class="doc-guide__zoom-close"
          aria-label="Close"
          @click.stop="zoomedSrc = null"
        />
        <img
          v-if="zoomedSrc"
          :src="zoomedSrc"
          :alt="`${page.title} example`"
          class="doc-guide__zoom-image"
          @click.stop
        />
      </div>
    </q-dialog>

    <section
      v-for="section in page.sections"
      :key="section.id"
      :id="sectionAnchor(section.id)"
      class="doc-section"
    >
      <h2 class="doc-section__title">
        <q-icon
          v-if="section.icon"
          :name="section.icon"
          size="22px"
          class="doc-section__icon"
          aria-hidden="true"
        />
        {{ section.title }}
      </h2>

      <p
        v-for="(paragraph, idx) in bodyParagraphs(sectionBody(section))"
        :key="`body-${idx}`"
        class="doc-section__body"
        v-html="formatInline(paragraph)"
      />

      <q-banner
        v-if="section.callout"
        dense
        rounded
        class="q-mt-sm"
        :class="calloutMeta(section).className"
      >
        <template #avatar>
          <q-icon
            :name="calloutMeta(section).icon"
            :color="calloutMeta(section).color"
          />
        </template>
        <span v-html="formatInline(section.callout)" />
      </q-banner>

      <q-banner
        v-else-if="section.type === 'callout' && section.body"
        dense
        rounded
        class="q-mt-sm"
        :class="calloutMeta(section).className"
      >
        <template #avatar>
          <q-icon
            :name="calloutMeta(section).icon"
            :color="calloutMeta(section).color"
          />
        </template>
        <span v-html="formatInline(section.body)" />
      </q-banner>

      <ul v-if="section.type === 'list'" class="doc-list q-mt-sm">
        <li
          v-for="(item, idx) in section.items"
          :key="idx"
          v-html="formatInline(item)"
        />
      </ul>

      <ol v-if="section.type === 'steps'" class="doc-steps q-mt-sm">
        <li
          v-for="(item, idx) in section.items"
          :key="idx"
          v-html="formatInline(item)"
        />
      </ol>

      <div v-if="section.type === 'anchors'" class="q-mt-sm">
        <div
          v-for="item in anchorLegend"
          :key="item.type"
          class="doc-anchor-card q-mb-md"
        >
          <q-chip dense color="primary" text-color="white" class="q-mb-xs">
            {{ item.type }}
          </q-chip>
          <div class="text-subtitle2 text-weight-bold text-white">{{ item.title }}</div>
          <div class="text-caption text-grey-5">{{ item.short }}</div>
          <p
            class="text-body2 text-grey-4 q-mt-xs q-mb-none"
            v-html="formatInline(item.body)"
          />
        </div>
      </div>

      <div v-if="section.type === 'actions'" class="q-mt-sm">
        <q-markup-table flat bordered class="doc-table">
          <thead>
            <tr>
              <th>Action</th>
              <th>When to use</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in nodeActionRows" :key="row.action">
              <td><code class="doc-code">{{ row.action }}</code></td>
              <td v-html="formatInline(row.use)" />
            </tr>
          </tbody>
        </q-markup-table>
      </div>

      <div v-if="section.type === 'table'" class="q-mt-sm">
        <q-markup-table flat bordered class="doc-table">
          <thead>
            <tr>
              <th>Action</th>
              <th>When to use</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in section.rows" :key="row.action">
              <td><code class="doc-code">{{ row.action }}</code></td>
              <td v-html="formatInline(row.use)" />
            </tr>
          </tbody>
        </q-markup-table>
      </div>

      <pre
        v-if="section.type === 'code'"
        class="doc-code-block q-mt-sm"
      ><code>{{ section.code }}</code></pre>

      <ul v-if="section.type === 'links'" class="doc-links q-mt-sm">
        <li v-for="link in section.links" :key="link.path">
          <a href="#" class="doc-link" @click.prevent="emit('navigate', link.path)">
            {{ link.title }} →
          </a>
        </li>
      </ul>

      <ul v-if="section.type === 'node-links'" class="doc-links q-mt-sm">
        <li v-for="name in section.nodeNames" :key="name">
          <a
            href="#"
            class="doc-link"
            @click.prevent="emit('navigate', nodeReferencePath(name))"
          >
            <q-icon name="widgets" size="16px" class="q-mr-xs" />
            {{ name }} →
          </a>
        </li>
      </ul>

      <div v-if="sectionScreenshots(section).length" class="doc-guide__screenshots q-mt-sm">
        <img
          v-for="src in sectionScreenshots(section)"
          :key="src"
          :src="src"
          :alt="`${section.title} example`"
          class="doc-guide__screenshot"
          @click="zoomedSrc = src"
        />
      </div>
    </section>

    <DocPager :prev="adjacent.prev" :next="adjacent.next" @navigate="emit('navigate', $event)" />
  </article>
</template>

<script setup>
import { computed, ref } from 'vue';
import { ANCHOR_LEGEND } from './nodeDocs.js';
import { NODE_ACTION_ROWS, nodeReferencePath, getAdjacentDocPages } from './documentationGuide.js';
import {
  bodyParagraphs,
  formatInline as formatInlineText,
  resolveCalloutVariant,
} from './docFormat.js';
import DocPager from './DocPager.vue';

const props = defineProps({
  page: { type: Object, required: true },
  path: { type: String, default: '' },
});

const emit = defineEmits(['navigate']);

const adjacent = computed(() => getAdjacentDocPages(props.path));
const zoomedSrc = ref(null);
const screenshots = computed(() => {
  if (Array.isArray(props.page.screenshots) && props.page.screenshots.length) {
    return props.page.screenshots;
  }
  return props.page.screenshot ? [props.page.screenshot] : [];
});

const anchorLegend = ANCHOR_LEGEND;
const nodeActionRows = NODE_ACTION_ROWS;

function sectionAnchor(id) {
  return `section-${id}`;
}

function screenshotAlt(idx) {
  if (screenshots.value.length > 1) return `${props.page.title} example ${idx + 1}`;
  return `${props.page.title} example`;
}

function sectionScreenshots(section) {
  if (Array.isArray(section.screenshots) && section.screenshots.length) {
    return section.screenshots;
  }
  return section.screenshot ? [section.screenshot] : [];
}

/** Body prose for paragraphs — skip when body is only used as the callout message. */
function sectionBody(section) {
  if (!section?.body) return '';
  if (section.type === 'callout' && !section.callout) return '';
  return section.body;
}

function formatInline(text) {
  return formatInlineText(text);
}

function calloutMeta(section) {
  return resolveCalloutVariant(section.calloutVariant || 'info');
}
</script>

<style scoped>
.doc-guide__header {
  margin-bottom: 28px;
  padding-bottom: 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.doc-guide__lead {
  font-size: 1.05rem;
  line-height: 1.65;
  color: rgba(255, 255, 255, 0.78);
  margin: 0;
}

.doc-guide__workflow-label {
  display: block;
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.45);
  margin-bottom: 6px;
}

.doc-guide__screenshots {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.doc-guide__screenshot {
  display: block;
  width: 100%;
  max-width: 640px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  cursor: zoom-in;
}

.doc-guide__zoom {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(2, 6, 23, 0.92);
  cursor: zoom-out;
}

.doc-guide__zoom-image {
  max-width: 92vw;
  max-height: 92vh;
  object-fit: contain;
  border-radius: 8px;
  cursor: default;
}

.doc-guide__zoom-close {
  position: absolute;
  top: 16px;
  right: 16px;
  background: rgba(255, 255, 255, 0.08);
}

.doc-section {
  margin-bottom: 32px;
  scroll-margin-top: var(--doc-header-offset, 88px);
}

.doc-section__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1.35rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.95);
  margin: 0 0 12px;
  letter-spacing: -0.01em;
}

.doc-section__icon {
  color: #42b883;
  flex-shrink: 0;
}

.doc-section__body {
  font-size: 0.95rem;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.72);
  margin: 0;
}

.doc-section__body + .doc-section__body {
  margin-top: 12px;
}

.doc-list,
.doc-steps,
.doc-links {
  margin: 0;
  padding-left: 1.25rem;
  color: rgba(255, 255, 255, 0.72);
  line-height: 1.7;
}

.doc-steps li + li,
.doc-list li + li {
  margin-top: 8px;
}

.doc-link {
  color: #42b883;
  text-decoration: none;
  font-weight: 600;
}

.doc-link:hover {
  text-decoration: underline;
}

.doc-callout {
  color: rgba(255, 255, 255, 0.82);
}

.doc-callout--info {
  background: rgba(66, 184, 131, 0.08);
  border: 1px solid rgba(66, 184, 131, 0.22);
}

.doc-callout--tip {
  background: rgba(251, 191, 36, 0.08);
  border: 1px solid rgba(251, 191, 36, 0.28);
}

.doc-callout--warning {
  background: rgba(251, 146, 60, 0.1);
  border: 1px solid rgba(251, 146, 60, 0.3);
}

.doc-anchor-card {
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(2, 6, 23, 0.35);
}

.doc-code-block {
  display: block;
  margin: 0;
  padding: 14px 16px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  font-size: 0.8125rem;
  line-height: 1.55;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.doc-table :deep(th),
.doc-table :deep(td) {
  border-color: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.82);
}

.doc-table :deep(th) {
  color: rgba(255, 255, 255, 0.55);
  font-weight: 700;
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

:deep(.doc-code) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.875em;
  padding: 0.12em 0.35em;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: #7dd3fc;
}

:deep(.doc-link) {
  color: #42b883;
  text-decoration: none;
  font-weight: 600;
}
</style>
