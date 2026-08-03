<template>
  <!--
    Windows 11 mark in the Microsoft brand blue. Drawn inline rather than pulled
    from an icon font: the app only ships the Material Symbols set (see
    quasar.config.js `extras`), which has no brand marks.
  -->
  <svg
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
  >
    <path
      fill="#0078D4"
      d="M2.4 3.6 11.2 2.4v9.05H2.4zm10 -1.35L22.4 1v10.45h-10zM2.4 12.55h8.8v9.05
        L2.4 20.4zm10 0h10V23l-10-1.25z"
    />
  </svg>
</template>

<script setup>
defineOptions({
  name: 'WindowsIcon',
});
</script>

<style scoped>
svg {
  display: block;
}
</style>
