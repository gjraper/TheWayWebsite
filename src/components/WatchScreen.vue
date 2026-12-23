<script setup lang="ts">
import { images, type ImageName } from '@/content/images'
import ResponsiveImage from './ResponsiveImage.vue'
import SplitText from './SplitText.vue'

/**
 * A dark room with one lit screen. It begins small and far away beside the heading; the reader
 * walks up to it until it fills the wall. The light on the floor is the picture's own colours,
 * thrown forward. Calm, printed or on a short window: a heading, then the screen at full size.
 */
const props = defineProps<{ heading: string; headingId: string; image: ImageName; alt: string }>()
const thrown = { backgroundImage: `url(${images[props.image].placeholder})` }
</script>

<template>
  <div class="walk" data-scrub="0,1">
    <h2 :id="headingId" class="poster poster--l walk__heading over" data-reveal="words"><SplitText :text="heading" /></h2>
    <div class="walk__pin">
      <div class="walk__screen">
        <span class="walk__light" :style="thrown" aria-hidden="true" />
        <div class="walk__picture" data-reveal="sweep"><ResponsiveImage :name="image" :alt="alt" sizes="(min-width: 60rem) 100vw, (min-width: 40rem) 155vw, 207vw" /></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.walk { --room: calc(100svh - var(--nav-h) - var(--s-6)); position: relative; }
.walk__heading { margin-inline: var(--gutter); padding-block-end: var(--s-7); }
.walk__pin { position: relative; z-index: 2; }
.walk__screen { position: relative; width: 100%; margin-inline: auto; }
.walk__picture { position: relative; overflow: hidden; }
.walk__picture :deep(.responsive-image) { aspect-ratio: 1 !important; }
.walk__picture :deep(img) { filter: brightness(1.12) saturate(1.12); }

/* The light it throws on the floor: the picture itself, laid flat and out of focus. */
.walk__light {
  position: absolute;
  inset: calc(100% - 1.25rem) -4% auto;
  height: 74%;
  background-size: 100% 150%;
  background-position: 50% 0;
  transform: perspective(70vw) rotateX(46deg);
  transform-origin: 50% 0;
  opacity: 0.8;
  filter: blur(14px) saturate(3) brightness(1.5);
  mask: linear-gradient(#000, rgb(0 0 0 / 0.45) 45%, transparent 94%), linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent);
  mask-composite: intersect;
  pointer-events: none;
}

@media (min-width: 40rem) {
  .walk__picture :deep(.responsive-image) { aspect-ratio: 4 / 3 !important; }
}
/* A phone on its side: the whole screen still fits the window. */
@media (min-width: 40rem) and (max-height: 34rem) {
  .walk__screen { width: min(100% - 2 * var(--gutter), var(--room) * 16 / 9); }
  .walk__picture :deep(.responsive-image) { aspect-ratio: 16 / 9 !important; }
}
@media (min-width: 60rem) {
  .walk__screen { width: min(100% - 2 * var(--gutter), var(--room) * 16 / 9); }
  .walk__picture :deep(.responsive-image) { aspect-ratio: 16 / 9 !important; }
}

/* Walking up to it. --g waits until the heading has gone by. */
@media screen and (min-height: 34rem) {
  [data-motion='full'] .walk { height: 190svh; }
  [data-motion='full'] .walk__heading {
    position: absolute;
    top: calc(var(--nav-h) + var(--s-5));
    max-width: 3.3em;
    font-size: var(--x-xl);
    line-height: 0.84;
  }
  [data-motion='full'] .walk__pin { position: sticky; top: 0; display: grid; align-items: center; height: 100svh; }
  [data-motion='full'] .walk__screen {
    --g: clamp(0, (var(--p, 1) - 0.2) / 0.7, 1);
    transform: translateY(calc((1 - var(--g)) * 16svh)) scale(calc(0.56 + var(--g) * 0.44));
    transform-origin: 100% 50%;
  }
  [data-motion='full'] .walk__light { opacity: calc(0.55 + var(--g) * 0.25); }
}
@media screen and (min-height: 34rem) and (min-width: 60rem) {
  [data-motion='full'] .walk { height: 205svh; }
  [data-motion='full'] .walk__heading { top: 50svh; transform: translateY(-50%); font-size: var(--x-l); line-height: 0.88; }
  [data-motion='full'] .walk__screen {
    transform: translateY(calc(var(--nav-h) * 0.4)) scale(calc(0.54 + var(--g) * 0.46));
  }
}
</style>
