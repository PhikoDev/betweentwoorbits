<template>
  <header class="site-header">
    <NuxtLink to="/" class="site-header__mark">between two orbits</NuxtLink>
    <nav aria-label="Site">
      <NuxtLink to="/how-it-works">How it works</NuxtLink>
    </nav>
  </header>
</template>

<style scoped>
.site-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 1.25rem var(--gutter);
}
.site-header__mark {
  font: italic 300 var(--step-1) / 1 var(--serif-italic);
  text-decoration: none;
  color: var(--ink);
}
nav a {
  font-size: var(--step--1);
  color: var(--dusk);
  text-decoration: none;
}
nav a:hover { color: var(--ink); text-decoration: underline; text-decoration-color: var(--gold); }
</style>
