<template>
  <section v-if="section" class="ai lp-section">
    <div class="lp-wrap">
      <div class="ai__card" :class="{ 'ai__card--no-art': !artSrc }" v-reveal>
        <div class="ai__copy">
          <SectionHeading
            :eyebrow="section.eyebrow"
            :title="section.title"
            :subtitle="section.subtitle"
            :center="false"
          />

          <div class="ai__features">
            <component
              :is="feature.linkHref ? 'router-link' : 'div'"
              v-for="(feature, index) in section.items"
              :key="feature.title"
              class="ai__feature"
              :class="{ 'ai__feature--link': feature.linkHref }"
              v-bind="feature.linkHref ? { to: feature.linkHref } : {}"
              v-reveal="{ delay: index * 80 }"
            >
              <div class="ai__feature-icon">
                <q-icon :name="feature.icon" size="26px" />
              </div>
              <h3 class="ai__feature-title">{{ feature.title }}</h3>
              <p class="ai__feature-desc">{{ feature.description }}</p>
              <span v-if="feature.linkHref && feature.linkLabel" class="ai__feature-link">
                {{ feature.linkLabel }}
                <q-icon name="arrow_forward" size="16px" />
              </span>
            </component>
          </div>
        </div>

        <img
          v-if="artSrc"
          :src="artSrc"
          alt=""
          aria-hidden="true"
          class="ai__art"
          loading="lazy"
        />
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

defineOptions({ name: 'AiSection' });

const homePageStore = useHomePageStore();
const { aiSection: section } = storeToRefs(homePageStore);

// Artwork is optional: the section shows one only once an editor picks it.
const artSrc = computed(() => getImageUrl(section.value?.image));
</script>

<style scoped>
.ai__card {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  align-items: center;
  gap: 28px;
  padding: 40px 28px;
  border-radius: 24px;
  overflow: hidden;
  background:
    radial-gradient(720px 360px at 15% 0%, rgba(255, 152, 0, 0.16), transparent 58%),
    radial-gradient(560px 320px at 90% 100%, rgba(0, 188, 212, 0.1), transparent 55%),
    rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.ai__features {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
  margin-top: 24px;
}

.ai__feature {
  display: block;
  padding: 20px 18px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: inherit;
  text-decoration: none;
  transition: transform 220ms ease, border-color 220ms ease, background 220ms ease;
}

.ai__feature--link:hover {
  transform: translateY(-4px);
  border-color: rgba(255, 152, 0, 0.35);
  background: rgba(255, 255, 255, 0.06);
}

.ai__feature-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 13px;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.25);
  margin-bottom: 14px;
}

.ai__feature-title {
  margin: 0 0 8px;
  font-size: 1.05rem;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.94);
}

.ai__feature-desc {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.62);
}

.ai__feature-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  font-size: 0.86rem;
  font-weight: 800;
  color: #ff9800;
}

.ai__art {
  width: min(280px, 70vw);
  margin: 0 auto;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.35));
  animation: ai-float 3s ease-in-out infinite alternate-reverse both;
}

@keyframes ai-float {
  0% {
    transform: translateY(6px);
  }
  100% {
    transform: translateY(-6px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ai__art {
    animation: none;
  }
}

@media (min-width: 720px) {
  .ai__features {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 900px) {
  .ai__card {
    grid-template-columns: 1.35fr 0.65fr;
    padding: 48px 40px;
  }

  .ai__card--no-art {
    grid-template-columns: 1fr;
  }

  .ai__art {
    width: 100%;
    margin: 0;
  }
}
</style>
