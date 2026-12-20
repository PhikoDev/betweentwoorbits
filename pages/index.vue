<script setup lang="ts">
import { SIGNS, SIGN_IDS, BODY_NAME, type SignId } from '~/lib/orbits'
import { signName } from '~/lib/reveal/copy'
import { todayIso } from '~/utils/dates'

useHead({ title: 'between two orbits: the sky on your birthday, drawn by your planet and Earth' })

// The hero and the story draw from today's sky. Set on the client so the date is the visitor's own.
const today = ref('')
onMounted(() => { today.value = todayIso() })

interface Step { sign: SignId; label: string; text: string }
const steps: Step[] = [
  {
    sign: 'libra',
    label: 'Venus and Earth, eight years from today',
    text: 'Every four days, draw a line from Earth to Venus. Keep going for eight years and the two orbits leave a five-petalled rose.',
  },
  {
    sign: 'aquarius',
    label: 'Saturn and Earth, 29 and a half years from today',
    text: 'Each sun sign has a ruling planet. Saturn needs 29 and a half years to go round the Sun once, so its drawing takes most of a lifetime.',
  },
  {
    sign: 'taurus',
    label: 'Venus seen from Earth, eight years from today',
    text: 'Night signs are drawn from Earth. Seen from here, Venus slows, loops backwards and moves on. Those loops are the bold line.',
  },
  {
    sign: 'leo',
    label: 'The Sun and the Moon, one year from today',
    text: 'Cancer and Leo belong to the Moon and the Sun. Their positions are real; the two rings are drawn at a set size, because the Moon’s real orbit would be too small to see.',
  },
  {
    sign: 'libra',
    label: 'Venus and Earth, eight years from today',
    text: 'Your birthday sets where both begin. Your drawing starts from the real sky on the day you were born, and the first line, between the two, is yours.',
  },
]

const active = ref(0)
const stepEls = ref<HTMLElement[]>([])
let io: IntersectionObserver | undefined
onMounted(() => {
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) active.value = Number((e.target as HTMLElement).dataset.step)
    }
  }, {
    // On phones the drawing covers the top half, so read the step in the lower half.
    rootMargin: window.matchMedia('(max-width: 52rem)').matches ? '-68% 0px -22% 0px' : '-45% 0px -45% 0px',
  })
  stepEls.value.forEach((el) => io!.observe(el))
})
onBeforeUnmount(() => io?.disconnect())

const signs = SIGN_IDS.map((id) => {
  const s = SIGNS[id]
  const how = s.mode === 'day' ? 'drawn from the Sun' : s.mode === 'night' ? 'drawn from Earth' : 'on two rings'
  const who = s.mode === 'sunmoon' ? (s.outer === 'sun' ? 'The Sun and the Moon' : 'The Moon and the Sun') : BODY_NAME[s.body]
  const fmt = ([m, d]: [number, number]) => `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`
  return { id, name: signName(id), who, how, dates: `${fmt(s.from)} to ${fmt(s.to)}` }
})
</script>

<template>
  <div>
    <SiteHeader />

    <main>
      <section class="hero" aria-labelledby="hero-title">
        <figure class="hero__art">
          <OrbitCanvas v-if="today" sign="libra" :date="today" :seconds="16" loop label="Venus and Earth drawing a five-petalled rose, starting from today's sky" />
          <div v-else class="hero__placeholder" />
          <figcaption>Venus and Earth, drawing from today’s sky</figcaption>
        </figure>
        <h1 id="hero-title">Since the day you were born, your planet and Earth have been drawing.</h1>
        <p class="hero__lede">Enter your birthday. We start from where they really stood that day and let them draw.</p>
        <BirthdayForm id-prefix="hero" />
      </section>

      <section class="story" aria-label="How a drawing is made">
        <div class="story__art">
          <OrbitCanvas v-if="today" :sign="steps[active]!.sign" :date="today" :seconds="9" :label="steps[active]!.label" />
          <p class="story__label" aria-hidden="true">{{ steps[active]!.label }}</p>
        </div>
        <div class="story__steps">
          <div
            v-for="(s, i) in steps" :key="i" ref="stepEls" :data-step="i"
            class="story__step" :class="{ 'is-active': i === active }"
          >
            <p>{{ s.text }}</p>
          </div>
        </div>
      </section>

      <section class="signs" aria-labelledby="signs-title">
        <h2 id="signs-title">Whose drawing is yours</h2>
        <p class="signs__intro">Each sign takes its classical ruler. Day signs are drawn from the Sun, night signs from Earth.</p>
        <ul class="signs__list">
          <li v-for="s in signs" :key="s.id">
            <span class="signs__name">{{ s.name }}</span>
            <span class="signs__dates">{{ s.dates }}</span>
            <span class="signs__who">{{ s.who }}, {{ s.how }}</span>
          </li>
        </ul>
      </section>

      <section class="again" aria-labelledby="again-title">
        <h2 id="again-title">Draw the sky you were born under</h2>
        <BirthdayForm id-prefix="again" />
        <p class="again__note">Free to watch and share. Add a second birthday to draw two planets together. Birthdays are used to draw, not stored.</p>
      </section>
    </main>

    <SiteFooter />
  </div>
</template>

<style scoped>
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 0 var(--gutter) clamp(4rem, 10vh, 7rem);
}
.hero__art {
  margin: 0;
  width: min(46vmin, 28rem);
}
.hero__placeholder { aspect-ratio: 1; }
.hero__art figcaption {
  margin-top: 0.4rem;
  font-size: var(--step--1);
  color: var(--dusk);
}
.hero h1 {
  font-size: clamp(2rem, 3.6vw, 3.2rem);
  max-width: 24ch;
  margin-top: clamp(1.25rem, 3vh, 2rem);
  color: var(--ink);
}
.hero__lede {
  max-width: 36ch;
  margin: 0.9rem 0 1.75rem;
  font-size: var(--step-1);
  line-height: 1.45;
}

/* Scrollytelling: one sticky drawing, text that scrolls past it. */
.story {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 0 clamp(2rem, 6vw, 6rem);
  padding: 0 var(--gutter);
  border-top: 1px solid var(--hair);
}
.story__art {
  position: sticky;
  top: 0;
  height: 100svh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}
.story__art > :first-child { width: min(100%, 74svh); }
.story__label {
  margin-top: 0.5rem;
  font-size: var(--step--1);
  color: var(--dusk);
}
.story__steps { padding: 30svh 0; }
.story__step {
  min-height: 70svh;
  display: flex;
  align-items: center;
}
.story__step p {
  max-width: 30ch;
  font: 400 var(--step-2) / 1.4 var(--serif);
  color: var(--text);
  opacity: 0.35;
  transition: opacity 400ms ease;
}
.story__step.is-active p { opacity: 1; }

@media (max-width: 52rem) {
  .story { grid-template-columns: 1fr; }
  .story__art {
    height: auto;
    padding: 0.75rem 0 1rem;
    z-index: 1;
    background: linear-gradient(var(--sky) 88%, transparent);
  }
  .story__art > :first-child { width: min(78vw, 44svh); }
  .story__steps { padding: 5svh 0 40svh; }
  .story__step { min-height: 55svh; align-items: flex-start; }
  .story__step p { font-size: var(--step-1); }
}

.signs {
  padding: clamp(4rem, 10vh, 7rem) var(--gutter);
  border-top: 1px solid var(--hair);
}
.signs h2, .again h2 { font-size: var(--step-3); color: var(--ink); }
.signs__intro { margin: 0.75rem 0 2.5rem; max-width: var(--measure); color: var(--dusk); }
.signs__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  gap: 1.75rem 2.5rem;
}
.signs__list li { display: grid; gap: 0.1rem; }
.signs__name { font: 400 var(--step-2) / 1.2 var(--serif); color: var(--ink); }
.signs__dates { font-size: var(--step--1); color: var(--dusk); }
.signs__who { font-size: var(--step-0); }

.again {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rem;
  text-align: center;
  padding: clamp(4rem, 12vh, 8rem) var(--gutter);
  border-top: 1px solid var(--hair);
}
.again__note { font-size: var(--step--1); color: var(--dusk); }
</style>
