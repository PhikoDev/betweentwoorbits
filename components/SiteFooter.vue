<template>
  <footer class="site-footer">
    <p>between two orbits is a sister of betweensunandmoon.</p>
    <nav aria-label="About and legal">
      <NuxtLink to="/how-it-works">How the drawings are made</NuxtLink>
      <NuxtLink to="/legal/imprint">Imprint</NuxtLink>
      <NuxtLink to="/legal/privacy">Privacy</NuxtLink>
      <NuxtLink to="/legal/terms">Terms</NuxtLink>
      <NuxtLink to="/legal/withdrawal">Withdrawal</NuxtLink>
    </nav>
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
nav { display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; }
</style>
