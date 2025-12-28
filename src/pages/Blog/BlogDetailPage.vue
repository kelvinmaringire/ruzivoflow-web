<template>
  <q-page class="q-pa-md">
    <div class="container q-mx-auto" style="max-width: 900px">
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
        <!-- Featured Image -->
        <q-img
          v-if="post.featured_image_url"
          :src="post.featured_image_url"
          :alt="post.title"
          class="q-mb-lg"
          style="max-height: 500px"
          loading="lazy"
        />

        <!-- Post Header -->
        <div class="q-mb-lg">
          <h1 class="text-h3 q-mb-md">{{ post.title }}</h1>
          <PostMeta
            :author="post.author"
            :created-at="post.created_at"
            :published-at="post.published_at"
            :category="post.category"
            :views="post.views"
          />
        </div>

        <!-- Tags -->
        <div v-if="post.tags && post.tags.length > 0" class="q-mb-lg">
          <TagList :tags="post.tags" />
        </div>

        <!-- Excerpt -->
        <div
          v-if="post.excerpt"
          class="text-h6 text-grey-7 q-mb-lg"
          v-html="post.excerpt"
        />

        <!-- Content -->
        <div
          v-if="post.content"
          class="post-content q-mb-xl"
          v-html="processedContent"
        />

        <!-- Back Button -->
        <div class="q-mt-xl">
          <q-btn
            outline
            color="primary"
            icon="arrow_back"
            label="Back to Blog"
            :to="{ name: 'blog-index' }"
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
import { useBlogStore } from '../../stores/blog-store';
import PostMeta from '../../components/Blog/PostMeta.vue';
import TagList from '../../components/Blog/TagList.vue';
import { useMeta } from 'quasar';

const route = useRoute();
const blogStore = useBlogStore();

const post = computed(() => blogStore.post);

// Check if post contains YouTube content
const hasYouTubeContent = computed(() => {
  if (!post.value?.content) return false;
  const content = post.value.content.toLowerCase();
  return content.includes('youtube.com') || content.includes('youtu.be');
});

// Helper function to extract YouTube video ID from URL
const getYouTubeVideoId = (url) => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\s?#]+)/i,
    /youtube\.com\/.*[?&]v=([^&\s?#]+)/i,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
};

// Helper function to convert YouTube URL to embed iframe
const convertYouTubeUrlToEmbed = (url) => {
  const videoId = getYouTubeVideoId(url);
  if (!videoId) return url;

  const embedUrl = `https://www.youtube.com/embed/${videoId}`;
  return `<div class="youtube-embed-wrapper"><iframe src="${embedUrl}" frameborder="0" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`;
};

// Process content to ensure YouTube iframes are properly formatted
const processedContent = computed(() => {
  if (!post.value?.content) return '';

  let content = post.value.content;

  // Check if content already has YouTube iframes wrapped
  if (content.includes('youtube-embed-wrapper')) {
    return content;
  }

  // First, convert plain YouTube URLs to embed iframes
  // Handle YouTube URLs in anchor tags: <a href="...youtube...">...</a>
  content = content.replace(
    /<a([^>]*href=["']([^"']*(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)[^"']*)["'][^>]*)>([^<]*)<\/a>/gi,
    (match, attrs, url, linkText) => {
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
  content = content.replace(youtubeUrlPattern, (match, videoId) => {
    // Check if this URL is already inside an iframe or anchor tag
    const matchIndex = content.indexOf(match);
    const beforeMatch = content.substring(0, matchIndex);
    const afterMatch = content.substring(matchIndex + match.length);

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
    (match, attrs, src) => {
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
    (match, attrs, src) => {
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
  const slug = route.params.slug;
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
.container {
  width: 100%;
}

.post-content {
  line-height: 1.8;
}

.post-content :deep(h1),
.post-content :deep(h2),
.post-content :deep(h3),
.post-content :deep(h4),
.post-content :deep(h5),
.post-content :deep(h6) {
  margin-top: 1.5em;
  margin-bottom: 0.5em;
  font-weight: 600;
}

.post-content :deep(p) {
  margin-bottom: 1em;
}

.post-content :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  margin: 1em 0;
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
  border-left: 4px solid #1976d2;
  padding-left: 1em;
  margin: 1em 0;
  font-style: italic;
  color: #666;
}

.post-content :deep(code) {
  background-color: #f5f5f5;
  padding: 0.2em 0.4em;
  border-radius: 3px;
  font-size: 0.9em;
}

.post-content :deep(pre) {
  background-color: #f5f5f5;
  padding: 1em;
  border-radius: 4px;
  overflow-x: auto;
  margin: 1em 0;
}

.post-content :deep(pre code) {
  background-color: transparent;
  padding: 0;
}
</style>
