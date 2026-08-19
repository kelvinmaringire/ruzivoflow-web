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
        <nav class="blog-breadcrumb" aria-label="Breadcrumb">
          <router-link class="blog-breadcrumb__link" :to="{ name: 'blog-index' }">
            <q-icon name="arrow_back" size="16px" />
            Blog
          </router-link>
          <template v-if="post.category">
            <q-icon name="chevron_right" size="16px" class="blog-breadcrumb__sep" />
            <router-link
              class="blog-breadcrumb__link"
              :to="{ name: 'blog-category', params: { slug: post.category.slug } }"
            >
              {{ post.category.name }}
            </router-link>
          </template>
        </nav>

        <header class="post-hero q-mb-lg">
          <div class="post-hero__media" v-if="post.featured_image_url">
            <PostImageFrame
              :src="post.featured_image_url"
              :alt="post.title"
              aspect-ratio="21/9"
              loading="eager"
            />
          </div>

          <div class="post-hero__body">
            <h1 class="post-title q-mb-md">{{ post.title }}</h1>

            <PostMeta
              :author="post.author"
              :created-at="post.created_at"
              :published-at="post.published_at"
              :category="post.category"
              :views="post.views"
              class="q-mb-sm"
            />

            <div v-if="post.tags && post.tags.length > 0" class="q-mt-md">
              <TagList :tags="post.tags" />
            </div>
          </div>
        </header>

        <div class="post-content-card q-mb-xl">
          <div
            v-if="postHtml"
            class="post-content"
            v-html="postHtml"
          />
        </div>

        <!-- Back Button -->
        <div class="q-mt-md text-center">
          <q-btn
            outline
            color="primary"
            icon="arrow_back"
            label="Back to Blog"
            :to="{ name: 'blog-index' }"
            no-caps
            rounded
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
import PostImageFrame from '../../components/Blog/PostImageFrame.vue';
import PostMeta from '../../components/Blog/PostMeta.vue';
import TagList from '../../components/Blog/TagList.vue';
import { htmlToExcerpt } from '../../utils/textUtils';

const route = useRoute();
const blogStore = useBlogStore();

const post = computed(() => blogStore.post);
// The API expands Wagtail's stored rich text (embeds, internal links) into
// browser-ready HTML as `content_html`; `content` is the raw fallback for
// responses that predate it.
const postHtml = computed(() => post.value?.content_html || post.value?.content || '');
const excerpt = computed(() => htmlToExcerpt(post.value?.content, 200));

const autoKeywords = computed(() => {
  if (!post.value) return 'Ruzivoflow blog';
  const terms = [
    'Ruzivoflow blog',
    post.value.category?.name,
    ...(post.value.tags || []).map((tag) => tag.name),
  ].filter(Boolean);
  return terms.join(', ');
});

const metaDescription = computed(() => (
  post.value?.meta_description || excerpt.value || 'Read this blog post on Ruzivoflow'
));

const metaKeywords = computed(() => post.value?.meta_keywords || autoKeywords.value);

useMeta(() => ({
  title: post.value ? `${post.value.title} · Blog` : 'Blog post',
  meta: {
    description: {
      name: 'description',
      content: metaDescription.value,
    },
    keywords: {
      name: 'keywords',
      content: metaKeywords.value,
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
  max-width: 900px;
}

.blog-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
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

.blog-breadcrumb__sep {
  color: rgba(255, 255, 255, 0.3);
}

.post-hero {
  position: relative;
  border-radius: 20px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(12px);
}

.post-hero__media {
  position: relative;
  width: 100%;
}

.post-hero__body {
  position: relative;
  padding: 20px 18px 24px;
}

@media (min-width: 600px) {
  .post-hero__body {
    padding: 28px 32px 32px;
  }
}

.post-title {
  margin: 0;
  font-weight: 950;
  letter-spacing: 0.2px;
  line-height: 1.1;
  font-size: clamp(1.7rem, 2.6vw, 2.6rem);
  background-image: linear-gradient(to bottom, #ff9800, rgba(255, 255, 255, 0.9));
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.post-content-card {
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(12px);
  padding: 22px 18px;
}

@media (min-width: 600px) {
  .post-content-card {
    padding: 32px 40px;
  }
}

.post-content {
  line-height: 1.8;
  font-size: 1.05rem;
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
  display: block;
  max-width: 100%;
  height: auto;
  border-radius: 12px;
  margin: 1em auto;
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

/*
 * Wagtail bakes the oEmbed provider's own pixel dimensions into the iframe
 * (YouTube hands back a 200x113 thumbnail-sized player), so the embed has to
 * be re-sized here or the video shows up as a postage stamp.
 */
.post-content :deep(iframe) {
  display: block;
  width: 100%;
  max-width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  border: 0;
  border-radius: 12px;
  margin: 1.5em auto;
  background: rgba(0, 0, 0, 0.4);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
}
</style>
