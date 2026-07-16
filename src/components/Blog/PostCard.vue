<template>
  <q-card
    v-if="post"
    class="post-card"
    flat
    bordered
  >
    <router-link
      :to="{ name: 'blog-post', params: { slug: post.slug } }"
      class="post-card__mediaLink"
    >
      <img
        v-if="post.featured_image_url"
        :src="post.featured_image_url"
        :alt="post.title"
        class="post-card__img"
        loading="lazy"
        decoding="async"
      />
      <div v-else class="post-card__imgFallback">
        <q-icon name="article" size="36px" color="grey-6" />
      </div>
    </router-link>

    <q-card-section class="q-pb-none">
      <router-link
        :to="{ name: 'blog-post', params: { slug: post.slug } }"
        class="post-card__titleLink"
      >
        <div class="post-card__title">
          {{ post.title }}
        </div>
      </router-link>
    </q-card-section>

    <q-card-section v-if="post.excerpt" class="q-pt-sm q-pb-none">
      <div class="post-card__excerpt" v-html="post.excerpt"></div>
    </q-card-section>

    <q-card-section>
      <PostMeta
        :author="post.author"
        :created-at="post.created_at"
        :published-at="post.published_at"
        :updated-at="post.updated_at"
        :category="post.category"
        :views="post.views"
      />
    </q-card-section>

    <q-card-section v-if="post.tags && post.tags.length > 0">
      <TagList :tags="post.tags" />
    </q-card-section>

    <q-card-actions>
      <q-btn
        flat
        color="primary"
        :to="{ name: 'blog-post', params: { slug: post.slug } }"
        label="Read More"
        icon-right="arrow_forward"
      />
    </q-card-actions>
  </q-card>
</template>

<script setup>
import PostMeta from './PostMeta.vue';
import TagList from './TagList.vue';

defineProps({
  post: {
    type: Object,
    required: true,
  },
});
</script>

<style scoped>
.post-card {
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.02);
  height: 100%;
  display: flex;
  flex-direction: column;
  transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
  will-change: transform;
}

.post-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.22);
}

.post-card__mediaLink {
  display: block;
  text-decoration: none;
  color: inherit;
}

.post-card__img {
  display: block;
  width: 100%;
  max-width: 100%;
  height: auto;
  object-fit: contain;
  vertical-align: top;
  border-top-left-radius: 18px;
  border-top-right-radius: 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.post-card__imgFallback {
  min-height: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.04);
  border-top-left-radius: 18px;
  border-top-right-radius: 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.post-card__titleLink {
  text-decoration: none;
  color: inherit;
  display: block;
}

.post-card__title {
  font-weight: 850;
  letter-spacing: 0.1px;
  line-height: 1.25;
  font-size: 1.05rem;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.post-card__excerpt {
  color: rgba(255, 255, 255, 0.68);
  line-height: 1.6;
  font-size: 0.95rem;
  word-break: break-word;
}

.post-card__titleLink:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 4px;
  border-radius: 12px;
}

.post-card :deep(.q-card__actions) {
  margin-top: auto;
  padding-top: 6px;
}

@media (hover: none) {
  .post-card:hover {
    transform: none;
    box-shadow: none;
  }
}
</style>
