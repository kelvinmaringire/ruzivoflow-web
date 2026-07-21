<template>
  <q-page class="blog-page">
    <div class="blog-wrap">
      <section class="blog-hero" aria-labelledby="blog-title">
        <div class="blog-hero__card">
          <div class="blog-hero__media">
            <router-link
              v-if="featuredPost"
              class="blog-hero__mediaLink"
              :to="{ name: 'blog-post', params: { slug: featuredPost.slug } }"
              :aria-label="`Read ${featuredPost.title}`"
            >
              <PostImageFrame
                :src="featuredPost.featured_image_url"
                :alt="featuredPost.title"
                aspect-ratio="16/12"
                loading="eager"
              />
            </router-link>
            <div v-else class="blog-hero__placeholder">
              <img
                src="~assets/instant-analysis.svg"
                alt=""
                class="blog-hero__img blog-hero__img--bounce"
                width="320"
                height="240"
              />
            </div>
          </div>

          <div class="blog-hero__body">
            <div class="text-overline blog-hero__eyebrow">Insights</div>
            <h1 id="blog-title" class="blog-hero__title">Blog</h1>
            <p class="blog-hero__subtitle">
              Articles and updates on visual data workflows, the node editor, and building
              with Ruzivoflow.
            </p>

            <div v-if="featuredPost" class="blog-hero__featured">
              <div class="blog-hero__featuredLabel">
                <q-icon name="auto_awesome" size="14px" />
                Featured article
              </div>
              <router-link
                class="blog-hero__featuredTitle"
                :to="{ name: 'blog-post', params: { slug: featuredPost.slug } }"
              >
                {{ featuredPost.title }}
              </router-link>

              <q-btn
                rounded
                outline
                glossy
                color="primary"
                class="blog-hero__cta"
                icon-right="arrow_forward"
                label="Read the article"
                :to="{ name: 'blog-post', params: { slug: featuredPost.slug } }"
              />
            </div>
          </div>
        </div>
      </section>

      <div v-if="blogStore.loading && !blogStore.posts.length" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="3em" />
      </div>

      <q-banner
        v-else-if="blogStore.error"
        class="bg-negative text-white q-mb-md"
        rounded
      >
        <template #avatar>
          <q-icon name="error" />
        </template>
        {{ blogStore.error }}
        <template #action>
          <q-btn flat label="Retry" @click="loadPosts" />
        </template>
      </q-banner>

      <section
        v-else-if="displayedPosts.length > 0"
        class="blog-posts"
        aria-label="Articles"
      >
        <div class="blog-posts__header">
          <h2 class="blog-posts__title">Latest articles</h2>
          <div class="blog-posts__meta text-caption text-grey-5">
            {{ postsRangeLabel }}
          </div>
        </div>
        <div class="row q-col-gutter-md">
          <div
            v-for="post in paginatedPosts"
            :key="post.id"
            class="col-12 col-md-6 col-lg-4 post-col"
          >
            <PostCard :post="post" />
          </div>
        </div>

        <div
          v-if="pageCount > 1"
          class="blog-posts__pagination"
        >
          <q-pagination
            v-model="currentPage"
            :max="pageCount"
            :max-pages="6"
            direction-links
            boundary-links
            color="primary"
            active-color="primary"
            active-text-color="dark"
            text-color="grey-5"
            size="md"
            aria-label="Blog pages"
            @update:model-value="scrollToPosts"
          />
        </div>
      </section>

      <div v-else class="text-center q-pa-xl">
        <q-icon name="article" size="4em" color="grey-5" />
        <div class="text-h6 q-mt-md text-grey-7">No posts found</div>
        <div class="text-body2 text-grey-6 q-mt-sm">
          Check back later for new content
        </div>
      </div>

      <div v-if="visibleCategories.length > 0" class="blog-categories">
        <h2 class="blog-categories__title">Browse by category</h2>
        <div class="blog-categories__list">
          <router-link
            v-for="category in visibleCategories"
            :key="category.id"
            class="blog-catChip"
            :to="{ name: 'blog-category', params: { slug: category.slug } }"
          >
            <span class="blog-catChip__label">{{ category.name }}</span>
            <span
              v-if="category.posts_count"
              class="blog-catChip__count"
            >{{ category.posts_count }}</span>
          </router-link>
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import {
  onMounted, computed, ref, watch,
} from 'vue';
import { useMeta } from 'quasar';
import { useBlogStore } from '../../stores/blog-store';
import PostCard from '../../components/Blog/PostCard.vue';
import PostImageFrame from '../../components/Blog/PostImageFrame.vue';

const blogStore = useBlogStore();

const POSTS_PER_PAGE = 6;

/** Picked once per successful load so the hero does not reshuffle on re-renders */
const featuredPost = ref(null);
const currentPage = ref(1);

useMeta({
  title: 'Blog',
  meta: {
    description: {
      name: 'description',
      content: 'Latest articles and insights from Ruzivoflow on data workflows, automation, and the node editor.',
    },
    keywords: {
      name: 'keywords',
      content: 'Ruzivoflow blog, data workflow articles, node editor insights, data automation news',
    },
  },
});

const displayedPosts = computed(() => blogStore.posts || []);

const pageCount = computed(() => (
  Math.max(1, Math.ceil(displayedPosts.value.length / POSTS_PER_PAGE))
));

const paginatedPosts = computed(() => {
  const start = (currentPage.value - 1) * POSTS_PER_PAGE;
  return displayedPosts.value.slice(start, start + POSTS_PER_PAGE);
});

const postsRangeLabel = computed(() => {
  const total = displayedPosts.value.length;
  if (!total) return '';
  const start = (currentPage.value - 1) * POSTS_PER_PAGE + 1;
  const end = Math.min(currentPage.value * POSTS_PER_PAGE, total);
  return `Showing ${start}–${end} of ${total}`;
});

const HIDDEN_CATEGORY_SLUGS = new Set(['our-products']);
const visibleCategories = computed(() => (blogStore.categories || []).filter(
  (c) => !HIDDEN_CATEGORY_SLUGS.has(c.slug),
));

const pickFeaturedPost = (posts) => {
  if (!posts?.length) {
    featuredPost.value = null;
    return;
  }
  const withImage = posts.filter((p) => p.featured_image_url);
  const pool = withImage.length ? withImage : posts;
  const idx = Math.floor(Math.random() * pool.length);
  featuredPost.value = pool[idx];
};

const loadPosts = async () => {
  featuredPost.value = null;
  currentPage.value = 1;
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

watch(pageCount, (count) => {
  if (currentPage.value > count) {
    currentPage.value = count;
  }
});

const scrollToPosts = () => {
  const section = document.querySelector('.blog-posts');
  if (section) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

onMounted(() => {
  loadPosts();
  loadCategories();
});
</script>

<style scoped>
.blog-page {
  background: transparent;
  color: rgba(255, 255, 255, 0.9);
}

.blog-wrap {
  max-width: 1200px;
  margin: 0 auto;
  padding: 28px 16px 56px;
}

.blog-hero {
  margin-bottom: 36px;
}

.blog-hero__card {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(12px);
  overflow: hidden;
}

.blog-hero__media {
  position: relative;
}

.blog-hero__mediaLink {
  display: block;
}

.blog-hero__placeholder {
  aspect-ratio: 16/12;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.02);
}

.blog-hero__img {
  width: min(320px, 70vw);
  height: auto;
}

.blog-hero__img--bounce {
  animation: up-down 2.2s ease-in-out infinite alternate-reverse both;
  will-change: transform;
}

@keyframes up-down {
  0% { transform: translateY(8px); }
  100% { transform: translateY(-8px); }
}

.blog-hero__body {
  position: relative;
  padding: 24px 20px 28px;
}

.blog-hero__eyebrow {
  color: rgba(255, 255, 255, 0.55);
}

.blog-hero__title {
  margin: 8px 0 0;
  font-weight: 950;
  letter-spacing: 0.2px;
  line-height: 1.05;
  font-size: clamp(2rem, 5vw, 3rem);
  background-image: linear-gradient(to bottom, #ff9800, rgba(255, 255, 255, 0.88));
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.blog-hero__subtitle {
  margin: 14px 0 0;
  max-width: 38em;
  font-size: 1.05rem;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.72);
  padding-top: 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.blog-hero__featured {
  margin-top: 22px;
  padding-top: 20px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.blog-hero__featuredLabel {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #ffb74d;
  font-size: 0.78rem;
  font-weight: 750;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.blog-hero__featuredTitle {
  display: block;
  margin-top: 8px;
  color: rgba(255, 255, 255, 0.92);
  font-weight: 750;
  font-size: 1.1rem;
  line-height: 1.4;
  text-decoration: none;
}

.blog-hero__featuredTitle:hover {
  color: #ffb74d;
}

.blog-hero__featuredTitle:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 4px;
  border-radius: 8px;
}

.blog-hero__cta {
  margin-top: 18px;
  text-transform: none;
  font-weight: 800;
  letter-spacing: 0.2px;
  padding: 10px 18px;
}

.blog-posts__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.blog-posts__title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 750;
  color: rgba(255, 255, 255, 0.9);
}

.blog-posts__meta {
  letter-spacing: 0.02em;
}

.blog-posts__pagination {
  display: flex;
  justify-content: center;
  margin-top: 28px;
  padding-top: 8px;
}

.blog-posts__pagination :deep(.q-btn) {
  min-width: 36px;
}

.post-col {
  display: flex;
}

.post-col :deep(.post-card) {
  flex: 1;
}

.blog-categories {
  margin-top: 48px;
  padding-top: 28px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.blog-categories__title {
  margin: 0 0 14px;
  font-size: 1.15rem;
  font-weight: 750;
  color: rgba(255, 255, 255, 0.9);
}

.blog-categories__list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.blog-catChip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid rgba(38, 166, 154, 0.3);
  color: rgba(178, 235, 227, 0.85);
  background: rgba(38, 166, 154, 0.06);
  text-decoration: none;
  font-size: 0.92rem;
  font-weight: 600;
  transition: border-color 160ms ease, color 160ms ease, background 160ms ease;
}

.blog-catChip:hover {
  border-color: rgba(38, 166, 154, 0.7);
  color: rgba(255, 255, 255, 0.95);
  background: rgba(38, 166, 154, 0.18);
}

.blog-catChip:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 3px;
}

.blog-catChip__count {
  min-width: 1.4em;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(38, 166, 154, 0.9);
  color: #06231f;
  font-size: 0.75rem;
  font-weight: 750;
  line-height: 1.4;
  text-align: center;
}

@media (min-width: 900px) {
  .blog-wrap {
    padding: 40px 18px 64px;
  }

  .blog-hero__card {
    grid-template-columns: 0.85fr 1.15fr;
    align-items: stretch;
  }

  .blog-hero__media {
    height: 100%;
  }

  .blog-hero__media :deep(.img-frame),
  .blog-hero__placeholder {
    height: 100%;
    aspect-ratio: auto;
  }

  .blog-hero__body {
    padding: 32px 36px 32px 8px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .blog-hero {
    margin-bottom: 48px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .blog-hero__img--bounce {
    animation: none;
  }
}
</style>
