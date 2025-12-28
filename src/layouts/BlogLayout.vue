<template>
  <q-layout view="lHh Lpr lff">
    <!-- Header -->
    <q-header style="background-color: #121212">
      <q-toolbar>
        <q-toolbar-title :to="{name: 'homepage'}">
          <q-img style="width: 300px" src="../assets/logo/logo.png"></q-img>
        </q-toolbar-title>

        <div class="gt-sm">
          <!-- Home Button -->
          <q-btn flat rounded label="Home" class="q-mr-sm" :to="{name: 'homepage'}"/>

          <q-btn flat rounded label="Blog" class="q-mr-sm" :to="{name: 'blog-index'}"/>

                    <!-- Blog Categories -->
          <q-btn
            flat
            rounded
            label="Development"
            class="q-mr-sm"
            :to="{ name: 'blog-category', params: { slug: 'software-development' } }"
          />

          <q-btn
            flat
            rounded
            label="Analytics"
            class="q-mr-sm"
            :to="{ name: 'blog-category', params: { slug: 'data-analytics-visualization' } }"
          />

          <q-btn
            flat
            rounded
            label="DevOps"
            class="q-mr-sm"
            :to="{ name: 'blog-category', params: { slug: 'devops-cloud-computing' } }"
          />

          <q-btn
            flat
            rounded
            label="AI"
            class="q-mr-sm"
            :to="{ name: 'blog-category', params: { slug: 'machine-learning-ai' } }"
          />

          <q-btn outline rounded label="Login" :to="{name: 'login'}"
          class="q-mx-xs" icon="login" v-if="!isAuthenticated" />

          <!-- Register Button (Hidden for now) -->
          <q-btn outline rounded label="Register" class="q-mx-xs"
           :to="{name: 'register'}" icon="person_add"  v-if="false" />

           <q-btn outline rounded label="Dashboard" class="q-mx-xs"
           :to="{name: 'dashboard'}" icon="dashboard" v-if="isAuthenticated" />
        </div>

        <div class="lt-md">
          <q-btn flat dense round icon="menu" aria-label="Menu" @click="toggleLeftDrawer" />
        </div>
      </q-toolbar>
    </q-header>

    <!-- Left Drawer -->
    <q-drawer v-model="leftDrawerOpen" :width="200" bordered>

      <q-toolbar-title :to="{name: 'homepage'}">
          <q-img style="width: 200px" src="../assets/logo/logo.png"></q-img>
        </q-toolbar-title>

      <!-- Drawer Content -->
      <!-- Navigation Links -->
      <q-list class="q-mt-lg" separator>
        <!-- Home Link -->
        <q-item clickable v-ripple :to="{name: 'homepage'}" class="q-my-sm">
          <q-item-section class="flex flex-center">
          <q-item-label class="text-h6">Home</q-item-label>
          </q-item-section>
        </q-item>

        <!-- Blog Link -->
        <q-item clickable v-ripple :to="{name: 'blog-index'}" class="q-my-sm">
          <q-item-section class="flex flex-center">
          <q-item-label class="text-h6">Blog</q-item-label>
          </q-item-section>
        </q-item>

        <!-- Category Links -->
        <q-item
          clickable
          v-ripple
          :to="{ name: 'blog-category', params: { slug: 'software-development' } }"
          class="q-my-sm"
        >
          <q-item-section class="flex flex-center">
            <q-item-label class="text-h6">Development</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          :to="{ name: 'blog-category', params: { slug: 'data-analytics-visualization' } }"
          class="q-my-sm"
        >
          <q-item-section class="flex flex-center">
            <q-item-label class="text-h6">Analytics</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          :to="{ name: 'blog-category', params: { slug: 'devops-cloud-computing' } }"
          class="q-my-sm"
        >
          <q-item-section class="flex flex-center">
            <q-item-label class="text-h6">DevOps</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          :to="{ name: 'blog-category', params: { slug: 'machine-learning-ai' } }"
          class="q-my-sm"
        >
          <q-item-section class="flex flex-center">
            <q-item-label class="text-h6">AI</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <q-separator />

      <div class="flex flex-center q-mt-md">
      <q-btn outline rounded label="Login" :to="{name: 'login'}"
          class="q-mx-xs" icon="login" v-if="!isAuthenticated" />
        <q-btn outline rounded label="Dashboard" :to="{name: 'dashboard'}"
          class="q-mx-xs" icon="dashboard" v-if="isAuthenticated" />
        </div>
    </q-drawer>

    <!-- Main Content -->
    <q-page-container id="hero">
      <!-- Router View -->
      <router-view />
    </q-page-container>

    <!-- Footer -->
    <q-footer elevated class="bg-blue-grey-10 q-mt-lg-xl">
      <q-toolbar>
        <q-toolbar-title class="flex flex-center q-py-lg">
          &copy; 2024 Ruzivoflow. All rights reserved.
        </q-toolbar-title>
      </q-toolbar>
    </q-footer>
  </q-layout>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '../stores/auth-store';

const authStore = useAuthStore();
const { isAuthenticated } = storeToRefs(authStore);

// Define reactive variable for left drawer state
const leftDrawerOpen = ref(false);

// Get router instance
const router = useRouter();

// Define reactive variable for active tab
const activeTab = ref('');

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
});

// Initialize activeTab on component mount
onMounted(() => {
  updateActiveTab();
});
</script>

<style scoped>
/* Define styles for active tab/button */
.active {
  color: #ff9800; /* Change text color to brown */
}
</style>
