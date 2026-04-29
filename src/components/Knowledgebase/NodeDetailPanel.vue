<template>
  <div class="kb-detail-inner">
    <div class="row items-start q-col-gutter-md">
      <div class="col-auto">
        <img
          v-if="detail.icon_url"
          :src="detail.icon_url"
          class="kb-detail-icon"
          alt=""
          width="40"
          height="40"
        />
        <q-icon v-else name="widgets" size="40px" color="grey-5" aria-hidden="true" />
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
      class="q-mt-md kb-banner rounded-borders"
    >
      <div class="text-caption text-grey-3">
        <strong>From server:</strong> {{ detail.description }}
      </div>
    </q-banner>

    <p class="text-body1 text-grey-3 q-mt-md q-mb-none">{{ doc.tagline }}</p>

    <div class="text-subtitle2 text-weight-bold text-white q-mt-lg">When to use</div>
    <p class="text-body2 text-grey-4 q-mt-xs q-mb-none">{{ doc.whenToUse }}</p>

    <div class="text-subtitle2 text-weight-bold text-white q-mt-md">Inputs</div>
    <p class="text-body2 text-grey-4 q-mt-xs q-mb-none">{{ doc.inputs }}</p>

    <div class="text-subtitle2 text-weight-bold text-white q-mt-md">Outputs</div>
    <p class="text-body2 text-grey-4 q-mt-xs q-mb-none">{{ doc.outputs }}</p>

    <template v-if="doc.formData?.length">
      <div class="text-subtitle2 text-weight-bold text-white q-mt-md">formData keys</div>
      <q-list bordered separator class="q-mt-sm rounded-borders kb-form-list">
        <q-item v-for="row in doc.formData" :key="row.key">
          <q-item-section>
            <q-item-label class="text-weight-medium text-grey-2">{{ row.key }}</q-item-label>
            <q-item-label caption class="text-grey-5">{{ row.description }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </template>

    <template v-if="doc.configureSteps?.length">
      <div class="text-subtitle2 text-weight-bold text-white q-mt-md">How to configure</div>
      <ol class="text-body2 text-grey-4 q-pl-md q-mt-sm q-mb-none">
        <li
          v-for="(s, idx) in doc.configureSteps"
          :key="idx"
          class="q-mb-xs"
        >
          {{ s }}
        </li>
      </ol>
    </template>

    <div class="text-subtitle2 text-weight-bold text-white q-mt-md">Example workflow</div>
    <p class="text-body2 text-grey-4 q-mt-xs q-mb-none">{{ doc.exampleWorkflow }}</p>

    <q-banner
      v-if="doc.tips?.length"
      dense
      class="q-mt-md kb-tip rounded-borders"
    >
      <template #avatar>
        <q-icon name="lightbulb" color="primary" aria-hidden="true" />
      </template>
      <div class="text-body2 text-grey-3">{{ doc.tips.join(' ') }}</div>
    </q-banner>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  detail: { type: Object, required: true },
});

defineEmits(['close']);

const doc = computed(() => props.detail.doc || {});
</script>

<style scoped>
.kb-detail-inner {
  padding: 18px;
}

.kb-detail-icon {
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
  padding: 4px;
}

.min-width-0 {
  min-width: 0;
}

.kb-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: rgba(226, 232, 240, 0.92);
}

.kb-tip {
  background: rgba(255, 152, 0, 0.08);
  border: 1px solid rgba(255, 152, 0, 0.22);
}

.kb-form-list {
  background: rgba(2, 6, 23, 0.35);
  border-color: rgba(255, 255, 255, 0.08);
}
</style>
