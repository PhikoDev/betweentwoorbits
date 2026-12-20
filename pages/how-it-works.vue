<script setup lang="ts">
useHead({ title: 'How it works: between two orbits' })
</script>

<template>
  <div>
    <SiteHeader />
    <main class="how">
      <h1>How the drawings are made</h1>

      <p>Your birthday gives your sun sign. Each sign has a classical ruling planet: Mercury, Venus, Mars, Jupiter or Saturn, or for Cancer and Leo, the Moon and the Sun. We use these classical rulers, not Uranus, Neptune or Pluto, because the outer planets move so slowly that their drawing with Earth is only a narrow fan.</p>

      <h2>Drawn from the real sky</h2>
      <p>The positions come from astronomy-engine, an open-source library that calculates where the planets really are, including their elliptical orbits. The drawing begins with the positions at noon (UTC) on your birthday, seen from above the plane of Earth’s orbit.</p>

      <h2>Day signs and night signs</h2>
      <p>Day signs (Aries, Gemini, Libra, Sagittarius, Aquarius) are seen from the Sun. Every few days a thin line joins Earth and the planet, and over one full cycle the lines fill in a pattern.</p>
      <p>Night signs (Taurus, Virgo, Scorpio, Capricorn, Pisces) are seen from Earth. The bold line is the path of the planet as it appears from here, with the loops it makes when it seems to move backwards. The thin lines join the Sun and the planet.</p>
      <p>Cancer and Leo show the Sun and the Moon as seen from Earth over one year. Their directions are real; the two rings are drawn at a fixed size, because the Moon’s orbit is about 400 times smaller than Earth’s distance to the Sun and would not be visible otherwise.</p>

      <h2>Your line</h2>
      <p>The gold line is the first one: the line between the two on the day you were born. The shape of each planet’s drawing is a family shared by everyone with that planet, and it slowly turns over the years. Where it starts, and which line is gold, comes from your birthday.</p>

      <h2>Two birthdays</h2>
      <p>Add a second birthday and the drawing joins two people’s ruling planets. Each planet starts where it stood on its own person’s birthday, and both move on together, seen from the Sun, for as long as the slower of the two takes to come round. The gold line joins the two planets as they stood on your two birthdays. If one of you is a Cancer or a Leo, the Moon or the Sun sits on a ring at its real direction on that day.</p>
      <p>Two people with the same planet and birthdays close together get a drawing that is close to a plain ring, because the two planets nearly keep pace. A couple drawing always shows one full cycle.</p>

      <h2>What we keep</h2>
      <p>The drawing is calculated in your browser; watching it stores nothing. If you download the video, your birthday and name are sent to make the file and are not stored. If you buy a print file, we keep your birthday (or both birthdays) and print text until your download link expires after 30 days, then delete them with the files. <NuxtLink to="/legal/privacy">Privacy details</NuxtLink>.</p>

      <NuxtLink to="/" class="btn btn--solid how__cta">Draw my sky</NuxtLink>
    </main>
    <SiteFooter />
  </div>
</template>

<style scoped>
.how {
  max-width: var(--measure);
  margin: 0 auto;
  padding: clamp(2rem, 8vh, 5rem) var(--gutter) 5rem;
}
.how h1 { font-size: var(--step-4); color: var(--ink); margin-bottom: 2rem; }
.how h2 { font-size: var(--step-2); color: var(--ink); margin: 2.5rem 0 0.75rem; }
.how p { font: 400 var(--step-1) / 1.6 var(--serif); margin-bottom: 1rem; }
.how__cta { margin-top: 2rem; }
</style>
