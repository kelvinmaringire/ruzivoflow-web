<template>
  <q-page class="q-pa-md blog-surface">
    <div class="container q-mx-auto" style="max-width: 1200px">
      <div
        v-if="!blogStore.loading && !blogStore.error && featuredPost"
        class="latest-hero q-mb-lg"
      >
        <q-card flat bordered class="latest-hero__card">
          <router-link
            class="latest-hero__mediaLink"
            :to="{ name: 'blog-post', params: { slug: featuredPost.slug } }"
          >
            <q-img
              v-if="featuredPost.featured_image_url"
              :src="featuredPost.featured_image_url"
              :alt="featuredPost.title"
              :ratio="16 / 9"
              class="latest-hero__img"
              loading="lazy"
            />
            <div v-else class="latest-hero__imgFallback">
              <q-icon name="article" size="44px" color="grey-6" />
            </div>
          </router-link>

          <q-card-section class="q-pb-none">
            <div class="latest-hero__kicker">Featured</div>
            <router-link
              class="latest-hero__titleLink"
              :to="{ name: 'blog-post', params: { slug: featuredPost.slug } }"
            >
              <div class="latest-hero__title">
                {{ featuredPost.title }}
              </div>
            </router-link>
          </q-card-section>

          <q-card-section v-if="featuredPost.excerpt" class="q-pt-sm">
            <div class="latest-hero__excerpt" v-html="featuredPost.excerpt" />
          </q-card-section>

          <q-card-actions align="right" class="q-pt-none">
            <q-btn
              unelevated
              rounded
              color="primary"
              :to="{ name: 'blog-post', params: { slug: featuredPost.slug } }"
              label="Read article"
              icon-right="arrow_forward"
            />
          </q-card-actions>
        </q-card>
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
          class="col-12 col-md-6 col-lg-4 post-col"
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
      <div v-if="visibleCategories.length > 0" class="q-mt-xl">
        <q-separator class="q-mb-md" />
        <div class="text-h6 q-mb-md">Categories</div>
        <div class="row q-col-gutter-sm">
          <div
            v-for="category in visibleCategories"
            :key="category.id"
            class="col-auto"
          >
            <q-chip
              :label="category.name"
              clickable
              :to="{ name: 'blog-category', params: { slug: category.slug } }"
              outline
              class="blog-catChip q-px-sm"
              active-class="blog-catChip--active"
            >
              <q-badge
                v-if="category.posts_count"
                :label="category.posts_count"
                floating
                class="blog-catChip__badge"
              />
            </q-chip>
          </div>
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { onMounted, computed, ref } from 'vue';
import { useMeta } from 'quasar';
import { useBlogStore } from '../../stores/blog-store';
import PostCard from '../../components/Blog/PostCard.vue';

const blogStore = useBlogStore();

/** Picked once per successful load so the hero does not reshuffle on re-renders */
const featuredPost = ref(null);

useMeta({
  title: 'Blog | Ruzivoflow',
  meta: {
    description: { name: 'description', content: 'Latest articles and insights from Ruzivoflow' },
  },
});

const displayedPosts = computed(() => blogStore.posts || []);

const HIDDEN_CATEGORY_SLUGS = new Set(['our-products']);
const visibleCategories = computed(() => (blogStore.categories || []).filter(
  (c) => !HIDDEN_CATEGORY_SLUGS.has(c.slug),
));

const pickFeaturedPost = (posts) => {
  if (!posts?.length) {
    featuredPost.value = null;
    return;
  }
  const idx = Math.floor(Math.random() * posts.length);
  featuredPost.value = posts[idx];
};

const loadPosts = async () => {
  featuredPost.value = null;
  try {
    await blogStore.fetchPosts();
    pickFeaturedPost(blogStore.posts || []);
  } catch (error) {
    // errors are exposed via blogStore.error and rendered in the UI
  }
};

const loadCategories = async () => {
  try {
    await blogStore.fetchCategories();
  } catch (error) {
    // errors are exposed via blogStore.error and rendered in the UI
  }
};

onMounted(() => {
  loadPosts();
  loadCategories();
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

.latest-hero__card {
  border-radius: 18px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.02);
}

.latest-hero__mediaLink {
  display: block;
  text-decoration: none;
  color: inherit;
}

.latest-hero__img {
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.latest-hero__imgFallback {
  aspect-ratio: 16 / 9;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.04);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.latest-hero__kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 900;
  letter-spacing: 0.24px;
  color: rgba(255, 152, 0, 0.95);
  text-transform: uppercase;
  font-size: 0.78rem;
}

.latest-hero__titleLink {
  display: block;
  text-decoration: none;
  color: inherit;
}

.latest-hero__title {
  margin-top: 8px;
  font-weight: 950;
  letter-spacing: 0.2px;
  line-height: 1.1;
  font-size: clamp(1.5rem, 3.2vw, 2.4rem);
}

.latest-hero__excerpt {
  color: rgba(255, 255, 255, 0.7);
  line-height: 1.7;
  font-size: 1rem;
}

.latest-hero__titleLink:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 4px;
  border-radius: 12px;
}

.post-col {
  display: flex;
}

.post-col :deep(.post-card) {
  flex: 1;
}

.blog-catChip {
  border-color: rgba(255, 255, 255, 0.16);
  color: rgba(255, 255, 255, 0.78);
  background: rgba(255, 255, 255, 0.03);
  border-radius: 999px;
}

.blog-catChip:hover {
  border-color: rgba(255, 152, 0, 0.35);
}

.blog-catChip--active {
  border-color: rgba(255, 152, 0, 0.75);
  color: rgba(255, 255, 255, 0.92);
}

.blog-catChip__badge {
  background: rgba(255, 152, 0, 0.95);
  color: #0b0f17;
}
</style>
