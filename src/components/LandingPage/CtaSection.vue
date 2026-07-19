<template>
  <section class="cta lp-section">
    <div class="lp-wrap">
      <div class="cta__card" v-reveal>
        <div class="cta__copy">
          <div class="cta__eyebrow">{{ cta.eyebrow }}</div>
          <h2 class="cta__title">{{ cta.title }}</h2>
          <p class="cta__desc">{{ cta.description }}</p>

          <div class="cta__actions">
            <q-btn
              unelevated
              rounded
              glossy
              color="primary"
              class="cta__btn cta__btn--primary"
              :label="cta.primaryLabel"
              :href="cta.primaryHref"
            />
            <q-btn
              flat
              rounded
              color="grey-3"
              icon-right="arrow_forward"
              class="cta__btn cta__btn--secondary"
              :label="cta.secondaryLabel"
              :href="cta.secondaryHref"
            />
          </div>
        </div>

        <img
          :src="codeSampleSvg"
          alt=""
          aria-hidden="true"
          class="cta__art"
          loading="lazy"
        />
      </div>
    </div>
  </section>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { useHomePageStore } from '../../stores/homepage-store';
import codeSampleSvg from '../../assets/home/code-sample.svg';

defineOptions({ name: 'CtaSection' });

const homePageStore = useHomePageStore();
const { cta } = storeToRefs(homePageStore);
</script>

<style scoped>
.cta__card {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  align-items: center;
  gap: 24px;
  padding: 40px 28px;
  border-radius: 24px;
  overflow: hidden;
  background:
    radial-gradient(720px 360px at 15% 0%, rgba(255, 152, 0, 0.16), transparent 58%),
    radial-gradient(560px 320px at 90% 100%, rgba(0, 188, 212, 0.1), transparent 55%),
    rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.cta__eyebrow {
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #ff9800;
  margin-bottom: 10px;
}

.cta__title {
  margin: 0;
  font-weight: 900;
  line-height: 1.15;
  font-size: clamp(1.7rem, 4vw, 2.5rem);
  background-image: linear-gradient(to bottom, #fff, rgba(255, 255, 255, 0.78));
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.cta__desc {
  margin: 14px 0 0;
  max-width: 46ch;
  font-size: 1rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.7);
}

.cta__actions {
  margin-top: 26px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cta__btn {
  text-transform: none;
  font-weight: 850;
  letter-spacing: 0.2px;
  padding: 10px 18px;
}

.cta__btn--primary {
  box-shadow: 0 14px 30px rgba(255, 152, 0, 0.22);
}

.cta__btn--secondary {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
}

.cta__art {
  width: min(280px, 70vw);
  margin: 0 auto;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.35));
  animation: cta-float 3s ease-in-out infinite alternate-reverse both;
}

@keyframes cta-float {
  0% {
    transform: translateY(6px);
  }
  100% {
    transform: translateY(-6px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .cta__art {
    animation: none;
  }
}

@media (min-width: 720px) {
  .cta__actions {
    flex-direction: row;
    align-items: center;
  }
}

@media (min-width: 900px) {
  .cta__card {
    grid-template-columns: 1.15fr 0.85fr;
    padding: 56px 48px;
    gap: 32px;
  }

  .cta__art {
    width: 100%;
  }
}
</style>
