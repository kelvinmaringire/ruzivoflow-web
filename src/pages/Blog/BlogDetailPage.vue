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
              v-html="processedContent"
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

// Helper function to extract YouTube video ID from URL
const getYouTubeVideoId = (url) => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\s?#]+)/i,
    /youtube\.com\/.*[?&]v=([^&\s?#]+)/i,
  ];

  const match = patterns
    .map((pattern) => url.match(pattern))
    .find((m) => m && m[1]);
  if (match && match[1]) return match[1];
  return null;
};

// Process content to ensure YouTube iframes are properly formatted
const processedContent = computed(() => {
  if (!post.value?.content) return '';

  let { content } = post.value;

  // Check if content already has YouTube iframes wrapped
  if (content.includes('youtube-embed-wrapper')) {
    return content;
  }

  // First, convert plain YouTube URLs to embed iframes
  // Handle oEmbed tags (common from WYSIWYG editors like CKEditor):
  // <oembed url="https://www.youtube.com/watch?v=..."></oembed>
  content = content.replace(
    /<oembed[^>]*\surl=["']([^"']*(?:youtube\.com|youtu\.be)[^"']*)["'][^>]*>\s*<\/oembed>/gi,
    (match, url) => {
      const videoId = getYouTubeVideoId(url);
      if (videoId) {
        const embedUrl = `https://www.youtube.com/embed/${videoId}`;
        return `<div class="youtube-embed-wrapper"><iframe src="${embedUrl}" frameborder="0" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`;
      }
      return match;
    },
  );

  // Handle YouTube URLs in anchor tags: <a href="...youtube...">...</a>
  content = content.replace(
    /<a([^>]*href=["']([^"']*(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)[^"']*)["'][^>]*)>([^<]*)<\/a>/gi,
    (match, attrs, url) => {
      const videoId = getYouTubeVideoId(url);
      if (videoId) {
        const embedUrl = `https://www.youtube.com/embed/${videoId}`;
        return `<div class="youtube-embed-wrapper"><iframe src="${embedUrl}" frameborder="0" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`;
      }
      return match;
    },
  );

  // Handle standalone YouTube URLs (not in tags)
  const youtubeUrlPattern = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([^&\s?#<"'>]+)/gi;
  content = content.replace(youtubeUrlPattern, (match, videoId, offset, fullString) => {
    // Check if this URL is already inside an iframe or anchor tag.
    // Use the provided offset (content may contain repeated URLs).
    const safeOffset = typeof offset === 'number' ? offset : fullString.indexOf(match);
    const beforeMatch = fullString.substring(0, safeOffset);
    const afterMatch = fullString.substring(safeOffset + match.length);

    // Skip if already inside an iframe
    if (beforeMatch.includes('<iframe') && afterMatch.includes('</iframe>')) {
      return match;
    }
    // Skip if already inside an anchor tag (should be handled above, but double-check)
    if (beforeMatch.includes('<a') && afterMatch.includes('</a>')) {
      return match;
    }
    // Skip if already wrapped
    if (beforeMatch.includes('youtube-embed-wrapper')) {
      return match;
    }

    const embedUrl = `https://www.youtube.com/embed/${videoId}`;
    return `<div class="youtube-embed-wrapper"><iframe src="${embedUrl}" frameborder="0" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`;
  });

  // Match YouTube iframes - handle both formats
  // Format 1: <iframe ...></iframe>
  content = content.replace(
    /<iframe([^>]*src=["']([^"']*(?:youtube\.com|youtu\.be)[^"']*)["'][^>]*)>[\s\S]*?<\/iframe>/gi,
    (match, attrs) => {
      // Skip if already wrapped
      if (match.includes('youtube-embed-wrapper')) {
        return match;
      }
      // Ensure necessary attributes exist
      let newAttrs = attrs;
      if (!newAttrs.includes('allowfullscreen') && !newAttrs.includes('allow=')) {
        newAttrs += ' allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"';
      }
      if (!newAttrs.includes('frameborder')) {
        newAttrs += ' frameborder="0"';
      }
      return `<div class="youtube-embed-wrapper"><iframe${newAttrs}></iframe></div>`;
    },
  );

  // Format 2: <iframe ... />
  content = content.replace(
    /<iframe([^>]*src=["']([^"']*(?:youtube\.com|youtu\.be)[^"']*)["'][^>]*)\s*\/>/gi,
    (match, attrs) => {
      // Skip if already wrapped
      if (match.includes('youtube-embed-wrapper')) {
        return match;
      }
      // Ensure necessary attributes exist
      let newAttrs = attrs;
      if (!newAttrs.includes('allowfullscreen') && !newAttrs.includes('allow=')) {
        newAttrs += ' allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"';
      }
      if (!newAttrs.includes('frameborder')) {
        newAttrs += ' frameborder="0"';
      }
      return `<div class="youtube-embed-wrapper"><iframe${newAttrs}></iframe></div>`;
    },
  );

  return content;
});

useMeta(() => ({
  title: post.value ? `${post.value.title} | Blog | Ruzivoflow` : 'Blog Post | Ruzivoflow',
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

.post-content :deep(iframe) {
  max-width: 100%;
  width: 100%;
  min-height: 400px;
  height: 450px;
  border-radius: 4px;
  margin: 1em 0;
  display: block;
  border: 0;
}

/* Handle YouTube embeds specifically */
.post-content :deep(iframe[src*="youtube.com"]),
.post-content :deep(iframe[src*="youtu.be"]) {
  aspect-ratio: 16 / 9;
  height: auto;
  min-height: 315px;
}

/* Handle responsive embed wrappers */
.post-content :deep(.embed-responsive),
.post-content :deep(.youtube-embed),
.post-content :deep([data-youtube]),
.post-content :deep(.embed-container),
.post-content :deep(.youtube-embed-wrapper) {
  position: relative;
  padding-bottom: 56.25%; /* 16:9 aspect ratio */
  height: 0;
  overflow: hidden;
  max-width: 100%;
  margin: 1em 0;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.post-content :deep(.embed-responsive iframe),
.post-content :deep(.youtube-embed iframe),
.post-content :deep([data-youtube] iframe),
.post-content :deep(.embed-container iframe),
.post-content :deep(.youtube-embed-wrapper iframe) {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border: 0;
  min-height: auto;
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
