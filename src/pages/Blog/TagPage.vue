<template>
  <q-page class="q-pa-md blog-surface">
    <div class="container q-mx-auto" style="max-width: 1200px">
      <!-- Loading State -->
      <div v-if="blogStore.loading && !blogStore.posts.length" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="3em" />
      </div>

      <!-- Error State -->
      <q-banner
        v-else-if="blogStore.error"
        class="bg-negative text-white q-mb-md"
        rounded
      >
        <template v-slot:avatar>
          <q-icon name="error" />
        </template>
        {{ blogStore.error }}
        <template v-slot:action>
          <q-btn flat label="Go Back" :to="{ name: 'blog-index' }" />
        </template>
      </q-banner>

      <!-- Tag Content -->
      <div v-else>
        <!-- Tag Header -->
        <div class="q-mb-xl text-center">
          <q-chip
            v-if="tag"
            :label="tag.name"
            size="lg"
            color="grey-7"
            text-color="white"
            icon="label"
            class="q-mb-md"
          />
          <h1 class="text-h3 q-mb-md">
            {{ tag ? tag.name : 'Tag' }}
          </h1>
          <p class="text-body1 text-grey-7">
            Posts tagged with {{ tag ? tag.name : 'this tag' }}
          </p>
        </div>

        <!-- Posts Grid -->
        <div v-if="blogStore.posts.length > 0" class="row q-col-gutter-md">
          <div
            v-for="post in blogStore.posts"
            :key="post.id"
            class="col-12 col-md-6 col-lg-4"
          >
            <PostCard :post="post" />
          </div>
        </div>

        <!-- Empty State -->
        <div v-else class="text-center q-pa-xl">
          <q-icon name="article" size="4em" color="grey-5" />
          <div class="text-h6 q-mt-md text-grey-7">No posts with this tag</div>
          <q-btn
            outline
            color="primary"
            label="Back to Blog"
            :to="{ name: 'blog-index' }"
            class="q-mt-md"
          />
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { onMounted, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useMeta, useQuasar } from 'quasar';
import { useBlogStore } from '../../stores/blog-store';
import PostCard from '../../components/Blog/PostCard.vue';

const route = useRoute();
const $q = useQuasar();
const blogStore = useBlogStore();

const tag = computed(() => {
  const tagSlug = route.params.slug;
  return blogStore.tags.find((t) => t.slug === tagSlug) || null;
});

useMeta(() => ({
  title: tag.value ? `${tag.value.name} | Blog | Ruzivoflow` : 'Tag | Blog | Ruzivoflow',
  meta: {
    description: {
      name: 'description',
      content: `Browse posts tagged with ${tag.value?.name || 'this tag'}`,
    },
  },
}));

const loadPosts = async () => {
  const { slug } = route.params;
  if (slug) {
    try {
      await blogStore.fetchPostsByTag(slug);
    } catch (error) {
      $q.notify({
        type: 'negative',
        message: 'Failed to load posts for this tag.',
        caption: error?.message || undefined,
      });
    }
  }
};

const loadTags = async () => {
  try {
    await blogStore.fetchTags();
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: 'Failed to load tags.',
      caption: error?.message || undefined,
    });
  }
};

watch(
  () => route.params.slug,
  () => {
    loadPosts();
  },
);

onMounted(() => {
  loadTags();
  loadPosts();
});
</script>

<style scoped>
.blog-surface {
  background: transparent;
  color: rgba(255, 255, 255, 0.9);
}

.container {
  width: 100%;
}
</style>
