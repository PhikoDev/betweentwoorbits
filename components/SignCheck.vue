<script setup lang="ts">
/**
 * Shown only on the day the Sun changed sign (about one day a month): the sign then depends
 * on the time and place of birth. The visitor picks the sign they know, or gives time and place
 * and we work it out. On every other day it stays hidden and just reports the day's sign.
 * The place is a time zone (picked by its city), so nothing is looked up online.
 */
import { signAtBirth, signChangeIn, signOnDay, type SignId } from '~/lib/orbits'
import { longDate, signName } from '~/lib/reveal/copy'
import { birthdayError } from '~/utils/dates'

const props = defineProps<{ date: string; idPrefix: string; who: 'you' | 'they' }>()
const sign = defineModel<SignId | null>({ default: null })
const time = defineModel<string>('time', { default: '' })

const timeZone = ref('UTC')
const zones = ref<{ id: string; label: string }[]>([])
onMounted(() => {
  timeZone.value = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const ids: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [timeZone.value]
  if (!ids.includes(timeZone.value)) ids.push(timeZone.value)
  zones.value = ids
    .map((id) => {
      const parts = id.split('/')
      const city = parts[parts.length - 1]!.replace(/_/g, ' ')
      return { id, label: parts.length > 1 ? `${city} (${parts[0]!.replace(/_/g, ' ')})` : city }
    })
    .sort((a, b) => a.label.localeCompare(b.label))
})

const valid = computed(() => !birthdayError(props.date))
const change = computed(() => (valid.value ? signChangeIn(props.date, timeZone.value) : null))
const picked = ref<SignId | null>(null)
const fromTime = computed<SignId | null>(() => {
  if (!change.value || !/^\d{1,2}:\d{2}$/.test(time.value)) return null
  return signAtBirth(props.date, time.value, timeZone.value)
})
const place = computed(() => zones.value.find((z) => z.id === timeZone.value)?.label.replace(/ \(.*\)$/, '') ?? timeZone.value)
const changeTime = computed(() => change.value
  ? new Intl.DateTimeFormat('en-GB', { timeZone: timeZone.value, hour: '2-digit', minute: '2-digit' }).format(change.value.at)
  : '')

// Keep the parent's sign in step: the day's sign, the time's answer, or the one picked by hand.
watchEffect(() => {
  if (!valid.value) sign.value = null
  else if (!change.value) sign.value = signOnDay(props.date, timeZone.value)
  else sign.value = fromTime.value ?? picked.value
})
// A new date or place starts the question again.
watch(() => [props.date, timeZone.value], () => { picked.value = null })

const id = (s: string) => `${props.idPrefix}-${s}`
const article = (s: SignId) => (/^[AEIOU]/.test(signName(s)) ? 'an' : 'a')
</script>

<template>
  <div v-if="change" class="signcheck" role="group" :aria-labelledby="id('q')">
    <p :id="id('q')" class="signcheck__q">
      On {{ longDate(date) }} the Sun moved from {{ signName(change.before) }} into {{ signName(change.after) }},
      at {{ changeTime }} in {{ place }} time. {{ who === 'you' ? 'Which one are you?' : 'Which one are they?' }}
    </p>
    <div class="signcheck__pick">
      <label v-for="s in [change.before, change.after]" :key="s" :class="{ 'is-on': sign === s }">
        <input
          v-model="picked" class="visually-hidden" type="radio" :name="id('sign')" :value="s"
          :disabled="Boolean(fromTime)"
        >
        {{ signName(s) }}
      </label>
    </div>
    <div class="signcheck__exact">
      <p class="signcheck__hint">Not sure? Add the time and place of birth.</p>
      <div class="signcheck__fields">
        <label :for="id('time')">Time of birth
          <input :id="id('time')" v-model="time" type="time">
        </label>
        <label :for="id('zone')">Place of birth
          <select :id="id('zone')" v-model="timeZone">
            <option v-for="z in zones" :key="z.id" :value="z.id">{{ z.label }}</option>
          </select>
        </label>
      </div>
      <p class="signcheck__note">Pick your city, or the nearest one in the same time zone.</p>
      <p v-if="fromTime" class="signcheck__result" role="status">
        Born at {{ time }} in {{ place }}: {{ who === 'you' ? 'you are' : 'they are' }} {{ article(fromTime) }} {{ signName(fromTime) }}.
      </p>
    </div>
  </div>
</template>

<style scoped>
.signcheck {
  grid-column: 1 / -1;
  display: grid;
  gap: 0.75rem;
  padding: 1rem 1.1rem;
  border: 1px solid var(--hair);
  border-radius: 0.75rem;
  text-align: left;
}
.signcheck__q { font: 400 var(--step-0) / 1.5 var(--serif); color: var(--text); }
.signcheck__pick { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.signcheck__pick label {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 2.5rem;
  padding: 0 1.1rem;
  border: 1px solid var(--hair);
  border-radius: 999px;
  font: 500 var(--step--1) / 1 var(--sans);
  color: var(--ink);
  cursor: pointer;
}
.signcheck__pick label.is-on { background: var(--ink); border-color: var(--ink); color: var(--sky); }
.signcheck__pick label:has(:focus-visible) { outline: 2px solid var(--ink); outline-offset: 2px; }
.signcheck__pick label:has(:disabled) { cursor: default; }
.signcheck__hint, .signcheck__note { font-size: var(--step--1); color: var(--dusk); }
.signcheck__fields { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr); gap: 0.75rem 1rem; margin-top: 0.35rem; }
.signcheck__fields label { display: grid; gap: 0.25rem; font-size: var(--step--1); color: var(--dusk); }
.signcheck__fields input, .signcheck__fields select {
  font: 400 var(--step-0) / 1.2 var(--sans);
  color: var(--text);
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--hair);
  border-radius: 0;
  padding: 0.35rem 0;
  min-height: 2.5rem;
  width: 100%;
}
.signcheck__fields select option { color: CanvasText; background: Canvas; }
.signcheck__fields :focus-visible { outline: none; border-bottom-color: var(--ink); box-shadow: 0 1px 0 var(--ink); }
.signcheck__result { font: italic 300 var(--step-0) / 1.4 var(--serif-italic); color: var(--ink); }
@media (max-width: 30rem) { .signcheck__fields { grid-template-columns: 1fr; } }
</style>
