<template>
  <section v-if="showcase" class="showcase lp-section">
    <div class="lp-wrap showcase__grid" :class="{ 'showcase__grid--no-art': !imgSrc }">
      <div class="showcase__copy" v-reveal>
        <SectionHeading
          :eyebrow="showcase.eyebrow"
          :title="showcase.title"
          :subtitle="showcase.description"
          :center="false"
        />

        <ul class="showcase__bullets">
          <li v-for="bullet in showcase.bullets" :key="bullet">
            <q-icon v-if="showcase.bulletIcon" :name="showcase.bulletIcon" size="18px" />
            <span>{{ bullet }}</span>
          </li>
        </ul>
      </div>

      <div v-if="imgSrc" class="showcase__visual" v-reveal="{ delay: 100 }">
        <div class="showcase__frame">
          <div class="showcase__frame-bar">
            <span /><span /><span />
          </div>
          <img
            :src="imgSrc"
            :alt="showcase.imageAlt"
            class="showcase__img"
            loading="lazy"
          />
        </div>
        <div v-if="showcase.badgeLabel" class="showcase__badge">
          <span class="showcase__badge-dot" />
          {{ showcase.badgeLabel }}
        </div>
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

defineOptions({ name: 'ShowcaseSection' });

const homePageStore = useHomePageStore();
const { showcase } = storeToRefs(homePageStore);

// The framed screenshot — and the badge pinned to it — appear only once an
// editor picks an image.
const imgSrc = computed(() => getImageUrl(showcase.value?.image));
</script>

<style scoped>
.showcase__grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 32px;
  align-items: center;
}

.showcase__bullets {
  list-style: none;
  margin: 22px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.showcase__bullets li {
  display: flex;
  align-items: center;
  gap: 10px;
  color: rgba(255, 255, 255, 0.78);
  font-size: 0.95rem;
}

.showcase__bullets .q-icon {
  color: #ff9800;
  flex-shrink: 0;
}

.showcase__visual {
  position: relative;
}

.showcase__frame {
  border-radius: 16px;
  overflow: hidden;
  background: #0b0e14;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 152, 0, 0.06);
  transition: transform 320ms ease, box-shadow 320ms ease;
}

.showcase__visual:hover .showcase__frame {
  transform: translateY(-6px);
  box-shadow: 0 32px 70px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 152, 0, 0.18);
}

.showcase__frame-bar {
  display: flex;
  gap: 6px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.04);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.showcase__frame-bar span {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
}

.showcase__frame-bar span:first-child {
  background: #ff5f57;
}

.showcase__frame-bar span:nth-child(2) {
  background: #febc2e;
}

.showcase__frame-bar span:nth-child(3) {
  background: #28c840;
}

.showcase__img {
  display: block;
  width: 100%;
  height: auto;
}

.showcase__badge {
  position: absolute;
  top: -14px;
  right: 18px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(13, 13, 13, 0.9);
  border: 1px solid rgba(255, 152, 0, 0.35);
  color: rgba(255, 255, 255, 0.88);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.4);
}

.showcase__badge-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #28c840;
  box-shadow: 0 0 0 0 rgba(40, 200, 64, 0.6);
  animation: pulse-dot 2s ease-out infinite;
}

@keyframes pulse-dot {
  0% {
    box-shadow: 0 0 0 0 rgba(40, 200, 64, 0.55);
  }
  70% {
    box-shadow: 0 0 0 8px rgba(40, 200, 64, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(40, 200, 64, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .showcase__badge-dot {
    animation: none;
  }
}

@media (min-width: 960px) {
  .showcase__grid {
    grid-template-columns: 0.85fr 1.15fr;
    gap: 56px;
  }

  .showcase__grid--no-art {
    grid-template-columns: 1fr;
  }
}
</style>
