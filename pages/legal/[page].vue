<script setup lang="ts">
/**
 * DRAFTS. Fill in the [bracketed] details and have them reviewed (Swiss nDSG / EU GDPR,
 * EU consumer law for digital content) before taking real payments.
 */
import { DOWNLOAD_DAYS } from '~/config/products'

interface Section { heading?: string; paragraphs: string[] }
interface LegalPage { title: string; sections: Section[] }

const OWNER = '[Business name], [Street and number], [Postcode and town], Switzerland'
const CONTACT = '[contact email]'

const pages: Record<string, LegalPage> = {
  imprint: {
    title: 'Imprint',
    sections: [
      { paragraphs: [`between two orbits is run by ${OWNER}.`, `Email: ${CONTACT}`, 'Company number (UID): [CHE-…]. VAT number: [if registered].'] },
    ],
  },
  privacy: {
    title: 'Privacy',
    sections: [
      { paragraphs: [`Responsible for your data: ${OWNER}, ${CONTACT}.`] },
      {
        heading: 'Watching your drawing',
        paragraphs: [
          'Your birthday and first name are used in your browser to draw your sky. They are not sent to us and no account is needed. The address of the page holds the date only, unless you choose to share a link that includes your name.',
          'If you download the share video, your birthday and name are sent to our server to make the file. They are used for that request only and are not stored.',
          'If you share a link to your drawing, the link contains the birthday (and the names, only if you chose to include them). Apps that show a preview of the link fetch a picture made from it; we do not store it.',
          'If you were born on the day the Sun changed sign, the time and place of birth you enter are used in your browser to work out your sign. They are not sent to us.',
        ],
      },
      {
        heading: 'Buying a print file',
        paragraphs: [
          `For an order we store your birthday, the name, time and place you enter for the print, your email address, and the payment details Stripe returns to us. The print files and these drawing details are deleted ${DOWNLOAD_DAYS} days after your files are ready, when the download link expires. We keep the payment record (amount, date, email) as long as Swiss accounting law requires.`,
          'For a print, we also store the delivery address and phone number Stripe collects, and pass them with the print file to our print partner Prodigi, who prints and ships it. We delete the address, the birthday and the print file 30 days after the print ships.',
          'Checkouts that are started but not paid are deleted after one day.',
        ],
      },
      {
        heading: 'Services we use',
        paragraphs: [
          'Stripe (payment), Prodigi (printing and shipping), Resend (email delivery), Vercel (hosting, and storage of paid files in Vercel Blob) and Turso (order records). Some of them process data outside Switzerland and the EU under standard contractual clauses.',
          'Fonts are served from our own server. We do not use advertising or tracking cookies.',
          'If you switch between day and night, that choice is kept in your browser (local storage) so the site looks the same next time. It never leaves your device.',
        ],
      },
      { heading: 'Your rights', paragraphs: [`You can ask what we store about you, and have it corrected or deleted, by writing to ${CONTACT}. You can also complain to the Swiss FDPIC or your local data protection authority.`] },
    ],
  },
  terms: {
    title: 'Terms',
    sections: [
      { paragraphs: [`These terms apply to purchases from ${OWNER}.`] },
      { heading: 'What you buy', paragraphs: ['A print file of your drawing (a PNG image at 300 dpi for 40 × 50 cm and a vector PDF), or a fine art print of it, 40 × 50 cm (16 × 20 in), unframed or framed. The text you enter is set under the drawing. Prices are in Swiss francs and include VAT where it applies [check]. Shipping is shown before you pay.'] },
      { heading: 'Delivery', paragraphs: [
        `Files: after payment, the files are made and offered for download on the page you return to, and the link is emailed to you. The link works for ${DOWNLOAD_DAYS} days.`,
        'Prints: made to order by our print partner and shipped to the address you give at checkout. Delivery times shown are usual times, not guarantees. Orders shipped from outside Switzerland may be subject to import VAT or duties [check and state who pays].',
      ] },
      { heading: 'Damaged or faulty prints', paragraphs: [`If your print arrives damaged or faulty, write to ${CONTACT} within 14 days with a photo, and we send a new one.`] },
      { heading: 'Use', paragraphs: ['You may print and share your drawing for personal use, including as a gift. Selling prints or files of it requires our written permission.'] },
      { heading: 'About the drawings', paragraphs: ['Drawings are calculated from the real positions of the planets on your birthday. They are art, not a forecast or advice.'] },
      { heading: 'Withdrawal', paragraphs: ['See the withdrawal page.'] },
      { heading: 'Law', paragraphs: ['Swiss law applies; mandatory consumer protection rules of your country of residence remain unaffected. Place of jurisdiction: [town], Switzerland, where the law allows.'] },
    ],
  },
  withdrawal: {
    title: 'Withdrawal',
    sections: [
      {
        paragraphs: [
          'If you live in the EU, you normally have 14 days to withdraw from a purchase without giving a reason.',
          'For the print file this right ends when the download is made available: before checkout you ask us to deliver it right away and confirm that you then lose the right of withdrawal.',
          'Prints are made to your specifications (your birthday, name and text), so the right of withdrawal does not apply to them. Damaged or faulty prints are replaced.',
          `If something is wrong with your file, write to ${CONTACT} and we will make it right.`,
        ],
      },
    ],
  },
}

const route = useRoute()
const page = computed(() => pages[String(route.params.page)])
if (!page.value) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
useHead({ title: () => `${page.value?.title}: between two orbits` })
</script>

<template>
  <div>
    <SiteHeader />
    <main v-if="page" class="legal">
      <h1>{{ page.title }}</h1>
      <section v-for="(s, i) in page.sections" :key="i">
        <h2 v-if="s.heading">{{ s.heading }}</h2>
        <p v-for="(p, j) in s.paragraphs" :key="j">{{ p }}</p>
      </section>
    </main>
    <SiteFooter />
  </div>
</template>

<style scoped>
.legal {
  max-width: var(--measure);
  margin: 0 auto;
  padding: clamp(2rem, 8vh, 5rem) var(--gutter) 5rem;
}
.legal h1 { font-size: var(--step-4); color: var(--ink); margin-bottom: 1.5rem; }
.legal h2 { font-size: var(--step-2); color: var(--ink); margin: 2rem 0 0.6rem; }
.legal p { margin-bottom: 0.9rem; }
</style>
