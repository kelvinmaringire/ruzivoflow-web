<template>
  <div class="section-heading" :class="{ 'section-heading--center': center }" v-reveal>
    <div v-if="eyebrow" class="section-heading__eyebrow">{{ eyebrow }}</div>
    <h2 class="section-heading__title">{{ title }}</h2>
    <p v-if="subtitle" class="section-heading__subtitle">{{ subtitle }}</p>
  </div>
</template>

<script setup>
defineOptions({ name: 'SectionHeading' });

defineProps({
  eyebrow: { type: String, default: '' },
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  center: { type: Boolean, default: true },
});
</script>

<style scoped>
.section-heading {
  max-width: 640px;
  margin: 0 0 36px;
}

.section-heading--center {
  margin-inline: auto;
  text-align: center;
}

.section-heading__eyebrow {
  display: inline-block;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #ff9800;
  margin-bottom: 10px;
}

.section-heading__title {
  margin: 0;
  font-weight: 900;
  line-height: 1.15;
  font-size: clamp(1.6rem, 3.6vw, 2.4rem);
  background-image: linear-gradient(to bottom, #fff, rgba(255, 255, 255, 0.75));
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.section-heading__subtitle {
  margin: 14px 0 0;
  font-size: 1.02rem;
  line-height: 1.65;
  color: rgba(255, 255, 255, 0.68);
}
</style>
