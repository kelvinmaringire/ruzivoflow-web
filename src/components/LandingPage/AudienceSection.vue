<template>
  <section v-if="section" class="audience lp-section">
    <div class="lp-wrap">
      <div class="audience__intro" :class="{ 'audience__intro--no-art': !artSrc }">
        <SectionHeading
          :eyebrow="section.eyebrow"
          :title="section.title"
          :subtitle="section.subtitle"
          :center="false"
        />
        <img
          v-if="artSrc"
          :src="artSrc"
          alt=""
          aria-hidden="true"
          class="audience__art"
          loading="lazy"
          v-reveal="{ delay: 80 }"
        />
      </div>

      <div class="audience__grid">
        <article
          v-for="(audience, index) in section.items"
          :key="audience.title"
          class="audience__card"
          v-reveal="{ delay: index * 70 }"
        >
          <div class="audience__icon">
            <q-icon :name="audience.icon" size="28px" />
          </div>
          <h3 class="audience__title">{{ audience.title }}</h3>
          <p class="audience__desc">{{ audience.description }}</p>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useHomePageStore } from '../../stores/homepage-store';
import { getImageUrl } from '../../utils/imageUtils';
import SectionHeading from './SectionHeading.vue';

defineOptions({ name: 'AudienceSection' });

const homePageStore = useHomePageStore();
const { audienceSection: section } = storeToRefs(homePageStore);

// Artwork is optional: the section shows one only once an editor picks it.
const artSrc = computed(() => getImageUrl(section.value?.image));
</script>

<style scoped>
.audience__intro {
  display: grid;
  grid-template-columns: 1fr;
  align-items: center;
  gap: 24px;
  margin-bottom: 32px;
}

.audience__art {
  width: min(320px, 70vw);
  margin: 0 auto;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.35));
}

.audience__grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 18px;
}

.audience__card {
  padding: 26px 22px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: transform 220ms ease, border-color 220ms ease, background 220ms ease;
}

.audience__card:hover {
  transform: translateY(-6px);
  border-color: rgba(255, 152, 0, 0.35);
  background: rgba(255, 255, 255, 0.06);
}

.audience__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 14px;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.25);
  margin-bottom: 16px;
  transition: transform 220ms ease;
}

.audience__card:hover .audience__icon {
  transform: scale(1.08) rotate(-4deg);
}

.audience__title {
  margin: 0 0 8px;
  font-size: 1.1rem;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.94);
}

.audience__desc {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.62);
}

@media (min-width: 700px) {
  .audience__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 900px) {
  .audience__intro {
    grid-template-columns: 1.1fr 0.9fr;
  }

  .audience__intro--no-art {
    grid-template-columns: 1fr;
  }

  .audience__art {
    width: 100%;
    margin: 0;
  }

  .audience__grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
