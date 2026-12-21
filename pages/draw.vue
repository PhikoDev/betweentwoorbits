<script setup lang="ts">
/**
 * The personal reveal (SPEC §5). Everything is computed here in the browser from the
 * birthday; the canvas plays the same scene the share video records.
 */
import { computeOrbits, isSignId, signFromDate, type OrbitGeometry, type SignId } from '~/lib/orbits'
import { createScene, type RevealCtx, type Scene } from '~/lib/reveal/scene'
import { longDate, signName } from '~/lib/reveal/copy'
import { drawFrame, type Ctx2D } from '~/lib/render/canvas'
import { THEMES, FONT_DISPLAY, FONT_DISPLAY_ITALIC, FONT_UI, type ThemeId } from '~/lib/themes'
import { birthdayError, todayIso } from '~/utils/dates'
import { shareQuery } from '~/utils/share'
import { shareText } from '~/lib/reveal/share'
import { saveBlob } from '~/utils/download'
import { createTonePlayer } from '~/utils/tones'

useHead({ title: 'Your sky, drawn', meta: [{ name: 'robots', content: 'noindex' }] })

const route = useRoute()

// Link preview: the shared drawing, built from the link alone (names only if the link has them).
// Runs on the server too, so chat apps see it in the first HTML.
const { public: { siteUrl } } = useRuntimeConfig()
const shareMeta = computed(() => {
  const d = typeof route.query.d === 'string' ? route.query.d : ''
  const d2 = typeof route.query.d2 === 'string' ? route.query.d2 : ''
  if (birthdayError(d)) return null
  const couple = Boolean(d2) && !birthdayError(d2)
  const s = typeof route.query.s === 'string' && isSignId(route.query.s) ? route.query.s : signFromDate(d)
  const s2 = typeof route.query.s2 === 'string' && isSignId(route.query.s2) ? route.query.s2 : undefined
  const geom = computeOrbits({ sign: s, birthDate: d, partner: couple ? { birthDate: d2, sign: s2 } : undefined })
  const n = typeof route.query.n === 'string' ? route.query.n.slice(0, 40) : undefined
  const n2 = couple && typeof route.query.n2 === 'string' ? route.query.n2.slice(0, 40) : undefined
  return { text: shareText(geom, n, n2), query: shareQuery(route.query).toString() }
})
useSeoMeta({
  ogTitle: () => shareMeta.value?.text.ogTitle,
  ogDescription: () => shareMeta.value?.text.description,
  ogImage: () => shareMeta.value ? `${siteUrl}/api/og?${shareMeta.value.query}` : undefined,
  ogImageAlt: () => shareMeta.value?.text.alt,
  ogUrl: () => shareMeta.value ? `${siteUrl}/draw?${shareMeta.value.query}` : undefined,
})
const storedName = useRevealName()
const storedName2 = useRevealName2()
const date = computed(() => String(route.query.d ?? ''))
/** Couples: the second birthday. */
const date2 = computed(() => (typeof route.query.d2 === 'string' && route.query.d2 ? route.query.d2 : ''))
const isCouple = computed(() => Boolean(date2.value))
// A name in the URL only comes from a link someone chose to share with their name.
const name = computed(() => (typeof route.query.n === 'string' ? route.query.n.slice(0, 40) : storedName.value) || '')
const name2 = computed(() => (typeof route.query.n2 === 'string' ? route.query.n2.slice(0, 40) : storedName2.value) || '')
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

// The sign the form worked out (from the Sun's position, or the visitor's answer on a change day).
// Without one, the day's default.
const querySign = (v: unknown): SignId | undefined => (typeof v === 'string' && isSignId(v) ? v : undefined)
const sign = computed(() => (date.value && !birthdayError(date.value) ? querySign(route.query.s) ?? signFromDate(date.value) : null))
const sign2 = computed(() => (isCouple.value && !birthdayError(date2.value) ? querySign(route.query.s2) ?? signFromDate(date2.value) : undefined))

function buildGeometry() {
  geom = computeOrbits({
    sign: sign.value!,
    birthDate: date.value,
    duration: isCouple.value ? 'cycle' : span.value,
    endDate: !isCouple.value && span.value === 'sinceBirth' ? todayIso() : undefined,
    partner: isCouple.value ? { birthDate: date2.value, sign: sign2.value } : undefined,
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
    name2: name2.value,
    sinceBirth: !isCouple.value && span.value === 'sinceBirth',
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
// Before the first scene exists, a theme change has nothing to rebuild.
let sceneReady = false
watch(themeId, () => { if (sceneReady) rebuild(false) })

onMounted(async () => {
  // At night, the drawing starts in its night theme too (the visitor can still pick another).
  if (document.documentElement.dataset.mode === 'night') themeId.value = 'night'
  error.value = birthdayError(date.value) ?? (isCouple.value ? birthdayError(date2.value) : null)
  if (error.value) return
  reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Canvas text needs the web fonts loaded before the first frame.
  await Promise.all([
    document.fonts.load(`italic 300 20px ${FONT_DISPLAY_ITALIC}`),
    document.fonts.load(`400 20px ${FONT_DISPLAY}`),
    document.fonts.load(`400 16px ${FONT_UI}`),
  ]).catch(() => {})
  buildGeometry()
  buildScene()
  sceneReady = true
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

const fileBase = computed(() => isCouple.value
  ? `betweentwoorbits-${date.value}-and-${date2.value}`
  : `betweentwoorbits-${sign.value}-${date.value}${span.value === 'sinceBirth' ? '-since-birth' : ''}`)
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
        sign: sign.value,
        date2: date2.value || undefined,
        sign2: sign2.value,
        name: name.value || undefined,
        name2: name2.value || undefined,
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
  ctx.font = `italic 300 64px ${FONT_DISPLAY_ITALIC}`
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
  if (sign.value) url.searchParams.set('s', sign.value)
  if (isCouple.value) {
    url.searchParams.set('d2', date2.value)
    if (sign2.value) url.searchParams.set('s2', sign2.value)
  }
  else if (span.value === 'sinceBirth') url.searchParams.set('span', 'life')
  if (withName.value && name.value) url.searchParams.set('n', name.value)
  if (withName.value && isCouple.value && name2.value) url.searchParams.set('n2', name2.value)
  await navigator.clipboard.writeText(url.toString())
  copied.value = true
  setTimeout(() => { copied.value = false }, 2500)
}

const themeOptions = Object.values(THEMES)

// ---- Make it real ----
const endDate = ref<string | undefined>()
watch(span, () => { endDate.value = span.value === 'sinceBirth' ? todayIso() : undefined }, { immediate: true })

const summary = computed(() => {
  if (!sign.value) return ''
  if (isCouple.value && !birthdayError(date2.value)) {
    return `${signName(sign.value)} and ${signName(sign2.value!)}, ${longDate(date.value)} and ${longDate(date2.value)}`
  }
  return `${signName(sign.value)}, ${longDate(date.value)}`
})
</script>

<template>
  <div class="draw" :style="{ '--page-bg': theme.background, '--page-text': theme.text, '--page-muted': theme.muted }" :class="themeId === 'night' ? 'is-night mode-night' : 'mode-day'">
    <template v-if="error">
      <SiteHeader />
      <main class="draw__error">
        <h1>{{ isCouple ? 'Your sky needs two birthdays' : 'Your sky needs a birthday' }}</h1>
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
            <fieldset v-if="!isCouple" class="seg">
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
              <label v-if="name || name2"><input v-model="withName" type="checkbox"> {{ isCouple ? 'Include our names' : 'Include my name' }}</label>
            </div>
          </div>
          <p class="draw__summary">{{ summary }}</p>
        </section>

        <MakeItReal
          v-if="phase === 'done' && sign"
          :sign="sign" :date="date" :duration="isCouple ? 'cycle' : span" :end-date="isCouple ? undefined : endDate"
          :theme="themeId" :name="name" :date2="date2 || undefined" :sign2="sign2" :name2="name2"
        />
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
  font: italic 300 var(--step-0) / 1 var(--serif-italic);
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
.draw__note--error { color: var(--error); }
.draw__summary { font: italic 300 var(--step-0) / 1.3 var(--serif-italic); color: var(--page-muted); }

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

/* Night drawing: buttons in the drawing's cream, the picker's included (:deep). */
.is-night :deep(.btn:not(.btn--quiet)) { border-color: var(--page-text); color: var(--page-text); }
.is-night :deep(.btn:not(.btn--quiet):hover) { background: rgba(255, 255, 255, 0.06); }
.is-night :deep(.btn.btn--solid) { background: var(--page-text); color: var(--page-bg); }
.is-night :deep(.btn.btn--solid:hover) { background: var(--page-text); opacity: 0.9; }
.is-night :focus-visible { outline-color: var(--page-text); }

.draw__error {
  display: grid;
  justify-items: center;
  gap: 1.25rem;
  text-align: center;
  padding: 12vh var(--gutter);
}
.draw__error h1 { font-size: var(--step-3); color: var(--ink); }
</style>
