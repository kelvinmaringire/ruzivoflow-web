<template>
  <q-page id="hero" class="landing-page">

    <HeroComponent></HeroComponent>

    <ServicesComponent></ServicesComponent>

    <div class="landing-continue">
      <EditorComponent></EditorComponent>

      <KnowledgebaseCtaComponent />

      <TryEditorComponent></TryEditorComponent>

      <PortfolioComponent></PortfolioComponent>

      <ContactUsComponent></ContactUsComponent>
    </div>

  </q-page>
</template>

<script setup>
import { useMeta } from 'quasar';

import HeroComponent from 'components/LandingPage/HeroComponent.vue';
import ServicesComponent from 'components/LandingPage/ServicesComponent.vue';
import EditorComponent from 'components/LandingPage/EditorComponent.vue';
import KnowledgebaseCtaComponent from 'components/LandingPage/KnowledgebaseCtaComponent.vue';
import TryEditorComponent from 'components/LandingPage/TryEditorComponent.vue';
import PortfolioComponent from 'src/components/LandingPage/PortfolioComponent.vue';
import ContactUsComponent from 'components/LandingPage/ContactUsComponent.vue';

useMeta({ title: 'Home' });

defineOptions({
  name: 'IndexPage',
});
</script>

<style>
.landing-page {
  background: transparent;
  scroll-margin-top: 72px;
}

.landing-page :is(#services, #editor, #knowledgebase, #try, #portfolio, #contact) {
  scroll-margin-top: 72px;
}

.landing-continue {
  background: transparent;
}

.section-title {
  font-size: 50px;
  font-weight: 500;
  background-image: linear-gradient(to bottom, #FF9800, #e3dcd3);
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

</style>
