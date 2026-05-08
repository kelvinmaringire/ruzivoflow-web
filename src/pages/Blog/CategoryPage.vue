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

      <!-- Category Content -->
      <div v-else>
        <!-- Category Header -->
        <div class="q-mb-xl text-center">
          <q-chip
            v-if="category"
            :label="category.name"
            size="lg"
            color="primary"
            text-color="white"
            icon="category"
            class="q-mb-md"
          />
          <h1 class="text-h3 q-mb-md">
            {{ category ? category.name : 'Category' }}
          </h1>
          <p v-if="category && category.description" class="text-body1 text-grey-7">
            {{ category.description }}
          </p>
          <p v-else-if="category" class="text-body1 text-grey-7">
            Posts in this category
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
          <div class="text-h6 q-mt-md text-grey-7">No posts in this category</div>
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
import { useRoute, useRouter } from 'vue-router';
import { useMeta } from 'quasar';
import { useBlogStore } from '../../stores/blog-store';
import PostCard from '../../components/Blog/PostCard.vue';

const route = useRoute();
const router = useRouter();
const blogStore = useBlogStore();

const REMOVED_CATEGORY_SLUG = 'our-products';

const category = computed(() => {
  const categorySlug = route.params.slug;
  return blogStore.categories.find((cat) => cat.slug === categorySlug) || null;
});

useMeta(() => ({
  title: category.value
    ? `${category.value.name} | Blog | Ruzivoflow`
    : 'Category | Blog | Ruzivoflow',
  meta: {
    description: {
      name: 'description',
      content: category.value?.description
        ? category.value.description.substring(0, 160)
        : `Browse posts in ${category.value?.name || 'this category'}`,
    },
  },
}));

const loadPosts = async () => {
  const { slug } = route.params;
  if (slug === REMOVED_CATEGORY_SLUG) {
    await router.replace({ name: 'blog-index' });
    return;
  }
  if (slug) {
    try {
      await blogStore.fetchPostsByCategory(slug);
    } catch (error) {
      // Error is handled by the store
    }
  }
};

const loadCategories = async () => {
  try {
    await blogStore.fetchCategories();
  } catch (error) {
    // Error is handled by the store
  }
};

watch(
  () => route.params.slug,
  () => {
    loadPosts();
  },
);

onMounted(() => {
  loadCategories();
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
