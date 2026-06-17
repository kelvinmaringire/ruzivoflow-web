<template>
  <q-page class="q-pa-md blog-surface">
    <div class="container q-mx-auto blog-shell">
      <!-- Loading State -->
      <div v-if="blogStore.loading" class="flex flex-center q-pa-xl">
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

      <!-- Post Content -->
      <article v-else-if="post">
        <div class="row items-center justify-between q-mb-md">
          <q-btn
            outline
            color="primary"
            icon="arrow_back"
            label="Back to Blog"
            no-caps
            :to="{ name: 'blog-index' }"
          />
        </div>

        <header class="post-hero q-mb-lg">
          <div class="post-hero__media" v-if="post.featured_image_url">
            <img
              :src="post.featured_image_url"
              :alt="post.title"
              class="post-hero__img"
              loading="lazy"
              decoding="async"
            />
            <div class="post-hero__scrim" />
          </div>

          <div class="post-hero__body">
            <h1 class="post-title q-mb-sm">{{ post.title }}</h1>

            <PostMeta
              :author="post.author"
              :created-at="post.created_at"
              :published-at="post.published_at"
              :category="post.category"
              :views="post.views"
              class="q-mb-sm"
            />

            <div v-if="post.tags && post.tags.length > 0" class="q-mt-sm">
              <TagList :tags="post.tags" />
            </div>

            <div
              v-if="post.excerpt"
              class="post-excerpt q-mt-md"
              v-html="post.excerpt"
            />
          </div>
        </header>

        <q-card flat bordered class="post-card q-mb-xl">
          <q-card-section>
            <div
              v-if="post.content"
              class="post-content"
              v-html="post.content"
            />
          </q-card-section>
        </q-card>

        <!-- Back Button -->
        <div class="q-mt-md">
          <q-btn
            outline
            color="primary"
            icon="arrow_back"
            label="Back to Blog"
            :to="{ name: 'blog-index' }"
            no-caps
          />
        </div>
      </article>

      <!-- Not Found -->
      <div v-else class="text-center q-pa-xl">
        <q-icon name="article" size="4em" color="grey-5" />
        <div class="text-h6 q-mt-md text-grey-7">Post not found</div>
        <q-btn
          outline
          color="primary"
          label="Back to Blog"
          :to="{ name: 'blog-index' }"
          class="q-mt-md"
        />
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { onMounted, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useMeta } from 'quasar';
import { useBlogStore } from '../../stores/blog-store';
import PostMeta from '../../components/Blog/PostMeta.vue';
import TagList from '../../components/Blog/TagList.vue';

const route = useRoute();
const blogStore = useBlogStore();

const post = computed(() => blogStore.post);

useMeta(() => ({
  title: post.value ? `${post.value.title} · Blog` : 'Blog post',
  meta: {
    description: {
      name: 'description',
      content: post.value?.excerpt
        ? post.value.excerpt.replace(/<[^>]*>/g, '').substring(0, 160)
        : 'Read this blog post on Ruzivoflow',
    },
  },
}));

const loadPost = async () => {
  const { slug } = route.params;
  if (slug) {
    try {
      await blogStore.fetchPostBySlug(slug);
    } catch (error) {
      // Error is handled by the store
    }
  }
};

watch(
  () => route.params.slug,
  () => {
    blogStore.clearPost();
    loadPost();
  },
);

onMounted(() => {
  loadPost();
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

.blog-shell {
  max-width: 1050px;
}

.post-hero {
  position: relative;
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(12px);
}

.post-hero__media {
  position: relative;
}

.post-hero__img {
  display: block;
  width: 100%;
  max-width: 100%;
  height: auto;
}

.post-hero__scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(11, 15, 23, 0.15),
    rgba(11, 15, 23, 0.85) 70%,
    rgba(11, 15, 23, 0.98)
  );
}

.post-hero__body {
  position: relative;
  padding: 18px 18px 20px;
}

@media (min-width: 600px) {
  .post-hero__body {
    padding: 22px 24px 24px;
  }
}

.post-title {
  margin: 0;
  font-weight: 950;
  letter-spacing: 0.2px;
  line-height: 1.08;
  font-size: clamp(1.85rem, 2.8vw, 3rem);
  background-image: linear-gradient(to bottom, #ff9800, rgba(255, 255, 255, 0.9));
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.post-excerpt {
  color: rgba(255, 255, 255, 0.74);
  font-size: 1.05rem;
  line-height: 1.7;
}

.post-card {
  border-radius: 18px;
  border-color: rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(12px);
}

.post-content {
  line-height: 1.8;
  font-size: 1.02rem;
  color: rgba(255, 255, 255, 0.84);
}

.post-content :deep(h1),
.post-content :deep(h2),
.post-content :deep(h3),
.post-content :deep(h4),
.post-content :deep(h5),
.post-content :deep(h6) {
  margin-top: 1.5em;
  margin-bottom: 0.5em;
  font-weight: 850;
  letter-spacing: 0.2px;
  line-height: 1.25;
  color: rgba(255, 255, 255, 0.92);
}

.post-content :deep(p) {
  margin-bottom: 1em;
}

.post-content :deep(a) {
  color: rgba(255, 152, 0, 0.98);
  text-decoration: none;
  border-bottom: 1px solid rgba(255, 152, 0, 0.35);
}

.post-content :deep(a:hover) {
  border-bottom-color: rgba(255, 152, 0, 0.9);
}

.post-content :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 12px;
  margin: 1em 0;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
}

.post-content :deep(ul),
.post-content :deep(ol) {
  margin-bottom: 1em;
  padding-left: 2em;
}

.post-content :deep(blockquote) {
  border-left: 4px solid rgba(255, 152, 0, 0.8);
  background: rgba(255, 152, 0, 0.08);
  border-radius: 12px;
  padding-left: 1em;
  margin: 1em 0;
  font-style: italic;
  color: rgba(255, 255, 255, 0.78);
  padding: 14px 14px;
}

.post-content :deep(code) {
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 0.18em 0.45em;
  border-radius: 8px;
  font-size: 0.92em;
  color: rgba(255, 255, 255, 0.86);
}

.post-content :deep(pre) {
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.09);
  padding: 14px 16px;
  border-radius: 12px;
  overflow-x: auto;
  margin: 1em 0;
}

.post-content :deep(pre code) {
  background-color: transparent;
  padding: 0;
  border: 0;
}
</style>
