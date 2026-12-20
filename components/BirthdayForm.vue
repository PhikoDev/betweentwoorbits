<script setup lang="ts">
import { EARLIEST_BIRTHDAY, birthdayError, todayIso } from '~/utils/dates'

const props = defineProps<{ idPrefix: string }>()
const name = useRevealName()
const name2 = useRevealName2()
const date = ref('')
const date2 = ref('')
const couple = ref(false)
const error = ref<string | null>(null)
const error2 = ref<string | null>(null)
const max = ref('2100-01-01')
onMounted(() => { max.value = todayIso() })

const id = (s: string) => `${props.idPrefix}-${s}`

async function addSecond() {
  couple.value = true
  await nextTick()
  document.getElementById(id('name2'))?.focus()
}

function removeSecond() {
  couple.value = false
  date2.value = ''
  name2.value = ''
  error2.value = null
}

async function submit() {
  error.value = birthdayError(date.value)
  error2.value = couple.value ? birthdayError(date2.value) : null
  if (error.value || error2.value) return
  name.value = name.value.trim().slice(0, 40)
  name2.value = couple.value ? name2.value.trim().slice(0, 40) : ''
  await navigateTo({ path: '/draw', query: couple.value ? { d: date.value, d2: date2.value } : { d: date.value } })
}
</script>

<template>
  <form class="bform" :class="{ 'is-couple': couple }" novalidate @submit.prevent="submit">
    <div class="bform__person">
      <div class="bform__field">
        <label :for="id('name')">First name <span class="bform__opt">(optional)</span></label>
        <input :id="id('name')" v-model="name" type="text" autocomplete="given-name" maxlength="40" spellcheck="false">
      </div>
      <div class="bform__field">
        <label :for="id('date')">Birthday</label>
        <input
          :id="id('date')" v-model="date" type="date" required
          :min="EARLIEST_BIRTHDAY" :max="max"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? id('error') : undefined"
        >
      </div>
    </div>

    <div v-if="couple" class="bform__person">
      <div class="bform__field">
        <label :for="id('name2')">Their first name <span class="bform__opt">(optional)</span></label>
        <input :id="id('name2')" v-model="name2" type="text" maxlength="40" spellcheck="false">
      </div>
      <div class="bform__field">
        <label :for="id('date2')">Their birthday</label>
        <input
          :id="id('date2')" v-model="date2" type="date" required
          :min="EARLIEST_BIRTHDAY" :max="max"
          :aria-invalid="error2 ? 'true' : undefined"
          :aria-describedby="error2 ? id('error2') : undefined"
        >
      </div>
    </div>

    <div class="bform__actions">
      <button class="btn btn--solid" type="submit">{{ couple ? 'Draw our sky' : 'Draw my sky' }}</button>
      <button v-if="!couple" class="btn btn--quiet" type="button" @click="addSecond">Add a second birthday</button>
      <button v-else class="btn btn--quiet" type="button" @click="removeSecond">Just one birthday</button>
    </div>
    <p v-if="error" :id="id('error')" class="bform__error" role="alert">{{ error }}</p>
    <p v-if="error2" :id="id('error2')" class="bform__error" role="alert">Second birthday: {{ error2 }}</p>
  </form>
</template>

<style scoped>
.bform {
  display: grid;
  gap: 1.25rem;
  width: 100%;
  max-width: 34rem;
  text-align: left;
}
.bform__person {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1rem 1.25rem;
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
.bform__actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.5rem 1rem; margin-top: 0.5rem; }
.bform__actions .btn--quiet { color: var(--dusk); font-size: var(--step--1); }
.bform__error { color: #a33a4f; font-size: var(--step--1); text-align: center; }
</style>
