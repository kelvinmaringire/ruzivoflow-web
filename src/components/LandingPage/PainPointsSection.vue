<template>
  <section v-if="section" class="pain lp-section">
    <div class="lp-wrap">
      <SectionHeading
        :eyebrow="section.eyebrow"
        :title="section.title"
        :subtitle="section.subtitle"
      />

      <!--
        Read as a checklist rather than a feature grid: the visitor should be
        ticking off their own week before the product is mentioned at all.
      -->
      <ul class="pain__grid">
        <li
          v-for="(item, index) in section.items"
          :key="item.title"
          class="pain__item"
          v-reveal="{ delay: index * 60 }"
        >
          <span class="pain__icon">
            <q-icon :name="item.icon" size="22px" />
          </span>
          <span class="pain__copy">
            <strong class="pain__title">{{ item.title }}</strong>
            <span v-if="item.description" class="pain__desc">{{ item.description }}</span>
          </span>
        </li>
      </ul>

      <p v-if="section.note" class="pain__note" v-reveal>
        <q-icon name="bolt" size="20px" class="pain__note-icon" />
        <span>{{ section.note }}</span>
      </p>
    </div>
  </section>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { useHomePageStore } from '../../stores/homepage-store';
import SectionHeading from './SectionHeading.vue';

defineOptions({ name: 'PainPointsSection' });

const homePageStore = useHomePageStore();
const { painPointsSection: section } = storeToRefs(homePageStore);
</script>

<style scoped>
.pain {
  background: radial-gradient(680px 340px at 85% 10%, rgba(255, 152, 0, 0.07), transparent 60%);
}

.pain__grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}

.pain__item {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 18px 18px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: transform 220ms ease, border-color 220ms ease, background 220ms ease;
}

.pain__item:hover {
  transform: translateY(-4px);
  border-color: rgba(255, 152, 0, 0.32);
  background: rgba(255, 255, 255, 0.055);
}

.pain__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.25);
}

.pain__copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pain__title {
  font-size: 1rem;
  font-weight: 800;
  line-height: 1.35;
  color: rgba(255, 255, 255, 0.94);
}

.pain__desc {
  font-size: 0.9rem;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.6);
}

.pain__note {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin: 28px 0 0;
  padding: 18px 20px;
  border-radius: 14px;
  font-size: 1.02rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.88);
  background:
    radial-gradient(520px 260px at 0% 0%, rgba(255, 152, 0, 0.14), transparent 60%),
    rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 152, 0, 0.28);
}

.pain__note-icon {
  flex-shrink: 0;
  margin-top: 2px;
  color: #ff9800;
}

@media (min-width: 700px) {
  .pain__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1000px) {
  .pain__grid {
    grid-template-columns: repeat(4, 1fr);
  }

  .pain__item {
    flex-direction: column;
    gap: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pain__item:hover {
    transform: none;
  }
}
</style>
