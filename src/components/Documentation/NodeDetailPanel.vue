<template>
  <div class="doc-node-detail">
    <div class="row items-start q-col-gutter-md">
      <div class="col-auto">
        <div class="doc-node-detail__icon-wrap">
          <img
            v-if="detail.icon_url"
            :src="detail.icon_url"
            class="doc-node-detail__icon"
            alt=""
            width="28"
            height="28"
          />
          <q-icon
            v-else
            name="widgets"
            size="28px"
            color="grey-9"
            aria-hidden="true"
          />
        </div>
      </div>
      <div class="col min-width-0">
        <div class="text-h6 text-weight-bold text-white">{{ detail.name }}</div>
        <div class="text-caption text-grey-5 q-mt-xs">
          {{ detail.categoryLabel }} · {{ detail.type || '—' }}
        </div>
      </div>
      <div class="col-auto">
        <q-btn
          flat
          round
          dense
          icon="close"
          color="grey-5"
          aria-label="Close"
          @click="$emit('close')"
        />
      </div>
    </div>

    <q-banner
      v-if="detail.description"
      dense
      class="q-mt-md doc-node-detail__banner rounded-borders"
    >
      <template #avatar>
        <q-icon name="info" color="primary" aria-hidden="true" />
      </template>
      <div class="text-caption text-grey-3" v-html="formatInline(detail.description)" />
    </q-banner>

    <p
      class="text-body1 text-grey-3 q-mt-md q-mb-none"
      v-html="formatInline(doc.tagline)"
    />

    <div v-if="screenshots.length" class="doc-node-detail__screenshots q-mt-md">
      <img
        v-for="(src, idx) in screenshots"
        :key="src"
        :src="src"
        :alt="screenshotAlt(idx)"
        class="doc-node-detail__screenshot"
        @click="zoomedSrc = src"
      />
    </div>

    <q-dialog
      :model-value="!!zoomedSrc"
      maximized
      transition-show="fade"
      transition-hide="fade"
      @update:model-value="(val) => { if (!val) zoomedSrc = null; }"
    >
      <div class="doc-node-detail__zoom" @click="zoomedSrc = null">
        <q-btn
          flat
          round
          dense
          icon="close"
          color="white"
          class="doc-node-detail__zoom-close"
          aria-label="Close"
          @click.stop="zoomedSrc = null"
        />
        <img
          v-if="zoomedSrc"
          :src="zoomedSrc"
          :alt="`${detail.name} example`"
          class="doc-node-detail__zoom-image"
          @click.stop
        />
      </div>
    </q-dialog>

    <q-banner
      v-if="doc.beginnerSummary"
      dense
      class="q-mt-md doc-node-detail__beginner rounded-borders"
    >
      <template #avatar>
        <q-icon name="auto_stories" color="positive" aria-hidden="true" />
      </template>
      <div class="text-body2 text-grey-3">
        <p
          v-for="(paragraph, idx) in bodyParagraphs(doc.beginnerSummary)"
          :key="idx"
          class="q-mb-sm q-mt-none"
          v-html="formatInline(paragraph)"
        />
      </div>
    </q-banner>

    <div id="section-when" class="doc-node-detail__block">
      <div class="doc-node-detail__heading">
        <q-icon name="help_outline" size="18px" class="doc-node-detail__heading-icon" />
        When to use
      </div>
      <p class="text-body2 text-grey-4 q-mt-xs q-mb-none" v-html="formatInline(doc.whenToUse)" />
    </div>

    <div id="section-inputs" class="doc-node-detail__block">
      <div class="doc-node-detail__heading">
        <q-icon name="login" size="18px" class="doc-node-detail__heading-icon" />
        Inputs
      </div>
      <p class="text-body2 text-grey-4 q-mt-xs q-mb-none" v-html="formatInline(doc.inputs)" />
    </div>

    <div id="section-outputs" class="doc-node-detail__block">
      <div class="doc-node-detail__heading">
        <q-icon name="logout" size="18px" class="doc-node-detail__heading-icon" />
        Outputs
      </div>
      <p class="text-body2 text-grey-4 q-mt-xs q-mb-none" v-html="formatInline(doc.outputs)" />
    </div>

    <template v-if="doc.formData?.length">
      <div id="section-settings" class="doc-node-detail__block">
        <div class="doc-node-detail__heading">
          <q-icon name="tune" size="18px" class="doc-node-detail__heading-icon" />
          Settings
        </div>
        <p class="text-caption text-grey-6 q-mt-xs q-mb-sm">
          These are the options this node uses when you click Apply.
        </p>
        <div class="doc-params q-mt-sm rounded-borders">
          <div v-for="row in doc.formData" :key="row.key" class="doc-param">
            <div class="doc-param__header">
              <span class="doc-param__label">{{ row.label || row.key }}</span>
              <span
                v-if="row.required !== undefined"
                class="doc-param__badge"
                :class="row.required ? 'doc-param__badge--required' : 'doc-param__badge--optional'"
              >
                {{ row.required ? 'required' : 'optional' }}
              </span>
            </div>
            <div class="doc-param__signature">
              <code class="doc-code">{{ row.key }}</code>
              <span v-if="row.type" class="doc-param__type">: {{ row.type }}</span>
            </div>
            <p
              v-if="row.description"
              class="doc-param__desc"
              v-html="formatInline(row.description)"
            />
            <p v-if="row.default" class="doc-param__default">
              Default: <code class="doc-code">{{ row.default }}</code>
            </p>
          </div>
        </div>
      </div>
    </template>

    <template v-if="doc.pipelineSteps?.length">
      <div id="section-pipeline-steps" class="doc-node-detail__block">
        <div class="doc-node-detail__heading">
          <q-icon name="checklist" size="18px" class="doc-node-detail__heading-icon" />
          {{ doc.pipelineStepsLabel || 'Step reference' }}
        </div>
        <p v-if="doc.pipelineStepsIntro" class="text-caption text-grey-6 q-mt-xs q-mb-sm">
          {{ doc.pipelineStepsIntro }}
        </p>
        <div class="doc-params q-mt-sm rounded-borders">
          <div v-for="row in doc.pipelineSteps" :key="row.key" class="doc-param">
            <div class="doc-param__header">
              <span class="doc-param__label">{{ row.label || row.key }}</span>
            </div>
            <div v-if="row.key" class="doc-param__signature">
              <code class="doc-code">{{ row.key }}</code>
            </div>
            <p
              v-if="row.description"
              class="doc-param__desc"
              v-html="formatInline(row.description)"
            />
          </div>
        </div>
      </div>
    </template>

    <template v-if="doc.configureSteps?.length">
      <div id="section-steps" class="doc-node-detail__block">
        <div class="doc-node-detail__heading">
          <q-icon name="format_list_numbered" size="18px" class="doc-node-detail__heading-icon" />
          How to configure
        </div>
        <ol class="text-body2 text-grey-4 q-pl-md q-mt-sm q-mb-none">
          <li
            v-for="(s, idx) in doc.configureSteps"
            :key="idx"
            class="q-mb-xs"
            v-html="formatInline(s)"
          />
        </ol>
      </div>
    </template>

    <div id="section-example" class="doc-node-detail__block">
      <div class="doc-node-detail__heading">
        <q-icon name="account_tree" size="18px" class="doc-node-detail__heading-icon" />
        Example workflow
      </div>
      <p
        class="text-body2 text-grey-4 q-mt-xs q-mb-none"
        v-html="formatInline(doc.exampleWorkflow)"
      />
    </div>

    <q-banner
      v-if="doc.tips?.length"
      dense
      class="q-mt-md doc-node-detail__tip rounded-borders"
    >
      <template #avatar>
        <q-icon name="lightbulb" color="amber-7" aria-hidden="true" />
      </template>
      <div class="text-body2 text-grey-3">
        <p
          v-for="(tip, idx) in doc.tips"
          :key="idx"
          class="q-mb-xs q-mt-none"
          v-html="formatInline(tip)"
        />
      </div>
    </q-banner>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { formatInline as formatInlineText, bodyParagraphs } from './docFormat.js';

const props = defineProps({
  detail: { type: Object, required: true },
});

defineEmits(['close']);

const doc = computed(() => props.detail.doc || {});
const zoomedSrc = ref(null);
const screenshots = computed(() => {
  if (Array.isArray(doc.value.screenshots) && doc.value.screenshots.length) {
    return doc.value.screenshots;
  }
  return doc.value.screenshot ? [doc.value.screenshot] : [];
});

function formatInline(text) {
  return formatInlineText(text);
}

function screenshotAlt(idx) {
  if (screenshots.value.length > 1) return `${props.detail.name} example ${idx + 1}`;
  return `${props.detail.name} example`;
}
</script>

<style scoped>
.doc-node-detail {
  padding: 18px;
}

.doc-node-detail__icon-wrap {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  border: 1px solid rgba(148, 163, 184, 0.45);
  background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
  box-shadow: 0 8px 18px rgba(15, 23, 42, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.doc-node-detail__icon {
  width: 28px;
  height: 28px;
  object-fit: contain;
  display: block;
}

.min-width-0 {
  min-width: 0;
}

.doc-node-detail__screenshots {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.doc-node-detail__screenshot {
  display: block;
  width: 100%;
  max-width: 640px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  cursor: zoom-in;
}

.doc-node-detail__zoom {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(2, 6, 23, 0.92);
  cursor: zoom-out;
}

.doc-node-detail__zoom-image {
  max-width: 92vw;
  max-height: 92vh;
  object-fit: contain;
  border-radius: 8px;
  cursor: default;
}

.doc-node-detail__zoom-close {
  position: absolute;
  top: 16px;
  right: 16px;
  background: rgba(255, 255, 255, 0.08);
}

.doc-node-detail__block {
  margin-top: 20px;
  scroll-margin-top: var(--doc-header-offset, 88px);
}

.doc-node-detail__heading {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.95rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.95);
}

.doc-node-detail__heading-icon {
  color: #42b883;
}

.doc-node-detail__banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: rgba(226, 232, 240, 0.92);
}

.doc-node-detail__tip {
  background: rgba(251, 191, 36, 0.08);
  border: 1px solid rgba(251, 191, 36, 0.28);
}

.doc-node-detail__beginner {
  background: rgba(74, 222, 128, 0.08);
  border: 1px solid rgba(74, 222, 128, 0.28);
}

.doc-params {
  background: rgba(2, 6, 23, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 14px 16px;
}

.doc-param + .doc-param {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.doc-param__header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.doc-param__label {
  font-weight: 700;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.92);
}

.doc-param__badge {
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 1px 7px;
  border-radius: 999px;
}

.doc-param__badge--required {
  background: rgba(251, 146, 60, 0.16);
  color: #fdba74;
}

.doc-param__badge--optional {
  background: rgba(148, 163, 184, 0.16);
  color: rgba(226, 232, 240, 0.8);
}

.doc-param__signature {
  margin-top: 4px;
  font-size: 0.8125rem;
}

.doc-param__type {
  color: rgba(226, 232, 240, 0.55);
  font-style: italic;
  margin-left: 2px;
}

.doc-param__desc {
  margin: 6px 0 0;
  font-size: 0.8125rem;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.65);
}

.doc-param__default {
  margin: 6px 0 0;
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.5);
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
