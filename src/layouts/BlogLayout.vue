<template>
  <q-layout view="lHh Lpr lff" class="landing-bg">
    <!-- Header -->
    <q-header class="main-header" :class="{ 'main-header--solid': headerSolid }">
      <q-toolbar>
        <q-toolbar-title>
          <router-link class="logo-link" :to="{ name: 'homepage' }">
            <q-img style="width: 300px" src="../assets/logo/logo.png"></q-img>
          </router-link>
        </q-toolbar-title>

        <div class="gt-sm">
          <!-- Home Button -->
          <q-btn
            flat
            rounded
            label="Home"
            class="q-mr-sm nav-btn"
            :to="{ name: 'homepage' }"
            active-class="nav-active"
          />

          <q-btn
            flat
            rounded
            label="Blog"
            class="q-mr-sm nav-btn"
            :to="{ name: 'blog-index' }"
            :class="{ 'nav-active': isBlogIndexActive }"
          />

                    <!-- Blog Categories -->
          <q-btn
            flat
            rounded
            label="Development"
            class="q-mr-sm nav-btn"
            :to="{ name: 'blog-category', params: { slug: 'software-development' } }"
            :class="{ 'nav-active': isCategoryActive('software-development') }"
          />

          <q-btn
            flat
            rounded
            label="Analytics & AI"
            class="q-mr-sm nav-btn"
            :to="{ name: 'blog-category', params: { slug: 'data-analytics-ai' } }"
            :class="{ 'nav-active': isCategoryActive('data-analytics-ai') }"
          />

          <q-btn
            flat
            rounded
            label="DevOps"
            class="q-mr-sm nav-btn"
            :to="{ name: 'blog-category', params: { slug: 'devops-cloud-computing' } }"
            :class="{ 'nav-active': isCategoryActive('devops-cloud-computing') }"
          />

          <q-btn
            flat
            rounded
            label="Our Products"
            class="q-mr-sm nav-btn"
            :to="{ name: 'blog-category', params: { slug: 'our-products' } }"
            :class="{ 'nav-active': isCategoryActive('our-products') }"
          />

          <q-btn
            flat
            rounded
            label="Knowledge"
            icon="school"
            class="q-mr-sm nav-btn"
            :to="{ name: 'blog-knowledgebase' }"
            :class="{ 'nav-active': isKnowledgeActive }"
          />

          <q-btn
            unelevated
            rounded
            label="Login"
            :to="{ name: 'login' }"
            class="q-ml-sm nav-btn nav-cta"
            icon="login"
            v-if="!isAuthenticated"
            active-class="nav-active"
          />

          <!-- Register Button (Hidden for now) -->
          <q-btn outline rounded label="Register" class="q-mx-xs"
           :to="{name: 'register'}" icon="person_add"  v-if="false" />

           <q-btn
             flat
             rounded
             label="Dashboard"
             class="q-ml-sm nav-btn"
             :to="{ name: 'dashboard' }"
             icon="dashboard"
             v-if="isAuthenticated"
             active-class="nav-active"
           />
        </div>

        <div class="lt-md">
          <q-btn flat dense round icon="menu" aria-label="Menu" @click="toggleLeftDrawer" />
        </div>
      </q-toolbar>
    </q-header>

    <!-- Left Drawer -->
    <q-drawer v-model="leftDrawerOpen" :width="280" bordered class="app-drawer">

      <q-toolbar-title>
        <router-link class="logo-link" :to="{ name: 'homepage' }">
          <q-img style="width: 200px" src="../assets/logo/logo.png"></q-img>
        </router-link>
      </q-toolbar-title>

      <!-- Drawer Content -->
      <!-- Navigation Links -->
      <q-list class="q-mt-md drawer-list">
        <!-- Home Link -->
        <q-item
          clickable
          v-ripple
          :to="{ name: 'homepage' }"
          class="drawer-item"
          active-class="drawer-active"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="home" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Home</q-item-label>
          </q-item-section>
        </q-item>

        <!-- Blog Link -->
        <q-item
          clickable
          v-ripple
          :to="{ name: 'blog-index' }"
          class="drawer-item"
          :active="isBlogIndexActive"
          active-class="drawer-active"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="article" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Blog</q-item-label>
          </q-item-section>
        </q-item>

        <!-- Category Links -->
        <q-item
          clickable
          v-ripple
          :to="{ name: 'blog-category', params: { slug: 'software-development' } }"
          class="drawer-item"
          :active="isCategoryActive('software-development')"
          active-class="drawer-active"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="code" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Development</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          :to="{ name: 'blog-category', params: { slug: 'data-analytics-ai' } }"
          class="drawer-item"
          :active="isCategoryActive('data-analytics-ai')"
          active-class="drawer-active"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="insights" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Data Analytics & AI</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          :to="{ name: 'blog-category', params: { slug: 'devops-cloud-computing' } }"
          class="drawer-item"
          :active="isCategoryActive('devops-cloud-computing')"
          active-class="drawer-active"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="cloud" />
          </q-item-section>
          <q-item-section>
            <q-item-label>DevOps</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          :to="{ name: 'blog-category', params: { slug: 'our-products' } }"
          class="drawer-item"
          :active="isCategoryActive('our-products')"
          active-class="drawer-active"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="apps" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Our Products</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <q-separator />

      <div class="flex flex-center q-mt-md">
        <q-btn
          flat
          rounded
          label="Knowledge"
          :to="{ name: 'blog-knowledgebase' }"
          class="q-mx-xs nav-btn"
          icon="school"
          :class="{ 'nav-active': isKnowledgeActive }"
        />
        <q-btn
          unelevated
          rounded
          label="Login"
          :to="{ name: 'login' }"
          class="q-mx-xs nav-btn nav-cta"
          icon="login"
          v-if="!isAuthenticated"
          active-class="nav-active"
        />
        <q-btn
          flat
          rounded
          label="Dashboard"
          :to="{ name: 'dashboard' }"
          class="q-mx-xs nav-btn"
          icon="dashboard"
          v-if="isAuthenticated"
          active-class="nav-active"
        />
        </div>
    </q-drawer>

    <!-- Main Content -->
    <q-page-container id="hero">
      <!-- Router View -->
      <router-view />
    </q-page-container>

    <!-- Footer -->
    <AppFooter />
  </q-layout>
</template>

<script setup>
import {
  ref, onMounted, onBeforeUnmount, nextTick, computed,
} from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '../stores/auth-store';
import AppFooter from '../components/LandingPage/AppFooter.vue';

const authStore = useAuthStore();
const { isAuthenticated } = storeToRefs(authStore);

// Define reactive variable for left drawer state
const leftDrawerOpen = ref(false);

// Get router instance
const router = useRouter();
const route = useRoute();

// Define reactive variable for active tab
const activeTab = ref('');

const isBlogIndexActive = computed(() => route.name === 'blog-index');
const isKnowledgeActive = computed(() => route.name === 'blog-knowledgebase');
function isCategoryActive(slug) {
  return route.name === 'blog-category' && route.params?.slug === slug;
}

/** Pixels scrolled before header becomes opaque (matches dashboard behavior). */
const HEADER_SOLID_AFTER_PX = 12;
const headerSolid = ref(false);

function getScrollY() {
  return (
    window.scrollY
    || document.documentElement.scrollTop
    || document.scrollingElement?.scrollTop
    || 0
  );
}

function updateHeaderSolid() {
  headerSolid.value = getScrollY() > HEADER_SOLID_AFTER_PX;
}

// Function to toggle left drawer
const toggleLeftDrawer = () => {
  leftDrawerOpen.value = !leftDrawerOpen.value;
};

// Initialize activeTab based on current route hash
const updateActiveTab = () => {
  activeTab.value = router.currentRoute.value.hash.substring(1);
};

// Update activeTab when route changes
router.afterEach(() => {
  updateActiveTab();
  nextTick(() => updateHeaderSolid());
});

// Initialize activeTab on component mount
onMounted(() => {
  updateActiveTab();
  updateHeaderSolid();
  window.addEventListener('scroll', updateHeaderSolid, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateHeaderSolid);
});
</script>

<style scoped>
.landing-bg {
  background: radial-gradient(1200px 600px at 15% 0%, rgba(255, 152, 0, 0.14), transparent 55%),
    radial-gradient(900px 520px at 85% 20%, rgba(0, 188, 212, 0.12), transparent 60%),
    #0b0f17;
}

.main-header {
  background: transparent !important;
  box-shadow: none;
  transition: background-color 0.28s ease, box-shadow 0.28s ease;
}

.main-header--solid {
  background: #0b0f17 !important;
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.35);
}

.logo-link {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.nav-btn {
  color: rgba(255, 255, 255, 0.86);
  letter-spacing: 0.2px;
  text-transform: none;
  font-weight: 600;
}

.nav-btn :deep(.q-icon) {
  color: currentColor;
  opacity: 0.9;
}

.nav-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}

.nav-btn:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 2px;
}

.nav-active {
  color: #ff9800;
}

.nav-cta {
  background: #ff9800;
  color: #1b1b1b;
}

.nav-cta:hover {
  background: #ffa726;
}

.nav-cta.nav-active {
  box-shadow: 0 0 0 2px rgba(255, 152, 0, 0.35);
}

.app-drawer {
  background: #0b0f17;
  color: rgba(255, 255, 255, 0.86);
}

.drawer-list {
  padding: 8px 10px 14px;
}

.drawer-item {
  border-radius: 14px;
  margin: 6px 0;
  padding: 10px 10px;
  color: rgba(255, 255, 255, 0.82);
}

.drawer-item :deep(.q-icon) {
  color: rgba(255, 255, 255, 0.78);
}

.drawer-item:hover {
  background: rgba(255, 255, 255, 0.06);
}

.drawer-active {
  background: rgba(255, 152, 0, 0.14);
  border: 1px solid rgba(255, 152, 0, 0.25);
  color: rgba(255, 255, 255, 0.92);
}

.drawer-active :deep(.q-icon) {
  color: rgba(255, 152, 0, 0.95);
}
</style>
