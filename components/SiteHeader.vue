<script setup lang="ts">
const { mode, toggle } = useSiteMode()
// The server always renders day; the icon follows once the page knows the real mode.
const night = computed(() => mode.value === 'night')
</script>

<template>
  <header class="site-header">
    <NuxtLink to="/" class="site-header__mark">between two orbits</NuxtLink>
    <nav aria-label="Site">
      <NuxtLink to="/how-it-works">How it works</NuxtLink>
      <button
        type="button" class="mode" :aria-pressed="night ? 'true' : 'false'"
        :title="night ? 'Switch to day' : 'Switch to night'" @click="toggle"
      >
        <span class="visually-hidden">Night mode</span>
        <!-- Moon by day (go to night), sun by night (go to day). Fine line, like the drawings. -->
        <svg v-if="!night" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" />
        </svg>
        <svg v-else viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
        </svg>
      </button>
    </nav>
  </header>
</template>

<style scoped>
.site-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.85rem var(--gutter);
}
.site-header__mark {
  font: italic 300 var(--step-1) / 1 var(--serif-italic);
  text-decoration: none;
  color: var(--ink);
}
nav { display: flex; align-items: center; gap: 0.75rem; }
nav a {
  font-size: var(--step--1);
  color: var(--dusk);
  text-decoration: none;
}
nav a:hover { color: var(--ink); text-decoration: underline; text-decoration-color: var(--gold); }
.mode {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-right: -0.7rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dusk);
  cursor: pointer;
  transition: color 160ms ease, background-color 160ms ease;
}
.mode:hover { color: var(--ink); background: var(--mist); }
.mode svg { width: 1.15rem; height: 1.15rem; fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linecap: round; stroke-linejoin: round; }
</style>
