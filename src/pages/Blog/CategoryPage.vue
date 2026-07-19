<template>
  <q-page class="blog-page">
    <div class="blog-wrap">
      <nav class="blog-breadcrumb" aria-label="Breadcrumb">
        <router-link class="blog-breadcrumb__link" :to="{ name: 'blog-index' }">
          <q-icon name="arrow_back" size="16px" />
          All articles
        </router-link>
      </nav>

      <section class="blog-catHero" aria-labelledby="category-title">
        <div class="blog-catHero__card">
          <div class="text-overline blog-catHero__eyebrow">Category</div>
          <h1 id="category-title" class="blog-catHero__title">
            {{ category?.name || categorySlugLabel }}
          </h1>
          <p class="blog-catHero__subtitle">
            {{ category?.description || 'Posts in this category' }}
          </p>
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
          <q-btn flat label="All articles" :to="{ name: 'blog-index' }" />
        </template>
      </q-banner>

      <section
        v-else-if="displayedPosts.length > 0"
        class="blog-posts"
        aria-label="Category articles"
      >
        <div class="blog-posts__header">
          <h2 class="blog-posts__title">Articles</h2>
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
            aria-label="Category pages"
            @update:model-value="scrollToPosts"
          />
        </div>
      </section>

      <div v-else class="text-center q-pa-xl">
        <q-icon name="article" size="4em" color="grey-5" />
        <div class="text-h6 q-mt-md text-grey-5">No posts in this category</div>
        <q-btn
          outline
          color="primary"
          label="Back to Blog"
          :to="{ name: 'blog-index' }"
          class="q-mt-md"
          no-caps
        />
      </div>

      <div v-if="visibleCategories.length > 0" class="blog-categories">
        <h2 class="blog-categories__title">Other categories</h2>
        <div class="blog-categories__list">
          <router-link
            v-for="cat in visibleCategories"
            :key="cat.id"
            class="blog-catChip"
            :class="{ 'blog-catChip--active': cat.slug === route.params.slug }"
            :to="{ name: 'blog-category', params: { slug: cat.slug } }"
          >
            <span class="blog-catChip__label">{{ cat.name }}</span>
            <span
              v-if="cat.posts_count"
              class="blog-catChip__count"
            >{{ cat.posts_count }}</span>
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
import { useRoute, useRouter } from 'vue-router';
import { useMeta } from 'quasar';
import { useBlogStore } from '../../stores/blog-store';
import PostCard from '../../components/Blog/PostCard.vue';

const route = useRoute();
const router = useRouter();
const blogStore = useBlogStore();

const POSTS_PER_PAGE = 6;
const REMOVED_CATEGORY_SLUG = 'our-products';
const HIDDEN_CATEGORY_SLUGS = new Set([REMOVED_CATEGORY_SLUG]);

const currentPage = ref(1);

const category = computed(() => {
  const categorySlug = route.params.slug;
  return blogStore.categories.find((cat) => cat.slug === categorySlug) || null;
});

const categorySlugLabel = computed(() => {
  const slug = String(route.params.slug || '');
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'Category';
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

const visibleCategories = computed(() => (blogStore.categories || []).filter(
  (c) => !HIDDEN_CATEGORY_SLUGS.has(c.slug),
));

useMeta(() => ({
  title: category.value
    ? `${category.value.name} · Blog`
    : 'Blog category',
  meta: {
    description: {
      name: 'description',
      content: category.value?.description
        ? category.value.description.substring(0, 160)
        : `Browse posts in ${category.value?.name || categorySlugLabel.value}`,
    },
  },
}));

const loadPosts = async () => {
  const { slug } = route.params;
  currentPage.value = 1;
  if (slug === REMOVED_CATEGORY_SLUG) {
    await router.replace({ name: 'blog-index' });
    return;
  }
  if (!slug) return;
  try {
    await blogStore.fetchPostsByCategory(slug);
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

const scrollToPosts = () => {
  const section = document.querySelector('.blog-posts');
  if (section) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

watch(pageCount, (count) => {
  if (currentPage.value > count) {
    currentPage.value = count;
  }
});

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
.blog-page {
  background: transparent;
  color: rgba(255, 255, 255, 0.9);
}

.blog-wrap {
  max-width: 1200px;
  margin: 0 auto;
  padding: 28px 16px 56px;
}

.blog-breadcrumb {
  margin-bottom: 16px;
}

.blog-breadcrumb__link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgba(255, 255, 255, 0.6);
  text-decoration: none;
  font-size: 0.88rem;
  font-weight: 650;
  padding: 6px 4px;
  transition: color 160ms ease;
}

.blog-breadcrumb__link:hover {
  color: #ffb74d;
}

.blog-breadcrumb__link:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 3px;
  border-radius: 6px;
}

.blog-catHero {
  margin-bottom: 36px;
}

.blog-catHero__card {
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(12px);
  padding: 24px 20px 28px;
}

.blog-catHero__eyebrow {
  color: rgba(255, 255, 255, 0.55);
}

.blog-catHero__title {
  margin: 8px 0 0;
  font-weight: 950;
  letter-spacing: 0.2px;
  line-height: 1.05;
  font-size: clamp(1.8rem, 4.5vw, 2.8rem);
  background-image: linear-gradient(to bottom, #ff9800, rgba(255, 255, 255, 0.88));
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.blog-catHero__subtitle {
  margin: 14px 0 0;
  max-width: 38em;
  font-size: 1.05rem;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.72);
  padding-top: 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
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

.blog-catChip--active {
  border-color: rgba(38, 166, 154, 0.85);
  color: rgba(255, 255, 255, 0.97);
  background: rgba(38, 166, 154, 0.28);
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

  .blog-catHero {
    margin-bottom: 48px;
  }
}
</style>
