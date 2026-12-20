<script setup lang="ts">
useHead({ title: 'Your print file: between two orbits', meta: [{ name: 'robots', content: 'noindex' }] })

const route = useRoute()
const token = String(route.params.token)
const { data, error } = await useFetch<{
  signature: string
  caption: string
  expiresAt: number
  files: { id: string; label: string }[]
}>(`/api/download/${token}`)

const until = computed(() => data.value
  ? new Date(data.value.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  : '')
</script>

<template>
  <div>
    <SiteHeader />
    <main class="dl">
      <template v-if="data">
        <h1>{{ data.signature }}</h1>
        <p class="dl__caption">{{ data.caption }}</p>
        <ul class="dl__files">
          <li v-for="f in data.files" :key="f.id">
            <a class="btn" :class="{ 'btn--solid': f.id === 'png' }" :href="`/api/download/${token}/${f.id}`" download>Download {{ f.id.toUpperCase() }}</a>
            <span>{{ f.label }}</span>
          </li>
        </ul>
        <p class="dl__note">This link works until {{ until }}. After that we delete the files and your birthday. Keep a copy somewhere safe.</p>
      </template>
      <template v-else>
        <h1>{{ error?.statusCode === 410 ? 'This download link has expired' : 'This download link is not valid' }}</h1>
        <p class="dl__caption">
          {{ error?.statusCode === 410
            ? 'Links work for 30 days. You can draw your sky again any time and order a new file.'
            : 'Check that the whole link from the email was opened.' }}
        </p>
        <NuxtLink to="/" class="btn btn--solid">Draw my sky</NuxtLink>
      </template>
    </main>
    <SiteFooter />
  </div>
</template>

<style scoped>
.dl {
  max-width: 40rem;
  margin: 0 auto;
  padding: 14vh var(--gutter);
  display: grid;
  justify-items: center;
  gap: 1.25rem;
  text-align: center;
}
.dl h1 { font: italic 300 var(--step-3) / 1.15 var(--serif-italic); color: var(--ink); }
.dl__caption { color: var(--dusk); }
.dl__files { list-style: none; padding: 0; margin: 1.5rem 0; display: grid; gap: 1rem; justify-items: center; }
.dl__files li { display: grid; gap: 0.35rem; justify-items: center; }
.dl__files span { font-size: var(--step--1); color: var(--dusk); }
.dl__note { font-size: var(--step--1); color: var(--dusk); max-width: 36ch; }
</style>
