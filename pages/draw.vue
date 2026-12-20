<script setup lang="ts">
/**
 * The personal reveal (SPEC §5). Everything is computed here in the browser from the
 * birthday; the canvas plays the same scene the share video records.
 */
import { computeOrbits, signFromDate, type OrbitGeometry } from '~/lib/orbits'
import { createScene, type RevealCtx, type Scene } from '~/lib/reveal/scene'
import { longDate, signName } from '~/lib/reveal/copy'
import { drawFrame, type Ctx2D } from '~/lib/render/canvas'
import { THEMES, FONT_DISPLAY_ITALIC, FONT_UI, type ThemeId } from '~/lib/themes'
import { birthdayError, todayIso } from '~/utils/dates'
import { saveBlob } from '~/utils/download'
import { createTonePlayer } from '~/utils/tones'
import { PRODUCTS, DOWNLOAD_DAYS, formatPrice } from '~/config/products'

useHead({ title: 'Your sky, drawn', meta: [{ name: 'robots', content: 'noindex' }] })

const route = useRoute()
const storedName = useRevealName()
const date = computed(() => String(route.query.d ?? ''))
// A name in the URL only comes from a link someone chose to share with their name.
const name = computed(() => (typeof route.query.n === 'string' ? route.query.n.slice(0, 40) : storedName.value) || '')
const error = ref<string | null>(null)

const span = ref<'cycle' | 'sinceBirth'>(route.query.span === 'life' ? 'sinceBirth' : 'cycle')
const themeId = ref<ThemeId>('lavender')
const theme = computed(() => THEMES[themeId.value])

const stage = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const phase = ref<'loading' | 'playing' | 'done'>('loading')
const soundOn = ref(false)
const liveText = ref('')
const caption = ref('Your drawing')

let geom: OrbitGeometry | null = null
let scene: Scene | null = null
let raf = 0
let stillTimer: ReturnType<typeof setTimeout> | undefined
let t = 0
let tStart = 0
let lastEventT = -1
let tones: ReturnType<typeof createTonePlayer> | null = null
let observer: ResizeObserver | undefined
let reduce = false

const sign = computed(() => (date.value && !birthdayError(date.value) ? signFromDate(date.value) : null))

function buildGeometry() {
  geom = computeOrbits({
    sign: sign.value!,
    birthDate: date.value,
    duration: span.value,
    endDate: span.value === 'sinceBirth' ? todayIso() : undefined,
  })
}

function buildScene() {
  const el = stage.value, c = canvas.value
  if (!el || !c || !geom) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  c.width = Math.round(el.clientWidth * dpr)
  c.height = Math.round(el.clientHeight * dpr)
  const cssBase = Math.min(20, Math.max(15, el.clientWidth * 0.011 + 11))
  scene = createScene({
    geom,
    width: c.width,
    height: c.height,
    fontPx: cssBase * dpr,
    insetTop: 3.25 * 17 * dpr,
    theme: theme.value,
    name: name.value,
    sinceBirth: span.value === 'sinceBirth',
    createLayer: (w, h) => {
      const layer = document.createElement('canvas')
      layer.width = w
      layer.height = h
      return { canvas: layer, ctx: layer.getContext('2d') as unknown as RevealCtx }
    },
  })
  caption.value = scene.copy.caption
}

function paint() {
  const ctx = canvas.value?.getContext('2d')
  if (ctx && scene) scene.render(ctx as unknown as RevealCtx, t)
}

function frame(now: number) {
  if (!scene) return
  t = (now - tStart) / 1000
  if (soundOn.value && tones) {
    for (const e of scene.events) if (e.t > lastEventT && e.t <= t) tones.play(e.kind)
  }
  lastEventT = t
  if (t >= scene.duration) {
    t = scene.duration
    paint()
    finish()
    return
  }
  paint()
  raf = requestAnimationFrame(frame)
}

function finish() {
  stopAll()
  phase.value = 'done'
  if (scene) liveText.value = `${scene.copy.signature} ${scene.copy.caption}.`
}

function stopAll() {
  cancelAnimationFrame(raf)
  clearTimeout(stillTimer)
}

function play(from = 0) {
  stopAll()
  if (!scene) return
  phase.value = 'playing'
  liveText.value = scene.copy.prelude
  if (reduce) {
    // Reduced motion: the prelude as a still, then the finished drawing.
    t = scene.preludeStill
    paint()
    stillTimer = setTimeout(() => { t = scene!.duration; paint(); finish() }, 2500)
    return
  }
  t = from
  lastEventT = from
  tStart = performance.now() - from * 1000
  raf = requestAnimationFrame(frame)
}

function skip() {
  if (!scene) return
  t = scene.duration
  paint()
  finish()
}

function replay() {
  play(0)
}

function toggleSound() {
  soundOn.value = !soundOn.value
  if (soundOn.value && !tones) tones = createTonePlayer()
}

/** Rebuild for a new span or theme and show the finished drawing. */
function rebuild(keepPlaying: boolean) {
  buildGeometry()
  buildScene()
  if (keepPlaying && phase.value === 'playing') return
  t = scene ? scene.duration : 0
  paint()
}

watch(span, () => {
  const query = { ...route.query, span: span.value === 'sinceBirth' ? 'life' : undefined }
  void navigateTo({ query }, { replace: true })
  rebuild(false)
})
watch(themeId, () => rebuild(false))

onMounted(async () => {
  error.value = birthdayError(date.value)
  if (error.value) return
  reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Canvas text needs the web fonts loaded before the first frame.
  await Promise.all([
    document.fonts.load(`italic 400 20px ${FONT_DISPLAY_ITALIC}`),
    document.fonts.load('400 20px "Bodoni Moda Variable"'),
    document.fonts.load(`400 16px ${FONT_UI}`),
  ]).catch(() => {})
  buildGeometry()
  buildScene()
  observer = new ResizeObserver(() => {
    const el = stage.value, c = canvas.value
    if (!el || !c) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    if (Math.abs(c.width - el.clientWidth * dpr) < 2 && Math.abs(c.height - el.clientHeight * dpr) < 2) return
    buildScene()
    paint()
  })
  if (stage.value) observer.observe(stage.value)
  play(0)
})

onBeforeUnmount(() => {
  stopAll()
  observer?.disconnect()
  tones?.close()
})

// ---- After the drawing: share and download ----

const fileBase = computed(() => `betweentwoorbits-${sign.value}-${date.value}${span.value === 'sinceBirth' ? '-since-birth' : ''}`)
const videoState = ref<'idle' | 'working' | 'error'>('idle')
const videoError = ref('')

async function downloadVideo() {
  videoState.value = 'working'
  videoError.value = ''
  try {
    const res = await fetch('/api/render', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        date: date.value,
        name: name.value || undefined,
        duration: span.value,
        today: todayIso(),
        theme: themeId.value,
        format: 'mp4',
        size: '1080x1920',
      }),
    })
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? `The server answered ${res.status}.`)
    const blob = await res.blob()
    const file = new File([blob], `${fileBase.value}.mp4`, { type: 'video/mp4' })
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ files: [file], title: 'My sky, drawn' }).catch(() => saveBlob(blob, file.name))
    } else saveBlob(blob, file.name)
    videoState.value = 'idle'
  } catch (e) {
    videoState.value = 'error'
    videoError.value = `The video could not be made. ${(e as Error).message} Try again in a moment.`
  }
}

/** Preview picture: the finished drawing with its caption, marked as a preview. */
async function downloadPicture() {
  if (!geom || !scene) return
  const W = 2000, H = 2400, side = 1760
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  ctx.fillStyle = theme.value.background
  ctx.fillRect(0, 0, W, H)
  const art = document.createElement('canvas')
  art.width = side
  art.height = side
  drawFrame(art.getContext('2d') as unknown as Ctx2D, geom, { size: side, theme: theme.value })
  ctx.drawImage(art, (W - side) / 2, 120)
  ctx.textAlign = 'center'
  ctx.fillStyle = theme.value.text
  ctx.font = `italic 400 64px ${FONT_DISPLAY_ITALIC}`
  ctx.fillText(scene.copy.signature, W / 2, 2010)
  ctx.fillStyle = theme.value.muted
  ctx.font = `400 34px ${FONT_UI}`
  ctx.fillText(scene.copy.caption, W / 2, 2090)
  ctx.globalAlpha = 0.6
  ctx.font = `500 28px ${FONT_UI}`
  ctx.fillText('Preview from betweentwoorbits', W / 2, 2300)
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
  if (blob) saveBlob(blob, `${fileBase.value}-preview.png`)
}

const withName = ref(false)
const copied = ref(false)
async function copyLink() {
  const url = new URL(window.location.href)
  url.search = ''
  url.searchParams.set('d', date.value)
  if (span.value === 'sinceBirth') url.searchParams.set('span', 'life')
  if (withName.value && name.value) url.searchParams.set('n', name.value)
  await navigator.clipboard.writeText(url.toString())
  copied.value = true
  setTimeout(() => { copied.value = false }, 2500)
}

const themeOptions = Object.values(THEMES)

// ---- Make it real: the print file ----
const product = PRODUCTS.digital
const printName = ref('')
const printTime = ref('')
const printPlace = ref('')
const consent = ref(false)
const buyState = ref<'idle' | 'working' | 'error'>('idle')
const buyError = ref('')
const endDate = ref<string | undefined>()
watch(phase, (p) => { if (p === 'done' && !printName.value) printName.value = name.value })
watch(span, () => { endDate.value = span.value === 'sinceBirth' ? todayIso() : undefined }, { immediate: true })

async function buy() {
  buyError.value = ''
  if (!consent.value) {
    buyState.value = 'error'
    buyError.value = 'Tick the box above to confirm the immediate download.'
    return
  }
  buyState.value = 'working'
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        product: product.id, consent: true, date: date.value, duration: span.value, today: endDate.value,
        theme: themeId.value, name: printName.value, time: printTime.value, place: printPlace.value,
      }),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.url) throw new Error(data?.message ?? `The server answered ${res.status}.`)
    window.location.href = data.url
  } catch (e) {
    buyState.value = 'error'
    buyError.value = `Checkout could not start. ${(e as Error).message}`
  }
}
const summary = computed(() => sign.value ? `${signName(sign.value)}, ${longDate(date.value)}` : '')
</script>

<template>
  <div class="draw" :style="{ '--page-bg': theme.background, '--page-text': theme.text, '--page-muted': theme.muted }" :class="{ 'is-night': themeId === 'night' }">
    <template v-if="error">
      <SiteHeader />
      <main class="draw__error">
        <h1>Your sky needs a birthday</h1>
        <p>{{ error }}</p>
        <BirthdayForm id-prefix="retry" />
      </main>
    </template>

    <template v-else>
      <div class="draw__bar">
        <NuxtLink to="/" class="draw__mark">between two orbits</NuxtLink>
        <div class="draw__controls">
          <button class="btn btn--quiet" type="button" :aria-pressed="soundOn" @click="toggleSound">
            {{ soundOn ? 'Sound on' : 'Sound off' }}
          </button>
          <button v-if="phase === 'playing'" class="btn btn--quiet" type="button" @click="skip">Skip</button>
        </div>
      </div>

      <main>
        <div ref="stage" class="draw__stage">
          <canvas ref="canvas" role="img" :aria-label="caption" />
        </div>
        <p class="visually-hidden" aria-live="polite">{{ liveText }}</p>

        <section class="draw__after" :class="{ 'is-shown': phase === 'done' }" :aria-hidden="phase !== 'done'" :inert="phase !== 'done'" aria-label="Keep your drawing">
          <div class="draw__actions">
            <button class="btn btn--solid" type="button" :disabled="videoState === 'working'" @click="downloadVideo">
              {{ videoState === 'working' ? 'Making your video…' : 'Download video' }}
            </button>
            <button class="btn" type="button" @click="downloadPicture">Download picture</button>
            <button class="btn btn--quiet" type="button" @click="replay">Watch again</button>
          </div>
          <p v-if="videoState === 'working'" class="draw__note" role="status">This takes about half a minute. The video includes your name and birthday.</p>
          <p v-if="videoState === 'error'" class="draw__note draw__note--error" role="alert">{{ videoError }}</p>

          <div class="draw__options">
            <fieldset class="seg">
              <legend class="visually-hidden">How long to draw</legend>
              <label><input v-model="span" type="radio" value="cycle"> One full cycle</label>
              <label><input v-model="span" type="radio" value="sinceBirth"> Since you were born</label>
            </fieldset>
            <fieldset class="seg">
              <legend class="visually-hidden">Colours</legend>
              <label v-for="th in themeOptions" :key="th.id">
                <input v-model="themeId" class="visually-hidden" type="radio" :value="th.id">
                <span class="swatch" :style="{ background: th.background, borderColor: th.line }" aria-hidden="true"><span :style="{ background: th.line }" /></span>
                {{ th.label }}
              </label>
            </fieldset>
            <div class="share">
              <button class="btn btn--quiet" type="button" @click="copyLink">{{ copied ? 'Link copied' : 'Copy link' }}</button>
              <label v-if="name"><input v-model="withName" type="checkbox"> Include my name</label>
            </div>
          </div>
          <p class="draw__summary">{{ summary }}</p>
        </section>

        <section v-if="phase === 'done' && sign" class="keep" aria-labelledby="keep-title">
          <div class="keep__preview">
            <PrintPreview
              :sign="sign" :date="date" :duration="span" :end-date="endDate" :theme="themeId"
              :name="printName" :time="printTime" :place="printPlace"
            />
          </div>
          <form class="keep__form" novalidate @submit.prevent="buy">
            <h2 id="keep-title">Keep it in full resolution</h2>
            <p class="keep__what">{{ product.summary }} Your name, birthday and place are set under the drawing. Sent by email right after payment; the link works for {{ DOWNLOAD_DAYS }} days.</p>

            <div class="keep__fields">
              <label class="field">
                <span>Name on the print</span>
                <input v-model="printName" type="text" maxlength="40" autocomplete="given-name">
              </label>
              <label class="field">
                <span>Time of birth <small>(optional)</small></span>
                <input v-model="printTime" type="text" maxlength="20" placeholder="14:30">
              </label>
              <label class="field field--wide">
                <span>Place of birth <small>(optional)</small></span>
                <input v-model="printPlace" type="text" maxlength="60" placeholder="Zürich" autocomplete="address-level2">
              </label>
            </div>

            <label class="keep__consent">
              <input v-model="consent" type="checkbox" required>
              <span>Send me the files right away. I understand that once the download starts, I can no longer withdraw from this purchase.</span>
            </label>

            <button class="btn btn--solid" type="submit" :disabled="buyState === 'working'">
              {{ buyState === 'working' ? 'Opening checkout…' : `Buy the print file, ${formatPrice(product.amount)}` }}
            </button>
            <p v-if="buyState === 'error'" class="draw__note draw__note--error" role="alert">{{ buyError }}</p>
            <p class="keep__fine">Payment by Stripe. <NuxtLink to="/legal/terms">Terms</NuxtLink> and <NuxtLink to="/legal/privacy">privacy</NuxtLink>.</p>
          </form>
        </section>
      </main>
    </template>
  </div>
</template>

<style scoped>
.draw {
  min-height: 100svh;
  background: var(--page-bg);
  color: var(--page-text);
  transition: background-color 500ms ease;
}
.draw__bar {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem var(--gutter);
}
.draw__mark {
  white-space: nowrap;
  font: italic 400 var(--step-0) / 1 var(--serif);
  color: var(--page-muted);
  text-decoration: none;
}
.draw__controls { display: flex; gap: 0.25rem; white-space: nowrap; }
.draw__controls .btn, .draw__after .btn--quiet { color: var(--page-muted); font-size: var(--step--1); }

.draw__stage {
  height: calc(100svh - 6.5rem);
  min-height: 26rem;
  animation: sky-in 900ms ease both;
}
.draw__stage canvas { display: block; width: 100%; height: 100%; }
@keyframes sky-in { from { opacity: 0; } }

.draw__after {
  display: grid;
  justify-items: center;
  gap: 1.25rem;
  padding: 0.5rem var(--gutter) 3rem;
  opacity: 0;
  transform: translateY(0.5rem);
  transition: opacity 700ms ease, transform 700ms ease;
}
.draw__after.is-shown { opacity: 1; transform: none; }
.draw__actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.75rem; }
.draw__options {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 1rem 2.5rem;
  font-size: var(--step--1);
  color: var(--page-muted);
}
.draw__note { font-size: var(--step--1); color: var(--page-muted); text-align: center; max-width: 40ch; }
.draw__note--error { color: #a33a4f; }
.draw__summary { font: italic 400 var(--step-0) / 1.3 var(--serif); color: var(--page-muted); }

.seg { border: 0; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.25rem 1.25rem; }
.seg label, .share label { display: inline-flex; align-items: center; gap: 0.4rem; cursor: pointer; min-height: 2.75rem; }
.seg input, .share input { accent-color: var(--ink); margin: 0; }
.swatch {
  display: inline-grid;
  place-items: center;
  width: 1.1rem;
  height: 1.1rem;
  border-radius: 50%;
  border: 1px solid;
}
.swatch span { width: 0.35rem; height: 0.35rem; border-radius: 50%; }
label:has(input:checked) .swatch { box-shadow: 0 0 0 2px var(--page-bg), 0 0 0 3px var(--page-text); }
label:has(input:checked) { color: var(--page-text); }
label:has(input:focus-visible) .swatch { outline: 2px solid var(--page-text); outline-offset: 4px; }
.share { display: inline-flex; align-items: center; gap: 0.5rem; }

.is-night .btn:not(.btn--quiet) { border-color: var(--page-text); color: var(--page-text); }
.is-night .btn--solid { background: var(--page-text); color: var(--page-bg); }
.is-night .btn:not(.btn--quiet):hover { background: rgba(255, 255, 255, 0.06); }
.is-night .btn--solid:hover { background: var(--page-text); opacity: 0.9; }
.is-night :focus-visible { outline-color: var(--page-text); }

.keep {
  display: grid;
  grid-template-columns: minmax(0, 22rem) minmax(0, 28rem);
  justify-content: center;
  align-items: start;
  gap: 2.5rem clamp(2rem, 6vw, 5rem);
  padding: 3.5rem var(--gutter) 5rem;
  border-top: 1px solid color-mix(in srgb, var(--page-text) 18%, transparent);
}
.keep h2 { font-size: var(--step-3); color: var(--page-text); }
.keep__what { margin: 0.75rem 0 1.75rem; color: var(--page-muted); }
.keep__fields { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem 1.25rem; margin-bottom: 1.5rem; }
.field { display: grid; gap: 0.3rem; font-size: var(--step--1); color: var(--page-muted); }
.field--wide { grid-column: 1 / -1; }
.field small { font-size: inherit; opacity: 0.8; }
.field input {
  font: 400 var(--step-1) / 1.2 var(--serif);
  color: var(--page-text);
  background: transparent;
  border: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--page-text) 25%, transparent);
  border-radius: 0;
  padding: 0.35rem 0 0.45rem;
  min-height: 2.75rem;
}
.field input:focus-visible { outline: none; border-bottom-color: var(--page-text); box-shadow: 0 1px 0 var(--page-text); }
.field input::placeholder { color: var(--page-muted); opacity: 0.5; }
.keep__consent {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.6rem;
  align-items: start;
  margin-bottom: 1.5rem;
  font-size: var(--step--1);
  cursor: pointer;
}
.keep__consent input { margin: 0.25rem 0 0; accent-color: var(--ink); width: 1.05rem; height: 1.05rem; }
.keep__fine { margin-top: 1rem; font-size: var(--step--1); color: var(--page-muted); }
@media (max-width: 46rem) {
  .keep { grid-template-columns: minmax(0, 1fr); }
  .keep__preview { max-width: 20rem; justify-self: center; width: 100%; }
}

.draw__error {
  display: grid;
  justify-items: center;
  gap: 1.25rem;
  text-align: center;
  padding: 12vh var(--gutter);
}
.draw__error h1 { font-size: var(--step-3); color: var(--ink); }
</style>
