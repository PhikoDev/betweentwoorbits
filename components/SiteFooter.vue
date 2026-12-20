<template>
  <footer class="site-footer">
    <p>between two orbits is a sister of betweensunandmoon.</p>
    <NuxtLink to="/how-it-works">How the drawings are made</NuxtLink>
  </footer>
</template>

<style scoped>
.site-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem 2rem;
  padding: 2.5rem var(--gutter) 3rem;
  border-top: 1px solid var(--hair);
  font-size: var(--step--1);
  color: var(--dusk);
}
</style>
