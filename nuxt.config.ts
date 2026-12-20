export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  // Fonts are self-hosted (no third-party font requests: Swiss/EU privacy).
  css: [
    '@fontsource-variable/bodoni-moda/opsz.css',
    '@fontsource-variable/bodoni-moda/opsz-italic.css',
    '@fontsource-variable/hanken-grotesk/index.css',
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
    },
  },
  runtimeConfig: {
    stripeSecretKey: '',
    stripeWebhookSecret: '',
    databaseUrl: 'file:.data/orders.db',
    databaseAuthToken: '',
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
      // Paid files. Local disk for development; mount S3/R2 here for production (unstorage driver).
      orders: { driver: 'fs', base: './.data/orders' },
    },
    // Native canvas and the ffmpeg binary must stay external to the server bundle.
    externals: { external: ['@napi-rs/canvas', 'ffmpeg-static', '@libsql/client'] },
  },
  vite: {
    server: { fs: { allow: ['.'] } },
  },
})
