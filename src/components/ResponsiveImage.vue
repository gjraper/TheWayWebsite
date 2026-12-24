<script setup lang="ts">
import { computed } from 'vue'
import { imageUrl, images, type ImageName } from '@/content/images'

const props = withDefaults(
  defineProps<{
    name: ImageName
    alt: string
    /** `sizes` attribute — how wide the image renders at each breakpoint. */
    sizes?: string
    /** Above-the-fold image: load eagerly with high priority. */
    priority?: boolean
  }>(),
  { sizes: '(min-width: 62rem) 52rem, 92vw', priority: false },
)

const entry = computed(() => images[props.name])
const srcset = (ext: 'avif' | 'webp' | 'jpg') =>
  entry.value.widths.map(w => `${imageUrl(props.name, w, ext)} ${w}w`).join(', ')
const fallbackWidth = computed(() => {
  const w = entry.value.widths
  return w.find(x => x >= 960) ?? w[w.length - 1]!
})
const height = computed(() => Math.round(fallbackWidth.value / entry.value.aspect))
</script>

<template>
  <picture class="responsive-image" :style="{ aspectRatio: String(entry.aspect), backgroundImage: `url(${entry.placeholder})` }">
    <source type="image/avif" :srcset="srcset('avif')" :sizes="sizes" />
    <source v-if="entry.formats.includes('webp')" type="image/webp" :srcset="srcset('webp')" :sizes="sizes" />
    <img
      :src="imageUrl(name, fallbackWidth, 'jpg')"
      :srcset="srcset('jpg')"
      :sizes="sizes"
      :alt="alt"
      :width="fallbackWidth"
      :height="height"
      :loading="priority ? 'eager' : 'lazy'"
      :fetchpriority="priority ? 'high' : 'auto'"
      decoding="async"
    />
  </picture>
</template>

<style scoped>
.responsive-image {
  display: block;
  width: 100%;
  background-size: cover;
  background-position: center;
  overflow: hidden;
}
.responsive-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
