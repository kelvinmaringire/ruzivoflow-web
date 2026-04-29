<template>
  <q-layout view="lHh Lpr lff" class="landing-bg">
    <!-- Header -->
    <q-header class="main-header" :class="{ 'main-header--solid': headerSolid }">
      <q-toolbar>
        <q-toolbar-title @click="scrollTo('hero')">
          <q-img style="width: 300px" src="../assets/logo/logo.png"></q-img>
        </q-toolbar-title>

        <div class="gt-sm">
          <!-- Home Button -->
          <q-btn flat rounded label="Home" class="q-mr-sm nav-btn"
          :class="{ 'active': activeTab === 'hero' }" @click="scrollTo('hero')" />

          <!-- Services Button -->
          <q-btn flat rounded label="Services" class="q-mr-sm nav-btn"
          :class="{ 'active': activeTab === 'services' }" @click="scrollTo('services')" />

                    <!-- Editor Button -->
          <q-btn flat rounded label="Editor" class="q-mr-sm nav-btn"
          :class="{ 'active': activeTab === 'editor' }" @click="scrollTo('editor')" />

          <!-- Try editor (demo) -->
          <q-btn flat rounded label="Try editor" class="q-mr-sm nav-btn"
          :class="{ 'active': activeTab === 'try' }" @click="scrollTo('try')" />

          <!-- Landing Page Button -->
          <q-btn flat rounded label="Our Products" class="q-mr-sm nav-btn"
          :class="{ 'active': activeTab === 'portfolio' }" @click="scrollTo('portfolio')" />

          <!-- Contact Button (Hidden for now) -->
          <q-btn flat rounded label="Contact" class="q-mr-sm nav-btn"
          :class="{ 'active': activeTab === 'contact' }" @click="scrollTo('contact')" />

          <q-btn
            flat
            rounded
            label="Blog"
            :to="{ name: 'blog-index' }"
            class="q-ml-sm nav-btn"
            icon="article"
            active-class="nav-active"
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
    <q-drawer v-model="leftDrawerOpen" :width="260" bordered class="app-drawer">

      <q-toolbar-title @click="onDrawerScroll('hero')">
          <q-img style="width: 200px" src="../assets/logo/logo.png"></q-img>
        </q-toolbar-title>

      <!-- Drawer Content -->
      <!-- Navigation Links -->
      <q-list class="q-mt-md drawer-list">
        <!-- Home Link -->
        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :active="activeTab === 'hero'"
          active-class="drawer-active"
          @click="onDrawerScroll('hero')"
        >
          <q-item-section avatar>
            <q-icon name="home" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Home</q-item-label>
          </q-item-section>
        </q-item>

        <!-- Services Link -->
        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :active="activeTab === 'services'"
          active-class="drawer-active"
          @click="onDrawerScroll('services')"
        >
          <q-item-section avatar>
            <q-icon name="design_services" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Services</q-item-label>
          </q-item-section>
        </q-item>

                <!-- Editor Link -->
        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :active="activeTab === 'editor'"
          active-class="drawer-active"
          @click="onDrawerScroll('editor')"
        >
          <q-item-section avatar>
            <q-icon name="edit_note" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Editor</q-item-label>
          </q-item-section>
        </q-item>

        <!-- Try editor (demo) -->
        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :active="activeTab === 'try'"
          active-class="drawer-active"
          @click="onDrawerScroll('try')"
        >
          <q-item-section avatar>
            <q-icon name="rocket_launch" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Try editor</q-item-label>
          </q-item-section>
        </q-item>

        <!-- Landing Page Link -->
        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :active="activeTab === 'portfolio'"
          active-class="drawer-active"
          @click="onDrawerScroll('portfolio')"
        >
          <q-item-section avatar>
            <q-icon name="apps" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Our Products</q-item-label>
          </q-item-section>
        </q-item>

        <!-- Contact Link -->
        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :active="activeTab === 'contact'"
          active-class="drawer-active"
          @click="onDrawerScroll('contact')"
        >
          <q-item-section avatar>
            <q-icon name="support_agent" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Contact</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <q-separator />

      <div class="flex flex-center q-mt-md">
        <q-btn
          flat
          rounded
          label="Blog"
          :to="{ name: 'blog-index' }"
          class="q-mx-xs nav-btn"
          icon="article"
          active-class="nav-active"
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
    <q-page-container>
      <!-- Router View -->
      <router-view />
    </q-page-container>

    <!-- Footer -->
    <AppFooter />
  </q-layout>
</template>

<script setup>
import {
  ref, onMounted, onBeforeUnmount, nextTick,
} from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '../stores/auth-store';
import AppFooter from '../components/LandingPage/AppFooter.vue';

const authStore = useAuthStore();
const { isAuthenticated } = storeToRefs(authStore);

// Define reactive variable for left drawer state
const leftDrawerOpen = ref(false);

// Get router instance
const router = useRouter();

// Define reactive variable for active tab
const activeTab = ref('');

/** Pixels scrolled before header becomes opaque. */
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

// Smoothly scroll to a section (ids live on IndexPage / landing components)
const scrollTo = (id) => {
  const element = document.getElementById(id);
  if (element) {
    element.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }
};

const onDrawerScroll = (id) => {
  activeTab.value = id;
  leftDrawerOpen.value = false;
  // Close drawer first: while it is open, scrollIntoView often does not move
  // the page the same way as desktop (fixed overlay / layout).
  nextTick(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => scrollTo(id));
    });
  });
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

/* In-page active tab (hash/scroll) */
.active {
  color: #ff9800;
}

/* Route active (Blog/Login/Dashboard) */
.nav-active {
  color: #ff9800;
}

/* CTA treatment for auth action */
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
