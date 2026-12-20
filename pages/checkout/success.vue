<script setup lang="ts">
useHead({ title: 'Thank you: between two orbits', meta: [{ name: 'robots', content: 'noindex' }] })

const route = useRoute()
const sessionId = computed(() => String(route.query.session_id ?? ''))
const state = ref<'waiting' | 'unpaid' | 'error'>('waiting')
const message = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
let tries = 0

async function check() {
  tries++
  try {
    const res = await $fetch<{ status: string; token?: string }>('/api/checkout/status', { query: { session_id: sessionId.value } })
    if (res.status === 'ready' && res.token) return navigateTo(`/download/${res.token}`, { replace: true })
    if (res.status === 'pending' && tries > 20) {
      state.value = 'unpaid'
      return
    }
  } catch (e) {
    const err = e as { data?: { message?: string } }
    if (tries > 3) {
      state.value = 'error'
      message.value = err.data?.message ?? 'Your order status could not be loaded.'
      return
    }
  }
  timer = setTimeout(check, Math.min(4000, 1000 + tries * 300))
}

onMounted(check)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div>
    <SiteHeader />
    <main class="done" aria-live="polite">
      <template v-if="state === 'waiting'">
        <h1>Thank you. Your drawing is being made.</h1>
        <p>We are setting it at 300 dpi with your text. This takes a few seconds; the download appears here and arrives by email.</p>
      </template>
      <template v-else-if="state === 'unpaid'">
        <h1>We have not received the payment yet</h1>
        <p>Some payment methods take a little longer. As soon as it arrives, we email you the download link.</p>
      </template>
      <template v-else>
        <h1>Your order is safe</h1>
        <p>{{ message }} If you paid, the download link arrives by email. Reload this page to try again.</p>
      </template>
    </main>
    <SiteFooter />
  </div>
</template>

<style scoped>
.done {
  max-width: var(--measure);
  margin: 0 auto;
  padding: 18vh var(--gutter);
  text-align: center;
  display: grid;
  gap: 1.25rem;
}
.done h1 { font-size: var(--step-3); color: var(--ink); }
.done p { color: var(--dusk); }
</style>
