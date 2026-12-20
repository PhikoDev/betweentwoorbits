<script setup lang="ts">
import { EARLIEST_BIRTHDAY, birthdayError, todayIso } from '~/utils/dates'

const props = defineProps<{ idPrefix: string }>()
const name = useRevealName()
const date = ref('')
const error = ref<string | null>(null)
const max = ref('2100-01-01')
onMounted(() => { max.value = todayIso() })

async function submit() {
  error.value = birthdayError(date.value)
  if (error.value) return
  name.value = name.value.trim().slice(0, 40)
  await navigateTo({ path: '/draw', query: { d: date.value } })
}
</script>

<template>
  <form class="bform" novalidate @submit.prevent="submit">
    <div class="bform__field">
      <label :for="`${props.idPrefix}-name`">First name <span class="bform__opt">(optional)</span></label>
      <input :id="`${props.idPrefix}-name`" v-model="name" type="text" autocomplete="given-name" maxlength="40" spellcheck="false">
    </div>
    <div class="bform__field">
      <label :for="`${props.idPrefix}-date`">Birthday</label>
      <input
        :id="`${props.idPrefix}-date`" v-model="date" type="date" required
        :min="EARLIEST_BIRTHDAY" :max="max"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? `${props.idPrefix}-error` : undefined"
      >
    </div>
    <button class="btn btn--solid bform__go" type="submit">Draw my sky</button>
    <p v-if="error" :id="`${props.idPrefix}-error`" class="bform__error" role="alert">{{ error }}</p>
  </form>
</template>

<style scoped>
.bform {
  display: grid;
  grid-template-columns: minmax(9rem, 1fr) minmax(10rem, 1fr) auto;
  align-items: end;
  gap: 1rem 1.25rem;
  width: 100%;
  max-width: 40rem;
  text-align: left;
}
.bform__field { display: grid; gap: 0.3rem; }
label {
  font-size: var(--step--1);
  color: var(--dusk);
}
.bform__opt { color: var(--dusk); opacity: 0.8; }
input {
  font: 400 var(--step-1) / 1.2 var(--serif);
  color: var(--text);
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--hair);
  border-radius: 0;
  padding: 0.35rem 0 0.45rem;
  min-height: 2.75rem;
  width: 100%;
}
input:hover { border-bottom-color: var(--dusk); }
input:focus-visible { outline: none; border-bottom: 1px solid var(--ink); box-shadow: 0 1px 0 var(--ink); }
input[aria-invalid="true"] { border-bottom-color: #a33a4f; }
.bform__go { white-space: nowrap; }
.bform__error {
  grid-column: 1 / -1;
  color: #a33a4f;
  font-size: var(--step--1);
}
@media (max-width: 40rem) {
  .bform { grid-template-columns: 1fr 1fr; }
  .bform__go { grid-column: 1 / -1; }
}
</style>
