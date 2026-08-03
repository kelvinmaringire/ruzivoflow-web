<template>
  <section v-if="section" class="capabilities lp-section">
    <div class="lp-wrap capabilities__grid" :class="{ 'capabilities__grid--no-art': !artSrc }">
      <img
        v-if="artSrc"
        :src="artSrc"
        alt=""
        aria-hidden="true"
        class="capabilities__art"
        loading="lazy"
        v-reveal
      />

      <div class="capabilities__content">
        <SectionHeading
          :eyebrow="section.eyebrow"
          :title="section.title"
          :subtitle="section.subtitle"
          :center="false"
        />

        <ul class="capabilities__list">
          <li
            v-for="(capability, index) in section.items"
            :key="capability.title"
            class="capabilities__item"
            v-reveal="{ delay: index * 60 }"
          >
            <span class="capabilities__icon">
              <q-icon :name="capability.icon" size="20px" />
            </span>
            <span class="capabilities__text">
              <strong>{{ capability.title }}</strong>
              <span>{{ capability.description }}</span>
            </span>
          </li>
        </ul>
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

defineOptions({ name: 'CapabilitiesSection' });

const homePageStore = useHomePageStore();
const { capabilitiesSection: section } = storeToRefs(homePageStore);

// Artwork is optional: the section shows one only once an editor picks it.
const artSrc = computed(() => getImageUrl(section.value?.image));
</script>

<style scoped>
.capabilities {
  background: radial-gradient(640px 320px at 12% 20%, rgba(255, 152, 0, 0.06), transparent 60%);
}

.capabilities__grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 32px;
  align-items: center;
}

.capabilities__art {
  width: min(420px, 82vw);
  margin: 0 auto;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.35));
}

.capabilities__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.capabilities__item {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
  transition: border-color 200ms ease, background 200ms ease, transform 200ms ease;
}

.capabilities__item:hover {
  border-color: rgba(255, 152, 0, 0.3);
  background: rgba(255, 255, 255, 0.05);
  transform: translateX(4px);
}

.capabilities__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 12px;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
}

.capabilities__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: rgba(255, 255, 255, 0.62);
  font-size: 0.92rem;
  line-height: 1.5;
}

.capabilities__text strong {
  color: rgba(255, 255, 255, 0.92);
  font-size: 0.98rem;
  font-weight: 750;
}

@media (min-width: 900px) {
  .capabilities__grid {
    grid-template-columns: 0.85fr 1.15fr;
    gap: 48px;
  }

  .capabilities__grid--no-art {
    grid-template-columns: 1fr;
  }

  .capabilities__art {
    width: 100%;
    margin: 0;
  }
}
</style>
