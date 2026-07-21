<template>
  <article v-if="post" class="post-card">
    <router-link
      :to="{ name: 'blog-post', params: { slug: post.slug } }"
      class="post-card__mediaLink"
      tabindex="-1"
      aria-hidden="true"
    >
      <PostImageFrame
        :src="post.featured_image_url"
        :alt="post.title"
        aspect-ratio="16/10"
      />
    </router-link>

    <div class="post-card__body">
      <PostMeta
        :author="post.author"
        :created-at="post.created_at"
        :published-at="post.published_at"
        :category="post.category"
        class="post-card__meta"
      />

      <router-link
        :to="{ name: 'blog-post', params: { slug: post.slug } }"
        class="post-card__titleLink"
      >
        <h3 class="post-card__title">{{ post.title }}</h3>
      </router-link>

      <div v-if="excerpt" class="post-card__excerpt">{{ excerpt }}</div>

      <TagList
        v-if="post.tags && post.tags.length > 0"
        :tags="post.tags"
        :max="3"
        class="post-card__tags"
      />

      <router-link
        :to="{ name: 'blog-post', params: { slug: post.slug } }"
        class="post-card__cta"
      >
        Read article
        <q-icon name="arrow_forward" size="16px" />
      </router-link>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import { htmlToExcerpt } from 'src/utils/textUtils';
import PostImageFrame from './PostImageFrame.vue';
import PostMeta from './PostMeta.vue';
import TagList from './TagList.vue';

const props = defineProps({
  post: {
    type: Object,
    required: true,
  },
});

const excerpt = computed(() => htmlToExcerpt(props.post?.content, 140));
</script>

<style scoped>
.post-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(10px);
  overflow: hidden;
  transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
}

.post-card:hover {
  transform: translateY(-3px);
  border-color: rgba(255, 255, 255, 0.14);
  box-shadow: 0 18px 40px rgba(2, 6, 23, 0.35);
}

.post-card__mediaLink {
  display: block;
}

.post-card__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px 18px 16px;
  flex: 1;
}

.post-card__titleLink {
  text-decoration: none;
  color: inherit;
  display: block;
}

.post-card__title {
  margin: 0;
  font-weight: 800;
  letter-spacing: 0.1px;
  line-height: 1.3;
  font-size: 1.06rem;
  color: rgba(255, 255, 255, 0.94);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.post-card__titleLink:hover .post-card__title {
  color: #ffb74d;
}

.post-card__titleLink:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 4px;
  border-radius: 8px;
}

.post-card__excerpt {
  color: rgba(255, 255, 255, 0.6);
  line-height: 1.6;
  font-size: 0.9rem;
  word-break: break-word;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.post-card__tags {
  margin-top: 2px;
}

.post-card__cta {
  margin-top: auto;
  padding-top: 8px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  text-decoration: none;
  color: rgba(255, 183, 77, 0.95);
  font-size: 0.86rem;
  font-weight: 700;
  transition: gap 160ms ease, color 160ms ease;
}

.post-card__cta:hover {
  gap: 10px;
  color: #ffb74d;
}

.post-card__cta:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 3px;
  border-radius: 6px;
}

@media (hover: none) {
  .post-card:hover {
    transform: none;
    box-shadow: none;
  }
}
</style>
