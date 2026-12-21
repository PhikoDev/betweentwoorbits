<script setup lang="ts">
/**
 * What the buyer gets: the flat print (file) or the print in a room (paper, framed).
 * The print comes from the same layout code as the paid files.
 */
import { computeOrbits, type SignId } from '~/lib/orbits'
import { drawPrint, type PrintCtx } from '~/lib/render/print'
import { drawMockup, type MockupCtx } from '~/lib/render/mockup'
import { THEMES, type ThemeId } from '~/lib/themes'

const props = defineProps<{
  sign: SignId
  date: string
  duration: 'cycle' | 'sinceBirth'
  endDate?: string
  theme: ThemeId
  name?: string
  /** Couples. */
  date2?: string
  sign2?: SignId
  name2?: string
  time?: string
  place?: string
  view: 'file' | 'print' | 'framed'
  frame?: string
  label: string
}>()

const el = ref<HTMLCanvasElement>()
let raf = 0
const geom = computed(() => computeOrbits({
  sign: props.sign, birthDate: props.date, duration: props.duration, endDate: props.endDate,
  partner: props.date2 ? { birthDate: props.date2, sign: props.sign2 } : undefined,
}))

function draw() {
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(() => {
    const c = el.value
    if (!c) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = Math.round(c.clientWidth * dpr)
    const h = Math.round(c.clientHeight * dpr)
    if (!w || !h) return
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
    const ctx = c.getContext('2d')!
    const text = { name: props.name, name2: props.name2, time: props.time, place: props.place }
    if (props.view === 'file') {
      drawPrint(ctx as unknown as PrintCtx, geom.value, w, h, text, THEMES[props.theme])
      return
    }
    // The print at the size it shows in the room, then the room around it.
    const art = document.createElement('canvas')
    art.width = Math.round(h * 0.6 * 0.8)
    art.height = Math.round(h * 0.6)
    drawPrint(art.getContext('2d') as unknown as PrintCtx, geom.value, art.width, art.height, text, THEMES[props.theme])
    drawMockup(ctx as unknown as MockupCtx, art, w, h, { kind: props.view, frame: props.frame })
  })
}

let ro: ResizeObserver | undefined
onMounted(() => {
  ro = new ResizeObserver(draw)
  if (el.value) ro.observe(el.value)
  draw()
})
onBeforeUnmount(() => { cancelAnimationFrame(raf); ro?.disconnect() })
watch(() => [geom.value, props.theme, props.name, props.name2, props.time, props.place, props.view, props.frame], draw)
</script>

<template>
  <canvas ref="el" class="product-preview" :class="`is-${view}`" role="img" :aria-label="label" />
</template>

<style scoped>
.product-preview {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
}
.product-preview.is-file {
  aspect-ratio: 4 / 5;
  max-width: 24rem;
  margin: 0 auto;
  box-shadow: 0 0 0 1px var(--hair), 0 18px 40px -24px rgba(58, 47, 92, 0.35);
}
</style>
