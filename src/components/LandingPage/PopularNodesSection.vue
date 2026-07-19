<template>
  <section class="nodes lp-section">
    <div class="lp-wrap">
      <SectionHeading
        eyebrow="The node library"
        title="Popular nodes"
        subtitle="A taste of the building blocks in the library — connect them to build anything."
      />

      <div class="nodes__grid">
        <article
          v-for="(node, index) in popularNodes"
          :key="node.title"
          class="nodes__card"
          v-reveal="{ delay: index * 55 }"
        >
          <div class="nodes__icon">
            <q-icon :name="node.icon" size="24px" />
          </div>
          <h3 class="nodes__title">{{ node.title }}</h3>
          <span class="nodes__category">{{ node.category }}</span>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { useHomePageStore } from '../../stores/homepage-store';
import SectionHeading from './SectionHeading.vue';

defineOptions({ name: 'PopularNodesSection' });

const homePageStore = useHomePageStore();
const { popularNodes } = storeToRefs(homePageStore);
</script>

<style scoped>
.nodes__grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

.nodes__card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 20px 18px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: transform 220ms ease, border-color 220ms ease, background 220ms ease;
}

.nodes__card:hover {
  transform: translateY(-5px) scale(1.01);
  border-color: rgba(255, 152, 0, 0.4);
  background: rgba(255, 255, 255, 0.06);
}

.nodes__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 12px;
  color: #fff;
  background: linear-gradient(135deg, #ff9800, #e65100);
  box-shadow: 0 10px 22px rgba(255, 152, 0, 0.22);
}

.nodes__title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.94);
}

.nodes__category {
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.45);
}

@media (min-width: 640px) {
  .nodes__grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (min-width: 960px) {
  .nodes__grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
