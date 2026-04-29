<template>
  <section id="contact" class="q-pa-lg">
    <div class="text-center q-mb-xl">
      <h2 class="section-title text-h4 text-weight-bold q-mb-md">Contact Us</h2>
    </div>

    <div class="flex flex-center">
      <q-card class="contact-card">

        <q-card-section class="q-pt-md">
          <div class="contact-row">
            <q-icon size="md" color="cyan-4" name="email" class="q-mr-sm" />
            <div>
              <div class="contact-value">ruzivoflow@gmail.com</div>
            </div>
          </div>

          <div class="contact-row">
            <q-icon size="md" color="green-5" name="phone" class="q-mr-sm" />
            <div>
              <div class="contact-value">065 826 1000</div>
            </div>
          </div>

          <div class="contact-row">
            <q-icon size="md" color="orange-5" name="chat_bubble" class="q-mr-sm" />
            <div>
              <div class="contact-value">
                <q-btn
                  class="message-cta"
                  unelevated
                  rounded
                  color="orange-5"
                  text-color="black"
                  label="Leave us a message"
                  type="a"
                  :href="tawkChatUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              </div>
            </div>
          </div>

          <div class="contact-row">
            <q-icon size="md" color="negative" name="location_on" class="q-mr-sm" />
            <div>
              <div class="contact-value">
                Beach Club, Hermanus, Western Cape, South Africa
              </div>
            </div>
          </div>
        </q-card-section>

          <q-separator class="q-my-md" />

          <q-card-section class="q-pb-sm">
            <div class="social-title-row">
              <div class="social-title text-h5">Social Media</div>
              <div class="social-title-icons">
                <q-icon color="warning" name="share" class="q-mr-xs" />
                <q-icon color="warning" name="thumb_up_alt" />
              </div>
            </div>
          </q-card-section>

          <q-card-section
            class="q-pt-sm q-pb-lg"
            v-if="homepage.social_media_items && homepage.social_media_items.length"
          >
            <div class="social-grid">
              <div
                class="social-item"
                v-for="(social_media, index) in homepage.social_media_items"
                :key="index"
              >
                <a
                  class="social-link"
                  :href="social_media.link"
                  target="_blank"
                  rel="noopener noreferrer"
                  v-if="social_media.image"
                >
                  <img
                    class="social-img"
                    :src="getImageUrl(social_media.image)"
                    :alt="social_media.image.name"
                    @error="handleImageError"
                  />
                </a>
              </div>
            </div>
          </q-card-section>
      </q-card>
    </div>
  </section>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { useHomePageStore } from '../../stores/homepage-store';
import { getImageUrl } from '../../utils/imageUtils';

const homePageStore = useHomePageStore();
const { homepage } = storeToRefs(homePageStore);

const tawkChatUrl = 'https://tawk.to/chat/69ef786dfac2aa1c33941ce2/1jn7msrj6';

const handleImageError = (event) => {
  event.target.style.display = 'none';
};
</script>

<style scoped>
.contact-card {
  width: 100%;
  max-width: 720px;
}

.contact-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
}

.contact-value {
  font-size: 1.05rem;
}

.message-cta {
  letter-spacing: 0.2px;
  text-transform: none;
  font-weight: 800;
}

.message-cta:hover {
  filter: brightness(1.05);
}

.social-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.social-title {
  position: relative;
  display: inline-block;
  font-weight: 800;
  letter-spacing: 0.2px;
}

.social-title::after {
  content: '';
  position: absolute;
  bottom: -8px;
  left: 0;
  width: 56px;
  height: 3px;
  border-radius: 999px;
  background: linear-gradient(to right, #FF9800, #FFC107);
}

.social-title-icons {
  display: inline-flex;
  align-items: center;
  opacity: 0.9;
}

.social-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
}

.social-item {
  flex: 0 0 auto;
}

.social-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: transform 160ms ease, background 160ms ease, border-color 160ms ease;
  text-decoration: none;
}

.social-link:hover {
  transform: translateY(-2px);
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(255, 152, 0, 0.35);
}

.social-link:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 3px;
}

.social-img {
  width: 22px;
  height: 22px;
  object-fit: contain;
  /* keep original brand colors */
  filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.25));
}

.section-title {
  position: relative;
  display: inline-block;
}
.section-title::after {
  content: '';
  position: absolute;
  bottom: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 80px;
  height: 3px;
  background: linear-gradient(to right, #FF9800, #FFC107);
}

/* Responsive adjustments */
@media (max-width: 600px) {
  .section-title {
    font-size: 45px;
  }
}
</style>
