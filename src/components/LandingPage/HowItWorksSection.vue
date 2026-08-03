<template>
  <section v-if="section" class="how lp-section">
    <div class="lp-wrap">
      <SectionHeading
        :eyebrow="section.eyebrow"
        :title="section.title"
        :subtitle="section.subtitle"
      />

      <div class="how__body">
        <img
          v-if="artSrc"
          :src="artSrc"
          alt=""
          aria-hidden="true"
          class="how__art"
          loading="lazy"
          v-reveal
        />

        <ol class="how__steps">
          <li
            v-for="(step, index) in section.items"
            :key="step.title"
            class="how__step"
            v-reveal="{ delay: index * 90 }"
          >
            <div class="how__marker">
              <q-icon :name="step.icon" size="22px" />
              <span class="how__index">{{ index + 1 }}</span>
            </div>
            <div class="how__copy">
              <h3 class="how__title">{{ step.title }}</h3>
              <p class="how__desc">{{ step.description }}</p>
            </div>
            <q-icon
              v-if="index < section.items.length - 1"
              name="arrow_downward"
              size="20px"
              class="how__connector how__connector--vertical"
            />
            <q-icon
              v-if="index < section.items.length - 1"
              name="arrow_forward"
              size="20px"
              class="how__connector how__connector--horizontal"
            />
          </li>
        </ol>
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

defineOptions({ name: 'HowItWorksSection' });

const homePageStore = useHomePageStore();
const { howItWorksSection: section } = storeToRefs(homePageStore);

// Artwork is optional: the section shows one only once an editor picks it.
const artSrc = computed(() => getImageUrl(section.value?.image));
</script>

<style scoped>
.how__body {
  display: flex;
  flex-direction: column;
  gap: 28px;
  align-items: center;
}

.how__art {
  width: min(280px, 60vw);
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.35));
}

.how__steps {
  list-style: none;
  margin: 0;
  padding: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.how__step {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 16px 4px;
}

.how__marker {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  border-radius: 50%;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.3);
  transition: transform 220ms ease, box-shadow 220ms ease;
}

.how__step:hover .how__marker {
  transform: scale(1.08);
  box-shadow: 0 0 0 6px rgba(255, 152, 0, 0.08);
}

.how__index {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ff9800;
  color: #1d1d1d;
  font-size: 0.68rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.how__title {
  margin: 0 0 4px;
  font-size: 1.05rem;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.94);
}

.how__desc {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.62);
}

.how__connector {
  position: absolute;
  color: rgba(255, 152, 0, 0.45);
}

.how__connector--vertical {
  left: 22px;
  bottom: -6px;
}

.how__connector--horizontal {
  display: none;
}

@media (min-width: 900px) {
  .how__body {
    flex-direction: row;
    align-items: center;
    gap: 40px;
  }

  .how__art {
    width: 260px;
    flex-shrink: 0;
  }

  .how__steps {
    flex-direction: row;
    align-items: flex-start;
    gap: 0;
  }

  .how__step {
    flex: 1;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 4px 14px;
  }

  .how__connector--vertical {
    display: none;
  }

  .how__connector--horizontal {
    display: inline-flex;
    top: 26px;
    right: -16px;
  }
}
</style>
