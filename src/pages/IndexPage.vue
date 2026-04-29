<template>
  <q-page id="hero" class="landing-page">

    <HeroComponent></HeroComponent>

    <ServicesComponent></ServicesComponent>

    <div class="landing-continue">
      <EditorComponent></EditorComponent>

      <section class="kb-home-cta q-pa-lg">
        <div class="kb-home-cta__inner">
          <div class="row items-center q-col-gutter-md">
            <div class="col-12 col-md">
              <div class="text-overline text-grey-5">Docs</div>
              <div class="text-h5 text-weight-bold text-white">
                Node Editor Knowledgebase
              </div>
              <div class="text-body2 text-grey-4 q-mt-sm">
                Learn what Ruzivoflow’s node editor is, how connections work, and what each
                node does: Read CSV/Excel/JSON, Select Columns, Python Code, API, and
                Save File.
              </div>
            </div>
            <div class="col-12 col-md-auto">
              <q-btn
                unelevated
                rounded
                color="primary"
                icon="school"
                label="Open Knowledgebase"
                :to="{ name: 'blog-knowledgebase' }"
                class="full-width"
              />
            </div>
          </div>
        </div>
      </section>

      <TryEditorComponent></TryEditorComponent>

      <PortfolioComponent></PortfolioComponent>

      <ContactUsComponent></ContactUsComponent>
    </div>

  </q-page>
</template>

<script setup>

import HeroComponent from 'components/LandingPage/HeroComponent.vue';
import ServicesComponent from 'components/LandingPage/ServicesComponent.vue';
import EditorComponent from 'components/LandingPage/EditorComponent.vue';
import TryEditorComponent from 'components/LandingPage/TryEditorComponent.vue';
import PortfolioComponent from 'src/components/LandingPage/PortfolioComponent.vue';
import ContactUsComponent from 'components/LandingPage/ContactUsComponent.vue';

defineOptions({
  name: 'IndexPage',
});
</script>

<style>
.landing-page {
  background: transparent;
  scroll-margin-top: 72px;
}

.landing-page :is(#services, #editor, #try, #portfolio, #contact) {
  scroll-margin-top: 72px;
}

.landing-continue {
  background: transparent;
}

.kb-home-cta {
  padding-top: 0;
}

.kb-home-cta__inner {
  max-width: 1200px;
  margin: 0 auto;
  border-radius: 18px;
  padding: 18px 18px;
  background:
    radial-gradient(720px 360px at 10% 0%, rgba(255, 152, 0, 0.14), transparent 58%),
    radial-gradient(560px 320px at 90% 10%, rgba(0, 188, 212, 0.12), transparent 55%),
    rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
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
