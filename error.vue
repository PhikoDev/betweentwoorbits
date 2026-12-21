<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const missing = computed(() => props.error.statusCode === 404)
useHead({ title: missing.value ? 'Page not found: between two orbits' : 'Something went wrong: between two orbits' })

const home = () => clearError({ redirect: '/' })
</script>

<template>
  <div>
    <SiteHeader />
    <main class="err">
      <h1>{{ missing ? 'This page is not in our sky' : 'Something went wrong' }}</h1>
      <p v-if="missing">The link may be old or mistyped. Your drawing is one birthday away.</p>
      <p v-else>Please try again in a moment. If it keeps happening, write to us and tell us what you were doing.</p>
      <button class="btn btn--solid" type="button" @click="home">Draw my sky</button>
    </main>
  </div>
</template>

<style scoped>
.err {
  min-height: 70svh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
  padding: 2rem var(--gutter) 6rem;
  text-align: center;
}
.err h1 { font-size: var(--step-4); color: var(--ink); max-width: 18ch; }
.err p { max-width: 36ch; color: var(--dusk); }
.err .btn { margin-top: 0.75rem; }
</style>
