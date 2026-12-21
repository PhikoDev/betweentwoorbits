export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  // Fonts are self-hosted (no third-party font requests: Swiss/EU privacy).
  css: [
    // Bellefair for display, Spectral Light Italic for signature lines (Bellefair has no italic), Jost for the interface.
    '@fontsource/bellefair/index.css',
    '@fontsource/spectral/300-italic.css',
    '@fontsource-variable/jost/index.css',
    '~/assets/css/main.css',
  ],
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'betweentwoorbits',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Enter your birthday and watch your ruling planet and Earth draw a picture, starting from the real sky on the day you were born.' },
        { name: 'theme-color', content: '#faf8ff' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      // Day or night before the first paint (see composables/useSiteMode.ts). Kept tiny and inline on purpose.
      script: [{
        tagPosition: 'head',
        innerHTML: "(function(){var m;try{m=localStorage.getItem('bto-mode')}catch(e){}if(m!=='day'&&m!=='night')m=matchMedia('(prefers-color-scheme: dark)').matches?'night':'day';document.documentElement.dataset.mode=m})()",
      }],
    },
  },
  runtimeConfig: {
    stripeSecretKey: '',
    stripeWebhookSecret: '',
    resendApiKey: '',
    emailFrom: 'between two orbits <hello@example.com>',
    cronSecret: '',
    adminEmail: '',
    prodigiApiKey: '',
    prodigiLive: 'false',
    public: { siteUrl: 'http://localhost:3000' },
  },
  nitro: {
    storage: {
      // Paid files in development only. With a Blob store connected, server/utils/fileStore.ts uses that instead.
      orders: { driver: 'fs', base: './.data/orders' },
    },
    // Native canvas and the ffmpeg binary must stay external to the server bundle.
    externals: { external: ['@napi-rs/canvas', 'ffmpeg-static', '@libsql/client'] },
  },
  vite: {
    server: { fs: { allow: ['.'] } },
  },
})
