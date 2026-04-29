<template>
  <section id="editor" class="q-pa-lg">
    <div class="text-center q-mb-xl">
      <h2 class="section-title text-h4 text-weight-bold q-mb-md">
        {{ homepagePayload.editor_title }}
      </h2>
      <p class="section-subtitle">
        {{ homepagePayload.editor_subtitle }}
      </p>
    </div>

    <div class="row justify-center q-mb-xl">
      <div class="col-md-8 text-center">
        <p class="text-body1 text-grey-5">
          {{ homepagePayload.editor_description }}
        </p>
      </div>
    </div>

    <div class="row q-mb-xl" v-if="topImageUrl">
      <div class="col-12 text-center">
        <a
          :href="topImageUrl"
          class="editor-glightbox editor-glightbox-thumb"
          data-type="image"
          data-gallery="editor-top"
        >
          <q-img
            :src="topImageUrl"
            :alt="topImageAlt"
            fit="contain"
            spinner-color="orange"
            loading="eager"
            :img-props="{ referrerPolicy: 'no-referrer' }"
            class="editor-glightbox-thumb__img q-mb-md"
            no-native-menu
            @error="handleImageError"
          />
        </a>
        <p class="text-caption">{{ homepagePayload.editor_top_image_description }}</p>
      </div>
    </div>

    <div
      class="row q-col-gutter-md"
      v-if="homepagePayload.features && homepagePayload.features.length"
    >
      <div
        class="col-md-4 col-sm-6 col-xs-12"
        v-for="feature in homepagePayload.features"
        :key="feature.id"
      >
        <q-card v-if="feature.value" class="feature-card">
          <q-card-section class="text-center">
            <q-icon
              v-if="feature.value.icon"
              :name="feature.value.icon"
              size="xl"
              color="orange"
            />
            <h3 class="text-h6 q-mt-sm q-mb-xs">{{ feature.value.title }}</h3>
            <p class="text-body2" v-html="feature.value.subtitle"></p>
          </q-card-section>
        </q-card>
      </div>
    </div>

    <div class="row justify-center q-mt-xl" v-if="bottomImageUrl">
      <div class="col-md-8 text-center">
        <a
          :href="bottomImageUrl"
          class="editor-glightbox editor-glightbox-thumb"
          data-type="image"
          data-gallery="editor-bottom"
        >
          <q-img
            :src="bottomImageUrl"
            :alt="bottomImageAlt"
            fit="contain"
            spinner-color="orange"
            loading="eager"
            :img-props="{ referrerPolicy: 'no-referrer' }"
            class="editor-glightbox-thumb__img q-mb-md"
            no-native-menu
            @error="handleImageError"
          />
        </a>
        <p class="text-caption">{{ homepagePayload.editor_bottom_image_description }}</p>
      </div>
    </div>
  </section>
</template>

<script setup>
import {
  computed, watch, nextTick, onMounted, onBeforeUnmount,
} from 'vue';
import { storeToRefs } from 'pinia';
import GLightbox from 'glightbox';
import 'glightbox/dist/css/glightbox.min.css';
import { useHomePageStore } from '../../stores/homepage-store';
import { getImageUrl } from '../../utils/imageUtils';

defineOptions({
  name: 'EditorComponent',
});

const homePageStore = useHomePageStore();
const { homepage } = storeToRefs(homePageStore);

/** Pinia state starts as `[]`; treat non-object like PortfolioComponent */
const homepagePayload = computed(() => {
  const h = homepage.value;
  if (Array.isArray(h) || h == null) return {};
  return h;
});

const topImageUrl = computed(() => {
  const img = homepagePayload.value.editor_top_image;
  return img ? getImageUrl(img) : '';
});

const bottomImageUrl = computed(() => {
  const img = homepagePayload.value.editor_bottom_image;
  return img ? getImageUrl(img) : '';
});

const topImageAlt = computed(
  () => homepagePayload.value.editor_top_image?.name || '',
);
const bottomImageAlt = computed(
  () => homepagePayload.value.editor_bottom_image?.name || '',
);

// (GLightbox) Intentionally no title/description to avoid caption box in zoom view

const lightboxImageUrls = computed(
  () => `${topImageUrl.value}|${bottomImageUrl.value}`,
);

let editorGlightbox = null;

function disposeEditorGlightbox() {
  if (editorGlightbox) {
    editorGlightbox.destroy();
    editorGlightbox = null;
  }
}

function initEditorGlightbox() {
  disposeEditorGlightbox();
  nextTick(() => {
    if (!document.querySelector('#editor .editor-glightbox')) {
      return;
    }
    editorGlightbox = GLightbox({
      selector: '#editor .editor-glightbox',
      closeButton: true,
      closeOnOutsideClick: true,
      keyboardNavigation: true,
      zoomable: true,
      draggable: true,
      openEffect: 'zoom',
      closeEffect: 'zoom',
    });
  });
}

onMounted(() => {
  initEditorGlightbox();
});

watch(lightboxImageUrls, () => {
  initEditorGlightbox();
}, { flush: 'post' });

onBeforeUnmount(() => {
  disposeEditorGlightbox();
});

const handleImageError = (event) => {
  const target = event?.target;
  if (target && 'src' in target) {
    // eslint-disable-next-line no-console -- surfaced for debugging failed CMS assets
    console.error('Image failed to load:', target.src);
  }
};
</script>

<style scoped>
.section-title {
  position: relative;
  display: inline-block;
}

.section-title::after {
  content: '';
  position: absolute;
  bottom: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 80px;
  height: 3px;
  background: linear-gradient(to right, #FF9800, #FFC107);
}

/* Responsive adjustments */
@media (max-width: 600px) {
  .section-title {
    font-size: 45px;
  }

  .section-subtitle {
    text-align: left;
    width: 100%;
  }
}

.feature-card {
  height: 100%;
  transition: transform 0.3s ease;
  border-radius: 8px;
}

.feature-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.1);
}

.feature-card h3 {
  color: #aeaeae;
}

.editor-glightbox-thumb {
  display: block;
  max-width: 800px;
  margin-left: auto;
  margin-right: auto;
  text-decoration: none;
  color: inherit;
  cursor: zoom-in;
  border-radius: 8px;
  outline-offset: 4px;
}

.editor-glightbox-thumb:focus-visible {
  outline: 2px solid #ff9800;
}

.editor-glightbox-thumb__img {
  width: 100%;
  max-width: 800px;
  margin-left: auto;
  margin-right: auto;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.editor-glightbox-thumb__img :deep(.q-img__content) {
  border-radius: 8px;
}

</style>
