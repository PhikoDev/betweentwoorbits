<script setup lang="ts">
/**
 * A drawing that draws itself, line by line, from the real sky on `date`.
 * Two stacked canvases: thin lines (alpha builds up where they cross) and the bold path,
 * shown at the theme's bold alpha so its joins stay clean.
 */
import { computeOrbits, type OrbitGeometry, type SignId } from '~/lib/orbits'
import { createLineDrawer } from '~/lib/render/incremental'
import { THEMES } from '~/lib/themes'

const props = withDefaults(defineProps<{
  sign: SignId
  date: string
  /** A second birthday: two planets drawing together. */
  date2?: string
  /** Seconds for one full drawing. */
  seconds?: number
  /** Start again after a pause. */
  loop?: boolean
  label: string
}>(), { seconds: 14, loop: false })

// Follows the site: lavender by day, gold on night.
const { mode } = useSiteMode()
const theme = computed(() => THEMES[mode.value === 'night' ? 'night' : 'lavender'])
const wrap = ref<HTMLDivElement>()
const thinEl = ref<HTMLCanvasElement>()
const boldEl = ref<HTMLCanvasElement>()
const fading = ref(false)

let geom: OrbitGeometry | null = null
let raf = 0
let timer: ReturnType<typeof setTimeout> | undefined
let observer: ResizeObserver | undefined
let side = 0
let reduce = false

const ease = (u: number) => {
  const x = Math.min(1, Math.max(0, u))
  return 0.55 * x + 0.45 * (x - Math.sin(2 * Math.PI * x) / (2 * Math.PI))
}

function stop() {
  cancelAnimationFrame(raf)
  clearTimeout(timer)
}

function start() {
  stop()
  const thin = thinEl.value?.getContext('2d')
  const bold = boldEl.value?.getContext('2d')
  if (!thin || !bold || !side) return
  geom ??= computeOrbits({ sign: props.sign, birthDate: props.date, partner: props.date2 ? { birthDate: props.date2 } : undefined })
  const g = geom
  const drawer = createLineDrawer(g, side, theme.value)
  thin.clearRect(0, 0, side, side)
  bold.clearRect(0, 0, side, side)
  fading.value = false

  if (reduce) {
    drawer.advance(thin, bold, Infinity)
    return
  }
  const t0 = performance.now()
  const frame = (now: number) => {
    const u = (now - t0) / 1000 / props.seconds
    drawer.advance(thin, bold, ease(u) * g.spanDays + (u >= 1 ? 1 : 0))
    if (u < 1) raf = requestAnimationFrame(frame)
    else if (props.loop) {
      timer = setTimeout(() => {
        fading.value = true
        timer = setTimeout(start, 900)
      }, 4000)
    }
  }
  raf = requestAnimationFrame(frame)
}

function resize() {
  const el = wrap.value
  if (!el || !thinEl.value || !boldEl.value) return
  const next = Math.round(el.clientWidth * Math.min(2, window.devicePixelRatio || 1))
  if (next === side || next === 0) return
  side = next
  for (const c of [thinEl.value, boldEl.value]) {
    c.width = side
    c.height = side
  }
  start()
}

onMounted(() => {
  reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  observer = new ResizeObserver(resize)
  if (wrap.value) observer.observe(wrap.value)
  resize()
})

onBeforeUnmount(() => {
  stop()
  observer?.disconnect()
})

// A new mode redraws at once in the new colours.
watch(mode, () => { if (side) start() })

watch(() => [props.sign, props.date, props.date2], () => {
  geom = null
  if (reduce) return start()
  fading.value = true
  stop()
  timer = setTimeout(start, 450)
})
</script>

<template>
  <div ref="wrap" class="orbit" :class="{ 'is-fading': fading }" role="img" :aria-label="label">
    <canvas ref="thinEl" />
    <canvas ref="boldEl" class="orbit__bold" :style="{ opacity: theme.boldAlpha }" />
  </div>
</template>

<style scoped>
.orbit {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  transition: opacity 800ms ease;
}
.orbit.is-fading { opacity: 0; transition-duration: 420ms; }
.orbit canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
