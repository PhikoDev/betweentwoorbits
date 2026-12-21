<script setup lang="ts">
import type { SignId } from '~/lib/orbits'
import { EARLIEST_BIRTHDAY, birthdayError, todayIso } from '~/utils/dates'

const props = defineProps<{ idPrefix: string; /** Start with two birthdays. */ couple?: boolean }>()
const name = useRevealName()
const name2 = useRevealName2()
const date = ref('')
const date2 = ref('')
const couple = ref(Boolean(props.couple))
// Each person's sign, from the Sun's position; null while the day of a sign change is unanswered.
const sign = ref<SignId | null>(null)
const sign2 = ref<SignId | null>(null)
const time = ref('')
const time2 = ref('')
const error = ref<string | null>(null)
const error2 = ref<string | null>(null)
const max = ref('2100-01-01')
onMounted(() => { max.value = todayIso() })

const id = (s: string) => `${props.idPrefix}-${s}`

watch(couple, (two) => {
  if (two) return
  date2.value = ''
  name2.value = ''
  error2.value = null
})

async function submit() {
  const pickSign = 'Choose the sign above, or add the time and place of birth.'
  error.value = birthdayError(date.value) ?? (sign.value ? null : pickSign)
  error2.value = couple.value ? birthdayError(date2.value) ?? (sign2.value ? null : pickSign) : null
  if (error.value || error2.value) return
  name.value = name.value.trim().slice(0, 40)
  name2.value = couple.value ? name2.value.trim().slice(0, 40) : ''
  const query: Record<string, string> = { d: date.value, s: sign.value! }
  if (couple.value) Object.assign(query, { d2: date2.value, s2: sign2.value! })
  await navigateTo({ path: '/draw', query })
}
</script>

<template>
  <form class="bform" :class="{ 'is-couple': couple }" novalidate @submit.prevent="submit">
    <fieldset class="bform__who">
      <legend class="visually-hidden">Who is the drawing for?</legend>
      <label :class="{ 'is-on': !couple }"><input v-model="couple" class="visually-hidden" type="radio" :value="false" :name="id('who')"> For me</label>
      <label :class="{ 'is-on': couple }"><input v-model="couple" class="visually-hidden" type="radio" :value="true" :name="id('who')"> For two</label>
    </fieldset>

    <div class="bform__person">
      <div class="bform__field">
        <label :for="id('name')">{{ couple ? 'Your first name' : 'First name' }} <span class="bform__opt">(optional)</span></label>
        <input :id="id('name')" v-model="name" type="text" autocomplete="given-name" maxlength="40" spellcheck="false">
      </div>
      <div class="bform__field">
        <label :for="id('date')">{{ couple ? 'Your birthday' : 'Birthday' }}</label>
        <input
          :id="id('date')" v-model="date" type="date" required
          :min="EARLIEST_BIRTHDAY" :max="max"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? id('error') : undefined"
        >
      </div>
      <SignCheck v-model="sign" v-model:time="time" :date="date" :id-prefix="id('sign')" who="you" />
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
      <SignCheck v-model="sign2" v-model:time="time2" :date="date2" :id-prefix="id('sign2')" who="they" />
    </div>

    <div class="bform__actions">
      <button class="btn btn--solid" type="submit">{{ couple ? 'Draw our sky' : 'Draw my sky' }}</button>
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
.bform__who {
  justify-self: center;
  display: inline-flex;
  margin: 0 0 0.25rem;
  padding: 0.2rem;
  border: 1px solid var(--hair);
  border-radius: 999px;
}
.bform__who label {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 2.5rem;
  padding: 0 1.25rem;
  border-radius: 999px;
  font: 500 var(--step--1) / 1 var(--sans);
  letter-spacing: 0.02em;
  color: var(--dusk);
  cursor: pointer;
  transition: background-color 160ms ease, color 160ms ease;
}
.bform__who label:hover { color: var(--ink); }
.bform__who label.is-on { background: var(--ink); color: var(--sky); }
.bform__who label:has(:focus-visible) { outline: 2px solid var(--ink); outline-offset: 2px; }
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
input[aria-invalid="true"] { border-bottom-color: var(--error); }
.bform__actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.5rem 1rem; margin-top: 0.5rem; }
.bform__actions .btn--quiet { color: var(--dusk); font-size: var(--step--1); }
.bform__error { color: var(--error); font-size: var(--step--1); text-align: center; }
</style>
