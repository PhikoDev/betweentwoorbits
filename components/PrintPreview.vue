<script setup lang="ts">
/** The print as it will be delivered, drawn with the same layout code as the paid files. */
import { computeOrbits, type SignId } from '~/lib/orbits'
import { drawPrint, type PrintCtx } from '~/lib/render/print'
import { THEMES, type ThemeId } from '~/lib/themes'

const props = defineProps<{
  sign: SignId
  date: string
  duration: 'cycle' | 'sinceBirth'
  endDate?: string
  theme: ThemeId
  name?: string
  time?: string
  place?: string
}>()

const el = ref<HTMLCanvasElement>()
let frame = 0

const geom = computed(() => computeOrbits({ sign: props.sign, birthDate: props.date, duration: props.duration, endDate: props.endDate }))

function draw() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    const c = el.value
    if (!c) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = Math.round(c.clientWidth * dpr)
    const h = Math.round(w * 1.25)
    if (c.width !== w) { c.width = w; c.height = h }
    drawPrint(c.getContext('2d') as unknown as PrintCtx, geom.value, w, h,
      { name: props.name, time: props.time, place: props.place }, THEMES[props.theme])
  })
}

onMounted(draw)
watch(() => [geom.value, props.theme, props.name, props.time, props.place], draw)
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <canvas ref="el" class="print-preview" role="img" aria-label="Preview of the print file, with your text under the drawing" />
</template>

<style scoped>
.print-preview {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 5;
  box-shadow: 0 0 0 1px var(--hair), 0 18px 40px -24px rgba(58, 47, 92, 0.35);
}
</style>
