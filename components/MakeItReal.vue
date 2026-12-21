<script setup lang="ts">
/** Product picker shown after the drawing (SPEC §5 step 6): file, print or framed print. */
import type { SignId } from '~/lib/orbits'
import type { ThemeId } from '~/lib/themes'
import {
  DOWNLOAD_DAYS, FRAME_COLORS, PRODUCTS, SHIP_COUNTRIES, formatPrice, zoneFor,
  type FrameColor, type ProductId,
} from '~/config/products'

const props = defineProps<{
  sign: SignId
  date: string
  duration: 'cycle' | 'sinceBirth'
  endDate?: string
  theme: ThemeId
  name?: string
  /** Couples: the second birthday and name. */
  date2?: string
  sign2?: SignId
  name2?: string
}>()
const couple = computed(() => Boolean(props.date2))

const choices = (['digital', 'print', 'framed'] as ProductId[]).map((id) => PRODUCTS[id]).filter((p) => p.available)
const productId = ref<ProductId>('framed')
const product = computed(() => PRODUCTS[productId.value])
const physical = computed(() => product.value.kind === 'physical')

const frame = ref<FrameColor>('black')
const printName = ref(props.name ?? '')
const printName2 = ref(props.name2 ?? '')
const printTime = ref('')
const printPlace = ref('')
const consent = ref(false)

// Countries we ship to, named in English, sorted; default from the browser's region.
const country = ref('CH')
const countries = ref<{ code: string; name: string }[]>(SHIP_COUNTRIES.map((code) => ({ code, name: code })))
onMounted(() => {
  const names = new Intl.DisplayNames(['en'], { type: 'region' })
  countries.value = SHIP_COUNTRIES.map((code) => ({ code, name: names.of(code) ?? code }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const region = navigator.language.split('-')[1]?.toUpperCase()
  if (region && SHIP_COUNTRIES.includes(region)) country.value = region
})
const zone = computed(() => zoneFor(country.value))

const view = computed(() => (productId.value === 'digital' ? 'file' : productId.value === 'framed' ? 'framed' : 'print'))
const previewLabel = computed(() => productId.value === 'digital'
  ? 'Preview of the print file, with your text under the drawing'
  : productId.value === 'framed'
    ? `Your print in a ${FRAME_COLORS[frame.value].label.toLowerCase()} frame, leaning on a shelf`
    : 'Your print on paper, leaning on a shelf')

const buttonText = computed(() => {
  const p = product.value
  if (!physical.value) return `Buy the print file, ${formatPrice(p.amount)}`
  return `Buy the ${p.label.toLowerCase()}, ${formatPrice(p.amount + (zone.value?.amount ?? 0))}`
})

const state = ref<'idle' | 'working' | 'error'>('idle')
const error = ref('')

async function buy() {
  error.value = ''
  if (!physical.value && !consent.value) {
    state.value = 'error'
    error.value = 'Tick the box above to confirm the immediate download.'
    return
  }
  state.value = 'working'
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        product: productId.value,
        consent: physical.value ? undefined : true,
        frame: productId.value === 'framed' ? frame.value : undefined,
        country: physical.value ? country.value : undefined,
        date: props.date, sign: props.sign, duration: props.duration, today: props.endDate, theme: props.theme,
        date2: props.date2, sign2: props.sign2, name2: couple.value ? printName2.value : undefined,
        name: printName.value, time: couple.value ? undefined : printTime.value, place: printPlace.value,
      }),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.url) throw new Error(data?.message ?? `The server answered ${res.status}.`)
    window.location.href = data.url
  } catch (e) {
    state.value = 'error'
    error.value = `Checkout could not start. ${(e as Error).message}`
  }
}
</script>

<template>
  <section class="keep" aria-labelledby="keep-title">
    <div class="keep__preview">
      <ProductPreview
        :sign="sign" :date="date" :duration="duration" :end-date="endDate" :theme="theme"
        :name="printName" :time="couple ? undefined : printTime" :place="printPlace"
        :date2="date2" :sign2="sign2" :name2="printName2"
        :view="view" :frame="FRAME_COLORS[frame].hex" :label="previewLabel"
      />
    </div>

    <form class="keep__form" novalidate @submit.prevent="buy">
      <h2 id="keep-title">Make it real</h2>

      <fieldset class="picker">
        <legend class="visually-hidden">What to order</legend>
        <label v-for="p in choices" :key="p.id" class="picker__row" :class="{ 'is-on': productId === p.id }">
          <input v-model="productId" class="visually-hidden" type="radio" name="product" :value="p.id">
          <span class="picker__name">{{ p.label }}</span>
          <span class="picker__price">{{ formatPrice(p.amount) }}</span>
          <span class="picker__summary">{{ p.summary }}</span>
        </label>
      </fieldset>

      <fieldset v-if="product.frameColors" class="frames">
        <legend>Frame</legend>
        <label v-for="c in product.frameColors" :key="c" :class="{ 'is-on': frame === c }">
          <input v-model="frame" class="visually-hidden" type="radio" name="frame" :value="c">
          <span class="frames__swatch" :style="{ background: FRAME_COLORS[c].hex }" aria-hidden="true" />
          {{ FRAME_COLORS[c].label }}
        </label>
      </fieldset>

      <div class="fields">
        <label class="field">
          <span>{{ couple ? 'First name' : 'Name on the print' }}</span>
          <input v-model="printName" type="text" maxlength="40" autocomplete="given-name">
        </label>
        <label v-if="couple" class="field">
          <span>Second name</span>
          <input v-model="printName2" type="text" maxlength="40">
        </label>
        <label v-else class="field">
          <span>Time of birth <small>(optional)</small></span>
          <input v-model="printTime" type="text" maxlength="20" placeholder="14:30">
        </label>
        <label class="field field--wide">
          <span v-if="couple">Line under your dates <small>(optional)</small></span>
          <span v-else>Place of birth <small>(optional)</small></span>
          <input v-model="printPlace" type="text" maxlength="60" :placeholder="couple ? 'Zürich, since 2015' : 'Zürich'">
        </label>
        <label v-if="physical" class="field field--wide">
          <span>Ship to</span>
          <select v-model="country">
            <option v-for="c in countries" :key="c.code" :value="c.code">{{ c.name }}</option>
          </select>
        </label>
      </div>

      <p v-if="physical && zone" class="keep__ship">
        Shipping {{ formatPrice(zone.amount) }}, usually {{ zone.days[0] }}–{{ zone.days[1] }} working days. Printed to order for you, so it cannot be returned unless it arrives damaged or faulty.
      </p>
      <template v-else-if="!physical">
        <p class="keep__ship">Sent by email right after payment; the link works for {{ DOWNLOAD_DAYS }} days.</p>
        <label class="keep__consent">
          <input v-model="consent" type="checkbox" required>
          <span>Send me the files right away. I understand that once the download starts, I can no longer withdraw from this purchase.</span>
        </label>
      </template>

      <button class="btn btn--solid" type="submit" :disabled="state === 'working'">
        {{ state === 'working' ? 'Opening checkout…' : buttonText }}
      </button>
      <p v-if="state === 'error'" class="keep__error" role="alert">{{ error }}</p>
      <p class="keep__fine">Payment by Stripe. <NuxtLink to="/legal/terms">Terms</NuxtLink> and <NuxtLink to="/legal/privacy">privacy</NuxtLink>.</p>
    </form>
  </section>
</template>

<style scoped>
.keep {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  align-items: start;
  gap: 2.5rem clamp(2rem, 5vw, 4.5rem);
  max-width: 76rem;
  margin: 0 auto;
  padding: 3.5rem var(--gutter) 5rem;
  border-top: 1px solid color-mix(in srgb, var(--page-text) 18%, transparent);
}
.keep__preview { position: sticky; top: 2rem; }
.keep h2 { font-size: var(--step-3); color: var(--page-text); margin-bottom: 1.25rem; }

.picker { border: 0; margin: 0 0 1.5rem; padding: 0; }
.picker__row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.15rem 1rem;
  padding: 0.85rem 0 0.85rem 1rem;
  border-top: 1px solid color-mix(in srgb, var(--page-text) 14%, transparent);
  border-left: 2px solid transparent;
  cursor: pointer;
}
.picker__row:last-of-type { border-bottom: 1px solid color-mix(in srgb, var(--page-text) 14%, transparent); }
.picker__row.is-on { border-left-color: var(--page-text); }
.picker__row:has(input:focus-visible) { outline: 2px solid var(--page-text); outline-offset: 2px; }
.picker__name { font: 400 var(--step-1) / 1.3 var(--serif); color: var(--page-text); }
.picker__price { font-variant-numeric: tabular-nums; color: var(--page-text); }
.picker__summary { grid-column: 1 / -1; font-size: var(--step--1); color: var(--page-muted); max-width: 40ch; }

.frames { border: 0; margin: 0 0 1.5rem; padding: 0; display: flex; flex-wrap: wrap; gap: 0.25rem 1.25rem; font-size: var(--step--1); color: var(--page-muted); }
.frames legend { width: 100%; margin-bottom: 0.25rem; }
.frames label { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; cursor: pointer; }
.frames label.is-on { color: var(--page-text); }
.frames__swatch { width: 1.25rem; height: 1.25rem; border-radius: 2px; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12); }
.frames label.is-on .frames__swatch { box-shadow: 0 0 0 2px var(--page-bg), 0 0 0 3px var(--page-text); }
.frames label:has(input:focus-visible) .frames__swatch { outline: 2px solid var(--page-text); outline-offset: 4px; }

.fields { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem 1.25rem; margin-bottom: 1.25rem; }
.field { display: grid; gap: 0.3rem; font-size: var(--step--1); color: var(--page-muted); }
.field--wide { grid-column: 1 / -1; }
.field small { font-size: inherit; opacity: 0.8; }
.field input, .field select {
  font: 400 var(--step-1) / 1.2 var(--serif);
  color: var(--page-text);
  background: transparent;
  border: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--page-text) 25%, transparent);
  border-radius: 0;
  padding: 0.35rem 0 0.45rem;
  min-height: 2.75rem;
  width: 100%;
}
.field select { appearance: none; background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 10px) 55%, calc(100% - 5px) 55%; background-size: 5px 5px; background-repeat: no-repeat; }
.field select option { color: CanvasText; background: Canvas; }
.field input:focus-visible, .field select:focus-visible { outline: none; border-bottom-color: var(--page-text); box-shadow: 0 1px 0 var(--page-text); }
.field input::placeholder { color: var(--page-muted); opacity: 0.5; }

.keep__ship { font-size: var(--step--1); color: var(--page-muted); margin-bottom: 1.25rem; max-width: 46ch; }
.keep__consent { display: grid; grid-template-columns: auto 1fr; gap: 0.6rem; align-items: start; margin-bottom: 1.5rem; font-size: var(--step--1); cursor: pointer; }
.keep__consent input { margin: 0.25rem 0 0; accent-color: var(--ink); width: 1.05rem; height: 1.05rem; }
.keep__error { margin-top: 0.75rem; font-size: var(--step--1); color: var(--error); }
.keep__fine { margin-top: 1rem; font-size: var(--step--1); color: var(--page-muted); }

@media (max-width: 52rem) {
  .keep { grid-template-columns: minmax(0, 1fr); }
  .keep__preview { position: static; }
}
</style>
