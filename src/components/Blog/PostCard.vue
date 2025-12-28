<template>
  <q-card
    v-if="post"
    class="post-card q-mb-md"
    flat
    bordered
  >
    <q-img
      v-if="post.featured_image_url"
      :src="post.featured_image_url"
      :alt="post.title"
      class="post-card-image"
      style="height: 250px"
      loading="lazy"
    >
      <div class="absolute-bottom">
        <router-link
          :to="{ name: 'blog-post', params: { slug: post.slug } }"
          class="post-title-link"
        >
          <div class="text-h6 text-white q-pa-md">
            {{ post.title }}
          </div>
        </router-link>
      </div>
    </q-img>

    <q-card-section v-else>
      <router-link
        :to="{ name: 'blog-post', params: { slug: post.slug } }"
        class="post-title-link"
      >
        <div class="text-h6 q-mb-sm">
          {{ post.title }}
        </div>
      </router-link>
    </q-card-section>

    <q-card-section v-if="post.excerpt" class="q-pt-md">
      <div class="text-body2 text-grey-5" v-html="post.excerpt"></div>
    </q-card-section>

    <q-card-section>
      <PostMeta
        :author="post.author"
        :created-at="post.created_at"
        :published-at="post.published_at"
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
  transition: transform 0.2s, box-shadow 0.2s;
}

.post-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.post-card-image {
  object-fit: cover;
}

.post-title-link {
  text-decoration: none;
  color: inherit;
  display: block;
}

.post-title-link:hover {
  text-decoration: none;
}
</style>
