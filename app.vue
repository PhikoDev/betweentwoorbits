<script setup lang="ts">
import { shareText } from '~/lib/reveal/share'
import { SHARE_CARD_SIZE } from '~/utils/share'

// The site's own link preview. The draw page replaces it with the shared drawing.
const { public: { siteUrl } } = useRuntimeConfig()
const route = useRoute()
const site = shareText()
useSeoMeta({
  ogSiteName: 'between two orbits',
  ogType: 'website',
  ogUrl: () => `${siteUrl}${route.path}`,
  ogTitle: site.ogTitle,
  ogDescription: site.description,
  ogImage: `${siteUrl}/api/og`,
  ogImageWidth: SHARE_CARD_SIZE.width,
  ogImageHeight: SHARE_CARD_SIZE.height,
  ogImageType: 'image/jpeg',
  ogImageAlt: site.alt,
  twitterCard: 'summary_large_image',
})
</script>

<template>
  <NuxtPage />
</template>
