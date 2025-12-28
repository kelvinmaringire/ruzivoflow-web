<template>
  <q-page class="q-pa-md">
    <div class="container q-mx-auto" style="max-width: 1200px">
      <!-- Page Header -->
      <div class="q-mb-xl text-center">
        <h1 class="text-h3 q-mb-md">Blog</h1>
        <p class="text-h6 text-grey-7">Latest articles and insights</p>
      </div>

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
          <q-btn flat label="Retry" @click="loadPosts" />
        </template>
      </q-banner>

      <!-- Posts Grid -->
      <div v-else-if="displayedPosts.length > 0" class="row q-col-gutter-md">
        <div
          v-for="post in displayedPosts"
          :key="post.id"
          class="col-12 col-md-6 col-lg-4"
        >
          <PostCard :post="post" />
        </div>
      </div>

      <!-- Empty State -->
      <div v-else class="text-center q-pa-xl">
        <q-icon name="article" size="4em" color="grey-5" />
        <div class="text-h6 q-mt-md text-grey-7">No posts found</div>
        <div class="text-body2 text-grey-6 q-mt-sm">
          Check back later for new content
        </div>
      </div>

      <!-- Categories Sidebar (Optional) -->
      <div v-if="blogStore.categories.length > 0" class="q-mt-xl">
        <q-separator class="q-mb-md" />
        <div class="text-h6 q-mb-md">Categories</div>
        <div class="row q-col-gutter-sm">
          <div
            v-for="category in blogStore.categories"
            :key="category.id"
            class="col-auto"
          >
            <q-chip
              :label="category.name"
              clickable
              :to="{ name: 'blog-category', params: { slug: category.slug } }"
              color="primary"
              text-color="white"
            >
              <q-badge
                v-if="category.posts_count"
                :label="category.posts_count"
                color="white"
                text-color="primary"
                floating
              />
            </q-chip>
          </div>
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { onMounted, computed } from 'vue';
import { useBlogStore } from '../../stores/blog-store';
import PostCard from '../../components/Blog/PostCard.vue';
import { useMeta } from 'quasar';

const blogStore = useBlogStore();

useMeta({
  title: 'Blog | Ruzivoflow',
  meta: {
    description: { name: 'description', content: 'Latest articles and insights from Ruzivoflow' },
  },
});

const displayedPosts = computed(() => {
  return blogStore.posts || [];
});

const loadPosts = async () => {
  try {
    await blogStore.fetchPosts();
  } catch (error) {
    console.error('Failed to load posts:', error);
  }
};

const loadCategories = async () => {
  try {
    await blogStore.fetchCategories();
  } catch (error) {
    console.error('Failed to load categories:', error);
  }
};

onMounted(() => {
  loadPosts();
  loadCategories();
});
</script>

<style scoped>
.container {
  width: 100%;
}
</style>
